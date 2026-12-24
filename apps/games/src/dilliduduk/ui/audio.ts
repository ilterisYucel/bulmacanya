/**
 * audio — DilliDüdük telaffuz oynatıcı (bundle MP3, offline).
 * URL haritası `audioManifest.ts` (build-time araç üretir).
 */
import { audioUrl } from "./audioManifest";

let current: HTMLAudioElement | null = null;

export function audioSrc(key: string): string | null {
  return audioUrl(key);
}

/** Anahtardaki `${lang}/${id}` MP3'ünü çalar; başarılıysa true. */
export function playAudio(key: string): boolean {
  if (typeof Audio === "undefined") return false;
  const url = audioUrl(key);
  if (!url) return false;
  try {
    current?.pause();
    const el = new Audio(url);
    current = el;
    void el.play().catch(() => {});
    return true;
  } catch {
    return false;
  }
}
