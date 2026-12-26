import { ArrowRightIcon } from "lucide-react";
import Link from "next/link";
import { Section } from "@/components/sections";
import { recentReleases } from "@/lib/recent-releases";
import { GITHUB } from "@/lib/site";

const link = "text-brand underline underline-offset-3";

// Plain-words entries by version, newest first. A release without an entry here shows its release-note
// titles instead, so the list never stops at an old version. Add a line here when you want better words.
const PLAIN: Record<string, React.ReactNode[]> = {
  "0.1.10": [
    <>
      Every connector in the{" "}
      <Link href="/catalog/" className={link}>
        catalog
      </Link>{" "}
      went through a security review. Descriptions now say what each one can delete, send or spend.
    </>,
    <>pMCPg asks you before risky calls to catalog connectors, like showing a password, moving money or deleting data.</>,
    <>Find a connection by name on the Connections page.</>,
  ],
  "0.1.9": [
    <>Sign-ins stay signed in after your computer sleeps. pMCPg no longer loses a refresh around sleep and wake.</>,
    <>
      Search finds tools by the connector they belong to, so "brain" finds your knowledge base. One big connector can
      no longer fill every result.
    </>,
  ],
  "0.1.8": [
    <>
      Your AI can ask for every tool of one connector at once. Tools that work together, like list, get and update,
      turn up as a set.
    </>,
    <>
      A{" "}
      <Link href="/catalog/" className={link}>
        catalog of checked connectors
      </Link>
      , signed by us. Pick one in the web UI to add it.
    </>,
    <>pMCPg tells you when a new version is out. It checks once a day, sends nothing about you, and you can turn it off.</>,
  ],
  "0.1.7": [
    <>
      Skills: keep a library of{" "}
      <Link href="/help/skills/" className={link}>
        Agent Skills
      </Link>{" "}
      and choose which profile gets which.
    </>,
    <>
      <Link href="/help/export-import-servers/" className={link}>
        Export your server list
      </Link>{" "}
      for Claude Desktop, Claude Code, VS Code, Gemini CLI, Zed and more, or import one.
    </>,
  ],
};

/** At most this many lines, newest release first. */
const MAX_ITEMS = 8;

export async function WhatsNew() {
  const releases = await recentReleases();
  // Offline build: fall back to the curated versions, newest first.
  const versions = releases.length
    ? releases
    : Object.keys(PLAIN).map((version) => ({ version, date: "", url: `${GITHUB}/releases/tag/v${version}`, changes: [] }));
  const items = versions
    .flatMap((r) =>
      (PLAIN[r.version] ?? r.changes.map((c) => <>{c.title}</>)).map((text, i) => ({
        key: `${r.version}-${i}`,
        version: r.version,
        url: r.url,
        text,
      })),
    )
    .slice(0, MAX_ITEMS);

  return (
    <Section id="whats-new" eyebrow="What's new" title="Recent changes">
      <ul className="grid max-w-3xl gap-3">
        {items.map((it, i) => (
          <li key={it.key} className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-baseline gap-3 text-sm">
            <a
              href={it.url}
              className={
                i > 0 && items[i - 1]?.version === it.version
                  ? "invisible font-mono text-xs"
                  : "justify-self-start rounded-full border px-2 py-0.5 font-mono text-xs text-muted-foreground hover:border-brand hover:text-brand"
              }
              aria-hidden={i > 0 && items[i - 1]?.version === it.version ? true : undefined}
              tabIndex={i > 0 && items[i - 1]?.version === it.version ? -1 : undefined}
            >
              v{it.version}
            </a>
            <span className="text-muted-foreground">{it.text}</span>
          </li>
        ))}
      </ul>
      <a href={`${GITHUB}/releases`} className="group mt-5 inline-flex items-center gap-1 text-sm font-medium text-brand">
        Every release, in full, on GitHub
        <ArrowRightIcon className="size-4 transition-transform group-hover:translate-x-0.5" />
      </a>
    </Section>
  );
}
