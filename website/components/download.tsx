"use client";

import { CheckIcon, DownloadIcon, MonitorIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { CopyLine } from "@/components/copy-line";
import { AlpineIcon, AppleIcon, DockerIcon, HomebrewIcon, LinuxIcon, NpmIcon, WindowsIcon } from "@/components/os-icons";
import { type Release, TARGETS, type TargetId } from "@/lib/release";
import { INSTALL, RELEASE } from "@/lib/site";
import { cn } from "@/lib/utils";

type Os = "mac" | "windows" | "linux";
type Guess = { target: TargetId | null; sure: boolean };
const OS_LABEL: Record<Os, string> = { mac: "Mac", windows: "Windows", linux: "Linux" };
const OS_ICON: Record<Os, (p: { className?: string }) => React.ReactNode> = {
  mac: AppleIcon,
  windows: WindowsIcon,
  linux: LinuxIcon,
};
const MAIN = TARGETS.filter((t) => !("musl" in t));
const MUSL = TARGETS.filter((t) => "musl" in t);

/** Best guess at the visitor's platform. Safari and Firefox on a Mac don't say which chip; Apple silicon is the default. */
async function detect(): Promise<Guess> {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|Android/i.test(ua)) return { target: null, sure: false };
  let arm: boolean | null = /aarch64|arm64|armv8/i.test(ua) ? true : null;
  const uad = (navigator as Navigator & {
    userAgentData?: { getHighEntropyValues(h: string[]): Promise<{ architecture?: string }> };
  }).userAgentData;
  if (uad) {
    try {
      const v = await uad.getHighEntropyValues(["architecture"]);
      if (v.architecture) arm = v.architecture === "arm";
    } catch {}
  }
  if (/Windows/i.test(ua)) return { target: arm ? "windows-arm64" : "windows-x64", sure: arm !== null };
  if (/Macintosh|Mac OS X/i.test(ua)) return { target: arm === false ? "darwin-x64" : "darwin-arm64", sure: arm !== null };
  if (/Linux/i.test(ua)) return { target: arm ? "linux-arm64" : "linux-x64", sure: arm !== null };
  return { target: null, sure: false };
}

/** The detected platform, or null until the browser answers. */
export function useDetected(): Guess | null {
  const [guess, setGuess] = useState<Guess | null>(null);
  useEffect(() => {
    detect().then(setGuess);
  }, []);
  return guess;
}

export function osOf(t: TargetId): Os {
  return t.startsWith("darwin") ? "mac" : t.startsWith("windows") ? "windows" : "linux";
}

const code = "rounded bg-muted px-1 font-mono text-[0.9em]";

const UNPACK: Record<Os, React.ReactNode> = {
  mac: (
    <>
      Double-click it to unpack. Then, in Terminal in that folder, clear the Gatekeeper flag (v0.1 isn't notarized yet) and move pmcpg onto your path:
      <CopyLine className="mt-2" text="xattr -d com.apple.quarantine pmcpg && sudo mv pmcpg /usr/local/bin/" />
    </>
  ),
  windows: (
    <>
      Unzip it. If Windows shows "Windows protected your PC", choose <b>More info</b>, then <b>Run anyway</b>. Or
      unblock it in PowerShell first:
      <CopyLine className="mt-2" text="Unblock-File .\pmcpg.exe" />
    </>
  ),
  linux: (
    <>
      Unpack it and move <code className={code}>pmcpg</code> onto your path, for example{" "}
      <code className={code}>~/.local/bin</code>.
    </>
  ),
};

type Panel = "file" | "other" | "dev";

export function Download({ release }: { release: Release }) {
  const guess = useDetected();
  const [picked, setPicked] = useState<TargetId | null>(null);
  const [panel, setPanel] = useState<Panel | null>(null);

  const target: TargetId = picked ?? guess?.target ?? "darwin-arm64";
  const os = osOf(target);
  const OsIcon = OS_ICON[os];
  const t = TARGETS.find((x) => x.id === target) ?? TARGETS[0];
  const file = release.files[target];
  const date = new Date(release.date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const shell = os === "windows" ? "PowerShell" : "Terminal";
  const detected = guess?.target && osOf(guess.target) === os;

  const PANELS: { id: Panel; label: string }[] = [
    { id: "file", label: "Download the file instead" },
    { id: "other", label: "Another computer" },
    { id: "dev", label: "npm, Homebrew, Docker" },
  ];

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      {guess && !guess.target && (
        <p className="flex items-center gap-2 rounded-xl border bg-card px-4 py-3 text-sm text-muted-foreground">
          <MonitorIcon className="size-4 shrink-0 text-brand" />
          pMCPg runs on a computer. Open this page on your Mac, Windows or Linux machine.
        </p>
      )}

      <div className="rounded-2xl border border-brand/50 bg-card p-5 shadow-[0_0_60px_-30px_var(--brand)] sm:p-7">
        <div className="flex flex-wrap items-center gap-3.5">
          <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
            <OsIcon className="size-6" />
          </span>
          <div className="min-w-0">
            <h3 className="text-xl font-bold tracking-tight">Install on {OS_LABEL[os]}</h3>
            <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
              {detected ? (
                <>
                  <CheckIcon className="size-3.5 text-ok" />
                  Detected from your browser · pMCPg {release.version}, {date}
                </>
              ) : guess ? (
                <>pMCPg {release.version}, {date}</>
              ) : (
                <>Checking your computer…</>
              )}
            </p>
          </div>
        </div>

        <p className="mt-5 text-sm text-muted-foreground">
          Open {shell} and paste this. It installs pMCPg, starts it at login and opens the setup page. Run it again to
          upgrade.
        </p>
        <CopyLine className="mt-3" text={os === "windows" ? INSTALL.windows : INSTALL.unix} />

        <div className="mt-5 flex flex-wrap gap-2 border-t pt-4" role="group" aria-label="Other ways to install">
          {PANELS.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-expanded={panel === p.id}
              aria-controls={`dl-${p.id}`}
              onClick={() => setPanel(panel === p.id ? null : p.id)}
              className={cn(
                "rounded-full border px-3 py-1 text-sm transition-colors",
                panel === p.id
                  ? "border-brand bg-brand-soft text-foreground"
                  : "text-muted-foreground hover:border-brand/50 hover:text-foreground",
              )}
            >
              {p.label}
            </button>
          ))}
        </div>

        {panel === "file" && (
          <ol id="dl-file" className="mt-5 grid gap-3 text-sm text-muted-foreground">
            <Step n={1}>
              {file ? (
                <a
                  href={file}
                  className="inline-flex items-center gap-2 rounded-lg border border-brand/60 px-3.5 py-1.5 font-medium text-brand hover:bg-brand-soft"
                >
                  <OsIcon className="size-4" />
                  Download for {t.label}
                  <span className="text-xs opacity-70">.{t.ext}</span>
                  <DownloadIcon className="size-3.5 opacity-70" />
                </a>
              ) : (
                "Not in this release."
              )}
              {os === "mac" && (
                <p className="mt-2 text-xs">
                  {target === "darwin-arm64" ? "Mac with Intel? " : "Mac with Apple silicon? "}
                  <button
                    type="button"
                    onClick={() => setPicked(target === "darwin-arm64" ? "darwin-x64" : "darwin-arm64")}
                    className="text-brand underline underline-offset-3"
                  >
                    Get that file
                  </button>
                  . Apple menu → About This Mac: "Chip" means Apple silicon, "Processor" means Intel.
                </p>
              )}
            </Step>
            <Step n={2}>{UNPACK[os]}</Step>
            <Step n={3}>
              {os === "windows"
                ? "Move pmcpg.exe to a folder you keep. In PowerShell, in that folder, start it at login and open the web UI:"
                : "Start it at login and open the web UI:"}
              <CopyLine
                className="mt-2"
                text={os === "windows" ? ".\\pmcpg.exe service install; .\\pmcpg.exe open" : "pmcpg service install && pmcpg open"}
              />
            </Step>
          </ol>
        )}

        {panel === "other" && (
          <div id="dl-other" className="mt-5">
            <p className="mb-3 text-sm text-muted-foreground">
              Pick a computer to see its install command, or download its file.
            </p>
            <div className="grid grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-2 md:grid-cols-3">
              {MAIN.map((x) => {
                const I = OS_ICON[osOf(x.id)];
                const href = release.files[x.id];
                return (
                  <div
                    key={x.id}
                    className={cn(
                      "flex items-center justify-between gap-2 rounded-xl border py-1.5 pr-1.5 pl-3 text-sm",
                      x.id === target && "border-brand",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => setPicked(x.id)}
                      className="flex min-w-0 items-center gap-2.5 text-left hover:text-brand"
                    >
                      <I className="size-4 shrink-0 text-muted-foreground" />
                      <span className="truncate">{x.label}</span>
                    </button>
                    {href && (
                      <a
                        href={href}
                        aria-label={`Download for ${x.label}`}
                        className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-brand"
                      >
                        <DownloadIcon className="size-4" />
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              <AlpineIcon className="mr-1 inline size-3.5 align-[-2px]" />
              Alpine / musl:{" "}
              {MUSL.map((x, i) => (
                <span key={x.id}>
                  {i > 0 && " · "}
                  {release.files[x.id] ? (
                    <a href={release.files[x.id]} className="text-brand underline underline-offset-3">
                      {x.id.includes("arm64") ? "ARM64" : "x64"}
                    </a>
                  ) : (
                    x.label
                  )}
                </span>
              ))}
              {" · "}
              <a href={RELEASE} className="text-brand underline underline-offset-3">
                All releases and checksums
              </a>
            </p>
          </div>
        )}

        {panel === "dev" && (
          <div id="dl-dev" className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-3">
            {[
              { label: "npm", cmd: INSTALL.npm, Icon: NpmIcon },
              { label: "Homebrew", cmd: INSTALL.brew, Icon: HomebrewIcon },
              { label: "Docker", cmd: INSTALL.docker, Icon: DockerIcon },
            ].map((d) => (
              <div key={d.label}>
                <p className="mb-1.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                  <d.Icon className="size-3.5" />
                  {d.label}
                </p>
                <CopyLine text={d.cmd} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="grid grid-cols-[22px_minmax(0,1fr)] gap-2">
      <span className="font-semibold text-brand">{n}</span>
      <div>{children}</div>
    </li>
  );
}

/** The hero's install line: one command for the visitor's computer, with a switch to the other one. */
export function QuickInstall() {
  const guess = useDetected();
  const [win, setWin] = useState<boolean | null>(null);
  const isWin = win ?? (guess?.target ? osOf(guess.target) === "windows" : false);
  return (
    <div>
      <p className="mb-2 flex flex-wrap gap-x-2 text-[13px] text-muted-foreground">
        <span>{isWin ? "Windows: paste into PowerShell" : "Mac or Linux: paste into Terminal"}</span>
        <button type="button" onClick={() => setWin(!isWin)} className="text-brand underline underline-offset-3">
          {isWin ? "On a Mac or Linux?" : "On Windows?"}
        </button>
      </p>
      <CopyLine text={isWin ? INSTALL.windows : INSTALL.unix} />
    </div>
  );
}
