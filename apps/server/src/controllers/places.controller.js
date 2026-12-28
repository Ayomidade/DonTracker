import { z } from 'zod';
import Circle from '../models/circle.model.js';
import Place from '../models/place.model.js';
import { memberIn } from '../services/circle.service.js';
import { sendError, sendSuccess } from '../utils/response.utils.js';

const placeSchema = z.object({
  name: z.string().trim().min(2).max(80),
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
  radius: z.number().finite().min(20).max(5000),
  arrival: z.boolean().optional(),
  departure: z.boolean().optional(),
});

export async function listPlaces(req, res, next) {
  try {
    const places = await Place.find({ circle: req.params.id });
    return sendSuccess(res, { places });
  } catch (error) {
    return next(error);
  }
}

export async function createPlace(req, res, next) {
  try {
    const result = placeSchema.safeParse(req.body);
    if (!result.success) return sendError(res, 'Validation failed', 400, result.error.flatten().fieldErrors);
    const place = await Place.create({
      circle: req.params.id,
      name: result.data.name,
      point: { type: 'Point', coordinates: [result.data.longitude, result.data.latitude] },
      radius: result.data.radius,
      alerts: { arrival: result.data.arrival ?? true, departure: result.data.departure ?? true },
    });
    return sendSuccess(res, { place }, 'Place created', 201);
  } catch (error) {
    return next(error);
  }
}

export async function updatePlace(req, res, next) {
  try {
    const result = placeSchema.partial().safeParse(req.body);
    if (!result.success) return sendError(res, 'Validation failed', 400, result.error.flatten().fieldErrors);
    const place = await Place.findById(req.params.id);
    if (!place) return sendError(res, 'Place not found', 404);
    const circle = await Circle.findById(place.circle);
    const member = circle ? memberIn(circle, req.user.sub) : null;
    if (!member) return sendError(res, 'You are not a member of this circle', 403);
    if (member.role !== 'admin') return sendError(res, 'Admin access required', 403);
    if (result.data.name !== undefined) place.name = result.data.name;
    if (result.data.latitude !== undefined || result.data.longitude !== undefined) {
      place.point.coordinates = [
        result.data.longitude ?? place.point.coordinates[0],
        result.data.latitude ?? place.point.coordinates[1],
      ];
    }
    if (result.data.radius !== undefined) place.radius = result.data.radius;
    if (result.data.arrival !== undefined) place.alerts.arrival = result.data.arrival;
    if (result.data.departure !== undefined) place.alerts.departure = result.data.departure;
    await place.save();
    return sendSuccess(res, { place });
  } catch (error) {
    return next(error);
  }
}

export async function deletePlace(req, res, next) {
  try {
    const place = await Place.findById(req.params.id);
    if (!place) return sendError(res, 'Place not found', 404);
    const circle = await Circle.findById(place.circle);
    const member = circle ? memberIn(circle, req.user.sub) : null;
    if (!member) return sendError(res, 'You are not a member of this circle', 403);
    if (member.role !== 'admin') return sendError(res, 'Admin access required', 403);
    await place.deleteOne();
    return sendSuccess(res, null, 'Place deleted');
  } catch (error) {
    return next(error);
  }
}
