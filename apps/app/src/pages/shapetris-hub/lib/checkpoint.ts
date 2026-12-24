/**
 * shapetris checkpoint — hub'ın localStorage kayıt katmanı (K21, UC-12).
 * Shell'in saveRequested payload'ı buradan okunur/yazılır; backend FAZ-1'de
 * aynı payload'ı alır — modül DEĞİŞMEZ.
 * 2026-11-29: `coins` deltası cüzdana işlenir (K25).
 * 2026-12-24 (K36): günlük = güne özel 24 saat yuvalı seri; ilerleme
 * `shapetris.dailyProgress` (tarih + zorluk → çözülen saat yuvaları).
 * Coin + skill günlükte günde 1 kez (ilk çözüm) kredilenir.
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

/** Günlük seri: saat başına 1 puzzle, günde 24 yuva (modül sabitiyle aynı). */
export const DAILY_SLOTS = 24;
/** Dev/e2e: günlük açık saat limiti override'ı (bc.dev.forceLocks deseni). */
export const DAILY_HOUR_KEY = "bc.dev.dailyHour";

const THEME_KEY = "shapetris.theme";
const CHECKPOINT_KEY = "shapetris.checkpoint";
const COMPLETED_KEY = "shapetris.completed";
const TUTORIAL_KEY = "shapetris.tutorialDone";
const DAILY_KEY = "shapetris.dailyDone";
const DAILY_PROGRESS_KEY = "shapetris.dailyProgress";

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

export type CompletedMap = Record<CampaignDifficulty, boolean>;

function isDifficulty(value: unknown): value is CampaignDifficulty {
  return value === "kolay" || value === "orta" || value === "zor";
}

export interface DailyProgress {
  date: string;
  solved: Record<CampaignDifficulty, number[]>;
}

function emptyDaily(date: string): DailyProgress {
  return { date, solved: { kolay: [], orta: [], zor: [] } };
}

function sanitizeSlots(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  const set = new Set<number>();
  for (const x of value) {
    if (Number.isInteger(x) && x >= 0 && x < DAILY_SLOTS) set.add(x as number);
  }
  return [...set].sort((a, b) => a - b);
}

/** Bugünkü günlük ilerleme (tarih değişince sıfırlanır). */
export function readDailyProgress(date: string = today()): DailyProgress {
  const raw = storage()?.getItem(DAILY_PROGRESS_KEY);
  if (!raw) return emptyDaily(date);
  try {
    const parsed = JSON.parse(raw) as Partial<DailyProgress>;
    if (parsed === null || typeof parsed !== "object" || parsed.date !== date) {
      return emptyDaily(date);
    }
    const solved = (parsed.solved ?? {}) as Partial<Record<CampaignDifficulty, unknown>>;
    return {
      date,
      solved: {
        kolay: sanitizeSlots(solved.kolay),
        orta: sanitizeSlots(solved.orta),
        zor: sanitizeSlots(solved.zor),
      },
    };
  } catch {
    return emptyDaily(date);
  }
}

export function dailySolvedCount(
  difficulty: CampaignDifficulty,
  progress: DailyProgress = readDailyProgress(),
): number {
  return progress.solved[difficulty].length;
}

export function dailyTotalSolved(progress: DailyProgress = readDailyProgress()): number {
  return (
    progress.solved.kolay.length +
    progress.solved.orta.length +
    progress.solved.zor.length
  );
}

/** Açık en yüksek saat yuvası (0..23) — yerel saat veya dev override'ı. */
export function readDailyHourLimit(): number {
  const raw = storage()?.getItem(DAILY_HOUR_KEY);
  if (raw !== null && raw !== undefined && raw !== "") {
    const n = Number(raw);
    if (Number.isInteger(n)) return Math.min(DAILY_SLOTS - 1, Math.max(0, n));
  }
  return new Date().getHours();
}

/** İlk çözülmemiş açık saat yuvası; hepsi çözüldüyse null. */
export function firstUnsolvedSlot(
  difficulty: CampaignDifficulty,
  hourLimit: number,
  progress: DailyProgress = readDailyProgress(),
): number | null {
  const solved = new Set(progress.solved[difficulty]);
  const max = Math.min(hourLimit, DAILY_SLOTS - 1);
  for (let h = 0; h <= max; h++) {
    if (!solved.has(h)) return h;
  }
  return null;
}

/** saveRequested payload'ını kaydeder; kampanya tamamlanma bayrağını ayrı tutar. */
export function writeCheckpoint(payload: unknown): void {
  const store = storage();
  if (!store) return;
  if (typeof payload !== "object" || payload === null) return;
  const p = payload as Partial<ShapetrisCheckpoint>;
  if (p.mode === "daily") {
    const date = (p as { date?: string }).date ?? today();
    const difficulty = isDifficulty(p.difficulty) ? p.difficulty : null;
    const hour =
      typeof p.levelNo === "number"
        ? Math.min(DAILY_SLOTS - 1, Math.max(0, p.levelNo - 1))
        : null;
    const progress = readDailyProgress(date);
    const firstToday = dailyTotalSolved(progress) === 0;
    if (difficulty !== null && hour !== null && !progress.solved[difficulty].includes(hour)) {
      progress.solved[difficulty] = [...progress.solved[difficulty], hour].sort(
        (a, b) => a - b,
      );
      store.setItem(DAILY_PROGRESS_KEY, JSON.stringify(progress));
    }
    // K36: coin + skill günlükte günde 1 kez (ilk çözümde).
    if (firstToday) {
      creditCoins(DAILY_COIN_REWARD);
      if (difficulty !== null) applySkillGains(skillGains("shapetris", difficulty));
    }
    if (typeof p.totalScore === "number") {
      const prev = readDailyDone();
      const totalScore =
        prev !== null && prev.date === date
          ? Math.max(prev.totalScore, p.totalScore)
          : p.totalScore;
      store.setItem(DAILY_KEY, JSON.stringify({ date, totalScore }));
    }
    return; // günlük checkpoint'e yazılmaz
  }
  if (typeof p.levelNo === "number" && p.difficulty) {
    creditCoins(levelCoinReward(p.difficulty, p.levelNo));
    applySkillGains(skillGains("shapetris", p.difficulty));
  }
  if (p.mode === "campaign" && p.difficulty && p.completed) {
    const completed = readCompleted();
    completed[p.difficulty] = true;
    store.setItem(COMPLETED_KEY, JSON.stringify(completed));
  }
  store.setItem(CHECKPOINT_KEY, JSON.stringify(p));
}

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
