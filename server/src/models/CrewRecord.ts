import { model, Schema } from 'mongoose';
import { commonOptions, sourceFields } from './common';

const schema = new Schema({
  personnelCode: { type: String, required: true, unique: true, trim: true },
  roleCategory: { type: String, required: true, trim: true },
  availabilityStatus: { type: String, enum: ['available', 'unavailable', 'leave', 'under_review'], required: true },
  qualificationValid: { type: Boolean, required: true },
  dutyAvailable: { type: Boolean, required: true },
  lastUpdatedAt: { type: Date, required: true },
  createdBy: {
  type: Schema.Types.ObjectId,
  ref: 'User',
  required: true
},
  ...sourceFields
}, commonOptions);

schema.index({ availabilityStatus: 1 });
export const CrewRecord = model('CrewRecord', schema);
