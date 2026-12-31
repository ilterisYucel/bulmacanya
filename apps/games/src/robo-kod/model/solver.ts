/**
 * solver — RoboKod optimal program (SPEC UC-4, K7; SAF).
 *
 * BFS program-ön-eki + robot-state memo:
 * - Her program deterministik robot durumu verir (simulator).
 * - Robot-state (row, col, facing, collected) aynı derinlikte ilk kez
 *   görülünce kaydedilir; tekrar eden state'ler (aynı konum+facing+toplam)
 *   BUDAMA ile elenir — par yalnız ilk görülme derinliğinde aranır.
 * - Derinlik tavanı = karo bütçesi (par+slack — K13); par = ilk zafer
 *   derinliği (K7: "optimal program karo sayısı"; TEKRAR/when bloğu 1 karo).
 *
 * Purity: simulator'ı çağırabilir; tersi yasak (§5).
 */
import { isSolved, runProgram } from "./simulator";
import type { Program, RoboLevel, RoboRun, Tile } from "./types";

export interface SolveResult {
  /** Optimal program karo sayısı (par — K7). */
  par: number;
  /** Optimal program (hint için; par kanıtı). */
  program: Program;
}

interface Node {
  run: RoboRun;
  program: Program;
}

/** Komut uzayı: 2 hareket + 2 dönüş + TEKRAR(2/3 × move/turn) + when(path/wall/chip × move/turn). */
function candidates(): Program[] {
  const moves: Tile[] = [
    { kind: "move", dir: "fwd" },
    { kind: "move", dir: "back" },
    { kind: "turn", dir: "left" },
    { kind: "turn", dir: "right" },
  ];
  const out: Program[] = [];
  for (const move of moves) out.push([move]);
  for (const move of moves) {
    for (const count of [2, 3]) {
      out.push([{ kind: "repeat", count, body: [move] }]);
    }
  }
  for (const move of moves) {
    for (const sensor of ["path", "wall", "chip"] as const) {
      out.push([{ kind: "when", sensor, body: [move] }]);
    }
  }
  return out;
}

/** Robot-state anahtarı (memo — aynı derinlikte tekrar eden durum budanır). */
function stateKey(run: RoboRun): string {
  const mask = run.collected.slice().sort((a, b) => a - b).join(",");
  return `${run.row},${run.col},${run.facing},${mask}`;
}

/**
 * BFS ile optimal program (par). Derinlik = root karo sayısı (TEKRAR/when
 * bloğu 1 karo sayılır — K7 bütçesi).
 *
 * @param level seviye (walls/chips/flag/start).
 * @param maxDepth derinlik tavanı (par+slack; K13).
 * @returns par + optimal program; çözülemezse null.
 */
export function solvePar(level: RoboLevel, maxDepth: number): SolveResult | null {
  const start: Node = {
    run: {
      program: [],
      flat: [],
      pc: 0,
      row: level.start.row,
      col: level.start.col,
      facing: level.start.facing,
      collected: [],
      loopStack: [],
      stepCount: 0,
      finished: false,
    },
    program: [],
  };
  if (isSolved(level, start.run)) return { par: 0, program: [] };

  const pool = candidates();
  let frontier: Node[] = [start];
  const seen = new Set<string>([stateKey(start.run)]);

  for (let depth = 1; depth <= maxDepth; depth++) {
    const next: Node[] = [];
    for (const node of frontier) {
      for (const extra of pool) {
        const program = [...node.program, ...extra];
        const run = runProgram(level, program, level.start);
        if (run.finished && isSolved(level, run)) {
          return { par: depth, program };
        }
        const key = stateKey(run);
        if (!seen.has(key)) {
          seen.add(key);
          next.push({ run, program });
        }
      }
    }
    frontier = next;
  }
  return null;
}