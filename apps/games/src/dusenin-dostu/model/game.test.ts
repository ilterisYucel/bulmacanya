/**
 * game testleri — UC-2/UC-3/UC-5/UC-6: tap-ip, bırakma, iniş, kırıcı, kopma,
 * kat geçişi, determinizm ve mod kuralları (SC-3).
 */
import { describe, expect, test } from "bun:test";
import { createGame, step } from "./game";
import { attachRejection, previewLanding } from "./preview";
import { DIFFICULTY_PARAMS } from "./difficulty";
import type { GameState } from "./types";
import { BRICK_SIZE, FIXED_DT, PLAYER_SIZE } from "./types";

const OPTS = {
  mode: "endless" as const,
  difficulty: "orta" as const,
  seed: 42,
  worldWidth: 80,
  worldHeight: 90,
};

/** Nötr taban: testler yalnız ilgilendikleri alanları ezer (kule üretmez). */
function manual(over: Partial<GameState>): GameState {
  return {
    player: { x: 20, y: 20 },
    velocity: { x: 0, y: 0 },
    phase: "air",
    rope: null,
    bricks: [],
    floor: 0,
    ropesUsedTotal: 0,
    chain: 0,
    coins: 0,
    score: 0,
    timeLeft: null,
    mode: "endless",
    difficulty: "orta",
    params: DIFFICULTY_PARAMS.orta,
    worldWidth: 80,
    worldHeight: 90,
    seed: 42,
    nextBrickId: 1,
    egg404: false,
    deathReason: null,
    standBrickId: null,
    standTime: 0,
    hangTime: 0,
    bounceCooldown: 0,
    ...over,
  };
}

function run(state: GameState, frames: number, input: Parameters<typeof step>[1] = null) {
  let s = state;
  const events: ReturnType<typeof step>["events"] = [];
  for (let i = 0; i < frames; i++) {
    const r = step(s, i === 0 ? input : null, FIXED_DT);
    s = r.state;
    events.push(...r.events);
  }
  return { state: s, events };
}

describe("createGame", () => {
  test("başlangıç: platformda durur, sertifikalı rotor zinciri hazır", () => {
    const s = createGame(OPTS);
    expect(s.phase).toBe("ground");
    expect(s.bricks.length).toBeGreaterThan(1);
    expect(s.bricks.filter((b) => b.kind.startsWith("rotor")).length).toBeGreaterThan(2);
    expect(s.floor).toBe(0);
    expect(s.deathReason).toBeNull();
  });
});

describe("tap-ip (UC-3)", () => {
  test("menzildeki kutuya tap ip atar (kota yok)", () => {
    const s = manual({
      phase: "air",
      player: { x: 20, y: 30 },
      velocity: { x: 0, y: 0 },
      bricks: [{ id: 1, kind: "rotor-cw", x: 20, y: 34, used: false }],
      worldHeight: 200,
    });
    const r = step(s, { kind: "tap", brickId: 1 }, 0);
    expect(r.events.some((e) => e.type === "attach")).toBe(true);
    expect(r.state.phase).toBe("swing");
  });

  test("menzil dışı kutuya tap yok sayılır", () => {
    const s = createGame(OPTS);
    const far = s.bricks
      .map((b) => ({ b, d: Math.hypot(b.x - s.player.x, b.y - s.player.y) }))
      .sort((a, b) => b.d - a.d)[0]!;
    expect(far.d).toBeGreaterThan(6);
    const r = step(s, { kind: "tap", brickId: far.b.id }, FIXED_DT);
    expect(r.events.some((e) => e.type === "attach")).toBe(false);
    expect(r.state.phase).toBe("ground");
  });

  test("boşluğa tap salınımı bitirir, teğet hızla havaya geçer", () => {
    const s = manual({
      phase: "swing",
      rope: { brickId: 1, length: 4, angle: Math.PI / 2, omega: 2 },
      bricks: [{ id: 1, kind: "stone", x: 20, y: 20, used: false }],
      player: { x: 20, y: 24 },
    });
    const r = step(s, { kind: "tap", brickId: null }, FIXED_DT);
    expect(r.events.some((e) => e.type === "release")).toBe(true);
    expect(r.state.phase).toBe("air");
    expect(r.state.rope).toBeNull();
    expect(r.state.velocity.x).toBeCloseTo(-8, 3);
  });

  test("yerde boşluğa tap zıplatır", () => {
    const s = manual({
      phase: "ground",
      player: { x: 20, y: 28.5 },
      velocity: { x: 0, y: 0 },
      bricks: [{ id: 1, kind: "stone", x: 20, y: 30, used: false }],
    });
    const r = step(s, { kind: "tap", brickId: null }, FIXED_DT);
    expect(r.state.phase).toBe("air");
    expect(r.state.velocity.y).toBeLessThan(0);
  });
});

describe("çarpışma (UC-2/UC-5)", () => {
  test("kutu üstüne iniş: ground + zincir sıfır + land olayı", () => {
    const s = manual({
      player: { x: 20, y: 32 },
      velocity: { x: 0, y: 15 },
      chain: 3,
      bricks: [{ id: 1, kind: "stone", x: 20, y: 52, used: false }],
    });
    const { state, events } = run(s, 120);
    expect(events.some((e) => e.type === "land")).toBe(true);
    expect(state.phase).toBe("ground");
    expect(state.chain).toBe(0);
    expect(state.player.y).toBeCloseTo(52 - 0.75 - 0.75, 3);
  });

  test("kırıcıya oyuncu teması oyunu bitirir", () => {
    const s = manual({
      player: { x: 20, y: 40 },
      velocity: { x: 0, y: 5 },
      bricks: [{ id: 1, kind: "breaker", x: 20, y: 50, used: false }],
    });
    const { state, events } = run(s, 60);
    expect(events.some((e) => e.type === "over" && e.reason === "breaker")).toBe(true);
    expect(state.phase).toBe("over");
  });

  test("ip kırıcıdan geçerse kopar, oyuncu havaya geçer", () => {
    const s = manual({
      phase: "swing",
      rope: { brickId: 1, length: 5, angle: Math.PI / 2, omega: 0 },
      player: { x: 20, y: 35 },
      bricks: [
        { id: 1, kind: "stone", x: 20, y: 30, used: false },
        { id: 2, kind: "breaker", x: 20, y: 32.5, used: false },
      ],
    });
    const r = step(s, null, FIXED_DT);
    expect(r.events.some((e) => e.type === "ropeBreak")).toBe(true);
    expect(r.state.phase).toBe("air");
  });

  test("coin toplanır, skor artar", () => {
    const s = manual({
      player: { x: 20, y: 35 },
      velocity: { x: 0, y: 0 },
      bricks: [{ id: 1, kind: "coin", x: 20, y: 36, used: false }],
    });
    const r = step(s, null, FIXED_DT);
    expect(r.events.some((e) => e.type === "coin")).toBe(true);
    expect(r.state.coins).toBe(1);
    expect(r.state.bricks[0]!.used).toBe(true);
  });

  test("sandık dokununca +5 coin (çarpışmasız bonus; ip yok)", () => {
    const s = manual({
      player: { x: 20, y: 35 },
      velocity: { x: 0, y: 2 },
      bricks: [{ id: 1, kind: "chest", x: 21.5, y: 36, used: false }],
    });
    const r = step(s, null, FIXED_DT);
    expect(r.events.some((e) => e.type === "chest")).toBe(true);
    expect(r.state.coins).toBe(5);
  });
});

describe("kat geçişi (UC-4/UC-5)", () => {
  test("üst bölgeye çıkınca kat +1, skor +100", () => {
    const s = manual({
      player: { x: 20, y: 2 },
      velocity: { x: 0, y: 0 },
      floor: 5,
      score: 500,
      bricks: [{ id: 1, kind: "stone", x: 20, y: 60, used: false }],
    });
    const r = step(s, null, FIXED_DT);
    expect(r.events.some((e) => e.type === "floorUp")).toBe(true);
    expect(r.state.floor).toBe(6);
    expect(r.state.score).toBeGreaterThanOrEqual(600);
  });


  test("404. katta paskalya yumurtası bir kez tetiklenir", () => {
    const s = manual({
      player: { x: 20, y: 2 },
      floor: 403,
      bricks: [{ id: 1, kind: "stone", x: 20, y: 60, used: false }],
    });
    const r = step(s, null, FIXED_DT);
    expect(r.events.some((e) => e.type === "egg404")).toBe(true);
    expect(r.state.egg404).toBe(true);
  });

  test("G3: floorUp üstteki eski kutuları + kırıcıları siler, çapayı korur", () => {
    const s = manual({
      phase: "swing",
      player: { x: 20, y: 29 },
      velocity: { x: 0, y: 0 },
      rope: { brickId: 1, length: 2, angle: Math.PI / 2, omega: 0 },
      nextBrickId: 5,
      bricks: [
        { id: 1, kind: "rotor-ccw", x: 20, y: 27, used: false }, // çapa — korunur
        { id: 2, kind: "stone", x: 16, y: 20, used: false }, // üstte — silinir
        { id: 3, kind: "breaker", x: 24, y: 25, used: false }, // üstte — silinir
        { id: 4, kind: "stone", x: 20, y: 60, used: false }, // altta — kalır
      ],
    });
    // worldHeight 90 → H/3 = 30; oyuncu 29'da → floorUp.
    const r = step(s, null, FIXED_DT);
    expect(r.events.some((e) => e.type === "floorUp")).toBe(true);
    expect(r.state.phase).not.toBe("over");
    expect(r.state.floor).toBe(1);
    expect(r.state.rope?.brickId).toBe(1);
    expect(r.state.bricks.some((b) => b.id === 1)).toBe(true);
    expect(r.state.bricks.some((b) => b.id === 2)).toBe(false);
    expect(r.state.bricks.some((b) => b.id === 3)).toBe(false);
    expect(r.state.bricks.some((b) => b.id === 4)).toBe(true);
    expect(r.state.bricks.filter((b) => b.id > 4).length).toBeGreaterThan(2);
  });
});

describe("ölüm ve süre (UC-6)", () => {
  test("ekran altına düşmek oyunu bitirir", () => {
    const s = manual({
      player: { x: 20, y: 170 },
      velocity: { x: 0, y: 20 },
      bricks: [],
    });
    const r = step(s, null, FIXED_DT);
    expect(r.events.some((e) => e.type === "over" && e.reason === "fall")).toBe(true);
  });

  test("zamana karşı süre bitince biter", () => {
    const s = manual({ timeLeft: 0.01, bricks: [] });
    const r = step(s, null, FIXED_DT);
    expect(r.events.some((e) => e.type === "over" && e.reason === "time")).toBe(true);
  });

  test("over durumunda step değişiklik üretmez", () => {
    const s = manual({ phase: "over", deathReason: "fall" });
    const r = step(s, { kind: "tap", brickId: 1 }, FIXED_DT);
    expect(r.state).toEqual(s);
    expect(r.events.length).toBe(0);
  });
});

describe("determinizm (SC-3)", () => {
  test("aynı state + input dizisi aynı sonucu verir", () => {
    const s = createGame(OPTS);
    const target = s.bricks[0]!;
    const a = run(s, 120, { kind: "tap", brickId: target.id });
    const b = run(s, 120, { kind: "tap", brickId: target.id });
    expect(a.state).toEqual(b.state);
    expect(a.events).toEqual(b.events);
  });
});

describe("review düzeltme turu (G1/G2/S1)", () => {
  test("G1 — önizleme inişi gerçek inişle ±1 kutu örtüşür (SC-4)", () => {
    const s = manual({
      player: { x: 20, y: 90 },
      velocity: { x: 1, y: 4 },
      worldHeight: 200,
      bricks: [{ id: 1, kind: "stone", x: 22, y: 120, used: false }],
    });
    const preview = previewLanding(s);
    expect(preview.landing).not.toBeNull();
    const { state, events } = run(s, 200);
    expect(events.some((e) => e.type === "land")).toBe(true);
    expect(Math.abs(state.player.x - preview.landing!.x)).toBeLessThan(0.75);
    expect(Math.abs(state.player.y - preview.landing!.y)).toBeLessThan(0.75);
  });

  test("G2 — havadayken ikinci kutuya tap zinciri artırır (retarget)", () => {
    const s = manual({
      phase: "swing",
      rope: { brickId: 1, length: 4, angle: Math.PI / 2, omega: 0 },
      player: { x: 20, y: 34 },
      bricks: [
        { id: 1, kind: "stone", x: 20, y: 30, used: false },
        { id: 2, kind: "stone", x: 24, y: 32, used: false },
      ],
    });
    const r = step(s, { kind: "tap", brickId: 2 }, FIXED_DT);
    const attach = r.events.find((e) => e.type === "attach");
    expect(attach).toBeTruthy();
    if (attach?.type === "attach") expect(attach.chain).toBe(1);
    expect(r.state.rope?.brickId).toBe(2);
  });

  test("S1 — kullanılmış sandık artık zemin değil (bonus toplandı)", () => {
    const s = manual({
      player: { x: 20, y: 32 },
      velocity: { x: 0, y: 15 },
      bricks: [{ id: 1, kind: "chest", x: 20, y: 52, used: true }],
    });
    const { state, events } = run(s, 120);
    expect(events.some((e) => e.type === "chest")).toBe(false);
    expect(state.phase).toBe("air");
  });
});

describe("oynanış revizyonu (Rev-1/Rev-2)", () => {
  test("rotora tutunma anında ω = ±ω_max (motor hissi)", () => {
    const s = manual({
      phase: "air",
      player: { x: 25, y: 40 },
      velocity: { x: 0, y: 0 },
      bricks: [{ id: 1, kind: "rotor-cw", x: 20, y: 40, used: false }],
    });
    const r = step(s, { kind: "tap", brickId: 1 }, FIXED_DT);
    expect(r.state.rope?.omega).toBeCloseTo(DIFFICULTY_PARAMS.orta.rotorMaxOmega, 5);

    const ccw = manual({
      phase: "air",
      player: { x: 25, y: 40 },
      velocity: { x: 0, y: 0 },
      bricks: [{ id: 1, kind: "rotor-ccw", x: 20, y: 40, used: false }],
    });
    const rc = step(ccw, { kind: "tap", brickId: 1 }, FIXED_DT);
    expect(rc.state.rope?.omega).toBeCloseTo(-DIFFICULTY_PARAMS.orta.rotorMaxOmega, 5);
  });

  test("taşa tutunma teğet momentumu korur", () => {
    const s = manual({
      phase: "air",
      player: { x: 25, y: 40 },
      velocity: { x: 0, y: 10 },
      bricks: [{ id: 1, kind: "stone", x: 20, y: 40, used: false }],
    });
    // θ=0 (sağda), v=(0,10) → v_tan=10, L=5 → ω₀=2 (dt=0: fizik adımı yok)
    const r = step(s, { kind: "tap", brickId: 1 }, 0);
    expect(r.state.rope?.omega).toBeCloseTo(2, 5);
  });

  test("salınımda ip taşa değerse kopar (brick = ip kesici)", () => {
    const s = manual({
      phase: "swing",
      rope: { brickId: 1, length: 5, angle: Math.PI / 2, omega: 0.5 },
      player: { x: 20, y: 45 },
      bricks: [
        { id: 1, kind: "stone", x: 20, y: 40, used: false },
        { id: 2, kind: "stone", x: 20, y: 42.5, used: false },
      ],
    });
    const r = step(s, null, FIXED_DT);
    expect(r.events.some((e) => e.type === "ropeBreak")).toBe(true);
    expect(r.state.phase).toBe("air");
    expect(r.state.rope).toBeNull();
  });

  test("salınımda gövde brick'e çarpınca seker (sürtünmesiz, restitüsyon)", () => {
    const s = manual({
      phase: "swing",
      rope: { brickId: 1, length: 5, angle: Math.PI / 2, omega: 0.5 },
      player: { x: 20, y: 45 },
      bricks: [
        { id: 1, kind: "stone", x: 20, y: 40, used: false },
        { id: 2, kind: "stone", x: 21.2, y: 44, used: false },
      ],
    });
    const r = step(s, null, FIXED_DT);
    expect(r.events.some((e) => e.type === "ropeBreak")).toBe(false);
    expect(r.state.phase).toBe("swing");
    expect(r.state.rope).not.toBeNull();
    // Brick sekmesi: omega ters döner (sürtünme yok).
    expect(r.state.rope!.omega).toBeLessThan(0);
  });

  test("salınımda üstten temas iniş YAPMAZ; iniş yalnız ip yokken (air)", () => {
    const s = manual({
      phase: "swing",
      rope: { brickId: 1, length: 5, angle: Math.PI / 2, omega: 0.2 },
      player: { x: 20, y: 45 },
      bricks: [
        { id: 1, kind: "stone", x: 20, y: 40, used: false },
        { id: 2, kind: "stone", x: 20.5, y: 45.5, used: false },
      ],
    });
    const r = step(s, null, FIXED_DT);
    expect(r.events.some((e) => e.type === "land")).toBe(false);
    expect(r.state.phase).toBe("swing");
    expect(r.state.rope).not.toBeNull();
  });
});

describe("brick sekmesi konum düzeltmesi (2026-11-29)", () => {
  test("sekme gövdeyi yüzey dışına iter — brick'in içinden geçmez", () => {
    const s = manual({
      phase: "swing",
      rope: { brickId: 1, length: 5, angle: Math.PI / 2, omega: 0.4 },
      player: { x: 20, y: 45 },
      bricks: [
        { id: 1, kind: "stone", x: 20, y: 40, used: false },
        { id: 2, kind: "stone", x: 20, y: 44.2, used: false },
      ],
    });
    const r = step(s, null, FIXED_DT);
    const b = r.state.bricks.find((x) => x.id === 2)!;
    const dist = Math.hypot(r.state.player.x - b.x, r.state.player.y - b.y);
    expect(dist).toBeGreaterThanOrEqual((BRICK_SIZE + PLAYER_SIZE) / 2 - 0.01);
    expect(r.state.rope).not.toBeNull();
    expect(r.state.rope!.omega).toBeLessThan(0);
  });
});

describe("rotor çökmesi ve katı iniş (2026-11-29)", () => {
  test("rotora asılı kalma limiti → çöker, ip kopar, rotor düşer", () => {
    const s = manual({
      phase: "swing",
      rope: { brickId: 1, length: 4, angle: Math.PI / 2, omega: 0 },
      player: { x: 20, y: 34 },
      hangTime: 2.99,
      bricks: [{ id: 1, kind: "rotor-cw", x: 20, y: 30, used: false }],
    });
    const { state, events } = run(s, 10);
    expect(events.some((e) => e.type === "crumble")).toBe(true);
    expect(state.phase).toBe("air");
    expect(state.rope).toBeNull();
    const rotor = state.bricks.find((b) => b.id === 1);
    expect(rotor?.falling).toBe(true);
    expect(rotor!.y).toBeGreaterThan(30);
  });

  test("rotor üzerinde durma limiti → çöker", () => {
    const s = manual({
      phase: "ground",
      player: { x: 20, y: 28.5 },
      standBrickId: 1,
      standTime: 1.49,
      bricks: [{ id: 1, kind: "rotor-cw", x: 20, y: 30, used: false }],
    });
    const { events } = run(s, 10);
    expect(events.some((e) => e.type === "crumble")).toBe(true);
  });

  test("çapraz iki taş arasında düşen oyuncu havada kalmaz (kama yok)", () => {
    const s = manual({
      player: { x: 20, y: 40 },
      velocity: { x: 0, y: 3 },
      bricks: [
        { id: 1, kind: "stone", x: 19.2, y: 41, used: false },
        { id: 2, kind: "stone", x: 20.8, y: 41, used: false },
      ],
      worldHeight: 200,
    });
    const { state } = run(s, 30);
    // Tam üstte değil → iniş yok; ya düşmeye devam eder ya da birinin üstüne iner.
    if (state.phase === "ground") {
      const support = state.bricks.find((b) =>
        Math.abs(state.player.x - b.x) < BRICK_SIZE / 2,
      );
      expect(support).toBeTruthy();
    } else {
      expect(state.player.y).toBeGreaterThan(40);
    }
  });
});
