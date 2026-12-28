/**
 * SlotReel — ortak slot çarkı (DilliDüdük trampeti + TetroSlot makarası).
 *
 * 3 görünür satır (üst komşu / aktif / alt komşu), maske gradyanları, amber
 * payline bandı + yan çentikler. Pointer sürükleme = döndür (satır eşiğiyle),
 * üst/alt 1/3 görünmez dokunma bölgeleri erişilebilir butonlar. Sürükleme
 * durumu bileşen içindedir; satır içeriği ve geri çağrımlar sahne tarafından
 * verilir. Veri kancaları: data-{prefix}-drum/word/spin-up/spin-down.
 */
import {
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import "./slot-reel.css";

const DRAG_ROWS = [-2, -1, 0, 1, 2] as const;

export interface SlotReelProps {
  /** Döngüsel öğe sayısı (satırlar index'ten hesaplanır). */
  count: number;
  /** Aktif öğe indeksi (orta satır). */
  index: number;
  /** Satır yüksekliği (CSS uzunluk, ör. "var(--dd-row)"). */
  rowHeight: string;
  /** Offset satır içeriği (-2..2; 0 = aktif). */
  renderRow: (offset: number, isCurrent: boolean) => ReactNode;
  /** Satır sarmalayıcısına ek sınıf. */
  rowClassName?: string;
  /** Aktif satıra gömme stil (ör. font ölçeği --dd-scale). */
  currentStyle?: CSSProperties;
  /** Satır yığınını tamamen değiştirir (ör. gizli kelime / ses butonu). */
  overlay?: ReactNode;
  /** Döndürme kapalı (kilitli / kullanılmış / ders). */
  disabled?: boolean;
  /** Tek adım — dokunma bölgesi dokunuşu veya klavye. */
  onStep?: (dir: -1 | 1) => void;
  /** Sürükleme bırakışı: steps > 0 aşağı, < 0 yukarı. */
  onDragSteps?: (steps: number) => void;
  /** Veri kancası öneki ("dd" | "ts"). */
  dataPrefix: "dd" | "ts";
  /** Makara numarası (veri kancalarına yazılır). */
  reelIndex: number;
  ariaUp: string;
  ariaDown: string;
}

export function SlotReel({
  count,
  index,
  rowHeight,
  renderRow,
  rowClassName,
  currentStyle,
  overlay,
  disabled = false,
  onStep,
  onDragSteps,
  dataPrefix,
  reelIndex,
  ariaUp,
  ariaDown,
}: SlotReelProps) {
  const [drag, setDrag] = useState<{ dy: number } | null>(null);
  const dragRef = useRef<{
    startY: number;
    pointerId: number;
    moved: boolean;
    zoneDir: -1 | 1 | null;
  } | null>(null);

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    // Dokunma bölgesi (üst/alt üçte bir) hedefteyse: kısa dokunuş = ±1 adım.
    const zone = (e.target as HTMLElement).closest(".slot-reel__zone");
    const zoneDir: -1 | 1 | null = zone
      ? zone.classList.contains("slot-reel__zone--up")
        ? -1
        : 1
      : null;
    dragRef.current = { startY: e.clientY, pointerId: e.pointerId, moved: false, zoneDir };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // sentetik olaylarda capture başarısız olabilir
    }
    setDrag({ dy: 0 });
  };

  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const dy = e.clientY - d.startY;
    if (Math.abs(dy) > 6) d.moved = true;
    setDrag({ dy });
  };

  const onUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    dragRef.current = null;
    const dy = e.clientY - d.startY;
    setDrag(null);
    if (!d.moved) {
      // Sürüklemeden kalkan dokunuş: bölge yönünde 1 adım.
      if (d.zoneDir !== null) onStep?.(d.zoneDir);
      return;
    }
    const rowH = Math.max(24, e.currentTarget.clientHeight / 3);
    const steps = Math.round(-dy / rowH);
    if (steps !== 0) onDragSteps?.(steps);
  };

  const onCancel = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    dragRef.current = null;
    setDrag(null);
  };

  const zoneSpin = (dir: -1 | 1) => (e: ReactMouseEvent) => {
    // Klavye aktivasyonu (Enter/Space) — pointer dokunuşu pointerup'ta işlenir.
    e.stopPropagation();
    if (e.detail === 0) onStep?.(dir);
  };

  const dragging = drag !== null;
  // Veri kancaları: data-{prefix}-drum/word/spin-* (e2e seçicileri).
  const drumData = { [`data-${dataPrefix}-drum`]: reelIndex };
  const wordData = (isCurrent: boolean) =>
    isCurrent ? { [`data-${dataPrefix}-word`]: reelIndex } : {};
  const upData = { [`data-${dataPrefix}-spin-up`]: reelIndex };
  const downData = { [`data-${dataPrefix}-spin-down`]: reelIndex };

  return (
    <div
      className={`slot-reel${dragging ? " is-dragging" : ""}${disabled ? " is-locked" : ""}`}
      {...drumData}
      style={{ "--slot-row": rowHeight, "--slot-shift": `${drag?.dy ?? 0}px` } as CSSProperties}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onCancel}
    >
      {overlay !== undefined ? (
        overlay
      ) : (
        <>
          <div className="slot-reel__stack">
            {DRAG_ROWS.map((k) => {
              const isCurrent = k === 0;
              return (
                <span
                  key={k}
                  className={`slot-reel__row${rowClassName ? ` ${rowClassName}` : ""}${isCurrent ? " is-current" : ""}`}
                  {...wordData(isCurrent)}
                  style={isCurrent ? currentStyle : undefined}
                >
                  {renderRow(k, isCurrent)}
                </span>
              );
            })}
          </div>
          <div className="slot-reel__mask slot-reel__mask--top" />
          <div className="slot-reel__mask slot-reel__mask--bottom" />
          <div className="slot-reel__center" />
        </>
      )}
      <button
        type="button"
        className="slot-reel__zone slot-reel__zone--up"
        {...upData}
        aria-label={ariaUp}
        disabled={disabled}
        onClick={zoneSpin(-1)}
      />
      <button
        type="button"
        className="slot-reel__zone slot-reel__zone--down"
        {...downData}
        aria-label={ariaDown}
        disabled={disabled}
        onClick={zoneSpin(1)}
      />
    </div>
  );
}