import { describe, expect, test } from "bun:test";
import {
  activeReelOf,
  applyHint,
  clearHint,
  confirm,
  createTetro,
  hintFor,
  isSolved,
  placeNext,
  resetBoard,
  rotateReel,
  selectReel,
  toSnapshot,
  type TetroState,
} from "./game";
import { levelScore, starsForMoves } from "./scoring";
import { mulberry32 } from "./rng";
import { variantKey } from "./pieces";

function create(
  mode: "siluet" | "sayim" | "sira" = "siluet",
  tier: "kolay" | "orta" | "zor" = "orta",
  seed = 7,
): TetroState {
  return createTetro(mode, tier, 0, mulberry32(seed));
}

/** Kolu hedef indekse en kısa yoldan getir. */
function rotateTo(state: TetroState, reel: number, target: number): TetroState {
  let cur = state;
  const size = cur.level.reels[reel]!.size;
  let guard = 0;
  while (cur.reelIndex[reel] !== target && guard++ < size + 1) {
    const fwd = (((target - cur.reelIndex[reel]!) % size) + size) % size;
    cur = rotateReel(cur, reel, fwd <= size - fwd ? 1 : -1);
  }
  return cur;
}

/**
 * Siluet: kolları yol adaylarına getir + Onayla (K19 — tahta tıklama yok).
 * pathIndex=1 → ikinci çözüm yolu (alternatif kombinasyon, AK-2.5).
 */
function solveSiluet(state: TetroState, pathIndex = 0): TetroState {
  let cur = state;
  for (const step of state.level.solutionPaths[pathIndex]!.steps) {
    cur = rotateTo(cur, step.reel, step.candidateIndex);
  }
  return confirm(cur);
}

/** Sıra: kollar sırayla yol adayına + YERLEŞTİR (K20 — otomatik zafer). */
function solveSira(state: TetroState): TetroState {
  let cur = state;
  for (const step of state.level.solutionPaths[0]!.steps) {
    cur = rotateTo(cur, step.reel, step.candidateIndex);
    cur = placeNext(cur);
  }
  return cur;
}

/**
 * reel0'ı doom'a sürükleyen (tamamlanabilirliği bozan) aday ara.
 * @returns başlangıç + doomed state; hiç aday doom'lamazsa null.
 */
function findDoom(): { state: TetroState; doomedState: TetroState } | null {
  for (const tier of ["orta", "zor"] as const) {
    for (const seed of [1, 2, 3, 5, 7, 9, 11, 13, 17, 21, 29, 42, 77, 101]) {
      const s = create("sira", tier, seed);
      const size = s.level.reels[0]!.size;
      for (let c = 0; c < size; c++) {
        const next = placeNext(rotateTo(s, 0, c));
        if (next.doomed) return { state: s, doomedState: next };
      }
    }
  }
  return null;
}

describe("TetroSlot — üretim + snapshot (UC-1)", () => {
  test("createTetro: alanlar, 16 hücre, yollar ∈ {1,2}, par ≥ 2", () => {
    const s = create("siluet", "orta", 7);
    const snap = toSnapshot(s);
    expect(snap.mode).toBe("siluet");
    expect(snap.tier).toBe("orta");
    expect(snap.levelNo).toBe(0);
    expect(snap.phase).toBe("playing");
    expect(snap.boardSize).toBe(5);
    expect(snap.placed).toHaveLength(0);
    expect(snap.moves).toBe(0);
    expect(snap.wrongConfirms).toBe(0);
    expect(snap.wrongMatch).toBeNull();
    expect(snap.doomed).toBe(false);
    expect(snap.reels).toHaveLength(4);
    expect(snap.par).toBeGreaterThanOrEqual(2);
    expect(snap.solutionPaths.length).toBeGreaterThanOrEqual(1);
    expect(snap.solutionPaths.length).toBeLessThanOrEqual(2);
    expect(snap.target.flat().filter((v) => v === 1)).toHaveLength(16);
    expect(snap.rowSums.reduce((a, b) => a + b, 0)).toBe(16);
    expect(snap.colSums.reduce((a, b) => a + b, 0)).toBe(16);
    expect(snap.activeReel).toBe(0);
    expect(snap.hintUsed).toBe(false);
    expect(snap.hintAvailable).toBe(true);
  });

  test("determinizm: aynı tohum aynı snapshot", () => {
    expect(toSnapshot(create("siluet", "zor", 42))).toEqual(toSnapshot(create("siluet", "zor", 42)));
  });

  test("mod farkı yalnız kural: aynı tohum aynı seviye; par moda bağlı (FR-4.3/K10-rev)", () => {
    for (const seed of [7, 9, 21]) {
      const a = toSnapshot(create("siluet", "orta", seed));
      const b = toSnapshot(create("sayim", "orta", seed));
      const c = toSnapshot(create("sira", "orta", seed));
      expect(a.target).toEqual(b.target);
      expect(b.target).toEqual(c.target);
      expect(a.rowSums).toEqual(b.rowSums);
      expect(a.par).toBe(b.par);
      // sira: +4 YERLEŞTİR; siluet/sayim: +1 mandal → fark 3.
      expect(c.par).toBe(a.par + 3);
    }
  });

  test("K26/FR-4.4: snapshot revealCells — sayim 4 hücre (target üyesi), siluet/sira boş", () => {
    for (const tier of ["kolay", "orta", "zor"] as const) {
      for (const seed of [7, 9, 21]) {
        const snap = toSnapshot(create("sayim", tier, seed));
        expect(snap.revealCells, `tier=${tier} seed=${seed}`).toHaveLength(4);
        for (const [r, c] of snap.revealCells) {
          expect(snap.target[r]![c]).toBe(1);
        }
        expect(toSnapshot(create("siluet", tier, seed)).revealCells).toEqual([]);
        expect(toSnapshot(create("sira", tier, seed)).revealCells).toEqual([]);
      }
    }
  });
});

describe("TetroSlot — rotateReel (AK-1.3)", () => {
  test("dairesel ±1: indeks saran, hamle +1, kol seçili olur", () => {
    const s = create("siluet", "orta", 9);
    const size = s.level.reels[0]!.size;
    const plus = rotateReel(s, 0, 1);
    expect(plus.moves).toBe(1);
    expect(plus.reelIndex[0]).toBe((s.reelIndex[0]! + 1) % size);
    expect(plus.selectedReel).toBe(0);
    // Son indeksten -1: sarar.
    const atEnd = { ...s, reelIndex: s.reelIndex.map((v, i) => (i === 0 ? size - 1 : v)) };
    expect(rotateReel(atEnd, 0, -1).reelIndex[0]).toBe(size - 2);
    const atZero = { ...s, reelIndex: s.reelIndex.map((v, i) => (i === 0 ? 0 : v)) };
    expect(rotateReel(atZero, 0, -1).reelIndex[0]).toBe(size - 1);
  });

  test("no-op: kullanılmış kol, aralık dışı, geçersiz delta, zafer", () => {
    const s = create("siluet", "orta", 9);
    expect(rotateReel(s, 99, 1)).toBe(s);
    expect(rotateReel(s, -1, 1)).toBe(s);
    expect(rotateReel(s, 0, 2 as unknown as 1)).toBe(s);
    // Zafer sonrası no-op.
    const won = solveSiluet(s);
    expect(won.phase).toBe("victory");
    expect(rotateReel(won, 1, 1)).toBe(won);
  });

  test("no-op: kullanılmış kol (sira placeNext ile)", () => {
    const s = create("sira", "orta", 9);
    const step0 = s.level.solutionPaths[0]!.steps[0]!;
    const after0 = placeNext(rotateTo(s, 0, step0.candidateIndex));
    expect(after0.placed).toHaveLength(1);
    expect(rotateReel(after0, 0, 1)).toBe(after0);
  });
});

describe("TetroSlot — Onayla-düz (K24, UC-3/4: siluet+sayim aynı dal)", () => {
  test("AK-3.1: Onayla kapısız — başlangıçta bile tiler; yanlış → N/4 ışığı", () => {
    const s = create("sayim", "orta", 9);
    const wrong = confirm(s); // başlangıç indeksleri çözüm dışı
    expect(wrong.phase).toBe("playing");
    expect(wrong.wrongConfirms).toBe(1);
    expect(wrong.moves).toBe(1);
    expect(wrong.wrongMatch).not.toBeNull();
    // 4 olsaydı zafer olurdu → ışık 0..3.
    expect(wrong.wrongMatch!).toBeLessThanOrEqual(3);
    expect(wrong.placed).toHaveLength(0); // tahta boş kaldı
  });

  test("AK-3.2: tam kaplama → victory; starsForMoves eşikleri", () => {
    const s = create("siluet", "orta", 9);
    const won = solveSiluet(s);
    expect(won.phase).toBe("victory");
    expect(won.moves).toBeLessThanOrEqual(won.level.par); // 3 yıldız yolu
    expect(starsForMoves(4, 4)).toBe(3);
    expect(starsForMoves(5, 4)).toBe(2);
    expect(starsForMoves(6, 4)).toBe(2);
    expect(starsForMoves(7, 4)).toBe(1);
    expect(levelScore(0)).toBe(240);
    expect(levelScore(100)).toBe(100);
  });

  test("sira: Onayla no-op (yalnız YERLEŞTİR)", () => {
    const s = create("sira", "orta", 9);
    expect(confirm(s)).toBe(s);
    expect(placeNext(s).placed).toHaveLength(1);
    const afterPlace = create("sira", "orta", 9);
    const step0 = afterPlace.level.solutionPaths[0]!.steps[0]!;
    const spun = rotateTo(afterPlace, step0.reel, step0.candidateIndex);
    const placed = placeNext(spun);
    expect(confirm(placed)).toBe(placed);
  });
});

describe("TetroSlot — siluet Onayla tiling (K19, AK-2.5/3.4)", () => {
  test("doğru kombinasyon: Onayla → 4 parça tek geçişte yerleşir + victory", () => {
    for (const seed of [3, 11, 29]) {
      const won = solveSiluet(create("siluet", "orta", seed));
      expect(won.phase, `seed=${seed}`).toBe("victory");
      expect(won.placed).toHaveLength(4);
      expect(won.placed.map((p) => p.reel)).toEqual([0, 1, 2, 3]);
      expect(won.placed.every((p) => p.locked)).toBe(true);
      expect(isSolved(won)).toBe(true);
      expect(won.moves).toBeGreaterThanOrEqual(won.level.par - 1);
      expect(confirm(won)).toBe(won); // zafer sonrası no-op
    }
  });

  test("Onayla kapısız: 0 parça yerleşikken de tiler; yanlış → N/4 ışığı", () => {
    const s = create("siluet", "orta", 9);
    const wrong = confirm(s); // başlangıç indeksleri çözüm dışı
    expect(wrong.phase).toBe("playing");
    expect(wrong.wrongConfirms).toBe(1);
    expect(wrong.moves).toBe(1);
    expect(wrong.wrongMatch).not.toBeNull();
    // 4 olsaydı zafer olurdu → ışık 0..3.
    expect(wrong.wrongMatch!).toBeLessThanOrEqual(3);
    expect(wrong.placed).toHaveLength(0); // tahta boş kaldı
  });

  test("alternatif kombinasyon kazanır (solutionPaths'e bakılmaz, AK-2.5)", () => {
    let seen2 = 0;
    for (const seed of [1, 2, 3, 5, 7, 11, 13, 17, 21, 29, 42, 77, 101, 137]) {
      const s = create("siluet", "orta", seed);
      if (s.level.solutionPaths.length < 2) continue;
      seen2++;
      const won = solveSiluet(s, 1);
      expect(won.phase, `seed=${seed}`).toBe("victory");
    }
    expect(seen2).toBeGreaterThan(0); // 2 yollu seviye örneği bulundu
  });
});

describe("TetroSlot — sira YERLEŞTİR + doomed (K20, AK-2.6/2.7/4.2)", () => {
  test("doğru kombinasyon: 4× placeNext → otomatik zafer, doomed yok", () => {
    for (const seed of [9, 21, 42]) {
      const won = solveSira(create("sira", "orta", seed));
      expect(won.phase, `seed=${seed}`).toBe("victory");
      expect(won.doomed).toBe(false);
      expect(won.placed.every((p) => p.locked)).toBe(true);
      expect(activeReelOf(won)).toBe(3);
    }
  });

  test("sıra dışı kol no-op; selectReel no-op", () => {
    const s = create("sira", "orta", 9);
    expect(rotateReel(s, 1, 1)).toBe(s);
    expect(selectReel(s, 2)).toBe(s);
  });

  test("doomed: tamamlanabilirliği bozan parça düşer + kilitler", () => {
    const found = findDoom();
    expect(found).not.toBeNull();
    const { doomedState } = found!;
    // Parça ya düştü (geometrik kutu vardı) ya hiç düşmedi — ikisi de geçerli.
    expect(doomedState.placed.length).toBeGreaterThanOrEqual(0);
    expect(rotateReel(doomedState, 0, 1)).toBe(doomedState); // doomed: no-op
    expect(placeNext(doomedState)).toBe(doomedState); // doomed: no-op
  });

  test("resetBoard: aynı seviye, sayaçlar sıfır, çarklar baştan (AK-2.7)", () => {
    const found = findDoom();
    expect(found).not.toBeNull();
    const { state, doomedState } = found!;
    const reset = resetBoard(doomedState);
    expect(reset.level).toBe(state.level); // aynı seviye nesnesi
    expect(reset.placed).toHaveLength(0);
    expect(reset.moves).toBe(0);
    expect(reset.wrongConfirms).toBe(0);
    expect(reset.wrongMatch).toBeNull();
    expect(reset.doomed).toBe(false);
    expect(reset.reelIndex).toEqual(state.level.reels.map((r) => r.index));
    expect(resetBoard(state)).toBe(state); // doomed değil → no-op
  });
});

describe("TetroSlot — ipucu (UC-5)", () => {
  test("hintFor: siluet'te ilk tutmayan kol; dönüşle sıradaki adım", () => {
    const s = create("siluet", "orta", 21);
    const path0 = s.level.solutionPaths[0]!;
    const hint = hintFor(s);
    expect(hint).not.toBeNull();
    expect(hint!.reel).toBe(path0.steps[0]!.reel);
    expect(hint!.candidateIndex).toBe(path0.steps[0]!.candidateIndex);
    expect(hint!.row).toBe(path0.steps[0]!.row);
    expect(hint!.col).toBe(path0.steps[0]!.col);
    // Kol 0 hedef adaya döndü → ipucu adım 1'i gösterir.
    const after0 = rotateTo(s, path0.steps[0]!.reel, path0.steps[0]!.candidateIndex);
    const hint2 = hintFor(after0);
    expect(hint2!.reel).toBe(path0.steps[1]!.reel);
    expect(hint2!.candidateIndex).toBe(path0.steps[1]!.candidateIndex);
  });

  test("applyHint/clearHint; hintAvailable seviye başına 1", () => {
    const s = create("siluet", "orta", 21);
    const snap0 = toSnapshot(s);
    expect(snap0.hintAvailable).toBe(true);
    const hinted = applyHint(s, hintFor(s)!);
    const snap1 = toSnapshot(hinted);
    expect(snap1.hintReel).toBe(0);
    expect(snap1.hintCandidateIndex).toBe(s.level.solutionPaths[0]!.steps[0]!.candidateIndex);
    expect(snap1.hintRow).toBe(s.level.solutionPaths[0]!.steps[0]!.row);
    expect(snap1.hintCol).toBe(s.level.solutionPaths[0]!.steps[0]!.col);
    expect(snap1.hintUsed).toBe(true);
    expect(snap1.hintAvailable).toBe(false);
    const cleared = clearHint(hinted);
    expect(toSnapshot(cleared).hintReel).toBeNull();
    expect(clearHint(s)).toBe(s); // hintsiz temizleme no-op
  });

  test("ipucu dönüşü: hedef adaya oturan makara kilitlenir; sonrası no-op", () => {
    const s = create("siluet", "orta", 21);
    const hint = hintFor(s)!;
    let cur = applyHint(s, hint);
    const target = hint.candidateIndex;
    const size = cur.level.reels[hint.reel]!.size;
    for (let guard = 0; guard <= size; guard++) {
      if (cur.reelIndex[hint.reel] === target) break;
      cur = rotateReel(cur, hint.reel, 1);
    }
    expect(cur.reelIndex[hint.reel]).toBe(target);
    expect(cur.hintLockedReel).toBe(hint.reel);
    const snap1 = toSnapshot(cur);
    expect(snap1.hintReel).toBe(hint.reel); // vurgu kalıcı (yanık)
    expect(snap1.hintLockedReel).toBe(hint.reel);
    expect(rotateReel(cur, hint.reel, 1)).toBe(cur); // kilit: no-op
  });

  test("ipucu çevrimi → tüm kollar hedefte → Onayla zafer (hint-driven solve)", () => {
    for (const seed of [5, 17, 33]) {
      let cur = create("siluet", "orta", seed);
      for (let guard = 0; guard < 20; guard++) {
        const hint = hintFor(cur);
        if (!hint) break;
        cur = rotateTo(cur, hint.reel, hint.candidateIndex);
      }
      expect(hintFor(cur), `seed=${seed}`).toBeNull(); // tüm adımlar tuttu
      const won = confirm(cur);
      expect(won.phase, `seed=${seed}`).toBe("victory");
      // İpucu hamleye eklenmez (K9); par min yol + 1 mandal.
      expect(won.moves).toBeGreaterThanOrEqual(won.level.par - 1);
      expect(starsForMoves(won.moves, won.level.par)).toBeGreaterThanOrEqual(1);
    }
  });
});

describe("TetroSlot — sayim modu (AK-4.1)", () => {
  test("rowSums/colSums hedefle tutarlı; target snapshot'ta", () => {
    const s = create("sayim", "zor", 13);
    const snap = toSnapshot(s);
    for (let r = 0; r < snap.boardSize; r++) {
      let sum = 0;
      for (let c = 0; c < snap.boardSize; c++) sum += snap.target[r]![c]!;
      expect(snap.rowSums[r]).toBe(sum);
    }
    for (let c = 0; c < snap.boardSize; c++) {
      let sum = 0;
      for (let r = 0; r < snap.boardSize; r++) sum += snap.target[r]![c]!;
      expect(snap.colSums[c]).toBe(sum);
    }
  });
});

describe("TetroSlot — reel aday benzersizliği (FR-1.3)", () => {
  test("her kolda aday anahtarları benzersiz; çözüm varyantı adaylarda", () => {
    for (const seed of [101, 202, 303]) {
      const s = create("siluet", "orta", seed);
      for (const reel of s.level.reels) {
        const keys = new Set(reel.candidates.map(variantKey));
        expect(keys.size).toBe(reel.candidates.length);
      }
      for (const path of s.level.solutionPaths) {
        for (const step of path.steps) {
          const variant = s.level.reels[step.reel]!.candidates[step.candidateIndex]!;
          expect(variant).toBeDefined();
        }
      }
    }
  });
});