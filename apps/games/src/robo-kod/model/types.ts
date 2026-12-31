/**
 * RoboKod — temel tipler (saf model). SPEC §4 (ROBO-KOD-SPEC K2/K3/K4/K5/K6).
 */
import type { RoboHintType } from "./hints";

export type RoboMode = "patika" | "sensor" | "usta";
export type RoboTier = "kolay" | "orta" | "zor";
/** Kuzey=0, saat yönü: 0↑ 1→ 2↓ 3←. */
export type Facing = 0 | 1 | 2 | 3;
export type Sensor = "path" | "wall" | "chip";
export type RoboPhase = "editing" | "running" | "victory";

/** Program IR — düz liste + iç içe body (K3/K4/K5). */
export type Tile =
  | { kind: "move"; dir: "fwd" | "back" }
  | { kind: "turn"; dir: "left" | "right" }
  | { kind: "repeat"; count: number; body: Tile[] }
  | { kind: "when"; sensor: Sensor; body: Tile[] };

export type Program = Tile[];

/** Simülatör durum anahtarı (robot-state memo — K7). */
export type RoboStateKey = string;

export interface RoboLevel {
  /** Grid boyu (5 | 6 | 7). */
  gridN: number;
  /** gridN × gridN; 1 = duvar. */
  walls: number[][];
  /** Toplanacak çipler: [row, col]. */
  chips: ReadonlyArray<readonly [number, number]>;
  /** Bayrak hücresi (K6 — son duruş semantiği); null = bayraksız. */
  flag: readonly [number, number] | null;
  /** Başlangıç konumu. */
  start: { row: number; col: number; facing: Facing };
  /** Kademe bütçesi (par+slack). */
  budget: number;
  /** Optimal program karo sayısı (solver; K7). */
  par: number;
  /** El yapımı seviyede çözülmüş optimal program (par kanıtı; runtime okumaz — purity 3). */
  solution?: Program;
  /** El yapımı id'si (levels.ts HANDCRAFTED anahtarı). */
  id?: string;
}

/** Döngü yığını girdisi (TEKRAR/KOŞUL bloğu yürütme durumu). */
export interface LoopFrame {
  kind: "repeat" | "when";
  /** Tekrar bloğunda kalan tur; koşul bloğunda 0 (koşul her tur öncesi). */
  remaining: number;
  /** Yürütülecek gövde. */
  body: Program;
  /** Gövdedeki sonraki karo indeksi. */
  cursor: number;
  /** when: sensör (her tur başına değerlendirilir — K5). */
  sensor?: "path" | "wall" | "chip";
  /** when: gövde bu tur çalıştı mı (koşul geçti) — tur sonu pop için. */
  evaluated?: boolean;
}

export interface RoboRun {
  program: Program;
  /** Düzleştirilmiş komut listesi (pointer/hint path eşleşmesi için). */
  flat: Tile[];
  pc: number;
  row: number;
  col: number;
  facing: Facing;
  /** Toplanan çip indeksleri. */
  collected: number[];
  loopStack: LoopFrame[];
  stepCount: number;
  finished: boolean;
}

export interface RoboSnapshot {
  mode: RoboMode;
  tier: RoboTier;
  levelNo: number;
  phase: RoboPhase;
  gridN: number;
  /** gridN × gridN; 1 = duvar. */
  walls: number[][];
  /** Toplanmamış çipler: [row, col]. */
  chips: ReadonlyArray<readonly [number, number]>;
  /** Toplanan çip sayısı. */
  collectedCount: number;
  /** Bayrak hücresi. */
  flag: readonly [number, number] | null;
  /** Başlangıç konumu. */
  start: { row: number; col: number; facing: Facing };
  /** Robotun anlık konumu (running fazında canlı). */
  robot: { row: number; col: number; facing: Facing };
  /** Yürütülen program (editör ray'ı + pointer). */
  program: Program;
  /** Yürütme durumu: null = editing (program korunur). */
  run: RoboRun | null;
  /** Pointer: düzleştirilmiş komut indeksi (running'ta aktif karo). */
  pointer: number;
  /** ÇALIŞTUR'da düz komut sayısı. */
  tilesUsed: number;
  /** Döngü rozeti: her bloğun (index) ×i/n durumu — ray gösterir. */
  badges: ReadonlyArray<{ index: number; current: number; total: number }>;
  /** Bütçe (kademe). */
  budget: number;
  par: number;
  /** Yıldız (≤par 3 · ≤par+2 2 · üstü 1; K7). */
  stars: number;
  hintTile: Tile | null;
  hintUsed: boolean;
  hintAvailable: boolean;
  showTutorial: boolean;
}

export interface RoboApi {
  getSnapshot(): RoboSnapshot;
  subscribe(fn: () => void): () => void;
  /** Palet → program sonu ekle (editing; bütçe kontrolü model savunması). */
  appendTile(tile: Tile): void;
  /** Ray'dan karo sil. */
  removeTile(index: number): void;
  /** TEKRAR n ayarı (2..9). */
  setRepeatCount(index: number, count: number): void;
  /** KOŞUL sensör seçimi. */
  setSensor(index: number, sensor: Sensor): void;
  /** ÇALIŞTUR: robot start'a döner, program yürür. */
  run(): void;
  /** Animeli ÇALIŞTUR: adım adım yürütme (UI butonu; run() senkron köpür). */
  play(): void;
  /** STOP: robot mevcut hücrede durur; program korunur (editing'e döner). */
  stop(): void;
  /** Adım Göster (2 coin; seviye başına 1 — K11). */
  requestHint(type: RoboHintType): Promise<boolean>;
  dismissTutorial(): void;
  restart(): void;
  nextLevel(): void;
  exit(): void;
}

export interface RoboCheckpointPayload {
  mode: RoboMode;
  tier: RoboTier;
  levelNo: number;
  completed?: boolean;
}

export type { RoboHintType } from "./hints";