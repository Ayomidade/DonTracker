import { z } from 'zod';
import Circle from '../models/circle.model.js';
import LastLocation from '../models/last-location.model.js';
import User from '../models/user.model.js';
import Place from '../models/place.model.js';
import Alert from '../models/alert.model.js';
import { sendExpoPush } from '../services/push.service.js';
import { activeSharing, sharingUntil } from '../services/sharing.service.js';
import { memberIn } from '../services/circle.service.js';
import { removeLocationIfUnshared } from '../services/location-retention.service.js';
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
  const circle = await Circle.findById(circleId).populate('members.user', 'pushTokens notificationPreferences');
  const tokens = circle.members
    .filter((member) => member.user?.id?.toString() !== excludeUserId?.toString()
      && (member.user?.notificationPreferences?.placeAlerts ?? true))
    .flatMap((member) => member.user?.pushTokens || []);
  await sendExpoPush(tokens, 'DonReach', body, { type: 'place', placeId });
}

export async function postLocation(req, res, next) {
  try {
    const result = locationSchema.safeParse(req.body);
    if (!result.success) return sendError(res, 'Validation failed', 400, result.error.flatten().fieldErrors);

    const now = new Date();
    const circles = await Circle.find({ 'members.user': req.user.sub });
    const activeSosAlerts = await Alert.find({
      user: req.user.sub,
      type: 'sos',
      status: 'active',
      expiresAt: { $gt: now },
    }).select('circle');
    const activeSosCircleIds = new Set(activeSosAlerts.map((alert) => alert.circle.toString()));
    const sosOnlyCircleIds = [...activeSosCircleIds].filter((id) => !circles.some((circle) => circle.id === id));
    if (sosOnlyCircleIds.length > 0) {
      circles.push(...await Circle.find({ _id: { $in: sosOnlyCircleIds } }));
    }
    const sharingCircleIds = new Set(
      circles
        .filter((circle) => activeSharing(memberIn(circle, req.user.sub), now))
        .map((circle) => circle.id),
    );

    // Discard foreground location samples when the user has no active sharing
    // audience. This prevents the always-running foreground watcher from
    // retaining private location while sharing is paused.
    if (sharingCircleIds.size === 0 && activeSosCircleIds.size === 0) {
      await removeLocationIfUnshared(req.user.sub, now);
      return sendSuccess(res, { location: null, sharing: false });
    }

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
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
    );

    const user = await User.findById(req.user.sub).select('name');
    if (sharingCircleIds.size > 0) {
      await checkPlaceAlerts(req, user, result.data.latitude, result.data.longitude, result.data.accuracy);
    }
    await Promise.all(activeSosAlerts.map((alert) => {
      alert.location = { type: 'Point', coordinates: [result.data.longitude, result.data.latitude] };
      return alert.save();
    }));

    for (const circle of circles) {
      if (sharingCircleIds.has(circle.id) || activeSosCircleIds.has(circle.id)) {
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

    return sendSuccess(res, {
      location: { latitude: location.point.coordinates[1], longitude: location.point.coordinates[0] },
      sharing: true,
    });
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
    const activeSosAlerts = await Alert.find({
      circle: req.circle._id,
      type: 'sos',
      status: 'active',
      expiresAt: { $gt: now },
    }).populate('user', 'name');
    const sosByUser = new Map(activeSosAlerts.map((alert) => [alert.user?._id?.toString() || alert.user.toString(), alert]));
    for (const member of req.circle.members) {
      if (member.sharingEnabled && member.sharingUntil && member.sharingUntil <= now) {
        member.sharingEnabled = false;
        member.sharingUntil = null;
        changed = true;
        expiredUserIds.push(member.user.toString());
      }
      const isActive = activeSharing(member, now);
      const activeSos = sosByUser.get(member.user.toString());
      if (!isActive && !activeSos) continue;
      const location = isActive
        ? await LastLocation.findOne({ user: member.user }).populate('user', 'name')
        : null;
      const sosCoordinates = activeSos?.location?.coordinates;
      if (!location && !sosCoordinates) continue;
      const populatedUser = location?.user || await User.findById(member.user).select('name');
      locations.push({
        user: {
          id: member.user.toString(),
          name: populatedUser?.name || 'Member',
        },
        latitude: sosCoordinates ? sosCoordinates[1] : location.point.coordinates[1],
        longitude: sosCoordinates ? sosCoordinates[0] : location.point.coordinates[0],
        accuracy: location?.accuracy ?? null,
        battery: location?.battery ?? null,
        recordedAt: activeSos?.updatedAt || location?.recordedAt || activeSos.createdAt,
      });
    }
    const memberIds = new Set(req.circle.members.map((member) => member.user.toString()));
    for (const alert of activeSosAlerts) {
      const userId = alert.user?._id?.toString();
      const coordinates = alert.location?.coordinates;
      if (!userId || memberIds.has(userId) || !coordinates) continue;
      locations.push({
        user: { id: userId, name: alert.user.name || 'Member' },
        latitude: coordinates[1],
        longitude: coordinates[0],
        accuracy: null,
        battery: null,
        recordedAt: alert.updatedAt || alert.createdAt,
      });
    }
    if (changed) {
      await req.circle.save();
      for (const userId of expiredUserIds) {
        if (!sosByUser.has(userId)) {
          req.app.locals.io?.to(`circle:${req.params.id}`).emit('circle:location-removed', {
            circleId: req.params.id,
            userId,
          });
        }
        await removeLocationIfUnshared(userId, now);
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
    } else {
      member.sharingEnabled = true;
      member.sharingUntil = result.data.duration === 'until-off' ? null : sharingUntil(result.data.duration);
    }
    await req.circle.save();
    const hasActiveSosInCircle = await Alert.exists({
      circle: req.circle._id,
      user: req.user.sub,
      type: 'sos',
      status: 'active',
      expiresAt: { $gt: new Date() },
    });
    if (!member.sharingEnabled && !hasActiveSosInCircle) {
      req.app.locals.io?.to(`circle:${req.params.id}`).emit('circle:location-removed', {
        circleId: req.params.id,
        userId: req.user.sub,
      });
    }
    if (!member.sharingEnabled) {
      await removeLocationIfUnshared(req.user.sub);
    }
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
