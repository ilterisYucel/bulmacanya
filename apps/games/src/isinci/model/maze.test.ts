import { describe, expect, test } from "bun:test";
import {
  TIER_RULES,
  generateMaze,
  inBounds,
  isGoal,
  mulberry32,
  resolveMove,
  type Maze,
  type MazeCell,
} from "./maze";

function maze(size: number, seed: number): Maze {
  return generateMaze(size, 0.3, mulberry32(seed));
}

describe("YolGezer üretim — SPEC §3 / AK-1, AK-2", () => {
  for (const size of [4, 6, 8] as const) {
    test(`${size}×${size}: tek goal, sınır içi link, çözüm tam ${size} hamle`, () => {
      for (let seed = 1; seed <= 40; seed++) {
        const m = maze(size, seed);
        expect(m.cells.length).toBe(size);
        expect(m.cells.every((col) => col.length === size)).toBe(true);

        let goals = 0;
        for (const col of m.cells) {
          for (const c of col) {
            // goal'ün link'i kullanılmaz (orijinalde -1,-1).
            if (c.control !== "goal") expect(inBounds(size, c.link)).toBe(true);
            if (c.control === "goal") goals++;
          }
        }
        expect(goals).toBe(1);
        expect(m.cells[m.goal.x]![m.goal.y]!.control).toBe("goal");
        expect(m.cells[m.start.x]![m.start.y]!.control).toBe("path");
        expect(m.solution.length).toBe(size);

        let at = m.start;
        for (const step of m.solution) {
          // adım komşuya
          expect(Math.abs(step.into.x - at.x) + Math.abs(step.into.y - at.y)).toBe(1);
          expect(m.cells[step.into.x]![step.into.y]!.control).toBe("path");
          at = m.cells[step.into.x]![step.into.y]!.link;
        }
        expect(isGoal(m, at)).toBe(true);
      }
    });
  }

  test("deterministik: aynı seed aynı harita", () => {
    const a = maze(6, 123);
    const b = maze(6, 123);
    expect(a.cells).toEqual(b.cells);
    expect(a.solution).toEqual(b.solution);
  });

  test("kademe parametreleri 4/6/8 ve artan tuzak oranı", () => {
    expect(TIER_RULES.kolay.size).toBe(4);
    expect(TIER_RULES.orta.size).toBe(6);
    expect(TIER_RULES.zor.size).toBe(8);
    expect(TIER_RULES.kolay.trapRate).toBeLessThan(TIER_RULES.orta.trapRate);
    expect(TIER_RULES.orta.trapRate).toBeLessThan(TIER_RULES.zor.trapRate);
  });
});

/** Test için elle kurulmuş 3×3 tahta (player 1,1). */
function blank(): Maze {
  const cells: MazeCell[][] = Array.from({ length: 3 }, () =>
    Array.from({ length: 3 }, () => ({
      link: { x: 1, y: 1 },
      control: "normal" as const,
    })),
  );
  cells[1]![1] = { link: { x: 0, y: 0 }, control: "normal" };
  cells[0]![0] = { link: { x: 0, y: 0 }, control: "goal" };
  return { size: 3, cells, goal: { x: 0, y: 0 }, start: { x: 1, y: 1 }, solution: [] };
}

describe("YolGezer hareket — SPEC §2 / AK-3", () => {
  test("sınır dışı ve BL engellenir", () => {
    const m = blank();
    expect(resolveMove(m, { x: 0, y: 0 }, "up", "kesif").outcome).toBe("blocked");
    m.cells[0]![1] = { link: { x: 0, y: 0 }, control: "BL" };
    expect(resolveMove(m, { x: 1, y: 1 }, "up", "kesif").outcome).toBe("blocked");
  });

  test("404: Keşif/Sis broke, Net blocked; hamle uygulaması çağırana ait", () => {
    const m = blank();
    m.cells[0]![1] = { link: { x: 0, y: 0 }, control: "404" };
    const kesif = resolveMove(m, { x: 1, y: 1 }, "up", "kesif");
    expect(kesif.outcome).toBe("broke");
    expect(kesif.broke).toEqual({ x: 0, y: 1 });
    expect(kesif.player).toEqual({ x: 1, y: 1 });
    expect(resolveMove(m, { x: 1, y: 1 }, "up", "sis").outcome).toBe("broke");
    expect(resolveMove(m, { x: 1, y: 1 }, "up", "net").outcome).toBe("blocked");
  });

  test("ışınlanma 404/BL üstüne serbest", () => {
    const m = blank();
    m.cells[0]![1] = { link: { x: 2, y: 2 }, control: "normal" };
    m.cells[2]![2] = { link: { x: 1, y: 1 }, control: "404" };
    const r = resolveMove(m, { x: 1, y: 1 }, "up", "kesif");
    expect(r.outcome).toBe("moved");
    expect(r.player).toEqual({ x: 2, y: 2 });
  });

  test("adım veya ışınlanma goal'e → won", () => {
    const step = blank();
    step.cells[0]![1] = { link: { x: 1, y: 1 }, control: "goal" };
    expect(resolveMove(step, { x: 1, y: 1 }, "up", "kesif").outcome).toBe("won");

    const tp = blank();
    tp.cells[0]![1] = { link: { x: 0, y: 0 }, control: "normal" };
    const r = resolveMove(tp, { x: 1, y: 1 }, "up", "kesif");
    expect(r.outcome).toBe("won");
    expect(r.player).toEqual({ x: 0, y: 0 });
  });

  test("normal adım link'e ışınlar", () => {
    const m = blank();
    m.cells[0]![1] = { link: { x: 2, y: 0 }, control: "normal" };
    const r = resolveMove(m, { x: 1, y: 1 }, "up", "kesif");
    expect(r.outcome).toBe("moved");
    expect(r.player).toEqual({ x: 2, y: 0 });
  });
});
