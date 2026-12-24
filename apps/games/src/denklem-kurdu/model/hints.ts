/** DenklemKurdu ipucu sözleşmesi (SPEC K9): tek tür, 1 coin. */

export type KurduHintType = "ipucu";

export const HINT_COSTS: Record<KurduHintType, number> = {
  ipucu: 1,
};
