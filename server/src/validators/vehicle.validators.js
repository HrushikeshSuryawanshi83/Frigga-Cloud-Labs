const { z, optionalString, objectId, routeSchema } = require('./common');
const { VEHICLE_TYPES } = require('../models/common');

const REG_PATTERN = /^[A-Z]{2}[0-9]{1,2}[A-Z]{0,3}[0-9]{1,4}$|^[0-9]{2}BH[0-9]{4}[A-Z]{1,2}$/;

const routes = z.array(routeSchema).max(30, 'At most 30 routes');

const vehicleShape = {
  owner: objectId('owner'),
  registrationNumber: z
    .string({ error: 'Registration number is required' })
    .trim()
    .toUpperCase()
    .transform((v) => v.replace(/[\s-]/g, ''))
    .pipe(z.string().regex(REG_PATTERN, 'Invalid Indian registration number (e.g. MH12AB1234)')),
  vehicleType: z.enum(VEHICLE_TYPES, { error: 'Invalid vehicle type' }),
  model: optionalString(80),
  capacityKg: z.coerce
    .number({ error: 'Capacity must be a number' })
    .int('Capacity must be a whole number')
    .min(1, 'Capacity must be positive')
    .max(100000),
  currentLocation: optionalString(120),
  preferredRoutes: routes,
  notes: optionalString(1000),
};

const manualAvailability = z.enum(['available', 'maintenance', 'inactive'], {
  error: 'Availability must be available, maintenance or inactive',
});

const createVehicleSchema = z.object({
  ...vehicleShape,
  preferredRoutes: routes.default([]),
  availability: manualAvailability.default('available'),
});

const updateVehicleSchema = z.object(vehicleShape).partial();

const availabilitySchema = z.object({
  availability: manualAvailability,
  currentLocation: optionalString(120),
});

module.exports = { createVehicleSchema, updateVehicleSchema, availabilitySchema };
