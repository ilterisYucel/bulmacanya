/**
 * puzzle — Denkilit kadran çekirdeği (SPEC K2/K4/K28, SAF).
 *
 * - Her okuyucu (pencere/ışın) kadran başına bir yuva okur; ifadeler soldan
 *   sağa değerlendirilir, hedef pozitif.
 * - `denklem`: halkalar yalnız sayı; işaretler `solutionOps`/`initialOps`
 *   dizisinde (halka−1 adet) — HUD butonlarıyla değişir.
 * - `cark`: sayı/operatör halkaları dönüşümlü (içten sayı); tek pencere
 *   tüm hücreleri sırayla okur (`sayı op sayı op …`).
 * - `isin`: sayı halkaları + kardinal ışınlar (yuva 4(r+2), kardinal ofset);
 *   Orta/Zor ψ çeldirici.
 * - Üretim tersinedir: çözüm dönüşleri (+ gerekirse çözüm işaretleri) için
 *   hedef hesaplanır, aralık/pozitif olana dek yeniden doldurulur.
 */
import { isOpRing, slotsFor, TIER_RULES, type DenkRule, type DenkRayRule } from "./tiers";
import type {
  DenkMode,
  DenkOp,
  DenkReader,
  DenkSlot,
  DenkTier,
  ReaderDir,
  Puzzle,
} from "./types";

export type Rng = () => number;

export type { Puzzle } from "./types";

/** Deterministik RNG (diğer oyunlarla aynı desen). */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

function randInt(rng: Rng, min: number, max: number): number {
  if (max <= min) return min;
  return min + Math.floor(rng() * (max - min + 1));
}

function num(value: number): DenkSlot {
  return { kind: "number", value };
}

function op(symbol: DenkOp): DenkSlot {
  return { kind: "op", op: symbol };
}

export const RAY_INDEX: Record<ReaderDir, number> = {
  kuzey: 0,
  dogu: 1,
  guney: 2,
  bati: 3,
};

/** Işın yuvası (isin: yuva sayısı 4'e bölünür). */
export function raySlot(dir: ReaderDir, n: number): number {
  return (RAY_INDEX[dir] * n) / 4;
}

/** Okuyucunun `rotation` dönüşüyle okuduğu yuva indeksi. */
export function readerSlot(
  mode: DenkMode,
  dir: ReaderDir,
  n: number,
  rotation: number,
): number {
  const base = mode === "isin" ? raySlot(dir, n) : dir === "guney" ? Math.floor(n / 2) : 0;
  return (((rotation + base) % n) + n) % n;
}

/** Sayı/op dizisini soldan sağa değerlendirir; ara değerler negatif olabilir. */
export function evalExpression(symbols: readonly DenkSlot[]): number {
  let acc: number | null = null;
  let pending: DenkOp = "+";
  for (const cell of symbols) {
    if (cell.kind === "number") {
      if (acc === null) acc = cell.value;
      else acc = pending === "+" ? acc + cell.value : acc - cell.value;
    } else if (acc !== null) {
      pending = cell.op;
    }
  }
  return acc ?? 0;
}

function numericValue(nums: readonly number[], symbol: DenkOp): number {
  if (nums.length === 0) return 0;
  let acc = nums[0]!;
  for (let i = 1; i < nums.length; i++) {
    acc = symbol === "+" ? acc + nums[i]! : acc - nums[i]!;
  }
  return acc;
}

/** Okuyucunun `rotations` (+ `denklem` işaretleri) durumundaki değeri. */
export function readerValue(
  mode: DenkMode,
  reader: DenkReader,
  cells: readonly (readonly DenkSlot[])[],
  rotations: readonly number[],
  ops: readonly DenkOp[] = [],
): number {
  const symbols: DenkSlot[] = [];
  if (reader.op === "expr" && mode === "denklem") {
    for (let r = 0; r < cells.length; r++) {
      const n = cells[r]!.length;
      const slot = readerSlot(mode, reader.dir, n, rotations[r] ?? 0);
      symbols.push(cells[r]![slot]!);
      if (r < cells.length - 1) symbols.push(op(ops[r] ?? "+"));
    }
    return evalExpression(symbols);
  }
  for (let r = 0; r < cells.length; r++) {
    const n = cells[r]!.length;
    const slot = readerSlot(mode, reader.dir, n, rotations[r] ?? 0);
    symbols.push(cells[r]![slot]!);
  }
  if (reader.op === "expr") return evalExpression(symbols);
  const nums: number[] = [];
  for (const cell of symbols) {
    if (cell.kind === "number") nums.push(cell.value);
  }
  return numericValue(nums, reader.op);
}

export function evaluate(
  puzzle: Puzzle,
  rotations: readonly number[],
  ops: readonly DenkOp[] = [],
): { values: number[]; matched: boolean[] } {
  const values = puzzle.readers.map((reader) =>
    readerValue(puzzle.mode, reader, puzzle.cells, rotations, ops),
  );
  return {
    values,
    matched: values.map((value, i) => value === puzzle.readers[i]!.target),
  };
}

export function isSolved(
  puzzle: Puzzle,
  rotations: readonly number[],
  ops: readonly DenkOp[] = [],
): boolean {
  return puzzle.readers.every(
    (reader) =>
      readerValue(puzzle.mode, reader, puzzle.cells, rotations, ops) ===
      reader.target,
  );
}

/** Kadranı adım adım döndür (kendi yuva sayısına göre sarar). */
export function rotate(
  rotations: readonly number[],
  ring: number,
  delta: number,
  slots: number,
): number[] {
  const next = [...rotations];
  if (ring < 0 || ring >= next.length || slots <= 0) return next;
  const cur = next[ring] ?? 0;
  next[ring] = (((cur + delta) % slots) + slots) % slots;
  return next;
}

function finalizePuzzle(
  mode: DenkMode,
  tier: DenkTier,
  slots: number[],
  cells: DenkSlot[][],
  readers: DenkReader[],
  solution: number[],
  solutionOps: DenkOp[],
  initialOps: DenkOp[],
  traps: (number | null)[],
  rng: Rng,
): Puzzle {
  const initial = slots.map((n) => Math.floor(rng() * n));
  const puzzle: Puzzle = {
    mode,
    tier,
    rings: slots.length,
    slots,
    cells,
    readers,
    solution,
    solutionOps,
    initialOps,
    traps,
    initial,
  };
  // Başlangıç asla çözülmüş başlamaz (K5).
  for (let guard = 0; guard < 64 && isSolved(puzzle, initial, initialOps); guard++) {
    initial[0] = (initial[0]! + 1) % slots[0]!;
  }
  return puzzle;
}

function buildDenklem(rules: DenkRule, tier: DenkTier, rng: Rng): Puzzle | null {
  const rings = rules.rings;
  const slots = Array.from({ length: rings }, (_, r) => slotsFor("denklem", r));
  for (let attempt = 0; attempt < 128; attempt++) {
    const cells: DenkSlot[][] = slots.map((n) =>
      Array.from({ length: n }, () => num(randInt(rng, 1, rules.maxValue))),
    );
    const solution = slots.map((n) => Math.floor(rng() * n));
    const solutionOps: DenkOp[] = [];
    for (let i = 0; i < rings - 1; i++) {
      solutionOps.push(rules.ops === "plus" ? "+" : rng() < 0.5 ? "+" : "-");
    }
    if (rules.ops === "mixed-required-minus" && !solutionOps.includes("-")) continue;
    const symbols: DenkSlot[] = [];
    for (let r = 0; r < rings; r++) {
      symbols.push(cells[r]![solution[r]!]!);
      if (r < rings - 1) symbols.push(op(solutionOps[r]!));
    }
    const target = evalExpression(symbols);
    if (target < rules.minTarget || target > rules.maxTarget) continue;
    const readers: DenkReader[] = [
      { kind: "window", dir: "kuzey", op: "expr", target },
    ];
    const initialOps: DenkOp[] =
      rules.ops === "plus"
        ? [...solutionOps]
        : solutionOps.map(() => (rng() < 0.5 ? "+" : "-"));
    const puzzle = finalizePuzzle(
      "denklem",
      tier,
      slots,
      cells,
      readers,
      solution,
      solutionOps,
      initialOps,
      slots.map(() => null),
      rng,
    );
    if (isSolved(puzzle, solution, solutionOps)) return puzzle;
  }
  return null;
}

function buildCark(rules: DenkRule, tier: DenkTier, rng: Rng): Puzzle | null {
  const rings = rules.rings;
  const slots = Array.from({ length: rings }, (_, r) => slotsFor("cark", r));
  for (let attempt = 0; attempt < 128; attempt++) {
    const cells: DenkSlot[][] = slots.map((n, r) =>
      Array.from({ length: n }, () =>
        isOpRing("cark", r)
          ? op(rng() < 0.5 ? "+" : "-")
          : num(randInt(rng, 1, rules.maxValue)),
      ),
    );
    const solution = slots.map((n) => Math.floor(rng() * n));
    const symbols = cells.map((ring, r) => ring[solution[r]!]!);
    const target = evalExpression(symbols);
    if (target < rules.minTarget || target > rules.maxTarget) continue;
    if (
      rules.ops === "mixed-required-minus" &&
      !symbols.some((c) => c.kind === "op" && c.op === "-")
    ) {
      continue;
    }
    const readers: DenkReader[] = [
      { kind: "window", dir: "kuzey", op: "expr", target },
    ];
    const puzzle = finalizePuzzle(
      "cark",
      tier,
      slots,
      cells,
      readers,
      solution,
      [],
      [],
      slots.map(() => null),
      rng,
    );
    if (isSolved(puzzle, solution)) return puzzle;
  }
  return null;
}

function placeRayValues(
  rules: DenkRule,
  ray: DenkRayRule,
  cells: DenkSlot[][],
  slots: number[],
  solution: number[],
  rng: Rng,
): void {
  const rings = rules.rings;
  const values: number[] = [];
  if (ray.op === "+") {
    for (let r = 0; r < rings; r++) values.push(randInt(rng, 1, rules.maxValue));
  } else {
    const rest: number[] = [];
    for (let r = 1; r < rings; r++) rest.push(randInt(rng, 1, 2));
    const restSum = rest.reduce((a, b) => a + b, 0);
    const maxTarget = rules.maxValue - restSum;
    const target = randInt(rng, 1, Math.max(1, maxTarget));
    values.push(target + restSum, ...rest);
  }
  for (let r = 0; r < rings; r++) {
    const n = slots[r]!;
    const slot = (raySlot(ray.dir, n) + solution[r]!) % n;
    cells[r]![slot] = num(values[r]!);
  }
}

function buildIsin(rules: DenkRule, tier: DenkTier, rng: Rng): Puzzle | null {
  const rays = rules.rays;
  const rings = rules.rings;
  const slots = Array.from({ length: rings }, (_, r) => slotsFor("isin", r));
  const solution = slots.map((n) => Math.floor(rng() * n));
  const cells: DenkSlot[][] = slots.map((n) =>
    Array.from({ length: n }, () => num(randInt(rng, 1, rules.maxValue))),
  );
  for (const ray of rays) {
    placeRayValues(rules, ray, cells, slots, solution, rng);
  }

  const baseReaders: DenkReader[] = rays.map((ray) => ({
    kind: "ray",
    dir: ray.dir,
    op: ray.op,
    target: 0,
  }));
  const targets = baseReaders.map((reader) =>
    readerValue("isin", reader, cells, solution),
  );
  const readers = baseReaders.map((reader, i) => ({
    ...reader,
    target: targets[i]!,
  }));

  const traps: (number | null)[] = slots.map(() => null);
  if (rules.trap) {
    const lastRay = rays[rays.length - 1]!;
    const trapRays = rays.slice(0, -1);
    const usedPhi: Set<number>[] = slots.map((n, r) => {
      const set = new Set<number>();
      for (const ray of rays) set.add((raySlot(ray.dir, n) + solution[r]!) % n);
      return set;
    });
    const usedPsi: Set<number>[] = slots.map(() => new Set<number>());

    for (let r = 0; r < rings; r++) {
      const n = slots[r]!;
      const candidates = shuffle(
        Array.from({ length: n }, (_, i) => i).filter((psi) => psi !== solution[r]),
        rng,
      );
      const psi = candidates.find((candidate) =>
        trapRays.every(
          (ray) => !usedPhi[r]!.has((raySlot(ray.dir, n) + candidate) % n),
        ),
      );
      if (psi === undefined) continue;
      traps[r] = psi;
      for (const ray of trapRays) {
        const phiSlot = (raySlot(ray.dir, n) + solution[r]!) % n;
        const psiSlot = (raySlot(ray.dir, n) + psi) % n;
        cells[r]![psiSlot] = { ...cells[r]![phiSlot]! };
        usedPsi[r]!.add(psiSlot);
      }
    }

    const trapRot = traps.map((t, r) => t ?? solution[r]!);
    const lastValue = () =>
      readerValue("isin", readers[readers.length - 1]!, cells, trapRot);
    const lastTarget = readers[readers.length - 1]!.target;
    for (let guard = 0; guard < 32 && lastValue() === lastTarget; guard++) {
      const r = guard % rings;
      const psi = traps[r];
      if (psi === null || psi === undefined) continue;
      const n = slots[r]!;
      const slot = (raySlot(lastRay.dir, n) + psi) % n;
      if (usedPhi[r]!.has(slot) || usedPsi[r]!.has(slot)) continue;
      const cell = cells[r]![slot]!;
      const current = cell.kind === "number" ? cell.value : 1;
      cells[r]![slot] = num((current % rules.maxValue) + 1);
    }
    if (traps.some((t) => t !== null) && lastValue() === lastTarget) return null;
  }

  const puzzle = finalizePuzzle(
    "isin",
    tier,
    slots,
    cells,
    readers,
    solution,
    [],
    [],
    traps,
    rng,
  );
  return isSolved(puzzle, solution) ? puzzle : null;
}

/** `mode` + `tier` + rng ile deterministik, garantili çözülebilir bulmaca. */
export function generatePuzzle(mode: DenkMode, tier: DenkTier, rng: Rng): Puzzle {
  const rules = TIER_RULES[mode][tier];
  for (let attempt = 0; attempt < 256; attempt++) {
    const puzzle =
      mode === "denklem"
        ? buildDenklem(rules, tier, rng)
        : mode === "cark"
          ? buildCark(rules, tier, rng)
          : buildIsin(rules, tier, rng);
    if (puzzle !== null) return puzzle;
  }
  throw new Error(`denkilit: ${mode}/${tier} üretimi yakınsamadı`);
}
