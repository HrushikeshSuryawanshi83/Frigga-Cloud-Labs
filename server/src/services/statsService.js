/**
 * Financial definitions used everywhere (dashboard, reports):
 *   Revenue          = customer agreed price of non-cancelled bookings
 *   Expenses         = owner agreed price of non-cancelled bookings
 *   Expected profit  = revenue - expenses (only bookings whose owner price is known)
 *   Received         = net cash received from customers (refunds subtracted)
 *   Paid out         = net cash paid to vehicle owners (incl. replaced owners)
 *   Realized profit  = received - paid out
 * Cancelled bookings are always excluded from business revenue and profit.
 */
const Booking = require('../models/Booking');
const Payment = require('../models/Payment');
const { BUSINESS_TZ } = require('../utils/dates');

const round2 = (n) => Math.round((n || 0) * 100) / 100;

/** Aggregate financial totals for non-cancelled bookings matching `match`. */
async function bookingFinancials(match = {}) {
  const [row] = await Booking.aggregate([
    { $match: { ...match, status: { $ne: 'cancelled' } } },
    {
      $group: {
        _id: null,
        revenue: { $sum: '$customerPrice' },
        expenses: { $sum: { $ifNull: ['$ownerPrice', 0] } },
        expectedProfit: { $sum: { $ifNull: ['$expectedProfit', 0] } },
        deliveredRevenue: { $sum: { $cond: [{ $eq: ['$status', 'delivered'] }, '$customerPrice', 0] } },
        received: { $sum: '$paymentSummary.customerPaid' },
        paidOut: { $sum: '$paymentSummary.ownerPaidAll' },
        receivables: {
          $sum: { $max: [0, { $subtract: ['$customerPrice', '$paymentSummary.customerPaid'] }] },
        },
        payables: {
          $sum: {
            $cond: [
              { $eq: ['$ownerPrice', null] },
              0,
              { $max: [0, { $subtract: ['$ownerPrice', '$paymentSummary.ownerPaid'] }] },
            ],
          },
        },
      },
    },
  ]);
  const r = row || {};
  return {
    revenue: round2(r.revenue),
    expenses: round2(r.expenses),
    expectedProfit: round2(r.expectedProfit),
    deliveredRevenue: round2(r.deliveredRevenue),
    received: round2(r.received),
    paidOut: round2(r.paidOut),
    realizedProfit: round2((r.received || 0) - (r.paidOut || 0)),
    receivables: round2(r.receivables),
    payables: round2(r.payables),
  };
}

async function statusCounts(match = {}) {
  const rows = await Booking.aggregate([{ $match: match }, { $group: { _id: '$status', count: { $sum: 1 } } }]);
  const counts = { pending: 0, assigned: 0, picked_up: 0, in_transit: 0, delivered: 0, cancelled: 0 };
  for (const r of rows) counts[r._id] = r.count;
  counts.total = Object.values(counts).reduce((a, b) => a + b, 0);
  counts.active = counts.assigned + counts.picked_up + counts.in_transit;
  return counts;
}

const PERIOD_FORMATS = { day: '%Y-%m-%d', month: '%Y-%m' };

/** Per-period booking stats keyed by "YYYY-MM" or "YYYY-MM-DD" (business timezone). */
async function bookingSeries(groupBy, range) {
  const format = PERIOD_FORMATS[groupBy];
  const rows = await Booking.aggregate([
    { $match: range ? { bookingDate: range } : {} },
    {
      $group: {
        _id: { $dateToString: { format, date: '$bookingDate', timezone: BUSINESS_TZ } },
        bookings: { $sum: 1 },
        delivered: { $sum: { $cond: [{ $eq: ['$status', 'delivered'] }, 1, 0] } },
        cancelled: { $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] } },
        revenue: { $sum: { $cond: [{ $ne: ['$status', 'cancelled'] }, '$customerPrice', 0] } },
        expenses: {
          $sum: { $cond: [{ $ne: ['$status', 'cancelled'] }, { $ifNull: ['$ownerPrice', 0] }, 0] },
        },
        expectedProfit: {
          $sum: { $cond: [{ $ne: ['$status', 'cancelled'] }, { $ifNull: ['$expectedProfit', 0] }, 0] },
        },
      },
    },
  ]);
  return new Map(rows.map((r) => [r._id, r]));
}

/** Per-period cash flow (by payment date), excluding payments on cancelled bookings. */
async function cashSeries(groupBy, range) {
  const format = PERIOD_FORMATS[groupBy];
  const rows = await Payment.aggregate([
    { $match: { isVoided: false, ...(range ? { paidAt: range } : {}) } },
    { $lookup: { from: 'bookings', localField: 'booking', foreignField: '_id', as: 'b', pipeline: [{ $project: { status: 1 } }] } },
    { $match: { 'b.status': { $ne: 'cancelled' } } },
    {
      $project: {
        period: { $dateToString: { format, date: '$paidAt', timezone: BUSINESS_TZ } },
        direction: 1,
        signed: { $cond: [{ $eq: ['$kind', 'refund'] }, { $multiply: ['$amount', -1] }, '$amount'] },
      },
    },
    {
      $group: {
        _id: '$period',
        received: { $sum: { $cond: [{ $eq: ['$direction', 'received'] }, '$signed', 0] } },
        paidOut: { $sum: { $cond: [{ $eq: ['$direction', 'paid'] }, '$signed', 0] } },
      },
    },
  ]);
  return new Map(rows.map((r) => [r._id, r]));
}

function periodKey(date, groupBy) {
  const iso = new Intl.DateTimeFormat('en-CA', {
    timeZone: BUSINESS_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date); // YYYY-MM-DD
  return groupBy === 'month' ? iso.slice(0, 7) : iso;
}

/** Ordered list of period keys between two dates (inclusive). */
function periodKeys(from, to, groupBy) {
  const keys = [];
  const seen = new Set();
  const cursor = new Date(from);
  const step = 24 * 60 * 60 * 1000;
  let guard = 0;
  while (cursor <= to && guard < 4000) {
    const key = periodKey(cursor, groupBy);
    if (!seen.has(key)) {
      seen.add(key);
      keys.push(key);
    }
    cursor.setTime(cursor.getTime() + step);
    guard += 1;
  }
  const last = periodKey(to, groupBy);
  if (!seen.has(last)) keys.push(last);
  return keys;
}

/** Combined, gap-filled time series for charts and reports. */
async function timeSeries(groupBy, from, to) {
  const range = { $gte: from, $lte: to };
  const [bookings, cash] = await Promise.all([bookingSeries(groupBy, range), cashSeries(groupBy, range)]);
  return periodKeys(from, to, groupBy).map((period) => {
    const b = bookings.get(period) || {};
    const c = cash.get(period) || {};
    return {
      period,
      bookings: b.bookings || 0,
      delivered: b.delivered || 0,
      cancelled: b.cancelled || 0,
      revenue: round2(b.revenue),
      expenses: round2(b.expenses),
      expectedProfit: round2(b.expectedProfit),
      received: round2(c.received),
      paidOut: round2(c.paidOut),
      realizedProfit: round2((c.received || 0) - (c.paidOut || 0)),
    };
  });
}

module.exports = { bookingFinancials, statusCounts, timeSeries, periodKeys, periodKey, round2 };
