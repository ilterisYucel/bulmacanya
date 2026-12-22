/**
 * ui-strings — oyun içi sahne metinleri (dil başına).
 *
 * Oyun modülleri apps/app i18n'ini import edemez; bu yüzden sahne/mesaj
 * metinleri shared'de tutulur ve `snapshot.language` ile seçilir.
 */
import type { Language } from "./language";

export interface EzberStrings {
  level: string;
  word: string;
  opens: string;
  score: string;
  time: string;
  lock: string;
  won: string;
  timeup: string;
  next: string;
  exit: string;
  restart: string;
  moves: string;
  fillFirst: string;
  wrongLock: string;
  letters: string;
  answers: string;
  hint: string;
  hintPeek: string;
  hintFlash: string;
  hintTime: string;
  peekArmed: string;
  noCoins: string;
  close: string;
  show: string;
  budgetFull: string;
  pickWord: string;
}

export const EZBER_STRINGS: Record<Language, EzberStrings> = {
  tr: {
    level: "Bölüm",
    word: "Kelime",
    opens: "Açma",
    score: "Skor",
    time: "Süre",
    lock: "Kilitle",
    won: "Bölüm tamam!",
    timeup: "Süre doldu",
    next: "Sonraki",
    exit: "Çıkış",
    restart: "Yeniden",
    moves: "hamle",
    fillFirst: "Tüm yuvaları doldur",
    wrongLock: "Yanlış · bir harf açıldı",
    letters: "Harf",
    answers: "Cevap",
    hint: "İpucu",
    hintPeek: "Gözetle",
    hintFlash: "Sis Kalktı",
    hintTime: "Süre Ekle",
    peekArmed: "Gözetlemek için kapalı bir yuvaya dokun",
    noCoins: "İpucu alınamadı — coin yetersiz olabilir.",
    close: "Kapat",
    show: "Göster",
    budgetFull: "Açma hakkı bitti",
    pickWord: "Doğru kelimeyi seç",
  },
  en: {
    level: "Level",
    word: "Word",
    opens: "Opens",
    score: "Score",
    time: "Time",
    lock: "Lock",
    won: "Level complete!",
    timeup: "Time is up",
    next: "Next",
    exit: "Exit",
    restart: "Restart",
    moves: "moves",
    fillFirst: "Fill all slots",
    wrongLock: "Wrong · a letter revealed",
    letters: "Letter",
    answers: "Answer",
    hint: "Hint",
    hintPeek: "Peek",
    hintFlash: "Clear Fog",
    hintTime: "Add Time",
    peekArmed: "Tap a closed tile to peek",
    noCoins: "Hint unavailable — you may not have enough coins.",
    close: "Close",
    show: "Show",
    budgetFull: "No opens left",
    pickWord: "Pick the word",
  },
  ru: {
    level: "Уровень",
    word: "Слово",
    opens: "Открытия",
    score: "Счёт",
    time: "Время",
    lock: "Зафиксировать",
    won: "Уровень пройден!",
    timeup: "Время вышло",
    next: "Далее",
    exit: "Выход",
    restart: "Заново",
    moves: "ходов",
    fillFirst: "Заполни все ячейки",
    wrongLock: "Неверно · буква открыта",
    letters: "Буква",
    answers: "Ответ",
    hint: "Подсказка",
    hintPeek: "Подглядеть",
    hintFlash: "Рассеять туман",
    hintTime: "Добавить время",
    peekArmed: "Нажми на закрытую клетку, чтобы подглядеть",
    noCoins: "Подсказка недоступна — возможно, не хватает монет.",
    close: "Закрыть",
    show: "Показать",
    budgetFull: "Открытия закончились",
    pickWord: "Выбери слово",
  },
};

export interface CilingirStrings {
  level: string;
  moves: string;
  score: string;
  time: string;
  hint: string;
  restart: string;
  exit: string;
  next: string;
  target: string;
  category: string;
  hintWord: string;
  lettersSuffix: string;
  hintHarf: string;
  hintKelime: string;
  close: string;
  won: string;
  timeup: string;
  gain: string;
  hintFail: string;
  small: string;
  categoryMismatch: string;
}

export const CILINGIR_STRINGS: Record<Language, CilingirStrings> = {
  tr: {
    level: "Bölüm", moves: "Hamle", score: "Skor", time: "Süre",
    hint: "İpucu", restart: "Yeniden", exit: "Çıkış", next: "Sonraki",
    target: "Hedef", category: "Kategori", hintWord: "İpucu kelime",
    lettersSuffix: "harf", hintHarf: "Harf Göster", hintKelime: "Kelime Göster",
    close: "Kapat", won: "Kilit açıldı!", timeup: "Süre doldu",
    gain: "Kazanç", hintFail: "İpucu alınamadı — coin yetersiz olabilir.",
    small: "Ekran çok küçük — daha büyük bir alan gerekli.",
    categoryMismatch: "geçerli ama kategori tutmadı.",
  },
  en: {
    level: "Level", moves: "Moves", score: "Score", time: "Time",
    hint: "Hint", restart: "Restart", exit: "Exit", next: "Next",
    target: "Target", category: "Category", hintWord: "Hint word",
    lettersSuffix: "letters", hintHarf: "Show letter", hintKelime: "Show word",
    close: "Close", won: "Unlocked!", timeup: "Time is up",
    gain: "Gain", hintFail: "Hint unavailable — not enough coins.",
    small: "Screen too small — more space needed.",
    categoryMismatch: "is valid but wrong category.",
  },
  ru: {
    level: "Уровень", moves: "Ходы", score: "Счёт", time: "Время",
    hint: "Подсказка", restart: "Заново", exit: "Выход", next: "Далее",
    target: "Цель", category: "Категория", hintWord: "Слово-подсказка",
    lettersSuffix: "букв", hintHarf: "Показать букву", hintKelime: "Показать слово",
    close: "Закрыть", won: "Открыто!", timeup: "Время вышло",
    gain: "Выигрыш", hintFail: "Подсказка недоступна — мало монет.",
    small: "Экран слишком мал — нужно больше места.",
    categoryMismatch: "подходит, но категория не та.",
  },
};
