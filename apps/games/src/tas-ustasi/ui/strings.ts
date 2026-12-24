/** Denktaş oyun içi Türkçe metinler (sahne) — hub metinleri app i18n'de. */
export const STR = {
  title: "Denktaş",
  score: "Puan",
  clicks: "Tık",
  target: "Hedef",
  current: "Şu an",
  result: "Sonuç",
  undo: "Geri Al",
  hint: "İpucu",
  hintName: "Yolu Göster",
  hintNameKirik: "Kırık İşareti Göster",
  hintNameAc: "Sıradaki Taşı Göster",
  restart: "Yeniden",
  exit: "Çıkış",
  next: "Sonraki",
  stars: "Yıldız",
  hungry: "Aç Taş",
  hunger: "Açlık",
  stage: "Aşama",
  feedHint: "Komşu taşları yiyerek hedefe tam ulaş · tuzak taş sayıyı azaltır",
  mazeHint: "Bir sayıyla başla; komşu işaret ve sayılarla hedefe ulaş",
  kirikHint: "Kırık işaretleri çevir: tüm satır ve sütunlar hedefine eşitlensin",
  deadEndUndo: "Çıkmaz yol — Geri Al ile düzelt",
  deadEndRestart: "Çıkmaz yol — Yeniden dene",
  gameOverClicks: "Tıklama bitti!",
  gameOverHunger: "Aç taş aç kaldı!",
  victoryZincir: "Hedefe ulaştın!",
  victoryKirik: "Tüm hedefler tuttu!",
  victoryAc: "Aç taş doydu!",
  skip: "Geç",
  tutorialTitle: "Nasıl Oynanır?",
  stoneLabel: (value: number) => `${value} taşı`,
  hungryLabel: (value: number) => `Aç taş ${value}`,
  trapLabel: (value: number) => `Tuzak taş ${value}`,
  cellLabel: (value: number, row: number, col: number) =>
    `${value} taşı, satır ${row + 1}, sütun ${col + 1}`,
  mazeOpLabel: (op: "add" | "sub", row: number, col: number) =>
    `${op === "add" ? "Artı" : "Eksi"} işareti, satır ${row + 1}, sütun ${col + 1}`,
  rowTargetLabel: (row: number, value: number) =>
    `${row + 1}. satır hedefi: ${value}`,
  colTargetLabel: (col: number, value: number) =>
    `${col + 1}. sütun hedefi: ${value}`,
  armLabel: (value: number, op: "add" | "sub") =>
    `${value} taşı, merkeze ${op === "add" ? "artı" : "eksi"} ile katla`,
  groupLabel: (text: string) => text,
} as const;

/** Moda özel 2 adımlık mini dersler (K21.3/K25). */
export const TUTORIAL: Record<
  "zincir" | "kirik-tas" | "ac-tas",
  { title: string; steps: readonly string[] }
> = {
  zincir: {
    title: "İşlem Zinciri",
    steps: [
      "Üstteki hedef sayıya ulaşmak için bir sayıya dokunarak başla.",
      "Komşu işarete, sonra komşu sayıya dokun; hedefe ulaşınca durursun. Geçtiğin hücreyi tekrar kullanamazsın.",
    ],
  },
  "kirik-tas": {
    title: "Kırık Taş",
    steps: [
      "Satır ve sütunların ucundaki hedef sayılara bak; bazı işaretler kırık: + olması gereken − ya da tersi.",
      "İşarete dokunarak çevir (1 tık); bir işaret hem satırını hem sütununu etkiler. Tüm hedefler yeşil olunca kazanırsın.",
    ],
  },
  "ac-tas": {
    title: "Aç Taş",
    steps: [
      "Aç taş yalnız komşu taşları yiyebilir; yediği taşın yerine geçer, geride kalan hücreye yeni taş gelir.",
      "Her aşama hedefine tam eşit ulaşmalısın. Tuzak taşlar sayıyı eksiltir ve açlığını %25 azaltır; geri al da açlığını azaltır.",
    ],
  },
};
