/** Normalise free-text locations for rule-based comparisons. */
function normalizePlace(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** True if two place strings refer to the same place (one contains the other). */
function placesMatch(a, b) {
  const x = normalizePlace(a);
  const y = normalizePlace(b);
  if (!x || !y) return false;
  return x === y || x.includes(y) || y.includes(x);
}

module.exports = { normalizePlace, placesMatch };
