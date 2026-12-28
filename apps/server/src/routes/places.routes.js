import { Router } from 'express';
import { createPlace, deletePlace, listPlaces, updatePlace } from '../controllers/places.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { requireCircleAdmin, requireCircleMember } from '../middlewares/circle.middleware.js';

const router = Router();

router.get('/circles/:id/places', requireAuth, requireCircleMember, listPlaces);
router.post('/circles/:id/places', requireAuth, requireCircleMember, requireCircleAdmin, createPlace);
router.patch('/places/:id', requireAuth, updatePlace);
router.delete('/places/:id', requireAuth, deletePlace);

export default router;
