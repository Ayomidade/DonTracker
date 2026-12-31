import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  changeRole,
  createCircle,
  joinCircle,
  leaveCircle,
  listCircles,
  newInviteCode,
  removeMember,
  viewCircle,
} from '../controllers/circles.controller.js';
import { circleLocations, updateSharing } from '../controllers/locations.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { requireCircleAdmin, requireCircleMember } from '../middlewares/circle.middleware.js';
import { sendError } from '../utils/response.utils.js';

const router = Router();
const joinLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skip: () => process.env.NODE_ENV === 'test',
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (req, res) => sendError(res, 'Too many join attempts. Please try again later.', 429),
});
const createCircleLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  skip: () => process.env.NODE_ENV === 'test',
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (req, res) => sendError(res, 'Too many circles created. Please try again later.', 429),
});
const inviteRenewalLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  skip: () => process.env.NODE_ENV === 'test',
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (req, res) => sendError(res, 'Too many invite code renewals. Please try again later.', 429),
});
const membershipChangeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  skip: () => process.env.NODE_ENV === 'test',
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (req, res) => sendError(res, 'Too many membership changes. Please try again later.', 429),
});

router.use(requireAuth);
router.post('/join', joinLimiter, joinCircle);
router.get('/', listCircles);
router.post('/', createCircleLimiter, createCircle);
router.get('/:id', requireCircleMember, viewCircle);
router.get('/:id/locations', requireCircleMember, circleLocations);
router.patch('/:id/sharing', requireCircleMember, updateSharing);
router.post('/:id/invite', requireCircleMember, requireCircleAdmin, inviteRenewalLimiter, newInviteCode);
router.post('/:id/leave', requireCircleMember, leaveCircle);
router.delete('/:id/members/:userId', requireCircleMember, requireCircleAdmin, membershipChangeLimiter, removeMember);
router.patch('/:id/members/:userId', requireCircleMember, requireCircleAdmin, membershipChangeLimiter, changeRole);

export default router;
