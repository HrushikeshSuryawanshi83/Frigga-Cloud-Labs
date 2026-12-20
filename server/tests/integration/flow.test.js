/**
 * End-to-end API flow against a real MongoDB (in-memory or MONGODB_URI_TEST).
 * Covers auth, customers, owners, vehicles, booking lifecycle, matching,
 * assignment/re-assignment, payments, delivery, cancellation, dashboard,
 * reports, CSV export and public tracking privacy.
 */
const request = require('supertest');
const { createApp } = require('../../src/app');
const { User, Vehicle, Assignment, ActivityLog } = require('../../src/models');
const { describeDb, connectTestDb, closeTestDb } = require('../helpers/db');

const app = createApp();
const ADMIN = { name: 'Test Admin', email: 'admin@test.local', password: 'Passw0rd!x' };

describeDb('TempoLink API flow', () => {
  let token;
  const auth = (r) => r.set('Authorization', `Bearer ${token}`);
  const ids = {};

  beforeAll(async () => {
    await connectTestDb('flow');
    await User.create({ ...ADMIN, role: 'admin' });
  });
  afterAll(closeTestDb);

  // ---------------- Auth ----------------
  test('rejects wrong credentials with a generic message', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: ADMIN.email, password: 'wrong-pass1' });
    expect(res.status).toBe(401);
    expect(res.body.message).toBe('Invalid email or password');
  });

  test('logs in and returns a JWT without the password hash', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: ADMIN.email.toUpperCase(), password: ADMIN.password });
    expect(res.status).toBe(200);
    expect(res.body.data.token).toEqual(expect.any(String));
    expect(res.body.data.user.password).toBeUndefined();
    token = res.body.data.token;
    const me = await auth(request(app).get('/api/auth/me'));
    expect(me.body.data.user.email).toBe(ADMIN.email);
  });

  // ---------------- Customers ----------------
  test('creates customers and validates input', async () => {
    const bad = await auth(request(app).post('/api/customers')).send({ type: 'business', name: 'X', phone: '98' });
    expect(bad.status).toBe(400);

    const c = await auth(request(app).post('/api/customers')).send({
      type: 'business',
      name: 'Rohit Deshmukh',
      businessName: 'Deshmukh Traders',
      phone: '9822012345',
      address: { city: 'Pune', pincode: '411037' },
    });
    expect(c.status).toBe(201);
    ids.customer = c.body.data._id;

    const c2 = await auth(request(app).post('/api/customers')).send({ name: 'Throwaway', phone: '9000000000' });
    ids.throwaway = c2.body.data._id;

    const list = await auth(request(app).get('/api/customers').query({ search: 'deshmukh' }));
    expect(list.body.data.items).toHaveLength(1);
    expect(list.body.data.pagination.total).toBe(1);
  });

  test('updates a customer', async () => {
    const res = await auth(request(app).put(`/api/customers/${ids.customer}`)).send({ email: 'ROHIT@EXAMPLE.COM' });
    expect(res.status).toBe(200);
    expect(res.body.data.email).toBe('rohit@example.com');
  });

  test('hard-deletes a customer without bookings', async () => {
    const res = await auth(request(app).delete(`/api/customers/${ids.throwaway}`));
    expect(res.body.data.deleted).toBe(true);
  });

  // ---------------- Owners & vehicles ----------------
  test('creates owners and vehicles (registration normalised, duplicates rejected)', async () => {
    const o1 = await auth(request(app).post('/api/owners')).send({ name: 'Santosh Jadhav', phone: '9850123456', preferredRoutes: [{ from: 'Pune', to: 'Mumbai' }] });
    const o2 = await auth(request(app).post('/api/owners')).send({ name: 'Imran Khan', phone: '9960112233' });
    expect(o1.status).toBe(201);
    ids.owner1 = o1.body.data._id;
    ids.owner2 = o2.body.data._id;

    const v1 = await auth(request(app).post('/api/vehicles')).send({
      owner: ids.owner1,
      registrationNumber: 'mh12 ab 1234',
      vehicleType: 'tempo',
      capacityKg: 2500,
      currentLocation: 'Pune',
      preferredRoutes: [{ from: 'Pune', to: 'Mumbai' }],
    });
    expect(v1.status).toBe(201);
    expect(v1.body.data.registrationNumber).toBe('MH12AB1234');
    ids.vehicle1 = v1.body.data._id;

    const dup = await auth(request(app).post('/api/vehicles')).send({ owner: ids.owner2, registrationNumber: 'MH12AB1234', vehicleType: 'tempo', capacityKg: 900 });
    expect(dup.status).toBe(409);

    const v2 = await auth(request(app).post('/api/vehicles')).send({ owner: ids.owner2, registrationNumber: 'MH04JK7890', vehicleType: 'tempo', capacityKg: 1500, currentLocation: 'Mumbai' });
    ids.vehicle2 = v2.body.data._id;

    const small = await auth(request(app).post('/api/vehicles')).send({ owner: ids.owner2, registrationNumber: 'MH04XY0001', vehicleType: 'mini_truck', capacityKg: 500, currentLocation: 'Pune' });
    ids.small = small.body.data._id;
  });

  // ---------------- Booking ----------------
  test('creates a booking with a unique booking ID and no profit until owner price is known', async () => {
    const res = await auth(request(app).post('/api/bookings')).send({
      customer: ids.customer,
      pickup: { city: 'Pune', address: 'Market Yard' },
      destination: { city: 'Mumbai', contactName: 'Asha', contactPhone: '9811111111' },
      parcel: { description: 'Electronics cartons', count: 12, weightKg: 1200 },
      customerPrice: 3800,
    });
    expect(res.status).toBe(201);
    expect(res.body.data.bookingId).toMatch(/^TL\d{4}-\d{5}$/);
    expect(res.body.data.status).toBe('pending');
    expect(res.body.data.expectedProfit).toBeNull();
    ids.booking = res.body.data._id;
    ids.bookingCode = res.body.data.bookingId;

    const second = await auth(request(app).post('/api/bookings')).send({
      customer: ids.customer,
      pickup: { city: 'Pune' },
      destination: { city: 'Satara' },
      parcel: { description: 'Sacks', weightKg: 300 },
      customerPrice: 2600,
      ownerPrice: 2000,
    });
    expect(second.body.data.bookingId).not.toBe(ids.bookingCode);
    expect(second.body.data.expectedProfit).toBe(600);
    ids.booking2 = second.body.data._id;
  });

  test('rejects skipping lifecycle steps', async () => {
    const res = await auth(request(app).patch(`/api/bookings/${ids.booking}/status`)).send({ status: 'picked_up' });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/Cannot change booking/);
  });

  test('smart matching ranks the best vehicle first and excludes ones that are too small', async () => {
    const res = await auth(request(app).get(`/api/bookings/${ids.booking}/matches`));
    expect(res.status).toBe(200);
    const regs = res.body.data.map((m) => m.vehicle.registrationNumber);
    expect(regs[0]).toBe('MH12AB1234');
    expect(regs).not.toContain('MH04XY0001'); // 500 kg < 1200 kg
    expect(res.body.data[0].reasons.length).toBeGreaterThan(0);
  });

  test('refuses to assign an undersized vehicle', async () => {
    const res = await auth(request(app).post(`/api/bookings/${ids.booking}/assign`)).send({ vehicleId: ids.small, agreedCost: 3000 });
    expect(res.status).toBe(400);
  });

  test('assigns a vehicle: booking assigned, owner price set, vehicle on trip', async () => {
    const res = await auth(request(app).post(`/api/bookings/${ids.booking}/assign`)).send({ vehicleId: ids.vehicle1, agreedCost: 3000 });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('assigned');
    expect(res.body.data.ownerPrice).toBe(3000);
    expect(res.body.data.expectedProfit).toBe(800);
    const v = await Vehicle.findById(ids.vehicle1);
    expect(v.availability).toBe('on_trip');
    expect(String(v.currentBooking)).toBe(ids.booking);
  });

  test('the same vehicle cannot be assigned to two bookings', async () => {
    const res = await auth(request(app).post(`/api/bookings/${ids.booking2}/assign`)).send({ vehicleId: ids.vehicle1, agreedCost: 2000 });
    expect(res.status).toBe(409);
  });

  test('re-assignment requires a reason, frees the old vehicle and keeps history', async () => {
    const noReason = await auth(request(app).post(`/api/bookings/${ids.booking}/assign`)).send({ vehicleId: ids.vehicle2, agreedCost: 3100 });
    expect(noReason.status).toBe(400);

    const res = await auth(request(app).post(`/api/bookings/${ids.booking}/assign`)).send({ vehicleId: ids.vehicle2, agreedCost: 3100, reason: 'Breakdown' });
    expect(res.status).toBe(200);
    expect(res.body.data.ownerPrice).toBe(3100);
    expect(String(res.body.data.owner)).toBe(ids.owner2);

    const [old, now] = await Promise.all([Vehicle.findById(ids.vehicle1), Vehicle.findById(ids.vehicle2)]);
    expect(old.availability).toBe('available');
    expect(old.currentBooking).toBeNull();
    expect(now.availability).toBe('on_trip');

    const history = await Assignment.find({ booking: ids.booking }).sort({ assignedAt: 1 });
    expect(history.map((a) => a.status)).toEqual(['replaced', 'active']);
    expect(history[0].endReason).toBe('Breakdown');
  });

  test('updating the owner price on the booking keeps the assignment in sync', async () => {
    const res = await auth(request(app).put(`/api/bookings/${ids.booking}`)).send({ ownerPrice: 3000 });
    expect(res.status).toBe(200);
    expect(res.body.data.expectedProfit).toBe(800);
    const active = await Assignment.findOne({ booking: ids.booking, status: 'active' });
    expect(active.agreedCost).toBe(3000);
  });

  // ---------------- Payments ----------------
  test('records partial customer payments and blocks overpayment', async () => {
    const p1 = await auth(request(app).post('/api/payments')).send({ booking: ids.booking, direction: 'received', amount: 1800, method: 'upi', reference: 'UTR1' });
    expect(p1.status).toBe(201);
    ids.payment1 = p1.body.data._id;

    const over = await auth(request(app).post('/api/payments')).send({ booking: ids.booking, direction: 'received', amount: 2000.01, method: 'cash' });
    expect(over.status).toBe(400);

    const p2 = await auth(request(app).post('/api/payments')).send({ booking: ids.booking, direction: 'received', amount: 2000, method: 'cash' });
    expect(p2.status).toBe(201);
  });

  test('records owner payment and computes outstanding payables', async () => {
    const p = await auth(request(app).post('/api/payments')).send({ booking: ids.booking, direction: 'paid', amount: 2000, method: 'bank_transfer' });
    expect(p.status).toBe(201);
    expect(String(p.body.data.owner)).toBe(ids.owner2);

    const out = await auth(request(app).get('/api/payments/outstanding').query({ type: 'payables' }));
    expect(out.body.data.totalOutstanding).toBe(1000);
    expect(out.body.data.items[0].outstanding).toBe(1000);
  });

  test('voiding a payment recalculates the booking totals', async () => {
    const v = await auth(request(app).post(`/api/payments/${ids.payment1}/void`)).send({ reason: 'Entered twice' });
    expect(v.status).toBe(200);
    const detail = await auth(request(app).get(`/api/bookings/${ids.booking}`));
    expect(detail.body.data.booking.paymentSummary.customerPaid).toBe(2000);
    const again = await auth(request(app).post(`/api/payments/${ids.payment1}/void`)).send({ reason: 'x' });
    expect(again.status).toBe(400);
  });

  // ---------------- Delivery ----------------
  test('picks up, moves in transit and confirms delivery (JSON, no photo)', async () => {
    expect((await auth(request(app).patch(`/api/bookings/${ids.booking}/status`)).send({ status: 'picked_up' })).status).toBe(200);
    expect((await auth(request(app).patch(`/api/bookings/${ids.booking}/status`)).send({ status: 'in_transit' })).status).toBe(200);

    const res = await auth(request(app).post(`/api/bookings/${ids.booking}/deliver`)).send({ recipientName: 'Asha', notes: 'All good' });
    expect(res.status).toBe(200);
    expect(res.body.data.booking.status).toBe('delivered');
    expect(res.body.data.proof.recipientName).toBe('Asha');

    const v = await Vehicle.findById(ids.vehicle2);
    expect(v.availability).toBe('available');
    expect(v.currentLocation).toBe('Mumbai');
    const active = await Assignment.findOne({ booking: ids.booking }).sort({ assignedAt: -1 });
    expect(active.status).toBe('completed');
  });

  test('delivery accepts multipart form data and warns when a photo cannot be stored', async () => {
    const b = await auth(request(app).post('/api/bookings')).send({
      customer: ids.customer,
      pickup: { city: 'Mumbai' },
      destination: { city: 'Pune' },
      parcel: { description: 'Furniture', weightKg: 400 },
      customerPrice: 5000,
    });
    const id = b.body.data._id;
    await auth(request(app).post(`/api/bookings/${id}/assign`)).send({ vehicleId: ids.vehicle2, agreedCost: 4000 });
    await auth(request(app).patch(`/api/bookings/${id}/status`)).send({ status: 'picked_up' });

    const res = await auth(request(app).post(`/api/bookings/${id}/deliver`))
      .field('recipientName', 'Farhan')
      .attach('photo', Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0]), { filename: 'proof.jpg', contentType: 'image/jpeg' });
    expect(res.status).toBe(200);
    expect(res.body.data.booking.status).toBe('delivered');
    expect(res.body.data.warning).toMatch(/Cloudinary is not configured/);
    ids.booking3 = id;
  });

  test('cannot cancel a delivered booking', async () => {
    const res = await auth(request(app).post(`/api/bookings/${ids.booking}/cancel`)).send({ reason: 'oops' });
    expect(res.status).toBe(400);
  });

  // ---------------- Cancellation ----------------
  test('cancelling a booking releases its vehicle and only refunds are allowed afterwards', async () => {
    await auth(request(app).post(`/api/bookings/${ids.booking2}/assign`)).send({ vehicleId: ids.vehicle1, agreedCost: 2000 });
    await auth(request(app).post('/api/payments')).send({ booking: ids.booking2, direction: 'received', amount: 500, method: 'cash' });

    const res = await auth(request(app).post(`/api/bookings/${ids.booking2}/cancel`)).send({ reason: 'Customer postponed' });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('cancelled');
    expect((await Vehicle.findById(ids.vehicle1)).availability).toBe('available');

    const pay = await auth(request(app).post('/api/payments')).send({ booking: ids.booking2, direction: 'received', amount: 100, method: 'cash' });
    expect(pay.status).toBe(400);
    const refund = await auth(request(app).post('/api/payments')).send({ booking: ids.booking2, direction: 'received', kind: 'refund', amount: 500, method: 'cash' });
    expect(refund.status).toBe(201);
  });

  test('a customer with bookings is deactivated instead of deleted', async () => {
    const res = await auth(request(app).delete(`/api/customers/${ids.customer}`));
    expect(res.body.data).toEqual({ deleted: false, deactivated: true });
    const blocked = await auth(request(app).post('/api/bookings')).send({
      customer: ids.customer,
      pickup: { city: 'Pune' },
      destination: { city: 'Mumbai' },
      parcel: { description: 'x' },
      customerPrice: 100,
    });
    expect(blocked.status).toBe(400);
    await auth(request(app).patch(`/api/customers/${ids.customer}/status`)).send({ isActive: true });
  });

  // ---------------- Dashboard & reports ----------------
  test('dashboard figures exclude cancelled bookings and match the payments', async () => {
    const res = await auth(request(app).get('/api/dashboard'));
    expect(res.status).toBe(200);
    const { counts, financials, monthly, recentBookings, recentActivity } = res.body.data;
    expect(counts.bookings).toMatchObject({ total: 3, delivered: 2, cancelled: 1, pending: 0 });
    // Delivered: booking1 3800/3000 and booking3 5000/4000. Cancelled booking2 excluded.
    expect(financials.revenue).toBe(8800);
    expect(financials.expenses).toBe(7000);
    expect(financials.expectedProfit).toBe(1800);
    // Cash: received 2000 (booking1, after void); paid 2000 to owner. booking2 cash excluded (cancelled).
    expect(financials.received).toBe(2000);
    expect(financials.paidOut).toBe(2000);
    expect(financials.realizedProfit).toBe(0);
    expect(financials.receivables).toBe(1800 + 5000);
    expect(financials.payables).toBe(1000 + 4000);
    expect(monthly).toHaveLength(12);
    expect(recentBookings.length).toBe(3);
    expect(recentActivity.length).toBeGreaterThan(0);
    expect(await ActivityLog.countDocuments()).toBeGreaterThan(5);
  });

  test('report summary and CSV export', async () => {
    const res = await auth(request(app).get('/api/reports/summary').query({ groupBy: 'month' }));
    expect(res.status).toBe(200);
    expect(res.body.data.totals.revenue).toBe(8800);
    expect(res.body.data.totals.cashRealizedProfit).toBe(0);
    expect(res.body.data.rows.length).toBeGreaterThanOrEqual(12);

    const csv = await auth(request(app).get('/api/reports/export').query({ type: 'bookings', groupBy: 'month' }));
    expect(csv.status).toBe(200);
    expect(csv.headers['content-type']).toMatch(/text\/csv/);
    expect(csv.headers['content-disposition']).toMatch(/attachment; filename="tempolink-bookings-/);
    const lines = csv.text.replace(/^\uFEFF/, '').split('\r\n');
    expect(lines[0]).toMatch(/^Booking ID,Booking Date,Status,Customer/);
    expect(lines).toHaveLength(4);

    for (const type of ['summary', 'payments', 'receivables', 'payables']) {
      const r = await auth(request(app).get('/api/reports/export').query({ type }));
      expect(r.status).toBe(200);
    }
    const bad = await auth(request(app).get('/api/reports/export').query({ type: 'secrets' }));
    expect(bad.status).toBe(400);
  });

  // ---------------- Public tracking ----------------
  test('public tracking shows progress but no private or financial data', async () => {
    const res = await request(app).get(`/api/track/${ids.bookingCode.toLowerCase()}`);
    expect(res.status).toBe(200);
    const body = JSON.stringify(res.body.data);
    expect(res.body.data).toMatchObject({ bookingId: ids.bookingCode, status: 'delivered', from: 'Pune', to: 'Mumbai' });
    expect(res.body.data.timeline.map((t) => t.status)).toEqual(['pending', 'assigned', 'assigned', 'picked_up', 'in_transit', 'delivered']);
    for (const secret of ['3800', '3000', 'Deshmukh', '9822012345', 'Asha', '9811111111', 'customerPrice', 'owner', 'Market Yard']) {
      expect(body).not.toContain(secret);
    }
    const missing = await request(app).get('/api/track/TL0000-99999');
    expect(missing.status).toBe(404);
  });

  // ---------------- Vehicles safety ----------------
  test('vehicles with trip history are deactivated, not deleted', async () => {
    const res = await auth(request(app).delete(`/api/vehicles/${ids.vehicle1}`));
    expect(res.body.data.deactivated).toBe(true);
    const unused = await auth(request(app).delete(`/api/vehicles/${ids.small}`));
    expect(unused.body.data.deleted).toBe(true);
  });

  test('changing the password invalidates older tokens', async () => {
    await new Promise((r) => setTimeout(r, 2100)); // JWT iat has 1-second resolution
    const res = await auth(request(app).put('/api/auth/password')).send({ currentPassword: ADMIN.password, newPassword: 'NewPassw0rd' });
    expect(res.status).toBe(200);
    const fresh = res.body.data.token;
    const old = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(old.status).toBe(401);
    const ok = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${fresh}`);
    expect(ok.status).toBe(200);
  });
});
