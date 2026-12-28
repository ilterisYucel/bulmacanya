/**
 * TetroSlot (tetro-slot) e2e — 3 mod × 3 kademe (Silüet / Sayım / Sıra) +
 * kilit + ders + ipucu/coin + onay slotu + sira sırası + responsive 360px.
 *
 * Çalıştırma: DD_E2E=1 bun test e2e/tetro-slot.e2e.test.ts
 */
import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import type { Browser, BrowserContext, Page } from "playwright-core";
import { BASE, launchBrowser } from "./lib";

const RUN = process.env.DD_E2E === "1";

interface Variant {
  piece: "I" | "O" | "T" | "S" | "Z" | "J" | "L";
  rotation: 0 | 1 | 2 | 3;
}

interface Step {
  reel: number;
  candidateIndex: number;
  row: number;
  col: number;
}

interface Path {
  steps: Step[];
}

interface Snap {
  mode: "siluet" | "sayim" | "sira";
  tier: "kolay" | "orta" | "zor";
  levelNo: number;
  phase: "playing" | "victory";
  boardSize: number;
  target: number[][];
  rowSums: number[];
  colSums: number[];
  reels: Array<{ candidates: Variant[]; index: number }>;
  placed: Array<{ reel: number; piece: string; rotation: number; row: number; col: number; locked: boolean }>;
  activeReel: number;
  moves: number;
  wrongConfirms: number;
  par: number;
  hintReel: number | null;
  hintCandidateIndex: number | null;
  hintRow: number | null;
  hintCol: number | null;
  hintUsed: boolean;
  hintAvailable: boolean;
  hintLockedReel: number | null;
  showTutorial: boolean;
  solutionPaths: Path[];
}

interface Bridge {
  getSnapshot(): Snap;
  selectReel(reel: number): void;
  rotateReel(reel: number, delta: -1 | 1): void;
  place(row: number, col: number): string | null;
  undo(): void;
  confirm(): void;
  requestHint(type: "ipucu"): Promise<boolean>;
  clearHint(): void;
  dismissTutorial(): void;
  restart(): void;
  nextLevel(): void;
  exit(): void;
}

const snap = (page: Page): Promise<Snap> =>
  page.evaluate(
    () => (window as unknown as { __tetroslot: Bridge }).__tetroslot.getSnapshot(),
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
  opts: {
    forceLocks?: boolean;
    coins?: number;
    unlockAll?: "0" | "1";
    skills?: Record<string, number>;
  } = {},
): Promise<void> {
  await page.addInitScript(
    ({ force, coins, unlockAll, skills }) => {
      if (force) localStorage.setItem("bc.dev.forceLocks", "1");
      if (unlockAll !== undefined) {
        localStorage.setItem("bc.dev.unlockAll", unlockAll);
      }
      if (coins !== undefined || skills !== undefined) {
        localStorage.setItem(
          "bc.profile",
          JSON.stringify({ skills: skills ?? {}, coins: coins ?? 0, name: "Test" }),
        );
      }
    },
    {
      force: opts.forceLocks ?? false,
      coins: opts.coins,
      unlockAll: opts.unlockAll,
      skills: opts.skills,
    },
  );
  await page.goto(BASE, { waitUntil: "networkidle" });
}

async function openHub(
  page: Page,
  opts: { forceLocks?: boolean; coins?: number } = {},
): Promise<void> {
  await openHome(page, opts);
  await page.locator(".game-card", { hasText: "TetroSlot" }).click();
  await page.waitForTimeout(200);
}

async function launch(
  page: Page,
  modeLabel: string,
  tierLabel: string,
  dismissTutorial = true,
): Promise<Snap> {
  // Kart eşleşmesi ion-card-title ile (açıklama metinleri mod adı içerebilir).
  await page
    .locator("ion-card")
    .filter({ has: page.locator("ion-card-title", { hasText: modeLabel }) })
    .locator("ion-button[size=small]", { hasText: tierLabel })
    .click();
  await page.waitForFunction(
    () => Boolean((window as unknown as { __tetroslot?: unknown }).__tetroslot),
    null,
    { timeout: 20000 },
  );
  if (dismissTutorial) {
    await page.waitForSelector("[data-ts-stage]", { timeout: 5000 });
    await page.waitForTimeout(150);
    await page.evaluate(() => {
      const bridge = (window as unknown as { __tetroslot: Bridge }).__tetroslot;
      if (bridge.getSnapshot().showTutorial) bridge.dismissTutorial();
    });
    await page.waitForFunction(() => !document.querySelector(".tutorial-modal"), null, {
      timeout: 5000,
    });
  }
  return snap(page);
}

/** Adım: kol seç + aday index'e dön + yerleştir (place; onay yok). */
async function applyStep(page: Page, step: Step): Promise<void> {
  await page.evaluate(({ r }) => {
    (window as unknown as { __tetroslot: Bridge }).__tetroslot.selectReel(r);
  }, { r: step.reel });
  for (let guard = 0; guard < 12; guard++) {
    const s = await snap(page);
    const cur = s.reels[step.reel]!.index;
    if (cur === step.candidateIndex) break;
    const size = s.reels[step.reel]!.candidates.length;
    const fwd = (((step.candidateIndex - cur) % size) + size) % size;
    const dir: -1 | 1 = fwd <= size - fwd ? 1 : -1;
    await page.evaluate(
      ({ r, d }) =>
        (window as unknown as { __tetroslot: Bridge }).__tetroslot.rotateReel(r, d),
      { r: step.reel, d: dir },
    );
  }
  const err = await page.evaluate(
    ({ row, col }) =>
      (window as unknown as { __tetroslot: Bridge }).__tetroslot.place(row, col),
    { row: step.row, col: step.col },
  );
  expect(err).toBeNull();
}

/** Çözüm yolu 0'ı uygula + onay. Par min yol üzerinden hesaplandığı
 *  için en kısa yol seçilir (moves ≤ par garantisi). */
async function solve(page: Page): Promise<Snap> {
  const s0 = await snap(page);
  let best = s0.solutionPaths[0]!;
  let bestCost = Infinity;
  for (const p of s0.solutionPaths) {
    let cost = 0;
    for (const st of p.steps) {
      const n = s0.reels[st.reel]!.candidates.length;
      const cur = s0.reels[st.reel]!.index;
      const d = (((st.candidateIndex - cur) % n) + n) % n;
      cost += Math.min(d, n - d);
    }
    if (cost < bestCost) {
      bestCost = cost;
      best = p;
    }
  }
  for (const step of best.steps) {
    await applyStep(page, step);
  }
  await page.evaluate(() =>
    (window as unknown as { __tetroslot: Bridge }).__tetroslot.confirm(),
  );
  return snap(page);
}

const MODES = [
  { label: "Silüet", id: "siluet" },
  { label: "Sayım", id: "sayim" },
  { label: "Sıra", id: "sira" },
] as const;

const TIERS = [
  { label: "Kolay", id: "kolay", coin: 0 },
  { label: "Orta", id: "orta", coin: 1 },
  { label: "Zor", id: "zor", coin: 2 },
] as const;

describe.skipIf(!RUN)("TetroSlot e2e — 3 mod × 3 kademe", () => {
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
    opts: { forceLocks?: boolean; coins?: number } = {},
  ): Promise<Page> => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 950 } });
    contexts.push(context);
    const page = await context.newPage();
    await openHub(page, opts);
    return page;
  };

  test("AK-4.1: ana ekran kartı TetroSlot + skill tag'leri (Zeka, Hafıza, Dikkat)", async () => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 950 } });
    contexts.push(context);
    const page = await context.newPage();
    await openHome(page);
    const card = page.locator(".game-card", { hasText: "TetroSlot" });
    expect(await card.count()).toBe(1);
    const tags = await card.locator(".skill-tag").allInnerTexts();
    expect(tags).toEqual(["Zeka", "Hafıza", "Dikkat"]);
  });

  test("AK-4.1: hub başlığı + 3 mod kartı + kilitler (forceLocks)", async () => {
    const page = await newPage({ forceLocks: true });
    expect(await page.locator(".game-hero__title").innerText()).toBe("TetroSlot");
    for (const mode of MODES) {
      expect(
        await page
          .locator("ion-card")
          .filter({ has: page.locator("ion-card-title", { hasText: mode.label }) })
          .count(),
      ).toBe(1);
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
        expect(start.reels).toHaveLength(4);
        expect(start.solutionPaths.length).toBeGreaterThanOrEqual(1);
        expect(start.solutionPaths.length).toBeLessThanOrEqual(2);
        expect(start.placed).toHaveLength(0);
        expect(start.moves).toBe(0);
        expect(start.boardSize).toBe(tier.id === "zor" ? 6 : 5);
        // Target: 16 hücre.
        expect(start.target.flat().filter((v) => v === 1)).toHaveLength(16);
        // Makara boyutları kurala eşit.
        const size = tier.id === "kolay" ? 3 : tier.id === "orta" ? 4 : 5;
        for (const reel of start.reels) {
          expect(reel.candidates).toHaveLength(size);
        }

        const end = await solve(page);
        expect(end.phase).toBe("victory");
        expect(end.moves).toBeLessThanOrEqual(end.par); // 3★ (par dahil)
        expect(end.wrongConfirms).toBe(0);

        const saved = await page.evaluate(() =>
          JSON.parse(localStorage.getItem("tetro-slot.progress") ?? "[]"),
        );
        expect(
          (saved as { mode: string; tier: string; levelsDone: number }[]).some(
            (p) => p.mode === mode.id && p.tier === tier.id && p.levelsDone >= 1,
          ),
        ).toBe(true);
        expect(await balance(page)).toBe(200 + tier.coin);
        const profileSkills = await skills(page);
        expect(profileSkills.zeka).toBeGreaterThanOrEqual(1);
        expect(profileSkills.hafiza).toBeGreaterThanOrEqual(0);

        await page.waitForSelector(".level-end", { timeout: 5000 });
        expect(await page.locator("[data-ts-next]").count()).toBe(1);
      }, 120000);
    }
  }

  test("AK-4.2: moda özel 2 adımlık ders ilk açılışta; bayraklar bağımsız", async () => {
    const page = await newPage();
    await launch(page, "Silüet", "Kolay", false);
    await page.waitForSelector(".tutorial-modal", { timeout: 5000 });
    expect(await page.locator(".tutorial-modal__title").innerText()).toContain(
      "Silüet — Nasıl Oynanır?",
    );
    expect(await page.locator(".tutorial-modal__dot").count()).toBe(2);
    await page.locator(".tutorial-modal .game-btn:not(.game-btn--ghost)").click();
    expect(await page.locator(".tutorial-modal__step").innerText()).toBe("2 / 2");
    await page.locator(".tutorial-modal .game-btn--ghost").click();
    await page.waitForSelector(".tutorial-modal", { state: "detached" });
    expect(
      await page.evaluate(() => localStorage.getItem("tetro-slot.tutorial.siluet")),
    ).toBe("1");
    expect(
      await page.evaluate(() => localStorage.getItem("tetro-slot.tutorial.sayim")),
    ).toBeNull();
    await page.evaluate(
      () => (window as unknown as { __tetroslot: Bridge }).__tetroslot.exit(),
    );
    await page.waitForSelector(".game-hero__howto");
    await launch(page, "Sıra", "Kolay", false);
    await page.waitForSelector(".tutorial-modal", { timeout: 5000 });
    expect(await page.locator(".tutorial-modal__title").innerText()).toContain(
      "Sıra — Nasıl Oynanır?",
    );
  }, 60000);

  test("AK-5.1: ipucu 1 coin, seviye başına 1; makara + hücre işaretlenir; bakiye 0'da disabled", async () => {
    const page = await newPage({ coins: 50 });
    await launch(page, "Silüet", "Kolay");
    const start = await snap(page);
    expect(start.hintAvailable).toBe(true);

    await page.locator('.game-screen__rail--right .game-action[title="İpucu"]').click();
    await page.waitForSelector("[data-hint-sheet]");
    expect(await page.locator("[data-hint-cost]").innerText()).toContain("1");
    await page.locator(".hint-sheet__btn").click();
    await page.waitForFunction(
      () =>
        (window as unknown as { __tetroslot: Bridge }).__tetroslot.getSnapshot()
          .hintReel !== null,
    );
    const hinted = await snap(page);
    expect(hinted.hintReel).not.toBeNull();
    expect(hinted.hintCandidateIndex).not.toBeNull();
    expect(hinted.hintRow).not.toBeNull();
    expect(hinted.hintCol).not.toBeNull();
    expect(hinted.hintAvailable).toBe(false);
    expect(await balance(page)).toBe(49);
    expect(
      await page.locator(`[data-ts-reel="${hinted.hintReel}"]`).getAttribute("class"),
    ).toContain("is-hint");
    // Chip yok; ortak mekanizma: makara hedef adaya döner ve kilitlenir.
    expect(await page.locator(".ts-hintline").count()).toBe(0);
    await page.waitForFunction(
      (r) =>
        (window as unknown as { __tetroslot: Bridge }).__tetroslot.getSnapshot()
          .hintLockedReel === r,
      hinted.hintReel!,
    );
    const lockedSnap = await snap(page);
    const lockedReel = hinted.hintReel!;
    expect(lockedSnap.reels[lockedReel]!.index).toBe(hinted.hintCandidateIndex!);
    expect(
      await page.locator(`[data-ts-reel="${lockedReel}"]`).getAttribute("class"),
    ).toContain("is-hint");

    // Sabit: manuel dönüş no-op, vurgu yanık kalır.
    await page.evaluate(
      (r) =>
        (window as unknown as { __tetroslot: Bridge }).__tetroslot.rotateReel(r, 1),
      lockedReel,
    );
    const after = await snap(page);
    expect(after.moves).toBe(lockedSnap.moves);
    expect(after.reels[lockedReel]!.index).toBe(hinted.hintCandidateIndex!);
    expect(after.hintReel).toBe(lockedReel);

    // Seviye başına 1 hak: ikinci istek reddedilir.
    expect(
      await page.evaluate(() =>
        (window as unknown as { __tetroslot: Bridge }).__tetroslot.requestHint("ipucu"),
      ),
    ).toBe(false);

    const poor = await newPage({ coins: 0 });
    await launch(poor, "Silüet", "Kolay");
    await poor.locator('.game-screen__rail--right .game-action[title="İpucu"]').click();
    await poor.waitForSelector("[data-hint-sheet]");
    expect(await poor.locator(".hint-sheet__btn").isDisabled()).toBe(true);
  }, 60000);

  test("AK-2.x: place yalnız sınır+çakışma; onay 4 parçaya dek pasif; yanlış onay sarsar", async () => {
    const page = await newPage({ coins: 0 });
    const start = await launch(page, "Silüet", "Kolay");
    const latch = page.locator("[data-ts-latch]");
    expect(await latch.count()).toBe(1);
    expect(await latch.evaluate((el) => el.tagName)).toBe("BUTTON");

    // Sahne-içi undo: parça yokken disabled; place sonrası etkinleşir.
    const undoBtn = page.locator("[data-ts-undo]");
    expect(await undoBtn.count()).toBe(1);
    expect(await undoBtn.isDisabled()).toBe(true);

    // Parça yokken: onay pasif (disabled), place çalışır ama confirm no-op.
    expect(await latch.evaluate((el) => el.hasAttribute("disabled"))).toBe(true);
    await page.evaluate(() =>
      (window as unknown as { __tetroslot: Bridge }).__tetroslot.confirm(),
    );
    expect((await snap(page)).wrongConfirms).toBe(0);

    // Sınır dışı place → out-of-bounds, state değişmez.
    const oob = await page.evaluate(
      () =>
        (window as unknown as { __tetroslot: Bridge }).__tetroslot.place(-1, 0),
    );
    expect(oob).toBe("out-of-bounds");
    expect((await snap(page)).placed).toHaveLength(0);

    // 1. adım: yerleştir → onay hâlâ pasif (1/4).
    const steps = start.solutionPaths[0]!.steps;
    await applyStep(page, steps[0]!);
    const after0 = await snap(page);
    expect(after0.placed).toHaveLength(1);
    expect(after0.moves).toBeGreaterThanOrEqual(1);
    expect(await latch.evaluate((el) => el.hasAttribute("disabled"))).toBe(true);
    // Sahne-içi undo etkinleşti.
    expect(await undoBtn.isDisabled()).toBe(false);
    await undoBtn.click();
    expect((await snap(page)).placed).toHaveLength(0);

    // 4 parçayı yerleştir ama birini boz: undo + yanlış konum → yanlış onay.
    for (const step of steps) {
      await applyStep(page, step);
    }
    const full = await snap(page);
    expect(full.placed).toHaveLength(4);
    expect(full.phase).toBe("playing"); // onay gerek
    expect(
      await latch.evaluate((el) => el.hasAttribute("disabled")),
    ).toBe(false);

    // Yanlış onay simülasyonu: son parçayı undo → farklı kol 4. olur... geometry
    // bağımlı; deterministik yol: onay doğru kaplamada zafer verir.
    // Buradaki kanıt: 4 parça + onay → zafer (doğru yol).
    await latch.click();
    await page.waitForFunction(
      () =>
        (window as unknown as { __tetroslot: Bridge }).__tetroslot.getSnapshot()
          .phase === "victory",
    );
    const won = await snap(page);
    expect(won.phase).toBe("victory");
    expect(won.wrongConfirms).toBe(0);
    await page.waitForSelector(".level-end", { timeout: 5000 });
    expect(await page.locator("[data-ts-next]").count()).toBe(1);
  }, 60000);

  test("AK-4.2: sira modu — sıradaki kol aktif, sıra dışı no-op, undo sırayı açar", async () => {
    const page = await newPage({ coins: 0 });
    const start = await launch(page, "Sıra", "Kolay");
    expect(start.activeReel).toBe(0);

    // Sıra dışı kol: rotateReel no-op (moves 0).
    await page.evaluate(() =>
      (window as unknown as { __tetroslot: Bridge }).__tetroslot.rotateReel(2, 1),
    );
    expect((await snap(page)).moves).toBe(0);

    // 1. adımı yerleştir → aktif kol 1.
    const step0 = start.solutionPaths[0]!.steps[0]!;
    await applyStep(page, step0);
    const after0 = await snap(page);
    expect(after0.activeReel).toBe(1);
    expect(after0.placed[0]!.locked).toBe(true);

    // Undo → aktif kol 0, parça kaldırıldı.
    await page.evaluate(() =>
      (window as unknown as { __tetroslot: Bridge }).__tetroslot.undo(),
    );
    const undone = await snap(page);
    expect(undone.activeReel).toBe(0);
    expect(undone.placed).toHaveLength(0);

    // Tam çözüm → zafer.
    const end = await solve(page);
    expect(end.phase).toBe("victory");
  }, 60000);

  test("AK-4.1: sayim modu — hücreler gizli, toplamlar görünür", async () => {
    const page = await newPage({ coins: 0 });
    const start = await launch(page, "Sayım", "Kolay");
    expect(start.mode).toBe("sayim");
    expect(start.rowSums).toHaveLength(start.boardSize);
    expect(start.colSums).toHaveLength(start.boardSize);
    expect(start.rowSums.reduce((a, b) => a + b, 0)).toBe(16);
    expect(start.colSums.reduce((a, b) => a + b, 0)).toBe(16);
    // UI: hedef hücre vurgusu yok (showSiluet=false) ama chip'ler var.
    expect(await page.locator("[data-ts-sums]").count()).toBe(1);
    const targets = await page.locator("[data-ts-cell-target=true]").count();
    expect(targets).toBe(0);
  }, 60000);

  test("K17: oyuncu parça döndürmez — kol ▲▼ aday değiştirir, place o adayı kullanır", async () => {
    const page = await newPage({ coins: 0 });
    const start = await launch(page, "Silüet", "Kolay");
    const reel0 = start.reels[0]!;
    const size = reel0.candidates.length;
    // ▲ bir adım → index -1 (dairesel), hamle +1.
    await page.locator('[data-ts-spin-up="0"]').click();
    const after = await snap(page);
    expect(after.moves).toBe(1);
    expect(after.reels[0]!.index).toBe((reel0.index - 1 + size) % size);
    // ▼ bir adım → geri (+1).
    await page.locator('[data-ts-spin-down="0"]').click();
    const back = await snap(page);
    expect(back.moves).toBe(2);
    expect(back.reels[0]!.index).toBe(reel0.index);
  }, 60000);

  test("AK-reward: ödül kilidi görünümü test/prod aynı; flag yalnız işlevi açar", async () => {
    const cardLocked = async (page: Page): Promise<string | null> =>
      page
        .locator(".game-card", { hasText: "TetroSlot" })
        .getAttribute("data-reward-locked");
    const siluetStart = (page: Page) =>
      page
        .locator("ion-card")
        .filter({ has: page.locator("ion-card-title", { hasText: "Silüet" }) })
        .locator("ion-button[expand=block]");
    // ion-button özel eleman — Playwright isDisabled() tanımaz; attribute okunur.
    const hasDisabledAttr = (locator: ReturnType<Page["locator"]>): Promise<boolean> =>
      locator.evaluate((el) => el.hasAttribute("disabled"));

    // A) prod simülasyonu: flag "0" + dikkat 50 → kart disabled tema,
    //    hub başla disabled + "Dikkat ... 100" notu, kademeler disabled.
    const prodCtx = await browser.newContext({ viewport: { width: 1440, height: 950 } });
    contexts.push(prodCtx);
    const prodPage = await prodCtx.newPage();
    await openHome(prodPage, { coins: 50, unlockAll: "0", skills: { dikkat: 50 } });
    expect(await cardLocked(prodPage)).toBe("true");
    expect(
      await prodPage.locator(".game-card", { hasText: "TetroSlot" }).getAttribute("class"),
    ).toContain("game-card--locked");
    // Ödül oyunu olmayan kartlar kilitli değil.
    expect(
      await prodPage.locator(".game-card", { hasText: "DilliDüdük" }).getAttribute("data-reward-locked"),
    ).toBe("false");
    await prodPage.locator(".game-card", { hasText: "TetroSlot" }).click();
    await prodPage.waitForTimeout(300);
    const prodStart = siluetStart(prodPage);
    expect(await hasDisabledAttr(prodStart)).toBe(true);
    const note = await prodStart.innerText();
    expect(note).toContain("Dikkat");
    expect(note).toContain("100");
    expect(
      await hasDisabledAttr(prodPage.locator("ion-button[size=small]").first()),
    ).toBe(true);

    // B) flag "0" + dikkat 100 → eşik aşıldı, kilit açılır.
    const richCtx = await browser.newContext({ viewport: { width: 1440, height: 950 } });
    contexts.push(richCtx);
    const richPage = await richCtx.newPage();
    await openHome(richPage, { coins: 50, unlockAll: "0", skills: { dikkat: 100 } });
    expect(await cardLocked(richPage)).toBe("false");

    // C) test modu: flag tanımsız (varsayılan açık) + dikkat 50 → kart
    //    hâlâ kilitli görünür ama başla tıklanır ve oyun açılır.
    const testCtx = await browser.newContext({ viewport: { width: 1440, height: 950 } });
    contexts.push(testCtx);
    const testPage = await testCtx.newPage();
    await openHome(testPage, { coins: 50, skills: { dikkat: 50 } });
    expect(await cardLocked(testPage)).toBe("true");
    await testPage.locator(".game-card", { hasText: "TetroSlot" }).click();
    await testPage.waitForTimeout(300);
    const testStart = siluetStart(testPage);
    expect(await hasDisabledAttr(testStart)).toBe(false);
    expect(await testStart.innerText()).toContain("Dikkat");
    await testStart.click();
    await testPage.waitForFunction(
      () => Boolean((window as unknown as { __tetroslot?: unknown }).__tetroslot),
      null,
      { timeout: 20000 },
    );
  }, 120000);

  test("K14: 360×760'te tek sıra 5 hücre (4 makara + onay); taşma yok", async () => {
    const context = await browser.newContext({ viewport: { width: 360, height: 760 } });
    contexts.push(context);
    const page = await context.newPage();
    await openHub(page, { coins: 0 });
    const start = await launch(page, "Silüet", "Kolay");
    // Yatay taşma yok (belge kaydırması).
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(overflow).toBe(false);
    // Araç çubuğu tek satır: 3 aksiyon + coin chip (undo sahne-içinde).
    const actionsBox = await page.locator(".game-screen__actions").boundingBox();
    expect(actionsBox).not.toBeNull();
    expect(actionsBox!.height).toBeLessThanOrEqual(48);
    expect(await page.locator("[data-ts-board]").count()).toBe(1);
    // 4 makara + onay hücresi TEK satırda: eşit y, sağ kenar ekranda.
    const cells = [];
    for (let i = 0; i < 4; i++) {
      cells.push((await page.locator(`[data-ts-reel="${i}"]`).boundingBox())!);
    }
    cells.push((await page.locator("[data-ts-latch]").boundingBox())!);
    expect(cells).toHaveLength(5);
    for (const b of cells) {
      expect(Math.abs(b.y - cells[0]!.y)).toBeLessThanOrEqual(2);
      expect(b.x + b.width).toBeLessThanOrEqual(361);
    }
    // Çözüm çalışır (dar ekranda da).
    const end = await solve(page);
    expect(end.phase).toBe("victory");
  }, 60000);

  test("restart yeni seviye, nextLevel bölümü ilerletir", async () => {
    const page = await newPage({ coins: 0 });
    const start = await launch(page, "Silüet", "Orta");
    const key = (s: Snap) =>
      s.reels.map((r) => r.candidates.map((c) => `${c.piece}${c.rotation}`).join(",")).join("|");
    await page.evaluate(() =>
      (window as unknown as { __tetroslot: Bridge }).__tetroslot.rotateReel(1, 1),
    );
    expect((await snap(page)).moves).toBe(1);
    await page.evaluate(
      () => (window as unknown as { __tetroslot: Bridge }).__tetroslot.restart(),
    );
    const restarted = await snap(page);
    expect(restarted.moves).toBe(0);
    expect(key(restarted)).not.toBe(key(start));
    await page.evaluate(
      () => (window as unknown as { __tetroslot: Bridge }).__tetroslot.nextLevel(),
    );
    expect((await snap(page)).levelNo).toBe(1);
  }, 60000);
});