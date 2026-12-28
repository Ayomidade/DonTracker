import mongoose from 'mongoose';

const alertSchema = new mongoose.Schema(
  {
    circle: { type: mongoose.Schema.Types.ObjectId, ref: 'Circle', required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: ['sos', 'arrive', 'leave', 'join'], required: true },
    place: { type: mongoose.Schema.Types.ObjectId, ref: 'Place', default: null },
    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], default: undefined },
    },
    status: { type: String, enum: ['active', 'resolved'], default: 'active' },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
  },
  { timestamps: true },
);

export default mongoose.model('Alert', alertSchema);
