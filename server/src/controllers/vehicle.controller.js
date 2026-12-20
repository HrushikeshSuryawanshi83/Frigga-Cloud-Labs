const Vehicle = require('../models/Vehicle');
const VehicleOwner = require('../models/VehicleOwner');
const Assignment = require('../models/Assignment');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { getPagination, buildPaginated, searchRegex, parseSort } = require('../utils/pagination');
const { logActivity } = require('../services/activityService');

const list = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const filter = {};
  if (req.query.owner) filter.owner = req.query.owner;
  if (req.query.vehicleType) filter.vehicleType = req.query.vehicleType;
  if (req.query.availability) filter.availability = req.query.availability;
  if (req.query.minCapacity) filter.capacityKg = { $gte: Number(req.query.minCapacity) || 0 };
  if (req.query.search) {
    const rx = searchRegex(req.query.search);
    const owners = await VehicleOwner.find({ name: rx }).select('_id').limit(100).lean();
    filter.$or = [
      { registrationNumber: searchRegex(String(req.query.search).replace(/[\s-]/g, '')) },
      { currentLocation: rx },
      { model: rx },
      { 'preferredRoutes.from': rx },
      { 'preferredRoutes.to': rx },
      { owner: { $in: owners.map((o) => o._id) } },
    ];
  }
  const sort = parseSort(req.query.sort, ['registrationNumber', 'capacityKg', 'createdAt'], { createdAt: -1 });
  const [items, total] = await Promise.all([
    Vehicle.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate('owner', 'name phone isActive')
      .populate('currentBooking', 'bookingId status')
      .lean(),
    Vehicle.countDocuments(filter),
  ]);
  res.json({ success: true, data: buildPaginated(items, total, { page, limit }) });
});

const getOne = asyncHandler(async (req, res) => {
  const vehicle = await Vehicle.findById(req.params.id)
    .populate('owner', 'name phone isActive upiId')
    .populate('currentBooking', 'bookingId status pickup.city destination.city')
    .lean();
  if (!vehicle) throw ApiError.notFound('Vehicle not found');
  const trips = await Assignment.countDocuments({ vehicle: vehicle._id, status: 'completed' });
  res.json({ success: true, data: { vehicle, stats: { completedTrips: trips } } });
});

async function assertOwnerUsable(ownerId) {
  const owner = await VehicleOwner.findById(ownerId);
  if (!owner) throw ApiError.badRequest('Vehicle owner not found');
  if (!owner.isActive) throw ApiError.badRequest('Vehicle owner is inactive');
  return owner;
}

const create = asyncHandler(async (req, res) => {
  const owner = await assertOwnerUsable(req.body.owner);
  const vehicle = await Vehicle.create({ ...req.body, createdBy: req.user._id });
  await logActivity({ action: 'vehicle.created', entityType: 'Vehicle', entityId: vehicle._id, message: `Vehicle ${vehicle.registrationNumber} added for ${owner.name}`, user: req.user });
  res.status(201).json({ success: true, data: vehicle });
});

const update = asyncHandler(async (req, res) => {
  const vehicle = await Vehicle.findById(req.params.id);
  if (!vehicle) throw ApiError.notFound('Vehicle not found');
  if (req.body.owner && String(req.body.owner) !== String(vehicle.owner)) {
    if (vehicle.availability === 'on_trip') throw ApiError.badRequest('Cannot change owner while the vehicle is on a trip');
    await assertOwnerUsable(req.body.owner);
  }
  if (req.body.capacityKg && vehicle.currentBooking) {
    const Booking = require('../models/Booking');
    const booking = await Booking.findById(vehicle.currentBooking).select('parcel.weightKg');
    if (booking && req.body.capacityKg < booking.parcel.weightKg) {
      throw ApiError.badRequest('Capacity cannot be lower than the weight of its current booking');
    }
  }
  vehicle.set(req.body);
  await vehicle.save();
  await logActivity({ action: 'vehicle.updated', entityType: 'Vehicle', entityId: vehicle._id, message: `Vehicle ${vehicle.registrationNumber} updated`, user: req.user });
  res.json({ success: true, data: vehicle });
});

const setAvailability = asyncHandler(async (req, res) => {
  const vehicle = await Vehicle.findById(req.params.id);
  if (!vehicle) throw ApiError.notFound('Vehicle not found');
  if (vehicle.availability === 'on_trip') {
    throw ApiError.badRequest('Vehicle is on a trip. Deliver, cancel or re-assign the booking to free it.');
  }
  vehicle.availability = req.body.availability;
  if (req.body.currentLocation) vehicle.currentLocation = req.body.currentLocation;
  await vehicle.save();
  await logActivity({ action: 'vehicle.availability', entityType: 'Vehicle', entityId: vehicle._id, message: `Vehicle ${vehicle.registrationNumber} set to ${vehicle.availability}`, user: req.user });
  res.json({ success: true, data: vehicle });
});

const remove = asyncHandler(async (req, res) => {
  const vehicle = await Vehicle.findById(req.params.id);
  if (!vehicle) throw ApiError.notFound('Vehicle not found');
  if (vehicle.availability === 'on_trip') throw ApiError.badRequest('Vehicle is on a trip and cannot be removed');
  const hasHistory = await Assignment.exists({ vehicle: vehicle._id });
  if (hasHistory) {
    vehicle.availability = 'inactive';
    await vehicle.save();
    return res.json({ success: true, data: { deleted: false, deactivated: true }, message: 'Vehicle has trip history, so it was marked inactive instead of deleted' });
  }
  await vehicle.deleteOne();
  await logActivity({ action: 'vehicle.deleted', entityType: 'Vehicle', entityId: vehicle._id, message: `Vehicle ${vehicle.registrationNumber} deleted`, user: req.user });
  return res.json({ success: true, data: { deleted: true }, message: 'Vehicle deleted' });
});

const history = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const filter = { vehicle: req.params.id };
  const [items, total] = await Promise.all([
    Assignment.find(filter)
      .sort({ assignedAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('booking', 'bookingId status pickup.city destination.city bookingDate deliveredAt')
      .populate('owner', 'name')
      .lean(),
    Assignment.countDocuments(filter),
  ]);
  res.json({ success: true, data: buildPaginated(items, total, { page, limit }) });
});

module.exports = { list, getOne, create, update, setAvailability, remove, history };
