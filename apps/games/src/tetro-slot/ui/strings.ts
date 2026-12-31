/** TetroSlot oyun içi Türkçe metinler (sahne) — hub metinleri app i18n'de. */
import type { TetroMode } from "../model/types";

export const STR = {
  title: "TetroSlot",
  score: "Puan",
  moves: "Hamle",
  level: "Bölüm",
  stars: "Yıldız",
  hint: "İpucu",
  hintName: "Parçayı Göster",
  restart: "Yeniden",
  exit: "Çıkış",
  next: "Sonraki",
  skip: "Geç",
  tutorialTitle: "Nasıl Oynanır?",
  victory: "Silüet tamamlandı!",
  confirm: "Onayla",
  place: "Yerleştir",
  /** Yanlış onay Mastermind ışığı (K19). */
  wrongMatch: (n: number) => `${n}/4 kol doğru`,
  wrongConfirm: "Tam eşleşme değil — parçaları kontrol et",
  /** Doom uyarı şeridi (K20). */
  doomed: "Çözülemez kaldı — parça hiçbir çözümü kapatmıyor",
  doomedRestart: "Yeniden Başla",
  reelLabel: (reel: number) => `${reel + 1}. kol`,
  spinUp: (reel: number) => `${reel + 1}. kol adayı yukarı`,
  spinDown: (reel: number) => `${reel + 1}. kol adayı aşağı`,
  siluetHint:
    "Yeşil silüeti kafında dört parçaya ayır; kolları doğru varyantlara getir ve Onayla'ya bas",
  sayimHint:
    "Satır/sütun toplamlarına uyan silüeti kafında kolları doğru varyantlara getir ve Onayla'ya bas",
  siraHint:
    "Kollar sırayla kullanılır (1→4); Yerleştir parçayı soldan sağa, yukarıdan aşağıya otomatik yerleştirir",
} as const;

function modeHint(mode: TetroMode): string {
  if (mode === "sayim") return STR.sayimHint;
  if (mode === "sira") return STR.siraHint;
  return STR.siluetHint;
}

export { modeHint };

/** Moda özel 2 adımlık mini dersler. */
export const TUTORIAL: Record<TetroMode, { title: string; steps: readonly string[] }> = {
  siluet: {
    title: "Silüet",
    steps: [
      "Sağdaki dört makara her koldan bir parça adayı taşır; oyuncu parçayı döndürmez, kol döner.",
      "Silüeti kafında dört parçaya ayır; kolları doğru varyantlara getir ve Onayla'ya bas — parçalar tek tek yerleşir.",
    ],
  },
  sayim: {
    title: "Sayım",
    steps: [
      "Silüet gizli; kenarlardaki satır/sütun toplamları hedefin büyüklüğünü söyler. Mavi işaretli 4 kare ise her makaranın parçasından önceden görünür — parça↔kare eşleşmesini buradan kur.",
      "Toplamlara uyan silüeti kafında dört parçaya ayır; kolları doğru varyantlara getir ve Onayla'ya bas — parçalar tek tek yerleşir.",
    ],
  },
  sira: {
    title: "Sıra",
    steps: [
      "Kollar sırayla kullanılır: Yerleştir, sıradaki parçayı tahtadaki en uygun kutuya otomatik yerleştirir.",
      "Parça kalanları kilitlerse uyarı çıkar — Yeniden Başla aynı silüeti baştan verir; dört parça silüeti tamamlayınca bölüm geçer.",
    ],
  },
};