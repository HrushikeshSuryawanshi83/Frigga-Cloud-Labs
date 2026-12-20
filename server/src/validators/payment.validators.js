const { z, optionalString, objectId, money, optionalDate, requiredString } = require('./common');
const { PAYMENT_METHODS } = require('../models/common');

const createPaymentSchema = z.object({
  booking: objectId('booking'),
  direction: z.enum(['received', 'paid'], {
    error: 'Direction must be "received" (from customer) or "paid" (to owner)',
  }),
  kind: z.enum(['payment', 'refund'], { error: 'Kind must be payment or refund' }).default('payment'),
  amount: money('Amount', { min: 0.01 }),
  method: z.enum(PAYMENT_METHODS, { error: 'Method must be cash, upi or bank_transfer' }),
  reference: optionalString(100),
  paidAt: optionalDate,
  notes: optionalString(500),
});

const voidPaymentSchema = z.object({ reason: requiredString('Void reason', 300) });

module.exports = { createPaymentSchema, voidPaymentSchema };
