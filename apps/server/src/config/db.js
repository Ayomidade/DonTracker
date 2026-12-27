import mongoose from 'mongoose';

export async function connectDatabase() {
  const options = process.env.MONGODB_DB_NAME
    ? { dbName: process.env.MONGODB_DB_NAME }
    : undefined;

  await mongoose.connect(process.env.MONGODB_URI, options);
  console.log('Connected to MongoDB');
}
