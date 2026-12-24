/**
 * dilliduduk-hub progress — checkpoint + kademe ilerlemesi + coin + skill
 * (SPEC K11). Bozuk/eksik payload sessiz; geçersizde yazma yok.
 */
import type {
  DilliCheckpointPayload,
  DilliMode,
  DilliTier,
} from "@bulmacanya/games/dilliduduk";
import { LANGUAGES, levelCoinReward, type Language } from "@bulmacanya/shared";
import { applySkillGains, creditCoins } from "../../../entities/profile";
import { skillGains } from "../../../entities/skill";

const CHECKPOINT_KEY = "dilliduduk.checkpoint";
const PROGRESS_KEY = "dilliduduk.progress";
const LANGS_KEY = "dilliduduk.langs";
const tutorialKey = (mode: DilliMode): string => `dilliduduk.tutorial.${mode}`;

const MODES: readonly DilliMode[] = ["kasa", "dinle", "anlam"];
const TIERS: readonly DilliTier[] = ["kolay", "orta", "zor"];

function isMode(value: unknown): value is DilliMode {
  return typeof value === "string" && (MODES as readonly string[]).includes(value);
}
function isTier(value: unknown): value is DilliTier {
  return typeof value === "string" && (TIERS as readonly string[]).includes(value);
}

export interface DilliProgressEntry {
  mode: DilliMode;
  tier: DilliTier;
  levelsDone: number;
}

export function readCheckpoint(): DilliCheckpointPayload | null {
  try {
    const raw = localStorage.getItem(CHECKPOINT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DilliCheckpointPayload;
    if (!isMode(parsed.mode) || !isTier(parsed.tier) || typeof parsed.levelNo !== "number") {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function readProgress(): DilliProgressEntry[] {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry): entry is DilliProgressEntry =>
        entry !== null &&
        typeof entry === "object" &&
        isMode((entry as DilliProgressEntry).mode) &&
        isTier((entry as DilliProgressEntry).tier) &&
        typeof (entry as DilliProgressEntry).levelsDone === "number",
    );
  } catch {
    return [];
  }
}

/** `saveRequested` payload'ı → coin + skill + checkpoint/ilerleme. */
export function writeCheckpoint(raw: unknown): void {
  const payload = raw as DilliCheckpointPayload;
  if (
    payload === null ||
    typeof payload !== "object" ||
    !isMode(payload.mode) ||
    !isTier(payload.tier) ||
    typeof payload.levelNo !== "number"
  ) {
    return;
  }
  applySkillGains(skillGains("dilliduduk", payload.tier));
  creditCoins(levelCoinReward(payload.tier, payload.levelNo));
  try {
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
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
    localStorage.setItem(CHECKPOINT_KEY, JSON.stringify(payload));
  } catch {
    // localStorage yoksa sessiz
  }
}

export function levelsDone(
  mode: DilliMode,
  tier: DilliTier,
  progress: readonly DilliProgressEntry[] = readProgress(),
): number {
  return progress.find((p) => p.mode === mode && p.tier === tier)?.levelsDone ?? 0;
}

/** Kilit: Kolay açık; Orta bir Kolay, Zor bir Orta bölümü ister. */
export function tierUnlocked(
  mode: DilliMode,
  tier: DilliTier,
  progress: readonly DilliProgressEntry[] = readProgress(),
): boolean {
  if (tier === "kolay") return true;
  const need: DilliTier = tier === "orta" ? "kolay" : "orta";
  return levelsDone(mode, need, progress) >= 1;
}

/** Mod başına devam noktası: checkpoint o moda aitse birebir; yoksa en ileri kayıt. */
export function resumePoint(mode: DilliMode): { tier: DilliTier; levelNo: number } {
  const cp = readCheckpoint();
  if (cp !== null && cp.mode === mode) {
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
export function tutorialDone(mode: DilliMode): boolean {
  try {
    return localStorage.getItem(tutorialKey(mode)) === "1";
  } catch {
    return false;
  }
}

export function setTutorialDone(mode: DilliMode): void {
  try {
    localStorage.setItem(tutorialKey(mode), "1");
  } catch {
    // sessiz
  }
}

/** Çarklar için en az seçili dil sayısı (K15). */
export const MIN_LANGS = 2;

/** Çark dilleri: geçerli + kanonik sıra; <2 ya da bozuksa tüm diller. */
export function readLangs(): Language[] {
  try {
    const raw = localStorage.getItem(LANGS_KEY);
    if (!raw) return [...LANGUAGES];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [...LANGUAGES];
    const valid = LANGUAGES.filter((lang) => parsed.includes(lang));
    return valid.length >= MIN_LANGS ? valid : [...LANGUAGES];
  } catch {
    return [...LANGUAGES];
  }
}

/** Seçili dilleri kanonik sırayla yazar; <2 ise tüm dillere döner. */
export function writeLangs(langs: readonly Language[]): Language[] {
  const valid = LANGUAGES.filter((lang) => langs.includes(lang));
  const next = valid.length >= MIN_LANGS ? valid : [...LANGUAGES];
  try {
    localStorage.setItem(LANGS_KEY, JSON.stringify(next));
  } catch {
    // sessiz
  }
  return next;
}
