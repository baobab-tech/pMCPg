// What a server says it is for, from its initialize result.
import type { Client } from "@modelcontextprotocol/client";

/** Longest text kept; the front door shows only the first sentence. */
const ABOUT_MAX_CHARS = 2000;

/** serverInfo.description, else the server instructions; undefined when it sent neither. */
export function serverAbout(client: Client): string | undefined {
  const text = client.getServerVersion()?.description?.trim() || client.getInstructions()?.trim();
  return text ? text.slice(0, ABOUT_MAX_CHARS) : undefined;
}
