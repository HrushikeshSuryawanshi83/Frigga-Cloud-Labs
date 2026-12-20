const mongoose = require('mongoose');
const Customer = require('../models/Customer');
const Booking = require('../models/Booking');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { getPagination, buildPaginated, searchRegex, parseSort } = require('../utils/pagination');
const { logActivity } = require('../services/activityService');
const { bookingFinancials, statusCounts } = require('../services/statsService');
const { listBookings } = require('../services/bookingService');

const list = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const filter = {};
  if (req.query.type) filter.type = req.query.type;
  if (req.query.status === 'active') filter.isActive = true;
  if (req.query.status === 'inactive') filter.isActive = false;
  if (req.query.search) {
    const rx = searchRegex(req.query.search);
    filter.$or = [{ name: rx }, { businessName: rx }, { phone: rx }, { email: rx }, { 'address.city': rx }];
  }
  const sort = parseSort(req.query.sort, ['name', 'createdAt'], { createdAt: -1 });

  const [items, total] = await Promise.all([
    Customer.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    Customer.countDocuments(filter),
  ]);

  // Booking counts for the visible page only
  const counts = await Booking.aggregate([
    { $match: { customer: { $in: items.map((c) => c._id) } } },
    { $group: { _id: '$customer', bookings: { $sum: 1 } } },
  ]);
  const byId = new Map(counts.map((c) => [String(c._id), c.bookings]));
  const withCounts = items.map((c) => ({ ...c, bookingCount: byId.get(String(c._id)) || 0 }));

  res.json({ success: true, data: buildPaginated(withCounts, total, { page, limit }) });
});

const getOne = asyncHandler(async (req, res) => {
  const customer = await Customer.findById(req.params.id).lean();
  if (!customer) throw ApiError.notFound('Customer not found');
  const match = { customer: new mongoose.Types.ObjectId(req.params.id) };
  const [financials, counts] = await Promise.all([bookingFinancials(match), statusCounts(match)]);
  res.json({ success: true, data: { customer, stats: { ...financials, counts } } });
});

const create = asyncHandler(async (req, res) => {
  const customer = await Customer.create({ ...req.body, createdBy: req.user._id });
  await logActivity({ action: 'customer.created', entityType: 'Customer', entityId: customer._id, message: `Customer ${customer.businessName || customer.name} added`, user: req.user });
  res.status(201).json({ success: true, data: customer });
});

const update = asyncHandler(async (req, res) => {
  const customer = await Customer.findById(req.params.id);
  if (!customer) throw ApiError.notFound('Customer not found');
  customer.set(req.body);
  if (customer.type === 'business' && !customer.businessName) throw ApiError.badRequest('Business name is required for business customers');
  await customer.save();
  await logActivity({ action: 'customer.updated', entityType: 'Customer', entityId: customer._id, message: `Customer ${customer.businessName || customer.name} updated`, user: req.user });
  res.json({ success: true, data: customer });
});

const setStatus = asyncHandler(async (req, res) => {
  const customer = await Customer.findByIdAndUpdate(req.params.id, { isActive: req.body.isActive }, { returnDocument: 'after' });
  if (!customer) throw ApiError.notFound('Customer not found');
  await logActivity({ action: 'customer.status', entityType: 'Customer', entityId: customer._id, message: `Customer ${customer.name} ${customer.isActive ? 'reactivated' : 'deactivated'}`, user: req.user });
  res.json({ success: true, data: customer });
});

/** Safe delete: customers with booking history are deactivated, never removed. */
const remove = asyncHandler(async (req, res) => {
  const customer = await Customer.findById(req.params.id);
  if (!customer) throw ApiError.notFound('Customer not found');
  const hasBookings = await Booking.exists({ customer: customer._id });
  if (hasBookings) {
    customer.isActive = false;
    await customer.save();
    await logActivity({ action: 'customer.deactivated', entityType: 'Customer', entityId: customer._id, message: `Customer ${customer.name} deactivated (has booking history)`, user: req.user });
    return res.json({ success: true, data: { deleted: false, deactivated: true }, message: 'Customer has booking history, so it was deactivated instead of deleted' });
  }
  await customer.deleteOne();
  await logActivity({ action: 'customer.deleted', entityType: 'Customer', entityId: customer._id, message: `Customer ${customer.name} deleted`, user: req.user });
  return res.json({ success: true, data: { deleted: true }, message: 'Customer deleted' });
});

const bookings = asyncHandler(async (req, res) => {
  const exists = await Customer.exists({ _id: req.params.id });
  if (!exists) throw ApiError.notFound('Customer not found');
  const data = await listBookings({ ...req.query, customer: req.params.id });
  res.json({ success: true, data });
});

module.exports = { list, getOne, create, update, setStatus, remove, bookings };
