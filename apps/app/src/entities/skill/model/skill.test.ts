import { describe, expect, test } from "bun:test";
import { GAME_CATALOG, type GameId } from "../../game";
import {
  BASE_SKILL_GAIN,
  SKILL_IDS,
  SKILL_LABEL_KEYS,
  SKILL_REWARDS,
  SKILLS,
  rewardLocked,
  rewardSkillForGame,
  rewardUnlocked,
  skillGain,
  skillGains,
  skillRank,
  skillTierMultiplier,
  type SkillId,
} from "./skill";

const TIERS = ["kolay", "orta", "zor", "uzman"] as const;
const MAX_GAIN = Math.ceil(BASE_SKILL_GAIN * 1 * 2.5);

describe("skill — tanım (UC-1)", () => {
  test("G1: altı skill sabit ve sıralı", () => {
    expect(SKILL_IDS).toEqual(["zeka", "dikkat", "refleks", "hafiza", "hesaplama", "kelime"]);
    expect(SKILLS.map((skill) => skill.id)).toEqual([...SKILL_IDS]);
    for (const id of SKILL_IDS) expect(SKILL_LABEL_KEYS[id]).toBe(`profile.${id}`);
  });

  test("her skill'in ikonu var (K11)", () => {
    expect(Object.fromEntries(SKILLS.map((skill) => [skill.id, skill.icon]))).toEqual({
      zeka: "brain",
      dikkat: "eye",
      refleks: "bolt",
      hafiza: "cards",
      hesaplama: "calculator",
      kelime: "book",
    });
  });
});

describe("skill — rütbeler (K12)", () => {
  test("eşikler: Çaylak 0-24 · Amatör 25-49 · Usta 50-74 · Efsane 75-99 · MAX 100", () => {
    const at = (value: number) => skillRank(value).id;
    expect(at(0)).toBe("caylak");
    expect(at(24)).toBe("caylak");
    expect(at(25)).toBe("amator");
    expect(at(49)).toBe("amator");
    expect(at(50)).toBe("usta");
    expect(at(74)).toBe("usta");
    expect(at(75)).toBe("efsane");
    expect(at(99)).toBe("efsane");
    expect(at(100)).toBe("max");
    expect(at(150)).toBe("max");
    expect(skillRank(50).labelKey).toBe("profile.rank.usta");
  });

  test("monotonluk: değer arttıkça rütbe gerilemez; negatif/NaN Çaylak", () => {
    const order = ["caylak", "amator", "usta", "efsane", "max"];
    let previous = 0;
    for (let value = 0; value <= 100; value++) {
      const index = order.indexOf(skillRank(value).id);
      expect(index).toBeGreaterThanOrEqual(previous);
      previous = index;
    }
    expect(skillRank(-5).id).toBe("caylak");
    expect(skillRank(Number.NaN).id).toBe("caylak");
  });
});

describe("skill — matematik (UC-2)", () => {
  test("tier çarpanları: kolay 1 · orta 1.5 · zor 2 · uzman 2.5; bilinmeyen 0", () => {
    expect(skillTierMultiplier("kolay")).toBe(1);
    expect(skillTierMultiplier("orta")).toBe(1.5);
    expect(skillTierMultiplier("zor")).toBe(2);
    expect(skillTierMultiplier("uzman")).toBe(2.5);
    expect(skillTierMultiplier("bilinmeyen")).toBe(0);
    expect(skillTierMultiplier("")).toBe(0);
  });

  test("G1 determinizm: aynı girdi aynı haritayı verir", () => {
    for (const game of GAME_CATALOG) {
      for (const tier of TIERS) {
        expect(skillGains(game.id, tier)).toEqual(skillGains(game.id, tier));
      }
    }
  });

  test("G2 sınır: tüm oyun × tier kazanımları 0..MAX_GAIN arası tam sayı", () => {
    for (const game of GAME_CATALOG) {
      for (const tier of TIERS) {
        const gains = skillGains(game.id, tier);
        expect(Object.keys(gains).sort()).toEqual([...SKILL_IDS].sort());
        for (const id of SKILL_IDS) {
          const gain = gains[id];
          expect(Number.isInteger(gain)).toBe(true);
          expect(gain).toBeGreaterThanOrEqual(0);
          expect(gain).toBeLessThanOrEqual(MAX_GAIN);
        }
      }
    }
  });

  test("G3 monotonluk: tier arttıkça kazanç azalmaz", () => {
    for (const game of GAME_CATALOG) {
      for (const id of SKILL_IDS) {
        const values = TIERS.map((tier) => skillGains(game.id, tier)[id]);
        for (let i = 1; i < values.length; i++) {
          expect(values[i]!).toBeGreaterThanOrEqual(values[i - 1]!);
        }
      }
    }
  });

  test("G3 monotonluk: ağırlık arttıkça kazanç azalmaz", () => {
    for (const tier of TIERS) {
      let previous = 0;
      for (let step = 0; step <= 10; step++) {
        const gain = skillGain(step / 10, tier);
        expect(gain).toBeGreaterThanOrEqual(previous);
        previous = gain;
      }
    }
  });

  test("G4 100 simülasyonu: birincil ağırlık 1.0 → kolay 100, orta 50, zor 50, uzman 34 bölüm", () => {
    const expected: Record<(typeof TIERS)[number], number> = {
      kolay: 100,
      orta: 50,
      zor: 50,
      uzman: 34,
    };
    for (const game of GAME_CATALOG) {
      const primary = game.skills.reduce((a, b) => (b.weight > a.weight ? b : a));
      for (const tier of TIERS) {
        const gain = skillGains(game.id, tier)[primary.id];
        expect(gain).toBeGreaterThan(0);
        let total = 0;
        let levels = 0;
        while (total < 100) {
          total += gain;
          levels++;
        }
        expect(levels).toBe(Math.ceil(100 / gain));
        if (primary.weight === 1) expect(levels).toBe(expected[tier]);
      }
    }
  });

  test("G4 YolGezer (birincil 0.8): kolay/orta +1, zor/uzman +2 → 100/100/50/50 bölüm", () => {
    const primary = GAME_CATALOG.find((game) => game.id === "isinci")!.skills[0];
    const levels = TIERS.map((tier) => {
      const gain = skillGains("isinci", tier)[primary!.id];
      return Math.ceil(100 / gain);
    });
    expect(levels).toEqual([100, 100, 50, 50]);
  });

  test("G5 bilinmeyen tier/game ve geçersiz ağırlık → 0", () => {
    const zero = Object.fromEntries(SKILL_IDS.map((id) => [id, 0])) as Record<SkillId, number>;
    expect(skillGains("shapetris", "yok")).toEqual(zero);
    expect(skillGains("olmayan-oyun" as GameId, "kolay")).toEqual(zero);
    expect(skillGain(0, "kolay")).toBe(0);
    expect(skillGain(-1, "kolay")).toBe(0);
    expect(skillGain(Number.NaN, "kolay")).toBe(0);
  });

  test("G5 ödül: dikkat 100 → tetro-slot; zeka 100 → robo-kod; eşik 100", () => {
    expect(SKILL_REWARDS).toEqual({
      dikkat: { gameId: "tetro-slot", threshold: 100 },
      zeka: { gameId: "robo-kod", threshold: 100 },
    });
    expect(rewardUnlocked("dikkat", 100)).toBe(true);
    expect(rewardUnlocked("dikkat", 99)).toBe(false);
    for (const id of SKILL_IDS) {
      if (id !== "dikkat" && id !== "zeka") expect(rewardUnlocked(id, 100)).toBe(false);
    }
    const rewards = { zeka: { gameId: "odul-oyun", threshold: 100 } };
    expect(rewardUnlocked("zeka", 99, rewards)).toBe(false);
    expect(rewardUnlocked("zeka", 100, rewards)).toBe(true);
    expect(rewardUnlocked("kelime", 100, rewards)).toBe(false);
  });

  test("G5 ödül kilidi: rewardSkillForGame + rewardLocked (eşik/flag)", () => {
    expect(rewardSkillForGame("tetro-slot")).toBe("dikkat");
    expect(rewardSkillForGame("robo-kod")).toBe("zeka");
    expect(rewardSkillForGame("shapetris")).toBeNull();

    // Ödül oyunu değil → hiç kilitli değil.
    expect(rewardLocked("shapetris", { dikkat: 0 })).toBe(false);
    // Dikkat < 100 → kilitli; 100 → açık.
    expect(rewardLocked("tetro-slot", { dikkat: 99 })).toBe(true);
    expect(rewardLocked("tetro-slot", { dikkat: 100 })).toBe(false);
    expect(rewardLocked("tetro-slot", undefined)).toBe(true);
    // Başka skill 100 olsa da kilidi açmaz.
    expect(rewardLocked("tetro-slot", { dikkat: 0, zeka: 100 })).toBe(true);
    // RoboKod: zeka 100 → açık; dikkat 100 → kilitli.
    expect(rewardLocked("robo-kod", { zeka: 99 })).toBe(true);
    expect(rewardLocked("robo-kod", { zeka: 100 })).toBe(false);
    expect(rewardLocked("robo-kod", { zeka: 0, dikkat: 100 })).toBe(true);
    // Özel harita: gameId eşleşmesi.
    const rewards = { zeka: { gameId: "odul-oyun", threshold: 100 } };
    expect(rewardSkillForGame("odul-oyun", rewards)).toBe("zeka");
    expect(rewardLocked("odul-oyun", { zeka: 50 }, rewards)).toBe(true);
    expect(rewardLocked("odul-oyun", { zeka: 100 }, rewards)).toBe(false);
  });
});
