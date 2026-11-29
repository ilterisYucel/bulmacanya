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

const hintBtn: React.CSSProperties = {
  background: "#4f46e5",
  color: "#ffffff",
  border: "none",
  borderRadius: 8,
  padding: "8px 12px",
  fontWeight: 700,
  cursor: "pointer",
};

function HintButton({
  label,
  disabled,
  onClick,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      style={{
        ...hintBtn,
        background: disabled ? "#374151" : "#4f46e5",
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.6 : 1,
      }}
      disabled={disabled}
      onClick={onClick}
    >
      {label}
    </button>
  );
}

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
  const [hintOpen, setHintOpen] = useState(false);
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
          { id: "exit", icon: "back", label: "Çıkış", onClick: () => api.exit() },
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
          {hintOpen && snapshot.phase === "playing" && (
            <div
              style={{
                position: "absolute",
                left: "50%",
                bottom: 24,
                transform: "translateX(-50%)",
                display: "flex",
                flexDirection: "column",
                gap: 8,
                background: "#111827",
                border: "1px solid #38bdf8",
                borderRadius: 12,
                padding: 12,
                color: "#e5e7eb",
                fontFamily: "system-ui, sans-serif",
                zIndex: 6,
                minWidth: 230,
              }}
            >
              <strong>İpucu</strong>
              <HintButton
                label={`Tuzak Göster · ${HINT_COSTS["tuzak-goster"]} coin`}
                disabled={!snapshot.hintAvailable["tuzak-goster"]}
                onClick={() => void useHint("tuzak-goster")}
              />
              <HintButton
                label={`Rota Adımı · ${HINT_COSTS["rota-adim"]} coin`}
                disabled={!snapshot.hintAvailable["rota-adim"]}
                onClick={() => void useHint("rota-adim")}
              />
              <button
                type="button"
                style={{ ...hintBtn, background: "transparent", border: "1px solid #6b7280" }}
                onClick={() => setHintOpen(false)}
              >
                Kapat
              </button>
            </div>
          )}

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

          {snapshot.phase === "victory" && (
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
                  background: "#111827",
                  border: "2px solid #38bdf8",
                  borderRadius: 12,
                  padding: 24,
                  color: "#eeeeec",
                  textAlign: "center",
                  fontFamily: "system-ui, sans-serif",
                }}
              >
                <h2>Hedefe ulaştın!</h2>
                <p>
                  Hamle: {snapshot.moves} · Kazanç: +{snapshot.lastGain}
                </p>
                <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
                  <button
                    type="button"
                    style={{
                      background: "#4f46e5",
                      color: "#fff",
                      border: "none",
                      borderRadius: 8,
                      padding: "8px 12px",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                    onClick={() => api.nextLevel()}
                  >
                    Sonraki
                  </button>
                  <button
                    type="button"
                    style={{
                      background: "transparent",
                      color: "#eeeeec",
                      border: "1px solid #eeeeec",
                      borderRadius: 8,
                      padding: "8px 12px",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                    onClick={() => api.exit()}
                  >
                    Çıkış
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </GameScreen>
    </div>
  );
}
