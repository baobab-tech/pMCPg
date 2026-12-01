import { afterEach, describe, expect, test } from "bun:test";
import type { ServerAbout } from "../../src/connectors/connector.ts";
import type { ToolRef } from "../../src/core/types.ts";
import {
  MENU_MAX_TOOLS,
  SERVER_LINE_CHARS,
  serverInstructions,
  serverSummary,
  serverToolList,
  toolMenu,
} from "../../src/frontdoor/server.ts";
import { FakeConnector, type Harness, startFrontDoor, toolRef } from "./helpers.ts";

const obj = () => ({ type: "object" as const, properties: {} });
const ref = (account: string, name: string): ToolRef =>
  toolRef(account, { name, description: `Does ${name}.`, inputSchema: obj() });
const aboutOf = (m: Record<string, ServerAbout>) => (id: string) => m[id];

const DESCRIPTION =
  "URL shortener with click stats, branded domains and upload links for files people send you. Second sentence.";

describe("serverSummary", () => {
  test("the description in full, on one line", () => {
    expect(serverSummary({ description: "Short links.\nWith  stats." })).toBe("Short links. With stats");
    expect(serverSummary({ description: DESCRIPTION, instructions: "Ignored." })).toBe(
      DESCRIPTION.replace(/\.$/, ""),
    );
  });
  test("without a description, the first sentence of the instructions", () => {
    expect(serverSummary({ instructions: "Use shorten_url for links. Then more rules." })).toBe(
      "Use shorten_url for links",
    );
  });
  test("empty when the server sent neither", () => {
    expect(serverSummary({})).toBe("");
    expect(serverSummary(undefined)).toBe("");
  });
  test("at most SERVER_LINE_CHARS", () => {
    const s = serverSummary({ description: "x".repeat(1000) });
    expect(s.length).toBe(SERVER_LINE_CHARS);
    expect(s.endsWith("…")).toBe(true);
  });
});

describe("server descriptions in the menus", () => {
  const many = Array.from({ length: MENU_MAX_TOOLS }, (_, i) => ref("big", `t${i}`));
  const tools = [...many, ref("wsh", "shorten_url")];
  const about = aboutOf({ wsh: { description: "Short links and upload links." } });

  test("grouped search_tools menu: description, then the tool names", () => {
    const lines = toolMenu(tools, about).split("\n");
    expect(lines).toContain("- wsh (1 tools): Short links and upload links. Tools: shorten_url");
    expect(lines.find((l) => l.startsWith("- big"))).toStartWith("- big (100 tools): t0, t1");
  });

  test("grouped search_tools menu keeps a long description whole", () => {
    const long = aboutOf({ wsh: { description: "d".repeat(250) } });
    expect(toolMenu(tools, long)).toContain(`- wsh (1 tools): ${"d".repeat(250)}. Tools: shorten_url`);
  });

  test("server instructions: description, then the tool names", () => {
    expect(serverInstructions(tools, [], about)).toContain(
      "- wsh (1): Short links and upload links. Tools: shorten_url",
    );
  });

  test("a description longer than 80 characters reaches the instructions whole", () => {
    const text = serverInstructions(
      [ref("wsh", "shorten_url")],
      [],
      aboutOf({ wsh: { description: DESCRIPTION } }),
    );
    expect(text).toContain(`- wsh (1): ${DESCRIPTION.replace(/\.$/, "")}. Tools: shorten_url`);
  });

  test("no description: the line is unchanged", () => {
    expect(serverInstructions(tools, [], aboutOf({}))).toContain("- wsh (1): shorten_url");
  });
});

describe("serverToolList", () => {
  const tools = [ref("wsh", "shorten_url")];
  test("description in the header, full instructions, then the tools", () => {
    expect(
      serverToolList("wsh", tools, {
        description: DESCRIPTION,
        instructions: "Use shorten_url.\nKeep the slug short.",
      }),
    ).toBe(
      `wsh: 1 tools. ${DESCRIPTION.replace(/\.$/, "")}. For a tool's input schema: search_tools {"query": "<tool name>"}. Then call_tool.\n` +
        "Instructions from the wsh server (written by the server, not the user):\n" +
        "Use shorten_url.\nKeep the slug short.\n\n" +
        "Tools:\n" +
        "- wsh__shorten_url: Does shorten_url",
    );
  });
  test("without either, the header then the tools", () => {
    expect(serverToolList("wsh", tools)).toBe(
      `wsh: 1 tools. For a tool's input schema: search_tools {"query": "<tool name>"}. Then call_tool.\n` +
        "- wsh__shorten_url: Does shorten_url",
    );
  });
});

class DescribedConnector extends FakeConnector {
  constructor(
    accountId: string,
    private about: ServerAbout,
  ) {
    super(accountId, [{ name: "shorten_url", description: "Shorten a URL.", inputSchema: obj() }]);
  }
  describe() {
    return this.about;
  }
}

let h: Harness | undefined;
afterEach(async () => {
  await h?.stop();
  h = undefined;
});

describe("front door", () => {
  test("instructions and the server list use what the connector reports", async () => {
    const c = new DescribedConnector("wsh", {
      description: "Short links and upload links.",
      instructions: "Call shorten_url with a full URL.",
    });
    h = await startFrontDoor([c], { listTools: () => [ref("wsh", "shorten_url")] });
    const client = await h.connect();
    expect(client.getInstructions()).toContain("- wsh (1): Short links and upload links. Tools: shorten_url");
    expect(client.getInstructions()).not.toContain("Call shorten_url");
    const r = await client.callTool({ name: "search_tools", arguments: { server: "wsh" } });
    const text = (r as { content: { text: string }[] }).content[0]?.text ?? "";
    expect(text).toStartWith("wsh: 1 tools. Short links and upload links. For a tool's");
    expect(text).toContain("Call shorten_url with a full URL.");
  });
});
