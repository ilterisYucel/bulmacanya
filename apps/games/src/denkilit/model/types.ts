/** Denkilit — temel tipler (saf model). SPEC K1–K12 + K28. */
import type { DenkHintType } from "./hints";

export type DenkMode = "denklem" | "cark" | "isin";
export type DenkTier = "kolay" | "orta" | "zor";
export type DenkPhase = "playing" | "victory";
export type DenkOp = "+" | "-";
export type ReaderDir = "kuzey" | "guney" | "dogu" | "bati";
export type ReaderKind = "window" | "ray";

/** Kadran yuvası: sayı ya da operatör (operatör yuvası yalnız `cark` ve `isin` dışı modlarda). */
export type DenkSlot =
  | { kind: "number"; value: number }
  | { kind: "op"; op: DenkOp };

/** Okuma penceresi/ışını: hedef ve birleştirme biçimi. */
export interface DenkReader {
  kind: ReaderKind;
  dir: ReaderDir;
  /** "expr" = sayı/op dizisi (denklem/cark); "+"/"−" = sayıları soldan sağa işler (isin). */
  op: DenkOp | "expr";
  target: number;
}

export interface Puzzle {
  mode: DenkMode;
  tier: DenkTier;
  rings: number;
  slots: number[];
  /** [halka][yuva] — `denklem` yalnız sayı; `cark` sayı/op dönüşümlü; `isin` sayı. */
  cells: DenkSlot[][];
  readers: DenkReader[];
  solution: number[];
  /** `denklem`: halkalar arası çözüm işaretleri (diğer modlarda boş). */
  solutionOps: DenkOp[];
  /** `denklem`: başlangıç işaretleri (diğer modlarda boş). */
  initialOps: DenkOp[];
  /** ψ çeldiricisi: halka başına yanlış dönüş (yoksa null). */
  traps: (number | null)[];
  initial: number[];
}

export interface DenkSnapshot {
  mode: DenkMode;
  tier: DenkTier;
  levelNo: number;
  phase: DenkPhase;
  rings: number;
  slots: number[];
  cells: DenkSlot[][];
  rotations: number[];
  /** `denklem`: halkalar arası güncel işaretler (diğer modlarda boş). */
  ops: DenkOp[];
  readers: DenkReader[];
  /** `readers` sırasıyla güncel değerler. */
  values: number[];
  /** `readers` sırasıyla hedef tuttu mu. */
  matched: boolean[];
  moves: number;
  score: number;
  lastGain: number;
  hintAvailable: boolean;
  /** E2E/ipucu — UI göstermez. */
  solution: number[];
  solutionOps: DenkOp[];
  showTutorial: boolean;
}

export interface DenkApi {
  getSnapshot(): DenkSnapshot;
  subscribe(fn: () => void): () => void;
  /** Kadranı adım adım döndür (delta ±1). */
  rotate(ring: number, delta: number): void;
  /** Sürükleme / deterministic e2e yerleştirme. */
  setRotation(ring: number, value: number): void;
  /** `denklem`: işareti değiştir (+ ↔ −); diğer modlarda yok sayılır. */
  toggleOp(index: number): void;
  requestHint(type: DenkHintType): Promise<boolean>;
  dismissTutorial(): void;
  restart(): void;
  nextLevel(): void;
  exit(): void;
}

/** Hub `saveRequested` payload'ı (levelNo = sıradaki bölüm). */
export interface DenkCheckpointPayload {
  mode: DenkMode;
  tier: DenkTier;
  levelNo: number;
  completed?: boolean;
}
