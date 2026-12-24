import { describe, expect, test } from "bun:test";
import { GameModuleState, type IGameModule } from "@bulmacanya/shared";
import {
  getSessionVersion,
  pauseActiveModule,
  resumeActiveModule,
  setActiveModule,
  subscribeSession,
} from "../src/features/game-shell/model/active-module";

function fakeModule(): IGameModule & { exited: number; state: GameModuleState } {
  const mod = {
    id: "fake",
    state: GameModuleState.Running,
    exited: 0,
    get currentState() {
      return mod.state;
    },
    async init() {},
    async start() {},
    pause() {
      mod.state = GameModuleState.Paused;
    },
    resume() {
      mod.state = GameModuleState.Running;
    },
    exit() {
      mod.exited += 1;
      mod.state = GameModuleState.Stopped;
    },
    on() {
      return () => {};
    },
    emit() {},
  };
  return mod as unknown as IGameModule & { exited: number; state: GameModuleState };
}

describe("active-module — oturum sürümü store'u (hub tazeliği)", () => {
  test("setActiveModule sürümü artırır ve aboneleri bildirir", () => {
    const before = getSessionVersion();
    let calls = 0;
    const off = subscribeSession(() => {
      calls += 1;
    });
    const mod = fakeModule();
    setActiveModule(mod);
    expect(getSessionVersion()).toBe(before + 1);
    expect(calls).toBe(1);
    setActiveModule(null);
    expect(getSessionVersion()).toBe(before + 2);
    expect(calls).toBe(2);
    off();
    setActiveModule(null);
    expect(calls).toBe(2);
  });

  test("modül exit'i sarmalanır: orijinal exit çalışır + sürüm artar; çift sarma yok", () => {
    const mod = fakeModule();
    setActiveModule(mod);
    const afterSet = getSessionVersion();
    mod.exit();
    expect(mod.exited).toBe(1);
    expect(getSessionVersion()).toBe(afterSet + 1);
    // Aynı örnek tekrar setActiveModule'a verilirse exit ikinci kez sarılmaz.
    setActiveModule(mod);
    const afterReset = getSessionVersion();
    mod.exit();
    expect(mod.exited).toBe(2);
    expect(getSessionVersion()).toBe(afterReset + 1);
    setActiveModule(null);
  });

  test("pause/resume yalnız running/paused durumunda etkili (sürüm artmaz)", () => {
    const mod = fakeModule();
    setActiveModule(mod);
    const v = getSessionVersion();
    const state = () => (mod as unknown as { currentState: string }).currentState;
    pauseActiveModule();
    expect(state()).toBe(GameModuleState.Paused);
    resumeActiveModule();
    expect(state()).toBe(GameModuleState.Running);
    expect(getSessionVersion()).toBe(v);
    setActiveModule(null);
  });
});
