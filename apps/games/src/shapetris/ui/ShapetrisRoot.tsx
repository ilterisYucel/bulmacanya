/**
 * ShapetrisRoot — oyun sahnesi + DOM kontrol katmanı (UC-9, K14).
 *
 * - PIXI katmanı: @pixi/react@8 Application + pixiSprite/pixiContainer intrinsic'leri.
 * - DOM katmanı: başlık (bölüm/skor/süre), ipucu butonları, modal'lar — TÜRKÇE.
 * - Sürükleme: tam ekran etkileşimli kök container (hitArea) üzerinde yönetilir;
 *   bırakma mesafesi ≤ step ise parça 90° CW döner (FR-3.2), aksi halde
 *   model/layout#snapPiece ile hücreye yerleştirilir (UC-4).
 * - Responsive: container boyutu → model/layout#calculateLayout (UC-7).
 */

import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Application, extend } from "@pixi/react";
import {
  BlurFilter,
  Container,
  Graphics,
  Rectangle,
  Sprite,
  type FederatedPointerEvent,
} from "pixi.js";
import { canPlace } from "../model/board";
import { PIECES, PIECE_ORIGINS, rotateCW } from "../model/pieces";
import {
  calculateLayout,
  ghostAnchorPos,
  snapPiece,
  type LayoutMetrics,
} from "../model/layout";
import type {
  ShapetrisApi,
  ShapetrisSnapshot,
  TrayPiece,
} from "../model/api-types";
import type { AtlasFrames } from "./atlas";
import { STR } from "./strings";
import { GameScreen } from "../../shared/GameScreen";

// @pixi/react@8: JSX intrinsic'leri (pixiContainer/pixiSprite) extend ile kaydedilir — S7
extend({ Container, Graphics, Sprite });

interface DragState {
  slot: number;
  x: number;
  y: number;
  startX: number;
  startY: number;
}

interface RootProps {
  api: ShapetrisApi;
  frames: AtlasFrames;
  tutorial?: boolean;
  onTutorialDone?: () => void;
}

// K32 rev. (2026-11-29): aktif tepsi token'ı 2 hücrede kalır — 2.5'te sürükleme
// token'ı 1.25 tahta hücresine çıkıp yerleştirmeyi zorlaştırıyordu. Sürüklemede ×2 = tam hücre.
const CUR_TILE_CELLS = 2;

// K32: "sonraki" parçalar 1.5 → 2 hücre; 1.5'te şekiller okunmuyordu.
const NEXT_TILE_CELLS = 2;

const VICTORY_AUTO_NEXT_MS = 1500;

export function ShapetrisRoot({
  api,
  frames,
  tutorial = false,
  onTutorialDone,
}: RootProps) {
  const holderRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [snapshot, setSnapshot] = useState<ShapetrisSnapshot>(() =>
    api.getSnapshot(),
  );
  const [drag, setDrag] = useState<DragState | null>(null);
  const [selectMode, setSelectMode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [tutorialStep, setTutorialStep] = useState(0);

  useEffect(() => {
    return api.subscribe(() => setSnapshot(api.getSnapshot()));
  }, [api]);

  useLayoutEffect(() => {
    const el = holderRef.current;
    if (!el) return;
    const measure = () =>
      setSize({ width: el.clientWidth, height: el.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Zafer modalı → otomatik sonraki bölüm (günlükte ve kampanya sonunda YOK)
  useEffect(() => {
    if (snapshot.phase !== "victory") return;
    if (snapshot.mode === "daily" || snapshot.campaignComplete) return;
    const id = setTimeout(() => api.nextLevel(), VICTORY_AUTO_NEXT_MS);
    return () => clearTimeout(id);
  }, [snapshot.phase, snapshot.mode, snapshot.campaignComplete, api]);

  const closeTutorial = () => {
    setTutorialStep(-1);
    onTutorialDone?.();
  };

  // 2026-11-28 (S14 revizyonu): telefon kolonu kaldırıldı — tam canvas alanı.
  const area = size;
  const layout = calculateLayout(area);

  const cellAt = (gx: number, gy: number): { x: number; y: number } | null => {
    const i = Math.floor((gx - layout.xStart) / layout.step);
    const j = Math.floor((gy - layout.yStart) / layout.step);
    if (i < 0 || j < 0 || i >= 12 || j >= 12) return null;
    return { x: i, y: j };
  };

  // S13: tepsi eski panel matematiğiyle — ekran altında (alan altı)
  const traySlotPos = (slot: number): { x: number; y: number } => ({
    x: layout.indent + (4.5 + 3 * slot) * layout.step,
    y: area.height - 2 * layout.step,
  });

  // K35: next token'ı 2 hücre; kaide [1,11]·step. 0.25 hücre içeride durur,
  // tepsi kutularıyla 0.25 hücre yatay boşluk kalır. 0.5 hücre aşağı indirilerek
  // tepsiyle dikey örtüşme sıfırlanır; 5 px yukarı alınarak zemine yapışmaz.
  const nextSlotPos = (slot: number): { x: number; y: number } => ({
    x: layout.indent + (2.25 + 7.5 * slot) * layout.step,
    y: area.height - 0.5 * layout.step - 5,
  });

  const hitTraySlot = (gx: number, gy: number): number | null => {
    for (const slot of [0, 1]) {
      const pos = traySlotPos(slot);
      const half = (CUR_TILE_CELLS * layout.step) / 2 + 8;
      if (Math.abs(gx - pos.x) <= half && Math.abs(gy - pos.y) <= half) {
        return slot;
      }
    }
    return null;
  };

  const onStageDown = (e: FederatedPointerEvent) => {
    if (snapshot.phase !== "playing") return;
    const { x, y } = e.global;
    if (selectMode) {
      const cell = cellAt(x, y);
      if (!cell) return;
      if (!snapshot.board[cell.y]?.[cell.x]?.filled) return;
      setBusy(true);
      setSelectMode(false);
      void api.requestCellDelete(cell.x, cell.y).finally(() => setBusy(false));
      return;
    }
    const slot = hitTraySlot(x, y);
    if (slot !== null) {
      setDrag({ slot, x, y, startX: x, startY: y });
    }
  };

  const onStageMove = (e: FederatedPointerEvent) => {
    if (!drag) return;
    setDrag({ ...drag, x: e.global.x, y: e.global.y });
  };

  const onStageUp = (e: FederatedPointerEvent) => {
    if (!drag) return;
    const { x, y } = e.global;
    const moved = Math.hypot(x - drag.startX, y - drag.startY);
    setDrag(null);
    if (snapshot.phase !== "playing") return;
    const piece = snapshot.tray[drag.slot];
    if (!piece) return;
    if (moved <= layout.step) {
      // FR-3.2: bırakılan mesafe ≤ 1 hücre → 90° CW döndürme
      api.rotateSlot(drag.slot);
      return;
    }
    const cell = snapPiece(x, y, piece.tileId, piece.rotation, layout);
    api.placePiece(drag.slot, cell.x, cell.y);
  };

  const btnStyle: React.CSSProperties = {
    background: "#4f46e5",
    color: "#ffffff",
    border: "none",
    borderRadius: 8,
    padding: "8px 12px",
    fontWeight: 700,
    fontSize: 14,
    cursor: "pointer",
  };

  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <GameScreen
        icon="tetromino"
        title="TetroVizyon"
        canvasRef={holderRef}
        stats={[
          { label: STR.level, value: String(snapshot.levelNo + 1), icon: "flag" },
          { label: STR.score, value: String(snapshot.totalScore), icon: "star" },
          { label: STR.time, value: `${Math.ceil(snapshot.timeLeft)}s`, icon: "timer" },
        ]}
        actions={[
          {
            id: "hint-border",
            icon: "hint",
            label: STR.hintBorder,
            disabled: busy || snapshot.phase !== "playing",
            onClick: () => void api.requestBorderClear(),
          },
          {
            id: "hint-cell",
            icon: "puzzle",
            label: STR.hintCell,
            disabled: busy || snapshot.phase !== "playing",
            active: selectMode,
            onClick: () => setSelectMode((s) => !s),
          },
          {
            id: "restart",
            icon: "refresh",
            label: STR.restart,
            onClick: () => api.restartLevel(),
          },
          { id: "exit", icon: "back", label: STR.exit, onClick: () => api.exit() },
        ]}
      >
      {layout.valid && size.width > 0 ? (
        <div
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: "50%",
            transform: "translateX(-50%)",
            width: area.width,
          }}
        >
          <Application
            width={area.width}
            height={area.height}
            background="#2E3436"
            antialias
            autoDensity
            resolution={1}
          >
            <pixiContainer
              eventMode="static"
              hitArea={new Rectangle(0, 0, area.width, area.height)}
              onPointerDown={onStageDown}
              onPointerMove={onStageMove}
              onPointerUp={onStageUp}
              onPointerUpOutside={onStageUp}
            >
              {/* Arka plan — oranı koruyarak kapla (cover) */}
              <pixiSprite
                texture={frames.background}
                x={area.width / 2}
                y={area.height / 2}
                anchor={{ x: 0.5, y: 0.5 }}
                width={
                  frames.background.width *
                  Math.max(
                    area.width / frames.background.width,
                    area.height / frames.background.height,
                  )
                }
                height={
                  frames.background.height *
                  Math.max(
                    area.width / frames.background.width,
                    area.height / frames.background.height,
                  )
                }
              />
              {/* Tahta çerçevesi kaldırıldı (2026-11-11 kullanıcı kararı) */}
              <BoardLayer
                board={snapshot.board}
                boardVersion={snapshot.boardVersion}
                layout={layout}
                frames={frames}
              />
              {/* Kaide — tepsi ve sonraki parçaların arkasında (koyu cam, hafif saydam) */}
              <pixiSprite
                texture={frames.pedestal}
                x={layout.indent + 6 * layout.step}
                y={area.height - 0.9 * layout.step}
                anchor={{ x: 0.5, y: 0.5 }}
                width={10 * layout.step}
                height={3.1 * layout.step}
                alpha={0.9}
              />
              <TrayLayer
                board={snapshot.board}
                tray={snapshot.tray}
                next={snapshot.next}
                trayVersion={snapshot.trayVersion}
                layout={layout}
                frames={frames}
                drag={drag}
                slotPos={traySlotPos}
                nextPos={nextSlotPos}
              />
            </pixiContainer>
          </Application>
        </div>
      ) : (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "grid",
            placeItems: "center",
            color: "#eeeeec",
          }}
        >
          {STR.layoutInvalid}
        </div>
      )}

      </GameScreen>

      {selectMode && (
        <div
          style={{
            position: "absolute",
            bottom: 16,
            left: "50%",
            transform: "translateX(-50%)",
            color: "#eeeeec",
            fontWeight: 700,
          }}
        >
          {STR.hintCellPick}
        </div>
      )}

      {snapshot.phase === "gameover" && (
        <Modal>
          <h2>{STR.gameOver}</h2>
          <p>
            {STR.score}: {snapshot.totalScore}
          </p>
          <button style={btnStyle} onClick={() => api.restartLevel()}>
            {STR.restart}
          </button>
        </Modal>
      )}

      {snapshot.phase === "victory" && (
        <Modal>
          <h2>
            {snapshot.campaignComplete
              ? STR.campaignDone
              : snapshot.mode === "daily"
                ? STR.dailyDone
                : STR.victory}
          </h2>
          <p>
            {STR.score}: {snapshot.totalScore}
          </p>
          {snapshot.campaignComplete || snapshot.mode === "daily" ? (
            <button style={btnStyle} onClick={() => api.exit()}>
              {STR.exit}
            </button>
          ) : (
            <button style={btnStyle} onClick={() => api.nextLevel()}>
              {STR.next}
            </button>
          )}
        </Modal>
      )}

      {tutorial && tutorialStep >= 0 && snapshot.phase === "playing" && (
        <TutorialOverlay
          step={tutorialStep}
          onNext={() => setTutorialStep((s) => Math.min(s + 1, TUTORIAL_STEPS.length - 1))}
          onDone={closeTutorial}
        />
      )}
    </div>
  );
}

const TUTORIAL_STEPS = [
  "Parçayı sürüklemek için parmağını kullan",
  "Yeşil hedefin üzerine bırak — kırmızılara da taşabilirsin",
  "Satır veya sütun tam dolunca silinir; tüm yeşilleri doldur, kırmızıları boş bırak!",
] as const;

function TutorialOverlay({
  step,
  onNext,
  onDone,
}: {
  step: number;
  onNext: () => void;
  onDone: () => void;
}) {
  const last = step >= TUTORIAL_STEPS.length - 1;
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "grid",
        placeItems: "center",
        background: "rgba(0,0,0,0.65)",
        zIndex: 20,
      }}
    >
      <div
        style={{
          background: "#2E3436",
          border: "2px solid #4f46e5",
          borderRadius: 12,
          padding: 24,
          maxWidth: 300,
          color: "#eeeeec",
          textAlign: "center",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <p style={{ marginBottom: 8, fontWeight: 700 }}>{`${step + 1}/3`}</p>
        <p style={{ marginBottom: 16 }}>{TUTORIAL_STEPS[step]}</p>
        <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
          <button
            style={{
              background: "#4f46e5",
              color: "#ffffff",
              border: "none",
              borderRadius: 8,
              padding: "8px 12px",
              fontWeight: 700,
              cursor: "pointer",
            }}
            onClick={last ? onDone : onNext}
          >
            {last ? "Başla" : "İleri"}
          </button>
          <button
            style={{
              background: "transparent",
              color: "#eeeeec",
              border: "1px solid #eeeeec",
              borderRadius: 8,
              padding: "8px 12px",
              fontWeight: 700,
              cursor: "pointer",
            }}
            onClick={onDone}
          >
            {STR.skip}
          </button>
        </div>
      </div>
    </div>
  );
}

function Modal({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "grid",
        placeItems: "center",
        background: "rgba(0,0,0,0.55)",
      }}
    >
      <div
        style={{
          background: "#2E3436",
          border: "2px solid #4f46e5",
          borderRadius: 12,
          padding: 24,
          color: "#eeeeec",
          textAlign: "center",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        {children}
      </div>
    </div>
  );
}

function rotated(piece: TrayPiece): number[][] {
  let p = PIECES[piece.tileId]!;
  for (let r = 0; r < piece.rotation; r++) p = rotateCW(p);
  return p;
}

interface BoardLayerProps {
  board: ShapetrisSnapshot["board"];
  boardVersion: number;
  layout: LayoutMetrics;
  frames: AtlasFrames;
}

const BoardLayer = memo(function BoardLayer({
  board,
  layout,
  frames,
}: BoardLayerProps) {
  const { step } = layout;
  const sprites = [];
  const filled: Array<{ x: number; y: number }> = [];
  for (let j = 0; j < 12; j++) {
    for (let i = 0; i < 12; i++) {
      const cell = board[j]?.[i];
      if (!cell) continue;
      if (cell.filled) filled.push({ x: layout.xStart + step * i + 0.5, y: layout.yStart + step * j + 0.5 });
      const texture =
        cell.kind === "blue"
          ? cell.filled
            ? frames.blueOn
            : frames.blueOff
          : cell.kind === "green"
            ? cell.filled
              ? frames.greenOn
              : frames.greenOff
            : cell.filled
              ? frames.redOn
              : frames.redOff;
      sprites.push(
        <pixiSprite
          key={`${j}-${i}`}
          texture={texture}
          x={layout.xStart + step * i + 0.5}
          y={layout.yStart + step * j + 0.5}
          width={step - 1}
          height={step - 1}
        />,
      );
    }
  }
  return (
    <>
      {sprites}
      {/* K33: dolu hücrelere 1px beyaz kontur — neon rim küçük ölçekte kayboluyor */}
      <pixiGraphics
        draw={(g: Graphics) => {
          g.clear();
          for (const c of filled) {
            g.rect(c.x, c.y, step - 1, step - 1).stroke({ width: 1, color: 0xffffff, alpha: 0.55 });
          }
        }}
      />
    </>
  );
});

interface TrayLayerProps {
  board: ShapetrisSnapshot["board"];
  tray: TrayPiece[];
  next: number[];
  trayVersion: number;
  layout: LayoutMetrics;
  frames: AtlasFrames;
  drag: DragState | null;
  slotPos: (slot: number) => { x: number; y: number };
  nextPos: (slot: number) => { x: number; y: number };
}

const TrayLayer = memo(function TrayLayer({
  board,
  tray,
  next,
  layout,
  frames,
  drag,
  slotPos,
  nextPos,
}: TrayLayerProps) {
  const { step } = layout;
  // K35: aktif parça ile next aynı boyutta; ayrım için aktif token'a yumuşak glow.
  const glow = useMemo(() => new BlurFilter({ strength: 3, quality: 2 }), []);
  const sprites = [];
  for (let slotIndex = 0; slotIndex < 2; slotIndex++) {
    const piece = tray[slotIndex];
    if (!piece) continue;
    const isDragging = drag?.slot === slotIndex;
    // S10: kare token — sürüklerken parmağın 1 hücre üstünde (eski davranış)
    const pos = isDragging ? { x: drag.x, y: drag.y - step } : slotPos(slotIndex);
    // S16: boyut YALNIZ width/height üzerinden — scale prop'u kullanma:
    // pixi v8'de width = scale.x · texture.orig.width; scale ataması boyutu doğal değere bozar.
    const tokenSize = CUR_TILE_CELLS * step * (isDragging ? 2 : 1);
    if (!isDragging) {
      sprites.push(
        <pixiSprite
          key={`glow-${slotIndex}-${piece.tileId}`}
          texture={frames.pieces[piece.tileId]!}
          x={pos.x}
          y={pos.y}
          width={tokenSize + step * 0.6}
          height={tokenSize + step * 0.6}
          anchor={PIECE_ORIGINS[piece.tileId]}
          rotation={(piece.rotation * Math.PI) / 2}
          alpha={0.45}
          filters={[glow]}
        />,
      );
    }
    sprites.push(
      <pixiSprite
        key={`cur-${slotIndex}-${piece.tileId}`}
        texture={frames.pieces[piece.tileId]!}
        x={pos.x}
        y={pos.y}
        width={tokenSize}
        height={tokenSize}
        anchor={PIECE_ORIGINS[piece.tileId]}
        rotation={(piece.rotation * Math.PI) / 2}
        alpha={isDragging ? 0.5 : 1}
      />,
    );
    const nid = next[slotIndex];
    if (nid === undefined) continue;
    const npos = nextPos(slotIndex);
    sprites.push(
      <pixiSprite
        key={`next-${slotIndex}`}
        texture={frames.pieces[nid]!}
        x={npos.x}
        y={npos.y}
        width={NEXT_TILE_CELLS * step}
        height={NEXT_TILE_CELLS * step}
        anchor={PIECE_ORIGINS[nid]}
        alpha={1}
      />,
    );
  }
  // S10: ghost — token'ın oturacağı çapa konumu (round-trip garantili); yeşil/geçerli, kırmızı/geçersiz
  if (drag) {
    const piece = tray[drag.slot];
    if (piece) {
      const dist = Math.hypot(drag.x - drag.startX, drag.y - drag.startY);
      if (dist > step) {
        const mat = rotated(piece);
        const cell = snapPiece(
          drag.x,
          drag.y,
          piece.tileId,
          piece.rotation,
          layout,
        );
        const ok = canPlace(board, cell.x, cell.y, mat);
        const anchor = ghostAnchorPos(
          cell,
          piece.tileId,
          piece.rotation,
          layout,
        );
        const ghostSize = CUR_TILE_CELLS * 2 * step; // sürükleme boyutuyla aynı (×2)
        sprites.push(
          <pixiSprite
            key="ghost"
            texture={frames.pieces[piece.tileId]!}
            x={anchor.x}
            y={anchor.y}
            width={ghostSize}
            height={ghostSize}
            anchor={PIECE_ORIGINS[piece.tileId]}
            rotation={(piece.rotation * Math.PI) / 2}
            alpha={0.35}
            tint={ok ? 0x22c55e : 0xef4444}
          />,
        );
      }
    }
  }
  return <>{sprites}</>;
});
