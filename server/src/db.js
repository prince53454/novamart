import fs from 'node:fs';
import mongoose from 'mongoose';
import { env } from './config/env.js';

let memoryServer = null;

/**
 * Connect to MongoDB.
 * 1. MONGODB_URI if given.
 * 2. Local server on 127.0.0.1:27017.
 * 3. Embedded MongoDB (data kept in server/.data/mongo).
 */
export async function connectDB({ quiet = false } = {}) {
  const log = (...a) => !quiet && console.log(...a);

  if (env.MONGODB_URI) {
    await mongoose.connect(env.MONGODB_URI);
    log('[db] connected to MONGODB_URI');
    return mongoose.connection;
  }

  try {
    await mongoose.connect('mongodb://127.0.0.1:27017/novamart', { serverSelectionTimeoutMS: 1500 });
    log('[db] connected to local MongoDB on 127.0.0.1:27017');
    return mongoose.connection;
  } catch {
    /* fall through to embedded server */
  }

  const { MongoMemoryServer } = await import('mongodb-memory-server');
  fs.mkdirSync(env.MONGO_DB_PATH, { recursive: true });
  memoryServer = await MongoMemoryServer.create({
    instance: { dbName: 'novamart', dbPath: env.MONGO_DB_PATH, storageEngine: 'wiredTiger' },
  });
  await mongoose.connect(memoryServer.getUri('novamart'));
  log('[db] connected to embedded MongoDB at', env.MONGO_DB_PATH);
  return mongoose.connection;
}

export async function disconnectDB() {
  // Flush pending writes to disk before the embedded server stops.
  try {
    await mongoose.connection.db.admin().command({ fsync: 1 });
  } catch {
    /* not connected or not allowed */
  }
  await new Promise((resolve) => setTimeout(resolve, 1200));
  await mongoose.disconnect();
  if (memoryServer) await memoryServer.stop();
  memoryServer = null;
}
