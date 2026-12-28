/**
 * useHintSpin — ortak ipucu dönüşü (DilliDüdük + TetroSlot).
 *
 * İpucu geldiğinde işaretli çark hedef indekse kadar adımdan adıma döner:
 * her adım snapshot'ı değiştirir ve efekt yeniden tetiklenir. Adım no-op
 * kalırsa (kilit/sıra koruması) snapshot değişmez → döngü kendiliğinden durur.
 * Hedefe oturan çark model tarafından kilitlenir (yanık kalır, sabitlenir).
 */
import { useEffect, useRef } from "react";

/** En kısa döngüsel yön: from → to. */
export function spinDir(count: number, from: number, to: number): -1 | 1 {
  const forward = (((to - from) % count) + count) % count;
  return forward * 2 <= count ? 1 : -1;
}

export function useHintSpin(opts: {
  active: boolean;
  index: number;
  target: number;
  count: number;
  /** Verilmezse spinDir ile en kısa yön hesaplanır. */
  dir?: -1 | 1 | null;
  step: (dir: -1 | 1) => void;
  delayMs?: number;
}): void {
  const stepRef = useRef(opts.step);
  stepRef.current = opts.step;
  const { active, index, target, count, dir, delayMs = 240 } = opts;
  useEffect(() => {
    if (!active || index === target) return;
    const d = dir ?? spinDir(count, index, target);
    const id = setTimeout(() => stepRef.current(d), delayMs);
    return () => clearTimeout(id);
  }, [active, index, target, count, dir, delayMs]);
}