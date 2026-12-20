const mongoose = require('mongoose');
const { addressSchema } = require('./common');

const customerSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['individual', 'business'], default: 'individual' },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    businessName: { type: String, trim: true, maxlength: 160 },
    gstin: { type: String, trim: true, uppercase: true, maxlength: 15 },
    phone: { type: String, required: true, trim: true, maxlength: 15 },
    alternatePhone: { type: String, trim: true, maxlength: 15 },
    email: { type: String, trim: true, lowercase: true, maxlength: 120 },
    address: { type: addressSchema, default: () => ({}) },
    notes: { type: String, trim: true, maxlength: 1000 },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

customerSchema.index({ phone: 1 });
customerSchema.index({ name: 1 });
customerSchema.index({ isActive: 1, createdAt: -1 });

module.exports = mongoose.model('Customer', customerSchema);
