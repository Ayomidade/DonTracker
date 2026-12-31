import { z } from 'zod';
import Alert from '../models/alert.model.js';
import Circle from '../models/circle.model.js';
import User from '../models/user.model.js';
import { memberIn } from '../services/circle.service.js';
import { sendExpoPush } from '../services/push.service.js';
import { activeSharing } from '../services/sharing.service.js';
import { removeLocationIfUnshared } from '../services/location-retention.service.js';
import { sendError, sendSuccess } from '../utils/response.utils.js';

const sosSchema = z.object({
  circleId: z.string().min(1),
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
});

export async function createSos(req, res, next) {
  try {
    const result = sosSchema.safeParse(req.body);
    if (!result.success) return sendError(res, 'Validation failed', 400, result.error.flatten().fieldErrors);
    const circle = await Circle.findById(result.data.circleId);
    if (!circle) return sendError(res, 'Circle not found', 404);
    if (!memberIn(circle, req.user.sub)) return sendError(res, 'You are not a member of this circle', 403);
    const user = await User.findById(req.user.sub).select('name pushTokens');
    const alert = await Alert.create({
      circle: circle.id,
      user: req.user.sub,
      type: 'sos',
      location: { type: 'Point', coordinates: [result.data.longitude, result.data.latitude] },
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    });
    const recipients = await User.find({ _id: { $in: circle.members.map((m) => m.user).filter((id) => id.toString() !== req.user.sub) } }).select('pushTokens');
    await sendExpoPush(recipients.flatMap((r) => r.pushTokens || []), 'DonReach SOS', `${user?.name || 'A member'} sent an SOS`, { type: 'sos', alertId: alert.id, circleId: circle.id });
    req.app.locals.io?.to(`circle:${circle.id}`).emit('circle:sos', {
      alertId: alert.id,
      circleId: circle.id,
      userId: req.user.sub,
      userName: user?.name || 'Member',
      latitude: result.data.latitude,
      longitude: result.data.longitude,
    });
    return sendSuccess(res, { alert }, 'SOS sent', 201);
  } catch (error) {
    return next(error);
  }
}

export async function resolveSos(req, res, next) {
  try {
    const alert = await Alert.findOne({ _id: req.params.id, type: 'sos', user: req.user.sub });
    if (!alert) return sendError(res, 'SOS alert not found', 404);
    alert.status = 'resolved';
    await alert.save();
    const circle = await Circle.findById(alert.circle);
    const member = circle ? memberIn(circle, req.user.sub) : null;
    const anotherActiveSos = await Alert.exists({
      _id: { $ne: alert._id },
      circle: alert.circle,
      user: req.user.sub,
      type: 'sos',
      status: 'active',
      expiresAt: { $gt: new Date() },
    });
    const io = req.app.locals.io;
    io?.to(`circle:${alert.circle}`).emit('circle:sos-resolved', { alertId: alert.id, circleId: alert.circle });
    if (!activeSharing(member) && !anotherActiveSos) {
      io?.to(`circle:${alert.circle}`).emit('circle:location-removed', {
        circleId: alert.circle.toString(),
        userId: req.user.sub,
      });
    }
    await removeLocationIfUnshared(req.user.sub);
    return sendSuccess(res, { alert }, 'SOS resolved');
  } catch (error) {
    return next(error);
  }
}

export async function activeSos(req, res, next) {
  try {
    const alerts = await Alert.find({ user: req.user.sub, type: 'sos', status: 'active', expiresAt: { $gt: new Date() } })
      .sort({ createdAt: -1 });
    return sendSuccess(res, { alert: alerts[0] || null, alerts });
  } catch (error) {
    return next(error);
  }
}
