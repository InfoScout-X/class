/**
 * Format an integer amount in cents using integer arithmetic only.
 * Never uses floating-point multiplication (spec §8.4, frontend rule §1.4.9).
 * Negative, non-integer, NaN or infinite inputs are rejected.
 *
 * @param {number} cents non-negative integer number of cents
 * @returns {string} e.g. 17910 -> '¥179.10', 1005 -> '¥10.05', 0 -> '¥0.00'
 */
export function formatCents(cents) {
  if (!Number.isSafeInteger(cents) || cents < 0) {
    throw new TypeError('amount must be a non-negative safe integer of cents')
  }
  const yuan = Math.floor(cents / 100)
  const remainder = cents % 100
  const padded = remainder < 10 ? `0${remainder}` : String(remainder)
  return `¥${yuan}.${padded}`
}
