const mongoose = require('mongoose');

/**
 * One document per vehicle assignment. Re-assignments create a new document and
 * mark the previous one "replaced", so the full history is preserved.
 */
const assignmentSchema = new mongoose.Schema(
  {
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true },
    vehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', required: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'VehicleOwner', required: true },
    agreedCost: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ['active', 'completed', 'replaced', 'cancelled'],
      default: 'active',
    },
    matchScore: Number,
    assignedAt: { type: Date, default: Date.now },
    endedAt: Date,
    endReason: { type: String, trim: true, maxlength: 500 },
    notes: { type: String, trim: true, maxlength: 500 },
    assignedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

assignmentSchema.index({ booking: 1, assignedAt: -1 });
assignmentSchema.index({ vehicle: 1, assignedAt: -1 });
assignmentSchema.index({ owner: 1, assignedAt: -1 });

module.exports = mongoose.model('Assignment', assignmentSchema);
