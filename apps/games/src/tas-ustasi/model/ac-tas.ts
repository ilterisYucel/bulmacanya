/**
 * ac-tas — Aç Taş "Gezgin Bulmaca" (SPEC K27, SAF).
 *
 * Aç taş yalnız 4 yönlü komşusunu yer; yenen taşın hücresine taşınır, eski
 * hücre torbadan yeni taşla dolar. Normal taş `af + v`, tuzak taş `af − v`
 * (açlık −25). Aşamalar tam eşitlikle sırayla tamamlanır; son aşamaya tam
 * eşitlik zafer. Üretim tersinedir: her aşama aralığı 1–2 parçaya bölünür,
 * parçalar tahtada kendini tekrar etmeyen komşu yürüyüşe (tanık rota)
 * yerleştirilir. İpucu tanık rotanın sıradaki taşıdır; rotadan sapınca ipucu
 * yok. Geri Al tahta/konum/af/aşamayı geri getirir, açlık geri gelmez ve
 * geri almanın kendisi −25 açlık yakar.
 */
import { randInt, Rng, shuffle } from "./rng";
import { acTasBonus, acTasStars, MERGE_GAIN } from "./scoring";
import { AC_TAS_RULES, type AcTasRule } from "./tiers";
import type { AcTasSnapshot, Stone, TasPhase, TasTier } from "./types";

const HUNGER_STEP = 25;

interface AcTasHistoryEntry {
  board: (Stone | null)[];
  hungryIndex: number;
  hungryValue: number;
  stage: number;
  score: number;
  nextStoneId: number;
  witnessStep: number;
}

export interface AcTasState {
  mode: "ac-tas";
  tier: TasTier;
  levelNo: number;
  phase: TasPhase;
  board: (Stone | null)[];
  cols: number;
  rows: number;
  score: number;
  lastGain: number;
  stars: number;
  hungryIndex: number;
  hungryValue: number;
  stages: readonly number[];
  stage: number;
  hunger: number;
  hintIndex: number | null;
  hintUsedThisStep: boolean;
  wrongFlash: number;
  nextStoneId: number;
  /** Tanık rota hücreleri (aç taşın başlangıçtan sonra gireceği sıra). */
  witness: readonly number[];
  /** Tanık adımı: 0..witness.length; rotadan sapınca −1. */
  witnessStep: number;
  history: readonly AcTasHistoryEntry[];
}

/** 4 yönlü komşu hücre indeksleri (tahta sınırları içinde). */
export function acTasNeighbors(index: number, cols: number, rows: number): number[] {
  const r = Math.floor(index / cols);
  const c = index % cols;
  const out: number[] = [];
  if (r > 0) out.push(index - cols);
  if (r < rows - 1) out.push(index + cols);
  if (c > 0) out.push(index - 1);
  if (c < cols - 1) out.push(index + 1);
  return out;
}

/** Aşama aralığını 1–2 parçaya böler (her parça ≤ maxValue). */
function splitGap(rng: Rng, gap: number, maxValue: number): number[] {
  const twoParts = gap > maxValue || (gap >= 2 && rng.next() < 0.4);
  if (!twoParts) return [gap];
  const lo = Math.max(1, gap - maxValue);
  const hi = Math.min(maxValue, gap - 1);
  const a = randInt(rng, lo, hi);
  return [a, gap - a];
}

function buildWitnessValues(rule: AcTasRule, rng: Rng): number[] {
  const out: number[] = [];
  let prev = rule.hungryStart;
  for (const stage of rule.stages) {
    out.push(...splitGap(rng, stage - prev, rule.maxValue));
    prev = stage;
  }
  return out;
}

/** Kendini tekrar etmeyen komşu yürüyüş (geri izlemeli DFS, deterministik). */
function buildWalk(rng: Rng, cols: number, rows: number, length: number): number[] {
  const cellCount = cols * rows;
  const used = new Array<boolean>(cellCount).fill(false);
  const path: number[] = [];
  const dfs = (from: number): boolean => {
    if (path.length === length) return true;
    for (const next of shuffle(rng, acTasNeighbors(from, cols, rows))) {
      if (used[next]) continue;
      used[next] = true;
      path.push(next);
      if (dfs(next)) return true;
      path.pop();
      used[next] = false;
    }
    return false;
  };
  for (const start of shuffle(rng, Array.from({ length: cellCount }, (_, i) => i))) {
    used[start] = true;
    path.push(start);
    if (dfs(start)) return path;
    path.pop();
    used[start] = false;
  }
  return path;
}

export function createAcTas(tier: TasTier, levelNo: number, rng: Rng): AcTasState {
  const rule = AC_TAS_RULES[tier];
  const cellCount = rule.cols * rule.rows;
  const witnessValues = buildWitnessValues(rule, rng);
  const walk = buildWalk(rng, rule.cols, rule.rows, witnessValues.length + 1);
  const hungryIndex = walk[0] ?? 0;
  const witness = walk.slice(1);

  const board: (Stone | null)[] = new Array(cellCount).fill(null);
  let nextStoneId = 1;
  board[hungryIndex] = { id: nextStoneId++, value: rule.hungryStart, hungry: true };
  for (let i = 0; i < witness.length; i++) {
    const cell = witness[i]!;
    board[cell] = { id: nextStoneId++, value: witnessValues[i]! };
  }
  const free = shuffle(
    rng,
    Array.from({ length: cellCount }, (_, i) => i).filter((i) => board[i] === null),
  );
  for (let t = 0; t < rule.traps && t < free.length; t++) {
    board[free[t]!] = {
      id: nextStoneId++,
      value: randInt(rng, 1, rule.maxValue),
      trap: true,
    };
  }
  for (let i = 0; i < cellCount; i++) {
    if (board[i] === null) {
      board[i] = { id: nextStoneId++, value: randInt(rng, 1, rule.maxValue) };
    }
  }
  return {
    mode: "ac-tas",
    tier,
    levelNo,
    phase: "playing",
    board,
    cols: rule.cols,
    rows: rule.rows,
    score: 0,
    lastGain: 0,
    stars: 0,
    hungryIndex,
    hungryValue: rule.hungryStart,
    stages: rule.stages,
    stage: 0,
    hunger: 100,
    hintIndex: null,
    hintUsedThisStep: false,
    wrongFlash: 0,
    nextStoneId,
    witness,
    witnessStep: 0,
    history: [],
  };
}

export function selectAcTas(state: AcTasState, index: number, rng: Rng): AcTasState {
  if (state.phase !== "playing") return state;
  if (!Number.isInteger(index) || index < 0 || index >= state.board.length) {
    return state;
  }
  if (index === state.hungryIndex) return state;
  if (!acTasNeighbors(state.hungryIndex, state.cols, state.rows).includes(index)) {
    return state;
  }
  const victim = state.board[index];
  if (!victim) return state;

  const rule = AC_TAS_RULES[state.tier];
  const nextValue = victim.trap
    ? state.hungryValue - victim.value
    : state.hungryValue + victim.value;
  if (nextValue < 1) return state;

  const history: AcTasHistoryEntry[] = [
    ...state.history,
    {
      board: state.board.map((stone) => (stone ? { ...stone } : null)),
      hungryIndex: state.hungryIndex,
      hungryValue: state.hungryValue,
      stage: state.stage,
      score: state.score,
      nextStoneId: state.nextStoneId,
      witnessStep: state.witnessStep,
    },
  ];

  const board = [...state.board];
  board[state.hungryIndex] = {
    id: state.nextStoneId + 1,
    value: randInt(rng, 1, rule.maxValue),
  };
  board[index] = { id: state.nextStoneId, value: nextValue, hungry: true };

  const witnessStep =
    state.witnessStep >= 0 && index === state.witness[state.witnessStep]
      ? state.witnessStep + 1
      : -1;

  const hunger = victim.trap
    ? Math.max(0, state.hunger - HUNGER_STEP)
    : state.hunger;
  const score = state.score + MERGE_GAIN;
  let stage = state.stage;
  if (stage < state.stages.length && nextValue === state.stages[stage]) {
    stage += 1;
  }
  const base: AcTasState = {
    ...state,
    board,
    hungryIndex: index,
    hungryValue: nextValue,
    stage,
    hunger,
    score,
    lastGain: MERGE_GAIN,
    nextStoneId: state.nextStoneId + 2,
    witnessStep,
    history,
    hintIndex: null,
    hintUsedThisStep: false,
    wrongFlash: victim.trap ? state.wrongFlash + 1 : state.wrongFlash,
  };

  if (stage >= state.stages.length) {
    const bonus = acTasBonus(hunger);
    return {
      ...base,
      phase: "victory",
      score: score + bonus,
      lastGain: MERGE_GAIN + bonus,
      stars: acTasStars(hunger),
    };
  }
  if (hunger <= 0) {
    return { ...base, phase: "gameover" };
  }
  return base;
}

export function undoAcTas(state: AcTasState): AcTasState {
  if (state.phase !== "playing") return state;
  const entry = state.history[state.history.length - 1];
  if (!entry) return state;
  const hunger = Math.max(0, state.hunger - HUNGER_STEP);
  const phase: TasPhase = hunger <= 0 ? "gameover" : "playing";
  return {
    ...state,
    phase,
    board: entry.board.map((stone) => (stone ? { ...stone } : null)),
    hungryIndex: entry.hungryIndex,
    hungryValue: entry.hungryValue,
    stage: entry.stage,
    score: entry.score,
    nextStoneId: entry.nextStoneId,
    witnessStep: entry.witnessStep,
    history: state.history.slice(0, -1),
    hunger,
    hintIndex: null,
    hintUsedThisStep: false,
  };
}

/** Aç taşın yiyebileceği komşu hücreler. */
export function reachableAcTas(state: AcTasState): number[] {
  if (state.phase !== "playing") return [];
  return acTasNeighbors(state.hungryIndex, state.cols, state.rows);
}

/** Tanık rotanın sıradaki taşı (ipucu); tanık dışında null. */
export function acTasHintIndex(state: AcTasState): number | null {
  if (state.phase !== "playing") return null;
  if (state.witnessStep < 0 || state.witnessStep >= state.witness.length) {
    return null;
  }
  const index = state.witness[state.witnessStep]!;
  const cell = state.board[index];
  if (!cell || cell.trap) return null;
  return index;
}

export function applyAcTasHint(state: AcTasState, index: number): AcTasState {
  return { ...state, hintIndex: index, hintUsedThisStep: true };
}

export function clearAcTasHint(state: AcTasState): AcTasState {
  if (state.hintIndex === null) return state;
  return { ...state, hintIndex: null };
}

export function toAcTasSnapshot(state: AcTasState): AcTasSnapshot {
  const hintIndex = acTasHintIndex(state);
  const goal = state.stages[Math.min(state.stage, state.stages.length - 1)] ?? 0;
  return {
    mode: "ac-tas",
    tier: state.tier,
    levelNo: state.levelNo,
    phase: state.phase,
    board: state.board.map((stone) => (stone ? { ...stone } : null)),
    cols: state.cols,
    rows: state.rows,
    hungryIndex: state.hungryIndex,
    hungryValue: state.hungryValue,
    hungryGoal: goal,
    stages: [...state.stages],
    stage: state.stage,
    hunger: state.hunger,
    reachable: reachableAcTas(state),
    clicks: 0,
    clickLimit: 0,
    canUndo: state.phase === "playing" && state.history.length > 0,
    score: state.score,
    lastGain: state.lastGain,
    stars: state.stars,
    wrongFlash: state.wrongFlash,
    hintIndex: state.hintIndex,
    hintAvailable:
      state.phase === "playing" && !state.hintUsedThisStep && hintIndex !== null,
    hintUsedThisStep: state.hintUsedThisStep,
    showTutorial: false,
  };
}
