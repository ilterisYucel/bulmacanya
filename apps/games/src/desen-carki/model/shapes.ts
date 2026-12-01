/**
 * shapes — DesenÇarkı şekil seti (SAF, veri).
 *
 * Yedi basit geometrik glif. Hepsi UI'da AYNI kutuya normalize edilerek çizilir
 * (optik eş boyut) — küçük chip'lerde "kare büyük, L küçük" tutarsızlığı olmaz.
 */
export type ShapeId =
  | "daire"
  | "cember"
  | "kare"
  | "ucgen"
  | "elmas"
  | "yildiz"
  | "arti";

export const SHAPES: readonly ShapeId[] = [
  "daire",
  "cember",
  "kare",
  "ucgen",
  "elmas",
  "yildiz",
  "arti",
];

/** Lejant için unicode karşılığı (UI gösterir). */
export const SHAPE_GLYPH: Record<ShapeId, string> = {
  daire: "●",
  cember: "○",
  kare: "■",
  ucgen: "▲",
  elmas: "◆",
  yildiz: "★",
  arti: "✚",
};
