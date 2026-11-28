// Types and labels for /catalog/. The prebuild check has already validated catalog.json against
// src/catalog/schema.ts; these types cover the fields the page shows, so the Next build does not compile
// the gateway's sources. The loader is in catalog-load.ts (server only).

export const CURATION_KEY = "io.pmcpg/curation";
export const CATALOG_PATH = "/catalog/v1/catalog.json";

export type Tier = "baobab-built" | "approved" | "community";
export type Retention = "zdr" | "limited" | "retains" | "unknown";
export type Region = "us" | "eu" | "global" | "other";
export type Trust = "local" | "private-data" | "external-content" | "can-send";

export interface CatalogEntry {
  name: string;
  title?: string;
  description: string;
  version: string;
  websiteUrl?: string;
  repository?: { url: string };
  packages: {
    registryType: "npm" | "pypi" | "oci" | "mcpb";
    identifier: string;
    version: string;
    packageArguments: ({ type: "positional"; value: string } | { type: "named"; name: string; value?: string })[];
    environmentVariables: { name: string; isSecret: boolean; isRequired: boolean }[];
  }[];
  remotes: { type: string; url: string; headers: { name: string }[] }[];
  _meta: {
    [CURATION_KEY]: {
      tier: Tier;
      reviewedAt: string;
      reviewedBy: string;
      source?: string;
      auth: { type: "none" | "oauth" | "header"; registration?: string; credentials: string[] };
      trust: Trust[];
      privacy: "off" | "standard" | "strict";
      audience: string[];
      categories: string[];
      samplePrompt?: string;
      dataRetention: Retention;
      retentionSource?: string;
      retentionNote?: string;
      regions: Region[];
    };
  };
}

export interface CatalogPreset {
  id: string;
  name: string;
  description: string;
  audience: string[];
  servers: string[];
  privacy: "off" | "standard" | "strict";
  approvals: "open" | "balanced" | "careful";
}

export interface Catalog {
  serial: number;
  generatedAt: string;
  servers: CatalogEntry[];
  presets: CatalogPreset[];
}

export const cur = (e: CatalogEntry) => e._meta[CURATION_KEY];

export const TIER_LABEL: Record<Tier, string> = {
  "baobab-built": "Built by Baobab",
  approved: "Approved",
  community: "Community",
};

export const TRUST_LABEL: Record<Trust, string> = {
  local: "Runs on your computer",
  "private-data": "Reads private data",
  "external-content": "Reads outside content",
  "can-send": "Can send or change things",
};

export const APPROVALS_LABEL: Record<CatalogPreset["approvals"], string> = {
  open: "Open: no approvals",
  balanced: "Balanced: asks before deleting, or sending after reading outside content",
  careful: "Careful: asks before any change or anything leaves",
};

/** Words for slugs used in audience and categories. Unknown slugs show as-is with dashes as spaces. */
const WORDS: Record<string, string> = {
  general: "Everyone",
  "social-impact": "Social impact",
  developers: "Developers",
  research: "Research",
  "project-management": "Projects",
  docs: "Docs and notes",
  "dev-tools": "Developer tools",
  payments: "Payments",
  crm: "CRM and support",
  "open-data": "Open data",
  design: "Design",
  files: "Files",
  communication: "Communication",
  automation: "Automation",
  databases: "Databases",
  hosting: "Hosting",
  meetings: "Meetings",
  search: "Search",
  "ai-models": "AI models",
  news: "News",
  websites: "Websites",
};
export const words = (slug: string) => WORDS[slug] ?? slug.replace(/-/g, " ");

/** How to add the entry in pMCPg: a URL to paste, or a command for "On this computer". */
export function addTarget(e: CatalogEntry): { kind: "url" | "command"; text: string } | undefined {
  const r = e.remotes.find((x) => x.type === "streamable-http") ?? e.remotes[0];
  if (r) return { kind: "url", text: r.url };
  const p = e.packages[0];
  if (!p) return undefined;
  const args = p.packageArguments.map((a) =>
    a.type === "positional" ? a.value : a.value === undefined ? a.name : `${a.name}=${a.value}`,
  );
  const run: Record<string, string> = {
    npm: `npx -y ${p.identifier}@${p.version}`,
    pypi: `uvx ${p.identifier}==${p.version}`,
    oci: `docker run -i --rm ${p.identifier}:${p.version}`,
    mcpb: p.identifier,
  };
  return { kind: "command", text: [run[p.registryType], ...args].join(" ") };
}

/** Icon tags on each card. Colour carries privacy only; every tag has a plain-words title and label. */
export type TagGroup = "runs" | "signin" | "retention" | "region";
export type Tone = "good" | "caution" | "bad" | "neutral" | "accent";
export interface Tag {
  group: TagGroup;
  value: string;
  /** Short name for filter lists. */
  label: string;
  /** Tooltip and aria-label, in plain words. */
  title: string;
  tone: Tone;
}

export const TAG_GROUPS: { group: TagGroup; label: string }[] = [
  { group: "runs", label: "Runs" },
  { group: "signin", label: "Sign-in" },
  { group: "retention", label: "Data kept" },
  { group: "region", label: "Region" },
];

type Def = Omit<Tag, "group" | "value">;

export const TAG_DEFS: Record<TagGroup, Record<string, Def>> = {
  runs: {
    local: { label: "On your computer", title: "Runs on your own computer", tone: "neutral" },
    cloud: { label: "Cloud", title: "Runs on the operator's servers (in the cloud)", tone: "neutral" },
  },
  signin: {
    none: { label: "No sign-in", title: "No sign-in needed", tone: "neutral" },
    oauth: {
      label: "Sign in (OAuth)",
      title: "Sign in with your account (OAuth): you approve access on the provider's own page",
      tone: "neutral",
    },
    header: {
      label: "API key",
      title: "Needs an API key you paste once; it stays in your keychain",
      tone: "caution",
    },
  },
  retention: {
    zdr: {
      label: "Zero data retention",
      title: "Zero data retention: the operator says it doesn't store what you send",
      tone: "good",
    },
    limited: { label: "Kept for a limited time", title: "Keeps your data for a limited time (see policy)", tone: "caution" },
    retains: { label: "Stores your data", title: "Stores your data; check the policy", tone: "bad" },
    unknown: { label: "Unknown", title: "We couldn't find a clear retention policy", tone: "neutral" },
  },
  region: {
    eu: { label: "EU", title: "Can be hosted in the EU (sometimes only on higher plans)", tone: "accent" },
    us: { label: "US", title: "Hosted in the US", tone: "neutral" },
    global: { label: "Global", title: "Hosted in several regions around the world", tone: "neutral" },
    other: { label: "Other regions", title: "Also hosted outside the US and EU", tone: "neutral" },
    unknown: { label: "Unknown", title: "We couldn't find where it's hosted", tone: "neutral" },
    local: { label: "On your computer", title: "On your computer: the operator hosts nothing", tone: "neutral" },
  },
};

const tag = (group: TagGroup, value: string): Tag => ({ group, value, ...TAG_DEFS[group][value]! });

/** Tags in card order: runs, sign-in, data kept, region. */
export function tagsOf(e: CatalogEntry): Tag[] {
  const c = cur(e);
  const tags: Tag[] = [];
  if (e.packages.length) tags.push(tag("runs", "local"));
  if (e.remotes.length) tags.push(tag("runs", "cloud"));
  tags.push(tag("signin", c.auth.type));
  const retention = tag("retention", c.dataRetention ?? "unknown");
  if (c.retentionNote) retention.title = `${retention.title}. ${c.retentionNote}`;
  tags.push(retention);
  if (!e.remotes.length) tags.push(tag("region", "local"));
  else if (!c.regions?.length) tags.push(tag("region", "unknown"));
  else for (const r of ["eu", "us", "global", "other"] as const) if (c.regions.includes(r)) tags.push(tag("region", r));
  return tags;
}

export const TIER_TITLE: Record<Tier, string> = {
  "baobab-built": "Built and run by Baobab Tech",
  approved: "Approved: run by the vendor; we checked its address and sign-in on the vendor's own docs",
  community: "Community: we reviewed it; someone else runs it",
};

/** The local pMCPg web UI. The site only links to it; it never fetches it. */
export const DEFAULT_PMCPG = "http://127.0.0.1:7431";
export const PMCPG_ADDRESS_KEY = "pmcpg.address";
const LOOPBACK = new Set(["127.0.0.1", "localhost", "[::1]"]);

/** An http loopback origin with a port, such as http://127.0.0.1:7431; undefined for anything else. */
export function parsePmcpgAddress(input: string): string | undefined {
  let u: URL;
  try {
    u = new URL(input.trim());
  } catch {
    return undefined;
  }
  if (u.protocol !== "http:" || !LOOPBACK.has(u.hostname) || !u.port) return undefined;
  if (u.username || u.password || u.search || u.hash || (u.pathname !== "/" && u.pathname !== "")) return undefined;
  return u.origin;
}

/** The "Add to pMCPg" link. Carries the entry name only; pMCPg reads the rest from its own verified copy. */
export const addInPmcpgUrl = (address: string, entryName: string) =>
  `${parsePmcpgAddress(address) ?? DEFAULT_PMCPG}/catalog/add?entry=${encodeURIComponent(entryName)}`;
