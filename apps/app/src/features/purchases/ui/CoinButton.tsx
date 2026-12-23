/**
 * CoinButton — ana ekran + hub'ların ortak coin butonu (K16/K20/K21):
 * bakiye + "+" rozeti, tıklayınca coin vitrinini açar.
 * `header` ana ekran (etiketli), `wallet` hub (tam genişlik, etiketsiz).
 */
import { useEffect, useState } from "react";
import { loadProfile, subscribeProfile } from "../../../entities/profile";
import { t } from "../../../shared/lib";
import { Icon } from "../../../shared/ui";
import { markCoinChipSeen, shouldPulseCoinChip } from "../model/onboarding";
import { openCoinShop } from "../model/shopStore";
import "./coin-button.css";

export type CoinButtonVariant = "header" | "wallet";

export function CoinButton({ variant = "header" }: { variant?: CoinButtonVariant }) {
  const [coins, setCoins] = useState(() => loadProfile().coins);
  const [pulse, setPulse] = useState(() => shouldPulseCoinChip());

  useEffect(() => subscribeProfile(() => setCoins(loadProfile().coins)), []);

  return (
    <button
      type="button"
      className={`coin-button coin-button--${variant}${pulse ? " coin-button--pulse" : ""}`}
      data-coin-wallet={variant === "wallet" ? "" : undefined}
      data-coin-shop-open
      aria-label={`${t("common.coin")}: ${coins} — ${t("shop.buyCoins")}`}
      title={t("shop.buyCoins")}
      onClick={() => {
        if (pulse) {
          markCoinChipSeen();
          setPulse(false);
        }
        openCoinShop();
      }}
    >
      <span className="coin-button__icon">
        <Icon name="coin" size={17} />
      </span>
      <span className="coin-button__value">{coins}</span>
      <span className="coin-button__label">{t("common.coin")}</span>
      <span className="coin-button__plus" aria-hidden="true" />
    </button>
  );
}
