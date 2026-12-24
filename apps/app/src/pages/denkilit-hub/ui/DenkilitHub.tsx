/**
 * DenkilitHub — Denkilit giriş ekranı: 3 mod (Denklem Kadranı / Çark Denklemi /
 * İşaret Işınları) × 3 kademe, mod başına Kolay→Orta→Zor kilidi + dev bypass,
 * checkpoint "Devam Et", coin cüzdanı, gizli tema yuvası.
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
import type { DenkMode, DenkTier } from "@bulmacanya/games/denkilit";
import { HINT_COSTS } from "@bulmacanya/games/denkilit/hints";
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

/** İpucu coin ile: tek tür `ipucu` 1 coin (K7). */
const hintHost = coinHintHost(HINT_COSTS);

const MODES: Array<{ id: DenkMode; icon: IconName }> = [
  { id: "denklem", icon: "calculator" },
  { id: "cark", icon: "dial" },
  { id: "isin", icon: "bolt" },
];

const TIERS: readonly DenkTier[] = ["kolay", "orta", "zor"];

function scrollToTop(): void {
  window.scrollTo(0, 0);
  const content = document.querySelector("ion-content") as unknown as {
    scrollToTop?: (duration?: number) => Promise<void>;
  } | null;
  content?.scrollToTop?.(0);
}

async function launch(
  mode: DenkMode,
  tier: DenkTier,
  levelNo: number,
  tutorial: boolean,
): Promise<void> {
  const { DenkilitModule } = await import("@bulmacanya/games/denkilit");
  const module = new DenkilitModule({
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

export function DenkilitHub({ onBack }: { onBack: () => void }) {
  const [busy, setBusy] = useState(false);
  const progress = readProgress();
  const devOpen = devLocksBypassed();

  const run = async (
    mode: DenkMode,
    tier: DenkTier,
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

  const locked = (mode: DenkMode, tier: DenkTier): boolean =>
    !devOpen && !tierUnlocked(mode, tier, progress);

  return (
    <IonPage>
      <IonContent className="denkilit-hub">
        <div className="bc-container">
          <GameHero
            icon="dial"
            title={t("games.denkilit.title")}
            description={t("games.denkilit.description")}
            onBack={onBack}
            wallet={<CoinButton variant="wallet" />}
            aside={<ThemePicker hidden />}
            onHowTo={() => void run("denklem", "kolay", 0, true)}
          />

          <div className="hub-modes">
            {MODES.map((mode) => {
              const rp = resumePoint(mode.id);
              const fresh = rp.tier === "kolay" && rp.levelNo === 0;
              return (
                <IonCard key={mode.id}>
                  <IonCardTitle>
                    <Icon name={mode.icon} size={20} />{" "}
                    {t(`mode.denkilit.${mode.id}.name` as TrKey)}
                  </IonCardTitle>
                  <IonCardContent>
                    <p className="hub-card__desc">
                      {t(`mode.denkilit.${mode.id}.desc` as TrKey)}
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
