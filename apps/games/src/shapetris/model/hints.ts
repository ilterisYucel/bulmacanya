/** Shapetris ipucu türleri ve coin maliyetleri (K19) — shell `coinHintHost` kullanır. */
export type ShapetrisHintType = "shapetris.kenar-temizle" | "shapetris.hucre-sil";

/** Görüntü oluşturma sınıfı: standart 1 coin (README §7.3.2). */
export const HINT_COSTS: Record<ShapetrisHintType, number> = {
  "shapetris.kenar-temizle": 1,
  "shapetris.hucre-sil": 1,
};
