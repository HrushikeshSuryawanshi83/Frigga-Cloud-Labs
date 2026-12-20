const { z } = require('zod');
const mongoose = require('mongoose');

/**
 * Zod 4 helpers.
 * NOTE: Zod 4 applies .default() values even inside optional/partial fields, so
 * defaults are only added in "create" schemas, never in shared base shapes that
 * "update" schemas reuse via .partial() (otherwise a partial update would reset
 * fields like routes or customer type).
 */

const emptyToUndefined = (v) => (v === '' || v === null ? undefined : v);

const optionalString = (max = 200) => z.preprocess(emptyToUndefined, z.string().trim().max(max).optional());

const requiredString = (label, max = 200) =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} is too long`);

const objectId = (label = 'id') =>
  z.string({ error: `${label} is required` }).refine((v) => mongoose.isValidObjectId(v), `Invalid ${label}`);

const phone = (label = 'Phone') =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .regex(/^\+?[0-9][0-9\s-]{6,14}$/, `${label} must be a valid phone number`);

const optionalPhone = (label = 'Phone') => z.preprocess(emptyToUndefined, phone(label).optional());

const optionalEmail = z.preprocess(emptyToUndefined, z.string().trim().toLowerCase().email('Invalid email').optional());

const hasMax2Decimals = (v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6;

const money = (label = 'Amount', { min = 0 } = {}) =>
  z.coerce
    .number({ error: `${label} must be a number` })
    .min(min, `${label} must be at least ${min}`)
    .max(100000000, `${label} is too large`)
    .refine(hasMax2Decimals, `${label} can have at most 2 decimal places`);

const optionalDate = z.preprocess(emptyToUndefined, z.coerce.date({ error: 'Invalid date' }).optional());

const pincode = z.preprocess(emptyToUndefined, z.string().trim().regex(/^\d{6}$/, 'Pincode must be 6 digits').optional());

const addressSchema = z
  .object({
    line: optionalString(300),
    city: optionalString(100),
    state: optionalString(100),
    pincode,
  })
  .optional();

const routeSchema = z.object({
  from: requiredString('Route from', 100),
  to: requiredString('Route to', 100),
});

const idParams = z.object({ id: objectId('id') });

module.exports = {
  z,
  emptyToUndefined,
  optionalString,
  requiredString,
  objectId,
  phone,
  optionalPhone,
  optionalEmail,
  money,
  optionalDate,
  pincode,
  addressSchema,
  routeSchema,
  idParams,
};
