const multer = require('multer');
const ApiError = require('../utils/ApiError');

const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];

// Keep files in memory and stream them straight to Cloudinary: nothing is
// written to the server's disk (important on ephemeral hosts like Render).
const uploadImage = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    if (ALLOWED.includes(file.mimetype)) return cb(null, true);
    return cb(ApiError.badRequest('Only JPEG, PNG, WEBP or HEIC images are allowed'));
  },
});

module.exports = { uploadImage };
