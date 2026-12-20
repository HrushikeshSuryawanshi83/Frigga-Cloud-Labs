const Booking = require('../models/Booking');
const Customer = require('../models/Customer');
const Vehicle = require('../models/Vehicle');
const Assignment = require('../models/Assignment');
const DeliveryProof = require('../models/DeliveryProof');
const Payment = require('../models/Payment');
const Counter = require('../models/Counter');
const ApiError = require('../utils/ApiError');
const { yymm } = require('../utils/dates');
const { toPaise } = require('../utils/money');
const { getPagination, buildPaginated, searchRegex, parseSort } = require('../utils/pagination');
const { parseDateRange } = require('../utils/dates');
const { canTransition, transitionError, EDITABLE_STATUSES, STATUS_LABELS } = require('./bookingRules');
const { requiredCapacity } = require('./matchingService');
const { recalcBookingPayments } = require('./paymentService');
const { logActivity } = require('./activityService');
const { isCloudinaryConfigured, uploadImageBuffer } = require('../config/cloudinary');

/** Human-friendly, unique, monthly-sequenced booking ID: TL2612-00042 */
async function generateBookingId(date = new Date()) {
  const period = yymm(date);
  const seq = await Counter.next(`booking-${period}`);
  return `TL${period}-${String(seq).padStart(5, '0')}`;
}

const DETAIL_POPULATE = [
  { path: 'customer', select: 'name businessName type phone email isActive' },
  { path: 'vehicle', select: 'registrationNumber vehicleType capacityKg currentLocation availability' },
  { path: 'owner', select: 'name phone upiId' },
  { path: 'deliveryProof' },
  { path: 'createdBy', select: 'name' },
  { path: 'statusHistory.by', select: 'name' },
];

async function getBookingOrThrow(id) {
  const booking = await Booking.findById(id);
  if (!booking) throw ApiError.notFound('Booking not found');
  return booking;
}

async function getBookingDetail(id) {
  const booking = await Booking.findById(id).populate(DETAIL_POPULATE);
  if (!booking) throw ApiError.notFound('Booking not found');
  const [assignments, payments] = await Promise.all([
    Assignment.find({ booking: booking._id })
      .sort({ assignedAt: -1 })
      .populate('vehicle', 'registrationNumber vehicleType capacityKg')
      .populate('owner', 'name phone')
      .populate('assignedBy', 'name')
      .lean(),
    Payment.find({ booking: booking._id })
      .sort({ paidAt: -1 })
      .populate('owner', 'name')
      .populate('recordedBy', 'name')
      .lean(),
  ]);
  return { booking: booking.toJSON(), assignments, payments };
}

async function listBookings(query) {
  const { page, limit, skip } = getPagination(query);
  const filter = {};

  if (query.status) {
    const statuses = String(query.status).split(',').map((s) => s.trim()).filter((s) => STATUS_LABELS[s]);
    if (statuses.length) filter.status = { $in: statuses };
  }
  if (query.customer) filter.customer = query.customer;
  if (query.owner) filter.owner = query.owner;
  if (query.vehicle) filter.vehicle = query.vehicle;
  const range = parseDateRange(query);
  if (range) filter.bookingDate = range;

  if (query.payment === 'receivable') {
    filter.status = filter.status || { $ne: 'cancelled' };
    filter.$expr = { $gt: ['$customerPrice', '$paymentSummary.customerPaid'] };
  } else if (query.payment === 'payable') {
    filter.status = filter.status || { $ne: 'cancelled' };
    filter.ownerPrice = { $ne: null };
    filter.$expr = { $gt: ['$ownerPrice', '$paymentSummary.ownerPaid'] };
  }

  if (query.search) {
    const rx = searchRegex(query.search);
    const customers = await Customer.find({ $or: [{ name: rx }, { businessName: rx }, { phone: rx }] })
      .select('_id')
      .limit(200)
      .lean();
    filter.$or = [
      { bookingId: rx },
      { 'pickup.city': rx },
      { 'destination.city': rx },
      { 'parcel.description': rx },
      { customer: { $in: customers.map((c) => c._id) } },
    ];
  }

  const sort = parseSort(query.sort, ['bookingDate', 'createdAt', 'customerPrice', 'expectedProfit', 'status'], {
    bookingDate: -1,
    createdAt: -1,
  });

  const [items, total] = await Promise.all([
    Booking.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate('customer', 'name businessName phone')
      .populate('vehicle', 'registrationNumber vehicleType')
      .populate('owner', 'name')
      .lean(),
    Booking.countDocuments(filter),
  ]);
  return buildPaginated(items, total, { page, limit });
}

async function createBooking(data, user) {
  const customer = await Customer.findById(data.customer);
  if (!customer) throw ApiError.badRequest('Customer not found');
  if (!customer.isActive) throw ApiError.badRequest('Customer is inactive. Reactivate them first.');

  const bookingDate = data.bookingDate || new Date();
  const booking = new Booking({
    ...data,
    bookingDate,
    bookingId: await generateBookingId(bookingDate),
    status: 'pending',
    statusHistory: [{ status: 'pending', at: new Date(), note: 'Booking created', by: user?._id }],
    createdBy: user?._id,
  });
  await booking.save();

  await logActivity({
    action: 'booking.created',
    entityType: 'Booking',
    entityId: booking._id,
    message: `Booking ${booking.bookingId} created: ${booking.pickup.city} → ${booking.destination.city}`,
    user,
  });
  return booking;
}

async function updateBooking(id, data, user) {
  const booking = await getBookingOrThrow(id);

  if (!EDITABLE_STATUSES.includes(booking.status)) {
    // Closed or in-progress bookings: only notes and expected delivery date can change
    const allowed = ['notes', 'expectedDeliveryDate'];
    const blocked = Object.keys(data).filter((k) => !allowed.includes(k));
    if (blocked.length) {
      throw ApiError.badRequest(
        `Booking is ${STATUS_LABELS[booking.status]}; only notes and expected delivery date can be edited`
      );
    }
  }

  if (data.customer && String(data.customer) !== String(booking.customer)) {
    if (booking.status !== 'pending') throw ApiError.badRequest('Customer can only be changed while booking is pending');
    if (toPaise(booking.paymentSummary.customerPaid) > 0) throw ApiError.badRequest('Customer has payments; cannot change customer');
    const customer = await Customer.findById(data.customer);
    if (!customer || !customer.isActive) throw ApiError.badRequest('Customer not found or inactive');
  }

  if (data.customerPrice !== undefined && toPaise(data.customerPrice) < toPaise(booking.paymentSummary.customerPaid)) {
    throw ApiError.badRequest('Customer price cannot be less than the amount already received');
  }

  if (data.ownerPrice !== undefined) {
    if (data.ownerPrice !== null && toPaise(data.ownerPrice) < toPaise(booking.paymentSummary.ownerPaid)) {
      throw ApiError.badRequest('Owner price cannot be less than the amount already paid to the owner');
    }
    if (booking.currentAssignment) {
      if (data.ownerPrice === null) throw ApiError.badRequest('Owner price is required while a vehicle is assigned');
      // Keep the assignment's agreed cost in sync with the booking
      await Assignment.updateOne({ _id: booking.currentAssignment }, { agreedCost: data.ownerPrice });
    }
  }

  const weightAfter = data.parcel?.weightKg ?? booking.parcel.weightKg;
  if (booking.vehicle && data.parcel) {
    const vehicle = await Vehicle.findById(booking.vehicle).select('capacityKg');
    if (vehicle && weightAfter > vehicle.capacityKg) {
      throw ApiError.badRequest(`Assigned vehicle capacity (${vehicle.capacityKg} kg) is less than the new weight`);
    }
  }

  const effectiveBookingDate = data.bookingDate || booking.bookingDate;
  const effectiveEta = data.expectedDeliveryDate !== undefined ? data.expectedDeliveryDate : booking.expectedDeliveryDate;
  if (effectiveEta && effectiveBookingDate) {
    const startOfBookingDay = new Date(effectiveBookingDate);
    startOfBookingDay.setHours(0, 0, 0, 0);
    if (new Date(effectiveEta) < startOfBookingDay) {
      throw ApiError.badRequest('Expected delivery date cannot be before the booking date');
    }
  }

  const current = booking.toObject();
  for (const [key, value] of Object.entries(data)) {
    if (['parcel', 'pickup', 'destination', 'vehicleRequirement'].includes(key)) {
      booking.set(key, { ...(current[key] || {}), ...value });
    } else {
      booking.set(key, value);
    }
  }
  await booking.save();

  await logActivity({
    action: 'booking.updated',
    entityType: 'Booking',
    entityId: booking._id,
    message: `Booking ${booking.bookingId} updated`,
    user,
  });
  return booking;
}

async function updateStatus(id, { status, note }, user) {
  const booking = await getBookingOrThrow(id);
  if (!canTransition(booking.status, status)) throw ApiError.badRequest(transitionError(booking.status, status));

  booking.status = status;
  booking.statusHistory.push({ status, at: new Date(), note, by: user?._id });
  await booking.save();

  await logActivity({
    action: `booking.${status}`,
    entityType: 'Booking',
    entityId: booking._id,
    message: `Booking ${booking.bookingId} marked ${STATUS_LABELS[status]}`,
    user,
  });
  return booking;
}

async function releaseVehicle(vehicleId, bookingId, extra = {}) {
  if (!vehicleId) return;
  // Only release the vehicle if it is still tied to THIS booking
  await Vehicle.updateOne(
    { _id: vehicleId, currentBooking: bookingId },
    { $set: { availability: 'available', currentBooking: null, ...extra } }
  );
}

async function cancelBooking(id, { reason }, user) {
  const booking = await getBookingOrThrow(id);
  if (!canTransition(booking.status, 'cancelled')) {
    throw ApiError.badRequest(
      `${transitionError(booking.status, 'cancelled')}. Bookings can only be cancelled before pickup.`
    );
  }

  if (booking.currentAssignment) {
    await Assignment.updateOne(
      { _id: booking.currentAssignment, status: 'active' },
      { status: 'cancelled', endedAt: new Date(), endReason: `Booking cancelled: ${reason}` }
    );
    await releaseVehicle(booking.vehicle, booking._id);
  }

  booking.status = 'cancelled';
  booking.cancellation = { reason, at: new Date(), by: user?._id };
  booking.statusHistory.push({ status: 'cancelled', at: new Date(), note: reason, by: user?._id });
  await booking.save();

  await logActivity({
    action: 'booking.cancelled',
    entityType: 'Booking',
    entityId: booking._id,
    message: `Booking ${booking.bookingId} cancelled: ${reason}`,
    user,
  });
  return booking;
}

/**
 * Assign (or re-assign) a vehicle. Concurrency-safe: the vehicle is claimed
 * with an atomic conditional update, so two admins cannot book the same
 * vehicle at the same time.
 */
async function assignVehicle(id, { vehicleId, agreedCost, notes, reason }, user) {
  const booking = await getBookingOrThrow(id);
  if (!['pending', 'assigned'].includes(booking.status)) {
    throw ApiError.badRequest(`Cannot assign a vehicle to a ${STATUS_LABELS[booking.status]} booking`);
  }
  if (toPaise(agreedCost) < toPaise(booking.paymentSummary.ownerPaid)) {
    throw ApiError.badRequest('Agreed cost cannot be less than the amount already paid to the owner');
  }

  const vehicle = await Vehicle.findById(vehicleId).populate('owner', 'name isActive');
  if (!vehicle) throw ApiError.notFound('Vehicle not found');
  if (!vehicle.owner || vehicle.owner.isActive === false) throw ApiError.badRequest('Vehicle owner is inactive');

  const need = requiredCapacity(booking);
  if (need > 0 && vehicle.capacityKg < need) {
    throw ApiError.badRequest(`Vehicle capacity (${vehicle.capacityKg} kg) is below the required ${need} kg`);
  }

  // Same vehicle again: just update the negotiated cost
  if (booking.status === 'assigned' && String(booking.vehicle) === String(vehicle._id)) {
    await Assignment.updateOne({ _id: booking.currentAssignment }, { agreedCost, ...(notes ? { notes } : {}) });
    booking.ownerPrice = agreedCost;
    await booking.save();
    await logActivity({
      action: 'assignment.updated',
      entityType: 'Booking',
      entityId: booking._id,
      message: `Agreed cost for ${booking.bookingId} updated to ₹${agreedCost}`,
      user,
    });
    return booking;
  }

  const isReassign = booking.status === 'assigned' && booking.currentAssignment;
  if (isReassign && !reason) throw ApiError.badRequest('A reason is required to re-assign a vehicle');

  const claimed = await Vehicle.findOneAndUpdate(
    { _id: vehicle._id, availability: 'available' },
    { $set: { availability: 'on_trip', currentBooking: booking._id } },
    { returnDocument: 'after' }
  );
  if (!claimed) throw ApiError.conflict(`Vehicle ${vehicle.registrationNumber} is not available`);

  let assignment;
  try {
    assignment = await Assignment.create({
      booking: booking._id,
      vehicle: vehicle._id,
      owner: vehicle.owner._id,
      agreedCost,
      notes,
      assignedBy: user?._id,
    });
  } catch (err) {
    await releaseVehicle(vehicle._id, booking._id); // roll back the claim
    throw err;
  }

  const previousVehicle = booking.vehicle;
  if (isReassign) {
    await Assignment.updateOne(
      { _id: booking.currentAssignment },
      { status: 'replaced', endedAt: new Date(), endReason: reason }
    );
    await releaseVehicle(previousVehicle, booking._id);
  }

  booking.status = 'assigned';
  booking.vehicle = vehicle._id;
  booking.owner = vehicle.owner._id;
  booking.currentAssignment = assignment._id;
  booking.ownerPrice = agreedCost;
  booking.statusHistory.push({
    status: 'assigned',
    at: new Date(),
    note: isReassign ? `Re-assigned to ${vehicle.registrationNumber}: ${reason}` : `Assigned to ${vehicle.registrationNumber}`,
    by: user?._id,
  });
  await booking.save();
  if (isReassign) await recalcBookingPayments(booking); // owner changed → recompute current-owner totals

  await logActivity({
    action: isReassign ? 'assignment.reassigned' : 'assignment.created',
    entityType: 'Booking',
    entityId: booking._id,
    message: `${booking.bookingId} ${isReassign ? 're-assigned' : 'assigned'} to ${vehicle.registrationNumber} (${vehicle.owner.name}) for ₹${agreedCost}`,
    user,
  });
  return booking;
}

async function deliverBooking(id, { recipientName, deliveredAt, notes }, file, user) {
  const booking = await getBookingOrThrow(id);
  if (!canTransition(booking.status, 'delivered')) throw ApiError.badRequest(transitionError(booking.status, 'delivered'));

  const when = deliveredAt || new Date();
  if (when > new Date(Date.now() + 5 * 60 * 1000)) throw ApiError.badRequest('Delivery date cannot be in the future');

  let photo;
  let warning;
  if (file) {
    if (isCloudinaryConfigured) {
      try {
        photo = await uploadImageBuffer(file.buffer, { publicId: booking.bookingId });
      } catch (err) {
        warning = `Delivery saved, but photo upload failed: ${err.message}`;
      }
    } else {
      warning = 'Delivery saved without photo: Cloudinary is not configured on the server';
    }
  }

  const proof = await DeliveryProof.create({
    booking: booking._id,
    recipientName,
    deliveredAt: when,
    notes,
    photo,
    recordedBy: user?._id,
  });

  booking.status = 'delivered';
  booking.deliveredAt = when;
  booking.deliveryProof = proof._id;
  booking.statusHistory.push({ status: 'delivered', at: when, note: `Received by ${recipientName}`, by: user?._id });
  await booking.save();

  if (booking.currentAssignment) {
    await Assignment.updateOne({ _id: booking.currentAssignment }, { status: 'completed', endedAt: when });
  }
  await releaseVehicle(booking.vehicle, booking._id, { currentLocation: booking.destination.city });

  await logActivity({
    action: 'booking.delivered',
    entityType: 'Booking',
    entityId: booking._id,
    message: `Booking ${booking.bookingId} delivered to ${recipientName}`,
    user,
  });
  return { booking, proof, warning };
}

/** Public tracking view: no customer identity, contacts or financials. */
async function getPublicTracking(bookingId) {
  const booking = await Booking.findOne({ bookingId: String(bookingId).trim().toUpperCase() })
    .populate('vehicle', 'vehicleType')
    .lean();
  if (!booking) throw ApiError.notFound('No shipment found with this booking ID');

  return {
    bookingId: booking.bookingId,
    status: booking.status,
    statusLabel: STATUS_LABELS[booking.status],
    from: booking.pickup.city,
    to: booking.destination.city,
    parcelCount: booking.parcel.count,
    bookingDate: booking.bookingDate,
    expectedDeliveryDate: booking.expectedDeliveryDate || null,
    deliveredAt: booking.deliveredAt || null,
    vehicleType: booking.vehicle?.vehicleType || null,
    timeline: (booking.statusHistory || []).map((e) => ({ status: e.status, label: STATUS_LABELS[e.status], at: e.at })),
  };
}

module.exports = {
  generateBookingId,
  getBookingDetail,
  listBookings,
  createBooking,
  updateBooking,
  updateStatus,
  cancelBooking,
  assignVehicle,
  deliverBooking,
  getPublicTracking,
};
