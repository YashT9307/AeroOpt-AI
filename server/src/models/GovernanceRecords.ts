
import { model, Schema } from 'mongoose';
import { commonOptions } from './common';

const organisationField = {
  type: Schema.Types.ObjectId,
  ref: 'Organisation',
  default: undefined
};

// SIMULATION MODEL
const simulationSchema = new Schema(
  {
    organizationId: organisationField,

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
  },
  commonOptions
);

simulationSchema.index({
  organizationId: 1,
  createdAt: -1
});

// NOTIFICATION MODEL
const notificationSchema = new Schema(
  {
    organizationId: organisationField,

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

    alertKey: {
      type: String
    },

    isActive: {
      type: Boolean,
      default: true
    },

    resolvedAt: Date
  },
  commonOptions
);

notificationSchema.index({
  organizationId: 1,
  createdAt: -1
});

notificationSchema.index(
  {
    organizationId: 1,
    alertKey: 1
  },
  {
    unique: true,
    partialFilterExpression: {
      organizationId: { $exists: true },
      alertKey: { $exists: true }
    }
  }
);

// AUDIT LOG MODEL
const auditLogSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organisation',
      default: undefined
    },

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

    previousHash: String,

    entryHash: String,

    hashVersion: {
      type: Number,
      default: 1
    }
  },
  {
    ...commonOptions,
    timestamps: false
  }
);

auditLogSchema.index({
  organizationId: 1,
  occurredAt: -1
});

// APPROVAL MODEL
const approvalSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organisation',
      default: undefined
    },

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
      enum: [
        'pending',
        'approved',
        'rejected'
      ],
      default: 'pending'
    },

    justification: String,

    reviewedAt: Date
  },
  commonOptions
);

// Organisation-scoped approval listing
approvalSchema.index({
  organizationId: 1,
  status: 1,
  createdAt: -1
});

// Prevent duplicate pending approvals for the same resource
approvalSchema.index(
  {
    organizationId: 1,
    actionType: 1,
    targetRecordId: 1,
    resourceType: 1
  },
  {
    unique: true,
    partialFilterExpression: {
      organizationId: { $exists: true },
      status: 'pending'
    }
  }
);

// MODEL EXPORTS
export const Simulation = model(
  'Simulation',
  simulationSchema
);

export const Notification = model(
  'Notification',
  notificationSchema
);

export const AuditLog = model(
  'AuditLog',
  auditLogSchema
);

export const ApprovalRecord = model(
  'ApprovalRecord',
  approvalSchema
);
