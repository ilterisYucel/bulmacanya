/** DenklemKurdu oyun içi Türkçe metinler (sahne) — hub metinleri app i18n'de. */
export const STR = {
  title: "DenklemKurdu",
  score: "Puan",
  clicks: "Tık",
  target: "Hedef",
  current: "Şu an",
  letters: "Harf",
  rights: "Hak",
  undo: "Geri Al",
  hint: "İpucu",
  hintNameKelime: "Doğruyu Göster",
  hintNameSerisi: "İşareti Göster",
  restart: "Yeniden",
  exit: "Çıkış",
  next: "Sonraki",
  stars: "Yıldız",
  kelimeHint: "Denklemin sonucunu bul; doğru sayı harfi açar",
  serisiHint: "İşaretlere dokun (+ → − → × → ÷): sonuç hedefe eşitlensin",
  gunlukHint: "İşaretlere dokun: denklemi hedefe eşitle",
  divSkipped: "÷ yalnız tam bölünürse seçilir — atlandı",
  deadEndUndo: "Çıkmaz yol — Geri Al ile düzelt",
  deadEndRestart: "Çıkmaz yol — Yeniden dene",
  gameOverClicks: "Tıklama bitti!",
  gameOverRights: "Hakkın bitti!",
  victoryKelime: "Kelimeyi avladın!",
  victorySerisi: "Merdiven tamam!",
  victoryGunluk: "Günlük denklem çözüldü!",
  skip: "Geç",
  tutorialTitle: "Nasıl Oynanır?",
  slotLabel: (hour: number) => `${String(hour).padStart(2, "0")}:00`,
  optionLabel: (value: number) => `${value} cevabı`,
  letterOpenLabel: (letter: string, index: number) =>
    `${index + 1}. harf açık: ${letter}`,
  letterHiddenLabel: (index: number) => `${index + 1}. harf gizli`,
  opLabel: (index: number, op: "+" | "-" | "*" | "/") =>
    `${index + 1}. işaret: ${op === "+" ? "artı" : op === "-" ? "eksi" : op === "*" ? "çarpı" : "bölü"} — değiştir`,
} as const;

/** Moda özel 2 adımlık mini dersler. */
export const TUTORIAL: Record<
  "kelime-avi" | "islem-serisi" | "gunluk",
  { title: string; steps: readonly string[] }
> = {
  "kelime-avi": {
    title: "Kelime Avı",
    steps: [
      "Gizli kelimenin her harfi bir denklemle kilitli: denklemin sonucu harfin kodudur (A=1, B=2…).",
      "Denklemi matematik önceliğiyle çöz (önce × ÷, sonra + −). Doğru sayıya dokun, harf açılsın; 3 yanlışta oyun biter.",
    ],
  },
  "islem-serisi": {
    title: "İşlem Serisi",
    steps: [
      "Her denklemin sonucu sonrakinin girdisidir; son satır hedefi tutmalı.",
      "İşarete dokunarak ilerlet (+ → − → × → ÷); ÷ yalnız tam bölünürse seçilir. Her dokunuş 1 tık; çıkmazda ipucu ya da geri al.",
    ],
  },
  gunluk: {
    title: "Günlük Denklem",
    steps: [
      "Günün her saati yeni bir denklem: tek ifadeyi hedefe eşitle (önce × ÷, sonra + −; parantez varsa önce parantez).",
      "İşarete dokunarak ilerlet (+ → − → × → ÷); bölme tam olmalı. Her gün için ilk çözümde coin kazanırsın.",
    ],
  },
};
