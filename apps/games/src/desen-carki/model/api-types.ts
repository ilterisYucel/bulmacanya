/** DesenÇarkı API tipleri — UI ↔ modül köprüsü. */
import type { DesenMode, DesenTier, RayKind, ShapeId } from "./puzzle";
import type { DesenHintType } from "./hints";

export type DesenPhase = "playing" | "victory" | "gameover";

export interface DesenSnapshot {
  mode: DesenMode;
  tier: DesenTier;
  levelNo: number;
  phase: DesenPhase;
  /** Gizli modda hedefler bir süre sonra saklanır. */
  targetsHidden: boolean;
  /** Turbo modda kalan saniye; diğer modlarda null. */
  timeLeft: number | null;
  /** Halka sayısı. */
  rings: number;
  /** Halka başına yuva sayısı (16, 24, 32, …). */
  slots: number[];
  /** [halka][yuva] şekil. */
  shapes: ShapeId[][];
  rotations: number[];
  /** Kademenin ışınları (K/G/D/B). */
  rays: RayKind[];
  /** Işın başına hedef şekil. */
  targets: Record<RayKind, ShapeId>;
  /** `rays` sırasıyla tamamlanma maskesi (UI ışıması). */
  rayComplete: boolean[];
  /** `rays` × halka — segment ışıma maskesi. */
  rayRings: boolean[][];
  /** E2E/ipucu — UI göstermez. */
  solution: number[];
  /** E2E — kademe tuzağı (halka başına yanlış dönüş, yoksa null). */
  traps: (number | null)[];
  moves: number;
  score: number;
  lastGain: number;
  /** `eksen-goster` önizlemesi; bir sonraki dönüşte temizlenir. */
  preview: number[] | null;
  hintAvailable: Record<DesenHintType, boolean>;
}

export interface DesenApi {
  getSnapshot(): DesenSnapshot;
  subscribe(fn: () => void): () => void;
  rotate(ring: number, delta: number): void;
  /** Deterministik e2e yerleştirme (UI kullanmaz). */
  setRotation(ring: number, value: number): void;
  requestHint(type: DesenHintType): Promise<boolean>;
  nextLevel(): void;
  restart(): void;
  exit(): void;
}

/** Hub `saveRequested` payload'ı (levelNo = sıradaki bölüm). */
export interface DesenCheckpointPayload {
  mode: DesenMode;
  tier: DesenTier;
  levelNo: number;
  completed?: boolean;
  coins?: number;
}
