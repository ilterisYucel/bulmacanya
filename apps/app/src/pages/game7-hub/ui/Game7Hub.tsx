/**
 * Game7Hub — HarfGüder giriş ekranı (UC-7, K35/K36): 3 mod kartı (HEPSİ AÇIK) +
 * tier seçimi + checkpoint + Uzman kilidi + ortak ders. TÜRKÇE.
 * Mod kartı kalıbı tüm hub'larda ortaktır — ANA-EKRAN FR-4.7.
 */
import {
  IonButton,
  IonCard,
  IonCardContent,
  IonCardTitle,
  IonContent,
  IonPage,
} from "@ionic/react";
import { useState } from "react";
import type { Game7HintHost, Game7Mode, Tier } from "@bulmacanya/games/game7";
import { HINT_COSTS } from "@bulmacanya/games/game7/hints";
import { TIER_LEVELS, isTierUnlocked } from "@bulmacanya/games/game7/progression";
import {
  readCheckpoint,
  readProgress,
  resumePoint,
  setTutorialDone,
  tutorialDone,
  writeCheckpoint,
} from "../lib/checkpoint";
import { GameHero, Icon, ThemePicker } from "../../../shared/ui";
import { t, type TrKey } from "../../../shared/lib";
import { CoinButton } from "../../../features/purchases";
import { devLocksBypassed, setActiveModule, coinHintHost } from "../../../features/game-shell";
import { loadSettings } from "../../../features/settings";

// shortcut: shell ipucu ekonomisi (coin/reklam kararı) FAZ-1'de geliyor;
//           şimdilik ipucu onayı her zaman verilir (shapetris S6 emsali).
const hintHost: Game7HintHost = coinHintHost(HINT_COSTS);

const MODES: Array<{ id: Game7Mode; name: string; desc: string }> = [
  { id: "klasik", name: "Klasik", desc: "Kelime açık — süreye karşı harfleri yakala" },
  { id: "dedektif", name: "Dedektif", desc: "Kategori + uzunluk verilir, kelimeyi sen bul" },
  { id: "sabit", name: "Sabit Harf", desc: "Desendeki kilitli harflerle kelimeyi tamamla" },
];

const TIERS: Array<{ id: Tier; name: string }> = [
  { id: "kolay", name: "Kolay" },
  { id: "orta", name: "Orta" },
  { id: "zor", name: "Zor" },
  { id: "uzman", name: "Uzman" },
];

const TIER_NAME: Record<Tier, string> = {
  kolay: "Kolay",
  orta: "Orta",
  zor: "Zor",
  uzman: "Uzman",
};

/** Ionic scroll içeriğinin transform'u fixed konumlandırmayı bozuyor (2026-11-07):
 *  oyun başlatılmadan önce scroll en üste sıfırlanır. */
function scrollToTop(): void {
  window.scrollTo(0, 0);
  const content = document.querySelector("ion-content") as unknown as {
    scrollToTop?: (duration?: number) => Promise<void>;
  } | null;
  content?.scrollToTop?.(0);
}

async function launch(mode: Game7Mode, tier: Tier, levelNo: number, tutorial: boolean): Promise<void> {
  const { Game7Module } = await import("@bulmacanya/games/game7");
  const module = new Game7Module({
    hintHost,
    soundEnabled: loadSettings().sound,
    language: loadSettings().lang,
    mode,
    tier,
    levelNo,
    tutorial,
    onTutorialDone: () => setTutorialDone(),
  });
  module.on("saveRequested", (payload) => writeCheckpoint(payload.payload));
  setActiveModule(module);
  await module.init();
  await module.start();
}

export function Game7Hub({ onBack }: { onBack: () => void }) {
  const [busy, setBusy] = useState(false);
  const checkpoint = readCheckpoint();
  const progress = readProgress();
  const devOpen = devLocksBypassed();

  const run = async (mode: Game7Mode, tier: Tier, levelNo: number, tutorial: boolean) => {
    if (busy) return;
    setBusy(true);
    try {
      scrollToTop();
      await launch(mode, tier, levelNo, tutorial);
    } finally {
      setBusy(false);
    }
  };

  // Dev'de tüm mod/kademe kilitleri açık (tek kaynak); prod'da kural.
  const tierLocked = (mode: Game7Mode, tier: Tier): boolean =>
    !devOpen && !isTierUnlocked(mode, tier, progress);

  const levelsDone = (mode: Game7Mode, tier: Tier): number =>
    progress.find((p) => p.mode === mode && p.tier === tier)?.levelsDone ?? 0;

  const startLevel = (mode: Game7Mode, tier: Tier): number =>
    checkpoint && checkpoint.mode === mode && checkpoint.tier === tier
      ? checkpoint.levelNo
      : 0;

  return (
    <IonPage>
      <IonContent className="game7-hub">
        <div className="bc-container">
          <GameHero
            icon="balloon"
            title="HarfGüder"
            description="Süzülen harf balonlarını tut, sağdaki yuvalara doğru sırayla diz, kelimeyi tamamla."
            onBack={onBack}
            wallet={<CoinButton variant="wallet" />}
            aside={<ThemePicker hidden />}
            onHowTo={() => void run("klasik", "kolay", 0, true)}
          />


          <div className="hub-modes">
            {MODES.map((m) => {
              const rp = resumePoint(m.id);
              const fresh = rp.tier === "kolay" && rp.levelNo === 0;
              return (
                <IonCard key={m.id}>
                  <IonCardTitle>{t(`mode.game7.${m.id}.name` as TrKey)}</IonCardTitle>
                  <IonCardContent>
                    <p className="hub-card__desc">{t(`mode.game7.${m.id}.desc` as TrKey)}</p>
                    <IonButton
                      expand="block"
                      disabled={busy}
                      onClick={() => void run(m.id, rp.tier, rp.levelNo, !tutorialDone())}
                    >
                      {fresh
                        ? t("common.start")
                        : `${t("common.continue")} (${t(`tier.${rp.tier}` as TrKey)} ${Math.min(rp.levelNo, TIER_LEVELS)})`}
                    </IonButton>
                    <div className="hub-card__tiers">
                      {TIERS.map((tier) => {
                        const locked = tierLocked(m.id, tier.id);
                        return (
                          <IonButton
                            key={tier.id}
                            size="small"
                            disabled={busy || locked}
                            onClick={() =>
                              void run(m.id, tier.id, startLevel(m.id, tier.id), !tutorialDone())
                            }
                          >
                            {t(`tier.${tier.id}` as TrKey)}
                            {locked ? <Icon name="lock" size={16} /> : ""}
                          </IonButton>
                        );
                      })}
                    </div>
                    <p className="hub-card__progress">
                      {TIERS.filter(
                        (tier) => !tierLocked(m.id, tier.id) && tier.id !== "uzman",
                      ).map(
                        (tier) => `${t(`tier.${tier.id}` as TrKey)} ${Math.min(levelsDone(m.id, tier.id), TIER_LEVELS)}/${TIER_LEVELS}`,
                      ).join(" · ")}
                    </p>
                  </IonCardContent>
                </IonCard>
              );
            })}
          </div>
        </div>
      </IonContent>
    </IonPage>
  );
}
