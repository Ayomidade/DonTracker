import mongoose from 'mongoose';
import { z } from 'zod';
import Circle from '../models/circle.model.js';
import { inviteExpiry, memberIn, uniqueInviteCode } from '../services/circle.service.js';
import { sendError, sendSuccess } from '../utils/response.utils.js';
import Alert from '../models/alert.model.js';
import Place from '../models/place.model.js';
import User from '../models/user.model.js';
import { sendExpoPush } from '../services/push.service.js';
import { removeLocationIfUnshared } from '../services/location-retention.service.js';

const nameSchema = z.string().trim().min(2).max(80);
const codeSchema = z.string().trim().min(1).max(32);
const roleSchema = z.enum(['admin', 'member']);

function validated(res, schema, value) {
  const result = schema.safeParse(value);
  if (!result.success) {
    sendError(res, 'Validation failed', 400, result.error.flatten().fieldErrors);
    return null;
  }
  return result.data;
}

async function populated(circle) {
  await circle.populate('members.user', 'name email phone avatar');
  return circle;
}

async function resolveCircleSos(circleId, userId, io) {
  const alerts = await Alert.find({ circle: circleId, user: userId, type: 'sos', status: 'active' });
  for (const alert of alerts) {
    alert.status = 'resolved';
    await alert.save();
    io?.to(`circle:${circleId}`).emit('circle:sos-resolved', { alertId: alert.id, circleId: circleId.toString() });
  }
  return alerts.length;
}

export async function createCircle(req, res, next) {
  try {
    const name = validated(res, nameSchema, req.body.name);
    if (!name) return;
    const circle = await Circle.create({
      name,
      inviteCode: await uniqueInviteCode(),
      inviteExpiresAt: inviteExpiry(),
      members: [{ user: req.user.sub, role: 'admin', sharingEnabled: true, sharingUntil: null }],
    });
    await populated(circle);
    return sendSuccess(res, { circle }, 'Circle created', 201);
  } catch (error) {
    return next(error);
  }
}

export async function listCircles(req, res, next) {
  try {
    const circles = await Circle.find({ 'members.user': req.user.sub }).populate('members.user', 'name email phone avatar');
    return sendSuccess(res, { circles });
  } catch (error) {
    return next(error);
  }
}

export async function viewCircle(req, res) {
  await populated(req.circle);
  return sendSuccess(res, { circle: req.circle });
}

export async function joinCircle(req, res, next) {
  try {
    const code = validated(res, codeSchema, req.body.code);
    if (!code) return;
    const circle = await Circle.findOne({ inviteCode: code.toUpperCase() });
    if (!circle) return sendError(res, 'Invite code is invalid or expired', 404);
    if (circle.inviteExpiresAt <= new Date()) return sendError(res, 'Invite code is invalid or expired', 410);
    if (memberIn(circle, req.user.sub)) return sendError(res, 'You are already a member', 409);
    circle.members.push({ user: req.user.sub, role: 'member', sharingEnabled: true, sharingUntil: null });
    await circle.save();
    await Alert.create({
      circle: circle.id,
      user: req.user.sub,
      type: 'join',
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    });
    const joiner = await User.findById(req.user.sub).select('name');
    const existing = await User.find({ _id: { $in: circle.members.map((member) => member.user).filter((id) => id.toString() !== req.user.sub) } })
      .select('pushTokens notificationPreferences');
    const joinTokens = existing
      .filter((item) => item.notificationPreferences?.joinAlerts ?? true)
      .flatMap((item) => item.pushTokens || []);
    await sendExpoPush(joinTokens, 'DonReach', `${joiner?.name || 'Someone'} joined ${circle.name}`, { type: 'join', circleId: circle.id });
    await populated(circle);
    return sendSuccess(res, { circle }, 'Joined circle');
  } catch (error) {
    return next(error);
  }
}

export async function newInviteCode(req, res, next) {
  try {
    req.circle.inviteCode = await uniqueInviteCode();
    req.circle.inviteExpiresAt = inviteExpiry();
    await req.circle.save();
    return sendSuccess(res, { inviteCode: req.circle.inviteCode, inviteExpiresAt: req.circle.inviteExpiresAt });
  } catch (error) {
    return next(error);
  }
}

export async function leaveCircle(req, res, next) {
  try {
    const userId = req.user.sub;
    const member = memberIn(req.circle, userId);
    const admins = req.circle.members.filter((item) => item.role === 'admin');
    const io = req.app.locals.io;
    if (req.circle.members.length > 1 && member.role === 'admin' && admins.length === 1) {
      return sendError(res, 'Hand over admin role before leaving', 409);
    }
    await resolveCircleSos(req.circle._id, userId, io);
    if (req.circle.members.length === 1) {
      await Promise.all([
        Place.deleteMany({ circle: req.circle._id }),
        Alert.deleteMany({ circle: req.circle._id }),
      ]);
      await req.circle.deleteOne();
      await removeLocationIfUnshared(userId);
      for (const socket of io?.sockets.sockets.values() || []) {
        if (socket.user?.sub === userId) {
          socket.leave(`circle:${req.params.id}`);
          socket.emit('circle:removed', { circleId: req.params.id });
        }
      }
      return sendSuccess(res, null, 'Circle deleted');
    }
    req.circle.members = req.circle.members.filter((item) => item.user.toString() !== userId.toString());
    await req.circle.save();
    io?.to(`circle:${req.params.id}`).emit('circle:location-removed', { circleId: req.params.id, userId });
    await removeLocationIfUnshared(userId);
    for (const socket of io?.sockets.sockets.values() || []) {
      if (socket.user?.sub === userId) {
        socket.leave(`circle:${req.params.id}`);
        socket.emit('circle:removed', { circleId: req.params.id });
      }
    }
    return sendSuccess(res, null, 'Left circle');
  } catch (error) {
    return next(error);
  }
}

export async function removeMember(req, res, next) {
  try {
    const targetId = req.params.userId;
    if (!mongoose.isValidObjectId(targetId)) return sendError(res, 'Invalid user', 400);
    const target = memberIn(req.circle, targetId);
    if (!target) return sendError(res, 'Member not found', 404);
    const admins = req.circle.members.filter((item) => item.role === 'admin');
    if (target.role === 'admin' && admins.length === 1) {
      return sendError(res, 'The last admin cannot be removed', 409);
    }
    const io = req.app.locals.io;
    await resolveCircleSos(req.circle._id, targetId, io);
    req.circle.members = req.circle.members.filter((item) => item.user.toString() !== targetId);
    await req.circle.save();
    io?.to(`circle:${req.params.id}`).emit('circle:location-removed', { circleId: req.params.id, userId: targetId });
    await removeLocationIfUnshared(targetId);
    for (const socket of io?.sockets.sockets.values() || []) {
      if (socket.user?.sub === targetId) {
        socket.leave(`circle:${req.params.id}`);
        socket.emit('circle:removed', { circleId: req.params.id });
      }
    }
    return sendSuccess(res, null, 'Member removed');
  } catch (error) {
    return next(error);
  }
}

export async function changeRole(req, res, next) {
  try {
    const role = validated(res, roleSchema, req.body.role);
    if (!role) return;
    const targetId = req.params.userId;
    if (!mongoose.isValidObjectId(targetId)) return sendError(res, 'Invalid user', 400);
    const target = memberIn(req.circle, targetId);
    if (!target) return sendError(res, 'Member not found', 404);
    if (target.role === 'admin' && role !== 'admin') {
      const admins = req.circle.members.filter((item) => item.role === 'admin');
      if (admins.length === 1) return sendError(res, 'Hand over the last admin role first', 409);
    }
    target.role = role;
    await req.circle.save();
    return sendSuccess(res, null, 'Member role updated');
  } catch (error) {
    return next(error);
  }
}
