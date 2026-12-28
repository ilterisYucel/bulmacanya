/**
 * IsinciStage — oyun sahnesi (Pixi Graphics) + DOM etiket katmanı + tap.
 *
 * - Grafikler vektör (SPEC §5): düğüm/hedef/404/oyuncu Graphics ile çizilir.
 * - Link etiketleri ve eksen rakamları DOM overlay (keskin metin, pointer-events yok).
 * - Dokunma: yalnız oyuncunun 4 komşu düğümü; `hitNode` ile elmas içi test.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Application, extend } from "@pixi/react";
import { Container, Graphics } from "pixi.js";
import { GameScreen } from "../../shared/GameScreen";
import { levelCoinReward } from "@bulmacanya/shared";
import { LevelEndModal, useEndDelay } from "../../shared/LevelEndModal";
import { HintSheet, HintSheetButton } from "../../shared/HintSheet";
import { useCoinBalance } from "../../shared/shopBridge";
import {
  axisIPos,
  axisJPos,
  calculateLayout,
  hitNode,
  nodeCenter,
  nodePos,
  type IsinciLayout,
} from "../model/layout";
import type { Dir } from "../model/maze";
import type { IsinciApi, IsinciSnapshot } from "../model/api-types";
import { HINT_COSTS, type IsinciHintType } from "../model/hints";

extend({ Container, Graphics });

interface StageProps {
  api: IsinciApi;
}

const COLORS = {
  bg: "#0b0f1a",
  node: 0x38bdf8,
  goal: 0xfacc15,
  broken: 0x374151,
  brokenFill: 0x0f172a,
  trap: 0xef4444,
} as const;

function drawScene(
  g: Graphics,
  snap: IsinciSnapshot,
  l: IsinciLayout,
): void {
  g.clear();
  const b = Math.max(1, l.border);
  for (const cell of snap.cells) {
    const p = nodePos(l, snap.size, cell.x, cell.y);
    const pts = [
      p.x + b,
      p.y + l.nodeHeight / 2,
      p.x + l.nodeWidth / 2,
      p.y + b,
      p.x + l.nodeWidth - b,
      p.y + l.nodeHeight / 2,
      p.x + l.nodeWidth / 2,
      p.y + l.nodeHeight - b,
    ];
    if (cell.control === "goal") {
      g.poly(pts).fill({ color: COLORS.goal, alpha: 0.18 }).stroke({
        width: b * 1.6,
        color: COLORS.goal,
      });
    } else if (cell.control === "BL") {
      g.poly(pts).fill({ color: COLORS.brokenFill, alpha: 0.95 }).stroke({
        width: b,
        color: COLORS.broken,
      });
    } else if (
      cell.control === "404" &&
      (snap.mode === "net" || snap.hintTraps.includes(`${cell.x},${cell.y}`))
    ) {
      g.poly(pts).stroke({ width: b * 1.2, color: COLORS.trap });
    } else {
      g.poly(pts).stroke({ width: b, color: COLORS.node, alpha: 0.85 });
    }
  }

  // Harita dış çerçevesi: N×N elmas tahtanın 4 köşesi — ekrana bakan ön/alt
  // kenarlar dâhil tüm sınır tek parça belirgin çerçeve olarak çizilir.
  const n = snap.size;
  const top = nodePos(l, n, 0, n - 1);
  const right = nodePos(l, n, n - 1, n - 1);
  const bottom = nodePos(l, n, n - 1, 0);
  const left = nodePos(l, n, 0, 0);
  g.poly([
    top.x + l.nodeWidth / 2,
    top.y,
    right.x + l.nodeWidth,
    right.y + l.nodeHeight / 2,
    bottom.x + l.nodeWidth / 2,
    bottom.y + l.nodeHeight,
    left.x,
    left.y + l.nodeHeight / 2,
  ]).stroke({ width: b * 2.2, color: COLORS.node, alpha: 0.95 });
}

function cellLabel(snap: IsinciSnapshot, cell: IsinciSnapshot["cells"][number]): string {
  if (cell.control === "goal") return "";
  if (cell.control === "BL") return "404";
  if (
    cell.control === "404" &&
    (snap.mode === "net" || snap.hintTraps.includes(`${cell.x},${cell.y}`))
  ) {
    return "404";
  }
  if (snap.mode === "sis" && !cell.visited) return "?";
  return `${cell.link.x}${cell.link.y}`;
}

const STEP_UNIT = 4;
const B = 0.1;



/** İpucu adımı: hedef düğümün elması üzerinde cyan nabız halkası. */
function HintRing({
  layout,
  size,
  at,
}: {
  layout: IsinciLayout;
  size: number;
  at: { x: number; y: number };
}) {
  const box = nodePos(layout, size, at.x, at.y);
  return (
    <svg
      width={STEP_UNIT * layout.step}
      height={2 * layout.step}
      viewBox={`0 0 ${STEP_UNIT} 2`}
      style={{
        position: "absolute",
        left: box.x,
        top: box.y,
        pointerEvents: "none",
        overflow: "visible",
        filter: "drop-shadow(0 0 6px rgba(34,211,238,0.9))",
      }}
    >
      <polygon
        points={`${B},1 2,${B} ${4 - B},1 2,${2 - B}`}
        fill="none"
        stroke="#22d3ee"
        strokeWidth={0.18}
      >
        <animate
          attributeName="opacity"
          values="0.35;1;0.35"
          dur="1.1s"
          repeatCount="indefinite"
        />
      </polygon>
    </svg>
  );
}

/** Orijinal `paintPlayer` birebir: box (x, y−2·step) 4×4 step, 3 üçgen + nabız. */
function PlayerMarker({
  layout,
  size,
  at,
}: {
  layout: IsinciLayout;
  size: number;
  at: { x: number; y: number };
}) {
  if (!layout.valid) return null;
  const box = nodePos(layout, size, at.x, at.y);
  const px = STEP_UNIT * layout.step;
  return (
    <svg
      width={px}
      height={px}
      viewBox={`0 0 ${STEP_UNIT} ${STEP_UNIT}`}
      style={{
        position: "absolute",
        left: box.x,
        top: box.y - 2 * layout.step,
        pointerEvents: "none",
        overflow: "visible",
        filter: "drop-shadow(0 0 5px rgba(34,211,238,0.75))",
      }}
    >
      <g opacity={0.92}>
        <animate
          attributeName="opacity"
          values="0.72;1;0.72"
          dur="1.5s"
          repeatCount="indefinite"
        />
        <polygon
          points={`${B},3 2,${2 + B} ${4 - B},3 2,${4 - B}`}
          fill="#facc15"
          opacity={0.75}
        />
        <polygon points={`${B},3 2,${B} 2,${4 - B}`} fill="#ef4444" opacity={0.85} />
        <polygon points={`${4 - B},3 2,${B} 2,${4 - B}`} fill="#d946ef" opacity={0.85} />
      </g>
    </svg>
  );
}

export function IsinciStage({ api }: StageProps) {
  const holderRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [snapshot, setSnapshot] = useState<IsinciSnapshot>(() => api.getSnapshot());
  const showEnd = useEndDelay(snapshot.phase);
  const [hintOpen, setHintOpen] = useState(false);
  const coinBalance = useCoinBalance();
  const [hintMsg, setHintMsg] = useState<string | null>(null);

  useEffect(() => api.subscribe(() => setSnapshot(api.getSnapshot())), [api]);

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

  const layout = calculateLayout(size, snapshot.size);
  const show = size.width > 0 && size.height > 0;

  const useHint = async (type: IsinciHintType) => {
    setHintOpen(false);
    const ok = await api.requestHint(type);
    if (ok) return;
    setHintMsg("İpucu alınamadı — coin yetersiz olabilir.");
    setTimeout(() => setHintMsg(null), 2500);
  };

  const onTap = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!layout.valid) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const hit = hitNode(
      layout,
      snapshot.size,
      e.clientX - rect.left,
      e.clientY - rect.top,
    );
    if (!hit) return;
    const dx = hit.x - snapshot.player.x;
    const dy = hit.y - snapshot.player.y;
    if (Math.abs(dx) + Math.abs(dy) !== 1) return;
    const dir: Dir = dx === -1 ? "up" : dx === 1 ? "down" : dy === -1 ? "left" : "right";
    api.move(dir);
  };

  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <GameScreen
        icon="bolt"
        title="YolGezer"
        canvasRef={holderRef}
        stats={[
          { label: "Bölüm", value: String(snapshot.levelNo + 1), icon: "flag" },
          { label: "Hamle", value: String(snapshot.moves), icon: "refresh" },
          { label: "Skor", value: String(snapshot.score), icon: "star" },
        ]}
        actions={[
          {
            id: "hint",
            icon: "hint",
            label: "İpucu",
            disabled: snapshot.phase !== "playing",
            onClick: () => setHintOpen((open) => !open),
          },
          {
            id: "restart",
            icon: "refresh",
            label: "Yeniden",
            onClick: () => api.restart(),
          },
          { id: "exit", icon: "close", label: "Çıkış", onClick: () => api.exit() },
        ]}
      >
        <div style={{ position: "absolute", inset: 0, background: COLORS.bg }}>
          {show && layout.valid && (
            <Application
              width={size.width}
              height={size.height}
              background={COLORS.bg}
              antialias
              autoDensity
              resolution={1}
            >
              <pixiGraphics draw={(g: Graphics) => drawScene(g, snapshot, layout)} />
            </Application>
          )}

          {/* Etiket katmanı — tıklamayı engellemez */}
          {layout.valid && (
            <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
              {snapshot.cells.map((cell) => {
                const text = cellLabel(snapshot, cell);
                if (text === "") return null;
                const c = nodeCenter(layout, snapshot.size, cell.x, cell.y);
                return (
                  <span
                    key={`${cell.x}-${cell.y}`}
                    style={{
                      position: "absolute",
                      left: c.x,
                      top: c.y + layout.step * 0.1,
                      transform: "translate(-50%, -50%)",
                      color:
                        cell.control === "BL" ||
                        (cell.control === "404" &&
                          (snapshot.mode === "net" ||
                            snapshot.hintTraps.includes(`${cell.x},${cell.y}`)))
                          ? "#9ca3af"
                          : "#e5e7eb",
                      fontFamily: "system-ui, sans-serif",
                      fontWeight: 700,
                      fontSize: layout.fontSize,
                      lineHeight: 1,
                    }}
                  >
                    {text}
                  </span>
                );
              })}
              {Array.from({ length: snapshot.size }, (_, i) => {
                const p = axisIPos(layout, snapshot.size, i);
                return (
                  <span
                    key={`ai-${i}`}
                    style={{
                      position: "absolute",
                      left: p.x,
                      top: p.y,
                      transform: "translate(-50%, -50%)",
                      color: "#64748b",
                      fontFamily: "system-ui, sans-serif",
                      fontSize: layout.fontSize * 0.8,
                    }}
                  >
                    {i}
                  </span>
                );
              })}
              {Array.from({ length: snapshot.size }, (_, j) => {
                const p = axisJPos(layout, snapshot.size, j);
                return (
                  <span
                    key={`aj-${j}`}
                    style={{
                      position: "absolute",
                      left: p.x,
                      top: p.y,
                      transform: "translate(-50%, -50%)",
                      color: "#64748b",
                      fontFamily: "system-ui, sans-serif",
                      fontSize: layout.fontSize * 0.8,
                    }}
                  >
                    {j}
                  </span>
                );
              })}
            </div>
          )}

          {/* İpucuyla parlatılan sıradaki adım */}
          {layout.valid && snapshot.hintStep && (
            <HintRing layout={layout} size={snapshot.size} at={snapshot.hintStep} />
          )}

          {/* Oyuncu — orijinal paintPlayer geometrisi: düğüm üstünde 3 renkli tetra + nabız */}
          {layout.valid && (
            <PlayerMarker layout={layout} size={snapshot.size} at={snapshot.player} />
          )}

          {/* Tap katmanı */}
          <div style={{ position: "absolute", inset: 0 }} onPointerDown={onTap} />

          {/* İpucu popover'ı */}
          {/* K18: ortak HintSheet — ipuçları + "Coin al" satırı */}
          <HintSheet
            open={hintOpen && snapshot.phase === "playing"}
            onClose={() => setHintOpen(false)}
          >
              <HintSheetButton
                label="Tuzak Göster" cost={HINT_COSTS["tuzak-goster"]}
                disabled={!snapshot.hintAvailable["tuzak-goster"] || coinBalance < HINT_COSTS["tuzak-goster"]}
                onClick={() => void useHint("tuzak-goster")}
              />
              <HintSheetButton
                label="Rota Adımı" cost={HINT_COSTS["rota-adim"]}
                disabled={!snapshot.hintAvailable["rota-adim"] || coinBalance < HINT_COSTS["rota-adim"]}
                onClick={() => void useHint("rota-adim")}
              />
          </HintSheet>

          {hintMsg && (
            <div
              style={{
                position: "absolute",
                left: "50%",
                bottom: 16,
                transform: "translateX(-50%)",
                background: "rgba(17,24,39,0.95)",
                border: "1px solid #ef4444",
                borderRadius: 8,
                padding: "8px 12px",
                color: "#fca5a5",
                fontFamily: "system-ui, sans-serif",
                zIndex: 7,
              }}
            >
              {hintMsg}
            </div>
          )}

          {!layout.valid && show && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "grid",
                placeItems: "center",
                color: "#eeeeec",
              }}
            >
              Ekran çok küçük — daha büyük bir alan gerekli.
            </div>
          )}

          {showEnd && snapshot.phase === "victory" && (
            <LevelEndModal
              kind="success"
              title="Hedefe ulaştın!"
              lines={[`Hamle: ${snapshot.moves} · Kazanç: +${snapshot.lastGain}`]}
              coinReward={levelCoinReward(snapshot.tier, snapshot.levelNo + 1)}
            >
              <button
                type="button"
                className="game-btn"
                onClick={() => api.nextLevel()}
              >
                Sonraki
              </button>
              <button
                type="button"
                className="game-btn game-btn--ghost"
                onClick={() => api.exit()}
              >
                Çıkış
              </button>
            </LevelEndModal>
          )}
        </div>
      </GameScreen>
    </div>
  );
}
