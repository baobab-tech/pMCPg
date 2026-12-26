// The catalog's review of a server the user runs, matched by what it runs: URL, or exact command.
// Pure: works on entries already verified (CatalogService.reviewed()).

import type { DownstreamTool } from "../connectors/connector.ts";
import type { ServerDef } from "../core/config.ts";
import type { Rule } from "../policy/schema.ts";
import { curation, type Entry } from "./schema.ts";
import { entryToConfig } from "./to-config.ts";
import { catalogToolsHash } from "./tools-hash.ts";

const sameUrl = (a: string, b: string) => a.replace(/\/+$/, "") === b.replace(/\/+$/, "");

/** The entry this server runs, or undefined for servers outside the catalog. */
export function reviewedEntry(entries: readonly Entry[], server: ServerDef | undefined): Entry | undefined {
  if (!server) return undefined;
  if (server.transport !== "stdio")
    return entries.find((e) => e.remotes.some((r) => sameUrl(r.url, server.url)));
  return entries.find((e) => {
    const plan = entryToConfig(e, { prefer: "package" });
    if (!plan.ok || plan.config.server.transport !== "stdio") return false;
    const { command, args } = plan.config.server;
    return command === server.command && args.join("\0") === server.args.join("\0");
  });
}

/** The entry's approval hints. Only "ask" counts: a catalog may add questions, never allow or block a call. */
export function reviewRules(entry: Entry | undefined): Rule[] {
  return (entry && curation(entry).approvalHints?.filter((r) => r.then === "ask")) ?? [];
}

/** Date of the review when the server's tool list no longer matches it; null when it does or no hash was recorded. */
export function changedSinceReview(
  entry: Entry | undefined,
  tools: readonly DownstreamTool[],
): string | null {
  const cur = entry && curation(entry);
  if (!cur?.toolsHash || !tools.length) return null;
  return catalogToolsHash(tools) === cur.toolsHash ? null : cur.reviewedAt;
}
