import { Router } from 'express';
import { requireAuth } from '../middlewares/auth.middleware.js';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import {
  deleteMe,
  getMe,
  getNotificationPreferences,
  updateMe,
  updateNotificationPreferences,
} from '../controllers/users.controller.js';
import User from '../models/user.model.js';
import PushReceipt from '../models/push-receipt.model.js';
import { sendError, sendSuccess } from '../utils/response.utils.js';

const router = Router();
const accountDeleteLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 3,
  skip: () => process.env.NODE_ENV === 'test',
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (req, res) => sendError(res, 'Too many account deletion attempts. Please try again later.', 429),
});
const pushTokenLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  skip: () => process.env.NODE_ENV === 'test',
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (req, res) => sendError(res, 'Too many push token changes. Please try again later.', 429),
});
const pushTokenSchema = z.string().max(256).regex(/^(ExpoPushToken|ExponentPushToken)\[[^\]]+\]$/);

router.get('/me', requireAuth, getMe);
router.patch('/me', requireAuth, updateMe);
router.delete('/me', requireAuth, accountDeleteLimiter, deleteMe);
router.get('/me/notification-preferences', requireAuth, getNotificationPreferences);
router.patch('/me/notification-preferences', requireAuth, updateNotificationPreferences);
router.post('/me/push-token', requireAuth, pushTokenLimiter, async (req, res, next) => {
  try {
    const result = pushTokenSchema.safeParse(req.body.token);
    if (!result.success) return sendError(res, 'Invalid push token', 400);
    const token = result.data;
    await User.updateOne({ _id: req.user.sub }, { $addToSet: { pushTokens: token } });
    return sendSuccess(res, null, 'Push token saved');
  } catch (error) {
    return next(error);
  }
});
router.delete('/me/push-token', requireAuth, pushTokenLimiter, async (req, res, next) => {
  try {
    const result = pushTokenSchema.safeParse(req.body.token);
    if (!result.success) return sendError(res, 'Invalid push token', 400);
    await User.updateOne({ _id: req.user.sub }, { $pull: { pushTokens: result.data } });
    await PushReceipt.deleteMany({ token: result.data });
    return sendSuccess(res, null, 'Push token removed');
  } catch (error) {
    return next(error);
  }
});

export default router;
