import { describe, expect, test } from "bun:test";
import type { Entry } from "../../src/catalog/schema.ts";
import { readSources } from "../../website/scripts/catalog-lib.ts";
import { compareEntry, outdated } from "../../website/scripts/catalog-outdated.ts";

const sources = readSources().servers;
const remote = sources.find((e) => e.remotes.length > 0) as Entry;
const local = sources.find((e) => e.packages.length > 0) as Entry;

const response = (e: Entry, server: object = {}, status = "active") => ({
  server: { name: e.name, version: e.version, remotes: e.remotes, packages: e.packages, ...server },
  _meta: { "io.modelcontextprotocol.registry/official": { status } },
});

describe("catalog:outdated", () => {
  test("an unchanged entry reports nothing, even when the registry lists more URLs", () => {
    const remotes = [...remote.remotes, { type: "sse", url: "https://example.com/sse" }];
    expect(compareEntry(remote, response(remote, { remotes }))).toEqual([]);
    expect(compareEntry(local, response(local))).toEqual([]);
  });

  test("reports status, version, URL and package changes", () => {
    expect(compareEntry(remote, response(remote, { version: "99.0.0", remotes: [] }, "deleted"))).toEqual([
      "status is deleted",
      `version ${remote.version} -> 99.0.0`,
      ...remote.remotes.map((r) => `URL no longer listed: ${r.url}`),
    ]);
    const [pkg] = local.packages as [Entry["packages"][number]];
    expect(compareEntry(local, response(local, { packages: [{ ...pkg, version: "99.0.0" }] }))).toEqual([
      `package ${pkg.identifier} ${pkg.version} -> 99.0.0`,
    ]);
    expect(compareEntry(local, response(local, { packages: [] }))).toEqual([
      `package no longer listed: ${pkg.identifier}`,
    ]);
  });

  test("keeps unlisted servers and failed checks apart", async () => {
    const [a, b, c] = sources as [Entry, Entry, Entry];
    const report = await outdated([a, b, c], async (url) => {
      if (url.includes(encodeURIComponent(a.name))) return new Response("", { status: 404 });
      if (url.includes(encodeURIComponent(b.name))) return new Response("", { status: 500 });
      return Response.json({});
    });
    expect(report.unlisted).toEqual([a.name]);
    expect(report.changed).toEqual([]);
    expect(report.failed.map((f) => f.name).sort()).toEqual([b.name, c.name].sort());
  });
});
