"use client";

// Landing page for links from pmcpg.io: /catalog/add?entry=<entry name>.
// Reads only `entry`, looks it up in pMCPg's own verified catalog, and opens the add dialog.
// Nothing changes until the user clicks Add in the dialog.

import { CheckIcon, LibraryIcon, SearchXIcon } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { toast } from "sonner";
import { ErrorNote, PageHeader } from "@/components/common";
import { CatalogAddDialog } from "@/components/catalog/add-dialog";
import { EntryCard } from "@/components/catalog/entry-card";
import { SignInDialog } from "@/components/signin-dialog";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { api, type CatalogEntry, errorMessage } from "@/lib/api";

// Same pattern as EntryName in src/catalog/schema.ts; the API checks it again.
const ENTRY_NAME = /^[a-zA-Z0-9.-]+\/[a-zA-Z0-9._-]+$/;

interface Lookup {
  name: string;
  entry: CatalogEntry | null;
  error?: string;
}

function NotFound({ name }: { name?: string }) {
  return (
    <Card className="border-dashed">
      <CardContent className="flex flex-col items-center gap-3 py-10 text-center text-sm">
        <SearchXIcon className="size-8 text-muted-foreground" />
        <p className="font-medium">This server isn't in the verified catalog</p>
        <p className="max-w-md text-muted-foreground">
          {name ? (
            <>
              pMCPg found no server named <span className="font-mono break-all">{name}</span> in its signed catalog, so
              nothing was added.
            </>
          ) : (
            "The link doesn't name a catalog server, so nothing was added."
          )}
        </p>
        <Link href="/servers/catalog/" className={buttonVariants()}>
          <LibraryIcon />
          Open the catalog
        </Link>
      </CardContent>
    </Card>
  );
}

function AddFromLink() {
  const params = useSearchParams();
  const router = useRouter();
  const raw = params.get("entry") ?? "";
  const valid = raw.length >= 3 && raw.length <= 200 && ENTRY_NAME.test(raw);
  const [found, setFound] = useState<Lookup>();
  const [error, setError] = useState<string>();
  const [open, setOpen] = useState(true);
  const [signIn, setSignIn] = useState<string>();

  useEffect(() => {
    if (!valid) return;
    let stop = false;
    api
      .get<Lookup>(`/catalog/entry?name=${encodeURIComponent(raw)}`)
      .then((r) => !stop && setFound(r))
      .catch((e) => !stop && setError(errorMessage(e)));
    return () => {
      stop = true;
    };
  }, [raw, valid]);

  const entry = found?.entry;
  return (
    <>
      <PageHeader
        title="Add from the catalog"
        description="A link from pmcpg.io opened this page. Nothing is added until you check the details and click Add."
      />
      <ErrorNote error={error} />
      {!valid ? (
        <NotFound />
      ) : !found ? (
        !error && <Skeleton className="h-40" />
      ) : !entry ? (
        <NotFound name={found.name} />
      ) : (
        <div className="grid max-w-xl gap-3">
          <EntryCard entry={entry} onAdd={() => setOpen(true)} />
          {entry.addedAs ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <CheckIcon className="size-4 text-brand" />
              Already added as <span className="font-mono">{entry.addedAs}</span>.{" "}
              <Link href="/servers/" className="underline underline-offset-3">
                Go to Servers
              </Link>
            </p>
          ) : (
            !entry.available && <p className="text-sm text-muted-foreground">{entry.reason}</p>
          )}
          <Link href="/servers/catalog/" className="w-fit text-sm text-muted-foreground underline-offset-3 hover:underline">
            Browse the whole catalog
          </Link>
        </div>
      )}

      {entry?.available && !entry.addedAs && (
        <CatalogAddDialog
          entry={entry}
          open={open}
          onOpenChange={setOpen}
          onAdded={(server, auth) => {
            setOpen(false);
            toast.success(`Added ${server.name}`);
            if (auth === "oauth" && server.accounts[0]) setSignIn(server.accounts[0]);
            else router.push("/servers/");
          }}
        />
      )}
      {signIn && (
        <SignInDialog
          accountId={signIn}
          open={!!signIn}
          onOpenChange={(o) => {
            if (o) return;
            setSignIn(undefined);
            router.push("/servers/");
          }}
          onSignedIn={() => {}}
        />
      )}
    </>
  );
}

export default function CatalogAddPage() {
  return (
    <Suspense>
      <AddFromLink />
    </Suspense>
  );
}
