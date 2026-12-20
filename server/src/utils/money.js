/**
 * Money helpers. Amounts are stored in rupees with at most 2 decimals, but all
 * arithmetic is done in integer paise to avoid floating point drift
 * (e.g. 0.1 + 0.2 !== 0.3).
 */
const toPaise = (rupees) => Math.round((Number(rupees) || 0) * 100);
const fromPaise = (paise) => Math.round(paise) / 100;

const round2 = (value) => fromPaise(toPaise(value));

const add = (...values) => fromPaise(values.reduce((sum, v) => sum + toPaise(v), 0));

const subtract = (a, b) => fromPaise(toPaise(a) - toPaise(b));

/** Expected profit = customer agreed price - owner agreed price (null if owner price unknown). */
const expectedProfit = (customerPrice, ownerPrice) => {
  if (ownerPrice === null || ownerPrice === undefined) return null;
  return subtract(customerPrice, ownerPrice);
};

module.exports = { toPaise, fromPaise, round2, add, subtract, expectedProfit };
