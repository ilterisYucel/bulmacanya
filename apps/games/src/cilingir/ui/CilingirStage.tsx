/**
 * CilingirStage — tam dolu kadran sahnesi.
 *
 * - Halka başına harf sayısı farklı (`snapshot.slots[i]`); boşluksuz kadran.
 * - Dönüş: saf `requestAnimationFrame` döngüsü `animRot` state'ini günceller,
 *   halka container'ı `rotation` PROP'u ile döner (Pixi ticker/ref bağımlılığı yok).
 *   `RingContent` memo → animasyon karelerinde 100+ harf yeniden çizilmez.
 * - Etkileşim: mutlak açı sürükleme, halkaya dokunma (+1), alt köşe butonları,
 *   seçili halka çipleri (portrede alt-orta, yatayda sol sütun).
 * - Hedef kelime üst bantta (topGap), açı oku halka tepesinde.
 */
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Application, extend } from "@pixi/react";
import { Graphics, Text, type TextStyleOptions } from "pixi.js";
import { CATEGORY_LABELS, CILINGIR_STRINGS } from "@bulmacanya/shared";
import { GameScreen } from "../../shared/GameScreen";
import {
  angleAt,
  calculateLayout,
  ringAt,
  ringRadius,
  type CilingirLayout,
} from "../model/layout";
import { HINT_COSTS, type CilingirHintType } from "../model/hints";
import type { CilingirApi, CilingirSnapshot } from "../model/api-types";

extend({ Graphics, Text });

interface StageProps {
  api: CilingirApi;
}

const BG = "#0b0f1a";

function drawStatic(
  g: Graphics,
  snap: CilingirSnapshot,
  l: CilingirLayout,
  highlight: number | null,
): void {
  g.clear();
  const token = l.token;
  const outer = ringRadius(l, snap.length - 1) + token * 0.6;

  g.rect(l.cx - token * 0.08, l.cy - outer, token * 0.16, outer * 2).fill({
    color: 0x22d3ee,
    alpha: 0.1,
  });
  g.poly([
    l.cx,
    l.cy - outer - token * 0.15,
    l.cx - token * 0.35,
    l.cy - outer + token * 0.3,
    l.cx + token * 0.35,
    l.cy - outer + token * 0.3,
  ]).fill({ color: 0x22d3ee, alpha: 0.85 });

  for (let ring = 0; ring < snap.length; ring++) {
    const active = ring === highlight;
    g.circle(l.cx, l.cy, ringRadius(l, ring))
      .stroke({
        width: token * (active ? 0.26 : 0.16),
        color: active ? 0xf59e0b : ring % 2 === 0 ? 0x334155 : 0x1e293b,
        alpha: active ? 1 : 0.95,
      });
  }

  // Merkez göbek — iç halka harfleriyle çakışmayacak kadar küçük (K46).
  g.circle(l.cx, l.cy, token * 0.48)
    .fill({ color: 0x1f2937 })
    .stroke({ width: token * 0.08, color: 0xf59e0b });
  g.circle(l.cx, l.cy - token * 0.08, token * 0.1).fill({ color: BG });
  g.rect(l.cx - token * 0.05, l.cy - token * 0.01, token * 0.1, token * 0.22).fill({
    color: BG,
  });
}

/** Halka içeriği — yalnız snapshot/layout değişince çizilir (animasyonda sabit). */
const RingContent = memo(function RingContent({
  ring,
  count,
  r,
  token,
  font,
  winSlot,
}: {
  ring: string[];
  count: number;
  r: number;
  token: number;
  font: number;
  winSlot: number;
}) {
  const step = (Math.PI * 2) / count;
  const styles = useMemo(
    () => ({
      win: {
        fontFamily: "system-ui, sans-serif",
        fontSize: font,
        fontWeight: "800",
        fill: "#111827",
      } as TextStyleOptions,
      normal: {
        fontFamily: "system-ui, sans-serif",
        fontSize: font,
        fontWeight: "700",
        fill: "#e5e7eb",
      } as TextStyleOptions,
    }),
    [font],
  );

  return (
    <>
      <pixiGraphics
        draw={(g: Graphics) => {
          g.clear();
          for (let s = 0; s < count; s++) {
            const a = s * step - Math.PI / 2;
            const win = s === winSlot;
            g.circle(Math.cos(a) * r, Math.sin(a) * r, token * 0.44)
              .fill({ color: win ? 0xfacc15 : 0x0f172a, alpha: win ? 1 : 0.8 })
              .stroke({
                width: token * 0.06,
                color: win ? 0xfbbf24 : 0x475569,
                alpha: win ? 1 : 0.8,
              });
          }
        }}
      />
      {ring.map((letter, s) => {
        const a = s * step - Math.PI / 2;
        return (
          <pixiText
            key={s}
            text={letter}
            x={Math.cos(a) * r}
            y={Math.sin(a) * r}
            anchor={0.5}
            rotation={a + Math.PI / 2}
            style={s === winSlot ? styles.win : styles.normal}
          />
        );
      })}
    </>
  );
});

interface RingCanvasProps {
  snapshot: CilingirSnapshot;
  layout: CilingirLayout;
  targetRotRef: React.MutableRefObject<number[]>;
  highlight: number | null;
  onFrame: (rot: readonly number[]) => void;
}

function RingCanvas({
  snapshot,
  layout,
  targetRotRef,
  highlight,
  onFrame,
}: RingCanvasProps) {
  const renderRotRef = useRef<number[]>([]);
  const slotsRef = useRef<number[]>(snapshot.slots);
  slotsRef.current = snapshot.slots;
  const [animRot, setAnimRot] = useState<number[]>(() => [...snapshot.rotations]);

  // Yeni bölüm (halka sayısı değişimi) → animasyonu sıfırla.
  useEffect(() => {
    if (renderRotRef.current.length !== snapshot.rotations.length) {
      renderRotRef.current = [...snapshot.rotations];
      setAnimRot([...snapshot.rotations]);
    }
  }, [snapshot.rotations.length]);

  // Saf rAF döngüsü: hedefe en kısa yönde, dt ölçekli yakınsama.
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(50, now - last);
      last = now;
      const counts = slotsRef.current;
      const cur = renderRotRef.current;
      const target = targetRotRef.current;
      let changed = false;
      for (let i = 0; i < counts.length; i++) {
        const count = counts[i];
        if (!count) continue;
        const t = target[i] ?? 0;
        let c = cur[i] ?? t;
        let delta = t - c;
        delta = ((delta + count / 2) % count + count) % count - count / 2;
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
  }, [targetRotRef, onFrame]);

  return (
    <>
      <pixiGraphics draw={(g: Graphics) => drawStatic(g, snapshot, layout, highlight)} />
      {snapshot.rings.map((ring, i) => {
        const count = snapshot.slots[i] ?? ring.length;
        const step = (Math.PI * 2) / count;
        const rot = animRot[i] ?? snapshot.rotations[i] ?? 0;
        return (
          <pixiContainer
            key={i}
            x={layout.cx}
            y={layout.cy}
            rotation={-rot * step}
          >
            <RingContent
              ring={ring}
              count={count}
              r={ringRadius(layout, i)}
              token={layout.token}
              font={layout.font}
              winSlot={snapshot.rotations[i] ?? 0}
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

export function CilingirStage({ api }: StageProps) {
  const holderRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const targetRotRef = useRef<number[]>([]);

  const [size, setSize] = useState({ width: 0, height: 0 });
  const [snapshot, setSnapshot] = useState<CilingirSnapshot>(() => api.getSnapshot());
  const [selected, setSelected] = useState(0);
  const [dragging, setDragging] = useState<number | null>(null);
  const [hintOpen, setHintOpen] = useState(false);
  const [hintMsg, setHintMsg] = useState<string | null>(null);

  useEffect(() => api.subscribe(() => setSnapshot(api.getSnapshot())), [api]);

  // Render sırasında aynala: ilk karede animasyonun 0'a sıçramasını önler.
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

  const layout = calculateLayout(size, snapshot.length);
  const show = size.width > 0 && size.height > 0;

  const local = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const norm = (v: number, count: number) => ((v % count) + count) % count;

  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!layout.valid) return;
    const { x, y } = local(e);
    const ring = ringAt(layout, x, y, snapshot.length);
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
    const count = snapshot.slots[drag.ring];
    if (!count) return;
    const step = (Math.PI * 2) / count;
    const { x, y } = local(e);
    const angle = angleAt(layout, x, y);
    // Mutlak eşleme: tutulan harf parmağı izler (ters dönme olmaz).
    const target = norm(
      Math.round(drag.startRotation - (angle - drag.startAngle) / step),
      count,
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

  const useHint = async (type: CilingirHintType) => {
    setHintOpen(false);
    const ok = await api.requestHint(type);
    if (ok) return;
    setHintMsg(S.hintFail);
    setTimeout(() => setHintMsg(null), 2500);
  };

  const outer = ringRadius(layout, snapshot.length - 1) + layout.token * 0.6;
  const bottomFree = size.height - (layout.cy + outer);

  // Büyüteç (Faz-1): L≥7'de pencere kelimesi büyük şeritte canlı gösterilir.
  let windowText = "";
  for (let i = 0; i < snapshot.length; i++) {
    const count = snapshot.slots[i] ?? 0;
    if (!count) continue;
    const rot = snapshot.rotations[i] ?? 0;
    windowText += snapshot.rings[i]![((rot % count) + count) % count] ?? "";
  }
  const showWindow = snapshot.length >= 7 && layout.valid;
  const windowFont = Math.min(22, Math.max(15, layout.font * 1.5));

  const S = CILINGIR_STRINGS[snapshot.language];
  const targetText =
    snapshot.mode === "bilmece"
      ? snapshot.word
        ? `${S.hintWord}: ${snapshot.word}`
        : `${S.category}: ${(CATEGORY_LABELS[snapshot.category ?? ""]?.[snapshot.language] ?? snapshot.category ?? "?").toUpperCase()} · ${snapshot.length} ${S.lettersSuffix}`
      : `${S.target}: ${snapshot.word ?? ""}`;

  const stats = [
    { label: S.level, value: String(snapshot.levelNo + 1), icon: "flag" as const },
    { label: S.moves, value: String(snapshot.moves), icon: "refresh" as const },
    { label: S.score, value: String(snapshot.score), icon: "star" as const },
    ...(snapshot.timeLeft !== null
      ? [
          {
            label: S.time,
            value: `${Math.ceil(snapshot.timeLeft)}s`,
            icon: "timer" as const,
          },
        ]
      : []),
  ];

  const highlight = dragging ?? selected;
  // Seçici eski yerinde: portrede alt-orta (sarmalı), yatayda sol sütun.
  const chipsAtBottom = bottomFree >= 56;
  const chipsMaxWidth = Math.max(120, size.width - 2 * (52 + 12 + 4));
  const chipsPerRow = Math.min(4, Math.max(1, snapshot.length));
  const chipSize = chipsAtBottom
    ? Math.max(
        20,
        Math.min(
          28,
          Math.floor(
            (chipsMaxWidth - 2 * 8 - (chipsPerRow - 1) * 4) / chipsPerRow,
          ),
        ),
      )
    : Math.max(
        20,
        Math.min(28, Math.floor((size.height - 48) / Math.max(1, snapshot.length))),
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
      {snapshot.rings.map((_, i) => (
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
        icon="lock"
        title="SözKilit"
        canvasRef={holderRef}
        stats={stats}
        actions={[
          {
            id: "hint",
            icon: "hint",
            label: S.hint,
            disabled: snapshot.phase !== "playing",
            onClick: () => setHintOpen((open) => !open),
          },
          {
            id: "restart",
            icon: "refresh",
            label: S.restart,
            onClick: () => api.restart(),
          },
          { id: "exit", icon: "back", label: S.exit, onClick: () => api.exit() },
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
                highlight={highlight}
                onFrame={(rot) => {
                  const el = holderRef.current;
                  if (el) el.dataset.animRot = rot.map((v) => v.toFixed(3)).join(",");
                }}
              />
            </Application>
          )}

          {layout.valid && (
            <div
              data-cilingir-target
              style={{
                position: "absolute",
                top: 6,
                left: layout.cx,
                transform: "translateX(-50%)",
                background: "rgba(17,24,39,0.9)",
                border: "1px solid #f59e0b",
                borderRadius: 10,
                padding: "6px 16px",
                color: "#fbbf24",
                fontFamily: "system-ui, sans-serif",
                fontWeight: 800,
                fontSize: 17,
                letterSpacing: 1.5,
                whiteSpace: "nowrap",
                pointerEvents: "none",
              }}
            >
              {targetText}
            </div>
          )}

          {showWindow && (
            <div
              data-cilingir-window
              style={
                chipsAtBottom
                  ? {
                      position: "absolute",
                      top: 58,
                      left: layout.cx,
                      transform: "translateX(-50%)",
                      display: "flex",
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 3,
                      pointerEvents: "none",
                      zIndex: 4,
                    }
                  : {
                      position: "absolute",
                      right: 4,
                      top: "50%",
                      transform: "translateY(-50%)",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: 3,
                      pointerEvents: "none",
                      zIndex: 4,
                    }
              }
            >
              {[...windowText].map((ch, i) => (
                <span
                  key={i}
                  style={{
                    minWidth: windowFont + 6,
                    padding: "1px 3px",
                    borderRadius: 5,
                    background: "rgba(17,24,39,0.92)",
                    border: "1px solid #f59e0b",
                    color: "#fbbf24",
                    fontFamily: "system-ui, sans-serif",
                    fontWeight: 800,
                    fontSize: windowFont,
                    lineHeight: 1.15,
                    textAlign: "center",
                  }}
                >
                  {ch}
                </span>
              ))}
            </div>
          )}

          {snapshot.feedback && (
            <div
              style={{
                position: "absolute",
                left: layout.cx,
                transform: "translateX(-50%)",
                top: layout.cy - outer - 26,
                color: "#fbbf24",
                fontFamily: "system-ui, sans-serif",
                fontWeight: 700,
                fontSize: 14,
              }}
            >
              {snapshot.feedback}
            </div>
          )}

          {snapshot.lastBonus && (
            <div
              style={{
                position: "absolute",
                right: 12,
                top: 12,
                background: "rgba(17,24,39,0.9)",
                border: "1px solid #22c55e",
                borderRadius: 8,
                padding: "6px 10px",
                color: "#86efac",
                fontFamily: "system-ui, sans-serif",
                fontWeight: 700,
                fontSize: 13,
                pointerEvents: "none",
              }}
            >
              Bonus: {snapshot.lastBonus} +30
            </div>
          )}

          {/* Etkileşim katmanı */}
          <div
            style={{ position: "absolute", inset: 0, touchAction: "none" }}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
          />

          {/* Döndürme butonları — alt köşelerde (kullanıcı kararı) */}
          {layout.valid && snapshot.phase === "playing" && (
            <div
              style={{
                position: "absolute",
                left: 12,
                bottom: 10,
                zIndex: 5,
              }}
            >
              <RoundButton
                label="Ters yön"
                glyph="⟲"
                onClick={() => api.rotate(selected, 1)}
              />
            </div>
          )}
          {layout.valid && snapshot.phase === "playing" && (
            <div
              style={{
                position: "absolute",
                right: 12,
                bottom: 10,
                zIndex: 5,
              }}
            >
              <RoundButton
                label="Saat yönü"
                glyph="⟳"
                onClick={() => api.rotate(selected, -1)}
              />
            </div>
          )}

          {/* Halka seçici: portrede alt-orta, yatayda sol sütun */}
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
              <strong>{S.hint}</strong>
              <HintButton
                label={`${S.hintHarf} · ${HINT_COSTS["harf-goster"]} coin`}
                disabled={!snapshot.hintAvailable["harf-goster"]}
                onClick={() => void useHint("harf-goster")}
              />
              <HintButton
                label={`${S.hintKelime} · ${HINT_COSTS["kelime-goster"]} coin`}
                disabled={!snapshot.hintAvailable["kelime-goster"]}
                onClick={() => void useHint("kelime-goster")}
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
                {S.close}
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
              <h2>{S.won}</h2>
              <p>
                {snapshot.lastWord ?? snapshot.word} · {snapshot.moves} {S.moves} ·
                {S.gain} +{snapshot.lastGain}
              </p>
              <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
                <ActionButton label={S.next} onClick={() => api.nextLevel()} />
                <ActionButton
                  label="Çıkış"
                  variant="ghost"
                  onClick={() => api.exit()}
                />
              </div>
            </Modal>
          )}

          {snapshot.phase === "gameover" && (
            <Modal>
              <h2>{S.timeup}</h2>
              <p>{snapshot.word ?? ""}</p>
              <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
                <ActionButton label={S.restart} onClick={() => api.restart()} />
                <ActionButton
                  label="Çıkış"
                  variant="ghost"
                  onClick={() => api.exit()}
                />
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
              {S.small}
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
