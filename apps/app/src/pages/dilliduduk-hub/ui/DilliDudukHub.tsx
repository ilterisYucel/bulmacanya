/**
 * DilliDudukHub — DilliDüdük giriş ekranı (SPEC UC-4 + K15): 3 mod (Kasa
 * Kilidi / Düdük Dinle / Anlam Avı) × 3 kademe, kilit zinciri, ders, devam;
 * oynanan dil ayarlardan gelir, çark dilleri buradan seçilir (en az 2).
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
import { LANGUAGES, type Language } from "@bulmacanya/shared";
import type { IconName } from "@bulmacanya/ui";
import {
  levelsDone,
  MIN_LANGS,
  readLangs,
  readProgress,
  resumePoint,
  setTutorialDone,
  tierUnlocked,
  tutorialDone,
  writeCheckpoint,
  writeLangs,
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

const LANG_LABEL: Record<Language, string> = { tr: "Türkçe", en: "English", ru: "Русский" };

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
  languages: readonly Language[],
): Promise<void> {
  const { DilliDudukModule } = await import("@bulmacanya/games/dilliduduk");
  const module = new DilliDudukModule({
    mode,
    tier,
    levelNo,
    language: loadSettings().lang,
    languages,
    hintHost,
    tutorial,
    onTutorialDone: () => setTutorialDone(mode),
  });
  module.on("saveRequested", (payload) => writeCheckpoint(payload.payload));
  setActiveModule(module);
  await module.init();
  await module.start();
}

export function DilliDudukHub({ onBack }: { onBack: () => void }) {
  const [busy, setBusy] = useState(false);
  const [langs, setLangs] = useState<Language[]>(() => readLangs());
  const progress = readProgress();
  const devOpen = devLocksBypassed();
  const playerLang = loadSettings().lang;

  const toggleLang = (lang: Language): void => {
    const selected = langs.includes(lang);
    if (selected && langs.length <= MIN_LANGS) return;
    const next = writeLangs(
      selected ? langs.filter((l) => l !== lang) : [...langs, lang],
    );
    setLangs(next);
  };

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
      await launch(mode, tier, levelNo, tutorial, langs);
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

          <section className="dd-langs" data-dd-langs>
            <div className="dd-langs__head">
              <span className="dd-langs__title">{t("dilliduduk.langs.title")}</span>
              <span className="dd-langs__base">
                {t("dilliduduk.langs.base")}:{" "}
                <strong lang={playerLang}>{LANG_LABEL[playerLang]}</strong>
              </span>
            </div>
            <div className="dd-langs__chips" role="group" aria-label={t("dilliduduk.langs.title")}>
              {LANGUAGES.map((lang) => {
                const active = langs.includes(lang);
                const isBase = active && lang === playerLang;
                return (
                  <button
                    key={lang}
                    type="button"
                    className={`dd-lang-chip${active ? " is-active" : ""}`}
                    data-dd-lang-chip={lang}
                    aria-pressed={active}
                    disabled={active && langs.length <= MIN_LANGS}
                    onClick={() => toggleLang(lang)}
                  >
                    <span lang={lang}>{LANG_LABEL[lang]}</span>
                    {isBase && <Icon name="lock" size={13} />}
                  </button>
                );
              })}
            </div>
            <p className="dd-langs__hint">{t("dilliduduk.langs.hint")}</p>
          </section>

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
