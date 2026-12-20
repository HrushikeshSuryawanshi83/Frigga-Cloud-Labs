const mongoose = require('mongoose');

const addressSchema = new mongoose.Schema(
  {
    line: { type: String, trim: true, maxlength: 300 },
    city: { type: String, trim: true, maxlength: 100 },
    state: { type: String, trim: true, maxlength: 100 },
    pincode: { type: String, trim: true, maxlength: 10 },
  },
  { _id: false }
);

const routeSchema = new mongoose.Schema(
  {
    from: { type: String, trim: true, required: true, maxlength: 100 },
    to: { type: String, trim: true, required: true, maxlength: 100 },
  },
  { _id: false }
);

const VEHICLE_TYPES = ['tempo', 'pickup', 'mini_truck', 'truck', 'container', 'trailer'];
const BOOKING_STATUSES = ['pending', 'assigned', 'picked_up', 'in_transit', 'delivered', 'cancelled'];
const PAYMENT_METHODS = ['cash', 'upi', 'bank_transfer'];

module.exports = { addressSchema, routeSchema, VEHICLE_TYPES, BOOKING_STATUSES, PAYMENT_METHODS };
