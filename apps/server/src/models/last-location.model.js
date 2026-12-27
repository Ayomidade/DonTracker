import mongoose from 'mongoose';

const lastLocationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    point: {
      type: { type: String, enum: ['Point'], required: true, default: 'Point' },
      coordinates: { type: [Number], required: true },
    },
    accuracy: { type: Number, default: null },
    battery: { type: Number, default: null },
    recordedAt: { type: Date, required: true, default: Date.now },
  },
  { timestamps: true },
);

lastLocationSchema.index({ point: '2dsphere' });

export default mongoose.model('LastLocation', lastLocationSchema);
