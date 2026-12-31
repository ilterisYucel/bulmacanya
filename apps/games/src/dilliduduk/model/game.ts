/**
 * game — DilliDüdük çekirdeği (SPEC K4/K5/K9/K10 + K17 sabit 3 slot).
 *
 * Slotlar daima 3 (`DILLI_SLOT_COUNT`); her slot bir dil taşır ya da `null`
 * (boş — sistemi etkilemez). `kasa`/`dinle`'de oynanan dil slotu **kaynak**
 * slotudur: kilitli hedefte başlar (kasa'da kelime tekrar gösterilmez, dinle'de
 * megafon overlay'i — K17.5); `anlam`'da kilit yok. Zafer koruması: en az 1
 * kaynak-dışı aktif slot (K17.3). Dil değişimi (`setSlotLang`/`setPlayerLang`)
 * aynı hedef + çeldiricilerle slotları yeniden kurar; hamle/ipucu sıfırlanır,
 * skor korunur (K17.6).
 */
import {
  DILLIDUDUK_WORDS,
  LANGUAGES,
  type DilliTier,
  type DilliWord,
  type Language,
} from "@bulmacanya/shared";
import { DILLI_TIER_RULES } from "./tiers";
import { pickIndex, shuffle } from "./rng";
import { levelScore, starsForMoves } from "./scoring";
import type {
  DilliClue,
  DilliMode,
  DilliPhase,
  DilliSlotLang,
  DilliSnapshot,
} from "./types";

/** Sabit slot sayısı (K17.1). */
export const DILLI_SLOT_COUNT = 3;

export interface DilliReelState {
  lang: Language;
  words: string[];
  audioKeys: string[];
  glosses: string[];
  conceptIds: string[];
  index: number;
  locked: boolean;
  /** Kaynak (oynanan dil) slotu — kasa/dinle'de kilitli başlar. */
  source: boolean;
  targetIndex: number;
}

export interface DilliState {
  mode: DilliMode;
  tier: DilliTier;
  levelNo: number;
  phase: DilliPhase;
  playerLang: Language;
  /** Daima `DILLI_SLOT_COUNT` eleman; boş slot `null`. */
  slots: (DilliReelState | null)[];
  targetId: string;
  clueWord: string;
  clueGloss: string;
  clueAudioKey: string;
  moves: number;
  par: number;
  score: number;
  lastGain: number;
  stars: number;
  hintReel: number | null;
  hintDir: -1 | 1 | null;
  hintUsed: boolean;
  wrongConfirms: number;
}

/** Kelimenin dildeki gösterimi (eksikse İngilizce'ye düş). */
export function wordIn(word: DilliWord, lang: Language): string {
  return word.words[lang] ?? word.words.en;
}

/** Slot dili konfigürasyonu: tam 3 eleman, **pozisyon korunur**; geçersiz
 *  değer/tekrar → null. Konfigürasyon yoksa tüm diller (K15/K17.2). Kompakt
 *  düzeltme (giriş sırasına dizme) yükleme katmanının işidir (hub readSlots). */
export function normalizeSlots(
  slots?: readonly (DilliSlotLang | undefined)[] | null,
): DilliSlotLang[] {
  if (slots == null) return [...LANGUAGES];
  const seen = new Set<Language>();
  const out: DilliSlotLang[] = [];
  for (let i = 0; i < DILLI_SLOT_COUNT; i++) {
    const v = slots[i];
    if (
      v != null &&
      (LANGUAGES as readonly (string | undefined)[]).includes(v) &&
      !seen.has(v)
    ) {
      seen.add(v);
      out.push(v);
    } else {
      out.push(null);
    }
  }
  return out;
}

/** Dairesel uzaklık (en kısa yön). */
export function circularDistance(length: number, from: number, to: number): number {
  const forward = (((to - from) % length) + length) % length;
  return Math.min(forward, length - forward);
}

function pickDistractors(
  pool: readonly DilliWord[],
  target: DilliWord,
  count: number,
  rng: () => number,
): DilliWord[] {
  const same = pool.filter((w) => w.id !== target.id && w.category === target.category);
  const other = pool.filter((w) => w.id !== target.id && w.category !== target.category);
  return [...shuffle(rng, same), ...shuffle(rng, other)].slice(0, count);
}

/** Bir slot için çark üret (boş slot → null; kaynak slot → kilitli hedefte). */
function buildSlot(
  mode: DilliMode,
  playerLang: Language,
  target: DilliWord,
  distractors: readonly DilliWord[],
  lang: DilliSlotLang,
  rng: () => number,
): DilliReelState | null {
  if (lang === null) return null;
  const concepts = shuffle(rng, [target, ...distractors]);
  const targetIndex = concepts.findIndex((c) => c.id === target.id);
  const source = lang === playerLang && mode !== "anlam";
  let index: number;
  if (source) {
    index = targetIndex;
  } else {
    do {
      index = pickIndex(rng, concepts.length);
    } while (index === targetIndex);
  }
  return {
    lang,
    words: concepts.map((c) => wordIn(c, lang)),
    audioKeys: concepts.map((c) => `${lang}/${c.id}`),
    glosses: concepts.map((c) => c.gloss[playerLang] ?? c.gloss.en ?? ""),
    conceptIds: concepts.map((c) => c.id),
    index,
    locked: source,
    source,
    targetIndex,
  };
}

function buildSlots(
  mode: DilliMode,
  playerLang: Language,
  target: DilliWord,
  distractors: readonly DilliWord[],
  slotLangs: readonly DilliSlotLang[],
  rng: () => number,
): (DilliReelState | null)[] {
  return slotLangs.map((lang) => buildSlot(mode, playerLang, target, distractors, lang, rng));
}

function parOf(slots: readonly (DilliReelState | null)[]): number {
  return slots.reduce((sum, reel) => {
    if (reel === null || reel.locked) return sum;
    return sum + circularDistance(reel.words.length, reel.index, reel.targetIndex);
  }, 0);
}

export function createDilli(
  mode: DilliMode,
  tier: DilliTier,
  levelNo: number,
  playerLang: Language,
  rng: () => number,
  slots?: readonly DilliSlotLang[],
): DilliState {
  const rule = DILLI_TIER_RULES[tier];
  let pool = DILLIDUDUK_WORDS.filter((w) => w.tier === rule.wordTier);
  if (pool.length < rule.words) pool = [...DILLIDUDUK_WORDS];
  const target = pool[pickIndex(rng, pool.length)]!;
  const count = Math.min(rule.words, pool.length);
  const distractors = pickDistractors(pool, target, count - 1, rng);
  const reels = buildSlots(
    mode,
    playerLang,
    target,
    distractors,
    normalizeSlots(slots),
    rng,
  );

  return {
    mode,
    tier,
    levelNo,
    phase: "playing",
    playerLang,
    slots: reels,
    targetId: target.id,
    clueWord: wordIn(target, playerLang),
    clueGloss: target.gloss[playerLang] ?? target.gloss.en ?? "",
    clueAudioKey: `${playerLang}/${target.id}`,
    moves: 0,
    par: parOf(reels),
    score: 0,
    lastGain: 0,
    stars: 0,
    hintReel: null,
    hintDir: null,
    hintUsed: false,
    wrongConfirms: 0,
  };
}

/** Mevcut durumun çeldirici kavramları (yeniden kurulumda hedef korunur). */
function distractorsOf(state: DilliState, tier: DilliTier): DilliWord[] {
  const rule = DILLI_TIER_RULES[tier];
  let pool = DILLIDUDUK_WORDS.filter((w) => w.tier === rule.wordTier);
  if (pool.length < rule.words) pool = [...DILLIDUDUK_WORDS];
  const fromSlots = state.slots.find((s) => s !== null)?.conceptIds;
  if (fromSlots) {
    const byId = new Map(pool.map((w) => [w.id, w]));
    const kept = fromSlots
      .filter((id) => id !== state.targetId)
      .map((id) => byId.get(id))
      .filter((w): w is DilliWord => w !== undefined);
    if (kept.length > 0) return kept.slice(0, rule.words - 1);
  }
  const target = pool.find((w) => w.id === state.targetId);
  return pickDistractors(pool, target ?? pool[0]!, rule.words - 1, () => 0.5);
}

/** K17.6: aynı hedef + çeldiricilerle slotları yeniden kur; hamle/ipucu sıfırlanır. */
function rebuild(
  state: DilliState,
  slotLangs: readonly DilliSlotLang[],
  playerLang: Language,
  rng: () => number,
): DilliState {
  const target =
    DILLIDUDUK_WORDS.find((w) => w.id === state.targetId) ??
    DILLIDUDUK_WORDS[0]!;
  const distractors = distractorsOf(state, state.tier);
  const slots = buildSlots(state.mode, playerLang, target, distractors, slotLangs, rng);
  return {
    ...state,
    playerLang,
    slots,
    clueWord: wordIn(target, playerLang),
    clueGloss: target.gloss[playerLang] ?? target.gloss.en ?? "",
    clueAudioKey: `${playerLang}/${target.id}`,
    moves: 0,
    par: parOf(slots),
    lastGain: 0,
    stars: 0,
    hintReel: null,
    hintDir: null,
    hintUsed: false,
    wrongConfirms: 0,
  };
}

/** Slot dili seçimi (K17.2/K17.6): boşalt veya dil değiştir; zaferde yok sayılır.
 *  Pozisyon korunur (slot 1 boşalınca slot 3 kaymaz); kompakt normalize yalnız
 *  konfigürasyon girişinde (normalizeSlots) yapılır. */
export function setSlotLang(
  state: DilliState,
  slot: number,
  lang: DilliSlotLang,
  rng: () => number,
): DilliState {
  if (state.phase !== "playing") return state;
  if (!Number.isInteger(slot) || slot < 0 || slot >= DILLI_SLOT_COUNT) return state;
  if (lang != null && !(LANGUAGES as readonly (string | undefined)[]).includes(lang)) {
    return state;
  }
  const prev: DilliSlotLang[] = state.slots.map((s) => s?.lang ?? null);
  const next: DilliSlotLang[] = [...prev];
  // Aynı dil başka slotta seçiliyse yer değiştir (UI seçenekleri zaten eleer,
  // API doğrudan çağrılırsa 3'lü set korunur).
  if (lang != null) {
    const other = next.findIndex((v, i) => i !== slot && v === lang);
    if (other !== -1) next[other] = next[slot] ?? null;
  }
  next[slot] = lang ?? null;
  if (next.every((v, i) => v === prev[i])) return state;
  return rebuild(state, next, state.playerLang, rng);
}

/** Kaynak (oynanan) dil değişimi (K17.4/K17.6). */
export function setPlayerLang(
  state: DilliState,
  lang: Language,
  rng: () => number,
): DilliState {
  if (state.phase !== "playing") return state;
  if (!(LANGUAGES as readonly (string | undefined)[]).includes(lang)) return state;
  if (lang === state.playerLang) return state;
  return rebuild(
    state,
    state.slots.map((s) => s?.lang ?? null),
    lang,
    rng,
  );
}

/** ZORUNLU — K17.3: en az 1 kaynak-dışı aktif slot + tüm aktif slotlar hedefte. */
export function isSolved(state: Pick<DilliState, "slots">): boolean {
  const active = state.slots.filter((s): s is DilliReelState => s !== null);
  if (!active.some((s) => !s.source)) return false;
  return active.every((s) => s.index === s.targetIndex);
}

export function rotate(state: DilliState, slot: number, delta: -1 | 1): DilliState {
  if (state.phase !== "playing") return state;
  if (!Number.isInteger(slot) || slot < 0 || slot >= state.slots.length) return state;
  if (delta !== 1 && delta !== -1) return state;
  const reel = state.slots[slot]!;
  if (reel === null || reel.locked) return state;
  const n = reel.words.length;
  const index = (((reel.index + delta) % n) + n) % n;
  const slots = state.slots.map((r, i) => {
    if (i !== slot || r === null) return r;
    // İpucu slotu hedefe oturursa sabitlenir (yanık kalır, geri dönmez).
    const landed = state.hintReel === i && index === r.targetIndex;
    return { ...r, index, locked: r.locked || landed };
  });
  // K16: hizalama tek başına zafer değil; mandal (confirm) onayı gerekir.
  return { ...state, slots, moves: state.moves + 1 };
}

/** Mandal onayı (K16): hizalıysa zafer + skor/yıldız; değilse sadece hata sayacı. */
export function confirm(state: DilliState): DilliState {
  if (state.phase !== "playing") return state;
  if (!isSolved(state)) return { ...state, wrongConfirms: state.wrongConfirms + 1 };
  const active = state.slots.filter((s): s is DilliReelState => s !== null);
  const n = active[0]!.words.length;
  const gain = levelScore(n, active.length, state.moves);
  return {
    ...state,
    phase: "victory",
    score: state.score + gain,
    lastGain: gain,
    stars: starsForMoves(state.moves, state.par),
  };
}

export interface DilliHint {
  /** Slot indeksi (0..2; boş slotlar atlanır). */
  reel: number;
  dir: -1 | 1;
}

/** İpucu: ilk eşleşmemiş (kaynak-dışı) slot için en kısa yön; çözülmüşse null. */
export function hintFor(state: DilliState): DilliHint | null {
  if (state.phase !== "playing" || isSolved(state)) return null;
  for (let i = 0; i < state.slots.length; i++) {
    const reel = state.slots[i]!;
    if (reel === null || reel.locked) continue;
    if (reel.index === reel.targetIndex) continue;
    const n = reel.words.length;
    const forward = (((reel.targetIndex - reel.index) % n) + n) % n;
    const backward = n - forward;
    return { reel: i, dir: forward <= backward ? 1 : -1 };
  }
  return null;
}

export function applyHint(state: DilliState, hint: DilliHint): DilliState {
  return { ...state, hintReel: hint.reel, hintDir: hint.dir, hintUsed: true };
}

export function clearHint(state: DilliState): DilliState {
  if (state.hintReel === null) return state;
  return { ...state, hintReel: null, hintDir: null };
}

function clueFor(state: DilliState): DilliClue {
  if (state.mode === "kasa") {
    return { kind: "word", text: state.clueWord, audioKey: state.clueAudioKey };
  }
  if (state.mode === "dinle") {
    return { kind: "audio", audioKey: state.clueAudioKey };
  }
  return { kind: "gloss", text: state.clueGloss };
}

export function toSnapshot(state: DilliState): DilliSnapshot {
  const solved = isSolved(state);
  const hint = state.phase === "playing" && !solved ? hintFor(state) : null;
  return {
    mode: state.mode,
    tier: state.tier,
    levelNo: state.levelNo,
    phase: state.phase,
    playerLang: state.playerLang,
    slots: state.slots.map((reel) => ({
      lang: reel?.lang ?? null,
      reel:
        reel === null
          ? null
          : {
              lang: reel.lang,
              words: [...reel.words],
              audioKeys: [...reel.audioKeys],
              glosses: [...reel.glosses],
              index: reel.index,
              locked: reel.locked,
              source: reel.source,
              matched: reel.index === reel.targetIndex,
              targetIndex: reel.targetIndex,
            },
    })),
    clue: clueFor(state),
    moves: state.moves,
    par: state.par,
    score: state.score,
    lastGain: state.lastGain,
    stars: state.stars,
    solved,
    hintReel: state.hintReel,
    hintDir: state.hintDir,
    hintUsed: state.hintUsed,
    hintAvailable:
      state.phase === "playing" && !solved && !state.hintUsed && hint !== null,
    wrongConfirms: state.wrongConfirms,
    showTutorial: false,
  };
}

export type { DilliWord };