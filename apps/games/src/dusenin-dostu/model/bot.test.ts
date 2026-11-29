/**
 * bot testleri — G3: fizik farkındalıklı sertifika + mod×zorluk matrisi.
 *
 * `botInput` gerçek `step` üzerinde koşar; sertifika edilen zincir oyun
 * motoruyla aynıdır. Tam matris (100 seed × 20 kat) `G3_FULL=1` ile açılır.
 */
import { describe, expect, test } from "bun:test";
import { botInput } from "./bot";
import { certifyClimb, createGame, step } from "./game";
import { DIFFICULTY_PARAMS } from "./difficulty";
import { dailySeed } from "./modes";
import { planClimb } from "./tower";
import { FIXED_DT } from "./types";
import type { Brick, Difficulty, GameMode, GameState } from "./types";

const W = 20;
const H = 36;
const FLOORS = 3;
const SEEDS = 20;

function play(mode: GameMode, difficulty: Difficulty, seed: number, floors: number): GameState {
  let s = createGame({
    mode,
    difficulty,
    seed,
    worldWidth: W,
    worldHeight: H,
    timeLeft: mode === "time" ? 60 : null,
  });
  // Certify her kat ~2-5 sn sürer; 60 sn sim bütçesi bolca yeter.
  for (let f = 0; f < 60 * 60; f++) {
    if (s.floor >= floors) return s;
    if (s.phase === "over") return s;
    s = step(s, botInput(s), FIXED_DT).state;
  }
  return s;
}

describe("certifyClimb", () => {
  test("elle kurulan 45° rotor zinciri 3 zorlukta sertifikalanır", () => {
    for (const difficulty of ["kolay", "orta", "zor"] as const) {
      const params = DIFFICULTY_PARAMS[difficulty];
      const s: GameState = {
        player: { x: W / 2, y: H * 0.85 - 1.5 },
        velocity: { x: 0, y: 0 },
        phase: "ground",
        rope: null,
        bricks: [{ id: 1, kind: "stone", x: W / 2, y: H * 0.85, used: false }],
        floor: 0,
        ropesUsedTotal: 0,
        chain: 0,
        coins: 0,
        score: 0,
        timeLeft: null,
        mode: "endless",
        difficulty,
        params,
        worldWidth: W,
        worldHeight: H,
        seed: 1,
        nextBrickId: 2,
        egg404: false,
        deathReason: null,
        standBrickId: null,
        standTime: 0,
        hangTime: 0,
        bounceCooldown: 0,
      };
      const plan = planClimb({
        player: s.player,
        anchor: null,
        params,
        worldWidth: W,
        targetY: H / 3,
        nextId: 2,
        seed: 5,
        decorations: true,
      });
      expect(certifyClimb({ ...s, bricks: [...s.bricks, ...plan.bricks] }, H / 3)).toBe(true);
    }
  });

  test("hedefe uzak, çapasız durumda false", () => {
    const s = createGame({ mode: "endless", difficulty: "orta", seed: 3, worldWidth: W, worldHeight: H });
    const empty: GameState = { ...s, bricks: [], player: { x: W / 2, y: H * 0.85 }, phase: "air" };
    expect(certifyClimb(empty, H / 3, 1)).toBe(false);
  });

  test("hedef çizgisinde ölüm → false (ölüm kontrolü hedeften önce)", () => {
    const s: GameState = {
      player: { x: 10, y: 12.5 },
      velocity: { x: 0, y: 0 },
      phase: "swing",
      rope: { brickId: 1, length: 2.5, angle: Math.PI / 2, omega: -3 },
      bricks: [
        { id: 1, kind: "rotor-ccw", x: 10, y: 10, used: false },
        { id: 2, kind: "breaker", x: 13, y: 11, used: false },
      ],
      floor: 0,
      ropesUsedTotal: 0,
      chain: 0,
      coins: 0,
      score: 0,
      timeLeft: null,
      mode: "endless",
      difficulty: "orta",
      params: DIFFICULTY_PARAMS.orta,
      worldWidth: W,
      worldHeight: H,
      seed: 1,
      nextBrickId: 3,
      egg404: false,
      deathReason: null,
      standBrickId: null,
      standTime: 0,
      hangTime: 0,
      bounceCooldown: 0,
    };
    // Salınım yükselirken hedef (12) geçilir ve aynı karede kırıcıya çarpılır:
    // hedef kontrolü ölümden önce olsaydı `true` dönerdi.
    expect(certifyClimb(s, 12, 2)).toBe(false);
  });
});

describe("mod × zorluk matrisi (G3)", () => {
  for (const mode of ["endless", "time", "daily"] as const) {
    for (const difficulty of ["kolay", "orta", "zor"] as const) {
      test(`${mode}/${difficulty}: ${SEEDS} seed × ${FLOORS} kat bot ile geçilir`, () => {
        for (let seed = 1; seed <= SEEDS; seed++) {
          const s = play(mode, difficulty, seed, FLOORS);
          expect(s.phase).not.toBe("over");
          expect(s.floor).toBeGreaterThanOrEqual(FLOORS);
        }
      }, 30000);
    }
  }
});

describe("determinizm", () => {
  test("günlük: aynı tarih seed'i aynı kule", () => {
    const seed = dailySeed(new Date(2026, 10, 29));
    const opts = { mode: "daily" as const, difficulty: "orta" as const, seed, worldWidth: W, worldHeight: H };
    const a: Brick[] = createGame(opts).bricks;
    const b: Brick[] = createGame(opts).bricks;
    expect(a).toEqual(b);
  });
});

// Tam matris: `G3_FULL=1 bun test src/dusenin-dostu/model/bot.test.ts`
test.skipIf(process.env.G3_FULL !== "1")(
  "tam matris: 3 zorluk × 100 seed × 20 kat",
  () => {
    for (const difficulty of ["kolay", "orta", "zor"] as const) {
      let last = 0;
      for (let seed = 1; seed <= 100; seed++) {
        const s = play("endless", difficulty, seed, 20);
        expect(s.phase).not.toBe("over");
        expect(s.floor).toBeGreaterThanOrEqual(20);
        last = s.floor;
      }
      expect(last).toBeGreaterThanOrEqual(20);
    }
  },
  600000,
);
