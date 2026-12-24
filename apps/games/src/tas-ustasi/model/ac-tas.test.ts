import { describe, expect, test } from "bun:test";
import {
  acTasHintIndex,
  applyAcTasHint,
  clearAcTasHint,
  createAcTas,
  reachableAcTas,
  selectAcTas,
  toAcTasSnapshot,
  undoAcTas,
  type AcTasState,
} from "./ac-tas";
import { Rng } from "./rng";
import { AC_TAS_RULES, KIRIK_RULES } from "./tiers";
import type { Stone } from "./types";

function neighbors(state: AcTasState, index: number): number[] {
  const r = Math.floor(index / state.cols);
  const c = index % state.cols;
  const out: number[] = [];
  if (r > 0) out.push(index - state.cols);
  if (r < state.rows - 1) out.push(index + state.cols);
  if (c > 0) out.push(index - 1);
  if (c < state.cols - 1) out.push(index + 1);
  return out.sort((a, b) => a - b);
}

/** İlk komşuya verilen değer/tuzak ile yazılmış kopya durum. */
function withNeighbor(
  state: AcTasState,
  patch: Partial<Stone>,
  hungryValue = state.hungryValue,
): { state: AcTasState; index: number } {
  const index = neighbors(state, state.hungryIndex)[0]!;
  const board = state.board.map((s, i) =>
    i === index ? { ...(s as Stone), ...patch } : s,
  );
  return { state: { ...state, board, hungryValue }, index };
}

function hungry(state: AcTasState): Stone {
  return state.board[state.hungryIndex]!;
}

describe("Aç Taş Gezgin Bulmaca — komşu yeme, tam hedef, tuzak, geri al (K27)", () => {
  test("tahta dolu, tek aç taş; kademe başlangıç/aşamalar/tuzak sayısı", () => {
    const expected = {
      kolay: { size: 16, start: 2, stages: [10, 15], traps: 1 },
      orta: { size: 25, start: 3, stages: [10, 15, 20], traps: 2 },
      zor: { size: 25, start: 5, stages: [10, 15, 20, 30], traps: 3 },
    } as const;
    for (const tier of ["kolay", "orta", "zor"] as const) {
      const s = createAcTas(tier, 0, new Rng(4));
      expect(s.board).toHaveLength(expected[tier].size);
      expect(s.board.every((x) => x !== null)).toBe(true);
      const hungryStones = s.board.filter((x) => x?.hungry);
      expect(hungryStones).toHaveLength(1);
      expect(hungryStones[0]!.value).toBe(expected[tier].start);
      expect(s.board[0]!.id).toBeGreaterThan(0);
      expect(s.stages).toEqual(expected[tier].stages);
      expect(s.stage).toBe(0);
      expect(s.hunger).toBe(100);
      expect(s.board.filter((x) => x?.trap)).toHaveLength(expected[tier].traps);
      expect(AC_TAS_RULES[tier].traps).toBe(expected[tier].traps);
      expect(hungry(s).trap).toBeUndefined();
    }
    expect(Object.keys(KIRIK_RULES)).toEqual(["kolay", "orta", "zor"]);
  });

  test("AK-27.1: komşu olmayan/aç taşın kendisi yok sayılır; komşu yeme taşır + eski hücre dolar", () => {
    const rng = new Rng(5);
    const s = createAcTas("kolay", 0, rng);
    const adj = neighbors(s, s.hungryIndex);
    expect(reachableAcTas(s).slice().sort((a, b) => a - b)).toEqual(adj);

    const far = s.board
      .map((_, i) => i)
      .find((i) => i !== s.hungryIndex && !adj.includes(i))!;
    expect(selectAcTas(s, far, rng)).toBe(s);
    expect(selectAcTas(s, s.hungryIndex, rng)).toBe(s);

    const target = adj[0]!;
    const targetStone = s.board[target]!;
    const oldValue = s.hungryValue;
    const oldIndex = s.hungryIndex;
    const next = selectAcTas(s, target, rng);
    expect(next).not.toBe(s);
    expect(next.hungryIndex).toBe(target);
    expect(next.hungryValue).toBe(
      targetStone.trap ? oldValue - targetStone.value : oldValue + targetStone.value,
    );
    // Eski hücre torbadan tuzaksız yeni taşla dolar; aç taş oradan çıkmıştır.
    const refill = next.board[oldIndex]!;
    expect(refill.hungry).toBeUndefined();
    expect(refill.trap).toBeUndefined();
    expect(next.board[target]!.hungry).toBe(true);
    expect(next.board.filter((x) => x?.hungry)).toHaveLength(1);
    expect(next.score).toBe(s.score + 10);
  });

  test("AK-27.2: tam eşitlik aşamayı ilerletir, aşma ilerletmez", () => {
    const rng = new Rng(7);
    const base = createAcTas("kolay", 0, rng);
    // af=7, komşu 3 → 10 (aşama 1 hedefi) tam iner.
    const exact = withNeighbor(base, { value: 3, trap: false }, 7);
    const afterExact = selectAcTas(exact.state, exact.index, rng);
    expect(afterExact.hungryValue).toBe(10);
    expect(afterExact.stage).toBe(1);
    // af=7, komşu 5 → 12: aşma aşamayı tamamlamaz.
    const over = withNeighbor(base, { value: 5, trap: false }, 7);
    const afterOver = selectAcTas(over.state, over.index, rng);
    expect(afterOver.hungryValue).toBe(12);
    expect(afterOver.stage).toBe(0);
  });

  test("AK-27.3: tuzak taş af−v yapar + açlık −25; af<1 ise reddedilir", () => {
    const rng = new Rng(9);
    const base = createAcTas("kolay", 0, rng);
    const trap = withNeighbor(base, { value: 2, trap: true }, 12);
    const afterTrap = selectAcTas(trap.state, trap.index, rng);
    expect(afterTrap.hungryValue).toBe(10);
    expect(afterTrap.hunger).toBe(75);
    expect(afterTrap.wrongFlash).toBe(base.wrongFlash + 1);
    expect(afterTrap.stage).toBe(1);

    const tooSmall = withNeighbor(base, { value: 2, trap: true }, 1);
    expect(selectAcTas(tooSmall.state, tooSmall.index, rng)).toBe(tooSmall.state);
    expect(tooSmall.state.hunger).toBe(100);
  });

  test("AK-27.4: zafer son aşamaya tam iniş; açlık 0 = kayıp", () => {
    const rng = new Rng(11);
    let s = createAcTas("kolay", 0, rng);
    for (let step = 0; step < 20 && s.phase === "playing"; step++) {
      const idx = acTasHintIndex(s);
      expect(idx).not.toBeNull();
      s = selectAcTas(s, idx!, rng);
    }
    expect(s.phase).toBe("victory");
    expect(s.hungryValue).toBe(15);
    expect(s.hunger).toBe(100);
    expect(s.stars).toBe(3);
    expect(s.lastGain).toBeGreaterThan(10);

    const base = createAcTas("kolay", 0, rng);
    const trap = withNeighbor(base, { value: 1, trap: true }, 5);
    const dying = selectAcTas({ ...trap.state, hunger: 25 }, trap.index, rng);
    expect(dying.phase).toBe("gameover");
    expect(dying.hunger).toBe(0);
  });

  test("AK-27.5: tanık rota (ipucu) komşudur, tanık hücreler tuzaksız; 20 tohum × 3 kademe zafer", () => {
    for (const tier of ["kolay", "orta", "zor"] as const) {
      for (let seed = 1; seed <= 20; seed++) {
        const rng = new Rng(seed * 13);
        let s = createAcTas(tier, 0, rng);
        const seen: number[] = [];
        for (let step = 0; step < 20 && s.phase === "playing"; step++) {
          const idx = acTasHintIndex(s);
          expect(idx, `${tier}/${seed}/${step}`).not.toBeNull();
          expect(reachableAcTas(s)).toContain(idx!);
          expect(s.board[idx!]!.trap).toBeUndefined();
          seen.push(idx!);
          s = selectAcTas(s, idx!, rng);
        }
        expect(s.phase, `${tier}/seed ${seed}`).toBe("victory");
        expect(s.hunger).toBe(100);
        expect(s.stars).toBe(3);
        expect(new Set(seen).size).toBe(seen.length);
      }
    }
  });

  test("AK-27.6: geri al durumu geri getirir, açlık −25 kalır; tanık dışı ipucu yok", () => {
    const rng = new Rng(13);
    const s = createAcTas("kolay", 0, rng);
    const snap0 = toAcTasSnapshot(s);
    expect(snap0.canUndo).toBe(false);
    expect(snap0.hintIndex).toBeNull();
    expect(snap0.hintAvailable).toBe(true);
    expect(acTasHintIndex(s)).not.toBeNull();
    expect(undoAcTas(s)).toBe(s);

    // Tanık dışına sap: ipucu kaybolur.
    const offIndex = reachableAcTas(s).find((i) => i !== acTasHintIndex(s))!;
    const off = selectAcTas(s, offIndex, rng);
    expect(acTasHintIndex(off)).toBeNull();
    expect(toAcTasSnapshot(off).hintAvailable).toBe(false);

    const undone = undoAcTas(off);
    expect(undone.hungryIndex).toBe(s.hungryIndex);
    expect(undone.hungryValue).toBe(s.hungryValue);
    expect(undone.stage).toBe(s.stage);
    expect(undone.score).toBe(s.score);
    expect(undone.board).toEqual(s.board);
    expect(undone.hunger).toBe(75);
    expect(acTasHintIndex(undone)).toBe(acTasHintIndex(s));
    expect(toAcTasSnapshot(undone).canUndo).toBe(false);

    // Açlık 25 iken geri al → 0 = kayıp.
    const last = selectAcTas({ ...s, hunger: 25 }, offIndex, rng);
    const dead = undoAcTas(last);
    expect(dead.phase).toBe("gameover");
    expect(dead.hunger).toBe(0);
  });

  test("ipucu durumu: uygula/temizle, adım başına 1, yemede yenilenir", () => {
    const rng = new Rng(15);
    const s = createAcTas("kolay", 0, rng);
    const idx = acTasHintIndex(s)!;
    const hinted = applyAcTasHint(s, idx);
    expect(hinted.hintIndex).toBe(idx);
    expect(hinted.hintUsedThisStep).toBe(true);
    expect(toAcTasSnapshot(hinted).hintAvailable).toBe(false);
    expect(clearAcTasHint(hinted).hintIndex).toBeNull();

    const eaten = selectAcTas(hinted, idx, rng);
    expect(eaten.hintIndex).toBeNull();
    expect(eaten.hintUsedThisStep).toBe(false);
    expect(toAcTasSnapshot(eaten).hintAvailable).toBe(true);
  });

  test("determinizm: aynı tohum aynı tahta + tanık rota", () => {
    expect(createAcTas("orta", 0, new Rng(42))).toEqual(
      createAcTas("orta", 0, new Rng(42)),
    );
    const a = createAcTas("zor", 3, new Rng(77));
    const b = createAcTas("zor", 3, new Rng(77));
    expect(a.board).toEqual(b.board);
    expect(acTasHintIndex(a)).toBe(acTasHintIndex(b));
  });
});
