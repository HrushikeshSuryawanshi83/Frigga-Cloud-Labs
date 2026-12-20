const mongoose = require('mongoose');
const { routeSchema, VEHICLE_TYPES } = require('./common');

const vehicleSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'VehicleOwner', required: true },
    registrationNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      maxlength: 20,
    },
    vehicleType: { type: String, enum: VEHICLE_TYPES, required: true },
    model: { type: String, trim: true, maxlength: 80 },
    capacityKg: { type: Number, required: true, min: 1 },
    currentLocation: { type: String, trim: true, maxlength: 120 },
    preferredRoutes: { type: [routeSchema], default: [] },
    availability: {
      type: String,
      enum: ['available', 'on_trip', 'maintenance', 'inactive'],
      default: 'available',
    },
    currentBooking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', default: null },
    notes: { type: String, trim: true, maxlength: 1000 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

vehicleSchema.index({ owner: 1 });
vehicleSchema.index({ availability: 1, vehicleType: 1, capacityKg: 1 });

module.exports = mongoose.model('Vehicle', vehicleSchema);
