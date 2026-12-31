/**
 * levels — RoboKod seviye üretimi (SPEC UC-4, K12/K13; SAF).
 *
 * Karışık pipeline (K12):
 * - El yapımı: her mod×kademe 2-3 giriş seviyesi (ders merdiveni, sabit
 *   tohum) + Usta/Zor elit seti (A6).
 * - Generator: tohumlu (mulberry32, `baseSeed + levelNo*7919 + attempt*104729`)
 *   → grid + duvar + çip (+ bayrak) → solver par → par bütçesi aşılırsa reddet
 *   (yeniden tohumla).
 * - Verifier: deterministik replay — aynı tohum aynı seviye + par (AK-4.1/4.2).
 *
 * Kademe (K13): kolay 5×5 / orta 6×6 / zor 7×7; bütçe par+4/+2/+1.
 *
 * Purity: solver'ı çağırabilir (§5 madde 3).
 */
import type { RoboLevel, RoboMode, RoboTier } from "./types";
import { ROBO_TIER_RULES } from "./tiers";
import { mulberry32, pickIndex, shuffle } from "./rng";
import { solvePar } from "./solver";

export interface LevelSeed {
  mode: RoboMode;
  tier: RoboTier;
  levelNo: number;
}

/** Seviye tohumu: baseSeed + levelNo*7919 + attempt*104729 (TetroSlot şablonu). */
export function levelSeed(baseSeed: number, levelNo: number, attempt: number): number {
  return baseSeed + levelNo * 7919 + attempt * 104729;
}

/** 0/1 matris üretici. */
function walls(n: number, fill: (r: number, c: number) => number): number[][] {
  return Array.from({ length: n }, (_, r) =>
    Array.from({ length: n }, (_, c) => fill(r, c)),
  );
}

/** Duvar hücre seti → 0/1 matris. */
function wallGrid(n: number, cells: ReadonlySet<string>): number[][] {
  return Array.from({ length: n }, (_, r) =>
    Array.from({ length: n }, (_, c) => (cells.has(`${r},${c}`) ? 1 : 0)),
  );
}

// ---------------------------------------------------------------------------
// El yapımı seviyeler (ders merdiveni — K12)
// ---------------------------------------------------------------------------

export interface Handcrafted {
  id: string;
  mode: RoboMode;
  tier: RoboTier;
  levelNo: number;
  level: RoboLevel;
}

/**
 * El yapımı set. Her seviyede: çipler + (bayrak) + start. Par solver ile
 * hesaplanır (T-3 build'de par alanı doldurulur; `solution` opsiyonel).
 */
export const HANDCRAFTED: Handcrafted[] = [
  // --- Patika kolay: ders merdiveni (par + 4 bütçe) ---
  {
    id: "patika-kolay-0",
    mode: "patika",
    tier: "kolay",
    levelNo: 0,
    level: {
      gridN: 5,
      walls: walls(5, () => 0),
      chips: [[2, 3]],
      flag: null,
      start: { row: 2, col: 2, facing: 1 },
      budget: 5,
      par: 0, // build'de solvePar ile doldurulur
    },
  },
  {
    id: "patika-kolay-1",
    mode: "patika",
    tier: "kolay",
    levelNo: 1,
    level: {
      gridN: 5,
      walls: walls(5, () => 0),
      chips: [
        [1, 2],
        [3, 2],
      ],
      flag: null,
      start: { row: 2, col: 2, facing: 1 },
      budget: 6,
      par: 0,
    },
  },
  {
    id: "patika-kolay-2",
    mode: "patika",
    tier: "kolay",
    levelNo: 2,
    level: {
      gridN: 5,
      walls: walls(5, () => 0),
      chips: [
        [0, 4],
        [4, 0],
      ],
      flag: null,
      start: { row: 2, col: 2, facing: 1 },
      budget: 9,
      par: 0,
    },
  },
  // --- Patika orta: derinlik 2 ---
  {
    id: "patika-orta-0",
    mode: "patika",
    tier: "orta",
    levelNo: 0,
    level: {
      gridN: 6,
      walls: walls(6, () => 0),
      chips: [
        [1, 1],
        [4, 4],
      ],
      flag: null,
      start: { row: 3, col: 2, facing: 1 },
      budget: 10,
      par: 0,
    },
  },
  {
    id: "patika-orta-1",
    mode: "patika",
    tier: "orta",
    levelNo: 1,
    level: {
      gridN: 6,
      walls: wallGrid(6, new Set(["2,3", "3,3", "4,3"])),
      chips: [
        [1, 4],
        [5, 1],
      ],
      flag: null,
      start: { row: 2, col: 1, facing: 1 },
      budget: 11,
      par: 0,
    },
  },
  {
    id: "patika-orta-2",
    mode: "patika",
    tier: "orta",
    levelNo: 2,
    level: {
      gridN: 6,
      walls: wallGrid(6, new Set(["1,1", "1,2", "2,1", "3,4"])),
      chips: [
        [4, 1],
        [4, 3],
      ],
      flag: null,
      start: { row: 5, col: 4, facing: 3 },
      budget: 12,
      par: 0,
    },
  },
  // --- Patika zor: derinlik 3 ---
  {
    id: "patika-zor-0",
    mode: "patika",
    tier: "zor",
    levelNo: 0,
    level: {
      gridN: 7,
      walls: wallGrid(7, new Set(["2,2", "2,3", "3,2", "4,5", "5,5"])),
      chips: [
        [0, 0],
        [6, 6],
        [3, 6],
      ],
      flag: null,
      start: { row: 1, col: 1, facing: 1 },
      budget: 18,
      par: 0,
    },
  },
  {
    id: "patika-zor-1",
    mode: "patika",
    tier: "zor",
    levelNo: 1,
    level: {
      gridN: 7,
      walls: wallGrid(7, new Set(["1,1", "2,1", "3,3", "4,3", "5,5"])),
      chips: [
        [6, 0],
        [0, 6],
        [4, 6],
      ],
      flag: null,
      start: { row: 3, col: 4, facing: 1 },
      budget: 19,
      par: 0,
    },
  },
  {
    id: "patika-zor-2",
    mode: "patika",
    tier: "zor",
    levelNo: 2,
    level: {
      gridN: 7,
      walls: wallGrid(7, new Set(["1,2", "1,3", "2,2", "4,4", "5,4"])),
      chips: [
        [6, 1],
        [1, 6],
        [3, 0],
      ],
      flag: null,
      start: { row: 5, col: 5, facing: 3 },
      budget: 20,
      par: 0,
    },
  },
  // --- Usta kolay: ders merdiveni (A6) ---
  {
    id: "usta-kolay-0",
    mode: "usta",
    tier: "kolay",
    levelNo: 0,
    level: {
      gridN: 5,
      walls: wallGrid(5, new Set(["1,2", "3,2"])),
      chips: [
        [0, 4],
        [4, 0],
      ],
      flag: [4, 4],
      start: { row: 2, col: 2, facing: 1 },
      budget: 11,
      par: 0,
    },
  },
  {
    id: "usta-kolay-1",
    mode: "usta",
    tier: "kolay",
    levelNo: 1,
    level: {
      gridN: 5,
      walls: wallGrid(5, new Set(["2,1", "2,3"])),
      chips: [
        [1, 1],
        [3, 3],
      ],
      flag: [4, 4],
      start: { row: 2, col: 2, facing: 1 },
      budget: 12,
      par: 0,
    },
  },
  {
    id: "usta-kolay-2",
    mode: "usta",
    tier: "kolay",
    levelNo: 2,
    level: {
      gridN: 5,
      walls: wallGrid(5, new Set(["1,1", "1,2", "2,1", "3,3"])),
      chips: [
        [0, 0],
        [4, 2],
      ],
      flag: [4, 0],
      start: { row: 2, col: 3, facing: 3 },
      budget: 11,
      par: 0,
    },
  },
  // --- Usta orta: derinlik 2 + bayrak (A6) ---
  {
    id: "usta-orta-0",
    mode: "usta",
    tier: "orta",
    levelNo: 0,
    level: {
      gridN: 6,
      walls: wallGrid(6, new Set(["2,2", "2,3", "3,2", "4,4"])),
      chips: [
        [1, 5],
        [5, 1],
      ],
      flag: [0, 0],
      start: { row: 3, col: 4, facing: 3 },
      budget: 12,
      par: 0,
    },
  },
  {
    id: "usta-orta-1",
    mode: "usta",
    tier: "orta",
    levelNo: 1,
    level: {
      gridN: 6,
      walls: wallGrid(6, new Set(["1,1", "2,1", "3,4", "4,4"])),
      chips: [
        [0, 5],
        [5, 0],
      ],
      flag: [5, 5],
      start: { row: 2, col: 3, facing: 1 },
      budget: 13,
      par: 0,
    },
  },
  {
    id: "usta-orta-2",
    mode: "usta",
    tier: "orta",
    levelNo: 2,
    level: {
      gridN: 6,
      walls: wallGrid(6, new Set(["2,2", "3,2", "2,3", "4,1"])),
      chips: [
        [0, 4],
        [5, 3],
      ],
      flag: [0, 0],
      start: { row: 3, col: 1, facing: 1 },
      budget: 14,
      par: 0,
    },
  },
  // --- Sensör kolay: KOŞUL karosu (par + 4) ---
  {
    id: "sensor-kolay-0",
    mode: "sensor",
    tier: "kolay",
    levelNo: 0,
    level: {
      gridN: 5,
      walls: walls(5, () => 0),
      chips: [
        [2, 3],
        [2, 4],
      ],
      flag: null,
      start: { row: 2, col: 2, facing: 1 },
      budget: 5,
      par: 0,
    },
  },
  {
    id: "sensor-kolay-1",
    mode: "sensor",
    tier: "kolay",
    levelNo: 1,
    level: {
      gridN: 5,
      walls: walls(5, () => 0),
      chips: [
        [1, 1],
        [1, 2],
        [3, 2],
      ],
      flag: null,
      start: { row: 2, col: 2, facing: 1 },
      budget: 6,
      par: 0,
    },
  },
  {
    id: "sensor-kolay-2",
    mode: "sensor",
    tier: "kolay",
    levelNo: 2,
    level: {
      gridN: 5,
      walls: walls(5, () => 0),
      chips: [
        [0, 3],
        [0, 4],
        [4, 1],
      ],
      flag: null,
      start: { row: 2, col: 2, facing: 1 },
      budget: 7,
      par: 0,
    },
  },
  // --- Sensör orta: bayrak + 2 sensör ---
  {
    id: "sensor-orta-0",
    mode: "sensor",
    tier: "orta",
    levelNo: 0,
    level: {
      gridN: 6,
      walls: walls(6, () => 0),
      chips: [
        [2, 2],
        [3, 3],
      ],
      flag: [4, 4],
      start: { row: 1, col: 1, facing: 1 },
      budget: 12,
      par: 0,
    },
  },
  {
    id: "sensor-orta-1",
    mode: "sensor",
    tier: "orta",
    levelNo: 1,
    level: {
      gridN: 6,
      walls: wallGrid(6, new Set(["2,2", "2,3", "3,2"])),
      chips: [
        [1, 4],
        [4, 1],
      ],
      flag: [5, 4],
      start: { row: 2, col: 1, facing: 1 },
      budget: 13,
      par: 0,
    },
  },
  {
    id: "sensor-orta-2",
    mode: "sensor",
    tier: "orta",
    levelNo: 2,
    level: {
      gridN: 6,
      walls: wallGrid(6, new Set(["1,3", "2,3", "3,3", "4,3"])),
      chips: [
        [0, 0],
        [5, 5],
      ],
      flag: [0, 5],
      start: { row: 2, col: 1, facing: 1 },
      budget: 14,
      par: 0,
    },
  },
  // --- Sensör zor: 3 sensör + bayrak ---
  {
    id: "sensor-zor-0",
    mode: "sensor",
    tier: "zor",
    levelNo: 0,
    level: {
      gridN: 7,
      walls: wallGrid(7, new Set(["2,2", "2,3", "3,2", "4,4", "5,5"])),
      chips: [
        [0, 0],
        [6, 6],
        [0, 6],
        [6, 0],
      ],
      flag: [3, 3],
      start: { row: 1, col: 1, facing: 1 },
      budget: 20,
      par: 0,
    },
  },
  {
    id: "sensor-zor-1",
    mode: "sensor",
    tier: "zor",
    levelNo: 1,
    level: {
      gridN: 7,
      walls: wallGrid(7, new Set(["1,1", "1,2", "2,1", "4,3", "5,3"])),
      chips: [
        [6, 5],
        [0, 4],
        [4, 0],
      ],
      flag: [6, 6],
      start: { row: 3, col: 5, facing: 1 },
      budget: 21,
      par: 0,
    },
  },
  {
    id: "sensor-zor-2",
    mode: "sensor",
    tier: "zor",
    levelNo: 2,
    level: {
      gridN: 7,
      walls: wallGrid(7, new Set(["3,3", "3,4", "4,3", "2,5", "5,1"])),
      chips: [
        [0, 0],
        [0, 6],
        [6, 3],
      ],
      flag: [1, 1],
      start: { row: 5, col: 5, facing: 3 },
      budget: 22,
      par: 0,
    },
  },
  // --- Usta zor: elit + bayrak (A6) ---
  {
    id: "usta-zor-0",
    mode: "usta",
    tier: "zor",
    levelNo: 0,
    level: {
      gridN: 7,
      walls: wallGrid(7, new Set(["2,2", "2,3", "3,2", "4,4", "4,5", "5,4", "1,5"])),
      chips: [
        [0, 6],
        [6, 0],
        [3, 6],
      ],
      flag: [6, 6],
      start: { row: 1, col: 1, facing: 1 },
      budget: 15,
      par: 0,
    },
  },
  {
    id: "usta-zor-1",
    mode: "usta",
    tier: "zor",
    levelNo: 1,
    level: {
      gridN: 7,
      walls: wallGrid(7, new Set(["3,3", "3,4", "4,3", "2,5", "5,2"])),
      chips: [
        [0, 0],
        [0, 6],
        [6, 3],
      ],
      flag: [1, 1],
      start: { row: 5, col: 5, facing: 3 },
      budget: 16,
      par: 0,
    },
  },
  {
    id: "usta-zor-2",
    mode: "usta",
    tier: "zor",
    levelNo: 2,
    level: {
      gridN: 7,
      walls: wallGrid(7, new Set(["1,1", "1,2", "2,1", "3,5", "4,5", "5,5", "2,3"])),
      chips: [
        [6, 1],
        [1, 6],
        [5, 0],
      ],
      flag: [3, 3],
      start: { row: 0, col: 4, facing: 2 },
      budget: 17,
      par: 0,
    },
  },
];

/** El yapımı seviye (mod/tier/levelNo eşleşirse). */
export function handcraftedLevel(
  mode: RoboMode,
  tier: RoboTier,
  levelNo: number,
): RoboLevel | null {
  const found = HANDCRAFTED.find(
    (h) => h.mode === mode && h.tier === tier && h.levelNo === levelNo,
  );
  return found ? found.level : null;
}

// ---------------------------------------------------------------------------
// Generator (K12)
// ---------------------------------------------------------------------------

/** Çipsiz/bayraksız hücreler (çakışma kontrolü). */
function freeCells(level: { gridN: number; walls: number[][]; start: { row: number; col: number } }): Array<readonly [number, number]> {
  const cells: Array<readonly [number, number]> = [];
  for (let r = 0; r < level.gridN; r++) {
    for (let c = 0; c < level.gridN; c++) {
      if (level.walls[r]![c] === 1) continue;
      if (r === level.start.row && c === level.start.col) continue;
      cells.push([r, c]);
    }
  }
  return cells;
}

/**
 * Tohumlu generator: start + duvar + çip (+ bayrak) yerleşimi → solver par →
 * bütçe aşılırsa reddet.
 *
 * @returns seviye; 60 denemede kabul yoksa null (bir kademe yukarı tohumla).
 */
export function generateLevel(mode: RoboMode, tier: RoboTier, seed: number): RoboLevel | null {
  const rule = ROBO_TIER_RULES[tier];
  const rng = mulberry32(seed);
  for (let attempt = 0; attempt < 60; attempt++) {
    const gridN = rule.gridN;
    // Start: rastgele hücre.
    const start = {
      row: pickIndex(rng, gridN),
      col: pickIndex(rng, gridN),
      facing: pickIndex(rng, 4) as 0 | 1 | 2 | 3,
    };
    // Duvar: %15-25 (rastgele hücreler; start'ın komşuluğu serbest).
    const wallDensity = 0.15 + rng() * 0.1;
    const wallCells = new Set<string>();
    for (let r = 0; r < gridN; r++) {
      for (let c = 0; c < gridN; c++) {
        if (r === start.row && c === start.col) continue;
        if (rng() < wallDensity) wallCells.add(`${r},${c}`);
      }
    }
    // Çip sayısı: 2-4 (mod/kademe bağımsız basit).
    const chipCount = 2 + pickIndex(rng, 3);
    // Bayrak: sensor/usta + orta/zor (K14) — mod kararına göre.
    const wantFlag = (mode === "sensor" || mode === "usta") && tier !== "kolay";
    // Yerleşim adayı: boş hücreler.
    const candidate: RoboLevel = {
      gridN,
      walls: wallGrid(gridN, wallCells),
      chips: [],
      flag: null,
      start,
      budget: 0,
      par: 0,
    };
    let pool = freeCells(candidate);
    if (pool.length < chipCount + 2) continue;
    const shuffled = shuffle(rng, pool);
    const chips: Array<readonly [number, number]> = [];
    for (const cell of shuffled) {
      if (chips.length >= chipCount) break;
      chips.push(cell);
    }
    let flag: readonly [number, number] | null = null;
    if (wantFlag) {
      const rest = shuffled.slice(chipCount);
      flag = rest.length > 0 ? rest[0]! : null;
    }
    candidate.chips = chips;
    candidate.flag = flag;
    // Par + bütçe.
    const solved = solvePar(candidate, rule.slack + 8);
    if (solved === null) continue; // çözülemez → reddet
    candidate.par = solved.par;
    candidate.budget = solved.par + rule.slack;
    if (solved.par > candidate.budget) continue; // aşırı zor → reddet
    return candidate;
  }
  return null;
}

/**
 * Seviye seçimi: el yapımı öncelikli (K12); yoksa generator.
 * `levelNo` 0..N el yapımı aralığındaysa el yapımı, sonrası generator.
 */
export function levelFor(
  mode: RoboMode,
  tier: RoboTier,
  levelNo: number,
  baseSeed: number,
): RoboLevel | null {
  const hand = handcraftedLevel(mode, tier, levelNo);
  if (hand) return hand;
  const seed = levelSeed(baseSeed, levelNo, 0);
  return generateLevel(mode, tier, seed);
}