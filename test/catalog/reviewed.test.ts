// biome-ignore-all lint/suspicious/noThenProperty: rules use `then` (the config.yaml syntax); values are strings
import { describe, expect, test } from "bun:test";
import { changedSinceReview, reviewedEntry, reviewRules } from "../../src/catalog/reviewed.ts";
import { CatalogFile, CURATION_KEY, type Entry } from "../../src/catalog/schema.ts";
import { entryToConfig } from "../../src/catalog/to-config.ts";
import { catalogToolsHash } from "../../src/catalog/tools-hash.ts";
import { ProfileDef, ServerDef } from "../../src/core/config.ts";
import { decide } from "../../src/policy/decide.ts";
import { sampleCatalog } from "../fixtures/catalog-sample.ts";

const entries = CatalogFile.parse(sampleCatalog()).servers;
const [remote, local] = entries as [Entry, Entry];
const http = (url: string) => ServerDef.parse({ transport: "http", url });
const withCuration = (e: Entry, over: object): Entry => ({
  ...e,
  _meta: { [CURATION_KEY]: { ...e._meta[CURATION_KEY], ...over } },
});

describe("reviewedEntry", () => {
  test("matches a remote server by URL, with or without a trailing slash", () => {
    expect(reviewedEntry(entries, http("https://mcp.linear.app/mcp"))).toBe(remote);
    expect(reviewedEntry(entries, http("https://mcp.linear.app/mcp/"))).toBe(remote);
    expect(reviewedEntry(entries, http("https://mcp.linear.app.evil.example/mcp"))).toBeUndefined();
    expect(reviewedEntry(entries, undefined)).toBeUndefined();
  });

  test("matches a package at the reviewed version only", () => {
    const plan = entryToConfig(local);
    if (!plan.ok || plan.config.server.transport !== "stdio") throw new Error("expected a stdio server");
    const { server } = plan.config;
    expect(reviewedEntry(entries, server)).toBe(local);
    expect(reviewedEntry(entries, { ...server, args: [...server.args, "--other"] })).toBeUndefined();
  });
});

describe("approval hints", () => {
  const hinted = withCuration(remote, {
    approvalHints: [
      { when: { tool: "get_secret" }, then: "ask", reason: "Returns a password." },
      { when: {}, then: "allow" },
      { when: {}, then: "deny" },
    ],
  });
  const catalogRules = reviewRules(hinted);
  const tool = {
    qualifiedName: "linear__get_secret",
    toolName: "get_secret",
    trust: ["private-data" as const],
    annotations: { readOnlyHint: true },
  };
  const run = (policy: object, extra: object = {}) =>
    decide({ profile: ProfileDef.parse({ policy, ...extra }), tool, catalogRules });

  test("only ask rules count", () => {
    expect(catalogRules).toHaveLength(1);
    expect(reviewRules(undefined)).toEqual([]);
  });

  test("ask before the preset, after the user's own rules, and never with the open preset", () => {
    expect(run({ preset: "balanced" })).toEqual({
      outcome: "ask",
      reason: "Returns a password.",
      rule: "catalog #1",
    });
    expect(run({ preset: "balanced", rules: [{ when: { tool: "get_secret" }, then: "allow" }] }).rule).toBe(
      "custom #1",
    );
    expect(run({ preset: "open" }).outcome).toBe("allow");
    expect(run({ preset: "balanced" }, { deny: ["linear__*"] }).outcome).toBe("deny");
  });
});

describe("changedSinceReview", () => {
  const tools = [{ name: "a", description: "Reads.", inputSchema: { type: "object" } }];
  const reviewed = withCuration(remote, { toolsHash: catalogToolsHash(tools) });

  test("gives the review date only when the tool list differs", () => {
    expect(changedSinceReview(reviewed, tools)).toBeNull();
    expect(
      changedSinceReview(
        reviewed,
        tools.map((t) => ({ ...t, description: "Sends." })),
      ),
    ).toBe("2026-11-01");
  });

  test("says nothing without a recorded hash or a tool list", () => {
    expect(changedSinceReview(local, tools)).toBeNull();
    expect(changedSinceReview(reviewed, [])).toBeNull();
    expect(changedSinceReview(undefined, tools)).toBeNull();
  });
});
