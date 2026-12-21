
import { model, Schema } from 'mongoose';
import { commonOptions, sourceFields } from './common';

const aircraftSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organisation',
      default: undefined,
      index: true
    },

    resourceCode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true
    },

    category: {
      type: String,
      required: true,
      trim: true
    },

    availabilityStatus: {
      type: String,
      enum: [
        'available',
        'unavailable',
        'under_review'
      ],
      required: true
    },

    maintenanceStatus: {
      type: String,
      enum: [
        'clear',
        'scheduled',
        'in_progress',
        'overdue'
      ],
      required: true
    },

    lastUpdatedAt: {
      type: Date,
      required: true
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

// Each organisation can maintain its own resource codes.
// Existing legacy records are temporarily supported.
aircraftSchema.index(
  {
    organizationId: 1,
    resourceCode: 1
  },
  {
    unique: true,
    partialFilterExpression: {
      organizationId: { $exists: true }
    }
  }
);

aircraftSchema.index({
  organizationId: 1,
  availabilityStatus: 1,
  maintenanceStatus: 1
});

export const AircraftRecord = model(
  'AircraftRecord',
  aircraftSchema
);
