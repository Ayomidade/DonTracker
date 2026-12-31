import { Router } from 'express';
import { requireAuth } from '../middlewares/auth.middleware.js';
import rateLimit from 'express-rate-limit';
import { activeSos, createSos, resolveSos } from '../controllers/sos.controller.js';
import { sendError } from '../utils/response.utils.js';

const router = Router();
const sosCreateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  skip: () => process.env.NODE_ENV === 'test',
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (req, res) => sendError(res, 'Too many SOS alerts. Please try again later.', 429),
});

router.post('/', requireAuth, sosCreateLimiter, createSos);
router.get('/active', requireAuth, activeSos);
router.patch('/:id/resolve', requireAuth, resolveSos);

export default router;
