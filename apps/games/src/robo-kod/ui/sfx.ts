/**
 * sfx — RoboKod minik WebAudio sesleri (asset yok, tam offline — tetro-slot deseni).
 * Karo eklemede kısa "tik", adımda yumuşak tıklama, zaferde açılış akoru.
 */

let ctx: AudioContext | null = null;

function audioCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    if (!ctx) ctx = new Ctor();
    if (ctx.state === "suspended") void ctx.resume().catch(() => {});
    return ctx;
  } catch {
    return null;
  }
}

function tone(
  c: AudioContext,
  freq: number,
  start: number,
  duration: number,
  type: OscillatorType,
  gain: number,
): void {
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  g.gain.setValueAtTime(gain, start);
  g.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(g);
  g.connect(c.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

/** Karo ekleme/silme — kısa mekanik tik. */
export function playTick(): void {
  const c = audioCtx();
  if (!c) return;
  try {
    const t = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(640, t);
    osc.frequency.exponentialRampToValueAtTime(320, t + 0.05);
    g.gain.setValueAtTime(0.07, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(t);
    osc.stop(t + 0.09);
  } catch {
    // sessiz
  }
}

/** Adım — robot hareketi (yumuşak tıklama). */
export function playStep(): void {
  const c = audioCtx();
  if (!c) return;
  try {
    tone(c, 420, c.currentTime, 0.06, "sine", 0.045);
  } catch {
    // sessiz
  }
}

/** Program tamamlandı — kısa yükselen akor. */
export function playOpen(): void {
  const c = audioCtx();
  if (!c) return;
  try {
    const t = c.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      tone(c, freq, t + i * 0.08, 0.28, "sine", 0.06);
    });
  } catch {
    // sessiz
  }
}