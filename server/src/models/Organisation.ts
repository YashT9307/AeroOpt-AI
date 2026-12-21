
import { model, Schema } from 'mongoose';
import { commonOptions } from './common';

const organisationSchema = new Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 150
  },
  slug: {
    type: String,
    required: true,
    lowercase: true,
    trim: true,
    unique: true,
    maxlength: 100
  },
  status: {
    type: String,
    enum: ['pending', 'active', 'rejected', 'suspended'],
    default: 'pending',
    required: true
  },
  contactName: {
    type: String,
    trim: true,
    maxlength: 100
  },
  contactEmail: {
    type: String,
    lowercase: true,
    trim: true
  },
  contactPhone: {
    type: String,
    trim: true
  },
  requestedAdminName: {
    type: String,
    trim: true,
    maxlength: 100
  },
  requestedAdminEmail: {
    type: String,
    lowercase: true,
    trim: true
  },
  reviewedBy: {
    type: Schema.Types.ObjectId,
    ref: 'User'
  },
  reviewedAt: Date,
  rejectionReason: {
    type: String,
    trim: true,
    maxlength: 1000
  }
}, commonOptions);

organisationSchema.index({ status: 1, createdAt: -1 });

export const Organisation = model('Organisation', organisationSchema);
