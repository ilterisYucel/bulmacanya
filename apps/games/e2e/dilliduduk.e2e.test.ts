/**
 * DilliDüdük (dilliduduk) e2e — 3 mod × 3 kademe (Kasa Kilidi / Düdük Dinle /
 * Anlam Avı) + kilit + ders + ipucu/coin + ses/MP3 manifest + anlam balonu
 * + K17 (sabit 3 slot, oyun içi dil seçimi, boş slot, kaynak dil, kasa içi
 * durum şeridi).
 *
 * Çalıştırma: DD_E2E=1 bun test e2e/dilliduduk.e2e.test.ts
 */
import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import { existsSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Browser, BrowserContext, Page } from "playwright-core";
import { audioUrl } from "../src/dilliduduk/ui/audioManifest";
import { BASE, launchBrowser } from "./lib";

const RUN = process.env.DD_E2E === "1";

interface Reel {
  lang: "tr" | "en" | "ru";
  words: string[];
  audioKeys: string[];
  glosses: string[];
  index: number;
  locked: boolean;
  source: boolean;
  matched: boolean;
  targetIndex: number;
}

interface Slot {
  lang: "tr" | "en" | "ru" | null;
  reel: Reel | null;
}

interface Snap {
  mode: "kasa" | "dinle" | "anlam";
  tier: "kolay" | "orta" | "zor";
  levelNo: number;
  phase: "playing" | "victory";
  playerLang: "tr" | "en" | "ru";
  slots: Slot[];
  clue: { kind: "word" | "audio" | "gloss"; text?: string; audioKey?: string };
  moves: number;
  par: number;
  score: number;
  stars: number;
  solved: boolean;
  hintReel: number | null;
  hintDir: -1 | 1 | null;
  hintUsed: boolean;
  hintAvailable: boolean;
  wrongConfirms: number;
  showTutorial: boolean;
}

interface Bridge {
  getSnapshot(): Snap;
  rotate(slot: number, delta: -1 | 1): void;
  confirm(): void;
  setSlotLang(slot: number, lang: "tr" | "en" | "ru" | null): void;
  setPlayerLang(lang: "tr" | "en" | "ru"): void;
  requestHint(type: "ipucu"): Promise<boolean>;
  clearHint(): void;
  dismissTutorial(): void;
  restart(): void;
  nextLevel(): void;
  exit(): void;
}

const snap = (page: Page): Promise<Snap> =>
  page.evaluate(
    () => (window as unknown as { __dilliduduk: Bridge }).__dilliduduk.getSnapshot(),
  );

/** Aktif çarklar (snapshot sırası korunur). */
const activeReels = (s: Snap): Reel[] =>
  s.slots.map((x) => x.reel).filter((r): r is Reel => r !== null);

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
  await page.locator(".game-card", { hasText: "DilliDüdük" }).click();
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
    () => Boolean((window as unknown as { __dilliduduk?: unknown }).__dilliduduk),
    null,
    { timeout: 20000 },
  );
  if (dismissTutorial) {
    await page.waitForSelector("[data-dd-stage]", { timeout: 5000 });
    await page.waitForTimeout(150);
    await page.evaluate(() => {
      const bridge = (window as unknown as { __dilliduduk: Bridge }).__dilliduduk;
      if (bridge.getSnapshot().showTutorial) bridge.dismissTutorial();
    });
    await page.waitForFunction(() => !document.querySelector(".tutorial-modal"), null, {
      timeout: 5000,
    });
  }
  return snap(page);
}

const rotate = (page: Page, slot: number, delta: -1 | 1): Promise<void> =>
  page.evaluate(
    ({ r, d }) =>
      (window as unknown as { __dilliduduk: Bridge }).__dilliduduk.rotate(r, d),
    { r: slot, d: delta },
  );

/** Çarkları hedef konuma en kısa yoldan çevir (snapshot.targetIndex); onay yok. */
async function align(page: Page): Promise<Snap> {
  for (let guard = 0; guard < 80; guard++) {
    const s = await snap(page);
    if (s.phase !== "playing") return s;
    const r = s.slots.findIndex(
      (slot) =>
        slot.reel !== null && !slot.reel.locked && slot.reel.index !== slot.reel.targetIndex,
    );
    if (r < 0) return s;
    const reel = s.slots[r]!.reel!;
    const n = reel.words.length;
    const forward = (((reel.targetIndex - reel.index) % n) + n) % n;
    await rotate(page, r, forward <= n - forward ? 1 : -1);
  }
  return snap(page);
}

/** Hizala + mandal onayı (K16). */
async function solve(page: Page): Promise<Snap> {
  await align(page);
  const s = await snap(page);
  if (s.phase === "playing") {
    await page.evaluate(() =>
      (window as unknown as { __dilliduduk: Bridge }).__dilliduduk.confirm(),
    );
  }
  return snap(page);
}

const MODES = [
  { label: "Kasa Kilidi", id: "kasa" },
  { label: "Düdük Dinle", id: "dinle" },
  { label: "Anlam Avı", id: "anlam" },
] as const;

const TIERS = [
  { label: "Kolay", id: "kolay", coin: 0 },
  { label: "Orta", id: "orta", coin: 1 },
  { label: "Zor", id: "zor", coin: 2 },
] as const;

describe.skipIf(!RUN)("DilliDüdük e2e — 3 mod × 3 kademe", () => {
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

  test("AK-4.1: ana ekran kartı DilliDüdük + skill tag'leri (Kelime, Hafıza, Zeka)", async () => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 950 } });
    contexts.push(context);
    const page = await context.newPage();
    await openHome(page);
    const card = page.locator(".game-card", { hasText: "DilliDüdük" });
    expect(await card.count()).toBe(1);
    const tags = await card.locator(".skill-tag").allInnerTexts();
    expect(tags).toEqual(["Kelime", "Hafıza", "Zeka"]);
  });

  test("AK-4.1: hub başlığı + 3 mod kartı + kilitler (forceLocks); dil bölümü yok (K17.8)", async () => {
    const page = await newPage({ forceLocks: true });
    expect(await page.locator(".game-hero__title").innerText()).toBe("DilliDüdük");
    for (const mode of MODES) {
      expect(await page.locator("ion-card", { hasText: mode.label }).count()).toBe(1);
    }
    // K17.8: hub'daki dil seçimi kaldırıldı.
    expect(await page.locator("[data-dd-langs]").count()).toBe(0);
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
        expect(start.playerLang).toBe("tr");
        expect(start.slots).toHaveLength(3);
        const reels = activeReels(start);
        expect(reels).toHaveLength(3);
        const words = tier.id === "kolay" ? 3 : tier.id === "orta" ? 5 : 10;
        for (const reel of reels) {
          expect(reel.words).toHaveLength(words);
          expect(reel.audioKeys.every((k) => k.startsWith(`${reel.lang}/`))).toBe(true);
          expect(reel.glosses.every((g) => g.length > 0)).toBe(true);
        }
        if (mode.id === "anlam") {
          expect(reels.every((r) => !r.locked)).toBe(true);
          expect(start.clue.kind).toBe("gloss");
          expect((start.clue.text ?? "").length).toBeGreaterThan(0);
        } else {
          const locked = reels.filter((r) => r.locked);
          expect(locked).toHaveLength(1);
          expect(locked[0]!.lang).toBe("tr");
          expect(locked[0]!.source).toBe(true);
          expect(locked[0]!.index).toBe(locked[0]!.targetIndex);
          expect(start.clue.kind).toBe(mode.id === "kasa" ? "word" : "audio");
        }

        const end = await solve(page);
        expect(end.phase).toBe("victory");
        expect(end.stars).toBe(3);
        expect(end.moves).toBe(end.par);
        expect(end.score).toBeGreaterThan(0);

        const saved = await page.evaluate(() =>
          JSON.parse(localStorage.getItem("dilliduduk.progress") ?? "[]"),
        );
        expect(
          (saved as { mode: string; tier: string; levelsDone: number }[]).some(
            (p) => p.mode === mode.id && p.tier === tier.id && p.levelsDone >= 1,
          ),
        ).toBe(true);
        expect(await balance(page)).toBe(200 + tier.coin);
        const profileSkills = await skills(page);
        expect(profileSkills.kelime).toBeGreaterThanOrEqual(1);
        expect(profileSkills.hafiza).toBeGreaterThanOrEqual(1);
        if (tier.id === "zor") expect(profileSkills.zeka).toBeGreaterThanOrEqual(1);
        else expect(profileSkills.zeka ?? 0).toBe(0);

        await page.waitForSelector(".level-end", { timeout: 5000 });
        expect(await page.locator("[data-dd-next]").count()).toBe(1);
      }, 120000);
    }
  }

  test("AK-4.2: moda özel 2 adımlık ders ilk açılışta; bayraklar bağımsız", async () => {
    const page = await newPage();
    await launch(page, "Kasa Kilidi", "Kolay", false);
    await page.waitForSelector(".tutorial-modal", { timeout: 5000 });
    expect(await page.locator(".tutorial-modal__title").innerText()).toContain(
      "Kasa Kilidi — Nasıl Oynanır?",
    );
    expect(await page.locator(".tutorial-modal__dot").count()).toBe(2);
    await page.locator(".tutorial-modal .game-btn:not(.game-btn--ghost)").click();
    expect(await page.locator(".tutorial-modal__step").innerText()).toBe("2 / 2");
    await page.locator(".tutorial-modal .game-btn--ghost").click();
    await page.waitForSelector(".tutorial-modal", { state: "detached" });
    expect(
      await page.evaluate(() => localStorage.getItem("dilliduduk.tutorial.kasa")),
    ).toBe("1");
    expect(
      await page.evaluate(() => localStorage.getItem("dilliduduk.tutorial.dinle")),
    ).toBeNull();
    await page.evaluate(
      () => (window as unknown as { __dilliduduk: Bridge }).__dilliduduk.exit(),
    );
    await page.waitForSelector(".game-hero__howto");
    await launch(page, "Düdük Dinle", "Kolay", false);
    await page.waitForSelector(".tutorial-modal", { timeout: 5000 });
    expect(await page.locator(".tutorial-modal__title").innerText()).toContain(
      "Düdük Dinle — Nasıl Oynanır?",
    );
  }, 60000);

  test("AK-5.1: ipucu 1 coin, seviye başına 1; çark + yön işaretlenir; bakiye 0'da disabled", async () => {
    const page = await newPage({ coins: 50 });
    await launch(page, "Anlam Avı", "Kolay");
    const start = await snap(page);
    expect(start.hintAvailable).toBe(true);

    await page.locator('.game-screen__rail--right .game-action[title="İpucu"]').click();
    await page.waitForSelector("[data-hint-sheet]");
    expect(await page.locator("[data-hint-cost]").innerText()).toContain("1");
    await page.locator(".hint-sheet__btn").click();
    await page.waitForFunction(
      () =>
        (window as unknown as { __dilliduduk: Bridge }).__dilliduduk.getSnapshot()
          .hintReel !== null,
    );
    const hinted = await snap(page);
    expect(hinted.hintReel).not.toBeNull();
    expect(hinted.hintDir === 1 || hinted.hintDir === -1).toBe(true);
    expect(hinted.hintAvailable).toBe(false);
    expect(await balance(page)).toBe(49);
    // Chip yok: slotun kendisi yanar.
    expect(await page.locator(".dd-hintline").count()).toBe(0);

    // Ortak mekanizma: çark hedef kelimeye döner ve kendi kilidini vurur.
    await page.waitForFunction(
      (r) => {
        const s = (window as unknown as { __dilliduduk: Bridge }).__dilliduduk.getSnapshot();
        const slot = s.slots[r]!;
        return slot.reel !== null && slot.reel.locked && slot.reel.index === slot.reel.targetIndex;
      },
      hinted.hintReel!,
    );
    const landed = (await snap(page)).slots[hinted.hintReel!]!.reel!;
    expect(landed.locked).toBe(true);
    expect(landed.index).toBe(landed.targetIndex);
    expect(
      await page.locator(`[data-dd-reel="${hinted.hintReel}"]`).getAttribute("class"),
    ).toContain("is-hint");

    // Sabit: manuel dönüş no-op, ipucu yanık kalır.
    const beforeNoop = await snap(page);
    await rotate(page, hinted.hintReel!, hinted.hintDir!);
    const after = await snap(page);
    expect(after.moves).toBe(beforeNoop.moves);
    expect(after.slots[hinted.hintReel!]!.reel!.index).toBe(landed.index);
    expect(after.hintReel).toBe(hinted.hintReel);
    // Seviye başına 1 hak: ikinci istek reddedilir.
    expect(
      await page.evaluate(
        () =>
          (window as unknown as { __dilliduduk: Bridge }).__dilliduduk.requestHint("ipucu"),
      ),
    ).toBe(false);

    const poor = await newPage({ coins: 0 });
    await launch(poor, "Anlam Avı", "Kolay");
    await poor.locator('.game-screen__rail--right .game-action[title="İpucu"]').click();
    await poor.waitForSelector("[data-hint-sheet]");
    expect(await poor.locator(".hint-sheet__btn").isDisabled()).toBe(true);
  }, 60000);

  test("AK-3.1/K6: megafon + anlam balonu + MP3 manifest dosyaları mevcut", async () => {
    const page = await newPage({ coins: 0 });
    const start = await launch(page, "Kasa Kilidi", "Kolay");
    // Anlam balonu: ? butonuna bas → oynanan dilde anlam görünür.
    await page.locator('[data-dd-meaning="1"]').click();
    await page.waitForSelector("[data-dd-meaning-text]");
    const meaning = await page.locator("[data-dd-meaning-text]").innerText();
    expect(meaning.length).toBeGreaterThan(0);
    // Megafon tıklamaları hata vermez (clue + çark).
    await page.locator("[data-dd-clue-audio]").first().click();
    await page.locator('[data-dd-audio="1"]').click();
    await page.waitForTimeout(150);

    // Bundle MP3'ler: manifest URL'leri gerçek dosyaya çözülür ve > 0 bayt.
    for (const key of ["tr/cat", "en/cat", "ru/cat"]) {
      const url = audioUrl(key);
      expect(url, key).not.toBeNull();
      const path = fileURLToPath(url!);
      expect(existsSync(path), key).toBe(true);
      expect(statSync(path).size, key).toBeGreaterThan(500);
    }
    // Çarktaki her kelimenin ses anahtarı manifestte var.
    for (const reel of activeReels(start)) {
      for (const key of reel.audioKeys) expect(audioUrl(key), key).not.toBeNull();
    }
  }, 60000);

  test("AK-2.2: dinle modu kaynak slotu gizler (megafon); anlam modu tüm slotları döndürür", async () => {
    const page = await newPage({ coins: 0 });
    const dinle = await launch(page, "Düdük Dinle", "Kolay");
    expect(dinle.mode).toBe("dinle");
    // Kaynak (kilitli) slot: kelime metni yok, dinleme butonu var (K17.5 — aynen korunur).
    expect(await page.locator('[data-dd-reel="0"] [data-dd-word]').count()).toBe(0);
    expect(await page.locator('[data-dd-reel="0"] [data-dd-clue-audio]').count()).toBe(1);
    expect(await page.locator('[data-dd-reel="1"] [data-dd-word]').count()).toBe(1);
    expect(await page.locator('[data-dd-spin-up="0"]').isDisabled()).toBe(true);
    await page.evaluate(
      () => (window as unknown as { __dilliduduk: Bridge }).__dilliduduk.exit(),
    );
    await page.waitForSelector(".game-hero__howto");

    const anlam = await launch(page, "Anlam Avı", "Kolay");
    expect(anlam.mode).toBe("anlam");
    for (let r = 0; r < 3; r++) {
      expect(await page.locator(`[data-dd-spin-up="${r}"]`).isDisabled()).toBe(false);
    }
    // Bir slotu hedefe getir: snapshot matched=true ama UI'da eşleşme rengi yok.
    const r0 = anlam.slots[0]!.reel!;
    const n = r0.words.length;
    const forward = (((r0.targetIndex - r0.index) % n) + n) % n;
    const dir: -1 | 1 = forward <= n - forward ? 1 : -1;
    for (let i = 0; i < Math.min(forward, n - forward); i++) await rotate(page, 0, dir);
    const mid = await snap(page);
    expect(mid.slots[0]!.reel!.matched).toBe(true);
    expect(mid.phase).toBe("playing");
    expect(await page.locator(".dd-reel.is-matched").count()).toBe(0);
  }, 60000);

  test("K14: çark dikey sürükleyerek döner (mouse drag) + dokunma bölgesi ±1", async () => {
    const page = await newPage({ coins: 0 });
    const start = await launch(page, "Kasa Kilidi", "Kolay");
    const reel = start.slots[1]!.reel!;
    const n = reel.words.length;
    const drum = await page.locator('[data-dd-drum="1"]').boundingBox();
    expect(drum).not.toBeNull();
    const cx = drum!.x + drum!.width / 2;
    const cy = drum!.y + drum!.height / 2;
    const rowH = drum!.height / 3;
    // Yukarı sürükle (1 satır) → ileri 1 adım, hamle +1.
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    for (let i = 1; i <= 6; i++) await page.mouse.move(cx, cy - (rowH * i) / 6);
    await page.mouse.up();
    const afterUp = await snap(page);
    expect(afterUp.moves).toBe(1);
    expect(afterUp.slots[1]!.reel!.index).toBe((reel.index + 1) % n);
    // Aşağı sürükle (2 satır) → geri 2 adım, hamle +2.
    const drum2 = await page.locator('[data-dd-drum="1"]').boundingBox();
    const cy2 = drum2!.y + drum2!.height / 2;
    await page.mouse.move(cx, cy2);
    await page.mouse.down();
    for (let i = 1; i <= 8; i++) await page.mouse.move(cx, cy2 + (rowH * 2 * i) / 8);
    await page.mouse.up();
    const afterDown = await snap(page);
    expect(afterDown.moves).toBe(3);
    expect(afterDown.slots[1]!.reel!.index).toBe((reel.index - 1 + n) % n);
    // Görünmez dokunma bölgesi: aşağı bölgeye tıkla → +1.
    await page.locator('[data-dd-spin-down="2"]').click();
    const afterTap = await snap(page);
    expect(afterTap.moves).toBe(4);
    expect(afterTap.slots[2]!.reel!.index).toBe((start.slots[2]!.reel!.index + 1) % n);
  }, 60000);

  test("K14/K17: 360px'te 3 sabit sütun, butonlar çakışmaz, taşma yok; mandal zaferde açılır", async () => {
    const context = await browser.newContext({ viewport: { width: 360, height: 640 } });
    contexts.push(context);
    const page = await context.newPage();
    await openHub(page, { coins: 0 });
    const start = await launch(page, "Kasa Kilidi", "Kolay");
    // K17.1: 3 eşit sütun (her slot 1/3 genişlik).
    const slotBoxes = [];
    for (let s = 0; s < 3; s++) {
      const box = await page.locator(`[data-dd-slot="${s}"]`).boundingBox();
      expect(box).not.toBeNull();
      slotBoxes.push(box!);
    }
    for (const box of slotBoxes) {
      expect(Math.abs(box!.width - slotBoxes[0]!.width)).toBeLessThanOrEqual(2);
    }
    for (let r = 0; r < start.slots.length; r++) {
      const slot = start.slots[r]!;
      // Kaynak slot (kasa placeholder): drum/word/audio yok — atla.
      if ((await page.locator(`[data-dd-word="${r}"]`).count()) === 0) continue;
      const word = await page.locator(`[data-dd-word="${r}"]`).boundingBox();
      const mega = await page.locator(`[data-dd-audio="${r}"]`).boundingBox();
      const meaning = await page.locator(`[data-dd-meaning="${r}"]`).boundingBox();
      if (word === null || mega === null || meaning === null) continue;
      expect(mega).not.toBeNull();
      expect(meaning).not.toBeNull();
      const intersects = (
        a: NonNullable<typeof word>,
        b: NonNullable<typeof mega>,
      ) =>
        a.x < b.x + b.width &&
        a.x + a.width > b.x &&
        a.y < b.y + b.height &&
        a.y + a.height > b.y;
      expect(intersects(word, mega), `slot ${r} mega`).toBe(false);
      expect(intersects(word, meaning), `slot ${r} meaning`).toBe(false);
    }
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(overflow).toBe(false);
    // Mandal: başta kapalı, zaferde açık.
    expect(
      await page.locator("[data-dd-latch]").evaluate((el) => el.classList.contains("is-open")),
    ).toBe(false);
    const end = await solve(page);
    expect(end.phase).toBe("victory");
    expect(
      await page.locator("[data-dd-latch]").evaluate((el) => el.classList.contains("is-open")),
    ).toBe(true);
  }, 60000);

  test("K14.7: aktif kelime çarkın ORTA satırında, kalın (payline)", async () => {
    const page = await newPage({ coins: 0 });
    const start = await launch(page, "Kasa Kilidi", "Orta");
    for (let r = 0; r < start.slots.length; r++) {
      // Kaynak slot (kasa placeholder): drum yok — atla.
      if ((await page.locator(`[data-dd-drum="${r}"]`).count()) === 0) continue;
      const drum = await page.locator(`[data-dd-drum="${r}"]`).boundingBox();
      const word = await page.locator(`[data-dd-word="${r}"]`).boundingBox();
      expect(drum).not.toBeNull();
      expect(word).not.toBeNull();
      if (drum === null || word === null) continue;
      const drumMid = drum.y + drum.height / 2;
      const wordMid = word.y + word.height / 2;
      expect(Math.abs(wordMid - drumMid), `slot ${r} orta satır`).toBeLessThanOrEqual(2);
      const weight = await page
        .locator(`[data-dd-word="${r}"]`)
        .evaluate((el) => getComputedStyle(el).fontWeight);
      expect(Number(weight)).toBeGreaterThanOrEqual(900);
      // Üst ve alt komşu satırlar görünür (soluk).
      const rows = await page.locator(`[data-dd-drum="${r}"] .slot-reel__row`).count();
      expect(rows).toBe(5);
    }
  }, 60000);

  test("K14.8: ? anlamı tüm kasa genişliğinde açar + vurgulu dil etiketi; aynı anda tek panel", async () => {
    const page = await newPage({ coins: 0 });
    const start = await launch(page, "Kasa Kilidi", "Kolay");
    await page.locator('[data-dd-meaning="1"]').click();
    await page.waitForSelector("[data-dd-meaning-panel]");
    expect(await page.locator("[data-dd-meaning-panel]").count()).toBe(1);
    const reels = await page.locator("[data-dd-reels]").boundingBox();
    const panel = await page.locator("[data-dd-meaning-panel]").boundingBox();
    expect(reels).not.toBeNull();
    expect(panel).not.toBeNull();
    // Panel çarklar satırının tamamı kadar geniş (tek slot sütunu değil).
    expect(panel!.width).toBeGreaterThanOrEqual(reels!.width - 2);
    // Vurgulu dil etiketi o slotun dili (İngilizce).
    expect(await page.locator("[data-dd-meaning-lang]").innerText()).toBe("ENGLISH");
    expect(
      await page.locator("[data-dd-meaning-panel]").getAttribute("data-dd-meaning-panel"),
    ).toBe("1");
    const meaning = await page.locator("[data-dd-meaning-text]").innerText();
    expect(meaning).toContain(start.slots[1]!.reel!.words[start.slots[1]!.reel!.index]!);

    // Başka slotta ? → tek panel yeni dile geçer (2 panel olmaz).
    await page.locator('[data-dd-meaning="2"]').click();
    expect(await page.locator("[data-dd-meaning-panel]").count()).toBe(1);
    expect(await page.locator("[data-dd-meaning-lang]").innerText()).toBe("РУССКИЙ");
    expect(
      await page.locator("[data-dd-meaning-panel]").getAttribute("data-dd-meaning-panel"),
    ).toBe("2");

    // Kapat butonu.
    await page.locator("[data-dd-meaning-close]").click();
    expect(await page.locator("[data-dd-meaning-panel]").count()).toBe(0);

    // Dar ekranda panel taşmaz.
    const context = await browser.newContext({ viewport: { width: 360, height: 640 } });
    contexts.push(context);
    const narrow = await context.newPage();
    await openHub(narrow, { coins: 0 });
    await launch(narrow, "Kasa Kilidi", "Kolay");
    await narrow.locator('[data-dd-meaning="1"]').click();
    await narrow.waitForSelector("[data-dd-meaning-panel]");
    expect(
      await narrow.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1,
      ),
    ).toBe(false);
  }, 60000);

  test("K17.1/K17.2: oyun içi slot seçimi — Boşaltma inert slot + kalıcılık; 3 sabit sütun", async () => {
    const page = await newPage({ coins: 0 });
    const start = await launch(page, "Kasa Kilidi", "Kolay");
    expect(start.slots.map((s) => s.lang)).toEqual(["tr", "en", "ru"]);
    // 3 slot seçici her zaman görünür.
    for (let s = 0; s < 3; s++) {
      expect(await page.locator(`[data-dd-slot-lang="${s}"]`).count()).toBe(1);
    }
    // Slot 2 (RU) → Boş: placeholder + count 2 + no-op + kalıcı.
    await page.locator('[data-dd-slot-lang="2"]').selectOption("");
    await page.waitForSelector('[data-dd-empty="2"]');
    const after = await snap(page);
    expect(after.slots.map((s) => s.lang)).toEqual(["tr", "en", null]);
    expect(after.slots[2]).toEqual({ lang: null, reel: null });
    expect(await page.locator("[data-dd-reels]").getAttribute("data-dd-count")).toBe("2");
    // Boş slot rotate no-op (sistemi etkilemez).
    await rotate(page, 2, 1);
    expect((await snap(page)).moves).toBe(0);
    expect(
      await page.evaluate(() => localStorage.getItem("dilliduduk.slots")),
    ).toBe(JSON.stringify(["tr", "en", null]));
    // Geri dil seç → slot çalışır.
    await page.locator('[data-dd-slot-lang="2"]').selectOption("ru");
    await page.waitForFunction(() => {
      const s = (window as unknown as { __dilliduduk: Bridge }).__dilliduduk.getSnapshot();
      return s.slots[2]!.reel !== null;
    });
    expect((await snap(page)).slots[2]!.reel!.lang).toBe("ru");
    // Çözüm hâlâ çalışır (boşaltma→geri getirme döngüsü).
    expect((await solve(page)).phase).toBe("victory");
  }, 60000);

  test("K17.4: kaynak dil seçimi — ipucu yeni dilde + kalıcılık + kilit kuralı", async () => {
    const page = await newPage({ coins: 0 });
    await launch(page, "Kasa Kilidi", "Kolay");
    const select = page.locator("[data-dd-source-lang]");
    expect(await select.inputValue()).toBe("tr");
    // EN seç → ipucu İngilizce kelime, kilit EN slotuna taşınır, kalıcı.
    await select.selectOption("en");
    await page.waitForFunction(
      () =>
        (window as unknown as { __dilliduduk: Bridge }).__dilliduduk.getSnapshot()
          .playerLang === "en",
    );
    const s = await snap(page);
    expect(s.playerLang).toBe("en");
    expect(s.clue.kind).toBe("word");
    expect(s.clue.audioKey).toMatch(/^en\//);
    expect(s.slots[1]!.reel!.source).toBe(true);
    expect(s.slots[1]!.reel!.locked).toBe(true);
    expect(s.slots[0]!.reel!.source).toBe(false);
    expect(s.moves).toBe(0);
    expect(await page.evaluate(() => localStorage.getItem("dilliduduk.sourceLang"))).toBe(
      "en",
    );
    // Çözüm zafer (EN kaynak + TR/RU serbest).
    expect((await solve(page)).phase).toBe("victory");
  }, 60000);

  test("K17.5: kasa kaynak slotu kelimeyi tekrar göstermez; dinle megafonu korur", async () => {
    const page = await newPage({ coins: 0 });
    const start = await launch(page, "Kasa Kilidi", "Kolay");
    // Slot 0 = TR = kaynak: placeholder (kilit + Kaynak), kelime yok.
    expect(await page.locator('[data-dd-source-slot="true"]').count()).toBe(1);
    expect(await page.locator('[data-dd-reel="0"] [data-dd-word]').count()).toBe(0);
    // LCD'de kelime tek görünüyor (tekrar yok).
    expect(await page.locator("[data-dd-clue-word]").count()).toBe(1);
    const clueWord = await page.locator("[data-dd-clue-word]").innerText();
    expect(clueWord.length).toBeGreaterThan(0);
    expect((await solve(page)).phase).toBe("victory");
    await page.evaluate(
      () => (window as unknown as { __dilliduduk: Bridge }).__dilliduduk.exit(),
    );
    await page.waitForSelector(".game-hero__howto");
    // Düdük Dinle: kaynak slot megafon overlay'i ile aynen korunur.
    await launch(page, "Düdük Dinle", "Kolay");
    expect(await page.locator('[data-dd-source-slot="true"]').count()).toBe(0);
    expect(await page.locator('[data-dd-reel="0"] [data-dd-clue-audio]').count()).toBe(1);
    expect(await page.locator('[data-dd-reel="0"] [data-dd-word]').count()).toBe(0);
  }, 60000);

  test("K17.3: zafer koruması — yalnız kaynak slot dolu → mandal zafer üretmez", async () => {
    const page = await newPage({ coins: 0 });
    await launch(page, "Kasa Kilidi", "Kolay");
    await page.locator('[data-dd-slot-lang="1"]').selectOption("");
    await page.locator('[data-dd-slot-lang="2"]').selectOption("");
    const s = await snap(page);
    expect(activeReels(s)).toHaveLength(1);
    expect(s.slots[0]!.reel!.source).toBe(true);
    // Hiza "tam" (kaynak hedefte) ama kaynaDışı slot yok → yanlış onay.
    await page.locator("[data-dd-confirm]").click();
    await page.waitForSelector("[data-dd-wrong]", { timeout: 3000 });
    const wrong = await snap(page);
    expect(wrong.phase).toBe("playing");
    expect(wrong.wrongConfirms).toBe(1);
    // Slot 1'e EN ver → hizala → zafer.
    await page.locator('[data-dd-slot-lang="1"]').selectOption("en");
    await page.waitForFunction(() => {
      const x = (window as unknown as { __dilliduduk: Bridge }).__dilliduduk.getSnapshot();
      return x.slots[1]!.reel !== null;
    });
    expect((await solve(page)).phase).toBe("victory");
  }, 60000);

  test("K17.6: oyun içi dil değişimi — aynı hedef, hamle sıfırlanır, skor korunur", async () => {
    const page = await newPage({ coins: 0 });
    const start = await launch(page, "Kasa Kilidi", "Kolay");
    const clueBefore = start.clue;
    await rotate(page, 1, 1);
    await rotate(page, 2, 1);
    expect((await snap(page)).moves).toBe(2);
    // API: slot 1 → RU (slot 2'deki RU ile yer değiştirir) — UI seçeneği
    // kulllanılan dilleri eleedi, takas yolu API ile doğrulanır.
    await page.evaluate(() =>
      (window as unknown as { __dilliduduk: Bridge }).__dilliduduk.setSlotLang(1, "ru"),
    );
    const after = await snap(page);
    expect(after.slots.map((x) => x.lang)).toEqual(["tr", "ru", "en"]);
    expect(after.moves).toBe(0);
    expect(after.clue).toEqual(clueBefore);
    // UI: slot 2 → Boş (seçici seçenekleri slotun dilini içerir).
    await page.locator('[data-dd-slot-lang="2"]').selectOption("");
    await page.waitForFunction(() => {
      const s = (window as unknown as { __dilliduduk: Bridge }).__dilliduduk.getSnapshot();
      return s.slots[2]!.reel === null;
    });
    expect(
      await page.evaluate(() => localStorage.getItem("dilliduduk.slots")),
    ).toBe(JSON.stringify(["tr", "ru", null]));
    // Kaynak dil değişimi: ipucu EN diline döner.
    await page.locator("[data-dd-source-lang]").selectOption("en");
    await page.waitForFunction(
      () =>
        (window as unknown as { __dilliduduk: Bridge }).__dilliduduk.getSnapshot()
          .playerLang === "en",
    );
    const en = await snap(page);
    expect(en.clue.audioKey).toMatch(/^en\//);
    expect(en.moves).toBe(0);
    expect((await solve(page)).phase).toBe("victory");
  }, 60000);

  test("K17.7: anlatım + yanlış onay mesajı kasa içinde (düz ekranda metin yok)", async () => {
    const page = await newPage({ coins: 0 });
    await launch(page, "Kasa Kilidi", "Kolay");
    // Durum şeridi kasa içinde.
    expect(await page.locator("[data-dd-status]").count()).toBe(1);
    const insideCase = await page.evaluate(
      () => document.querySelector("[data-dd-status]")?.closest("[data-dd-case]") !== null,
    );
    expect(insideCase).toBe(true);
    // Stage'in tek çocuğu kasa (düz ekranda çıplak içerik yok).
    const stageChildren = await page.evaluate(
      () =>
        Array.from(document.querySelector("[data-dd-stage]")!.children).map((el) =>
          el.hasAttribute("data-dd-case") ? "case" : el.className,
        ),
    );
    expect(stageChildren).toEqual(["case"]);
    // Anlatım metni şeritte.
    expect((await page.locator("[data-dd-status] .dd-guide").innerText()).length).toBeGreaterThan(0);
    // Yanlış onay → mesaj şeritte, kasa içinde.
    await page.locator("[data-dd-confirm]").click();
    await page.waitForSelector("[data-dd-wrong]", { timeout: 3000 });
    const wrongInside = await page.evaluate(
      () =>
        document.querySelector("[data-dd-wrong]")?.closest("[data-dd-case]") !== null,
    );
    expect(wrongInside).toBe(true);
    expect(await page.locator("[data-dd-status] .dd-guide").count()).toBe(0);
  }, 60000);

  test("K16: mandal onay butonu — hizalama tek başına geçmez; yanlış onay sarsar, doğru onay açar", async () => {
    const page = await newPage({ coins: 0 });
    const start = await launch(page, "Kasa Kilidi", "Kolay");
    const latch = page.locator("[data-dd-confirm]");
    expect(await latch.count()).toBe(1);
    expect(await latch.evaluate((el) => el.tagName)).toBe("BUTTON");
    expect(await latch.getAttribute("aria-label")).toContain("Kilidi aç");

    // Başlangıçta hizalı değil → mandala bas: sarsıntı + mesaj, zafer yok.
    await latch.click();
    await page.waitForSelector("[data-dd-wrong]", { timeout: 3000 });
    const wrong = await snap(page);
    expect(wrong.phase).toBe("playing");
    expect(wrong.wrongConfirms).toBe(1);
    expect(wrong.moves).toBe(0);
    expect(wrong.score).toBe(0);
    expect(
      await latch.evaluate((el) => el.classList.contains("is-wrong")),
    ).toBe(true);
    expect(
      await latch.evaluate((el) => el.classList.contains("is-open")),
    ).toBe(false);

    // Çarkları hizala ama mandala basma: hâlâ oyunda, mandal kapalı.
    const aligned = await align(page);
    expect(aligned.solved).toBe(true);
    expect(aligned.phase).toBe("playing");
    expect(aligned.moves).toBe(start.par);
    expect(
      await latch.evaluate((el) => el.classList.contains("is-open")),
    ).toBe(false);
    expect(await page.locator(".level-end").count()).toBe(0);

    // Mandal onayı → zafer, mandal açılır, modal gelir.
    await latch.click();
    await page.waitForFunction(
      () =>
        (window as unknown as { __dilliduduk: Bridge }).__dilliduduk.getSnapshot()
          .phase === "victory",
    );
    const won = await snap(page);
    expect(won.stars).toBe(3);
    expect(won.score).toBeGreaterThan(0);
    expect(
      await latch.evaluate((el) => el.classList.contains("is-open")),
    ).toBe(true);
    await page.waitForSelector(".level-end", { timeout: 5000 });
    expect(await page.locator("[data-dd-next]").count()).toBe(1);
  }, 60000);

  test("restart yeni kilit, nextLevel bölümü ilerletir", async () => {
    const page = await newPage({ coins: 0 });
    const start = await launch(page, "Kasa Kilidi", "Orta");
    const key = (s: Snap) =>
      s.slots
        .map((x) => (x.reel ? `${x.reel.lang}:${x.reel.words.join(",")}` : "null"))
        .join("|");
    await rotate(page, 1, 1);
    expect((await snap(page)).moves).toBe(1);
    await page.evaluate(
      () => (window as unknown as { __dilliduduk: Bridge }).__dilliduduk.restart(),
    );
    const restarted = await snap(page);
    expect(restarted.moves).toBe(0);
    expect(key(restarted)).not.toBe(key(start));
    await page.evaluate(
      () => (window as unknown as { __dilliduduk: Bridge }).__dilliduduk.nextLevel(),
    );
    expect((await snap(page)).levelNo).toBe(1);
  }, 60000);
});