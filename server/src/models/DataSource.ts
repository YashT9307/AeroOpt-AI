
import { model, Schema } from 'mongoose';
import { commonOptions } from './common';

const schema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organisation',
      default: undefined
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150
    },
    sourceType: {
      type: String,
      enum: ['csv', 'json', 'simulated_rest'],
      required: true
    },
    description: String,
    status: {
      type: String,
      enum: ['active', 'paused', 'error'],
      default: 'active'
    },
    reliabilityScore: {
      type: Number,
      min: 0,
      max: 1,
      default: 0.8
    },
    lastSyncAt: Date,
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true
    }
  },
  commonOptions
);

schema.index({ organizationId: 1, createdAt: -1 });
schema.index({ organizationId: 1, status: 1 });

export const DataSource = model('DataSource', schema);
