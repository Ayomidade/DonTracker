import mongoose from 'mongoose';

const notificationPreferencesSchema = new mongoose.Schema(
  {
    placeAlerts: { type: Boolean, default: true },
    joinAlerts: { type: Boolean, default: true },
  },
  { _id: false },
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, trim: true, default: '' },
    passwordHash: { type: String, required: true, select: false },
    avatar: { type: String, default: '' },
    isVerified: { type: Boolean, default: false },
    passwordChangedAt: { type: Date, default: null },
    pushTokens: [{ type: String }],
    notificationPreferences: { type: notificationPreferencesSchema, default: () => ({}) },
  },
  { timestamps: true },
);

export default mongoose.model('User', userSchema);
