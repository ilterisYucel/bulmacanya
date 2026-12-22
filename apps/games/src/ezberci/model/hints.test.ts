/**
 * hints testleri — §5.4 AK-4.1/4.3: fiyatlar, kapalı yuvalar, kullanılabilirlik.
 */
import { describe, expect, test } from "bun:test";
import { HINT_COSTS, closedTiles, hintAvailable } from "./hints";

test("AK-4.3: HINT_COSTS — gözetle 1, sis 2, süre 2 coin", () => {
  expect(HINT_COSTS).toEqual({
    "harf-goster": 1,
    "sis-kaldir": 2,
    "sure-ekle": 2,
  });
});

test("closedTiles: açık olmayan yuvalar artan sırada", () => {
  expect(closedTiles([1, 3], 5)).toEqual([0, 2, 4]);
  expect(closedTiles([], 3)).toEqual([0, 1, 2]);
  expect(closedTiles([0, 1, 2], 3)).toEqual([]);
});

test("hintAvailable: playing + kapalı yuva + sis limiti + yalnız Fırtına süre", () => {
  const base = {
    phase: "playing",
    mode: "sirali",
    open: [0],
    length: 4,
    sisUsed: false,
    sweeping: false,
  } as const;

  expect(hintAvailable(base)).toEqual({
    "harf-goster": true,
    "sis-kaldir": true,
    "sure-ekle": false,
  });

  // Fırtına'da süre-ekle açılır.
  expect(hintAvailable({ ...base, mode: "firtina" })["sure-ekle"]).toBe(true);

  // Sis bu kelimede kullanıldı → kapalı.
  expect(hintAvailable({ ...base, sisUsed: true })["sis-kaldir"]).toBe(false);

  // Tüm yuvalar açık → gözetle/sis kapalı.
  expect(hintAvailable({ ...base, open: [0, 1, 2, 3] })).toEqual({
    "harf-goster": false,
    "sis-kaldir": false,
    "sure-ekle": false,
  });

  // Oyun bitti → hepsi kapalı.
  expect(hintAvailable({ ...base, phase: "victory", mode: "firtina" })).toEqual({
    "harf-goster": false,
    "sis-kaldir": false,
    "sure-ekle": false,
  });

  // Süpürme sırasında girdi/ipucu kilitli (K11) → hepsi kapalı.
  expect(hintAvailable({ ...base, sweeping: true, mode: "firtina" })).toEqual({
    "harf-goster": false,
    "sis-kaldir": false,
    "sure-ekle": false,
  });
});
