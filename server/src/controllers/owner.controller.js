const mongoose = require('mongoose');
const VehicleOwner = require('../models/VehicleOwner');
const Vehicle = require('../models/Vehicle');
const Assignment = require('../models/Assignment');
const Booking = require('../models/Booking');
const Payment = require('../models/Payment');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { getPagination, buildPaginated, searchRegex, parseSort } = require('../utils/pagination');
const { logActivity } = require('../services/activityService');
const { listPayments } = require('../services/paymentService');
const { round2 } = require('../services/statsService');

const list = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const filter = {};
  if (req.query.status === 'active') filter.isActive = true;
  if (req.query.status === 'inactive') filter.isActive = false;
  if (req.query.search) {
    const rx = searchRegex(req.query.search);
    filter.$or = [{ name: rx }, { phone: rx }, { 'address.city': rx }, { 'preferredRoutes.from': rx }, { 'preferredRoutes.to': rx }];
  }
  const sort = parseSort(req.query.sort, ['name', 'createdAt'], { createdAt: -1 });
  const [items, total] = await Promise.all([
    VehicleOwner.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    VehicleOwner.countDocuments(filter),
  ]);
  const counts = await Vehicle.aggregate([
    { $match: { owner: { $in: items.map((o) => o._id) } } },
    { $group: { _id: '$owner', vehicles: { $sum: 1 }, available: { $sum: { $cond: [{ $eq: ['$availability', 'available'] }, 1, 0] } } } },
  ]);
  const byId = new Map(counts.map((c) => [String(c._id), c]));
  const rows = items.map((o) => ({
    ...o,
    vehicleCount: byId.get(String(o._id))?.vehicles || 0,
    availableVehicles: byId.get(String(o._id))?.available || 0,
  }));
  res.json({ success: true, data: buildPaginated(rows, total, { page, limit }) });
});

const getOne = asyncHandler(async (req, res) => {
  const owner = await VehicleOwner.findById(req.params.id).lean();
  if (!owner) throw ApiError.notFound('Vehicle owner not found');
  const ownerId = new mongoose.Types.ObjectId(req.params.id);

  const [vehicles, trips, paidRows, payableRows] = await Promise.all([
    Vehicle.find({ owner: ownerId }).sort({ createdAt: -1 }).lean(),
    Assignment.countDocuments({ owner: ownerId, status: { $in: ['active', 'completed'] } }),
    Payment.aggregate([
      { $match: { owner: ownerId, direction: 'paid', isVoided: false } },
      { $group: { _id: null, net: { $sum: { $cond: [{ $eq: ['$kind', 'refund'] }, { $multiply: ['$amount', -1] }, '$amount'] } } } },
    ]),
    Booking.aggregate([
      { $match: { owner: ownerId, status: { $ne: 'cancelled' }, ownerPrice: { $ne: null } } },
      { $group: { _id: null, earned: { $sum: '$ownerPrice' }, due: { $sum: { $max: [0, { $subtract: ['$ownerPrice', '$paymentSummary.ownerPaid'] }] } } } },
    ]),
  ]);

  res.json({
    success: true,
    data: {
      owner,
      vehicles,
      stats: {
        trips,
        totalEarned: round2(payableRows[0]?.earned),
        totalPaid: round2(paidRows[0]?.net),
        outstanding: round2(payableRows[0]?.due),
      },
    },
  });
});

const create = asyncHandler(async (req, res) => {
  const owner = await VehicleOwner.create({ ...req.body, createdBy: req.user._id });
  await logActivity({ action: 'owner.created', entityType: 'VehicleOwner', entityId: owner._id, message: `Vehicle owner ${owner.name} added`, user: req.user });
  res.status(201).json({ success: true, data: owner });
});

const update = asyncHandler(async (req, res) => {
  const owner = await VehicleOwner.findById(req.params.id);
  if (!owner) throw ApiError.notFound('Vehicle owner not found');
  owner.set(req.body);
  await owner.save();
  await logActivity({ action: 'owner.updated', entityType: 'VehicleOwner', entityId: owner._id, message: `Vehicle owner ${owner.name} updated`, user: req.user });
  res.json({ success: true, data: owner });
});

const setStatus = asyncHandler(async (req, res) => {
  const owner = await VehicleOwner.findById(req.params.id);
  if (!owner) throw ApiError.notFound('Vehicle owner not found');
  if (!req.body.isActive) {
    const onTrip = await Vehicle.exists({ owner: owner._id, availability: 'on_trip' });
    if (onTrip) throw ApiError.badRequest('Owner has a vehicle on an active trip; finish or re-assign it first');
  }
  owner.isActive = req.body.isActive;
  await owner.save();
  await logActivity({ action: 'owner.status', entityType: 'VehicleOwner', entityId: owner._id, message: `Vehicle owner ${owner.name} ${owner.isActive ? 'reactivated' : 'deactivated'}`, user: req.user });
  res.json({ success: true, data: owner });
});

const remove = asyncHandler(async (req, res) => {
  const owner = await VehicleOwner.findById(req.params.id);
  if (!owner) throw ApiError.notFound('Vehicle owner not found');
  const [hasVehicles, hasHistory] = await Promise.all([
    Vehicle.exists({ owner: owner._id }),
    Assignment.exists({ owner: owner._id }),
  ]);
  if (hasVehicles || hasHistory) {
    const onTrip = await Vehicle.exists({ owner: owner._id, availability: 'on_trip' });
    if (onTrip) throw ApiError.badRequest('Owner has a vehicle on an active trip and cannot be removed');
    owner.isActive = false;
    await owner.save();
    return res.json({ success: true, data: { deleted: false, deactivated: true }, message: 'Owner has vehicles or trip history, so it was deactivated instead of deleted' });
  }
  await owner.deleteOne();
  await logActivity({ action: 'owner.deleted', entityType: 'VehicleOwner', entityId: owner._id, message: `Vehicle owner ${owner.name} deleted`, user: req.user });
  return res.json({ success: true, data: { deleted: true }, message: 'Owner deleted' });
});

const payments = asyncHandler(async (req, res) => {
  const exists = await VehicleOwner.exists({ _id: req.params.id });
  if (!exists) throw ApiError.notFound('Vehicle owner not found');
  const data = await listPayments({ ...req.query, owner: req.params.id, direction: 'paid' });
  res.json({ success: true, data });
});

const assignments = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const filter = { owner: req.params.id };
  const [items, total] = await Promise.all([
    Assignment.find(filter)
      .sort({ assignedAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('booking', 'bookingId status pickup.city destination.city bookingDate')
      .populate('vehicle', 'registrationNumber vehicleType')
      .lean(),
    Assignment.countDocuments(filter),
  ]);
  res.json({ success: true, data: buildPaginated(items, total, { page, limit }) });
});

module.exports = { list, getOne, create, update, setStatus, remove, payments, assignments };
