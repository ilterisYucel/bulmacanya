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
  undo: "Geri Al",
  exit: "Çıkış",
  next: "Sonraki",
  skip: "Geç",
  tutorialTitle: "Nasıl Oynanır?",
  victory: "Silüet tamamlandı!",
  confirm: "Onayla",
  wrongConfirm: "Tam eşleşme değil — parçaları kontrol et",
  confirmDisabled: "Dört parça yerleşince Onayla etkinleşir",
  reelLabel: (reel: number) => `${reel + 1}. kol`,
  spinUp: (reel: number) => `${reel + 1}. kol adayı yukarı`,
  spinDown: (reel: number) => `${reel + 1}. kol adayı aşağı`,
  siluetHint: "Yeşil silüeti parçalarla doldur; dört parça yerleşince Onayla'ya bas",
  sayimHint: "Satır/sütun toplamlarına uyan silüeti doldur; Onayla'ya bas",
  siraHint: "Kollar sırayla kullanılır (1→4); her parçayı yerleştir, Onayla'ya bas",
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
      "Parçayı tahtaya bırak, silüeti tam doldur; dört parça yerleşince Onayla'ya bas.",
    ],
  },
  sayim: {
    title: "Sayım",
    steps: [
      "Silüet gizli; kenarlardaki satır/sütun toplamları hedefin büyüklüğünü söyler.",
      "Toplamları tutarak parçaları yerleştir; dört parça yerleşince Onayla'ya bas.",
    ],
  },
  sira: {
    title: "Sıra",
    steps: [
      "Kollar sırayla kullanılır: 1. kol parçasını yerleştir, sonra 2. kol açılır.",
      "Geri al son kolun parçasını kaldırır; dört parça yerleşince Onayla'ya bas.",
    ],
  },
};