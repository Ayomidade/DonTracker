import { Router } from 'express';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { getMe } from '../controllers/users.controller.js';
import User from '../models/user.model.js';
import { sendError, sendSuccess } from '../utils/response.utils.js';

const router = Router();

router.get('/me', requireAuth, getMe);
router.post('/me/push-token', requireAuth, async (req, res, next) => {
  try {
    const token = typeof req.body.token === 'string' ? req.body.token.trim() : '';
    if (!token.startsWith('ExpoPushToken[')) return sendError(res, 'Invalid push token', 400);
    await User.updateOne({ _id: req.user.sub }, { $addToSet: { pushTokens: token } });
    return sendSuccess(res, null, 'Push token saved');
  } catch (error) {
    return next(error);
  }
});

export default router;
