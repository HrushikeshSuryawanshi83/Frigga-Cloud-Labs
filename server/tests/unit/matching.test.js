const { scoreVehicle, requiredCapacity, routeScore } = require('../../src/services/matchingService');

const booking = {
  pickup: { city: 'Pune' },
  destination: { city: 'Mumbai' },
  parcel: { weightKg: 1200 },
  vehicleRequirement: { vehicleType: null, minCapacityKg: 0 },
};

const vehicle = (overrides = {}) => ({
  availability: 'available',
  vehicleType: 'tempo',
  capacityKg: 1500,
  currentLocation: 'Pune',
  preferredRoutes: [{ from: 'Pune', to: 'Mumbai' }],
  owner: { isActive: true, preferredRoutes: [{ from: 'Pune', to: 'Mumbai' }] },
  ...overrides,
});

describe('rule-based vehicle matching', () => {
  test('required capacity is the larger of weight and minimum capacity', () => {
    expect(requiredCapacity({ parcel: { weightKg: 800 }, vehicleRequirement: { minCapacityKg: 1000 } })).toBe(1000);
    expect(requiredCapacity({ parcel: { weightKg: 1800 }, vehicleRequirement: { minCapacityKg: 1000 } })).toBe(1800);
    expect(requiredCapacity({})).toBe(0);
  });

  test('routes match in both directions', () => {
    expect(routeScore([{ from: 'Mumbai', to: 'Pune' }], 'Pune', 'Mumbai')).toBe('full');
    expect(routeScore([{ from: 'Pune', to: 'Nashik' }], 'Pune', 'Mumbai')).toBe('partial');
    expect(routeScore([{ from: 'Satara', to: 'Kolhapur' }], 'Pune', 'Mumbai')).toBe('none');
  });

  test('an ideal vehicle is eligible and scores highly with reasons', () => {
    const r = scoreVehicle(vehicle(), booking);
    expect(r.eligible).toBe(true);
    expect(r.score).toBeGreaterThanOrEqual(90);
    expect(r.reasons).toEqual(expect.arrayContaining([expect.stringMatching(/pickup city/i), expect.stringMatching(/regularly runs this route/i)]));
  });

  test('a better-located vehicle outranks a distant one', () => {
    const near = scoreVehicle(vehicle(), booking);
    const far = scoreVehicle(vehicle({ currentLocation: 'Nagpur', preferredRoutes: [] , owner: { isActive: true, preferredRoutes: [] } }), booking);
    expect(near.score).toBeGreaterThan(far.score);
  });

  test('a tighter capacity fit scores higher than an oversized truck', () => {
    const snug = scoreVehicle(vehicle({ capacityKg: 1300 }), booking);
    const huge = scoreVehicle(vehicle({ capacityKg: 9000 }), booking);
    expect(snug.score).toBeGreaterThan(huge.score);
  });

  test.each([
    [{ availability: 'on_trip' }, /on_trip/],
    [{ capacityKg: 1000 }, /Capacity/],
    [{ owner: { isActive: false } }, /Owner is inactive/],
  ])('hard filters reject %o', (override, msg) => {
    const r = scoreVehicle(vehicle(override), booking);
    expect(r.eligible).toBe(false);
    expect(r.rejections.join(' ')).toMatch(msg);
  });

  test('vehicle type requirement is enforced when specified', () => {
    const needsTruck = { ...booking, vehicleRequirement: { vehicleType: 'truck', minCapacityKg: 0 } };
    expect(scoreVehicle(vehicle(), needsTruck).eligible).toBe(false);
    expect(scoreVehicle(vehicle({ vehicleType: 'truck' }), needsTruck).eligible).toBe(true);
  });
});
