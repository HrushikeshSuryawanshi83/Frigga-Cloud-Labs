const mongoose = require('mongoose');

const dbAvailable = !process.env.TEMPOLINK_SKIP_DB && Boolean(process.env.MONGODB_URI_TEST);

/** describe() when a test DB is available, describe.skip() otherwise (shows as skipped). */
const describeDb = dbAvailable ? describe : describe.skip;

async function connectTestDb(name) {
  if (process.env.NODE_ENV !== 'test') throw new Error('Refusing to connect: NODE_ENV is not "test"');
  await mongoose.connect(process.env.MONGODB_URI_TEST, { dbName: `tempolink_test_${name}` });
  await mongoose.connection.db.dropDatabase();
  await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
}

async function closeTestDb() {
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.db.dropDatabase();
    await mongoose.disconnect();
  }
}

module.exports = { describeDb, connectTestDb, closeTestDb, dbAvailable };
