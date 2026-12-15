
import { model, Schema } from 'mongoose';
import { commonOptions } from './common';

// SIMULATION MODEL
const simulationSchema = new Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  description: String,
  baselineSnapshot: {
    type: Schema.Types.Mixed,
    required: true
  },
  scenarioInputs: {
    type: Schema.Types.Mixed,
    required: true
  },
  simulatedResults: {
    type: Schema.Types.Mixed,
    required: true
  },
  createdBy: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true
  }
}, commonOptions);

// NOTIFICATION MODEL
const notificationSchema = new Schema({
  category: {
    type: String,
    enum: [
      'data_quality',
      'stale_data',
      'maintenance',
      'inventory',
      'availability',
      'sync_failure',
      'security'
    ],
    required: true
  },

  severity: {
    type: String,
    enum: ['info', 'warning', 'critical'],
    required: true
  },

  title: {
    type: String,
    required: true
  },

  message: {
    type: String,
    required: true
  },

  isRead: {
    type: Boolean,
    default: false
  },

  acknowledgedAt: Date,

  acknowledgedBy: {
    type: Schema.Types.ObjectId,
    ref: 'User'
  },

  relatedRecordId: String,

  // Intelligent alert tracking
  alertKey: {
    type: String,
    unique: true,
    sparse: true
  },

  isActive: {
    type: Boolean,
    default: true
  },

  resolvedAt: Date

}, commonOptions);

// AUDIT LOG MODEL
const auditLogSchema = new Schema({
  actorId: {
    type: Schema.Types.ObjectId,
    ref: 'User'
  },

  actorRole: String,

  action: {
    type: String,
    required: true
  },

  resourceType: String,
  resourceId: String,

  result: {
    type: String,
    enum: ['success', 'denied', 'failure'],
    required: true
  },

  approvalStatus: {
    type: String,
    enum: [
      'not_required',
      'pending',
      'approved',
      'rejected'
    ],
    default: 'not_required'
  },

  occurredAt: {
    type: Date,
    default: Date.now,
    immutable: true
  },

  previousHash: {
    type: String
  },

  entryHash: {
    type: String
  },

  // Version 1 = legacy audit records
  // Version 2 = SHA-256 verification format
  hashVersion: {
    type: Number,
    default: 1
  }

}, {
  ...commonOptions,
  timestamps: false
});

// APPROVAL MODEL
const approvalSchema = new Schema({
  actionType: {
    type: String,
    required: true
  },

  targetRecordId: {
    type: String,
    required: true
  },

  resourceType: {
    type: String,
    enum: [
      'aircraft',
      'crew',
      'maintenance',
      'inventory'
    ]
  },

  proposedChanges: {
    type: Schema.Types.Mixed
  },

  requestedBy: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },

  reviewedBy: {
    type: Schema.Types.ObjectId,
    ref: 'User'
  },

  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected'],
    default: 'pending'
  },

  justification: String,
  reviewedAt: Date

}, commonOptions);

// MODEL EXPORTS
export const Simulation = model('Simulation', simulationSchema);

export const Notification = model('Notification', notificationSchema);

export const AuditLog = model('AuditLog', auditLogSchema);

export const ApprovalRecord = model('ApprovalRecord', approvalSchema);
