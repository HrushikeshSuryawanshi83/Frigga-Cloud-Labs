const Booking = require('../models/Booking');
const Customer = require('../models/Customer');
const Vehicle = require('../models/Vehicle');
const VehicleOwner = require('../models/VehicleOwner');
const { bookingFinancials, statusCounts, timeSeries } = require('./statsService');
const { recentActivity } = require('./activityService');
const { businessMonthStart } = require('../utils/dates');

async function getDashboard() {
  const now = new Date();
  const start = businessMonthStart(11, now); // last 12 months incl. current (IST)

  const [counts, financials, customers, vehicleRows, owners, monthly, recentBookings, activity] = await Promise.all([
    statusCounts(),
    bookingFinancials(),
    Customer.countDocuments({ isActive: true }),
    Vehicle.aggregate([{ $group: { _id: '$availability', count: { $sum: 1 } } }]),
    VehicleOwner.countDocuments({ isActive: true }),
    timeSeries('month', start, now),
    Booking.find()
      .sort({ createdAt: -1 })
      .limit(6)
      .populate('customer', 'name businessName')
      .select('bookingId status customerPrice expectedProfit pickup.city destination.city bookingDate customer')
      .lean(),
    recentActivity(10),
  ]);

  const vehicles = { total: 0, available: 0, on_trip: 0, maintenance: 0, inactive: 0 };
  for (const r of vehicleRows) {
    vehicles[r._id] = r.count;
    vehicles.total += r.count;
  }

  return {
    counts: { bookings: counts, customers, owners, vehicles },
    financials,
    monthly,
    recentBookings,
    recentActivity: activity,
  };
}

module.exports = { getDashboard };
