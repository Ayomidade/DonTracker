import mongoose from 'mongoose';

const pushReceiptSchema = new mongoose.Schema({
  receiptId: { type: String, required: true, unique: true },
  token: { type: String, required: true },
  createdAt: { type: Date, default: Date.now, expires: 24 * 60 * 60 },
});

export default mongoose.model('PushReceipt', pushReceiptSchema);
