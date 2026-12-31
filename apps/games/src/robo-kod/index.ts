/**
 * index — RoboKodModule: IGameModule + program editörü (SPEC K2–K14).
 *
 * - Modlar: `patika` (ders merdiveni) · `sensor` (KOŞUL karosu) ·
 *   `usta` (elit + bayrak). Kademe: kolay 5×5 / orta 6×6 / zor 7×7.
 * - Model saf (`model/`), UI DOM + Pixi tahta (`ui/`).
 * - Zafer: tüm çipler (+ bayrak = son duruş, K6/A3) → tek
 *   `saveRequested {mode,tier,levelNo+1,completed:true}`.
 */
import { createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import {
  GameModuleError,
  GameModuleErrorCategory,
} from "@bulmacanya/shared";
import { ModuleLifecycle } from "../lib/module-lifecycle";
import { RoboKodStage } from "./ui/RoboKodStage";
import { loadAtlas, type RoboAtlas } from "./ui/atlas";
import { isRoboMode, isRoboTier } from "./model/tiers";
import { levelScore } from "./model/scoring";
import {
  appendTile,
  applyHint,
  beginRun,
  createRobo,
  hintTile,
  removeTile,
  run,
  setRepeatCount,
  setSensor,
  stop,
  tick,
  toSnapshot,
  type RoboState,
} from "./model/game";
import type { RoboHintType } from "./model/hints";
import type {
  RoboApi,
  RoboCheckpointPayload,
  RoboMode,
  RoboSnapshot,
  RoboTier,
  Sensor,
  Tile,
} from "./model/types";

export type {
  RoboApi,
  RoboCheckpointPayload,
  RoboMode,
  RoboPhase,
  RoboRun,
  RoboSnapshot,
  RoboTier,
} from "./model/types";
export type { Facing, LoopFrame, RoboLevel, RoboStateKey } from "./model/types";
export type { RoboHintType } from "./model/hints";
export { HINT_COSTS } from "./model/hints";
export {
  ROBO_MODES,
  ROBO_TIERS,
  ROBO_TIER_RULES,
  isRoboMode,
  isRoboTier,
} from "./model/tiers";
export { levelScore, starsForTiles } from "./model/scoring";
export {
  appendTile,
  applyHint,
  beginRun,
  createRobo,
  hintTile,
  isSolved,
  removeTile,
  run,
  setRepeatCount,
  setSensor,
  stop,
  tick,
  toSnapshot,
} from "./model/game";
export type { RoboState } from "./model/game";

export interface RoboHintHost {
  grant(hintType: RoboHintType): Promise<boolean>;
}

export interface RoboOptions {
  mode?: RoboMode;
  tier?: RoboTier;
  levelNo?: number;
  seed?: number;
  hintHost?: RoboHintHost;
  tutorial?: boolean;
  onTutorialDone?: () => void;
}

const BRIDGE_KEY = "__robokod";

/** Animeli yürütme: karo başına ms — CSS transition (~0.8s) ile neredeyse eşit,
 *  robot tık-tık değil kayarak ilerlesin. */
const RUN_ANIMATION_MS = 850;

export class RoboKodModule extends ModuleLifecycle implements RoboApi {
  private readonly mode: RoboMode;
  private readonly tier: RoboTier;
  private readonly baseSeed: number;
  private readonly hintHost?: RoboHintHost;
  private readonly onTutorialDone?: () => void;
  private levelNo: number;
  private attempt = 0;
  private session!: RoboState;
  private showTutorial: boolean;
  private saved = false;

  private root: Root | null = null;
  private container: HTMLElement | null = null;
  private readonly uiListeners = new Set<() => void>();
  private playTimer: ReturnType<typeof setInterval> | null = null;

  constructor(options: RoboOptions = {}) {
    const mode = options.mode ?? "patika";
    const tier = options.tier ?? "kolay";
    if (!isRoboMode(mode) || !isRoboTier(tier)) {
      throw new GameModuleError(
        GameModuleErrorCategory.WrongState,
        "robo-kod: geçersiz mod veya kademe",
      );
    }
    super("robo-kod");
    this.mode = mode;
    this.tier = tier;
    this.levelNo = options.levelNo ?? 0;
    this.baseSeed = options.seed ?? Date.now();
    this.hintHost = options.hintHost;
    this.onTutorialDone = options.onTutorialDone;
    this.showTutorial = options.tutorial ?? false;
    this.resetGame();
  }

  // --- RoboApi ---

  getSnapshot(): RoboSnapshot {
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

  appendTile(tile: Tile): void {
    if (this.showTutorial) return;
    this.applyState(appendTile(this.session, tile));
  }

  removeTile(index: number): void {
    if (this.showTutorial) return;
    this.applyState(removeTile(this.session, index));
  }

  setRepeatCount(index: number, count: number): void {
    if (this.showTutorial) return;
    this.applyState(setRepeatCount(this.session, index, count));
  }

  setSensor(index: number, sensor: Sensor): void {
    if (this.showTutorial) return;
    this.applyState(setSensor(this.session, index, sensor));
  }

  run(): void {
    if (this.showTutorial) return;
    this.stopPlay();
    this.applyState(run(this.session));
  }

  /** Animeli ÇALIŞTUR: beginRun + her ~450ms'de bir tick (UI butonu). */
  play(): void {
    if (this.showTutorial) return;
    this.stopPlay();
    this.applyState(beginRun(this.session));
    if (this.session.phase !== "running") return;
    this.playTimer = setInterval(() => {
      this.applyState(tick(this.session));
      if (this.session.phase !== "running") this.stopPlay();
    }, RUN_ANIMATION_MS);
  }

  stop(): void {
    if (this.showTutorial) return;
    this.stopPlay();
    this.applyState(stop(this.session));
  }

  async requestHint(type: RoboHintType): Promise<boolean> {
    if (type !== "adim") return false;
    if (this.showTutorial || this.session.phase !== "editing") return false;
    if (this.session.hintUsed) return false;
    const hint = hintTile(this.session);
    if (!hint) return false;
    this.emit("hintRequested", { hintType: type });
    if (this.hintHost && !(await this.hintHost.grant(type))) return false;
    if (this.session.phase !== "editing" || this.showTutorial) return false;
    this.session = applyHint(this.session, hint);
    this.notify();
    return true;
  }

  dismissTutorial(): void {
    if (!this.showTutorial) return;
    this.showTutorial = false;
    this.onTutorialDone?.();
    this.notify();
  }

  /** Yeniden: aynı seviye baştan (yeni tohum). */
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
    let atlas: RoboAtlas;
    try {
      atlas = await loadAtlas();
    } catch {
      throw new Error("ASSET_LOAD_FAILED: grafikler yüklenemedi");
    }
    this.container = document.createElement("div");
    this.container.style.cssText =
      "position:fixed;inset:0;z-index:9999;background:#0f172a;touch-action:manipulation;user-select:none;";
    document.body.appendChild(this.container);
    this.root = createRoot(this.container);
    this.root.render(createElement(RoboKodStage, { api: this, atlas }));

    if (import.meta.env.DEV) {
      // E2e köprüsü: dev'de window.__robokod (snapshot + komutlar).
      (window as unknown as Record<string, unknown>)[BRIDGE_KEY] = this;
    }
  }

  async start(): Promise<void> {
    await super.start();
    this.notify();
  }

  exit(): void {
    this.stopPlay();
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
    this.stopPlay();
    this.session = createRobo(this.mode, this.tier, this.levelNo, this.baseSeed);
    this.saved = false;
  }

  private stopPlay(): void {
    if (this.playTimer !== null) {
      clearInterval(this.playTimer);
      this.playTimer = null;
    }
  }

  private applyState(next: RoboState): void {
    if (next === this.session) return;
    const prevPhase = this.session.phase;
    this.session = next;
    if (this.session.phase === "victory" && prevPhase !== "victory") {
      this.emit("score", { score: levelScore(this.session.level.par, countProgram(this.session)) });
      if (!this.saved) {
        this.saved = true;
        const payload: RoboCheckpointPayload = {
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

/** Program karo sayısı (score için). */
function countProgram(state: RoboState): number {
  return state.program.length;
}