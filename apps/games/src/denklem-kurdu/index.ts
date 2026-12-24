/**
 * index — DenklemKurduModule: IGameModule + denklem motoru (SPEC K1–K13).
 *
 * Modlar: Kelime Avı (`kelime-avi`) · İşlem Serisi (`islem-serisi`) · Günlük
 * Denklem (`gunluk`). Model saftır (`model/`), UI DOM'dur (`ui/`). Zaferde tek
 * `saveRequested`; coin/skill hub'da.
 */
import { createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import {
  GameModuleError,
  GameModuleErrorCategory,
  type Language,
} from "@bulmacanya/shared";
import { ModuleLifecycle } from "../lib/module-lifecycle";
import { DenklemKurduStage } from "./ui/DenklemKurduStage";
import { mulberry32 } from "./model/rng";
import { isKurduMode, isKurduTier } from "./model/tiers";
import {
  answerKelime,
  applyKelimeHint,
  clearKelimeHint,
  createKelime,
  kelimeHintOption,
  toKelimeSnapshot,
  type KelimeState,
} from "./model/kelime";
import {
  applySerisiHint,
  clearSerisiHint,
  createSerisi,
  flipSerisi,
  serisiHintOp,
  toSerisiSnapshot,
  undoSerisi,
  type SerisiState,
} from "./model/serisi";
import { createGunluk, dailyDate } from "./model/gunluk";
import type { KurduHintType } from "./model/hints";
import type {
  KurduApi,
  KurduCheckpointPayload,
  KurduMode,
  KurduSnapshot,
  KurduTier,
} from "./model/types";

export type {
  KurduApi,
  KurduCheckpointPayload,
  KurduMode,
  KurduSnapshot,
  KurduTier,
  KurduOp,
  KelimeSnapshot,
  SerisiSnapshot,
} from "./model/types";
export type { KurduHintType } from "./model/hints";
export { HINT_COSTS } from "./model/hints";
export {
  KELIME_RULES,
  SERISI_RULES,
  GUNLUK_RULES,
  KURDU_MODES,
  KURDU_TIERS,
  DAILY_SLOTS,
  isKurduMode,
  isKurduTier,
} from "./model/tiers";
export { letterCode, makeEquation } from "./model/kelime";
export { evalSerisi, evalFinal, evalGunluk } from "./model/serisi";
export { createGunluk, dailyDate, dailySeed } from "./model/gunluk";
export { OP_CYCLE, applyOp, evalExpr, evalParen, opSymbol } from "./model/expr";

export interface KurduHintHost {
  grant(hintType: KurduHintType): Promise<boolean>;
}

export interface KurduOptions {
  mode?: KurduMode;
  tier?: KurduTier;
  levelNo?: number;
  seed?: number;
  /** Kelime Avı havuz dili (ayarlardan gelir). */
  language?: Language;
  hintHost?: KurduHintHost;
  tutorial?: boolean;
  onTutorialDone?: () => void;
  /** Günlük: açık en yüksek saat yuvası (0..23); yoksa oynanan yuva. */
  dailyHourLimit?: number;
}

type Session = KelimeState | SerisiState;
const BRIDGE_KEY = "__denklemkurdu";

export class DenklemKurduModule extends ModuleLifecycle implements KurduApi {
  private readonly mode: KurduMode;
  private readonly tier: KurduTier;
  private readonly language: Language;
  private readonly baseSeed: number;
  private readonly hintHost?: KurduHintHost;
  private readonly onTutorialDone?: () => void;
  private readonly dailyHourLimit: number;
  private levelNo: number;
  private attempt = 0;
  private rng = mulberry32(1);
  private session!: Session;
  private showTutorial: boolean;
  private saved = false;

  private root: Root | null = null;
  private container: HTMLElement | null = null;
  private readonly uiListeners = new Set<() => void>();

  constructor(options: KurduOptions = {}) {
    const mode = options.mode ?? "kelime-avi";
    const tier = options.tier ?? "kolay";
    if (!isKurduMode(mode) || !isKurduTier(tier)) {
      throw new GameModuleError(
        GameModuleErrorCategory.WrongState,
        "denklem-kurdu: geçersiz mod veya kademe",
      );
    }
    super("denklem-kurdu");
    this.mode = mode;
    this.tier = tier;
    this.levelNo = options.levelNo ?? 0;
    this.baseSeed = options.seed ?? Date.now();
    this.language = options.language ?? "tr";
    this.hintHost = options.hintHost;
    this.onTutorialDone = options.onTutorialDone;
    this.dailyHourLimit = options.dailyHourLimit ?? this.levelNo;
    this.showTutorial = options.tutorial ?? false;
    this.resetGame();
  }

  // --- KurduApi ---

  getSnapshot(): KurduSnapshot {
    const snapshot =
      this.session.mode === "kelime-avi"
        ? toKelimeSnapshot(this.session)
        : toSerisiSnapshot(this.session);
    return {
      ...snapshot,
      showTutorial: this.showTutorial,
      hintAvailable: snapshot.hintAvailable && !this.showTutorial,
    } as KurduSnapshot;
  }

  subscribe(fn: () => void): () => void {
    this.uiListeners.add(fn);
    return () => {
      this.uiListeners.delete(fn);
    };
  }

  answerOption(index: number): void {
    if (this.showTutorial) return;
    if (this.session.mode !== "kelime-avi") return;
    this.applyState(answerKelime(this.session, index));
  }

  flipOp(index: number): void {
    if (this.showTutorial) return;
    if (this.session.mode === "kelime-avi") return;
    this.applyState(flipSerisi(this.session, index));
  }

  undo(): void {
    if (this.showTutorial) return;
    if (this.session.mode === "kelime-avi") return;
    this.applyState(undoSerisi(this.session));
  }

  async requestHint(type: KurduHintType): Promise<boolean> {
    if (type !== "ipucu") return false;
    if (this.showTutorial || this.session.phase !== "playing") return false;
    if (this.session.hintUsedThisStep) return false;
    if (!this.availableHint()) return false;
    if (this.hintHost && !(await this.hintHost.grant(type))) return false;
    if (this.session.phase !== "playing" || this.showTutorial) return false;
    if (this.session.mode === "kelime-avi") {
      const option = kelimeHintOption(this.session);
      if (option === null) return false;
      this.session = applyKelimeHint(this.session, option);
    } else {
      const op = serisiHintOp(this.session);
      if (op === null) return false;
      this.session = applySerisiHint(this.session, op);
    }
    this.notify();
    return true;
  }

  clearHint(): void {
    if (this.session.mode === "kelime-avi") {
      const next = clearKelimeHint(this.session);
      if (next === this.session) return;
      this.session = next;
    } else {
      const next = clearSerisiHint(this.session);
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

  /** Yeniden: Kelime/Serisi yeni bölüm (yeni tohum); Günlük aynı bulmaca. */
  restart(): void {
    if (this.mode !== "gunluk") this.attempt += 1;
    this.resetGame();
    this.notify();
  }

  nextLevel(): void {
    if (this.mode === "gunluk" && this.levelNo + 1 > this.dailyHourLimit) return;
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
    this.root.render(createElement(DenklemKurduStage, { api: this }));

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
    if (this.session.mode === "kelime-avi") return kelimeHintOption(this.session) !== null;
    return serisiHintOp(this.session) !== null;
  }

  private resetGame(): void {
    if (this.mode === "kelime-avi") {
      this.rng = mulberry32(this.baseSeed + this.levelNo * 7919 + this.attempt * 104729);
      this.session = createKelime(this.tier, this.levelNo, this.language, this.rng);
    } else if (this.mode === "islem-serisi") {
      this.rng = mulberry32(this.baseSeed + this.levelNo * 7919 + this.attempt * 104729);
      this.session = createSerisi(this.tier, this.levelNo, this.rng);
    } else {
      this.session = createGunluk(
        this.tier,
        this.levelNo,
        dailyDate(),
        this.dailyHourLimit,
      );
    }
    this.saved = false;
  }

  private applyState(next: Session): void {
    if (next === this.session) return;
    const prevScore = this.session.score;
    this.session = next;
    if (this.session.score !== prevScore) {
      this.emit("score", { score: this.session.score });
    }
    if (this.session.phase === "victory" && !this.saved) {
      this.saved = true;
      const payload: KurduCheckpointPayload =
        this.mode === "gunluk"
          ? {
              mode: "gunluk",
              tier: this.tier,
              levelNo: this.levelNo + 1,
              completed: true,
              dailyHour: this.levelNo,
              dailyDate:
                this.session.mode === "gunluk"
                  ? (this.session.dailyDate ?? dailyDate())
                  : dailyDate(),
            }
          : {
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
