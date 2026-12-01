import { ArrowRightIcon } from "lucide-react";
import Link from "next/link";
import { Section } from "@/components/sections";
import { GITHUB } from "@/lib/site";

// The last two releases, in plain words. Add the newest at the top and drop the oldest.
const RELEASES: { version: string; date: string; items: React.ReactNode[] }[] = [
  {
    version: "0.1.8",
    date: "1 Dec 2026",
    items: [
      <>
        Your AI can ask for every tool of one connector at once, with what the connector says it is for and how to use
        it. Tools that work together, like list, get and update, now turn up as a set.
      </>,
      <>Menus show each connector's own description and whole tool descriptions, no longer cut short.</>,
      <>
        A <Link href="/catalog/" className="text-brand underline underline-offset-3">catalog of 53 checked connectors</Link>,
        signed by us. Pick one in the web UI to add it.
      </>,
      <>pMCPg tells you when a new version is out. It checks once a day, sends nothing about you, and you can turn it off.</>,
    ],
  },
  {
    version: "0.1.7",
    date: "27 Nov 2026",
    items: [
      <>
        Skills: keep a library of{" "}
        <Link href="/help/skills/" className="text-brand underline underline-offset-3">Agent Skills</Link> and choose
        which profile gets which. Every connected AI app can use them.
      </>,
      <>
        <Link href="/help/export-import-servers/" className="text-brand underline underline-offset-3">
          Export your server list
        </Link>{" "}
        for Claude Desktop, Claude Code, VS Code, Gemini CLI, Zed and more, or import one.
      </>,
    ],
  },
];

export function WhatsNew() {
  return (
    <Section id="whats-new" eyebrow="What's new" title="Recent releases">
      <div className="grid gap-4 md:grid-cols-2">
        {RELEASES.map((r, i) => (
          <div key={r.version} className={i === 0 ? "rounded-2xl border border-brand/40 bg-card p-6" : "rounded-2xl border bg-card p-6"}>
            <p className="flex items-baseline gap-2">
              <a
                href={`${GITHUB}/releases/tag/v${r.version}`}
                className="font-heading text-lg font-bold tracking-tight hover:text-brand"
              >
                v{r.version}
              </a>
              <span className="text-xs text-muted-foreground">{r.date}</span>
            </p>
            <ul className="mt-3 grid gap-2.5 text-sm text-muted-foreground">
              {r.items.map((item, j) => (
                <li key={j} className="flex gap-2.5">
                  <span className="mt-2 size-1.5 shrink-0 rounded-full bg-brand" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <a
        href={`${GITHUB}/releases`}
        className="group mt-5 inline-flex items-center gap-1 text-sm font-medium text-brand"
      >
        Every release, in full, on GitHub
        <ArrowRightIcon className="size-4 transition-transform group-hover:translate-x-0.5" />
      </a>
    </Section>
  );
}
