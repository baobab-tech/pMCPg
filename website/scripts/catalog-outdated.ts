// Maintainer-only: compare catalog/servers/*.json with the official MCP Registry and list what changed.
// Reads only; a person reviews each change and edits the entry. The gateway never calls the registry.
// Usage: bun scripts/catalog-outdated.ts
import { existsSync, readFileSync } from "node:fs";
import type { Entry } from "../../src/catalog/schema.ts";
import { registryUrl } from "./catalog-import.ts";
import { OUTPUT_FILE, readSources } from "./catalog-lib.ts";

const OFFICIAL = "io.modelcontextprotocol.registry/official";
const EXPIRY_WARNING_DAYS = 30;

interface RegistryResponse {
  server?: {
    version?: string;
    remotes?: { url?: string }[];
    packages?: { registryType?: string; identifier?: string; version?: string }[];
  };
  _meta?: { [OFFICIAL]?: { status?: string } };
}

/** What differs between our entry and the registry's latest version, one line each. */
export function compareEntry(entry: Entry, response: unknown): string[] {
  const { server, _meta } = (response ?? {}) as RegistryResponse;
  if (!server?.version) throw new Error("unexpected registry response");
  const out: string[] = [];
  const status = _meta?.[OFFICIAL]?.status;
  if (status && status !== "active") out.push(`status is ${status}`);
  if (server.version !== entry.version) out.push(`version ${entry.version} -> ${server.version}`);
  for (const r of entry.remotes)
    if (!server.remotes?.some((x) => x.url === r.url)) out.push(`URL no longer listed: ${r.url}`);
  for (const p of entry.packages) {
    const versions = (server.packages ?? [])
      .filter((x) => x.registryType === p.registryType && x.identifier === p.identifier)
      .map((x) => x.version);
    if (!versions.length) out.push(`package no longer listed: ${p.identifier}`);
    else if (!versions.includes(p.version))
      out.push(`package ${p.identifier} ${p.version} -> ${versions.join(", ")}`);
  }
  return out;
}

export interface Report {
  changed: { name: string; changes: string[] }[];
  /** Not in the registry under our name: check these by hand. */
  unlisted: string[];
  failed: { name: string; error: string }[];
}

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

export async function outdated(entries: Entry[], get: Fetch = fetch): Promise<Report> {
  const report: Report = { changed: [], unlisted: [], failed: [] };
  await Promise.all(
    entries.map(async (entry) => {
      const { name } = entry;
      try {
        const res = await get(registryUrl(name), {
          headers: { accept: "application/json" },
          signal: AbortSignal.timeout(20_000),
        });
        if (res.status === 404) {
          report.unlisted.push(name);
          return;
        }
        if (!res.ok) throw new Error(`the registry answered ${res.status}`);
        const changes = compareEntry(entry, await res.json());
        if (changes.length) report.changed.push({ name, changes });
      } catch (e) {
        report.failed.push({ name, error: (e as Error).message });
      }
    }),
  );
  report.changed.sort((a, b) => a.name.localeCompare(b.name, "en"));
  report.failed.sort((a, b) => a.name.localeCompare(b.name, "en"));
  report.unlisted.sort();
  return report;
}

async function main(): Promise<void> {
  const { servers } = readSources();
  const { changed, unlisted, failed } = await outdated(servers);
  console.log(`${changed.length} of ${servers.length} entries differ from the registry.`);
  for (const c of changed) console.log(`- ${c.name}: ${c.changes.join("; ")}`);
  if (unlisted.length) console.log(`\n${unlisted.length} not in the registry, check by hand: ${unlisted.join(", ")}`);
  if (existsSync(OUTPUT_FILE)) {
    const { expires } = JSON.parse(readFileSync(OUTPUT_FILE, "utf8")) as { expires: string };
    const days = Math.floor((Date.parse(expires) - Date.now()) / 86_400_000);
    const note = days < EXPIRY_WARNING_DAYS ? " Rebuild and sign it now." : "";
    console.log(`\nThe signed catalog expires ${expires.slice(0, 10)} (${days} days).${note}`);
  }
  if (failed.length) {
    console.error(`\n${failed.length} could not be checked:`);
    for (const f of failed) console.error(`- ${f.name}: ${f.error}`);
    process.exitCode = 1;
  }
}

if (import.meta.main) await main();
