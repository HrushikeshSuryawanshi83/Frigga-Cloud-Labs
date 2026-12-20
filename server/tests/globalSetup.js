 
/**
 * Provides a MongoDB for integration tests:
 *   1. MONGODB_URI_TEST if you set it (e.g. a local mongod or a throw-away Atlas DB), otherwise
 *   2. an in-memory MongoDB via mongodb-memory-server (downloads a mongod binary
 *      on first run, ~70 MB, then caches it).
 * If neither is possible, DB-backed suites are reported as SKIPPED (never as passed).
 */
module.exports = async () => {
  if (process.env.MONGODB_URI_TEST) {
    console.log('\n[tests] Using MONGODB_URI_TEST for integration tests');
    return;
  }
  try {
    const { MongoMemoryServer } = require('mongodb-memory-server-core');
    const mongod = await MongoMemoryServer.create();
    globalThis.__MONGOD__ = mongod;
    process.env.MONGODB_URI_TEST = mongod.getUri();
    console.log('\n[tests] In-memory MongoDB started');
  } catch (err) {
    process.env.TEMPOLINK_SKIP_DB = '1';
    console.warn(
      `\n[tests] Could not start an in-memory MongoDB (${err.message.split('\n')[0]}).\n` +
        '        Integration suites will be SKIPPED. Connect to the internet for the first run,\n' +
        '        or set MONGODB_URI_TEST to a disposable database.\n'
    );
  }
};
