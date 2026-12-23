/**
 * DesenCarkiHub — DesenÇarkı giriş ekranı: 3 mod (Açık/Gizli/Turbo) × 3 kademe (R2),
 * mod başına Kolay→Orta→Zor kilidi + dev bypass, checkpoint "Devam Et", coin.
 * Mod kartı kalıbı diğer hub'larla ortak (ANA-EKRAN FR-4.7).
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
import type { DesenMode, DesenTier } from "@bulmacanya/games/desen-carki";
import { HINT_COSTS } from "@bulmacanya/games/desen-carki/hints";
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

const hintHost = coinHintHost(HINT_COSTS);

const MODES: Array<{ id: DesenMode; name: string; desc: string }> = [
  {
    id: "acik",
    name: "Açık",
    desc: "Hedefler her zaman görünür — ışınları hizala, deseni tamamla.",
  },
  {
    id: "gizli",
    name: "Gizli",
    desc: "Hedefler 5 saniye görünür, sonra saklanır — hafızadan çevir.",
  },
  {
    id: "turbo",
    name: "Turbo",
    desc: "90 saniye — deseni süre bitmeden tamamla.",
  },
];

const TIERS: Array<{ id: DesenTier; name: string }> = [
  { id: "kolay", name: "Kolay" },
  { id: "orta", name: "Orta" },
  { id: "zor", name: "Zor" },
];

function scrollToTop(): void {
  window.scrollTo(0, 0);
  const content = document.querySelector("ion-content") as unknown as {
    scrollToTop?: (duration?: number) => Promise<void>;
  } | null;
  content?.scrollToTop?.(0);
}

async function launch(
  mode: DesenMode,
  tier: DesenTier,
  levelNo: number,
): Promise<void> {
  const { DesenCarkiModule } = await import("@bulmacanya/games/desen-carki");
  const module = new DesenCarkiModule({ mode, tier, levelNo, hintHost });
  module.on("saveRequested", (payload) => writeCheckpoint(payload.payload));
  setActiveModule(module);
  await module.init();
  await module.start();
}

export function DesenCarkiHub({ onBack }: { onBack: () => void }) {
  const [busy, setBusy] = useState(false);
  const progress = readProgress();
  const devOpen = devLocksBypassed();

  const run = async (mode: DesenMode, tier: DesenTier, levelNo: number) => {
    if (busy) return;
    setBusy(true);
    try {
      scrollToTop();
      await launch(mode, tier, levelNo);
    } finally {
      setBusy(false);
    }
  };

  const locked = (mode: DesenMode, tier: DesenTier): boolean =>
    !devOpen && !tierUnlocked(mode, tier, progress);

  return (
    <IonPage>
      <IonContent className="desen-carki-hub">
        <div className="bc-container">
          <GameHero
            icon="puzzle"
            title="DesenÇarkı"
            description={t("games.desen-carki.description")}
            onBack={onBack}
            wallet={<CoinButton variant="wallet" />}
            aside={<ThemePicker hidden />}
            onHowTo={() => void run("acik", "kolay", 0)}
          />


          <div className="hub-modes">
            {MODES.map((m) => {
              const rp = resumePoint(m.id);
              const fresh = rp.tier === "kolay" && rp.levelNo === 0;
              return (
                <IonCard key={m.id}>
                  <IonCardTitle>{t(`mode.desen.${m.id}.name` as TrKey)}</IonCardTitle>
                  <IonCardContent>
                    <p className="hub-card__desc">{t(`mode.desen.${m.id}.desc` as TrKey)}</p>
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
