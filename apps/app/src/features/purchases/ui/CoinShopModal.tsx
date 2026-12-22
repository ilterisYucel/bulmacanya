/**
 * CoinShopModal — ortak coin vitrini (K16): her yerden açılır, oyun üstünde modal.
 * Paketler shared `COIN_PACKS`'ten; reklam satırı yalnız mobilde görünür (K17).
 */
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AD_COIN_REWARD,
  AD_DAILY_CAP,
  COIN_PACKS,
} from "@bulmacanya/shared";
import { loadProfile } from "../../../entities/profile";
import { t } from "../../../shared/lib";
import { Icon } from "../../../shared/ui";
import { adWatchesLeft } from "../model/ad-daily";
import { createAdProvider, createStoreProvider } from "../model/native";
import { buyCoinPack, watchRewardedAd } from "../model/purchases";
import "./coin-shop.css";

export function CoinShopModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [coins, setCoins] = useState(() => loadProfile().coins);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [adLeft, setAdLeft] = useState(() => adWatchesLeft());
  const adProvider = useMemo(createAdProvider, []);
  const storeProvider = useMemo(createStoreProvider, []);
  const adAvailable = adProvider.available();
  const msgTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!open) return;
    setCoins(loadProfile().coins);
    setAdLeft(adWatchesLeft());
    setMessage(null);
  }, [open]);

  useEffect(
    () => () => {
      if (msgTimer.current !== null) clearTimeout(msgTimer.current);
    },
    [],
  );

  if (!open) return null;

  const flash = (text: string) => {
    setMessage(text);
    if (msgTimer.current !== null) clearTimeout(msgTimer.current);
    msgTimer.current = setTimeout(() => setMessage(null), 2200);
  };

  const buy = async (packId: string) => {
    if (busy) return;
    setBusy(true);
    try {
      const ok = await buyCoinPack(storeProvider, packId);
      setCoins(loadProfile().coins);
      flash(t(ok ? "shop.bought" : "shop.paymentFailed"));
    } finally {
      setBusy(false);
    }
  };

  const watchAd = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const result = await watchRewardedAd(adProvider);
      setCoins(loadProfile().coins);
      setAdLeft(adWatchesLeft());
      if (result === "granted") flash(t("shop.bought"));
      else if (result === "cap") flash(t("shop.adLimitReached"));
      else if (result === "cancelled") flash("");
      else flash(t("shop.adUnavailable"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="coin-shop"
      role="dialog"
      aria-modal="true"
      aria-label={t("shop.title")}
      data-coin-shop
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="coin-shop__card">
        <header className="coin-shop__header">
          <span className="coin-shop__tile" aria-hidden="true">
            <Icon name="coin" size={22} />
          </span>
          <h2 className="coin-shop__title">{t("shop.title")}</h2>
          <button
            type="button"
            className="coin-shop__close"
            aria-label={t("shop.close")}
            data-coin-shop-close
            onClick={onClose}
          >
            <Icon name="close" size={18} />
          </button>
        </header>
        <div className="coin-shop__balance" data-coin-shop-balance>
          <span className="coin-shop__balance-medallion" aria-hidden="true">
            <Icon name="coin" size={24} />
          </span>
          <span className="coin-shop__balance-text">
            <span className="coin-shop__balance-label">{t("shop.balance")}</span>
            <span className="coin-shop__balance-value">{coins}</span>
          </span>
        </div>

        <div className="coin-shop__packs">
          {COIN_PACKS.map((pack) => (
            <button
              key={pack.id}
              type="button"
              className="coin-shop__pack"
              data-coin-pack={pack.id}
              disabled={busy}
              onClick={() => void buy(pack.id)}
            >
              <span className="coin-shop__pack-icon" aria-hidden="true">
                <Icon name="coin" size={22} />
              </span>
              <span className="coin-shop__pack-coins">{pack.coins}</span>
              <span className="coin-shop__pack-label">{t("common.coin")}</span>
              <span className="coin-shop__pack-price">{pack.priceTry} TL</span>
            </button>
          ))}
        </div>

        {adAvailable && (
          <button
            type="button"
            className="coin-shop__ad"
            data-coin-shop-ad
            disabled={busy || adLeft <= 0}
            onClick={() => void watchAd()}
          >
            <Icon name="coin" size={18} />
            <span>
              {t("shop.watchAd")} · +{AD_COIN_REWARD}
            </span>
            <span className="coin-shop__ad-left">
              {adLeft}/{AD_DAILY_CAP}
            </span>
          </button>
        )}

        <p className="coin-shop__message" role="status">
          {message ?? ""}
        </p>
      </div>
    </div>
  );
}
