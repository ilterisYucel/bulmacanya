/**
 * denklem-kurdu-hub progress — checkpoint + kademe ilerlemesi + günlük ilerleme
 * (SPEC K10/K11, UC-1/UC-4). Bozuk/eksik payload sessiz; geçersizde yazma yok.
 */
import type {
  KurduCheckpointPayload,
  KurduMode,
  KurduTier,
} from "@bulmacanya/games/denklem-kurdu";
import { DAILY_COIN_REWARD, levelCoinReward } from "@bulmacanya/shared";
import { applySkillGains, creditCoins } from "../../../entities/profile";
import { skillGains } from "../../../entities/skill";

const CHECKPOINT_KEY = "denklem-kurdu.checkpoint";
const PROGRESS_KEY = "denklem-kurdu.progress";
const DAILY_PROGRESS_KEY = "denklem-kurdu.dailyProgress";
const DAILY_HOUR_KEY = "bc.dev.dailyHour";
const tutorialKey = (mode: KurduMode): string => `denklem-kurdu.tutorial.${mode}`;

const MODES: readonly KurduMode[] = ["kelime-avi", "islem-serisi", "gunluk"];
const TIERS: readonly KurduTier[] = ["kolay", "orta", "zor"];

/** Günlük seri: saat başına 1 bölüm, günde 24 yuva (modül sabitiyle aynı). */
export const DAILY_SLOTS = 24;

function storage(): Storage | null {
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch {
    return null;
  }
}

function isMode(value: unknown): value is KurduMode {
  return typeof value === "string" && (MODES as readonly string[]).includes(value);
}
function isTier(value: unknown): value is KurduTier {
  return typeof value === "string" && (TIERS as readonly string[]).includes(value);
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** Bugünün tarihi (günlük tohumu) — YYYY-MM-DD yerel saatle. */
export function today(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export interface KurduProgressEntry {
  mode: KurduMode;
  tier: KurduTier;
  levelsDone: number;
}

export function readCheckpoint(): KurduCheckpointPayload | null {
  try {
    const raw = storage()?.getItem(CHECKPOINT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as KurduCheckpointPayload;
    if (!isMode(parsed.mode) || !isTier(parsed.tier) || typeof parsed.levelNo !== "number") {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function readProgress(): KurduProgressEntry[] {
  try {
    const raw = storage()?.getItem(PROGRESS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry): entry is KurduProgressEntry =>
        entry !== null &&
        typeof entry === "object" &&
        isMode((entry as KurduProgressEntry).mode) &&
        isTier((entry as KurduProgressEntry).tier) &&
        typeof (entry as KurduProgressEntry).levelsDone === "number",
    );
  } catch {
    return [];
  }
}

export interface DailyProgress {
  date: string;
  solved: Record<KurduTier, number[]>;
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
    const solved = (parsed.solved ?? {}) as Partial<Record<KurduTier, unknown>>;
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
  tier: KurduTier,
  progress: DailyProgress = readDailyProgress(),
): number {
  return progress.solved[tier].length;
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
  tier: KurduTier,
  hourLimit: number,
  progress: DailyProgress = readDailyProgress(),
): number | null {
  const solved = new Set(progress.solved[tier]);
  const max = Math.min(hourLimit, DAILY_SLOTS - 1);
  for (let h = 0; h <= max; h++) {
    if (!solved.has(h)) return h;
  }
  return null;
}

/** Günlük zorluk kilidi: Orta o gün ≥1 Kolay, Zor ≥1 Orta ister. */
export function dailyTierUnlocked(
  tier: KurduTier,
  progress: DailyProgress = readDailyProgress(),
): boolean {
  if (tier === "kolay") return true;
  const need: KurduTier = tier === "orta" ? "kolay" : "orta";
  return progress.solved[need].length >= 1;
}

/** `saveRequested` payload'ı → coin + skill + checkpoint/ilerleme (veya günlük). */
export function writeCheckpoint(raw: unknown): void {
  const payload = raw as KurduCheckpointPayload;
  if (
    payload === null ||
    typeof payload !== "object" ||
    !isMode(payload.mode) ||
    !isTier(payload.tier) ||
    typeof payload.levelNo !== "number"
  ) {
    return;
  }
  const store = storage();
  if (payload.mode === "gunluk") {
    if (!store) return;
    const date = typeof payload.dailyDate === "string" ? payload.dailyDate : today();
    const hourRaw =
      typeof payload.dailyHour === "number" ? payload.dailyHour : payload.levelNo - 1;
    if (!Number.isInteger(hourRaw)) return;
    const hour = Math.min(DAILY_SLOTS - 1, Math.max(0, hourRaw));
    const progress = readDailyProgress(date);
    const firstToday = dailyTotalSolved(progress) === 0;
    if (!progress.solved[payload.tier].includes(hour)) {
      progress.solved[payload.tier] = [...progress.solved[payload.tier], hour].sort(
        (a, b) => a - b,
      );
      store.setItem(DAILY_PROGRESS_KEY, JSON.stringify(progress));
    }
    // Günlük: coin + skill günde 1 kez (ilk çözümde).
    if (firstToday) {
      creditCoins(DAILY_COIN_REWARD);
      applySkillGains(skillGains("denklem-kurdu", payload.tier));
    }
    return;
  }
  applySkillGains(skillGains("denklem-kurdu", payload.tier));
  creditCoins(levelCoinReward(payload.tier, payload.levelNo));
  try {
    if (!store) return;
    const progress = readProgress();
    const entry = progress.find(
      (p) => p.mode === payload.mode && p.tier === payload.tier,
    );
    if (entry) {
      entry.levelsDone = Math.max(entry.levelsDone, payload.levelNo);
    } else {
      progress.push({
        mode: payload.mode,
        tier: payload.tier,
        levelsDone: payload.levelNo,
      });
    }
    store.setItem(PROGRESS_KEY, JSON.stringify(progress));
    store.setItem(CHECKPOINT_KEY, JSON.stringify(payload));
  } catch {
    // localStorage yoksa sessiz
  }
}

export function levelsDone(
  mode: KurduMode,
  tier: KurduTier,
  progress: readonly KurduProgressEntry[] = readProgress(),
): number {
  return progress.find((p) => p.mode === mode && p.tier === tier)?.levelsDone ?? 0;
}

/** Kilit: Kolay açık; Orta bir Kolay, Zor bir Orta bölümü ister. */
export function tierUnlocked(
  mode: KurduMode,
  tier: KurduTier,
  progress: readonly KurduProgressEntry[] = readProgress(),
): boolean {
  if (tier === "kolay") return true;
  const need: KurduTier = tier === "orta" ? "kolay" : "orta";
  return levelsDone(mode, need, progress) >= 1;
}

/** Mod başına devam noktası: checkpoint o moda aitse birebir; yoksa en ileri kayıt. */
export function resumePoint(mode: KurduMode): { tier: KurduTier; levelNo: number } {
  const cp = readCheckpoint();
  if (cp !== null && cp.mode === mode && cp.mode !== "gunluk") {
    return { tier: cp.tier, levelNo: cp.levelNo };
  }
  const entries = readProgress().filter((p) => p.mode === mode);
  if (entries.length > 0) {
    const best = entries.reduce((a, b) =>
      b.levelsDone > a.levelsDone ||
      (b.levelsDone === a.levelsDone && TIERS.indexOf(b.tier) > TIERS.indexOf(a.tier))
        ? b
        : a,
    );
    return { tier: best.tier, levelNo: best.levelsDone };
  }
  return { tier: "kolay", levelNo: 0 };
}

/** Moda özel mini ders görüldü mü. */
export function tutorialDone(mode: KurduMode): boolean {
  try {
    return storage()?.getItem(tutorialKey(mode)) === "1";
  } catch {
    return false;
  }
}

export function setTutorialDone(mode: KurduMode): void {
  try {
    storage()?.setItem(tutorialKey(mode), "1");
  } catch {
    // sessiz
  }
}
