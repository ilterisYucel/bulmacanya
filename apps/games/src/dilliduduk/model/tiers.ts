/** DilliDüdük kademe kuralları (SPEC K3) — tek kaynak. */
import type { DilliTier } from "@bulmacanya/shared";
import type { DilliMode } from "./types";

export const DILLI_MODES: readonly DilliMode[] = ["kasa", "dinle", "anlam"];
export const DILLI_TIERS: readonly DilliTier[] = ["kolay", "orta", "zor"];

export interface DilliTierRule {
  /** Çark başına kelime sayısı. */
  words: number;
  /** Kelime havuzu kademesi (`DilliWord.tier`). */
  wordTier: DilliTier;
}

export const DILLI_TIER_RULES: Record<DilliTier, DilliTierRule> = {
  kolay: { words: 3, wordTier: "kolay" },
  orta: { words: 5, wordTier: "orta" },
  zor: { words: 10, wordTier: "zor" },
};

export function isDilliMode(value: unknown): value is DilliMode {
  return typeof value === "string" && (DILLI_MODES as readonly string[]).includes(value);
}

export function isDilliTier(value: unknown): value is DilliTier {
  return typeof value === "string" && (DILLI_TIERS as readonly string[]).includes(value);
}
