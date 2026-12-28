/**
 * sfx — TetroSlot minik WebAudio sesleri (asset yok, tam offline).
 * Kol adımında kısa "tik", parça yerleşiminde tıngı, zaferde açılış akoru.
 * Tarayıcı otoplay politikası nedeniyle ilk kullanıcı etkileşiminden sonra
 * çalar; hata sessizce yutulur.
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

/** Kol bir adım döndü — kısa mekanik tik. */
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

/** Parça tahtaya yerleşti — kısa tıngı. */
export function playPlace(): void {
  const c = audioCtx();
  if (!c) return;
  try {
    const t = c.currentTime;
    tone(c, 880, t, 0.06, "square", 0.03);
    tone(c, 1320, t + 0.03, 0.08, "sine", 0.04);
  } catch {
    // sessiz
  }
}

/** Kasa/silüet tamamlandı — kısa yükselen akor. */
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

/** Yanlış mandal onayı — kısa alçak buzz. */
export function playWrong(): void {
  const c = audioCtx();
  if (!c) return;
  try {
    const t = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(180, t);
    osc.frequency.exponentialRampToValueAtTime(110, t + 0.16);
    g.gain.setValueAtTime(0.06, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(t);
    osc.stop(t + 0.22);
  } catch {
    // sessiz
  }
}