import { describe, expect, test } from "bun:test";
import { declarations, readCss } from "./css";

const css = readCss("base.css");
const root = declarations(css, ":root");

describe("base.css — ölçek bütünlüğü (FR-4.1, FR-4.2, FR-4.3)", () => {
  test("AK-4.2: tipografi, spacing ve radius ölçekleri tanımlı", () => {
    expect(root.get("--bc-font-family")).toBeTruthy();
    for (const size of ["sm", "md", "lg", "xl"]) {
      expect(root.get(`--bc-font-size-${size}`), `eksik: --bc-font-size-${size}`).toBeTruthy();
    }
    for (let step = 1; step <= 8; step++) {
      expect(root.get(`--bc-space-${step}`), `eksik: --bc-space-${step}`).toBeTruthy();
    }
    for (const radius of ["sm", "md", "lg"]) {
      expect(root.get(`--bc-radius-${radius}`), `eksik: --bc-radius-${radius}`).toBeTruthy();
    }
    expect(root.get("--bc-layout-max")).toBeTruthy();
  });

  test("Ionic font ailesi token'a bağlı", () => {
    expect(root.get("--ion-font-family")).toBe("var(--bc-font-family)");
  });

  test("focus-visible kuralı var", () => {
    expect(css).toContain(":focus-visible");
  });
});
