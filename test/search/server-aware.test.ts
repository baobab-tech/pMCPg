import { describe, expect, test } from "bun:test";
import type { ToolRef } from "../../src/core/types.ts";
import { MiniSearchToolIndex } from "../../src/search/minisearch-index.ts";

function tool(accountId: string, toolName: string, description: string, title?: string): ToolRef {
  return {
    qualifiedName: `${accountId}__${toolName}`,
    accountId,
    serverId: accountId,
    toolName,
    ...(title ? { title } : {}),
    description,
    inputSchema: { type: "object", properties: {} },
    hash: `${accountId}-${toolName}`,
    trust: [],
  };
}

// A small knowledge-base server and a large platform server, as on a real gateway.
const BRAIN = [
  tool("office", "read_page", "Read one page by slug or path"),
  tool("office", "list_pages", "All pages of one type, as rows"),
  tool("office", "now", "The current task list: what is due and who owns it"),
  tool("office", "search", "Find pages by words", "Search the brain"),
];
const PLATFORM = [
  ...["list_drains", "get_drain", "update_drain", "create_drain", "test_drain"].map((n) =>
    tool("platform", n, `Manage a log drain: ${n.replace("_", " ")}`),
  ),
  ...Array.from({ length: 20 }, (_, i) =>
    tool("platform", `list_project_thing_${i}`, `List projects and thing ${i}`),
  ),
];
const TRACKER = [
  tool("tracker", "list_projects", "List projects in the workspace"),
  tool("tracker", "list_milestones", "List all milestones in a project"),
];

const ABOUT: Record<string, { description?: string; instructions?: string }> = {
  office: { instructions: "# Office Brain\n\nThe team's knowledge base, as markdown in git." },
  platform: { description: "Hosting platform tools, deployment management." },
};

function index(perServer?: number) {
  const ix = new MiniSearchToolIndex({ about: (id) => ABOUT[id], ...(perServer ? { perServer } : {}) });
  ix.setTools("all", [...BRAIN, ...PLATFORM, ...TRACKER]);
  return ix;
}

const accounts = (hits: ToolRef[]) => hits.map((t) => t.accountId);

describe("server-aware search", () => {
  test("a 5-letter word gets no typo matching: brain does not find drain", () => {
    const hits = index().search("all", "brain", 10);
    expect(hits.length).toBeGreaterThan(0);
    expect(accounts(hits).every((a) => a === "office")).toBe(true);
  });

  test("the server's own description makes its tools findable by topic", () => {
    const hits = index().search("all", "office brain knowledge base", 10);
    expect(accounts(hits).slice(0, 4)).toEqual(["office", "office", "office", "office"]);
    expect(hits.map((t) => t.toolName)).toContain("now");
  });

  test("the account name finds its tools", () => {
    expect(accounts(index().search("all", "office", 5)).every((a) => a === "office")).toBe(true);
  });

  test("perServer caps one account and lets others in", () => {
    const capped = accounts(index(3).search("all", "list projects", 5));
    expect(capped.filter((a) => a === "platform").length).toBeLessThanOrEqual(3);
    expect(capped).toContain("tracker");
    expect(capped.indexOf("tracker")).toBeLessThan(3);
  });

  test("perServer fills from capped accounts when nothing else matches", () => {
    const hits = index(3).search("all", "drain", 5);
    expect(hits).toHaveLength(5);
    expect(accounts(hits).every((a) => a === "platform")).toBe(true);
  });

  test("no cap by default", () => {
    const uncapped = accounts(index().search("all", "list project thing", 10));
    expect(uncapped.filter((a) => a === "platform").length).toBeGreaterThan(3);
  });
});
