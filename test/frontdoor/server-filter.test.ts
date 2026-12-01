import { afterEach, describe, expect, test } from "bun:test";
import type { DownstreamTool } from "../../src/connectors/connector.ts";
import type { ToolRef } from "../../src/core/types.ts";
import { serverToolList } from "../../src/frontdoor/server.ts";
import { FakeConnector, type Harness, PROFILES, startFrontDoor, toolRef } from "./helpers.ts";

const obj = (...keys: string[]) => ({
  type: "object" as const,
  properties: Object.fromEntries(keys.map((k) => [k, { type: "string" }])),
});
const tool = (name: string, description: string): DownstreamTool => ({
  name,
  description,
  inputSchema: obj("id"),
});

const tracker = () =>
  new FakeConnector("tracker", [
    tool("list_issues", "List issues in a team, filtered by state. Paged."),
    tool("get_issue", "Get one issue by its identifier."),
    tool("update_issue", "Update an issue's title, state or assignee."),
    tool("list_issue_statuses", "List workflow states for a team."),
    tool("hidden_admin", "Admin tool the profile hides."),
  ]);
const mail = () =>
  new FakeConnector("mail", [
    tool("send_email", "Send an email to a recipient."),
    tool("purge_all", "Delete every email."),
  ]);

/** Tools each profile can see, as the catalog gives them: profile accounts, minus deny globs and one hidden tool. */
async function profileTools(connectors: FakeConnector[]): Promise<(id: string) => ToolRef[]> {
  const all: ToolRef[] = [];
  for (const c of connectors) for (const t of await c.listTools()) all.push(toolRef(c.accountId, t));
  return (id) =>
    all.filter((t) => {
      const p = PROFILES[id];
      if (!p || t.toolName === "hidden_admin") return false;
      if (id !== "all" && !p.accounts.includes(t.accountId)) return false;
      return !p.deny.some((g) => new RegExp(`^${g.replace(/\*/g, ".*")}$`).test(t.qualifiedName));
    });
}

const text = (r: unknown) => (r as { content: { text: string }[] }).content[0]?.text ?? "";

let h: Harness | undefined;
afterEach(async () => {
  await h?.stop();
  h = undefined;
});

async function start() {
  const cs = [tracker(), mail()];
  h = await startFrontDoor(cs, { listTools: await profileTools(cs) });
  return h;
}

describe("serverToolList", () => {
  test("header, then one sorted line per tool with its first sentence", () => {
    const refs = [
      toolRef("tracker", tool("list_issues", "List issues. Paged.")),
      toolRef("tracker", tool("get_issue", "Get one issue.")),
    ];
    expect(serverToolList("tracker", refs)).toBe(
      'tracker: 2 tools. For a tool\'s input schema: search_tools {"query": "<tool name>"}. Then call_tool.\n' +
        "- tracker__get_issue: Get one issue\n" +
        "- tracker__list_issues: List issues",
    );
  });
});

describe("search_tools with server", () => {
  test("server alone lists every tool the profile can see, without schemas", async () => {
    const c = await (await start()).connect();
    const r = await c.callTool({ name: "search_tools", arguments: { server: "tracker" } });
    const out = text(r);
    expect(r.isError).toBeFalsy();
    expect(out).toStartWith("tracker: 4 tools.");
    for (const n of ["get_issue", "list_issues", "list_issue_statuses", "update_issue"])
      expect(out).toContain(`- tracker__${n}: `);
    expect(out).not.toContain("hidden_admin");
    expect(out).not.toContain("inputSchema");
  });

  test("lists more than the search limit", async () => {
    const many = Array.from({ length: 25 }, (_, i) => tool(`t${i}`, `Tool number ${i}.`));
    const big = new FakeConnector("big", many);
    h = await startFrontDoor([big], { listTools: () => many.map((t) => toolRef("big", t)) });
    const c = await h.connect();
    const out = text(await c.callTool({ name: "search_tools", arguments: { server: "big" } }));
    expect(out.split("\n")).toHaveLength(26);
  });

  test("leaves out tools the profile denies and servers outside the profile", async () => {
    const c = await (await start()).connect("work");
    const out = text(await c.callTool({ name: "search_tools", arguments: { server: "mail" } }));
    expect(out).toContain("mail__send_email");
    expect(out).not.toContain("purge_all");
    const r = await c.callTool({ name: "search_tools", arguments: { server: "tracker" } });
    expect(r.isError).toBe(true);
    expect(text(r)).toBe("unknown-server: No server named tracker in this profile. Servers: mail");
  });

  test("server with query ranks only that server's tools, with schemas", async () => {
    const c = await (await start()).connect();
    const r = await c.callTool({
      name: "search_tools",
      arguments: { server: "tracker", query: "send email about issue state", limit: 10 },
    });
    const hits = JSON.parse(text(r)) as { name: string; inputSchema: unknown }[];
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.every((t) => t.name.startsWith("tracker__"))).toBe(true);
    expect(hits[0]?.inputSchema).toEqual(obj("id"));
    // Without the server filter, the same query finds the mail tool.
    const global = await c.callTool({
      name: "search_tools",
      arguments: { query: "send email about issue state", limit: 10 },
    });
    expect(text(global)).toContain("mail__send_email");
  });

  test("an exact tool name comes back first, with its schema", async () => {
    const c = await (await start()).connect();
    const r = await c.callTool({ name: "search_tools", arguments: { query: "tracker__update_issue" } });
    const hits = JSON.parse(text(r)) as { name: string; inputSchema: unknown }[];
    expect(hits[0]?.name).toBe("tracker__update_issue");
    expect(hits[0]?.inputSchema).toEqual(obj("id"));
    expect(new Set(hits.map((t) => t.name)).size).toBe(hits.length);
  });

  test("neither query nor server is an error", async () => {
    const c = await (await start()).connect();
    const r = await c.callTool({ name: "search_tools", arguments: {} });
    expect(r.isError).toBe(true);
    expect(text(r)).toStartWith("invalid-arguments:");
  });

  test("emits a search event naming the server", async () => {
    const hh = await start();
    const c = await hh.connect();
    await c.callTool({ name: "search_tools", arguments: { server: "tracker" } });
    await c.callTool({ name: "search_tools", arguments: { server: "tracker", query: "issue" } });
    const ev = hh.events.filter((e) => e.type === "search");
    expect(ev[0]).toMatchObject({ query: "server:tracker", results: 4 });
    expect(ev[1]).toMatchObject({ query: "server:tracker issue" });
  });

  test("call_tool still runs the pipeline for a listed tool", async () => {
    const cs = [tracker(), mail()];
    const order: string[] = [];
    h = await startFrontDoor(cs, {
      listTools: await profileTools(cs),
      steps: [
        { name: "probe", phase: "before", run: async (ctx) => void order.push(ctx.tool.qualifiedName) },
      ],
    });
    const c = await h.connect();
    await c.callTool({ name: "search_tools", arguments: { server: "tracker" } });
    const r = await c.callTool({
      name: "call_tool",
      arguments: { name: "tracker__get_issue", arguments: { id: "T-1" } },
    });
    expect(text(r)).toBe("tracker:get_issue");
    expect(order).toEqual(["tracker__get_issue"]);
  });

  test("the description and instructions mention the server filter", async () => {
    const c = await (await start()).connect();
    const search = (await c.listTools()).tools.find((t) => t.name === "search_tools");
    expect(search?.description).toContain("Pass server");
    expect(Object.keys(search?.inputSchema.properties ?? {})).toEqual(["query", "server", "limit"]);
    expect(search?.inputSchema.required ?? []).toEqual([]);
    expect(c.getInstructions()).toContain("call search_tools with server");
  });
});
