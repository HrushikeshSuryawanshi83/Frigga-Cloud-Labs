const { env, assertRequiredEnv } = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const { createApp } = require('./app');
const { isCloudinaryConfigured } = require('./config/cloudinary');

async function start() {
  try {
    assertRequiredEnv();
    await connectDB(env.mongoUri);
    console.log('✓ MongoDB connected');
  } catch (err) {
    console.error(`✗ Startup failed: ${err.message}`);
    process.exit(1);
  }

  if (!isCloudinaryConfigured) {
    console.log('i Cloudinary not configured: delivery photos are disabled (everything else works).');
  }

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`✓ TempoLink API listening on http://localhost:${env.port}/api (${env.nodeEnv})`);
  });

  const shutdown = async (signal) => {
    console.log(`\n${signal} received, shutting down...`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('unhandledRejection', (reason) => console.error('Unhandled rejection:', reason));
}

start();
