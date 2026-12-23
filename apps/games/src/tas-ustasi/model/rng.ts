/**
 * rng — deterministik rastgelelik (TaşUstası K7).
 * `Math.random` yasak: tahta/reçete üretimi tohum + adım sırasıyla birebir tekrarlanır.
 */

export class Rng {
  private a: number;

  constructor(seed: number) {
    this.a = seed >>> 0;
  }

  next(): number {
    this.a = (this.a + 0x6d2b79f5) >>> 0;
    let t = this.a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  clone(): Rng {
    const copy = new Rng(0);
    copy.a = this.a;
    return copy;
  }
}

/** [min, max] kapalı aralıkta tam sayı. */
export function randInt(rng: Rng, min: number, max: number): number {
  if (max <= min) return min;
  return min + Math.floor(rng.next() * (max - min + 1));
}

/** [0, length) aralığında indeks. */
export function pickIndex(rng: Rng, length: number): number {
  if (length <= 0) return 0;
  return Math.min(length - 1, Math.floor(rng.next() * length));
}

/** Fisher–Yates — girdiyi değiştirmez. */
export function shuffle<T>(rng: Rng, items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    const tmp = out[i]!;
    out[i] = out[j]!;
    out[j] = tmp;
  }
  return out;
}

/** Günlük mod tohumu: yerel tarihten YYYYMMDD tam sayısı. */
export function todaySeed(date: Date = new Date()): number {
  const y = date.getFullYear();
  const m = date.getMonth() + 1;
  const d = date.getDate();
  return y * 10000 + m * 100 + d;
}
