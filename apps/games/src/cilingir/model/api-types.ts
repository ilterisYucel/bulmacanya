/** SözKilit API tipleri — UI ↔ modül köprüsü. */
import type { Language } from "@bulmacanya/shared";
import type { CilingirMode, CilingirTier } from "./rings";
import type { CilingirHintType } from "./hints";

export type CilingirPhase = "playing" | "victory" | "gameover";

export interface CilingirSnapshot {
  mode: CilingirMode;
  language: Language;
  tier: CilingirTier;
  levelNo: number;
  phase: CilingirPhase;
  length: number;
  /** Halka başına harf sayısı (farklı olabilir). */
  slots: number[];
  /** [halka][yuva] harfler. */
  rings: string[][];
  rotations: number[];
  /** Bilmece'de kelime gösterilene kadar null. */
  word: string | null;
  category: string | null;
  /** E2E/ipucu — UI göstermez. */
  solution: number[];
  moves: number;
  score: number;
  lastGain: number;
  bonusWords: string[];
  /** Son hamlede yeni bulunan bonus kelime (toast). */
  lastBonus: string | null;
  /** Bölüm bitince oluşan kelime (Bilmece'de hedeften farklı olabilir). */
  lastWord: string | null;
  feedback: string | null;
  timeLeft: number | null;
  revealedWord: boolean;
  hintAvailable: Record<CilingirHintType, boolean>;
}

export interface CilingirApi {
  getSnapshot(): CilingirSnapshot;
  subscribe(fn: () => void): () => void;
  rotate(ring: number, delta: number): void;
  /** Deterministik e2e yerleştirme (UI kullanmaz). */
  setRotation(ring: number, value: number): void;
  requestHint(type: CilingirHintType): Promise<boolean>;
  nextLevel(): void;
  restart(): void;
  exit(): void;
}
