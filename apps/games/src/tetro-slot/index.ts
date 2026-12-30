/**
 * index — TetroSlotModule: IGameModule + tetromino kaplama motoru (SPEC K1–K18).
 *
 * - Modlar: `siluet` (yeşil hedef) · `sayim` (satır/sütun toplamları) ·
 *   `sira` (sıralı kol 0→3, undo sırayı açar).
 * - Model saf (`model/`), UI DOM (`ui/`). Oyuncu parça döndürmez (K17).
 * - Kayıp yok; zaferde tek `saveRequested {mode,tier,levelNo+1,completed:true}`.
 */
import { createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import {
  GameModuleError,
  GameModuleErrorCategory,
} from "@bulmacanya/shared";
import { ModuleLifecycle } from "../lib/module-lifecycle";
import { TetroSlotStage } from "./ui/TetroSlotStage";
import { mulberry32 } from "./model/rng";
import { isTetroMode, isTetroTier } from "./model/tiers";
import { levelScore } from "./model/scoring";
import {
  applyHint,
  clearHint,
  confirm,
  createTetro,
  hintFor,
  place,
  placeNext,
  resetBoard,
  rotateReel,
  selectReel,
  toSnapshot,
  undo,
  type TetroState,
} from "./model/game";
import type { TetroHintType } from "./model/hints";
import type {
  TetroApi,
  TetroCheckpointPayload,
  TetroMode,
  TetroPlaceError,
  TetroSnapshot,
  TetroTier,
} from "./model/types";

export type {
  TetroApi,
  TetroCheckpointPayload,
  TetroMode,
  TetroPhase,
  TetroPlaceError,
  TetroSolutionPath,
  TetroSolutionStep,
  TetroSnapshot,
  TetroTier,
  TetroVariant,
} from "./model/types";
export type { PlacedPiece } from "./model/types";
export type { TetroHintType } from "./model/hints";
export { HINT_COSTS } from "./model/hints";
export {
  TETRO_MODES,
  TETRO_TIERS,
  TETRO_TIER_RULES,
  isTetroMode,
  isTetroTier,
} from "./model/tiers";
export {
  activeReelOf,
  applyHint,
  clearHint,
  confirm,
  createTetro,
  hintFor,
  isSolved,
  place,
  placeNext,
  resetBoard,
  rotateReel,
  selectReel,
  toSnapshot,
  undo,
} from "./model/game";
export { levelScore, starsForMoves } from "./model/scoring";

export interface TetroHintHost {
  grant(hintType: TetroHintType): Promise<boolean>;
}

export interface TetroOptions {
  mode?: TetroMode;
  tier?: TetroTier;
  levelNo?: number;
  seed?: number;
  hintHost?: TetroHintHost;
  tutorial?: boolean;
  onTutorialDone?: () => void;
}

const BRIDGE_KEY = "__tetroslot";

export class TetroSlotModule extends ModuleLifecycle implements TetroApi {
  private readonly mode: TetroMode;
  private readonly tier: TetroTier;
  private readonly baseSeed: number;
  private readonly hintHost?: TetroHintHost;
  private readonly onTutorialDone?: () => void;
  private levelNo: number;
  private attempt = 0;
  private session!: TetroState;
  private showTutorial: boolean;
  private saved = false;

  private root: Root | null = null;
  private container: HTMLElement | null = null;
  private readonly uiListeners = new Set<() => void>();

  constructor(options: TetroOptions = {}) {
    const mode = options.mode ?? "siluet";
    const tier = options.tier ?? "kolay";
    if (!isTetroMode(mode) || !isTetroTier(tier)) {
      throw new GameModuleError(
        GameModuleErrorCategory.WrongState,
        "tetro-slot: geçersiz mod veya kademe",
      );
    }
    super("tetro-slot");
    this.mode = mode;
    this.tier = tier;
    this.levelNo = options.levelNo ?? 0;
    this.baseSeed = options.seed ?? Date.now();
    this.hintHost = options.hintHost;
    this.onTutorialDone = options.onTutorialDone;
    this.showTutorial = options.tutorial ?? false;
    this.resetGame();
  }

  // --- TetroApi ---

  getSnapshot(): TetroSnapshot {
    const snapshot = toSnapshot(this.session);
    return {
      ...snapshot,
      showTutorial: this.showTutorial,
      hintAvailable: snapshot.hintAvailable && !this.showTutorial,
    };
  }

  subscribe(fn: () => void): () => void {
    this.uiListeners.add(fn);
    return () => {
      this.uiListeners.delete(fn);
    };
  }

  rotateReel(reel: number, delta: -1 | 1): void {
    if (this.showTutorial) return;
    this.applyState(rotateReel(this.session, reel, delta));
  }

  selectReel(reel: number): void {
    if (this.showTutorial) return;
    this.applyState(selectReel(this.session, reel));
  }

  place(row: number, col: number): TetroPlaceError | null {
    if (this.showTutorial) return null;
    const { state, error } = place(this.session, row, col);
    if (!error) this.applyState(state);
    return error;
  }

  undo(): void {
    this.applyState(undo(this.session));
  }

  confirm(): void {
    if (this.showTutorial) return;
    this.applyState(confirm(this.session));
  }

  /** Sıra: YERLEŞTİR (K20) — feasibility-aware otomatik yerleşim. */
  placeNext(): void {
    if (this.showTutorial) return;
    this.applyState(placeNext(this.session));
  }

  /** Doom kurtarma: aynı seviye, tahta/çarklar/sayaçlar baştan (K20). */
  resetBoard(): void {
    this.applyState(resetBoard(this.session));
  }

  async requestHint(type: TetroHintType): Promise<boolean> {
    if (type !== "ipucu") return false;
    if (this.showTutorial || this.session.phase !== "playing") return false;
    if (this.session.hintUsed) return false;
    const hint = hintFor(this.session);
    if (!hint) return false;
    this.emit("hintRequested", { hintType: type });
    if (this.hintHost && !(await this.hintHost.grant(type))) return false;
    if (this.session.phase !== "playing" || this.showTutorial) return false;
    this.session = applyHint(this.session, hint);
    this.notify();
    return true;
  }

  clearHint(): void {
    const next = clearHint(this.session);
    if (next === this.session) return;
    this.session = next;
    this.notify();
  }

  dismissTutorial(): void {
    if (!this.showTutorial) return;
    this.showTutorial = false;
    this.onTutorialDone?.();
    this.notify();
  }

  /** Yeniden: aynı mod/kademede yeni seviye (yeni tohum). */
  restart(): void {
    this.attempt += 1;
    this.resetGame();
    this.notify();
  }

  nextLevel(): void {
    this.levelNo += 1;
    this.attempt = 0;
    this.resetGame();
    this.notify();
  }

  // --- IGameModule ---

  async init(): Promise<void> {
    await super.init();
    this.resetGame();
    this.container = document.createElement("div");
    this.container.style.cssText =
      "position:fixed;inset:0;z-index:9999;background:#0f172a;touch-action:manipulation;user-select:none;";
    document.body.appendChild(this.container);
    this.root = createRoot(this.container);
    this.root.render(createElement(TetroSlotStage, { api: this }));

    if (import.meta.env.DEV) {
      // E2e köprüsü: dev'de window.__tetroslot (snapshot + komutlar).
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

  private resetGame(): void {
    const seed = this.baseSeed + this.levelNo * 7919 + this.attempt * 104729;
    this.session = createTetro(this.mode, this.tier, this.levelNo, mulberry32(seed));
    this.saved = false;
  }

  private applyState(next: TetroState): void {
    if (next === this.session) return;
    const prevPhase = this.session.phase;
    this.session = next;
    if (this.session.phase === "victory" && prevPhase !== "victory") {
      this.emit("score", { score: levelScore(this.session.moves) });
      if (!this.saved) {
        this.saved = true;
        const payload: TetroCheckpointPayload = {
          mode: this.mode,
          tier: this.tier,
          levelNo: this.levelNo + 1,
          completed: true,
        };
        this.emit("saveRequested", { payload });
      }
    }
    this.notify();
  }

  private notify(): void {
    for (const fn of this.uiListeners) fn();
  }
}