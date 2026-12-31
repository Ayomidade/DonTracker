import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { sendError } from '../utils/response.utils.js';
import {
  forgotPassword,
  login,
  register,
  resendCode,
  resetPassword,
  verify,
} from '../controllers/auth.controller.js';

const router = Router();
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  skip: () => process.env.NODE_ENV === 'test',
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (req, res) => sendError(res, 'Too many requests. Please try again later.', 429),
});

router.use(authLimiter);
router.post('/register', register);
router.post('/verify', verify);
router.post('/resend-code', resendCode);
router.post('/login', login);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);

export default router;
