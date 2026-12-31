/**
 * Skill sistemi (SKILL-SISTEMI-SPEC K1/K4/K6/K7): 6 ana skill + oyun–skill
 * ağırlık kataloğu üzerinden ispatlanabilir kazanım matematiği.
 *
 * Formül (K4): gain = round(BASE × weight × tierMult), BASE = 1;
 * tierMult: kolay 1 · orta 1.5 · zor 2 · uzman 2.5.
 * Geçersiz tier/game/weight → 0 (güven sınırı; yazma yok).
 * Yeni skill: SKILLS + SKILL_LABEL_KEYS + i18n `profile.<id>`; yeni oyun:
 * GAME_CATALOG.skills (kontrat testi zorlar).
 */
import type { IconName } from "@bulmacanya/ui";
import type { TrKey } from "../../../shared/lib";
import { gameSkills, type GameId } from "../../game/@x/skill";

export type SkillId = "zeka" | "dikkat" | "refleks" | "hafiza" | "hesaplama" | "kelime";

export const SKILL_IDS: readonly SkillId[] = [
  "zeka",
  "dikkat",
  "refleks",
  "hafiza",
  "hesaplama",
  "kelime",
];

export interface SkillInfo {
  id: SkillId;
  labelKey: TrKey;
  icon: IconName;
}

const SKILL_ICONS: Record<SkillId, IconName> = {
  zeka: "brain",
  dikkat: "eye",
  refleks: "bolt",
  hafiza: "cards",
  hesaplama: "calculator",
  kelime: "book",
};

export const SKILLS: readonly SkillInfo[] = SKILL_IDS.map((id) => ({
  id,
  labelKey: `profile.${id}` as TrKey,
  icon: SKILL_ICONS[id],
}));

export const SKILL_LABEL_KEYS: Record<SkillId, TrKey> = {
  zeka: "profile.zeka",
  dikkat: "profile.dikkat",
  refleks: "profile.refleks",
  hafiza: "profile.hafiza",
  hesaplama: "profile.hesaplama",
  kelime: "profile.kelime",
};

/** Skill üst sınırı (profil çubuğu 0–100; ödül eşiği). */
export const SKILL_MAX = 100;

export type SkillTier = "kolay" | "orta" | "zor" | "uzman";

export const SKILL_TIER_MULTIPLIER: Record<SkillTier, number> = {
  kolay: 1,
  orta: 1.5,
  zor: 2,
  uzman: 2.5,
};

export const BASE_SKILL_GAIN = 1;

export interface SkillWeight {
  id: SkillId;
  /** 0–1 arası katsayı (en az bir oyunda 1.0 birincil). */
  weight: number;
}

/** Kademe çarpanı; bilinmeyen kademe 0 (kazanım yok). */
export function skillTierMultiplier(tier: string): number {
  return SKILL_TIER_MULTIPLIER[tier as SkillTier] ?? 0;
}

/** Tek ağırlık için tam sayı kazanım; geçersiz değerlerde 0. */
export function skillGain(weight: number, tier: string): number {
  const mult = skillTierMultiplier(tier);
  if (!Number.isFinite(weight) || weight <= 0 || mult <= 0) return 0;
  return Math.round(BASE_SKILL_GAIN * weight * mult);
}

/** Oyun × kademe → tüm skill'ler için kazanım haritası (yoklar 0). */
export function skillGains(gameId: GameId, tier: string): Record<SkillId, number> {
  const gains = Object.fromEntries(SKILL_IDS.map((id) => [id, 0])) as Record<SkillId, number>;
  if (skillTierMultiplier(tier) <= 0) return gains;
  for (const { id, weight } of gameSkills(gameId)) {
    gains[id] = skillGain(weight, tier);
  }
  return gains;
}

export type SkillRankId = "caylak" | "amator" | "usta" | "efsane" | "max";

export interface SkillRank {
  id: SkillRankId;
  /** Bu rütbenin başladığı en düşük skill değeri. */
  min: number;
  labelKey: TrKey;
}

export const SKILL_RANKS: readonly SkillRank[] = [
  { id: "caylak", min: 0, labelKey: "profile.rank.caylak" },
  { id: "amator", min: 25, labelKey: "profile.rank.amator" },
  { id: "usta", min: 50, labelKey: "profile.rank.usta" },
  { id: "efsane", min: 75, labelKey: "profile.rank.efsane" },
  { id: "max", min: 100, labelKey: "profile.rank.max" },
];

/** Skill değerinin rütbesi (K12): negatif/NaN Çaylak; eşikler artan sırada. */
export function skillRank(value: number): SkillRank {
  const amount = Number.isFinite(value) ? value : 0;
  let rank = SKILL_RANKS[0]!;
  for (const candidate of SKILL_RANKS) {
    if (amount >= candidate.min) rank = candidate;
  }
  return rank;
}

export interface SkillReward {
  /** Ödül oyununun katalog ID'si (yeni oyun eklendiğinde bağlanır). */
  gameId: string;
  /** Gerekli skill değeri (100). */
  threshold: number;
}

/** Skill 100 ödül oyunu haritası — K7: developer açıkça belirtmeden boş kalır. */
export const SKILL_REWARDS: Partial<Record<SkillId, SkillReward>> = {
  dikkat: { gameId: "tetro-slot", threshold: 100 },
  zeka: { gameId: "robo-kod", threshold: 100 },
};

/** Skill değeri ödül eşiğine ulaştı mı? (Eşleme yoksa her zaman false.) */
export function rewardUnlocked(
  skill: SkillId,
  value: number,
  rewards: Partial<Record<SkillId, SkillReward>> = SKILL_REWARDS,
): boolean {
  const reward = rewards[skill];
  return reward !== undefined && value >= reward.threshold;
}

/** Oyun ödül oyunu mu? → kilidi açan skill ID'si (değilse null). */
export function rewardSkillForGame(
  gameId: string,
  rewards: Partial<Record<SkillId, SkillReward>> = SKILL_REWARDS,
): SkillId | null {
  for (const [skill, reward] of Object.entries(rewards) as Array<
    [SkillId, SkillReward]
  >) {
    if (reward.gameId === gameId) return skill;
  }
  return null;
}

/**
 * Ödül oyunu kilidi: oyun ödül oyunu + unlock skill eşiğinin altındaysa.
 * Görünüm test/prod aynı; flag (unlockAllGames) yalnız işlevselliği açar
 * (test'te buton görünür-kilidi ama tıklanır, prod'da disabled).
 */
export function rewardLocked(
  gameId: string,
  skills: Partial<Record<SkillId, number>> | undefined,
  rewards: Partial<Record<SkillId, SkillReward>> = SKILL_REWARDS,
): boolean {
  const skill = rewardSkillForGame(gameId, rewards);
  if (skill === null) return false;
  return !rewardUnlocked(skill, skills?.[skill] ?? 0, rewards);
}
