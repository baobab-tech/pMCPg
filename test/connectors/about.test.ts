import { afterEach, describe, expect, test } from "bun:test";
import path from "node:path";
import type { Client } from "@modelcontextprotocol/client";
import { ABOUT_MAX_CHARS, serverAbout } from "../../src/connectors/about.ts";
import { createStdioConnector, type StdioConnector } from "../../src/connectors/stdio.ts";
import { AccountDef, ServerDef } from "../../src/core/config.ts";

const aboutServer = path.join(import.meta.dir, "..", "fixtures", "about-server.ts");

const client = (description?: string, instructions?: string) =>
  ({
    getServerVersion: () => ({ name: "x", version: "1", ...(description ? { description } : {}) }),
    getInstructions: () => instructions,
  }) as unknown as Client;

describe("serverAbout", () => {
  test("keeps description and instructions, trimmed", () => {
    expect(serverAbout(client(" Tracks issues. ", "Use list first.\nThen get."))).toEqual({
      description: "Tracks issues.",
      instructions: "Use list first.\nThen get.",
    });
  });
  test("leaves out empty fields", () => {
    expect(serverAbout(client("   ", "Use list first."))).toEqual({ instructions: "Use list first." });
    expect(serverAbout(client())).toEqual({});
  });
  test("bounds each field", () => {
    const got = serverAbout(client("x".repeat(30_000), "y".repeat(30_000)));
    expect(got.description?.length).toBe(ABOUT_MAX_CHARS);
    expect(got.instructions?.length).toBe(ABOUT_MAX_CHARS);
  });
});

const open: StdioConnector[] = [];
afterEach(async () => {
  await Promise.all(open.splice(0).map((c) => c.close()));
});

function connector(mode: string): StdioConnector {
  const c = createStdioConnector(
    "acct",
    AccountDef.parse({ server: "srv" }),
    ServerDef.parse({ transport: "stdio", command: process.execPath, args: [aboutServer, mode] }),
    {
      vault: {
        keySource: "env",
        get: async () => undefined,
        set: async () => {},
        delete: async () => false,
        list: async () => [],
      },
      events: { emit: () => {} },
      gatewayUrl: "http://127.0.0.1:7431",
      openBrowser: async () => {},
    },
  );
  open.push(c);
  return c;
}

describe("stdio connector describe()", () => {
  test("undefined before the first connect, then the server's description", async () => {
    const c = connector("both");
    expect(c.describe?.()).toBeUndefined();
    await c.listTools();
    expect(c.describe?.()).toEqual({
      description: "Short links and upload links. Second sentence.",
      instructions: "Use shorten_url for links.\nMore rules here.",
    });
  });
  test("the instructions when the server has no description", async () => {
    const c = connector("instructions");
    await c.listTools();
    expect(c.describe?.()).toEqual({ instructions: "Use shorten_url for links.\nMore rules here." });
  });
  test("empty when the server sent neither", async () => {
    const c = connector("none");
    await c.listTools();
    expect(c.describe?.()).toEqual({});
  });
});
