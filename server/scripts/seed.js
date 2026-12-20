 
/**
 * Usage (from the project root):
 *   npm run seed                 -> create the initial admin account (idempotent)
 *   npm run seed:demo            -> admin + realistic demo data (only into an empty database)
 *   npm run seed -- --reset-password   -> reset the admin password to ADMIN_PASSWORD (or a new random one)
 *
 * Admin credentials come from ADMIN_EMAIL / ADMIN_PASSWORD in the root .env.
 * Nothing is hardcoded: if ADMIN_PASSWORD is empty a strong password is
 * generated and printed ONCE.
 */
const crypto = require('crypto');
const { env, assertRequiredEnv } = require('../src/config/env');
const { connectDB, disconnectDB } = require('../src/config/db');
const { User, Customer, VehicleOwner, Vehicle, Booking } = require('../src/models');
const bookingService = require('../src/services/bookingService');
const paymentService = require('../src/services/paymentService');

const args = new Set(process.argv.slice(2));

function generatePassword() {
  // 16 url-safe chars + guaranteed letter and digit
  return `${crypto.randomBytes(12).toString('base64url')}a7`;
}

async function seedAdmin() {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const name = (process.env.ADMIN_NAME || 'TempoLink Admin').trim();
  if (!email) throw new Error('Set ADMIN_EMAIL in the root .env before seeding.');

  let password = process.env.ADMIN_PASSWORD || '';
  const generated = !password;
  if (generated) password = generatePassword();
  if (password.length < 8) throw new Error('ADMIN_PASSWORD must be at least 8 characters.');

  const existing = await User.findOne({ email }).select('+password');
  if (existing && !args.has('--reset-password')) {
    console.log(`✓ Admin ${email} already exists (use "npm run seed -- --reset-password" to reset).`);
    return existing;
  }

  let user;
  if (existing) {
    existing.password = password;
    existing.isActive = true;
    user = await existing.save();
    console.log(`✓ Password reset for admin ${email}`);
  } else {
    user = await User.create({ name, email, password, role: 'admin' });
    console.log(`✓ Admin created: ${email}`);
  }
  if (generated) {
    console.log('\n  ┌──────────────────────────────────────────────────────────┐');
    console.log(`  │  Generated admin password: ${password.padEnd(30)}│`);
    console.log('  │  Copy it now - it will not be shown again.               │');
    console.log('  └──────────────────────────────────────────────────────────┘\n');
  }
  return user;
}

const daysAgo = (n) => new Date(Date.now() - n * 24 * 60 * 60 * 1000);
const pick = (arr, i) => arr[i % arr.length];

async function seedDemo(admin) {
  if ((await Booking.estimatedDocumentCount()) > 0) {
    console.log('i Bookings already exist - skipping demo data so nothing is duplicated.');
    return;
  }
  console.log('… Creating demo data');

  const customers = await Customer.insertMany([
    { type: 'business', name: 'Rohit Deshmukh', businessName: 'Deshmukh Traders', gstin: '27ABCDE1234F1Z5', phone: '9822012345', email: 'rohit@deshmukhtraders.in', address: { line: 'Market Yard', city: 'Pune', state: 'Maharashtra', pincode: '411037' } },
    { type: 'business', name: 'Sneha Kulkarni', businessName: 'Kulkarni Electronics', phone: '9890011122', address: { line: 'Laxmi Road', city: 'Pune', state: 'Maharashtra', pincode: '411030' } },
    { type: 'individual', name: 'Amit Patil', phone: '9765012340', address: { city: 'Satara', state: 'Maharashtra' } },
    { type: 'business', name: 'Farhan Shaikh', businessName: 'Shaikh Furniture House', phone: '9011223344', address: { city: 'Mumbai', state: 'Maharashtra' } },
    { type: 'individual', name: 'Priya Joshi', phone: '9423456789', address: { city: 'Nashik', state: 'Maharashtra' } },
    { type: 'business', name: 'Vikas Jain', businessName: 'Jain Agro Supplies', phone: '9370098765', address: { city: 'Ahmednagar', state: 'Maharashtra' } },
  ].map((c) => ({ ...c, createdBy: admin._id })));

  const owners = await VehicleOwner.insertMany([
    { name: 'Santosh Jadhav', phone: '9850123456', upiId: 'santosh.jadhav@okaxis', address: { city: 'Pune' }, preferredRoutes: [{ from: 'Pune', to: 'Mumbai' }, { from: 'Pune', to: 'Satara' }] },
    { name: 'Ganesh Pawar', phone: '9822987654', upiId: 'ganeshpawar@ybl', address: { city: 'Pune' }, preferredRoutes: [{ from: 'Pune', to: 'Nashik' }] },
    { name: 'Imran Khan', phone: '9960112233', address: { city: 'Mumbai' }, preferredRoutes: [{ from: 'Mumbai', to: 'Pune' }, { from: 'Mumbai', to: 'Nashik' }] },
    { name: 'Dattatray More', phone: '9421234567', upiId: 'dmore@oksbi', address: { city: 'Satara' }, preferredRoutes: [{ from: 'Satara', to: 'Kolhapur' }] },
  ].map((o) => ({ ...o, createdBy: admin._id })));

  const vehicles = await Vehicle.insertMany([
    { owner: owners[0]._id, registrationNumber: 'MH12AB1234', vehicleType: 'tempo', model: 'Tata 407', capacityKg: 2500, currentLocation: 'Pune', preferredRoutes: [{ from: 'Pune', to: 'Mumbai' }] },
    { owner: owners[0]._id, registrationNumber: 'MH12CD5678', vehicleType: 'pickup', model: 'Mahindra Bolero Pickup', capacityKg: 1500, currentLocation: 'Pune', preferredRoutes: [{ from: 'Pune', to: 'Satara' }] },
    { owner: owners[1]._id, registrationNumber: 'MH14EF9012', vehicleType: 'mini_truck', model: 'Tata Ace Gold', capacityKg: 750, currentLocation: 'Pune', preferredRoutes: [{ from: 'Pune', to: 'Nashik' }] },
    { owner: owners[1]._id, registrationNumber: 'MH14GH3456', vehicleType: 'truck', model: 'Eicher Pro 2049', capacityKg: 5000, currentLocation: 'Nashik', preferredRoutes: [{ from: 'Nashik', to: 'Pune' }] },
    { owner: owners[2]._id, registrationNumber: 'MH04JK7890', vehicleType: 'tempo', model: 'Ashok Leyland Dost', capacityKg: 1250, currentLocation: 'Mumbai', preferredRoutes: [{ from: 'Mumbai', to: 'Pune' }] },
    { owner: owners[2]._id, registrationNumber: 'MH04LM2468', vehicleType: 'container', model: 'Tata LPT 1109', capacityKg: 7000, currentLocation: 'Mumbai', preferredRoutes: [{ from: 'Mumbai', to: 'Nashik' }] },
    { owner: owners[3]._id, registrationNumber: 'MH11NP1357', vehicleType: 'tempo', model: 'Tata 407', capacityKg: 2500, currentLocation: 'Satara', preferredRoutes: [{ from: 'Satara', to: 'Kolhapur' }] },
  ].map((v) => ({ ...v, createdBy: admin._id })));

  const routes = [
    ['Pune', 'Mumbai', 'Electronics cartons', 3800, 3000],
    ['Pune', 'Satara', 'Grain sacks', 2600, 2000],
    ['Pune', 'Nashik', 'Hardware boxes', 4200, 3300],
    ['Mumbai', 'Pune', 'Furniture', 5200, 4100],
    ['Satara', 'Kolhapur', 'Agricultural produce', 3100, 2450],
    ['Nashik', 'Pune', 'Onion sacks', 6800, 5600],
    ['Mumbai', 'Nashik', 'Industrial spares', 9500, 7800],
  ];

  // Lifecycle plan for each demo booking: final status reached
  const plan = [
    'delivered', 'delivered', 'delivered', 'delivered', 'delivered', 'delivered', 'cancelled', 'delivered',
    'delivered', 'delivered', 'delivered', 'delivered', 'delivered', 'delivered', 'delivered', 'cancelled',
    'delivered', 'delivered', 'in_transit', 'picked_up', 'assigned', 'pending', 'pending', 'pending',
  ];

  for (let i = 0; i < plan.length; i += 1) {
    const [from, to, desc, cPrice, oPrice] = pick(routes, i);
    const age = Math.max(0, 170 - i * 7); // spread over ~6 months
    const bookingDate = daysAgo(age);
    const target = plan[i];
    const weight = [400, 900, 1200, 600, 1800, 2200, 3000][i % 7];

    const booking = await bookingService.createBooking(
      {
        customer: pick(customers, i)._id,
        pickup: { city: from, address: `${from} warehouse`, contactName: 'Store manager', contactPhone: '9800000000' },
        destination: { city: to, address: `${to} market`, contactName: 'Receiver', contactPhone: '9811111111' },
        parcel: { description: desc, count: 5 + (i % 20), weightKg: weight },
        vehicleRequirement: { minCapacityKg: 0 },
        bookingDate,
        expectedDeliveryDate: new Date(bookingDate.getTime() + 2 * 24 * 60 * 60 * 1000),
        customerPrice: cPrice + (i % 5) * 150,
      },
      admin
    );

    if (target === 'pending') continue;
    if (target === 'cancelled' && i % 2 === 0) {
      await bookingService.cancelBooking(booking._id, { reason: 'Customer postponed shipment' }, admin);
      continue;
    }

    // smallest free vehicle that fits the load
    const vehicle = await Vehicle.findOne({ availability: 'available', capacityKg: { $gte: weight } }).sort({ capacityKg: 1 });
    if (!vehicle) continue;

    await bookingService.assignVehicle(booking._id, { vehicleId: vehicle._id, agreedCost: oPrice + (i % 5) * 100 }, admin);
    if (target === 'cancelled') {
      await bookingService.cancelBooking(booking._id, { reason: 'Customer cancelled before pickup' }, admin);
      continue;
    }
    if (target === 'assigned') continue;
    await bookingService.updateStatus(booking._id, { status: 'picked_up' }, admin);
    if (target === 'picked_up') continue;
    await bookingService.updateStatus(booking._id, { status: 'in_transit' }, admin);

    const fresh = await Booking.findById(booking._id);
    // advance payment from customer on most bookings
    await paymentService.createPayment(
      { booking: fresh._id, direction: 'received', kind: 'payment', amount: Math.round(fresh.customerPrice * 0.5), method: 'upi', reference: `UPI${100000 + i}`, paidAt: bookingDate },
      admin
    );
    if (target === 'in_transit') continue;

    const deliveredAt = new Date(bookingDate.getTime() + 36 * 60 * 60 * 1000);
    await bookingService.deliverBooking(booking._id, { recipientName: 'Receiver', deliveredAt, notes: 'Delivered in good condition' }, null, admin);

    const after = await Booking.findById(booking._id);
    // Most delivered bookings are fully settled; a few stay partially paid (realistic receivables/payables)
    if (i % 4 !== 3) {
      await paymentService.createPayment(
        { booking: after._id, direction: 'received', kind: 'payment', amount: after.customerPrice - after.paymentSummary.customerPaid, method: i % 3 === 0 ? 'cash' : 'bank_transfer', paidAt: deliveredAt },
        admin
      );
    }
    if (i % 5 !== 4) {
      await paymentService.createPayment(
        { booking: after._id, direction: 'paid', kind: 'payment', amount: after.ownerPrice, method: i % 2 ? 'upi' : 'cash', paidAt: deliveredAt },
        admin
      );
    } else {
      await paymentService.createPayment(
        { booking: after._id, direction: 'paid', kind: 'payment', amount: Math.round(after.ownerPrice * 0.6), method: 'upi', paidAt: deliveredAt },
        admin
      );
    }
  }

  const count = await Booking.countDocuments();
  console.log(`✓ Demo data: ${customers.length} customers, ${owners.length} owners, ${vehicles.length} vehicles, ${count} bookings`);
}

(async () => {
  try {
    assertRequiredEnv();
    await connectDB(env.mongoUri);
    const admin = await seedAdmin();
    if (args.has('--demo')) await seedDemo(admin);
    console.log('✓ Seeding finished');
  } catch (err) {
    console.error(`✗ Seed failed: ${err.message}`);
    process.exitCode = 1;
  } finally {
    await disconnectDB().catch(() => {});
  }
})();
