const mongoose = require('mongoose');

const deliveryProofSchema = new mongoose.Schema(
  {
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true, unique: true },
    recipientName: { type: String, required: true, trim: true, maxlength: 120 },
    deliveredAt: { type: Date, required: true },
    notes: { type: String, trim: true, maxlength: 1000 },
    photo: {
      url: String,
      publicId: String,
    },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('DeliveryProof', deliveryProofSchema);
