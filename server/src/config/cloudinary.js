const { v2: cloudinary } = require('cloudinary');
const { env } = require('./env');

const isCloudinaryConfigured = Boolean(
  env.cloudinary.cloudName && env.cloudinary.apiKey && env.cloudinary.apiSecret
);

if (isCloudinaryConfigured) {
  cloudinary.config({
    cloud_name: env.cloudinary.cloudName,
    api_key: env.cloudinary.apiKey,
    api_secret: env.cloudinary.apiSecret,
    secure: true,
  });
}

/**
 * Upload an in-memory image buffer. Resolves to { url, publicId }.
 */
function uploadImageBuffer(buffer, { folder = 'tempolink/delivery-proofs', publicId } = {}) {
  if (!isCloudinaryConfigured) {
    return Promise.reject(new Error('Cloudinary is not configured'));
  }
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, public_id: publicId, resource_type: 'image', overwrite: true },
      (error, result) => {
        if (error) return reject(error);
        return resolve({ url: result.secure_url, publicId: result.public_id });
      }
    );
    stream.end(buffer);
  });
}

module.exports = { isCloudinaryConfigured, uploadImageBuffer };
