/**
 * Oyun kataloğu (ANA-EKRAN K8/FR-4.5; SKILL-SISTEMI K2/K3).
 * Metadata app'te statiktir; yalnız shell'e kayıtlı oyunlar render edilir.
 * Her oyun `skills` taşımak zorundadır (≥1, tanımlı SkillId, 0<weight≤1) —
 * katalog kontrat testi zorlar; yeni oyun ekleyen etiketi doldurur.
 */
import type { IconName } from "@bulmacanya/ui";
import type { TrKey } from "../../../shared/lib";
import type { SkillId, SkillWeight } from "../../skill/@x/game";

export type GameId =
  | "shapetris"
  | "game7"
  | "dusenin-dostu"
  | "isinci"
  | "cilingir"
  | "desen-carki"
  | "ezberci"
  | "tas-ustasi"
  | "denkilit"
  | "denklem-kurdu"
  | "dilliduduk"
  | "tetro-slot"
  | "robo-kod";

export interface GameInfo {
  id: GameId;
  titleKey: TrKey;
  descriptionKey: TrKey;
  icon: IconName;
  skills: readonly SkillWeight[];
}

export const GAME_CATALOG: readonly GameInfo[] = [
  {
    id: "shapetris",
    titleKey: "games.shapetris.title",
    descriptionKey: "games.shapetris.description",
    icon: "tetromino",
    skills: [
      { id: "zeka", weight: 1 },
      { id: "dikkat", weight: 0.6 },
      { id: "refleks", weight: 0.2 },
    ],
  },
  {
    id: "game7",
    titleKey: "games.game7.title",
    descriptionKey: "games.game7.description",
    icon: "balloon",
    skills: [
      { id: "kelime", weight: 1 },
      { id: "refleks", weight: 0.5 },
      { id: "dikkat", weight: 0.3 },
    ],
  },
  {
    id: "dusenin-dostu",
    titleKey: "games.dusenin-dostu.title",
    descriptionKey: "games.dusenin-dostu.description",
    icon: "climber",
    skills: [
      { id: "refleks", weight: 1 },
      { id: "dikkat", weight: 0.5 },
    ],
  },
  {
    id: "isinci",
    titleKey: "games.isinci.title",
    descriptionKey: "games.isinci.description",
    icon: "bolt",
    skills: [
      { id: "zeka", weight: 0.8 },
      { id: "hafiza", weight: 0.7 },
      { id: "dikkat", weight: 0.5 },
    ],
  },
  {
    id: "cilingir",
    titleKey: "games.cilingir.title",
    descriptionKey: "games.cilingir.description",
    icon: "lock",
    skills: [
      { id: "kelime", weight: 1 },
      { id: "zeka", weight: 0.6 },
    ],
  },
  {
    id: "desen-carki",
    titleKey: "games.desen-carki.title",
    descriptionKey: "games.desen-carki.description",
    icon: "puzzle",
    skills: [
      { id: "dikkat", weight: 1 },
      { id: "hafiza", weight: 0.6 },
      { id: "zeka", weight: 0.4 },
    ],
  },
  {
    id: "ezberci",
    titleKey: "games.ezberci.title",
    descriptionKey: "games.ezberci.description",
    icon: "hint",
    skills: [
      { id: "hafiza", weight: 1 },
      { id: "kelime", weight: 0.5 },
    ],
  },
  {
    id: "tas-ustasi",
    titleKey: "games.tas-ustasi.title",
    descriptionKey: "games.tas-ustasi.description",
    icon: "merge",
    skills: [
      { id: "hesaplama", weight: 1 },
      { id: "zeka", weight: 0.5 },
    ],
  },
  {
    id: "denkilit",
    titleKey: "games.denkilit.title",
    descriptionKey: "games.denkilit.description",
    icon: "dial",
    skills: [
      { id: "hesaplama", weight: 1 },
      { id: "dikkat", weight: 0.5 },
    ],
  },
  {
    id: "denklem-kurdu",
    titleKey: "games.denklem-kurdu.title",
    descriptionKey: "games.denklem-kurdu.description",
    icon: "wolf",
    skills: [
      { id: "hesaplama", weight: 1 },
      { id: "zeka", weight: 0.6 },
      { id: "kelime", weight: 0.3 },
    ],
  },
  {
    id: "dilliduduk",
    titleKey: "games.dilliduduk.title",
    descriptionKey: "games.dilliduduk.description",
    icon: "whistle",
    skills: [
      { id: "kelime", weight: 1 },
      { id: "hafiza", weight: 0.6 },
      { id: "zeka", weight: 0.3 },
    ],
  },
  {
    id: "tetro-slot",
    titleKey: "games.tetro-slot.title",
    descriptionKey: "games.tetro-slot.description",
    icon: "kasa-kolu",
    skills: [
      { id: "zeka", weight: 1 },
      { id: "hafiza", weight: 0.4 },
      { id: "dikkat", weight: 0.3 },
    ],
  },
  {
    id: "robo-kod",
    titleKey: "games.robo-kod.title",
    descriptionKey: "games.robo-kod.description",
    icon: "brain",
    skills: [
      { id: "zeka", weight: 1 },
      { id: "dikkat", weight: 0.3 },
    ],
  },
];

/** Katalog ∩ kayıtlı modüller; katalog sırası korunur. */
export function visibleGames(registered: readonly string[]): GameInfo[] {
  const ids = new Set(registered);
  return GAME_CATALOG.filter((game) => ids.has(game.id));
}

/** Oyunun skill ağırlıkları; bilinmeyen ID → boş (kazanım 0). */
export function gameSkills(gameId: string): readonly SkillWeight[] {
  return GAME_CATALOG.find((game) => game.id === gameId)?.skills ?? [];
}

export type { SkillId };
