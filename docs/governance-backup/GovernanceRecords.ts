import { model, Schema } from 'mongoose';
import { commonOptions } from './common';

const simulationSchema = new Schema({
  name: { type: String, required: true, trim: true },
  description: String,
  baselineSnapshot: { type: Schema.Types.Mixed, required: true },
  scenarioInputs: { type: Schema.Types.Mixed, required: true },
  simulatedResults: { type: Schema.Types.Mixed, required: true },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true }
}, commonOptions);

const notificationSchema = new Schema({
  category: { type: String, enum: ['data_quality', 'stale_data', 'maintenance', 'inventory', 'availability', 'sync_failure', 'security'], required: true },
  severity: { type: String, enum: ['info', 'warning', 'critical'], required: true },
  title: { type: String, required: true },
  message: { type: String, required: true },
  isRead: { type: Boolean, default: false },
  acknowledgedAt: Date,
  acknowledgedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  relatedRecordId: String
}, commonOptions);

const auditLogSchema = new Schema({
  actorId: { type: Schema.Types.ObjectId, ref: 'User' },
  actorRole: String,
  action: { type: String, required: true },
  resourceType: String,
  resourceId: String,
  result: { type: String, enum: ['success', 'denied', 'failure'], required: true },
  approvalStatus: { type: String, enum: ['not_required', 'pending', 'approved', 'rejected'], default: 'not_required' },
  occurredAt: { type: Date, default: Date.now, immutable: true },
  previousHash: String,
  entryHash: String
}, { ...commonOptions, timestamps: false });

const approvalSchema = new Schema({
  actionType: { type: String, required: true },
  targetRecordId: { type: String, required: true },
  requestedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
  justification: String,
  reviewedAt: Date
}, commonOptions);

export const Simulation = model('Simulation', simulationSchema);
export const Notification = model('Notification', notificationSchema);
export const AuditLog = model('AuditLog', auditLogSchema);
export const ApprovalRecord = model('ApprovalRecord', approvalSchema);
