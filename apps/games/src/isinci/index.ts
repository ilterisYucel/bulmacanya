/**
 * index — IsinciModule: IGameModule + oyun motoru (SPEC §2–§6).
 *
 * Model saf (`model/`), UI Pixi/DOM (`ui/`). Modül tüm duruma sahiptir;
 * Stage snapshot + subscribe ile beslenir (shapetris/game7 deseni).
 *
 * Bölüm sonu: `score` + `levelCompleted` + `saveRequested`
 * `{mode,tier,levelNo+1,completed:true,coins:1}` (hub yazar).
 */
import { createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { ModuleLifecycle } from "../lib/module-lifecycle";
import { IsinciStage } from "./ui/IsinciStage";
import {
  TIER_RULES,
  generateMaze,
  mulberry32,
  resolveMove,
  type Dir,
  type GridPos,
  type IsinciMode,
  type IsinciTier,
  type Maze,
} from "./model/maze";
import { levelScore } from "./model/scoring";
import {
  findRoute,
  hiddenTraps,
  pickTrap,
  type IsinciHintType,
} from "./model/hints";
import type { IsinciApi, IsinciSnapshot, MoveOutcome } from "./model/api-types";

export type { Dir, GridPos, IsinciMode, IsinciTier } from "./model/maze";
export { TIER_RULES } from "./model/maze";
export type { IsinciHintType } from "./model/hints";
export { HINT_COSTS } from "./model/hints";
export type { IsinciSnapshot, MoveOutcome } from "./model/api-types";

export interface IsinciHintHost {
  grant(hintType: IsinciHintType): Promise<boolean>;
}

export interface IsinciOptions {
  mode?: IsinciMode;
  tier?: IsinciTier;
  levelNo?: number;
  /** Test/e2e determinizmi; verilmezse rastgele. */
  seed?: number;
  /** İpucu onayı (coin harcaması app/entity katmanında — modül maliyet bilmez). */
  hintHost?: IsinciHintHost;
}

/** Hub `saveRequested` payload'ı (levelNo = sıradaki bölüm). */
export interface IsinciCheckpointPayload {
  mode: IsinciMode;
  tier: IsinciTier;
  levelNo: number;
  completed?: boolean;
  coins?: number;
}

const key = (p: GridPos): string => `${p.x},${p.y}`;

export class IsinciModule extends ModuleLifecycle implements IsinciApi {
  private readonly mode: IsinciMode;
  private readonly tier: IsinciTier;
  private readonly baseSeed: number;
  private readonly hintHost?: IsinciHintHost;
  private levelNo: number;

  private maze!: Maze;
  private player: GridPos = { x: 0, y: 0 };
  private visited = new Set<string>();
  private moves = 0;
  private brokenCount = 0;
  private totalScore = 0;
  private lastGain = 0;
  private phase: "playing" | "victory" = "playing";
  private hintTraps = new Set<string>();
  private hintStep: GridPos | null = null;

  private root: Root | null = null;
  private container: HTMLElement | null = null;
  private readonly uiListeners = new Set<() => void>();

  constructor(options: IsinciOptions = {}) {
    super("isinci");
    this.mode = options.mode ?? "kesif";
    this.tier = options.tier ?? "kolay";
    this.levelNo = options.levelNo ?? 0;
    this.baseSeed = options.seed ?? Math.floor(Math.random() * 2 ** 31);
    this.hintHost = options.hintHost;
  }

  // --- IsinciApi ---

  getSnapshot(): IsinciSnapshot {
    return {
      mode: this.mode,
      tier: this.tier,
      levelNo: this.levelNo,
      phase: this.phase,
      size: this.maze.size,
      cells: this.maze.cells.flatMap((col, x) =>
        col.map((cell, y) => ({
          x,
          y,
          link: cell.link,
          control: cell.control,
          visited: this.visited.has(`${x},${y}`),
        })),
      ),
      player: this.player,
      goal: this.maze.goal,
      moves: this.moves,
      score: this.totalScore,
      lastGain: this.lastGain,
      brokenCount: this.brokenCount,
      solution: this.maze.solution,
      hintTraps: [...this.hintTraps],
      hintStep: this.hintStep,
      trapsVisible: this.mode === "net",
      hintAvailable: {
        "tuzak-goster": this.canHint("tuzak-goster"),
        "rota-adim": this.canHint("rota-adim"),
      },
    };
  }

  subscribe(fn: () => void): () => void {
    this.uiListeners.add(fn);
    return () => this.uiListeners.delete(fn);
  }

  move(dir: Dir): MoveOutcome {
    if (this.phase !== "playing") return "blocked";
    const res = resolveMove(this.maze, this.player, dir, this.mode);
    if (res.outcome === "broke" && res.broke) {
      this.maze.cells[res.broke.x]![res.broke.y]!.control = "BL";
      this.brokenCount += 1;
      this.hintStep = null;
      this.notify();
      return "broke";
    }
    if (res.outcome === "blocked") return "blocked";

    this.player = res.player;
    this.moves += 1;
    this.hintStep = null;
    this.visited.add(key(this.player));
    if (res.outcome === "won") {
      this.finish();
      return "won";
    }
    this.notify();
    return "moved";
  }

  async requestHint(type: IsinciHintType): Promise<boolean> {
    if (this.phase !== "playing" || !this.canHint(type)) return false;
    this.emit("hintRequested", { hintType: type });
    const granted = this.hintHost ? await this.hintHost.grant(type) : false;
    if (!granted) return false;

    if (type === "tuzak-goster") {
      const trap = pickTrap(this.maze, new Set(this.hintTraps), Math.random);
      if (trap === null) return false;
      this.hintTraps.add(key(trap));
    } else {
      const route = findRoute(this.maze, this.player, this.mode);
      if (route === null) return false;
      this.hintStep = route.into;
    }
    this.notify();
    return true;
  }

  restart(): void {
    this.newLevel();
  }

  nextLevel(): void {
    this.levelNo += 1;
    this.newLevel();
  }

  // --- IGameModule yaşam döngüsü ---

  async init(): Promise<void> {
    await super.init();
    this.newLevel();
    this.container = document.createElement("div");
    this.container.style.cssText =
      "position:fixed;inset:0;z-index:9999;background:#0b0f1a;touch-action:none;user-select:none;";
    document.body.appendChild(this.container);
    this.root = createRoot(this.container);
    this.root.render(createElement(IsinciStage, { api: this }));

    // E2E köprüsü (yalnız dev): bot `getSnapshot` + `move` sürer.
    if (import.meta.env.DEV) {
      (window as unknown as Record<string, unknown>).__isinci = this;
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
    if (bridge.__isinci === this) delete bridge.__isinci;
    super.exit();
  }

  // --- iç ---

  private newLevel(): void {
    const rules = TIER_RULES[this.tier];
    this.maze = generateMaze(
      rules.size,
      rules.trapRate,
      mulberry32(this.baseSeed + this.levelNo * 7919),
    );
    this.player = { ...this.maze.start };
    this.visited = new Set([key(this.player)]);
    this.moves = 0;
    this.brokenCount = 0;
    this.lastGain = 0;
    this.phase = "playing";
    this.hintTraps.clear();
    this.hintStep = null;
    this.notify();
  }

  private finish(): void {
    this.phase = "victory";
    this.lastGain = levelScore(this.moves, this.brokenCount, this.maze.size);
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
        coins: 1,
      } satisfies IsinciCheckpointPayload,
    });
    this.notify();
  }

  private canHint(type: IsinciHintType): boolean {
    if (type === "tuzak-goster") {
      return (
        this.mode !== "net" &&
        hiddenTraps(this.maze, new Set(this.hintTraps)).length > 0
      );
    }
    return findRoute(this.maze, this.player, this.mode) !== null;
  }

  private notify(): void {
    for (const fn of this.uiListeners) fn();
  }
}
