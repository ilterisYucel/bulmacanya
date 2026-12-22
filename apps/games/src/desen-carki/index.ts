/**
 * index — DesenCarkiModule: IGameModule + ışın hizalama motoru (SPEC §3).
 *
 * - Model saf (`model/`), UI Pixi/DOM (`ui/`).
 * - Modlar: açık (hedef sürekli görünür), gizli (hedef 5 sn görünür → saklanır),
 *   turbo (90 sn). Her mod × 3 kademe (kolay/orta/zor — 2/3/4 ışın).
 * - Bölüm sonu: skor + levelCompleted + saveRequested
 *   `{mode,tier,levelNo+1,completed:true}`.
 */
import { createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { GameModuleState } from "@bulmacanya/shared";
import { ModuleLifecycle } from "../lib/module-lifecycle";
import { DesenCarkiStage } from "./ui/DesenCarkiStage";
import {
  generatePuzzle,
  hintRing,
  isSolved,
  mulberry32,
  rayCompleteMask,
  rayRingMask,
  rotate,
  type DesenMode,
  type DesenTier,
  type Puzzle,
} from "./model/puzzle";
import { levelScore } from "./model/scoring";
import {
  applyHalkaGoster,
  canEksenGoster,
  canHalkaGoster,
  type DesenHintType,
} from "./model/hints";
import type {
  DesenApi,
  DesenCheckpointPayload,
  DesenSnapshot,
} from "./model/api-types";

export type {
  DesenMode,
  DesenTier,
  Puzzle,
  RayKind,
  ShapeId,
} from "./model/puzzle";
export { TIER_RULES, generatePuzzle, mulberry32 } from "./model/puzzle";
export type { ShapeId as DesenShapeId } from "./model/shapes";
export type { DesenHintType } from "./model/hints";
export { HINT_COSTS } from "./model/hints";
export type {
  DesenCheckpointPayload,
  DesenSnapshot,
} from "./model/api-types";

export interface DesenHintHost {
  grant(hintType: DesenHintType): Promise<boolean>;
}

export interface DesenOptions {
  mode?: DesenMode;
  tier?: DesenTier;
  levelNo?: number;
  seed?: number;
  hintHost?: DesenHintHost;
}

/** Gizli modda hedeflerin görünür kaldığı süre (ms). */
export const REVEAL_MS = 5000;
/** Turbo mod süresi (sn) — SözKilit ile aynı. */
export const TURBO_SECONDS = 90;
const TICK_MS = 250;

const BRIDGE_KEY = "__desencarki";

export class DesenCarkiModule extends ModuleLifecycle implements DesenApi {
  private readonly mode: DesenMode;
  private readonly tier: DesenTier;
  private readonly baseSeed: number;
  private readonly hintHost?: DesenHintHost;
  private levelNo: number;

  private puzzle!: Puzzle;
  private rotations: number[] = [];
  private moves = 0;
  private totalScore = 0;
  private lastGain = 0;
  private phase: "playing" | "victory" | "gameover" = "playing";
  private preview: number[] | null = null;
  private targetsHidden = false;
  private timeLeft: number | null = null;

  private root: Root | null = null;
  private container: HTMLElement | null = null;
  private readonly uiListeners = new Set<() => void>();
  private revealTimerId: ReturnType<typeof setTimeout> | null = null;
  private turboTimerId: ReturnType<typeof setInterval> | null = null;

  constructor(options: DesenOptions = {}) {
    super("desen-carki");
    this.mode = options.mode ?? "acik";
    this.tier = options.tier ?? "kolay";
    this.levelNo = options.levelNo ?? 0;
    this.baseSeed = options.seed ?? Math.floor(Math.random() * 2 ** 31);
    this.hintHost = options.hintHost;
  }

  // --- API ---

  getSnapshot(): DesenSnapshot {
    return {
      mode: this.mode,
      tier: this.tier,
      levelNo: this.levelNo,
      phase: this.phase,
      targetsHidden: this.targetsHidden,
      timeLeft: this.timeLeft,
      rings: this.puzzle.rings,
      slots: [...this.puzzle.slots],
      shapes: this.puzzle.shapes,
      rotations: [...this.rotations],
      rays: [...this.puzzle.rays],
      targets: this.puzzle.targets,
      rayComplete: rayCompleteMask(this.puzzle, this.rotations),
      rayRings: this.puzzle.rays.map((ray) =>
        rayRingMask(this.puzzle, this.rotations, ray),
      ),
      solution: [...this.puzzle.solution],
      traps: [...this.puzzle.traps],
      moves: this.moves,
      score: this.totalScore,
      lastGain: this.lastGain,
      preview: this.preview ? [...this.preview] : null,
      hintAvailable: {
        "halka-goster": canHalkaGoster(this.puzzle, this.rotations),
        "eksen-goster": canEksenGoster(this.puzzle, this.rotations),
      },
    };
  }

  subscribe(fn: () => void): () => void {
    this.uiListeners.add(fn);
    return () => this.uiListeners.delete(fn);
  }

  rotate(ring: number, delta: number): void {
    if (this.phase !== "playing") return;
    const slots = this.puzzle.slots[ring];
    if (slots === undefined) return;
    this.rotations = rotate(this.rotations, ring, delta, slots);
    this.afterChange();
  }

  setRotation(ring: number, value: number): void {
    if (this.phase !== "playing") return;
    const slots = this.puzzle.slots[ring];
    if (slots === undefined) return;
    const next = [...this.rotations];
    next[ring] = (((value % slots) + slots) % slots);
    this.rotations = next;
    this.afterChange();
  }

  async requestHint(type: DesenHintType): Promise<boolean> {
    if (this.phase !== "playing") return false;
    if (!this.getSnapshot().hintAvailable[type]) return false;
    this.emit("hintRequested", { hintType: type });
    const granted = this.hintHost ? await this.hintHost.grant(type) : false;
    if (!granted) return false;

    if (type === "halka-goster") {
      const next = applyHalkaGoster(this.puzzle, this.rotations);
      if (next === null) return false;
      this.rotations = next;
      this.preview = null;
      this.afterChange();
    } else {
      this.preview = [...this.puzzle.solution];
      this.notify();
    }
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
    this.root.render(createElement(DesenCarkiStage, { api: this }));

    if (import.meta.env.DEV) {
      (window as unknown as Record<string, unknown>)[BRIDGE_KEY] = this;
    }
  }

  async start(): Promise<void> {
    await super.start();
    this.startTurboIfRunning();
  }

  pause(): void {
    super.pause();
    this.stopTurbo();
  }

  resume(): void {
    super.resume();
    this.startTurboIfRunning();
  }

  exit(): void {
    this.clearReveal();
    this.stopTurbo();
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
    this.puzzle = generatePuzzle(
      this.tier,
      mulberry32(this.baseSeed + this.levelNo * 7919),
    );
    this.rotations = [...this.puzzle.initial];
    this.moves = 0;
    this.lastGain = 0;
    this.preview = null;
    this.phase = "playing";
    this.targetsHidden = false;
    this.timeLeft = this.mode === "turbo" ? TURBO_SECONDS : null;

    this.clearReveal();
    if (this.mode === "gizli") {
      this.revealTimerId = setTimeout(() => {
        this.revealTimerId = null;
        if (this.phase !== "playing") return;
        this.targetsHidden = true;
        this.notify();
      }, REVEAL_MS);
    } else {
      this.targetsHidden = false;
    }

    this.stopTurbo();
    this.startTurboIfRunning();
    this.notify();
  }

  /** Her dönüş sonrası: önizleme temizlenir, zafer kontrol edilir. */
  private afterChange(): void {
    this.moves += 1;
    this.preview = null;
    if (isSolved(this.puzzle, this.rotations)) {
      this.finish();
      return;
    }
    this.notify();
  }

  private finish(): void {
    this.phase = "victory";
    this.targetsHidden = false; // zaferde hedefler açığa çıkar
    this.clearReveal();
    this.stopTurbo();
    this.lastGain = levelScore(this.puzzle.rings, this.puzzle.rays.length, this.moves);
    this.totalScore += this.lastGain;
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
      } satisfies DesenCheckpointPayload,
    });
    this.notify();
  }

  private startTurboIfRunning(): void {
    if (this.mode !== "turbo" || this.phase !== "playing") return;
    if (this.currentState !== GameModuleState.Running) return;
    this.stopTurbo();
    this.turboTimerId = setInterval(() => {
      if (this.phase !== "playing" || this.timeLeft === null) return;
      this.timeLeft = Math.max(0, this.timeLeft - TICK_MS / 1000);
      if (this.timeLeft === 0) {
        this.phase = "gameover";
        this.targetsHidden = false;
        this.stopTurbo();
      }
      this.notify();
    }, TICK_MS);
  }

  private stopTurbo(): void {
    if (this.turboTimerId !== null) clearInterval(this.turboTimerId);
    this.turboTimerId = null;
  }

  private clearReveal(): void {
    if (this.revealTimerId !== null) clearTimeout(this.revealTimerId);
    this.revealTimerId = null;
  }

  private notify(): void {
    for (const fn of this.uiListeners) fn();
  }

  /** E2E/ipucu için eksik halka indeksi (UI göstermez). */
  missingRing(): number | null {
    return hintRing(this.puzzle, this.rotations);
  }
}
