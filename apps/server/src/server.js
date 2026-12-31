import 'dotenv/config';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import mongoose from 'mongoose';
import http from 'node:http';
import { Server as SocketServer } from 'socket.io';
import jwt from 'jsonwebtoken';
import Circle from './models/circle.model.js';
import Alert from './models/alert.model.js';
import User from './models/user.model.js';
import { removeLocationIfUnshared } from './services/location-retention.service.js';
import { memberIn } from './services/circle.service.js';
import { activeSharing } from './services/sharing.service.js';
import { checkExpoPushReceipts } from './services/push-receipts.service.js';
import locationsRoutes from './routes/locations.routes.js';
import { connectDatabase } from './config/db.js';
import authRoutes from './routes/auth.routes.js';
import circlesRoutes from './routes/circles.routes.js';
import healthRoutes from './routes/health.routes.js';
import usersRoutes from './routes/users.routes.js';
import placesRoutes from './routes/places.routes.js';
import alertsRoutes from './routes/alerts.routes.js';
import sosRoutes from './routes/sos.routes.js';
import { errorHandler, notFoundHandler } from './utils/response.utils.js';

const app = express();
const port = Number(process.env.PORT || 5000);
const allowedOrigins = new Set(
  (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
);
const trustProxyHops = process.env.TRUST_PROXY_HOPS;

if (!process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET is required');
}

if (trustProxyHops === undefined || trustProxyHops === '') {
  app.set('trust proxy', false);
} else {
  const hops = Number(trustProxyHops);
  if (!Number.isInteger(hops) || hops < 0) throw new Error('TRUST_PROXY_HOPS must be a non-negative integer');
  app.set('trust proxy', hops);
}

function allowConfiguredOrigin(origin, callback) {
  callback(null, !origin || allowedOrigins.has(origin));
}

app.use(cors({ origin: allowConfiguredOrigin, credentials: true }));
app.use(express.json());

app.use('/api/v1', healthRoutes);
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/circles', circlesRoutes);
app.use('/api/v1/locations', locationsRoutes);
app.use('/api/v1/users', usersRoutes);
app.use('/api/v1', placesRoutes);
app.use('/api/v1/alerts', alertsRoutes);
app.use('/api/v1/sos', sosRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

const httpServer = http.createServer(app);
const io = new SocketServer(httpServer, {
  cors: { origin: allowConfiguredOrigin, credentials: true },
  allowRequest: (request, callback) => {
    const origin = request.headers.origin;
    callback(null, !origin || allowedOrigins.has(origin));
  },
});
app.locals.io = io;

io.use((socket, next) => {
  const bearer = socket.handshake.headers.authorization;
  const token = socket.handshake.auth?.token || (bearer?.startsWith('Bearer ') ? bearer.slice(7) : null);
  if (!token) return next(new Error('Authentication required'));
  void (async () => {
    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(payload.sub);
      if (!user) return next(new Error('Invalid or expired token'));
      if (user.passwordChangedAt && user.passwordChangedAt.getTime() > payload.iat * 1000) {
        return next(new Error('Invalid or expired token'));
      }
      socket.user = payload;
      return next();
    } catch {
      return next(new Error('Invalid or expired token'));
    }
  })();
});

async function memberOf(userId, circleId) {
  const circle = await Circle.findById(circleId);
  return circle?.members.some((member) => member.user.toString() === userId.toString()) ? circle : null;
}

io.on('connection', (socket) => {
  socket.on('join-circle', async (payload) => {
    try {
      const circleId = payload?.circleId;
      const circle = mongoose.isValidObjectId(circleId)
        ? await memberOf(socket.user.sub, circleId)
        : null;
      if (!circle) {
        return socket.emit('circle:error', { message: 'You are not a member of this circle' });
      }
      socket.join(`circle:${circleId}`);
    } catch {
      socket.emit('circle:error', { message: 'Could not join the circle' });
    }
  });

  socket.on('leave-circle', (payload) => {
    const circleId = payload?.circleId;
    if (mongoose.isValidObjectId(circleId)) socket.leave(`circle:${circleId}`);
  });
});

setInterval(async () => {
  try {
    const now = new Date();
    const circles = await Circle.find({
      members: { $elemMatch: { sharingEnabled: true, sharingUntil: { $lte: now } } },
    });
    for (const circle of circles) {
      const expiredIds = [];
      for (const member of circle.members) {
        if (member.sharingEnabled && member.sharingUntil && member.sharingUntil <= now) {
          member.sharingEnabled = false;
          member.sharingUntil = null;
          expiredIds.push(member.user.toString());
        }
      }
      if (expiredIds.length > 0) {
        await circle.save();
        for (const userId of expiredIds) {
          const activeSos = await Alert.exists({
            circle: circle._id,
            user: userId,
            type: 'sos',
            status: 'active',
            expiresAt: { $gt: now },
          });
          if (!activeSos) {
            io.to(`circle:${circle.id}`).emit('circle:location-removed', {
              circleId: circle.id,
              userId,
            });
          }
          await removeLocationIfUnshared(userId, now);
        }
      }
    }
    const expiredSosAlerts = await Alert.find({
      type: 'sos',
      status: 'active',
      expiresAt: { $lte: now },
    });
    for (const alert of expiredSosAlerts) {
      alert.status = 'resolved';
      await alert.save();
      const circle = await Circle.findById(alert.circle);
      const member = circle ? memberIn(circle, alert.user) : null;
      const anotherActiveSos = await Alert.exists({
        _id: { $ne: alert._id },
        circle: alert.circle,
        user: alert.user,
        type: 'sos',
        status: 'active',
        expiresAt: { $gt: now },
      });
      io.to(`circle:${alert.circle}`).emit('circle:sos-resolved', {
        alertId: alert.id,
        circleId: alert.circle.toString(),
      });
      if (!activeSharing(member, now) && !anotherActiveSos) {
        io.to(`circle:${alert.circle}`).emit('circle:location-removed', {
          circleId: alert.circle.toString(),
          userId: alert.user.toString(),
        });
      }
      await removeLocationIfUnshared(alert.user, now);
    }
  } catch (error) {
    console.error('Sharing expiry check failed:', error.message);
  }
}, 30 * 1000).unref();

setInterval(() => {
  void checkExpoPushReceipts().catch(() => console.warn('Expo push receipt check failed'));
}, 15 * 60 * 1000).unref();

async function startServer() {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is required');
  }

  await connectDatabase();
  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`DonReach server listening on port ${port}`);
  });
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === fileURLToPath(`file://${process.argv[1]}`);
if (isMain) {
  startServer().catch((error) => {
    console.error('Failed to start DonReach server:', error.message);
    process.exit(1);
  });
}

export { app, httpServer, io };
