import { Router } from 'express';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { createSos, resolveSos } from '../controllers/sos.controller.js';

const router = Router();

router.post('/', requireAuth, createSos);
router.patch('/:id/resolve', requireAuth, resolveSos);

export default router;
