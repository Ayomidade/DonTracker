import Alert from '../models/alert.model.js';
import Circle from '../models/circle.model.js';
import LastLocation from '../models/last-location.model.js';
import { memberIn } from './circle.service.js';
import { activeSharing } from './sharing.service.js';

export async function removeLocationIfUnshared(userId, now = new Date()) {
  const circles = await Circle.find({ 'members.user': userId });
  if (circles.some((circle) => activeSharing(memberIn(circle, userId), now))) return false;

  const hasActiveSos = await Alert.exists({
    user: userId,
    type: 'sos',
    status: 'active',
    expiresAt: { $gt: now },
  });
  if (hasActiveSos) return false;

  await LastLocation.deleteOne({ user: userId });
  return true;
}
