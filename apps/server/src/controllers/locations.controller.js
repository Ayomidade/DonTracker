import { z } from 'zod';
import Circle from '../models/circle.model.js';
import LastLocation from '../models/last-location.model.js';
import User from '../models/user.model.js';
import Place from '../models/place.model.js';
import Alert from '../models/alert.model.js';
import { sendExpoPush } from '../services/push.service.js';
import { activeSharing, sharingUntil } from '../services/sharing.service.js';
import { memberIn } from '../services/circle.service.js';
import { sendError, sendSuccess } from '../utils/response.utils.js';

const locationSchema = z.object({
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
  accuracy: z.number().finite().min(0).optional(),
  battery: z.number().finite().min(0).max(100).optional(),
});

const sharingSchema = z.object({
  enabled: z.boolean(),
  duration: z.enum(['off', '15m', '1h', '8h', 'until-off']),
});

function haversineMeters(a, b) {
  const earthRadius = 6371000;
  const toRadians = (degrees) => degrees * Math.PI / 180;
  const dLat = toRadians(b[1] - a[1]);
  const dLon = toRadians(b[0] - a[0]);
  const lat1 = toRadians(a[1]);
  const lat2 = toRadians(b[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * earthRadius * Math.asin(Math.sqrt(h));
}

async function checkPlaceAlerts(req, user, latitude, longitude, accuracy) {
  const circles = await Circle.find({ 'members.user': req.user.sub });
  const sharing = circles.filter((circle) => activeSharing(memberIn(circle, req.user.sub)));
  const places = await Place.find({ circle: { $in: sharing.map((circle) => circle.id) } });
  for (const place of places) {
    if (accuracy != null && accuracy > place.radius) continue;
    const distance = haversineMeters([place.point.coordinates[0], place.point.coordinates[1]], [longitude, latitude]);
    const exitBuffer = 25;
    const activeArrival = await Alert.findOne({
      circle: place.circle,
      user: req.user.sub,
      place: place.id,
      type: 'arrive',
      status: 'active',
      expiresAt: { $gt: new Date() },
    });
    const inside = distance <= place.radius;
    const outsideWithBuffer = distance > place.radius + exitBuffer;
    if (inside && !activeArrival && place.alerts.arrival) {
      await Alert.create({
        circle: place.circle, user: req.user.sub, place: place.id, type: 'arrive',
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      });
      await notifyCircle(place.circle, `${user?.name || 'Someone'} arrived at ${place.name}`, place.id, req.user.sub);
    } else if (outsideWithBuffer && activeArrival && place.alerts.departure) {
      activeArrival.status = 'resolved';
      await activeArrival.save();
      await Alert.create({
        circle: place.circle, user: req.user.sub, place: place.id, type: 'leave',
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      });
      await notifyCircle(place.circle, `${user?.name || 'Someone'} left ${place.name}`, place.id, req.user.sub);
    }
  }
}

async function notifyCircle(circleId, body, placeId, excludeUserId) {
  const circle = await Circle.findById(circleId).populate('members.user', 'pushTokens');
  const tokens = circle.members
    .filter((member) => member.user?.id?.toString() !== excludeUserId?.toString())
    .flatMap((member) => member.user?.pushTokens || []);
  await sendExpoPush(tokens, 'DonReach', body, { type: 'place', placeId });
}

export async function postLocation(req, res, next) {
  try {
    const result = locationSchema.safeParse(req.body);
    if (!result.success) return sendError(res, 'Validation failed', 400, result.error.flatten().fieldErrors);
    const location = await LastLocation.findOneAndUpdate(
      { user: req.user.sub },
      {
        $set: {
          point: { type: 'Point', coordinates: [result.data.longitude, result.data.latitude] },
          accuracy: result.data.accuracy ?? null,
          battery: result.data.battery ?? null,
          recordedAt: new Date(),
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );

    const user = await User.findById(req.user.sub).select('name');
    await checkPlaceAlerts(req, user, result.data.latitude, result.data.longitude, result.data.accuracy);
    const activeSos = await (await import('../models/alert.model.js')).default.findOne({
      user: req.user.sub,
      type: 'sos',
      status: 'active',
      expiresAt: { $gt: new Date() },
    }).sort({ createdAt: -1 });
    if (activeSos) {
      activeSos.location = { type: 'Point', coordinates: [result.data.longitude, result.data.latitude] };
      await activeSos.save();
    }
    const circles = await Circle.find({ 'members.user': req.user.sub }).populate('members.user', 'name');
    for (const circle of circles) {
      const member = memberIn(circle, req.user.sub);
      if (activeSharing(member) || activeSos?.circle.equals(circle._id)) {
        req.app.locals.io?.to(`circle:${circle.id}`).emit('circle:location', {
          circleId: circle.id,
          userId: req.user.sub,
          userName: user?.name || 'Member',
          location: {
            latitude: location.point.coordinates[1],
            longitude: location.point.coordinates[0],
            accuracy: location.accuracy,
            battery: location.battery,
            recordedAt: location.recordedAt,
          },
        });
      } else {
        req.app.locals.io?.to(`circle:${circle.id}`).emit('circle:location-removed', {
          circleId: circle.id,
          userId: req.user.sub,
        });
      }
    }

    return sendSuccess(res, { location: { latitude: location.point.coordinates[1], longitude: location.point.coordinates[0] } });
  } catch (error) {
    return next(error);
  }
}

export async function circleLocations(req, res, next) {
  try {
    const now = new Date();
    const locations = [];
    let changed = false;
    const expiredUserIds = [];
    for (const member of req.circle.members) {
      if (member.sharingEnabled && member.sharingUntil && member.sharingUntil <= now) {
        member.sharingEnabled = false;
        member.sharingUntil = null;
        changed = true;
        expiredUserIds.push(member.user.toString());
      }
      const isActive = activeSharing(member, now);
      if (!isActive) continue;
      const location = await LastLocation.findOne({ user: member.user }).populate('user', 'name');
      if (!location) continue;
      locations.push({
        user: {
          id: location.user.id,
          name: location.user.name,
        },
        latitude: location.point.coordinates[1],
        longitude: location.point.coordinates[0],
        accuracy: location.accuracy,
        battery: location.battery,
        recordedAt: location.recordedAt,
      });
    }
    if (changed) {
      await req.circle.save();
      for (const userId of expiredUserIds) {
        req.app.locals.io?.to(`circle:${req.params.id}`).emit('circle:location-removed', {
          circleId: req.params.id,
          userId,
        });
      }
    }
    return sendSuccess(res, { locations });
  } catch (error) {
    return next(error);
  }
}

export async function updateSharing(req, res, next) {
  try {
    const result = sharingSchema.safeParse(req.body);
    if (!result.success) return sendError(res, 'Validation failed', 400, result.error.flatten().fieldErrors);
    const member = memberIn(req.circle, req.user.sub);
    if (result.data.duration === 'off' || !result.data.enabled) {
      member.sharingEnabled = false;
      member.sharingUntil = null;
      req.app.locals.io?.to(`circle:${req.params.id}`).emit('circle:location-removed', {
        circleId: req.params.id,
        userId: req.user.sub,
      });
    } else {
      member.sharingEnabled = true;
      member.sharingUntil = result.data.duration === 'until-off' ? null : sharingUntil(result.data.duration);
    }
    await req.circle.save();
    return sendSuccess(res, {
      sharing: {
        enabled: member.sharingEnabled,
        sharingUntil: member.sharingUntil,
      },
    });
  } catch (error) {
    return next(error);
  }
}
