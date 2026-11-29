/**
 * hints — YolGezer ipucu yardımcıları (SAF). SPEC §8.
 *
 * - `pickTrap`: gizli 404'lerden birini seçer (ifşa).
 * - `findRoute`: mevcut konumdan hedefe BFS ile en kısa hamle dizisini bulur;
 *   yalnız ilk adımı (`into`) döner. Tuzak adımları rota sayılmaz.
 */
import {
  dirDelta,
  resolveMove,
  type Dir,
  type GridPos,
  type IsinciMode,
  type Maze,
} from "./maze";

export type IsinciHintType = "tuzak-goster" | "rota-adim";

/** İpucu fiyatları (coin) — README §7.3.2 Labirent sınıfı. */
export const HINT_COSTS: Record<IsinciHintType, number> = {
  "tuzak-goster": 1,
  "rota-adim": 2,
};

const DIRS: readonly Dir[] = ["up", "down", "left", "right"];
const key = (p: GridPos): string => `${p.x},${p.y}`;

export function hiddenTraps(
  maze: Maze,
  revealed: ReadonlySet<string>,
): GridPos[] {
  const out: GridPos[] = [];
  for (let x = 0; x < maze.size; x++) {
    for (let y = 0; y < maze.size; y++) {
      if (maze.cells[x]![y]!.control === "404" && !revealed.has(`${x},${y}`)) {
        out.push({ x, y });
      }
    }
  }
  return out;
}

/** Gizli 404'lerden rastgele biri; yoksa null. */
export function pickTrap(
  maze: Maze,
  revealed: ReadonlySet<string>,
  rng: () => number,
): GridPos | null {
  const traps = hiddenTraps(maze, revealed);
  if (traps.length === 0) return null;
  return traps[Math.floor(rng() * traps.length)]!;
}

/** Mevcut konumdan hedefe ilk adım; rota yoksa null. */
export function findRoute(
  maze: Maze,
  from: GridPos,
  mode: IsinciMode,
): { into: GridPos } | null {
  const seen = new Set<string>([key(from)]);
  const firstStep = new Map<string, GridPos>();
  const queue: GridPos[] = [from];
  let head = 0;

  while (head < queue.length) {
    const p = queue[head++]!;
    for (const dir of DIRS) {
      const d = dirDelta(dir);
      const into = { x: p.x + d.x, y: p.y + d.y };
      const res = resolveMove(maze, p, dir, mode);
      if (res.outcome === "blocked" || res.outcome === "broke") continue;
      const first = firstStep.get(key(p)) ?? into;
      if (res.outcome === "won") return { into: first };
      const nk = key(res.player);
      if (seen.has(nk)) continue;
      seen.add(nk);
      firstStep.set(nk, first);
      queue.push(res.player);
    }
  }
  return null;
}
