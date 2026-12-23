/**
 * IsinciHub — YolGezer giriş ekranı (SPEC §6 FR-5.1): 3 mod kartı + 3 kademe,
 * Kolay→Orta→Zor kilidi + dev bypass, checkpoint "Devam Et", coin.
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
import type { IsinciMode, IsinciTier } from "@bulmacanya/games/isinci";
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
import { HINT_COSTS } from "@bulmacanya/games/isinci/hints";

const hintHost = coinHintHost(HINT_COSTS);

const MODES: Array<{ id: IsinciMode; name: string; desc: string }> = [
  {
    id: "kesif",
    name: "Keşif",
    desc: "Link etiketleri açık, 404 tuzakları gizli. Bozulan düğüm kalıcı kilitlenir.",
  },
  {
    id: "sis",
    name: "Sis",
    desc: "Etiketler yalnız ziyaret ettiğin düğümlerde görünür — hafızana güven.",
  },
  {
    id: "net",
    name: "Net",
    desc: "Tuzaklar baştan kırmızı. Bozulma yok; rotayı önceden planla.",
  },
];

const TIERS: Array<{ id: IsinciTier; name: string }> = [
  { id: "kolay", name: "Kolay" },
  { id: "orta", name: "Orta" },
  { id: "zor", name: "Zor" },
];

const TIER_NAME: Record<IsinciTier, string> = {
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
  mode: IsinciMode,
  tier: IsinciTier,
  levelNo: number,
): Promise<void> {
  const { IsinciModule } = await import("@bulmacanya/games/isinci");
  const module = new IsinciModule({ mode, tier, levelNo, hintHost });
  module.on("saveRequested", (payload) => writeCheckpoint(payload.payload));
  setActiveModule(module);
  await module.init();
  await module.start();
}

export function IsinciHub({ onBack }: { onBack: () => void }) {
  const [busy, setBusy] = useState(false);
  const progress = readProgress();
  const devOpen = devLocksBypassed();

  const run = async (mode: IsinciMode, tier: IsinciTier, levelNo: number) => {
    if (busy) return;
    setBusy(true);
    try {
      scrollToTop();
      await launch(mode, tier, levelNo);
    } finally {
      setBusy(false);
    }
  };

  const locked = (mode: IsinciMode, tier: IsinciTier): boolean =>
    !devOpen && !tierUnlocked(mode, tier, progress);

  return (
    <IonPage>
      <IonContent className="isinci-hub">
        <div className="bc-container">
          <GameHero
            icon="bolt"
            title="YolGezer"
            description={t("games.isinci.description")}
            onBack={onBack}
            wallet={<CoinButton variant="wallet" />}
            aside={<ThemePicker hidden />}
            onHowTo={() => void run("kesif", "kolay", 0)}
          />


          <div className="hub-modes">
            {MODES.map((m) => {
              const rp = resumePoint(m.id);
              const fresh = rp.tier === "kolay" && rp.levelNo === 0;
              return (
                <IonCard key={m.id}>
                  <IonCardTitle>{t(`mode.isinci.${m.id}.name` as TrKey)}</IonCardTitle>
                  <IonCardContent>
                    <p className="hub-card__desc">{t(`mode.isinci.${m.id}.desc` as TrKey)}</p>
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
