import mongoose from 'mongoose';

const urlSchema = new mongoose.Schema(
  {
    originalUrl: {
      type: String,
      required: true,
      trim: true
    },
    shortCode: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    customAlias: {
      type: String,
      trim: true,
      lowercase: true,
      unique: true,
      sparse: true
    },
    expiresAt: {
      type: Date,
      default: null,
      index: true
    },
    clickCount: {
      type: Number,
      default: 0,
      min: 0
    },
    lastClickedAt: {
      type: Date,
      default: null
    },
    clickEvents: {
      type: [{
        _id: false,
        timestamp: { type: Date, required: true },
        referrer: { type: String, default: null, maxlength: 2048 },
        userAgent: { type: String, default: null, maxlength: 512 }
      }],
      default: []
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true
    }
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

urlSchema.index({ createdAt: -1 });
urlSchema.index({ 'clickEvents.timestamp': -1 });

const Url = mongoose.model('Url', urlSchema);

export default Url;
