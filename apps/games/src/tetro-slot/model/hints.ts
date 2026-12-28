/** TetroSlot ipucu sözleşmesi (SPEC UC-5): tek tür, 1 coin. */

export type TetroHintType = "ipucu";

export const HINT_COSTS: Record<TetroHintType, number> = {
  ipucu: 1,
};