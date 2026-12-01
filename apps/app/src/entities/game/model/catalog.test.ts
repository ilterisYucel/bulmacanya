import { describe, expect, test } from "bun:test";
import { GAME_CATALOG, visibleGames } from "./catalog";

describe("game catalog — kayıt filtresi (ANA-EKRAN FR-4.5, AK-4.2)", () => {
  test("katalog yedi oyun içerir", () => {
    expect(GAME_CATALOG.map((game) => game.id)).toEqual([
      "shapetris",
      "game7",
      "dusenin-dostu",
      "isinci",
      "cilingir",
      "desen-carki",
      "ezberci",
    ]);
  });

  test("yalnız kayıtlı oyunlar görünür, katalog sırası korunur", () => {
    expect(visibleGames(["game7", "shapetris"]).map((game) => game.id)).toEqual([
      "shapetris",
      "game7",
    ]);
  });

  test("hiç kayıt yoksa boş döner", () => {
    expect(visibleGames([])).toEqual([]);
  });
});
