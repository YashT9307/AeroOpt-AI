
import { model, Schema } from 'mongoose';
import { commonOptions, sourceFields } from './common';

const crewSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organisation',
      default: undefined,
      index: true
    },

    personnelCode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true
    },

    roleCategory: {
      type: String,
      required: true,
      trim: true
    },

    availabilityStatus: {
      type: String,
      enum: [
        'available',
        'unavailable',
        'leave',
        'under_review'
      ],
      required: true
    },

    qualificationValid: {
      type: Boolean,
      required: true
    },

    dutyAvailable: {
      type: Boolean,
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

// Personnel codes are unique within an organisation.
crewSchema.index(
  {
    organizationId: 1,
    personnelCode: 1
  },
  {
    unique: true,
    partialFilterExpression: {
      organizationId: { $exists: true }
    }
  }
);

crewSchema.index({
  organizationId: 1,
  availabilityStatus: 1
});

export const CrewRecord = model(
  'CrewRecord',
  crewSchema
);
