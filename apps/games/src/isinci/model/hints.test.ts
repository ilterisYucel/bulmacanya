import { describe, expect, test } from "bun:test";
import {
  generateMaze,
  isGoal,
  mulberry32,
  resolveMove,
  type Dir,
  type GridPos,
  type Maze,
  type MazeCell,
} from "./maze";
import { findRoute, hiddenTraps, pickTrap } from "./hints";

function dirOf(from: GridPos, to: GridPos): Dir {
  if (to.x === from.x - 1 && to.y === from.y) return "up";
  if (to.x === from.x + 1 && to.y === from.y) return "down";
  if (to.y === from.y - 1 && to.x === from.x) return "left";
  return "right";
}

describe("YolGezer ipuçları — SPEC §8", () => {
  test("pickTrap yalnız gizli 404 döner, ifşa edileni atlar", () => {
    const m = generateMaze(8, 0.4, mulberry32(7));
    const revealed = new Set<string>();
    let count = 0;
    for (let guard = 0; guard < 100; guard++) {
      const t = pickTrap(m, revealed, mulberry32(guard + 1));
      if (!t) break;
      expect(m.cells[t.x]![t.y]!.control).toBe("404");
      expect(revealed.has(`${t.x},${t.y}`)).toBe(false);
      revealed.add(`${t.x},${t.y}`);
      count++;
    }
    expect(count).toBe(hiddenTraps(m, new Set()).length);
    expect(pickTrap(m, revealed, mulberry32(1))).toBeNull();
  });

  test("findRoute üretilen bölümü en fazla N hamlede çözer", () => {
    for (const size of [4, 6, 8]) {
      for (let seed = 1; seed <= 20; seed++) {
        const m = generateMaze(size, 0.3, mulberry32(seed));
        let player = { ...m.start };
        let steps = 0;
        while (!isGoal(m, player) && steps <= size) {
          const route = findRoute(m, player, "kesif");
          expect(route).not.toBeNull();
          const res = resolveMove(m, player, dirOf(player, route!.into), "kesif");
          expect(res.outcome === "moved" || res.outcome === "won").toBe(true);
          player = res.player;
          steps++;
        }
        expect(isGoal(m, player)).toBe(true);
        expect(steps).toBeLessThanOrEqual(size);
      }
    }
  });

  test("rota yoksa null: dört komşu da BL", () => {
    const cells: MazeCell[][] = Array.from({ length: 3 }, () =>
      Array.from({ length: 3 }, () => ({
        link: { x: 0, y: 0 },
        control: "normal" as const,
      })),
    );
    cells[0]![1] = { link: { x: 0, y: 0 }, control: "BL" };
    cells[2]![1] = { link: { x: 0, y: 0 }, control: "BL" };
    cells[1]![0] = { link: { x: 0, y: 0 }, control: "BL" };
    cells[1]![2] = { link: { x: 0, y: 0 }, control: "BL" };
    const m: Maze = {
      size: 3,
      cells,
      goal: { x: 0, y: 0 },
      start: { x: 1, y: 1 },
      solution: [],
    };
    expect(findRoute(m, { x: 1, y: 1 }, "kesif")).toBeNull();
  });
});
