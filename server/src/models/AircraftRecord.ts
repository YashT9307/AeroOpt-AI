
import { model, Schema } from 'mongoose';
import { commonOptions, sourceFields } from './common';

const schema = new Schema({
  resourceCode: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  category: {
    type: String,
    required: true,
    trim: true
  },
  availabilityStatus: {
    type: String,
    enum: ['available', 'unavailable', 'under_review'],
    required: true
  },
  maintenanceStatus: {
    type: String,
    enum: ['clear', 'scheduled', 'in_progress', 'overdue'],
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
}, commonOptions);

schema.index({
  availabilityStatus: 1,
  maintenanceStatus: 1
});

export const AircraftRecord = model('AircraftRecord', schema);
