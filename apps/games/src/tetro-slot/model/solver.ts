/**
 * solver — exact-cover DFS (SPEC UC-5, K10/K18; SAF).
 *
 * Target + 19 varyant → tüm çözüm yollarını sayar (maxPaths erken çıkışlı).
 * Generator bağımsızdır; generator solver'ı çağırabilir (tersi yasak, §6.6).
 * Her yol: 4 yerleşim (varyant + row/col), her varyant yolda tek kullanım,
 * 16 hedef hücresi tam kaplanır.
 */
import { TETRO_VARIANTS, variantCells } from "./pieces";
import type { TetroVariant } from "./types";

/** Çözümlenmiş yerleşim: varyant + tahtadaki konum. */
export interface SolvedPlacement {
  variant: TetroVariant;
  row: number;
  col: number;
}

export interface SolveResult {
  /** Çözüm yolları (her yol 4 yerleşim); maxPaths kadar. */
  paths: SolvedPlacement[][];
}

interface Placement {
  variantIdx: number;
  row: number;
  col: number;
  /** Hedef hücre id'leri (target=1 hücrelerinin indeksleri). */
  cellIds: number[];
}

/**
 * Target'ı tüm yollarıyla çöz.
 * @param target boardSize × boardSize; 1 = hedef hücresi.
 * @param maxPaths erken çıkış eşiği (yollar bu sayıya ulaşınca dur).
 * @returns yollar; hiç yol yoksa null.
 */
export function solveTarget(
  target: number[][],
  maxPaths: number,
): SolveResult | null {
  const size = target.length;
  const idOf = new Map<string, number>();
  const coords: [number, number][] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (target[r]![c] === 1) {
        idOf.set(`${r},${c}`, coords.length);
        coords.push([r, c]);
      }
    }
  }
  const N = coords.length;
  if (N === 0) return null;

  // Tüm varyant × konum yerleşimleri; yalnız tamamı hedef hücrelerinde olanlar.
  const placements: Placement[] = [];
  for (let vi = 0; vi < TETRO_VARIANTS.length; vi++) {
    const cells = variantCells(TETRO_VARIANTS[vi]!);
    const maxR = Math.max(...cells.map((x) => x[0]));
    const maxC = Math.max(...cells.map((x) => x[1]));
    for (let row = 0; row + maxR < size; row++) {
      for (let col = 0; col + maxC < size; col++) {
        const cellIds: number[] = [];
        let ok = true;
        for (const [r, c] of cells) {
          const id = idOf.get(`${row + r},${col + c}`);
          if (id === undefined) {
            ok = false;
            break;
          }
          cellIds.push(id);
        }
        if (ok) placements.push({ variantIdx: vi, row, col, cellIds });
      }
    }
  }

  // Hücre → yerleşim indeksi kapsama haritası.
  const cover: number[][] = Array.from({ length: N }, () => []);
  placements.forEach((p, pi) => {
    for (const cid of p.cellIds) cover[cid]!.push(pi);
  });

  const usedVariant = new Array<boolean>(TETRO_VARIANTS.length).fill(false);
  const placedCells = new Set<number>();
  const chosen: number[] = [];
  const allPaths: SolvedPlacement[][] = [];

  function dfs(): void {
    if (allPaths.length >= maxPaths) return;
    if (placedCells.size === N) {
      allPaths.push(
        chosen.map((pi) => {
          const p = placements[pi]!;
          return { variant: TETRO_VARIANTS[p.variantIdx]!, row: p.row, col: p.col };
        }),
      );
      return;
    }
    // MRV: en az seçenekli boş hücreyi seç (erken budama).
    let best = -1;
    let bestCount = Infinity;
    for (let i = 0; i < N; i++) {
      if (placedCells.has(i)) continue;
      let cnt = 0;
      for (const pi of cover[i]!) {
        const p = placements[pi]!;
        if (usedVariant[p.variantIdx]) continue;
        if (p.cellIds.some((c) => placedCells.has(c))) continue;
        cnt++;
      }
      if (cnt < bestCount) {
        bestCount = cnt;
        best = i;
      }
      if (cnt === 0) return; // bu hücreyi kapatan yok → dal öldü
    }
    if (best < 0) return;
    for (const pi of cover[best]!) {
      const p = placements[pi]!;
      if (usedVariant[p.variantIdx]) continue;
      if (p.cellIds.some((c) => placedCells.has(c))) continue;
      usedVariant[p.variantIdx] = true;
      for (const c of p.cellIds) placedCells.add(c);
      chosen.push(pi);
      dfs();
      chosen.pop();
      for (const c of p.cellIds) placedCells.delete(c);
      usedVariant[p.variantIdx] = false;
      if (allPaths.length >= maxPaths) return;
    }
  }

  dfs();
  return allPaths.length > 0 ? { paths: allPaths } : null;
}