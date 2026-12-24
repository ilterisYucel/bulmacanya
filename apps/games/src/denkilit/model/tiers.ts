/** Denkilit kademe kuralları (SPEC K4 + K28) — tek kaynak. */
import type { DenkMode, DenkOp, DenkTier, ReaderDir } from "./types";

export interface DenkRayRule {
  dir: ReaderDir;
  op: DenkOp;
}

export interface DenkRule {
  rings: number;
  maxValue: number;
  minTarget: number;
  maxTarget: number;
  /** denklem: çözüm işaret kuralı (`plus` / karışık / karışık + en az bir `−`); cark: çözüm ifadesi. */
  ops: "plus" | "mixed" | "mixed-required-minus";
  /** isin: ışınlar (kademenin ışın sayısı = uzunluk). */
  rays: readonly DenkRayRule[];
  /** isin: ψ çeldirici üretilsin mi. */
  trap: boolean;
}

export const TIER_RULES: Record<DenkMode, Record<DenkTier, DenkRule>> = {
  denklem: {
    kolay: {
      rings: 3,
      maxValue: 6,
      minTarget: 3,
      maxTarget: 18,
      ops: "plus",
      rays: [],
      trap: false,
    },
    orta: {
      rings: 4,
      maxValue: 9,
      minTarget: 2,
      maxTarget: 27,
      ops: "mixed",
      rays: [],
      trap: false,
    },
    zor: {
      rings: 5,
      maxValue: 9,
      minTarget: 3,
      maxTarget: 36,
      ops: "mixed-required-minus",
      rays: [],
      trap: false,
    },
  },
  cark: {
    kolay: {
      rings: 5,
      maxValue: 6,
      minTarget: 2,
      maxTarget: 15,
      ops: "mixed",
      rays: [],
      trap: false,
    },
    orta: {
      rings: 7,
      maxValue: 9,
      minTarget: 2,
      maxTarget: 27,
      ops: "mixed",
      rays: [],
      trap: false,
    },
    zor: {
      rings: 7,
      maxValue: 12,
      minTarget: 3,
      maxTarget: 40,
      ops: "mixed-required-minus",
      rays: [],
      trap: false,
    },
  },
  isin: {
    kolay: {
      rings: 3,
      maxValue: 9,
      minTarget: 0,
      maxTarget: 0,
      ops: "plus",
      rays: [
        { dir: "kuzey", op: "+" },
        { dir: "guney", op: "-" },
      ],
      trap: false,
    },
    orta: {
      rings: 3,
      maxValue: 9,
      minTarget: 0,
      maxTarget: 0,
      ops: "plus",
      rays: [
        { dir: "kuzey", op: "+" },
        { dir: "guney", op: "-" },
        { dir: "dogu", op: "+" },
      ],
      trap: true,
    },
    zor: {
      rings: 4,
      maxValue: 9,
      minTarget: 0,
      maxTarget: 0,
      ops: "plus",
      rays: [
        { dir: "kuzey", op: "+" },
        { dir: "guney", op: "-" },
        { dir: "dogu", op: "+" },
        { dir: "bati", op: "-" },
      ],
      trap: true,
    },
  },
};

export const DENK_MODES: readonly DenkMode[] = ["denklem", "cark", "isin"];
export const DENK_TIERS: readonly DenkTier[] = ["kolay", "orta", "zor"];

export function isDenkMode(value: unknown): value is DenkMode {
  return typeof value === "string" && (DENK_MODES as readonly string[]).includes(value);
}

export function isDenkTier(value: unknown): value is DenkTier {
  return typeof value === "string" && (DENK_TIERS as readonly string[]).includes(value);
}

/** Yuva sayısı: denklem/cark 6+4r; isin 4(r+2) — 8/12/16/20, 4'e bölünür (kardinal ışın). */
export function slotsFor(mode: DenkMode, ring: number): number {
  return mode === "isin" ? 4 * (ring + 2) : 6 + 4 * ring;
}

/** `cark` operatör bandı genişliği (token) — sayı bandı 1.0. */
export const OP_BAND = 0.62;

/** `cark` operatör halkası mı (tek parite)? */
export function isOpRing(mode: DenkMode, ring: number): boolean {
  return mode === "cark" && ring % 2 === 1;
}

/** Halka bant genişliği (token): sayı bandı 1.0, cark op bandı 0.62. */
export function bandWidth(mode: DenkMode, ring: number): number {
  return isOpRing(mode, ring) ? OP_BAND : 1.0;
}

/** İç halka yarıçapı / token: isin 1.28 (8 yuvalı iç halka); diğerleri 1.0. */
export function innerUnitsFor(mode: DenkMode): number {
  return mode === "isin" ? 1.28 : 1.0;
}

/** Halka merkezinin token cinsinden yarıçapı (bant genişliklerinden kümülatif). */
export function ringCenterUnits(mode: DenkMode, ring: number): number {
  let r = innerUnitsFor(mode);
  for (let i = 1; i <= ring; i++) {
    r += (bandWidth(mode, i - 1) + bandWidth(mode, i)) / 2;
  }
  return r;
}

/** Toplam dış yarıçap (token): son halka merkezi + yarım bant + 0.5 pay. */
export function outerUnitsFor(mode: DenkMode, rings: number): number {
  return ringCenterUnits(mode, rings - 1) + bandWidth(mode, rings - 1) / 2 + 0.5;
}
