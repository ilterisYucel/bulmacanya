/**
 * dilliduduk-hub progress — checkpoint + kademe ilerlemesi + coin + skill
 * (SPEC K11). Bozuk/eksik payload sessiz; geçersizde yazma yok.
 */
import type {
  DilliCheckpointPayload,
  DilliMode,
  DilliSlotLang,
  DilliTier,
} from "@bulmacanya/games/dilliduduk";
import { LANGUAGES, levelCoinReward, type Language } from "@bulmacanya/shared";
import { applySkillGains, creditCoins } from "../../../entities/profile";
import { skillGains } from "../../../entities/skill";

const CHECKPOINT_KEY = "dilliduduk.checkpoint";
const PROGRESS_KEY = "dilliduduk.progress";
/** K17: slot dilleri (3 elemanlı, boş slot `null`) + kaynak dil. */
const SLOTS_KEY = "dilliduduk.slots";
/** K15 legacy: dil çipleri listesi (readSlots migrasyonu için okunur). */
const LEGACY_LANGS_KEY = "dilliduduk.langs";
const SOURCE_KEY = "dilliduduk.sourceLang";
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

/** Geçli değerleri 3 slotluk listeye indir: geçerli + tekil (giriş sırası),
 *  kalan null ile doldurulur (geçersiz/tekrar → düşer). */
function normalizeSlotList(values: readonly unknown[]): DilliSlotLang[] {
  const seen = new Set<Language>();
  const out: DilliSlotLang[] = [];
  for (const v of values) {
    if (out.length >= 3) break;
    if (
      typeof v === "string" &&
      (LANGUAGES as readonly string[]).includes(v) &&
      !seen.has(v as Language)
    ) {
      seen.add(v as Language);
      out.push(v as Language);
    }
  }
  while (out.length < 3) out.push(null);
  return out;
}

/** Slot dilleri (K17): `dilliduduk.slots`; yoksa eski K15 `dilliduduk.langs`
 *  migrate edilir; o da yoksa tüm diller. Tümü-boş geçerli kayıttır. */
export function readSlots(): DilliSlotLang[] {
  try {
    const raw = localStorage.getItem(SLOTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) return normalizeSlotList(parsed);
    }
  } catch {
    // bozuk kayıt → legacy
  }
  try {
    const raw = localStorage.getItem(LEGACY_LANGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        const valid = LANGUAGES.filter((lang) => parsed.includes(lang));
        if (valid.length >= 2) return normalizeSlotList(valid);
      }
    }
  } catch {
    // bozuk kayıt → varsayılan
  }
  return [...LANGUAGES];
}

/** Slot dillerini kalıcı yazar (oyun içi seçim — K17.2/K17.6). */
export function writeSlots(slots: readonly DilliSlotLang[]): DilliSlotLang[] {
  const next = normalizeSlotList(slots);
  try {
    localStorage.setItem(SLOTS_KEY, JSON.stringify(next));
  } catch {
    // localStorage yoksa sessiz
  }
  return next;
}

/** Kaynak (oynanan) dil (K17.4); geçersiz/yoksa null → ayar dili düşer. */
export function readSourceLang(): Language | null {
  try {
    const raw = localStorage.getItem(SOURCE_KEY);
    if (raw && (LANGUAGES as readonly string[]).includes(raw)) return raw as Language;
  } catch {
    // sessiz
  }
  return null;
}

export function writeSourceLang(lang: Language): void {
  try {
    localStorage.setItem(SOURCE_KEY, lang);
  } catch {
    // localStorage yoksa sessiz
  }
}
