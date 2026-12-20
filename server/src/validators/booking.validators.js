const { z, optionalString, requiredString, objectId, optionalPhone, money, optionalDate, emptyToUndefined, pincode } = require('./common');
const { VEHICLE_TYPES } = require('../models/common');

const place = (label) =>
  z.object({
    address: optionalString(300),
    city: requiredString(`${label} city`, 100),
    pincode,
    contactName: optionalString(120),
    contactPhone: optionalPhone(`${label} contact phone`),
  });

const bookingShape = {
  customer: objectId('customer'),
  pickup: place('Pickup'),
  destination: place('Destination'),
  parcel: z.object({
    description: requiredString('Parcel description', 500),
    count: z.coerce.number({ error: 'Parcel count must be a number' }).int().min(1, 'At least 1 parcel').max(100000).default(1),
    weightKg: z.coerce.number({ error: 'Weight must be a number' }).min(0).max(100000).default(0),
  }),
  vehicleRequirement: z
    .object({
      vehicleType: z.preprocess(emptyToUndefined, z.enum(VEHICLE_TYPES, { error: 'Invalid vehicle type' }).optional()),
      minCapacityKg: z.coerce.number().min(0).max(100000).optional(),
      notes: optionalString(300),
    })
    .optional(),
  bookingDate: optionalDate,
  expectedDeliveryDate: optionalDate,
  customerPrice: money('Customer agreed price', { min: 1 }),
  // null clears a not-yet-negotiated owner price; '' is treated as not provided
  ownerPrice: z.preprocess((v) => (v === '' ? undefined : v), money('Owner agreed price').nullable().optional()),
  notes: optionalString(1000),
};

const startOfDay = (d) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
};
const datesInOrder = (d) => !d.expectedDeliveryDate || !d.bookingDate || d.expectedDeliveryDate >= startOfDay(d.bookingDate);
const dateOrderError = { message: 'Expected delivery date cannot be before the booking date', path: ['expectedDeliveryDate'] };

const createBookingSchema = z.object(bookingShape).refine(datesInOrder, dateOrderError);
const updateBookingSchema = z.object(bookingShape).partial().refine(datesInOrder, dateOrderError);

const statusUpdateSchema = z.object({
  status: z.enum(['picked_up', 'in_transit'], {
    error: 'Use this endpoint only for picked_up or in_transit. Assign, deliver and cancel have their own endpoints.',
  }),
  note: optionalString(500),
});

const cancelSchema = z.object({ reason: requiredString('Cancellation reason', 500) });

const assignSchema = z.object({
  vehicleId: objectId('vehicle'),
  agreedCost: money('Agreed transport cost', { min: 1 }),
  notes: optionalString(500),
  reason: optionalString(500), // required by the service when re-assigning
});

const deliverSchema = z.object({
  recipientName: requiredString('Recipient name', 120),
  deliveredAt: optionalDate,
  notes: optionalString(1000),
});

const optionalId = (label) => z.preprocess(emptyToUndefined, objectId(label).optional());

const bookingListQuery = z
  .object({
    page: z.string().optional(),
    limit: z.string().optional(),
    search: optionalString(100),
    status: optionalString(100),
    customer: optionalId('customer'),
    owner: optionalId('owner'),
    vehicle: optionalId('vehicle'),
    from: optionalString(30),
    to: optionalString(30),
    sort: optionalString(40),
    payment: z.preprocess(emptyToUndefined, z.enum(['receivable', 'payable']).optional()),
  })
  .passthrough();

module.exports = {
  createBookingSchema,
  updateBookingSchema,
  statusUpdateSchema,
  cancelSchema,
  assignSchema,
  deliverSchema,
  bookingListQuery,
};
