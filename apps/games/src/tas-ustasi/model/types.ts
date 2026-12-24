/** Denktaş (tas-ustasi) — temel tipler (saf model). K16–K21. */
import type { TasHintType } from "./hints";

export type TasMode = "zincir" | "kirik-tas" | "ac-tas";
export type TasTier = "kolay" | "orta" | "zor";
export type TasPhase = "playing" | "victory" | "gameover";
export type TasOperator = "add" | "sub";

export interface Stone {
  id: number;
  value: number;
  /** Aç Taş (Aç Taş modu): tahtadaki tek özel taş. */
  hungry?: boolean;
  /** Aç Taş (K27): tuzak taş — yenince `af − v` + açlık −25. */
  trap?: boolean;
}

export interface SnapBase {
  mode: TasMode;
  tier: TasTier;
  levelNo: number;
  phase: TasPhase;
  score: number;
  lastGain: number;
  stars: number;
  clicks: number;
  clickLimit: number;
  canUndo: boolean;
  wrongFlash: number;
  hintAvailable: boolean;
  hintUsedThisStep: boolean;
  showTutorial: boolean;
}

/** Zincir labirenti hücresi: dama deseninde sayı ya da operatör. */
export type ZincirCell =
  | { kind: "number"; value: number }
  | { kind: "operator"; op: TasOperator };

export interface ZincirSnapshot extends SnapBase {
  mode: "zincir";
  cols: number;
  rows: number;
  cells: ZincirCell[];
  target: number;
  /** Yol boyunca güncel sonuç; rota başlamadıysa null. */
  accumulator: number | null;
  /** Ziyaret edilen hücre sırası. */
  path: number[];
  hintPath: number[] | null;
  /** Mevcut durumdan bütçeyle çözüm kalmadı (K22 uyarısı). */
  deadEnd: boolean;
}

export interface KirikSnapshot extends SnapBase {
  mode: "kirik-tas";
  cols: number;
  rows: number;
  /** Dama hücreleri: sayılar + güncel işaretler (K25). */
  cells: ZincirCell[];
  rowTargets: number[];
  colTargets: number[];
  rowResults: number[];
  colResults: number[];
  /** Hedef uçları — her oyunda rastgele (K25). */
  rowSide: ("left" | "right")[];
  colSide: ("top" | "bottom")[];
  /** Hiçbir zincire ait olmayan sabit işaret hücreleri (6×6 köşeleri). */
  deadCells: number[];
  /** İpucu: çevrilecek operatör hücresinin indeksi. */
  hintOp: number | null;
  deadEnd: boolean;
}

export interface AcTasSnapshot extends SnapBase {
  mode: "ac-tas";
  board: (Stone | null)[];
  cols: number;
  rows: number;
  hungryIndex: number;
  hungryValue: number;
  hungryGoal: number;
  stages: readonly number[];
  stage: number;
  hunger: number;
  /** Aç taşın yiyebileceği komşu hücreler (K27). */
  reachable: number[];
  /** Tanık rotanın sıradaki taşı (ipucu); tanık dışında null. */
  hintIndex: number | null;
}

export type TasSnapshot = ZincirSnapshot | KirikSnapshot | AcTasSnapshot;

export interface TasApi {
  getSnapshot(): TasSnapshot;
  subscribe(fn: () => void): () => void;
  /** Zincir matrisi ve Aç Taş seçimi. */
  selectStone(index: number): void;
  /** Kırık Taş: operatör hücresini çevir (+↔−, hücre indeksi). */
  flipOperator(index: number): void;
  /** Zincir/Kırık Taş: son hamleyi geri al (1 tık). Aç Taş: açlık −25 (K27). */
  undo(): void;
  requestHint(type: TasHintType): Promise<boolean>;
  clearHint(): void;
  dismissTutorial(): void;
  restart(): void;
  nextLevel(): void;
  exit(): void;
}

export interface TasCheckpointPayload {
  mode: TasMode;
  tier: TasTier;
  levelNo: number;
  completed?: boolean;
}
