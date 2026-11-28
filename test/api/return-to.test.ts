import { describe, expect, test } from "bun:test";
import { loginPath, safeReturnTo } from "../../ui/lib/return-to.ts";

describe("login return-to", () => {
  test("keeps a same-origin catalog link", () => {
    const link = "/catalog/add/?entry=app.linear%2Flinear";
    expect(safeReturnTo(link)).toBe(link);
    expect(loginPath(link)).toBe(`/login/?next=${encodeURIComponent(link)}`);
    expect(safeReturnTo(decodeURIComponent(loginPath(link).split("next=")[1] ?? ""))).toBe(link);
  });

  test("refuses anything that could leave the origin", () => {
    for (const bad of [
      "https://evil.example/",
      "//evil.example/x",
      "/\\\\evil.example",
      "\\\\evil.example",
      "/\t/evil.example",
      "javascript:alert(1)",
      "evil.example",
      "",
      null,
      undefined,
      "/login/?next=/x",
    ])
      expect(safeReturnTo(bad)).toBe("/");
    expect(loginPath("//evil.example")).toBe("/login/");
  });
});
