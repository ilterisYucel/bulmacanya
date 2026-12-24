/**
 * glossyChip — parlak dolgun çip çizimi (Pixi Graphics, Denkilit çip dili).
 *
 * Gövde (taban renk) + alt gölge (kabartma) + üst ışık lekesi + parlak kenar
 * halkası. DesenÇarkı (şekil çipleri) ve SözKilit (harf çipleri) kullanır.
 */
import type { Graphics } from "pixi.js";

/** İki rengi `amount` (0..1) oranında karıştırır (0 = a, 1 = b). */
export function mixColor(color: number, target: number, amount: number): number {
  const cr = (color >> 16) & 0xff;
  const cg = (color >> 8) & 0xff;
  const cb = color & 0xff;
  const tr = (target >> 16) & 0xff;
  const tg = (target >> 8) & 0xff;
  const tb = target & 0xff;
  const r = Math.round(cr + (tr - cr) * amount);
  const g = Math.round(cg + (tg - cg) * amount);
  const b = Math.round(cb + (tb - cb) * amount);
  return (r << 16) | (g << 8) | b;
}

/**
 * Dolgun parlak çip çizer (merkez cx/cy, yarıçap radius, taban renk base).
 * Kenar halkası ve ışık lekesi gövde içinde kalır (komşu çiplerle çakışmaz).
 */
export function drawGlossyChip(
  g: Graphics,
  cx: number,
  cy: number,
  radius: number,
  base: number,
  highlight = 0.3,
): void {
  g.circle(cx, cy, radius).fill({ color: base });
  g.circle(cx, cy + radius * 0.28, radius * 0.62).fill({
    color: 0x000000,
    alpha: 0.1,
  });
  g.circle(cx, cy - radius * 0.3, radius * 0.54).fill({
    color: 0xffffff,
    alpha: highlight,
  });
  g.circle(cx, cy, radius * 0.92).stroke({
    width: Math.max(1, radius * 0.16),
    color: mixColor(base, 0xffffff, 0.55),
    alpha: 0.95,
  });
}
