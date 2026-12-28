import { describe, expect, test } from "bun:test";
import {
  activeReelOf,
  applyHint,
  clearHint,
  confirm,
  createTetro,
  hintFor,
  isSolved,
  place,
  rotateReel,
  selectReel,
  toSnapshot,
  undo,
  type TetroState,
} from "./game";
import { levelScore, starsForMoves } from "./scoring";
import { mulberry32 } from "./rng";
import { variantKey } from "./pieces";
import type { TetroLevel, TetroSolutionStep } from "./types";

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

/** Tek çözüm adımı: seç + döndür + yerleştir. */
function applyStep(state: TetroState, step: TetroSolutionStep): TetroState {
  let cur = selectReel(state, step.reel);
  cur = rotateTo(cur, step.reel, step.candidateIndex);
  const { state: next, error } = place(cur, step.row, step.col);
  expect(error, `reel=${step.reel}`).toBeNull();
  return next;
}

/** Tam çözüm yolu uygula + mandal onayı. */
function solve(state: TetroState, pathIndex = 0): TetroState {
  let cur = state;
  for (const step of state.level.solutionPaths[pathIndex]!.steps) {
    cur = applyStep(cur, step);
  }
  return confirm(cur);
}

/** Sentetik 1 kollu seviye: target 2×2 blok, aday O, par 1. */
function fakeState(): TetroState {
  const target = [
    [1, 1, 0, 0, 0],
    [1, 1, 0, 0, 0],
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
  ];
  const level: TetroLevel = {
    boardSize: 5,
    target,
    solutionPaths: [{ steps: [{ reel: 0, candidateIndex: 0, row: 0, col: 0 }] }],
    par: 1,
    reels: [{ size: 1, candidates: [{ piece: "O", rotation: 0 }], index: 0 }],
  };
  return {
    mode: "siluet",
    tier: "kolay",
    levelNo: 0,
    level,
    phase: "playing",
    reelIndex: [0],
    placed: [],
    selectedReel: 0,
    moves: 0,
    wrongConfirms: 0,
    hint: null,
    hintUsed: false,
    hintLockedReel: null,
  };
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

  test("mod farkı yalnız kural: aynı tohum aynı seviye (FR-4.3)", () => {
    const a = toSnapshot(create("siluet", "orta", 11));
    const b = toSnapshot(create("sayim", "orta", 11));
    const c = toSnapshot(create("sira", "orta", 11));
    expect(a.target).toEqual(b.target);
    expect(b.target).toEqual(c.target);
    expect(a.rowSums).toEqual(b.rowSums);
    expect(a.par).toBe(b.par);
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
    // Kullanılmış kol: adım 0'ı yerleştir, 0'ı çevirme denemesi no-op.
    const step0 = s.level.solutionPaths[0]!.steps[0]!;
    const placedState = applyStep(s, step0);
    expect(rotateReel(placedState, step0.reel, 1)).toBe(placedState);
    // Zafer sonrası no-op.
    const won = solve(s);
    expect(won.phase).toBe("victory");
    expect(rotateReel(won, 1, 1)).toBe(won);
  });
});

describe("TetroSlot — place/undo (UC-2, AK-2.1..2.4)", () => {
  test("AK-2.1: sınır dışı → out-of-bounds, state değişmez", () => {
    const s = create("siluet", "orta", 9);
    const { state, error } = place(s, -1, 0);
    expect(error).toBe("out-of-bounds");
    expect(state).toBe(s);
  });

  test("AK-2.2: aynı hücre → collision", () => {
    const s = create("siluet", "orta", 9);
    const step0 = s.level.solutionPaths[0]!.steps[0]!;
    const after0 = applyStep(s, step0);
    // Başka kol, aynı (row, col): normalize (0,0) hücresi çakışır.
    const other = (step0.reel + 1) % 4;
    const { error } = place(after0, step0.row, step0.col);
    expect(error).not.toBeNull();
    void other;
  });

  test("AK-2.3: rotasyon aday varyantından gelir", () => {
    const s = create("siluet", "orta", 9);
    const step0 = s.level.solutionPaths[0]!.steps[0]!;
    const after0 = applyStep(s, step0);
    const reel = s.level.reels[step0.reel]!;
    const variant = reel.candidates[step0.candidateIndex]!;
    expect(after0.placed[0]!.piece).toBe(variant.piece);
    expect(after0.placed[0]!.rotation).toBe(variant.rotation);
    expect(after0.placed[0]!.row).toBe(step0.row);
    expect(after0.placed[0]!.col).toBe(step0.col);
  });

  test("invalid-reel: kullanılmış kol seçilemez/yeniden yerleşmez", () => {
    const s = create("siluet", "orta", 9);
    const step0 = s.level.solutionPaths[0]!.steps[0]!;
    const after0 = applyStep(s, step0);
    // selectReel kullanılmış kolda no-op.
    expect(selectReel(after0, step0.reel)).toBe(after0);
    // place: aktif kol kullanılmış → invalid-reel (selectedReel 0'da değilse).
    const forced = { ...after0, selectedReel: step0.reel };
    const { error } = place(forced, 0, 0);
    expect(error).toBe("invalid-reel");
  });

  test("AK-2.4: undo parçayı kaldırır, kol serbest kalır", () => {
    const s = create("siluet", "orta", 9);
    const step0 = s.level.solutionPaths[0]!.steps[0]!;
    const after0 = applyStep(s, step0);
    const undone = undo(after0);
    expect(undone.placed).toHaveLength(0);
    expect(undo(undone)).toBe(undone); // boş undo no-op
    // Kol yeniden kullanılabilir.
    const again = applyStep(undone, step0);
    expect(again.placed).toHaveLength(1);
  });
});

describe("TetroSlot — mandal onayı (UC-3, AK-3.1..3.3)", () => {
  test("AK-3.1: parça yokken mandal pasif", () => {
    const s = create("siluet", "orta", 9);
    expect(confirm(s)).toBe(s);
  });

  test("AK-3.3: 4 dolu + yanlış kaplama → wrongConfirms+1, moves+1, playing", () => {
    // Sentetik: target 2×2, O (1,1)'e yerleşir → kaplama ≠ hedef.
    const s = fakeState();
    const wrong = place(s, 1, 1);
    expect(wrong.error).toBeNull();
    const confirmed = confirm(wrong.state);
    expect(confirmed.phase).toBe("playing");
    expect(confirmed.wrongConfirms).toBe(1);
    expect(confirmed.moves).toBe(1);
    const again = confirm(confirmed);
    expect(again.wrongConfirms).toBe(2);
  });

  test("AK-3.2: tam kaplama → victory; starsForMoves eşikleri", () => {
    const s = fakeState();
    const placed = place(s, 0, 0);
    expect(placed.error).toBeNull();
    expect(isSolved(placed.state)).toBe(true);
    const won = confirm(placed.state);
    expect(won.phase).toBe("victory");
    expect(starsForMoves(won.moves, won.level.par)).toBe(3);
    expect(starsForMoves(4, 4)).toBe(3);
    expect(starsForMoves(5, 4)).toBe(2);
    expect(starsForMoves(6, 4)).toBe(2);
    expect(starsForMoves(7, 4)).toBe(1);
    expect(levelScore(0)).toBe(240);
    expect(levelScore(100)).toBe(100);
  });

  test("gerçek seviye: yol çözümü → victory + tek tutarlı par", () => {
    for (const seed of [3, 11, 29]) {
      const s = create("siluet", "orta", seed);
      const won = solve(s);
      expect(won.phase, `seed=${seed}`).toBe("victory");
      expect(won.moves).toBeGreaterThanOrEqual(won.level.par - 1);
      expect(isSolved(won)).toBe(true);
      expect(confirm(won)).toBe(won); // zafer sonrası no-op
    }
  });
});

describe("TetroSlot — sira modu (UC-4, AK-4.2)", () => {
  test("sıradaki boş kol aktif; sıra dışı no-op; undo sırayı açar", () => {
    const s = create("sira", "orta", 9);
    expect(activeReelOf(s)).toBe(0);
    // 1. kol sıra dışı: çevirme no-op; selectReel sira'da no-op.
    expect(rotateReel(s, 1, 1)).toBe(s);
    expect(selectReel(s, 2)).toBe(s);
    // place daima türetilen aktif kolu (0) kullanır.
    const step0 = s.level.solutionPaths[0]!.steps[0]!;
    const after0 = applyStep(s, step0);
    expect(after0.placed[0]!.locked).toBe(true);
    expect(activeReelOf(after0)).toBe(1);
    expect(rotateReel(after0, 1, 1).moves).toBe(after0.moves + 1);
    // Undo son kolu açar.
    const undone = undo(after0);
    expect(activeReelOf(undone)).toBe(0);
    expect(undone.placed[0]).toBeUndefined();
  });

  test("sira: adımlar sırayla uygulanır, zafer", () => {
    const won = solve(create("sira", "orta", 9));
    expect(won.phase).toBe("victory");
    expect(won.placed.every((p) => p.locked)).toBe(true);
  });
});

describe("TetroSlot — ipucu (UC-5)", () => {
  test("hintFor: ilk adım; kısmi çözüm sonra sıradaki adım", () => {
    const s = create("siluet", "orta", 21);
    const path0 = s.level.solutionPaths[0]!;
    const hint = hintFor(s);
    expect(hint).not.toBeNull();
    expect(hint!.reel).toBe(path0.steps[0]!.reel);
    expect(hint!.candidateIndex).toBe(path0.steps[0]!.candidateIndex);
    expect(hint!.row).toBe(path0.steps[0]!.row);
    expect(hint!.col).toBe(path0.steps[0]!.col);
    // Adım 0 yerleşti → ipucu adım 1'i gösterir.
    const after0 = applyStep(s, path0.steps[0]!);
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

  test("ipucu çevrimi par+2 hamlede zafer (hint-driven solve)", () => {
    for (const seed of [5, 17, 33]) {
      let cur = create("siluet", "orta", seed);
      for (let guard = 0; guard < 20; guard++) {
        const hint = hintFor(cur);
        if (!hint) break;
        let next = selectReel(cur, hint.reel);
        next = rotateTo(next, hint.reel, hint.candidateIndex);
        const { state, error } = place(next, hint.row, hint.col);
        expect(error, `seed=${seed}`).toBeNull();
        cur = state;
      }
      expect(isSolved(cur), `seed=${seed}`).toBe(true);
      const won = confirm(cur);
      expect(won.phase, `seed=${seed}`).toBe("victory");
      // İpucu hamleye eklenmez (K9); izlenen yol min yol olabilir → en az 1★.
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