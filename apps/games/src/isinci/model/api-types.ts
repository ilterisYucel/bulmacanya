/** YolGezer API tipleri — UI ↔ modül köprüsü (snapshot + komutlar). */
import type {
  CellControl,
  Dir,
  GridPos,
  IsinciMode,
  IsinciTier,
} from "./maze";
import type { IsinciHintType } from "./hints";

export type IsinciPhase = "playing" | "victory";

export interface IsinciCellView {
  x: number;
  y: number;
  link: GridPos;
  control: CellControl;
  /** Sis modu: oyuncunun ayak bastığı düğüm mü? */
  visited: boolean;
}

export interface IsinciSnapshot {
  mode: IsinciMode;
  tier: IsinciTier;
  levelNo: number;
  phase: IsinciPhase;
  size: number;
  cells: IsinciCellView[];
  player: GridPos;
  goal: GridPos;
  moves: number;
  score: number;
  lastGain: number;
  brokenCount: number;
  /** E2E/çözüm kanıtı — UI göstermez (ana zincir). */
  solution: Array<{ from: GridPos; into: GridPos }>;
  /** İpucuyla ifşa edilen 404'ler (`x,y` anahtarları). */
  hintTraps: string[];
  /** İpucuyla parlatılan sıradaki adım (harekette temizlenir). */
  hintStep: GridPos | null;
  /** Net modda tüm tuzaklar zaten görünür. */
  trapsVisible: boolean;
  hintAvailable: Record<IsinciHintType, boolean>;
}

export type MoveOutcome = "moved" | "blocked" | "broke" | "won";

export interface IsinciApi {
  getSnapshot(): IsinciSnapshot;
  subscribe(fn: () => void): () => void;
  move(dir: Dir): MoveOutcome;
  requestHint(type: IsinciHintType): Promise<boolean>;
  nextLevel(): void;
  restart(): void;
  exit(): void;
}
