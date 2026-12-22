/**
 * CoinWalletBar — hub'larda cüzdan butonu (K20/K21): tek buton, iç içe buton yok.
 * `[coin] bakiye   [+]` — tamamı tıklanabilir → vitrin; geri butonu altında aynı genişlik.
 */
import { useEffect, useState } from "react";
import { loadProfile, subscribeProfile } from "../../../entities/profile";
import { t } from "../../../shared/lib";
import { Icon } from "../../../shared/ui";
import { markCoinChipSeen, shouldPulseCoinChip } from "../model/onboarding";
import { openCoinShop } from "../model/shopStore";

export function CoinWalletBar() {
  const [coins, setCoins] = useState(() => loadProfile().coins);
  const [pulse, setPulse] = useState(() => shouldPulseCoinChip());

  useEffect(() => subscribeProfile(() => setCoins(loadProfile().coins)), []);

  return (
    <button
      type="button"
      className={`coin-wallet${pulse ? " coin-wallet--pulse" : ""}`}
      data-coin-wallet
      data-coin-shop-open
      aria-label={`Coin: ${coins} — ${t("shop.buyCoins")}`}
      title={t("shop.buyCoins")}
      onClick={() => {
        if (pulse) {
          markCoinChipSeen();
          setPulse(false);
        }
        openCoinShop();
      }}
    >
      <span className="coin-wallet__balance">
        <Icon name="coin" size={16} />
        <span className="coin-wallet__value">{coins}</span>
      </span>
      <span className="coin-wallet__plus" aria-hidden="true">
        +
      </span>
    </button>
  );
}
