/** DilliDüdük — temel tipler (saf model). SPEC K1–K13 + K17 (sabit 3 slot). */
import type { DilliTier, Language } from "@bulmacanya/shared";
import type { DilliHintType } from "./hints";

export type DilliMode = "kasa" | "dinle" | "anlam";
export type { DilliTier };
export type DilliPhase = "playing" | "victory";

/** Slot dili seçimi: `null` = boş slot (K17.2/K17.3). */
export type DilliSlotLang = Language | null;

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
  /** Kaynak (oynanan dil) slotu: kasa/dinle'de kilitli başlar (K17.5). */
  source: boolean;
  /** Çarkın o anki kelimesi hedef kavram mı? */
  matched: boolean;
  /** Çözüm konumu (ipucu/e2e; UI anlam modunda göstermez). */
  targetIndex: number;
}

/** Bir slot: dil seçiliyse çark, boşsa `reel: null` (K17.3). */
export interface DilliSlotSnapshot {
  lang: DilliSlotLang;
  reel: DilliReelSnapshot | null;
}

export interface DilliSnapshot {
  mode: DilliMode;
  tier: DilliTier;
  levelNo: number;
  phase: DilliPhase;
  playerLang: Language;
  /** Daima 3 eleman (K17.1); boş slot `reel: null`. */
  slots: DilliSlotSnapshot[];
  clue: DilliClue;
  moves: number;
  par: number;
  score: number;
  lastGain: number;
  stars: number;
  solved: boolean;
  /** İpucun işaretlediği slot indeksi (0..2). */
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
  /** Slotu döndür (±1); hamle +1. Boş/kilitli/aralık dışı yok sayılır. */
  rotate(slot: number, delta: -1 | 1): void;
  /** Mandal onayı: hizalıysa zafer, değilse sarsıntı sinyali (K16). */
  confirm(): void;
  /** Slot dilini değiştir/boşalt (K17.2/K17.6); aynı hedefle yeniden kurar. */
  setSlotLang(slot: number, lang: DilliSlotLang): void;
  /** Kaynak (oynanan) dili değiştir (K17.4/K17.6). */
  setPlayerLang(lang: Language): void;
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