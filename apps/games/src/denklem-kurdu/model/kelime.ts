/**
 * kelime — Kelime Avı modu (SPEC UC-2 + K14, SAF).
 *
 * Gizli kelimenin her harfi bir denklemle kilitlidir: denklemin sonucu harfin
 * kodudur (`ALPHABETS[lang]` sırası, 1-tabanlı). Denklemler **matematik
 * önceliğiyle** değerlendirilir (× ÷ önce, + − sonra; bölme yalnız tam).
 * Çoktan seçmeli; doğru → harf açılır (+10), yanlış → hata hakkı −1 (3 hakkın
 * bitmesi kayıp). Tüm harfler açılınca zafer (+20 bonus); yıldız kalan hakka
 * göre (3/2/1 → 3★/2★/1★).
 */
import { ALPHABETS, wordsFor, type Language } from "@bulmacanya/shared";
import { applyOp, evalExpr, isMulDiv } from "./expr";
import { KELIME_RULES, type KelimeRule } from "./tiers";
import { pickIndex, randInt, shuffle } from "./rng";
import { MERGE_GAIN, starsForWrongs, WORD_BONUS } from "./scoring";
import type {
  KelimeEquation,
  KelimeSnapshot,
  KurduOp,
  KurduPhase,
  KurduTier,
} from "./types";

export interface KelimeState {
  mode: "kelime-avi";
  tier: KurduTier;
  levelNo: number;
  phase: KurduPhase;
  lang: Language;
  word: string[];
  category: string | null;
  revealed: boolean[];
  current: number | null;
  /** Harf başına önceden üretilmiş denklemler (deterministik; rng gerektirmez). */
  equations: KelimeEquation[];
  wrongsLeft: number;
  score: number;
  lastGain: number;
  stars: number;
  hintOption: number | null;
  hintUsedThisStep: boolean;
  wrongFlash: number;
}

/** Harf kodu: dil alfabesindeki 0-tabanlı indeks + 1. */
export function letterCode(letter: string, lang: Language): number {
  const alphabet = ALPHABETS[lang];
  let idx = alphabet.indexOf(letter);
  if (idx < 0) idx = alphabet.indexOf(letter.toUpperCase());
  return idx + 1;
}

function buildOptions(
  result: number,
  count: number,
  alphabetSize: number,
  rng: () => number,
): number[] {
  const set = new Set<number>([result]);
  const max = Math.max(alphabetSize, result);
  for (let attempt = 0; attempt < 60 && set.size < count; attempt++) {
    const offset = [-3, -2, -1, 1, 2, 3][pickIndex(rng, 6)]!;
    const candidate = attempt < 40 ? result + offset : randInt(rng, 1, max);
    if (candidate < 1 || candidate > max) continue;
    set.add(candidate);
  }
  for (let candidate = 1; candidate <= max && set.size < count; candidate++) set.add(candidate);
  return shuffle(rng, [...set].slice(0, count));
}

interface ExprParts {
  terms: number[];
  ops: KurduOp[];
}

/** Tek işaretli denklemin uygulanabilir kurulumları (tersine; her op için). */
function singleCandidates(result: number, rule: KelimeRule, rng: () => number): ExprParts[] {
  const max = rule.maxValue;
  const out: ExprParts[] = [];
  for (const op of rule.opPool) {
    if (op === "+") {
      const bMin = Math.max(1, result - max);
      const bMax = Math.min(max, result - 1);
      if (bMin <= bMax) {
        const b = randInt(rng, bMin, bMax);
        out.push({ terms: [result - b, b], ops: ["+"] });
      }
    } else if (op === "-") {
      const bMax = Math.min(max, max - result);
      if (bMax >= 1) {
        const b = randInt(rng, 1, bMax);
        out.push({ terms: [result + b, b], ops: ["-"] });
      }
    } else if (op === "*") {
      const pairs: [number, number][] = [];
      for (let b = 1; b <= max; b++) {
        if (result % b === 0 && result / b <= max) pairs.push([result / b, b]);
      }
      if (pairs.length > 0) {
        const [a, b] = pairs[pickIndex(rng, pairs.length)]!;
        out.push({ terms: [a, b], ops: ["*"] });
      }
    } else {
      // a ÷ b = result → a = result * b ≤ max
      const bMax = Math.floor(max / result);
      if (result >= 1 && bMax >= 1) {
        const b = randInt(rng, 1, Math.min(max, bMax));
        out.push({ terms: [result * b, b], ops: ["/"] });
      }
    }
  }
  return out;
}

/**
 * `result` kodunu veren denklemi üretir (K14):
 * - tek işaret: tersine adaylar arasından rastgele (×, ÷ dahil),
 * - iki işaret: `a (×|÷|±) b ± c` ailesi — son işaret +/−, öncesi öncelikli.
 */
export function makeEquation(
  result: number,
  rule: KelimeRule,
  alphabetSize: number,
  rng: () => number,
): KelimeEquation {
  const max = rule.maxValue;
  const finish = (parts: ExprParts): KelimeEquation => ({
    terms: parts.terms,
    ops: parts.ops,
    result,
    options: buildOptions(result, rule.optionCount, alphabetSize, rng),
  });
  if (rule.opCount === 1) {
    const candidates = singleCandidates(result, rule, rng);
    if (candidates.length > 0) return finish(candidates[pickIndex(rng, candidates.length)]!);
  } else {
    for (let attempt = 0; attempt < 2000; attempt++) {
      const o0 = rule.opPool[pickIndex(rng, rule.opPool.length)]!;
      const o1: KurduOp = rng() < 0.5 ? "+" : "-";
      const ops: KurduOp[] = [o0, o1];
      if (rule.requireMul && !ops.some(isMulDiv)) continue;
      const t0 = randInt(rng, 1, max);
      const t1 = randInt(rng, 1, max);
      const prefix = applyOp(t0, t1, o0);
      if (prefix === null) continue;
      const t2 = o1 === "+" ? result - prefix : prefix - result;
      if (t2 < 1 || t2 > max) continue;
      return finish({ terms: [t0, t1, t2], ops });
    }
    // Deterministik yedek: tam arama (a (op0) b ± c = result).
    for (const o0 of rule.opPool) {
      for (const o1 of ["+", "-"] as const) {
        const ops: KurduOp[] = [o0, o1];
        if (rule.requireMul && !ops.some(isMulDiv)) continue;
        for (let t0 = 1; t0 <= max; t0++) {
          for (let t1 = 1; t1 <= max; t1++) {
            const prefix = applyOp(t0, t1, o0);
            if (prefix === null) continue;
            const t2 = o1 === "+" ? result - prefix : prefix - result;
            if (t2 >= 1 && t2 <= max) return finish({ terms: [t0, t1, t2], ops });
          }
        }
      }
    }
  }
  // Ulaşılamaz yedek: tek işaretli en yakın denklem.
  const fallback = singleCandidates(result, { ...rule, opCount: 1 }, rng)[0];
  if (fallback) return finish(fallback);
  return finish({ terms: [1, Math.max(1, result)], ops: ["+"] });
}

export function createKelime(
  tier: KurduTier,
  levelNo: number,
  lang: Language,
  rng: () => number,
): KelimeState {
  const rule = KELIME_RULES[tier];
  const alphabet = ALPHABETS[lang];
  const all = wordsFor(lang);
  const tiered = all.filter((entry) => entry.tier === rule.wordTier);
  const pool = tiered.length > 0 ? tiered : all;
  const entry = pool[pickIndex(rng, pool.length)]!;
  const letters = [...entry.word];
  const equations = letters.map((letter) =>
    makeEquation(letterCode(letter, lang), rule, alphabet.length, rng),
  );
  return {
    mode: "kelime-avi",
    tier,
    levelNo,
    phase: "playing",
    lang,
    word: letters,
    category: entry.category ?? null,
    revealed: letters.map(() => false),
    current: 0,
    equations,
    wrongsLeft: rule.wrongs,
    score: 0,
    lastGain: 0,
    stars: 0,
    hintOption: null,
    hintUsedThisStep: false,
    wrongFlash: 0,
  };
}

export function answerKelime(state: KelimeState, optionIndex: number): KelimeState {
  if (state.phase !== "playing" || state.current === null) return state;
  const equation = state.equations[state.current];
  if (!equation) return state;
  if (!Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex >= equation.options.length) {
    return state;
  }
  const picked = equation.options[optionIndex]!;
  if (picked !== equation.result) {
    const wrongsLeft = state.wrongsLeft - 1;
    const base: KelimeState = {
      ...state,
      wrongsLeft,
      wrongFlash: state.wrongFlash + 1,
      hintOption: null,
      hintUsedThisStep: false,
    };
    if (wrongsLeft <= 0) return { ...base, phase: "gameover", wrongsLeft: 0 };
    return base;
  }
  const revealed = [...state.revealed];
  revealed[state.current] = true;
  const score = state.score + MERGE_GAIN;
  let next = state.current + 1;
  while (next < state.word.length && revealed[next]) next++;
  if (next >= state.word.length) {
    const total = score + WORD_BONUS;
    return {
      ...state,
      revealed,
      current: null,
      score: total,
      lastGain: total,
      phase: "victory",
      stars: starsForWrongs(state.wrongsLeft),
      hintOption: null,
      hintUsedThisStep: false,
      wrongFlash: 0,
    };
  }
  return {
    ...state,
    revealed,
    current: next,
    score,
    lastGain: MERGE_GAIN,
    hintOption: null,
    hintUsedThisStep: false,
    wrongFlash: 0,
  };
}

/** İpucu: doğru seçeneğin indeksi (oyun sırasındaysa); yoksa null. */
export function kelimeHintOption(state: KelimeState): number | null {
  if (state.phase !== "playing" || state.current === null) return null;
  const equation = state.equations[state.current];
  if (!equation) return null;
  const index = equation.options.indexOf(equation.result);
  return index >= 0 ? index : null;
}

export function applyKelimeHint(state: KelimeState, option: number): KelimeState {
  return { ...state, hintOption: option, hintUsedThisStep: true };
}

export function clearKelimeHint(state: KelimeState): KelimeState {
  if (state.hintOption === null) return state;
  return { ...state, hintOption: null };
}

export function toKelimeSnapshot(state: KelimeState): KelimeSnapshot {
  const equation = state.current !== null ? state.equations[state.current] ?? null : null;
  return {
    mode: "kelime-avi",
    tier: state.tier,
    levelNo: state.levelNo,
    phase: state.phase,
    score: state.score,
    lastGain: state.lastGain,
    stars: state.stars,
    hintAvailable:
      state.phase === "playing" &&
      !state.hintUsedThisStep &&
      kelimeHintOption(state) !== null,
    hintUsedThisStep: state.hintUsedThisStep,
    showTutorial: false,
    hasNext: true,
    dailyHour: null,
    dailyDate: null,
    lang: state.lang,
    word: [...state.word],
    category: state.category,
    revealed: [...state.revealed],
    current: state.current,
    equation: equation
      ? {
          terms: [...equation.terms],
          ops: [...equation.ops],
          result: equation.result,
          options: [...equation.options],
        }
      : null,
    wrongsLeft: state.wrongsLeft,
    hintOption: state.hintOption,
  };
}

