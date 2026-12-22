/**
 * GameHero — oyun detay sayfası header'ı (ANA-EKRAN FR-4.8):
 * oyun ikonu (renkli kutu) + ad + açıklama + "Nasıl Oynanır?" ve sağa yaslı "Geri".
 * Üç hub da bu bileşeni kullanır; stiller token'lardan gelir.
 */
import type { ReactNode } from "react";
import type { IconName } from "@bulmacanya/ui";
import { t } from "../lib";
import { Icon } from "./atoms/Icon";
import "./GameHero.css";

export function GameHero({
  icon,
  title,
  description,
  onBack,
  onHowTo,
  wallet,
  aside,
}: {
  icon: IconName;
  title: string;
  description: string;
  onBack: () => void;
  onHowTo?: () => void;
  /** Sağ sütunun en altı: coin cüzdanı (K20 — sıra: geri → tema → coin). */
  wallet?: ReactNode;
  /** Geri butonunun altındaki opsiyonel sağ yan içerik (ör. tema seçici). */
  aside?: ReactNode;
}) {
  return (
    <header className="game-hero">
      <span className="game-hero__icon">
        <Icon name={icon} size={30} />
      </span>
      <div className="game-hero__texts">
        <h1 className="game-hero__title">{title}</h1>
        <p className="game-hero__description">{description}</p>
        {onHowTo && (
          <button type="button" className="game-hero__howto" onClick={onHowTo}>
            {t("home.howToPlay")}
          </button>
        )}
      </div>
      <div className="game-hero__side">
        <button type="button" className="game-hero__back" onClick={onBack}>
          <span className="game-hero__back-icon" aria-hidden="true">
            <Icon name="back" size={16} />
          </span>
          <span>{t("common.back")}</span>
        </button>
        {aside}
        {wallet}
      </div>
    </header>
  );
}
