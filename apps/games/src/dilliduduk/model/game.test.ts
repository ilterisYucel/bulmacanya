import { describe, expect, test } from "bun:test";
import { DILLIDUDUK_WORDS, LANGUAGES } from "@bulmacanya/shared";
import {
  applyHint,
  circularDistance,
  clearHint,
  confirm,
  createDilli,
  DILLI_SLOT_COUNT,
  hintFor,
  isSolved,
  normalizeSlots,
  rotate,
  setPlayerLang,
  setSlotLang,
  toSnapshot,
  type DilliReelState,
  type DilliState,
} from "./game";
import type { DilliSlotLang } from "./types";
import { levelScore, starsForMoves } from "./scoring";
import { DILLI_TIER_RULES } from "./tiers";
import { mulberry32 } from "./rng";

function create(
  mode: "kasa" | "dinle" | "anlam",
  tier: "kolay" | "orta" | "zor",
  seed = 7,
  lang: "tr" | "en" | "ru" = "tr",
  slots?: readonly ("tr" | "en" | "ru" | null)[],
): DilliState {
  return createDilli(mode, tier, 0, lang, mulberry32(seed), slots);
}

/** Aktif (dolU) slotlar. */
function active(state: DilliState): DilliReelState[] {
  return state.slots.filter((s): s is DilliReelState => s !== null);
}

/** Çarkı hedef konuma en kısa yoldan getir (test yardımcısı). */
function alignWithHint(state: DilliState): DilliState {
  let cur = state;
  for (let step = 0; step < 60 && cur.phase === "playing"; step++) {
    const hint = hintFor(cur);
    if (!hint) break;
    cur = rotate(cur, hint.reel, hint.dir);
  }
  return cur;
}

describe("DilliDüdük — üretim (K2/K3/K4 + K17)", () => {
  test("veri tablosu: 3 kademe ≥ 10 kelime; her kavram üç dilde kelime + anlam", () => {
    for (const tier of ["kolay", "orta", "zor"] as const) {
      const pool = DILLIDUDUK_WORDS.filter((w) => w.tier === tier);
      expect(pool.length).toBeGreaterThanOrEqual(10);
    }
    for (const w of DILLIDUDUK_WORDS) {
      for (const lang of LANGUAGES) {
        expect(w.words[lang], `${w.id}/${lang}`).toBeTruthy();
        expect(w.gloss[lang], `${w.id}/${lang}`).toBeTruthy();
        expect(w.words[lang]).toBe(w.words[lang]!.toLocaleUpperCase(lang));
      }
    }
  });

  test("K17.1: her mod × kademe: daima 3 slot, çark başına 3/5/10 kelime", () => {
    for (const mode of ["kasa", "dinle", "anlam"] as const) {
      for (const tier of ["kolay", "orta", "zor"] as const) {
        const s = create(mode, tier);
        expect(s.slots).toHaveLength(DILLI_SLOT_COUNT);
        expect(s.slots.map((x) => x?.lang)).toEqual([...LANGUAGES]);
        const words = DILLI_TIER_RULES[tier].words;
        for (const reel of active(s)) {
          expect(reel.words).toHaveLength(words);
          expect(new Set(reel.words).size).toBe(words);
          expect(reel.audioKeys).toHaveLength(words);
          expect(reel.glosses).toHaveLength(words);
          expect(reel.audioKeys[0]).toMatch(new RegExp(`^${reel.lang}/`));
          expect(reel.glosses.every((g) => g.length > 0)).toBe(true);
          // Hedef kavram her çarkta bulunur.
          expect(reel.conceptIds[reel.targetIndex]).toBe(s.targetId);
        }
      }
    }
  });

  test("K17.5: kasa/dinle kaynak slot kilitli hedefte; anlam tüm slotları döndürür", () => {
    for (const mode of ["kasa", "dinle"] as const) {
      const s = create(mode, "orta", 3, "en");
      for (const reel of active(s)) {
        if (reel.source) {
          expect(reel.locked).toBe(true);
          expect(reel.index).toBe(reel.targetIndex);
          expect(reel.lang).toBe("en");
        } else {
          expect(reel.locked).toBe(false);
          expect(reel.index).not.toBe(reel.targetIndex);
        }
      }
      expect(active(s).filter((r) => r.source)).toHaveLength(1);
    }
    const a = create("anlam", "orta", 3, "ru");
    for (const reel of active(a)) {
      expect(reel.source).toBe(false);
      expect(reel.locked).toBe(false);
      expect(reel.index).not.toBe(reel.targetIndex);
    }
  });

  test("ipucu içeriği: kasa kelime, dinle ses, anlam anlam (kaynak dilde)", () => {
    const kasa = toSnapshot(create("kasa", "kolay", 5, "tr"));
    expect(kasa.clue.kind).toBe("word");
    if (kasa.clue.kind === "word") {
      expect(kasa.clue.text.length).toBeGreaterThan(0);
      expect(kasa.clue.audioKey).toMatch(/^tr\//);
    }
    const dinle = toSnapshot(create("dinle", "kolay", 5, "en"));
    expect(dinle.clue.kind).toBe("audio");
    if (dinle.clue.kind === "audio") expect(dinle.clue.audioKey).toMatch(/^en\//);
    const anlam = toSnapshot(create("anlam", "kolay", 5, "ru"));
    expect(anlam.clue.kind).toBe("gloss");
    if (anlam.clue.kind === "gloss") expect(anlam.clue.text.length).toBeGreaterThan(0);
  });

  test("determinizm: aynı tohum aynı kilit", () => {
    for (const mode of ["kasa", "dinle", "anlam"] as const) {
      for (const tier of ["kolay", "orta", "zor"] as const) {
        expect(create(mode, tier, 42)).toEqual(create(mode, tier, 42));
      }
    }
  });

  test("par = kilitli olmayan aktif slotların en kısa dairesel mesafesi (boş slot girmez)", () => {
    const s = create("kasa", "orta", 11, "tr", ["tr", "en", null]);
    let expected = 0;
    for (const reel of active(s)) {
      if (!reel.locked) {
        expected += circularDistance(reel.words.length, reel.index, reel.targetIndex);
      }
    }
    expect(s.par).toBe(expected);
    expect(s.slots[2]).toBeNull();
  });
});

describe("DilliDüdük — döndürme, ipucu, skor (K4/K9/K10)", () => {
  test("döndürme daireseldir, hamle +1; kilitli/boş/aralık dışı yok sayılır", () => {
    const s = create("kasa", "kolay", 9, "tr", ["tr", null, "ru"]);
    // Slot 0: kaynak (kilitli), slot 1: boş, slot 2: serbest.
    expect(rotate(s, 0, 1)).toBe(s);
    expect(rotate(s, 1, 1)).toBe(s);
    expect(rotate(s, 99, 1)).toBe(s);
    expect(rotate(s, 2, 2 as unknown as 1)).toBe(s);
    const reel = s.slots[2]!;
    const n = reel.words.length;
    const plus = rotate(s, 2, 1);
    expect(plus.moves).toBe(1);
    expect(plus.slots[2]!.index).toBe((reel.index + 1) % n);
    const minusWrap = rotate(
      {
        ...s,
        slots: s.slots.map((r, i) => (i === 2 && r !== null ? { ...r, index: 0 } : r)),
      },
      2,
      -1,
    );
    expect(minusWrap.slots[2]!.index).toBe(n - 1);
  });

  test("ipucu: ilk eşleşmemiş serbest slot + en kısa yön; uygulama/temizleme, seviye başına 1 hak", () => {
    const s = create("kasa", "orta", 21);
    const hint = hintFor(s);
    expect(hint).not.toBeNull();
    const snap = toSnapshot(s);
    expect(snap.hintAvailable).toBe(true);
    const hinted = applyHint(s, hint!);
    const h = toSnapshot(hinted);
    expect(h.hintReel).toBe(hint!.reel);
    expect(h.hintDir).toBe(hint!.dir);
    expect(h.hintAvailable).toBe(false);
    expect(clearHint(hinted).hintReel).toBeNull();
    // İpucu yönünde 1 dönüş mesafeyi 1 azaltır; ipucu yanık kalır.
    const next = rotate(hinted, hint!.reel, hint!.dir);
    expect(next.hintReel).toBe(hint!.reel);
    const before = s.slots[hint!.reel]!;
    expect(
      circularDistance(
        before.words.length,
        next.slots[hint!.reel]!.index,
        before.targetIndex,
      ),
    ).toBe(circularDistance(before.words.length, before.index, before.targetIndex) - 1);
    // Hedefe oturan dönüş slotu sabitler; sonraki dönüş no-op.
    let spun = hinted;
    for (let i = 0; i < before.words.length; i++) {
      spun = rotate(spun, hint!.reel, hint!.dir);
    }
    const landed = spun.slots[hint!.reel]!;
    expect(landed.index).toBe(landed.targetIndex);
    expect(landed.locked).toBe(true);
    expect(spun.hintReel).toBe(hint!.reel);
    expect(rotate(spun, hint!.reel, hint!.dir)).toBe(spun);
  });

  test("ipucu boş slotu atlar; yalnız kaynak slot varsa ipucu yok (K17.3)", () => {
    const s = create("kasa", "orta", 21, "tr", ["tr", null, null]);
    expect(hintFor(s)).toBeNull();
    expect(toSnapshot(s).hintAvailable).toBe(false);
    // Kaynak-dışı slot dolu → ipucu o slotu işaret eder.
    const s2 = create("kasa", "orta", 21, "tr", [null, "tr", null]);
    // Slot 0 boş, slot 1 kaynak → ipucu slot 1 değil (kilitli); slot 2 boş.
    expect(hintFor(s2)).toBeNull();
    const s3 = create("kasa", "orta", 21, "ru", ["tr", null, null]);
    // Kaynak ru, slot 0 tr serbest → ipucu slot 0.
    const h = hintFor(s3);
    expect(h).not.toBeNull();
    expect(h!.reel).toBe(0);
  });

  test("çözüm: ipucu çevrimi par hamlede hizalar; mandal onayı zafer + 3★ + skor", () => {
    for (const mode of ["kasa", "dinle", "anlam"] as const) {
      for (const tier of ["kolay", "orta", "zor"] as const) {
        const start = create(mode, tier, 3);
        const aligned = alignWithHint(start);
        expect(aligned.phase, `${mode}/${tier}`).toBe("playing");
        expect(isSolved(aligned)).toBe(true);
        expect(aligned.moves).toBe(aligned.par);
        const solved = confirm(aligned);
        expect(solved.phase).toBe("victory");
        expect(solved.stars).toBe(3);
        const words = DILLI_TIER_RULES[tier].words;
        expect(solved.lastGain).toBe(
          levelScore(words, active(start).length, solved.moves),
        );
        expect(solved.score).toBe(solved.lastGain);
      }
    }
  });

  test("yıldız eşikleri: par→3★, par+2→2★, fazlası→1★; çözüm sonrası döndürme reddedilir", () => {
    expect(starsForMoves(4, 4)).toBe(3);
    expect(starsForMoves(6, 4)).toBe(2);
    expect(starsForMoves(7, 4)).toBe(1);
    expect(levelScore(10, 3, 0)).toBe(450);
    expect(levelScore(3, 3, 100)).toBe(100);

    const start = create("anlam", "kolay", 5);
    const solved = confirm(alignWithHint(start));
    expect(rotate(solved, 0, 1)).toBe(solved);
    expect(confirm(solved)).toBe(solved);
    expect(hintFor(solved)).toBeNull();
    expect(toSnapshot(solved).hintAvailable).toBe(false);
  });

  test("anlam modu: hedef kavram anlamdan gelir (kelime değil)", () => {
    for (let seed = 1; seed <= 10; seed++) {
      const s = create("anlam", "kolay", seed, "tr");
      const snap = toSnapshot(s);
      expect(snap.clue.kind).toBe("gloss");
      const targetWord = DILLIDUDUK_WORDS.find((w) => w.id === s.targetId)!;
      if (snap.clue.kind === "gloss") expect(snap.clue.text).toBe(targetWord.gloss.tr);
    }
  });
});

describe("DilliDüdük — slot seçimi (K15/K17)", () => {
  test("normalizeSlots: varsayılan/tekrar/geçersiz temizleme; tümü-boş geçerli", () => {
    expect(normalizeSlots()).toEqual([...LANGUAGES]);
    expect(normalizeSlots(["en", "tr"])).toEqual(["en", "tr", null]);
    expect(
      normalizeSlots(["ru", "de", "ru", "en"] as unknown as DilliSlotLang[]),
    ).toEqual(["ru", null, null]);
    expect(normalizeSlots([null, null, null])).toEqual([null, null, null]);
    expect(normalizeSlots([])).toEqual([null, null, null]);
    expect(normalizeSlots(["de"] as unknown as DilliSlotLang[])).toEqual([
      null,
      null,
      null,
    ]);
  });

  test("2 slot + 1 boş: kaynak kilitli; boş slot çözümü etkilemez; par serbest slotlardan", () => {
    const s = createDilli("kasa", "kolay", 0, "tr", mulberry32(11), ["tr", "en", null]);
    expect(s.slots.map((x) => x?.lang ?? null)).toEqual(["tr", "en", null]);
    expect(s.slots[0]!.locked).toBe(true);
    expect(s.slots[0]!.source).toBe(true);
    expect(s.slots[1]!.locked).toBe(false);
    expect(s.slots[1]!.index).not.toBe(s.slots[1]!.targetIndex);
    const n = s.slots[1]!.words.length;
    expect(s.par).toBe(circularDistance(n, s.slots[1]!.index, s.slots[1]!.targetIndex));
    // Kilitli kaynak slot döndürülemez; boş slot no-op.
    expect(rotate(s, 0, 1)).toBe(s);
    const solved = confirm(alignWithHint(s));
    expect(solved.phase).toBe("victory");
    expect(solved.stars).toBe(3);
    expect(levelScore(n, 2, solved.moves)).toBe(solved.score);
  });

  test("kaynak dil slotlarda yoksa kilit yok; ipucu yine kaynak dilde", () => {
    const s = createDilli("kasa", "orta", 0, "tr", mulberry32(12), ["en", "ru", null]);
    expect(active(s).every((r) => !r.source && !r.locked)).toBe(true);
    expect(active(s).every((r) => r.index !== r.targetIndex)).toBe(true);
    const snap = toSnapshot(s);
    const target = DILLIDUDUK_WORDS.find((w) => w.id === s.targetId)!;
    expect(snap.clue.kind).toBe("word");
    if (snap.clue.kind === "word") expect(snap.clue.text).toBe(target.words.tr);
    expect(confirm(alignWithHint(s)).phase).toBe("victory");
  });

  test("anlam modu: kaynak slot dahil tüm slotlar döner", () => {
    const anlam = createDilli("anlam", "kolay", 0, "tr", mulberry32(13), ["tr", "en", null]);
    expect(active(anlam)).toHaveLength(2);
    expect(active(anlam).every((r) => !r.source && !r.locked)).toBe(true);
  });

  test("setSlotLang: dil değişir/boşalır — aynı hedef, hamle 0, ipucu temiz, skor korunur", () => {
    const s = create("kasa", "kolay", 21);
    const targetId = s.targetId;
    // İlerleme: 2 hamle + yanlış onay + skor.
    let cur = rotate(s, 1, 1);
    cur = rotate(cur, 1, 1);
    cur = confirm(cur); // yanlış onay (hizalı değil)
    expect(cur.moves).toBe(2);
    expect(cur.wrongConfirms).toBe(1);
    const scored = { ...cur, score: 500 };

    const changed = setSlotLang(scored, 1, "ru", mulberry32(99));
    expect(changed.slots.map((x) => x?.lang)).toEqual(["tr", "ru", "en"]);
    expect(changed.targetId).toBe(targetId);
    expect(changed.moves).toBe(0);
    expect(changed.wrongConfirms).toBe(0);
    expect(changed.hintReel).toBeNull();
    expect(changed.hintUsed).toBe(false);
    expect(changed.score).toBe(500);
    expect(changed.phase).toBe("playing");
    // İpucu/par yeniden hesaplanır; çarklar aynı hedefi içerir.
    expect(changed.par).toBeGreaterThan(0);
    for (const reel of active(changed)) {
      expect(reel.conceptIds[reel.targetIndex]).toBe(targetId);
    }

    // Boşaltma: slot 2 → null.
    const emptied = setSlotLang(changed, 2, null, mulberry32(7));
    expect(emptied.slots.map((x) => x?.lang ?? null)).toEqual(["tr", "ru", null]);
    expect(emptied.moves).toBe(0);

    // Aynı değer → no-op (aynı referans).
    expect(setSlotLang(emptied, 2, null, mulberry32(7))).toBe(emptied);
    expect(setSlotLang(emptied, 0, "tr", mulberry32(7))).toBe(emptied);
    // Geçersiz slot/geçersiz dil → no-op.
    expect(setSlotLang(emptied, 9, "en", mulberry32(7))).toBe(emptied);
    expect(
      setSlotLang(emptied, 0, "de" as unknown as "tr", mulberry32(7)),
    ).toBe(emptied);
    // Zaferde yok sayılır.
    const won = confirm(alignWithHint(emptied));
    expect(won.phase).toBe("victory");
    expect(setSlotLang(won, 0, null, mulberry32(7))).toBe(won);
  });

  test("setPlayerLang: kaynak dil değişir — ipucu yeni dilde, kilit yeni dile taşınır", () => {
    const s = create("kasa", "orta", 31, "tr");
    const targetId = s.targetId;
    let cur = rotate(s, 1, 1);
    cur = rotate(cur, 2, -1);
    const moved = setPlayerLang(cur, "en", mulberry32(5));
    expect(moved.playerLang).toBe("en");
    expect(moved.targetId).toBe(targetId);
    expect(moved.moves).toBe(0);
    // Slotlar aynı (tr,en,ru); en slotu artık kaynak/kilitli.
    expect(moved.slots.map((x) => x?.lang)).toEqual(["tr", "en", "ru"]);
    expect(moved.slots[1]!.source).toBe(true);
    expect(moved.slots[1]!.locked).toBe(true);
    expect(moved.slots[0]!.source).toBe(false);
    // İpucu EN dilinde.
    const snap = toSnapshot(moved);
    expect(snap.clue.kind).toBe("word");
    const target = DILLIDUDUK_WORDS.find((w) => w.id === targetId)!;
    if (snap.clue.kind === "word") expect(snap.clue.text).toBe(target.words.en);
    // Aynı dil → no-op; geçersiz → no-op; zaferde yok sayılır.
    expect(setPlayerLang(moved, "en", mulberry32(5))).toBe(moved);
    expect(
      setPlayerLang(moved, "de" as unknown as "tr", mulberry32(5)),
    ).toBe(moved);
    const won = confirm(alignWithHint(moved));
    expect(setPlayerLang(won, "ru", mulberry32(5))).toBe(won);
  });

  test("K17.3 zafer koruması: yalnız kaynak slot dolu → çözüldü sayılmaz, yanlış onay", () => {
    const s = create("kasa", "kolay", 41, "tr", ["tr", null, null]);
    expect(active(s)).toHaveLength(1);
    expect(s.slots[0]!.source).toBe(true);
    expect(s.slots[0]!.index).toBe(s.slots[0]!.targetIndex);
    // Hiza "tam" görünür ama kaynak-dışı slot yok.
    expect(isSolved(s)).toBe(false);
    expect(toSnapshot(s).solved).toBe(false);
    const wrong = confirm(s);
    expect(wrong.phase).toBe("playing");
    expect(wrong.wrongConfirms).toBe(1);
    // Kaynak-dışı slot eklenince + hizalanınca zafer.
    const withFree = setSlotLang(s, 1, "en", mulberry32(3));
    expect(isSolved(withFree)).toBe(false);
    expect(confirm(alignWithHint(withFree)).phase).toBe("victory");
  });

  test("toSnapshot: daima 3 slot; boş slot { lang: null, reel: null }; source bayrağı", () => {
    const snap = toSnapshot(create("dinle", "kolay", 5, "tr", ["tr", null, "ru"]));
    expect(snap.slots).toHaveLength(3);
    expect(snap.slots[0]!.lang).toBe("tr");
    expect(snap.slots[0]!.reel?.source).toBe(true);
    expect(snap.slots[0]!.reel?.locked).toBe(true);
    expect(snap.slots[1]).toEqual({ lang: null, reel: null });
    expect(snap.slots[2]!.reel?.source).toBe(false);
  });
});

describe("DilliDüdük — mandal onayı (K16)", () => {
  test("hizalama tek başına zafer değil; mandal onayıyla zafer + skor", () => {
    const aligned = alignWithHint(create("anlam", "kolay", 9));
    expect(aligned.phase).toBe("playing");
    expect(isSolved(aligned)).toBe(true);
    const snap = toSnapshot(aligned);
    expect(snap.phase).toBe("playing");
    expect(snap.solved).toBe(true);
    expect(snap.wrongConfirms).toBe(0);
    const won = confirm(aligned);
    expect(won.phase).toBe("victory");
    expect(won.stars).toBe(3);
    expect(won.score).toBeGreaterThan(0);
  });

  test("yanlış onay: zafer yok, hamle/skor değişmez, sayaç artar", () => {
    const start = create("kasa", "orta", 21);
    const wrong1 = confirm(start);
    expect(wrong1.phase).toBe("playing");
    expect(wrong1.wrongConfirms).toBe(1);
    expect(wrong1.moves).toBe(0);
    expect(wrong1.score).toBe(0);
    expect(toSnapshot(wrong1).wrongConfirms).toBe(1);
    const wrong2 = confirm(wrong1);
    expect(wrong2.wrongConfirms).toBe(2);
    expect(confirm(rotate(wrong2, 1, 1)).phase).toBe("playing");
  });
});