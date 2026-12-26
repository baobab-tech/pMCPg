// GatewayHandle.catalog() and refreshCatalog() in a running gateway: catalog() never fetches, and
// nothing fetches with catalog.enabled: false.
import { afterAll, beforeAll, describe, expect, spyOn, test } from "bun:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CATALOG_NO_KEY, CATALOG_OFF, CatalogService } from "../../src/catalog/service.ts";
import { type Gateway, startGateway } from "../../src/gateway/runtime.ts";
import { signWithTestKey, TEST_CATALOG_PUBLIC_KEY } from "../fixtures/catalog-keys.ts";
import { sampleCatalog } from "../fixtures/catalog-sample.ts";

let gw: Gateway;
const fetchSpy = spyOn(globalThis, "fetch");

beforeAll(async () => {
  const home = mkdtempSync(join(tmpdir(), "pmcpg-catalog-rt-"));
  writeFileSync(join(home, "config.yaml"), "{}\n");
  gw = await startGateway({ home, listen: false, openBrowser: async () => {}, uiAssets: {} });
  fetchSpy.mockClear();
});
afterAll(async () => {
  await gw?.close();
  fetchSpy.mockRestore();
});

describe("gateway catalog", () => {
  test("catalog() reads only: no request", async () => {
    const v = await gw.handle.catalog();
    expect(v.source).toBe("snapshot");
    expect(v.error).not.toBe(CATALOG_NO_KEY);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  test("reviewed() gives the bundled entries with the catalog turned off, without a request", async () => {
    const bytes = new TextEncoder().encode(JSON.stringify(sampleCatalog()));
    const sig = await signWithTestKey(bytes);
    const service = new CatalogService({
      dir: join(mkdtempSync(join(tmpdir(), "pmcpg-reviewed-")), "catalog"),
      enabled: () => false,
      keys: [TEST_CATALOG_PUBLIC_KEY],
      snapshot: async () => ({ bytes, sig }),
      now: () => new Date("2026-12-01T00:00:00Z"),
    });
    expect((await service.view()).entries).toEqual([]);
    expect((await service.reviewed()).map((e) => e.name)).toContain("app.linear/linear");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  test("catalog.enabled: false applies after a config change", async () => {
    await gw.handle.updateConfig((d) => {
      d.catalog.enabled = false;
    });
    expect((await gw.handle.catalog()).error).toBe(CATALOG_OFF);
    expect((await gw.handle.refreshCatalog()).error).toBe(CATALOG_OFF);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
