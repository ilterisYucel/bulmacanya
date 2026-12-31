/**
 * generator — tohumlu silüet + rotasyon varyantı makara üretimi (SPEC UC-1,
 * K1/K3/K7/K18-rev; SAF).
 *
 * Hat: seed → 4 rastgele varyant rastgele konuma yerleştir → 16 hücre +
 * bağlılık kontrolü → solver kaplamaları sayar (cap 8, erken çıkış) →
 * İLK yol = makara çözümü (varyant + çeldirici + başlangıç indeksi) →
 * solutionPaths ilk ≤2 yol (yalnız ipucu) → par = çözüm yolunun adımları
 * + 1 mandal (siluet/sayim) veya + 4 yerleştir (sira).
 *
 * K18 rev (2026-12-30): rastgele 4-parça hedefler neredeyse daima ≥3
 * kaplamaya sahiptir (ölçüm: 3000 hedefte 1–2 yol = 0); sıkılık hedefin
 * yol sayısından değil MAKARA ADAY KÜMESİNDEN gelir (kolay 1 çözüm + 2
 * çeldirici … zor 1 + 4). Zafer geometrik karar (K19/K20) — yol sayısı
 * doğruluğu değil yalnız ipucu çeşitliliğini etkiler.
 *
 * K22 (2026-12-30, rev: zincir bant): `spatialOrder` çözüm yolunu soldan
 * sağa dizer — bant kuralı zincir (ardışık cx farkı ≤ 1 → aynı bant),
 * bant içi yukarıdan aşağıya + hintPaths slot-permutasyon dedupe'sı;
 * solver/runtime değişmez (K19/K20 kararları solutionPaths'e bakmaz).
 *
 * Solver generator'a bağımlı DEĞİLDİR (§6.6); kabul/reddedme burada.
 */
import { pickIndex, shuffle } from "./rng";
import { TETRO_VARIANTS, variantCells, variantKey } from "./pieces";
import { solveTarget } from "./solver";
import { TETRO_TIER_RULES } from "./tiers";
import type {
  PieceId,
  TetroLevel,
  TetroMode,
  TetroSolutionPath,
  TetroTier,
  TetroVariant,
} from "./types";
import type { SolvedPlacement } from "./solver";

/** Çeldirici aile önceliği (K7): S/Z, L/J, T/I akraba; O kendi ailesi. */
const FAMILY: Record<PieceId, readonly PieceId[]> = {
  S: ["Z"],
  Z: ["S"],
  O: ["O"],
  I: ["T"],
  T: ["I"],
  J: ["L"],
  L: ["J"],
};

/** Dairesel uzaklık (en kısa yön). */
function circularDistance(size: number, from: number, to: number): number {
  const d = Math.abs(to - from) % size;
  return Math.min(d, size - d);
}

interface RawTarget {
  target: number[][];
}

/** 4 varyantı çakışmadan yerleştir; 16 hücre + bağlılık → ham target. */
function generateTarget(size: number, rng: () => number): RawTarget | null {
  for (let attempt = 0; attempt < 300; attempt++) {
    const target = Array.from({ length: size }, () => Array<number>(size).fill(0));
    let count = 0;
    for (let p = 0; p < 4; p++) {
      const variant = TETRO_VARIANTS[pickIndex(rng, TETRO_VARIANTS.length)]!;
      const cells = variantCells(variant);
      const maxR = Math.max(...cells.map((c) => c[0]));
      const maxC = Math.max(...cells.map((c) => c[1]));
      const row = pickIndex(rng, size - maxR);
      const col = pickIndex(rng, size - maxC);
      let fits = true;
      for (const [r, c] of cells) {
        if (target[row + r]![col + c] !== 0) {
          fits = false;
          break;
        }
      }
      if (!fits) continue;
      for (const [r, c] of cells) target[row + r]![col + c] = 1;
      count += 4;
    }
    if (count !== 16) continue;
    // Bağlılık: flood-fill tek parça mı.
    let start: [number, number] | null = null;
    for (let r = 0; r < size && !start; r++) {
      for (let c = 0; c < size; c++) {
        if (target[r]![c] === 1) {
          start = [r, c];
          break;
        }
      }
    }
    if (!start) continue;
    const seen = new Set<string>([`${start[0]},${start[1]}`]);
    const stack: [number, number][] = [start];
    while (stack.length > 0) {
      const [r, c] = stack.pop()!;
      for (const [dr, dc] of [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ] as const) {
        const nr = r + dr;
        const nc = c + dc;
        const key = `${nr},${nc}`;
        if (nr >= 0 && nr < size && nc >= 0 && nc < size && target[nr]![nc] === 1 && !seen.has(key)) {
          seen.add(key);
          stack.push([nr, nc]);
        }
      }
    }
    if (seen.size !== 16) continue;
    return { target };
  }
  return null;
}

/** Reel aday havuzu: çözüm varyantları hariç, aile öncelikli karışım. */
function decoyPool(solShapes: readonly TetroVariant[], rng: () => number): TetroVariant[] {
  const solKeys = new Set(solShapes.map((s) => variantKey(s)));
  const familyPieces = new Set<PieceId>();
  for (const shape of solShapes) {
    for (const f of FAMILY[shape.piece]) familyPieces.add(f);
  }
  const family: TetroVariant[] = [];
  const rest: TetroVariant[] = [];
  for (const v of TETRO_VARIANTS) {
    if (solKeys.has(variantKey(v))) continue;
    if (familyPieces.has(v.piece)) family.push(v);
    else rest.push(v);
  }
  return [...shuffle(rng, family), ...shuffle(rng, rest)];
}

/** Solver erken çıkış tavanı: yol seçimi + ipucu havuzu (K18 rev). */
const MAX_TILINGS = 8;

/**
 * K22 — uzamsal slot sırası (zincir bant): çözüm yolundaki 4 parçayı
 * gelecekleri kutuya göre **soldan sağa** diz. Bant kuralı **zincir**:
 * ardışık iki parçanın cx farkı ≤ 1 ise aynı bant, farklıysa yeni bant
 * (bant cx'ten ≤ 1 azalabilir — doğal okuma). Bantlar `cx` artan; bant
 * içi `cy` (yukarıdan aşağıya) artan (eşitlikte cx). Bant sınırları
 * deterministtir: zincir fark + cy sıralaması.
 */
function spatialOrder(path: readonly SolvedPlacement[]): SolvedPlacement[] {
  const boxes = path.map((p) => {
    const cells = variantCells(p.variant);
    const maxR = Math.max(...cells.map((c) => c[0]));
    const maxC = Math.max(...cells.map((c) => c[1]));
    return { p, cx: 2 * p.col + maxC, cy: 2 * p.row + maxR };
  });
  boxes.sort((a, b) => a.cx - b.cx || a.cy - b.cy);
  // Zincir bant: ardışık cx farkı ≤ 1 → aynı bant; bant içi cy (yukarı→aşağı).
  const out: { p: SolvedPlacement; cx: number; cy: number }[] = [];
  let band: typeof boxes = [];
  const flush = (): void => {
    band.sort((a, b) => a.cy - b.cy || a.cx - b.cx);
    out.push(...band);
  };
  for (const box of boxes) {
    if (band.length > 0 && box.cx - band[band.length - 1]!.cx > 1) {
      flush();
      band = [];
    }
    band.push(box);
  }
  flush();
  return out.map((b) => b.p);
}

/**
 * Kademe + mod + tohum → doğrulanmış seviye.
 * @returns seviye; 60 denemede kabul yoksa null (pratikte imkânsız).
 */
export function generateLevel(
  tier: TetroTier,
  rng: () => number,
  mode: TetroMode = "siluet",
): TetroLevel | null {
  const rule = TETRO_TIER_RULES[tier];
  for (let attempt = 0; attempt < 60; attempt++) {
    const gen = generateTarget(rule.boardSize, rng);
    if (!gen) continue;
    // Solver: kaplamaları say (cap 8) — ilk ≤2 yol ipucu havuzudur (K18-rev).
    const res = solveTarget(gen.target, MAX_TILINGS);
    if (!res) continue;
    // K22: her yol parçalarını soldan sağa (bant içi yukarıdan aşağıya) diz;
    // slot permütasyonu kopyası olan aynı tiling'i tekilleştir.
    const seenPaths = new Set<string>();
    const hintPaths: SolvedPlacement[][] = [];
    for (const path of res.paths) {
      const ordered = spatialOrder(path);
      const key = ordered
        .map((p) => `${variantKey(p.variant)}:${p.row},${p.col}`)
        .join("|");
      if (seenPaths.has(key)) continue;
      seenPaths.add(key);
      hintPaths.push(ordered);
      if (hintPaths.length === 2) break;
    }

    // Reel kurulumu: kol başına ilk ≤2 yolun çözüm varyantları (birleşim)
    // + aile öncelikli çeldiriciler.
    const solShapes: TetroVariant[][] = Array.from({ length: 4 }, () => []);
    for (const path of hintPaths) {
      for (let r = 0; r < 4; r++) {
        const shape = path[r]!.variant;
        if (!solShapes[r]!.some((s) => variantKey(s) === variantKey(shape))) {
          solShapes[r]!.push(shape);
        }
      }
    }
    const reels = solShapes.map((shapes) => {
      const need = Math.max(0, rule.candidates - shapes.length);
      const decoys = decoyPool(shapes, rng).slice(0, need);
      const candidates = shuffle(rng, [...shapes, ...decoys]);
      // Başlangıç indeksi çözüm adaylarından farklı: her kol ≥ 1 adım ister
      // (par buradan hesaplanır; K10 rev).
      const solIdx = new Set(
        shapes.map((s) =>
          candidates.findIndex((c) => variantKey(c) === variantKey(s)),
        ),
      );
      let index = pickIndex(rng, candidates.length);
      while (solIdx.has(index)) index = pickIndex(rng, candidates.length);
      return { size: candidates.length, candidates, index };
    });

    // Çözüm yolları: aday indeksleri + yerleşimler (yalnız ipucu, ≤2).
    const solutionPaths: TetroSolutionPath[] = hintPaths.map((path) => ({
      steps: path.map((p, r) => ({
        reel: r,
        candidateIndex: reels[r]!.candidates.findIndex((c) =>
          variantKey(c) === variantKey(p.variant),
        ),
        row: p.row,
        col: p.col,
      })),
    }));

    // par = ilk yolun toplam kol adımı + 1 mandal (siluet/sayim) / + 4 yerleştir (sira).
    let steps = 0;
    for (const step of solutionPaths[0]!.steps) {
      const reel = reels[step.reel]!;
      steps += circularDistance(reel.size, reel.index, step.candidateIndex);
    }

    // K26: sayim reveal kareleri — solutionPaths[0]'ın her adımı için o
    // makaranın çözüm varyantının yerleşim kutusundan target içindeki ilk
    // hücre. Adım sırası + variantCells sırası deterministik → ek rng yok.
    const revealCells: ReadonlyArray<readonly [number, number]> =
      mode === "sayim"
        ? solutionPaths[0]!.steps.map((step) => {
            const variant = reels[step.reel]!.candidates[step.candidateIndex]!;
            for (const [r, c] of variantCells(variant)) {
              if (gen.target[step.row + r]![step.col + c] === 1) {
                return [step.row + r, step.col + c] as const;
              }
            }
            // Erişilemez: yol adımı target kaplaması garantili (yukarıda doğrulandı).
            throw new Error("tetro-slot: reveal hücresi bulunamadı");
          })
        : [];

    return {
      boardSize: rule.boardSize,
      target: gen.target,
      solutionPaths,
      revealCells,
      par: steps + (mode === "sira" ? 4 : 1),
      reels,
    };
  }
  return null;
}