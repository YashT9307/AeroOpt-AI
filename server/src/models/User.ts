import { model, Schema } from 'mongoose';
import { commonOptions } from './common';

const userSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  role: {
    type: String,
    enum: ['system_admin', 'data_manager', 'analyst', 'viewer', 'auditor'],
    required: true,
    default: 'viewer'
  },
  status: { type: String, enum: ['active', 'disabled', 'locked'], default: 'active' },
  refreshTokenHash: { type: String, select: false },
  passwordResetTokenHash: { type: String, select: false },
  passwordResetExpiresAt: Date,
  lastLoginAt: Date
}, commonOptions);

userSchema.index({ email: 1 }, { unique: true });
export const User = model('User', userSchema);
