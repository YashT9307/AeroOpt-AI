
import { model, Schema } from 'mongoose';
import { commonOptions, sourceFields } from './common';

const maintenanceSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organisation',
      default: undefined,
      index: true
    },

    recordCode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true
    },

    resourceCode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true
    },

    maintenanceCategory: {
      type: String,
      required: true,
      trim: true
    },

    status: {
      type: String,
      enum: [
        'planned',
        'in_progress',
        'completed',
        'delayed'
      ],
      required: true
    },

    openedAt: {
      type: Date,
      required: true
    },

    estimatedCompletionAt: {
      type: Date
    },

    completedAt: {
      type: Date
    },

    lastUpdatedAt: {
      type: Date,
      required: true
    },

    workloadHours: {
      type: Number,
      min: 0,
      required: true
    },

    notes: {
      type: String,
      maxlength: 1000
    },

    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },

    ...sourceFields
  },
  commonOptions
);

// Maintenance record codes are unique per organisation.
maintenanceSchema.index(
  {
    organizationId: 1,
    recordCode: 1
  },
  {
    unique: true,
    partialFilterExpression: {
      organizationId: { $exists: true }
    }
  }
);

maintenanceSchema.index({
  organizationId: 1,
  resourceCode: 1
});

maintenanceSchema.index({
  organizationId: 1,
  status: 1,
  estimatedCompletionAt: 1
});

export const MaintenanceRecord = model(
  'MaintenanceRecord',
  maintenanceSchema
);
