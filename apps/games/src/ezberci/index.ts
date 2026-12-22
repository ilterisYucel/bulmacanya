/**
 * index — EzberciModule: IGameModule + sisli kelime kurma motoru (SPEC §3).
 *
 * - Model saf (`model/`), UI DOM (`ui/`).
 * - Modlar: sıralı (süpürme + yaz), karışık (süpürme + 4 aday seç), fırtına
 *   (sıralı board + 2.5 sn'de bir otomatik pencere + 90 sn bölüm süresi).
 * - Bölüm = 5 kelime; doğru kilit/seçim → sonraki kelime; yanlış → supap (ilk kapalı
 *   açılır, bütçe/opens artmaz) + kelime kazancından −20 (K3/K4/K13).
 * - Kopyalama döngüsü kapalı: Göster süpürmesi (1 ücretsiz, girdi kilitli) + açma
 *   bütçesi (openBudget = L−k < L) — K1/K6/K11/K12.
 * - İpuçları (§5.4 K51-K56): shell coin onayı sonrası; açma saymaz. Gözetle
 *   (3 sn, hedef yuva seçilir) · Sis Kalktı (2. süpürme, kelime başına 1) · Süre Ekle (+15 sn).
 */
import { createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { ALPHABETS, EZBER_STRINGS, GameModuleState, type Language } from "@bulmacanya/shared";
import { ModuleLifecycle } from "../lib/module-lifecycle";
import { EzberciStage } from "./ui/EzberciStage";
import {
  TIER_RULES,
  WORDS_PER_LEVEL,
  mulberry32,
  openBudget,
  pickCandidates,
  pickLevelWords,
  scramble,
  type EzberMode,
  type EzberTier,
} from "./model/words";
import { lockedTiles, openTile } from "./model/fog";
import { FIRTINA_WORD_SCORE, wordGain, wordScore } from "./model/scoring";
import { closedTiles, hintAvailable, type EzberHintType } from "./model/hints";
import type {
  EzberApi,
  EzberCheckpointPayload,
  EzberSnapshot,
} from "./model/api-types";

export type { EzberMode, EzberTier } from "./model/words";
export { TIER_RULES, WORDS_PER_LEVEL } from "./model/words";
export type { EzberCheckpointPayload, EzberSnapshot } from "./model/api-types";
export type { EzberHintType } from "./model/hints";
export { HINT_COSTS } from "./model/hints";

/** Fırtına bölüm süresi (sn) — SözKilit Turbo ile aynı. */
export const FIRTINA_TOTAL_SECONDS = 90;
/** Fırtına'da pencerenin otomatik kayma aralığı (ms). */
export const FIRTINA_ADVANCE_MS = 2500;
const TICK_MS = 250;
const BRIDGE_KEY = "__ezberci";

/** Shell ipucu onayı — modül maliyet bilmez (K56). */
export interface EzberHintHost {
  grant(hintType: EzberHintType): Promise<boolean>;
}

export interface EzberOptions {
  mode?: EzberMode;
  language?: Language;
  tier?: EzberTier;
  levelNo?: number;
  seed?: number;
  hintHost?: EzberHintHost;
}

export class EzberciModule extends ModuleLifecycle implements EzberApi {
  private readonly mode: EzberMode;
  private readonly language: Language;
  private readonly tier: EzberTier;
  private readonly baseSeed: number;
  private levelNo: number;

  private words: string[] = [];
  private boards: string[][] = [];
  private wordIndex = 0;
  private open: number[] = [];
  private wordOpens = 0;
  private totalOpens = 0;
  private wrongLocks = 0;
  /** Bu kelimedeki yanlış kilit/seçim (skor cezası K4/K13). */
  private wordWrong = 0;
  private answer: (string | null)[] = [];
  private score = 0;
  private lastGain = 0;
  private get showAvailable(): boolean {
    return (
      this.phase === "playing" &&
      !this.sweeping &&
      this.mode !== "firtina" &&
      this.sweepsUsed < 1
    );
  }

  /** Karışık mod adayları — kelime başına 4 (K7/K14). */
  private candidatesList: string[][] = [];
  private sweeping = false;
  private sweepsUsed = 0;
  private sweepCursor = 0;
  private phase: "playing" | "victory" | "gameover" = "playing";
  private timeLeft: number | null = null;
  private feedback: string | null = null;
  private feedbackKind: "ok" | "warn" | null = null;
  private advanceCursor = 0;
  private readonly hintHost: EzberHintHost | undefined;
  private peekIndex: number | null = null;
  private peekArmed = false;
  private sisUsedThisWord = false;

  private root: Root | null = null;
  private container: HTMLElement | null = null;
  private readonly uiListeners = new Set<() => void>();
  private tickId: ReturnType<typeof setInterval> | null = null;
  private advanceId: ReturnType<typeof setInterval> | null = null;
  private sweepId: ReturnType<typeof setInterval> | null = null;

  constructor(options: EzberOptions = {}) {
    super("ezberci");
    this.mode = options.mode ?? "sirali";
    this.language = options.language ?? "tr";
    this.tier = options.tier ?? "kolay";
    this.levelNo = options.levelNo ?? 0;
    this.baseSeed = options.seed ?? Math.floor(Math.random() * 2 ** 31);
    this.hintHost = options.hintHost;
  }

  private get windowM(): number {
    return TIER_RULES[this.tier].m;
  }

  // --- API ---

  getSnapshot(): EzberSnapshot {
    const board = this.boards[this.wordIndex] ?? [];
    return {
      mode: this.mode,
      language: this.language,
      tier: this.tier,
      levelNo: this.levelNo,
      phase: this.phase,
      wordIndex: this.wordIndex,
      wordCount: WORDS_PER_LEVEL,
      wordLength: board.length,
      board: [...board],
      open: [...this.open],
      answer: [...this.answer],
      opens: this.wordOpens,
      totalOpens: this.totalOpens,
      wrongLocks: this.wrongLocks,
      score: this.score,
      lastGain: this.lastGain,
      windowM: this.windowM,
      timeLeft: this.timeLeft,
      feedback: this.feedback,
      feedbackKind: this.feedbackKind,
      peekIndex: this.peekIndex,
      peekArmed: this.peekArmed,
      sweeping: this.sweeping,
      sweepsUsed: this.sweepsUsed,
      openCap: openBudget(this.tier, board.length),
      candidates: [...(this.candidatesList[this.wordIndex] ?? [])],
      locked:
        this.mode === "firtina" || this.sweeping || this.phase !== "playing"
          ? []
          : lockedTiles(
              this.open,
              board.length,
              this.windowM,
              openBudget(this.tier, board.length) - this.wordOpens,
            ),
      showAvailable: this.showAvailable,
      hintAvailable: hintAvailable({
        phase: this.phase,
        mode: this.mode,
        open: this.open,
        length: board.length,
        sisUsed: this.sisUsedThisWord,
        sweeping: this.sweeping,
      }),
      solutionWords: [...this.words],
      target: this.words[this.wordIndex] ?? "",
    };
  }

  subscribe(fn: () => void): () => void {
    this.uiListeners.add(fn);
    return () => this.uiListeners.delete(fn);
  }

  openTile(index: number): void {
    if (this.phase !== "playing" || this.sweeping) return;
    const board = this.boards[this.wordIndex];
    if (!board || index < 0 || index >= board.length) return;
    if (this.open.includes(index)) return; // açık yuva bütçe yakmaz (K12)
    if (this.wordOpens >= openBudget(this.tier, board.length)) {
      this.feedback = EZBER_STRINGS[this.language].budgetFull;
      this.feedbackKind = "warn";
      this.notify();
      return;
    }
    this.open = openTile(this.open, index, this.windowM);
    this.wordOpens += 1;
    this.totalOpens += 1;
    this.clearFeedback();
    this.notify();
  }

  show(): void {
    if (!this.showAvailable) return; // Sıralı/Karışık + kelime başına 1 (K1/K11)
    this.startSweep();
  }

  placeLetter(slot: number, letter: string): void {
    if (this.phase !== "playing" || this.sweeping) return;
    if (!ALPHABETS[this.language].includes(letter)) return;
    if (slot < 0 || slot >= this.answer.length) return;
    this.answer[slot] = letter;
    this.clearFeedback();
    this.notify();
  }

  clearSlot(slot: number): void {
    if (this.phase !== "playing" || this.sweeping) return;
    if (slot < 0 || slot >= this.answer.length) return;
    this.answer[slot] = null;
    this.notify();
  }

  lock(): void {
    if (this.phase !== "playing" || this.sweeping) return;
    if (this.mode === "karisik") return; // Karışık'ta giriş selectWord (K2)
    if (this.answer.some((ch) => ch === null)) {
      this.feedback = EZBER_STRINGS[this.language].fillFirst;
      this.feedbackKind = "warn";
      this.notify();
      return;
    }
    const guess = this.answer.join("");
    if (guess === this.words[this.wordIndex]) {
      this.completeWord(guess);
      return;
    }
    this.failWrong();
  }

  selectWord(index: number): void {
    if (this.phase !== "playing" || this.sweeping) return;
    if (this.mode !== "karisik") return;
    const pick = this.candidatesList[this.wordIndex]?.[index];
    if (pick === undefined) return;
    if (pick === this.words[this.wordIndex]) {
      this.completeWord(pick);
      return;
    }
    this.failWrong();
  }

  async requestHint(type: EzberHintType): Promise<boolean> {
    if (!this.getSnapshot().hintAvailable[type]) return false;
    const wordIndex = this.wordIndex;
    this.emit("hintRequested", { hintType: type });
    const granted = this.hintHost ? await this.hintHost.grant(type) : false;
    // D7: onay sırasında kelime/faz/süpürme değiştiyse ipucu uygulanmaz.
    // shortcut: onay gecikirse coin harcanmış kalabilir (mevcut host senkron);
    // gecikmeli/async host gelince iade (refund) eklenmeli.
    if (
      !granted ||
      this.phase !== "playing" ||
      this.sweeping ||
      this.wordIndex !== wordIndex
    ) {
      return false;
    }
    switch (type) {
      case "harf-goster":
        this.peekArmed = true;
        break;
      case "sis-kaldir":
        this.sisUsedThisWord = true;
        this.startSweep(); // ikinci süpürme (K15)
        return true;
      case "sure-ekle":
        if (this.timeLeft !== null) this.timeLeft += 15;
        break;
    }
    this.clearFeedback();
    this.notify();
    return true;
  }

  peekTile(index: number): void {
    if (!this.peekArmed || this.phase !== "playing" || this.sweeping) return;
    const board = this.boards[this.wordIndex];
    if (!board || index < 0 || index >= board.length) return;
    if (this.open.includes(index)) return;
    this.peekArmed = false;
    this.peekIndex = index;
    this.notify();
  }

  clearPeek(): void {
    if (this.peekIndex === null) return;
    this.peekIndex = null;
    this.notify();
  }

  restart(): void {
    this.newLevel();
  }

  nextLevel(): void {
    this.levelNo += 1;
    this.newLevel();
  }

  // --- IGameModule ---

  async init(): Promise<void> {
    await super.init();
    this.newLevel();
    this.container = document.createElement("div");
    this.container.style.cssText =
      "position:fixed;inset:0;z-index:9999;background:#0b0f1a;touch-action:none;user-select:none;";
    document.body.appendChild(this.container);
    this.root = createRoot(this.container);
    this.root.render(createElement(EzberciStage, { api: this }));

    if (import.meta.env.DEV) {
      (window as unknown as Record<string, unknown>)[BRIDGE_KEY] = this;
    }
  }

  async start(): Promise<void> {
    await super.start();
    this.startTimersIfRunning();
  }

  pause(): void {
    super.pause();
    this.stopTimers();
  }

  resume(): void {
    super.resume();
    this.startTimersIfRunning();
  }

  exit(): void {
    this.stopTimers();
    this.root?.unmount();
    this.root = null;
    this.container?.remove();
    this.container = null;
    this.uiListeners.clear();
    const bridge = window as unknown as Record<string, unknown>;
    if (bridge[BRIDGE_KEY] === this) delete bridge[BRIDGE_KEY];
    super.exit();
  }

  // --- iç ---

  private newLevel(): void {
    const rng = mulberry32(this.baseSeed + this.levelNo * 7919);
    this.words = pickLevelWords(this.tier, rng, this.language);
    this.boards = this.words.map((word) =>
      this.mode === "karisik" ? scramble(word, rng) : [...word],
    );
    this.candidatesList = this.words.map((word) =>
      this.mode === "karisik" ? pickCandidates(word, this.tier, rng, this.language) : [],
    );
    this.wordIndex = 0;
    this.wordOpens = 0;
    this.totalOpens = 0;
    this.wrongLocks = 0;
    this.wordWrong = 0;
    this.score = 0;
    this.lastGain = 0;
    this.phase = "playing";
    this.open = [];
    this.sweeping = false;
    this.sweepsUsed = 0;
    this.answer = Array(this.boards[0]?.length ?? 0).fill(null);
    this.timeLeft = this.mode === "firtina" ? FIRTINA_TOTAL_SECONDS : null;
    this.advanceCursor = 0;
    this.resetHints();
    this.clearFeedback();
    this.stopTimers();
    this.startTimersIfRunning();
    this.notify();
  }

  private nextWord(): void {
    this.wordIndex += 1;
    this.wordOpens = 0;
    this.wordWrong = 0;
    this.sweepsUsed = 0;
    this.open = [];
    this.answer = Array(this.boards[this.wordIndex]?.length ?? 0).fill(null);
    this.advanceCursor = 0;
    this.resetHints();
  }

  /** Yeni kelime/bölüm — peek/sis bayrakları sıfırlanır (K54). */
  private resetHints(): void {
    this.peekIndex = null;
    this.peekArmed = false;
    this.sisUsedThisWord = false;
  }

  /** Doğru kilit/seçim: kelime kazancı (taban − 20×yanlış) + ilerleme. */
  private completeWord(word: string): void {
    const base = this.mode === "firtina" ? FIRTINA_WORD_SCORE : wordScore(this.wordOpens);
    const gain = wordGain(base, this.wordWrong);
    this.lastGain = gain;
    this.score += gain;
    this.feedback = `${word} ✓`;
    this.feedbackKind = "ok";
    if (this.wordIndex + 1 >= WORDS_PER_LEVEL) {
      this.finish();
      return;
    }
    this.nextWord();
    this.notify();
  }

  /** K3/K13 emniyet supabı: ilk kapalı kutu açılır (bütçe/opens artmaz) + ceza. */
  private failWrong(): void {
    this.wordWrong += 1;
    this.wrongLocks += 1;
    const board = this.boards[this.wordIndex];
    if (board && board.length > 0) {
      const firstClosed = closedTiles(this.open, board.length)[0];
      if (firstClosed !== undefined) {
        this.open = openTile(this.open, firstClosed, this.windowM);
      }
    }
    this.feedback = EZBER_STRINGS[this.language].wrongLock;
    this.feedbackKind = "warn";
    this.notify();
  }

  /** K1/K11 süpürme: pencere kelime üzerinden bir kez kayar, girdi kilitli. */
  private startSweep(): void {
    const board = this.boards[this.wordIndex];
    if (!board || board.length === 0) return;
    this.sweeping = true;
    this.sweepsUsed += 1;
    this.open = openTile([], 0, this.windowM);
    this.sweepCursor = 1;
    this.clearFeedback();
    this.notify();
    this.sweepId = setInterval(() => this.sweepStep(), this.sweepStepMs());
  }

  private sweepStepMs(): number {
    return TIER_RULES[this.tier].sweepStepSec * 1000;
  }

  private sweepStep(): void {
    if (!this.sweeping) return;
    const length = this.boards[this.wordIndex]?.length ?? 0;
    if (this.sweepCursor < length) {
      this.open = openTile(this.open, this.sweepCursor, this.windowM);
      this.sweepCursor += 1;
      this.notify();
      return;
    }
    this.finishSweep();
  }

  private finishSweep(): void {
    if (this.sweepId !== null) clearInterval(this.sweepId);
    this.sweepId = null;
    this.sweeping = false;
    this.open = [];
    this.notify();
  }

  private finish(): void {
    this.phase = "victory";
    this.stopTimers();
    this.emit("score", { score: this.score });
    this.emit("levelCompleted", {
      levelId: `${this.mode}:${this.tier}:${this.levelNo}`,
    });
    this.emit("saveRequested", {
      payload: {
        mode: this.mode,
        tier: this.tier,
        levelNo: this.levelNo + 1,
        completed: true,
      } satisfies EzberCheckpointPayload,
    });
    this.notify();
  }

  private startTimersIfRunning(): void {
    this.stopTimers();
    if (this.mode !== "firtina") return;
    if (this.currentState !== GameModuleState.Running) return;

    this.tickId = setInterval(() => {
      if (this.phase !== "playing" || this.timeLeft === null) return;
      this.timeLeft = Math.max(0, this.timeLeft - TICK_MS / 1000);
      if (this.timeLeft === 0) {
        this.phase = "gameover";
        this.feedback = EZBER_STRINGS[this.language].timeup;
        this.feedbackKind = "warn";
        this.stopTimers();
      }
      this.notify();
    }, TICK_MS);

    this.advanceId = setInterval(() => {
      if (this.phase !== "playing") return;
      const board = this.boards[this.wordIndex];
      if (!board || board.length === 0) return;
      const index = this.advanceCursor % board.length;
      this.advanceCursor += 1;
      this.open = openTile(this.open, index, this.windowM);
      this.notify();
    }, FIRTINA_ADVANCE_MS);
  }

  private stopTimers(): void {
    if (this.tickId !== null) clearInterval(this.tickId);
    if (this.advanceId !== null) clearInterval(this.advanceId);
    if (this.sweepId !== null) clearInterval(this.sweepId);
    this.tickId = null;
    this.advanceId = null;
    this.sweepId = null;
    // Pause/newLevel: yarım süpürme kapanır (çıkmaz girdi kilidi yok).
    if (this.sweeping) {
      this.sweeping = false;
      this.open = [];
    }
  }

  private clearFeedback(): void {
    this.feedback = null;
    this.feedbackKind = null;
  }

  private notify(): void {
    for (const fn of this.uiListeners) fn();
  }
}
