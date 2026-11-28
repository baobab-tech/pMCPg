// Where to go after signing in. Only a path on this origin is accepted, never another site.

const BASE = "http://pmcpg.invalid";

/** The path and query of `raw` when it is a same-origin relative path; "/" otherwise. */
export function safeReturnTo(raw: string | null | undefined): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) return "/";
  try {
    const u = new URL(raw, BASE);
    if (u.origin !== BASE || u.pathname.startsWith("/login")) return "/";
    return `${u.pathname}${u.search}`;
  } catch {
    return "/";
  }
}

/** The login page, with `next` set when there is somewhere to come back to. */
export function loginPath(current: string): string {
  const next = safeReturnTo(current);
  return next === "/" ? "/login/" : `/login/?next=${encodeURIComponent(next)}`;
}

