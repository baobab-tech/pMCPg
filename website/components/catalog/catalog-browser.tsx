"use client";

// The catalog page body: a Servers tab (search, quick filters, icon cards) and a Presets tab. The catalog is
// shipped in the page at build time; nothing is fetched.
import { Popover } from "@base-ui/react/popover";
import {
  CircleCheckIcon,
  CircleHelpIcon,
  ClockIcon,
  CloudIcon,
  DatabaseIcon,
  ExternalLinkIcon,
  GlobeIcon,
  InfoIcon,
  KeyRoundIcon,
  LaptopIcon,
  LeafIcon,
  LockOpenIcon,
  LogInIcon,
  MapPinIcon,
  PlusIcon,
  SearchIcon,
  ShieldCheckIcon,
  SlidersHorizontalIcon,
  UsersIcon,
} from "lucide-react";
import { type ComponentType, type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { CopyLine } from "@/components/copy-line";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  APPROVALS_LABEL,
  addInPmcpgUrl,
  addTarget,
  type CatalogEntry,
  type CatalogPreset,
  cur,
  DEFAULT_PMCPG,
  PMCPG_ADDRESS_KEY,
  parsePmcpgAddress,
  TAG_DEFS,
  TAG_GROUPS,
  type Tag,
  type TagGroup,
  TIER_LABEL,
  TIER_TITLE,
  TRUST_LABEL,
  type Tier,
  type Tone,
  tagsOf,
  words,
} from "@/lib/catalog";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------------------------- icons

type Icon = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;

const TONE: Record<Tone, string> = {
  good: "border-ok/40 bg-ok/10 text-ok",
  caution: "border-warn/40 bg-warn/10 text-warn",
  bad: "border-destructive/40 bg-destructive/10 text-destructive",
  neutral: "border-border bg-muted/60 text-muted-foreground",
  accent: "border-brand/40 bg-brand-soft text-brand",
};

/** Icon or short text for a tag. Region EU/US are text badges. */
const TAG_FACE: Record<string, Icon | string> = {
  "runs:local": LaptopIcon,
  "runs:cloud": CloudIcon,
  "signin:none": LockOpenIcon,
  "signin:oauth": LogInIcon,
  "signin:header": KeyRoundIcon,
  "retention:zdr": ShieldCheckIcon,
  "retention:limited": ClockIcon,
  "retention:retains": DatabaseIcon,
  "retention:unknown": CircleHelpIcon,
  "region:eu": "EU",
  "region:us": "US",
  "region:global": GlobeIcon,
  "region:other": MapPinIcon,
  "region:unknown": CircleHelpIcon,
  "region:local": LaptopIcon,
};

const TIER_FACE: Record<Tier, { icon: Icon; tone: Tone }> = {
  "baobab-built": { icon: LeafIcon, tone: "accent" },
  approved: { icon: CircleCheckIcon, tone: "good" },
  community: { icon: UsersIcon, tone: "neutral" },
};

/**
 * A 26px icon square with a plain-words tooltip. Opens on hover, keyboard focus and tap; Escape or a tap
 * elsewhere closes it. The text is also the button's aria-label.
 */
function IconTip({
  face,
  tone,
  title,
  href,
  className,
}: {
  face: Icon | string;
  tone: Tone;
  title: string;
  /** Renders a link that opens in a new tab instead of a button. */
  href?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);
  // Keep the bubble inside the viewport: shift it when an edge icon would push it off screen.
  const tip = useRef<HTMLSpanElement>(null);
  const [shift, setShift] = useState(0);
  useLayoutEffect(() => {
    if (!open || !tip.current) return setShift(0);
    const r = tip.current.getBoundingClientRect();
    const margin = 8;
    if (r.left < margin) setShift(margin - r.left);
    else if (r.right > document.documentElement.clientWidth - margin) setShift(document.documentElement.clientWidth - margin - r.right);
  }, [open]);
  const Face = face;
  const shared = {
    "aria-label": title,
    "aria-describedby": open ? id : undefined,
    onMouseEnter: () => setOpen(true),
    onMouseLeave: () => setOpen(false),
    onFocus: () => setOpen(true),
    onBlur: () => setOpen(false),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    },
    className: cn(
      "grid size-[26px] place-items-center rounded-md border text-[11px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-brand/40",
      TONE[tone],
      className,
    ),
  };
  const body = typeof Face === "string" ? Face : <Face className="size-3.5" aria-hidden />;
  return (
    <span ref={ref} className="relative inline-flex">
      {href ? (
        <a href={href} target="_blank" rel="noreferrer noopener" {...shared}>
          {body}
        </a>
      ) : (
        <button type="button" onClick={() => setOpen((o) => !o)} {...shared}>
          {body}
        </button>
      )}
      {open && (
        <span
          ref={tip}
          id={id}
          role="tooltip"
          style={{ translate: `calc(-50% + ${shift}px) 0` }}
          className="absolute bottom-full left-1/2 z-30 mb-1.5 w-max max-w-60 rounded-md border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-md"
        >
          {title}
        </span>
      )}
    </span>
  );
}

function TagIcon({ t }: { t: Tag }) {
  return <IconTip face={TAG_FACE[`${t.group}:${t.value}`] ?? CircleHelpIcon} tone={t.tone} title={t.title} />;
}

export function TierIcon({ tier }: { tier: Tier }) {
  const f = TIER_FACE[tier];
  return <IconTip face={f.icon} tone={f.tone} title={TIER_TITLE[tier]} />;
}

/** Static icon square for the legend (no tooltip: the text sits beside it). */
function Swatch({ face, tone }: { face: Icon | string; tone: Tone }) {
  const Face = face;
  return (
    <span
      aria-hidden
      className={cn("grid size-[26px] shrink-0 place-items-center rounded-md border text-[11px] font-semibold", TONE[tone])}
    >
      {typeof Face === "string" ? Face : <Face className="size-3.5" />}
    </span>
  );
}

// --------------------------------------------------------------------------------------------- legend

const GROUP_TITLE: Record<TagGroup, string> = {
  runs: "Where it runs",
  signin: "How you sign in",
  retention: "What data is kept",
  region: "Where it's hosted",
};

const LEGEND: { title: string; rows: { face: Icon | string; tone: Tone; text: string }[] }[] = [
  {
    title: "Who checked it",
    rows: (["baobab-built", "approved", "community"] as const).map((t) => ({
      face: TIER_FACE[t].icon,
      tone: TIER_FACE[t].tone,
      text: TIER_TITLE[t],
    })),
  },
  {
    title: "Adding a server",
    rows: [{ face: PlusIcon, tone: "accent", text: "Opens pMCPg on this computer to add the server. Not running? Start it first." }],
  },
  ...TAG_GROUPS.map(({ group }) => ({
    title: GROUP_TITLE[group],
    rows: Object.entries(TAG_DEFS[group]).map(([v, d]) => ({
      face: TAG_FACE[`${group}:${v}`] ?? CircleHelpIcon,
      tone: d.tone,
      text: d.title,
    })),
  })),
];

const popupClass =
  "z-50 rounded-xl border bg-popover p-4 text-sm text-popover-foreground shadow-lg outline-none transition-opacity data-[ending-style]:opacity-0 data-[starting-style]:opacity-0";

function AddressSetting({ address, onSave }: { address: string; onSave: (a: string) => void }) {
  const [draft, setDraft] = useState(address);
  const [error, setError] = useState(false);
  useEffect(() => setDraft(address), [address]);
  const save = () => {
    const ok = parsePmcpgAddress(draft);
    setError(!ok);
    if (ok) onSave(ok);
  };
  return (
    <section className="mt-5 border-t pt-4">
      <label htmlFor="pmcpg-address" className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        Your pMCPg address
      </label>
      <p className="mt-1 text-xs text-muted-foreground">
        The + button on each card opens this address. Change it only if you run pMCPg on another port. It is saved in
        this browser.
      </p>
      <div className="mt-2 flex gap-2">
        <input
          id="pmcpg-address"
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            setError(false);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") save();
          }}
          spellCheck={false}
          autoComplete="off"
          aria-invalid={error}
          aria-describedby={error ? "pmcpg-address-error" : undefined}
          className="h-8 min-w-0 flex-1 rounded-md border bg-background px-2 font-mono text-xs outline-none focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/30"
        />
        <button
          type="button"
          onClick={save}
          className="h-8 rounded-md border px-2.5 text-xs outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-brand/30"
        >
          Save
        </button>
      </div>
      {error && (
        <p id="pmcpg-address-error" className="mt-1 text-xs text-destructive">
          Use an address on this computer with a port, like {DEFAULT_PMCPG}.
        </p>
      )}
    </section>
  );
}

function Legend({ address, onAddress }: { address: string; onAddress: (a: string) => void }) {
  return (
    <Popover.Root>
      <Popover.Trigger className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-sm text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-brand/30">
        <InfoIcon className="size-4" aria-hidden />
        <span className="hidden sm:inline">What do these mean?</span>
        <span className="sm:hidden">Legend</span>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="bottom" align="end" sideOffset={6} className="z-50">
          <Popover.Popup className={cn(popupClass, "max-h-[70vh] w-[min(26rem,calc(100vw-2rem))] overflow-y-auto")}>
            <Popover.Title className="font-semibold">What the icons mean</Popover.Title>
            <Popover.Description className="mt-1 text-xs text-muted-foreground">
              Hover over or tap an icon on a card to read it there. Colour shows privacy: green is good, amber needs
              care, red keeps your data, grey is neutral or unknown.
            </Popover.Description>
            {LEGEND.map((g) => (
              <section key={g.title} className="mt-4">
                <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{g.title}</h3>
                <ul className="mt-2 grid gap-2">
                  {g.rows.map((r) => (
                    <li key={r.text} className="flex items-start gap-2.5">
                      <Swatch face={r.face} tone={r.tone} />
                      <span className="pt-0.5 text-sm">{r.text}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            <AddressSetting address={address} onSave={onAddress} />
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

// -------------------------------------------------------------------------------------------- filters

interface Filters {
  audience: string;
  category: string;
  runs: string;
  signin: string;
  /** A retention value, or "low" for zdr + limited. */
  retention: string;
  region: string;
}
const NO_FILTERS: Filters = { audience: "", category: "", runs: "", signin: "", retention: "", region: "" };

const QUICK: { label: string; key: keyof Filters; value: string }[] = [
  { label: "Social impact", key: "audience", value: "social-impact" },
  { label: "Local", key: "runs", value: "local" },
  { label: "No sign-in", key: "signin", value: "none" },
  { label: "Little or no data kept", key: "retention", value: "low" },
  { label: "EU", key: "region", value: "eu" },
];

function matches(e: CatalogEntry, f: Filters): boolean {
  const c = cur(e);
  if (f.audience && !c.audience.includes(f.audience)) return false;
  if (f.category && !c.categories.includes(f.category)) return false;
  const tags = tagsOf(e);
  const has = (g: TagGroup, v: string) => tags.some((t) => t.group === g && t.value === v);
  if (f.runs && !has("runs", f.runs)) return false;
  if (f.signin && !has("signin", f.signin)) return false;
  if (f.retention === "low") {
    if (!has("retention", "zdr") && !has("retention", "limited")) return false;
  } else if (f.retention && !has("retention", f.retention)) return false;
  if (f.region && !has("region", f.region)) return false;
  return true;
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "rounded-full border px-3 py-1 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-brand/30",
        on ? "border-brand bg-brand-soft text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

function MoreFilters({
  entries,
  filters,
  set,
}: {
  entries: CatalogEntry[];
  filters: Filters;
  set: (k: keyof Filters, v: string) => void;
}) {
  const opts = (xs: string[]) =>
    [...new Set(xs)].map((v) => ({ value: v, label: words(v) })).sort((a, b) => a.label.localeCompare(b.label));
  const groups: { key: keyof Filters; label: string; options: { value: string; label: string }[] }[] = [
    { key: "audience", label: "For", options: opts(entries.flatMap((e) => cur(e).audience)) },
    { key: "category", label: "Kind", options: opts(entries.flatMap((e) => cur(e).categories)) },
    ...TAG_GROUPS.map(({ group, label }) => ({
      key: group as keyof Filters,
      label,
      options: Object.entries(TAG_DEFS[group])
        .filter(([v]) => !(group === "region" && v === "local"))
        .map(([value, d]) => ({ value, label: d.label }))
        .concat(group === "retention" ? [{ value: "low", label: "Little or no data kept" }] : []),
    })),
  ];
  const count = (Object.keys(filters) as (keyof Filters)[]).filter(
    (k) => filters[k] && !QUICK.some((q) => q.key === k && q.value === filters[k]),
  ).length;
  return (
    <Popover.Root>
      <Popover.Trigger
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-brand/30",
          count ? "border-brand text-foreground" : "text-muted-foreground",
        )}
      >
        <SlidersHorizontalIcon className="size-3.5" aria-hidden />
        More{count ? ` (${count})` : ""}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="bottom" align="start" sideOffset={6} className="z-50">
          <Popover.Popup className={cn(popupClass, "max-h-[70vh] w-[min(34rem,calc(100vw-2rem))] overflow-y-auto")}>
            <Popover.Title className="sr-only">More filters</Popover.Title>
            <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
              {groups.map((g) => (
                <fieldset key={g.key}>
                  <legend className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{g.label}</legend>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {[{ value: "", label: "Any" }, ...g.options].map((o) => (
                      <button
                        key={o.value || "any"}
                        type="button"
                        aria-pressed={filters[g.key] === o.value}
                        onClick={() => set(g.key, o.value)}
                        className={cn(
                          "rounded-md border px-2 py-0.5 text-xs outline-none focus-visible:ring-2 focus-visible:ring-brand/30",
                          filters[g.key] === o.value
                            ? "border-brand bg-brand-soft text-foreground"
                            : "border-transparent text-muted-foreground hover:bg-muted hover:text-foreground",
                        )}
                      >
                        {o.label}
                      </button>
                    ))}
                  </div>
                </fieldset>
              ))}
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

// ---------------------------------------------------------------------------------------------- cards

export const anchorOf = (name: string) => name.replace(/[^a-z0-9]+/gi, "-");

function EntryCard({ e, address }: { e: CatalogEntry; address: string }) {
  const c = cur(e);
  const add = addTarget(e);
  return (
    <li
      id={anchorOf(e.name)}
      tabIndex={-1}
      className="flex min-w-0 scroll-mt-20 flex-col gap-3 rounded-xl border bg-card p-4 outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
    >
      <div className="flex items-start gap-2">
        <h3 className="min-w-0 flex-1 font-semibold">{e.title ?? e.name}</h3>
        <TierIcon tier={c.tier} />
      </div>
      <p className="text-sm text-muted-foreground">{e.description}</p>
      <p className="sr-only">
        {TIER_LABEL[c.tier]}. {c.trust.map((t) => TRUST_LABEL[t]).join(". ")}.
      </p>
      {add && (
        <div className="mt-auto grid grid-cols-[minmax(0,1fr)] gap-1">
          <span className="text-xs text-muted-foreground">
            {add.kind === "url" ? "Paste in pMCPg → Servers → Add a server" : "pMCPg → Add a server → On this computer"}
          </span>
          <div className="flex items-center gap-2">
            <CopyLine text={add.text} className="min-w-0 flex-1" />
            <IconTip
              face={PlusIcon}
              tone="accent"
              title="Add to pMCPg on this computer"
              href={addInPmcpgUrl(address, e.name)}
              className="size-11 rounded-xl [&_svg]:size-4"
            />
          </div>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-1.5">
        <ul className="flex flex-wrap gap-1.5" aria-label="About this server">
          {tagsOf(e).map((t) => (
            <li key={`${t.group}:${t.value}`}>
              <TagIcon t={t} />
            </li>
          ))}
        </ul>
        <span className="ml-auto flex flex-wrap gap-x-3 text-xs text-muted-foreground">
          {c.retentionSource && (
            <a href={c.retentionSource} className="inline-flex items-center gap-1 hover:text-foreground">
              Data policy <ExternalLinkIcon className="size-3" aria-hidden />
            </a>
          )}
          {(e.websiteUrl ?? c.source) && (
            <a href={e.websiteUrl ?? c.source} className="inline-flex items-center gap-1 hover:text-foreground">
              Docs <ExternalLinkIcon className="size-3" aria-hidden />
            </a>
          )}
        </span>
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
    <li id={`preset-${p.id}`} className="min-w-0 scroll-mt-20 rounded-xl border bg-card p-4">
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
            <button type="button" className="text-brand underline-offset-3 hover:underline" onClick={() => onServer(s)}>
              {byName.get(s)?.title ?? s}
            </button>
          </span>
        ))}
      </p>
    </li>
  );
}

// ----------------------------------------------------------------------------------------------- page

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]+/gu, " ");

function haystack(e: CatalogEntry): string {
  const c = cur(e);
  return norm(
    [
      e.name,
      e.title ?? "",
      e.description,
      ...c.categories.map((x) => `${x} ${words(x)}`),
      ...tagsOf(e).map((t) => t.label),
    ].join(" "),
  );
}

export function CatalogBrowser({ entries, presets }: { entries: CatalogEntry[]; presets: CatalogPreset[] }) {
  const [tab, setTab] = useState("servers");
  // A server picked from a preset: scrolled to once the Servers panel has rendered.
  const [jump, setJump] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  // Read after mount: the static page renders the default link first.
  const [address, setAddress] = useState(DEFAULT_PMCPG);
  useEffect(() => {
    try {
      const saved = parsePmcpgAddress(localStorage.getItem(PMCPG_ADDRESS_KEY) ?? "");
      if (saved) setAddress(saved);
    } catch {
      // Storage blocked: keep the default.
    }
  }, []);
  const saveAddress = (a: string) => {
    setAddress(a);
    try {
      if (a === DEFAULT_PMCPG) localStorage.removeItem(PMCPG_ADDRESS_KEY);
      else localStorage.setItem(PMCPG_ADDRESS_KEY, a);
    } catch {
      // Storage blocked: the address lasts for this visit only.
    }
  };
  const byName = new Map(entries.map((e) => [e.name, e]));
  const sorted = [...entries].sort((a, b) => (a.title ?? a.name).localeCompare(b.title ?? b.name, "en"));
  const set = (k: keyof Filters, v: string) => setFilters((f) => ({ ...f, [k]: v }));

  const tokens = norm(query).trim().split(" ").filter(Boolean);
  const shown = sorted.filter((e) => {
    if (!matches(e, filters)) return false;
    if (!tokens.length) return true;
    const h = ` ${haystack(e)} `;
    return tokens.every((t) => h.includes(` ${t}`));
  });
  const active = tokens.length > 0 || Object.values(filters).some(Boolean);
  const clear = () => {
    setQuery("");
    setFilters(NO_FILTERS);
  };

  const showServer = (name: string) => {
    clear();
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
        <div className="flex gap-2">
          <div className="relative min-w-0 flex-1">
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
          <Legend address={address} onAddress={saveAddress} />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-1.5" role="group" aria-label="Filters">
          {QUICK.map((q) => (
            <Chip
              key={q.label}
              on={filters[q.key] === q.value}
              onClick={() => set(q.key, filters[q.key] === q.value ? "" : q.value)}
            >
              {q.label}
            </Chip>
          ))}
          <MoreFilters entries={entries} filters={filters} set={set} />
        </div>
        <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
          <PlusIcon className="size-3.5 text-brand" aria-hidden />
          <span className="sr-only">The plus button</span>
          opens pMCPg on this computer. Not running? Start it first.
        </p>
        <p className="mt-3 flex items-center gap-3 text-sm text-muted-foreground" aria-live="polite">
          <span>
            {shown.length} of {entries.length}
          </span>
          {active && (
            <button type="button" onClick={clear} className="text-brand underline-offset-3 hover:underline">
              Clear
            </button>
          )}
        </p>
        <ul id="catalog-results" className="mt-3 grid gap-3 md:grid-cols-2">
          {shown.map((e) => (
            <EntryCard key={e.name} e={e} address={address} />
          ))}
        </ul>
        {!shown.length && <p className="mt-6 text-sm text-muted-foreground">No server matches. Try fewer filters.</p>}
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
