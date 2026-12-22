/**
 * Kanallar (K17) — ödüllü reklam + uygulama içi satın alma portları.
 * 3a backendsiz: yalnız istemci; 3b'de aynı portlara sunucu doğrulaması eklenir.
 */

export type AdResult = "completed" | "cancelled" | "error";

export interface AdProvider {
  /** Reklam bu cihazda gösterilebilir mi (yalnız mobil — web'de false). */
  available(): boolean;
  showRewarded(): Promise<AdResult>;
}

export interface StoreProvider {
  /** Paketi satın alır; başarılıysa true. Coin kredisi çağıranda verilir. */
  buy(packId: string): Promise<boolean>;
}
