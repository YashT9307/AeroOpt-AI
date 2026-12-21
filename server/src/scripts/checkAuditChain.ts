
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

  const db = mongoose.connection.db;

  if (!db) {
    throw new Error('MongoDB connection unavailable');
  }

  const hello = await db.admin().command({ hello: 1 });

  const supportsTransactions =
    Boolean(hello.setName) || hello.msg === 'isdbgrid';

  const [totalRecords, latestRecord, head] = await Promise.all([
    AuditLog.countDocuments(),

    AuditLog.findOne()
      .sort({ occurredAt: -1, _id: -1 })
      .select('_id entryHash occurredAt hashVersion')
      .lean(),

    AuditChainHead.findById('global').lean()
  ]);

  const verification = await verifyAuditChain();

  console.log('\n--- AUDIT VERIFICATION ---');
  console.log('Valid:', verification.valid);
  console.log('Verified:', verification.verified);
  console.log('Legacy:', verification.legacyUnverified);
  console.log('Total:', verification.total);

  console.log('\n--- CHAIN HEAD ---');
  console.log('Total records:', totalRecords);
  console.log('Head initialized:', Boolean(head));
  console.log('Sequence:', head?.sequence ?? 'Missing');

  console.log(
    'Latest hash matches:',
    Boolean(
      head &&
      head.lastEntryHash ===
        (latestRecord?.entryHash ?? 'GENESIS')
    )
  );

  console.log(
    'Latest timestamp matches:',
    Boolean(
      head &&
      (
        (head.lastOccurredAt?.getTime() ?? null) ===
        (latestRecord?.occurredAt?.getTime() ?? null)
      )
    )
  );

  console.log('\n--- TRANSACTIONS ---');
  console.log('Supported:', supportsTransactions);

  console.log('\nRead-only verification complete.');
}

main()
  .catch((error) => {
    console.error('Verification failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
