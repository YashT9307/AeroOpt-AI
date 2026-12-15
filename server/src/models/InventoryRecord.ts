
import { model, Schema } from 'mongoose';
import { commonOptions, sourceFields } from './common';

const schema = new Schema({
  itemCode: { type: String, required: true, unique: true },
  itemName: { type: String, required: true, trim: true },
  storageLocation: { type: String, default: '', trim: true },

  category: { type: String, required: true },
  availableQuantity: { type: Number, min: 0, required: true },
  allocatedQuantity: { type: Number, min: 0, required: true },
  minimumThreshold: { type: Number, min: 0, required: true },
  unit: { type: String, default: 'units' },
  lastUpdatedAt: { type: Date, required: true },

  createdBy: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },

  ...sourceFields
}, commonOptions);

schema.index({ category: 1 });

export const InventoryRecord = model('InventoryRecord', schema);
