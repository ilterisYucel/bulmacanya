/**
 * difficulty — zorluk parametreleri + sonsuz mod ölçekleme (UC-4, K12/K13, §4.4).
 *
 * Tek kaynak: `DIFFICULTY_PARAMS`. Sonsuz modda her 20 katta bir üst kademeye
 * doğru lerp edilir; tavan Zor (FR-4.4). Diğer modlarda taban sabittir.
 *
 * Yan etkiler: YOK.
 */
import type { Difficulty, GameMode, PhysicsParams } from "./types";

export const DIFFICULTY_PARAMS: Record<Difficulty, PhysicsParams> = {
  kolay: {
    gravity: 6,
    rotorMaxOmega: 2.2,
    rotorTorque: 10,
    breakerRatio: 0,
    gapMin: 1.5,
    gapMax: 2.2,
    landingMagnet: 1.2,
    passiveDamping: 0.15,
    stoneEvery: 3,
  },
  orta: {
    gravity: 8,
    rotorMaxOmega: 3,
    rotorTorque: 14,
    breakerRatio: 0.12,
    gapMin: 1.8,
    gapMax: 2.6,
    landingMagnet: 0.4,
    passiveDamping: 0.12,
    stoneEvery: 5,
  },
  zor: {
    gravity: 10,
    rotorMaxOmega: 4,
    rotorTorque: 20,
    breakerRatio: 0.22,
    gapMin: 2.2,
    gapMax: 3.0,
    landingMagnet: 0,
    passiveDamping: 0.1,
    stoneEvery: 7,
  },
};

const TIER_ORDER: Difficulty[] = ["kolay", "orta", "zor"];

/** Sonsuz modda kaç katta bir kademe atlanır (FR-4.4). */
export const FLOORS_PER_TIER = 20;

const NUMERIC_KEYS: Array<keyof PhysicsParams> = [
  "gravity",
  "rotorMaxOmega",
  "rotorTorque",
  "breakerRatio",
  "gapMin",
  "gapMax",
  "landingMagnet",
  "passiveDamping",
  "stoneEvery",
];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Moda + kata göre efektif parametreler.
 * Sonsuz: kademe = taban + floor(20), bant içinde bir üst kademeye lerp.
 */
export function paramsFor(
  difficulty: Difficulty,
  floor: number,
  mode: GameMode,
): PhysicsParams {
  const base = DIFFICULTY_PARAMS[difficulty];
  if (mode !== "endless") return { ...base };
  const baseIdx = TIER_ORDER.indexOf(difficulty);
  const tierIdx = Math.min(TIER_ORDER.length - 1, baseIdx + Math.floor(floor / FLOORS_PER_TIER));
  const current = DIFFICULTY_PARAMS[TIER_ORDER[tierIdx]!]!;
  if (tierIdx >= TIER_ORDER.length - 1) return { ...current };
  const next = DIFFICULTY_PARAMS[TIER_ORDER[tierIdx + 1]!]!;
  const t = (floor % FLOORS_PER_TIER) / FLOORS_PER_TIER;
  const out = { ...current } as Record<keyof PhysicsParams, number>;
  for (const key of NUMERIC_KEYS) {
    out[key] = lerp(current[key], next[key], t);
  }
  out.stoneEvery = Math.max(0, Math.round(out.stoneEvery));
  return out as unknown as PhysicsParams;
}
