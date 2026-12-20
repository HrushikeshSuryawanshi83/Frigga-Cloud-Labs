const mongoose = require('mongoose');
const { PAYMENT_METHODS } = require('./common');

/**
 * direction:  "received" = money in from customer, "paid" = money out to vehicle owner
 * kind:       "payment" or "refund" (refund reverses money in the same direction)
 * Payments are never hard-deleted; mistakes are voided with a reason (audit trail).
 */
const paymentSchema = new mongoose.Schema(
  {
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true },
    direction: { type: String, enum: ['received', 'paid'], required: true },
    kind: { type: String, enum: ['payment', 'refund'], default: 'payment' },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer' },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'VehicleOwner' },
    amount: { type: Number, required: true, min: 0.01 },
    method: { type: String, enum: PAYMENT_METHODS, required: true },
    reference: { type: String, trim: true, maxlength: 100 },
    paidAt: { type: Date, default: Date.now },
    notes: { type: String, trim: true, maxlength: 500 },
    isVoided: { type: Boolean, default: false },
    voidReason: { type: String, trim: true, maxlength: 300 },
    voidedAt: Date,
    voidedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

paymentSchema.index({ booking: 1, direction: 1 });
paymentSchema.index({ paidAt: -1 });
paymentSchema.index({ owner: 1, paidAt: -1 });
paymentSchema.index({ customer: 1, paidAt: -1 });

module.exports = mongoose.model('Payment', paymentSchema);
