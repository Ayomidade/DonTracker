import User from '../models/user.model.js';
import Circle from '../models/circle.model.js';
import LastLocation from '../models/last-location.model.js';
import Alert from '../models/alert.model.js';
import Place from '../models/place.model.js';
import PushReceipt from '../models/push-receipt.model.js';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { sendError, sendSuccess } from '../utils/response.utils.js';
import { publicUser } from './auth.controller.js';

export async function getMe(req, res, next) {
  try {
    const user = await User.findById(req.user.sub);
    if (!user) return sendError(res, 'User not found', 404);
    return sendSuccess(res, { user: publicUser(user) });
  } catch (error) {
    return next(error);
  }
}

const updateSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  phone: z.string().trim().max(30).optional(),
  avatar: z.union([
    z.string().trim().url().refine((value) => value.toLowerCase().startsWith('https://'), 'Avatar URL must use HTTPS'),
    z.literal(''),
  ]).optional(),
  password: z.string().min(8).max(72).optional(),
  currentPassword: z.string().optional(),
});

const notificationPreferencesSchema = z.object({
  placeAlerts: z.boolean().optional(),
  joinAlerts: z.boolean().optional(),
}).strict().refine((preferences) => Object.keys(preferences).length > 0, {
  message: 'At least one notification preference is required',
});

function publicNotificationPreferences(user) {
  return {
    placeAlerts: user.notificationPreferences?.placeAlerts ?? true,
    joinAlerts: user.notificationPreferences?.joinAlerts ?? true,
  };
}

export async function getNotificationPreferences(req, res, next) {
  try {
    const user = await User.findById(req.user.sub).select('notificationPreferences');
    if (!user) return sendError(res, 'User not found', 404);
    return sendSuccess(res, { preferences: publicNotificationPreferences(user) });
  } catch (error) {
    return next(error);
  }
}

export async function updateNotificationPreferences(req, res, next) {
  try {
    const result = notificationPreferencesSchema.safeParse(req.body);
    if (!result.success) return sendError(res, 'Validation failed', 400, result.error.flatten().fieldErrors);
    const user = await User.findById(req.user.sub);
    if (!user) return sendError(res, 'User not found', 404);
    if (result.data.placeAlerts !== undefined) user.notificationPreferences.placeAlerts = result.data.placeAlerts;
    if (result.data.joinAlerts !== undefined) user.notificationPreferences.joinAlerts = result.data.joinAlerts;
    await user.save();
    return sendSuccess(res, { preferences: publicNotificationPreferences(user) });
  } catch (error) {
    return next(error);
  }
}

export async function updateMe(req, res, next) {
  try {
    const result = updateSchema.safeParse(req.body);
    if (!result.success) return sendError(res, 'Validation failed', 400, result.error.flatten().fieldErrors);
    const user = await User.findById(req.user.sub).select('+passwordHash');
    if (!user) return sendError(res, 'User not found', 404);
    if (result.data.name !== undefined) user.name = result.data.name;
    if (result.data.phone !== undefined) user.phone = result.data.phone;
    if (result.data.avatar !== undefined) user.avatar = result.data.avatar;
    if (result.data.password) {
      if (!result.data.currentPassword || !(await bcrypt.compare(result.data.currentPassword, user.passwordHash))) {
        return sendError(res, 'Current password is incorrect', 401);
      }
      user.passwordHash = await bcrypt.hash(result.data.password, 12);
      user.passwordChangedAt = new Date();
    }
    await user.save();
    return sendSuccess(res, { user: publicUser(user) });
  } catch (error) {
    return next(error);
  }
}

export async function deleteMe(req, res, next) {
  try {
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const user = await User.findById(req.user.sub).select('+passwordHash');
    if (!user) return sendError(res, 'User not found', 404);
    if (!password || !(await bcrypt.compare(password, user.passwordHash))) return sendError(res, 'Password confirmation is incorrect', 401);

    const circles = await Circle.find({ 'members.user': req.user.sub });
    for (const circle of circles) {
      const admins = circle.members.filter((member) => member.role === 'admin');
      const isOnlyAdmin = admins.length === 1 && admins[0].user.toString() === req.user.sub;
      if (isOnlyAdmin && circle.members.length > 1) {
        return sendError(res, 'Hand over admin role before deleting your account', 409);
      }
    }

    const io = req.app.locals.io;
    for (const circle of circles) {
      const activeSos = await Alert.find({
        circle: circle._id,
        user: req.user.sub,
        type: 'sos',
        status: 'active',
      }).select('_id');
      for (const alert of activeSos) {
        io?.to(`circle:${circle.id}`).emit('circle:sos-resolved', {
          alertId: alert.id,
          circleId: circle.id,
        });
      }
      io?.to(`circle:${circle.id}`).emit('circle:location-removed', {
        circleId: circle.id,
        userId: req.user.sub,
      });
      circle.members = circle.members.filter((member) => member.user.toString() !== req.user.sub);
      if (circle.members.length === 0) {
        await Promise.all([
          Place.deleteMany({ circle: circle._id }),
          Alert.deleteMany({ circle: circle._id }),
        ]);
        await circle.deleteOne();
      } else {
        await circle.save();
      }
    }
    await Promise.all([
      LastLocation.deleteOne({ user: req.user.sub }),
      Alert.deleteMany({ user: req.user.sub }),
      PushReceipt.deleteMany({ token: { $in: user.pushTokens || [] } }),
      User.deleteOne({ _id: req.user.sub }),
    ]);
    for (const socket of io?.sockets.sockets.values() || []) {
      if (socket.user?.sub === req.user.sub) {
        for (const circle of circles) socket.leave(`circle:${circle.id}`);
        socket.disconnect(true);
      }
    }
    return sendSuccess(res, null, 'Account deleted');
  } catch (error) {
    return next(error);
  }
}
