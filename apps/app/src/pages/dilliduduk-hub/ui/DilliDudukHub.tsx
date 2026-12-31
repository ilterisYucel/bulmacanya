/**
 * DilliDudukHub — DilliDüdük giriş ekranı (SPEC UC-4 + K17): 3 mod
 * (Kasa Kilidi / Düdük Dinle / Anlam Avı) × 3 kademe, kilit zinciri, ders,
 * devam. Dil seçimi oyun içine taşındı (K17.2/K17.4): hub yalnız kalıcı
 * slot/kaynak dil konfigürasyonunu okur, modüle geçirir ve oyun içi
 * değişimde (`onConfigChange`) yazar.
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
import type { DilliMode, DilliTier } from "@bulmacanya/games/dilliduduk";
import { HINT_COSTS } from "@bulmacanya/games/dilliduduk/hints";
import type { IconName } from "@bulmacanya/ui";
import {
  levelsDone,
  readProgress,
  readSlots,
  readSourceLang,
  resumePoint,
  setTutorialDone,
  tierUnlocked,
  tutorialDone,
  writeCheckpoint,
  writeSlots,
  writeSourceLang,
} from "../lib/progress";
import { GameHero, Icon, ThemePicker } from "../../../shared/ui";
import { t, type TrKey } from "../../../shared/lib";
import { CoinButton } from "../../../features/purchases";
import { loadSettings } from "../../../features/settings";
import {
  coinHintHost,
  devLocksBypassed,
  setActiveModule,
} from "../../../features/game-shell";

/** İpucu coin ile: tek tür `ipucu` 1 coin (K10). */
const hintHost = coinHintHost(HINT_COSTS);

const MODES: Array<{ id: DilliMode; icon: IconName }> = [
  { id: "kasa", icon: "lock" },
  { id: "dinle", icon: "sound-on" },
  { id: "anlam", icon: "book" },
];

const TIERS: readonly DilliTier[] = ["kolay", "orta", "zor"];

function scrollToTop(): void {
  window.scrollTo(0, 0);
  const content = document.querySelector("ion-content") as unknown as {
    scrollToTop?: (duration?: number) => Promise<void>;
  } | null;
  content?.scrollToTop?.(0);
}

async function launch(
  mode: DilliMode,
  tier: DilliTier,
  levelNo: number,
  tutorial: boolean,
): Promise<void> {
  const { DilliDudukModule } = await import("@bulmacanya/games/dilliduduk");
  const module = new DilliDudukModule({
    mode,
    tier,
    levelNo,
    language: readSourceLang() ?? loadSettings().lang,
    slots: readSlots(),
    hintHost,
    tutorial,
    onTutorialDone: () => setTutorialDone(mode),
    onConfigChange: (change) => {
      writeSlots(change.slots);
      writeSourceLang(change.sourceLang);
    },
  });
  module.on("saveRequested", (payload) => writeCheckpoint(payload.payload));
  setActiveModule(module);
  await module.init();
  await module.start();
}

export function DilliDudukHub({ onBack }: { onBack: () => void }) {
  const [busy, setBusy] = useState(false);
  const progress = readProgress();
  const devOpen = devLocksBypassed();

  const run = async (
    mode: DilliMode,
    tier: DilliTier,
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

  const locked = (mode: DilliMode, tier: DilliTier): boolean =>
    !devOpen && !tierUnlocked(mode, tier, progress);

  return (
    <IonPage>
      <IonContent className="dilliduduk-hub">
        <div className="bc-container">
          <GameHero
            icon="whistle"
            title={t("games.dilliduduk.title")}
            description={t("games.dilliduduk.description")}
            onBack={onBack}
            wallet={<CoinButton variant="wallet" />}
            aside={<ThemePicker hidden />}
            onHowTo={() => void run("kasa", "kolay", 0, true)}
          />

          <div className="hub-modes">
            {MODES.map((mode) => {
              const rp = resumePoint(mode.id);
              const fresh = rp.tier === "kolay" && rp.levelNo === 0;
              return (
                <IonCard key={mode.id}>
                  <IonCardTitle>
                    <Icon name={mode.icon} size={20} />{" "}
                    {t(`mode.dilliduduk.${mode.id}.name` as TrKey)}
                  </IonCardTitle>
                  <IonCardContent>
                    <p className="hub-card__desc">
                      {t(`mode.dilliduduk.${mode.id}.desc` as TrKey)}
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
                            <span className="hub-tier-count">
                              {levelsDone(mode.id, tier, progress)}
                            </span>
                            {isLocked ? <Icon name="lock" size={16} /> : ""}
                          </IonButton>
                        );
                      })}
                    </div>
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
