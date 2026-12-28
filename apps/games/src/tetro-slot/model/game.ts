/**
 * game — TetroSlot çekirdeği (SPEC UC-2/3/4, K4/K5/K9/K10; SAF).
 *
 * Dört kol, her kol 3–5 rotasyon varyantı adayı. Oyuncu parçayı DÖNDÜRMEZ
 * (K17): kol ▲▼ ile döner, aday seçilir, tahtaya hücre ızgarasında bırakılır.
 * Yerleştirme yalnız sınır + çakışma kontrolü (K4); onay mandalla — tüm
 * silüet tam/çakışmasız kaplanmalı. Kayıp yok.
 *
 * Modlar: `siluet` (varsayılan) · `sayim` (toplam gösterimi) · `sira`
 * (kollar 0→3 sırayla; undo sırayı açar).
 */
import { canPlace, cellKey, pieceCells, placedOccupancy } from "./board";
import { generateLevel } from "./generator";
import { variantCells } from "./pieces";
import type {
  PlacedPiece,
  TetroLevel,
  TetroMode,
  TetroPhase,
  TetroPlaceError,
  TetroSnapshot,
  TetroTier,
} from "./types";

/** İpucu: sıradaki adım (kol + aday + yerleşim). */
export interface TetroHint {
  reel: number;
  candidateIndex: number;
  row: number;
  col: number;
}

export interface TetroState {
  mode: TetroMode;
  tier: TetroTier;
  levelNo: number;
  level: TetroLevel;
  phase: TetroPhase;
  /** Kol başına güncel indeks. */
  reelIndex: number[];
  placed: PlacedPiece[];
  /** siluet/sayim: seçili kol; sira: türetilir. */
  selectedReel: number;
  moves: number;
  wrongConfirms: number;
  hint: TetroHint | null;
  hintUsed: boolean;
  /** İpucu çarkı hedef adaya oturdu → sabit (geri döndürülemez). */
  hintLockedReel: number | null;
}

export function createTetro(
  mode: TetroMode,
  tier: TetroTier,
  levelNo: number,
  rng: () => number,
): TetroState {
  const level = generateLevel(tier, rng);
  if (!level) throw new Error("tetro-slot: seviye üretilemedi");
  return {
    mode,
    tier,
    levelNo,
    level,
    phase: "playing",
    reelIndex: level.reels.map((reel) => reel.index),
    placed: [],
    selectedReel: 0,
    moves: 0,
    wrongConfirms: 0,
    hint: null,
    hintUsed: false,
    hintLockedReel: null,
  };
}

/** Sıradaki boş kol (sira) veya seçili kol (siluet/sayim). */
export function activeReelOf(state: TetroState): number {
  const reelCount = state.level.reels.length;
  if (state.mode === "sira") {
    for (let r = 0; r < reelCount; r++) {
      if (!state.placed.some((p) => p.reel === r)) return r;
    }
    return reelCount - 1;
  }
  return Math.min(state.selectedReel, reelCount - 1);
}

/** Kol kullanılmış mı (parça yerleşik). */
function isReelUsed(state: TetroState, reel: number): boolean {
  return state.placed.some((p) => p.reel === reel);
}

export function rotateReel(state: TetroState, reel: number, delta: -1 | 1): TetroState {
  if (state.phase !== "playing") return state;
  const reelCount = state.level.reels.length;
  if (!Number.isInteger(reel) || reel < 0 || reel >= reelCount) return state;
  if (delta !== 1 && delta !== -1) return state;
  if (isReelUsed(state, reel)) return state;
  if (state.hintLockedReel === reel) return state;
  if (state.mode === "sira" && reel !== activeReelOf(state)) return state;
  const size = state.level.reels[reel]!.size;
  const index = (((state.reelIndex[reel]! + delta) % size) + size) % size;
  const reelIndex = state.reelIndex.map((v, i) => (i === reel ? index : v));
  // İpucu çarkı hedef adaya oturursa sabitlenir (yanık kalır, geri dönmez).
  const landed =
    state.hint !== null &&
    state.hint.reel === reel &&
    index === state.hint.candidateIndex;
  return {
    ...state,
    reelIndex,
    selectedReel: state.mode === "sira" ? state.selectedReel : reel,
    moves: state.moves + 1,
    hintLockedReel: landed ? reel : state.hintLockedReel,
  };
}

/** Kol seç (siluet/sayim); hamle bedeli yok. Sırada no-op. */
export function selectReel(state: TetroState, reel: number): TetroState {
  if (state.phase !== "playing") return state;
  if (state.mode === "sira") return state;
  const reelCount = state.level.reels.length;
  if (!Number.isInteger(reel) || reel < 0 || reel >= reelCount) return state;
  if (isReelUsed(state, reel)) return state;
  if (reel === state.selectedReel) return state;
  return { ...state, selectedReel: reel };
}

/**
 * Aktif kolun o anki adayını (row, col) konumuna yerleştir.
 * @returns yeni state + hata kategorisi (hata varsa state değişmez).
 */
export interface TetroPlaceResult {
  state: TetroState;
  error: TetroPlaceError | null;
}

export function place(state: TetroState, row: number, col: number): TetroPlaceResult {
  if (state.phase !== "playing") return { state, error: null };
  const reel = activeReelOf(state);
  if (isReelUsed(state, reel)) return { state, error: "invalid-reel" };
  const variant = state.level.reels[reel]!.candidates[state.reelIndex[reel]!]!;
  const cells = variantCells(variant);
  const error = canPlace(
    state.level.boardSize,
    cells,
    row,
    col,
    placedOccupancy(state.placed),
  );
  if (error) return { state, error };
  const placed: PlacedPiece[] = [
    ...state.placed,
    {
      reel,
      piece: variant.piece,
      rotation: variant.rotation,
      row,
      col,
      locked: state.mode === "sira",
    },
  ];
  return { state: { ...state, placed }, error: null };
}

/** Yerleşik parçaların mutlak hücre anahtarları. */
function coveredKeys(state: TetroState): Set<string> {
  const keys = new Set<string>();
  for (const piece of state.placed) {
    for (const [r, c] of pieceCells(piece)) keys.add(cellKey(r, c));
  }
  return keys;
}

/** Hedef hücre anahtarları. */
function targetKeys(level: TetroLevel): Set<string> {
  const keys = new Set<string>();
  for (let r = 0; r < level.boardSize; r++) {
    for (let c = 0; c < level.boardSize; c++) {
      if (level.target[r]![c] === 1) keys.add(cellKey(r, c));
    }
  }
  return keys;
}

/** Tam kaplama: tüm kol dolu + hücreler hedefle birebir aynı. */
export function isSolved(state: TetroState): boolean {
  if (state.placed.length !== state.level.reels.length) return false;
  const covered = coveredKeys(state);
  const target = targetKeys(state.level);
  if (covered.size !== target.size) return false;
  for (const key of target) {
    if (!covered.has(key)) return false;
  }
  return true;
}

/** Mandal onayı: <4 parça pasif; doğru kaplama zafer; değilse wrongConfirms+1, moves+1. */
export function confirm(state: TetroState): TetroState {
  if (state.phase !== "playing") return state;
  if (state.placed.length < state.level.reels.length) return state;
  if (isSolved(state)) return { ...state, phase: "victory" };
  return { ...state, wrongConfirms: state.wrongConfirms + 1, moves: state.moves + 1 };
}

export function undo(state: TetroState): TetroState {
  if (state.placed.length === 0) return state;
  return { ...state, placed: state.placed.slice(0, -1) };
}

/**
 * İpucu: en çok adımı tutan çözüm yolunun ilk tutmayan adımı.
 * Çözülmüşse null.
 */
export function hintFor(state: TetroState): TetroHint | null {
  if (state.phase !== "playing" || isSolved(state)) return null;
  let bestPath: TetroLevel["solutionPaths"][number] | null = null;
  let bestScore = -1;
  for (const path of state.level.solutionPaths) {
    let score = 0;
    for (const step of path.steps) {
      if (stepMatches(state, step.reel, step)) score++;
    }
    if (score > bestScore) {
      bestScore = score;
      bestPath = path;
    }
  }
  if (!bestPath) return null;
  for (const step of bestPath.steps) {
    if (!stepMatches(state, step.reel, step)) {
      return {
        reel: step.reel,
        candidateIndex: step.candidateIndex,
        row: step.row,
        col: step.col,
      };
    }
  }
  return null;
}

/** Step, yerleşik parça ile eşleşiyor mu. */
function stepMatches(
  state: TetroState,
  reel: number,
  step: { candidateIndex: number; row: number; col: number },
): boolean {
  const piece = state.placed.find((p) => p.reel === reel);
  if (!piece) return false;
  const variant = state.level.reels[reel]!.candidates[step.candidateIndex]!;
  return (
    piece.row === step.row &&
    piece.col === step.col &&
    piece.piece === variant.piece &&
    piece.rotation === variant.rotation
  );
}

export function applyHint(state: TetroState, hint: TetroHint): TetroState {
  return {
    ...state,
    hint,
    hintUsed: true,
    // Çark zaten hedef adadaysa dönüş gerekmez; hemen sabitlenir.
    hintLockedReel:
      state.reelIndex[hint.reel] === hint.candidateIndex
        ? hint.reel
        : state.hintLockedReel,
  };
}

export function clearHint(state: TetroState): TetroState {
  if (state.hint === null) return state;
  return { ...state, hint: null };
}

export function toSnapshot(state: TetroState): TetroSnapshot {
  const target = state.level.target;
  const rowSums = target.map((row) => row.reduce((a, b) => a + b, 0));
  const colSums = Array.from({ length: state.level.boardSize }, (_, c) =>
    target.reduce((a, row) => a + (row[c] ?? 0), 0),
  );
  const hint = state.hint;
  return {
    mode: state.mode,
    tier: state.tier,
    levelNo: state.levelNo,
    phase: state.phase,
    boardSize: state.level.boardSize,
    target,
    rowSums,
    colSums,
    reels: state.level.reels.map((reel, i) => ({
      candidates: reel.candidates,
      index: state.reelIndex[i]!,
    })),
    placed: state.placed.map((p) => ({ ...p })),
    activeReel: activeReelOf(state),
    moves: state.moves,
    wrongConfirms: state.wrongConfirms,
    par: state.level.par,
    hintReel: hint?.reel ?? null,
    hintCandidateIndex: hint?.candidateIndex ?? null,
    hintRow: hint?.row ?? null,
    hintCol: hint?.col ?? null,
    hintUsed: state.hintUsed,
    hintLockedReel: state.hintLockedReel,
    hintAvailable:
      state.phase === "playing" && !state.hintUsed && hintFor(state) !== null,
    showTutorial: false,
    solutionPaths: state.level.solutionPaths,
  };
}