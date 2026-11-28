import type { Metadata } from "next";
import Link from "next/link";
import { CatalogBrowser, TierIcon } from "@/components/catalog/catalog-browser";
import { CATALOG_PATH } from "@/lib/catalog";
import { loadCatalog } from "@/lib/catalog-load";
import { GITHUB } from "@/lib/site";

export const metadata: Metadata = {
  title: "Catalog",
  description:
    "MCP servers reviewed by Baobab Tech, with sign-in type, data retention, region and presets for social impact organizations.",
};

export default function CatalogPage() {
  const catalog = loadCatalog();
  return (
    <main className="mx-auto max-w-5xl px-4 py-14">
      <h1 className="text-[clamp(1.8rem,4vw,2.6rem)] font-bold tracking-tight">Catalog</h1>
      <p className="mt-2 max-w-2xl text-muted-foreground">
        MCP servers we read the docs for: how each one signs in, what it can reach, what the operator keeps and
        where. Copy a server&apos;s address into pMCPg to add it: see{" "}
        <Link className="text-brand underline underline-offset-3" href="/help/add-server-by-url/">
          Add a server by URL
        </Link>
        .
      </p>

      <div className="mt-6 grid gap-2 rounded-xl border bg-card p-4 text-sm sm:grid-cols-3">
        <p className="flex items-start gap-2">
          <TierIcon tier="baobab-built" />
          <span className="pt-0.5 text-muted-foreground">Built and run by Baobab Tech.</span>
        </p>
        <p className="flex items-start gap-2">
          <TierIcon tier="approved" />
          <span className="pt-0.5 text-muted-foreground">Approved: run by the vendor; URL and sign-in checked on their docs.</span>
        </p>
        <p className="flex items-start gap-2">
          <TierIcon tier="community" />
          <span className="pt-0.5 text-muted-foreground">Community: reviewed by us, run by someone else.</span>
        </p>
      </div>

      <CatalogBrowser entries={catalog.servers} presets={catalog.presets} />

      <section className="mt-12 text-sm text-muted-foreground">
        <p>
          Serial {catalog.serial}, built {catalog.generatedAt.slice(0, 10)}. Retention and region come from each
          operator&apos;s own policy pages; &quot;unknown&quot; means they don&apos;t say. The signed file is at{" "}
          <a className="font-mono text-foreground hover:text-brand" href={CATALOG_PATH}>
            {CATALOG_PATH}
          </a>
          .
        </p>
        <p className="mt-2">
          Missing a server?{" "}
          <a
            className="text-brand underline underline-offset-3"
            href={`${GITHUB}/blob/main/docs/catalog.md#propose-a-server`}
          >
            Propose it by pull request
          </a>
          .
        </p>
      </section>
    </main>
  );
}
