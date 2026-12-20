/** Business timezone for reports, filters and booking IDs (India, no DST). */
const BUSINESS_TZ = 'Asia/Kolkata';
const BUSINESS_OFFSET = '+05:30';
const PLAIN_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** "2026-12-01" -> 2026-12-01T00:00:00+05:30 ; any other parseable value -> Date */
function startOfBusinessDay(value) {
  if (PLAIN_DATE.test(String(value))) return new Date(`${value}T00:00:00.000${BUSINESS_OFFSET}`);
  return new Date(value);
}

/** "2026-12-01" -> 2026-12-01T23:59:59.999+05:30 ; any other parseable value -> Date */
function endOfBusinessDay(value) {
  if (PLAIN_DATE.test(String(value))) return new Date(`${value}T23:59:59.999${BUSINESS_OFFSET}`);
  return new Date(value);
}

function parseDateRange(query = {}) {
  const range = {};
  if (query.from) {
    const from = startOfBusinessDay(query.from);
    if (!Number.isNaN(from.getTime())) range.$gte = from;
  }
  if (query.to) {
    const to = endOfBusinessDay(query.to);
    if (!Number.isNaN(to.getTime())) range.$lte = to;
  }
  return Object.keys(range).length ? range : null;
}

function businessParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: BUSINESS_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const get = (t) => Number(parts.find((p) => p.type === t).value);
  return { year: get('year'), month: get('month'), day: get('day') };
}

/** First instant of the business month `monthsBack` months before `date`'s month. */
function businessMonthStart(monthsBack = 0, date = new Date()) {
  const { year, month } = businessParts(date);
  const index = year * 12 + (month - 1) - monthsBack;
  const y = Math.floor(index / 12);
  const m = (index % 12) + 1;
  return new Date(`${y}-${String(m).padStart(2, '0')}-01T00:00:00.000${BUSINESS_OFFSET}`);
}

/** "2612" for December 2026, in business timezone. */
function yymm(date = new Date()) {
  const { year, month } = businessParts(date);
  return `${String(year).slice(-2)}${String(month).padStart(2, '0')}`;
}

module.exports = { BUSINESS_TZ, parseDateRange, startOfBusinessDay, endOfBusinessDay, businessMonthStart, businessParts, yymm };
