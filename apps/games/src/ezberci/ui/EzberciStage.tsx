/**
 * EzberciStage — sisli kelime kurma sahnesi (SPEC §3.2).
 *
 * - Board: kelime kutuları; kapalı kutuya dokun → açılır (en eski açık kapanır).
 * - Cevap: L yuva; alfabe tepsisinden sürükle-bırak (dokun-seç/dokun-yerleştir de var).
 * - Kilitle: doğruysa kelime geçer; yanlışsa +2 açma.
 * - Fırtına: süre chip'i; pencere otomatik kayar.
 */
import { useEffect, useRef, useState } from "react";
import { ALPHABETS, EZBER_STRINGS } from "@bulmacanya/shared";
import { GameScreen } from "../../shared/GameScreen";
import type { EzberApi, EzberSnapshot } from "../model/api-types";

const BG = "#0b0f1a";

export function EzberciStage({ api }: { api: EzberApi }) {
  const holderRef = useRef<HTMLDivElement>(null);
  const dragLetterRef = useRef<string | null>(null);
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const suppressClickRef = useRef(false);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  const [size, setSize] = useState({ width: 0, height: 0 });
  const [snapshot, setSnapshot] = useState<EzberSnapshot>(() => api.getSnapshot());

  useEffect(() => api.subscribe(() => setSnapshot(api.getSnapshot())), [api]);

  useEffect(() => {
    const el = holderRef.current;
    if (!el) return;
    const measure = () =>
      setSize({ width: el.clientWidth, height: el.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Yeni kelimeye geçince seçimi sıfırla.
  useEffect(() => {
    setSelected(null);
  }, [snapshot.wordIndex]);

  /** Sürükleme: dinleyiciler pointerdown'da senkron bağlanır (yarış yok). */
  const startDrag = (e: React.PointerEvent, letter: string) => {
    dragLetterRef.current = letter;
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    setDragPos({ x: e.clientX, y: e.clientY });

    const move = (ev: PointerEvent) => setDragPos({ x: ev.clientX, y: ev.clientY });
    const finish = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", finish);
      const el = document.elementFromPoint(ev.clientX, ev.clientY);
      const slotEl =
        el instanceof Element
          ? (el.closest("[data-ezberci-slot]") as HTMLElement | null)
          : null;
      const start = dragStartRef.current;
      const moved = start
        ? Math.hypot(ev.clientX - start.x, ev.clientY - start.y)
        : 999;
      if (slotEl) {
        api.placeLetter(Number(slotEl.dataset.ezberciSlot), letter);
        suppressClickRef.current = true;
        setSelected(null);
      } else if (moved < 6) {
        setSelected(letter);
        suppressClickRef.current = true;
      }
      dragLetterRef.current = null;
      dragStartRef.current = null;
      setDragPos(null);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", finish);
  };

  const pad = 12;
  const availW = Math.max(200, size.width - pad * 2);
  const L = Math.max(1, snapshot.wordLength);
  const tile = Math.max(30, Math.min(56, Math.floor((availW - (L - 1) * 8) / L)));
  const slotSize = Math.max(28, Math.min(50, tile - 6));
  const trayGap = 5;
  const trayCols = 8;
  const trayTile = Math.max(
    26,
    Math.min(36, Math.floor((availW - (trayCols - 1) * trayGap) / trayCols)),
  );
  /** Geniş ekranda satır başına en fazla 10 harf; küçük ekranda genişlik zaten sınırlar. */
  const trayMaxW = Math.min(availW, 10 * trayTile + 9 * trayGap);

  const UI = EZBER_STRINGS[snapshot.language];
  const stats = [
    { label: UI.level, value: String(snapshot.levelNo + 1), icon: "flag" as const },
    {
      label: UI.word,
      value: `${Math.min(snapshot.wordIndex + 1, snapshot.wordCount)}/${snapshot.wordCount}`,
      icon: "check" as const,
    },
    { label: UI.opens, value: String(snapshot.totalOpens), icon: "refresh" as const },
    { label: UI.score, value: String(snapshot.score), icon: "star" as const },
    ...(snapshot.timeLeft !== null
      ? [
          {
            label: UI.time,
            value: `${Math.ceil(snapshot.timeLeft)}s`,
            icon: "timer" as const,
          },
        ]
      : []),
  ];

  const allFilled = snapshot.answer.every((ch) => ch !== null);
  const openSet = new Set(snapshot.open);

  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <GameScreen
        icon="hint"
        title="Ezberci"
        canvasRef={holderRef}
        stats={stats}
        actions={[
          {
            id: "restart",
            icon: "refresh",
            label: "Yeniden",
            onClick: () => api.restart(),
          },
          { id: "exit", icon: "back", label: UI.exit, onClick: () => api.exit() },
        ]}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: BG,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 14,
            padding: pad,
            boxSizing: "border-box",
            fontFamily: "system-ui, sans-serif",
          }}
        >
          {/* Board: kelime kutuları */}
          <div style={{ display: "flex", gap: 8 }}>
            {snapshot.board.map((letter, i) => {
              const open = openSet.has(i);
              return (
                <button
                  key={i}
                  type="button"
                  aria-label={`${UI.letters} ${i + 1}`}
                  data-ezberci-tile={i}
                  onClick={() => api.openTile(i)}
                  style={{
                    width: tile,
                    height: tile,
                    borderRadius: 10,
                    border: open ? "2px solid #fbbf24" : "2px dashed #475569",
                    background: open ? "#facc15" : "#0f172a",
                    color: open ? "#111827" : "transparent",
                    fontSize: tile * 0.5,
                    fontWeight: 800,
                    cursor: "pointer",
                    display: "grid",
                    placeItems: "center",
                    transition: "background 120ms, color 120ms",
                  }}
                >
                  {open ? letter : "•"}
                </button>
              );
            })}
          </div>

          {/* Cevap yuvaları + kilitle */}
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ display: "flex", gap: 8 }}>
              {snapshot.answer.map((ch, i) => (
                <button
                  key={i}
                  type="button"
                  data-ezberci-slot={i}
                  aria-label={`${UI.answers} ${i + 1}`}
                  onClick={() => {
                    if (ch) {
                      api.clearSlot(i);
                      return;
                    }
                    if (selected) {
                      api.placeLetter(i, selected);
                      setSelected(null);
                    }
                  }}
                  style={{
                    width: slotSize,
                    height: slotSize,
                    borderRadius: 8,
                    border: ch ? "2px solid #22d3ee" : "2px dashed #475569",
                    background: ch ? "#0f172a" : "transparent",
                    color: "#e5e7eb",
                    fontSize: slotSize * 0.5,
                    fontWeight: 800,
                    cursor: "pointer",
                    display: "grid",
                    placeItems: "center",
                  }}
                >
                  {ch ?? ""}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={!allFilled || snapshot.phase !== "playing"}
              data-ezberci-lock
              onClick={() => api.lock()}
              style={{
                background: allFilled ? "#4f46e5" : "#374151",
                color: allFilled ? "#ffffff" : "#9ca3af",
                border: "none",
                borderRadius: 10,
                padding: "10px 16px",
                fontWeight: 800,
                fontSize: 15,
                cursor: allFilled ? "pointer" : "not-allowed",
              }}
            >
              {UI.lock}
            </button>
          </div>

          {/* Geri bildirim (yer tutucu: layout zıplamasın) */}
          <div
            style={{
              height: 20,
              fontSize: 14,
              fontWeight: 700,
              color: snapshot.feedbackKind === "ok" ? "#86efac" : "#fca5a5",
            }}
          >
            {snapshot.feedback ?? ""}
          </div>

          {/* Alfabe tepsisi */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: trayGap,
              justifyContent: "center",
              maxWidth: trayMaxW,
            }}
          >
            {ALPHABETS[snapshot.language].map((letter) => (
              <button
                key={letter}
                type="button"
                aria-label={`Harf ${letter}`}
                onPointerDown={(e) => startDrag(e, letter)}
                onClick={() => {
                  if (suppressClickRef.current) {
                    suppressClickRef.current = false;
                    return;
                  }
                  setSelected(letter);
                }}
                style={{
                  width: trayTile,
                  height: trayTile,
                  borderRadius: 7,
                  border:
                    selected === letter
                      ? "2px solid #fbbf24"
                      : "1px solid #475569",
                  background: selected === letter ? "#78350f" : "#111827",
                  color: selected === letter ? "#fbbf24" : "#e5e7eb",
                  fontSize: trayTile * 0.48,
                  fontWeight: 700,
                  cursor: "pointer",
                  display: "grid",
                  placeItems: "center",
                  touchAction: "none",
                }}
              >
                {letter}
              </button>
            ))}
          </div>

          {snapshot.phase === "victory" && (
            <Modal>
              <h2>Bölüm tamam!</h2>
              <p>
                {snapshot.wordCount} · {UI.score} {snapshot.score}
              </p>
              <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
                <ActionButton label={UI.next} onClick={() => api.nextLevel()} />
                <ActionButton label={UI.exit} variant="ghost" onClick={() => api.exit()} />
              </div>
            </Modal>
          )}

          {snapshot.phase === "gameover" && (
            <Modal>
              <h2>{UI.timeup}</h2>
              <p>{UI.score} {snapshot.score}</p>
              <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
                <ActionButton label={UI.restart} onClick={() => api.restart()} />
                <ActionButton label={UI.exit} variant="ghost" onClick={() => api.exit()} />
              </div>
            </Modal>
          )}

          {dragPos && (
            <div
              style={{
                position: "fixed",
                left: dragPos.x,
                top: dragPos.y,
                transform: "translate(-50%, -50%)",
                width: trayTile + 6,
                height: trayTile + 6,
                borderRadius: 8,
                background: "#facc15",
                color: "#111827",
                display: "grid",
                placeItems: "center",
                fontWeight: 800,
                fontSize: trayTile * 0.5,
                pointerEvents: "none",
                zIndex: 40,
                boxShadow: "0 4px 12px rgba(0,0,0,0.4)",
              }}
            >
              {dragLetterRef.current}
            </div>
          )}
        </div>
      </GameScreen>
    </div>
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
      onClick={onClick}
      style={{
        background: variant === "solid" ? "#4f46e5" : "transparent",
        color: "#eeeeec",
        border: variant === "solid" ? "none" : "1px solid #eeeeec",
        borderRadius: 8,
        padding: "8px 12px",
        fontWeight: 700,
        cursor: "pointer",
      }}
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
        zIndex: 50,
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
