import mongoose, { type ClientSession } from 'mongoose';
import { env } from './env.js';
import { logger } from './logger.js';

interface MemoryServerLike {
  getUri(): string;
  stop(): Promise<boolean>;
}

let memoryServer: MemoryServerLike | null = null;
let isUsingMemoryDb = false;
let listenersAttached = false;

export function getDbStatus(): { connected: boolean; mode: 'atlas' | 'memory' | 'disconnected'; readyState: number } {
  const readyState = mongoose.connection.readyState;
  if (readyState !== 1) return { connected: false, mode: 'disconnected', readyState };
  return { connected: true, mode: isUsingMemoryDb ? 'memory' : 'atlas', readyState };
}

export async function pingDatabase(): Promise<boolean> {
  try {
    if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) return false;
    await mongoose.connection.db.admin().ping();
    return true;
  } catch {
    return false;
  }
}

export async function supportsTransactions(): Promise<boolean> {
  try {
    if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) return false;
    const hello = await mongoose.connection.db.admin().command({ hello: 1 });
    return Boolean(hello?.setName);
  } catch {
    return false;
  }
}

/**
 * Executes a multi-document operation inside a MongoDB ACID transaction using `session.withTransaction()`.
 * Automatically aborts and rolls back on any thrown error.
 */
export async function runInTransaction<T>(fn: (session: ClientSession) => Promise<T>): Promise<T> {
  const session = await mongoose.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}

function attachConnectionListeners(): void {
  if (listenersAttached) return;
  listenersAttached = true;

  mongoose.connection.on('disconnected', () => {
    logger.warn('MongoDB connection lost (disconnected).');
  });
  mongoose.connection.on('reconnected', () => {
    logger.info('MongoDB connection restored (reconnected).');
  });
  mongoose.connection.on('error', (err) => {
    logger.error({ err: err.message }, 'MongoDB connection error event.');
  });
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function connectDatabase(): Promise<void> {
  if (mongoose.connection.readyState === 1) return;

  mongoose.set('strictQuery', true);
  mongoose.set('sanitizeFilter', false);
  attachConnectionListeners();

  const shouldUseMemory =
    env.NODE_ENV === 'test' ||
    (env.NODE_ENV !== 'production' && (env.USE_MEMORY_DB || !env.MONGODB_URI));

  if (shouldUseMemory) {
    logger.info('Starting in-memory MongoDB Replica Set for local development/testing...');
    const { MongoMemoryReplSet } = await import('mongodb-memory-server');
    const replSet = await MongoMemoryReplSet.create({
      replSet: { count: 1, dbName: 'yatra_mitra', storageEngine: 'wiredTiger' },
    });
    memoryServer = replSet;
    const uri = replSet.getUri();
    await mongoose.connect(uri, {
      dbName: 'yatra_mitra',
      autoIndex: true,
    });
    isUsingMemoryDb = true;
    logger.warn('Connected to in-memory MongoDB Replica Set (ephemeral demo data; configure MONGODB_URI for MongoDB Atlas).');
    return;
  }

  if (!env.MONGODB_URI) {
    throw new Error('MONGODB_URI is required when USE_MEMORY_DB is false.');
  }

  const maxAttempts = env.NODE_ENV === 'production' ? 5 : 3;
  let lastError: unknown = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await mongoose.connect(env.MONGODB_URI, {
        autoIndex: env.NODE_ENV !== 'production',
        serverSelectionTimeoutMS: 10000,
        socketTimeoutMS: 45000,
        connectTimeoutMS: 10000,
        maxPoolSize: 25,
        minPoolSize: 2,
        retryWrites: true,
      });
      isUsingMemoryDb = false;
      logger.info({ attempt }, 'Connected to MongoDB database.');
      return;
    } catch (err) {
      lastError = err;
      const delayMs = Math.min(1000 * 2 ** (attempt - 1), 10000);
      logger.warn(
        { attempt, maxAttempts, retryInMs: delayMs, reason: err instanceof Error ? err.message : 'Unknown error' },
        'MongoDB connection attempt failed; retrying...'
      );
      if (attempt < maxAttempts) {
        await sleep(delayMs);
      }
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Failed to connect to MongoDB after retries.');
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
  isUsingMemoryDb = false;
}
