
import dotenv from 'dotenv';
import path from 'node:path';
import mongoose from 'mongoose';

import { connectDatabase } from '../config/database';
import { AuditLog, AuditChainHead } from '../models';
import { verifyAuditChain } from '../services/audit';

dotenv.config({
  path: path.resolve(__dirname, '../../../.env')
});

async function main() {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error('MONGODB_URI is not configured');
  }

  await connectDatabase(uri);

  const existingHead = await AuditChainHead.findById('global').lean();

  if (existingHead) {
    throw new Error(
      'Audit chain head already exists. Initialization cancelled.'
    );
  }

  const verification = await verifyAuditChain();

  if (!verification.valid) {
    throw new Error(
      `Existing audit chain verification failed: ${verification.reason}`
    );
  }

  const totalRecords = await AuditLog.countDocuments();

  const latestRecord = await AuditLog.findOne()
    .sort({ occurredAt: -1, _id: -1 })
    .select('entryHash occurredAt')
    .lean();

  if (totalRecords > 0 && !latestRecord?.entryHash) {
    throw new Error(
      'Latest audit record has no hash. Initialization cancelled.'
    );
  }

  const head = await AuditChainHead.create({
    _id: 'global',
    sequence: totalRecords,
    lastEntryHash: latestRecord?.entryHash ?? 'GENESIS',
    lastOccurredAt: latestRecord?.occurredAt ?? null,
    updatedAt: new Date()
  });

  console.log('\nAudit chain head initialized successfully.');
  console.log('Sequence:', head.sequence);
  console.log('Latest hash:', head.lastEntryHash);
  console.log('Existing audit records preserved:', totalRecords);
  console.log('Legacy records:', verification.legacyUnverified);
  console.log('Verified records:', verification.verified);
}

main()
  .catch((error) => {
    console.error('Initialization failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
