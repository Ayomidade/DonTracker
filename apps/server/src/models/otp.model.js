import mongoose from 'mongoose';

const otpSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    codeHash: { type: String, required: true },
    purpose: { type: String, enum: ['verify-email', 'reset-password'], required: true, index: true },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
    sentAt: { type: Date, required: true, default: Date.now },
    attempts: { type: Number, default: 0 },
  },
  { timestamps: true },
);

otpSchema.index({ email: 1, purpose: 1 });

export default mongoose.model('Otp', otpSchema);
