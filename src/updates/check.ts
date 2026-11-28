// Update check: one request a day to GitHub's latest-release API, from the gateway process.
// The request carries no identifier: no install ID, no version, a generic User-Agent.
// Off with `updates.check: false` in config.yaml or PMCPG_NO_UPDATE_CHECK=1. Plan: docs/plans/update-check.md.

import { type FetchLike, guardedFetch } from "../connectors/guarded-fetch.ts";

export const LATEST_RELEASE_API = "https://api.github.com/repos/baobab-tech/pMCPg/releases/latest";
export const LATEST_RELEASE_PAGE = "https://github.com/baobab-tech/pMCPg/releases/latest";

const FIRST_CHECK_MS = 2 * 60_000;
const INTERVAL_MS = 24 * 60 * 60_000;

export interface UpdateInfo {
  /** Running version. */
  current: string;
  /** Latest released version, or null before the first successful check. */
  latest: string | null;
  /** True when `latest` is newer than `current`. */
  available: boolean;
  /** Release page for `latest`, or the latest-release page. */
  url: string;
  /** False when the check is turned off. */
  enabled: boolean;
}

export interface UpdateCheckerOptions {
  current: string;
  /** Read at every tick, so a Settings change applies without a restart. */
  enabled: () => boolean;
  fetch?: FetchLike;
  now?: () => number;
}

/** Numeric x.y.z compare. A prerelease suffix sorts before its release. Returns >0 when a is newer. */
export function compareVersions(a: string, b: string): number {
  const parse = (v: string) => {
    const [core = "", pre] = v.replace(/^v/, "").split("-", 2);
    return { nums: core.split(".").map((n) => Number.parseInt(n, 10) || 0), pre };
  };
  const x = parse(a);
  const y = parse(b);
  for (let i = 0; i < 3; i++) {
    const d = (x.nums[i] ?? 0) - (y.nums[i] ?? 0);
    if (d) return d;
  }
  if (x.pre && !y.pre) return -1;
  if (!x.pre && y.pre) return 1;
  return 0;
}

export class UpdateChecker {
  private latest: string | null = null;
  private url = LATEST_RELEASE_PAGE;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private readonly fetch: FetchLike;

  constructor(private readonly opts: UpdateCheckerOptions) {
    this.fetch = guardedFetch({ fetch: opts.fetch, timeoutMs: 10_000, maxBytes: 512 * 1024 });
  }

  info(): UpdateInfo {
    const enabled = this.opts.enabled();
    const latest = enabled ? this.latest : null;
    return {
      current: this.opts.current,
      latest,
      available: !!latest && compareVersions(latest, this.opts.current) > 0,
      url: latest ? this.url : LATEST_RELEASE_PAGE,
      enabled,
    };
  }

  /** First check after 2 minutes, then once a day. Never blocks start-up. */
  start(): void {
    this.schedule(FIRST_CHECK_MS);
  }

  stop(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
  }

  /** One check now. Failures keep the last known result. */
  async check(): Promise<void> {
    if (!this.opts.enabled()) return;
    try {
      const res = await this.fetch(LATEST_RELEASE_API, {
        headers: { accept: "application/vnd.github+json", "user-agent": "pmcpg" },
      });
      if (!res.ok) return;
      const body = (await res.json()) as { tag_name?: unknown; html_url?: unknown };
      const tag = typeof body.tag_name === "string" ? body.tag_name : "";
      if (!/^v\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(tag)) return;
      this.latest = tag.slice(1);
      const page = typeof body.html_url === "string" ? body.html_url : "";
      this.url = page.startsWith("https://github.com/baobab-tech/pMCPg/releases/")
        ? page
        : LATEST_RELEASE_PAGE;
    } catch {
      // Offline or blocked: try again tomorrow.
    }
  }

  private schedule(ms: number): void {
    this.timer = setTimeout(() => {
      void this.check().finally(() => this.schedule(INTERVAL_MS));
    }, ms);
    // Don't keep the process alive just for this.
    (this.timer as { unref?: () => void }).unref?.();
  }
}
