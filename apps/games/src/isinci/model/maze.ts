/**
 * maze — YolGezer (MVLM) saf labirent üretimi + hareket çözümü (SPEC §3, K1–K8).
 *
 * Model PIXI/React import ETMEZ (purity). RNG dışarıdan verilir → deterministik test.
 *
 * Edge case'ler:
 * - Sınır dışı adım → `blocked` (hamle sayılmaz).
 * - Keşif/Sis'te 404'e adım → `broke`; Net'te → `blocked` (BL oluşmaz).
 * - BL'e adım → `blocked`.
 * - Işınlanma hedefi 404/BL olabilir; goal ise `won`.
 */

export type IsinciMode = "kesif" | "sis" | "net";
export type IsinciTier = "kolay" | "orta" | "zor";
export type Dir = "up" | "down" | "left" | "right";

/** Üretim sonrası hücre kontrolü. `path` yalnız ana çözüm zincirindedir. */
export type CellControl = "normal" | "path" | "goal" | "404" | "BL";

export interface GridPos {
  x: number;
  y: number;
}

export interface MazeCell {
  link: GridPos;
  control: CellControl;
}

export interface Maze {
  size: number;
  cells: MazeCell[][];
  goal: GridPos;
  start: GridPos;
  /** Ana çözüm: her adımda `into` komşusuna adım atılır (sonra link'e ışınlanır). */
  solution: Array<{ from: GridPos; into: GridPos }>;
}

export interface TierRules {
  size: number;
  trapRate: number;
}

/** Kademe parametreleri — başlangıç değerleri (SPEC §2, tune edilir). */
export const TIER_RULES: Record<IsinciTier, TierRules> = {
  kolay: { size: 4, trapRate: 0.2 },
  orta: { size: 6, trapRate: 0.3 },
  zor: { size: 8, trapRate: 0.4 },
};

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ORTHO: readonly GridPos[] = [
  { x: -1, y: 0 },
  { x: 1, y: 0 },
  { x: 0, y: -1 },
  { x: 0, y: 1 },
];

export function inBounds(size: number, p: GridPos): boolean {
  return p.x >= 0 && p.y >= 0 && p.x < size && p.y < size;
}

function neighbors(size: number, p: GridPos): GridPos[] {
  return ORTHO.map((d) => ({ x: p.x + d.x, y: p.y + d.y })).filter((n) =>
    inBounds(size, n),
  );
}

interface GenCell {
  link: GridPos;
  control: "empty" | "path" | "goal" | "404";
}

/**
 * SPEC §3 — N×N üretim. `trapRate` kalan boş hücrelerin 404 oranı.
 * Garanti: `solution` tam `size` adım ve tüm `path` hücreleri 404'süz.
 */
export function generateMaze(
  size: number,
  trapRate: number,
  rng: () => number,
): Maze {
  const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rng() * arr.length)]!;
  const empty = (x: number, y: number): boolean =>
    cells[x]![y]!.control === "empty";

  const cells: GenCell[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => ({
      link: { x: -1, y: -1 },
      control: "empty" as const,
    })),
  );

  const goal: GridPos = {
    x: Math.floor(rng() * size),
    y: Math.floor(rng() * size),
  };
  cells[goal.x]![goal.y] = { link: { x: -1, y: -1 }, control: "goal" };

  let prev: GridPos = goal;
  const pairs: Array<{ p: GridPos; n: GridPos }> = [];

  for (let k = 0; k < size; k++) {
    // Boş komşusu olan boş hücreler (taranır → sonsuz red yok).
    const candidates: GridPos[] = [];
    for (let x = 0; x < size; x++) {
      for (let y = 0; y < size; y++) {
        if (!empty(x, y)) continue;
        if (neighbors(size, { x, y }).some((n) => empty(n.x, n.y))) {
          candidates.push({ x, y });
        }
      }
    }
    if (candidates.length === 0) break; // grid doldu (N≥4'te beklenmez)
    const p = pick(candidates);
    const free = neighbors(size, p).filter((n) => empty(n.x, n.y));
    const n = pick(free);

    cells[p.x]![p.y] = { link: prev, control: "path" };
    cells[n.x]![n.y] = {
      link: { x: Math.floor(rng() * size), y: Math.floor(rng() * size) },
      control: "path",
    };
    prev = n;
    pairs.push({ p, n });
  }

  const start: GridPos = prev;
  const trap = (): boolean => rng() < trapRate;

  const finalCells: MazeCell[][] = cells.map((col) =>
    col.map((c) =>
      c.control === "empty"
        ? {
            link: { x: Math.floor(rng() * size), y: Math.floor(rng() * size) },
            control: trap() ? ("404" as const) : ("normal" as const),
          }
        : { link: c.link, control: c.control },
    ),
  );

  let at: GridPos = start;
  const solution: Maze["solution"] = [];
  for (let i = pairs.length - 1; i >= 0; i--) {
    const p = pairs[i]!.p;
    solution.push({ from: { ...at }, into: { ...p } });
    at = finalCells[p.x]![p.y]!.link;
  }

  return { size, cells: finalCells, goal, start, solution };
}

export function dirDelta(dir: Dir): GridPos {
  switch (dir) {
    case "up":
      return { x: -1, y: 0 };
    case "down":
      return { x: 1, y: 0 };
    case "left":
      return { x: 0, y: -1 };
    case "right":
      return { x: 0, y: 1 };
  }
}

export interface MoveResult {
  player: GridPos;
  outcome: "moved" | "blocked" | "broke" | "won";
  /** `broke` ise kilitlenecek hücre. */
  broke?: GridPos;
}

/** K2–K6 hareket kuralı (saf). Maze'i DEĞİŞTİRMEZ; BL dönüşümünü çağıran uygular. */
export function resolveMove(
  maze: Maze,
  player: GridPos,
  dir: Dir,
  mode: IsinciMode,
): MoveResult {
  const d = dirDelta(dir);
  const target = { x: player.x + d.x, y: player.y + d.y };
  if (!inBounds(maze.size, target)) return { player, outcome: "blocked" };

  const cell = maze.cells[target.x]![target.y]!;
  if (cell.control === "BL") return { player, outcome: "blocked" };
  if (cell.control === "404") {
    if (mode === "net") return { player, outcome: "blocked" };
    return { player, outcome: "broke", broke: target };
  }
  if (cell.control === "goal") return { player: target, outcome: "won" };

  const dest = cell.link;
  const landed = maze.cells[dest.x]![dest.y]!;
  if (landed.control === "goal") return { player: dest, outcome: "won" };
  return { player: dest, outcome: "moved" };
}

/** Işınlanma sonrası konumun hedef olup olmadığı. */
export function isGoal(maze: Maze, p: GridPos): boolean {
  return p.x === maze.goal.x && p.y === maze.goal.y;
}
