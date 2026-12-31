import { describe, expect, test } from "bun:test";
import { icons, type IconShape } from "../src";

const EXPECTED = [
  "tetromino",
  "balloon",
  "climber",
  "puzzle",
  "timer",
  "calendar",
  "lock",
  "check",
  "settings",
  "close",
  "hint",
  "coin",
  "sound-on",
  "sound-off",
  "person",
  "back",
  "undo",
  "refresh",
  "play",
  "star",
  "heart",
  "flag",
  "rope",
  "fish",
  "bolt",
  "brain",
  "eye",
  "cards",
  "calculator",
  "book",
  "sun",
  "moon",
  "auto",
  "merge",
  "dial",
  "wolf",
  "whistle",
  "kasa-kolu",
] as const;

const PATH_RE = /^[MmLlHhVvCcSsQqTtAaZz0-9.,\s-]+$/;

describe("icons — sözleşme (FR-3.1, AK-3.1)", () => {
  test("sözleşmedeki 38 icon tanımlı, fazlası yok", () => {
    expect(Object.keys(icons).sort()).toEqual([...EXPECTED].sort());
  });

  test("her ikon en az bir fill/stroke path içerir", () => {
    for (const [name, shape] of Object.entries(icons) as [string, IconShape][]) {
      const paths = [shape.fill, shape.stroke].filter(
        (path): path is string => typeof path === "string",
      );
      expect(paths.length, `${name}: fill/stroke ikisi de boş`).toBeGreaterThan(0);
      for (const path of paths) {
        expect(path.length, `${name}: boş path`).toBeGreaterThan(0);
        expect(path.startsWith("M"), `${name}: M ile başlamalı`).toBe(true);
        expect(PATH_RE.test(path), `${name}: geçersiz path karakteri`).toBe(true);
      }
    }
  });

  test("ikon tanımları birbirinden farklı", () => {
    const definitions = (Object.values(icons) as IconShape[]).map(
      (shape) => `${shape.fill ?? ""}|${shape.stroke ?? ""}`,
    );
    expect(new Set(definitions).size).toBe(EXPECTED.length);
  });
});
