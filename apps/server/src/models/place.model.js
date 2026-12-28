import mongoose from 'mongoose';

const placeSchema = new mongoose.Schema(
  {
    circle: { type: mongoose.Schema.Types.ObjectId, ref: 'Circle', required: true, index: true },
    name: { type: String, required: true, trim: true },
    point: {
      type: { type: String, enum: ['Point'], required: true, default: 'Point' },
      coordinates: { type: [Number], required: true },
    },
    radius: { type: Number, required: true, min: 20, max: 5000 },
    alerts: {
      arrival: { type: Boolean, default: true },
      departure: { type: Boolean, default: true },
    },
  },
  { timestamps: true },
);

placeSchema.index({ point: '2dsphere' });

export default mongoose.model('Place', placeSchema);
