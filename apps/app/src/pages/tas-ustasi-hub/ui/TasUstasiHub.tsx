/**
 * TasUstasiHub — Denktaş giriş ekranı: 3 mod (İşlem Zinciri / Kırık Taş / Aç Taş)
 * × 3 kademe, mod başına Kolay→Orta→Zor kilidi + dev bypass, checkpoint "Devam Et",
 * coin cüzdanı, gizli tema yuvası.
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
import type { TasMode, TasTier } from "@bulmacanya/games/tas-ustasi";
import { HINT_COSTS } from "@bulmacanya/games/tas-ustasi/hints";
import type { IconName } from "@bulmacanya/ui";
import {
  levelsDone,
  readProgress,
  resumePoint,
  setTutorialDone,
  tierUnlocked,
  tutorialDone,
  writeCheckpoint,
} from "../lib/progress";
import { GameHero, Icon, ThemePicker } from "../../../shared/ui";
import { t, type TrKey } from "../../../shared/lib";
import { CoinButton } from "../../../features/purchases";
import {
  coinHintHost,
  devLocksBypassed,
  setActiveModule,
} from "../../../features/game-shell";

/** İpucu coin ile: tek tür `ipucu` 1 coin (K20). */
const hintHost = coinHintHost(HINT_COSTS);

const MODES: Array<{ id: TasMode; icon: IconName }> = [
  { id: "zincir", icon: "merge" },
  { id: "kirik-tas", icon: "puzzle" },
  { id: "ac-tas", icon: "heart" },
];

const TIERS: readonly TasTier[] = ["kolay", "orta", "zor"];

function scrollToTop(): void {
  window.scrollTo(0, 0);
  const content = document.querySelector("ion-content") as unknown as {
    scrollToTop?: (duration?: number) => Promise<void>;
  } | null;
  content?.scrollToTop?.(0);
}

async function launch(
  mode: TasMode,
  tier: TasTier,
  levelNo: number,
  tutorial: boolean,
): Promise<void> {
  const { TasUstasiModule } = await import("@bulmacanya/games/tas-ustasi");
  const module = new TasUstasiModule({
    mode,
    tier,
    levelNo,
    tutorial,
    hintHost,
    onTutorialDone: () => setTutorialDone(mode),
  });
  module.on("saveRequested", (payload) => writeCheckpoint(payload.payload));
  setActiveModule(module);
  await module.init();
  await module.start();
}

export function TasUstasiHub({ onBack }: { onBack: () => void }) {
  const [busy, setBusy] = useState(false);
  const progress = readProgress();
  const devOpen = devLocksBypassed();

  const run = async (
    mode: TasMode,
    tier: TasTier,
    levelNo: number,
    tutorial = !tutorialDone(mode),
  ) => {
    if (busy) return;
    setBusy(true);
    try {
      scrollToTop();
      await launch(mode, tier, levelNo, tutorial);
    } finally {
      setBusy(false);
    }
  };

  const locked = (mode: TasMode, tier: TasTier): boolean =>
    !devOpen && !tierUnlocked(mode, tier, progress);

  return (
    <IonPage>
      <IonContent className="tas-ustasi-hub">
        <div className="bc-container">
          <GameHero
            icon="merge"
            title={t("games.tas-ustasi.title")}
            description={t("games.tas-ustasi.description")}
            onBack={onBack}
            wallet={<CoinButton variant="wallet" />}
            aside={<ThemePicker hidden />}
            onHowTo={() => void run("zincir", "kolay", 0, true)}
          />

          <div className="hub-modes">
            {MODES.map((mode) => {
              const rp = resumePoint(mode.id);
              const fresh = rp.tier === "kolay" && rp.levelNo === 0;
              return (
                <IonCard key={mode.id}>
                  <IonCardTitle>
                    <Icon name={mode.icon} size={20} />{" "}
                    {t(`mode.tas-ustasi.${mode.id}.name` as TrKey)}
                  </IonCardTitle>
                  <IonCardContent>
                    <p className="hub-card__desc">
                      {t(`mode.tas-ustasi.${mode.id}.desc` as TrKey)}
                    </p>
                    <IonButton
                      expand="block"
                      disabled={busy}
                      onClick={() => void run(mode.id, rp.tier, rp.levelNo)}
                    >
                      {fresh
                        ? t("common.start")
                        : `${t("common.continue")} (${t(`tier.${rp.tier}` as TrKey)} ${rp.levelNo + 1})`}
                    </IonButton>
                    <div className="hub-card__tiers">
                      {TIERS.map((tier) => {
                        const isLocked = locked(mode.id, tier);
                        return (
                          <IonButton
                            key={tier}
                            size="small"
                            disabled={busy || isLocked}
                            onClick={() => void run(mode.id, tier, 0)}
                          >
                            {t(`tier.${tier}` as TrKey)}
                            {isLocked ? <Icon name="lock" size={16} /> : ""}
                          </IonButton>
                        );
                      })}
                    </div>
                    <p className="hub-card__progress">
                      {TIERS.filter((tier) => !locked(mode.id, tier))
                        .map(
                          (tier) =>
                            `${t(`tier.${tier}` as TrKey)} ${levelsDone(mode.id, tier, progress)}`,
                        )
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
