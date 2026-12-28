/** TetroSlot kademe/mod kuralları (SPEC K5/K6) — tek kaynak. */
import type { TetroMode, TetroTier } from "./types";

export const TETRO_MODES: readonly TetroMode[] = ["siluet", "sayim", "sira"];
export const TETRO_TIERS: readonly TetroTier[] = ["kolay", "orta", "zor"];

export interface TetroTierRule {
  /** Tahta boyu (5×5 veya 6×6). */
  boardSize: 5 | 6;
  /** Makara başına aday sayısı (K1: 3–5; kolay 3, orta 4, zor 5). */
  candidates: number;
}

export const TETRO_TIER_RULES: Record<TetroTier, TetroTierRule> = {
  kolay: { boardSize: 5, candidates: 3 },
  orta: { boardSize: 5, candidates: 4 },
  zor: { boardSize: 6, candidates: 5 },
};

export function isTetroMode(value: unknown): value is TetroMode {
  return typeof value === "string" && (TETRO_MODES as readonly string[]).includes(value);
}

export function isTetroTier(value: unknown): value is TetroTier {
  return typeof value === "string" && (TETRO_TIERS as readonly string[]).includes(value);
}