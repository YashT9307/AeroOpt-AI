
import dotenv from 'dotenv';
import path from 'node:path';
import mongoose from 'mongoose';

import { connectDatabase } from '../config/database';
import { AuditLog, AuditChainHead } from '../models';
import {
  writeAudit,
  verifyAuditChain
} from '../services/audit';

dotenv.config({
  path: path.resolve(__dirname, '../../../.env')
});

async function main() {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error('MONGODB_URI is not configured');
  }

  await connectDatabase(uri);

  const initialHead = await AuditChainHead.findById('global').lean();

  if (!initialHead) {
    throw new Error('Audit chain head is missing');
  }

  const initialCount = await AuditLog.countDocuments();

  if (initialHead.sequence !== initialCount) {
    throw new Error('Audit sequence and record count do not match');
  }

  console.log('Starting 5 concurrent audit writes...');

  await Promise.all(
    Array.from({ length: 5 }, (_, index) =>
      writeAudit({
        actorRole: 'system_admin',
        action: 'system.audit_chain.self_test',
        resourceType: 'audit_chain',
        resourceId: `concurrency-test-${index + 1}`,
        result: 'success'
      })
    )
  );

  const finalCount = await AuditLog.countDocuments();
  const finalHead = await AuditChainHead.findById('global').lean();

  const verification = await verifyAuditChain();

  console.log('\n--- CONCURRENCY TEST RESULTS ---');
  console.log('Initial records:', initialCount);
  console.log('Final records:', finalCount);
  console.log('Expected new entries: 5');
  console.log('Actual new entries:', finalCount - initialCount);
  console.log('Final sequence:', finalHead?.sequence);
  console.log('Chain valid:', verification.valid);
  console.log('Verified hashes:', verification.verified);
  console.log('Legacy records:', verification.legacyUnverified);

  const passed =
    finalCount === initialCount + 5 &&
    finalHead?.sequence === finalCount &&
    verification.valid &&
    verification.total === finalCount &&
    finalHead?.lastEntryHash !== initialHead.lastEntryHash;

  console.log(
    '\nRESULT:',
    passed ? 'PASS' : 'FAIL'
  );

  if (!passed) {
    throw new Error('Audit concurrency test failed');
  }
}

main()
  .catch((error) => {
    console.error('Concurrency test failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
