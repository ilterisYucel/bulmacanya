/**
 * tuning — 2026-11-29 G3 ÇEKİRDEK bayrakları (SPEC §13).
 *
 * İp sınırsız; omurga %100 rotor (bot sertifikalı), süsler yalnız yan bantta,
 * modlar açık. Bayraklar yalnız mekanik aç/kapa içindir.
 */
export const CORE = {
  // --- Kapsam ---
  /** Hub'da yalnız "Sonsuz Tırmanış" açık (modlar açıldı: false). */
  endlessOnly: false,
  // --- Rotor çökmesi ---
  rotorCrumble: true,
  /** Rotor üzerinde durma süresi (sn) → çöker. */
  standLimitSec: 1.5,
  /** Rotora asılı kalma süresi (sn) → çöker. */
  hangLimitSec: 3,

  // --- Brick çapası (pasif sarkaç) ---
  passiveAnchors: true,
  /** Pasif çapa sönümü (1/s) — düşük = momentum korunur. */
  brickDamping: 0.03,

  // --- Salınım çarpışmaları ---
  /** Gövde brick'e çarparsa seker (sürtünme yok); rotorlar geçer. */
  brickBounce: true,
  bounceRestitution: 0.75,
  /** İp segmenti brick'e değerse kopar (brick = ip kesici). */
  brickRopeCut: true,
} as const;
