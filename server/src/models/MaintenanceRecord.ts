
import { model, Schema } from 'mongoose';
import { commonOptions, sourceFields } from './common';

const schema = new Schema({
  recordCode: { type: String, required: true, unique: true },
  resourceCode: { type: String, required: true, index: true },
  maintenanceCategory: { type: String, required: true },
  status: {
    type: String,
    enum: ['planned', 'in_progress', 'completed', 'delayed'],
    required: true
  },
  openedAt: { type: Date, required: true },
  estimatedCompletionAt: Date,
  completedAt: Date,
  lastUpdatedAt: { type: Date, required: true },
  workloadHours: { type: Number, min: 0, required: true },
  notes: { type: String, maxlength: 1000 },
  createdBy: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  ...sourceFields
}, commonOptions);

schema.index({ status: 1, estimatedCompletionAt: 1 });

export const MaintenanceRecord = model('MaintenanceRecord', schema);
