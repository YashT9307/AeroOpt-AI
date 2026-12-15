import { model, Schema } from 'mongoose';
import { commonOptions } from './common';

const ingestionJobSchema = new Schema({
  sourceId: { type: Schema.Types.ObjectId, ref: 'DataSource', required: true },
  fileName: String,
  format: { type: String, enum: ['csv', 'json', 'rest'], required: true },
  status: { type: String, enum: ['queued', 'processing', 'completed', 'failed', 'needs_review'], default: 'queued' },
  totalRows: { type: Number, default: 0 },
  acceptedRows: { type: Number, default: 0 },
  rejectedRows: { type: Number, default: 0 },
  issueSummary: [String],
  initiatedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true }
}, commonOptions);

const qualityReportSchema = new Schema({
  ingestionJobId: { type: Schema.Types.ObjectId, ref: 'IngestionJob' },
  completeness: { type: Number, min: 0, max: 100, required: true },
  freshness: { type: Number, min: 0, max: 100, required: true },
  consistency: { type: Number, min: 0, max: 100, required: true },
  sourceReliability: { type: Number, min: 0, max: 100, required: true },
  overallScore: { type: Number, min: 0, max: 100, required: true },
  issues: [{ code: String, severity: String, recordId: String, description: String }]
}, commonOptions);

const predictionSchema = new Schema({
  predictionType: { type: String, enum: ['maintenance_workload', 'administrative_demand', 'anomaly_detection'], required: true },
  modelName: { type: String, required: true },
  modelVersion: { type: String, required: true },
  inputDataTimestamp: { type: Date, required: true },
  predictedAt: { type: Date, required: true },
  result: { type: Schema.Types.Mixed, required: true },
  explanation: String,
  limitations: [String],
  metrics: Schema.Types.Mixed,
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' }
}, commonOptions);

const modelVersionSchema = new Schema({
  modelName: { type: String, required: true },
  version: { type: String, required: true },
  algorithm: { type: String, required: true },
  trainedAt: Date,
  metrics: Schema.Types.Mixed,
  artifactReference: String,
  status: { type: String, enum: ['development', 'validated', 'retired'], default: 'development' }
}, commonOptions);

export const IngestionJob = model('IngestionJob', ingestionJobSchema);
export const DataQualityReport = model('DataQualityReport', qualityReportSchema);
export const Prediction = model('Prediction', predictionSchema);
export const ModelVersion = model('ModelVersion', modelVersionSchema);
