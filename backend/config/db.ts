import mongoose from 'mongoose';
import { serverEnv } from './env.ts';

mongoose.set('strictQuery', true);
mongoose.set('sanitizeFilter', true);

let connectPromise: Promise<typeof mongoose> | null = null;

export function isDatabaseConnected(): boolean {
  return mongoose.connection.readyState === 1;
}

export async function connectDatabase(): Promise<boolean> {
  if (!serverEnv.mongodbUri) {
    console.warn(
      '[WebControl DB] MONGODB_URI is not configured. Database-backed routes will return 503 until set in backend/.env or environment secrets.'
    );
    return false;
  }

  if (isDatabaseConnected()) {
    return true;
  }

  if (!connectPromise) {
    connectPromise = mongoose.connect(serverEnv.mongodbUri, {
      dbName: serverEnv.mongodbDbName,
      maxPoolSize: 15,
      serverSelectionTimeoutMS: 6000,
      socketTimeoutMS: 30000,
      autoIndex: serverEnv.nodeEnv !== 'production',
    });
  }

  try {
    await connectPromise;
    console.log(`[WebControl DB] Connected to MongoDB database "${serverEnv.mongodbDbName}".`);
    return true;
  } catch (err) {
    connectPromise = null;
    console.error('[WebControl DB] Connection failed:', (err as Error).message);
    return false;
  }
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    connectPromise = null;
  }
}
