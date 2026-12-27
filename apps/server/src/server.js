import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import mongoose from 'mongoose';
import { connectDatabase } from './config/db.js';
import authRoutes from './routes/auth.routes.js';
import circlesRoutes from './routes/circles.routes.js';
import healthRoutes from './routes/health.routes.js';
import usersRoutes from './routes/users.routes.js';
import { errorHandler, notFoundHandler } from './utils/response.utils.js';

const app = express();
const port = Number(process.env.PORT || 5000);

if (!process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET is required');
}

app.set('trust proxy', 1);
app.use(cors());
app.use(express.json());

app.use('/api/v1', healthRoutes);
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/circles', circlesRoutes);
app.use('/api/v1/users', usersRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

async function startServer() {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is required');
  }

  await connectDatabase();
  app.listen(port, '0.0.0.0', () => {
    console.log(`DonReach server listening on port ${port}`);
  });
}

startServer().catch((error) => {
  console.error('Failed to start DonReach server:', error.message);
  process.exit(1);
});
