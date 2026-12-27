import mongoose from 'mongoose';

const memberSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, enum: ['admin', 'member'], required: true, default: 'member' },
    sharingEnabled: { type: Boolean, default: true },
    sharingUntil: { type: Date, default: null },
  },
  { _id: false },
);

const circleSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    inviteCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    inviteExpiresAt: { type: Date, required: true },
    members: { type: [memberSchema], default: [] },
  },
  { timestamps: true },
);

export default mongoose.model('Circle', circleSchema);
