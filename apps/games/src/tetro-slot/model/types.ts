/**
 * TetroSlot — temel tipler (saf model). SPEC §4.
 */
import type { TetroHintType } from "./hints";

export type TetroMode = "siluet" | "sayim" | "sira";
export type TetroTier = "kolay" | "orta" | "zor";
export type PieceId = "I" | "O" | "T" | "S" | "Z" | "J" | "L";
export type Rotation = 0 | 1 | 2 | 3;
export type TetroPhase = "playing" | "victory";

/** Yerleştirme hatası kategorileri (§8). */
export type TetroPlaceError = "out-of-bounds" | "collision" | "invalid-reel";

/** Makara adayı: parça + rotasyon varyasyonu; oyuncu parçayı döndürmez (K17). */
export interface TetroVariant {
  piece: PieceId;
  rotation: Rotation;
}

/** Tam çözüm yolu: her koldan bir aday varyantı + tahtadaki yerleşim (K18). */
export interface TetroSolutionStep {
  /** 0..3 (veya kolay: 0..2) */
  reel: number;
  /** reels[reel].candidates indeksi */
  candidateIndex: number;
  row: number;
  col: number;
}

export interface TetroSolutionPath {
  steps: TetroSolutionStep[];
}

export interface TetroReelSpec {
  size: number;
  /** 3–5 görsel olarak benzersiz varyant. */
  candidates: TetroVariant[];
  /** Başlangıç aktif indeksi. */
  index: number;
}

export interface TetroLevel {
  boardSize: 5 | 6;
  /** boardSize × boardSize; 1 = yeşil hedef. */
  target: number[][];
  /** Generator garantisi: solutionPaths.length ∈ {1, 2}. */
  solutionPaths: TetroSolutionPath[];
  /** min(toplam kol adımı) + 1 mandal (K10). */
  par: number;
  reels: TetroReelSpec[];
}

export interface PlacedPiece {
  /** Parçayı sağlayan kol. */
  reel: number;
  piece: PieceId;
  /** Seçilen makara adayından gelir; sonradan değişmez (K17). */
  rotation: Rotation;
  row: number;
  col: number;
  /** sira modu sıra kilidi (undo açar). */
  locked: boolean;
}

export interface TetroSnapshot {
  mode: TetroMode;
  tier: TetroTier;
  levelNo: number;
  phase: TetroPhase;
  boardSize: 5 | 6;
  target: number[][];
  /** sayim modu: satır/sütun toplamları. */
  rowSums: number[];
  colSums: number[];
  reels: Array<{ candidates: TetroVariant[]; index: number }>;
  placed: PlacedPiece[];
  /** sira modunda sıradaki boş kol; diğer modlarda 0. */
  activeReel: number;
  moves: number;
  wrongConfirms: number;
  par: number;
  hintReel: number | null;
  hintCandidateIndex: number | null;
  hintRow: number | null;
  hintCol: number | null;
  hintUsed: boolean;
  hintAvailable: boolean;
  /** İpucu çarkı sabitlendi mi (hedef adaya oturdu). */
  hintLockedReel: number | null;
  showTutorial: boolean;
  /** Çözüm yolları (e2e/ipucu desteği; UI göstermez — DilliDüdük targetIndex kalıbı). */
  solutionPaths: TetroSolutionPath[];
}

export interface TetroApi {
  getSnapshot(): TetroSnapshot;
  subscribe(fn: () => void): () => void;
  /** Kol makarasını döndür (±1 dairesel); hamle +1. */
  rotateReel(reel: number, delta: -1 | 1): void;
  /** Kol seç (siluet/sayim); hamle bedeli yok. */
  selectReel(reel: number): void;
  /** Aktif kolun o anki adayını (row, col) konumuna yerleştir. */
  place(row: number, col: number): TetroPlaceError | null;
  /** Son parçayı kaldır; kol serbest kalır, sira sırasını açar. */
  undo(): void;
  /** Mandal onayı: 4 parça tam kaplıyorsa zafer. */
  confirm(): void;
  requestHint(type: TetroHintType): Promise<boolean>;
  clearHint(): void;
  dismissTutorial(): void;
  restart(): void;
  nextLevel(): void;
  exit(): void;
}

export interface TetroCheckpointPayload {
  mode: TetroMode;
  tier: TetroTier;
  levelNo: number;
  completed?: boolean;
}

export type { TetroHintType } from "./hints";