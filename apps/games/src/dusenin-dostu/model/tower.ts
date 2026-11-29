/**
 * tower — deterministik, bot-sertifikalı tırmanış zinciri (G3, FR-13.20..13.23).
 *
 * Formül (tüm modlar × zorluklar, seed'li):
 * - Omurga **%100 rotor**. İlk çapa oyuncudan tam `s` uzaklıkta (yukarı eğimli),
 *   sonraki her çapa 45° zigzag: `Δx = Δy = s` (duvara çarpınca yön döner).
 * - `s ∈ [max(1.9, gapMin), gapMax]` → ip boyu hep `s` (≤ 3), ulaşım geometrik
 *   olarak garanti; zorluk gap büyümesi + rotor ω + kırıcı yoğunluğu ile artar.
 * - İlk çapa yönü mevcut ip çapasının tersine seçilir (floorUp'ta çakışma yok).
 * - Taş/kırıcı/coin/sandık koridor DIŞINDA: en yakın rotordan en az `s+1.5`
 *   yatay uzakta yan bantta — omurga ipini kesmez, tırmanışı zorunlu kılmaz.
 *
 * Geçilebilirlik `game.ts#certifyClimb` (bot, gerçek `step`) ile kat başına
 * doğrulanır; bu dosya yalnız geometriyi üretir. Yan etkiler: YOK (saf).
 */
import type { Brick, PhysicsParams, Vec2 } from "./types";
import { BRICK_SIZE } from "./types";
import { mulberry32 } from "./physics";

/** Kat başına en fazla üretim denemesi (bot sertifikası ile). */
export const PLAN_ATTEMPTS = 5;

/** Zincir adımı alt sınırı: oyuncu+kutu yarıçapları (1.5) + pay. */
const MIN_STEP = 1.9;
/** İlk çapanın yukarı eğim aralığı (rad, yataydan). */
const FIRST_STEEP_MIN = 1.0;
const FIRST_STEEP_MAX = 1.35;

export interface PlanClimbOptions {
  /** Zincirin başlayacağı konum (floorUp sonrası oyuncu). */
  player: Vec2;
  /** Mevcut ip çapası — ilk adım ters yöne seçilir; null = serbest. */
  anchor: Brick | null;
  params: PhysicsParams;
  worldWidth: number;
  targetY: number;
  nextId: number;
  seed: number;
  decorations: boolean;
}

export interface ClimbPlan {
  bricks: Brick[];
  nextId: number;
  /** Zincir adımı `s` (test/teşhis). */
  step: number;
}

function clamp(x: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, x));
}

/** 45° rotor zigzag — deterministik; aynı seed aynı zincir. */
export function planClimb(opts: PlanClimbOptions): ClimbPlan {
  const { params, worldWidth: W, player, targetY } = opts;
  const rng = mulberry32(opts.seed);
  const sMin = Math.max(MIN_STEP, params.gapMin);
  const sMax = Math.max(sMin + 0.05, params.gapMax);
  const s = sMin + rng() * (sMax - sMin);

  // Zincir salınım daireleri duvara değmesin.
  const minX = s + BRICK_SIZE / 2 + 0.2;
  const maxX = W - s - BRICK_SIZE / 2 - 0.2;
  let x = clamp(player.x, minX, maxX);
  let y = player.y;
  let dir: 1 | -1 =
    opts.anchor !== null
      ? opts.anchor.x >= player.x
        ? -1
        : 1
      : rng() < 0.5
        ? 1
        : -1;
  let id = opts.nextId;
  const anchors: Brick[] = [];

  // Hedefin 2 adım üstüne kadar üret (floorUp'ta çapa hep hazır).
  const count = Math.max(2, Math.ceil((player.y - targetY) / s) + 2);
  for (let i = 0; i < count; i++) {
    if (i === 0) {
      const steep = FIRST_STEEP_MIN + rng() * (FIRST_STEEP_MAX - FIRST_STEEP_MIN);
      let nx = x + dir * Math.cos(steep) * s;
      if (nx < minX || nx > maxX) {
        dir = dir > 0 ? -1 : 1;
        nx = x + dir * Math.cos(steep) * s;
      }
      x = clamp(nx, minX, maxX);
      y -= Math.sin(steep) * s;
    } else {
      let nx = x + dir * s;
      if (nx < minX || nx > maxX) {
        dir = dir > 0 ? -1 : 1;
        nx = x + dir * s;
      }
      x = clamp(nx, minX, maxX);
      y -= s;
    }
    // Rotor yönü geliş tarafına göre: oyuncu çapanın solundan gelir → cw.
    anchors.push({ id: id++, kind: dir > 0 ? "rotor-cw" : "rotor-ccw", x, y, used: false });
  }

  const bricks: Brick[] = [...anchors];
  if (opts.decorations) {
    addDecorations(bricks, anchors, s, W, params, rng, () => id++);
  }
  return { bricks, nextId: id, step: s };
}

/**
 * Yan süsler (FR-13.23): omurga dışında tek bir bant. Bant, hiçbir rotora
 * `s + 1.5`'ten (oyuncu yarıçapı + kutu yarıçapı) yakın olmayacak şekilde
 * seçilir; sığmıyorsa süs üretilmez.
 */
function addDecorations(
  bricks: Brick[],
  anchors: Brick[],
  s: number,
  worldWidth: number,
  params: PhysicsParams,
  rng: () => number,
  nextId: () => number,
): void {
  const xMin = Math.min(...anchors.map((a) => a.x));
  const xMax = Math.max(...anchors.map((a) => a.x));
  const center = (xMin + xMax) / 2;
  const safe = s + BRICK_SIZE;
  const candidates = [xMax + s + 2, xMin - s - 2]
    .map((x) => clamp(x, BRICK_SIZE, worldWidth - BRICK_SIZE))
    .filter((x) => anchors.every((a) => Math.abs(a.x - x) >= safe));
  if (candidates.length === 0) return;
  const decoX =
    candidates.find((x) => (x > center) === (center < worldWidth / 2)) ?? candidates[0]!;
  const placed: Brick[] = [];
  const tryPlace = (kind: Brick["kind"], y: number): void => {
    if (placed.some((p) => Math.abs(p.x - decoX) < 1.6 && Math.abs(p.y - y) < 1.6)) return;
    const brick: Brick = { id: nextId(), kind, x: decoX, y, used: false };
    placed.push(brick);
    bricks.push(brick);
  };

  const stoneEvery = params.stoneEvery;
  for (let i = 1; i < anchors.length; i++) {
    const a = anchors[i]!;
    if (stoneEvery > 0 && i % stoneEvery === 0) tryPlace("stone", a.y);
    if (rng() < params.breakerRatio) tryPlace("breaker", a.y - s / 2);
    if (rng() < 0.5) tryPlace("coin", a.y - s / 3);
    if (rng() < 0.08) tryPlace("chest", a.y + s / 2);
  }
}
