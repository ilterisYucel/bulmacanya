/**
 * game — TetroSlot çekirdeği (SPEC UC-2/3/4, K4/K5/K9/K10/K19/K20/K24/K25; SAF).
 *
 * Dört kol, her kol 3–5 rotasyon varyantı adayı. Oyuncu parçayı DÖNDÜRMEZ
 * (K17). Yerleştirme mod-özel: `siluet` + `sayim` Onayla-düz geometrik
 * tiling (K19/K24 — runtime `tileWith`, solutionPaths'e bakılmaz); `sira`
 * YERLEŞTİR feasibility-aware otomatik yerleşim + `doomed` uyarı (K20).
 * K25: YERLEŞTİR aday kutularını sütun-öncelikli tarar (soldan sağa,
 * sütun içinde yukarıdan aşağıya). Hücre dokunuşu/undo yoktur (K24-rev).
 * Kayıp yok.
 */
import { canPlace, cellKey, pieceCells, placedOccupancy } from "./board";
import { generateLevel } from "./generator";
import { variantCells } from "./pieces";
import { canCover, matchCount, tileWith } from "./solver";
import type {
  PlacedPiece,
  TetroLevel,
  TetroMode,
  TetroPhase,
  TetroSnapshot,
  TetroTier,
  TetroVariant,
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
  /** siluet: son yanlış onayın N/4 ışığı (K19/K24); null = hiç yanlış onay yok. */
  wrongMatch: number | null;
  /** sira: YERLEŞTİR tamamlanabilirliği bozdu → uyarı şeridi (K20). */
  doomed: boolean;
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
  const level = generateLevel(tier, rng, mode);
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
    wrongMatch: null,
    doomed: false,
    hint: null,
    hintUsed: false,
    hintLockedReel: null,
  };
}

/** Her kolun o anki seçili aday varyantı. */
function currentVariants(state: TetroState): TetroVariant[] {
  return state.level.reels.map((reel, r) => reel.candidates[state.reelIndex[r]!]!);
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
  if (state.doomed) return state;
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
 * Sıra: YERLEŞTİR (K20/K25) — feasibility-aware otomatik yerleşim.
 * "Kalan çarkların aday havuzuyla tamamlanabilirliği koruyan" ilk kutu
 * seçilir; bozuluyorsa parça ilk GEOMETRİK uygun kutuya düşer + `doomed`;
 * hiç geometrik kutu yoksa parça düşmez, yine `doomed`. 4. parça silüeti
 * tamamlarsa otomatik zafer. Hamle saymaz (par + 4 yerleştir içerir).
 * K25: aday kutular **sütun-öncelikli** taranır — dış döngü sütun (soldan
 * sağa), iç döngü satır (yukarıdan aşağıya); okuma sırası doğal akar.
 */
export function placeNext(state: TetroState): TetroState {
  if (
    state.phase !== "playing" ||
    state.mode !== "sira" ||
    state.doomed
  ) {
    return state;
  }
  const reel = activeReelOf(state);
  if (isReelUsed(state, reel)) return state;
  const variant = currentVariants(state)[reel]!;
  const cells = variantCells(variant);
  const size = state.level.boardSize;
  const occupancy = placedOccupancy(state.placed);

  // Geometrik uygun kutular (sınır + çakışma kontrolü; canPlace null = geçerli).
  // K25: sütun-öncelikli sıra — soldan sağa sütun, sütun içinde yukarıdan aşağıya.
  const geo: [number, number][] = [];
  for (let c = 0; c < size; c++) {
    for (let r = 0; r < size; r++) {
      if (canPlace(size, cells, r, c, occupancy) === null) geo.push([r, c]);
    }
  }
  if (geo.length === 0) return { ...state, doomed: true };

  // Kalan hücre matrisi + bu yerleştirmeden sonra kalan kol havuzları.
  const remaining = state.level.target.map((row, r) =>
    row.map((v, c) => (v === 1 && !occupancy.has(cellKey(r, c)) ? 1 : 0)),
  );
  const laterPools = state.level.reels
    .filter((_, r) => r > reel && !isReelUsed(state, r))
    .map((reelSpec) => reelSpec.candidates);

  let feasible: [number, number] | null = null;
  for (const [r, c] of geo) {
    const rem = remaining.map((row) => row.slice());
    for (const [cr, cc] of cells) rem[r + cr]![c + cc] = 0;
    if (canCover(rem, laterPools)) {
      feasible = [r, c];
      break;
    }
  }

  const spot = feasible ?? geo[0]!;
  const placed: PlacedPiece[] = [
    ...state.placed,
    {
      reel,
      piece: variant.piece,
      rotation: variant.rotation,
      row: spot[0],
      col: spot[1],
      locked: true,
    },
  ];
  const next: TetroState = { ...state, placed, doomed: feasible === null };
  if (isSolved(next)) return { ...next, phase: "victory" };
  return next;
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

/**
 * 5. slot (mod-özel):
 * - `siluet` (K19) / `sayim` (K24): hep açık — seçili 4 varyant `tileWith`
 *   ile geometrik doğrulanır. Doğru → parçalar tek geçişte yerleşir + zafer
 *   (alternatif kombinasyon kazanır; solutionPaths'e bakılmaz). Yanlış →
 *   wrongConfirms+1, moves+1, wrongMatch = N/4 Mastermind ışığı.
 * - `sira` (K20): Onayla yoktur — 5. slot YERLEŞTİR (placeNext).
 */
export function confirm(state: TetroState): TetroState {
  if (state.phase !== "playing") return state;
  if (state.mode === "sira") return state;
  const variants = currentVariants(state);
  const tiling = tileWith(state.level.target, variants);
  if (tiling) {
    const placed: PlacedPiece[] = tiling.map((p, reel) => ({
      reel,
      piece: p.variant.piece,
      rotation: p.variant.rotation,
      row: p.row,
      col: p.col,
      locked: true,
    }));
    return { ...state, placed, phase: "victory" };
  }
  return {
    ...state,
    wrongConfirms: state.wrongConfirms + 1,
    moves: state.moves + 1,
    wrongMatch: matchCount(state.level.target, variants),
  };
}

/**
 * Doom kurtarma (K20): aynı seviye — tahta/çarklar/sayaçlar baştan.
 * `hintUsed` korunur (coin harcanmıştır).
 */
export function resetBoard(state: TetroState): TetroState {
  if (!state.doomed) return state;
  return {
    ...state,
    reelIndex: state.level.reels.map((reel) => reel.index),
    placed: [],
    selectedReel: 0,
    moves: 0,
    wrongConfirms: 0,
    wrongMatch: null,
    doomed: false,
    hint: null,
    hintLockedReel: null,
  };
}

/**
 * İpucu: en çok adımı tutan çözüm yolunun ilk tutmayan adımı.
 * Siluet/sayim'de "tutan adım" = kolun o anki indeksi yolun aday indeksi
 * (Onayla-düz akış — yerleşik parça beklenmez). Çözülmüşse null.
 */
export function hintFor(state: TetroState): TetroHint | null {
  if (state.phase !== "playing" || isSolved(state)) return null;
  let bestPath: TetroLevel["solutionPaths"][number] | null = null;
  let bestScore = -1;
  for (const path of state.level.solutionPaths) {
    let score = 0;
    for (const step of path.steps) {
      if (stepSatisfied(state, step.reel, step)) score++;
    }
    if (score > bestScore) {
      bestScore = score;
      bestPath = path;
    }
  }
  if (!bestPath) return null;
  for (const step of bestPath.steps) {
    if (!stepSatisfied(state, step.reel, step)) {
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

/** Step, oyuncunun o anki durumu tarafından tatmin edildi mi (siluet/sayim). */
function stepSatisfied(
  state: TetroState,
  reel: number,
  step: { candidateIndex: number; row: number; col: number },
): boolean {
  // K24: sayim da Onayla-düz — "tutan adım" = kolun o anki indeksi.
  return state.reelIndex[reel] === step.candidateIndex;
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
    revealCells: state.level.revealCells,
    reels: state.level.reels.map((reel, i) => ({
      candidates: reel.candidates,
      index: state.reelIndex[i]!,
    })),
    placed: state.placed.map((p) => ({ ...p })),
    activeReel: activeReelOf(state),
    moves: state.moves,
    wrongConfirms: state.wrongConfirms,
    wrongMatch: state.wrongMatch,
    doomed: state.doomed,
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