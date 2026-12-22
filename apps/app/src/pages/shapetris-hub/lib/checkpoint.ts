/**
 * shapetris checkpoint — hub'ın localStorage kayıt katmanı (K21, UC-12).
 * Shell'in saveRequested payload'ı buradan okunur/yazılır; backend FAZ-1'de
 * aynı payload'ı alır — modül DEĞİŞMEZ.
 * 2026-11-29: `coins` deltası cüzdana işlenir (K25); günlük kademe kilidi
 * `dailyCompleted` haritasına yazılır (K23).
 */
import { DAILY_COIN_REWARD, levelCoinReward } from "@bulmacanya/shared";
import { applySkillGains, creditCoins } from "../../../entities/profile";
import { skillGains } from "../../../entities/skill";

export type CampaignDifficulty = "kolay" | "orta" | "zor";

export interface ShapetrisCheckpoint {
  mode: "campaign" | "endless" | "daily";
  difficulty?: CampaignDifficulty;
  levelNo: number;
  totalScore: number;
  completed?: boolean;
}

/** Görsel tema — ANA-EKRAN FR-4.11 (varsayılan neon). */
export type ShapetrisTheme = "neon" | "casual";

const THEME_KEY = "shapetris.theme";
const CHECKPOINT_KEY = "shapetris.checkpoint";
const COMPLETED_KEY = "shapetris.completed";
const TUTORIAL_KEY = "shapetris.tutorialDone";
const DAILY_KEY = "shapetris.dailyDone";
const DAILY_COMPLETED_KEY = "shapetris.dailyCompleted";

function storage(): Storage | null {
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch {
    return null;
  }
}

export function readTheme(): ShapetrisTheme {
  return storage()?.getItem(THEME_KEY) === "casual" ? "casual" : "neon";
}

export function writeTheme(theme: ShapetrisTheme): void {
  storage()?.setItem(THEME_KEY, theme);
}

export function readCheckpoint(): ShapetrisCheckpoint | null {
  const raw = storage()?.getItem(CHECKPOINT_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as ShapetrisCheckpoint;
    if (typeof parsed !== "object" || parsed === null) return null;
    return parsed;
  } catch {
    return null;
  }
}

/** saveRequested payload'ını kaydeder; kampanya tamamlanma bayrağını ayrı tutar. */
export function writeCheckpoint(payload: unknown): void {
  const store = storage();
  if (!store) return;
  if (typeof payload !== "object" || payload === null) return;
  const p = payload as Partial<ShapetrisCheckpoint>;
  if (p.mode === "daily") {
    creditCoins(DAILY_COIN_REWARD);
    if (p.difficulty) applySkillGains(skillGains("shapetris", p.difficulty));
  } else if (typeof p.levelNo === "number" && p.difficulty) {
    creditCoins(levelCoinReward(p.difficulty, p.levelNo));
    applySkillGains(skillGains("shapetris", p.difficulty));
  }
  if (p.mode === "campaign" && p.difficulty && p.completed) {
    const completed = readCompleted();
    completed[p.difficulty] = true;
    store.setItem(COMPLETED_KEY, JSON.stringify(completed));
  }
  if (p.mode === "daily" && p.totalScore !== undefined) {
    if (p.difficulty) {
      const dailyCompleted = readDailyCompleted();
      dailyCompleted[p.difficulty] = true;
      store.setItem(DAILY_COMPLETED_KEY, JSON.stringify(dailyCompleted));
    }
    store.setItem(DAILY_KEY, JSON.stringify({ date: (p as { date?: string }).date, totalScore: p.totalScore }));
    return; // günlük checkpoint'e yazılmaz (ilerleme yok)
  }
  store.setItem(CHECKPOINT_KEY, JSON.stringify(p));
}

/** Günlük kademe ilerlemesi — bir günlük Kolay → Orta, Orta → Zor (K23). */
export function readDailyCompleted(): CompletedMap {
  const base: CompletedMap = { kolay: false, orta: false, zor: false };
  const raw = storage()?.getItem(DAILY_COMPLETED_KEY);
  if (!raw) return base;
  try {
    return { ...base, ...(JSON.parse(raw) as Partial<CompletedMap>) };
  } catch {
    return base;
  }
}

export type CompletedMap = Record<CampaignDifficulty, boolean>;

export function readCompleted(): CompletedMap {
  const base: CompletedMap = { kolay: false, orta: false, zor: false };
  const raw = storage()?.getItem(COMPLETED_KEY);
  if (!raw) return base;
  try {
    return { ...base, ...(JSON.parse(raw) as Partial<CompletedMap>) };
  } catch {
    return base;
  }
}

export function tutorialDone(): boolean {
  return storage()?.getItem(TUTORIAL_KEY) === "1";
}

export function setTutorialDone(): void {
  storage()?.setItem(TUTORIAL_KEY, "1");
}

export function readDailyDone(): { date: string; totalScore: number } | null {
  const raw = storage()?.getItem(DAILY_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as { date: string; totalScore: number };
  } catch {
    return null;
  }
}

/** Bugünün tarihi (günlük puzzle tohumu) — YYYY-MM-DD yerel saatle. */
export function today(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
