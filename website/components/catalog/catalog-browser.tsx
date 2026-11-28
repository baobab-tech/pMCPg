"use client";

// The catalog page body: a Servers tab (search, filters, cards) and a Presets tab. The catalog is shipped
// in the page at build time; nothing is fetched.
import {
  CircleHelpIcon,
  ClockIcon,
  CloudIcon,
  DatabaseIcon,
  ExternalLinkIcon,
  GlobeIcon,
  KeyRoundIcon,
  LaptopIcon,
  LockOpenIcon,
  LogInIcon,
  MapPinIcon,
  MonitorIcon,
  SearchIcon,
  ShieldCheckIcon,
} from "lucide-react";
import { type ComponentType, useEffect, useState } from "react";
import { CopyLine } from "@/components/copy-line";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  APPROVALS_LABEL,
  addTarget,
  type CatalogEntry,
  type CatalogPreset,
  cur,
  TAG_GROUPS,
  type Tag,
  type TagGroup,
  TIER_LABEL,
  TRUST_LABEL,
  type Tier,
  tagsOf,
  words,
} from "@/lib/catalog";
import { cn } from "@/lib/utils";

const TIER_STYLE: Record<Tier, string> = {
  "baobab-built": "border-brand/40 bg-brand-soft text-brand",
  approved: "border-ok/40 bg-ok/10 text-ok",
  community: "text-muted-foreground",
};

export function TierBadge({ tier }: { tier: Tier }) {
  return (
    <span className={cn("rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap", TIER_STYLE[tier])}>
      {TIER_LABEL[tier]}
    </span>
  );
}

type Icon = ComponentType<{ className?: string }>;
const TAG_ICON: Record<string, Icon> = {
  "runs:local": MonitorIcon,
  "runs:cloud": CloudIcon,
  "signin:none": LockOpenIcon,
  "signin:oauth": LogInIcon,
  "signin:header": KeyRoundIcon,
  "retention:zdr": ShieldCheckIcon,
  "retention:limited": ClockIcon,
  "retention:retains": DatabaseIcon,
  "retention:unknown": CircleHelpIcon,
  "region:local": LaptopIcon,
  "region:unknown": CircleHelpIcon,
  "region:global": GlobeIcon,
};
const iconFor = (t: Tag): Icon => TAG_ICON[`${t.group}:${t.value}`] ?? MapPinIcon;

function TagChip({ t }: { t: Tag }) {
  const I = iconFor(t);
  const muted = t.value === "unknown";
  const body = (
    <>
      <I className="size-3.5 shrink-0" aria-hidden />
      {t.label}
    </>
  );
  const cls = cn(
    "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5",
    muted ? "border-dashed text-muted-foreground" : "bg-muted/60",
  );
  return t.href ? (
    <a href={t.href} title={`${t.title}. Source: ${t.href}`} className={cn(cls, "hover:border-brand")}>
      {body}
    </a>
  ) : (
    <span title={t.title} className={cls}>
      {body}
    </span>
  );
}

function Chips({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: string; label: string }[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <fieldset className="flex flex-wrap items-center gap-1.5">
      <legend className="sr-only">{label}</legend>
      <span className="mr-1 w-20 text-xs font-semibold whitespace-nowrap tracking-wide text-muted-foreground uppercase">{label}</span>
      {[{ value: "", label: "All" }, ...options].map((o) => (
        <button
          key={o.value || "all"}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "rounded-full border px-2.5 py-1 text-xs transition-colors outline-none focus-visible:ring-2 focus-visible:ring-brand/30",
            value === o.value ? "border-brand bg-brand-soft text-foreground" : "text-muted-foreground hover:bg-muted",
          )}
        >
          {o.label}
        </button>
      ))}
    </fieldset>
  );
}

export const anchorOf = (name: string) => name.replace(/[^a-z0-9]+/gi, "-");

function EntryCard({ e }: { e: CatalogEntry }) {
  const c = cur(e);
  const add = addTarget(e);
  return (
    <li id={anchorOf(e.name)} tabIndex={-1} className="flex scroll-mt-20 outline-none focus-visible:ring-2 focus-visible:ring-brand/40 flex-col gap-3 rounded-xl border bg-card p-4">
      <div className="flex items-start gap-2">
        <h3 className="min-w-0 flex-1 font-semibold">{e.title ?? e.name}</h3>
        <TierBadge tier={c.tier} />
      </div>
      <p className="text-sm text-muted-foreground">{e.description}</p>
      <ul className="flex flex-wrap gap-1.5 text-xs" aria-label="Facts">
        {tagsOf(e).map((t) => (
          <li key={`${t.group}:${t.value}`}>
            <TagChip t={t} />
          </li>
        ))}
      </ul>
      <p className="flex flex-wrap gap-1.5 text-xs text-muted-foreground">
        {c.trust.map((t) => (
          <span key={t}>{TRUST_LABEL[t]}</span>
        ))}
        {c.privacy === "strict" && <span>· Strict masking</span>}
      </p>
      {add && (
        <div className="mt-auto grid gap-1">
          <span className="text-xs text-muted-foreground">
            {add.kind === "url" ? "Paste in pMCPg → Servers → Add a server" : "pMCPg → Add a server → On this computer"}
          </span>
          <CopyLine text={add.text} />
        </div>
      )}
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span className="font-mono">{e.name}</span>
        {(e.websiteUrl ?? c.source) && (
          <a href={e.websiteUrl ?? c.source} className="inline-flex items-center gap-1 hover:text-foreground">
            Docs <ExternalLinkIcon className="size-3" />
          </a>
        )}
        <span>Reviewed {c.reviewedAt}</span>
      </div>
    </li>
  );
}

const PRIVACY: Record<string, string> = { off: "No masking", standard: "Standard masking", strict: "Strict masking" };

function PresetCard({
  p,
  byName,
  onServer,
}: {
  p: CatalogPreset;
  byName: Map<string, CatalogEntry>;
  onServer: (name: string) => void;
}) {
  return (
    <li id={`preset-${p.id}`} className="scroll-mt-20 rounded-xl border bg-card p-4">
      <h3 className="font-semibold">{p.name}</h3>
      <p className="mt-1 text-sm text-muted-foreground">{p.description}</p>
      <p className="mt-3 flex flex-wrap gap-1.5 text-xs">
        <span className="inline-flex items-center gap-1 rounded-md bg-muted px-1.5 py-0.5">
          <ShieldCheckIcon className="size-3" /> {PRIVACY[p.privacy]}
        </span>
        <span className="rounded-md bg-muted px-1.5 py-0.5">{APPROVALS_LABEL[p.approvals]}</span>
      </p>
      <p className="mt-3 text-sm">
        {p.servers.map((s, i) => (
          <span key={s}>
            {i > 0 && ", "}
            <button
              type="button"
              className="text-brand underline-offset-3 hover:underline"
              onClick={() => onServer(s)}
            >
              {byName.get(s)?.title ?? s}
            </button>
          </span>
        ))}
      </p>
    </li>
  );
}

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]+/gu, " ");

function haystack(e: CatalogEntry): string {
  const c = cur(e);
  return norm(
    [e.name, e.title ?? "", e.description, ...c.categories.map((x) => `${x} ${words(x)}`), ...tagsOf(e).map((t) => t.label)].join(
      " ",
    ),
  );
}

export function CatalogBrowser({ entries, presets }: { entries: CatalogEntry[]; presets: CatalogPreset[] }) {
  const [tab, setTab] = useState("servers");
  // A server picked from a preset: scrolled to once the Servers panel has rendered.
  const [jump, setJump] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [audience, setAudience] = useState("");
  const [category, setCategory] = useState("");
  const [tagFilter, setTagFilter] = useState<Record<TagGroup, string>>({
    runs: "",
    signin: "",
    retention: "",
    region: "",
  });
  const byName = new Map(entries.map((e) => [e.name, e]));

  const asOptions = (xs: string[]) =>
    [...new Set(xs)].map((v) => ({ value: v, label: words(v) })).sort((a, b) => a.label.localeCompare(b.label));
  const audiences = asOptions(entries.flatMap((e) => cur(e).audience));
  const categories = asOptions(entries.flatMap((e) => cur(e).categories));
  const tagOptions = (g: TagGroup) => {
    const seen = new Map<string, string>();
    for (const e of entries) for (const t of tagsOf(e)) if (t.group === g) seen.set(t.value, t.label);
    return [...seen].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label));
  };

  const tokens = norm(query).trim().split(" ").filter(Boolean);
  const shown = entries.filter((e) => {
    const c = cur(e);
    if (audience && !c.audience.includes(audience)) return false;
    if (category && !c.categories.includes(category)) return false;
    const tags = tagsOf(e);
    for (const { group } of TAG_GROUPS) {
      const want = tagFilter[group];
      if (want && !tags.some((t) => t.group === group && t.value === want)) return false;
    }
    if (tokens.length) {
      const h = ` ${haystack(e)} `;
      if (!tokens.every((t) => h.includes(` ${t}`))) return false;
    }
    return true;
  });

  const showServer = (name: string) => {
    setQuery("");
    setAudience("");
    setCategory("");
    setTagFilter({ runs: "", signin: "", retention: "", region: "" });
    setTab("servers");
    setJump(name);
  };

  useEffect(() => {
    if (!jump || tab !== "servers") return;
    // Wait a frame: the panel swap settles the layout after this effect runs.
    const id = requestAnimationFrame(() => {
      const el = document.getElementById(anchorOf(jump));
      el?.scrollIntoView({ block: "start" });
      el?.focus({ preventScroll: true });
      setJump(null);
    });
    return () => cancelAnimationFrame(id);
  }, [jump, tab]);

  return (
    <Tabs value={tab} onValueChange={(v) => setTab(String(v))} className="mt-8">
      <TabsList>
        <TabsTrigger value="servers" className="px-3">
          Servers ({entries.length})
        </TabsTrigger>
        <TabsTrigger value="presets" className="px-3">
          Presets ({presets.length})
        </TabsTrigger>
      </TabsList>

      <TabsContent value="servers" className="mt-4 text-base">
        <div className="relative max-w-2xl">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setQuery("");
            }}
            placeholder="Search servers"
            aria-label="Search servers"
            aria-controls="catalog-results"
            autoComplete="off"
            spellCheck={false}
            className="h-11 w-full rounded-lg border bg-background pr-3 pl-9 text-base outline-none placeholder:text-muted-foreground focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/30 sm:text-sm"
          />
        </div>
        <div className="mt-4 grid gap-2.5">
          <Chips label="For" options={audiences} value={audience} onChange={setAudience} />
          <Chips label="Kind" options={categories} value={category} onChange={setCategory} />
          {TAG_GROUPS.map(({ group, label }) => (
            <Chips
              key={group}
              label={label}
              options={tagOptions(group)}
              value={tagFilter[group]}
              onChange={(v) => setTagFilter((f) => ({ ...f, [group]: v }))}
            />
          ))}
        </div>
        <p className="mt-4 text-sm text-muted-foreground" aria-live="polite">
          {shown.length} of {entries.length} servers
        </p>
        <ul id="catalog-results" className="mt-3 grid gap-3 md:grid-cols-2">
          {shown.map((e) => (
            <EntryCard key={e.name} e={e} />
          ))}
        </ul>
      </TabsContent>

      <TabsContent value="presets" className="mt-4 text-base">
        <p className="max-w-2xl text-sm text-muted-foreground">
          Profile templates for social impact organizations. Each one suggests servers, a masking level and an
          approval preset. Use the servers your organization already has; these are examples. To use one, add its
          servers, then create a profile with that privacy level and approval preset.
        </p>
        <ul className="mt-4 grid gap-3 md:grid-cols-2">
          {presets.map((p) => (
            <PresetCard key={p.id} p={p} byName={byName} onServer={showServer} />
          ))}
        </ul>
      </TabsContent>
    </Tabs>
  );
}
