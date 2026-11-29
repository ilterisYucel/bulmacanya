/**
 * Ayarlar modalı (ANA-EKRAN-SPEC UC-3, FR-3.2).
 * Dil (TR/EN/RU), tema (sistem/açık/koyu), ses (açık/kapalı) — seçimler kalıcı.
 * Ortak modal kabuğu (shared/ui/modal.css) ile oyun görünümü.
 */
import {
  IonContent,
  IonModal,
  IonSegment,
  IonSegmentButton,
  IonToggle,
} from "@ionic/react";
import { t } from "../../../shared/lib";
import { Icon } from "../../../shared/ui";
import "../../../shared/ui/modal.css";
import { updateSettings, useSettings, type Lang, type SettingsTheme } from "../model/settings";

const LANGS: readonly { value: Lang; label: string }[] = [
  { value: "tr", label: "Türkçe" },
  { value: "en", label: "English" },
  { value: "ru", label: "Русский" },
];

const THEMES: readonly { value: SettingsTheme; key: "settings.theme.system" | "settings.theme.light" | "settings.theme.dark" }[] = [
  { value: "system", key: "settings.theme.system" },
  { value: "light", key: "settings.theme.light" },
  { value: "dark", key: "settings.theme.dark" },
];

export function SettingsModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const settings = useSettings();

  return (
    <IonModal
      isOpen={isOpen}
      onDidDismiss={onClose}
      aria-label={t("settings.title")}
      className="bc-modal"
    >
      <IonContent className="bc-modal__content">
        <div className="bc-modal__body">
          <header className="bc-modal__header">
            <span className="bc-modal__tile">
              <Icon name="settings" size={24} />
            </span>
            <h2 className="bc-modal__title">{t("settings.title")}</h2>
            <button
              type="button"
              className="bc-modal__close"
              aria-label={t("settings.close")}
              onClick={onClose}
            >
              <Icon name="close" size={20} />
            </button>
          </header>

          <section className="bc-modal__card">
            <h3 className="bc-modal__section-title">{t("settings.language")}</h3>
            <IonSegment
              value={settings.lang}
              onIonChange={(event) => updateSettings({ lang: event.detail.value as Lang })}
            >
              {LANGS.map((lang) => (
                <IonSegmentButton key={lang.value} value={lang.value}>
                  {lang.label}
                </IonSegmentButton>
              ))}
            </IonSegment>
          </section>

          <section className="bc-modal__card">
            <h3 className="bc-modal__section-title">{t("settings.theme")}</h3>
            <IonSegment
              value={settings.theme}
              onIonChange={(event) =>
                updateSettings({ theme: event.detail.value as SettingsTheme })
              }
            >
              {THEMES.map((theme) => (
                <IonSegmentButton key={theme.value} value={theme.value}>
                  {t(theme.key)}
                </IonSegmentButton>
              ))}
            </IonSegment>
          </section>

          <section className="bc-modal__card bc-modal__row">
            <span>{t("settings.sound")}</span>
            <IonToggle
              checked={settings.sound}
              aria-label={t("settings.sound")}
              onIonChange={(event) => updateSettings({ sound: event.detail.checked })}
            />
          </section>
        </div>
      </IonContent>
    </IonModal>
  );
}
