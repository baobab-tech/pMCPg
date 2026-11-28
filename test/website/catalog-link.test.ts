import { describe, expect, test } from "bun:test";
import { addInPmcpgUrl, DEFAULT_PMCPG, parsePmcpgAddress } from "../../website/lib/catalog.ts";

describe("Add to pMCPg link", () => {
  test("accepts http loopback addresses with a port", () => {
    expect(parsePmcpgAddress("http://127.0.0.1:7431")).toBe("http://127.0.0.1:7431");
    expect(parsePmcpgAddress(" http://localhost:8080/ ")).toBe("http://localhost:8080");
    expect(parsePmcpgAddress("http://[::1]:7431")).toBe("http://[::1]:7431");
  });

  test("refuses anything else", () => {
    for (const bad of [
      "https://127.0.0.1:7431",
      "http://127.0.0.1",
      "http://example.com:7431",
      "http://127.0.0.2:7431",
      "http://user:pw@127.0.0.1:7431",
      "http://127.0.0.1:7431/x",
      "http://127.0.0.1:7431/?a=1",
      "javascript:alert(1)",
      "",
    ])
      expect(parsePmcpgAddress(bad)).toBeUndefined();
  });

  test("links with the encoded entry name and falls back to the default address", () => {
    expect(addInPmcpgUrl("http://localhost:9000", "org.washai/pulse")).toBe(
      "http://localhost:9000/catalog/add?entry=org.washai%2Fpulse",
    );
    expect(addInPmcpgUrl("https://evil.example", "a/b")).toBe(`${DEFAULT_PMCPG}/catalog/add?entry=a%2Fb`);
  });
});
