/**
 * bot — fizik farkındalıklı, deterministik tırmanış politikası (G3, FR-13.21).
 *
 * Politika (her adımda, saf):
 * - Salınımda: yalnız oyuncu çapanın üstüne geçince karar ver (enerji boşa
 *   gitmesin); ip kopma riski yoksa EN YAKIN üst rotor (kısa ip = dar salınım,
 *   koridor dışına taşmaz).
 * - Havada/suda: menzilde ve oyuncunun üstünde olan en yakın rotor.
 * - Yerde: rotor yoksa zıpla (boşluğa tap).
 * - Taşlar tırmanış çapası DEĞİL (pasif sarkaç yükseklik üretmez) — yalnız
 *   rotorlar değerlendirilir; süsler bu yüzden yolu tıkamaz.
 *
 * `certifyClimb` (game.ts) bu politikayı gerçek `step` üzerinde koşturur.
 * Yan etkiler: YOK.
 */
import type { Brick, GameState, Input } from "./types";
import { attachRejection } from "./preview";

/** Tırmanış çapası olabilir mi? (taşlar pasif — yalnız rotor.) */
function isClimbAnchor(brick: Brick): boolean {
  return brick.kind === "rotor-cw" || brick.kind === "rotor-ccw";
}

/** Tek karar: hedefe götürecek en yakın üst rotoru seç; yoksa zıpla/bekle. */
export function botInput(state: GameState): Input | null {
  const anchor =
    state.rope === null
      ? null
      : (state.bricks.find((b) => b.id === state.rope!.brickId) ?? null);
  // Salınımın alt yarısında bekle — çapa yüksekliğini geçmeden karar verme.
  const canLook = state.phase !== "swing" || (anchor !== null && state.player.y < anchor.y);

  if (canLook) {
    let best: Brick | null = null;
    let bestDist = Number.POSITIVE_INFINITY;
    for (const brick of state.bricks) {
      if (!isClimbAnchor(brick) || brick.falling || brick.used) continue;
      if (state.rope !== null && brick.id === state.rope.brickId) continue;
      if (anchor !== null && brick.y >= anchor.y - 0.5) continue;
      if (brick.y > state.player.y + 0.3) continue;
      if (attachRejection(state, brick.id) !== null) continue;
      const dist = Math.hypot(brick.x - state.player.x, brick.y - state.player.y);
      if (dist < bestDist) {
        bestDist = dist;
        best = brick;
      }
    }
    if (best !== null) return { kind: "tap", brickId: best.id };
  }

  if (state.phase === "ground") return { kind: "tap", brickId: null };
  return null;
}
