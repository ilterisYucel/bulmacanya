/**
 * Ana ekran header'ı (ANA-EKRAN-SPEC UC-2/UC-3/UC-4):
 * Seviye rozeti + profil detay butonu (icon-only) | coin rozeti | ayar butonu.
 * Coin adı TR "İpucu" (EN "hint" — K4), değer profilden gelir.
 */
import { useState } from "react";
import { profileLevel, profileScore, type ProfileState } from "../../../entities/profile";
import { SettingsModal } from "../../../features/settings";
import { t } from "../../../shared/lib";
import { Icon } from "../../../shared/ui";
import { ProfileModal } from "./ProfileModal";

export function HomeHeader({ profile }: { profile: ProfileState }) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const level = profileLevel(profileScore(profile));

  return (
    <header className="home-header">
      <div className="home-header__identity">
        <span className="home-header__level">
          <span className="home-header__level-label">{t("profile.level")}</span>
          <span className="home-header__level-value">{level}</span>
        </span>
        <button
          type="button"
          className="icon-button"
          aria-label={t("profile.details")}
          onClick={() => setProfileOpen(true)}
        >
          <Icon name="person" size={20} />
        </button>
      </div>

      <div className="home-header__actions">
        <span
          className="home-header__coins"
          aria-label={`${t("common.coin")}: ${profile.coins}`}
        >
          <Icon name="hint" size={18} />
          <span className="home-header__coin-value">{profile.coins}</span>
          <span className="home-header__coin-label">{t("common.coin")}</span>
        </span>
        <button
          type="button"
          className="icon-button"
          aria-label={t("settings.title")}
          onClick={() => setSettingsOpen(true)}
        >
          <Icon name="settings" size={22} />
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
