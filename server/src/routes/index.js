const express = require('express');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth');
const { loginLimiter, trackingLimiter } = require('../middleware/rateLimiters');
const { uploadImage } = require('../middleware/upload');
const { z, idParams } = require('../validators/common');
const { loginSchema, changePasswordSchema } = require('../validators/auth.validators');
const party = require('../validators/party.validators');
const vehicleV = require('../validators/vehicle.validators');
const bookingV = require('../validators/booking.validators');
const paymentV = require('../validators/payment.validators');

const auth = require('../controllers/auth.controller');
const customers = require('../controllers/customer.controller');
const owners = require('../controllers/owner.controller');
const vehicles = require('../controllers/vehicle.controller');
const bookings = require('../controllers/booking.controller');
const payments = require('../controllers/payment.controller');
const insights = require('../controllers/insights.controller');
const pub = require('../controllers/public.controller');

const router = express.Router();
const id = validate({ params: idParams });

// ---------------- Public ----------------
router.get('/health', pub.health);
router.get('/config', pub.config);
router.get(
  '/track/:bookingId',
  trackingLimiter,
  validate({ params: z.object({ bookingId: z.string().trim().min(4).max(30).regex(/^[A-Za-z0-9-]+$/, 'Invalid booking ID') }) }),
  pub.track
);

// ---------------- Auth ----------------
router.post('/auth/login', loginLimiter, validate({ body: loginSchema }), auth.login);
router.get('/auth/me', protect, auth.me);
router.post('/auth/logout', protect, auth.logout);
router.put('/auth/password', protect, validate({ body: changePasswordSchema }), auth.changePassword);

// Everything below requires a valid JWT
router.use(protect);

// ---------------- Dashboard & reports ----------------
router.get('/dashboard', insights.dashboard);
router.get('/reports/summary', insights.reportSummary);
router.get('/reports/export', insights.reportExport);

// ---------------- Customers ----------------
router
  .route('/customers')
  .get(customers.list)
  .post(validate({ body: party.createCustomerSchema }), customers.create);
router
  .route('/customers/:id')
  .get(id, customers.getOne)
  .put(id, validate({ body: party.updateCustomerSchema }), customers.update)
  .delete(id, customers.remove);
router.patch('/customers/:id/status', id, validate({ body: party.statusSchema }), customers.setStatus);
router.get('/customers/:id/bookings', id, customers.bookings);

// ---------------- Vehicle owners ----------------
router
  .route('/owners')
  .get(owners.list)
  .post(validate({ body: party.createOwnerSchema }), owners.create);
router
  .route('/owners/:id')
  .get(id, owners.getOne)
  .put(id, validate({ body: party.updateOwnerSchema }), owners.update)
  .delete(id, owners.remove);
router.patch('/owners/:id/status', id, validate({ body: party.statusSchema }), owners.setStatus);
router.get('/owners/:id/payments', id, owners.payments);
router.get('/owners/:id/assignments', id, owners.assignments);

// ---------------- Vehicles ----------------
router
  .route('/vehicles')
  .get(vehicles.list)
  .post(validate({ body: vehicleV.createVehicleSchema }), vehicles.create);
router
  .route('/vehicles/:id')
  .get(id, vehicles.getOne)
  .put(id, validate({ body: vehicleV.updateVehicleSchema }), vehicles.update)
  .delete(id, vehicles.remove);
router.patch('/vehicles/:id/availability', id, validate({ body: vehicleV.availabilitySchema }), vehicles.setAvailability);
router.get('/vehicles/:id/history', id, vehicles.history);

// ---------------- Bookings ----------------
router
  .route('/bookings')
  .get(validate({ query: bookingV.bookingListQuery }), bookings.list)
  .post(validate({ body: bookingV.createBookingSchema }), bookings.create);
router
  .route('/bookings/:id')
  .get(id, bookings.getOne)
  .put(id, validate({ body: bookingV.updateBookingSchema }), bookings.update);
router.patch('/bookings/:id/status', id, validate({ body: bookingV.statusUpdateSchema }), bookings.updateStatus);
router.post('/bookings/:id/cancel', id, validate({ body: bookingV.cancelSchema }), bookings.cancel);
router.get('/bookings/:id/matches', id, bookings.matches);
router.post('/bookings/:id/assign', id, validate({ body: bookingV.assignSchema }), bookings.assign);
router.post(
  '/bookings/:id/deliver',
  id,
  uploadImage.single('photo'), // multipart/form-data; also accepts plain JSON without a photo
  validate({ body: bookingV.deliverSchema }),
  bookings.deliver
);

// ---------------- Payments ----------------
router
  .route('/payments')
  .get(payments.list)
  .post(validate({ body: paymentV.createPaymentSchema }), payments.create);
router.get('/payments/outstanding', payments.outstanding);
router.post('/payments/:id/void', id, validate({ body: paymentV.voidPaymentSchema }), payments.voidOne);

module.exports = router;
