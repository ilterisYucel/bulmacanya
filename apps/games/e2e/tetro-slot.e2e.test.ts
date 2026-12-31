/**
 * TetroSlot (tetro-slot) e2e — 3 mod × 3 kademe (Silüet / Sayım / Sıra) +
 * kilit + ders + ipucu/coin + siluet Onayla-düz tiling (N/4 ışığı) + sira
 * YERLEŞTİR (doomed şerit + Yeniden Başla) + responsive 360px.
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
  revealCells: Array<[number, number]>;
  reels: Array<{ candidates: Variant[]; index: number }>;
  placed: Array<{ reel: number; piece: string; rotation: number; row: number; col: number; locked: boolean }>;
  activeReel: number;
  moves: number;
  wrongConfirms: number;
  wrongMatch: number | null;
  doomed: boolean;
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
  confirm(): void;
  placeNext(): void;
  resetBoard(): void;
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

/**
 * K10-rev par kanıtı: par = ilk çözüm yolunun kol adımları (dairesel mesafe)
 * + 1 mandal (siluet/sayim) veya +4 yerleştir (sira).
 */
function parFrom(snap: Snap): number {
  let steps = 0;
  for (const st of snap.solutionPaths[0]!.steps) {
    const reel = snap.reels[st.reel]!;
    const n = reel.candidates.length;
    const d = (((st.candidateIndex - reel.index) % n) + n) % n;
    steps += Math.min(d, n - d);
  }
  return steps + (snap.mode === "sira" ? 4 : 1);
}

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

/**
 * Adım: kol seç (yalnız siluet/sayim) + aday index'e dön. `place` çağrısı
 * mod-farkındalıklı: sayim → hücre place; sira → placeNext; siluet → yok.
 */
async function spinStep(page: Page, step: Step): Promise<void> {
  const s0 = await snap(page);
  if (s0.mode !== "sira") {
    await page.evaluate(({ r }) => {
      (window as unknown as { __tetroslot: Bridge }).__tetroslot.selectReel(r);
    }, { r: step.reel });
  }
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
}

/** Adım: spin + mod-özel yerleştirme (place / placeNext). */
async function applyStep(page: Page, step: Step): Promise<void> {
  await spinStep(page, step);
  const s = await snap(page);
  if (s.mode === "sira") {
    await page.evaluate(() =>
      (window as unknown as { __tetroslot: Bridge }).__tetroslot.placeNext(),
    );
  }
}

/**
 * Çözüm yolu 0'ı uygula. Siluet/sayim: Onayla-düz (K19/K24 — tahta tıklama
 * yok); sira: placeNext×4 (otomatik zafer). En kısa yol seçilir (moves ≤ par).
 */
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
  if (s0.mode === "siluet" || s0.mode === "sayim") {
    await page.evaluate(() =>
      (window as unknown as { __tetroslot: Bridge }).__tetroslot.confirm(),
    );
  }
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
        .evaluate((el) => el.getAttribute("data-reward-locked") === "true");
    for (const mode of MODES) {
      expect(await disabled(mode.label, "Kolay")).toBe(false);
      expect(await disabled(mode.label, "Orta")).toBe(true);
      expect(await disabled(mode.label, "Zor")).toBe(true);
    }
  });

  test("AK-4.1: satranç chip'leri yalnız sayim'de — siluet/sira flex düzeni", async () => {
    for (const label of ["Silüet", "Sıra"]) {
      const page = await newPage({ coins: 0 });
      await launch(page, label, "Kolay");
      expect(await page.locator("[data-ts-row-sum]").count(), label).toBe(0);
      expect(await page.locator("[data-ts-col-sum]").count(), label).toBe(0);
      expect(await page.locator(".ts-sum--corner").count(), label).toBe(0);
      // Tahta tek yerleşim öğesi: flex → chip yok, board ortalanır.
      expect(
        await page.evaluate(() => {
          const wrap = document.querySelector("[data-ts-sums]") as HTMLElement | null;
          return wrap ? getComputedStyle(wrap).display : "missing";
        }),
      ).toBe("flex");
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
        expect(end.wrongMatch).toBeNull();
        expect(end.doomed).toBe(false);
        expect(end.placed).toHaveLength(4);
        // K10-rev: par = çözüm yolu adımları + 1 mandal (siluet/sayim) / +4
        // yerleştir (sira). Solve seviyeyi değiştirmez → end.par = start.par.
        expect(start.par).toBe(parFrom(start));
        expect(end.par).toBe(start.par);
        if (mode.id === "sira") {
          expect(end.placed.every((p) => p.locked)).toBe(true);
        }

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

  test("AK-2.x: Onayla-düz — siluet/sayim aynı dal; Onayla hep açık, N/4 ışığı", async () => {
     // --- Silüet: Onayla-düz (K19) ---
     const page = await newPage({ coins: 0 });
     const start = await launch(page, "Silüet", "Kolay");
     const latch = page.locator("[data-ts-latch]");
     expect(await latch.count()).toBe(1);
     expect(await latch.evaluate((el) => el.tagName)).toBe("BUTTON");

     // 5. slot hep açık (0 parça yerleşikken bile).
     expect(await latch.evaluate((el) => el.hasAttribute("disabled"))).toBe(false);
     // Sahne-içi undo hiçbir modda yok (K24-rev).
     expect(await page.locator("[data-ts-undo]").count()).toBe(0);
     // Hücreler React-oluşturmalı (DOM API'siyle dokunma imkânsız; place yok, K24-rev).
     expect(
       await page.evaluate(() => {
         const el = document.querySelector("[data-ts-cell]");
         return el instanceof HTMLButtonElement &&
           !el.hasAttribute("onclick")
           ? "button-no-native"
           : "other";
       }),
     ).toBe("button-no-native");

     // Yanlış onay: başlangıç kolları çözüm dışı → N/4 ışığı.
     await latch.click();
     const wrong = await snap(page);
     expect(wrong.phase).toBe("playing");
     expect(wrong.wrongConfirms).toBe(1);
     expect(wrong.moves).toBe(1);
     expect(wrong.wrongMatch).not.toBeNull();
     expect(wrong.wrongMatch!).toBeGreaterThanOrEqual(0);
     expect(wrong.wrongMatch!).toBeLessThanOrEqual(3);
     expect(wrong.placed).toHaveLength(0); // tahta boş kaldı
     // UI: wrong bandı "N/4 kol doğru" ışığı.
     await page.waitForSelector("[data-ts-wrong]");
     expect(await page.locator("[data-ts-wrong]").innerText()).toContain("/4 kol doğru");

     // Doğru kombinasyon → Onayla zafer (parçalar tek geçişte yerleşir).
     const steps = start.solutionPaths[0]!.steps;
     for (const step of steps) await applyStep(page, step);
     await page.evaluate(() =>
       (window as unknown as { __tetroslot: Bridge }).__tetroslot.confirm(),
     );
     const won = await snap(page);
     expect(won.phase).toBe("victory");
     expect(won.placed).toHaveLength(4);
     expect(won.wrongConfirms).toBe(1);
     await page.waitForSelector(".level-end", { timeout: 5000 });
     expect(await page.locator("[data-ts-next]").count()).toBe(1);
   }, 60000);

   test("AK-2.x: sayim Onayla-düz — Onayla hep açık, yanlış → N/4, doğru yol → zafer", async () => {
     const page = await newPage({ coins: 0 });
     const start = await launch(page, "Sayım", "Kolay");
     const latch = page.locator("[data-ts-latch]");

     // Latch hep açık (0 parça yerleşikken bile; K24 — kapı yok).
     expect(await latch.evaluate((el) => el.hasAttribute("disabled"))).toBe(false);

     // Yanlış onay: başlangıç kolları çözüm dışı → N/4 ışığı, tahta boş.
     await latch.click();
     const wrong = await snap(page);
     expect(wrong.phase).toBe("playing");
     expect(wrong.wrongConfirms).toBe(1);
     expect(wrong.moves).toBe(1);
     expect(wrong.wrongMatch).not.toBeNull();
     expect(wrong.wrongMatch!).toBeLessThanOrEqual(3);
     expect(wrong.placed).toHaveLength(0);
     await page.waitForSelector("[data-ts-wrong]");
     expect(await page.locator("[data-ts-wrong]").innerText()).toContain("/4 kol doğru");

     // Doğru yol: kolları adaylara getir + Onayla → 4 parça tek geçişte yerleşir.
     const steps = start.solutionPaths[0]!.steps;
     for (const step of steps) await applyStep(page, step);
     await latch.click();
     const won = await snap(page);
     expect(won.phase).toBe("victory");
     expect(won.placed).toHaveLength(4);
     expect(won.wrongConfirms).toBe(1);
     await page.waitForSelector(".level-end", { timeout: 5000 });
     expect(await page.locator("[data-ts-next]").count()).toBe(1);
   }, 60000);

   test("AK-4.2: sira modu — sıra dışı kol no-op; YERLEŞTİR otomatik yerleştirir", async () => {
     const page = await newPage({ coins: 0 });
     const start = await launch(page, "Sıra", "Kolay");
     expect(start.activeReel).toBe(0);

     // Sıra dışı kol: rotateReel no-op (moves 0).
     await page.evaluate(() =>
       (window as unknown as { __tetroslot: Bridge }).__tetroslot.rotateReel(2, 1),
     );
     expect((await snap(page)).moves).toBe(0);

     // 5. slot YERLEŞTİR etiketiyle (CSS uppercase → innerText "YERLEŞTİR";
     // toLowerCase Türkçe birleşik nokta üretir → normalize).
     const label = (await page.locator("[data-ts-confirm]").innerText()).toLowerCase();
     expect(label.replace(/i̇/g, "i")).toContain("yerleştir");

     // 1. adımı yerleştir → aktif kol 1; sahne-içi undo yok (K24-rev).
     const step0 = start.solutionPaths[0]!.steps[0]!;
     await applyStep(page, step0);
     const after0 = await snap(page);
     expect(after0.activeReel).toBe(1);
     expect(after0.placed[0]!.locked).toBe(true);
     expect(await page.locator("[data-ts-undo]").count()).toBe(0);

      // K25: YERLEŞTİR col-major — ilk parça 0. sütunda (sol kenar),
      // feasibility aynen; doomed senkronu yalnız derinlik 2'de bulunur.
      expect(after0.placed[0]!.col).toBe(0);

     // Kalan adımlar (step0 yerleştirildi): placeNext×3 → otomatik zafer.
     // (solve yeniden değil — ilk adım zaten uygulandı.)
     for (const step of start.solutionPaths[0]!.steps.slice(1)) {
       await applyStep(page, step);
     }
     const end = await snap(page);
     expect(end.phase).toBe("victory");
     expect(end.doomed).toBe(false);
     expect(end.placed).toHaveLength(4);
   }, 60000);

   test("AK-4.2: sira doomed → uyarı şeridi + Yeniden Başla aynı seviyeyi verir (K20)", async () => {
     const page = await newPage({ coins: 0 });
     // Seed 42: modül bridge'i; doom'u bridge üzerinden senkron bul.
     const start = await launch(page, "Sıra", "Kolay");
     const seed = 42;
     // Bridge'e erişim: window.__tetroslot — doom senkronu: her aday dene.
     const found = await page.evaluate((s) => {
       const bridge = (window as unknown as { __tetroslot: Bridge }).__tetroslot;
       const s0 = bridge.getSnapshot();
       const size = s0.reels[0]!.candidates.length;
       for (let c = 0; c < size; c++) {
         // Yeniden kur: her aday için kolu çevir + placeNext, doomed ara.
         bridge.resetBoard(); // no-op guard (doom değil)
         const cur = bridge.getSnapshot().reels[0]!.index;
         if (cur !== c) {
           let guard = 0;
           while (bridge.getSnapshot().reels[0]!.index !== c && guard++ < size + 1) {
             const n = bridge.getSnapshot().reels[0]!.candidates.length;
             const k = bridge.getSnapshot().reels[0]!.index;
             const fwd = (((c - k) % n) + n) % n;
             bridge.rotateReel(0, fwd <= n - fwd ? 1 : -1);
           }
         }
         bridge.placeNext();
         const snap = bridge.getSnapshot();
         if (snap.doomed) return { candidate: c, snap };
       }
       return null;
     }, seed);
     expect(found).not.toBeNull();
     const doomedSnap = found!.snap;
     // UI: uyarı şeridi + Yeniden Başla butonu + doom işaretli boş hücreler.
     await page.waitForSelector("[data-ts-doomed]");
     expect(await page.locator("[data-ts-doomed]").innerText()).toContain("Çözülemez kaldı");
     expect(await page.locator("[data-ts-reset-board]").count()).toBe(1);
     // Çarklar kilitli: rotateReel no-op.
     const movesBefore = doomedSnap.moves;
     await page.evaluate(() =>
       (window as unknown as { __tetroslot: Bridge }).__tetroslot.rotateReel(1, 1),
     );
     expect((await snap(page)).moves).toBe(movesBefore);
     // Boş hedef hücreler doom işaretli (en az 1; parça hiç düşmemiş olabilir).
     const doomCells = await page.locator(".ts-cell.is-doom-empty").count();
     expect(doomCells).toBeGreaterThanOrEqual(1);

     // Yeniden Başla → aynı seviye, sayaçlar sıfır, çarklar başlangıç konumuna.
     await page.locator("[data-ts-reset-board]").click();
     const reset = await snap(page);
     expect(reset.doomed).toBe(false);
     expect(reset.moves).toBe(0);
     expect(reset.placed).toHaveLength(0);
     expect(reset.wrongConfirms).toBe(0);
     expect(reset.wrongMatch).toBeNull();
     expect(reset.reels.map((r) => r.index)).toEqual(start.reels.map((r) => r.index));
     // Aynı seviye: hedef değişmedi.
     expect(reset.target).toEqual(doomedSnap.target);
     expect(await page.locator("[data-ts-doomed]").count()).toBe(0);

     // Aynı silüetle çöz → zafer (yeniden başlama işe yaradı).
     const end = await solve(page);
     expect(end.phase).toBe("victory");
   }, 60000);

   test("AK-4.1: sayim modu — hücreler gizli, toplamlar satranç düzeninde", async () => {
    const page = await newPage({ coins: 0 });
    const start = await launch(page, "Sayım", "Kolay");
    expect(start.mode).toBe("sayim");
    expect(start.rowSums).toHaveLength(start.boardSize);
    expect(start.colSums).toHaveLength(start.boardSize);
    expect(start.rowSums.reduce((a, b) => a + b, 0)).toBe(16);
    expect(start.colSums.reduce((a, b) => a + b, 0)).toBe(16);
    // UI: hedef hücre vurgusu yok (showSiluet=false) ama satranç chip'leri var.
    expect(await page.locator("[data-ts-sums]").count()).toBe(1);
    expect(await page.locator("[data-ts-row-sum]").count()).toBe(start.boardSize);
    expect(await page.locator("[data-ts-col-sum]").count()).toBe(start.boardSize);
    // Köşe Σ: sol üstte, satır/sütun chip'leri dışarıda.
    expect(await page.locator(".ts-sum--corner").count()).toBe(1);
    const wrapBox = (await page.locator("[data-ts-sums]").boundingBox())!;
    const boardBox = (await page.locator("[data-ts-board]").boundingBox())!;
    const cell00 = (await page.locator("[data-ts-cell='0,0']").boundingBox())!;
    // Chip ızgarası tahtanın sağında: sol chip sütunu + tahta = 6 sütun.
    expect(cell00.x).toBeGreaterThan(wrapBox.x);
    // Satır toplamı sol başında, hücre satır merkezi hizalı (±5px —
    // tahtanın 6px padding'i track eşitliğini ±4.75 kaydırır).
    const rowBox = (await page.locator("[data-ts-row-sum='0']").boundingBox())!;
    expect(rowBox.x + rowBox.width / 2).toBeLessThan(boardBox.x);
    expect(Math.abs(rowBox.y + rowBox.height / 2 - (cell00.y + cell00.height / 2))).toBeLessThanOrEqual(5);
    // Sütun toplamı üst başında, sütun merkezi hizalı (±5px).
    const colBox = (await page.locator("[data-ts-col-sum='0']").boundingBox())!;
    expect(colBox.y + colBox.height).toBeLessThan(boardBox.y);
    expect(Math.abs(colBox.x + colBox.width / 2 - (cell00.x + cell00.width / 2))).toBeLessThanOrEqual(5);
    const targets = await page.locator("[data-ts-cell-target=true]").count();
    expect(targets).toBe(0);
    // K24 rev: subgrid gap çakışması bitti — 25 hücre eşit boyda (köşe-kenar
    // karışması ölçülür; ±0.5px track yuvarlama payı).
    const cellBoxes = await page.evaluate(() => {
      const out: Array<[number, number]> = [];
      for (const c of document.querySelectorAll<HTMLElement>("[data-ts-cell]")) {
        const r = c.getBoundingClientRect();
        out.push([r.width, r.height]);
      }
      return out;
    });
    expect(cellBoxes).toHaveLength(25);
    const [w0, h0] = cellBoxes[0]!;
    for (const [w, h] of cellBoxes) {
      expect(Math.abs(w - w0)).toBeLessThanOrEqual(0.5);
      expect(Math.abs(h - h0)).toBeLessThanOrEqual(0.5);
    }
    // K24 rev: tahta her modda KENDİ sabit kuralıyla çizilir —
    // min(72vw, 340px) + aspect-ratio 1/1. Sayım wrap'ı tahtayı esnetmez
    // (wrap 622px'e şiip stage'i 21px taşırıyordu → overflow 0).
    expect(Math.abs(boardBox.width - 340)).toBeLessThanOrEqual(1);
    expect(Math.abs(boardBox.height - 340)).toBeLessThanOrEqual(1);
    const overflow = await page.evaluate(() => {
      const s = document.querySelector<HTMLElement>("[data-ts-stage]")!;
      return s.scrollHeight - s.clientHeight;
    });
    expect(overflow).toBe(0);
  }, 60000);

  test("K24 rev: siluet/sıra tahtası kare ızgara — hücre çubuk değil kare (326×10 regresyonu)", async () => {
    for (const label of ["Silüet", "Sıra"]) {
      const page = await newPage({ coins: 0 });
      const start = await launch(page, label, "Kolay");
      expect(start.mode).toBe(label === "Silüet" ? "siluet" : "sira");
      // Inline grid-template geri geldi → 5×5 (veya 6×6) eşit kare hücreler.
      const cellBoxes = await page.evaluate(() => {
        const out: Array<[number, number]> = [];
        for (const c of document.querySelectorAll<HTMLElement>("[data-ts-cell]")) {
          const r = c.getBoundingClientRect();
          out.push([r.width, r.height]);
        }
        return out;
      });
      expect(cellBoxes).toHaveLength(start.boardSize * start.boardSize);
      const [w0, h0] = cellBoxes[0]!;
      expect(w0).toBeGreaterThan(30); // çubuk değil (K24 kırıklığı: 10px)
      for (const [w, h] of cellBoxes) {
        expect(Math.abs(w - w0)).toBeLessThanOrEqual(0.5);
        expect(Math.abs(h - h0)).toBeLessThanOrEqual(0.5);
      }
    }
  }, 60000);

  test("K26/AK-4.4: sayim reveal kareleri — 4 hücre target üyesi; siluet/sira'da yok", async () => {
    const page = await newPage({ coins: 0 });
    const start = await launch(page, "Sayım", "Kolay");
    expect(start.revealCells).toHaveLength(4);
    const seen = new Set<string>();
    for (const [r, c] of start.revealCells) {
      expect(start.target[r]![c], `reveal ${r},${c} target dışı`).toBe(1);
      seen.add(`${r},${c}`);
    }
    expect(seen.size).toBe(4); // tekil
    // UI: tam 4 hücre data-ts-reveal işaretli.
    expect(await page.locator('[data-ts-reveal="true"]').count()).toBe(4);
    // Siluet: reveal yok (tahta zaten görünür) — fresh page (stage hub'ı örtüyor).
    const page2 = await newPage({ coins: 0 });
    const sil = await launch(page2, "Silüet", "Kolay");
    expect(sil.revealCells).toEqual([]);
    expect(await page2.locator('[data-ts-reveal="true"]').count()).toBe(0);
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

  test("AK-reward: ödül kilidi canlı kilit dili — test/prod görünüm aynı; flag yalnız işlevi açar", async () => {
    const cardLocked = async (page: Page): Promise<string | null> =>
      page
        .locator(".game-card", { hasText: "TetroSlot" })
        .getAttribute("data-reward-locked");
    const siluetStart = (page: Page) =>
      page
        .locator("ion-card")
        .filter({ has: page.locator("ion-card-title", { hasText: "Silüet" }) })
        .locator("ion-button[expand=block]");
    // ion-button özel eleman — aria host'a yansımıyor; data kanca okunur.
    const dataLocked = (
      locator: ReturnType<Page["locator"]>,
    ): Promise<boolean> =>
      locator.evaluate((el) => el.getAttribute("data-reward-locked") === "true");

    // A) prod simülasyonu: flag "0" + dikkat 50 → kartta canlı kilit rozeti,
    //    hub'da progress CTA (🔒 Dikkat 50/100) + alt ipucu + kilitli çipler.
    const prodCtx = await browser.newContext({ viewport: { width: 1440, height: 950 } });
    contexts.push(prodCtx);
    const prodPage = await prodCtx.newPage();
    await openHome(prodPage, { coins: 50, unlockAll: "0", skills: { dikkat: 50 } });
    expect(await cardLocked(prodPage)).toBe("true");
    expect(
      await prodPage.locator(".game-card", { hasText: "TetroSlot" }).getAttribute("class"),
    ).toContain("game-card--locked");
    // Canlı kart: rozet 🔒 Dikkat 50/100; ödül oyunu olmayan kartta rozet yok.
    const badge = prodPage
      .locator(".game-card", { hasText: "TetroSlot" })
      .locator(".game-card__reward");
    expect(await badge.count()).toBe(1);
    expect(await badge.innerText()).toContain("Dikkat");
    expect(await badge.innerText()).toContain("50/100");
    expect(
      await prodPage
        .locator(".game-card", { hasText: "DilliDüdük" })
        .locator(".game-card__reward")
        .count(),
    ).toBe(0);
    await prodPage.locator(".game-card", { hasText: "TetroSlot" }).click();
    await prodPage.waitForTimeout(300);
    const prodStart = siluetStart(prodPage);
    expect(await dataLocked(prodStart)).toBe(true);
    const label = await prodStart.innerText();
    expect(label).toContain("Dikkat");
    expect(label).toContain("50/100");
    // Progress dolgu %50 + alt ipucu satırı.
    expect(
      await prodPage
        .locator(".reward-cta__fill")
        .first()
        .evaluate((el) => el.style.getPropertyValue("--reward-fill")),
    ).toBe("50%");
    const note = prodPage.locator("[data-reward-note]").first();
    expect(await note.innerText()).toContain("Dikkat");
    expect(await note.innerText()).toContain("100");
    // Kademe çipleri canlı kilitli (ödül kilidi).
    expect(
      await dataLocked(prodPage.locator("ion-button[size=small]").first()),
    ).toBe(true);
    // Tıklama sessiz değil: sarsıntı + ipucu vurgusu; oyun açılmaz.
    await prodStart.click();
    expect(await prodStart.getAttribute("class")).toContain("is-shake");
    expect(await note.getAttribute("class")).toContain("is-flash");

    // B) flag "0" + dikkat 100 → eşik aşıldı: rozet ve kilit yok.
    const richCtx = await browser.newContext({ viewport: { width: 1440, height: 950 } });
    contexts.push(richCtx);
    const richPage = await richCtx.newPage();
    await openHome(richPage, { coins: 50, unlockAll: "0", skills: { dikkat: 100 } });
    expect(await cardLocked(richPage)).toBe("false");
    expect(
      await richPage
        .locator(".game-card", { hasText: "TetroSlot" })
        .locator(".game-card__reward")
        .count(),
    ).toBe(0);

    // C) test modu: flag tanımsız (varsayılan açık) + dikkat 50 → görünüm
    //    BİREBİR aynı (rozet + progress CTA + aria-disabled) ama tık → oyun.
    const testCtx = await browser.newContext({ viewport: { width: 1440, height: 950 } });
    contexts.push(testCtx);
    const testPage = await testCtx.newPage();
    await openHome(testPage, { coins: 50, skills: { dikkat: 50 } });
    expect(await cardLocked(testPage)).toBe("true");
    await testPage.locator(".game-card", { hasText: "TetroSlot" }).click();
    await testPage.waitForTimeout(300);
    const testStart = siluetStart(testPage);
    expect(await testStart.getAttribute("class")).toContain("reward-cta__btn");
    expect(await testStart.innerText()).toContain("Dikkat");
    expect(await testStart.innerText()).toContain("50/100");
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