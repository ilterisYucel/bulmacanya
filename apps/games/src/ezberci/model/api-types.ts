/** Ezberci API tipleri — UI ↔ modül köprüsü. */
import type { Language } from "@bulmacanya/shared";
import type { EzberHintType } from "./hints";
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
  /** Aktif gözetleme (harf-goster) yuvası; null = yok. UI 3 sn sonra `clearPeek` çağırır. */
  peekIndex: number | null;
  /** Gözetleme satın alındı, hedef yuva bekleniyor (K53). */
  peekArmed: boolean;
  /** Süpürme aktif — girdi kilitli (K11). */
  sweeping: boolean;
  /** Bu kelimede yapılan süpürme sayısı (ücretsiz + sis ipucu). */
  sweepsUsed: number;
  /** Bu kelimede manuel açma tavanı (K6/K12); `opens` ile birlikte gösterilir. */
  openCap: number;
  /** Karışık mod adayları (hedef dahil; diğer modlarda boş). */
  candidates: string[];
  /** Bütçe bitti + supabın ulaşamadığı kapalı yuvalar (K16, görsel kilit). */
  locked: number[];
  /** "Göster" kullanılabilir mi (K1/K11 — tek kaynak; UI kural hesaplamaz, D4). */
  showAvailable: boolean;
  /** İpucu kullanılabilirliği — buton durumu (K51-K55). */
  hintAvailable: Record<EzberHintType, boolean>;
  /** E2E — UI göstermez. */
  solutionWords: string[];
  target: string;
}

export interface EzberApi {
  getSnapshot(): EzberSnapshot;
  subscribe(fn: () => void): () => void;
  /** Kapalı yuvayı aç (en eski açık kapanır; bütçe tavanı K12). */
  openTile(index: number): void;
  /** Ücretsiz süpürmeyi başlat (Sıralı/Karışık; kelime başına 1 — K1/K11). */
  show(): void;
  /** Cevap yuvasına harf yerleştir. */
  placeLetter(slot: number, letter: string): void;
  clearSlot(slot: number): void;
  /** Cevabı kilitle: doğruysa kelime geçer, yanlışsa supap (K3/K13). */
  lock(): void;
  /** Karışık modda aday seç: doğruysa kelime geçer, yanlışsa supap (K2). */
  selectWord(index: number): void;
  /** İpucu iste — shell coin onayı (`hintHost.grant`) sonrası uygulanır (K56). */
  requestHint(type: EzberHintType): Promise<boolean>;
  /** Gözetleme modunda kapalı yuvayı göster (3 sn; süreyi UI yönetir — K53). */
  peekTile(index: number): void;
  clearPeek(): void;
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
}
