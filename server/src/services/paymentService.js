const Payment = require('../models/Payment');
const Booking = require('../models/Booking');
const ApiError = require('../utils/ApiError');
const { toPaise, fromPaise } = require('../utils/money');
const { getPagination, buildPaginated } = require('../utils/pagination');
const { parseDateRange } = require('../utils/dates');
const { logActivity } = require('./activityService');

const METHOD_LABELS = { cash: 'Cash', upi: 'UPI', bank_transfer: 'Bank transfer' };

/**
 * Pure: compute net payment totals for a booking from its payment documents.
 * Refunds subtract, voided payments are ignored.
 */
function summarizePayments(payments, currentOwnerId) {
  let customer = 0;
  let ownerCurrent = 0;
  let ownerAll = 0;
  for (const p of payments) {
    if (p.isVoided) continue;
    const signed = (p.kind === 'refund' ? -1 : 1) * toPaise(p.amount);
    if (p.direction === 'received') customer += signed;
    else {
      ownerAll += signed;
      if (currentOwnerId && String(p.owner) === String(currentOwnerId)) ownerCurrent += signed;
    }
  }
  return {
    customerPaid: fromPaise(customer),
    ownerPaid: fromPaise(ownerCurrent),
    ownerPaidAll: fromPaise(ownerAll),
  };
}

async function recalcBookingPayments(bookingOrId) {
  const booking = bookingOrId instanceof Booking ? bookingOrId : await Booking.findById(bookingOrId);
  if (!booking) return null;
  const payments = await Payment.find({ booking: booking._id, isVoided: false }).lean();
  booking.paymentSummary = summarizePayments(payments, booking.owner);
  await booking.save();
  return booking;
}

/**
 * Pure: validate a new payment against a booking's current state.
 * Returns an error message string, or null when the payment is allowed.
 */
function validateNewPayment(booking, { direction, kind, amount }) {
  const amt = toPaise(amount);
  const summary = booking.paymentSummary || {};

  if (booking.status === 'cancelled' && kind !== 'refund') {
    return 'This booking is cancelled. Only refunds can be recorded.';
  }

  if (direction === 'received') {
    const paid = toPaise(summary.customerPaid);
    if (kind === 'refund') {
      if (amt > paid) return `Refund exceeds amount received from customer (₹${fromPaise(paid)})`;
    } else {
      const due = toPaise(booking.customerPrice) - paid;
      if (due <= 0) return 'Customer has already paid in full';
      if (amt > due) return `Amount exceeds customer outstanding of ₹${fromPaise(due)}`;
    }
  } else {
    if (!booking.owner) return 'Assign a vehicle before recording an owner payment';
    const paid = toPaise(summary.ownerPaid);
    if (kind === 'refund') {
      if (amt > paid) return `Refund exceeds amount paid to current owner (₹${fromPaise(paid)})`;
    } else {
      if (booking.ownerPrice == null) return 'Set the owner agreed price before paying the owner';
      const due = toPaise(booking.ownerPrice) - paid;
      if (due <= 0) return 'Owner has already been paid in full';
      if (amt > due) return `Amount exceeds owner outstanding of ₹${fromPaise(due)}`;
    }
  }
  return null;
}

async function createPayment(data, user) {
  const booking = await Booking.findById(data.booking);
  if (!booking) throw ApiError.notFound('Booking not found');

  const error = validateNewPayment(booking, data);
  if (error) throw ApiError.badRequest(error);

  const payment = await Payment.create({
    ...data,
    customer: data.direction === 'received' ? booking.customer : undefined,
    owner: data.direction === 'paid' ? booking.owner : undefined,
    paidAt: data.paidAt || new Date(),
    recordedBy: user?._id,
  });

  await recalcBookingPayments(booking);

  const verb = data.kind === 'refund' ? 'Refund' : 'Payment';
  const party = data.direction === 'received' ? 'from customer' : 'to owner';
  await logActivity({
    action: `payment.${data.direction}`,
    entityType: 'Booking',
    entityId: booking._id,
    message: `${verb} ₹${payment.amount} ${party} via ${METHOD_LABELS[payment.method]} for ${booking.bookingId}`,
    user,
  });

  return payment;
}

async function voidPayment(id, reason, user) {
  const payment = await Payment.findById(id);
  if (!payment) throw ApiError.notFound('Payment not found');
  if (payment.isVoided) throw ApiError.badRequest('Payment is already voided');

  payment.isVoided = true;
  payment.voidReason = reason;
  payment.voidedAt = new Date();
  payment.voidedBy = user?._id;
  await payment.save();

  const booking = await recalcBookingPayments(payment.booking);
  await logActivity({
    action: 'payment.voided',
    entityType: 'Booking',
    entityId: payment.booking,
    message: `Voided ₹${payment.amount} payment on ${booking?.bookingId || 'booking'}: ${reason}`,
    user,
  });
  return payment;
}

async function listPayments(query) {
  const { page, limit, skip } = getPagination(query);
  const filter = {};
  if (query.direction) filter.direction = query.direction;
  if (query.method) filter.method = query.method;
  if (query.booking) filter.booking = query.booking;
  if (query.owner) filter.owner = query.owner;
  if (query.customer) filter.customer = query.customer;
  if (query.voided !== 'true') filter.isVoided = false;
  const range = parseDateRange(query);
  if (range) filter.paidAt = range;

  const [items, total] = await Promise.all([
    Payment.find(filter)
      .sort({ paidAt: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('booking', 'bookingId status customerPrice ownerPrice')
      .populate('customer', 'name businessName')
      .populate('owner', 'name')
      .populate('recordedBy', 'name')
      .lean(),
    Payment.countDocuments(filter),
  ]);
  return buildPaginated(items, total, { page, limit });
}

/** Bookings with money still to collect (receivables) or still to pay (payables). */
async function outstanding(type, query = {}) {
  const { page, limit, skip } = getPagination({ ...query, limit: query.limit || 50 });
  const base = { status: { $ne: 'cancelled' } };
  const filter =
    type === 'payables'
      ? { ...base, owner: { $ne: null }, ownerPrice: { $ne: null }, $expr: { $gt: ['$ownerPrice', '$paymentSummary.ownerPaid'] } }
      : { ...base, $expr: { $gt: ['$customerPrice', '$paymentSummary.customerPaid'] } };

  const [items, total, totals] = await Promise.all([
    Booking.find(filter)
      .sort({ bookingDate: 1 })
      .skip(skip)
      .limit(limit)
      .populate('customer', 'name businessName phone')
      .populate('owner', 'name phone')
      .populate('vehicle', 'registrationNumber')
      .select('bookingId status bookingDate customerPrice ownerPrice paymentSummary customer owner vehicle pickup.city destination.city')
      .lean(),
    Booking.countDocuments(filter),
    Booking.aggregate([
      { $match: filter },
      {
        $group: {
          _id: null,
          amount:
            type === 'payables'
              ? { $sum: { $subtract: ['$ownerPrice', '$paymentSummary.ownerPaid'] } }
              : { $sum: { $subtract: ['$customerPrice', '$paymentSummary.customerPaid'] } },
        },
      },
    ]),
  ]);

  const rows = items.map((b) => ({
    ...b,
    outstanding:
      type === 'payables'
        ? fromPaise(toPaise(b.ownerPrice) - toPaise(b.paymentSummary?.ownerPaid))
        : fromPaise(toPaise(b.customerPrice) - toPaise(b.paymentSummary?.customerPaid)),
  }));

  return {
    ...buildPaginated(rows, total, { page, limit }),
    totalOutstanding: Math.round((totals[0]?.amount || 0) * 100) / 100,
  };
}

module.exports = {
  summarizePayments,
  validateNewPayment,
  recalcBookingPayments,
  createPayment,
  voidPayment,
  listPayments,
  outstanding,
  METHOD_LABELS,
};
