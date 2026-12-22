/**
 * Profil modeli (ANA-EKRAN-SPEC UC-1) — paylaşılan entity.
 * Yerel (cihaz içi) profil: 5 skill, coin bakiyesi, ad. Backend/sync YOK (K1).
 * Seviye türetimi README §5.1: profil_puanı = Σ(skill × ağırlık); ağırlık başlangıç 1.0 (K2/A5).
 * Oyun save payload'ları cüzdana `creditCoins` ile işlenir (AGENTS-GAMES coin kuralı).
 */
import { useState } from "react";
import { SKILL_IDS, SKILL_MAX, type SkillId } from "../../skill/@x/profile";

export type { SkillId };
export { SKILL_IDS };

export interface ProfileState {
  /** Skill seviyeleri (0-100). */
  skills: Record<SkillId, number>;
  coins: number;
  name: string;
}

export const EMPTY_PROFILE: ProfileState = {
  skills: { zeka: 0, dikkat: 0, refleks: 0, hafiza: 0, hesaplama: 0, kelime: 0 },
  coins: 0,
  name: "Oyuncu",
};

/** Başlangıç ağırlığı; gerçek değerler denge testleriyle netleşecek (A5). */
const SKILL_WEIGHT = 1;

/** README §5.1 eşik tablosu (başlangıç değerleri). */
const THRESHOLDS: readonly { level: number; score: number }[] = [
  { level: 1, score: 0 },
  { level: 5, score: 100 },
  { level: 10, score: 300 },
  { level: 15, score: 600 },
  { level: 20, score: 1000 },
  { level: 30, score: 2000 },
  { level: 40, score: 3500 },
  { level: 50, score: 5000 },
];

const STORAGE_KEY = "bc.profile";
const DEFAULT_NAME = "Oyuncu";

/** Ağırlıklı skill toplamı. */
export function profileScore(profile: ProfileState): number {
  return SKILL_IDS.reduce(
    (sum, id) => sum + (profile.skills[id] ?? 0) * SKILL_WEIGHT,
    0,
  );
}

/** Puanı eşik tablosuna göre profil seviyesine eşler (eşikler arası alt seviye). */
export function profileLevel(score: number): number {
  let level = 1;
  for (const threshold of THRESHOLDS) {
    if (score >= threshold.score) level = threshold.level;
  }
  return level;
}

export interface LevelProgress {
  level: number;
  score: number;
  /** Sonraki seviye eşiği; max seviyede null. */
  next: number | null;
  /** Mevcut eşik → sonraki eşik arası oran (0-1); max seviyede 1. */
  ratio: number;
}

export function levelProgress(score: number): LevelProgress {
  const level = profileLevel(score);
  const current = THRESHOLDS.find((threshold) => threshold.level === level);
  const next = THRESHOLDS.find((threshold) => threshold.score > score);
  if (!current || !next) return { level, score, next: null, ratio: 1 };
  return {
    level,
    score,
    next: next.score,
    ratio: (score - current.score) / (next.score - current.score),
  };
}

function numberOr(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? value
    : fallback;
}

/** Ham JSON'u doğrular; bozuk/eksik alanlar varsayılana düşer (FR-1.3). */
export function parseProfile(raw: string | null): ProfileState {
  if (!raw) return EMPTY_PROFILE;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return EMPTY_PROFILE;
  }
  if (!data || typeof data !== "object") return EMPTY_PROFILE;
  const input = data as Record<string, unknown>;
  const skillsInput =
    input.skills && typeof input.skills === "object"
      ? (input.skills as Record<string, unknown>)
      : {};
  const skills = {} as Record<SkillId, number>;
  for (const id of SKILL_IDS) skills[id] = numberOr(skillsInput[id], 0);
  const name =
    typeof input.name === "string" && input.name.trim() ? input.name.trim() : DEFAULT_NAME;
  return { skills, coins: numberOr(input.coins, 0), name };
}

/** localStorage'dan okur; depolama yoksa/bozuksa varsayılan. */
export function loadProfile(): ProfileState {
  try {
    return parseProfile(globalThis.localStorage?.getItem(STORAGE_KEY) ?? null);
  } catch {
    return EMPTY_PROFILE;
  }
}

/** Coin değişimi dinleyicileri (K16/K18 — oyun içi ve chip'lerde reaktif bakiye). */
const profileListeners = new Set<() => void>();

export function subscribeProfile(fn: () => void): () => void {
  profileListeners.add(fn);
  return () => {
    profileListeners.delete(fn);
  };
}

export function saveProfile(profile: ProfileState): void {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Depolama kapalı/erişilemez — profil bu oturumda bellekte kalır.
  }
  for (const fn of profileListeners) fn();
}

/**
 * Cüzdana coin ekler (oyun `saveRequested` payload'ı).
 * 0/negatif/NaN yok sayılır; kesirler aşağı yuvarlanır (coin tam sayıdır).
 */
export function creditCoins(amount: number): ProfileState {
  const profile = loadProfile();
  const add = Number.isFinite(amount) ? Math.floor(amount) : 0;
  if (add <= 0) return profile;
  const next = { ...profile, coins: profile.coins + add };
  saveProfile(next);
  return next;
}

/**
 * Skill kazancı uygular (SKILL-SISTEMI K6): pozitif tam sayı ekleri 0..SKILL_MAX'a
 * kenetler; 0/negatif/NaN yok sayılır; coin/ad korunur. Değişiklik yoksa yazmaz.
 */
export function applySkillGains(gains: Partial<Record<SkillId, number>>): ProfileState {
  const profile = loadProfile();
  const skills = { ...profile.skills };
  let changed = false;
  for (const id of SKILL_IDS) {
    const raw = gains[id];
    const add = typeof raw === "number" && Number.isFinite(raw) ? Math.floor(raw) : 0;
    if (add <= 0) continue;
    const next = Math.min(SKILL_MAX, Math.max(0, skills[id] ?? 0) + add);
    if (next !== skills[id]) {
      skills[id] = next;
      changed = true;
    }
  }
  if (!changed) return profile;
  const updated = { ...profile, skills };
  saveProfile(updated);
  return updated;
}

/**
 * Cüzdandan coin düşer (ipucu alımı). Yetersizse YAZMAZ ve `false` döner.
 * 0/negatif/NaN yok sayılır (harcama yok) — çağıran ipucu vermez.
 */
export function spendCoins(amount: number): boolean {
  const cost = Number.isFinite(amount) ? Math.floor(amount) : 0;
  if (cost <= 0) return false;
  const profile = loadProfile();
  if (profile.coins < cost) return false;
  saveProfile({ ...profile, coins: profile.coins - cost });
  return true;
}

/** Ana ekranın okuduğu profil; coin dışı güncelleme akışları FAZ-1+ (A3/A4). */
export function useProfile(): ProfileState {
  const [profile] = useState(loadProfile);
  return profile;
}
