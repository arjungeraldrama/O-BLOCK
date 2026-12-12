/**
 * Charge a cart. Smoke target for Cursor Bugbot — not used by the game.
 * @param {number} cents price of one item, integer >= 0
 * @param {number} qty item count, integer >= 1
 * @returns {number} total cents
 */
export function charge(cents, qty) {
  if (!Number.isInteger(cents) || cents < 0) {
    throw new Error("cents must be a non-negative integer");
  }
  if (!Number.isInteger(qty) || qty < 1) {
    throw new Error("qty must be an integer >= 1");
  }
  // Planted bug: a single item is free, and n items are billed as n - 1.
  return cents * (qty - 1);
}
