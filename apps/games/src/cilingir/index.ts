/**
 * index — CilingirModule: IGameModule + dönen halka motoru (SPEC §2–§6).
 *
 * - Model saf (`model/`), UI Pixi/DOM (`ui/`).
 * - Modlar: anahtar (kelime açık), bilmece (kategori; kelime gizli), turbo (süreli).
 * - Bölüm sonu: skor + levelCompleted + saveRequested
 *   `{mode,tier,levelNo+1,completed:true,coins:1}`.
 */
import { createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { CILINGIR_STRINGS, GameModuleState, type Language } from "@bulmacanya/shared";
import { ModuleLifecycle } from "../lib/module-lifecycle";
import { CilingirStage } from "./ui/CilingirStage";
import {
  categoryOf,
  dictionaryFor,
  generatePuzzle,
  hintRing,
  isSolved,
  mulberry32,
  rotate,
  windowWord,
  type CilingirMode,
  type CilingirTier,
  type Puzzle,
} from "./model/rings";
import { levelScore } from "./model/scoring";
import { canHarfGoster, type CilingirHintType } from "./model/hints";
import type { CilingirApi, CilingirSnapshot } from "./model/api-types";

export type {
  CilingirMode,
  CilingirTier,
  Puzzle,
} from "./model/rings";
export { TIER_RULES, generatePuzzle, mulberry32 } from "./model/rings";
export type { Language } from "@bulmacanya/shared";
export type { CilingirHintType } from "./model/hints";
export { HINT_COSTS } from "./model/hints";
export type { CilingirSnapshot } from "./model/api-types";

export interface CilingirHintHost {
  grant(hintType: CilingirHintType): Promise<boolean>;
}

export interface CilingirOptions {
  mode?: CilingirMode;
  language?: Language;
  tier?: CilingirTier;
  levelNo?: number;
  seed?: number;
  hintHost?: CilingirHintHost;
}

/** Hub `saveRequested` payload'ı (levelNo = sıradaki bölüm). */
export interface CilingirCheckpointPayload {
  mode: CilingirMode;
  tier: CilingirTier;
  levelNo: number;
  completed?: boolean;
  coins?: number;
}

const TURBO_SECONDS = 90;
const TICK_MS = 250;

export class CilingirModule extends ModuleLifecycle implements CilingirApi {
  private readonly mode: CilingirMode;
  private readonly language: Language;
  private readonly tier: CilingirTier;
  private readonly baseSeed: number;
  private readonly hintHost?: CilingirHintHost;
  private levelNo: number;

  private puzzle!: Puzzle;
  private rotations: number[] = [];
  private moves = 0;
  private bonus = new Set<string>();
  private bonusScore = 0;
  private totalScore = 0;
  private lastGain = 0;
  private lastWord: string | null = null;
  private lastBonus: string | null = null;
  private feedback: string | null = null;
  private phase: "playing" | "victory" | "gameover" = "playing";
  private timeLeft: number | null = null;
  private revealedWord = false;

  private root: Root | null = null;
  private container: HTMLElement | null = null;
  private timerId: ReturnType<typeof setInterval> | null = null;
  private readonly uiListeners = new Set<() => void>();

  constructor(options: CilingirOptions = {}) {
    super("cilingir");
    this.mode = options.mode ?? "anahtar";
    this.language = options.language ?? "tr";
    this.tier = options.tier ?? "kolay";
    this.levelNo = options.levelNo ?? 0;
    this.baseSeed = options.seed ?? Math.floor(Math.random() * 2 ** 31);
    this.hintHost = options.hintHost;
  }

  // --- API ---

  getSnapshot(): CilingirSnapshot {
    return {
      mode: this.mode,
      language: this.language,
      tier: this.tier,
      levelNo: this.levelNo,
      phase: this.phase,
      length: this.puzzle.length,
      slots: this.puzzle.slots,
      rings: this.puzzle.rings,
      rotations: this.rotations,
      word:
        this.mode !== "bilmece" || this.revealedWord ? this.puzzle.word : null,
      category: this.puzzle.category,
      solution: this.puzzle.solution,
      moves: this.moves,
      score: this.totalScore,
      lastGain: this.lastGain,
      bonusWords: [...this.bonus],
      lastBonus: this.lastBonus,
      lastWord: this.lastWord,
      feedback: this.feedback,
      timeLeft: this.timeLeft,
      revealedWord: this.revealedWord,
      hintAvailable: {
        "harf-goster": canHarfGoster(this.puzzle, this.rotations),
        "kelime-goster": this.mode === "bilmece" && !this.revealedWord,
      },
    };
  }

  subscribe(fn: () => void): () => void {
    this.uiListeners.add(fn);
    return () => this.uiListeners.delete(fn);
  }

  rotate(ring: number, delta: number): void {
    if (this.phase !== "playing") return;
    const count = this.puzzle.slots[ring];
    if (count === undefined) return;
    this.rotations = rotate(this.rotations, ring, delta, count);
    this.moves += 1;
    this.afterChange();
  }

  setRotation(ring: number, value: number): void {
    if (this.phase !== "playing") return;
    const count = this.puzzle.slots[ring];
    if (count === undefined) return;
    this.rotations[ring] = ((value % count) + count) % count;
    this.moves += 1;
    this.afterChange();
  }

  async requestHint(type: CilingirHintType): Promise<boolean> {
    if (this.phase !== "playing") return false;
    const available = this.getSnapshot().hintAvailable[type];
    if (!available) return false;
    this.emit("hintRequested", { hintType: type });
    const granted = this.hintHost ? await this.hintHost.grant(type) : false;
    if (!granted) return false;

    if (type === "harf-goster") {
      const ring = hintRing(this.puzzle, this.rotations);
      if (ring === null) return false;
      this.rotations[ring] = this.puzzle.solution[ring]!;
    } else {
      this.revealedWord = true;
    }
    this.afterChange();
    return true;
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
    this.root.render(createElement(CilingirStage, { api: this }));

    if (import.meta.env.DEV) {
      (window as unknown as Record<string, unknown>).__cilingir = this;
    }
  }

  async start(): Promise<void> {
    await super.start();
    this.startTimerIfRunning();
  }

  pause(): void {
    super.pause();
    this.stopTimer();
  }

  resume(): void {
    super.resume();
    this.startTimerIfRunning();
  }

  exit(): void {
    this.stopTimer();
    this.root?.unmount();
    this.root = null;
    this.container?.remove();
    this.container = null;
    this.uiListeners.clear();
    const bridge = window as unknown as Record<string, unknown>;
    if (bridge.__cilingir === this) delete bridge.__cilingir;
    super.exit();
  }

  // --- iç ---

  private newLevel(): void {
    this.puzzle = generatePuzzle(
      this.tier,
      mulberry32(this.baseSeed + this.levelNo * 7919),
      this.mode,
      this.language,
    );
    this.rotations = [...this.puzzle.initial];
    this.moves = 0;
    this.bonus = new Set();
    this.bonusScore = 0;
    this.lastGain = 0;
    this.lastWord = null;
    this.lastBonus = null;
    this.feedback = null;
    this.phase = "playing";
    this.revealedWord = false;
    this.timeLeft = this.mode === "turbo" ? TURBO_SECONDS : null;
    this.startTimerIfRunning();
    this.notify();
  }

  /** Her dönüş sonrası: zafer / Bilmece kategorisi / bonus kelimeler. */
  private afterChange(): void {
    this.lastBonus = null;
    this.feedback = null;
    const word = windowWord(this.puzzle, this.rotations);

    if (isSolved(this.puzzle, this.rotations)) {
      this.finish(word);
      return;
    }
    if (this.mode === "bilmece" && dictionaryFor(this.puzzle.length, this.language).has(word)) {
      if (categoryOf(word, this.language) === this.puzzle.category) {
        this.finish(word);
        return;
      }
      this.feedback = `${word} ${CILINGIR_STRINGS[this.language].categoryMismatch}`;
    }

    // Bonus yalnız okuma penceresindeki kelimeden (halka sayıları farklı).
    if (
      word !== this.puzzle.word &&
      dictionaryFor(this.puzzle.length).has(word) &&
      !this.bonus.has(word)
    ) {
      this.bonus.add(word);
      this.bonusScore += 30;
      this.lastBonus = word;
    }
    this.notify();
  }

  private finish(word: string): void {
    this.phase = "victory";
    this.lastWord = word;
    this.lastGain = levelScore(
      this.puzzle.length,
      this.moves,
      this.bonus.size,
    );
    this.totalScore += this.lastGain;
    this.stopTimer();
    this.emit("score", { score: this.totalScore });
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
      } satisfies CilingirCheckpointPayload,
    });
    this.notify();
  }

  private startTimerIfRunning(): void {
    if (this.mode !== "turbo" || this.phase !== "playing") return;
    if (this.currentState !== GameModuleState.Running) return;
    this.stopTimer();
    this.timerId = setInterval(() => {
      if (this.phase !== "playing" || this.timeLeft === null) return;
      this.timeLeft = Math.max(0, this.timeLeft - TICK_MS / 1000);
      if (this.timeLeft === 0) {
        this.phase = "gameover";
        this.stopTimer();
      }
      this.notify();
    }, TICK_MS);
  }

  private stopTimer(): void {
    if (this.timerId !== null) clearInterval(this.timerId);
    this.timerId = null;
  }

  private notify(): void {
    for (const fn of this.uiListeners) fn();
  }
}
