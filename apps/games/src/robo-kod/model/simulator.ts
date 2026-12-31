/**
 * simulator — RoboKod program yürütme motoru (SPEC UC-2, K2/K4/K5; SAF).
 *
 * PC + döngü yığını ile deterministik adım geçişi:
 * - İLERİ/GERİ: baktığın yön ±1; duvar/kenar varsa DURUR (koşullu adım —
 *   prototip `if free` semantiği; B1 `isCollide` düzeltmesi: tek geçiş,
 *   hücre değişmez ama program devam eder).
 * - DÖN SOL/SAĞ: yerinde 90°; her zaman başarır.
 * - TEKRAR(n): n tur; her tur başına "×i/n" rozeti.
 * - KOŞUL(sensör): her turdan önce değerlendirilir; YOL VAR / DUVAR VAR /
 *   ÖNÜNDE HEDEF (ön hücrede alınmamış çip). 0 iterasyon geçerli.
 *
 * Hata kategorisi: `RUNNER_ERROR` — pc/bütçe tutarsızlığı (savunma).
 * Yan etkiler: YOK (saf: run → run).
 */
import type { Facing, LoopFrame, Program, RoboLevel, RoboRun, Tile } from "./types";

/** Yön vektörleri (kuzey=0, saat yönü). */
const DIRS: ReadonlyArray<readonly [number, number]> = [
  [-1, 0],
  [0, 1],
  [1, 0],
  [0, -1],
];

export const RUN_STEP_LIMIT = 4096;

export function isWall(level: RoboLevel, row: number, col: number): boolean {
  if (row < 0 || col < 0 || row >= level.gridN || col >= level.gridN) return true;
  return level.walls[row]![col] === 1;
}

/** Ön hücre (facing yönünde; kenar taşarsa null). */
export function cellAhead(level: RoboLevel, run: RoboRun): [number, number] | null {
  const [dr, dc] = DIRS[run.facing]!;
  const r = run.row + dr;
  const c = run.col + dc;
  if (r < 0 || c < 0 || r >= level.gridN || c >= level.gridN) return null;
  return [r, c];
}

/**
 * Sensör değerlendirmesi (K5): ön hücreye bakılır.
 * - `path`: ön hücre boş (duvar değil VE çip yok — çip de "yol" sayılmaz? hayır:
 *   `YOL VAR` = ön hücre duvar DEĞİL VE çip yok).
 * - `wall`: ön hücre duvar veya kenar.
 * - `chip`: ön hücrede alınmamış çip.
 * Kenar taşarsa `wall` true, diğerleri false.
 */
export function sensorTrue(level: RoboLevel, run: RoboRun, sensor: "path" | "wall" | "chip"): boolean {
  const ahead = cellAhead(level, run);
  if (ahead === null) return sensor === "wall";
  const [r, c] = ahead;
  const wall = level.walls[r]![c] === 1;
  const chip = level.chips.some(
    (chip, i) => !run.collected.includes(i) && chip[0] === r && chip[1] === c,
  );
  if (sensor === "wall") return wall;
  if (sensor === "chip") return chip;
  return !wall && !chip; // path
}

/** Düzleştirme: tüm karolar (iç içe gövdeler dahil) tek listeye. */
export function flatten(program: Program): Tile[] {
  const out: Tile[] = [];
  for (const tile of program) out.push(...expand(tile));
  return out;
}

/** Bir karenin düzleştirilmiş karşılığı (TEKRAR/KOŞUL → body karoları). */
function expand(tile: Tile): Tile[] {
  if (tile.kind === "repeat" || tile.kind === "when") {
    return tile.body.flatMap(expand);
  }
  return [tile];
}

/**
 * Koşullu adım (K2): İLERİ = baktığın yön +1 hücre (facing SABİT);
 * GERİ = baktığın yön −1 hücre (facing SABİT). Duvar/kenar → DUR (hücre
 * değişmez, facing de sabit — komut devam eder). Çip toplanır (aynı adımda).
 */
function stepForward(level: RoboLevel, run: RoboRun, dir: "fwd" | "back"): RoboRun {
  const sign = dir === "fwd" ? 1 : -1;
  const [dr, dc] = DIRS[run.facing]!;
  const r = run.row + dr * sign;
  const c = run.col + dc * sign;
  if (r < 0 || c < 0 || r >= level.gridN || c >= level.gridN) return run;
  if (level.walls[r]![c] === 1) return run;
  // Çip var mı (alınmamış)?
  let collected = run.collected;
  for (let i = 0; i < level.chips.length; i++) {
    if (collected.includes(i)) continue;
    const chip = level.chips[i]!;
    if (chip[0] === r && chip[1] === c) {
      collected = [...collected, i];
      break;
    }
  }
  return { ...run, row: r, col: c, collected };
}

/** Çip toplayan adım sonrası konum kontrolü: hücre + facing değişir. */
export function applyTile(
  level: RoboLevel,
  run: RoboRun,
  tile: Tile,
  stepCount: number,
): RoboRun {
  if (tile.kind === "move") {
    return { ...stepForward(level, run, tile.dir), stepCount: stepCount + 1 };
  }
  if (tile.kind === "turn") {
    const sign = tile.dir === "left" ? -1 : 1;
    const facing = (((run.facing + sign) % 4) + 4) % 4 as Facing;
    return { ...run, facing, stepCount: stepCount + 1 };
  }
  // repeat/when: gövde push (adım sayılmaz).
  return run;
}

/**
 * Adım geçişi: programın bir komut birimi yürütür.
 * @returns yeni run; `finished` true ise program bitti (zafer kontrolü dışarıda).
 */
export function step(level: RoboLevel, run: RoboRun): RoboRun {
  if (run.finished) return run;
  if (run.stepCount > RUN_STEP_LIMIT) {
    throw new Error("RUNNER_ERROR: adım sınırı aşıldı (döngü yığını sızdı)");
  }

  // Gövde var mı? (loopStack boş değilse sonraki komut gövdeden gelir)
  const frame = run.loopStack[run.loopStack.length - 1];
  if (frame !== undefined && frame.cursor < frame.body.length) {
    return stepInBody(level, run, frame);
  }

  // Gövde bitti → frame pop.
  if (frame !== undefined) {
    const stack = run.loopStack.slice(0, -1);
    if (frame.kind === "repeat") {
      // Tekrar: kalan tura göre yeniden push (cursor sıfırlanır).
      const nextRemaining = frame.remaining - 1;
      if (nextRemaining > 0) {
        stack.push({ ...frame, remaining: nextRemaining, cursor: 0 });
      }
      return { ...run, loopStack: stack, stepCount: run.stepCount + 1 };
    }
    // when: gövde tek pass — pop, sonraki komuta geç.
    return { ...run, loopStack: stack, stepCount: run.stepCount + 1 };
  }

  // Root: pc ilerler.
  return stepRoot(level, run, run.pc);
}
function stepInBody(level: RoboLevel, run: RoboRun, frame: LoopFrame): RoboRun {
  // when frame'i tur başı (cursor 0): koşul her turdan önce değerlendirilir (K5).
  // True → gövde çalışır (evaluated); false → frame atlanır (0 iterasyon).
  if (frame.kind === "when" && frame.cursor === 0 && frame.evaluated === undefined) {
    const sensor = frame.sensor ?? "path";
    const ok = sensorTrue(level, run, sensor);
    if (!ok) {
      // Koşul false: frame pop — gövde hiç çalışmaz (0 iterasyon).
      const stack = run.loopStack.slice(0, -1);
      return { ...run, loopStack: stack, stepCount: run.stepCount + 1 };
    }
    const stack = [...run.loopStack];
    stack[stack.length - 1] = { ...frame, evaluated: true };
    return { ...run, loopStack: stack, stepCount: run.stepCount + 1 };
  }
  const tile = frame.body[frame.cursor]!;
  if (tile.kind === "repeat" || tile.kind === "when") {
    // İç içe blok: yeni frame push (cursor +1 ile root'a dönülür).
    const stack = [...run.loopStack];
    stack[stack.length - 1] = { ...frame, cursor: frame.cursor + 1 };
    stack.push(
      tile.kind === "repeat"
        ? { kind: "repeat", remaining: tile.count, body: tile.body, cursor: 0 }
        : {
            kind: "when",
            remaining: 0,
            body: tile.body,
            cursor: 0,
            sensor: tile.sensor,
          },
    );
    return { ...run, loopStack: stack, stepCount: run.stepCount + 1 };
  }
  const next = applyTile(level, run, tile, run.stepCount);
  const stack = [...run.loopStack];
  stack[stack.length - 1] = { ...frame, cursor: frame.cursor + 1 };
  return { ...next, loopStack: stack };
}

/** Root komut: pc + blok push/pop. */
function stepRoot(level: RoboLevel, run: RoboRun, pc: number): RoboRun {
  if (pc >= run.program.length) {
    return { ...run, finished: true };
  }
  const tile = run.program[pc]!;
  if (tile.kind === "repeat") {
    return {
      ...run,
      pc: pc + 1,
      loopStack: [{ kind: "repeat", remaining: tile.count, body: tile.body, cursor: 0 }],
    };
  }
  if (tile.kind === "when") {
    return {
      ...run,
      pc: pc + 1,
      loopStack: [{ kind: "when", remaining: 0, body: tile.body, cursor: 0, sensor: tile.sensor }],
    };
  }
  const next = applyTile(level, run, tile, run.stepCount);
  return { ...next, pc: pc + 1 };
}

/**
 * when bloğu: gövde her tur başına koşul değerlendirir.
 * `stepInBody` when frame'inde cursor 0'a dönerken (tur başı) koşul
 * false ise frame'i atlar.
 * NOT: koşullu atlama `stepInBody`'ın when dalında — frame.cursor
 * gövde sonunda frame.remaining azaltılmaz; `when` gövdesi tek pass
 * çalışır (koşul her tur başı kontrol edilir; false → pop).
 */
export function runProgram(level: RoboLevel, program: Program, start: { row: number; col: number; facing: Facing }): RoboRun {
  let run: RoboRun = {
    program,
    flat: flatten(program),
    pc: 0,
    row: start.row,
    col: start.col,
    facing: start.facing,
    collected: [],
    loopStack: [],
    stepCount: 0,
    finished: false,
  };
  // Guard:RUN_STEP_LIMIT (döngü sızması); adım adım ilerle.
  while (!run.finished && run.stepCount <= RUN_STEP_LIMIT) {
    run = step(level, run);
  }
  return run;
}

/** Zafer: tüm çipler toplanmış (+ bayraklı seviyede son duruş bayrakta — K6/A3). */
export function isSolved(level: RoboLevel, run: RoboRun): boolean {
  if (run.collected.length < level.chips.length) return false;
  if (level.flag === null) return true;
  return run.row === level.flag[0] && run.col === level.flag[1];
}