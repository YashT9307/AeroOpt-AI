
import { Schema } from 'mongoose';

export const commonOptions = {
  timestamps: true,
  versionKey: false as const,
  strict: 'throw' as const
};

export const sourceFields = {
  sourceId: { type: Schema.Types.ObjectId, ref: 'DataSource' },
  sourceRecordId: { type: String, trim: true },
  lastSyncedAt: { type: Date },
  recordClassification: {
    type: String,
    enum: ['verified', 'estimated', 'simulated'],
    default: 'simulated',
    required: true
  }
};
