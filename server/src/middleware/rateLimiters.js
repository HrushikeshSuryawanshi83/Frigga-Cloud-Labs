const rateLimit = require('express-rate-limit');
const { env } = require('../config/env');

const common = {
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => env.isTest,
  message: { success: false, message: 'Too many requests, please try again later.' },
};

const apiLimiter = rateLimit({ ...common, windowMs: 15 * 60 * 1000, limit: 1000 });

const loginLimiter = rateLimit({
  ...common,
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  message: { success: false, message: 'Too many login attempts. Try again in 15 minutes.' },
});

const trackingLimiter = rateLimit({ ...common, windowMs: 60 * 1000, limit: 30 });

module.exports = { apiLimiter, loginLimiter, trackingLimiter };
