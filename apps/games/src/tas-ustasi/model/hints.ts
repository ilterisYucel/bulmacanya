/** Denktaş ipucu sözleşmesi (SPEC K20): tek tür, 1 coin. */

export type TasHintType = "ipucu";

export const HINT_COSTS: Record<TasHintType, number> = {
  ipucu: 1,
};
