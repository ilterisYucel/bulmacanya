/** RoboKod kademe/mod kuralları (SPEC K13/K14) — tek kaynak. */
import type { RoboMode, RoboTier } from "./types";

export const ROBO_MODES: readonly RoboMode[] = ["patika", "sensor", "usta"];
export const ROBO_TIERS: readonly RoboTier[] = ["kolay", "orta", "zor"];

export interface RoboTierRule {
  /** Grid boyu: 5×5 / 6×6 / 7×7 (K13). */
  gridN: 5 | 6 | 7;
  /** İç içe döngü derinlik tavanı (K13). */
  depth: number;
  /** Bütçe = par + slack (K13: +4 / +2 / +1). */
  slack: number;
  /** KOŞUL karosu palette mi (K5/K14: Sensör/Usta'da). */
  sensor: boolean;
  /** Bayrak hedefi var mı (K6/K14: Sensör/Usta). */
  flag: boolean;
}

export const ROBO_TIER_RULES: Record<RoboTier, RoboTierRule> = {
  kolay: { gridN: 5, depth: 1, slack: 4, sensor: false, flag: false },
  orta: { gridN: 6, depth: 2, slack: 2, sensor: true, flag: true },
  zor: { gridN: 7, depth: 3, slack: 1, sensor: true, flag: true },
};

export function isRoboMode(value: unknown): value is RoboMode {
  return typeof value === "string" && (ROBO_MODES as readonly string[]).includes(value);
}

export function isRoboTier(value: unknown): value is RoboTier {
  return typeof value === "string" && (ROBO_TIERS as readonly string[]).includes(value);
}