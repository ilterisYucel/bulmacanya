/**
 * DenklemKurdu (denklem-kurdu) e2e — 3 mod × 3 kademe (Kelime Avı / İşlem
 * Serisi / Günlük Denklem) + kilit + ders + ipucu/coin + kayıp/yeniden +
 * günlük saat yuvaları ve günlük coin.
 *
 * Çalıştırma: DD_E2E=1 bun test e2e/denklem-kurdu.e2e.test.ts
 */
import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import type { Browser, BrowserContext, Page } from "playwright-core";
import { createGunluk, dailyDate } from "../src/denklem-kurdu";
import { BASE, launchBrowser } from "./lib";

const RUN = process.env.DD_E2E === "1";

interface Snap {
  mode: "kelime-avi" | "islem-serisi" | "gunluk";
  tier: "kolay" | "orta" | "zor";
  levelNo: number;
  phase: "playing" | "victory" | "gameover";
  score: number;
  stars: number;
  hintAvailable: boolean;
  hintUsedThisStep: boolean;
  showTutorial: boolean;
  hasNext: boolean;
  dailyHour: number | null;
  dailyDate: string | null;
  // kelime-avi
  word?: string[];
  revealed?: boolean[];
  current?: number | null;
  equation?: { terms: number[]; ops: ("+" | "-")[]; result: number; options: number[] } | null;
  wrongsLeft?: number;
  hintOption?: number | null;
  // islem-serisi / gunluk
  start?: number;
  steps?: number[];
  ops?: ("+" | "-" | "*" | "/")[];
  paren?: boolean;
  results?: (number | null)[];
  target?: number;
  clicks?: number;
  clickLimit?: number;
  canUndo?: boolean;
  hintOp?: number | null;
  deadEnd?: boolean;
  skippedDiv?: boolean;
}

interface Bridge {
  getSnapshot(): Snap;
  answerOption(index: number): void;
  flipOp(index: number): void;
  undo(): void;
  requestHint(type: "ipucu"): Promise<boolean>;
  clearHint(): void;
  dismissTutorial(): void;
  restart(): void;
  nextLevel(): void;
  exit(): void;
}

const snap = (page: Page): Promise<Snap> =>
  page.evaluate(
    () => (window as unknown as { __denklemkurdu: Bridge }).__denklemkurdu.getSnapshot(),
  );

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
  opts: { forceLocks?: boolean; coins?: number; dailyHour?: number } = {},
): Promise<void> {
  await page.addInitScript(
    ({ force, coins, dailyHour }) => {
      if (force) localStorage.setItem("bc.dev.forceLocks", "1");
      if (dailyHour !== undefined) localStorage.setItem("bc.dev.dailyHour", String(dailyHour));
      if (coins !== undefined) {
        localStorage.setItem(
          "bc.profile",
          JSON.stringify({ skills: {}, coins, name: "Test" }),
        );
      }
    },
    {
      force: opts.forceLocks ?? false,
      coins: opts.coins,
      dailyHour: opts.dailyHour,
    },
  );
  await page.goto(BASE, { waitUntil: "networkidle" });
}

async function openHub(
  page: Page,
  opts: { forceLocks?: boolean; coins?: number; dailyHour?: number } = {},
): Promise<void> {
  await openHome(page, opts);
  await page.locator(".game-card", { hasText: "DenklemKurdu" }).click();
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
    () => Boolean((window as unknown as { __denklemkurdu?: unknown }).__denklemkurdu),
    null,
    { timeout: 20000 },
  );
  if (dismissTutorial) {
    // React sahneyi çizip modüle abone olana kadar bekle (erken dismiss kaybolmasın).
    await page.waitForSelector("[data-dk-stage]", { timeout: 5000 });
    await page.waitForTimeout(150);
    await page.evaluate(() => {
      const bridge = (window as unknown as { __denklemkurdu: Bridge }).__denklemkurdu;
      if (bridge.getSnapshot().showTutorial) bridge.dismissTutorial();
    });
    await page.waitForFunction(() => !document.querySelector(".tutorial-modal"), null, {
      timeout: 5000,
    });
  }
  return snap(page);
}

const hint = (page: Page): Promise<boolean> =>
  page.evaluate(() =>
    (window as unknown as { __denklemkurdu: Bridge }).__denklemkurdu.requestHint("ipucu"),
  );

const call = (
  page: Page,
  fn: "answerOption" | "flipOp",
  index: number,
): Promise<void> =>
  page.evaluate(
    ({ f, i }) => {
      const bridge = (window as unknown as { __denklemkurdu: Bridge }).__denklemkurdu;
      if (f === "answerOption") bridge.answerOption(i);
      else bridge.flipOp(i);
    },
    { f: fn, i: index },
  );

/** İpucu yolunu izleyerek bitir; kullanılan ipucu sayısını döndürür. */
async function solve(page: Page): Promise<{ end: Snap; hintsUsed: number }> {
  let hintsUsed = 0;
  for (let step = 0; step < 40; step++) {
    const s = await snap(page);
    if (s.phase !== "playing") return { end: s, hintsUsed };
    const ok = await hint(page);
    expect(ok, `ipucu ${s.mode}/${s.tier}/${step}`).toBe(true);
    hintsUsed++;
    const h = await snap(page);
    if (h.mode === "kelime-avi") {
      expect(h.hintOption).not.toBeNull();
      await call(page, "answerOption", h.hintOption!);
    } else {
      expect(h.hintOp).not.toBeNull();
      await call(page, "flipOp", h.hintOp!);
    }
  }
  return { end: await snap(page), hintsUsed };
}

const MODES = [
  { label: "Kelime Avı", id: "kelime-avi" },
  { label: "İşlem Serisi", id: "islem-serisi" },
] as const;

const TIERS = [
  { label: "Kolay", id: "kolay", coin: 0 },
  { label: "Orta", id: "orta", coin: 1 },
  { label: "Zor", id: "zor", coin: 2 },
] as const;

describe.skipIf(!RUN)("DenklemKurdu e2e — 3 mod × 3 kademe", () => {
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

  const newPage = async (
    opts: { forceLocks?: boolean; coins?: number; dailyHour?: number } = {},
  ): Promise<Page> => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 950 } });
    contexts.push(context);
    const page = await context.newPage();
    await openHub(page, opts);
    return page;
  };

  test("AK-1.1: ana ekran kartı DenklemKurdu + skill tag'leri (Hesaplama, Zeka, Kelime)", async () => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 950 } });
    contexts.push(context);
    const page = await context.newPage();
    await openHome(page);
    const card = page.locator(".game-card", { hasText: "DenklemKurdu" });
    expect(await card.count()).toBe(1);
    const tags = await card.locator(".skill-tag").allInnerTexts();
    expect(tags).toEqual(["Hesaplama", "Zeka", "Kelime"]);
  });

  test("AK-1.1: hub başlığı + 3 mod kartı + kilitler (forceLocks)", async () => {
    const page = await newPage({ forceLocks: true });
    expect(await page.locator(".game-hero__title").innerText()).toBe("DenklemKurdu");
    for (const label of ["Kelime Avı", "İşlem Serisi", "Günlük Denklem"]) {
      expect(await page.locator("ion-card", { hasText: label }).count()).toBe(1);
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

        if (mode.id === "kelime-avi") {
          if (tier.id === "kolay") expect(start.word!.length).toBeGreaterThanOrEqual(3);
          if (tier.id === "zor") expect(start.word!.length).toBeGreaterThanOrEqual(3);
          expect(start.revealed).toHaveLength(start.word!.length);
          expect(start.wrongsLeft).toBe(3);
          expect(start.equation!.options).toContain(start.equation!.result);
        } else {
          const ops = tier.id === "kolay" ? 3 : tier.id === "orta" ? 4 : 5;
          expect(start.ops).toHaveLength(ops);
          expect(start.steps).toHaveLength(ops);
          expect(start.results).toHaveLength(ops);
          expect(start.clicks).toBe(0);
        }

        const { end, hintsUsed } = await solve(page);
        expect(end.phase).toBe("victory");
        expect(end.score).toBeGreaterThan(0);
        expect(end.stars).toBe(3);

        const saved = await page.evaluate(() =>
          JSON.parse(localStorage.getItem("denklem-kurdu.progress") ?? "[]"),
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
        if (tier.id === "zor") expect(profileSkills.kelime).toBeGreaterThanOrEqual(1);
        else expect(profileSkills.kelime ?? 0).toBe(0);

        await page.waitForSelector(".level-end", { timeout: 5000 });
        expect(await page.locator("[data-dk-next]").count()).toBe(1);
      }, 120000);
    }
  }

  test("AK-1.3: moda özel 2 adımlık ders ilk açılışta; bayraklar bağımsız", async () => {
    const page = await newPage();
    await launch(page, "Kelime Avı", "Kolay", false);
    await page.waitForSelector(".tutorial-modal", { timeout: 5000 });
    expect(await page.locator(".tutorial-modal__title").innerText()).toContain(
      "Kelime Avı — Nasıl Oynanır?",
    );
    expect(await page.locator(".tutorial-modal__dot").count()).toBe(2);
    expect(await page.locator(".tutorial-modal__step").innerText()).toBe("1 / 2");
    await page.locator(".tutorial-modal .game-btn:not(.game-btn--ghost)").click();
    expect(await page.locator(".tutorial-modal__step").innerText()).toBe("2 / 2");
    await page.locator(".tutorial-modal .game-btn--ghost").click();
    await page.waitForSelector(".tutorial-modal", { state: "detached" });
    expect(
      await page.evaluate(() => localStorage.getItem("denklem-kurdu.tutorial.kelime-avi")),
    ).toBe("1");
    expect(
      await page.evaluate(() => localStorage.getItem("denklem-kurdu.tutorial.islem-serisi")),
    ).toBeNull();
    expect((await snap(page)).showTutorial).toBe(false);

    await page.evaluate(
      () => (window as unknown as { __denklemkurdu: Bridge }).__denklemkurdu.exit(),
    );
    await page.waitForSelector(".game-hero__howto");
    await launch(page, "İşlem Serisi", "Kolay", false);
    await page.waitForSelector(".tutorial-modal", { timeout: 5000 });
    expect(await page.locator(".tutorial-modal__title").innerText()).toContain(
      "İşlem Serisi — Nasıl Oynanır?",
    );
  }, 60000);

  test("AK-5.2: ipucu 1 coin, adım başına 1; cevap otomatik verilmez; bakiye 0'da disabled", async () => {
    const page = await newPage({ coins: 50 });
    await launch(page, "Kelime Avı", "Kolay");
    const start = await snap(page);
    expect(start.hintAvailable).toBe(true);

    await page.locator('.game-screen__rail--right .game-action[title="İpucu"]').click();
    await page.waitForSelector("[data-hint-sheet]");
    expect(await page.locator("[data-hint-cost]").innerText()).toContain("1");
    await page.locator(".hint-sheet__btn").click();
    await page.waitForFunction(
      () =>
        (window as unknown as { __denklemkurdu: Bridge }).__denklemkurdu.getSnapshot()
          .hintOption !== null,
    );
    const hinted = await snap(page);
    expect(hinted.hintOption).not.toBeNull();
    expect(hinted.revealed!.every((r) => r === false)).toBe(true);
    expect(hinted.hintAvailable).toBe(false);
    expect(await balance(page)).toBe(49);

    // Doğru seçeneğe dokun → harf açılır, ipucu hakkı yenilenir.
    await call(page, "answerOption", hinted.hintOption!);
    const after = await snap(page);
    expect(after.revealed![0]).toBe(true);
    expect(after.hintOption).toBeNull();
    expect(after.hintAvailable).toBe(true);

    const poor = await newPage({ coins: 0 });
    await launch(poor, "Kelime Avı", "Kolay");
    await poor.locator('.game-screen__rail--right .game-action[title="İpucu"]').click();
    await poor.waitForSelector("[data-hint-sheet]");
    expect(await poor.locator(".hint-sheet__btn").isDisabled()).toBe(true);
    expect(
      await poor.evaluate(() =>
        (window as unknown as { __denklemkurdu: Bridge }).__denklemkurdu.requestHint("ipucu"),
      ),
    ).toBe(false);
  }, 60000);

  test("Kelime Avı: 3 yanlış → kayıp → Yeniden (yeni kelime)", async () => {
    const page = await newPage({ coins: 0 });
    const start = await launch(page, "Kelime Avı", "Kolay");
    const beforeKey = start.word!.join("");
    const eq = start.equation!;
    const wrong = eq.options.findIndex((v) => v !== eq.result);
    for (let i = 0; i < 3; i++) await call(page, "answerOption", wrong);
    const lost = await snap(page);
    expect(lost.phase).toBe("gameover");
    expect(lost.wrongsLeft).toBe(0);
    await page.waitForSelector(".level-end", { timeout: 5000 });
    expect(await page.locator(".level-end__title").innerText()).toBe("Hakkın bitti!");
    await page.locator("[data-dk-restart]").click();
    const restarted = await snap(page);
    expect(restarted.phase).toBe("playing");
    expect(restarted.wrongsLeft).toBe(3);
    expect(restarted.revealed!.every((r) => r === false)).toBe(true);
    expect(restarted.word!.join("")).not.toBe(beforeKey);
  }, 60000);

  test("İşlem Serisi: bütçe bitince kayıp → Yeniden (yeni tahta)", async () => {
    const page = await newPage({ coins: 0 });
    const start = await launch(page, "İşlem Serisi", "Kolay");
    const limit = start.clickLimit!;
    const tableKey = (s: Snap) =>
      `${s.start}|${s.steps!.join(",")}|${s.target}|${s.ops!.join("")}`;
    const beforeKey = tableKey(start);
    for (let i = 0; i < limit; i++) await call(page, "flipOp", 0);
    const lost = await snap(page);
    expect(lost.phase).toBe("gameover");
    expect(lost.clicks).toBe(limit);
    await page.waitForSelector(".level-end", { timeout: 5000 });
    expect(await page.locator(".level-end__title").innerText()).toBe("Tıklama bitti!");
    await page.locator("[data-dk-restart]").click();
    const restarted = await snap(page);
    expect(restarted.phase).toBe("playing");
    expect(restarted.clicks).toBe(0);
    expect(tableKey(restarted)).not.toBe(beforeKey);
  }, 60000);

  test("K14: İşlem Serisi çevrimi havuzda ilerler; Günlük Zor parantez gösterimi", async () => {
    const page = await newPage({ coins: 50 });
    const start = await launch(page, "İşlem Serisi", "Zor");
    expect(start.ops).toHaveLength(5);
    expect(start.ops!.every((op) => ["+", "-", "*", "/"].includes(op))).toBe(true);
    const before = start.ops![0]!;
    await call(page, "flipOp", 0);
    const after = await snap(page);
    expect(after.clicks).toBe(1);
    expect(after.ops![0]).not.toBe(before);
    await page.evaluate(
      () => (window as unknown as { __denklemkurdu: Bridge }).__denklemkurdu.exit(),
    );
    await page.waitForSelector(".game-hero__howto");

    // Bugünün zorluğunda parantezli bir günlük yuva bul (tohum deterministik).
    const date = dailyDate();
    let slot = -1;
    for (let h = 0; h < 24; h++) {
      if (createGunluk("zor", h, date, 23).paren) {
        slot = h;
        break;
      }
    }
    expect(slot).toBeGreaterThanOrEqual(0);
    // Zor günlük kilidi: bugün 1 Kolay + 1 Orta çözülmüş olsun (ilerleme tohumu).
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 950 } });
    contexts.push(ctx);
    const dailyPage = await ctx.newPage();
    await dailyPage.addInitScript(
      ({ date, slot }) => {
        localStorage.setItem("bc.dev.dailyHour", String(slot));
        localStorage.setItem(
          "bc.profile",
          JSON.stringify({ skills: {}, coins: 0, name: "Test" }),
        );
        localStorage.setItem(
          "denklem-kurdu.dailyProgress",
          JSON.stringify({ date, solved: { kolay: [0], orta: [0], zor: [] } }),
        );
      },
      { date, slot },
    );
    await dailyPage.goto(BASE, { waitUntil: "networkidle" });
    await dailyPage.locator(".game-card", { hasText: "DenklemKurdu" }).click();
    await dailyPage.waitForTimeout(200);
    await dailyPage
      .locator("ion-card", { hasText: "Günlük Denklem" })
      .locator("ion-button[size=small]", { hasText: "Zor" })
      .click();
    await dailyPage.locator('[data-dk-slot="' + slot + '"]').click();
    await dailyPage.waitForFunction(
      () => Boolean((window as unknown as { __denklemkurdu?: unknown }).__denklemkurdu),
      null,
      { timeout: 20000 },
    );
    await dailyPage.evaluate(() => {
      const bridge = (window as unknown as { __denklemkurdu: Bridge }).__denklemkurdu;
      if (bridge.getSnapshot().showTutorial) bridge.dismissTutorial();
    });
    const g = await snap(dailyPage);
    expect(g.mode).toBe("gunluk");
    expect(g.paren).toBe(true);
    expect(await dailyPage.locator('[data-dk-paren="true"]').count()).toBe(1);
    expect(await dailyPage.locator(".dk-equation__paren").count()).toBe(2);
  }, 60000);

  test("Günlük: saat yuvaları kilitli/açık, çözüm ilerler, coin günde 1 kez, zorluk kilidi", async () => {
    const page = await newPage({ coins: 200, dailyHour: 2 });
    const slots = page.locator("[data-dk-slot]");
    expect(await slots.count()).toBe(24);
    expect(await page.locator('[data-dk-slot="0"]').isDisabled()).toBe(false);
    expect(await page.locator('[data-dk-slot="2"]').isDisabled()).toBe(false);
    expect(await page.locator('[data-dk-slot="3"]').isDisabled()).toBe(true);
    expect(await page.locator('[data-dk-slot="23"]').isDisabled()).toBe(true);

    // 0. yuvayı çöz → ilk günlük çözüm: coin + skill.
    await page.locator('[data-dk-slot="0"]').click();
    await page.waitForFunction(
      () => Boolean((window as unknown as { __denklemkurdu?: unknown }).__denklemkurdu),
      null,
      { timeout: 20000 },
    );
    await page.evaluate(() => {
      const bridge = (window as unknown as { __denklemkurdu: Bridge }).__denklemkurdu;
      if (bridge.getSnapshot().showTutorial) bridge.dismissTutorial();
    });
    const start = await snap(page);
    expect(start.mode).toBe("gunluk");
    expect(start.dailyHour).toBe(0);
    expect(start.hasNext).toBe(true);
    const { end, hintsUsed } = await solve(page);
    expect(end.phase).toBe("victory");
    const afterFirst = await balance(page);
    expect(afterFirst).toBe(200 - hintsUsed + 5); // DAILY_COIN_REWARD = 5
    const savedDaily = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("denklem-kurdu.dailyProgress") ?? "{}"),
    );
    expect((savedDaily as { solved: { kolay: number[] } }).solved.kolay).toEqual([0]);
    expect((await skills(page)).hesaplama).toBeGreaterThanOrEqual(1);

    // Çıkış → hub aynı görünümde, navigasyon/remount olmadan tazelenir: 0 ✓, Orta açık.
    await page.evaluate(
      () => (window as unknown as { __denklemkurdu: Bridge }).__denklemkurdu.exit(),
    );
    await page.waitForSelector(".game-hero__howto");
    expect(await page.locator('[data-dk-slot="0"]').innerText()).toBe("✓");
    const dailyCard = page.locator("ion-card", { hasText: "Günlük Denklem" });
    expect(
      await dailyCard.locator("ion-button[size=small]", { hasText: "Orta" }).isDisabled(),
    ).toBe(false);

    // 1. yuvayı Orta'da çöz → aynı gün ikinci çözüm: coin yok.
    const before = await balance(page);
    await dailyCard.locator("ion-button[size=small]", { hasText: "Orta" }).click();
    await page.locator('[data-dk-slot="1"]').click();
    await page.waitForFunction(
      () => Boolean((window as unknown as { __denklemkurdu?: unknown }).__denklemkurdu),
      null,
      { timeout: 20000 },
    );
    await page.evaluate(() => {
      const bridge = (window as unknown as { __denklemkurdu: Bridge }).__denklemkurdu;
      if (bridge.getSnapshot().showTutorial) bridge.dismissTutorial();
    });
    const second = await snap(page);
    expect(second.mode).toBe("gunluk");
    expect(second.tier).toBe("orta");
    expect(second.dailyHour).toBe(1);
    const secondSolve = await solve(page);
    expect(secondSolve.end.phase).toBe("victory");
    expect(await balance(page)).toBe(before - secondSolve.hintsUsed);
    const savedDaily2 = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("denklem-kurdu.dailyProgress") ?? "{}"),
    );
    expect((savedDaily2 as { solved: { orta: number[] } }).solved.orta).toEqual([1]);
    // Profil değişmeyen kayıt (günün 2. çözümü): çıkışta hub yine taze (slot 1 ✓).
    await page.evaluate(
      () => (window as unknown as { __denklemkurdu: Bridge }).__denklemkurdu.exit(),
    );
    await page.waitForSelector(".game-hero__howto");
    expect(await page.locator('[data-dk-slot="1"]').innerText()).toBe("✓");
  }, 120000);
});
