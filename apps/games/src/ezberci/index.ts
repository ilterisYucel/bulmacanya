/**
 * index — EzberciModule: IGameModule + sisli kelime kurma motoru (SPEC §3).
 *
 * - Model saf (`model/`), UI DOM (`ui/`).
 * - Modlar: sıralı (board sıralı), karışık (harfler karışık), fırtına
 *   (sıralı board + 2.5 sn'de bir otomatik pencere + 90 sn bölüm süresi).
 * - Bölüm = 5 kelime; doğru kilit → sonraki kelime; yanlış kilit → +2 açma.
 * - İpuçları (§5.4 K51-K56): shell coin onayı sonrası; açma saymaz. Gözetle
 *   (3 sn, hedef yuva seçilir) · Sis Kalktı (2 sn, kelime başına 1) · Süre Ekle (Fırtına +15 sn).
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
  pickLevelWords,
  scramble,
  type EzberMode,
  type EzberTier,
} from "./model/words";
import { openTile } from "./model/fog";
import { FIRTINA_WORD_SCORE, wordScore } from "./model/scoring";
import { hintAvailable, type EzberHintType } from "./model/hints";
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
  private answer: (string | null)[] = [];
  private score = 0;
  private lastGain = 0;
  private phase: "playing" | "victory" | "gameover" = "playing";
  private timeLeft: number | null = null;
  private feedback: string | null = null;
  private feedbackKind: "ok" | "warn" | null = null;
  private advanceCursor = 0;
  private readonly hintHost: EzberHintHost | undefined;
  private peekIndex: number | null = null;
  private peekArmed = false;
  private flash = false;
  private sisUsedThisWord = false;

  private root: Root | null = null;
  private container: HTMLElement | null = null;
  private readonly uiListeners = new Set<() => void>();
  private tickId: ReturnType<typeof setInterval> | null = null;
  private advanceId: ReturnType<typeof setInterval> | null = null;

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
      flash: this.flash,
      hintAvailable: hintAvailable({
        phase: this.phase,
        mode: this.mode,
        open: this.open,
        length: board.length,
        sisUsed: this.sisUsedThisWord,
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
    if (this.phase !== "playing") return;
    const board = this.boards[this.wordIndex];
    if (!board || index < 0 || index >= board.length) return;
    this.open = openTile(this.open, index, this.windowM);
    this.wordOpens += 1;
    this.totalOpens += 1;
    this.clearFeedback();
    this.notify();
  }

  placeLetter(slot: number, letter: string): void {
    if (this.phase !== "playing") return;
    if (!ALPHABETS[this.language].includes(letter)) return;
    if (slot < 0 || slot >= this.answer.length) return;
    this.answer[slot] = letter;
    this.clearFeedback();
    this.notify();
  }

  clearSlot(slot: number): void {
    if (this.phase !== "playing") return;
    if (slot < 0 || slot >= this.answer.length) return;
    this.answer[slot] = null;
    this.notify();
  }

  lock(): void {
    if (this.phase !== "playing") return;
    if (this.answer.some((ch) => ch === null)) {
      this.feedback = EZBER_STRINGS[this.language].fillFirst;
      this.feedbackKind = "warn";
      this.notify();
      return;
    }
    const guess = this.answer.join("");
    if (guess === this.words[this.wordIndex]) {
      this.lastGain =
        this.mode === "firtina" ? FIRTINA_WORD_SCORE : wordScore(this.wordOpens);
      this.score += this.lastGain;
      this.feedback = `${guess} ✓`;
      this.feedbackKind = "ok";
      if (this.wordIndex + 1 >= WORDS_PER_LEVEL) {
        this.finish();
        return;
      }
      this.nextWord();
      this.notify();
      return;
    }
    this.wordOpens += 2;
    this.totalOpens += 2;
    this.wrongLocks += 1;
    this.feedback = EZBER_STRINGS[this.language].wrongLock;
    this.feedbackKind = "warn";
    this.notify();
  }

  async requestHint(type: EzberHintType): Promise<boolean> {
    if (!this.getSnapshot().hintAvailable[type]) return false;
    this.emit("hintRequested", { hintType: type });
    const granted = this.hintHost ? await this.hintHost.grant(type) : false;
    if (!granted || this.phase !== "playing") return false;
    switch (type) {
      case "harf-goster":
        this.peekArmed = true;
        break;
      case "sis-kaldir":
        this.sisUsedThisWord = true;
        this.flash = true;
        break;
      case "sure-ekle":
        if (this.timeLeft !== null) this.timeLeft += 15;
        break;
    }
    this.clearFeedback();
    this.notify();
    return true;
  }

  peekTile(index: number): void {
    if (!this.peekArmed || this.phase !== "playing") return;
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

  clearFlash(): void {
    if (!this.flash) return;
    this.flash = false;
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
    this.wordIndex = 0;
    this.wordOpens = 0;
    this.totalOpens = 0;
    this.wrongLocks = 0;
    this.score = 0;
    this.lastGain = 0;
    this.phase = "playing";
    this.open = [];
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
    this.open = [];
    this.answer = Array(this.boards[this.wordIndex]?.length ?? 0).fill(null);
    this.advanceCursor = 0;
    this.resetHints();
  }

  /** Yeni kelime/bölüm — peek/flash/sis bayrakları sıfırlanır (K54). */
  private resetHints(): void {
    this.peekIndex = null;
    this.peekArmed = false;
    this.flash = false;
    this.sisUsedThisWord = false;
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
        coins: 1,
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
    this.tickId = null;
    this.advanceId = null;
  }

  private clearFeedback(): void {
    this.feedback = null;
    this.feedbackKind = null;
  }

  private notify(): void {
    for (const fn of this.uiListeners) fn();
  }
}
