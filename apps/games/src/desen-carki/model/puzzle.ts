/**
 * puzzle — DesenÇarkı çekirdeği: yoğun eş merkezli halkalar + ana yön ışınları (SAF).
 *
 * - Halka r'de `slotsFor(r) = 8·(r+2)` yuva (16, 24, 32, 40) — halkalar tam dolu;
 *   sayılar 4'ün katı → K/G/D/B ışınları her halkada tam hizalanır.
 * - Işın yönü sabit ekran açısı: K (kuzey, üst), G (güney, alt), D (doğu, sağ),
 *   B (batı, sol). Yuva: `raySlot(ray, n) = d·n/4` (K 0, D n/4, G n/2, B 3n/4).
 * - Işın tamam: tüm halkalarda o ışının yuvası hedef şekli gösterir.
 *
 * Dönüş kuralı: `slotShape(p, rot, r, slot) = shapes[r][(slot + rot) % slots[r]]`.
 *
 * Üretim (K8): her halkada φ_r seçilir, her ışının hedef şekli `(raySlot + φ_r)`
 * yuvasına yazılır, kalan yuvalar doldurulur. Dönüşler tersinir → her bölüm
 * çözülebilir (AK-1.1).
 *
 * Tuzak (K11 — R2): halka başına tek dönüş değişkeni olduğundan ışınlar aynı φ'de
 * çözülür; zorluk "yanlış eşleşme"den gelir. Orta/Zor'da ψ ≠ φ dönüşünde
 * **son ışın hariç** tüm ışın hedefleri yerleştirilir; son ışının ψ yuvası
 * bilerek yanlış bırakılır. Kolay tuzaksızdır (onboarding — 2 ışın zaten
 * "bir yön yetmez" dersini doğal verir).
 */
import { SHAPES, type ShapeId } from "./shapes";

export type { ShapeId } from "./shapes";

export type DesenTier = "kolay" | "orta" | "zor";
export type DesenMode = "acik" | "gizli" | "turbo";
export type RayKind = "kuzey" | "guney" | "dogu" | "bati";

/** Halka r için yuva sayısı — 4'ün katı (ışın hizası için), iç halka 16. */
export function slotsFor(ring: number): number {
  return 8 * (ring + 2);
}

/** Işının ekran açısı çarpanı: K 0 (üst), D 1 (sağ), G 2 (alt), B 3 (sol). */
export const RAY_OFFSET: Record<RayKind, number> = {
  kuzey: 0,
  dogu: 1,
  guney: 2,
  bati: 3,
};

/** Işının bir uçtaki yuva indeksi (halka yuva sayısı `n`). */
export function raySlot(ray: RayKind, n: number): number {
  return (RAY_OFFSET[ray] * n) / 4;
}

export interface TierRules {
  rings: number;
  rays: readonly RayKind[];
  /** K11 (R2): tuzak dönüşü üretilsin mi (kolay tuzaksız). */
  trap: boolean;
}

export const TIER_RULES: Record<DesenTier, TierRules> = {
  kolay: { rings: 3, rays: ["kuzey", "guney"], trap: false },
  orta: { rings: 3, rays: ["kuzey", "guney", "dogu"], trap: true },
  zor: { rings: 4, rays: ["kuzey", "guney", "dogu", "bati"], trap: true },
};

export interface Puzzle {
  tier: DesenTier;
  rings: number;
  rays: RayKind[];
  /** Halka başına yuva sayısı (`slotsFor`). */
  slots: number[];
  /** [halka][yuva] şekil. */
  shapes: ShapeId[][];
  /** Işın başına hedef şekil (kullanılmayan ışınlarda da dolu). */
  targets: Record<RayKind, ShapeId>;
  /** Çözüm dönüşleri (halka başına). */
  solution: number[];
  /** Kademe tuzağı: halka başına yanlış dönüş (kolay'da null). */
  traps: (number | null)[];
  /** Başlangıç dönüşleri (çözülmemiş). */
  initial: number[];
}

/** Deterministik RNG (diğer oyunlarla aynı desen). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const pool = [...items];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  return pool;
}

function randomShape(rng: () => number): ShapeId {
  return SHAPES[Math.floor(rng() * SHAPES.length)]!;
}

/** Tuzak dönüşü: verilen ışınların yuvaları tamamen boşta olan ψ (yoksa null). */
function pickTrapRotation(
  rng: () => number,
  n: number,
  solution: number,
  rays: readonly RayKind[],
  used: ReadonlySet<number>,
): number | null {
  const candidates = shuffle(
    Array.from({ length: n }, (_, i) => i).filter((psi) => psi !== solution),
    rng,
  );
  for (const psi of candidates) {
    const free = rays.every((ray) => !used.has((raySlot(ray, n) + psi) % n));
    if (free) return psi;
  }
  return null;
}

/** Tuzakta kalan (son) ışının ψ'de yanlış kalmasını garanti et. */
function breakLastRay(
  ring: ShapeId[],
  used: ReadonlySet<number>,
  ray: RayKind,
  rotation: number,
  n: number,
  target: ShapeId,
  rng: () => number,
): void {
  const slot = (raySlot(ray, n) + rotation) % n;
  if (used.has(slot)) return; // başka bir hedef tarafından dolu → eşleşemez
  if (ring[slot] === target) {
    let replacement = randomShape(rng);
    while (replacement === target) replacement = randomShape(rng);
    ring[slot] = replacement;
  }
}

/** `tier` + rng ile deterministik, garantili çözülebilir bulmaca. */
export function generatePuzzle(tier: DesenTier, rng: () => number): Puzzle {
  const rules = TIER_RULES[tier];
  const pool = shuffle(SHAPES, rng);
  const targets: Record<RayKind, ShapeId> = {
    kuzey: pool[0]!,
    guney: pool[1]!,
    dogu: pool[2]!,
    bati: pool[3]!,
  };

  const slots: number[] = [];
  const shapes: ShapeId[][] = [];
  const solution: number[] = [];
  const traps: (number | null)[] = [];

  for (let r = 0; r < rules.rings; r++) {
    const n = slotsFor(r);
    slots.push(n);
    const ring = Array.from({ length: n }, () => randomShape(rng));
    const used = new Set<number>();
    const phi = Math.floor(rng() * n);
    const place = (ray: RayKind, rotation: number, shape: ShapeId): void => {
      const slot = (raySlot(ray, n) + rotation) % n;
      ring[slot] = shape;
      used.add(slot);
    };

    for (const ray of rules.rays) place(ray, phi, targets[ray]);

    let trap: number | null = null;
    if (rules.trap) {
      const trapRays = rules.rays.slice(0, -1);
      const lastRay = rules.rays[rules.rays.length - 1]!;
      const psi = pickTrapRotation(rng, n, phi, trapRays, used);
      if (psi !== null) {
        for (const ray of trapRays) place(ray, psi, targets[ray]);
        breakLastRay(ring, used, lastRay, psi, n, targets[lastRay], rng);
        trap = psi;
      }
    }

    shapes.push(ring);
    solution.push(phi);
    traps.push(trap);
  }

  const initial = slots.map((n) => Math.floor(rng() * n));
  const puzzle: Puzzle = {
    tier,
    rings: rules.rings,
    rays: [...rules.rays],
    slots,
    shapes,
    targets,
    solution,
    traps,
    initial,
  };
  // Başlangıç asla çözülmüş başlamaz (FR-1.5).
  for (let guard = 0; guard < 64 && isSolved(puzzle, initial); guard++) {
    const r = guard % rules.rings;
    initial[r] = (initial[r]! + 1) % slots[r]!;
  }
  return puzzle;
}

/** Halka `ring` üzerinde `rot` dönüşüyle `slot` açısal yuvasındaki şekil. */
export function slotShape(
  puzzle: Puzzle,
  rotations: readonly number[],
  ring: number,
  slot: number,
): ShapeId {
  const n = puzzle.slots[ring]!;
  const rot = rotations[ring] ?? 0;
  return puzzle.shapes[ring]![(slot + rot) % n]!;
}

/** Işın tamam: tüm halkalar o ışında hedef şekli gösterir. */
export function isRayComplete(
  puzzle: Puzzle,
  rotations: readonly number[],
  ray: RayKind,
): boolean {
  return rayRingMask(puzzle, rotations, ray).every(Boolean);
}

/** Işın için halka-halka doğruluk (segment ışıma). */
export function rayRingMask(
  puzzle: Puzzle,
  rotations: readonly number[],
  ray: RayKind,
): boolean[] {
  const target = puzzle.targets[ray];
  return Array.from({ length: puzzle.rings }, (_, ring) => {
    return slotShape(puzzle, rotations, ring, raySlot(ray, puzzle.slots[ring]!)) === target;
  });
}

export function isSolved(puzzle: Puzzle, rotations: readonly number[]): boolean {
  return puzzle.rays.every((ray) => isRayComplete(puzzle, rotations, ray));
}

/** `puzzle.rays` sırasıyla ışın tamamlanma maskesi. */
export function rayCompleteMask(
  puzzle: Puzzle,
  rotations: readonly number[],
): boolean[] {
  return puzzle.rays.map((ray) => isRayComplete(puzzle, rotations, ray));
}

/** Halka tüm hedef ışınlarında doğru mu (diğer halkalardan bağımsız). */
export function ringComplete(
  puzzle: Puzzle,
  rotations: readonly number[],
  ring: number,
): boolean {
  for (const ray of puzzle.rays) {
    if (slotShape(puzzle, rotations, ring, raySlot(ray, puzzle.slots[ring]!)) !== puzzle.targets[ray]) {
      return false;
    }
  }
  return true;
}

/** İpucu hedefi: tamam olmayan ilk halka; hepsi tamamsa null. */
export function hintRing(
  puzzle: Puzzle,
  rotations: readonly number[],
): number | null {
  for (let r = 0; r < puzzle.rings; r++) {
    if (!ringComplete(puzzle, rotations, r)) return r;
  }
  return null;
}

/** Halkayı adım adım döndür (kendi yuva sayısına göre mod). */
export function rotate(
  rotations: readonly number[],
  ring: number,
  delta: number,
  slots: number,
): number[] {
  const next = [...rotations];
  next[ring] = (((next[ring] ?? 0) + delta) % slots + slots) % slots;
  return next;
}
