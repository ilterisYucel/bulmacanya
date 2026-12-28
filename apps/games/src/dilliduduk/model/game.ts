/**
 * game — DilliDüdük çekirdeği (SPEC K4/K5/K9/K10, SAF).
 *
 * Çarklar = diller (`LANGUAGES`). Her çarka hedef kavram + çeldiriciler
 * (önce aynı kategori) karışık yerleştirilir. `kasa`/`dinle`'de oynanan dil
 * çarkı kilitli hedefte başlar, diğerleri hedef dışı konumda; `anlam`'da tüm
 * çarklar döner. Çark döndürme (±1, dairesel) 1 hamle; tüm çarklar hedef
 * kavramda hizalanınca kilit açılır (zafer). Kayıp yok; `par` = kilitli
 * olmayan çarkların en kısa dairesel mesafesi; ipucu ilk eşleşmemiş çarkı en
 * kısa yönle gösterir.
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
  DilliSnapshot,
} from "./types";

export interface DilliReelState {
  lang: Language;
  words: string[];
  audioKeys: string[];
  glosses: string[];
  conceptIds: string[];
  index: number;
  locked: boolean;
  targetIndex: number;
}

export interface DilliState {
  mode: DilliMode;
  tier: DilliTier;
  levelNo: number;
  phase: DilliPhase;
  playerLang: Language;
  reels: DilliReelState[];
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

/** Seçili çark dilleri: geçerli + tekrarsız + kanonik sıra; <2 ise tüm diller (K15). */
export function normalizeLangs(langs?: readonly Language[]): Language[] {
  const valid = LANGUAGES.filter((lang) => langs?.includes(lang));
  return valid.length >= 2 ? valid : [...LANGUAGES];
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

export function createDilli(
  mode: DilliMode,
  tier: DilliTier,
  levelNo: number,
  playerLang: Language,
  rng: () => number,
  languages?: readonly Language[],
): DilliState {
  const rule = DILLI_TIER_RULES[tier];
  let pool = DILLIDUDUK_WORDS.filter((w) => w.tier === rule.wordTier);
  if (pool.length < rule.words) pool = [...DILLIDUDUK_WORDS];
  const target = pool[pickIndex(rng, pool.length)]!;
  const count = Math.min(rule.words, pool.length);
  const distractors = pickDistractors(pool, target, count - 1, rng);

  const reels: DilliReelState[] = normalizeLangs(languages).map((lang) => {
    const concepts = shuffle(rng, [target, ...distractors]);
    const targetIndex = concepts.findIndex((c) => c.id === target.id);
    const locked = lang === playerLang && mode !== "anlam";
    let index: number;
    if (locked) {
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
      locked,
      targetIndex,
    };
  });

  const par = reels.reduce(
    (sum, reel) =>
      reel.locked ? sum : sum + circularDistance(reel.words.length, reel.index, reel.targetIndex),
    0,
  );

  return {
    mode,
    tier,
    levelNo,
    phase: "playing",
    playerLang,
    reels,
    targetId: target.id,
    clueWord: wordIn(target, playerLang),
    clueGloss: target.gloss[playerLang] ?? target.gloss.en ?? "",
    clueAudioKey: `${playerLang}/${target.id}`,
    moves: 0,
    par,
    score: 0,
    lastGain: 0,
    stars: 0,
    hintReel: null,
    hintDir: null,
    hintUsed: false,
    wrongConfirms: 0,
  };
}

export function isSolved(state: Pick<DilliState, "reels">): boolean {
  return state.reels.every((reel) => reel.index === reel.targetIndex);
}

export function rotate(state: DilliState, reelIndex: number, delta: -1 | 1): DilliState {
  if (state.phase !== "playing") return state;
  if (!Number.isInteger(reelIndex) || reelIndex < 0 || reelIndex >= state.reels.length) {
    return state;
  }
  if (delta !== 1 && delta !== -1) return state;
  const reel = state.reels[reelIndex]!;
  if (reel.locked) return state;
  const n = reel.words.length;
  const index = (((reel.index + delta) % n) + n) % n;
  const reels = state.reels.map((r, i) => {
    if (i !== reelIndex) return r;
    // İpucu çarkı hedefe oturursa sabitlenir (yanık kalır, geri dönmez).
    const landed = state.hintReel === i && index === r.targetIndex;
    return { ...r, index, locked: r.locked || landed };
  });
  // K16: hizalama tek başına zafer değil; mandal (confirm) onayı gerekir.
  return { ...state, reels, moves: state.moves + 1 };
}

/** Mandal onayı (K16): hizalıysa zafer + skor/yıldız; değilse sadece hata sayacı. */
export function confirm(state: DilliState): DilliState {
  if (state.phase !== "playing") return state;
  if (!isSolved(state)) return { ...state, wrongConfirms: state.wrongConfirms + 1 };
  const n = state.reels[0]!.words.length;
  const gain = levelScore(n, state.reels.length, state.moves);
  return {
    ...state,
    phase: "victory",
    score: state.score + gain,
    lastGain: gain,
    stars: starsForMoves(state.moves, state.par),
  };
}

export interface DilliHint {
  reel: number;
  dir: -1 | 1;
}

/** İpucu: ilk eşleşmemiş çark için en kısa yön; çözülmüşse null. */
export function hintFor(state: DilliState): DilliHint | null {
  if (state.phase !== "playing" || isSolved(state)) return null;
  for (let i = 0; i < state.reels.length; i++) {
    const reel = state.reels[i]!;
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
    reels: state.reels.map((reel) => ({
      lang: reel.lang,
      words: [...reel.words],
      audioKeys: [...reel.audioKeys],
      glosses: [...reel.glosses],
      index: reel.index,
      locked: reel.locked,
      matched: reel.index === reel.targetIndex,
      targetIndex: reel.targetIndex,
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
    hintAvailable: state.phase === "playing" && !solved && !state.hintUsed && hint !== null,
    wrongConfirms: state.wrongConfirms,
    showTutorial: false,
  };
}

export type { DilliWord };
