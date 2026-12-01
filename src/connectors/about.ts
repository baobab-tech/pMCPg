// What a server says about itself, from its initialize result.
import type { Client } from "@modelcontextprotocol/client";
import type { ServerAbout } from "./connector.ts";

/** Bound on each field, against a server that sends megabytes. Real descriptions and instructions are far shorter. */
export const ABOUT_MAX_CHARS = 20_000;

/** serverInfo.description and instructions, trimmed; empty fields left out. */
export function serverAbout(client: Client): ServerAbout {
  const description = client.getServerVersion()?.description?.trim().slice(0, ABOUT_MAX_CHARS);
  const instructions = client.getInstructions()?.trim().slice(0, ABOUT_MAX_CHARS);
  return { ...(description ? { description } : {}), ...(instructions ? { instructions } : {}) };
}
