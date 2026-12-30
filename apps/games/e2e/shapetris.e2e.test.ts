/**
 * TetroVizyon e2e — 3 mod × 3 kademe, gerçek UI.
 *
 * Bot: O-parçası stratejisi — yalnız temiz 2×2 yeşil blokları doldurur, diğer
 * parçaları bordüre atar; bordür dolunca oyunun `requestBorderClear` ipucunu kullanır.
 * Çözücü: hedefi 12×12'de (mavi serbest) exact-cover ile planlar, gelen parçaları
 * bekleyip yerleştirir; bordür dolunca `requestBorderClear`; satır/sütun temizliği
 * yeşil sildiyse planı yeniden çizer. Kampanya Kolay + Günlük/Sonsuz tüm kademeler
 * tam çözülür; kampanya Orta/Zor (sunset resimler) smoke.
 *
 * Çalıştırma: DD_E2E=1 bun test apps/games/e2e/shapetris.e2e.test.ts
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import type { Browser, Page } from "playwright-core";
import { PIECES, rotateCW, type PieceMatrix } from "../src/shapetris/model/pieces";
import { BASE, launchBrowser, sleep } from "./lib";

const RUN = process.env.DD_E2E === "1";

interface Cell {
  kind: "blue" | "red" | "green";
  filled: boolean;
}
interface Snap {
  board: Cell[][];
  tray: Array<{ tileId: number; rotation: number }>;
  boardVersion: number;
  levelNo: number;
  mode: string;
  difficulty: number;
  phase: string;
  elapsed: number;
  dailyHour: number | null;
  dailyReward: boolean;
}
interface Bridge {
  getSnapshot(): Snap;
  placePiece(slot: number, x: number, y: number): boolean;
  rotateSlot(slot: number): void;
  requestBorderClear(): Promise<boolean>;
}

const snap = (page: Page): Promise<Snap> =>
  page.evaluate(() => (window as unknown as { __shapetris: Bridge }).__shapetris.getSnapshot());

const coins = (page: Page): Promise<number> =>
  page.evaluate(() => {
    try {
      return Number(JSON.parse(localStorage.getItem("bc.profile") ?? "{}").coins ?? 0);
    } catch {
      return 0;
    }
  });

function matrixOf(piece: { tileId: number; rotation: number }): PieceMatrix {
  let m = PIECES[piece.tileId]!;
  for (let r = 0; r < piece.rotation % 4; r++) m = rotateCW(m);
  return m;
}

const isO = (m: PieceMatrix): boolean =>
  m.length === 2 && m[0]?.length === 2 && m.every((row) => row.every(Boolean));

/** İlk temiz 2×2 yeşil blok (tamamı boş + en az bir yeşil). */
function target(s: Snap): { x: number; y: number } | null {
  for (let y = 2; y <= 8; y += 2) {
    for (let x = 2; x <= 8; x += 2) {
      const cells = [
        [x, y],
        [x + 1, y],
        [x, y + 1],
        [x + 1, y + 1],
      ] as const;
      if (!cells.every(([cx, cy]) => s.board[cy]?.[cx]?.kind === "green")) continue;
      if (!cells.every(([cx, cy]) => s.board[cy]?.[cx]?.filled === false)) continue;
      return { x, y };
    }
  }
  return null;
}

/** Boş bir bordür yerleşimi — YALNIZ mavi hücreler (yeşil/kırmızıya dokunmaz). */
function waste(s: Snap, tileId: number): { rot: number; x: number; y: number } | null {
  for (let rot = 0; rot < 4; rot++) {
    let m = PIECES[tileId]!;
    for (let i = 0; i < rot; i++) m = rotateCW(m);
    const h = m.length;
    const w = m[0]?.length ?? 0;
    for (const y of [0, 10]) {
      if (y + h > 12) continue;
      for (let x = 0; x + w <= 12; x++) {
        let free = true;
        for (let j = 0; j < h && free; j++) {
          for (let i = 0; i < w; i++) {
            const cell = s.board[y + j]?.[x + i];
            if (!m[j]![i]) continue;
            if (!cell || cell.filled || cell.kind !== "blue") {
              free = false;
              break;
            }
          }
        }
        if (free) return { rot, x, y };
      }
    }
  }
  return null;
}

async function place(
  page: Page,
  slot: number,
  rot: number,
  x: number,
  y: number,
): Promise<boolean> {
  return page.evaluate(
    ({ slot, rot, x, y }) => {
      const api = (window as unknown as { __shapetris: Bridge }).__shapetris;
      const cur = api.getSnapshot().tray[slot]?.rotation ?? 0;
      const steps = (rot - (cur % 4) + 4) % 4;
      for (let i = 0; i < steps; i++) api.rotateSlot(slot);
      return api.placePiece(slot, x, y);
    },
    { slot, rot, x, y },
  );
}

/** Bot: hedef varsa O yerleştir, yoksa parçayı bordüre at. */
async function play(page: Page, maxActions: number): Promise<Snap> {
  let s = await snap(page);
  for (let a = 0; a < maxActions; a++) {
    if (s.phase !== "playing") return s;
    let acted = false;
    for (const slot of [0, 1]) {
      const t = s.tray[slot];
      if (!t) continue;
      const m = matrixOf(t);
      if (isO(m)) {
        const b = target(s);
        if (b && (await place(page, slot, t.rotation % 4, b.x, b.y))) {
          acted = true;
          break;
        }
      } else {
        const w = waste(s, t.tileId);
        if (w && (await place(page, slot, w.rot, w.x, w.y))) {
          acted = true;
          break;
        }
      }
    }
    if (!acted) {
      // Bordür doldu: oyunun kendi ipucu API'siyle kenarı temizle (sonsuz atık alanı).
      const cleared = await page.evaluate(() =>
        (window as unknown as { __shapetris: Bridge }).__shapetris.requestBorderClear(),
      );
      if (!cleared) return s;
    }
    s = await snap(page);
    s = await snap(page);
  }
  return s;
}

interface Placement {
  tileId: number;
  rot: number;
  x: number;
  y: number;
  cells: Array<[number, number]>;
}

/** Tüm parça/rotasyonlar (tekilleştirilmiş) — planlayıcı için. */
const ORIENTATIONS: Array<{ tileId: number; rot: number; m: PieceMatrix }> = (() => {
  const out: Array<{ tileId: number; rot: number; m: PieceMatrix }> = [];
  PIECES.forEach((base, tileId) => {
    let m = base;
    const seen = new Set<string>();
    for (let rot = 0; rot < 4; rot++) {
      const key = JSON.stringify(m);
      if (!seen.has(key)) {
        seen.add(key);
        out.push({ tileId, rot, m });
      }
      m = rotateCW(m);
    }
  });
  return out;
})();

/**
 * 12×12'de yeşilleri kapat: mavi serbest, kırmızı yasak.
 * İlk boş yeşile odaklı exact-cover DFS; bulunamazsa null.
 */
function planTiling(s: Snap, cap = 200000): Placement[] | null {
  const greens: Array<[number, number]> = [];
  for (let y = 0; y < 12; y++) {
    for (let x = 0; x < 12; x++) {
      const c = s.board[y]?.[x];
      if (c?.kind === "green" && !c.filled) greens.push([y, x]);
    }
  }
  if (greens.length === 0) return [];
  const filled = s.board.map((row) => row.map((c) => c.filled));
  const allowed = (y: number, x: number): boolean => {
    const c = s.board[y]?.[x];
    return !!c && c.kind !== "red" && !filled[y]![x];
  };
  let nodes = 0;
  const plan: Placement[] = [];
  const dfs = (): boolean => {
    if (++nodes > cap) throw new Error("cap");
    const first = greens.find(([y, x]) => !filled[y]![x]);
    if (!first) return true;
    const [fy, fx] = first;
    for (const { tileId, rot, m } of ORIENTATIONS) {
      const h = m.length;
      const w = m[0]?.length ?? 0;
      for (let oy = 0; oy < h; oy++) {
        for (let ox = 0; ox < w; ox++) {
          if (!m[oy]![ox]) continue;
          const sy = fy - oy;
          const sx = fx - ox;
          if (sy < 0 || sx < 0 || sy + h > 12 || sx + w > 12) continue;
          const cells: Array<[number, number]> = [];
          let ok = true;
          for (let j = 0; j < h && ok; j++) {
            for (let i = 0; i < w; i++) {
              if (!m[j]![i]) continue;
              const y = sy + j;
              const x = sx + i;
              if (!allowed(y, x) || filled[y]![x]) {
                ok = false;
                break;
              }
              cells.push([y, x]);
            }
          }
          if (!ok) continue;
          for (const [y, x] of cells) filled[y]![x] = true;
          plan.push({ tileId, rot, x: sx, y: sy, cells });
          if (dfs()) return true;
          plan.pop();
          for (const [y, x] of cells) filled[y]![x] = false;
        }
      }
    }
    return false;
  };
  try {
    return dfs() ? plan.slice() : null;
  } catch {
    return null;
  }
}

const borderClear = (page: Page): Promise<boolean> =>
  page.evaluate(
    () => (window as unknown as { __shapetris: Bridge }).__shapetris.requestBorderClear(),
  );

/**
 * Border + satır/sütun silme farkındalıklı çözücü:
 * - Plan: 12×12'de yeşilleri mavi kenar serbestliğiyle kapat.
 * - Gelen parçalardan plan tipini bekle; yoksa bordüre at (atık).
 * - Bordür dolunca / plan çakışınca `requestBorderClear`.
 * - Satır/sütun temizliği yeşil sildiyse planı yeniden çiz.
 */
async function solveGenerated(page: Page, maxActions: number): Promise<Snap> {
  let s = await snap(page);
  for (let a = 0; a < maxActions; a++) {
    if (s.phase !== "playing") return s;
    const plan = planTiling(s);
    if (plan === null) {
      if (!(await borderClear(page))) return s;
      s = await snap(page);
      continue;
    }
    let placed = false;
    for (const piece of plan) {
      const slot = s.tray.findIndex((t) => t && t.tileId === piece.tileId);
      if (slot === -1) continue;
      if (await place(page, slot, piece.rot, piece.x, piece.y)) {
        placed = true;
        break;
      }
      // Bordürdeki atık planın mavi hücresini kapatmış olabilir → temizle.
      if (!(await borderClear(page))) return s;
      break;
    }
    if (placed) {
      s = await snap(page);
      continue;
    }
    // Plandaki tip tepside yok → bir slotu bordüre at.
    let wasted = false;
    for (const slot of [0, 1]) {
      const t = s.tray[slot];
      if (!t) continue;
      const w = waste(s, t.tileId);
      if (w && (await place(page, slot, w.rot, w.x, w.y))) {
        wasted = true;
        break;
      }
    }
    if (!wasted && !(await borderClear(page))) return s;
    s = await snap(page);
  }
  return s;
}

async function openHub(page: Page, forceLocks: boolean): Promise<void> {
  await page.addInitScript(
    ({ force }) => {
      localStorage.setItem("shapetris.tutorialDone", "1");
      if (force) localStorage.setItem("bc.dev.forceLocks", "1");
    },
    { force: forceLocks },
  );
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.locator(".game-card", { hasText: "TetroVizyon" }).click();
}

const modeCard = (page: Page, modeLabel: string) =>
  page.locator("ion-card").filter({ has: page.locator("ion-card-title", { hasText: modeLabel }) });

async function launch(page: Page, modeLabel: string, tier: string): Promise<void> {
  const card = modeCard(page, modeLabel);
  await card.locator("ion-button[size=small]", { hasText: tier }).click();
  if (modeLabel === "Günlük Puzzle") {
    // K36: günlük kademe butonu seçer; oyunu ana buton (Devam) başlatır.
    await page.waitForTimeout(150);
    await card.locator("ion-button[expand=block]").click();
  }
  await page.waitForFunction(() => Boolean((window as unknown as { __shapetris?: unknown }).__shapetris), null, {
    timeout: 20000,
  });
  await page.waitForFunction(
    () => {
      const s = (window as unknown as { __shapetris: Bridge }).__shapetris.getSnapshot();
      return s.board.length > 0;
    },
    null,
    { timeout: 20000 },
  );
}

const COMBOS: Array<{
  mode: string;
  label: string;
  tier: string;
  difficulty: number;
  complete: boolean;
  coins: number;
}> = [
  { mode: "campaign", label: "Kampanya", tier: "Kolay", difficulty: 0, complete: true, coins: 0 }, // K9: kolay 2 bölümde 1
  { mode: "campaign", label: "Kampanya", tier: "Orta", difficulty: 1, complete: false, coins: 0 },
  { mode: "campaign", label: "Kampanya", tier: "Zor", difficulty: 2, complete: false, coins: 0 },
  { mode: "daily", label: "Günlük Puzzle", tier: "Kolay", difficulty: 0, complete: true, coins: 5 },
  { mode: "daily", label: "Günlük Puzzle", tier: "Orta", difficulty: 1, complete: true, coins: 5 },
  { mode: "daily", label: "Günlük Puzzle", tier: "Zor", difficulty: 2, complete: true, coins: 5 },
  { mode: "endless", label: "Sonsuz Mod", tier: "Kolay", difficulty: 0, complete: true, coins: 0 }, // K9
  { mode: "endless", label: "Sonsuz Mod", tier: "Orta", difficulty: 1, complete: true, coins: 1 },
  { mode: "endless", label: "Sonsuz Mod", tier: "Zor", difficulty: 2, complete: true, coins: 2 }, // K9: zor → 2
];

const suite = RUN ? describe : describe.skip;

suite("TetroVizyon e2e — mod × kademe + coin", () => {
  let browser: Browser;

  beforeAll(async () => {
    browser = await launchBrowser();
  });

  afterAll(async () => {
    await browser?.close();
  });

  for (const combo of COMBOS) {
    test(
      `${combo.mode}/${combo.tier}: ${combo.complete ? "bölüm 0 tamamlanır" : "smoke"}`,
      async () => {
        const context = await browser.newContext();
        const page = await context.newPage();
        // K19: TetroVizyon ipuçları artık coin'li (kenar temizleme 1 coin) — çözücü için bakiye seed.
        await page.addInitScript(() =>
          localStorage.setItem("bc.profile", JSON.stringify({ coins: 500 })),
        );
        const errors: string[] = [];
        page.on("pageerror", (e) => errors.push(String(e).slice(0, 160)));
        try {
          await openHub(page, false);
          await launch(page, combo.label, combo.tier);
          const start = await snap(page);
          expect(start.mode).toBe(combo.mode);
          expect(start.difficulty).toBe(combo.difficulty);
          expect(start.phase).toBe("playing");

          const end = combo.complete ? await solveGenerated(page, 900) : await play(page, 30);
          expect(errors).toEqual([]);
          if (combo.complete) {
            expect(end.phase).toBe("victory");
            expect(await coins(page)).toBeGreaterThanOrEqual(combo.coins);
          } else {
            // Hedef O-döşenebilir değil: oyun akışı çökmemeli, tahta mutasyona uğramalı.
            expect(end.boardVersion).toBeGreaterThan(start.boardVersion);
          }
        } finally {
          await context.close();
        }
      },
      180000,
    );
  }

  test("K36: günlük 24 saatlik seri — saat kilidi, Sonraki, ilerleme kaydı", async () => {
    const context = await browser.newContext();
    const page = await context.newPage();
    try {
      await page.addInitScript(() => {
        localStorage.setItem("bc.profile", JSON.stringify({ coins: 500 }));
        localStorage.setItem("bc.dev.dailyHour", "5");
      });
      await openHub(page, false);
      const card = modeCard(page, "Günlük Puzzle");
      expect(await card.locator(".daily-slot").count()).toBe(24);
      expect(await card.locator(".daily-slot.is-locked").count()).toBe(18);
      expect(await card.locator(".daily-slot:not(.is-locked)").count()).toBe(6);
      expect((await card.locator(".hub-card__tiers").innerText()).replace(/\s+/g, " ")).toContain("Kolay 0/24");

      await launch(page, "Günlük Puzzle", "Kolay");
      const start = await snap(page);
      expect(start.mode).toBe("daily");
      expect(start.dailyHour).toBe(5);
      expect(start.levelNo).toBe(0);
      expect(start.dailyReward).toBe(true);

      const end = await solveGenerated(page, 900);
      expect(end.phase).toBe("victory");
      await page.waitForSelector(".level-end", { timeout: 5000 });
      expect(await page.locator("[data-level-end-coins]").getAttribute("data-level-end-coins")).toBe("5");
      await page.locator(".level-end .game-btn", { hasText: "Sonraki" }).click();
      await page.waitForFunction(
        () => {
          const s = (window as unknown as { __shapetris: Bridge }).__shapetris.getSnapshot();
          return s.levelNo === 1 && s.phase === "playing";
        },
        null,
        { timeout: 10000 },
      );
      const next = await snap(page);
      expect(next.levelNo).toBe(1);
      expect(next.dailyReward).toBe(false);

      // Hub'a dön: ilk yuva çözüldü işaretli, sayaç 1/24, kilit kalkmamış.
      await page.goto(BASE, { waitUntil: "networkidle" });
      await page.locator(".game-card", { hasText: "TetroVizyon" }).click();
      const card2 = modeCard(page, "Günlük Puzzle");
      expect(await card2.locator(".daily-slot.is-solved").count()).toBe(1);
      expect((await card2.locator(".hub-card__tiers").innerText()).replace(/\s+/g, " ")).toContain("Kolay 1/24");
    } finally {
      await context.close();
    }
  }, 180000);

  test("kilit kuralı: forceLocks prod kuralını uygular, dev'de açık", async () => {
    const disabled = async (page: Page, modeLabel: string, tier: string): Promise<boolean> =>
      modeCard(page, modeLabel)
        .locator("ion-button[size=small]", { hasText: tier })
        .evaluate((el) => el.hasAttribute("disabled"));

    const forced = await browser.newContext();
    const forcedPage = await forced.newPage();
    try {
      await openHub(forcedPage, true);
      expect(await disabled(forcedPage, "Kampanya", "Orta")).toBe(true);
      expect(await disabled(forcedPage, "Günlük Puzzle", "Orta")).toBe(true);
      expect(await disabled(forcedPage, "Sonsuz Mod", "Kolay")).toBe(true);
    } finally {
      await forced.close();
    }

    const dev = await browser.newContext();
    const devPage = await dev.newPage();
    try {
      await openHub(devPage, false);
      expect(await disabled(devPage, "Kampanya", "Orta")).toBe(false);
      expect(await disabled(devPage, "Günlük Puzzle", "Orta")).toBe(false);
      expect(await disabled(devPage, "Sonsuz Mod", "Kolay")).toBe(false);
    } finally {
      await dev.close();
    }
  }, 60000);
});
