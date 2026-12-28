import Alert from '../models/alert.model.js';
import Circle from '../models/circle.model.js';
import { sendSuccess } from '../utils/response.utils.js';

export async function listAlerts(req, res, next) {
  try {
    const circles = await Circle.find({ 'members.user': req.user.sub }).select('_id');
    const alerts = await Alert.find({
      circle: { $in: circles.map((circle) => circle.id) },
      expiresAt: { $gt: new Date() },
    })
      .populate('user', 'name')
      .populate('place', 'name')
      .sort({ createdAt: -1 })
      .limit(100);
    return sendSuccess(res, { alerts });
  } catch (error) {
    return next(error);
  }
}
