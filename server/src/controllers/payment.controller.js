const asyncHandler = require('../utils/asyncHandler');
const paymentService = require('../services/paymentService');

const list = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await paymentService.listPayments(req.query) });
});

const create = asyncHandler(async (req, res) => {
  const payment = await paymentService.createPayment(req.body, req.user);
  res.status(201).json({ success: true, data: payment, message: 'Payment recorded' });
});

const voidOne = asyncHandler(async (req, res) => {
  const payment = await paymentService.voidPayment(req.params.id, req.body.reason, req.user);
  res.json({ success: true, data: payment, message: 'Payment voided' });
});

const outstanding = asyncHandler(async (req, res) => {
  const type = req.query.type === 'payables' ? 'payables' : 'receivables';
  res.json({ success: true, data: await paymentService.outstanding(type, req.query) });
});

module.exports = { list, create, voidOne, outstanding };
