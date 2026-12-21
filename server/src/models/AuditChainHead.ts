
import { model, Schema } from 'mongoose';

const auditChainHeadSchema = new Schema(
  {
    _id: {
      type: String,
      default: 'global',
      immutable: true
    },
    sequence: {
      type: Number,
      required: true,
      default: 0,
      min: 0
    },
    lastEntryHash: {
      type: String,
      required: true,
      default: 'GENESIS'
    },
    lastOccurredAt: {
      type: Date,
      default: null
    },
    updatedAt: {
      type: Date,
      required: true,
      default: Date.now
    }
  },
  {
    versionKey: false,
    timestamps: false
  }
);

export const AuditChainHead = model(
  'AuditChainHead',
  auditChainHeadSchema
);
