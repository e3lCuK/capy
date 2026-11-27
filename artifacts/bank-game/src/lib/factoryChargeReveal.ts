/**
 * Visual cascade after a confirmed factory fill.
 * The server response is the source of the target amounts.
 * These timings only delay the painted heights.
 */

export const FACTORY_CHARGE_CELL_MS = 420;
export const FACTORY_CHARGE_CASCADE_MS = 140;

/** Last cell finishes after its delay plus its own ease. */
export const FACTORY_CHARGE_REVEAL_MS =
  FACTORY_CHARGE_CASCADE_MS * 2 + FACTORY_CHARGE_CELL_MS;

export type FactoryChargeCells = [number, number, number];

/**
 * A confirmed fill eases from the cells already on screen.
 * Any other update, including a failed load, snaps to the server cells.
 */
export function planFactoryChargePaint(input: {
  shown: FactoryChargeCells;
  incoming: FactoryChargeCells;
  reveal: boolean;
}): { from: FactoryChargeCells; to: FactoryChargeCells; animate: boolean } {
  if (!input.reveal) {
    return { from: input.incoming, to: input.incoming, animate: false };
  }
  return { from: input.shown, to: input.incoming, animate: true };
}
