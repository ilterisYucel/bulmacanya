/** HarfGüder ipucu türleri ve coin maliyetleri (K19) — shell `coinHintHost` kullanır. */
import type { Game7HintType } from "./api-types";

export type { Game7HintType };

/** Kelime sınıfı: harf vurgula 1, harf aç 2; kurtarma ipuçları 2 (README §7.3.2). */
export const HINT_COSTS: Record<Game7HintType, number> = {
  "game7.harf-vurgula": 1,
  "game7.harf-ac": 2,
  "game7.sure-ekle": 2,
  "game7.hak-iade": 2,
};
