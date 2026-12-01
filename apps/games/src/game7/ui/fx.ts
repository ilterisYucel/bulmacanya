/**
 * fx — game-fx tüketimi: efekt tetikleyicileri + ses + sarsıntı (UC-5, K28-K31).
 *
 * - `signalColor` SAF eşleme (AK-5.5): yok→gri, var→sarı, yerinde→yeşil (Wordle paleti).
 * - `FxController`: game-fx burst'leri (E1/E3/E4/E5) + ses (FxAudio) + Shake (E5/E7);
 *   burst'ler tek-şat: onComplete'te havuzdan düşer (sızıntı yok — AK-5.9).
 * - Audio: ilk kullanıcı dokunuşunda `unlock()` (mobil — FR-3.2); mute HUD'dan gelir.
 * - §16 (K51-K54): balon efektleri (E1/E3/E4) `FX_BALLOON` (balloon.png tonu);
 *   pop/ışıltı `popOrigin` ile balon merkezinden kaydırılır (balon görünür kalır — AK-16);
 *   E3/E4 gerçek slotta tetiklenir (snapshot tahmini YOK — K54); sönük spec'ler.
 */
import {
  FxAudio,
  ParticleBurst,
  Shake,
  type AudioContextFactory,
  type BurstSpec,
  type FxSound,
  type IRenderAdapter,
  type ITexture,
} from "@bulmacanya/game-fx";
import type { FxAtlas } from "@bulmacanya/game-fx-pixi";
import type { Signal } from "../model/word-check";

export function signalColor(signal: Signal): string {
  switch (signal) {
    case "yok":
      return "#9ca3af"; // gri
    case "var":
      return "#f59e0b"; // sarı
    case "yerinde":
      return "#22c55e"; // yeşil
  }
}

/**
 * Balon efektlerinin rengi (K51) — `balloon.png` baskın gövde tonu (piksel ölçümü).
 * E2 hata tozu kırmızı, E5 zafer konfeti beyaz KALIR (anlamsal renkler).
 */
export const FX_BALLOON = "#E7E2D8";

/**
 * Balon efekt başlangıcı (K52): parçacıklar balonu örtmesin diye yukarı (`0.35h`)
 * ve slot indeksine göre sağa/sola (`0.30w`) kaydırılır. Deterministik; kayma
 * balon yarıçapının %25'inden büyüktür (AK-16).
 */
export function popOrigin(
  x: number,
  y: number,
  slotIndex: number,
  size: { width: number; height: number },
): { x: number; y: number } {
  const dir = slotIndex % 2 === 0 ? -1 : 1;
  return { x: x + dir * size.width * 0.3, y: y - size.height * 0.35 };
}

/** E1 balon patlaması (kazanç) — sönük: opak shard YOK, düşük count/scale (K53) */
const POP_SPEC: BurstSpec = {
  count: 8,
  speed: [60, 180],
  angle: [0, Math.PI * 2],
  gravity: 200,
  drag: 0.9,
  lifeMs: [250, 450],
  fadeOutMs: 130,
  scale: [0.3, 0.65],
};

/** E2 yanlış yerleştirme tozu */
const DUST_SPEC: BurstSpec = {
  count: 3,
  speed: [20, 60],
  angle: [0, Math.PI * 2],
  gravity: 0,
  drag: 0.95,
  lifeMs: [180, 280],
  fadeOutMs: 100,
  scale: [0.5, 0.9],
};

/** E3 snap pufu — sönük + balon tonu (K51/K53) */
const PUFF_SPEC: BurstSpec = {
  count: 3,
  speed: [10, 40],
  angle: [0, Math.PI * 2],
  gravity: 0,
  drag: 0.95,
  lifeMs: [180, 280],
  fadeOutMs: 100,
  scale: [0.45, 0.75],
};

/** E4 doğru harf ışıltısı — sönük + balon tonu (K51/K53) */
const SPARKLE_SPEC: BurstSpec = {
  count: 5,
  speed: [10, 40],
  angle: [0, Math.PI * 2],
  gravity: -20,
  drag: 0.95,
  lifeMs: [250, 400],
  fadeOutMs: 120,
  scale: [0.3, 0.6],
};

/** E5 kelime zaferi burst (konfeti) */
const CONFETTI_SPEC: BurstSpec = {
  count: 40,
  speed: [80, 260],
  angle: [0, Math.PI * 2],
  gravity: 400,
  drag: 0.95,
  lifeMs: [700, 1100],
  fadeOutMs: 200,
  scale: [0.7, 1.3],
};

const MAX_PARTICLES = 150; // game-fx tavanı (FAZ-GAME-FX-SPEC §7)

/** Varsayılan tarayıcı fabrikası — AudioContext yoksa null (sessiz no-op). */
const defaultFactory: AudioContextFactory = () =>
  typeof AudioContext !== "undefined" ? new AudioContext() : null;

export class FxController {
  readonly audio: FxAudio;
  private readonly shake: Shake;
  private readonly bursts = new Set<ParticleBurst>();

  constructor(
    private readonly adapter: IRenderAdapter,
    private readonly atlas: FxAtlas,
    stage: { x: number; y: number },
    audioContextFactory: AudioContextFactory = defaultFactory,
  ) {
    this.audio = new FxAudio(audioContextFactory);
    this.shake = new Shake(stage);
  }

  /** Stage ticker'ı her frame çağırır (dt ms + şimdiki zaman ms). */
  tick(dtMs: number, now: number): void {
    this.shake.update(now);
    for (const burst of this.bursts) {
      burst.update(dtMs);
    }
  }

  unlockAudio(): void {
    this.audio.unlock();
  }

  setMuted(muted: boolean): void {
    this.audio.setMuted(muted);
  }

  /** E1 — kelime kazancında balon patlaması (balon tonu, sönük — K51/K53). */
  pop(x: number, y: number): void {
    this.fire(POP_SPEC, [this.atlas.dot, this.atlas.sparkle], x, y, FX_BALLOON);
    this.play("pop");
  }

  /** E2 — yanlış yerleştirme tozu (geri sekme tween sahnenin işi). */
  wrongDust(x: number, y: number): void {
    this.fire(DUST_SPEC, [this.atlas.dot], x, y, "#ef4444");
    this.play("boop");
  }

  /** E3 — snap pufu (balon tonu — K51). */
  snapPuff(x: number, y: number): void {
    this.fire(PUFF_SPEC, [this.atlas.ring, this.atlas.dot], x, y, FX_BALLOON);
    this.play("tick");
  }

  /** E4 — Klasik doğru harf ışıltısı (balon tonu — K51). */
  sparkle(x: number, y: number): void {
    this.fire(SPARKLE_SPEC, [this.atlas.sparkle], x, y, FX_BALLOON);
    this.play("tick");
  }

  /** E5 — zafer burst + sarsıntı. */
  victory(cx: number, cy: number): void {
    this.fire(
      CONFETTI_SPEC,
      [this.atlas.confetti, this.atlas.sparkle, this.atlas.shard],
      cx,
      cy,
      undefined,
    );
    this.shake.start({ px: 4, ms: 150 }, performance.now());
    this.play("arpeggio");
  }

  /** E7 — hak/can kaybı sarsıntısı (kırmızı flash DOM'da). */
  lifeLost(): void {
    this.shake.start({ px: 3, ms: 120 }, performance.now());
    this.play("boop");
  }

  destroy(): void {
    for (const burst of this.bursts) burst.destroy();
    this.bursts.clear();
    this.audio.destroy();
    this.atlas.destroy();
  }

  private fire(
    spec: BurstSpec,
    textures: ITexture[],
    x: number,
    y: number,
    color?: string,
  ): void {
    const burst = new ParticleBurst(this.adapter, {
      x,
      y,
      spec,
      textures,
      color,
      maxParticles: MAX_PARTICLES,
      onComplete: () => {
        this.bursts.delete(burst);
        burst.destroy();
      },
    });
    this.bursts.add(burst);
    burst.fire();
  }

  private play(sound: FxSound): void {
    this.audio.play(sound);
  }
}
