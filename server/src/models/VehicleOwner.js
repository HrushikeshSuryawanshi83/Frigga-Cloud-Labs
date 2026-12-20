const mongoose = require('mongoose');
const { addressSchema, routeSchema } = require('./common');

const vehicleOwnerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    phone: { type: String, required: true, trim: true, maxlength: 15 },
    alternatePhone: { type: String, trim: true, maxlength: 15 },
    email: { type: String, trim: true, lowercase: true, maxlength: 120 },
    address: { type: addressSchema, default: () => ({}) },
    upiId: { type: String, trim: true, maxlength: 100 },
    preferredRoutes: { type: [routeSchema], default: [] },
    notes: { type: String, trim: true, maxlength: 1000 },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

vehicleOwnerSchema.index({ phone: 1 });
vehicleOwnerSchema.index({ name: 1 });
vehicleOwnerSchema.index({ isActive: 1, createdAt: -1 });

module.exports = mongoose.model('VehicleOwner', vehicleOwnerSchema);
