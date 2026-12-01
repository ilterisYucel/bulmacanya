/**
 * DesenCarkiStage — eksen hizalama sahnesi (SPEC §3.2, revize: yoğun halkalar).
 *
 * - Halka r'de `snapshot.slots[r]` yuva (8…48); şekiller dik çizilir: dış
 *   container `-rot·step` döner, her chip `+rot·step` ters döner.
 * - Eksenler statik katmanda: hedef renginde; halka-halka segment ışıması
 *   (`snapshot.rayRings`) → yanlış halka karanlık kalır.
 * - Sürükleme = mutlak açı eşleme + halka çipleri + ⟳/⟲ (SözKilit UX).
 */
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Application, extend } from "@pixi/react";
import { Graphics } from "pixi.js";
import { GameScreen } from "../../shared/GameScreen";
import {
  angleAt,
  calculateLayout,
  ringAt,
  ringRadius,
  type DesenLayout,
} from "../model/layout";
import { RAY_OFFSET, type RayKind, type ShapeId } from "../model/puzzle";
import { HINT_COSTS, type DesenHintType } from "../model/hints";
import type { DesenApi, DesenSnapshot } from "../model/api-types";

extend({ Graphics });

interface StageProps {
  api: DesenApi;
}

const BG = "#0b0f1a";
const TAU = Math.PI * 2;

const SHAPE_COLORS: Record<ShapeId, number> = {
  daire: 0xfacc15,
  cember: 0xa78bfa,
  kare: 0x22d3ee,
  ucgen: 0xf97316,
  elmas: 0x3b82f6,
  yildiz: 0x22c55e,
  arti: 0xef4444,
};

/** Pusula yönleri (çentikler için). */
const ALL_RAYS: readonly RayKind[] = ["kuzey", "guney", "dogu", "bati"];


/** Işının ekran açısı: K üst, D sağ, G alt, B sol. */
function rayAngle(ray: RayKind): number {
  return (RAY_OFFSET[ray] * Math.PI) / 2 - Math.PI / 2;
}

function hex(color: number): string {
  return `#${color.toString(16).padStart(6, "0")}`;
}

/** Origin (veya verilen merkez) etrafında ortalanmış, optik eş boyutlu glif. */
function drawGlyph(
  g: Graphics,
  shape: ShapeId,
  size: number,
  color: number,
  cx = 0,
  cy = 0,
): void {
  // `size` = tüm şekiller için ortak kutu kenarı. Şekil başına optik çarpan,
  // dolgulu şekillerin ağırlığını dengeler (kare büyük, üçgen küçük görünmesin).
  switch (shape) {
    case "daire":
      g.circle(cx, cy, size * 0.48).fill({ color });
      return;
    case "cember":
      g.circle(cx, cy, size * 0.44).stroke({
        width: Math.max(1, size * 0.15),
        color,
      });
      return;
    case "kare": {
      const s = size * 0.84;
      g.rect(cx - s / 2, cy - s / 2, s, s).fill({ color });
      return;
    }
    case "ucgen": {
      const h = size * 0.9;
      const w = size * 0.88;
      // Görsel ağırlık merkezi (centroid) tam ortada: taban yukarı kaydırılır.
      g.poly([
        cx,
        cy - (h * 2) / 3,
        cx + w / 2,
        cy + h / 3,
        cx - w / 2,
        cy + h / 3,
      ]).fill({ color });
      return;
    }
    case "elmas": {
      const h = size * 1.0;
      const w = size * 0.82;
      g.poly([
        cx,
        cy - h / 2,
        cx + w / 2,
        cy,
        cx,
        cy + h / 2,
        cx - w / 2,
        cy,
      ]).fill({ color });
      return;
    }
    case "yildiz": {
      const outer = size * 0.52;
      const inner = outer * 0.46;
      const pts: number[] = [];
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const rad = i % 2 === 0 ? outer : inner;
        pts.push(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
      }
      g.poly(pts).fill({ color });
      return;
    }
    case "arti": {
      const arm = size * 0.5;
      const t = size * 0.3;
      g.poly([
        cx - t / 2, cy - arm,
        cx + t / 2, cy - arm,
        cx + t / 2, cy - t / 2,
        cx + arm, cy - t / 2,
        cx + arm, cy + t / 2,
        cx + t / 2, cy + t / 2,
        cx + t / 2, cy + arm,
        cx - t / 2, cy + arm,
        cx - t / 2, cy + t / 2,
        cx - arm, cy + t / 2,
        cx - arm, cy - t / 2,
        cx - t / 2, cy - t / 2,
      ]).fill({ color });
      return;
    }
  }
}

function drawChip(g: Graphics, shape: ShapeId, token: number): void {
  g.clear();
  g.circle(0, 0, token * 0.37)
    .fill({ color: 0x0f172a, alpha: 0.92 })
    .stroke({ width: token * 0.045, color: 0x475569, alpha: 0.7 });
  drawGlyph(g, shape, token * 0.56, SHAPE_COLORS[shape]);
}

/** Statik katman: yön çizgileri + halka-halka segment ışıması. */
function drawStatic(g: Graphics, snap: DesenSnapshot, l: DesenLayout): void {
  g.clear();
  const outer = ringRadius(l, snap.rings - 1) + l.token * 0.55;
  snap.rays.forEach((ray, ai) => {
    const color = SHAPE_COLORS[snap.targets[ray]];
    const ang = rayAngle(ray);
    const cos = Math.cos(ang);
    const sin = Math.sin(ang);
    // Soluk taban çizgisi (yön bir bakışta görünsün).
    g.moveTo(l.cx + cos * l.token * 0.8, l.cy + sin * l.token * 0.8)
      .lineTo(l.cx + cos * outer, l.cy + sin * outer)
      .stroke({ width: l.token * 0.05, color, alpha: 0.22 });
    // Segment ışıma: halka doğruysa chip halosu + halkalar arası parlak bağlantı.
    for (let ring = 0; ring < snap.rings; ring++) {
      const ok = snap.rayRings[ai]?.[ring] ?? false;
      if (!ok) continue;
      const r = ringRadius(l, ring);
      g.circle(l.cx + cos * r, l.cy + sin * r, l.token * 0.46).stroke({
        width: l.token * 0.09,
        color,
        alpha: 0.95,
      });
      const from = r + l.token * 0.46;
      const to =
        ring === snap.rings - 1
          ? outer
          : ringRadius(l, ring + 1) - l.token * 0.46;
      g.moveTo(l.cx + cos * from, l.cy + sin * from)
        .lineTo(l.cx + cos * to, l.cy + sin * to)
        .stroke({ width: l.token * 0.13, color, alpha: 0.75 });
    }
  });

  // Merkez madalyonu (K2): pusula diski + aktif ışın rozetleri.
  const inner = ringRadius(l, 0);
  const discR = inner - l.token * 0.55;
  g.circle(l.cx, l.cy, discR)
    .fill({ color: 0x0f172a, alpha: 0.72 })
    .stroke({ width: l.token * 0.06, color: 0xf59e0b, alpha: 0.55 });
  // Pasif yönlerde ince pusula çentiği.
  for (const ray of ALL_RAYS) {
    if (snap.rays.includes(ray)) continue;
    const ang = rayAngle(ray);
    const cos = Math.cos(ang);
    const sin = Math.sin(ang);
    const a0 = discR - l.token * 0.5;
    const a1 = discR - l.token * 0.18;
    g.moveTo(l.cx + cos * a0, l.cy + sin * a0)
      .lineTo(l.cx + cos * a1, l.cy + sin * a1)
      .stroke({ width: l.token * 0.05, color: 0xf59e0b, alpha: 0.3 });
  }
  // Aktif ışın rozetleri: hedef glif + tamamlanınca parlama.
  snap.rays.forEach((ray, i) => {
    const ang = rayAngle(ray);
    const rr = inner - l.token * 1.02;
    const bx = l.cx + Math.cos(ang) * rr;
    const by = l.cy + Math.sin(ang) * rr;
    const done = snap.rayComplete[i] ?? false;
    const color = SHAPE_COLORS[snap.targets[ray]];
    if (done) g.circle(bx, by, l.token * 0.62).fill({ color, alpha: 0.18 });
    g.circle(bx, by, l.token * 0.46)
      .fill({ color: 0x0f172a, alpha: 0.95 })
      .stroke({
        width: l.token * (done ? 0.1 : 0.06),
        color,
        alpha: done ? 1 : 0.5,
      });
    // Gizli modda hedef glifi saklanır; tamamlanan ışın kendini gösterir.
    if (!snap.targetsHidden || done) {
      drawGlyph(g, snap.targets[ray], l.token * 0.52, color, bx, by);
    }
  });
}

const Chip = memo(function Chip({
  shape,
  token,
  x,
  y,
  rotation,
}: {
  shape: ShapeId;
  token: number;
  x: number;
  y: number;
  rotation: number;
}) {
  const draw = useCallback(
    (g: Graphics) => drawChip(g, shape, token),
    [shape, token],
  );
  return <pixiGraphics x={x} y={y} rotation={rotation} draw={draw} />;
});

const RingChips = memo(function RingChips({
  shapes,
  r,
  token,
  rot,
}: {
  shapes: readonly ShapeId[];
  r: number;
  token: number;
  rot: number;
}) {
  const step = TAU / shapes.length;
  return (
    <>
      {shapes.map((shape, s) => {
        const a = s * step - Math.PI / 2;
        return (
          <Chip
            key={s}
            shape={shape}
            token={token}
            x={Math.cos(a) * r}
            y={Math.sin(a) * r}
            rotation={rot * step}
          />
        );
      })}
    </>
  );
});

interface RingCanvasProps {
  snapshot: DesenSnapshot;
  layout: DesenLayout;
  targetRotRef: React.MutableRefObject<number[]>;
  onFrame: (rot: readonly number[]) => void;
}

function RingCanvas({ snapshot, layout, targetRotRef, onFrame }: RingCanvasProps) {
  const renderRotRef = useRef<number[]>([]);
  const [animRot, setAnimRot] = useState<number[]>(() => [...snapshot.rotations]);

  useEffect(() => {
    if (renderRotRef.current.length !== snapshot.rotations.length) {
      renderRotRef.current = [...snapshot.rotations];
      setAnimRot([...snapshot.rotations]);
    }
  }, [snapshot.rotations.length]);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(50, now - last);
      last = now;
      const cur = renderRotRef.current;
      const target = targetRotRef.current;
      const slots = snapshot.slots;
      let changed = false;
      for (let i = 0; i < target.length; i++) {
        const n = slots[i];
        if (!n) continue;
        const t = target[i] ?? 0;
        let c = cur[i] ?? t;
        let delta = t - c;
        delta = ((delta + n / 2) % n + n) % n - n / 2;
        if (Math.abs(delta) < 0.01) {
          c = t;
        } else {
          c += delta * Math.min(1, dt / 16.7) * 0.35;
        }
        if (c !== cur[i]) {
          cur[i] = c;
          changed = true;
        }
      }
      if (changed) {
        const next = [...cur];
        setAnimRot(next);
        onFrame(next);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [targetRotRef, onFrame, snapshot.slots]);

  return (
    <>
      <pixiGraphics draw={(g: Graphics) => drawStatic(g, snapshot, layout)} />
      {snapshot.shapes.map((shapes, i) => {
        const n = snapshot.slots[i] ?? shapes.length;
        const step = TAU / n;
        const rot = animRot[i] ?? snapshot.rotations[i] ?? 0;
        return (
          <pixiContainer key={i} x={layout.cx} y={layout.cy} rotation={-rot * step}>
            <RingChips
              shapes={shapes}
              r={ringRadius(layout, i)}
              token={layout.token}
              rot={rot}
            />
          </pixiContainer>
        );
      })}
    </>
  );
}

interface DragState {
  ring: number;
  startAngle: number;
  startRotation: number;
  lastTarget: number;
  stepped: boolean;
}

export function DesenCarkiStage({ api }: StageProps) {
  const holderRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const targetRotRef = useRef<number[]>([]);

  const [size, setSize] = useState({ width: 0, height: 0 });
  const [snapshot, setSnapshot] = useState<DesenSnapshot>(() => api.getSnapshot());
  const [selected, setSelected] = useState(0);
  const [dragging, setDragging] = useState<number | null>(null);
  const [hintOpen, setHintOpen] = useState(false);
  const [hintMsg, setHintMsg] = useState<string | null>(null);

  useEffect(() => api.subscribe(() => setSnapshot(api.getSnapshot())), [api]);
  targetRotRef.current = snapshot.rotations;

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

  const layout = calculateLayout(size, snapshot.rings);
  const show = size.width > 0 && size.height > 0;

  const local = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const norm = (v: number, n: number) => ((v % n) + n) % n;

  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!layout.valid) return;
    const { x, y } = local(e);
    const ring = ringAt(layout, x, y, snapshot.rings);
    if (ring === null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(ring);
    setSelected(ring);
    dragRef.current = {
      ring,
      startAngle: angleAt(layout, x, y),
      startRotation: snapshot.rotations[ring] ?? 0,
      lastTarget: snapshot.rotations[ring] ?? 0,
      stepped: false,
    };
  };

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || !layout.valid) return;
    const n = snapshot.slots[drag.ring];
    if (!n) return;
    const step = TAU / n;
    const { x, y } = local(e);
    const angle = angleAt(layout, x, y);
    const target = norm(
      Math.round(drag.startRotation - (angle - drag.startAngle) / step),
      n,
    );
    if (target !== drag.lastTarget) {
      api.setRotation(drag.ring, target);
      drag.lastTarget = target;
      drag.stepped = true;
    }
  };

  const onUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    dragRef.current = null;
    setDragging(null);
    if (!drag) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (!drag.stepped) api.rotate(drag.ring, -1);
  };

  const useHint = async (type: DesenHintType) => {
    setHintOpen(false);
    const ok = await api.requestHint(type);
    if (ok) return;
    setHintMsg("İpucu alınamadı — coin yetersiz olabilir.");
    setTimeout(() => setHintMsg(null), 2500);
  };

  const outer = ringRadius(layout, snapshot.rings - 1) + layout.token * 0.6;
  const bottomFree = size.height - (layout.cy + outer);

  const remaining = snapshot.rayComplete.filter((done) => !done).length;
  const stats = [
    { label: "Bölüm", value: String(snapshot.levelNo + 1), icon: "flag" as const },
    { label: "Hamle", value: String(snapshot.moves), icon: "refresh" as const },
    { label: "Skor", value: String(snapshot.score), icon: "star" as const },
    { label: "Kalan", value: String(remaining), icon: "check" as const },
    ...(snapshot.timeLeft !== null
      ? [
          {
            label: "Süre",
            value: `${Math.ceil(snapshot.timeLeft)}s`,
            icon: "timer" as const,
          },
        ]
      : []),
  ];

  const chipsAtBottom = bottomFree >= 56;
  const chipsMaxWidth = Math.max(120, size.width - 2 * (52 + 12 + 4));
  const chipsPerRow = Math.min(4, Math.max(1, snapshot.rings));
  const chipSize = chipsAtBottom
    ? Math.max(
        20,
        Math.min(
          28,
          Math.floor((chipsMaxWidth - 2 * 8 - (chipsPerRow - 1) * 4) / chipsPerRow),
        ),
      )
    : Math.max(
        20,
        Math.min(28, Math.floor((size.height - 48) / Math.max(1, snapshot.rings))),
      );

  const chips = (
    <div
      style={{
        display: "flex",
        flexDirection: chipsAtBottom ? "row" : "column",
        flexWrap: chipsAtBottom ? "wrap" : "nowrap",
        justifyContent: "center",
        gap: 4,
        maxWidth: chipsAtBottom ? chipsMaxWidth : undefined,
        boxSizing: "border-box",
        background: "rgba(17,24,39,0.85)",
        border: "1px solid #334155",
        borderRadius: 999,
        padding: "4px 8px",
        pointerEvents: "auto",
      }}
    >
      {snapshot.shapes.map((_, i) => (
        <button
          key={i}
          type="button"
          aria-label={`Halka ${i + 1}`}
          onClick={() => setSelected(i)}
          style={{
            width: chipSize,
            height: chipSize,
            borderRadius: "50%",
            border: i === selected ? "2px solid #f59e0b" : "1px solid #475569",
            background: i === selected ? "#78350f" : "#0f172a",
            color: i === selected ? "#fbbf24" : "#cbd5e1",
            fontWeight: 700,
            cursor: "pointer",
            fontSize: Math.max(11, chipSize - 13),
          }}
        >
          {i + 1}
        </button>
      ))}
    </div>
  );

  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <GameScreen
        icon="puzzle"
        title="DesenÇarkı"
        canvasRef={holderRef}
        stats={stats}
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
        <div style={{ position: "absolute", inset: 0, background: BG }}>
          {show && layout.valid && (
            <Application
              width={size.width}
              height={size.height}
              background={BG}
              antialias
              autoDensity
              resolution={1}
            >
              <RingCanvas
                snapshot={snapshot}
                layout={layout}
                targetRotRef={targetRotRef}
                onFrame={(rot) => {
                  const el = holderRef.current;
                  if (el) el.dataset.desencarkiAnim = rot.map((v) => v.toFixed(3)).join(",");
                }}
              />
            </Application>
          )}

          {layout.valid && snapshot.preview && (
            <div
              data-desencarki-preview
              style={{
                position: "absolute",
                top: 4,
                left: layout.cx,
                transform: "translateX(-50%)",
                background: "rgba(17,24,39,0.92)",
                border: "1px solid #f59e0b",
                borderRadius: 10,
                padding: "4px 14px",
                color: "#fbbf24",
                fontFamily: "system-ui, sans-serif",
                fontWeight: 800,
                fontSize: 14,
                whiteSpace: "nowrap",
                pointerEvents: "none",
                zIndex: 4,
              }}
            >
              İpucu: {snapshot.preview.join("·")}
            </div>
          )}

          <div
            style={{ position: "absolute", inset: 0, touchAction: "none" }}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
          />

          {layout.valid && snapshot.phase === "playing" && (
            <div style={{ position: "absolute", left: 12, bottom: 10, zIndex: 5 }}>
              <RoundButton
                label="Ters yön"
                glyph="⟲"
                onClick={() => api.rotate(selected, 1)}
              />
            </div>
          )}
          {layout.valid && snapshot.phase === "playing" && (
            <div style={{ position: "absolute", right: 12, bottom: 10, zIndex: 5 }}>
              <RoundButton
                label="Saat yönü"
                glyph="⟳"
                onClick={() => api.rotate(selected, -1)}
              />
            </div>
          )}

          {layout.valid && snapshot.phase === "playing" && (
            <div
              style={
                chipsAtBottom
                  ? {
                      position: "absolute",
                      left: layout.cx,
                      bottom: 16,
                      transform: "translateX(-50%)",
                      zIndex: 5,
                    }
                  : {
                      position: "absolute",
                      left: 10,
                      top: "50%",
                      transform: "translateY(-50%)",
                      zIndex: 5,
                    }
              }
            >
              {chips}
            </div>
          )}

          {hintOpen && snapshot.phase === "playing" && (
            <div
              style={{
                position: "absolute",
                left: "50%",
                bottom: 64,
                transform: "translateX(-50%)",
                display: "flex",
                flexDirection: "column",
                gap: 8,
                background: "#111827",
                border: "1px solid #f59e0b",
                borderRadius: 12,
                padding: 12,
                color: "#e5e7eb",
                fontFamily: "system-ui, sans-serif",
                zIndex: 6,
                minWidth: 240,
              }}
            >
              <strong>İpucu</strong>
              <HintButton
                label={`Halka Göster · ${HINT_COSTS["halka-goster"]} coin`}
                disabled={!snapshot.hintAvailable["halka-goster"]}
                onClick={() => void useHint("halka-goster")}
              />
              <HintButton
                label={`Eksen Göster · ${HINT_COSTS["eksen-goster"]} coin`}
                disabled={!snapshot.hintAvailable["eksen-goster"]}
                onClick={() => void useHint("eksen-goster")}
              />
              <button
                type="button"
                style={{
                  background: "transparent",
                  color: "#e5e7eb",
                  border: "1px solid #6b7280",
                  borderRadius: 8,
                  padding: "8px 12px",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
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
                bottom: 64,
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

          {snapshot.phase === "victory" && (
            <Modal>
              <h2>Desen tamam!</h2>
              <p>
                {snapshot.moves} hamle · Kazanç +{snapshot.lastGain}
              </p>
              <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
                <ActionButton label="Sonraki" onClick={() => api.nextLevel()} />
                <ActionButton label="Çıkış" variant="ghost" onClick={() => api.exit()} />
              </div>
            </Modal>
          )}

          {snapshot.phase === "gameover" && (
            <Modal>
              <h2>Süre doldu</h2>
              <p>{snapshot.moves} hamle · Desen tamamlanamadı</p>
              <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
                <ActionButton label="Yeniden" onClick={() => api.restart()} />
                <ActionButton label="Çıkış" variant="ghost" onClick={() => api.exit()} />
              </div>
            </Modal>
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
        </div>
      </GameScreen>
    </div>
  );
}

function RoundButton({
  label,
  glyph,
  onClick,
}: {
  label: string;
  glyph: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      style={{
        pointerEvents: "auto",
        width: 52,
        height: 52,
        borderRadius: "50%",
        border: "2px solid #f59e0b",
        background: "rgba(17,24,39,0.9)",
        color: "#fbbf24",
        fontSize: 26,
        fontWeight: 700,
        cursor: "pointer",
        display: "grid",
        placeItems: "center",
        lineHeight: 1,
      }}
    >
      {glyph}
    </button>
  );
}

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
        background: disabled ? "#374151" : "#f59e0b",
        color: disabled ? "#9ca3af" : "#111827",
        border: "none",
        borderRadius: 8,
        padding: "8px 12px",
        fontWeight: 700,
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

function ActionButton({
  label,
  onClick,
  variant = "solid",
}: {
  label: string;
  onClick: () => void;
  variant?: "solid" | "ghost";
}) {
  return (
    <button
      type="button"
      style={{
        background: variant === "solid" ? "#4f46e5" : "transparent",
        color: "#eeeeec",
        border: variant === "solid" ? "none" : "1px solid #eeeeec",
        borderRadius: 8,
        padding: "8px 12px",
        fontWeight: 700,
        cursor: "pointer",
      }}
      onClick={onClick}
    >
      {label}
    </button>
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
        zIndex: 10,
      }}
    >
      <div
        style={{
          background: "#111827",
          border: "2px solid #f59e0b",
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
