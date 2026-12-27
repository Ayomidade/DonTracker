import jwt from 'jsonwebtoken';
import { sendError } from '../utils/response.utils.js';

export function requireAuth(req, res, next) {
  const authorization = req.headers.authorization;
  if (!authorization?.startsWith('Bearer ')) {
    return sendError(res, 'Authentication required', 401);
  }

  try {
    req.user = jwt.verify(authorization.slice(7), process.env.JWT_SECRET);
    return next();
  } catch {
    return sendError(res, 'Invalid or expired token', 401);
  }
}
