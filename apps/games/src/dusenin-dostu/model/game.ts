/**
 * game — saf oyun durum makinesi (UC-2..UC-6, SC-3).
 *
 * `step(state, input, dt)` immutable çalışır: state klonlanır, sabit adımlarla
 * (FIXED_DT, dt clamp MAX_DT) ilerletilir ve olay listesi döner. Aynı seed +
 * input dizisi → aynı sonuç (determinizm). Yan etki: YOK.
 *
 * Fazlar: air → (tap kutu) swing → (tap boşluk) air … air → (iniş) ground.
 * Kule: G3 — her kat `planClimb` + bot sertifikası (`certifyClimb`) ile üretilir;
 * oyuncunun üstündeki eski bölüm temizlenir. Ölüm: fall, breaker, time.
 */
import type {
  Brick,
  DeathReason,
  GameEvent,
  GameMode,
  GameState,
  Input,
  Rope,
  Vec2,
} from "./types";
import {
  BRICK_SIZE,
  FIXED_DT,
  HOP_VELOCITY,
  MAX_DT,
  PLAYER_SIZE,
  isSolidKind,
} from "./types";
import { paramsFor } from "./difficulty";
import {
  initialSwingOmega,
  integrateAir,
  mulberry32,
  releaseVelocity,
  ropePosition,
  segIntersectsAabb,
  stepSwing,
} from "./physics";
import { PLAN_ATTEMPTS, planClimb, type ClimbPlan } from "./tower";
import { botInput } from "./bot";
import { COIN_SCORE, FLOOR_SCORE } from "./scoring";
import { attachRejection } from "./preview";
import { CORE } from "./tuning";

export interface CreateOptions {
  mode: GameMode;
  difficulty: GameState["difficulty"];
  seed: number;
  worldWidth: number;
  worldHeight: number;
  timeLeft?: number | null;
}

/** Yeni oyun kurar: başlangıç platformu + bot-sertifikalı tırmanış zinciri. */
export function createGame(opts: CreateOptions): GameState {
  const params = paramsFor(opts.difficulty, 0, opts.mode);
  const base: Brick = {
    id: 1,
    kind: "stone",
    x: opts.worldWidth / 2,
    y: opts.worldHeight * 0.85,
    used: false,
  };
  const state: GameState = {
    player: { x: base.x, y: base.y - (BRICK_SIZE + PLAYER_SIZE) / 2 },
    velocity: { x: 0, y: 0 },
    phase: "ground",
    rope: null,
    bricks: [base],
    floor: 0,
    ropesUsedTotal: 0,
    chain: 0,
    coins: 0,
    score: 0,
    timeLeft: opts.timeLeft ?? null,
    mode: opts.mode,
    difficulty: opts.difficulty,
    params,
    worldWidth: opts.worldWidth,
    worldHeight: opts.worldHeight,
    seed: opts.seed,
    nextBrickId: 2,
    egg404: false,
    deathReason: null,
    standBrickId: null,
    standTime: 0,
    hangTime: 0,
    bounceCooldown: 0,
  };
  const plan = extendClimb(state, opts.worldHeight / 3, opts.seed);
  return { ...state, bricks: [...state.bricks, ...plan.bricks], nextBrickId: plan.nextId };
}

/** Bot sertifikası: `certMode` ile kat/ölüm/süre kapalı, yalnız tırmanış. */
export function certifyClimb(state: GameState, targetY: number, maxSeconds = 60): boolean {
  if (state.phase === "over") return false;
  let s: GameState = { ...structuredClone(state), certMode: true, timeLeft: null };
  const frames = Math.ceil(Math.max(1, maxSeconds) / FIXED_DT);
  for (let i = 0; i < frames; i++) {
    // Ölüm, hedefe aynı karede girse bile başarısızdır.
    if (s.phase === "over") return false;
    if (s.player.y < targetY) return true;
    s = step(s, botInput(s), FIXED_DT).state;
  }
  return false;
}

/**
 * Kat zinciri: ≤5 aday üret, bot hedefe ulaşanı kabul et (FR-13.21);
 * hiçbiri geçmezse süsüz merdiven (FR-13.22 — inşaat gereği geçilebilir).
 */
function extendClimb(state: GameState, targetY: number, seed: number): ClimbPlan {
  const anchorId = state.rope?.brickId ?? null;
  const anchor =
    anchorId === null ? null : (state.bricks.find((b) => b.id === anchorId) ?? null);
  const base = {
    player: state.player,
    anchor,
    params: state.params,
    worldWidth: state.worldWidth,
    targetY,
    nextId: state.nextBrickId,
  };
  for (let attempt = 0; attempt < PLAN_ATTEMPTS; attempt++) {
    const plan = planClimb({ ...base, seed: seed + attempt * 104729, decorations: true });
    const trial = { ...state, bricks: [...state.bricks, ...plan.bricks] };
    if (certifyClimb(trial, targetY)) return plan;
  }
  // Fallback (FR-13.22): süsüz 45° merdiven — yine de sertifikadan geçir.
  for (let attempt = 0; attempt < 3; attempt++) {
    const plan = planClimb({ ...base, seed: seed + 999983 + attempt * 7919, decorations: false });
    if (certifyClimb({ ...state, bricks: [...state.bricks, ...plan.bricks] }, targetY)) return plan;
  }
  return planClimb({ ...base, seed: seed + 999983, decorations: false });
}

/** Bir mantık adımı — yeni state + olaylar döner (saf). */
export function step(
  state: GameState,
  input: Input | null,
  dt: number,
): { state: GameState; events: GameEvent[] } {
  if (state.phase === "over") return { state, events: [] };
  const s: GameState = structuredClone(state);
  const events: GameEvent[] = [];

  applyInput(s, input, events);

  let remaining = Math.min(Math.max(dt, 0), MAX_DT);
  while (remaining > 1e-9 && s.phase !== "over") {
    const h = Math.min(FIXED_DT, remaining);
    remaining -= h;
    advancePhysics(s, h, events);
  }
  return { state: s, events };
}

// --- girdi ---

function applyInput(s: GameState, input: Input | null, events: GameEvent[]): void {
  if (input === null || input.kind !== "tap") return;

  if (input.brickId !== null) {
    if (attachRejection(s, input.brickId) !== null) return;
    const brick = s.bricks.find((b) => b.id === input.brickId);
    if (!brick) return;
    const airborne = s.phase === "swing" || s.phase === "air";
    if (airborne) s.chain += 1;
    s.ropesUsedTotal += 1;
    const dx = s.player.x - brick.x;
    const dy = s.player.y - brick.y;
    const length = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);
    s.rope = {
      brickId: brick.id,
      length,
      angle,
      omega: initialSwingOmega(s.params, brick.kind, angle, length, s.velocity),
    };
    s.phase = "swing";
    s.hangTime = 0;
    s.standBrickId = null;
    s.standTime = 0;
    events.push({ type: "attach", brickId: brick.id, chain: s.chain });
    return;
  }

  if (s.rope !== null) {
    s.velocity = releaseVelocity(s.rope);
    s.rope = null;
    s.phase = "air";
    s.hangTime = 0;
    events.push({ type: "release" });
  } else if (s.phase === "ground") {
    s.velocity = { x: 0, y: HOP_VELOCITY };
    s.phase = "air";
  }
}

// --- fizik ---

function advancePhysics(s: GameState, h: number, events: GameEvent[]): void {
  if (s.timeLeft !== null) {
    s.timeLeft -= h;
    if (s.timeLeft <= 0) {
      die(s, "time", events);
      return;
    }
  }

  updateFallingBricks(s, h);
  if (s.bounceCooldown > 0) s.bounceCooldown = Math.max(0, s.bounceCooldown - h);

  if (s.phase === "swing") {
    swingStep(s, h, events);
  } else if (s.phase === "air") {
    airStep(s, h, events);
  } else if (s.phase === "ground") {
    groundStep(s, h, events);
  }

  if (s.phase === "over") return;
  collectPickups(s, events);

  if (!s.certMode && s.player.y < s.worldHeight / 3) floorUp(s, events);
  if (s.player.y > s.worldHeight + 2) {
    die(s, "fall", events);
  }
}

/**
 * Salınım adımı (kullanıcı kuralları, 2026-11-10 — A11):
 * 1) İp segmenti HERHANGİ katı kutuya değerse → ip kopar, serbest düşüş.
 * 2) Oyuncu kutuya ÜSTTEN çarparsa → kutunun üzerine iner (ground).
 * 3) Oyuncu kutuya YANDAN çarparsa → ip KOPMAZ, sarkaç geri seker
 *    (ω ters, ×0.6 geri dönüş katsayısı).
 * 4) Kırıcıya oyuncu teması → ölüm.
 */
function swingStep(s: GameState, h: number, events: GameEvent[]): void {
  if (s.rope === null) {
    s.phase = "air";
    return;
  }
  const anchor = s.bricks.find((b) => b.id === s.rope!.brickId);
  if (!anchor) {
    s.rope = null;
    s.phase = "air";
    return;
  }
  // Rotora asılı kalma süresi → çökme (FR-13.11).
  if (CORE.rotorCrumble && (anchor.kind === "rotor-cw" || anchor.kind === "rotor-ccw")) {
    s.hangTime += h;
    if (s.hangTime >= CORE.hangLimitSec) {
      crumble(s, anchor, events);
      return;
    }
  }

  const next = stepSwing(s.rope, anchor.kind, s.params, h);
  s.player = ropePosition(anchor, next);
  s.velocity = releaseVelocity(next);
  s.rope = next;

  // 1) İp ↔ ip kesici (kırıcı + taş; rotorlar ipi KESMEZ) → kopma.
  //    Oyuncunun BEDENİYLE temas eden kutu burada atlanır — o durum 2/3'te
  //    (sekme/ölüm) çözülür; aksi halde her yan çarpışma ipi koparırdı.
  for (const b of s.bricks) {
    if (b.falling || b.id === anchor.id) continue;
    const cuts = b.kind === "breaker" || (CORE.brickRopeCut && b.kind === "stone");
    if (!cuts) continue;
    if (overlaps(s.player, b)) continue;
    if (segIntersectsAabb(s.player, anchor, b.x, b.y, BRICK_SIZE / 2)) {
      events.push({ type: "ropeBreak", brickId: b.id });
      s.rope = null;
      s.phase = "air";
      break;
    }
  }

  // 2) Kırıcıya gövde teması → ölüm (hazard korunur).
  if (s.phase === "swing") {
    for (const b of s.bricks) {
      if (b.falling || b.kind !== "breaker" || !overlaps(s.player, b)) continue;
      die(s, "breaker", events);
      return;
    }
  }

  // 3) Brick'e gövde çarpması → sürtünmesiz sekme + konum düzeltmesi (FR-13.13).
  //    Açı uzayında oyuncu yüzeyin dışına itilir (ip boyu sabit) — içinden geçmez.
  //    Kısa cooldown, çoklu flip/ping-pong'u önler.
  if (CORE.brickBounce && s.phase === "swing" && s.bounceCooldown <= 0) {
    for (const b of s.bricks) {
      if (b.falling || b.kind !== "stone" || !overlaps(s.player, b)) continue;
      const cur = s.rope;
      if (cur !== null) {
        const prevSign = Math.sign(cur.omega) || 1;
        const half = (BRICK_SIZE + PLAYER_SIZE) / 2;
        let angle = cur.angle;
        // Geri kaydırma iterasyonu: her adımda penetrasyonu kapat.
        for (let i = 0; i < 6; i++) {
          const p = ropePosition(anchor, { ...cur, angle });
          const need = half - Math.hypot(p.x - b.x, p.y - b.y);
          if (need <= 1e-4) break;
          const delta = Math.asin(Math.min(1, need / Math.max(0.01, cur.length)));
          angle -= prevSign * delta;
        }
        const bounced = {
          ...cur,
          angle,
          omega: -cur.omega * CORE.bounceRestitution,
        };
        s.rope = bounced;
        s.player = ropePosition(anchor, bounced);
        s.velocity = releaseVelocity(bounced);
      }
      s.bounceCooldown = 0.15;
      break;
    }
  }
}

function airStep(s: GameState, h: number, events: GameEvent[]): void {
  const prev = s.player;
  const r = integrateAir(s.player, s.velocity, s.params.gravity, h);
  s.player = r.pos;
  s.velocity = r.vel;
  collideAir(s, prev, events);
}

function collideAir(s: GameState, prev: Vec2, events: GameEvent[]): void {
  void prev; // konum yalnız katı inişte değişir (kama/stick YOK)
  const half = (BRICK_SIZE + PLAYER_SIZE) / 2;
  let landing: { brickId: number; x: number; y: number } | null = null;

  for (const b of s.bricks) {
    if (!isSolidKind(b.kind) || b.falling) continue;
    const dx = s.player.x - b.x;
    const dy = s.player.y - b.y;
    if (Math.abs(dx) >= half || Math.abs(dy) >= half) continue;

    if (b.kind === "breaker") {
      die(s, "breaker", events);
      return;
    }

    // Katı iniş: DÜŞÜYOR + oyuncu merkezi üst yüzeyin üzerinde + kutu merkezinin
    // üstünde. Aksi halde çarpışma yoktur (yerçekimi kazanır — FR-13.14).
    if (
      s.velocity.y > 0 &&
      s.player.y <= b.y &&
      Math.abs(dx) <= BRICK_SIZE / 2 - 0.05
    ) {
      const snapX =
        s.params.landingMagnet > 0 && Math.abs(dx) < s.params.landingMagnet
          ? b.x
          : s.player.x;
      const snapY = b.y - (BRICK_SIZE + PLAYER_SIZE) / 2;
      if (landing === null || snapY > landing.y) {
        landing = { brickId: b.id, x: snapX, y: snapY };
      }
    }
  }

  if (landing !== null) {
    s.player = { x: landing.x, y: landing.y };
    s.velocity = { x: 0, y: 0 };
    s.phase = "ground";
    s.chain = 0;
    events.push({ type: "land", brickId: landing.brickId });
  }
}

function groundStep(s: GameState, h: number, events: GameEvent[]): void {
  const support = s.bricks.find(
    (b) =>
      !b.falling &&
      (b.kind === "stone" || b.kind === "rotor-cw" || b.kind === "rotor-ccw") &&
      Math.abs(s.player.x - b.x) < (BRICK_SIZE + PLAYER_SIZE) / 2 &&
      Math.abs(s.player.y + PLAYER_SIZE / 2 + BRICK_SIZE / 2 - b.y) < 0.25,
  );
  if (support === undefined) {
    s.phase = "air";
    s.velocity = { x: 0, y: 0 };
    s.standBrickId = null;
    s.standTime = 0;
    return;
  }

  // Rotor üzerinde durma süresi → çökme (FR-13.11).
  if (CORE.rotorCrumble && (support.kind === "rotor-cw" || support.kind === "rotor-ccw")) {
    if (s.standBrickId === support.id) {
      s.standTime += h;
    } else {
      s.standBrickId = support.id;
      s.standTime = 0;
    }
    if (s.standTime >= CORE.standLimitSec) {
      crumble(s, support, events);
      s.phase = "air";
      s.velocity = { x: 0, y: 0 };
      return;
    }
  } else {
    s.standBrickId = null;
    s.standTime = 0;
  }

}

/** Çöken kutu: düşer, varsa ip kopar, oyuncu havada kalır. */
function crumble(s: GameState, brick: Brick, events: GameEvent[]): void {
  brick.falling = true;
  brick.vy = 0;
  if (s.rope?.brickId === brick.id) {
    s.rope = null;
    s.phase = "air";
  }
  s.hangTime = 0;
  s.standBrickId = null;
  s.standTime = 0;
  events.push({ type: "crumble", brickId: brick.id });
}

/** Çöken kutular yerçekimiyle düşer; ekran altına çıkınca silinir. */
function updateFallingBricks(s: GameState, h: number): void {
  let any = false;
  for (const b of s.bricks) {
    if (!b.falling) continue;
    any = true;
    b.vy = (b.vy ?? 0) + s.params.gravity * 2 * h;
    b.y += b.vy * h;
  }
  if (!any) return;
  s.bricks = s.bricks.filter((b) => !b.falling || b.y < s.worldHeight + 3);
}

/**
 * Toplanabilirler (kullanıcı kuralı, 2026-11-10): coin ve sandık ÇARPIŞMASIZ —
 * her taraftan dokununca alınır. Sandık bonusu: +1 ip +1 coin (K8).
 * Coin toplama alanı kutudan bir tık geniştir (her taraftan).
 */
function collectPickups(s: GameState, events: GameEvent[]): void {
  const half = (BRICK_SIZE + PLAYER_SIZE) / 2;
  const coinHalf = half + 0.5;
  for (const b of s.bricks) {
    if (b.used || b.falling) continue;
    if (b.kind === "coin") {
      if (Math.abs(s.player.x - b.x) < coinHalf && Math.abs(s.player.y - b.y) < coinHalf) {
        b.used = true;
        s.coins += 1;
        s.score += COIN_SCORE;
        events.push({ type: "coin" });
      }
    } else if (b.kind === "chest") {
      if (Math.abs(s.player.x - b.x) < coinHalf && Math.abs(s.player.y - b.y) < coinHalf) {
        b.used = true;
        s.coins += 5; // 2026-11-29: ip kaldırıldı — sandık büyük coin ödülü
        s.score += COIN_SCORE * 5;
        events.push({ type: "chest" });
      }
    }
  }
}

function overlaps(player: Vec2, brick: { x: number; y: number }): boolean {
  const half = (BRICK_SIZE + PLAYER_SIZE) / 2;
  return Math.abs(player.x - brick.x) < half && Math.abs(player.y - brick.y) < half;
}

// --- kat / ölüm ---

function floorUp(s: GameState, events: GameEvent[]): void {
  const shift = s.worldHeight / 3;
  const anchorId = s.rope?.brickId ?? null;
  s.player.y += shift;
  // Kayan dünya: üst 2/3 korunur; oyuncunun üstü temizlenir (çapa hariç).
  s.bricks = s.bricks
    .filter((b) => b.y <= s.worldHeight * 0.67)
    .map((b) => ({ ...b, y: b.y + shift }))
    .filter((b) => b.y >= s.player.y - 1.0 || b.id === anchorId)
    // Eski bölümün kırıcıları geçiş salınımında ölümcül olabilir — temizle.
    .filter((b) => b.kind !== "breaker");

  s.floor += 1;
  s.score += FLOOR_SCORE;
  s.params = paramsFor(s.difficulty, s.floor, s.mode);

  const plan = extendClimb(s, s.worldHeight / 3, s.seed + s.floor * 7919);
  s.bricks.push(...plan.bricks);
  s.nextBrickId = plan.nextId;

  events.push({ type: "floorUp", floor: s.floor });
  if (s.floor === 404 && !s.egg404) {
    s.egg404 = true;
    events.push({ type: "egg404" });
  }
}

function die(s: GameState, reason: DeathReason, events: GameEvent[]): void {
  s.phase = "over";
  s.deathReason = reason;
  events.push({ type: "over", reason });
}
