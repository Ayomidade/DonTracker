import jwt from 'jsonwebtoken';
import User from '../models/user.model.js';
import { sendError } from '../utils/response.utils.js';

export async function requireAuth(req, res, next) {
  const authorization = req.headers.authorization;
  if (!authorization?.startsWith('Bearer ')) {
    return sendError(res, 'Authentication required', 401);
  }

  try {
    const payload = jwt.verify(authorization.slice(7), process.env.JWT_SECRET);
    const user = await User.findById(payload.sub);
    if (!user) return sendError(res, 'Invalid or expired token', 401);
    if (user.passwordChangedAt) {
      if (user.passwordChangedAt.getTime() > payload.iat * 1000) {
        return sendError(res, 'Invalid or expired token', 401);
      }
    }
    req.user = payload;
    return next();
  } catch {
    return sendError(res, 'Invalid or expired token', 401);
  }
}
