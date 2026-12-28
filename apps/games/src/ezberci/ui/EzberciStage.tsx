/**
 * EzberciStage — sisli kelime kurma sahnesi (SPEC §3.2).
 *
 * - Board: kelime kutuları; kapalı kutuya dokun → açılır (en eski açık kapanır; bütçe K12).
 * - Göster: ücretsiz süpürme (Sıralı/Karışık; kelime başına 1 — K1/K11); süpürmede girdi kilitli.
 * - Cevap: Sıralı/Fırtına → L yuva, alfabe tepsisinden sürükle-bırak (dokun-seç/dokun-yerleştir);
 *   Karışık → 4 aday kelime (dokun-seç — K2).
 * - Kilitle/Seç: doğruysa kelime geçer; yanlışsa supap (ilk kapalı açılır) + skor cezası (K3/K13).
 * - Fırtına: süre chip'i; pencere otomatik kayar.
 * - İpucu (§5.4 K53/K54): popover → coin onayı; Gözetle 3 sn (UI), Sis Kalktı = ikinci süpürme.
 */
import { useEffect, useRef, useState } from "react";
import { ALPHABETS, EZBER_STRINGS, levelCoinReward } from "@bulmacanya/shared";
import { GameScreen } from "../../shared/GameScreen";
import { LevelEndModal, useEndDelay } from "../../shared/LevelEndModal";
import { HintSheet, HintSheetButton } from "../../shared/HintSheet";
import { useCoinBalance } from "../../shared/shopBridge";
import { GameIcon } from "../../shared/Icon";
import { HINT_COSTS, type EzberHintType } from "../model/hints";
import type { EzberApi, EzberSnapshot } from "../model/api-types";

const BG = "#0b0f1a";

export function EzberciStage({ api }: { api: EzberApi }) {
  const holderRef = useRef<HTMLDivElement>(null);
  const dragLetterRef = useRef<string | null>(null);
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const suppressClickRef = useRef(false);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [hintOpen, setHintOpen] = useState(false);
  const [hintMsg, setHintMsg] = useState<string | null>(null);
  const coinBalance = useCoinBalance();

  const [size, setSize] = useState({ width: 0, height: 0 });
  const [snapshot, setSnapshot] = useState<EzberSnapshot>(() => api.getSnapshot());

  useEffect(() => api.subscribe(() => setSnapshot(api.getSnapshot())), [api]);

  // Bölüm sonu modalı faz değişiminden 700 ms sonra iner (sonuç önce görünsün).
  const showEnd = useEndDelay(snapshot.phase);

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

  // Gözetleme (harf-goster) 3 sn görünür — süre yönetimi UI'da (K53).
  useEffect(() => {
    if (snapshot.peekIndex === null) return;
    const id = setTimeout(() => api.clearPeek(), 3000);
    return () => clearTimeout(id);
  }, [api, snapshot.peekIndex]);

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

  /** İpucu al — coin onayı modülde; ret → kısa mesaj (isinci deseni). */
  const useHint = async (type: EzberHintType) => {
    setHintOpen(false);
    const ok = await api.requestHint(type);
    if (ok) return;
    setHintMsg(UI.noCoins);
    setTimeout(() => setHintMsg(null), 2500);
  };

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
  const lockedSet = new Set(snapshot.locked);
  const isKarisik = snapshot.mode === "karisik";
  const canShow = snapshot.showAvailable;

  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <GameScreen
        icon="hint"
        title="Ezberci"
        canvasRef={holderRef}
        stats={stats}
        actions={[
          {
            id: "hint",
            icon: "hint",
            label: UI.hint,
            disabled: snapshot.phase !== "playing",
            onClick: () => setHintOpen((open) => !open),
          },
          {
            id: "restart",
            icon: "refresh",
            label: "Yeniden",
            onClick: () => api.restart(),
          },
          { id: "exit", icon: "close", label: UI.exit, onClick: () => api.exit() },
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
          {/* Board: kelime kutuları (+ gözetleme görünümü + kilitli yuva K16) */}
          <div style={{ display: "flex", gap: 8 }}>
            {snapshot.board.map((letter, i) => {
              const open = openSet.has(i);
              const peeked = snapshot.peekIndex === i;
              const locked = !open && !peeked && lockedSet.has(i);
              const revealed = open || peeked;
              return (
                <button
                  key={i}
                  type="button"
                  aria-label={
                    locked
                      ? `${UI.letters} ${i + 1} — ${UI.budgetFull}`
                      : `${UI.letters} ${i + 1}`
                  }
                  data-ezberci-tile={i}
                  data-ezberci-locked={locked ? "1" : undefined}
                  onClick={() => {
                    if (snapshot.peekArmed) {
                      api.peekTile(i); // açık yuva modülde yok sayılır
                      return;
                    }
                    api.openTile(i);
                  }}
                  style={{
                    width: tile,
                    height: tile,
                    borderRadius: 10,
                    border: open
                      ? "2px solid #fbbf24"
                      : peeked
                        ? "2px solid #22d3ee"
                        : locked
                          ? "1px solid #334155"
                          : "2px dashed #475569",
                    background: open
                      ? "#facc15"
                      : peeked
                        ? "#164e63"
                        : locked
                          ? "#070b13"
                          : "#0f172a",
                    color: open
                      ? "#111827"
                      : peeked
                        ? "#e5e7eb"
                        : locked
                          ? "#64748b"
                          : "transparent",
                    fontSize: tile * 0.5,
                    fontWeight: 800,
                    cursor: "pointer",
                    display: "grid",
                    placeItems: "center",
                    transition: "background 120ms, color 120ms",
                  }}
                >
                  {revealed ? (
                    letter
                  ) : locked ? (
                    <GameIcon name="lock" size={Math.round(tile * 0.42)} />
                  ) : (
                    "•"
                  )}
                </button>
              );
            })}
          </div>

          {/* Göster (süpürme) + açma bütçesi */}
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {snapshot.mode !== "firtina" && (
              <button
                type="button"
                data-ezberci-show
                disabled={!canShow}
                onClick={() => api.show()}
                style={{
                  background: canShow ? "#0e7490" : "#374151",
                  color: canShow ? "#ffffff" : "#9ca3af",
                  border: "none",
                  borderRadius: 8,
                  padding: "6px 12px",
                  fontWeight: 700,
                  fontSize: 13,
                  cursor: canShow ? "pointer" : "not-allowed",
                }}
              >
                {UI.show}
              </button>
            )}
            <span
              style={{
                fontSize: 12,
                fontWeight: 700,
                color: snapshot.opens >= snapshot.openCap ? "#f87171" : "#94a3b8",
              }}
            >
              {UI.opens} {snapshot.opens}/{snapshot.openCap}
            </span>
          </div>

          {snapshot.peekArmed && (
            <div style={{ fontSize: 13, fontWeight: 700, color: "#22d3ee" }}>
              {UI.peekArmed}
            </div>
          )}

          {/* Karışık: aday seçimi (K2) — diğer modlar: yuvalar + kilitle */}
          {isKarisik ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 12, color: "#94a3b8" }}>{UI.pickWord}</span>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center" }}>
                {snapshot.candidates.map((word, i) => (
                  <button
                    key={word}
                    type="button"
                    data-ezberci-candidate={i}
                    disabled={snapshot.sweeping || snapshot.phase !== "playing"}
                    onClick={() => api.selectWord(i)}
                    style={{
                      background: "#111827",
                      color: "#e5e7eb",
                      border: "1px solid #475569",
                      borderRadius: 8,
                      padding: "10px 14px",
                      fontWeight: 800,
                      fontSize: 16,
                      letterSpacing: 1,
                      cursor: "pointer",
                      opacity: snapshot.sweeping ? 0.5 : 1,
                    }}
                  >
                    {word}
                  </button>
                ))}
              </div>
            </div>
          ) : (
          /* Cevap yuvaları + kilitle */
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
              disabled={!allFilled || snapshot.phase !== "playing" || snapshot.sweeping}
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
          )}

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

          {/* Alfabe tepsisi (Karışık'ta aday paneli var) */}
          {!isKarisik && (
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
          )}

          {/* İpucu popover (isinci deseni — fiyatlar HINT_COSTS tek kaynak) */}
          {/* K18: ortak HintSheet — ipuçları + "Coin al" satırı */}
          <HintSheet
            open={hintOpen && snapshot.phase === "playing"}
            onClose={() => setHintOpen(false)}
            language={snapshot.language}
          >
              <HintSheetButton
                label={UI.hintPeek} cost={HINT_COSTS["harf-goster"]}
                disabled={!snapshot.hintAvailable["harf-goster"] || coinBalance < HINT_COSTS["harf-goster"]}
                onClick={() => void useHint("harf-goster")}
              />
              <HintSheetButton
                label={UI.hintFlash} cost={HINT_COSTS["sis-kaldir"]}
                disabled={!snapshot.hintAvailable["sis-kaldir"] || coinBalance < HINT_COSTS["sis-kaldir"]}
                onClick={() => void useHint("sis-kaldir")}
              />
              <HintSheetButton
                label={UI.hintTime} cost={HINT_COSTS["sure-ekle"]}
                disabled={!snapshot.hintAvailable["sure-ekle"] || coinBalance < HINT_COSTS["sure-ekle"]}
                onClick={() => void useHint("sure-ekle")}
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

          {showEnd && snapshot.phase === "victory" && (
            <LevelEndModal
              kind="success"
              title={UI.won}
              lines={[`${snapshot.wordCount} kelime · ${UI.score}: ${snapshot.score}`]}
              coinReward={levelCoinReward(snapshot.tier, snapshot.levelNo + 1)}
            >
              <ActionButton label={UI.next} onClick={() => api.nextLevel()} />
              <ActionButton label={UI.exit} variant="ghost" onClick={() => api.exit()} />
            </LevelEndModal>
          )}

          {showEnd && snapshot.phase === "gameover" && (
            <LevelEndModal
              kind="failure"
              title={UI.timeup}
              lines={[`${UI.score}: ${snapshot.score}`]}
            >
              <ActionButton label={UI.restart} onClick={() => api.restart()} />
              <ActionButton label={UI.exit} variant="ghost" onClick={() => api.exit()} />
            </LevelEndModal>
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
      className={`game-btn${variant === "ghost" ? " game-btn--ghost" : ""}`}
      onClick={onClick}
    >
      {label}
    </button>
  );
}


