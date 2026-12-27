import { sendSuccess } from '../utils/response.utils.js';

export function getHealth(req, res) {
  return sendSuccess(res, { status: 'healthy' }, 'DonReach server is healthy');
}
