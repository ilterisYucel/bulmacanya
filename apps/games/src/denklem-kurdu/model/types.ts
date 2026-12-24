/** DenklemKurdu — temel tipler (saf model). SPEC K1–K13. */
import type { Language } from "@bulmacanya/shared";
import type { KurduHintType } from "./hints";

export type KurduMode = "kelime-avi" | "islem-serisi" | "gunluk";
export type KurduTier = "kolay" | "orta" | "zor";
export type KurduPhase = "playing" | "victory" | "gameover";
export type KurduOp = "+" | "-" | "*" | "/";

export interface KurduBaseSnapshot {
  mode: KurduMode;
  tier: KurduTier;
  levelNo: number;
  phase: KurduPhase;
  score: number;
  lastGain: number;
  stars: number;
  hintAvailable: boolean;
  hintUsedThisStep: boolean;
  showTutorial: boolean;
  /** Sonraki bölüme geçiş var mı (Günlük'te açık saat sınırı). */
  hasNext: boolean;
  /** Günlük: saat yuvası (0..23); diğer modlarda null. */
  dailyHour: number | null;
  /** Günlük: tarih (YYYY-MM-DD). */
  dailyDate: string | null;
}

export interface KelimeEquation {
  terms: number[];
  ops: KurduOp[];
  /** Denklemin sonucu = harf kodu (1..alfabe boyu). */
  result: number;
  /** Karışık seçenekler — biri `result`. */
  options: number[];
}

export interface KelimeSnapshot extends KurduBaseSnapshot {
  mode: "kelime-avi";
  lang: Language;
  word: string[];
  category: string | null;
  revealed: boolean[];
  /** Sıradaki çözülecek harf indeksi (tüm harfler açıldıysa null). */
  current: number | null;
  equation: KelimeEquation | null;
  /** Kalan yanlış hakkı (3 → 0). */
  wrongsLeft: number;
  /** İpucu: doğru seçeneğin indeksi (vurgulanır). */
  hintOption: number | null;
}

export interface SerisiSnapshot extends KurduBaseSnapshot {
  mode: "islem-serisi" | "gunluk";
  start: number;
  steps: number[];
  ops: KurduOp[];
  /** Sabit parantez şekli (yalnız Günlük Zor): ilk iki terim tek parça. */
  paren: boolean;
  /** Adım adım ara sonuçlar (geçersiz bölmede null — K14). */
  results: (number | null)[];
  target: number;
  clicks: number;
  clickLimit: number;
  canUndo: boolean;
  hintOp: number | null;
  deadEnd: boolean;
  /** Son dokunuşta geçersiz ÷ atlandı (kısa bilgi için). */
  skippedDiv: boolean;
}

export type KurduSnapshot = KelimeSnapshot | SerisiSnapshot;

export interface KurduApi {
  getSnapshot(): KurduSnapshot;
  subscribe(fn: () => void): () => void;
  /** Kelime Avı: seçenek seç (doğru → harf açılır, yanlış → hak düşer). */
  answerOption(index: number): void;
  /** İşlem Serisi / Günlük: işaret çevir (+ ↔ −). */
  flipOp(index: number): void;
  /** İşlem Serisi / Günlük: son hamleyi geri al (1 tık). */
  undo(): void;
  requestHint(type: KurduHintType): Promise<boolean>;
  clearHint(): void;
  dismissTutorial(): void;
  restart(): void;
  nextLevel(): void;
  exit(): void;
}

export interface KurduCheckpointPayload {
  mode: KurduMode;
  tier: KurduTier;
  levelNo: number;
  completed?: boolean;
  /** Günlük: çözülen saat yuvası (0..23). */
  dailyHour?: number;
  dailyDate?: string;
}
