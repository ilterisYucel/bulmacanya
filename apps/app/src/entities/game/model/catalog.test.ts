import { describe, expect, test } from "bun:test";
import { SKILL_IDS, type SkillId } from "../../skill";
import { GAME_CATALOG, gameSkills, visibleGames } from "./catalog";

describe("game catalog — kayıt filtresi (ANA-EKRAN FR-4.5, AK-4.2)", () => {
  test("katalog on üç oyun içerir", () => {
    expect(GAME_CATALOG.map((game) => game.id)).toEqual([
      "shapetris",
      "game7",
      "dusenin-dostu",
      "isinci",
      "cilingir",
      "desen-carki",
      "ezberci",
      "tas-ustasi",
      "denkilit",
      "denklem-kurdu",
      "dilliduduk",
      "tetro-slot",
      "robo-kod",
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

describe("game catalog — skill etiketleri (SKILL-SISTEMI K2/K3)", () => {
  test("her oyun ≥1 skill taşır; id tanımlı, tekrar yok, 0 < weight ≤ 1", () => {
    for (const game of GAME_CATALOG) {
      expect(game.skills.length).toBeGreaterThan(0);
      const seen = new Set<SkillId>();
      for (const skill of game.skills) {
        expect(SKILL_IDS).toContain(skill.id);
        expect(seen.has(skill.id)).toBe(false);
        seen.add(skill.id);
        expect(skill.weight).toBeGreaterThan(0);
        expect(skill.weight).toBeLessThanOrEqual(1);
      }
    }
  });

  test("onaylı katsayı matrisi (2026-12-22)", () => {
    const matrix = Object.fromEntries(
      GAME_CATALOG.map((game) => [game.id, game.skills]),
    );
    expect(matrix).toEqual({
      shapetris: [
        { id: "zeka", weight: 1 },
        { id: "dikkat", weight: 0.6 },
        { id: "refleks", weight: 0.2 },
      ],
      game7: [
        { id: "kelime", weight: 1 },
        { id: "refleks", weight: 0.5 },
        { id: "dikkat", weight: 0.3 },
      ],
      "dusenin-dostu": [
        { id: "refleks", weight: 1 },
        { id: "dikkat", weight: 0.5 },
      ],
      isinci: [
        { id: "zeka", weight: 0.8 },
        { id: "hafiza", weight: 0.7 },
        { id: "dikkat", weight: 0.5 },
      ],
      cilingir: [
        { id: "kelime", weight: 1 },
        { id: "zeka", weight: 0.6 },
      ],
      "desen-carki": [
        { id: "dikkat", weight: 1 },
        { id: "hafiza", weight: 0.6 },
        { id: "zeka", weight: 0.4 },
      ],
      ezberci: [
        { id: "hafiza", weight: 1 },
        { id: "kelime", weight: 0.5 },
      ],
      "tas-ustasi": [
        { id: "hesaplama", weight: 1 },
        { id: "zeka", weight: 0.5 },
      ],
      denkilit: [
        { id: "hesaplama", weight: 1 },
        { id: "dikkat", weight: 0.5 },
      ],
      "denklem-kurdu": [
        { id: "hesaplama", weight: 1 },
        { id: "zeka", weight: 0.6 },
        { id: "kelime", weight: 0.3 },
      ],
      dilliduduk: [
        { id: "kelime", weight: 1 },
        { id: "hafiza", weight: 0.6 },
        { id: "zeka", weight: 0.3 },
      ],
      "tetro-slot": [
        { id: "zeka", weight: 1 },
        { id: "hafiza", weight: 0.4 },
        { id: "dikkat", weight: 0.3 },
      ],
      "robo-kod": [
        { id: "zeka", weight: 1 },
        { id: "dikkat", weight: 0.3 },
      ],
    });
  });

  test("gameSkills katalogdan okur; bilinmeyen oyun → boş", () => {
    expect(gameSkills("shapetris")[0]).toEqual({ id: "zeka", weight: 1 });
    expect(gameSkills("bilinmeyen")).toEqual([]);
  });
});
