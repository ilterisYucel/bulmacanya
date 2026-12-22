/**
 * DuseninDostuStage — oyun sahnesi + HUD (UC-3/UC-8, K15/K16).
 *
 * - PIXI: @pixi/react Application; arka plan / kutular / oyuncu / ip sprite'ları.
 * - Önizleme + ipucu + ret reddi: Pixi Graphics overlay (Purity 6 istisnası).
 * - Girdi: TEK dokunma — kutuya tap ip atar, boşluğa tap bırakır/zıplatır (K1).
 * - DOM: HUD (kat/puan/coin/ip/zincir/süre), butonlar, modallar, ders — TÜRKÇE.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Application, extend, useApplication } from "@pixi/react";
import { Container, Graphics, Rectangle, Sprite, type FederatedPointerEvent } from "pixi.js";
import { PixiRenderAdapter, createFxAtlas } from "@bulmacanya/game-fx-pixi";
import { FxController } from "./fx";
import { STR } from "./strings";
import { assetUrl } from "./atlas";
import { GameIcon } from "../../shared/Icon";
import { CORE } from "../model/tuning";
import {
  GameScreen,
  type CanvasAreaHost,
  type GameAction,
  type GameStat,
} from "../../shared/GameScreen";
import { HintSheet, HintSheetButton } from "../../shared/HintSheet";
import { useCoinBalance } from "../../shared/shopBridge";
import { HINT_COSTS } from "../model/hints";
import { LevelEndModal, useEndDelay } from "../../shared/LevelEndModal";
import { TutorialModal } from "../../shared/TutorialModal";
import { previewLanding, sweepBreaks } from "../model/preview";
import type { Brick, GameEvent } from "../model/types";
import type { DuseninAtlas } from "./atlas";
import type { DuseninDostuApi, DuseninDostuSnapshot } from "..";

extend({ Container, Sprite, Graphics });

const TUTORIAL_STEPS = [STR.tutorial1, STR.tutorial2, STR.tutorial3] as const;

const iconStyle: React.CSSProperties = { width: 18, height: 18, verticalAlign: "middle" };


export function DuseninDostuStage({
  api,
  atlas,
  tutorial = false,
  onTutorialDone,
  soundEnabled = true,
}: {
  api: DuseninDostuApi & CanvasAreaHost;
  atlas: DuseninAtlas;
  tutorial?: boolean;
  onTutorialDone?: () => void;
  soundEnabled?: boolean;
}) {
  const [snapshot, setSnapshot] = useState<DuseninDostuSnapshot>(() => api.getSnapshot());
  const showEnd = useEndDelay(snapshot.phase);
  const [tutorialStep, setTutorialStep] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [hintOpen, setHintOpen] = useState(false);
  const coinBalance = useCoinBalance();
  const fxRef = useRef<FxController | null>(null);

  useEffect(() => {
    const unsubscribe = api.subscribe(() => setSnapshot(api.getSnapshot()));
    // İlk attach (canvas ölçümü) abonelikten önce gerçekleşebilir — durumu tazele.
    setSnapshot(api.getSnapshot());
    return unsubscribe;
  }, [api]);

  const attachCanvas = useCallback(
    (el: HTMLDivElement | null) => {
      if (el) api.attachCanvasArea(el);
    },
    [api],
  );

  // Ana ayarlar ses kapalıysa oyun sessizdir (global mute, 2026-11-28).
  const effectiveMuted = snapshot.muted || !soundEnabled;
  useEffect(() => {
    fxRef.current?.setMuted(effectiveMuted);
  }, [effectiveMuted]);

  const layout = snapshot.layout;
  if (!layout) return null;

  const { state } = snapshot;
  const timeActive = snapshot.mode === "time" && state.timeLeft !== null;

  const stats: GameStat[] = [
    { label: STR.floor, value: String(state.floor + 1), icon: "flag" },
    { label: STR.score, value: String(state.score), icon: "star" },
    { label: STR.coin, value: String(state.coins), icon: "hint" },
    ...(state.chain > 0
      ? [{ label: STR.chain, value: String(state.chain), icon: "refresh" as const }]
      : []),
    ...(timeActive
      ? [{ label: STR.time, value: `${Math.ceil(state.timeLeft!)}s`, icon: "timer" as const }]
      : []),
  ];

  const actions: GameAction[] = [
    {
      id: "hint",
      icon: "hint",
      label: "İpucu",
      disabled: snapshot.phase !== "playing",
      onClick: () => setHintOpen(true),
    },
    {
      id: "mute",
      icon: effectiveMuted ? ("sound-off" as const) : ("sound-on" as const),
      label: STR.mute,
      onClick: () => api.setMuted(!snapshot.muted),
    },
    { id: "restart", icon: "refresh", label: STR.restart, onClick: () => api.restart() },
    { id: "exit", icon: "back", label: STR.back, onClick: () => api.quit() },
  ];

  /** Dokunma → kutu hit test (48px hedef alanı — K18). */
  const onDown = (e: FederatedPointerEvent) => {
    fxRef.current?.unlockAudio();
    if (snapshot.phase !== "playing") return;
    const wx = e.global.x / layout.step;
    const wy = e.global.y / layout.step;
    const radius = Math.max(1.4, 24 / layout.step);
    let best: Brick | null = null;
    let bestDist = Number.POSITIVE_INFINITY;
    for (const b of state.bricks) {
      if (b.kind === "coin" || b.kind === "breaker" || b.kind === "chest") continue;
      const d = Math.hypot(b.x - wx, b.y - wy);
      if (d <= radius && d < bestDist) {
        best = b;
        bestDist = d;
      }
    }
    const result = api.tap(best?.id ?? null);
    if (result === "rejected") fxRef.current?.reject();
  };

  const closeTutorial = () => {
    setTutorialStep(-1);
    onTutorialDone?.();
  };

  const reasonText: Record<string, string> = {
    fall: STR.reasonFall,
    breaker: STR.reasonBreaker,
    time: STR.reasonTime,
  };

  // Rev-5: atış reddi nedeni görünür olsun (K26).
  const rejectionText =
    snapshot.rejection !== null && snapshot.rejection.until > Date.now()
      ? ({
          range: STR.outOfRange,
          "immediate-break": STR.immediateBreak,
          "invalid-target": STR.invalidTarget,
        } as Record<string, string>)[snapshot.rejection.reason] ?? null
      : null;

  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <GameScreen
        icon="climber"
        title="Düşenin Dostu"
        background="#2E2438"
        canvasRef={attachCanvas}
        stats={stats}
        actions={actions}
      >
      {snapshot.viewport.width > 0 && (
      <Application
        width={layout.width}
        height={layout.height}
        background="#2E2438"
        antialias
        autoDensity
        resolution={1}
      >
        <StageInner
          api={api}
          atlas={atlas}
          snapshot={snapshot}
          onDown={onDown}
          fxRef={fxRef}
          muted={effectiveMuted}
          onEgg404={() => {
            setToast(STR.egg404Title);
            window.setTimeout(() => setToast(null), 3500);
          }}
        />
      </Application>
      )}
      </GameScreen>

      {/* Atış reddi nedeni (Rev-5) */}
      {rejectionText !== null && (
        <div
          style={{
            position: "absolute",
            top: 64,
            left: "50%",
            transform: "translateX(-50%)",
            background: "rgba(120,20,20,0.92)",
            border: "2px solid #ef4444",
            borderRadius: 10,
            padding: "8px 14px",
            color: "#ffffff",
            fontWeight: 700,
            pointerEvents: "none",
          }}
        >
          {rejectionText}
        </div>
      )}

      {/* 404 paskalya yumurtası */}
      {toast !== null && (
        <div
          style={{
            position: "absolute",
            top: 110,
            left: "50%",
            transform: "translateX(-50%)",
            background: "rgba(46,36,56,0.95)",
            border: "2px solid #f2b632",
            borderRadius: 10,
            padding: "10px 16px",
            color: "#f2b632",
            fontWeight: 700,
            textAlign: "center",
            maxWidth: 320,
          }}
        >
          <div>{toast}</div>
          <div style={{ fontSize: 12, color: "#eeeeec", fontWeight: 400 }}>{STR.egg404Body}</div>
        </div>
      )}

      {/* K18: ortak HintSheet — ipuçları + "Coin al" satırı */}
      <HintSheet
        open={hintOpen && snapshot.phase === "playing"}
        onClose={() => setHintOpen(false)}
      >
        <HintSheetButton
          label={STR.hint}
          cost={HINT_COSTS["dusenin-dostu.rota-goster"]}
          disabled={coinBalance < HINT_COSTS["dusenin-dostu.rota-goster"]}
          onClick={() => {
            setHintOpen(false);
            void api.requestHint("dusenin-dostu.rota-goster");
          }}
        />
        <HintSheetButton
          label={STR.slow}
          cost={HINT_COSTS["dusenin-dostu.yavas-zaman"]}
          disabled={coinBalance < HINT_COSTS["dusenin-dostu.yavas-zaman"]}
          onClick={() => {
            setHintOpen(false);
            void api.requestHint("dusenin-dostu.yavas-zaman");
          }}
        />
      </HintSheet>

      {/* Bölüm sonu modalı — faz değişiminden 700 ms sonra */}
      {showEnd && snapshot.phase === "gameover" && (
        <LevelEndModal
          kind="failure"
          title={STR.gameOver}
          subtitle={reasonText[state.deathReason ?? "fall"] ?? STR.reasonFall}
          lines={[`${STR.score}: ${state.score} · ${STR.floor}: ${state.floor}`]}
        >
          <button className="game-btn" onClick={() => api.restart()}>
            {STR.restart}
          </button>
          <button className="game-btn" onClick={() => api.quit()}>
            {STR.back}
          </button>
        </LevelEndModal>
      )}

      {tutorial && tutorialStep >= 0 && snapshot.phase === "playing" && (
        <TutorialModal
          step={tutorialStep}
          steps={TUTORIAL_STEPS}
          skipLabel={STR.skip}
          onNext={() => setTutorialStep((s) => Math.min(s + 1, TUTORIAL_STEPS.length - 1))}
          onDone={closeTutorial}
        />
      )}
    </div>
  );
}

// --- PIXI iç katman ---

function StageInner({
  api,
  atlas,
  snapshot,
  onDown,
  fxRef,
  muted,
  onEgg404,
}: {
  api: DuseninDostuApi & CanvasAreaHost;
  atlas: DuseninAtlas;
  snapshot: DuseninDostuSnapshot;
  onDown: (e: FederatedPointerEvent) => void;
  fxRef: React.MutableRefObject<FxController | null>;
  muted: boolean;
  onEgg404: () => void;
}) {
  const appState = useApplication();
  const app = appState.app;
  const layout = snapshot.layout!;
  const { state } = snapshot;
  const step = layout.step;

  // Rotor yalnız ip bağlıyken döner; kopunca son açıda park eder (2026-11-28).
  const rotorAngles = useRef<Map<number, number>>(new Map());
  const spinClock = useRef(0);
  const nowMs = Date.now();
  const spinDt = Math.min(100, Math.max(0, nowMs - spinClock.current)) / 1000;
  spinClock.current = nowMs;

  // FX kurulumu + olay köprüsü (game-fx tüketimi — K16)
  useEffect(() => {
    const adapter = new PixiRenderAdapter(app.stage);
    const fx = new FxController(adapter, createFxAtlas(app.renderer), { x: 0, y: 0 });
    fx.setMuted(muted); // ilk mount'ta global mute (efekt yarışına düşmesin)
    fxRef.current = fx;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(100, now - last);
      last = now;
      fx.tick(dt, now);
      for (const event of api.takeEvents()) applyEventFx(fx, event);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      fx.destroy();
      fxRef.current = null;
    };
  }, [app, fxRef, api]);

  const applyEventFx = (fx: FxController, event: GameEvent): void => {
    // Kapanıştaki `state` bayat olabilir — olay anındaki snapshot kullanılır.
    const latest = api.getSnapshot().state;
    switch (event.type) {
      case "attach":
        fx.attach();
        break;
      case "land": {
        const b = latest.bricks.find((x) => x.id === event.brickId);
        if (b) fx.land(b.x * step, b.y * step);
        break;
      }
      case "ropeBreak":
        fx.ropeBreak(latest.player.x * step, latest.player.y * step);
        break;
      case "coin":
      case "chest":
        fx.coin(latest.player.x * step, latest.player.y * step);
        break;
      case "floorUp":
        fx.floorUp((layout.width / 2), layout.height / 2);
        break;
      case "egg404":
        onEgg404();
        break;
      case "over":
        fx.over();
        break;
      case "release":
        break;
    }
  };

  const bg =
    state.floor < 15 ? atlas.bgCave : state.floor < 60 ? atlas.bgMid : atlas.bgSky;

  const preview = snapshot.phase === "playing" ? previewLanding(state) : null;
  const breaking = snapshot.phase === "playing" ? sweepBreaks(state, 1) : [];
  const hintBrick =
    snapshot.hintBrickId !== null && snapshot.hintUntil > performance.now()
      ? state.bricks.find((b) => b.id === snapshot.hintBrickId) ?? null
      : null;
  const rejected =
    snapshot.rejection !== null && snapshot.rejection.until > performance.now();

  return (
    <pixiContainer
      eventMode="static"
      hitArea={new Rectangle(0, 0, layout.width, layout.height)}
      onPointerDown={onDown}
    >
      <pixiSprite texture={bg} x={0} y={0} width={layout.width} height={layout.height} />

      {/* Kutular */}
      {state.bricks.map((b) => {
        if (b.used && (b.kind === "coin" || b.kind === "chest")) return null;
        const texture =
          b.kind === "coin"
            ? atlas.coin
            : b.kind === "breaker"
              ? atlas.breaker
              : b.kind === "chest"
                ? b.used
                  ? atlas.brick
                  : atlas.chest
                : b.kind === "rotor-cw"
                  ? atlas.rotorCw
                  : b.kind === "rotor-ccw"
                    ? atlas.rotorCcw
                    : atlas.brick;
        const size = b.kind === "coin" ? layout.brickSize * 0.8 : layout.brickSize;
        // Rotor yalnız bu rotor ip çapasıyken döner; aksi halde son açıda durur.
        const dir = b.kind === "rotor-cw" ? 1 : b.kind === "rotor-ccw" ? -1 : 0;
        const anchored = state.rope?.brickId === b.id;
        let angle = rotorAngles.current.get(b.id) ?? 0;
        if (anchored && dir !== 0) {
          angle += dir * 1.5 * spinDt;
          rotorAngles.current.set(b.id, angle);
        }
        const rotation = angle;
        // Çökme uyarısı: limitin %60'ından sonra rotor kırmızımsı yanar.
        const crumbleWarn =
          CORE.rotorCrumble &&
          dir !== 0 &&
          ((state.rope?.brickId === b.id && state.hangTime > CORE.hangLimitSec * 0.6) ||
            (state.standBrickId === b.id && state.standTime > CORE.standLimitSec * 0.6));
        return (
          <pixiSprite
            key={b.id}
            texture={texture}
            x={b.x * step}
            y={b.y * step}
            anchor={{ x: 0.5, y: 0.5 }}
            width={size}
            height={size}
            rotation={rotation}
            tint={crumbleWarn ? 0xff8866 : 0xffffff}
            alpha={b.falling ? 0.85 : b.kind === "chest" && b.used ? 0.6 : 1}
          />
        );
      })}

      {/* İp + kanca */}
      {state.rope !== null &&
        (() => {
          const brick = state.bricks.find((b) => b.id === state.rope!.brickId);
          if (!brick) return null;
          const px = state.player.x * step;
          const py = state.player.y * step;
          const bx = brick.x * step;
          const by = brick.y * step;
          const angle = Math.atan2(by - py, bx - px);
          const dist = Math.hypot(bx - px, by - py);
          return (
            <pixiContainer key="rope">
              <pixiSprite
                texture={atlas.rope}
                x={(px + bx) / 2}
                y={(py + by) / 2}
                anchor={{ x: 0.5, y: 0.5 }}
                width={dist}
                height={Math.max(5, step * 0.28)}
                rotation={angle}
              />
              <pixiSprite
                texture={atlas.hook}
                x={bx}
                y={by}
                anchor={{ x: 0.5, y: 0.5 }}
                width={step * 0.8}
                height={step * 0.8}
                rotation={angle - Math.PI / 2}
              />
            </pixiContainer>
          );
        })()}

      {/* Oyuncu */}
      <pixiSprite
        texture={state.phase === "swing" ? atlas.playerSwing : atlas.playerIdle}
        x={state.player.x * step}
        y={state.player.y * step}
        anchor={{ x: 0.5, y: 0.5 }}
        width={layout.playerSize}
        height={layout.playerSize}
      />

      {/* Önizleme + ipucu + ret overlay */}
      <pixiGraphics
        draw={(g: Graphics) => {
          g.clear();
          if (preview) {
            for (const p of preview.points) {
              g.circle(p.x * step, p.y * step, 2.2).fill({ color: 0xffffff, alpha: 0.5 });
            }
            if (preview.landing) {
              g.circle(preview.landing.x * step, preview.landing.y * step, 9).stroke({
                width: 2.5,
                color: 0x4ac07a,
                alpha: 0.95,
              });
            }
          }
          for (const id of breaking) {
            const b = state.bricks.find((x) => x.id === id);
            if (b) {
              g.circle(b.x * step, b.y * step, layout.brickSize * 0.7).stroke({
                width: 2,
                color: 0xef4444,
                alpha: 0.9,
              });
            }
          }
          if (hintBrick) {
            g.circle(hintBrick.x * step, hintBrick.y * step, layout.brickSize * 0.75).stroke({
              width: 3,
              color: 0xf2b632,
              alpha: 0.9,
            });
          }
          if (rejected) {
            g.circle(state.player.x * step, state.player.y * step, layout.playerSize * 0.8).stroke({
              width: 3,
              color: 0xef4444,
              alpha: 0.9,
            });
          }
        }}
      />
    </pixiContainer>
  );
}

// --- DOM yardımcıları ---



