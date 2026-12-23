/**
 * kirik — Kırık Taş: Kırık Tablet (SPEC K25, SAF).
 *
 * Dama matrisi (sayı + çevrilebilir işaret), İşlem Zinciri ile aynı dil. Her
 * satır (soldan sağa) ve sütun (yukarıdan aşağıya) |a−b| ile değerlendirilir;
 * hedef, satırın/sütunun ucundaki sayıdır (uçlar tohumla rastgele). Bir işaret
 * hücresi hem bir satırın hem bir sütunun zincirinde olabilir → tek çevirme
 * iki sonucu birden değiştirir. Tüm satır ve sütunlar hedefine eşitlenince
 * zafer. par = en az çevirme (BFS); bütçe par + pay (4/2/1); her çevirme 1 tık;
 * geri alma 1 tık; çıkmaz = kalan tıkla çözüm yok.
 */
import { pickIndex, Rng, randInt, shuffle } from "./rng";
import { clickBonus, MERGE_GAIN, starsForClicks } from "./scoring";
import { KIRIK_RULES, type KirikRule } from "./tiers";
import type {
  KirikSnapshot,
  TasOperator,
  TasPhase,
  TasTier,
  ZincirCell,
} from "./types";

export interface KirikState {
  mode: "kirik-tas";
  tier: TasTier;
  levelNo: number;
  phase: TasPhase;
  cols: number;
  rows: number;
  cells: ZincirCell[];
  rowTargets: number[];
  colTargets: number[];
  rowSide: ("left" | "right")[];
  colSide: ("top" | "bottom")[];
  clicks: number;
  par: number;
  clickLimit: number;
  score: number;
  lastGain: number;
  stars: number;
  hintOp: number | null;
  hintUsedThisStep: boolean;
  wrongFlash: number;
  history: ZincirCell[][];
}

/** Tek zincir değerlendirmesi: soldan sağa, çıkarma |a−b| (K18 kuralı). */
export function evalKirik(
  values: readonly number[],
  ops: readonly TasOperator[],
): number {
  let acc = values[0] ?? 0;
  for (let i = 0; i < ops.length; i++) {
    const next = values[i + 1] ?? 0;
    acc = ops[i] === "add" ? acc + next : Math.abs(acc - next);
  }
  return acc;
}

function cellNumber(cell: ZincirCell): number {
  return cell.kind === "number" ? cell.value : 0;
}

function cellOp(cell: ZincirCell): TasOperator {
  return cell.kind === "operator" ? cell.op : "add";
}

function flipOp(op: TasOperator): TasOperator {
  return op === "add" ? "sub" : "add";
}

/** Dama geometrisi: hangi işaret hangi satır/sütun zincirinde (boyuta göre sabit). */
interface KirikGeom {
  size: number;
  /** Operatör hücresi indeksleri (tarama sırası) — bitmask bu sırayı kullanır. */
  opCells: number[];
  /** Her operatörün bağlı olduğu satır (-1: yok) ve sütun (-1: yok) zinciri. */
  opRow: number[];
  opCol: number[];
  rowNumbers: number[][];
  rowOps: number[][];
  colNumbers: number[][];
  colOps: number[][];
  /** En az bir zincire ait operatör (op) indeksleri. */
  usableOps: number[];
  /** Hiçbir zincire ait olmayan işaret hücreleri (6×6 köşeleri). */
  deadCells: number[];
}

const geomCache = new Map<number, KirikGeom>();

function buildGeom(size: number): KirikGeom {
  const opCells: number[] = [];
  const opIndexOf = new Map<number, number>();
  for (let i = 0; i < size * size; i++) {
    const r = Math.floor(i / size);
    const c = i % size;
    if ((r + c) % 2 === 1) {
      opIndexOf.set(i, opCells.length);
      opCells.push(i);
    }
  }
  // Dama: ardışık sayı hücrelerinin indeks ortası operatör hücresidir (yatay ve dikey).
  const rowNumbers: number[][] = [];
  const rowOps: number[][] = [];
  for (let r = 0; r < size; r++) {
    const nums: number[] = [];
    for (let c = 0; c < size; c++) if ((r + c) % 2 === 0) nums.push(r * size + c);
    rowNumbers.push(nums);
    rowOps.push(nums.slice(0, -1).map((n, i) => opIndexOf.get((n + nums[i + 1]!) / 2)!));
  }
  const colNumbers: number[][] = [];
  const colOps: number[][] = [];
  for (let c = 0; c < size; c++) {
    const nums: number[] = [];
    for (let r = 0; r < size; r++) if ((r + c) % 2 === 0) nums.push(r * size + c);
    colNumbers.push(nums);
    colOps.push(nums.slice(0, -1).map((n, i) => opIndexOf.get((n + nums[i + 1]!) / 2)!));
  }
  const opRow = new Array<number>(opCells.length).fill(-1);
  const opCol = new Array<number>(opCells.length).fill(-1);
  rowOps.forEach((ops, r) => ops.forEach((j) => (opRow[j] = r)));
  colOps.forEach((ops, c) => ops.forEach((j) => (opCol[j] = c)));
  const usableOps = opCells.map((_, j) => j).filter((j) => opRow[j]! >= 0 || opCol[j]! >= 0);
  const deadCells = opCells.filter((_, j) => opRow[j]! < 0 && opCol[j]! < 0);
  return {
    size,
    opCells,
    opRow,
    opCol,
    rowNumbers,
    rowOps,
    colNumbers,
    colOps,
    usableOps,
    deadCells,
  };
}

function geomFor(size: number): KirikGeom {
  let geom = geomCache.get(size);
  if (!geom) {
    geom = buildGeom(size);
    geomCache.set(size, geom);
  }
  return geom;
}

function evalChain(
  cells: readonly ZincirCell[],
  numbers: readonly number[],
  geom: KirikGeom,
  opChain: readonly number[],
): number {
  return evalKirik(
    numbers.map((n) => cellNumber(cells[n]!)),
    opChain.map((j) => cellOp(cells[geom.opCells[j]!]!)),
  );
}

/** Satır/sütun sonuçları (güncel tahtadan). */
export function kirikChainResults(
  cells: readonly ZincirCell[],
  size: number,
): { rowResults: number[]; colResults: number[] } {
  const geom = geomFor(size);
  const rowResults = Array.from({ length: size }, (_, r) =>
    evalChain(cells, geom.rowNumbers[r]!, geom, geom.rowOps[r]!),
  );
  const colResults = Array.from({ length: size }, (_, c) =>
    evalChain(cells, geom.colNumbers[c]!, geom, geom.colOps[c]!),
  );
  return { rowResults, colResults };
}

function isSolved(state: {
  cols: number;
  cells: readonly ZincirCell[];
  rowTargets: readonly number[];
  colTargets: readonly number[];
}): boolean {
  const { rowResults, colResults } = kirikChainResults(state.cells, state.cols);
  return (
    rowResults.every((v, r) => v === state.rowTargets[r]) &&
    colResults.every((v, c) => v === state.colTargets[c])
  );
}

function maskFromCells(cells: readonly ZincirCell[], geom: KirikGeom): number {
  let mask = 0;
  for (let j = 0; j < geom.opCells.length; j++) {
    if (cellOp(cells[geom.opCells[j]!]!) === "sub") mask |= 1 << j;
  }
  return mask;
}

interface ChainLookup {
  bits: number[];
  /** 2^bits.length: bu bit birleşimi için zincir sonucu hedefine eşit mi. */
  match: boolean[];
}

function buildLookup(
  cells: readonly ZincirCell[],
  geom: KirikGeom,
  numbers: readonly number[],
  opIndices: readonly number[],
  target: number,
): ChainLookup {
  const values = numbers.map((n) => cellNumber(cells[n]!));
  const match: boolean[] = [];
  for (let b = 0; b < 1 << opIndices.length; b++) {
    const ops = opIndices.map((_, i) => (((b >> i) & 1) === 1 ? "sub" : "add") as TasOperator);
    match.push(evalKirik(values, ops) === target);
  }
  return { bits: [...opIndices], match };
}

interface KirikSolution {
  dist: number;
  /** İlk çevrilecek operatör hücresi (dist 0'da -1). */
  firstCell: number;
}

type KirikGrid = Pick<KirikState, "cols" | "cells" | "rowTargets" | "colTargets">;

/** Mevcut durumdan `maxDepth` çevirme içindeki en kısa çözüm (BFS). */
function solveGrid(grid: KirikGrid, maxDepth: number): KirikSolution | null {
  if (maxDepth <= 0) return null;
  const geom = geomFor(grid.cols);
  const lookups: ChainLookup[] = [
    ...grid.rowTargets.map((t, r) =>
      buildLookup(grid.cells, geom, geom.rowNumbers[r]!, geom.rowOps[r]!, t),
    ),
    ...grid.colTargets.map((t, c) =>
      buildLookup(grid.cells, geom, geom.colNumbers[c]!, geom.colOps[c]!, t),
    ),
  ];
  const solved = (mask: number): boolean => {
    for (const lookup of lookups) {
      let idx = 0;
      for (let i = 0; i < lookup.bits.length; i++) {
        idx |= ((mask >> lookup.bits[i]!) & 1) << i;
      }
      if (!lookup.match[idx]) return false;
    }
    return true;
  };
  const base = maskFromCells(grid.cells, geom);
  if (solved(base)) return { dist: 0, firstCell: -1 };
  const usable = geom.usableOps;
  const maxDepthCapped = Math.min(maxDepth, usable.length);
  let frontier: number[] = [base];
  const visited = new Set<number>([base]);
  const firstOf = new Map<number, number>();
  for (let depth = 1; depth <= maxDepthCapped; depth++) {
    const next: number[] = [];
    for (const mask of frontier) {
      const previousFirst = depth === 1 ? 0 : firstOf.get(mask)!;
      for (const j of usable) {
        const nm = mask ^ (1 << j);
        if (visited.has(nm)) continue;
        const firstCell = depth === 1 ? geom.opCells[j]! : previousFirst;
        if (solved(nm)) return { dist: depth, firstCell };
        visited.add(nm);
        firstOf.set(nm, firstCell);
        next.push(nm);
      }
    }
    if (next.length === 0) break;
    frontier = next;
  }
  return null;
}

let analyzeCachedKey = "";
let analyzeCached: KirikSolution | null = null;

/** Kalan tıklamayla çözüm var mı + ilk çevrilecek hücre (tek girişlik önbellek). */
function analyzeState(
  state: Pick<KirikState, "phase" | "cols" | "cells" | "rowTargets" | "colTargets" | "clicks" | "clickLimit">,
): KirikSolution | null {
  if (state.phase !== "playing") return null;
  const remaining = state.clickLimit - state.clicks;
  if (remaining <= 0) return null;
  const key = `${state.cols}|${state.cells.map((c) => (c.kind === "number" ? c.value : c.op === "add" ? "+" : "-")).join("")}|${state.rowTargets.join(",")}|${state.colTargets.join(",")}|${remaining}`;
  if (key === analyzeCachedKey) return analyzeCached;
  const result = solveGrid(state, remaining);
  analyzeCachedKey = key;
  analyzeCached = result;
  return result;
}

function tryGenerate(
  rule: KirikRule,
  rng: Rng,
  minPar: number,
): Omit<KirikState, "tier" | "levelNo"> | null {
  const size = rule.size;
  const geom = geomFor(size);
  const cells: ZincirCell[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if ((r + c) % 2 === 0) {
        cells.push({ kind: "number", value: randInt(rng, 1, rule.maxValue) });
      } else {
        cells.push({ kind: "operator", op: rng.next() < 0.5 ? "sub" : "add" });
      }
    }
  }
  const subs = geom.usableOps.filter((j) => cellOp(cells[geom.opCells[j]!]!) === "sub").length;
  const adds = geom.usableOps.length - subs;
  if (subs < 1 || adds < 1) return null;

  // Çözülü ızgaradan hedefler.
  const { rowResults: rowTargets, colResults: colTargets } = kirikChainResults(cells, size);
  if (rowTargets.some((t) => t <= 0) || colTargets.some((t) => t <= 0)) return null;

  // Kırık işaretler: rastgele `broken` kullanılabilir işareti çevir.
  const scrambled = cells.map((c) => ({ ...c })) as ZincirCell[];
  for (const j of shuffle(rng, geom.usableOps).slice(0, rule.broken)) {
    const idx = geom.opCells[j]!;
    scrambled[idx] = { kind: "operator", op: flipOp(cellOp(scrambled[idx]!)) };
  }
  // Hedef uçları: oyun başına tek yön (K26 — tüm satırlar aynı yanda, tüm sütunlar aynı uçta).
  const rowSideValue: "left" | "right" = rng.next() < 0.5 ? "left" : "right";
  const colSideValue: "top" | "bottom" = rng.next() < 0.5 ? "top" : "bottom";
  const provisional: Omit<KirikState, "tier" | "levelNo"> = {
    mode: "kirik-tas",
    phase: "playing",
    cols: size,
    rows: size,
    cells: scrambled,
    rowTargets,
    colTargets,
    rowSide: Array.from({ length: size }, () => rowSideValue),
    colSide: Array.from({ length: size }, () => colSideValue),
    clicks: 0,
    par: 0,
    clickLimit: 0,
    score: 0,
    lastGain: 0,
    stars: 0,
    hintOp: null,
    hintUsedThisStep: false,
    wrongFlash: 0,
    history: [],
  };
  // Tersine çevirme her zaman çözer → BFS `broken` derinliğinde kesin minimumu bulur.
  const solution = solveGrid(provisional, rule.broken);
  if (!solution || solution.dist < minPar) return null;
  return {
    ...provisional,
    par: solution.dist,
    clickLimit: solution.dist + rule.clickMargin,
  };
}

/** Güvenli deterministik tahta (üretim döngüsü tükenirse; pratikte kullanılmaz). */
function fallbackKirik(rule: KirikRule): Omit<KirikState, "tier" | "levelNo"> {
  const size = rule.size;
  const geom = geomFor(size);
  const cells: ZincirCell[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if ((r + c) % 2 === 0) {
        cells.push({ kind: "number", value: ((r * 2 + c) % rule.maxValue) + 1 });
      } else {
        cells.push({ kind: "operator", op: "add" });
      }
    }
  }
  const { rowResults: rowTargets, colResults: colTargets } = kirikChainResults(cells, size);
  const idx = geom.opCells[geom.usableOps[0]!]!;
  cells[idx] = { kind: "operator", op: "sub" };
  const provisional: Omit<KirikState, "tier" | "levelNo"> = {
    mode: "kirik-tas",
    phase: "playing",
    cols: size,
    rows: size,
    cells,
    rowTargets,
    colTargets,
    rowSide: Array.from({ length: size }, () => (size % 2 === 0 ? "left" : "right") as "left" | "right"),
    colSide: Array.from({ length: size }, () => (size % 2 === 0 ? "top" : "bottom") as "top" | "bottom"),
    clicks: 0,
    par: 1,
    clickLimit: 1 + rule.clickMargin,
    score: 0,
    lastGain: 0,
    stars: 0,
    hintOp: null,
    hintUsedThisStep: false,
    wrongFlash: 0,
    history: [],
  };
  const solution = solveGrid(provisional, rule.broken);
  const par = solution && solution.dist >= 1 ? solution.dist : 1;
  return { ...provisional, par, clickLimit: par + rule.clickMargin };
}

export function createKirik(tier: TasTier, levelNo: number, rng: Rng): KirikState {
  const rule = KIRIK_RULES[tier];
  for (let attempt = 0; attempt < 400; attempt++) {
    const found = tryGenerate(rule, rng, attempt < 300 ? rule.minPar : 1);
    if (found) return { ...found, tier, levelNo };
  }
  return { ...fallbackKirik(rule), tier, levelNo };
}

function isUsableOpCell(geom: KirikGeom, cellIndex: number): boolean {
  const j = geom.opCells.indexOf(cellIndex);
  return j >= 0 && (geom.opRow[j]! >= 0 || geom.opCol[j]! >= 0);
}

export function flipKirik(state: KirikState, index: number): KirikState {
  if (state.phase !== "playing") return state;
  if (!Number.isInteger(index) || index < 0 || index >= state.cells.length) return state;
  const cell = state.cells[index]!;
  if (cell.kind !== "operator") return state;
  const geom = geomFor(state.cols);
  if (!isUsableOpCell(geom, index)) return state; // ölü köşe taşı — dokunuş yok sayılır
  if (state.clicks >= state.clickLimit) return state;
  const cells = state.cells.map((c) => ({ ...c })) as ZincirCell[];
  cells[index] = { kind: "operator", op: flipOp(cell.op) };
  const clicks = state.clicks + 1;
  const score = state.score + MERGE_GAIN;
  const base: KirikState = {
    ...state,
    cells,
    clicks,
    score,
    lastGain: MERGE_GAIN,
    history: [...state.history, state.cells.map((c) => ({ ...c })) as ZincirCell[]],
    hintOp: null,
    hintUsedThisStep: false,
    wrongFlash: 0,
  };
  if (isSolved(base)) {
    const bonus = clickBonus(clicks, state.clickLimit);
    return {
      ...base,
      phase: "victory",
      score: score + bonus,
      lastGain: MERGE_GAIN + bonus,
      stars: starsForClicks(clicks, state.par),
    };
  }
  if (clicks >= state.clickLimit) return { ...base, phase: "gameover" };
  return base;
}

export function undoKirik(state: KirikState): KirikState {
  if (state.phase !== "playing") return state;
  if (state.history.length === 0 || state.clicks >= state.clickLimit) return state;
  const prev = state.history[state.history.length - 1]!;
  const cells = prev.map((c) => ({ ...c })) as ZincirCell[];
  const clicks = state.clicks + 1;
  const base: KirikState = {
    ...state,
    cells,
    clicks,
    history: state.history.slice(0, -1),
    hintOp: null,
    hintUsedThisStep: false,
  };
  if (isSolved(base)) {
    return { ...base, phase: "victory", stars: starsForClicks(clicks, state.par) };
  }
  if (clicks >= state.clickLimit) return { ...base, phase: "gameover" };
  return base;
}

/** Kalan tıklamalarla çözüme ulaşılabilir mi? (K22/K25 çıkmaz tespiti) */
export function kirikCanFinish(state: KirikState): boolean {
  return analyzeState(state) !== null;
}

/** Çözüm yolundaki ilk çevrilecek operatör hücresi; bütçe yetmiyorsa null. */
export function kirikHintOp(state: KirikState): number | null {
  const analysis = analyzeState(state);
  if (!analysis || analysis.dist <= 0) return null;
  return analysis.firstCell;
}

export function applyKirikHint(state: KirikState, op: number): KirikState {
  return { ...state, hintOp: op, hintUsedThisStep: true };
}

export function clearKirikHint(state: KirikState): KirikState {
  if (state.hintOp === null) return state;
  return { ...state, hintOp: null };
}

export function toKirikSnapshot(state: KirikState): KirikSnapshot {
  const geom = geomFor(state.cols);
  const { rowResults, colResults } = kirikChainResults(state.cells, state.cols);
  const analysis = analyzeState(state);
  const hintOp = analysis && analysis.dist > 0 ? analysis.firstCell : null;
  return {
    mode: "kirik-tas",
    tier: state.tier,
    levelNo: state.levelNo,
    phase: state.phase,
    cols: state.cols,
    rows: state.rows,
    cells: state.cells.map((c) => ({ ...c })),
    rowTargets: [...state.rowTargets],
    colTargets: [...state.colTargets],
    rowResults,
    colResults,
    rowSide: [...state.rowSide],
    colSide: [...state.colSide],
    deadCells: [...geom.deadCells],
    clicks: state.clicks,
    clickLimit: state.clickLimit,
    canUndo:
      state.phase === "playing" &&
      state.history.length > 0 &&
      state.clicks < state.clickLimit,
    score: state.score,
    lastGain: state.lastGain,
    stars: state.stars,
    wrongFlash: state.wrongFlash,
    hintOp: state.hintOp,
    hintAvailable:
      state.phase === "playing" &&
      !state.hintUsedThisStep &&
      state.clicks < state.clickLimit &&
      hintOp !== null,
    deadEnd: state.phase === "playing" && analysis === null,
    hintUsedThisStep: state.hintUsedThisStep,
    showTutorial: false,
  };
}

export type { TasOperator };
