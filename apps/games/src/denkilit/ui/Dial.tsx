/**
 * Dial — Denkilit kadran görseli (DOM): halka kılavuzları, sayı/op çipleri,
 * okuyucu ışınları ve pencere işaretçileri. Sürükleme olayları stage
 * yüzeyinde yönetilir; bu bileşen yalnız `snapshot` + `layout` çizer.
 *
 * Dönüş: her halka `--denk-rot` CSS değişkeniyle döner (DesenÇarkı deseni);
 * çipler aynı değişkenle ters dönüp dik kalır. Stage'deki rAF döngüsü
 * hedef rotasyona yumuşak yaklaşır (sürükleme/buton/ipucu akıcı hissettirir).
 */
import type { CSSProperties, MutableRefObject } from "react";
import { chipSize, ringRadius, type DenkLayout } from "../model/layout";
import { RAY_INDEX, readerSlot } from "../model/puzzle";
import type { DenkSnapshot, ReaderDir } from "../model/types";
import { termColor, termIndexForRing } from "./termColors";

export const DIR_GLYPH: Record<ReaderDir, string> = {
  kuzey: "↑",
  guney: "↓",
  dogu: "→",
  bati: "←",
};

export function DenkDial({
  snapshot,
  layout,
  selectedRing,
  ringEls,
}: {
  snapshot: DenkSnapshot;
  layout: DenkLayout;
  selectedRing: number;
  ringEls: MutableRefObject<(HTMLDivElement | null)[]>;
}) {
  const outer =
    ringRadius(layout, snapshot.rings - 1) +
    layout.token * ((layout.widths[snapshot.rings - 1] ?? 1) * 0.5 + 0.35);
  const isIsin = snapshot.mode === "isin";
  const hasTopWindow = !isIsin;

  return (
    <>
      {/* Halka kılavuzları */}
      {snapshot.slots.map((_, ring) => {
        const r = ringRadius(layout, ring);
        return (
          <span
            key={`guide-${ring}`}
            className={`denk-ringguide${ring === selectedRing ? " is-selected" : ""}`}
            style={{
              left: layout.cx - r,
              top: layout.cy - r,
              width: r * 2,
              height: r * 2,
            }}
          />
        );
      })}

      {/* Işın çizgileri (isin) */}
      {snapshot.mode === "isin" &&
        snapshot.readers.map((reader, i) => {
          const angle = RAY_INDEX[reader.dir] * 90 - 90;
          return (
            <span
              key={`ray-${i}`}
              className={`denk-ray${reader.op === "-" ? " is-minus" : ""}${snapshot.matched[i] ? " is-hit" : ""}`}
              data-denk-ray={i}
              data-denk-ray-op={reader.op}
              style={{
                left: layout.cx,
                top: layout.cy,
                width: outer,
                height: Math.max(3, layout.token * 0.06),
                transform: `rotate(${angle}deg)`,
              }}
            />
          );
        })}

      {/* Pencere işaretçisi (denklem/cark) */}
      {hasTopWindow && (
        <span
          className={`denk-pointer denk-pointer--top${snapshot.matched[0] ? " is-hit" : ""}`}
          style={{
            left: layout.cx,
            top: layout.cy - outer,
            borderTopWidth: Math.max(10, layout.token * 0.26),
            borderLeftWidth: Math.max(8, layout.token * 0.2),
            borderRightWidth: Math.max(8, layout.token * 0.2),
          }}
        />
      )}

      {/* Merkez göbek */}
      <span
        className="denk-hub"
        style={{
          left: layout.cx,
          top: layout.cy,
          width: Math.max(10, layout.token * 0.5),
          height: Math.max(10, layout.token * 0.5),
        }}
      />

      {/* isin: merkezde yön→işlem rozetleri (mor +, amber −; tutunca yeşil halka) */}
      {snapshot.mode === "isin" &&
        snapshot.readers.map((reader, i) => {
          const angleRad =
            ((RAY_INDEX[reader.dir] * 90 - 90) * Math.PI) / 180;
          const r = layout.token * 0.52;
          const size = Math.max(15, layout.token * 0.44);
          return (
            <span
              key={`center-op-${i}`}
              className={`denk-center-op${reader.op === "-" ? " is-minus" : ""}${snapshot.matched[i] ? " is-hit" : ""}`}
              style={{
                left: layout.cx + Math.cos(angleRad) * r,
                top: layout.cy + Math.sin(angleRad) * r,
                width: size,
                height: size,
                fontSize: size * 0.64,
              }}
              data-denk-center-op={i}
              aria-hidden="true"
            >
              {reader.op === "-" ? "−" : "+"}
            </span>
          );
        })}

      {/* Halkalar + yuva çipleri (halka `--denk-rot` ile döner, çipler dik kalır) */}
      {snapshot.cells.map((ringCells, ring) => {
        const n = snapshot.slots[ring]!;
        const radius = ringRadius(layout, ring);
        const stepDeg = 360 / n;
        const size = chipSize(snapshot.mode, n, ring, layout.token);
        // K29: denklem/cark — 12 hizasındaki (okunan) sayı = HUD terimi (renk eşlemesi).
        const readSlot = hasTopWindow
          ? readerSlot(snapshot.mode, "kuzey", n, snapshot.rotations[ring] ?? 0)
          : -1;
        const term = termIndexForRing(snapshot, ring);
        // K29: isin — her işın yönündeki sayı çipi, o ışının işaretiyle aynı renk halka taşır.
        const isinMarks = new Map<number, { op: "+" | "-"; hit: boolean }>();
        if (isIsin) {
          snapshot.readers.forEach((reader, i) => {
            const slot = readerSlot(
              snapshot.mode,
              reader.dir,
              n,
              snapshot.rotations[ring] ?? 0,
            );
            isinMarks.set(slot, {
              op: reader.op === "-" ? "-" : "+",
              hit: snapshot.matched[i] ?? false,
            });
          });
        }
        return (
          <div
            key={`ring-${ring}`}
            className="denk-ring"
            style={{ left: layout.cx, top: layout.cy }}
            ref={(el) => {
              ringEls.current[ring] = el;
              if (el && !el.style.getPropertyValue("--denk-rot")) {
                el.style.setProperty(
                  "--denk-rot",
                  `${(snapshot.rotations[ring] ?? 0) * stepDeg}deg`,
                );
              }
            }}
          >
            {ringCells.map((cell, slot) => {
              const angle = (slot / n) * Math.PI * 2 - Math.PI / 2;
              const x = Math.cos(angle) * radius;
              const y = Math.sin(angle) * radius;
              if (cell.kind === "op") {
                return (
                  <span
                    key={`${ring}-${slot}`}
                    className={`denk-chip denk-chip--op${cell.op === "-" ? " is-minus" : ""}`}
                    style={{
                      left: x,
                      top: y,
                      width: size,
                      height: size,
                      fontSize: size * 0.72,
                    }}
                    data-denk-ring={ring}
                    data-denk-slot={slot}
                    data-cell-kind="op"
                    data-value={cell.op}
                  >
                    {cell.op === "-" ? "−" : "+"}
                  </span>
                );
              }
              const isRead = term !== null && slot === readSlot;
              const readStyle: CSSProperties = isRead
                ? ({ "--term-color": termColor(term) } as CSSProperties)
                : {};
              const mark = isinMarks.get(slot);
              const dirClass = mark
                ? ` is-dir${mark.op === "-" ? " is-minus" : ""}${mark.hit ? " is-hit" : ""}`
                : "";
              return (
                <span
                  key={`${ring}-${slot}`}
                  className={`denk-chip denk-chip--num${cell.value >= 10 ? " is-ten" : ""}${isRead ? " is-read" : ""}${isRead && ring === selectedRing ? " is-selected-ring" : ""}${dirClass}`}
                  style={{
                    left: x,
                    top: y,
                    width: size,
                    height: size,
                    fontSize: size * (cell.value >= 10 ? 0.4 : 0.52),
                    ...readStyle,
                  }}
                  data-denk-ring={ring}
                  data-denk-slot={slot}
                  data-cell-kind="number"
                  data-value={cell.value}
                  data-denk-term={isRead && term !== null ? term : undefined}
                  data-denk-read={isRead ? "true" : undefined}
                  data-denk-dir-op={mark?.op}
                >
                  <span className="denk-chip__num">{cell.value}</span>
                </span>
              );
            })}
          </div>
        );
      })}
    </>
  );
}
