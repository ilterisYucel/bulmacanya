/**
 * active-module — oyun içi vitrin açılırken aktif oyunu duraklatıp devam ettirme (K16)
 * + oturum sürümü store'u (hub tazeliği).
 *
 * Hub'lar ilerleme verisini render anında localStorage'den okur; oyun overlay'i
 * kapanınca (exit) hiçbir şey hub'ı yeniden render ettirmezdi → altta kalan hub
 * bayat görünürdü. `setActiveModule` modülün `exit`'ini tek noktada sarar ve her
 * açılış/kapanışta `sessionVersion`'ı artırır; App abone olup yeniden render
 * olunca alttaki sayfa taze veriyi okur (tüm oyunlar için tek mekanizma).
 */
import { GameModuleState, type IGameModule } from "@bulmacanya/shared";

let active: IGameModule | null = null;
let sessionVersion = 0;
const listeners = new Set<() => void>();

const EXIT_WRAPPED = "__bcExitWrapped";

function bumpSession(): void {
  sessionVersion += 1;
  for (const fn of listeners) fn();
}

/** Oturum sürümü (her oyun açılışı/kapanışında artar). */
export function getSessionVersion(): number {
  return sessionVersion;
}

/** Oturum değişimine abone ol (App re-render tetikler). */
export function subscribeSession(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function setActiveModule(module: IGameModule | null): void {
  active = module;
  if (module) {
    const target = module as unknown as {
      exit?: () => unknown;
      [EXIT_WRAPPED]?: boolean;
    };
    if (typeof target.exit === "function" && !target[EXIT_WRAPPED]) {
      const originalExit = target.exit.bind(module);
      target.exit = () => {
        const result = originalExit();
        bumpSession();
        return result;
      };
      target[EXIT_WRAPPED] = true;
    }
  }
  bumpSession();
}

function stateOf(module: IGameModule): string | undefined {
  return (module as unknown as { currentState?: string }).currentState;
}

/** Vitrin açılırken: oyun çalışıyorsa duraklat (süre/bölüm akmaz, state korunur). */
export function pauseActiveModule(): void {
  if (active && stateOf(active) === GameModuleState.Running) active.pause();
}

/** Vitrin kapanınca: duraklatılmış oyunu kaldığı yerden sürdür. */
export function resumeActiveModule(): void {
  if (active && stateOf(active) === GameModuleState.Paused) active.resume();
}
