const { createBookingSchema, assignSchema } = require('../../src/validators/booking.validators');
const { createVehicleSchema } = require('../../src/validators/vehicle.validators');
const { createCustomerSchema } = require('../../src/validators/party.validators');
const { createPaymentSchema } = require('../../src/validators/payment.validators');

const ID = '64b7f0f0f0f0f0f0f0f0f0f0';

describe('validators', () => {
  test('booking: valid payload is coerced and defaults applied', () => {
    const r = createBookingSchema.safeParse({
      customer: ID,
      pickup: { city: 'Pune', pincode: '' },
      destination: { city: 'Mumbai' },
      parcel: { description: 'Boxes', count: '3', weightKg: '450' },
      customerPrice: '3800',
      ownerPrice: '',
    });
    expect(r.success).toBe(true);
    expect(r.data.parcel).toEqual({ description: 'Boxes', count: 3, weightKg: 450 });
    expect(r.data.customerPrice).toBe(3800);
    expect(r.data.ownerPrice).toBeUndefined();
    expect(r.data.pickup.pincode).toBeUndefined();
  });

  test('booking: rejects missing city, bad id, 3-decimal money and ETA before booking date', () => {
    const r = createBookingSchema.safeParse({
      customer: 'nope',
      pickup: { city: '' },
      destination: { city: 'Mumbai' },
      parcel: { description: 'x' },
      customerPrice: 10.123,
      bookingDate: '2026-12-10',
      expectedDeliveryDate: '2026-12-01',
    });
    expect(r.success).toBe(false);
    const fields = r.error.issues.map((i) => i.path.join('.'));
    expect(fields).toEqual(expect.arrayContaining(['customer', 'pickup.city', 'customerPrice']));
  });

  test('assign: agreed cost must be positive', () => {
    expect(assignSchema.safeParse({ vehicleId: ID, agreedCost: 0 }).success).toBe(false);
    expect(assignSchema.safeParse({ vehicleId: ID, agreedCost: 3000 }).success).toBe(true);
  });

  test('vehicle: registration number is normalised and validated', () => {
    const ok = createVehicleSchema.safeParse({ owner: ID, registrationNumber: 'mh 12-ab 1234', vehicleType: 'tempo', capacityKg: '2500' });
    expect(ok.success).toBe(true);
    expect(ok.data.registrationNumber).toBe('MH12AB1234');
    expect(ok.data.availability).toBe('available');
    expect(createVehicleSchema.safeParse({ owner: ID, registrationNumber: '12345', vehicleType: 'tempo', capacityKg: 100 }).success).toBe(false);
    expect(createVehicleSchema.safeParse({ owner: ID, registrationNumber: 'MH12AB1234', vehicleType: 'rocket', capacityKg: 100 }).success).toBe(false);
  });

  test('customer: business customers need a business name', () => {
    expect(createCustomerSchema.safeParse({ type: 'business', name: 'A', phone: '9876543210' }).success).toBe(false);
    expect(createCustomerSchema.safeParse({ type: 'business', name: 'A', businessName: 'A Co', phone: '9876543210' }).success).toBe(true);
    expect(createCustomerSchema.safeParse({ name: 'A', phone: 'abc' }).success).toBe(false);
  });

  test('update schemas never inject defaults (protects partial updates)', () => {
    const { updateCustomerSchema, updateOwnerSchema } = require('../../src/validators/party.validators');
    const { updateVehicleSchema } = require('../../src/validators/vehicle.validators');
    const { updateBookingSchema } = require('../../src/validators/booking.validators');
    expect(updateCustomerSchema.parse({ notes: 'x' })).toEqual({ notes: 'x' });
    expect(updateOwnerSchema.parse({ notes: 'x' })).toEqual({ notes: 'x' });
    expect(updateVehicleSchema.parse({ notes: 'x' })).toEqual({ notes: 'x' });
    expect(updateBookingSchema.parse({ ownerPrice: 3000 })).toEqual({ ownerPrice: 3000 });
    expect(updateBookingSchema.parse({ ownerPrice: null })).toEqual({ ownerPrice: null });
  });

  test('payment: method and direction are restricted', () => {
    expect(createPaymentSchema.safeParse({ booking: ID, direction: 'received', amount: 100, method: 'upi' }).success).toBe(true);
    expect(createPaymentSchema.safeParse({ booking: ID, direction: 'received', amount: 100, method: 'cheque' }).success).toBe(false);
    expect(createPaymentSchema.safeParse({ booking: ID, direction: 'sideways', amount: 100, method: 'cash' }).success).toBe(false);
    expect(createPaymentSchema.safeParse({ booking: ID, direction: 'paid', amount: 0, method: 'cash' }).success).toBe(false);
  });
});
