import { describe, expect, test } from "bun:test";
import { declarations, readCss } from "./css";

const css = readCss("tokens.css");
const light = declarations(css, ":root");
const dark = declarations(css, ':root[data-theme="dark"]');

const COLOR_PREFIXES = [
  "--bc-color-",
  "--bc-rgb-",
  "--bc-contrast-",
  "--bc-shade-",
  "--bc-tint-",
];

describe("tokens.css — light/dark bütünlüğü (FR-2.1, FR-2.3)", () => {
  test("AK-2.1: dark arka plan #12121a, light #fafafa", () => {
    expect(light.get("--bc-color-background")).toBe("#fafafa");
    expect(dark.get("--bc-color-background")).toBe("#12121a");
  });

  test("AK-2.2: her renk token'ı iki temada da tanımlı", () => {
    const themed = [...light.keys()].filter((key) =>
      COLOR_PREFIXES.some((prefix) => key.startsWith(prefix)),
    );
    expect(themed.length).toBeGreaterThan(0);
    for (const key of themed) {
      expect(dark.has(key), `dark blokta eksik: ${key}`).toBe(true);
    }
  });

  test("color-scheme iki temada doğru", () => {
    expect(css).toMatch(/:root\s*\{[^}]*color-scheme:\s*light;/);
    expect(css).toMatch(/:root\[data-theme="dark"\]\s*\{[^}]*color-scheme:\s*dark;/);
  });
});

describe("tokens.css — Ionic eşlemesi (FR-2.2)", () => {
  const COLORS = ["primary", "secondary", "tertiary", "success", "warning", "danger"];
  const SUFFIXES: Record<string, string> = {
    "": "color",
    "-rgb": "rgb",
    "-contrast": "contrast",
    "-shade": "shade",
    "-tint": "tint",
  };

  test("altı renk tam set eşlenir", () => {
    for (const color of COLORS) {
      for (const [suffix, group] of Object.entries(SUFFIXES)) {
        const ionVar = `--ion-color-${color}${suffix}`;
        expect(light.get(ionVar), `eksik eşleme: ${ionVar}`).toBe(
          `var(--bc-${group}-${color})`,
        );
      }
    }
  });

  test("yüzey eşlemeleri", () => {
    expect(light.get("--ion-background-color")).toBe("var(--bc-color-background)");
    expect(light.get("--ion-text-color")).toBe("var(--bc-color-text)");
    expect(light.get("--ion-card-background")).toBe("var(--bc-color-card)");
  });
});
