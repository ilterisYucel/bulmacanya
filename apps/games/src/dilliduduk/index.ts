/**
 * index — DilliDudukModule: IGameModule + dil kelimesi motoru (SPEC K1–K13).
 *
 * - Modlar: `kasa` (Kasa Kilidi) · `dinle` (Düdük Dinle) · `anlam` (Anlam Avı).
 * - Model saf (`model/`), UI DOM (`ui/`), ses bundle MP3 (build-time üretilir).
 * - Kayıp yok; zaferde tek `saveRequested {mode,tier,levelNo+1,completed:true}`.
 */
import { createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import {
  GameModuleError,
  GameModuleErrorCategory,
  LANGUAGES,
  type Language,
} from "@bulmacanya/shared";
import { ModuleLifecycle } from "../lib/module-lifecycle";
import { DilliDudukStage } from "./ui/DilliDudukStage";
import { mulberry32 } from "./model/rng";
import { isDilliMode, isDilliTier } from "./model/tiers";
import {
  applyHint,
  clearHint,
  confirm,
  createDilli,
  hintFor,
  normalizeSlots,
  rotate,
  setPlayerLang,
  setSlotLang,
  toSnapshot,
  type DilliState,
} from "./model/game";
import type { DilliHintType } from "./model/hints";
import type {
  DilliApi,
  DilliCheckpointPayload,
  DilliMode,
  DilliSnapshot,
  DilliSlotLang,
  DilliTier,
} from "./model/types";

export type {
  DilliApi,
  DilliCheckpointPayload,
  DilliClue,
  DilliMode,
  DilliReelSnapshot,
  DilliSlotSnapshot,
  DilliSlotLang,
  DilliSnapshot,
  DilliTier,
} from "./model/types";
export type { DilliHintType } from "./model/hints";
export { HINT_COSTS } from "./model/hints";
export {
  DILLI_MODES,
  DILLI_TIERS,
  DILLI_TIER_RULES,
  isDilliMode,
  isDilliTier,
} from "./model/tiers";
export {
  circularDistance,
  confirm,
  createDilli,
  DILLI_SLOT_COUNT,
  hintFor,
  isSolved,
  normalizeSlots,
  rotate,
  setPlayerLang,
  setSlotLang,
  wordIn,
} from "./model/game";
export { levelScore, starsForMoves } from "./model/scoring";
export type { DilliTier as DilliWordTier, DilliWord } from "@bulmacanya/shared";

export interface DilliHintHost {
  grant(hintType: DilliHintType): Promise<boolean>;
}

/** Oyun içi dil/config değişimi → hub kalıcı yazar (K17.2/K17.4). */
export interface DilliConfigChange {
  slots: DilliSlotLang[];
  sourceLang: Language;
}

export interface DilliOptions {
  mode?: DilliMode;
  tier?: DilliTier;
  levelNo?: number;
  seed?: number;
  /** Oynanan/kaynak dil (ayarlardan gelir; ipucu/anlam dili, kasa/dinle'de kilitli). */
  language?: Language;
  /** Slot dilleri (hub'dan seçilir; varsayılan tüm diller; boş slot `null`). */
  slots?: readonly DilliSlotLang[];
  hintHost?: DilliHintHost;
  tutorial?: boolean;
  onTutorialDone?: () => void;
  /** Oyun içi dil değişiminde çağrılır (hub `dilliduduk.slots/sourceLang` yazar). */
  onConfigChange?: (change: DilliConfigChange) => void;
}

const BRIDGE_KEY = "__dilliduduk";

export class DilliDudukModule extends ModuleLifecycle implements DilliApi {
  private readonly mode: DilliMode;
  private readonly tier: DilliTier;
  private playerLang: Language;
  private slotLangs: DilliSlotLang[];
  private readonly baseSeed: number;
  private readonly hintHost?: DilliHintHost;
  private readonly onTutorialDone?: () => void;
  private readonly onConfigChange?: (change: DilliConfigChange) => void;
  private levelNo: number;
  private attempt = 0;
  /** Config değişimi sayaçı — yeniden kurulum tohumu deterministik olsun diye. */
  private configStep = 0;
  private session!: DilliState;
  private showTutorial: boolean;
  private saved = false;

  private root: Root | null = null;
  private container: HTMLElement | null = null;
  private readonly uiListeners = new Set<() => void>();

  constructor(options: DilliOptions = {}) {
    const mode = options.mode ?? "kasa";
    const tier = options.tier ?? "kolay";
    if (!isDilliMode(mode) || !isDilliTier(tier)) {
      throw new GameModuleError(
        GameModuleErrorCategory.WrongState,
        "dilliduduk: geçersiz mod veya kademe",
      );
    }
    super("dilliduduk");
    this.mode = mode;
    this.tier = tier;
    this.levelNo = options.levelNo ?? 0;
    this.baseSeed = options.seed ?? Date.now();
    this.playerLang =
      options.language && LANGUAGES.includes(options.language) ? options.language : "tr";
    this.slotLangs = normalizeSlots(options.slots);
    this.hintHost = options.hintHost;
    this.onTutorialDone = options.onTutorialDone;
    this.onConfigChange = options.onConfigChange;
    this.showTutorial = options.tutorial ?? false;
    this.resetGame();
  }

  // --- DilliApi ---

  getSnapshot(): DilliSnapshot {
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

  rotate(reel: number, delta: -1 | 1): void {
    if (this.showTutorial) return;
    this.applyState(rotate(this.session, reel, delta));
  }

  confirm(): void {
    if (this.showTutorial) return;
    this.applyState(confirm(this.session));
  }

  /** Slot dili seçimi/boşaltma (K17.2): aynı hedefle yeniden kurar. */
  setSlotLang(slot: number, lang: DilliSlotLang): void {
    if (this.showTutorial) return;
    const next = setSlotLang(this.session, slot, lang, this.configRng());
    if (next === this.session) return;
    this.session = next;
    this.slotLangs = next.slots.map((s) => s?.lang ?? null);
    this.configStep += 1;
    this.onConfigChange?.({ slots: this.slotLangs, sourceLang: this.playerLang });
    this.notify();
  }

  /** Kaynak (oynanan) dil değişimi (K17.4). */
  setPlayerLang(lang: Language): void {
    if (this.showTutorial) return;
    const next = setPlayerLang(this.session, lang, this.configRng());
    if (next === this.session) return;
    this.session = next;
    this.playerLang = lang;
    this.configStep += 1;
    this.onConfigChange?.({ slots: this.slotLangs, sourceLang: this.playerLang });
    this.notify();
  }

  async requestHint(type: DilliHintType): Promise<boolean> {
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

  /** Yeniden: aynı mod/kademede yeni kilit (yeni tohum). */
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
    this.root.render(createElement(DilliDudukStage, { api: this }));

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

  private resetGame(): void {
    const seed = this.baseSeed + this.levelNo * 7919 + this.attempt * 104729;
    this.session = createDilli(
      this.mode,
      this.tier,
      this.levelNo,
      this.playerLang,
      mulberry32(seed),
      this.slotLangs,
    );
    this.saved = false;
  }

  /** Config değişimi yeniden kurulum tohumu (deterministik, K17.6). */
  private configRng(): () => number {
    return mulberry32((this.baseSeed + this.configStep * 104729 + 7919) >>> 0);
  }

  private applyState(next: DilliState): void {
    if (next === this.session) return;
    const prevScore = this.session.score;
    this.session = next;
    if (this.session.score !== prevScore) {
      this.emit("score", { score: this.session.score });
    }
    if (this.session.phase === "victory" && !this.saved) {
      this.saved = true;
      const payload: DilliCheckpointPayload = {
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
