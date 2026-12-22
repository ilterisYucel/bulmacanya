/**
 * Ayarlar modalı (ANA-EKRAN-SPEC UC-3, FR-3.2; gamify görünüm 2026-12-22).
 * Dil: bayraklı seçim kartları · Tema: ikonlu seçim kartları · Ses: ikonlu satır + switch.
 * Seçimler kalıcı (`bc.settings`); ortak modal kabuğu (shared/ui/modal.css) + settings.css.
 */
import { IonContent, IonModal } from "@ionic/react";
import type { IconName } from "@bulmacanya/ui";
import { t, type TrKey } from "../../../shared/lib";
import { Icon } from "../../../shared/ui";
import "../../../shared/ui/modal.css";
import "./settings.css";
import { updateSettings, useSettings, type Lang, type SettingsTheme } from "../model/settings";

const LANGS: readonly { value: Lang; label: string }[] = [
  { value: "tr", label: "Türkçe" },
  { value: "en", label: "English" },
  { value: "ru", label: "Русский" },
];

const THEMES: readonly { value: SettingsTheme; key: TrKey; icon: IconName }[] = [
  { value: "system", key: "settings.theme.system", icon: "auto" },
  { value: "light", key: "settings.theme.light", icon: "sun" },
  { value: "dark", key: "settings.theme.dark", icon: "moon" },
];

/** Dil bayrakları: küçük renkli SVG'ler (emoji bayrakları platformlarda tutarsız). */
function LangFlag({ lang }: { lang: Lang }) {
  if (lang === "tr") {
    return (
      <svg className="settings-flag" viewBox="0 0 28 20" aria-hidden="true" focusable="false">
        <rect width="28" height="20" fill="#e30a17" />
        <circle cx="11" cy="10" r="4.4" fill="#fff" />
        <circle cx="12.2" cy="10" r="3.5" fill="#e30a17" />
        <path
          d="M16.2 10l-1.1.6.2-1.2-.9-.9 1.2-.2.5-1.1.5 1.1 1.2.2-.9.9.2 1.2z"
          fill="#fff"
        />
      </svg>
    );
  }
  if (lang === "en") {
    return (
      <svg className="settings-flag" viewBox="0 0 28 20" aria-hidden="true" focusable="false">
        <rect width="28" height="20" fill="#012169" />
        <path d="M0 0l28 20M28 0L0 20" stroke="#fff" strokeWidth="4" />
        <path d="M0 0l28 20M28 0L0 20" stroke="#c8102e" strokeWidth="2" />
        <path d="M14 0v20M0 10h28" stroke="#fff" strokeWidth="6" />
        <path d="M14 0v20M0 10h28" stroke="#c8102e" strokeWidth="3.4" />
      </svg>
    );
  }
  return (
    <svg className="settings-flag" viewBox="0 0 28 20" aria-hidden="true" focusable="false">
      <rect width="28" height="20" fill="#fff" />
      <rect y="6.7" width="28" height="6.6" fill="#0039a6" />
      <rect y="13.3" width="28" height="6.7" fill="#d52b1e" />
    </svg>
  );
}

export function SettingsModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const settings = useSettings();

  return (
    <IonModal
      isOpen={isOpen}
      onDidDismiss={onClose}
      aria-label={t("settings.title")}
      className="bc-modal bc-settings-modal"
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

          <section className="bc-modal__card settings-section">
            <h3 className="bc-modal__section-title">{t("settings.language")}</h3>
            <div
              className="settings-options"
              role="group"
              aria-label={t("settings.language")}
            >
              {LANGS.map((lang) => {
                const active = settings.lang === lang.value;
                return (
                  <button
                    key={lang.value}
                    type="button"
                    className={`settings-option${active ? " is-active" : ""}`}
                    aria-pressed={active}
                    data-settings-lang={lang.value}
                    onClick={() => updateSettings({ lang: lang.value })}
                  >
                    <LangFlag lang={lang.value} />
                    <span className="settings-option__label">{lang.label}</span>
                    {active && (
                      <span className="settings-option__check" aria-hidden="true">
                        <Icon name="check" size={10} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="bc-modal__card settings-section">
            <h3 className="bc-modal__section-title">{t("settings.theme")}</h3>
            <div
              className="settings-options"
              role="group"
              aria-label={t("settings.theme")}
            >
              {THEMES.map((theme) => {
                const active = settings.theme === theme.value;
                return (
                  <button
                    key={theme.value}
                    type="button"
                    className={`settings-option settings-option--theme${active ? " is-active" : ""}`}
                    aria-pressed={active}
                    data-settings-theme={theme.value}
                    onClick={() => updateSettings({ theme: theme.value })}
                  >
                    <span className="settings-option__icon">
                      <Icon name={theme.icon} size={18} />
                    </span>
                    <span className="settings-option__label">{t(theme.key)}</span>
                    {active && (
                      <span className="settings-option__check" aria-hidden="true">
                        <Icon name="check" size={10} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          <section
            className={`bc-modal__card settings-sound${settings.sound ? " is-on" : " is-off"}`}
          >
            <span className="settings-sound__icon">
              <Icon name={settings.sound ? "sound-on" : "sound-off"} size={20} />
            </span>
            <span className="settings-sound__text">
              <span className="settings-sound__title">{t("settings.sound")}</span>
              <span className="settings-sound__state">
                {t(settings.sound ? "settings.soundOn" : "settings.soundOff")}
              </span>
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={settings.sound}
              aria-label={t("settings.sound")}
              className={`settings-switch${settings.sound ? " is-on" : ""}`}
              onClick={() => updateSettings({ sound: !settings.sound })}
            >
              <span className="settings-switch__thumb" />
            </button>
          </section>
        </div>
      </IonContent>
    </IonModal>
  );
}
