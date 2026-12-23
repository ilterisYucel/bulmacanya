/**
 * EzberciHub — Ezberci giriş ekranı: 3 mod (Sıralı/Karışık/Fırtına) × 3 kademe,
 * mod başına Kolay→Orta→Zor kilidi + dev bypass, checkpoint "Devam Et", coin.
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
import type { EzberMode, EzberTier } from "@bulmacanya/games/ezberci";
import {
  levelsDone,
  readProgress,
  resumePoint,
  tierUnlocked,
  writeCheckpoint,
} from "../lib/progress";
import { GameHero, Icon, ThemePicker } from "../../../shared/ui";
import { t, type TrKey } from "../../../shared/lib";
import { CoinButton } from "../../../features/purchases";
import { coinHintHost, devLocksBypassed, setActiveModule } from "../../../features/game-shell";
import { HINT_COSTS } from "@bulmacanya/games/ezberci/hints";
import { loadSettings } from "../../../features/settings";

/** İpuçları coin ile (Hafıza sınıfı: gözetle 1 / sis 2 / süre 2 — §5.4). */
const hintHost = coinHintHost(HINT_COSTS);

const MODES: Array<{ id: EzberMode; name: string; desc: string }> = [
  {
    id: "sirali",
    name: "Sıralı",
    desc: "Harfler doğru sırada; sisli pencereden oku, tepsiden diz.",
  },
  {
    id: "karisik",
    name: "Karışık",
    desc: "Harfler karışık; kümesini hatırla, kelimeyi tanı.",
  },
  {
    id: "firtina",
    name: "Fırtına",
    desc: "90 saniye — pencere kendi kayar, kelimeleri kilitle.",
  },
];

const TIERS: Array<{ id: EzberTier; name: string }> = [
  { id: "kolay", name: "Kolay" },
  { id: "orta", name: "Orta" },
  { id: "zor", name: "Zor" },
];

const TIER_NAME: Record<EzberTier, string> = {
  kolay: "Kolay",
  orta: "Orta",
  zor: "Zor",
};

function scrollToTop(): void {
  window.scrollTo(0, 0);
  const content = document.querySelector("ion-content") as unknown as {
    scrollToTop?: (duration?: number) => Promise<void>;
  } | null;
  content?.scrollToTop?.(0);
}

async function launch(
  mode: EzberMode,
  tier: EzberTier,
  levelNo: number,
): Promise<void> {
  const { EzberciModule } = await import("@bulmacanya/games/ezberci");
  const module = new EzberciModule({
    mode,
    tier,
    levelNo,
    language: loadSettings().lang,
    hintHost,
  });
  module.on("saveRequested", (payload) => writeCheckpoint(payload.payload));
  setActiveModule(module);
  await module.init();
  await module.start();
}

export function EzberciHub({ onBack }: { onBack: () => void }) {
  const [busy, setBusy] = useState(false);
  const progress = readProgress();
  const devOpen = devLocksBypassed();

  const run = async (mode: EzberMode, tier: EzberTier, levelNo: number) => {
    if (busy) return;
    setBusy(true);
    try {
      scrollToTop();
      await launch(mode, tier, levelNo);
    } finally {
      setBusy(false);
    }
  };

  const locked = (mode: EzberMode, tier: EzberTier): boolean =>
    !devOpen && !tierUnlocked(mode, tier, progress);

  return (
    <IonPage>
      <IonContent className="ezberci-hub">
        <div className="bc-container">
          <GameHero
            icon="hint"
            title="Ezberci"
            description={t("games.ezberci.description")}
            onBack={onBack}
            wallet={<CoinButton variant="wallet" />}
            aside={<ThemePicker hidden />}
            onHowTo={() => void run("sirali", "kolay", 0)}
          />


          <div className="hub-modes">
            {MODES.map((m) => {
              const rp = resumePoint(m.id);
              const fresh = rp.tier === "kolay" && rp.levelNo === 0;
              return (
                <IonCard key={m.id}>
                  <IonCardTitle>{t(`mode.ezberci.${m.id}.name` as TrKey)}</IonCardTitle>
                  <IonCardContent>
                    <p className="hub-card__desc">{t(`mode.ezberci.${m.id}.desc` as TrKey)}</p>
                    <IonButton
                      expand="block"
                      disabled={busy}
                      onClick={() => void run(m.id, rp.tier, rp.levelNo)}
                    >
                      {fresh
                        ? t("common.start")
                        : `${t("common.continue")} (${t(`tier.${rp.tier}` as TrKey)} ${rp.levelNo + 1})`}
                    </IonButton>
                    <div className="hub-card__tiers">
                      {TIERS.map((tier) => {
                        const isLocked = locked(m.id, tier.id);
                        return (
                          <IonButton
                            key={tier.id}
                            size="small"
                            disabled={busy || isLocked}
                            onClick={() => void run(m.id, tier.id, 0)}
                          >
                            {t(`tier.${tier.id}` as TrKey)}
                            {isLocked ? <Icon name="lock" size={16} /> : ""}
                          </IonButton>
                        );
                      })}
                    </div>
                    <p className="hub-card__progress">
                      {TIERS.filter((tier) => !locked(m.id, tier.id))
                        .map((tier) => `${t(`tier.${tier.id}` as TrKey)} ${levelsDone(m.id, tier.id, progress)}`)
                        .join(" · ")}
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
