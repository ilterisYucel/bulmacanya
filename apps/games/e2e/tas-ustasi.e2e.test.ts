/**
 * Denktaş (tas-ustasi) e2e — 3 mod × 3 kademe (Zincir/Kırık Tablet/Aç Taş) + kilit +
 * ders + ipucu/coin + geri alma + tıklama/açlık kaybı.
 *
 * Çalıştırma: DD_E2E=1 bun test apps/games/e2e/tas-ustasi.e2e.test.ts
 */
import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import type { Browser, BrowserContext, Page } from "playwright-core";
import { BASE, launchBrowser } from "./lib";

const RUN = process.env.DD_E2E === "1";

interface Snap {
  mode: "zincir" | "kirik-tas" | "ac-tas";
  tier: "kolay" | "orta" | "zor";
  levelNo: number;
  phase: "playing" | "victory" | "gameover";
  score: number;
  stars: number;
  clicks: number;
  clickLimit: number;
  canUndo: boolean;
  hintAvailable: boolean;
  hintUsedThisStep: boolean;
  showTutorial: boolean;
  // zincir (matris labirenti)
  target?: number;
  cols?: number;
  rows?: number;
  cells?: ({ kind: "number"; value: number } | { kind: "operator"; op: "add" | "sub" })[];
  accumulator?: number | null;
  path?: number[];
  hintPath?: number[] | null;
  // kırık tablet (K25)
  rowTargets?: number[];
  colTargets?: number[];
  rowResults?: number[];
  colResults?: number[];
  rowSide?: ("left" | "right")[];
  colSide?: ("top" | "bottom")[];
  deadCells?: number[];
  hintOp?: number | null;
  // ac (K27)
  board?: ({ id: number; value: number; hungry?: boolean; trap?: boolean } | null)[];
  hungryIndex?: number;
  hungryValue?: number;
  hungryGoal?: number;
  stages?: number[];
  stage?: number;
  hunger?: number;
  reachable?: number[];
  hintIndex?: number | null;
}

interface Bridge {
  getSnapshot(): Snap;
  selectStone(index: number): void;
  flipOperator(index: number): void;
  undo(): void;
  requestHint(type: "ipucu"): Promise<boolean>;
  clearHint(): void;
  dismissTutorial(): void;
  restart(): void;
  nextLevel(): void;
  exit(): void;
}

const snap = (page: Page): Promise<Snap> =>
  page.evaluate(() => (window as unknown as { __tasustasi: Bridge }).__tasustasi.getSnapshot());

const balance = (page: Page): Promise<number> =>
  page.evaluate(() => {
    try {
      return Number(JSON.parse(localStorage.getItem("bc.profile") ?? "{}").coins ?? 0);
    } catch {
      return 0;
    }
  });

const skills = (page: Page): Promise<Record<string, number>> =>
  page.evaluate(() => {
    try {
      const raw = JSON.parse(localStorage.getItem("bc.profile") ?? "{}") as {
        skills?: Record<string, number>;
      };
      return raw.skills ?? {};
    } catch {
      return {};
    }
  });

async function openHome(
  page: Page,
  opts: { forceLocks?: boolean; coins?: number } = {},
): Promise<void> {
  await page.addInitScript(
    ({ force, coins }) => {
      if (force) localStorage.setItem("bc.dev.forceLocks", "1");
      if (coins !== undefined) {
        localStorage.setItem(
          "bc.profile",
          JSON.stringify({ skills: {}, coins, name: "Test" }),
        );
      }
    },
    { force: opts.forceLocks ?? false, coins: opts.coins },
  );
  await page.goto(BASE, { waitUntil: "networkidle" });
}

async function openHub(
  page: Page,
  opts: { forceLocks?: boolean; coins?: number } = {},
): Promise<void> {
  await openHome(page, opts);
  await page.locator(".game-card", { hasText: "Denktaş" }).click();
  await page.waitForTimeout(200);
}

async function launch(
  page: Page,
  modeLabel: string,
  tierLabel: string,
  dismissTutorial = true,
): Promise<Snap> {
  await page
    .locator("ion-card", { hasText: modeLabel })
    .locator("ion-button[size=small]", { hasText: tierLabel })
    .click();
  await page.waitForFunction(
    () => Boolean((window as unknown as { __tasustasi?: unknown }).__tasustasi),
    null,
    { timeout: 20000 },
  );
  await page.waitForFunction(
    () =>
      (window as unknown as { __tasustasi: Bridge }).__tasustasi.getSnapshot().phase !==
      undefined,
    null,
    { timeout: 20000 },
  );
  if (dismissTutorial) {
    await page.evaluate(() => {
      const bridge = (window as unknown as { __tasustasi: Bridge }).__tasustasi;
      if (bridge.getSnapshot().showTutorial) bridge.dismissTutorial();
    });
  }
  return snap(page);
}

const hint = (page: Page): Promise<boolean> =>
  page.evaluate(() =>
    (window as unknown as { __tasustasi: Bridge }).__tasustasi.requestHint("ipucu"),
  );

const call = (page: Page, fn: "selectStone" | "flipOperator", index: number): Promise<void> =>
  page.evaluate(
    ({ f, i }) => {
      const bridge = (window as unknown as { __tasustasi: Bridge }).__tasustasi;
      if (f === "selectStone") bridge.selectStone(i);
      else bridge.flipOperator(i);
    },
    { f: fn, i: index },
  );

/** İpucu/solver yolunu izleyerek bitir; kullanılan ipucu sayısını döndürür. */
async function solve(page: Page): Promise<{ end: Snap; hintsUsed: number }> {
  let hintsUsed = 0;
  for (let step = 0; step < 160; step++) {
    const s = await snap(page);
    if (s.phase !== "playing") return { end: s, hintsUsed };
    const ok = await hint(page);
    expect(ok, `ipucu ${s.mode}/${s.tier}/${step}`).toBe(true);
    hintsUsed++;
    const h = await snap(page);
    if (h.mode === "zincir") {
      const path = h.hintPath!;
      expect(path).not.toBeNull();
      for (const idx of path) {
        await call(page, "selectStone", idx);
        if ((await snap(page)).phase !== "playing") break;
      }
    } else if (h.mode === "kirik-tas") {
      expect(h.hintOp).not.toBeNull();
      await call(page, "flipOperator", h.hintOp!);
    } else {
      expect(h.hintIndex).not.toBeNull();
      await call(page, "selectStone", h.hintIndex!);
    }
  }
  return { end: await snap(page), hintsUsed };
}

const MODES = [
  { label: "İşlem Zinciri", id: "zincir" },
  { label: "Kırık Taş", id: "kirik-tas" },
  { label: "Aç Taş", id: "ac-tas" },
] as const;

const TIERS = [
  { label: "Kolay", id: "kolay", coin: 0 },
  { label: "Orta", id: "orta", coin: 1 },
  { label: "Zor", id: "zor", coin: 2 },
] as const;

describe.skipIf(!RUN)("Denktaş e2e — 3 mod × 3 kademe", () => {
  let browser: Browser;
  const contexts: BrowserContext[] = [];

  beforeAll(async () => {
    browser = await launchBrowser();
  });

  afterEach(async () => {
    while (contexts.length > 0) await contexts.pop()?.close();
  });

  afterAll(async () => {
    await browser?.close();
  });

  const newPage = async (opts: { forceLocks?: boolean; coins?: number } = {}): Promise<Page> => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 950 } });
    contexts.push(context);
    const page = await context.newPage();
    await openHub(page, opts);
    return page;
  };

  test("AK-16.1: ana ekran kartı Denktaş + skill tag'leri (Hesaplama, Zeka)", async () => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 950 } });
    contexts.push(context);
    const page = await context.newPage();
    await openHome(page);
    const card = page.locator(".game-card", { hasText: "Denktaş" });
    expect(await card.count()).toBe(1);
    const tags = await card.locator(".skill-tag").allInnerTexts();
    expect(tags).toEqual(["Hesaplama", "Zeka"]);
  });

  test("AK-16.1/4.1: hub başlığı + 3 mod + kilit zinciri (forceLocks)", async () => {
    const page = await newPage({ forceLocks: true });
    expect(await page.locator(".game-hero__title").innerText()).toBe("Denktaş");
    for (const mode of MODES) {
      expect(await page.locator("ion-card", { hasText: mode.label }).count()).toBe(1);
    }
    const disabled = async (modeLabel: string, tier: string): Promise<boolean> =>
      page
        .locator("ion-card")
        .filter({ has: page.locator("ion-card-title", { hasText: modeLabel }) })
        .locator("ion-button[size=small]", { hasText: tier })
        .evaluate((el) => el.hasAttribute("disabled"));
    for (const mode of MODES) {
      expect(await disabled(mode.label, "Kolay")).toBe(false);
      expect(await disabled(mode.label, "Orta")).toBe(true);
      expect(await disabled(mode.label, "Zor")).toBe(true);
    }
  });

  for (const mode of MODES) {
    for (const tier of TIERS) {
      test(`${mode.label}/${tier.label}: çözüm → zafer + coin + skill + kayıt`, async () => {
        const page = await newPage({ coins: 200 });
        const start = await launch(page, mode.label, tier.label);
        expect(start.mode).toBe(mode.id);
        expect(start.tier).toBe(tier.id);
        expect(start.phase).toBe("playing");
        expect(start.showTutorial).toBe(false);

        if (mode.id === "zincir") {
          const size = tier.id === "kolay" ? 3 : tier.id === "orta" ? 4 : 6;
          expect(start.cols).toBe(size);
          expect(start.rows).toBe(size);
          expect(start.cells).toHaveLength(size * size);
          const numbers = Math.ceil((size * size) / 2);
          expect(start.cells!.filter((c) => c.kind === "number")).toHaveLength(numbers);
          expect(start.cells!.filter((c) => c.kind === "operator")).toHaveLength(size * size - numbers);
          expect(start.path).toEqual([]);
          expect(start.accumulator).toBeNull();
          expect(start.clickLimit).toBeGreaterThanOrEqual(6);
        } else if (mode.id === "kirik-tas") {
          const size = tier.id === "kolay" ? 5 : tier.id === "orta" ? 6 : 7;
          expect(start.cols).toBe(size);
          expect(start.rows).toBe(size);
          expect(start.cells).toHaveLength(size * size);
          const numbers = Math.ceil((size * size) / 2);
          expect(start.cells!.filter((c) => c.kind === "number")).toHaveLength(numbers);
          expect(start.cells!.filter((c) => c.kind === "operator")).toHaveLength(
            size * size - numbers,
          );
          expect(start.rowTargets).toHaveLength(size);
          expect(start.colTargets).toHaveLength(size);
          expect(start.rowResults).toHaveLength(size);
          expect(start.colResults).toHaveLength(size);
          expect(start.rowTargets!.every((t) => t > 0)).toBe(true);
          expect(start.colTargets!.every((t) => t > 0)).toBe(true);
          expect(start.rowSide).toHaveLength(size);
          expect(start.colSide).toHaveLength(size);
          expect(new Set(start.rowSide).size).toBe(1); // K26: tek yön
          expect(new Set(start.colSide).size).toBe(1);
          expect(start.deadCells).toHaveLength(size === 6 ? 2 : 0);
          expect(start.clicks).toBe(0);
        } else {
          expect(start.stages).toEqual(
            tier.id === "kolay" ? [10, 15] : tier.id === "orta" ? [10, 15, 20] : [10, 15, 20, 30],
          );
          expect(start.stage).toBe(0);
          expect(start.hunger).toBe(100);
        }

        const { end, hintsUsed } = await solve(page);
        expect(end.phase).toBe("victory");
        expect(end.score).toBeGreaterThan(0);
        expect(end.stars).toBe(3);

        // Kayıt: ilerleme + coin (ödül − ipucu maliyeti) + skill
        const saved = await page.evaluate(() =>
          JSON.parse(localStorage.getItem("tas-ustasi.progress") ?? "[]"),
        );
        expect(
          (saved as { mode: string; tier: string; levelsDone: number }[]).some(
            (p) => p.mode === mode.id && p.tier === tier.id && p.levelsDone >= 1,
          ),
        ).toBe(true);
        expect(await balance(page)).toBe(200 - hintsUsed + tier.coin);
        const profileSkills = await skills(page);
        expect(profileSkills.hesaplama).toBeGreaterThanOrEqual(1);
        expect(profileSkills.zeka).toBeGreaterThanOrEqual(1);

        await page.waitForSelector(".level-end", { timeout: 5000 });
        expect(await page.locator("[data-tas-next]").count()).toBe(1);
      }, 120000);
    }
  }

  test("AK-21.4: geri alma 1 tık yakar ve rotayı geri alır", async () => {
    const page = await newPage({ coins: 0 });
    const start = await launch(page, "İşlem Zinciri", "Kolay");
    const cells = start.cells!;
    const cols = start.cols!;
    const rows = start.rows!;
    const numIdx = cells.findIndex((c) => c.kind === "number");
    const r = Math.floor(numIdx / cols);
    const c = numIdx % cols;
    const adj = [
      r > 0 ? numIdx - cols : -1,
      r < rows - 1 ? numIdx + cols : -1,
      c > 0 ? numIdx - 1 : -1,
      c < cols - 1 ? numIdx + 1 : -1,
    ];
    const opIdx = adj.find((i) => i >= 0 && cells[i]!.kind === "operator")!;
    await call(page, "selectStone", numIdx);
    await call(page, "selectStone", opIdx);
    const moved = await snap(page);
    expect(moved.clicks).toBe(2);
    expect(moved.path).toEqual([numIdx, opIdx]);
    expect(moved.canUndo).toBe(true);

    await page.evaluate(() =>
      (window as unknown as { __tasustasi: Bridge }).__tasustasi.undo(),
    );
    const undone = await snap(page);
    expect(undone.clicks).toBe(3);
    expect(undone.path).toEqual([numIdx]);
    expect(undone.accumulator).toBe(cells[numIdx]!.kind === "number" ? (cells[numIdx] as { value: number }).value : -1);
    expect(undone.canUndo).toBe(true);

    await page.evaluate(() =>
      (window as unknown as { __tasustasi: Bridge }).__tasustasi.undo(),
    );
    const cleared = await snap(page);
    expect(cleared.path).toEqual([]);
    expect(cleared.accumulator).toBeNull();
    expect(cleared.canUndo).toBe(false);
  }, 60000);

  test("K24: dönüşler serbest (Kolay'da da L/Z rota kırılabilir)", async () => {
    const page = await newPage({ coins: 0 });
    const start = await launch(page, "İşlem Zinciri", "Kolay");
    const cells = start.cells!;
    const cols = start.cols!;
    const rows = start.rows!;
    let numIdx = -1;
    for (let i = 0; i < cells.length && numIdx < 0; i++) {
      if (cells[i]!.kind !== "number") continue;
      const r = Math.floor(i / cols);
      const c = i % cols;
      if (
        c + 2 < cols &&
        r + 1 < rows &&
        cells[i + 1]!.kind === "operator" &&
        cells[i + 2]!.kind === "number" &&
        cells[i + 2 + cols]!.kind === "operator"
      ) {
        numIdx = i;
      }
    }
    expect(numIdx).toBeGreaterThanOrEqual(0);
    await call(page, "selectStone", numIdx);
    await call(page, "selectStone", numIdx + 1);
    await call(page, "selectStone", numIdx + 2);
    const straight = await snap(page);
    expect(straight.path).toEqual([numIdx, numIdx + 1, numIdx + 2]);
    await call(page, "selectStone", numIdx + 2 + cols); // dönüş serbest
    const turned = await snap(page);
    expect(turned.path).toEqual([numIdx, numIdx + 1, numIdx + 2, numIdx + 2 + cols]);
    expect(turned.clicks).toBe(straight.clicks + 1);
  }, 60000);

  test("Hub tazeliği: oyundan çıkınca alttaki hub ilerlemeyi anında gösterir (navigasyon yok)", async () => {
    const page = await newPage({ coins: 200 });
    await launch(page, "İşlem Zinciri", "Kolay");
    const { end } = await solve(page);
    expect(end.phase).toBe("victory");
    await page.waitForSelector(".level-end", { timeout: 5000 });
    // Çıkış (modal ghost butonu) → hub aynı görünümde, remount olmadan tazelenir.
    await page.locator(".level-end .game-btn--ghost").click();
    await page.waitForSelector(".game-hero__howto");
    const card = page.locator("ion-card", { hasText: "İşlem Zinciri" });
    expect(await card.locator("ion-button").first().innerText()).toContain("Devam Et (Kolay 2)");
    expect((await card.locator(".hub-card__tiers").innerText()).replace(/\s+/g, " ")).toContain("Kolay 1");
  }, 60000);

  test("AK-21.3/K21.6: moda özel 2 adımlık ders ilk açılışta; 'Nasıl Oynanır?' tekrar açar", async () => {
    const page = await newPage();
    await launch(page, "İşlem Zinciri", "Kolay", false);
    await page.waitForSelector(".tutorial-modal", { timeout: 5000 });
    expect(await page.locator(".tutorial-modal__title").innerText()).toContain(
      "İşlem Zinciri — Nasıl Oynanır?",
    );
    expect(await page.locator(".tutorial-modal__dot").count()).toBe(2);
    expect(await page.locator(".tutorial-modal__step").innerText()).toBe("1 / 2");
    await page.locator(".tutorial-modal .game-btn:not(.game-btn--ghost)").click();
    expect(await page.locator(".tutorial-modal__step").innerText()).toBe("2 / 2");
    await page.locator(".tutorial-modal .game-btn--ghost").click();
    await page.waitForSelector(".tutorial-modal", { state: "detached" });
    expect(
      await page.evaluate(() => localStorage.getItem("tas-ustasi.tutorial.zincir")),
    ).toBe("1");
    expect(
      await page.evaluate(() => localStorage.getItem("tas-ustasi.tutorial.kirik-tas")),
    ).toBeNull();
    expect((await snap(page)).showTutorial).toBe(false);

    await page.evaluate(() => (window as unknown as { __tasustasi: Bridge }).__tasustasi.exit());
    await page.waitForSelector(".game-hero__howto");
    await page.locator(".game-hero__howto").click();
    await page.waitForSelector(".tutorial-modal", { timeout: 10000 });
    await page.evaluate(() =>
      (window as unknown as { __tasustasi: Bridge }).__tasustasi.dismissTutorial(),
    );
    await page.evaluate(() => (window as unknown as { __tasustasi: Bridge }).__tasustasi.exit());
    await page.waitForSelector(".game-hero__howto");

    // Kırık Taş'ın kendi dersi hâlâ açılır (mod bayrağı bağımsız).
    await launch(page, "Kırık Taş", "Kolay", false);
    await page.waitForSelector(".tutorial-modal", { timeout: 5000 });
    expect(await page.locator(".tutorial-modal__title").innerText()).toContain(
      "Kırık Taş — Nasıl Oynanır?",
    );
    expect(await page.locator(".tutorial-modal__dot").count()).toBe(2);
  }, 60000);

  test("AK-20.1: ipucu 1 coin, adım başına 1; bakiye 0'da disabled", async () => {
    const page = await newPage({ coins: 50 });
    await launch(page, "İşlem Zinciri", "Kolay");
    const start = await snap(page);
    expect(start.hintAvailable).toBe(true);

    await page.locator('.game-screen__rail--right .game-action[title="İpucu"]').click();
    await page.waitForSelector("[data-hint-sheet]");
    const hintBtn = page.locator(".hint-sheet__btn");
    expect(await hintBtn.isDisabled()).toBe(false);
    expect(await page.locator("[data-hint-cost]").innerText()).toContain("1");
    await hintBtn.click();
    await page.waitForFunction(
      () =>
        (window as unknown as { __tasustasi: Bridge }).__tasustasi.getSnapshot().hintPath !==
        null,
    );
    const hinted = await snap(page);
    expect(hinted.hintPath).not.toBeNull();
    expect(hinted.hintAvailable).toBe(false);
    expect(await balance(page)).toBe(49);

    expect(
      await page.evaluate(() =>
        (window as unknown as { __tasustasi: Bridge }).__tasustasi.requestHint("ipucu"),
      ),
    ).toBe(false);

    // İpucu yolunun ilk hücresine dokun → hak yenilenir.
    const firstStep = hinted.hintPath![0]!;
    await call(page, "selectStone", firstStep);
    const after = await snap(page);
    expect(after.hintPath).toBeNull();
    expect(after.hintAvailable).toBe(true);

    // Bakiye 0: ipucu butonu disabled, coin düşmez.
    const poor = await newPage({ coins: 0 });
    await launch(poor, "İşlem Zinciri", "Kolay");
    await poor.locator('.game-screen__rail--right .game-action[title="İpucu"]').click();
    await poor.waitForSelector("[data-hint-sheet]");
    expect(await poor.locator(".hint-sheet__btn").isDisabled()).toBe(true);
    expect(
      await poor.evaluate(() =>
        (window as unknown as { __tasustasi: Bridge }).__tasustasi.requestHint("ipucu"),
      ),
    ).toBe(false);
    expect((await snap(poor)).hintPath).toBeNull();
    expect(await balance(poor)).toBe(0);
  }, 60000);

  test("AK-18.2/K25: Kırık Tablet'te bütçe bitince kayıp → Yeniden (yeni tahta)", async () => {
    const page = await newPage({ coins: 0 });
    const start = await launch(page, "Kırık Taş", "Kolay");
    const limit = start.clickLimit;
    const beforeKey = JSON.stringify(start.cells);
    const dead = new Set(start.deadCells ?? []);
    const opIndex = start.cells!.findIndex(
      (c, i) => c.kind === "operator" && !dead.has(i),
    );
    expect(opIndex).toBeGreaterThanOrEqual(0);
    // Aynı işareti çevir-geri çevir: par ≥ 2 → tek çevirme çözmez, bütçe biter.
    for (let i = 0; i < limit; i++) {
      await call(page, "flipOperator", opIndex);
    }
    const lost = await snap(page);
    expect(lost.phase).toBe("gameover");
    expect(lost.clicks).toBe(limit);
    await page.waitForSelector(".level-end", { timeout: 5000 });
    expect(await page.locator(".level-end__title").innerText()).toBe("Tıklama bitti!");
    await page.locator("[data-tas-restart]").click();
    const restarted = await snap(page);
    expect(restarted.phase).toBe("playing");
    expect(restarted.clicks).toBe(0);
    expect(JSON.stringify(restarted.cells)).not.toBe(beforeKey);
  }, 60000);

  test("AK-27.5: Aç Taş tanık rota (ipucu) tam eşitlikle ilerler (10'da aşama 2, 15'te zafer)", async () => {
    const page = await newPage({ coins: 200 });
    const start = await launch(page, "Aç Taş", "Kolay");
    expect(start.stages).toEqual([10, 15]);
    expect(start.board!.filter((s) => s?.trap)).toHaveLength(1);
    let sawStageOne = false;
    for (let step = 0; step < 30; step++) {
      const s = await snap(page);
      if (s.phase !== "playing") break;
      expect(s.stage === 0 || s.stage === 1).toBe(true);
      if (s.stage === 1) sawStageOne = true;
      const ok = await hint(page);
      expect(ok).toBe(true);
      const h = await snap(page);
      const idx = h.hintIndex!;
      expect(idx).not.toBeNull();
      expect(h.reachable).toContain(idx);
      await call(page, "selectStone", idx);
      const after = await snap(page);
      // Yalnız stage=1'e İLK geçişte hv=10 kontrolü: splitGap ikinci parçası
      // da stage=1 içinde seçilebilir (hv=10+a), model doğru — test koşulu yanıyordu.
      if (after.phase === "playing" && after.stage === 1 && !sawStageOne) {
        expect(after.hungryValue!).toBe(10);
        sawStageOne = true;
      }
    }
    const end = await snap(page);
    expect(end.phase).toBe("victory");
    expect(sawStageOne).toBe(true);
    expect(end.hungryValue).toBe(15);
    expect(end.hunger).toBe(100);
    expect(end.stars).toBe(3);
  }, 90000);

  test("AK-27.4/27.6: Aç Taş geri al açlık yakar → 4 geri almada kayıp → Yeniden", async () => {
    const page = await newPage({ coins: 0 });
    await launch(page, "Aç Taş", "Kolay");
    for (let i = 0; i < 4; i++) {
      const s = await snap(page);
      const idx = s.reachable!.find((cell) => !s.board![cell]!.trap)!;
      await call(page, "selectStone", idx);
      await page.evaluate(() =>
        (window as unknown as { __tasustasi: Bridge }).__tasustasi.undo(),
      );
    }
    const lost = await snap(page);
    expect(lost.phase).toBe("gameover");
    expect(lost.hunger).toBe(0);
    await page.waitForSelector(".level-end", { timeout: 5000 });
    expect(await page.locator(".level-end__title").innerText()).toBe("Aç taş aç kaldı!");
    await page.locator("[data-tas-restart]").click();
    const restarted = await snap(page);
    expect(restarted.phase).toBe("playing");
    expect(restarted.hunger).toBe(100);
  }, 60000);
});
