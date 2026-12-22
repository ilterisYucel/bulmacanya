/**
 * Ana ekran header'ı (ANA-EKRAN-SPEC UC-2/UC-3/UC-4; gamify görünüm 2026-12-22).
 * Seviye madalyonu (SVG halka + puan) | profil detay + ayarlar tile'ları | coin (ipucu) pill'i.
 * Coin adı TR "İpucu" (EN "hint" — K4), değer profilden gelir.
 */
import { useState } from "react";
import {
  markCoinChipSeen,
  openCoinShop,
  shouldPulseCoinChip,
} from "../../../features/purchases";
import {
  levelProgress,
  profileScore,
  type ProfileState,
} from "../../../entities/profile";
import { SettingsModal } from "../../../features/settings";
import { t } from "../../../shared/lib";
import { Icon } from "../../../shared/ui";
import { ProfileModal } from "./ProfileModal";

const LEVEL_RING_RADIUS = 16;
const LEVEL_RING_CIRCUMFERENCE = 2 * Math.PI * LEVEL_RING_RADIUS;

export function HomeHeader({ profile }: { profile: ProfileState }) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [coinPulse, setCoinPulse] = useState(() => shouldPulseCoinChip());
  const score = profileScore(profile);
  const progress = levelProgress(score);
  const ratio = Math.max(0, Math.min(1, progress.ratio));

  return (
    <header className="home-header">
      <div className="home-header__identity">
        <span
          className="home-header__level"
          title={`${t("profile.level")} ${progress.level}`}
        >
          <span className="home-header__level-badge">
            <svg
              className="home-header__level-ring"
              viewBox="0 0 40 40"
              aria-hidden="true"
              focusable="false"
            >
              <circle
                className="home-header__level-track"
                cx="20"
                cy="20"
                r={LEVEL_RING_RADIUS}
              />
              <circle
                className="home-header__level-fill"
                cx="20"
                cy="20"
                r={LEVEL_RING_RADIUS}
                strokeDasharray={LEVEL_RING_CIRCUMFERENCE}
                strokeDashoffset={LEVEL_RING_CIRCUMFERENCE * (1 - ratio)}
                transform="rotate(-90 20 20)"
              />
            </svg>
            <span className="home-header__level-value">{progress.level}</span>
          </span>
          <span className="home-header__level-text">
            <span className="home-header__level-label">{t("profile.level")}</span>
            <span className="home-header__level-score">
              {progress.score}
              {progress.next !== null ? ` / ${progress.next}` : ""}
            </span>
          </span>
        </span>
        <button
          type="button"
          className="home-header__tile"
          aria-label={t("profile.details")}
          onClick={() => setProfileOpen(true)}
        >
          <Icon name="person" size={20} />
        </button>
      </div>

      <div className="home-header__actions">
        <button
          type="button"
          className={`home-header__coins${coinPulse ? " home-header__coins--pulse" : ""}`}
          data-coin-shop-open
          aria-label={`${t("common.coin")}: ${profile.coins}`}
          title="Coin al"
          onClick={() => {
            if (coinPulse) {
              markCoinChipSeen();
              setCoinPulse(false);
            }
            openCoinShop();
          }}
        >
          <span className="home-header__coin-icon">
            <Icon name="coin" size={17} />
          </span>
          <span className="home-header__coin-value">{profile.coins}</span>
          <span className="home-header__coin-label">{t("common.coin")}</span>
          <span className="home-header__coin-plus" aria-hidden="true">
            +
          </span>
        </button>
        <button
          type="button"
          className="home-header__tile"
          aria-label={t("settings.title")}
          onClick={() => setSettingsOpen(true)}
        >
          <Icon name="settings" size={20} />
        </button>
      </div>

      <SettingsModal isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <ProfileModal
        profile={profile}
        isOpen={profileOpen}
        onClose={() => setProfileOpen(false)}
      />
    </header>
  );
}
