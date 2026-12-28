import { Router } from 'express';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { activeSos, createSos, resolveSos } from '../controllers/sos.controller.js';

const router = Router();

router.post('/', requireAuth, createSos);
router.get('/active', requireAuth, activeSos);
router.patch('/:id/resolve', requireAuth, resolveSos);

export default router;
