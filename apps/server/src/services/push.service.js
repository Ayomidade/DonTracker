import User from '../models/user.model.js';
import PushReceipt from '../models/push-receipt.model.js';

const PUSH_URL = 'https://exp.host/--/api/v2/push/send';
const TOKEN_PATTERN = /^(ExpoPushToken|ExponentPushToken)\[[^\]]+\]$/;

async function sendBatch(messages) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const response = await fetch(PUSH_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(messages),
        signal: AbortSignal.timeout(10_000),
      });
      if (response.ok) return await response.json();
      if (response.status !== 429 && response.status < 500) {
        console.warn('Expo push request rejected', response.status);
        return null;
      }
    } catch {
      if (attempt === 2) {
        console.warn('Expo push request failed after retries');
        return null;
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 250 * (2 ** attempt)));
  }
  console.warn('Expo push request failed after retries');
  return null;
}

export async function sendExpoPush(pushTokens, title, body, data = {}) {
  const tokens = [...new Set((pushTokens || []).filter((token) => typeof token === 'string' && TOKEN_PATTERN.test(token)))];
  let submitted = 0;
  const invalidTokens = [];
  const receipts = [];
  for (let offset = 0; offset < tokens.length; offset += 100) {
    const batch = tokens.slice(offset, offset + 100);
    const result = await sendBatch(batch.map((to) => ({ to, title, body, data })));
    const tickets = Array.isArray(result?.data) ? result.data : result?.data ? [result.data] : [];
    submitted += tickets.filter((ticket) => ticket?.status === 'ok').length;
    tickets.forEach((ticket, index) => {
      if (ticket?.status === 'ok' && ticket.id) receipts.push({ receiptId: ticket.id, token: batch[index] });
      if (ticket?.status === 'error' && ticket.details?.error === 'DeviceNotRegistered') {
        invalidTokens.push(batch[index]);
      } else if (ticket?.status === 'error') {
        console.warn('Expo push ticket rejected', ticket.details?.error || 'unknown');
      }
    });
  }
  if (invalidTokens.length) {
    await User.updateMany(
      { pushTokens: { $in: invalidTokens } },
      { $pull: { pushTokens: { $in: invalidTokens } } },
    );
  }
  if (receipts.length) {
    await PushReceipt.insertMany(receipts, { ordered: false }).catch(() => {
      console.warn('Could not queue Expo push receipts for checking');
    });
  }
  return { submitted, removedInvalidTokens: invalidTokens.length };
}
