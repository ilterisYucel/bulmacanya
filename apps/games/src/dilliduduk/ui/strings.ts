/** DilliDüdük oyun içi Türkçe metinler (sahne) — hub metinleri app i18n'de. */
import type { Language } from "@bulmacanya/shared";
import type { DilliMode } from "../model/types";

export const STR = {
  title: "DilliDüdük",
  score: "Puan",
  moves: "Hamle",
  level: "Bölüm",
  stars: "Yıldız",
  hint: "İpucu",
  hintName: "Eşini Göster",
  restart: "Yeniden",
  exit: "Çıkış",
  next: "Sonraki",
  skip: "Geç",
  tutorialTitle: "Nasıl Oynanır?",
  victory: "Kasa açıldı!",
  clueWordLabel: "Bul",
  clueGlossLabel: "Anlam",
  clueAudioLabel: "Dinle ve bul",
  replay: "Tekrar dinle",
  listenWord: "Kelimeyi dinle",
  meaning: "Anlam",
  close: "Kapat",
  confirm: "Kilidi aç (onayla)",
  wrongConfirm: "Tam eşleşme değil — çarkları kontrol et",
  kasaHint: "Çarkları hizala, kelimeyi dinle, mandala bas",
  dinleHint: "Duyduğun kelimeyi bul, hizala, mandala bas",
  anlamHint: "Anlama uyan kelimeyi hizala, mandala bas",
  /** K17: slot dil seçimi + kaynak dil + boş/kaynak slot. */
  empty: "Boş",
  emptySlot: "Boş slot",
  source: "Kaynak",
  sourceSlot: (lang: string) => `Kaynak dil yuvası — ${lang}`,
  sourceLangLabel: "Kaynak dil",
  slotLang: (slot: number) => `${slot + 1}. slot dili`,
  spinUp: (lang: string) => `${lang} çarkını yukarı çevir`,
  spinDown: (lang: string) => `${lang} çarkını aşağı çevir`,
  wordAudio: (word: string, lang: string) => `${word} — ${lang} telaffuzu`,
  wordMeaning: (word: string) => `${word} anlamı`,
  reelLabel: (lang: string) => `${lang} çarkı`,
} as const;

export const LANG_LABEL: Record<Language, string> = {
  tr: "Türkçe",
  en: "English",
  ru: "Русский",
};

/** Moda özel 2 adımlık mini dersler (K11). */
export const TUTORIAL: Record<DilliMode, { title: string; steps: readonly string[] }> = {
  kasa: {
    title: "Kasa Kilidi",
    steps: [
      "Üstteki kelimenin diğer dillerdeki karşılığını bul; her çark bir dili taşır.",
      "Çarkı sürükleyerek döndür, aynı kelimeyi hizala; megafonla telaffuzu dinle, mandala basıp kasayı aç.",
    ],
  },
  dinle: {
    title: "Düdük Dinle",
    steps: [
      "Hedef kelime yalnız sesle verilir: büyük megafona dokunup tekrar dinleyebilirsin.",
      "Duyduğun kelimeyi diğer dil çarklarında bulup hizala; mandala basıp kasayı aç.",
    ],
  },
  anlam: {
    title: "Anlam Avı",
    steps: [
      "Üstte kelimenin anlamı yazar; üç çark da döner, hiçbiri sabit değil.",
      "Anlama uyan kavramı çarklarda hizala; mandala basıp kasayı aç.",
    ],
  },
};
