/**
 * hints — Ezberci ipucu yardımcıları (SAF). SPEC §5.4 (K51-K56).
 *
 * - `HINT_COSTS`: fiyatların TEK kaynağı (shell `coinHintHost` buradan bağlanır).
 * - `closedTiles`: ipucu hedefi olabilecek (açık olmayan) yuvalar.
 * - `hintAvailable`: kullanılabilirlik matrisi — UI buton durumu + modül reddi aynı kaynaktan.
 * İpuçları açma sayılmaz (K52): `opens`/pencere/skor bu yardımcılardan etkilenmez.
 */
import type { EzberMode } from "./words";

export type EzberHintType = "harf-goster" | "sis-kaldir" | "sure-ekle";

/** İpucu fiyatları (coin) — README §7.3.2 (Hafıza sınıfı: 1 standart, güçlü varyant 2). */
export const HINT_COSTS: Record<EzberHintType, number> = {
  "harf-goster": 1,
  "sis-kaldir": 2,
  "sure-ekle": 2,
};

/** Açık olmayan yuvalar (artan sırada). */
export function closedTiles(open: readonly number[], length: number): number[] {
  const set = new Set(open);
  const out: number[] = [];
  for (let i = 0; i < length; i++) if (!set.has(i)) out.push(i);
  return out;
}

export interface HintContext {
  phase: "playing" | "victory" | "gameover";
  mode: EzberMode;
  open: readonly number[];
  length: number;
  /** sis-kaldir bu kelimede kullanıldı mı (K54). */
  sisUsed: boolean;
  /** Süpürme aktif — girdi/ipucu kilitli (K11). */
  sweeping: boolean;
}

export function hintAvailable(ctx: HintContext): Record<EzberHintType, boolean> {
  const playing = ctx.phase === "playing" && !ctx.sweeping;
  const closed = closedTiles(ctx.open, ctx.length).length > 0;
  return {
    "harf-goster": playing && closed,
    "sis-kaldir": playing && closed && !ctx.sisUsed,
    "sure-ekle": playing && ctx.mode === "firtina",
  };
}
