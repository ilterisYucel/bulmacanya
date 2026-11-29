/**
 * tr-words — Türkçe kelime verisi (PAYLAŞILAN, saf).
 *
 * Kelime oyunları (HarfGüder, Çilingir) aynı küratörlü listeyi kullanır.
 * Veri şekli sabittir; genişletme içerik görevidir (tier + kategori korunur).
 *
 * Kısıt: tüm kelimeler 3–8 harf, TR_ALPHABET karakter seti (29 harf).
 */

export type WordTier = "kolay" | "orta" | "zor" | "uzman";

export const TR_ALPHABET = [
  "A", "B", "C", "Ç", "D", "E", "F", "G", "Ğ", "H",
  "I", "İ", "J", "K", "L", "M", "N", "O", "Ö", "P",
  "R", "S", "Ş", "T", "U", "Ü", "V", "Y", "Z",
] as const;

export interface WordEntry {
  word: string;
  tier: WordTier;
  category?: string;
}

/** Başlangıç kürasyon seti (shortcut: içerik görevi büyütür, şekil değişmez). */
export const WORD_LIST: readonly WordEntry[] = [
  // kolay (3-4 harf)
  { word: "KEDİ", tier: "kolay", category: "hayvan" },
  { word: "KUŞ", tier: "kolay", category: "hayvan" },
  { word: "ARI", tier: "kolay", category: "hayvan" },
  { word: "İNEK", tier: "kolay", category: "hayvan" },
  { word: "FOK", tier: "kolay", category: "hayvan" },
  { word: "ELMA", tier: "kolay", category: "meyve" },
  { word: "ÜZÜM", tier: "kolay", category: "meyve" },
  { word: "NAR", tier: "kolay", category: "meyve" },
  { word: "MUZ", tier: "kolay", category: "meyve" },
  { word: "KİVİ", tier: "kolay", category: "meyve" },
  { word: "KAPI", tier: "kolay", category: "eşya" },
  { word: "MASA", tier: "kolay", category: "eşya" },
  { word: "SAAT", tier: "kolay", category: "eşya" },
  { word: "ÇATI", tier: "kolay", category: "eşya" },
  { word: "AYNA", tier: "kolay", category: "eşya" },
  { word: "DAĞ", tier: "kolay", category: "doğa" },
  { word: "GÖL", tier: "kolay", category: "doğa" },
  { word: "KUM", tier: "kolay", category: "doğa" },
  { word: "BUZ", tier: "kolay", category: "doğa" },
  { word: "MOR", tier: "kolay", category: "renk" },
  { word: "SARI", tier: "kolay", category: "renk" },
  // orta (4-5 harf)
  { word: "KÖPEK", tier: "orta", category: "hayvan" },
  { word: "ASLAN", tier: "orta", category: "hayvan" },
  { word: "BALIK", tier: "orta", category: "hayvan" },
  { word: "ÖRDEK", tier: "orta", category: "hayvan" },
  { word: "MARTI", tier: "orta", category: "hayvan" },
  { word: "GEYİK", tier: "orta", category: "hayvan" },
  { word: "ARMUT", tier: "orta", category: "meyve" },
  { word: "İNCİR", tier: "orta", category: "meyve" },
  { word: "HURMA", tier: "orta", category: "meyve" },
  { word: "KALEM", tier: "orta", category: "eşya" },
  { word: "FIRIN", tier: "orta", category: "eşya" },
  { word: "KİTAP", tier: "orta", category: "eşya" },
  { word: "DENİZ", tier: "orta", category: "doğa" },
  { word: "ÇİÇEK", tier: "orta", category: "doğa" },
  { word: "BEYAZ", tier: "orta", category: "renk" },
  { word: "SİYAH", tier: "orta", category: "renk" },
  { word: "YEŞİL", tier: "orta", category: "renk" },
  // zor (5-8 harf)
  { word: "ŞAHİN", tier: "zor", category: "hayvan" },
  { word: "KARTAL", tier: "zor", category: "hayvan" },
  { word: "LEYLEK", tier: "zor", category: "hayvan" },
  { word: "KAPLAN", tier: "zor", category: "hayvan" },
  { word: "ZÜRAFA", tier: "zor", category: "hayvan" },
  { word: "TAVŞAN", tier: "zor", category: "hayvan" },
  { word: "ŞEFTALİ", tier: "zor", category: "meyve" },
  { word: "KİRAZ", tier: "zor", category: "meyve" },
  { word: "PORTAKAL", tier: "zor", category: "meyve" },
  { word: "KARPUZ", tier: "zor", category: "meyve" },
  { word: "KAYISI", tier: "zor", category: "meyve" },
  { word: "UÇURTMA", tier: "zor", category: "eşya" },
  { word: "ANAHTAR", tier: "zor", category: "eşya" },
  { word: "BİSİKLET", tier: "zor", category: "eşya" },
  { word: "BARDAK", tier: "zor", category: "eşya" },
  { word: "SÜRAHİ", tier: "zor", category: "eşya" },
  { word: "KİBRİT", tier: "zor", category: "eşya" },
  { word: "YASTIK", tier: "zor", category: "eşya" },
  { word: "YORGAN", tier: "zor", category: "eşya" },
  { word: "ŞİMŞEK", tier: "zor", category: "doğa" },
  { word: "YILDIRIM", tier: "zor", category: "doğa" },
  { word: "ŞELALE", tier: "zor", category: "doğa" },
  { word: "VOLKAN", tier: "zor", category: "doğa" },
  { word: "MÜREKKEP", tier: "zor", category: "eşya" },
];
