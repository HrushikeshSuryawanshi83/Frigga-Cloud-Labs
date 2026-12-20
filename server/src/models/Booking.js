const mongoose = require('mongoose');
const { BOOKING_STATUSES, VEHICLE_TYPES } = require('./common');
const { expectedProfit } = require('../utils/money');

const placeSchema = new mongoose.Schema(
  {
    address: { type: String, trim: true, maxlength: 300 },
    city: { type: String, trim: true, required: true, maxlength: 100 },
    pincode: { type: String, trim: true, maxlength: 10 },
    contactName: { type: String, trim: true, maxlength: 120 },
    contactPhone: { type: String, trim: true, maxlength: 15 },
  },
  { _id: false }
);

const statusEventSchema = new mongoose.Schema(
  {
    status: { type: String, enum: BOOKING_STATUSES, required: true },
    at: { type: Date, default: Date.now },
    note: { type: String, trim: true, maxlength: 500 },
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { _id: false }
);

const bookingSchema = new mongoose.Schema(
  {
    bookingId: { type: String, required: true, unique: true, uppercase: true, trim: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true },
    pickup: { type: placeSchema, required: true },
    destination: { type: placeSchema, required: true },
    parcel: {
      description: { type: String, trim: true, required: true, maxlength: 500 },
      count: { type: Number, min: 1, default: 1 },
      weightKg: { type: Number, min: 0, default: 0 },
    },
    vehicleRequirement: {
      vehicleType: { type: String, enum: [...VEHICLE_TYPES, null], default: null },
      minCapacityKg: { type: Number, min: 0, default: 0 },
      notes: { type: String, trim: true, maxlength: 300 },
    },
    bookingDate: { type: Date, default: Date.now },
    expectedDeliveryDate: Date,

    // Financials (rupees, 2 decimals). ownerPrice is null until negotiated.
    customerPrice: { type: Number, required: true, min: 0 },
    ownerPrice: { type: Number, min: 0, default: null },
    expectedProfit: { type: Number, default: null },

    // Denormalised, recalculated from Payment documents after every change
    paymentSummary: {
      customerPaid: { type: Number, default: 0 }, // net received from customer
      ownerPaid: { type: Number, default: 0 }, // net paid to the CURRENT owner
      ownerPaidAll: { type: Number, default: 0 }, // net paid to all owners (incl. replaced ones)
    },

    status: { type: String, enum: BOOKING_STATUSES, default: 'pending' },
    statusHistory: { type: [statusEventSchema], default: [] },

    currentAssignment: { type: mongoose.Schema.Types.ObjectId, ref: 'Assignment', default: null },
    vehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', default: null },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'VehicleOwner', default: null },

    deliveredAt: Date,
    deliveryProof: { type: mongoose.Schema.Types.ObjectId, ref: 'DeliveryProof', default: null },
    cancellation: {
      reason: { type: String, trim: true, maxlength: 500 },
      at: Date,
      by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    },
    notes: { type: String, trim: true, maxlength: 1000 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

bookingSchema.pre('validate', function computeProfit() {
  this.expectedProfit = expectedProfit(this.customerPrice, this.ownerPrice);
});

bookingSchema.virtual('receivable').get(function receivable() {
  if (this.status === 'cancelled') return 0;
  return Math.max(0, Math.round((this.customerPrice - (this.paymentSummary?.customerPaid || 0)) * 100) / 100);
});

bookingSchema.virtual('payable').get(function payable() {
  if (this.status === 'cancelled' || this.ownerPrice == null) return 0;
  return Math.max(0, Math.round((this.ownerPrice - (this.paymentSummary?.ownerPaid || 0)) * 100) / 100);
});

bookingSchema.index({ status: 1, bookingDate: -1 });
bookingSchema.index({ customer: 1, bookingDate: -1 });
bookingSchema.index({ owner: 1 });
bookingSchema.index({ vehicle: 1 });
bookingSchema.index({ bookingDate: -1 });
bookingSchema.index({ 'pickup.city': 1, 'destination.city': 1 });

module.exports = mongoose.model('Booking', bookingSchema);
