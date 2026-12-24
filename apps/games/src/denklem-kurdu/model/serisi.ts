/**
 * serisi — İşlem Serisi (sonuç merdiveni) + Günlük Denklem motoru (SPEC UC-3/UC-4 + K14, SAF).
 *
 * İşlem Serisi: `start` + `steps[]` + `ops[]` satır başına tek işaret; soldan
 * sağa adım adım (öncelik etkisiz). Günlük Denklem: tek ifade, **matematik
 * önceliği** (× ÷ önce) + Zor'da sabit parantez şekli (`(a ± b) × c ± d`).
 * İşaret çevrimi `+ → − → × → ÷ → +`; geçersiz ÷ (tam bölünmeyen) otomatik
 * atlanır (yine 1 tık). `par` = BFS ile kesin en az dokunuş (durum uzayı 4^k ≤
 * 1024). Her dokunuş 1 tık, geri alma 1 tık; bütçe par + pay; kalan tıkla çözüm
 * yoksa `deadEnd`.
 */
import { OP_CYCLE, applyOp, evalExpr, evalParen, isMulDiv } from "./expr";
import { pickIndex, randInt, shuffle } from "./rng";
import { clickBonus, MERGE_GAIN, starsForClicks } from "./scoring";
import { GUNLUK_RULES, SERISI_RULES, type SerisiRule } from "./tiers";
import type {
  KurduOp,
  KurduPhase,
  KurduTier,
  SerisiSnapshot,
} from "./types";

export interface SerisiState {
  mode: "islem-serisi" | "gunluk";
  tier: KurduTier;
  levelNo: number;
  phase: KurduPhase;
  start: number;
  steps: number[];
  ops: KurduOp[];
  /** Sabit parantez şekli (yalnız Günlük Zor): ilk iki terim tek parça. */
  paren: boolean;
  target: number;
  clicks: number;
  par: number;
  clickLimit: number;
  score: number;
  lastGain: number;
  stars: number;
  hintOp: number | null;
  hintUsedThisStep: boolean;
  /** Son dokunuşta geçersiz ÷ atlandı. */
  skippedDiv: boolean;
  history: KurduOp[][];
  dailyHour: number | null;
  dailyDate: string | null;
  dailyHourLimit: number;
}

/** Merdiven: satır başına tek işaret, adım adım ara sonuçlar (geçersiz bölmede null). */
export function evalSerisi(
  start: number,
  steps: readonly number[],
  ops: readonly KurduOp[],
): (number | null)[] {
  const out: (number | null)[] = [];
  let acc: number | null = start;
  for (let i = 0; i < steps.length; i++) {
    acc = acc === null ? null : applyOp(acc, steps[i]!, ops[i]!);
    out.push(acc);
  }
  return out;
}

/** Merdivenin son sonucu (geçersizse null). */
export function evalFinal(
  start: number,
  steps: readonly number[],
  ops: readonly KurduOp[],
): number | null {
  const results = evalSerisi(start, steps, ops);
  return results.length > 0 ? results[results.length - 1]! : start;
}

/** Günlük: tek ifade, matematik önceliği (+ sabit parantez). */
export function evalGunluk(
  start: number,
  steps: readonly number[],
  ops: readonly KurduOp[],
  paren: boolean,
): number | null {
  return evalParen([start, ...steps], ops, paren);
}

type Grid = Pick<SerisiState, "mode" | "tier" | "start" | "steps" | "paren" | "target">;

/** Kademe/moda göre işaret çevrimi havuzu (K14). */
function poolFor(state: Pick<SerisiState, "mode" | "tier">): readonly KurduOp[] {
  return state.mode === "gunluk"
    ? GUNLUK_RULES[state.tier].opPool
    : SERISI_RULES[state.tier].opPool;
}

function evalOps(grid: Grid, ops: readonly KurduOp[]): number | null {
  if (grid.mode === "gunluk") return evalGunluk(grid.start, grid.steps, ops, grid.paren);
  return evalFinal(grid.start, grid.steps, ops);
}

function encode(ops: readonly KurduOp[]): number {
  let code = 0;
  for (let i = 0; i < ops.length; i++) code += OP_CYCLE.indexOf(ops[i]!) * 4 ** i;
  return code;
}

interface Tapped {
  ops: KurduOp[];
  skipped: boolean;
}

/** Bir dokunuş: havuzdaki sıradaki seçilebilir işaret; geçersiz ÷ atlanır (K14). */
function tapOp(grid: Grid, ops: readonly KurduOp[], index: number): Tapped {
  const pool = poolFor(grid);
  const startIdx = pool.indexOf(ops[index]!);
  for (let k = 1; k <= pool.length; k++) {
    const candidate = pool[(startIdx + k) % pool.length]!;
    let allowed = true;
    if (candidate === "/") {
      const probe = [...ops];
      probe[index] = "/";
      allowed = evalOps(grid, probe) !== null;
    }
    if (!allowed) continue;
    const next = [...ops];
    next[index] = candidate;
    return { ops: next, skipped: k > 1 };
  }
  return { ops: [...ops], skipped: false };
}

interface SerisiSolution {
  dist: number;
  hintOp: number;
}

/** Mevcut işaretlerden `maxDepth` dokunuş içindeki en kısa çözüm (BFS, 4^k). */
function bfsSolve(
  grid: Grid,
  startOps: readonly KurduOp[],
  maxDepth: number,
): SerisiSolution | null {
  if (evalOps(grid, startOps) === grid.target) return { dist: 0, hintOp: -1 };
  if (maxDepth <= 0) return null;
  const k = startOps.length;
  const visited = new Set<number>([encode(startOps)]);
  let frontier: { ops: KurduOp[]; first: number }[] = [{ ops: [...startOps], first: -1 }];
  for (let depth = 1; depth <= maxDepth; depth++) {
    const next: { ops: KurduOp[]; first: number }[] = [];
    for (const node of frontier) {
      for (let i = 0; i < k; i++) {
        const tapped = tapOp(grid, node.ops, i);
        if (tapped.ops[i] === node.ops[i]) continue;
        const code = encode(tapped.ops);
        if (visited.has(code)) continue;
        const first = depth === 1 ? i : node.first;
        if (evalOps(grid, tapped.ops) === grid.target) return { dist: depth, hintOp: first };
        visited.add(code);
        next.push({ ops: tapped.ops, first });
      }
    }
    if (next.length === 0) break;
    frontier = next;
  }
  return null;
}

interface BuiltSerisi {
  start: number;
  steps: number[];
  ops: KurduOp[];
  paren: boolean;
  target: number;
}

/** İşlem Serisi: merdiven tersine kurulum (satır başına tek işaret). */
function tryLadder(rule: SerisiRule, rng: () => number): BuiltSerisi | null {
  const k = rule.opCount;
  for (let attempt = 0; attempt < 500; attempt++) {
    const ops: KurduOp[] = Array.from(
      { length: k },
      () => rule.opPool[pickIndex(rng, rule.opPool.length)]!,
    );
    if (rule.requireMul && !ops.some(isMulDiv)) continue;
    if (rule.requireDiv && !ops.includes("/")) continue;
    const steps = Array.from({ length: k }, () => randInt(rng, 1, rule.maxValue));
    const target = randInt(rng, rule.minTarget, rule.maxTarget);
    let acc = target;
    let ok = true;
    for (let i = k - 1; i >= 0; i--) {
      const step = steps[i]!;
      const op = ops[i]!;
      if (op === "+") acc -= step;
      else if (op === "-") acc += step;
      else if (op === "*") {
        if (acc % step !== 0) {
          ok = false;
          break;
        }
        acc /= step;
      } else {
        acc *= step;
      }
    }
    if (!ok || acc < 1 || acc > rule.maxValue) continue;
    return { start: acc, steps, ops, paren: false, target };
  }
  return null;
}

/** Havuzdan k uzunlukta tüm işaret desenleri (sıralı çarpım). */
function allPatterns(pool: readonly KurduOp[], k: number): KurduOp[][] {
  let out: KurduOp[][] = [[]];
  for (let i = 0; i < k; i++) {
    const next: KurduOp[][] = [];
    for (const prefix of out) for (const op of pool) next.push([...prefix, op]);
    out = next;
  }
  return out;
}

/** Standart öncelikli desenler: son işaret +/− (geriye çözüm için), kısıtlar havuzdan. */
function standardPatterns(pool: readonly KurduOp[], k: number, rule: SerisiRule): KurduOp[][] {
  return allPatterns(pool, k).filter((ops) => {
    const last = ops[k - 1]!;
    if (last !== "+" && last !== "-") return false;
    if (rule.requireMul && !ops.some(isMulDiv)) return false;
    if (rule.requireDiv && !ops.includes("/")) return false;
    return true;
  });
}

/** Parantez şekli desenleri: `(t0 o0 t1) o1 t2 … o_{k-1} t_{k-1}`, o0 ±, o1 ×/÷, son ±. */
function parenPatterns(pool: readonly KurduOp[], k: number): KurduOp[][] {
  const middles = allPatterns(pool, k - 3);
  const out: KurduOp[][] = [];
  for (const o0 of ["+", "-"] as const) {
    for (const o1 of ["*", "/"] as const) {
      if (!pool.includes(o1)) continue;
      for (const middle of middles) {
        for (const last of ["+", "-"] as const) {
          out.push([o0, o1, ...middle, last]);
        }
      }
    }
  }
  return out;
}

/** Sabit işaret deseni için terimleri (ve hedefi) üretir. */
function termsForPattern(
  ops: KurduOp[],
  max: number,
  target: number,
  paren: boolean,
  rng: () => number,
): BuiltSerisi | null {
  const k = ops.length;
  const lastOp = ops[k - 1]!;
  if (paren) {
    const t0 = randInt(rng, 1, max);
    const t1 = randInt(rng, 1, max);
    const inner = applyOp(t0, t1, ops[0]!);
    if (inner === null) return null;
    const middleTerms = Array.from({ length: k - 2 }, () => randInt(rng, 1, max));
    const prefixValue = evalExpr([inner, ...middleTerms], ops.slice(1, k - 1));
    if (prefixValue === null) return null;
    const lastTerm = lastOp === "+" ? target - prefixValue : prefixValue - target;
    if (lastTerm < 1 || lastTerm > max) return null;
    const terms = [t0, t1, ...middleTerms, lastTerm];
    if (evalParen(terms, ops, true) !== target) return null;
    return { start: t0, steps: terms.slice(1), ops, paren: true, target };
  }
  const prefixTerms = Array.from({ length: k }, () => randInt(rng, 1, max));
  const prefixValue = evalExpr(prefixTerms, ops.slice(0, k - 1));
  if (prefixValue === null) return null;
  const lastTerm = lastOp === "+" ? target - prefixValue : prefixValue - target;
  if (lastTerm < 1 || lastTerm > max) return null;
  const terms = [...prefixTerms, lastTerm];
  if (evalExpr(terms, ops) !== target) return null;
  return { start: terms[0]!, steps: terms.slice(1), ops, paren: false, target };
}

/**
 * Günlük Denklem: öncelikli tek ifade (+ Orta/Zor'da sabit parantez şekli).
 * K16: işaret deseni havuzdan **eşit** seçilir ve sabit tutulur; yalnız hedef
 * ve terimler yeniden örneklenir → sembol kombinasyonları dengeli dağılır.
 */
function tryGunluk(rule: SerisiRule, rng: () => number): BuiltSerisi | null {
  const k = rule.opCount;
  const targetCount = rule.maxTarget - rule.minTarget + 1;
  for (let round = 0; round < 80; round++) {
    const useParen = k >= 3 && rule.parenChance > 0 && rng() < rule.parenChance;
    const candidates = useParen
      ? parenPatterns(rule.opPool, k)
      : standardPatterns(rule.opPool, k, rule);
    if (candidates.length === 0) continue;
    const ops = candidates[pickIndex(rng, candidates.length)]!;
    // Desen sabit: tüm hedefler karışık sırada denenir → desenler eşit dağılır.
    const targets = shuffle(
      rng,
      Array.from({ length: targetCount }, (_, i) => rule.minTarget + i),
    );
    for (const target of targets) {
      for (let attempt = 0; attempt < 40; attempt++) {
        const built = termsForPattern(ops, rule.maxValue, target, useParen, rng);
        if (built) return built;
      }
    }
  }
  return null;
}

/** Tüm havuz kombinasyonları arasında hedefi tutan çözüm sayısı (K16: benzersizlik). */
function solvedCount(grid: Grid): number {
  const pool = poolFor(grid);
  const k = grid.steps.length;
  let count = 0;
  const total = pool.length ** k;
  for (let code = 0; code < total; code++) {
    let rest = code;
    const ops: KurduOp[] = [];
    for (let i = 0; i < k; i++) {
      ops.push(pool[rest % pool.length]!);
      rest = Math.floor(rest / pool.length);
    }
    if (evalOps(grid, ops) === grid.target) count += 1;
  }
  return count;
}

export interface SerisiDailyInfo {
  hour: number;
  date: string;
  hourLimit: number;
  /** Kolay: bu yuvanın kırık deseni (K16 — günlük dengeli dağıtım). */
  kolayPattern?: "left" | "right" | "both";
}

function scramble(
  grid: Grid,
  solutionOps: readonly KurduOp[],
  broken: number,
  rng: () => number,
): KurduOp[] {
  let ops = [...solutionOps];
  for (let n = 0; n < broken; n++) {
    ops = tapOp(grid, ops, pickIndex(rng, ops.length)).ops;
  }
  return ops;
}

export function buildSerisi(
  mode: "islem-serisi" | "gunluk",
  tier: KurduTier,
  levelNo: number,
  rng: () => number,
  rule: SerisiRule,
  daily: SerisiDailyInfo | null = null,
): SerisiState {
  const kolayPattern = mode === "gunluk" ? daily?.kolayPattern : undefined;
  for (let attempt = 0; attempt < 80; attempt++) {
    const built = mode === "gunluk" ? tryGunluk(rule, rng) : tryLadder(rule, rng);
    if (!built) continue;
    const grid: Grid = {
      mode,
      tier,
      start: built.start,
      steps: built.steps,
      paren: built.paren,
      target: built.target,
    };
    // Günlük: benzersiz çözüm şart (karar gerçek; Kolay'da par = desen boyu).
    if (mode === "gunluk" && solvedCount(grid) !== 1) continue;
    let ops: KurduOp[] | null = null;
    if (kolayPattern !== undefined) {
      // K16: günlük Kolay kırık deseni takvimden gelir (sol / sağ / ikisi birden).
      const indices =
        kolayPattern === "left" ? [0] : kolayPattern === "right" ? [1] : [0, 1];
      let current = [...built.ops];
      for (const idx of indices) current = tapOp(grid, current, idx).ops;
      ops = current;
    } else {
      for (let t = 0; t < 24 && !ops; t++) {
        const broken = randInt(rng, rule.minBroken, rule.broken);
        const scrambled = scramble(grid, built.ops, broken, rng);
        if (scrambled.every((op, i) => op === built.ops[i])) continue;
        ops = scrambled;
      }
    }
    if (!ops) continue;
    if (ops.every((op, i) => op === built.ops[i])) continue;
    const solution = bfsSolve(grid, ops, 4 ** ops.length);
    if (!solution || solution.dist < rule.minPar) continue;
    return {
      mode,
      tier,
      levelNo,
      phase: "playing",
      start: built.start,
      steps: [...built.steps],
      ops,
      paren: built.paren,
      target: built.target,
      clicks: 0,
      par: solution.dist,
      clickLimit: solution.dist + rule.clickMargin,
      score: 0,
      lastGain: 0,
      stars: 0,
      hintOp: null,
      hintUsedThisStep: false,
      skippedDiv: false,
      history: [],
      dailyHour: daily ? daily.hour : null,
      dailyDate: daily ? daily.date : null,
      dailyHourLimit: daily ? daily.hourLimit : 0,
    };
  }
  // Güvenli deterministik yedek: 1 − 1 değil, 1 + 1 = 2 (tek işaret).
  const grid: Grid = { mode, tier, start: 1, steps: [1], paren: false, target: 2 };
  const ops: KurduOp[] = ["-"];
  const par = bfsSolve(grid, ops, 4)?.dist ?? 3;
  return {
    mode,
    tier,
    levelNo,
    phase: "playing",
    start: 1,
    steps: [1],
    ops,
    paren: false,
    target: 2,
    clicks: 0,
    par,
    clickLimit: par + rule.clickMargin,
    score: 0,
    lastGain: 0,
    stars: 0,
    hintOp: null,
    hintUsedThisStep: false,
    skippedDiv: false,
    history: [],
    dailyHour: daily ? daily.hour : null,
    dailyDate: daily ? daily.date : null,
    dailyHourLimit: daily ? daily.hourLimit : 0,
  };
}

export function createSerisi(
  tier: KurduTier,
  levelNo: number,
  rng: () => number,
): SerisiState {
  return buildSerisi("islem-serisi", tier, levelNo, rng, SERISI_RULES[tier], null);
}

export function flipSerisi(state: SerisiState, index: number): SerisiState {
  if (state.phase !== "playing") return state;
  if (!Number.isInteger(index) || index < 0 || index >= state.ops.length) return state;
  if (state.clicks >= state.clickLimit) return state;
  const tapped = tapOp(state, state.ops, index);
  if (tapped.ops[index] === state.ops[index]) return state;
  const clicks = state.clicks + 1;
  const score = state.score + MERGE_GAIN;
  const base: SerisiState = {
    ...state,
    ops: tapped.ops,
    clicks,
    score,
    lastGain: MERGE_GAIN,
    history: [...state.history, [...state.ops]],
    hintOp: null,
    hintUsedThisStep: false,
    skippedDiv: tapped.skipped,
  };
  if (evalOps(base, base.ops) === state.target) {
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

export function undoSerisi(state: SerisiState): SerisiState {
  if (state.phase !== "playing") return state;
  if (state.history.length === 0 || state.clicks >= state.clickLimit) return state;
  const previous = state.history[state.history.length - 1]!;
  const clicks = state.clicks + 1;
  const base: SerisiState = {
    ...state,
    ops: [...previous],
    clicks,
    history: state.history.slice(0, -1),
    hintOp: null,
    hintUsedThisStep: false,
    skippedDiv: false,
  };
  if (evalOps(base, base.ops) === state.target) {
    return { ...base, phase: "victory", stars: starsForClicks(clicks, state.par) };
  }
  if (clicks >= state.clickLimit) return { ...base, phase: "gameover" };
  return base;
}

/** Kalan tıklamalarla çözüme ulaşılabilir mi? (çıkmaz tespiti) */
export function serisiCanFinish(state: SerisiState): boolean {
  if (state.phase !== "playing") return false;
  const remaining = state.clickLimit - state.clicks;
  if (evalOps(state, state.ops) === state.target) return true;
  if (remaining <= 0) return false;
  return bfsSolve(state, state.ops, remaining) !== null;
}

/** Çözüm yolundaki ilk dokunulacak işaret; bütçe yetmiyorsa null. */
export function serisiHintOp(state: SerisiState): number | null {
  if (state.phase !== "playing") return null;
  const remaining = state.clickLimit - state.clicks;
  if (remaining <= 0) return null;
  const solution = bfsSolve(state, state.ops, remaining);
  if (!solution || solution.dist <= 0) return null;
  return solution.hintOp;
}

export function applySerisiHint(state: SerisiState, op: number): SerisiState {
  return { ...state, hintOp: op, hintUsedThisStep: true };
}

export function clearSerisiHint(state: SerisiState): SerisiState {
  if (state.hintOp === null) return state;
  return { ...state, hintOp: null };
}

export function toSerisiSnapshot(state: SerisiState): SerisiSnapshot {
  const results =
    state.mode === "gunluk"
      ? [evalGunluk(state.start, state.steps, state.ops, state.paren)]
      : evalSerisi(state.start, state.steps, state.ops);
  const current = evalOps(state, state.ops);
  const remaining = state.clickLimit - state.clicks;
  let hintOp: number | null = null;
  let deadEnd = false;
  if (state.phase === "playing" && current !== state.target) {
    const solution = remaining > 0 ? bfsSolve(state, state.ops, remaining) : null;
    if (solution && solution.dist > 0) hintOp = solution.hintOp;
    deadEnd = solution === null;
  }
  return {
    mode: state.mode,
    tier: state.tier,
    levelNo: state.levelNo,
    phase: state.phase,
    score: state.score,
    lastGain: state.lastGain,
    stars: state.stars,
    hintAvailable:
      state.phase === "playing" &&
      !state.hintUsedThisStep &&
      hintOp !== null,
    hintUsedThisStep: state.hintUsedThisStep,
    showTutorial: false,
    hasNext:
      state.mode === "gunluk" ? state.levelNo < state.dailyHourLimit : true,
    dailyHour: state.dailyHour,
    dailyDate: state.dailyDate,
    start: state.start,
    steps: [...state.steps],
    ops: [...state.ops],
    paren: state.paren,
    results,
    target: state.target,
    clicks: state.clicks,
    clickLimit: state.clickLimit,
    canUndo:
      state.phase === "playing" &&
      state.history.length > 0 &&
      state.clicks < state.clickLimit,
    hintOp: state.hintOp,
    deadEnd,
    skippedDiv: state.skippedDiv,
  };
}
