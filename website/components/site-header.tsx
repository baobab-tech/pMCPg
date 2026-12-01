import { DownloadIcon, SparklesIcon } from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { GitHubIcon } from "@/components/os-icons";
import { ThemeToggle } from "@/components/theme";
import { latestRelease } from "@/lib/release";
import { GITHUB } from "@/lib/site";

const NAV = [
  { href: "/#how", label: "How it works" },
  { href: "/#privacy", label: "Privacy" },
  { href: "/#teams", label: "Teams" },
  { href: "/catalog/", label: "Catalog" },
  { href: "/help/", label: "Guides" },
  { href: "/why/", label: "Why" },
];

export async function SiteHeader() {
  const release = await latestRelease();
  return (
    <header className="sticky top-0 z-40 border-b bg-background/75 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4 sm:gap-4">
        <Link href="/" className="flex items-center gap-2 font-heading text-[17px] font-bold tracking-tight">
          <Logo />
          pMCPg
        </Link>
        <div className="flex items-center gap-1.5">
          <a
            href="/#download"
            aria-label={`Download v${release.version}`}
            className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs text-brand hover:border-brand"
          >
            v{release.version}
            <DownloadIcon className="size-3.5" />
          </a>
          <a
            href="/#whats-new"
            className="inline-flex animate-wiggle items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 text-xs font-medium whitespace-nowrap text-brand hover:bg-brand hover:text-primary-foreground"
          >
            <SparklesIcon className="size-3.5" />
            What's new
          </a>
        </div>
        <nav className="ml-auto hidden items-center gap-5 text-sm text-muted-foreground md:flex">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="hover:text-foreground">
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1 md:ml-2">
          <Link
            href="/why/"
            className="hidden rounded-lg px-2.5 py-1.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground sm:block md:hidden"
          >
            Why
          </Link>
          <a
            href={GITHUB}
            aria-label="GitHub"
            title="GitHub"
            className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <GitHubIcon className="size-4.5" />
          </a>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
