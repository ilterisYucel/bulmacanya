/**
 * active-module — oyun içi vitrin açılırken aktif oyunu duraklatıp devam ettirme (K16).
 * Hub'lar `launch` sırasında aktif modülü kaydeder; pause/resume yalnız modül
 * `running`/`paused` durumundaysa çağrılır (exit sonrası stale referans güvenli).
 */
import { GameModuleState, type IGameModule } from "@bulmacanya/shared";

let active: IGameModule | null = null;

export function setActiveModule(module: IGameModule | null): void {
  active = module;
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
