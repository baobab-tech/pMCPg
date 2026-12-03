// Recent releases and their changes, read once at build time from the GitHub API, so the What's new list
// moves with every release. A failed call returns nothing; the page then shows only the curated entries.
import { GITHUB } from "@/lib/site";

export interface RecentRelease {
  version: string;
  date: string;
  url: string;
  /** Pull request titles from the release notes, without website-only and dependency changes. */
  changes: { title: string; url: string }[];
}

// Changes that matter to someone running pMCPg, not to the website or the build.
const SKIP = /^(Website|Promo|Bump|Revert|Add Dependabot|Catalog: production signing key)\b/i;
const LINE = /^\* (.+?) by @[\w-]+ in (https:\/\/github\.com\/\S+\/pull\/\d+)\s*$/;

export async function recentReleases(count = 4): Promise<RecentRelease[]> {
  try {
    const r = await fetch(`https://api.github.com/repos/baobab-tech/pMCPg/releases?per_page=${count + 2}`, {
      headers: { Accept: "application/vnd.github+json", "User-Agent": "pmcpg-website-build" },
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) return [];
    const list = (await r.json()) as {
      tag_name?: string;
      published_at?: string;
      prerelease?: boolean;
      draft?: boolean;
      body?: string;
    }[];
    return list
      .filter((x) => x.tag_name?.startsWith("v") && !x.prerelease && !x.draft)
      .slice(0, count)
      .map((x) => {
        const tag = x.tag_name as string;
        const changes = (x.body ?? "")
          .split("\n")
          .map((l) => LINE.exec(l.trim()))
          .filter((m): m is RegExpExecArray => !!m && !SKIP.test(m[1] ?? ""))
          .map((m) => ({ title: m[1] as string, url: m[2] as string }));
        return { version: tag.slice(1), date: x.published_at ?? "", url: `${GITHUB}/releases/tag/${tag}`, changes };
      });
  } catch {
    return [];
  }
}
