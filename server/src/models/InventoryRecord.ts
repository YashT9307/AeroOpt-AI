
import { model, Schema } from 'mongoose';
import { commonOptions, sourceFields } from './common';

const inventorySchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organisation',
      default: undefined,
      index: true
    },

    itemCode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true
    },

    itemName: {
      type: String,
      required: true,
      trim: true
    },

    storageLocation: {
      type: String,
      default: '',
      trim: true
    },

    category: {
      type: String,
      required: true,
      trim: true
    },

    availableQuantity: {
      type: Number,
      min: 0,
      required: true
    },

    allocatedQuantity: {
      type: Number,
      min: 0,
      required: true
    },

    minimumThreshold: {
      type: Number,
      min: 0,
      required: true
    },

    unit: {
      type: String,
      default: 'units',
      trim: true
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

// Item codes are unique within each organisation.
inventorySchema.index(
  {
    organizationId: 1,
    itemCode: 1
  },
  {
    unique: true,
    partialFilterExpression: {
      organizationId: { $exists: true }
    }
  }
);

inventorySchema.index({
  organizationId: 1,
  category: 1
});

export const InventoryRecord = model(
  'InventoryRecord',
  inventorySchema
);
