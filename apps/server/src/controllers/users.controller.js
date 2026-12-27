import User from '../models/user.model.js';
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
