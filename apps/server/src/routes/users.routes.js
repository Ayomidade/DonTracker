import { Router } from 'express';
import { requireAuth } from '../middlewares/auth.middleware.js';
import {
  deleteMe,
  getMe,
  getNotificationPreferences,
  updateMe,
  updateNotificationPreferences,
} from '../controllers/users.controller.js';
import User from '../models/user.model.js';
import { sendError, sendSuccess } from '../utils/response.utils.js';

const router = Router();

router.get('/me', requireAuth, getMe);
router.patch('/me', requireAuth, updateMe);
router.delete('/me', requireAuth, deleteMe);
router.get('/me/notification-preferences', requireAuth, getNotificationPreferences);
router.patch('/me/notification-preferences', requireAuth, updateNotificationPreferences);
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
router.delete('/me/push-token', requireAuth, async (req, res, next) => {
  try {
    const token = typeof req.body.token === 'string' ? req.body.token.trim() : '';
    await User.updateOne({ _id: req.user.sub }, { $pull: { pushTokens: token } });
    return sendSuccess(res, null, 'Push token removed');
  } catch (error) {
    return next(error);
  }
});

export default router;
