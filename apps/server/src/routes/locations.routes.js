import { Router } from 'express';
import { postLocation } from '../controllers/locations.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';

const router = Router();

router.post('/', requireAuth, postLocation);

export default router;
