import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, trim: true, default: '' },
    passwordHash: { type: String, required: true, select: false },
    avatar: { type: String, default: '' },
    isVerified: { type: Boolean, default: false },
    pushTokens: [{ type: String }],
  },
  { timestamps: true },
);

export default mongoose.model('User', userSchema);
