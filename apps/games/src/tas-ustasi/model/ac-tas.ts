/**
 * ac-tas — Aç Taş modu (SPEC K19, SAF).
 *
 * Tahtadaki aç taş `af`'den başlar; reçete (`af ± x = N`) onu besler ve büyütür.
 * Aşamalı hedef zinciri: Kolay [10,15] · Orta [10,15,20] · Zor [10,15,20,30].
 * Yanlış çift açlığı −%25 düşürür (0 = kayıp); son aşamaya ulaşınca zafer.
 */
import { findRecipePair, pickHungryRecipe, recipeAccepts } from "./recipes";
import { pickIndex, Rng, randInt } from "./rng";
import { acTasBonus, acTasStars, MERGE_GAIN } from "./scoring";
import { AC_TAS_RULES } from "./tiers";
import type {
  AcTasSnapshot,
  Recipe,
  Stone,
  TasPhase,
  TasTier,
} from "./types";

export interface AcTasState {
  mode: "ac-tas";
  tier: TasTier;
  levelNo: number;
  phase: TasPhase;
  board: (Stone | null)[];
  cols: number;
  rows: number;
  recipe: Recipe | null;
  selected: number[];
  score: number;
  lastGain: number;
  stars: number;
  hungryValue: number;
  stages: readonly number[];
  stage: number;
  hunger: number;
  hintPair: [number, number] | null;
  hintUsedThisStep: boolean;
  wrongFlash: number;
  nextStoneId: number;
}

export function createAcTas(
  tier: TasTier,
  levelNo: number,
  rng: Rng,
): AcTasState {
  const rule = AC_TAS_RULES[tier];
  const cellCount = rule.cols * rule.rows;
  const hungryIndex = pickIndex(rng, cellCount);
  let nextStoneId = 1;
  const board: (Stone | null)[] = [];
  for (let i = 0; i < cellCount; i++) {
    if (i === hungryIndex) {
      board.push({ id: nextStoneId++, value: rule.hungryStart, hungry: true });
    } else {
      board.push({ id: nextStoneId++, value: randInt(rng, 1, rule.maxValue) });
    }
  }
  const recipe = pickHungryRecipe(board, rule.hungrySubChance, rng);
  return {
    mode: "ac-tas",
    tier,
    levelNo,
    phase: "playing",
    board,
    cols: rule.cols,
    rows: rule.rows,
    recipe,
    selected: [],
    score: 0,
    lastGain: 0,
    stars: 0,
    hungryValue: rule.hungryStart,
    stages: rule.stages,
    stage: 0,
    hunger: 100,
    hintPair: null,
    hintUsedThisStep: false,
    wrongFlash: 0,
    nextStoneId,
  };
}

function failFeed(state: AcTasState): AcTasState {
  const hunger = Math.max(0, state.hunger - 25);
  return {
    ...state,
    selected: [],
    wrongFlash: state.wrongFlash + 1,
    hunger,
    phase: hunger <= 0 ? "gameover" : "playing",
  };
}

export function selectAcTas(
  state: AcTasState,
  index: number,
  rng: Rng,
): AcTasState {
  if (state.phase !== "playing") return state;
  if (!Number.isInteger(index) || index < 0 || index >= state.board.length) {
    return state;
  }
  const stone = state.board[index];
  if (!stone) return state;
  if (state.selected.includes(index)) {
    return { ...state, selected: state.selected.filter((i) => i !== index) };
  }
  if (state.selected.length === 0) {
    return { ...state, selected: [index] };
  }
  const first = state.selected[0]!;
  const hungryIndex = state.board.findIndex((s) => s?.hungry);
  if (
    hungryIndex < 0 ||
    (first !== hungryIndex && index !== hungryIndex) ||
    !state.recipe
  ) {
    return failFeed(state);
  }
  const otherIndex = first === hungryIndex ? index : first;
  const hungry = state.board[hungryIndex]!;
  const other = state.board[otherIndex];
  if (!other || !recipeAccepts(state.recipe, hungry.value, other.value)) {
    return failFeed(state);
  }

  const rule = AC_TAS_RULES[state.tier];
  const recipe = state.recipe;
  const next = [...state.board];
  next[hungryIndex] = {
    id: state.nextStoneId,
    value: recipe.target,
    hungry: true,
  };
  next[otherIndex] = {
    id: state.nextStoneId + 1,
    value: randInt(rng, 1, rule.maxValue),
  };
  const nextStoneId = state.nextStoneId + 2;
  const score = state.score + MERGE_GAIN;
  const hungryValue = recipe.target;

  // Aşama ilerlemesi: ulaşılan hedefleri atla; tümü bittiyse zafer.
  let newStage = 0;
  while (newStage < state.stages.length && hungryValue >= state.stages[newStage]!) {
    newStage++;
  }
  if (newStage >= state.stages.length) {
    const bonus = acTasBonus(state.hunger);
    return {
      ...state,
      board: next,
      recipe: null,
      selected: [],
      score: score + bonus,
      lastGain: MERGE_GAIN + bonus,
      hungryValue,
      stage: state.stages.length - 1,
      stars: acTasStars(state.hunger),
      phase: "victory",
      hintPair: null,
      hintUsedThisStep: false,
      nextStoneId,
    };
  }
  return {
    ...state,
    board: next,
    recipe: pickHungryRecipe(next, rule.hungrySubChance, rng),
    selected: [],
    score,
    lastGain: MERGE_GAIN,
    hungryValue,
    stage: newStage,
    hintPair: null,
    hintUsedThisStep: false,
    nextStoneId,
  };
}

export function acTasHintPair(state: AcTasState): [number, number] | null {
  if (state.phase !== "playing" || !state.recipe) return null;
  return findRecipePair(state.board, state.recipe);
}

export function applyAcTasHint(
  state: AcTasState,
  pair: [number, number],
): AcTasState {
  return { ...state, hintPair: pair, hintUsedThisStep: true };
}

export function clearAcTasHint(state: AcTasState): AcTasState {
  if (state.hintPair === null) return state;
  return { ...state, hintPair: null };
}

export function toAcTasSnapshot(state: AcTasState): AcTasSnapshot {
  const pair = acTasHintPair(state);
  const goal = state.stages[Math.min(state.stage, state.stages.length - 1)] ?? 0;
  return {
    mode: "ac-tas",
    tier: state.tier,
    levelNo: state.levelNo,
    phase: state.phase,
    board: state.board.map((stone) => (stone ? { ...stone } : null)),
    cols: state.cols,
    rows: state.rows,
    recipe: state.recipe ? { ...state.recipe } : null,
    selected: [...state.selected],
    hungryValue: state.hungryValue,
    hungryGoal: goal,
    stages: [...state.stages],
    stage: state.stage,
    hunger: state.hunger,
    clicks: 0,
    clickLimit: 0,
    canUndo: false,
    score: state.score,
    lastGain: state.lastGain,
    stars: state.stars,
    wrongFlash: state.wrongFlash,
    hintPair: state.hintPair ? [state.hintPair[0], state.hintPair[1]] : null,
    hintAvailable:
      state.phase === "playing" && !state.hintUsedThisStep && pair !== null,
    hintUsedThisStep: state.hintUsedThisStep,
    showTutorial: false,
  };
}
