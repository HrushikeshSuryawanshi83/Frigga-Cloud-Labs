const {
  z,
  optionalString,
  requiredString,
  phone,
  optionalPhone,
  optionalEmail,
  addressSchema,
  routeSchema,
  emptyToUndefined,
} = require('./common');

const customerType = z.enum(['individual', 'business'], { error: 'Type must be individual or business' });

const customerShape = {
  type: customerType,
  name: requiredString('Name', 120),
  businessName: optionalString(160),
  gstin: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[0-9]{2}[A-Z0-9]{13}$/, 'GSTIN must be 15 characters')
      .optional()
  ),
  phone: phone('Phone'),
  alternatePhone: optionalPhone('Alternate phone'),
  email: optionalEmail,
  address: addressSchema,
  notes: optionalString(1000),
  isActive: z.boolean().optional(),
};

const createCustomerSchema = z
  .object({ ...customerShape, type: customerType.default('individual') })
  .refine((d) => d.type !== 'business' || Boolean(d.businessName), {
    message: 'Business name is required for business customers',
    path: ['businessName'],
  });

const updateCustomerSchema = z.object(customerShape).partial();

const routes = z.array(routeSchema).max(30, 'At most 30 routes');

const ownerShape = {
  name: requiredString('Name', 120),
  phone: phone('Phone'),
  alternatePhone: optionalPhone('Alternate phone'),
  email: optionalEmail,
  address: addressSchema,
  upiId: z.preprocess(emptyToUndefined, z.string().trim().regex(/^[\w.-]{2,}@[a-zA-Z]{2,}$/, 'Invalid UPI ID').optional()),
  preferredRoutes: routes,
  notes: optionalString(1000),
  isActive: z.boolean().optional(),
};

const createOwnerSchema = z.object({ ...ownerShape, preferredRoutes: routes.default([]) });
const updateOwnerSchema = z.object(ownerShape).partial();

const statusSchema = z.object({ isActive: z.boolean({ error: 'isActive must be true or false' }) });

module.exports = {
  createCustomerSchema,
  updateCustomerSchema,
  createOwnerSchema,
  updateOwnerSchema,
  statusSchema,
};
