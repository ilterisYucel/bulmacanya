import { describe, expect, test } from "bun:test";
import { resolveTheme } from "./theme";

describe("resolveTheme — tema çözümü (UI-TOKENS UC-5)", () => {
  test("AK-5.1: system + sistem dark → dark", () => {
    expect(resolveTheme("system", true)).toBe("dark");
  });

  test("system + sistem light → light", () => {
    expect(resolveTheme("system", false)).toBe("light");
  });

  test("AK-5.2: light override sistemi ezer", () => {
    expect(resolveTheme("light", true)).toBe("light");
  });

  test("dark override sistemi ezer", () => {
    expect(resolveTheme("dark", false)).toBe("dark");
  });
});
