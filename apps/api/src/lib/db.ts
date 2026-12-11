import mongoose from 'mongoose';
import { logger } from './logger.js';

export async function connectDb(url: string) {
  mongoose.set('strictQuery', true);
  await mongoose.connect(url);
  logger.info('Connected to MongoDB');
}

export async function disconnectDb() {
  await mongoose.disconnect();
}
