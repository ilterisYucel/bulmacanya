/**
 * solver — exact-cover DFS (SPEC UC-2/3/5, K10/K18/K19/K20; SAF).
 *
 * Çekirdek: slot-bağlı exact-cover. `solveTarget` 19 varyantla tüm çözüm
 * yollarını sayar (maxPaths erken çıkışlı; varyant yol başına tek kullanım —
 * generator K18). Slot-bound türevleri runtime kararları içindir:
 * - `tileWith`  — sabit 4 varyantı kaplıyor mu (siluet Onayla, K19).
 * - `matchCount` — N/4 Mastermind ışığı (yanlış onay geri bildirimi, K19).
 * - `canCover`  — kalan hücre + slot havuzları feasibility (sira, K20).
 * Generator bağımsızdır; generator solver'ı çağırabilir (tersi yasak, §6.6).
 * `solutionPaths` yalnız generator + ipucu içindir; runtime kararlar
 * bu çekirdeği `solutionPaths`'e bakmadan kullanır (purity kuralı 7).
 */
import { TETRO_VARIANTS, variantCells, variantKey } from "./pieces";
import type { TetroVariant } from "./types";

/** Çözümlenmiş yerleşim: varyant + tahtadaki konum. */
export interface SolvedPlacement {
  variant: TetroVariant;
  row: number;
  col: number;
}

export interface SolveResult {
  /** Çözüm yolları (her yol 4 yerleşim, slot=reel sıralı); maxPaths kadar. */
  paths: SolvedPlacement[][];
}

interface SlotPlacement {
  slot: number;
  variant: TetroVariant;
  row: number;
  col: number;
  /** Hedef hücre id'leri (target=1 hücrelerinin indeksleri). */
  cellIds: number[];
}

interface CoverInput {
  target: number[][];
  /** Slot başına varyant havuzu. */
  pools: readonly (readonly TetroVariant[])[];
  /** En fazla kaç tam kaplama (erken çıkış). */
  cap: number;
  /** true → varyant yol başına tek kullanım (solveTarget/K18 semantiği). */
  uniqueVariant: boolean;
}

/** Slot-bağlı exact-cover: ilk boş hücreyi kapatan slot+yerleşim dalları. */
function findCoverings(input: CoverInput): SolvedPlacement[][] {
  const { target, pools, cap, uniqueVariant } = input;
  const size = target.length;
  const idOf = new Map<string, number>();
  let N = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (target[r]![c] === 1) {
        idOf.set(`${r},${c}`, N);
        N++;
      }
    }
  }
  if (N === 0) return [];

  // Slot başına yerleşim listeleri (havuz içi varyant tekrarı elenir).
  const slots: SlotPlacement[][] = pools.map((pool, slot) => {
    const seen = new Set<string>();
    const out: SlotPlacement[] = [];
    for (const variant of pool) {
      const key = variantKey(variant);
      if (seen.has(key)) continue;
      seen.add(key);
      const cells = variantCells(variant);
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
          if (ok) out.push({ slot, variant, row, col, cellIds });
        }
      }
    }
    return out;
  });

  const results: SolvedPlacement[][] = [];
  const usedSlot = new Array<boolean>(pools.length).fill(false);
  const usedVariant = new Set<string>();
  const placedCells = new Set<number>();
  const chosen: SlotPlacement[] = [];

  function dfs(): void {
    if (results.length >= cap) return;
    if (placedCells.size === N) {
      // Slot sırası: generator `path[r]` → reel r eşlemesi yapar (K18-rev).
      results.push(
        [...chosen]
          .sort((a, b) => a.slot - b.slot)
          .map((p) => ({
            variant: p.variant,
            row: p.row,
            col: p.col,
          })),
      );
      return;
    }
    // İlk boş hücreyi kapatan dallar (slot sırası deterministik).
    let best = -1;
    for (let i = 0; i < N; i++) {
      if (!placedCells.has(i)) {
        best = i;
        break;
      }
    }
    if (best < 0) return;
    for (let s = 0; s < pools.length; s++) {
      if (usedSlot[s]) continue;
      for (const p of slots[s]!) {
        if (!p.cellIds.includes(best)) continue;
        if (p.cellIds.some((cid) => placedCells.has(cid))) continue;
        const vKey = variantKey(p.variant);
        if (uniqueVariant && usedVariant.has(vKey)) continue;
        usedSlot[s] = true;
        usedVariant.add(vKey);
        for (const cid of p.cellIds) placedCells.add(cid);
        chosen.push(p);
        dfs();
        chosen.pop();
        for (const cid of p.cellIds) placedCells.delete(cid);
        usedVariant.delete(vKey);
        usedSlot[s] = false;
        if (results.length >= cap) return;
      }
    }
  }

  dfs();
  return results;
}

/**
 * Target'ı tüm yollarıyla çöz (K18: varyant yol başına tek kullanım).
 * @param target boardSize × boardSize; 1 = hedef hücresi.
 * @param maxPaths erken çıkış eşiği (yollar bu sayıya ulaşınca dur).
 * @returns yollar; hiç yol yoksa null.
 */
export function solveTarget(
  target: number[][],
  maxPaths: number,
): SolveResult | null {
  const all: readonly TetroVariant[] = TETRO_VARIANTS;
  const paths = findCoverings({
    target,
    pools: [all, all, all, all],
    cap: maxPaths,
    uniqueVariant: true,
  });
  return paths.length > 0 ? { paths } : null;
}

/**
 * Siluet Onayla (K19): slot i = reels[i]'nin seçili varyantı; 16 hücreyi
 * tam kaplayan tek bir kaplama varsa yerleşimleri döner.
 * @returns ilk kaplama (slot sıralı); yoksa null.
 */
export function tileWith(
  target: number[][],
  variants: readonly TetroVariant[],
): SolvedPlacement[] | null {
  const paths = findCoverings({
    target,
    pools: variants.map((v) => [v] as const),
    cap: 1,
    uniqueVariant: false,
  });
  return paths[0] ?? null;
}

/**
 * N/4 Mastermind ışığı (K19): seçili varyantların her biri için bir tam
 * kaplama var mı — kapalmalarda eşleşen slot sayısı (maksimum).
 * @param cap tam kaplama sayım üst sınırı (performans; 32 pratikte yeter).
 */
export function matchCount(
  target: number[][],
  variants: readonly TetroVariant[],
  cap = 32,
): number {
  const all: readonly TetroVariant[] = TETRO_VARIANTS;
  const coverings = findCoverings({
    target,
    pools: [all, all, all, all],
    cap,
    uniqueVariant: false,
  });
  let best = 0;
  for (const covering of coverings) {
    let matched = 0;
    for (let i = 0; i < covering.length; i++) {
      if (variantKey(covering[i]!.variant) === variantKey(variants[i]!)) {
        matched++;
      }
    }
    best = Math.max(best, matched);
  }
  return best;
}

/**
 * Feasibility (K20): `target`'taki (kalan) hücreleri slot havuzlarıyla
 * tam kaplayan bir yerleşim var mı. PlaceNext'in "tamamlanabilirliği
 * koru" kontrolü; `target` boş hücre matrisi olabilir. Boş hücre + boş
 * havuz = true (hiçbir şey kapatılacak değil — tamamlandı).
 */
export function canCover(
  target: number[][],
  pools: readonly (readonly TetroVariant[])[],
): boolean {
  let cells = 0;
  for (const row of target) {
    for (const v of row) {
      if (v === 1) cells++;
    }
  }
  if (cells === 0) return pools.every((p) => p.length === 0);
  return (
    findCoverings({ target, pools, cap: 1, uniqueVariant: false }).length > 0
  );
}