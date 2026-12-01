/** Ezberci API tipleri — UI ↔ modül köprüsü. */
import type { Language } from "@bulmacanya/shared";
import type { EzberMode, EzberTier } from "./words";

export type EzberPhase = "playing" | "victory" | "gameover";

export interface EzberSnapshot {
  mode: EzberMode;
  language: Language;
  tier: EzberTier;
  levelNo: number;
  phase: EzberPhase;
  /** Geçerli kelime indeksi (0..4). */
  wordIndex: number;
  wordCount: number;
  wordLength: number;
  /** Board harfleri (sıralı: kelime sırası; karışık: permütasyon). */
  board: string[];
  /** Açık yuvarlar (FIFO sırasıyla; son eleman en son açılan). */
  open: number[];
  answer: (string | null)[];
  /** Geçerli kelimenin açma sayısı. */
  opens: number;
  totalOpens: number;
  wrongLocks: number;
  score: number;
  lastGain: number;
  /** Sis penceresi (kademe m). */
  windowM: number;
  /** Fırtına kalan saniye; diğer modlarda null. */
  timeLeft: number | null;
  feedback: string | null;
  feedbackKind: "ok" | "warn" | null;
  /** E2E — UI göstermez. */
  solutionWords: string[];
  target: string;
}

export interface EzberApi {
  getSnapshot(): EzberSnapshot;
  subscribe(fn: () => void): () => void;
  /** Kapalı yuvayı aç (en eski açık kapanır). */
  openTile(index: number): void;
  /** Cevap yuvasına harf yerleştir. */
  placeLetter(slot: number, letter: string): void;
  clearSlot(slot: number): void;
  /** Cevabı kilitle: doğruysa kelime geçer, yanlışsa +2 açma. */
  lock(): void;
  restart(): void;
  nextLevel(): void;
  exit(): void;
}

/** Hub `saveRequested` payload'ı (levelNo = sıradaki bölüm). */
export interface EzberCheckpointPayload {
  mode: EzberMode;
  tier: EzberTier;
  levelNo: number;
  completed?: boolean;
  coins?: number;
}
