/**
 * ThemePicker — hub hero'sindeki tema seçici kutusu (K20/K21).
 * Geri butonu / coin cüzdanı ile aynı ölçü ve border'da pill kutu; içinde "Tema" etiketi.
 * `hidden` iken görünmez (temaları henüz belirlenmemiş oyunlar için hazır yuva).
 */
import type { IconName } from "@bulmacanya/ui";
import { t } from "../lib";
import { Icon } from "./atoms/Icon";

export interface ThemeOption {
  id: string;
  icon: IconName;
  label: string;
}

export function ThemePicker({
  themes = [],
  value,
  onChange,
  hidden = false,
}: {
  themes?: readonly ThemeOption[];
  value?: string;
  onChange?: (id: string) => void;
  hidden?: boolean;
}) {
  return (
    <div
      className="theme-picker"
      role="group"
      aria-label={t("hub.theme")}
      style={hidden ? { display: "none" } : undefined}
    >
      {themes.map((theme) => (
        <button
          key={theme.id}
          type="button"
          className={`theme-picker__item${value === theme.id ? " is-active" : ""}`}
          aria-pressed={value === theme.id}
          aria-label={`${t("hub.theme")} ${theme.label}`}
          title={theme.label}
          onClick={() => onChange?.(theme.id)}
        >
          <Icon name={theme.icon} size={16} />
        </button>
      ))}
      <span className="theme-picker__label">{t("hub.theme")}</span>
    </div>
  );
}
