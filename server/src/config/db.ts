import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { Restaurant } from '../models/Restaurant.js';
import { seedDatabaseData } from './seed.js';
import path from 'path';
import fs from 'fs';

dotenv.config();

let mongoServer: MongoMemoryServer | null = null;

export const connectDB = async (): Promise<string> => {
  let mongoUri = process.env.MONGO_URI;
  const isProduction = process.env.NODE_ENV === 'production';

  try {
    if (!mongoUri) {
      throw new Error('No MONGO_URI provided');
    }
    await mongoose.connect(mongoUri);
    console.log('Connected to MongoDB successfully.');
  } catch (err: any) {
    if (isProduction) {
      console.error('FATAL: MongoDB connection failed in production. MONGO_URI is mandatory.', err.message || err);
      process.exit(1);
    }

    console.log('Local MongoDB connection failed. Starting embedded MongoMemoryServer...');
    try {
      const usePersistent = !process.argv.some(arg => arg.includes('test'));
      let serverOpts: any = {};
      if (usePersistent) {
        const dbDir = path.resolve(process.cwd(), '.mongo_data');
        if (!fs.existsSync(dbDir)) {
          fs.mkdirSync(dbDir, { recursive: true });
        }
        serverOpts.instance = { dbPath: dbDir };
      }
      mongoServer = await MongoMemoryServer.create(serverOpts);
      mongoUri = mongoServer.getUri();
      await mongoose.connect(mongoUri);
      console.log('Connected to embedded MongoMemoryServer successfully at:', mongoUri);
    } catch (memErr) {
      try {
        mongoServer = await MongoMemoryServer.create();
        mongoUri = mongoServer.getUri();
        await mongoose.connect(mongoUri);
        console.log('Connected to fallback in-memory MongoMemoryServer successfully at:', mongoUri);
      } catch (fallbackErr) {
        console.error('Failed to start MongoMemoryServer:', fallbackErr);
        process.exit(1);
      }
    }
  }

  // Auto-seed if database is empty (non-production or test only)
  try {
    const count = await Restaurant.countDocuments();
    if (count === 0 && process.env.NODE_ENV !== 'production') {
      console.log('Database is empty. Running automatic seed...');
      await seedDatabaseData();
    }
  } catch (seedErr) {
    console.error('Auto-seed check failed:', seedErr);
  }

  return mongoUri!;
};
