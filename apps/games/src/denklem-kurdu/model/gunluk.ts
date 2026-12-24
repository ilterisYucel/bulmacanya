/**
 * gunluk — Günlük Denklem (SPEC UC-4 + K14/K15/K16, SAF).
 *
 * Günün her saati 1 bölüm (24 yuva); tohum = tarih + saat + kademe → herkes
 * aynı denklemi görür. Bulmaca Serisi motoruyla (GUNLUK_RULES) üretilir.
 * K16: Kolay kırık deseni günlük takvimden gelir — 24 saat = 8 paket ×
 * (sol · sağ · ikisi birden), paket içi sıra karışık; ardışık iki yuva aynı
 * desen olmaz ("ikisi birden" üst üste gelmez).
 */
import { GUNLUK_RULES, DAILY_SLOTS } from "./tiers";
import { mulberry32, pickIndex, seedFromString } from "./rng";
import { buildSerisi, type SerisiState } from "./serisi";
import type { KurduTier } from "./types";

export { DAILY_SLOTS };

export type KolayPattern = "left" | "right" | "both";

const KOLAY_PERMS: readonly (readonly KolayPattern[])[] = [
  ["left", "right", "both"],
  ["left", "both", "right"],
  ["right", "left", "both"],
  ["right", "both", "left"],
  ["both", "left", "right"],
  ["both", "right", "left"],
];

/**
 * Günlük Kolay 24 saatlik kırık deseni (K16): 8 sol · 8 sağ · 8 ikisi birden.
 * Yerel tarihe sabit tohumlu (herkes aynı); ardışık yuvalarda aynı desen yok.
 */
export function dailyKolayPatterns(date: string): KolayPattern[] {
  const rng = mulberry32(seedFromString(`denklem-kurdu.kolay-pattern.${date}`));
  const out: KolayPattern[] = [];
  let previous: KolayPattern | null = null;
  for (let group = 0; group < DAILY_SLOTS / 3; group++) {
    const options = KOLAY_PERMS.filter((perm) => perm[0] !== previous);
    const perm = options[pickIndex(rng, options.length)]!;
    out.push(...perm);
    previous = perm[perm.length - 1]!;
  }
  return out;
}

/** Yerel tarih (YYYY-MM-DD) — günlük tohumun tarih parçası. */
export function dailyDate(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Günlük tohum: tarih + saat yuvası + kademe. */
export function dailySeed(date: string, hour: number, tier: KurduTier): number {
  return seedFromString(`denklem-kurdu.${date}.${hour}.${tier}`);
}

/** Günlük Denklem: sabit tohumdan tek denklem (GUNLUK_RULES + Serisi motoru). */
export function createGunluk(
  tier: KurduTier,
  slot: number,
  date: string,
  hourLimit: number,
): SerisiState {
  const rng = mulberry32(dailySeed(date, slot, tier));
  const kolayPattern =
    tier === "kolay" ? dailyKolayPatterns(date)[slot % DAILY_SLOTS] : undefined;
  return buildSerisi("gunluk", tier, slot, rng, GUNLUK_RULES[tier], {
    hour: slot,
    date,
    hourLimit,
    kolayPattern,
  });
}
