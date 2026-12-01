import { afterEach, describe, expect, test } from "bun:test";
import path from "node:path";
import type { Client } from "@modelcontextprotocol/client";
import { serverAbout } from "../../src/connectors/about.ts";
import { createStdioConnector, type StdioConnector } from "../../src/connectors/stdio.ts";
import { AccountDef, ServerDef } from "../../src/core/config.ts";

const aboutServer = path.join(import.meta.dir, "..", "fixtures", "about-server.ts");

const client = (description?: string, instructions?: string) =>
  ({
    getServerVersion: () => ({ name: "x", version: "1", ...(description ? { description } : {}) }),
    getInstructions: () => instructions,
  }) as unknown as Client;

describe("serverAbout", () => {
  test("prefers serverInfo.description", () => {
    expect(serverAbout(client("Tracks issues.", "Use list first."))).toBe("Tracks issues.");
  });
  test("falls back to the instructions", () => {
    expect(serverAbout(client(undefined, "  Use list first. "))).toBe("Use list first.");
    expect(serverAbout(client("   ", "Use list first."))).toBe("Use list first.");
  });
  test("undefined when the server sent neither", () => {
    expect(serverAbout(client())).toBeUndefined();
  });
  test("keeps at most 2,000 characters", () => {
    expect(serverAbout(client("x".repeat(5000)))?.length).toBe(2000);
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
    expect(c.describe?.()).toBe("Short links and upload links. Second sentence.");
  });
  test("the instructions when the server has no description", async () => {
    const c = connector("instructions");
    await c.listTools();
    expect(c.describe?.()).toBe("Use shorten_url for links.\nMore rules here.");
  });
  test("undefined when the server sent neither", async () => {
    const c = connector("none");
    await c.listTools();
    expect(c.describe?.()).toBeUndefined();
  });
});
