/** DenklemKurdu kademe kuralları (SPEC K6 + K14) — tek kaynak. */
import type { KurduMode, KurduOp, KurduTier } from "./types";

export interface KelimeRule {
  /** Kelime havuzu kademesi (`WordTier`). */
  wordTier: "kolay" | "orta" | "zor";
  /** Denklemdeki işaret sayısı (K14: kolay/orta 1, zor 2). */
  opCount: number;
  maxValue: number;
  optionCount: number;
  /** Toplam yanlış hakkı (K3: 3). */
  wrongs: number;
  /** İzin verilen işaretler (K14). */
  opPool: readonly KurduOp[];
  /** Zor: en az bir × veya ÷ kullanılmalı. */
  requireMul: boolean;
}

export const KELIME_RULES: Record<KurduTier, KelimeRule> = {
  // maxValue 17: add 2..34 → RU alfabesi (33) dahil tüm harf kodları kapsanır.
  kolay: {
    wordTier: "kolay",
    opCount: 1,
    maxValue: 17,
    optionCount: 3,
    wrongs: 3,
    opPool: ["+", "-"],
    requireMul: false,
  },
  orta: {
    wordTier: "orta",
    opCount: 1,
    maxValue: 20,
    optionCount: 4,
    wrongs: 3,
    opPool: ["+", "-", "*"],
    requireMul: false,
  },
  zor: {
    wordTier: "zor",
    opCount: 2,
    maxValue: 12,
    optionCount: 4,
    wrongs: 3,
    opPool: ["+", "-", "*", "/"],
    requireMul: true,
  },
};

export interface SerisiRule {
  opCount: number;
  maxValue: number;
  minTarget: number;
  maxTarget: number;
  /** Başlangıçta kırılan işaret adedi üst sınırı (dokunma sayısı). */
  broken: number;
  /** Kırık sayısı alt sınırı (K16: broken aralığı [minBroken, broken] rastgele). */
  minBroken: number;
  minPar: number;
  clickMargin: number;
  /** İzin verilen işaretler (K14). */
  opPool: readonly KurduOp[];
  /** Çözümde en az bir × veya ÷ zorunlu mu. */
  requireMul: boolean;
  /** Çözümde en az bir ÷ zorunlu mu. */
  requireDiv: boolean;
  /** Günlük: sabit parantez şekli olasılığı (yalnız 3 işaretli). */
  parenChance: number;
}

export const SERISI_RULES: Record<KurduTier, SerisiRule> = {
  kolay: {
    opCount: 3,
    maxValue: 9,
    minTarget: 2,
    maxTarget: 12,
    broken: 2,
    minBroken: 2,
    minPar: 2,
    clickMargin: 4,
    opPool: ["+", "-"],
    requireMul: false,
    requireDiv: false,
    parenChance: 0,
  },
  orta: {
    opCount: 4,
    maxValue: 12,
    minTarget: 2,
    maxTarget: 24,
    broken: 3,
    minBroken: 3,
    minPar: 2,
    clickMargin: 2,
    opPool: ["+", "-", "*"],
    requireMul: true,
    requireDiv: false,
    parenChance: 0,
  },
  zor: {
    opCount: 5,
    maxValue: 15,
    minTarget: 3,
    maxTarget: 30,
    broken: 4,
    minBroken: 4,
    minPar: 3,
    clickMargin: 1,
    opPool: ["+", "-", "*", "/"],
    requireMul: true,
    requireDiv: true,
    parenChance: 0,
  },
};

export const GUNLUK_RULES: Record<KurduTier, SerisiRule> = {
  // K15: Kolay 2 işaret (+ −) — gerçek karar; Orta 3 işaret (+ − ×) + parantezli/parantezsiz;
  // Zor 4 işaret (+ − × ÷) + parantezli/parantezsiz.
  kolay: {
    opCount: 2,
    maxValue: 9,
    minTarget: 2,
    maxTarget: 16,
    broken: 2,
    minBroken: 1,
    minPar: 1,
    clickMargin: 3,
    opPool: ["+", "-"],
    requireMul: false,
    requireDiv: false,
    parenChance: 0,
  },
  orta: {
    opCount: 3,
    maxValue: 12,
    minTarget: 2,
    maxTarget: 24,
    broken: 3,
    minBroken: 2,
    minPar: 2,
    clickMargin: 2,
    opPool: ["+", "-", "*"],
    requireMul: true,
    requireDiv: false,
    parenChance: 0.5,
  },
  zor: {
    opCount: 4,
    maxValue: 15,
    minTarget: 3,
    maxTarget: 30,
    broken: 4,
    minBroken: 3,
    minPar: 2,
    clickMargin: 1,
    opPool: ["+", "-", "*", "/"],
    requireMul: true,
    requireDiv: false,
    parenChance: 0.5,
  },
};

export const KURDU_MODES: readonly KurduMode[] = ["kelime-avi", "islem-serisi", "gunluk"];
export const KURDU_TIERS: readonly KurduTier[] = ["kolay", "orta", "zor"];

/** Günlük seri: saat başına 1 bölüm, günde 24 yuva. */
export const DAILY_SLOTS = 24;

export function isKurduMode(value: unknown): value is KurduMode {
  return typeof value === "string" && (KURDU_MODES as readonly string[]).includes(value);
}

export function isKurduTier(value: unknown): value is KurduTier {
  return typeof value === "string" && (KURDU_TIERS as readonly string[]).includes(value);
}
