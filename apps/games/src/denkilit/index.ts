/**
 * index — DenkilitModule: IGameModule + kadran kilit motoru (SPEC K1–K12).
 *
 * - Model saf (`model/`), UI DOM (`ui/`).
 * - Modlar: denklem (Denklem Kadranı) · cark (Çark Denklemi) · isin (İşaret Işınları).
 * - Kayıp yok; zaferde tek `saveRequested {mode,tier,levelNo+1,completed:true}`.
 */
import { createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import {
  GameModuleError,
  GameModuleErrorCategory,
  GameModuleState,
} from "@bulmacanya/shared";
import { ModuleLifecycle } from "../lib/module-lifecycle";
import { DenkilitStage } from "./ui/DenkilitStage";
import {
  evaluate,
  generatePuzzle,
  isSolved,
  mulberry32,
  rotate,
  type Puzzle,
} from "./model/puzzle";
import { isDenkMode, isDenkTier } from "./model/tiers";
import { applyHint, canHint, type DenkHintType } from "./model/hints";
import { levelScore } from "./model/scoring";
import type {
  DenkApi,
  DenkCheckpointPayload,
  DenkMode,
  DenkOp,
  DenkSnapshot,
  DenkTier,
} from "./model/types";

export type {
  DenkApi,
  DenkCheckpointPayload,
  DenkMode,
  DenkReader,
  DenkSlot,
  DenkSnapshot,
  DenkOp,
  DenkTier,
  Puzzle,
  ReaderDir,
} from "./model/types";
export type { DenkHintType } from "./model/hints";
export { HINT_COSTS } from "./model/hints";
export { DENK_MODES, DENK_TIERS, TIER_RULES, isDenkMode, isDenkTier, slotsFor } from "./model/tiers";
export { evaluate, generatePuzzle, isSolved, mulberry32 } from "./model/puzzle";

export interface DenkHintHost {
  grant(hintType: DenkHintType): Promise<boolean>;
}

export interface DenkOptions {
  mode?: DenkMode;
  tier?: DenkTier;
  levelNo?: number;
  seed?: number;
  hintHost?: DenkHintHost;
  tutorial?: boolean;
  onTutorialDone?: () => void;
}

const BRIDGE_KEY = "__denkilit";

export class DenkilitModule extends ModuleLifecycle implements DenkApi {
  private readonly mode: DenkMode;
  private readonly tier: DenkTier;
  private readonly baseSeed: number;
  private readonly hintHost?: DenkHintHost;
  private readonly onTutorialDone?: () => void;
  private levelNo: number;
  private attempt = 0;
  private puzzle!: Puzzle;
  private rotations: number[] = [];
  private ops: DenkOp[] = [];
  private moves = 0;
  private totalScore = 0;
  private lastGain = 0;
  private phase: "playing" | "victory" = "playing";
  private showTutorial: boolean;
  private saved = false;

  private root: Root | null = null;
  private container: HTMLElement | null = null;
  private readonly uiListeners = new Set<() => void>();

  constructor(options: DenkOptions = {}) {
    const mode = options.mode ?? "denklem";
    const tier = options.tier ?? "kolay";
    if (!isDenkMode(mode) || !isDenkTier(tier)) {
      throw new GameModuleError(
        GameModuleErrorCategory.WrongState,
        "denkilit: geçersiz mod veya kademe",
      );
    }
    super("denkilit");
    this.mode = mode;
    this.tier = tier;
    this.levelNo = options.levelNo ?? 0;
    this.baseSeed = options.seed ?? Date.now();
    this.hintHost = options.hintHost;
    this.onTutorialDone = options.onTutorialDone;
    this.showTutorial = options.tutorial ?? false;
    this.resetPuzzle();
  }

  // --- API ---

  getSnapshot(): DenkSnapshot {
    const { values, matched } = evaluate(this.puzzle, this.rotations, this.ops);
    return {
      mode: this.mode,
      tier: this.tier,
      levelNo: this.levelNo,
      phase: this.phase,
      rings: this.puzzle.rings,
      slots: [...this.puzzle.slots],
      cells: this.puzzle.cells.map((ring) => ring.map((cell) => ({ ...cell }))),
      rotations: [...this.rotations],
      ops: [...this.ops],
      readers: this.puzzle.readers.map((reader) => ({ ...reader })),
      values,
      matched,
      moves: this.moves,
      score: this.totalScore,
      lastGain: this.lastGain,
      hintAvailable:
        this.phase === "playing" &&
        canHint(this.puzzle, this.rotations, this.ops) &&
        !this.showTutorial,
      solution: [...this.puzzle.solution],
      solutionOps: [...this.puzzle.solutionOps],
      showTutorial: this.showTutorial,
    };
  }

  subscribe(fn: () => void): () => void {
    this.uiListeners.add(fn);
    return () => {
      this.uiListeners.delete(fn);
    };
  }

  rotate(ring: number, delta: number): void {
    if (this.phase !== "playing" || this.showTutorial) return;
    const slots = this.puzzle.slots[ring];
    if (slots === undefined) return;
    if (!Number.isInteger(ring) || !Number.isInteger(delta)) return;
    const next = rotate(this.rotations, ring, delta, slots);
    if (next[ring] === this.rotations[ring]) return;
    this.rotations = next;
    this.afterChange();
  }

  setRotation(ring: number, value: number): void {
    if (this.phase !== "playing" || this.showTutorial) return;
    if (!Number.isInteger(ring) || !Number.isInteger(value)) return;
    const slots = this.puzzle.slots[ring];
    if (slots === undefined) return;
    const normalized = (((value % slots) + slots) % slots);
    if (normalized === this.rotations[ring]) return;
    const next = [...this.rotations];
    next[ring] = normalized;
    this.rotations = next;
    this.afterChange();
  }

  /** `denklem`: işareti değiştir (+ ↔ −); diğer modlarda yok sayılır. */
  toggleOp(index: number): void {
    if (this.mode !== "denklem") return;
    if (this.phase !== "playing" || this.showTutorial) return;
    if (!Number.isInteger(index) || index < 0 || index >= this.ops.length) return;
    const next = [...this.ops];
    next[index] = next[index] === "+" ? "-" : "+";
    this.ops = next;
    this.afterChange();
  }

  async requestHint(type: DenkHintType): Promise<boolean> {
    if (type !== "ipucu") return false;
    if (this.phase !== "playing" || this.showTutorial) return false;
    if (!canHint(this.puzzle, this.rotations, this.ops)) return false;
    this.emit("hintRequested", { hintType: type });
    const granted = this.hintHost ? await this.hintHost.grant(type) : false;
    if (!granted) return false;
    if (this.phase !== "playing" || this.showTutorial) return false;
    const next = applyHint(this.puzzle, this.rotations, this.ops);
    if (next === null) return false;
    this.rotations = next.rotations;
    this.ops = next.ops;
    this.afterChange();
    return true;
  }

  dismissTutorial(): void {
    if (!this.showTutorial) return;
    this.showTutorial = false;
    this.onTutorialDone?.();
    this.notify();
  }

  /** Yeniden: aynı mod/kademede YENİ tohumdan bulmaca. */
  restart(): void {
    this.attempt += 1;
    this.resetPuzzle();
    this.notify();
  }

  nextLevel(): void {
    this.levelNo += 1;
    this.attempt = 0;
    this.resetPuzzle();
    this.notify();
  }

  // --- IGameModule ---

  async init(): Promise<void> {
    await super.init();
    this.resetPuzzle();
    this.container = document.createElement("div");
    this.container.style.cssText =
      "position:fixed;inset:0;z-index:9999;background:var(--bc-color-background);touch-action:none;user-select:none;";
    document.body.appendChild(this.container);
    this.root = createRoot(this.container);
    this.root.render(createElement(DenkilitStage, { api: this }));

    if (import.meta.env.DEV) {
      (window as unknown as Record<string, unknown>)[BRIDGE_KEY] = this;
    }
  }

  async start(): Promise<void> {
    await super.start();
    this.notify();
  }

  exit(): void {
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

  private resetPuzzle(): void {
    const seed = this.baseSeed + this.levelNo * 7919 + this.attempt * 104729;
    this.puzzle = generatePuzzle(this.mode, this.tier, mulberry32(seed));
    this.rotations = [...this.puzzle.initial];
    this.ops = [...this.puzzle.initialOps];
    this.moves = 0;
    this.lastGain = 0;
    this.phase = "playing";
    this.saved = false;
  }

  /** Her hamleden sonra: hamle +1, zafer kontrolü. */
  private afterChange(): void {
    this.moves += 1;
    if (isSolved(this.puzzle, this.rotations, this.ops)) {
      this.finish();
      return;
    }
    this.notify();
  }

  private finish(): void {
    this.phase = "victory";
    this.lastGain = levelScore(
      this.puzzle.rings,
      this.puzzle.readers.length,
      this.moves,
    );
    this.totalScore += this.lastGain;
    this.emit("score", { score: this.totalScore });
    this.emit("levelCompleted", {
      levelId: `${this.mode}:${this.tier}:${this.levelNo}`,
    });
    if (!this.saved) {
      this.saved = true;
      const payload: DenkCheckpointPayload = {
        mode: this.mode,
        tier: this.tier,
        levelNo: this.levelNo + 1,
        completed: true,
      };
      this.emit("saveRequested", { payload });
    }
    this.notify();
  }

  private notify(): void {
    for (const fn of this.uiListeners) fn();
  }
}
