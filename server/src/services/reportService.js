const Booking = require('../models/Booking');
const Payment = require('../models/Payment');
const ApiError = require('../utils/ApiError');
const { toCSV } = require('../utils/csv');
const { bookingFinancials, statusCounts, timeSeries, round2 } = require('./statsService');
const { outstanding, METHOD_LABELS } = require('./paymentService');
const { STATUS_LABELS } = require('./bookingRules');
const { startOfBusinessDay, endOfBusinessDay, businessMonthStart } = require('../utils/dates');

const DAY = 24 * 60 * 60 * 1000;

/** Resolve report range; defaults: daily = last 30 days, monthly = last 12 months. */
function resolveRange({ from, to, groupBy = 'day' }) {
  const end = to ? endOfBusinessDay(to) : new Date();
  let start;
  if (from) start = startOfBusinessDay(from);
  else if (groupBy === 'month') start = businessMonthStart(11, end);
  else start = new Date(end.getTime() - 29 * DAY);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) throw ApiError.badRequest('Invalid date range');
  if (start > end) throw ApiError.badRequest('"from" must be before "to"');
  const maxDays = groupBy === 'month' ? 3660 : 366;
  if ((end - start) / DAY > maxDays) {
    throw ApiError.badRequest(groupBy === 'month' ? 'Range cannot exceed 10 years' : 'Daily reports are limited to 366 days; use monthly');
  }
  return { start, end };
}

async function summary(query) {
  const groupBy = query.groupBy === 'month' ? 'month' : 'day';
  const { start, end } = resolveRange({ ...query, groupBy });
  const match = { bookingDate: { $gte: start, $lte: end } };

  const [rows, totals, counts, receivables, payables] = await Promise.all([
    timeSeries(groupBy, start, end),
    bookingFinancials(match),
    statusCounts(match),
    outstanding('receivables', { limit: 1 }),
    outstanding('payables', { limit: 1 }),
  ]);

  const cash = rows.reduce(
    (acc, r) => ({ received: acc.received + r.received, paidOut: acc.paidOut + r.paidOut }),
    { received: 0, paidOut: 0 }
  );

  return {
    groupBy,
    from: start,
    to: end,
    rows,
    totals: {
      ...totals,
      cashReceived: round2(cash.received),
      cashPaidOut: round2(cash.paidOut),
      cashRealizedProfit: round2(cash.received - cash.paidOut),
    },
    counts,
    outstanding: {
      receivables: receivables.totalOutstanding,
      receivableBookings: receivables.pagination.total,
      payables: payables.totalOutstanding,
      payableBookings: payables.pagination.total,
    },
  };
}

const fmtDate = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');
const customerName = (c) => (c ? c.businessName || c.name : '');

async function exportCSV(type, query) {
  const groupBy = query.groupBy === 'month' ? 'month' : 'day';

  if (type === 'summary') {
    const data = await summary(query);
    return {
      filename: `tempolink-${groupBy}-summary-${fmtDate(data.from)}-to-${fmtDate(data.to)}.csv`,
      csv: toCSV(data.rows, [
        { key: 'period', label: groupBy === 'month' ? 'Month' : 'Date' },
        { key: 'bookings', label: 'Bookings' },
        { key: 'delivered', label: 'Delivered' },
        { key: 'cancelled', label: 'Cancelled' },
        { key: 'revenue', label: 'Revenue (INR)' },
        { key: 'expenses', label: 'Transport Expenses (INR)' },
        { key: 'expectedProfit', label: 'Expected Profit (INR)' },
        { key: 'received', label: 'Cash Received (INR)' },
        { key: 'paidOut', label: 'Cash Paid Out (INR)' },
        { key: 'realizedProfit', label: 'Realized Profit (INR)' },
      ]),
    };
  }

  if (type === 'bookings') {
    const { start, end } = resolveRange({ ...query, groupBy });
    const rows = await Booking.find({ bookingDate: { $gte: start, $lte: end } })
      .sort({ bookingDate: 1 })
      .populate('customer', 'name businessName phone')
      .populate('owner', 'name')
      .populate('vehicle', 'registrationNumber')
      .limit(20000)
      .lean();
    return {
      filename: `tempolink-bookings-${fmtDate(start)}-to-${fmtDate(end)}.csv`,
      csv: toCSV(rows, [
        { key: 'bookingId', label: 'Booking ID' },
        { key: (r) => fmtDate(r.bookingDate), label: 'Booking Date' },
        { key: (r) => STATUS_LABELS[r.status], label: 'Status' },
        { key: (r) => customerName(r.customer), label: 'Customer' },
        { key: (r) => r.pickup?.city, label: 'From' },
        { key: (r) => r.destination?.city, label: 'To' },
        { key: (r) => r.parcel?.count, label: 'Parcels' },
        { key: (r) => r.parcel?.weightKg, label: 'Weight (kg)' },
        { key: (r) => r.vehicle?.registrationNumber, label: 'Vehicle' },
        { key: (r) => r.owner?.name, label: 'Owner' },
        { key: 'customerPrice', label: 'Customer Price (INR)' },
        { key: 'ownerPrice', label: 'Owner Price (INR)' },
        { key: 'expectedProfit', label: 'Expected Profit (INR)' },
        { key: (r) => r.paymentSummary?.customerPaid, label: 'Received (INR)' },
        { key: (r) => r.paymentSummary?.ownerPaidAll, label: 'Paid to Owners (INR)' },
        { key: (r) => fmtDate(r.deliveredAt), label: 'Delivered On' },
      ]),
    };
  }

  if (type === 'payments') {
    const { start, end } = resolveRange({ ...query, groupBy });
    const rows = await Payment.find({ paidAt: { $gte: start, $lte: end } })
      .sort({ paidAt: 1 })
      .populate('booking', 'bookingId')
      .populate('customer', 'name businessName')
      .populate('owner', 'name')
      .limit(50000)
      .lean();
    return {
      filename: `tempolink-payments-${fmtDate(start)}-to-${fmtDate(end)}.csv`,
      csv: toCSV(rows, [
        { key: (r) => fmtDate(r.paidAt), label: 'Date' },
        { key: (r) => r.booking?.bookingId, label: 'Booking ID' },
        { key: (r) => (r.direction === 'received' ? 'Received from customer' : 'Paid to owner'), label: 'Direction' },
        { key: (r) => (r.kind === 'refund' ? 'Refund' : 'Payment'), label: 'Type' },
        { key: (r) => (r.direction === 'received' ? customerName(r.customer) : r.owner?.name), label: 'Party' },
        { key: 'amount', label: 'Amount (INR)' },
        { key: (r) => METHOD_LABELS[r.method], label: 'Method' },
        { key: 'reference', label: 'Reference' },
        { key: (r) => (r.isVoided ? `VOID: ${r.voidReason || ''}` : ''), label: 'Voided' },
      ]),
    };
  }

  if (type === 'receivables' || type === 'payables') {
    const data = await outstanding(type, { limit: 100, page: 1 });
    let items = data.items;
    // fetch remaining pages if needed (cap 5000 rows)
    for (let page = 2; page <= Math.min(data.pagination.pages, 50); page += 1) {
      const next = await outstanding(type, { limit: 100, page });
      items = items.concat(next.items);
    }
    const isRec = type === 'receivables';
    return {
      filename: `tempolink-${type}-${fmtDate(new Date())}.csv`,
      csv: toCSV(items, [
        { key: 'bookingId', label: 'Booking ID' },
        { key: (r) => fmtDate(r.bookingDate), label: 'Booking Date' },
        { key: (r) => STATUS_LABELS[r.status], label: 'Status' },
        { key: (r) => (isRec ? customerName(r.customer) : r.owner?.name), label: isRec ? 'Customer' : 'Owner' },
        { key: (r) => (isRec ? r.customer?.phone : r.owner?.phone), label: 'Phone' },
        { key: (r) => (isRec ? r.customerPrice : r.ownerPrice), label: 'Agreed (INR)' },
        { key: (r) => (isRec ? r.paymentSummary?.customerPaid : r.paymentSummary?.ownerPaid), label: 'Settled (INR)' },
        { key: 'outstanding', label: 'Outstanding (INR)' },
      ]),
    };
  }

  throw ApiError.badRequest('Unknown export type. Use summary, bookings, payments, receivables or payables.');
}

module.exports = { summary, exportCSV, resolveRange };
