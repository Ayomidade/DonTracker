import { Router } from 'express';
import { listAlerts } from '../controllers/alerts.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';

const router = Router();

router.get('/', requireAuth, listAlerts);

export default router;
