import { describe, expect, test } from "bun:test";
import {
  compareVersions,
  LATEST_RELEASE_API,
  LATEST_RELEASE_PAGE,
  UpdateChecker,
} from "../../src/updates/check.ts";

function fakeFetch(body: unknown, status = 200) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const fetch = async (url: string | URL, init?: RequestInit) => {
    calls.push({ url: String(url), init });
    return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  };
  return { fetch, calls };
}

describe("compareVersions", () => {
  test("orders x.y.z numerically", () => {
    expect(compareVersions("0.1.10", "0.1.9")).toBeGreaterThan(0);
    expect(compareVersions("0.2.0", "0.1.9")).toBeGreaterThan(0);
    expect(compareVersions("0.1.7", "0.1.7")).toBe(0);
    expect(compareVersions("0.1.6", "0.1.7")).toBeLessThan(0);
  });
  test("a prerelease sorts before its release", () => {
    expect(compareVersions("0.2.0-rc.1", "0.2.0")).toBeLessThan(0);
    expect(compareVersions("0.2.0", "0.2.0-rc.1")).toBeGreaterThan(0);
  });
});

describe("UpdateChecker", () => {
  test("reports a newer release with its page", async () => {
    const f = fakeFetch({
      tag_name: "v0.1.8",
      html_url: "https://github.com/baobab-tech/pMCPg/releases/tag/v0.1.8",
    });
    const u = new UpdateChecker({ current: "0.1.7", enabled: () => true, fetch: f.fetch });
    expect(u.info()).toMatchObject({
      current: "0.1.7",
      latest: null,
      available: false,
      url: LATEST_RELEASE_PAGE,
    });
    await u.check();
    expect(u.info()).toEqual({
      current: "0.1.7",
      latest: "0.1.8",
      available: true,
      url: "https://github.com/baobab-tech/pMCPg/releases/tag/v0.1.8",
      enabled: true,
    });
  });

  test("sends no identifier: fixed URL, generic User-Agent, no version", async () => {
    const f = fakeFetch({ tag_name: "v0.1.7" });
    await new UpdateChecker({ current: "0.1.7", enabled: () => true, fetch: f.fetch }).check();
    expect(f.calls).toHaveLength(1);
    expect(f.calls[0]?.url).toBe(LATEST_RELEASE_API);
    const headers = new Headers(f.calls[0]?.init?.headers);
    expect(headers.get("user-agent")).toBe("pmcpg");
    expect([...headers.values()].join(" ")).not.toContain("0.1.7");
  });

  test("same version is not an update", async () => {
    const f = fakeFetch({ tag_name: "v0.1.7" });
    const u = new UpdateChecker({ current: "0.1.7", enabled: () => true, fetch: f.fetch });
    await u.check();
    expect(u.info()).toMatchObject({ latest: "0.1.7", available: false });
  });

  test("off: no request and no result", async () => {
    const f = fakeFetch({ tag_name: "v9.9.9" });
    let on = false;
    const u = new UpdateChecker({ current: "0.1.7", enabled: () => on, fetch: f.fetch });
    await u.check();
    expect(f.calls).toHaveLength(0);
    on = true;
    await u.check();
    on = false;
    expect(u.info()).toMatchObject({ enabled: false, latest: null, available: false });
  });

  test("ignores bad answers and foreign links", async () => {
    const u1 = new UpdateChecker({
      current: "0.1.7",
      enabled: () => true,
      fetch: fakeFetch({ tag_name: "latest" }).fetch,
    });
    await u1.check();
    expect(u1.info().latest).toBeNull();

    const u2 = new UpdateChecker({ current: "0.1.7", enabled: () => true, fetch: fakeFetch({}, 500).fetch });
    await u2.check();
    expect(u2.info().latest).toBeNull();

    const u3 = new UpdateChecker({
      current: "0.1.7",
      enabled: () => true,
      fetch: fakeFetch({ tag_name: "v0.1.8", html_url: "https://evil.example/download" }).fetch,
    });
    await u3.check();
    expect(u3.info()).toMatchObject({ latest: "0.1.8", url: LATEST_RELEASE_PAGE });
  });

  test("a network error keeps the last result", async () => {
    let fail = false;
    const fetch = async () => {
      if (fail) throw new Error("offline");
      return new Response(JSON.stringify({ tag_name: "v0.1.8" }));
    };
    const u = new UpdateChecker({ current: "0.1.7", enabled: () => true, fetch });
    await u.check();
    fail = true;
    await u.check();
    expect(u.info()).toMatchObject({ latest: "0.1.8", available: true });
  });
});
