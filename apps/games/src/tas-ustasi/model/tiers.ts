/** Denktaş kademe kuralları (SPEC K6/K17/K18/K19) — tek kaynak. */
import type { TasMode, TasTier } from "./types";

export interface ZincirRule {
  /** Matris boyutu — kademe merdiveni: 3 (3×3) · 4 (4×4) · 6 (6×6). */
  size: number;
  /** Tanık rotadaki sayı adedi (operatör = sayı − 1). */
  pathNumbers: number;
  maxValue: number;
  /** Tanık rotadaki çıkarma adedi. */
  witnessSubs: number;
  /** Tıklama payı: clickLimit = par + clickMargin (K24). */
  clickMargin: number;
  minTarget: number;
  maxTarget: number;
}

export const ZINCIR_RULES: Record<TasTier, ZincirRule> = {
  kolay: {
    size: 3,
    pathNumbers: 3,
    maxValue: 9,
    witnessSubs: 1,
    clickMargin: 4,
    minTarget: 8,
    maxTarget: 14,
  },
  orta: {
    size: 4,
    pathNumbers: 5,
    maxValue: 9,
    witnessSubs: 1,
    clickMargin: 2,
    minTarget: 14,
    maxTarget: 24,
  },
  zor: {
    size: 6,
    pathNumbers: 6,
    maxValue: 9,
    witnessSubs: 1,
    clickMargin: 1,
    minTarget: 28,
    maxTarget: 36,
  },
};

export interface AcTasRule {
  cols: number;
  rows: number;
  maxValue: number;
  hungryStart: number;
  /** Aşamalı hedefler (artan; son aşama = zafer). Tam eşitlikle (K27). */
  stages: readonly number[];
  /** K27: tahtadaki tuzak taş sayısı (yenilince yenisi gelmez). */
  traps: number;
}

export const AC_TAS_RULES: Record<TasTier, AcTasRule> = {
  kolay: {
    cols: 4,
    rows: 4,
    maxValue: 6,
    hungryStart: 2,
    stages: [10, 15],
    traps: 1,
  },
  orta: {
    cols: 5,
    rows: 5,
    maxValue: 9,
    hungryStart: 3,
    stages: [10, 15, 20],
    traps: 2,
  },
  zor: {
    cols: 5,
    rows: 5,
    maxValue: 9,
    hungryStart: 5,
    stages: [10, 15, 20, 30],
    traps: 3,
  },
};

export interface KirikRule {
  /** Dama matrisi boyutu (K25: 5×5 / 6×6 / 7×7). */
  size: number;
  /** Başlangıçta kırılan (çevrilen) işaret adedi üst sınırı. */
  broken: number;
  /** Kabul edilen en az çevirme — par alt sınırı. */
  minPar: number;
  maxValue: number;
  /** Tıklama payı: clickLimit = par + clickMargin (K25: 4/2/1). */
  clickMargin: number;
}

export const KIRIK_RULES: Record<TasTier, KirikRule> = {
  kolay: { size: 5, broken: 2, minPar: 2, maxValue: 9, clickMargin: 4 },
  orta: { size: 6, broken: 3, minPar: 2, maxValue: 9, clickMargin: 2 },
  zor: { size: 7, broken: 4, minPar: 3, maxValue: 9, clickMargin: 1 },
};

export const TAS_MODES: readonly TasMode[] = ["zincir", "kirik-tas", "ac-tas"];
export const TAS_TIERS: readonly TasTier[] = ["kolay", "orta", "zor"];

export function isTasMode(value: unknown): value is TasMode {
  return typeof value === "string" && (TAS_MODES as readonly string[]).includes(value);
}

export function isTasTier(value: unknown): value is TasTier {
  return typeof value === "string" && (TAS_TIERS as readonly string[]).includes(value);
}
