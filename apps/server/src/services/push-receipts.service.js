import PushReceipt from '../models/push-receipt.model.js';
import User from '../models/user.model.js';

const RECEIPTS_URL = 'https://exp.host/--/api/v2/push/getReceipts';
const RECEIPT_READY_AFTER_MS = 15 * 60 * 1000;

export async function checkExpoPushReceipts(now = new Date()) {
  const readyBefore = new Date(now.getTime() - RECEIPT_READY_AFTER_MS);
  const records = await PushReceipt.find({ createdAt: { $lte: readyBefore } }).sort({ createdAt: 1 }).limit(1000);
  for (let offset = 0; offset < records.length; offset += 1000) {
    const batch = records.slice(offset, offset + 1000);
    try {
      const response = await fetch(RECEIPTS_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ ids: batch.map((record) => record.receiptId) }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) {
        console.warn('Expo push receipt request failed', response.status);
        continue;
      }
      const result = await response.json();
      const completedIds = [];
      const invalidTokens = [];
      for (const record of batch) {
        const receipt = result.data?.[record.receiptId];
        if (!receipt) continue;
        completedIds.push(record.receiptId);
        if (receipt.status === 'error' && receipt.details?.error === 'DeviceNotRegistered') {
          invalidTokens.push(record.token);
        } else if (receipt.status === 'error') {
          console.warn('Expo push receipt reported an error', receipt.details?.error || 'unknown');
        }
      }
      if (invalidTokens.length) {
        await User.updateMany(
          { pushTokens: { $in: invalidTokens } },
          { $pull: { pushTokens: { $in: invalidTokens } } },
        );
      }
      if (completedIds.length) await PushReceipt.deleteMany({ receiptId: { $in: completedIds } });
    } catch {
      console.warn('Expo push receipt check failed');
    }
  }
}
