const asyncHandler = require('../utils/asyncHandler');
const { getPublicTracking } = require('../services/bookingService');
const { isCloudinaryConfigured } = require('../config/cloudinary');

const track = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await getPublicTracking(req.params.bookingId) });
});

const health = (req, res) => {
  res.json({ success: true, data: { status: 'ok', uptime: Math.round(process.uptime()) } });
};

const config = (req, res) => {
  res.json({ success: true, data: { uploadsEnabled: isCloudinaryConfigured } });
};

module.exports = { track, health, config };
