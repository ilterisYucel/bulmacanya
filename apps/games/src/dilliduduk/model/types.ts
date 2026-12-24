/** DilliDüdük — temel tipler (saf model). SPEC K1–K13. */
import type { DilliTier, Language } from "@bulmacanya/shared";
import type { DilliHintType } from "./hints";

export type DilliMode = "kasa" | "dinle" | "anlam";
export type { DilliTier };
export type DilliPhase = "playing" | "victory";

/** Üstteki hedef ipucu (moda göre). */
export type DilliClue =
  | { kind: "word"; text: string; audioKey: string }
  | { kind: "audio"; audioKey: string }
  | { kind: "gloss"; text: string };

export interface DilliReelSnapshot {
  lang: Language;
  /** O çarktaki kelimeler (o dilde, büyük harf). */
  words: string[];
  /** Her kelimenin telaffuz anahtarı: `${lang}/${id}`. */
  audioKeys: string[];
  /** Her kelimenin anlamı (oynanan dilde) — anlam balonu için. */
  glosses: string[];
  index: number;
  /** Oynanan dil çarkı (kasa/dinle) kilitli. */
  locked: boolean;
  /** Çarkın o anki kelimesi hedef kavram mı? */
  matched: boolean;
  /** Çözüm konumu (ipucu/e2e; UI anlam modunda göstermez). */
  targetIndex: number;
}

export interface DilliSnapshot {
  mode: DilliMode;
  tier: DilliTier;
  levelNo: number;
  phase: DilliPhase;
  playerLang: Language;
  reels: DilliReelSnapshot[];
  clue: DilliClue;
  moves: number;
  par: number;
  score: number;
  lastGain: number;
  stars: number;
  solved: boolean;
  hintReel: number | null;
  hintDir: -1 | 1 | null;
  hintUsed: boolean;
  hintAvailable: boolean;
  /** Yanlış mandal onayı sayacı (UI sarsıntı/mesaj tetikler, K16). */
  wrongConfirms: number;
  showTutorial: boolean;
}

export interface DilliApi {
  getSnapshot(): DilliSnapshot;
  subscribe(fn: () => void): () => void;
  /** Çarkı döndür (±1); hamle +1. Kilitli/aralık dışı yok sayılır. */
  rotate(reel: number, delta: -1 | 1): void;
  /** Mandal onayı: hizalıysa zafer, değilse sarsıntı sinyali (K16). */
  confirm(): void;
  requestHint(type: DilliHintType): Promise<boolean>;
  clearHint(): void;
  dismissTutorial(): void;
  restart(): void;
  nextLevel(): void;
  exit(): void;
}

export interface DilliCheckpointPayload {
  mode: DilliMode;
  tier: DilliTier;
  levelNo: number;
  completed?: boolean;
}
