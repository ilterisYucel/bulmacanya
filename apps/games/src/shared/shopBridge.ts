/**
 * shopBridge — oyun ekranları ↔ app vitrini köprüsü (K16/K18).
 * app `setCoinShopBridge` ile kendi açıcısını ve bakiye kaynağını kaydeder;
 * games paketi app'i import edemez (bağımlılık yönü korunur).
 */
import { useSyncExternalStore } from "react";

export interface CoinShopBridge {
  /** Vitrini açar (app aktif oyunu duraklatır). */
  open(): void;
  /** Güncel coin bakiyesi (profil). */
  getBalance(): number;
  /** Bakiye değişimlerine abone olur. */
  subscribeBalance(fn: () => void): () => void;
}

let bridge: CoinShopBridge | null = null;
const listeners = new Set<() => void>();

function emit(): void {
  for (const fn of listeners) fn();
}

export function setCoinShopBridge(next: CoinShopBridge | null): void {
  bridge = next;
  emit();
}

export function requestCoinShop(): void {
  bridge?.open();
}

export function getCoinBalance(): number {
  return bridge?.getBalance() ?? 0;
}

export function subscribeCoinBalance(fn: () => void): () => void {
  listeners.add(fn);
  const offBridge = bridge?.subscribeBalance(fn);
  return () => {
    listeners.delete(fn);
    offBridge?.();
  };
}

/** Oyun içi chip/sheet için reaktif coin bakiyesi. */
export function useCoinBalance(): number {
  return useSyncExternalStore(subscribeCoinBalance, getCoinBalance, () => 0);
}
