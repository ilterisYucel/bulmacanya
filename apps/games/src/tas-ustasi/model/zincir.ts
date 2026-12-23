/**
 * zincir — İşlem Zinciri: Matris Labirenti (SPEC K21/K22, SAF).
 *
 * Sabit 5×5 dama matrisi (13 sayı + 12 operatör). Oyuncu bir sayıyla başlar,
 * komşu operatör ve komşu sayıyla ilerler; akümülatör HEDEF'e eşitlenince zafer.
 * Kademe = YÖN PROFİLİ (matris boyutu değil):
 *   Kolay: 0 dönüş (tek hat) · Orta: en fazla 1 dönüş (tek hat + çapraz) ·
 *   Zor: serbest (matris, 2+ dönüşlü tanık rota).
 * Geçilen hücre tekrar kullanılamaz; her dokunuş 1 tık; geri alma 1 tık;
 * bütçe par + 3; yıldız par→3, par+1→2, par+2+→1.
 * Üretim hedeften geriye, kademenin dönüş profiline uygun tanık rota ile.
 */
import { pickIndex, Rng, randInt, shuffle } from "./rng";
import { clickBonus, MERGE_GAIN, starsForClicks } from "./scoring";
import { ZINCIR_RULES } from "./tiers";
import type {
  TasOperator,
  TasPhase,
  TasTier,
  ZincirCell,
  ZincirSnapshot,
} from "./types";

/** İşlem: `+` toplam · `−` işaretli çıkarma (K23 — tıklama sırası sonucu belirler). */
export function applyOp(a: number, b: number, op: TasOperator): number {
  return op === "add" ? a + b : a - b;
}

export interface ZincirState {
  mode: "zincir";
  tier: TasTier;
  levelNo: number;
  phase: TasPhase;
  cols: number;
  rows: number;
  cells: ZincirCell[];
  target: number;
  path: number[];
  accumulator: number | null;
  clicks: number;
  par: number;
  clickLimit: number;
  score: number;
  lastGain: number;
  stars: number;
  hintPath: number[] | null;
  hintUsedThisStep: boolean;
  wrongFlash: number;
  history: { path: number[]; accumulator: number | null }[];
}

const MAX_ACC = 40;

function neighbors(index: number, size: number): number[] {
  const r = Math.floor(index / size);
  const c = index % size;
  const out: number[] = [];
  if (r > 0) out.push(index - size);
  if (r < size - 1) out.push(index + size);
  if (c > 0) out.push(index - 1);
  if (c < size - 1) out.push(index + 1);
  return out;
}

/** Rastgele basit tanık yol (sayı-paritesinden başlar; dönüşler serbest — K24). */
function randomWitnessPath(size: number, length: number, rng: Rng): number[] | null {
  const evenCells: number[] = [];
  for (let i = 0; i < size * size; i++) {
    const r = Math.floor(i / size);
    const c = i % size;
    if ((r + c) % 2 === 0) evenCells.push(i);
  }
  for (let attempt = 0; attempt < 2500; attempt++) {
    let current = evenCells[pickIndex(rng, evenCells.length)]!;
    const path = [current];
    const visited = new Set<number>([current]);
    while (path.length < length) {
      const options = neighbors(current, size).filter((n) => !visited.has(n));
      if (options.length === 0) break;
      current = options[pickIndex(rng, options.length)]!;
      path.push(current);
      visited.add(current);
    }
    if (path.length === length) return path;
  }
  return null;
}

interface GeneratedMaze {
  cols: number;
  rows: number;
  cells: ZincirCell[];
  target: number;
}

function generateMaze(tier: TasTier, rng: Rng): GeneratedMaze {
  const rule = ZINCIR_RULES[tier];
  const size = rule.size;
  const pathLength = rule.pathNumbers * 2 - 1;
  for (let attempt = 0; attempt < 500; attempt++) {
    const witness = randomWitnessPath(size, pathLength, rng);
    if (!witness) continue;
    const opCount = rule.pathNumbers - 1;
    const ops: TasOperator[] = shuffle(
      rng,
      Array.from({ length: opCount }, (_, i) =>
        i < rule.witnessSubs ? ("sub" as const) : ("add" as const),
      ),
    );
    const target = randInt(rng, rule.minTarget, rule.maxTarget);
    const values = new Array<number>(rule.pathNumbers).fill(0);
    let acc = target;
    let ok = true;
    for (let i = opCount - 1; i >= 0; i--) {
      const op = ops[i]!;
      if (op === "add") {
        if (acc < 2) {
          ok = false;
          break;
        }
        // Geriye kurulumda büyük toplama değerleri seç ki başlangıç ≤ maxValue kalsın.
        const upper = Math.min(rule.maxValue, acc - 1);
        const lower = Math.max(1, upper - 2);
        const v = randInt(rng, lower, upper);
        acc = acc - v;
        values[i + 1] = v;
      } else {
        const room = MAX_ACC - acc;
        if (room < 1) {
          ok = false;
          break;
        }
        // Çıkarma geriye kurulumda sonucu büyütür → küçük değer seç.
        const v = randInt(rng, 1, Math.min(rule.maxValue, room, 3));
        acc = acc + v;
        values[i + 1] = v;
      }
    }
    if (!ok || acc < 1 || acc > rule.maxValue) continue;
    values[0] = acc;

    const cells: ZincirCell[] = [];
    for (let i = 0; i < size * size; i++) {
      const r = Math.floor(i / size);
      const c = i % size;
      if ((r + c) % 2 === 0) {
        cells.push({ kind: "number", value: randInt(rng, 1, rule.maxValue) });
      } else {
        cells.push({
          kind: "operator",
          op: rng.next() < 0.65 ? "add" : "sub",
        });
      }
    }
    for (let pos = 0; pos < witness.length; pos++) {
      const idx = witness[pos]!;
      if (pos % 2 === 0) {
        cells[idx] = { kind: "number", value: values[pos / 2]! };
      } else {
        cells[idx] = { kind: "operator", op: ops[(pos - 1) / 2]! };
      }
    }
    return { cols: size, rows: size, cells, target };
  }
  throw new Error("zincir: matris üretilemedi");
}

// --- solver (iterative deepening, yön/dönüş kısıtlı + budama) ---

interface SolveContext {
  size: number;
  cells: readonly ZincirCell[];
  target: number;
  maxNumber: number;
}

function solveWithDepth(
  ctx: SolveContext,
  startPos: number | null,
  startAcc: number | null,
  startMask: number,
  maxTaps: number,
): number[] | null {
  const failed = new Set<string>();

  const dfs = (
    pos: number | null,
    acc: number | null,
    mask: number,
    remaining: number,
  ): number[] | null => {
    if (remaining <= 0) return null;
    const key = `${pos ?? -1}|${acc ?? -1}|${mask}|${remaining}`;
    if (failed.has(key)) return null;

    const nextPositions = (() => {
      if (pos === null) {
        const out: number[] = [];
        for (let i = 0; i < ctx.cells.length; i++) {
          if (ctx.cells[i]!.kind === "number") out.push(i);
        }
        return out;
      }
      const lastCell = ctx.cells[pos]!;
      const wantKind = lastCell.kind === "number" ? "operator" : "number";
      return neighbors(pos, ctx.size).filter(
        (n) => (mask & (1 << n)) === 0 && ctx.cells[n]!.kind === wantKind,
      );
    })();

    for (const next of nextPositions) {
      const cell = ctx.cells[next]!;
      const nextMask = mask | (1 << next);
      if (cell.kind === "number") {
        const lastOp =
          pos !== null && ctx.cells[pos]!.kind === "operator"
            ? (ctx.cells[pos] as { kind: "operator"; op: TasOperator }).op
            : null;
        const nextAcc = acc === null ? cell.value : lastOp ? applyOp(acc, cell.value, lastOp) : acc;
        if (nextAcc === ctx.target) return [next];
        if (remaining > 1) {
          // Budama: kalan çiftlerle hedefe ulaşılamayacak kadar küçükse bırak.
          const left = remaining - 1;
          if (
            nextAcc < ctx.target &&
            nextAcc + Math.floor(left / 2) * ctx.maxNumber < ctx.target
          ) {
            continue;
          }
          const sub = dfs(next, nextAcc, nextMask, left);
          if (sub) return [next, ...sub];
        }
      } else if (remaining > 1) {
        const sub = dfs(next, acc, nextMask, remaining - 1);
        if (sub) return [next, ...sub];
      }
    }
    failed.add(key);
    return null;
  };

  for (let depth = 1; depth <= maxTaps; depth++) {
    const res = dfs(startPos, startAcc, startMask, depth);
    if (res) return res;
  }
  return null;
}

function pathMask(path: readonly number[]): number {
  let mask = 0;
  for (const idx of path) mask |= 1 << idx;
  return mask;
}

const mazeCache = new Map<string, number[] | null>();

/** Mevcut durumdan hedefe götüren en kısa dokunuş dizisi (kademe dönüş sınırına uyar). */
export function solveMaze(
  cells: readonly ZincirCell[],
  size: number,
  target: number,
  path: readonly number[],
  accumulator: number | null,
  maxTaps: number,
): number[] | null {
  if (maxTaps <= 0) return null;
  const pos = path.length > 0 ? path[path.length - 1]! : null;
  const mask = pathMask(path);
  const key = `${cells.map((c) => (c.kind === "number" ? c.value : c.op)).join(",")}|${target}|${size}|${path.join(",")}|${accumulator ?? "x"}|${maxTaps}`;
  const cached = mazeCache.get(key);
  if (cached !== undefined) return cached ? [...cached] : null;
  let maxNumber = 1;
  for (const cell of cells) {
    if (cell.kind === "number") maxNumber = Math.max(maxNumber, cell.value);
  }
  const result = solveWithDepth(
    { size, cells, target, maxNumber },
    pos,
    accumulator,
    mask,
    maxTaps,
  );
  if (mazeCache.size > 1200) mazeCache.clear();
  mazeCache.set(key, result ? [...result] : null);
  return result;
}

export function createZincir(
  tier: TasTier,
  levelNo: number,
  rng: Rng,
): ZincirState {
  const rule = ZINCIR_RULES[tier];
  for (let attempt = 0; attempt < 40; attempt++) {
    const maze = generateMaze(tier, rng);
    const solution = solveMaze(maze.cells, maze.cols, maze.target, [], null, 16);
    if (!solution) continue;
    const par = solution.length;
    return {
      mode: "zincir",
      tier,
      levelNo,
      phase: "playing",
      cols: maze.cols,
      rows: maze.rows,
      cells: maze.cells,
      target: maze.target,
      path: [],
      accumulator: null,
      clicks: 0,
      par,
      clickLimit: par + rule.clickMargin,
      score: 0,
      lastGain: 0,
      stars: 0,
      hintPath: null,
      hintUsedThisStep: false,
      wrongFlash: 0,
      history: [],
    };
  }
  throw new Error("zincir: çözülebilir matris üretilemedi");
}

function finalize(
  state: ZincirState,
  next: Partial<ZincirState>,
  clicks: number,
): ZincirState {
  const bonus = clickBonus(clicks, state.clickLimit);
  return {
    ...state,
    ...next,
    phase: "victory",
    clicks,
    score: (next.score ?? state.score) + bonus,
    lastGain: (next.lastGain ?? 0) + bonus,
    stars: starsForClicks(clicks, state.par),
    hintPath: null,
    hintUsedThisStep: false,
  };
}

export function selectZincir(state: ZincirState, index: number): ZincirState {
  if (state.phase !== "playing") return state;
  if (!Number.isInteger(index) || index < 0 || index >= state.cells.length) {
    return state;
  }
  const cell = state.cells[index]!;
  const clicks = state.clicks + 1;
  if (clicks > state.clickLimit) return state;

  if (state.path.length === 0) {
    if (cell.kind !== "number") return state;
    const accumulator = cell.value;
    const nextState: ZincirState = {
      ...state,
      path: [index],
      accumulator,
      clicks,
      hintPath: null,
      hintUsedThisStep: false,
      history: [...state.history, { path: [], accumulator: null }],
    };
    if (accumulator === state.target) {
      return finalize(nextState, {}, clicks);
    }
    if (clicks >= state.clickLimit) return { ...nextState, phase: "gameover" };
    return nextState;
  }

  const last = state.path[state.path.length - 1]!;
  if (state.path.includes(index)) return state;
  if (!neighbors(last, state.cols).includes(index)) return state;
  const lastCell = state.cells[last]!;
  if (lastCell.kind === "number" && cell.kind !== "operator") return state;
  if (lastCell.kind === "operator" && cell.kind !== "number") return state;

  const base: ZincirState = {
    ...state,
    path: [...state.path, index],
    clicks,
    hintPath: null,
    hintUsedThisStep: false,
    history: [
      ...state.history,
      { path: [...state.path], accumulator: state.accumulator },
    ],
  };

  if (cell.kind === "operator") {
    if (clicks >= state.clickLimit) return { ...base, phase: "gameover" };
    return base;
  }

  const op = (lastCell as { kind: "operator"; op: TasOperator }).op;
  const nextAcc = applyOp(state.accumulator ?? 0, cell.value, op);
  const score = state.score + MERGE_GAIN;
  const withAcc: ZincirState = {
    ...base,
    accumulator: nextAcc,
    score,
    lastGain: MERGE_GAIN,
  };
  if (nextAcc === state.target) {
    return finalize(withAcc, { accumulator: nextAcc, score }, clicks);
  }
  if (clicks >= state.clickLimit) return { ...withAcc, phase: "gameover" };
  return withAcc;
}

/** Son dokunuşu geri al — 1 tık yakar (K21/K22). */
export function undoZincir(state: ZincirState): ZincirState {
  if (state.phase !== "playing") return state;
  if (state.history.length === 0 || state.clicks >= state.clickLimit) return state;
  const prev = state.history[state.history.length - 1]!;
  const clicks = state.clicks + 1;
  const base: ZincirState = {
    ...state,
    path: [...prev.path],
    accumulator: prev.accumulator,
    history: state.history.slice(0, -1),
    clicks,
    hintPath: null,
    hintUsedThisStep: false,
  };
  if (clicks >= state.clickLimit) return { ...base, phase: "gameover" };
  return base;
}

export function zincirHintPath(state: ZincirState): number[] | null {
  if (state.phase !== "playing") return null;
  const remaining = state.clickLimit - state.clicks;
  if (remaining <= 0) return null;
  return solveMaze(
    state.cells,
    state.cols,
    state.target,
    state.path,
    state.accumulator,
    Math.min(remaining, 16),
  );
}

export function applyZincirHint(
  state: ZincirState,
  hintPath: number[],
): ZincirState {
  return { ...state, hintPath: [...hintPath], hintUsedThisStep: true };
}

export function clearZincirHint(state: ZincirState): ZincirState {
  if (state.hintPath === null) return state;
  return { ...state, hintPath: null };
}

export function toZincirSnapshot(state: ZincirState): ZincirSnapshot {
  const hint = zincirHintPath(state);
  const deadEnd = state.phase === "playing" && hint === null;
  return {
    mode: "zincir",
    tier: state.tier,
    levelNo: state.levelNo,
    phase: state.phase,
    cols: state.cols,
    rows: state.rows,
    cells: state.cells.map((cell) =>
      cell.kind === "number" ? { ...cell } : { ...cell },
    ),
    target: state.target,
    accumulator: state.accumulator,
    path: [...state.path],
    hintPath: state.hintPath ? [...state.hintPath] : null,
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
    deadEnd,
    hintAvailable:
      state.phase === "playing" &&
      !state.hintUsedThisStep &&
      state.clicks < state.clickLimit &&
      hint !== null,
    hintUsedThisStep: state.hintUsedThisStep,
    showTutorial: false,
  };
}
