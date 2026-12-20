const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const Booking = require('../models/Booking');
const bookingService = require('../services/bookingService');
const { findMatches } = require('../services/matchingService');

const list = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await bookingService.listBookings(req.query) });
});

const getOne = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await bookingService.getBookingDetail(req.params.id) });
});

const create = asyncHandler(async (req, res) => {
  const booking = await bookingService.createBooking(req.body, req.user);
  res.status(201).json({ success: true, data: booking });
});

const update = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await bookingService.updateBooking(req.params.id, req.body, req.user) });
});

const updateStatus = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await bookingService.updateStatus(req.params.id, req.body, req.user) });
});

const cancel = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await bookingService.cancelBooking(req.params.id, req.body, req.user), message: 'Booking cancelled' });
});

const matches = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.id).lean();
  if (!booking) throw ApiError.notFound('Booking not found');
  const results = await findMatches(booking, { includeIneligible: req.query.all === 'true' });
  res.json({ success: true, data: results });
});

const assign = asyncHandler(async (req, res) => {
  const booking = await bookingService.assignVehicle(req.params.id, req.body, req.user);
  res.json({ success: true, data: booking, message: 'Vehicle assigned' });
});

const deliver = asyncHandler(async (req, res) => {
  const result = await bookingService.deliverBooking(req.params.id, req.body, req.file, req.user);
  res.json({ success: true, data: result, message: result.warning || 'Delivery confirmed' });
});

module.exports = { list, getOne, create, update, updateStatus, cancel, matches, assign, deliver };
