import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from './logger.js';

interface MemoryServerLike {
  getUri(): string;
  stop(): Promise<boolean>;
}

let memoryServer: MemoryServerLike | null = null;
let isUsingMemoryDb = false;

export function getDbStatus(): { connected: boolean; mode: 'atlas' | 'memory' | 'disconnected' } {
  const readyState = mongoose.connection.readyState;
  if (readyState !== 1) return { connected: false, mode: 'disconnected' };
  return { connected: true, mode: isUsingMemoryDb ? 'memory' : 'atlas' };
}

export async function connectDatabase(): Promise<void> {
  if (mongoose.connection.readyState === 1) return;

  mongoose.set('strictQuery', true);
  mongoose.set('sanitizeFilter', false); // We perform explicit sanitization & Zod validation

  const shouldUseMemory = env.NODE_ENV === 'test' || env.USE_MEMORY_DB || (!env.MONGODB_URI && env.NODE_ENV !== 'production');

  if (shouldUseMemory) {
    logger.info('Starting in-memory MongoDB server for local development/testing...');
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create({
      instance: {
        dbName: 'yatra_mitra',
      },
    });
    const uri = memoryServer.getUri();
    await mongoose.connect(uri, {
      dbName: 'yatra_mitra',
      autoIndex: true,
    });
    isUsingMemoryDb = true;
    logger.warn('Connected to in-memory MongoDB (ephemeral demo data; configure MONGODB_URI for MongoDB Atlas).');
    return;
  }

  if (!env.MONGODB_URI) {
    throw new Error('MONGODB_URI is required when USE_MEMORY_DB is false.');
  }

  await mongoose.connect(env.MONGODB_URI, {
    autoIndex: env.NODE_ENV !== 'production',
    serverSelectionTimeoutMS: 10000,
    maxPoolSize: 20,
  });
  isUsingMemoryDb = false;
  logger.info('Connected to MongoDB database.');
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
