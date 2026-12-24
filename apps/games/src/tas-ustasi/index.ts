/**
 * index — TasUstasiModule (Denktaş): IGameModule + hesaplama oyunu motoru (SPEC K16–K27).
 *
 * Modlar: İşlem Zinciri (`zincir`) · Kırık Taş (`kirik-tas`) · Aç Taş (`ac-tas`).
 * Modül ince kabuktur: tüm kurallar `model/` altında saf fonksiyonlardır.
 * Zaferde tek `saveRequested {mode, tier, levelNo+1, completed:true}`; coin/skill hub'da.
 */
import { createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import {
  GameModuleError,
  GameModuleErrorCategory,
  GameModuleState,
} from "@bulmacanya/shared";
import { ModuleLifecycle } from "../lib/module-lifecycle";
import { TasUstasiStage } from "./ui/TasUstasiStage";
import { Rng } from "./model/rng";
import { isTasMode, isTasTier } from "./model/tiers";
import {
  acTasHintIndex,
  applyAcTasHint,
  clearAcTasHint,
  createAcTas,
  selectAcTas,
  toAcTasSnapshot,
  undoAcTas,
  type AcTasState,
} from "./model/ac-tas";
import {
  applyKirikHint,
  clearKirikHint,
  createKirik,
  flipKirik,
  kirikHintOp,
  toKirikSnapshot,
  undoKirik,
  type KirikState,
} from "./model/kirik";
import {
  applyZincirHint,
  clearZincirHint,
  createZincir,
  selectZincir,
  toZincirSnapshot,
  undoZincir,
  zincirHintPath,
  type ZincirState,
} from "./model/zincir";
import type { TasHintType } from "./model/hints";
import type {
  TasApi,
  TasCheckpointPayload,
  TasMode,
  TasSnapshot,
  TasTier,
} from "./model/types";

export type {
  TasApi,
  TasCheckpointPayload,
  TasMode,
  TasSnapshot,
  TasTier,
  TasOperator,
} from "./model/types";
export type { TasHintType } from "./model/hints";
export { HINT_COSTS } from "./model/hints";
export { ZINCIR_RULES, AC_TAS_RULES, KIRIK_RULES } from "./model/tiers";
export { evalKirik } from "./model/kirik";
export { applyOp } from "./model/zincir";

export interface TasHintHost {
  grant(hintType: TasHintType): Promise<boolean>;
}

export interface TasOptions {
  mode?: TasMode;
  tier?: TasTier;
  levelNo?: number;
  seed?: number;
  hintHost?: TasHintHost;
  tutorial?: boolean;
  onTutorialDone?: () => void;
}

type GameState = ZincirState | KirikState | AcTasState;
const BRIDGE_KEY = "__tasustasi";

export class TasUstasiModule extends ModuleLifecycle implements TasApi {
  private readonly mode: TasMode;
  private readonly tier: TasTier;
  private readonly baseSeed: number;
  private readonly hintHost?: TasHintHost;
  private readonly onTutorialDone?: () => void;
  private levelNo: number;
  private attempt = 0;
  private rng = new Rng(1);
  private session!: GameState;
  private showTutorial: boolean;
  private saved = false;

  private root: Root | null = null;
  private container: HTMLElement | null = null;
  private readonly uiListeners = new Set<() => void>();

  constructor(options: TasOptions = {}) {
    const mode = options.mode ?? "zincir";
    const tier = options.tier ?? "kolay";
    if (!isTasMode(mode) || !isTasTier(tier)) {
      throw new GameModuleError(
        GameModuleErrorCategory.WrongState,
        "tas-ustasi: geçersiz mod veya kademe",
      );
    }
    super("tas-ustasi");
    this.mode = mode;
    this.tier = tier;
    this.levelNo = options.levelNo ?? 0;
    this.baseSeed = options.seed ?? Date.now();
    this.hintHost = options.hintHost;
    this.onTutorialDone = options.onTutorialDone;
    this.showTutorial = options.tutorial ?? false;
    this.resetGame();
  }

  // --- TasApi ---

  getSnapshot(): TasSnapshot {
    const snapshot =
      this.session.mode === "zincir"
        ? toZincirSnapshot(this.session)
        : this.session.mode === "kirik-tas"
          ? toKirikSnapshot(this.session)
          : toAcTasSnapshot(this.session);
    return {
      ...snapshot,
      showTutorial: this.showTutorial,
      hintAvailable: snapshot.hintAvailable && !this.showTutorial,
    } as TasSnapshot;
  }

  subscribe(fn: () => void): () => void {
    this.uiListeners.add(fn);
    return () => {
      this.uiListeners.delete(fn);
    };
  }

  selectStone(index: number): void {
    if (this.currentState !== GameModuleState.Running) return;
    if (this.showTutorial) return;
    let next: GameState;
    if (this.session.mode === "zincir") {
      next = selectZincir(this.session, index);
    } else if (this.session.mode === "ac-tas") {
      next = selectAcTas(this.session, index, this.rng);
    } else {
      return;
    }
    this.applyState(next);
  }

  flipOperator(index: number): void {
    if (this.currentState !== GameModuleState.Running) return;
    if (this.showTutorial) return;
    if (this.session.mode !== "kirik-tas") return;
    this.applyState(flipKirik(this.session, index));
  }

  undo(): void {
    if (this.currentState !== GameModuleState.Running) return;
    if (this.showTutorial) return;
    if (this.session.mode === "zincir") {
      this.applyState(undoZincir(this.session));
    } else if (this.session.mode === "kirik-tas") {
      this.applyState(undoKirik(this.session));
    } else if (this.session.mode === "ac-tas") {
      this.applyState(undoAcTas(this.session));
    }
  }

  async requestHint(type: TasHintType): Promise<boolean> {
    if (type !== "ipucu") return false;
    if (this.currentState !== GameModuleState.Running) return false;
    if (this.showTutorial || this.session.phase !== "playing") return false;
    if (this.session.hintUsedThisStep) return false;
    if (!this.availableHint()) return false;
    if (this.hintHost && !(await this.hintHost.grant(type))) return false;
    if (this.session.phase !== "playing" || this.showTutorial) return false;
    if (this.session.mode === "zincir") {
      const hintPath = zincirHintPath(this.session);
      if (!hintPath) return false;
      this.session = applyZincirHint(this.session, hintPath);
    } else if (this.session.mode === "kirik-tas") {
      const op = kirikHintOp(this.session);
      if (op === null) return false;
      this.session = applyKirikHint(this.session, op);
    } else {
      const idx = acTasHintIndex(this.session);
      if (idx === null) return false;
      this.session = applyAcTasHint(this.session, idx);
    }
    this.notify();
    return true;
  }

  clearHint(): void {
    if (this.session.mode === "zincir") {
      const next = clearZincirHint(this.session);
      if (next === this.session) return;
      this.session = next;
    } else if (this.session.mode === "kirik-tas") {
      const next = clearKirikHint(this.session);
      if (next === this.session) return;
      this.session = next;
    } else {
      const next = clearAcTasHint(this.session);
      if (next === this.session) return;
      this.session = next;
    }
    this.notify();
  }

  dismissTutorial(): void {
    if (!this.showTutorial) return;
    this.showTutorial = false;
    this.onTutorialDone?.();
    this.notify();
  }

  /** Yeniden: aynı bölüm/kademede YENİ tahta (yeni tohum — K22). */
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
    this.root.render(createElement(TasUstasiStage, { api: this }));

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

  private availableHint(): boolean {
    if (this.session.mode === "zincir") return zincirHintPath(this.session) !== null;
    if (this.session.mode === "kirik-tas") return kirikHintOp(this.session) !== null;
    return acTasHintIndex(this.session) !== null;
  }

  private resetGame(): void {
    const seed = this.baseSeed + this.levelNo * 7919 + this.attempt * 104729;
    this.rng = new Rng(seed);
    if (this.mode === "zincir") {
      this.session = createZincir(this.tier, this.levelNo, this.rng);
    } else if (this.mode === "kirik-tas") {
      this.session = createKirik(this.tier, this.levelNo, this.rng);
    } else {
      this.session = createAcTas(this.tier, this.levelNo, this.rng);
    }
    this.saved = false;
  }

  private applyState(next: GameState): void {
    if (next === this.session) return;
    const prevScore = this.session.score;
    this.session = next;
    if (this.session.score !== prevScore) {
      this.emit("score", { score: this.session.score });
    }
    if (this.session.phase === "victory" && !this.saved) {
      this.saved = true;
      const payload: TasCheckpointPayload = {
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
