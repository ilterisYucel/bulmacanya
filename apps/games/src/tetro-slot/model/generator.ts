/**
 * generator — tohumlu silüet + rotasyon varyantı makara üretimi (SPEC UC-1,
 * K1/K3/K7/K18; SAF).
 *
 * Hat: seed → 4 rastgele varyant rastgele konuma yerleştir → 16 hücre +
 * bağlılık kontrolü → solver tüm yolları sayar (maxPaths=3) → 1–2 yol ise
 * kabul → reel adayları = çözüm varyantları (yol birleşimi) + aile öncelikli
 * çeldiriciler → par = min(toplam kol adımı) + 1 mandal (K10).
 *
 * Solver generator'a bağımlı DEĞİLDİR (§6.6); kabul/reddedme burada.
 */
import { pickIndex, shuffle } from "./rng";
import { TETRO_VARIANTS, variantCells, variantKey } from "./pieces";
import { solveTarget } from "./solver";
import { TETRO_TIER_RULES } from "./tiers";
import type { PieceId, TetroLevel, TetroSolutionPath, TetroTier, TetroVariant } from "./types";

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

/**
 * Kademe + tohum → doğrulanmış seviye.
 * @returns seviye; 60 denemede kabul yoksa null (pratikte imkânsız).
 */
export function generateLevel(tier: TetroTier, rng: () => number): TetroLevel | null {
  const rule = TETRO_TIER_RULES[tier];
  for (let attempt = 0; attempt < 60; attempt++) {
    const gen = generateTarget(rule.boardSize, rng);
    if (!gen) continue;
    // Solver: maxPaths=3 — 3 yol bulunursa (belki daha çok) reddedilir (K18).
    const res = solveTarget(gen.target, 3);
    if (!res) continue;
    const paths = res.paths;
    if (paths.length < 1 || paths.length > 2) continue;

    // Reel kurulumu: her kolda tüm yolların çözüm varyantları + çeldiriciler.
    const reelCount = paths[0]!.length;
    const solShapes: TetroVariant[][] = Array.from({ length: reelCount }, () => []);
    for (const path of paths) {
      for (let r = 0; r < reelCount; r++) {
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
      // (par ≥ 2; K10 "par buradan hesaplanır").
      const solIdx = new Set(
        shapes.map((s) => candidates.findIndex((c) => variantKey(c) === variantKey(s))),
      );
      let index = pickIndex(rng, candidates.length);
      while (solIdx.has(index)) index = pickIndex(rng, candidates.length);
      return { size: candidates.length, candidates, index };
    });

    // Çözüm yolları: aday indeksleri + yerleşimler.
    const solutionPaths: TetroSolutionPath[] = paths.map((path) => ({
      steps: path.map((p, r) => ({
        reel: r,
        candidateIndex: reels[r]!.candidates.findIndex(
          (c) => variantKey(c) === variantKey(p.variant),
        ),
        row: p.row,
        col: p.col,
      })),
    }));

    // par = min(toplam kol adımı) + 1 mandal onayı (K10).
    let minSteps = Infinity;
    for (const path of solutionPaths) {
      let steps = 0;
      for (const step of path.steps) {
        const reel = reels[step.reel]!;
        steps += circularDistance(reel.size, reel.index, step.candidateIndex);
      }
      minSteps = Math.min(minSteps, steps);
    }

    return {
      boardSize: rule.boardSize,
      target: gen.target,
      solutionPaths,
      par: minSteps + 1,
      reels,
    };
  }
  return null;
}