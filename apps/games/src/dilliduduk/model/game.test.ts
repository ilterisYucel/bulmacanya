import { describe, expect, test } from "bun:test";
import { DILLIDUDUK_WORDS, LANGUAGES } from "@bulmacanya/shared";
import {
  applyHint,
  circularDistance,
  clearHint,
  confirm,
  createDilli,
  hintFor,
  isSolved,
  normalizeLangs,
  rotate,
  toSnapshot,
  type DilliState,
} from "./game";
import { levelScore, starsForMoves } from "./scoring";
import { DILLI_TIER_RULES } from "./tiers";
import { mulberry32 } from "./rng";

function create(mode: "kasa" | "dinle" | "anlam", tier: "kolay" | "orta" | "zor", seed = 7, lang: "tr" | "en" | "ru" = "tr"): DilliState {
  return createDilli(mode, tier, 0, lang, mulberry32(seed));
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

describe("DilliDüdük — üretim (K2/K3/K4)", () => {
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

  test("her mod × kademe: çark sayısı = dil sayısı, çark başına 3/5/10 kelime", () => {
    for (const mode of ["kasa", "dinle", "anlam"] as const) {
      for (const tier of ["kolay", "orta", "zor"] as const) {
        const s = create(mode, tier);
        expect(s.reels).toHaveLength(LANGUAGES.length);
        const words = DILLI_TIER_RULES[tier].words;
        for (let r = 0; r < s.reels.length; r++) {
          const reel = s.reels[r]!;
          expect(reel.lang).toBe(LANGUAGES[r]!);
          expect(reel.words).toHaveLength(words);
          expect(new Set(reel.words).size).toBe(words);
          expect(reel.audioKeys).toHaveLength(words);
          expect(reel.glosses).toHaveLength(words);
          expect(reel.audioKeys[r === 0 ? 0 : 0]).toMatch(new RegExp(`^${reel.lang}/`));
          expect(reel.glosses.every((g) => g.length > 0)).toBe(true);
          // Hedef kavram her çarkta bulunur.
          expect(reel.conceptIds[reel.targetIndex]).toBe(s.targetId);
        }
      }
    }
  });

  test("kasa ve dinle: oynanan dil çarkı kilitli hedefte; diğerleri hedef dışı; anlam: tüm çarklar hedef dışı ve döner", () => {
    for (const mode of ["kasa", "dinle"] as const) {
      const s = create(mode, "orta", 3, "en");
      for (const reel of s.reels) {
        if (reel.lang === "en") {
          expect(reel.locked).toBe(true);
          expect(reel.index).toBe(reel.targetIndex);
        } else {
          expect(reel.locked).toBe(false);
          expect(reel.index).not.toBe(reel.targetIndex);
        }
      }
    }
    const a = create("anlam", "orta", 3, "ru");
    for (const reel of a.reels) {
      expect(reel.locked).toBe(false);
      expect(reel.index).not.toBe(reel.targetIndex);
    }
  });

  test("ipucu içeriği: kasa kelime, dinle ses, anlam anlam (oynanan dilde)", () => {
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
      expect(create(mode, "zor", 42)).toEqual(create(mode, "zor", 42));
    }
  });

  test("par = kilitli olmayan çarkların en kısa dairesel mesafesi", () => {
    const s = create("kasa", "orta", 11);
    let expected = 0;
    for (const reel of s.reels) {
      if (!reel.locked) expected += circularDistance(reel.words.length, reel.index, reel.targetIndex);
    }
    expect(s.par).toBe(expected);
  });
});

describe("DilliDüdük — döndürme, ipucu, skor (K4/K9/K10)", () => {
  test("döndürme daireseldir, hamle +1; kilitli/aralık dışı yok sayılır", () => {
    const s = create("kasa", "kolay", 9);
    const locked = s.reels.find((r) => r.locked)!;
    expect(rotate(s, s.reels.indexOf(locked), 1)).toBe(s);
    expect(rotate(s, 99, 1)).toBe(s);
    expect(rotate(s, 0, 2 as unknown as 1)).toBe(s);
    const freeIdx = s.reels.findIndex((r) => !r.locked);
    const reel = s.reels[freeIdx]!;
    const n = reel.words.length;
    const plus = rotate(s, freeIdx, 1);
    expect(plus.moves).toBe(1);
    expect(plus.reels[freeIdx]!.index).toBe((reel.index + 1) % n);
    const minusWrap = rotate({ ...s, reels: s.reels.map((r, i) => (i === freeIdx ? { ...r, index: 0 } : r)) }, freeIdx, -1);
    expect(minusWrap.reels[freeIdx]!.index).toBe(n - 1);
  });

  test("ipucu: ilk eşleşmemiş çark + en kısa yön; uygulama/temizleme, seviye başına 1 hak", () => {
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
    const before = hinted.reels[hint!.reel]!;
    expect(
      circularDistance(before.words.length, next.reels[hint!.reel]!.index, before.targetIndex),
    ).toBe(
      circularDistance(before.words.length, before.index, before.targetIndex) - 1,
    );
    // Hedefe oturan dönüş çarkı sabitler; sonraki dönüş no-op.
    let spun = hinted;
    for (let i = 0; i < before.words.length; i++) {
      spun = rotate(spun, hint!.reel, hint!.dir);
    }
    const landed = spun.reels[hint!.reel]!;
    expect(landed.index).toBe(landed.targetIndex);
    expect(landed.locked).toBe(true);
    expect(spun.hintReel).toBe(hint!.reel);
    expect(rotate(spun, hint!.reel, hint!.dir)).toBe(spun);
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
        expect(solved.phase, `${mode}/${tier}`).toBe("victory");
        expect(solved.stars).toBe(3);
        const words = DILLI_TIER_RULES[tier].words;
        expect(solved.lastGain).toBe(levelScore(words, LANGUAGES.length, solved.moves));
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
      // Hedef kavramın oynanan dildeki anlamı ipuçtur.
      const targetWord = DILLIDUDUK_WORDS.find((w) => w.id === s.targetId)!;
      if (snap.clue.kind === "gloss") expect(snap.clue.text).toBe(targetWord.gloss.tr);
    }
  });
});

describe("DilliDüdük — dil seçimi (K15)", () => {
  test("2 dil: seçili diller çark olur; oynanan dil seçiliyse kilitli kalır", () => {
    const s = createDilli("kasa", "kolay", 0, "tr", mulberry32(11), ["tr", "en"]);
    expect(s.reels.map((r) => r.lang)).toEqual(["tr", "en"]);
    expect(s.reels[0]!.locked).toBe(true);
    expect(s.reels[0]!.index).toBe(s.reels[0]!.targetIndex);
    expect(s.reels[1]!.locked).toBe(false);
    expect(s.reels[1]!.index).not.toBe(s.reels[1]!.targetIndex);
    const n = s.reels[1]!.words.length;
    expect(s.par).toBe(circularDistance(n, s.reels[1]!.index, s.reels[1]!.targetIndex));
    // Kilitli çark döndürülemez.
    expect(rotate(s, 0, 1)).toBe(s);
    const solved = confirm(alignWithHint(s));
    expect(solved.phase).toBe("victory");
    expect(solved.stars).toBe(3);
    expect(levelScore(n, 2, solved.moves)).toBe(solved.score);
  });

  test("oynanan dil seçili değilse kilit yok; ipucu yine oynanan dilde", () => {
    const s = createDilli("kasa", "orta", 0, "tr", mulberry32(12), ["en", "ru"]);
    expect(s.reels.map((r) => r.lang)).toEqual(["en", "ru"]);
    expect(s.reels.every((r) => !r.locked)).toBe(true);
    expect(s.reels.every((r) => r.index !== r.targetIndex)).toBe(true);
    const snap = toSnapshot(s);
    const target = DILLIDUDUK_WORDS.find((w) => w.id === s.targetId)!;
    expect(snap.clue.kind).toBe("word");
    if (snap.clue.kind === "word") expect(snap.clue.text).toBe(target.words.tr);
    const solved = confirm(alignWithHint(s));
    expect(solved.phase).toBe("victory");
  });

  test("anlam modu 2 dilde tüm çarklar döner; <2/geçersiz seçim tüm dillere düşer", () => {
    const anlam = createDilli("anlam", "kolay", 0, "tr", mulberry32(13), ["tr", "en"]);
    expect(anlam.reels).toHaveLength(2);
    expect(anlam.reels.every((r) => !r.locked)).toBe(true);
    const bads: Array<readonly ("tr" | "en" | "ru")[]> = [["tr"], [], ["de", "tr"] as unknown as Array<"tr">];
    for (const bad of bads) {
      const s = createDilli("kasa", "kolay", 0, "tr", mulberry32(14), bad);
      expect(s.reels.map((r) => r.lang)).toEqual([...LANGUAGES]);
    }
    expect(normalizeLangs(["ru", "tr", "ru"])).toEqual(["tr", "ru"]);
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
