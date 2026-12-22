/**
 * Profil modalı (ANA-EKRAN FR-4.2; SKILL-SISTEMI K10-K14): gamify seviye
 * madalyonu (SVG halka + glow + mikro bar) + 6 skill kartı (renkli ikon,
 * rütbe etiketi, N/100 değer, parlayan bar; 100'de yıldız + amber glow).
 * Ortak modal kabuğu (shared/ui/modal.css) ile oyun görünümü.
 */
import { IonContent, IonModal } from "@ionic/react";
import type { ProfileState } from "../../../entities/profile";
import { levelProgress, profileScore } from "../../../entities/profile";
import {
  SKILLS,
  SKILL_MAX,
  rewardUnlocked,
  skillRank,
} from "../../../entities/skill";
import { t } from "../../../shared/lib";
import { Icon } from "../../../shared/ui";
import "../../../shared/ui/modal.css";

const RING_RADIUS = 46;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export function ProfileModal({
  profile,
  isOpen,
  onClose,
}: {
  profile: ProfileState;
  isOpen: boolean;
  onClose: () => void;
}) {
  const score = profileScore(profile);
  const progress = levelProgress(score);
  const ratio = Math.max(0, Math.min(1, progress.ratio));

  return (
    <IonModal
      isOpen={isOpen}
      onDidDismiss={onClose}
      aria-label={t("profile.details")}
      className="bc-modal bc-profile-modal"
    >
      <IonContent className="bc-modal__content">
        <div className="bc-modal__body">
          <header className="bc-modal__header">
            <span className="bc-modal__tile">
              <Icon name="person" size={24} />
            </span>
            <h2 className="bc-modal__title">{t("profile.details")}</h2>
            <button
              type="button"
              className="bc-modal__close"
              aria-label={t("settings.close")}
              onClick={onClose}
            >
              <Icon name="close" size={20} />
            </button>
          </header>

          <section className="bc-modal__card profile-hero">
            <div className="profile-medallion">
              <svg
                className="profile-medallion__svg"
                viewBox="0 0 104 104"
                aria-hidden="true"
                focusable="false"
              >
                <circle
                  className="profile-medallion__track"
                  cx="52"
                  cy="52"
                  r={RING_RADIUS}
                />
                <circle
                  className="profile-medallion__ring"
                  cx="52"
                  cy="52"
                  r={RING_RADIUS}
                  strokeDasharray={RING_CIRCUMFERENCE}
                  strokeDashoffset={RING_CIRCUMFERENCE * (1 - ratio)}
                  transform="rotate(-90 52 52)"
                />
              </svg>
              <div className="profile-medallion__badge">
                <span className="profile-medallion__label">{t("profile.level")}</span>
                <span className="profile-medallion__value">{progress.level}</span>
              </div>
            </div>
            <div className="profile-progress">
              <div
                className="profile-progress__bar"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={progress.next ?? progress.score}
                aria-valuenow={progress.score}
              >
                <span
                  className="profile-progress__fill"
                  style={{ width: `${Math.round(ratio * 100)}%` }}
                />
              </div>
              <div className="profile-progress__meta">
                <span className="profile-progress__score">
                  {progress.score}
                  {progress.next !== null ? ` / ${progress.next}` : ""}
                </span>
                <span className="profile-progress__next">
                  {progress.next !== null
                    ? `${t("profile.toNextLevel")} ${progress.next - progress.score} ${t("profile.pointsUnit")}`
                    : t("profile.maxLevel")}
                </span>
              </div>
            </div>
          </section>

          <section className="bc-modal__card profile-skills-card">
            <ul className="profile-skills">
              {SKILLS.map(({ id, labelKey, icon }) => {
                const value = Math.max(0, Math.min(SKILL_MAX, profile.skills[id] ?? 0));
                const rank = skillRank(value);
                const unlocked = rewardUnlocked(id, value);
                const isMax = value >= SKILL_MAX;
                return (
                  <li
                    key={id}
                    className={`profile-skill profile-skill--${id}${isMax ? " is-max" : ""}`}
                    data-skill={id}
                    data-rank={rank.id}
                  >
                    <span className="profile-skill__icon">
                      <Icon name={icon} size={18} />
                    </span>
                    <span className="profile-skill__body">
                      <span className="profile-skill__top">
                        <span className="profile-skill__name">{t(labelKey)}</span>
                        <span className="profile-skill__rank">{t(rank.labelKey)}</span>
                        {unlocked && (
                          <Icon name="star" size={12} className="profile-skill__reward" />
                        )}
                        <span className="profile-skill__value">
                          {value}
                          <span className="profile-skill__of">/{SKILL_MAX}</span>
                        </span>
                      </span>
                      <span
                        className="profile-skill__bar"
                        role="progressbar"
                        aria-valuemin={0}
                        aria-valuemax={SKILL_MAX}
                        aria-valuenow={value}
                      >
                        <span
                          className="profile-skill__fill"
                          style={{ width: `${value}%` }}
                        />
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      </IonContent>
    </IonModal>
  );
}
