/**
 * hints — ipucu karar mantığı (UC-7, K17). SAF; DOM/Pixi YOK.
 *
 * - `isHintValid`: ipucunun bu mod/faz/kademede kullanılabilirliği.
 * - `hintTarget`: rota ipucusunun vurgulayacağı kutu — oyuncunun üstünde,
 *   kullanılmamış, en yakın ROTOR (G3: tırmanış çapası yalnız rotor).
 *
 * Karar COIN/reklam değildir — onay `HintHost.grant` ile shell'de (K17).
 */
import type { Brick, Difficulty, GameState } from "./types";

export type DuseninDostuHintType = "dusenin-dostu.rota-goster" | "dusenin-dostu.yavas-zaman";

/** Labirent sınıfı ipucu maliyetleri (K19): rota 2 · yavaş zaman 1. */
export const HINT_COSTS: Record<DuseninDostuHintType, number> = {
  "dusenin-dostu.rota-goster": 2,
  "dusenin-dostu.yavas-zaman": 1,
};

/** İpucu bu durumda kullanılabilir mi? */
export function isHintValid(
  hintType: DuseninDostuHintType,
  phase: "playing" | "victory" | "gameover",
  difficulty: Difficulty,
): boolean {
  if (phase !== "playing") return false;
  if (hintType === "dusenin-dostu.rota-goster") return true;
  return hintType === "dusenin-dostu.yavas-zaman"; // K19: her kademede listelenir
}

/** Rota ipucusunun hedefi. */
export function hintTarget(state: GameState): Brick | null {
  return (
    state.bricks
      .filter(
        (b) =>
          (b.kind === "rotor-cw" || b.kind === "rotor-ccw") &&
          !b.used &&
          b.y < state.player.y,
      )
      .sort((a, b) => b.y - a.y)[0] ?? null
  );
}
