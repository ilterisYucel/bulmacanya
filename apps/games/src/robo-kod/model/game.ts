/**
 * game — RoboKod çekirdeği (SPEC UC-1/2/3/4/6, K2–K13; SAF).
 *
 * Program editörü (append/remove/setRepeat/setSensor — bütçe savunması),
 * yürütme (runProgram + pointer), zafer (isSolved — K6/A3 son duruş),
 * yıldız (starsForTiles — K7), hint (solver optimal prefiks — K11),
 * snapshot (bridge/e2e).
 */
import { HANDCRAFTED, generateLevel, levelSeed } from "./levels";
import { flatten, isSolved as simIsSolved, RUN_STEP_LIMIT, runProgram, step } from "./simulator";
import { solvePar } from "./solver";
import { starsForTiles } from "./scoring";
import { ROBO_TIER_RULES } from "./tiers";
import type {
  Program,
  RoboApi,
  RoboLevel,
  RoboMode,
  RoboPhase,
  RoboRun,
  RoboSnapshot,
  RoboTier,
  Sensor,
  Tile,
} from "./types";


export interface RoboState {
  mode: RoboMode;
  tier: RoboTier;
  levelNo: number;
  level: RoboLevel;
  phase: RoboPhase;
  /** Düzenlenen program (editing'de canlı; running'da korunur). */
  program: Program;
  /** Yürütme durumu; null = editing. */
  run: RoboRun | null;
  /** Pointer: düz komut indeksi (running'ta aktif karo). */
  pointer: number;
  /** Toplanan çip sayısı. */
  collectedCount: number;
  /** İpucu karosu (ray'da vurgulanır). */
  hintTile: Tile | null;
  hintUsed: boolean;
}

/** Kademe kuralı (grid/bütçe/derinlik/sensör/bayrak). */
export function tierRule(tier: RoboTier) {
  return ROBO_TIER_RULES[tier];
}

/** Seviye: el yapımı öncelikli; yoksa generator; ikisi de null → hata. */
export function levelFor(
  mode: RoboMode,
  tier: RoboTier,
  levelNo: number,
  baseSeed: number,
): RoboLevel {
  const hand = HANDCRAFTED.find(
    (h) => h.mode === mode && h.tier === tier && h.levelNo === levelNo,
  );
  const level: RoboLevel = hand
    ? { ...hand.level, id: hand.id }
    : generateLevel(mode, tier, levelSeed(baseSeed, levelNo, 0)) ??
      (() => {
        throw new Error("robo-kod: seviye üretilemedi");
      })();
  // El yapımı par alanını doldur (levels.ts par: 0 başlar — build doldurur).
  if (level.par === 0) {
    const solved = solvePar(level, level.budget);
    if (solved) {
      level.par = solved.par;
      level.budget = Math.max(level.budget, solved.par + tierRule(tier).slack);
    }
  }
  return level;
}

export function createRobo(
  mode: RoboMode,
  tier: RoboTier,
  levelNo: number,
  baseSeed: number,
): RoboState {
  const level = levelFor(mode, tier, levelNo, baseSeed);
  return {
    mode,
    tier,
    levelNo,
    level,
    phase: "editing",
    program: [],
    run: null,
    pointer: 0,
    collectedCount: 0,
    hintTile: null,
    hintUsed: false,
  };
}

/** Program karo sayısı (root — TEKRAR/KOŞUL bloğu 1 karo; K7). */
export function countTiles(program: Program): number {
  return program.length;
}

/**
 * Append: palet → program sonu (editing; bütçe savunması — model reddeder).
 * TEKRAR/KOŞUL karosu body'ye kapanış işaretiyle eklenir (UI kapatır;
 * model burada yalnız ekler).
 */
export function appendTile(state: RoboState, tile: Tile): RoboState {
  if (state.phase !== "editing") return state;
  const rule = tierRule(state.tier);
  // Bütçe: par+slack; eklenen karo bütçeyi aşmasın (AK-1.1 savunma).
  const budget = state.level.budget;
  if (countTiles(state.program) >= budget) return state;
  return { ...state, program: [...state.program, tile], hintTile: state.hintTile };
}

/** Remove: programdan karo sil (editing). */
export function removeTile(state: RoboState, index: number): RoboState {
  if (state.phase !== "editing") return state;
  if (index < 0 || index >= state.program.length) return state;
  const program = state.program.filter((_, i) => i !== index);
  return { ...state, program };
}

/** TEKRAR n ayarı (2..9 — K4). */
export function setRepeatCount(state: RoboState, index: number, count: number): RoboState {
  if (state.phase !== "editing") return state;
  const tile = state.program[index];
  if (tile === undefined || tile.kind !== "repeat") return state;
  if (!Number.isInteger(count) || count < 2 || count > 9) return state;
  const program = state.program.map((t, i) =>
    i === index ? { kind: "repeat" as const, count, body: (tile as { body: Tile[] }).body } : t,
  );
  return { ...state, program };
}

/** KOŞUL sensör seçimi (K5). */
export function setSensor(state: RoboState, index: number, sensor: Sensor): RoboState {
  if (state.phase !== "editing") return state;
  const tile = state.program[index];
  if (tile === undefined || tile.kind !== "when") return state;
  const program = state.program.map((t, i) =>
    i === index
      ? { kind: "when" as const, sensor, body: (tile as { body: Tile[] }).body }
      : t,
  );
  return { ...state, program };
}

/** Pointer: düz komut indeksi (running'ta). */
function pointerOf(run: RoboRun | null): number {
  if (run === null) return 0;
  if (run.loopStack.length > 0) {
    const frame = run.loopStack[run.loopStack.length - 1]!;
    // Döngü rozeti: blok başlangıç index'i (flat içinde).
    return run.flat.length - 1 - frame.body.length + frame.cursor;
  }
  return Math.min(run.pc, run.flat.length - 1);
}

/** ÇALIŞTUR (animeli): yürütme başlar, robot start'a döner — UI `tick`'i sürer. */
export function beginRun(state: RoboState): RoboState {
  if (state.phase !== "editing") return state;
  const start = state.level.start;
  const runState: RoboRun = {
    program: state.program,
    flat: flatten(state.program),
    pc: 0,
    row: start.row,
    col: start.col,
    facing: start.facing,
    collected: [],
    loopStack: [],
    stepCount: 0,
    finished: false,
  };
  return { ...state, phase: "running", run: runState, pointer: 0, collectedCount: 0 };
}

/**
 * TICK: programı bir adım ilerlet (UI timer'ı sürer — animasyon).
 * Bitişte (finished / adım limiti) faz çözülür: victory veya editing.
 */
export function tick(state: RoboState): RoboState {
  if (state.phase !== "running" || state.run === null) return state;
  const runState =
    state.run.stepCount > RUN_STEP_LIMIT
      ? { ...state.run, finished: true }
      : step(state.level, state.run);
  // `finished` yalnız sonraki step çağrısında set edilir (stepRoot guard'ı) —
  // program sonu = pc bitti + yığın boş; tick bunu kendi çözer (boş tick yok).
  const done =
    runState.finished ||
    (runState.pc >= runState.program.length && runState.loopStack.length === 0);
  const phase: RoboPhase = !done
    ? "running"
    : simIsSolved(state.level, runState)
      ? "victory"
      : "editing";
  return {
    ...state,
    phase,
    run: runState,
    pointer: pointerOf(runState),
    collectedCount: runState.collected.length,
  };
}

/** ÇALIŞTUR (tek geçiş): robot start'a döner, program yürür. */
export function run(state: RoboState): RoboState {
  if (state.phase !== "editing") return state;
  const start = state.level.start;
  const runState = runProgram(state.level, state.program, start);
  const phase: RoboPhase = simIsSolved(state.level, runState) ? "victory" : "editing";
  return {
    ...state,
    phase,
    run: runState,
    pointer: pointerOf(runState),
    collectedCount: runState.collected.length,
  };
}

/** STOP: robot mevcut hücrede durur; program korunur (editing'e döner — K11/§7). */
export function stop(state: RoboState): RoboState {
  if (state.phase !== "running" || state.run === null) return state;
  return { ...state, phase: "editing" };
}

/**
 * İpucu: optimal çözümün oyuncu prefiksine göre ilk tutmayan karosu (K11).
 * Solver'ın optimal programı oyuncu programının prefiksiyle eşleşene kadar
 * ilerler; ilk tutmayan karo döner (ray'a eklenir/vurgulanır).
 */
export function hintTile(state: RoboState): Tile | null {
  if (state.phase !== "editing" || state.hintUsed) return null;
  const solved = solvePar(state.level, state.level.budget);
  if (solved === null) return null;
  const optimal = solved.program;
  // Oyuncu programı + optimal prefiks eşleşmesi.
  let i = 0;
  while (
    i < state.program.length &&
    i < optimal.length &&
    JSON.stringify(state.program[i]) === JSON.stringify(optimal[i])
  ) {
    i++;
  }
  return optimal[i] ?? null;
}

/** İpucu uygulama: hintTile program sonuna eklenir + hintUsed. */
export function applyHint(state: RoboState, tile: Tile | null): RoboState {
  if (tile === null) return state;
  return {
    ...state,
    program: [...state.program, tile],
    hintTile: tile,
    hintUsed: true,
  };
}

/** Snapshot: bridge/e2e + UI (toSnapshot — TetroSlot deseni). */
export function toSnapshot(state: RoboState, showTutorial = false): RoboSnapshot {
  const runState = state.run;
  const flat = runState?.flat ?? flatten(state.program);
  return {
    mode: state.mode,
    tier: state.tier,
    levelNo: state.levelNo,
    phase: state.phase,
    gridN: state.level.gridN,
    walls: state.level.walls,
    chips: state.level.chips.filter((_, i) => !runState?.collected.includes(i)),
    collectedCount: runState?.collected.length ?? 0,
    flag: state.level.flag,
    start: state.level.start,
    robot:
      runState !== null
        ? { row: runState.row, col: runState.col, facing: runState.facing }
        : { ...state.level.start },
    program: state.program,
    run: runState,
    pointer: pointerOf(runState),
    tilesUsed: countTiles(state.program),
    badges: badgesOf(runState),
    budget: state.level.budget,
    par: state.level.par,
    stars: starsForTiles(countTiles(state.program), state.level.par),
    hintTile: state.hintTile,
    hintUsed: state.hintUsed,
    hintAvailable: state.phase === "editing" && !state.hintUsed,
    showTutorial,
  };
}

/** Döngü rozetleri: her bloğun ×i/n durumu (UI). */
function badgesOf(runState: RoboRun | null): ReadonlyArray<{ index: number; current: number; total: number }> {
  if (runState === null || runState.loopStack.length === 0) return [];
  const out: Array<{ index: number; current: number; total: number }> = [];
  for (const [depth, frame] of runState.loopStack.entries()) {
    const total = frame.kind === "repeat" ? frame.remaining : 0;
    const current = frame.kind === "repeat" ? frame.remaining : frame.cursor;
    out.push({ index: depth, current, total });
  }
  return out;
}

/** Zafer: tüm çipler (+ bayrak kuralı K6/A3). */
export function isSolved(state: RoboState): boolean {
  const runState = state.run;
  if (runState === null) return false;
  return simIsSolved(state.level, runState);
}

export type { RoboApi };