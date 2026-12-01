/**
 * Oyun kataloğu (ANA-EKRAN K8/FR-4.5).
 * Metadata app'te statiktir; yalnız shell'e kayıtlı oyunlar render edilir.
 */
import type { IconName } from "@bulmacanya/ui";
import type { TrKey } from "../../../shared/lib";

export type GameId =
  | "shapetris"
  | "game7"
  | "dusenin-dostu"
  | "isinci"
  | "cilingir"
  | "desen-carki"
  | "ezberci";

export interface GameInfo {
  id: GameId;
  titleKey: TrKey;
  descriptionKey: TrKey;
  icon: IconName;
}

export const GAME_CATALOG: readonly GameInfo[] = [
  {
    id: "shapetris",
    titleKey: "games.shapetris.title",
    descriptionKey: "games.shapetris.description",
    icon: "tetromino",
  },
  {
    id: "game7",
    titleKey: "games.game7.title",
    descriptionKey: "games.game7.description",
    icon: "balloon",
  },
  {
    id: "dusenin-dostu",
    titleKey: "games.dusenin-dostu.title",
    descriptionKey: "games.dusenin-dostu.description",
    icon: "climber",
  },
  {
    id: "isinci",
    titleKey: "games.isinci.title",
    descriptionKey: "games.isinci.description",
    icon: "bolt",
  },
  {
    id: "cilingir",
    titleKey: "games.cilingir.title",
    descriptionKey: "games.cilingir.description",
    icon: "lock",
  },
  {
    id: "desen-carki",
    titleKey: "games.desen-carki.title",
    descriptionKey: "games.desen-carki.description",
    icon: "puzzle",
  },
  {
    id: "ezberci",
    titleKey: "games.ezberci.title",
    descriptionKey: "games.ezberci.description",
    icon: "hint",
  },
];

/** Katalog ∩ kayıtlı modüller; katalog sırası korunur. */
export function visibleGames(registered: readonly string[]): GameInfo[] {
  const ids = new Set(registered);
  return GAME_CATALOG.filter((game) => ids.has(game.id));
}
