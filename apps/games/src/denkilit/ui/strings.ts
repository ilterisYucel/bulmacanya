/** Denkilit oyun içi Türkçe metinler (sahne) — hub metinleri app i18n'de. */
import type { DenkMode } from "../model/types";

export const STR = {
  title: "Denkilit",
  score: "Skor",
  moves: "Hamle",
  level: "Bölüm",
  remaining: "Kalan",
  target: "Hedef",
  hint: "İpucu",
  hintName: "Halka Göster",
  restart: "Yeniden",
  exit: "Çıkış",
  next: "Sonraki",
  skip: "Geç",
  tutorialTitle: "Nasıl Oynanır?",
  victory: "Kadran açıldı!",
  tooSmall: "Ekran çok küçük — daha büyük bir alan gerekli.",
  denklemHint: "Kadranları döndür, işarete dokun: ifade hedefi tutsun",
  carkHint: "Sayı ve işaret halkalarını döndür: ifade hedefi tutsun",
  isinHint: "Işınların hepsi hedefine ulaşsın: + toplar, − çıkarır",
  ringLabel: (ring: number) => `${ring + 1}. halka`,
  opLabel: (index: number, symbol: string, editable: boolean) =>
    `${index + 1}. işaret: ${symbol === "-" ? "eksi" : "artı"}${editable ? " — değiştir" : ""}`,
  reverseLabel: "Ters yön",
  forwardLabel: "Saat yönü",
  winLine: (moves: number, gain: number) => `${moves} hamle · Kazanç +${gain}`,
} as const;

/** Moda özel 2 adımlı mini dersler (SPEC FR-4.2 + K28). */
export const TUTORIAL: Record<DenkMode, { title: string; steps: readonly string[] }> = {
  denklem: {
    title: "Denklem Kadranı",
    steps: [
      "Kadranı sürükleyerek ya da halkasına dokunarak döndür; üstteki ifade bir denklem gösterir.",
      "İfade hedefi tutana dek kadranları çevir; işaret butonuna dokunarak + ↔ − yapabilirsin (Kolay'da sabit +).",
    ],
  },
  cark: {
    title: "Çark Denklemi",
    steps: [
      "Sayı ve işaret halkaları dönüşümlüdür; üstteki pencere ikisini birlikte okur.",
      "Sayı ve işaret halkalarını döndürüp tek yönde +/− kombinasyonuyla ifadeyi hedefe eşitle.",
    ],
  },
  isin: {
    title: "İşaret Işınları",
    steps: [
      "Her ışın bir işlemdir: artı işareti toplar, eksi işareti çıkarır; kadranlar ortaktır.",
      "Kadranları çevirip tüm ışınların hedefini aynı anda tut.",
    ],
  },
};
