import Circle from '../models/circle.model.js';
import { memberIn } from '../services/circle.service.js';
import { sendError } from '../utils/response.utils.js';

export async function requireCircleMember(req, res, next) {
  try {
    const circle = await Circle.findById(req.params.id);
    if (!circle) return sendError(res, 'Circle not found', 404);
    const member = memberIn(circle, req.user.sub);
    if (!member) return sendError(res, 'You are not a member of this circle', 403);
    req.circle = circle;
    req.circleMember = member;
    return next();
  } catch {
    return sendError(res, 'Invalid circle', 400);
  }
}

export function requireCircleAdmin(req, res, next) {
  if (req.circleMember.role !== 'admin') return sendError(res, 'Admin access required', 403);
  return next();
}
