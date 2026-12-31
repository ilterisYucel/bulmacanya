/**
 * Icon seti (UI-TOKENS-SPEC K4/FR-3.1): 11 orijinal, el çizimi ikon.
 * Hazır ikon seti KULLANILMAZ — path'ler bu proje için çizilmiştir.
 *
 * Her ikon 24×24 viewBox'ında render edilir. `fill` dolu gövdeyi, `stroke`
 * ince hatları (balon ipi, tırmanıcı uzuvları, X) temsil eder; ikisi de
 * currentColor kullanır (render: apps/app/src/shared/ui/atoms/Icon.tsx).
 */
export interface IconShape {
  /** Dolu gövde path'i. */
  fill?: string;
  /** İnce hat path'i (2px stroke, yuvarlak uç). */
  stroke?: string;
}

export const icons = {
  tetromino: {
    // T-piece tetromino: üstte 3 blok, ortada altına 1 blok.
    fill: "M3 3h18v6h-6v6H9V9H3V3Z",
  },
  balloon: {
    // Balon gövdesi + düğüm; ip stroke.
    fill: "M12 2.5c-3.6 0-6.5 2.9-6.5 6.5 0 2.7 1.6 5 4 6l-.5 1.5h6l-.5-1.5c2.4-1 4-3.3 4-6 0-3.6-2.9-6.5-6.5-6.5Z",
    stroke: "M12 16.5c0 2-1.5 2.8-1.5 5",
  },
  climber: {
    // Duvara tırmanan figür: kafa dolu, gövde/uzuvlar stroke.
    fill: "M14 2.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z",
    stroke:
      "M5 3v18M14 6.5v5M14 8 6.5 6M14 8.5 17.5 7M14 11.5 11.5 15 10 19M14 11.5 16.5 15l1.5 4",
  },
  puzzle: {
    // Üstte çıkıntılı, sağ içinde delikli yapboz parçası.
    fill: "M4 10h5a3 3 0 1 1 6 0h5v10H4V10ZM17 12.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z",
  },
  timer: {
    // Kronometre: üst düğme dolu, gövde/ibre stroke.
    fill: "M9.5 2h5v2h-5z",
    stroke: "M12 6a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM12 13V9M12 13l3 2M12 4v2",
  },
  calendar: {
    // Takvim: üst şerit dolu, gövde + halkalar stroke.
    fill: "M4 6h16v4H4z",
    stroke:
      "M6 6h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2ZM8 3v4M16 3v4",
  },
  lock: {
    // Kilit: gövde dolu + anahtar deliği, kanca stroke.
    fill: "M6 10h12v10H6V10ZM12 12.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3ZM11.3 15h1.4v2.5h-1.4z",
    stroke: "M9 10V7a3 3 0 0 1 6 0v3",
  },
  check: {
    // Onay işareti.
    stroke: "M5 12.5 10 17.5 19 7",
  },
  settings: {
    // Dişli: merkez dolu, çember + 8 diş stroke.
    fill: "M12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z",
    stroke:
      "M12 5.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM18.5 12h3M16.6 16.6l2.1 2.1M12 18.5v3M7.4 16.6l-2.1 2.1M5.5 12h-3M7.4 7.4 5.3 5.3M12 5.5v-3M16.6 7.4l2.1-2.1",
  },
  close: {
    // X.
    stroke: "M6 6l12 12M18 6 6 18",
  },
  hint: {
    // Ampul: gövde dolu, taban stroke.
    fill: "M12 3a6 6 0 0 0-3.5 10.9c.6.4 1 1 1.1 1.7l.1.9h4.6l.1-.9c.1-.7.5-1.3 1.1-1.7A6 6 0 0 0 12 3Z",
    stroke: "M9.5 19h5M10 21.5h4",
  },
  coin: {
    // Bozuk para: dış halka + iç disk (evenodd ile iç boşluk halkası).
    fill: "M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19Zm0 2.2a7.3 7.3 0 1 1 0 14.6 7.3 7.3 0 0 1 0-14.6Zm0 2.8a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9Z",
  },
  "sound-on": {
    // Hoparlör dolu + ses dalgaları stroke.
    fill: "M4 9h4l5-4v14l-5-4H4V9Z",
    stroke: "M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12",
  },
  "sound-off": {
    // Hoparlör dolu + üstü çizili (X) stroke.
    fill: "M4 9h4l5-4v14l-5-4H4V9Z",
    stroke: "M16 9.5l5 5M21 9.5l-5 5",
  },
  person: {
    // Profil: kafa + omuz silueti.
    fill: "M12 4.8a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4ZM12 13c-4.4 0-8 2.4-8 5.4V20h16v-1.6c0-3-3.6-5.4-8-5.4Z",
  },
  back: {
    // Sola ok (Geri).
    stroke: "M19 12H5M11 6l-6 6 6 6",
  },
  undo: {
    // sola kıvrılan ok (Geri Al — TetroSlot undo aksiyonu).
    stroke: "M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11",
  },
  refresh: {
    // Dairesel ok (Yeniden).
    stroke: "M20 12a8 8 0 1 1-2.3-5.6M20 3v5h-5",
  },
  play: {
    // Oynat üçgeni (RoboKod Çalıştır).
    fill: "M8 5.2v13.6L19 12 8 5.2Z",
  },
  star: {
    // Yıldız (skor/puan).
    fill: "M12 3.2l2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8L12 3.2Z",
  },
  heart: {
    // Kalp (hak/can).
    fill: "M12 20c-4.4-2.9-8-5.6-8-9.1 0-2.6 1.9-4.4 4.2-4.4 1.6 0 3 .8 3.8 2.2.8-1.4 2.2-2.2 3.8-2.2 2.3 0 4.2 1.8 4.2 4.4 0 3.5-3.6 6.2-8 9.1Z",
  },
  flag: {
    // Bayrak (bölüm/kat).
    stroke: "M6 3v18M6 4h11l-2.5 3.5L17 11H6",
  },
  rope: {
    // İp (tırmanma ipi).
    stroke: "M12 21c-4 0-6-2.5-6-5V8c0-2.5 2-5 6-5",
  },
  fish: {
    // Balık (Casual tema).
    fill: "M21 12c-2.5-3.5-6-5-9.5-5C7.5 7 4.5 9 3 12c1.5 3 4.5 5 8.5 5 3.5 0 7-1.5 9.5-5ZM3 12l-2-3.5v7L3 12ZM15.5 10.2a1 1 0 1 1 0 2 1 1 0 0 1 0-2Z",
  },
  bolt: {
    // Şimşek (Neon tema).
    fill: "M13 2 4 14h6l-1 8 9-12h-6l1-8Z",
  },
  brain: {
    // Beyin (Zeka skill'i): iki yarıküre dış hattı + kıvrımlar.
    stroke:
      "M12 5.5a3 3 0 0 0-5.4 1.2A3.1 3.1 0 0 0 4 9.8a3 3 0 0 0 1.9 2.8A3 3 0 0 0 9 17a3 3 0 0 0 3-1.8V5.5ZM12 5.5a3 3 0 0 1 5.4 1.2A3.1 3.1 0 0 1 20 9.8a3 3 0 0 1-1.9 2.8A3 3 0 0 1 15 17a3 3 0 0 1-3-1.8M9 9.5c1 .2 1.7.9 2 1.8M15 9.5c-1 .2-1.7.9-2 1.8M8.5 13.8c.9 0 1.6-.4 2-1.1M15.5 13.8c-.9 0-1.6-.4-2-1.1",
  },
  eye: {
    // Göz (Dikkat skill'i): badem dış hat + dolu göz bebeği.
    fill: "M12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z",
    stroke: "M2.5 12c2.3-4 5.6-6 9.5-6s7.2 2 9.5 6c-2.3 4-5.6 6-9.5 6s-7.2-2-9.5-6Z",
  },
  cards: {
    // Kart destesi (Hafıza skill'i): üst üste iki kart.
    stroke:
      "M7 8h11a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2ZM5 8V6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v2M9 12h6M9 15.5h4",
  },
  calculator: {
    // Hesap makinesi (Hesaplama skill'i): gövde + ekran + tuşlar.
    fill: "M7 6.5h10v3.5H7zM7.5 13.2a1 1 0 1 0 0 2 1 1 0 0 0 0-2ZM12 13.2a1 1 0 1 0 0 2 1 1 0 0 0 0-2ZM16.5 13.2a1 1 0 1 0 0 2 1 1 0 0 0 0-2ZM7.5 16.8a1 1 0 1 0 0 2 1 1 0 0 0 0-2ZM12 16.8a1 1 0 1 0 0 2 1 1 0 0 0 0-2ZM16.5 16.8a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z",
    stroke: "M6 3h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z",
  },
  book: {
    // Açık kitap (Kelime skill'i): iki sayfa + satır çizgileri.
    stroke:
      "M12 6.5C10 5 7.5 4.5 4 5v13c3.5-.5 6 0 8 1.5M12 6.5c2-1.5 4.5-2 8-1.5v13c-3.5-.5-6 0-8 1.5M12 6.5v13M7 9.5c1.3-.1 2.4 0 3.3.3M7 12.8c1.3-.1 2.4 0 3.3.3M16.7 9.5c-1.3-.1-2.4 0-3.3.3M16.7 12.8c-1.3-.1-2.4 0-3.3.3",
  },
  sun: {
    // Güneş (açık tema): dolu çekirdek + ışınlar.
    fill: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z",
    stroke: "M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1",
  },
  moon: {
    // Hilal (koyu tema).
    fill: "M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z",
  },
  auto: {
    // Yarım dolu daire (sistem teması): sol yarı dolu + çerçeve.
    fill: "M12 3a9 9 0 0 0 0 18V3Z",
    stroke: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z",
  },
  merge: {
    // Taş füzyonu (TaşUstası): solda iki küçük taş, sağda birleşmiş büyük taş.
    fill: "M4 4.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5ZM4 14.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5ZM17.5 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z",
    stroke: "M7.5 6.6c1.9.3 3.2 1.4 4.4 3M7.5 17.4c1.9-.3 3.2-1.4 4.4-3",
  },
  dial: {
    // Kadran kilidi (Denkilit): dış + iç halka, üstte çentik, merkezde göbek.
    fill: "M11 1.5h2v3.2h-2zM12 10.2a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6Z",
    stroke: "M12 3.6a8.4 8.4 0 1 0 0 16.8 8.4 8.4 0 0 0 0-16.8ZM12 7.4a4.6 4.6 0 1 0 0 9.2 4.6 4.6 0 0 0 0-9.2Z",
  },
  wolf: {
    // Kurt başı (DenklemKurdu): sivri kulaklı yüz silueti, iki göz deliği.
    fill: "M3 2l6 5h6l6-5-1 7 2 5-4 7H6l-4-7 2-5-1-7ZM8.5 12a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2ZM15.5 12a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2Z",
  },
  whistle: {
    // Düdük (DilliDüdük): ağızlık + yuvarlak gövde (delikli) + ses dalgaları.
    fill: "M2 10h4v4H2zM6 8h6a5 5 0 0 1 5 5v1a5 5 0 0 1-5 5H9a3 3 0 0 1-3-3V8Zm7 3.5a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6Z",
    stroke: "M19 8c1.5 1 2.5 2.5 2.5 4.5S20.5 16 19 17",
  },
  "kasa-kolu": {
    // Kasa kolu (TetroSlot): dış kadran + merkez göbek + kollu kubbe kolu.
    fill: "M12 10.4a1.7 1.7 0 1 0 0 3.4 1.7 1.7 0 0 0 0-3.4ZM17.6 5.4a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z",
    stroke: "M4 12a8 8 0 1 1 16 0 8 8 0 0 1-16 0ZM12 12l4.2-3",
  },
} as const satisfies Record<string, IconShape>;

export type IconName = keyof typeof icons;
