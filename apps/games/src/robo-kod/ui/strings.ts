/**
 * strings — RoboKod oyun içi Türkçe metinler (sahne) — hub metinleri app i18n'de.
 * Modüller arası desen: tetro-slot/ui/strings.ts.
 */
import type { RoboMode } from "../model/types";

export const STR = {
  title: "RoboKod",
  level: "Bölüm",
  par: "Par",
  stars: "Yıldız",
  budget: "Bütçe",
  collected: "Çip",
  run: "Çalıştır",
  stop: "Durdur",
  restart: "Yeniden",
  exit: "Çıkış",
  hint: "İpucu",
  hintName: "Adım Göster",
  next: "Sonraki",
  skip: "Geç",
  tutorialTitle: "Nasıl Oynanır?",
  victory: "Program tamamlandı!",
  program: "Program",
  palette: "Karolar",
  move: "İLERİ",
  back: "GERİ",
  turnL: "SOL",
  turnR: "SAĞ",
  repeat: "TEKRAR",
  when: "KOŞUL",
  repeatCount: (n: number) => `${n}×`,
  sensor: {
    path: "YOL VAR",
    wall: "DUVAR VAR",
    chip: "ÖNÜNDE HEDEF",
  },
  parOver: "Par aşıldı",
  emptyProgram: "Program boş — paletten karo ekle",
  modeHint: "Robotu tüm çipleri toplayıp bayrağa götür",
  moveHint: "İLERİ/GERİ: baktığın yön ±1 — duvar/kenar varsa durur",
  turnHint: "SOL/SAĞ: yerinde 90° döner — her zaman başarır",
  repeatHint: "TEKRAR(n): gövdeyi n tur çalıştır",
  whenHint: "KOŞUL: sensör doğruysa gövde çalışır, değilse atlanır",
} as const;

export function modeHint(mode: RoboMode): string {
  if (mode === "sensor") return STR.modeHint;
  if (mode === "usta") return STR.modeHint;
  return STR.modeHint;
}

/** Moda özel 3 adımlık mini dersler. */
export const TUTORIAL: Record<RoboMode, { title: string; steps: readonly string[] }> = {
  patika: {
    title: "Patika",
    steps: [
      "Robot başlangıç konumunda; tüm çipleri toplayıp (varsa) bayrağa ulaş. Her seviyede karolarla program yaz: İLERİ/GERİ adım, SOL/SAĞ dönüş.",
      "Karoları paletten program rayına ekle; TEKRAR(n) bloğu gövdeyi n tur çalıştırır. Ray'daki karo dokunarak silinir.",
      "ÇALIŞTUR ile programı yürüt; par (optimal karo sayısı) kadar karoyla 3★ al. Çipler + bayrak = zafer.",
    ],
  },
  sensor: {
    title: "Sensör",
    steps: [
      "Sensör modunda KOŞUL karosu açılır: YOL VAR / DUVAR VAR / ÖNÜNDE HEDEF sensörleri robotun önünü okur.",
      "KOŞUL bloğu: sensör doğruysa gövde çalışır, değilse atlanır. Döngü deseni: TEKRAR içinde KOŞUL (duvara kadar git).",
      "Çipleri topla, bayrağa var — bütçe par+2. İpucu (2 coin) optimal adımın ilk farkını gösterir.",
    ],
  },
  usta: {
    title: "Usta",
    steps: [
      "Usta: en geniş komut seti (TEKRAR + KOŞUL) ve en dar bütçe (par+1). Duvarlar rotayı keser — planla.",
      "Robotu tüm çiplere götür, sonra bayrağa: bayrak SON duruştur (A3) — çipler bitmeden bayrağa varış geçersiz.",
      "Her kademe 3 seviye el yapımı + tohumlu generator. İpucu yalnız seviye başına 1 — par hesabını iyi yap.",
    ],
  },
};