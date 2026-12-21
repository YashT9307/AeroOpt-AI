
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';

import { ApprovalRecord } from '../models';

dotenv.config({
  path: path.resolve(__dirname, '../../../.env')
});

async function checkApprovalIndexes() {
  const mongoUri = process.env.MONGODB_URI;

  if (!mongoUri) {
    throw new Error('MONGODB_URI is missing.');
  }

  await mongoose.connect(mongoUri);

  console.log('\nMongoDB connected.');
  console.log('Inspecting ApprovalRecord indexes...\n');

  const indexes = await ApprovalRecord.collection.indexes();

  for (const index of indexes) {
    console.log({
      name: index.name,
      key: index.key,
      unique: index.unique ?? false,
      partialFilterExpression:
        index.partialFilterExpression ?? null
    });
  }

  const expectedIndex = indexes.find(
    (index) =>
      index.key?.organizationId === 1 &&
      index.key?.actionType === 1 &&
      index.key?.targetRecordId === 1 &&
      index.key?.resourceType === 1 &&
      index.unique === true
  );

  console.log('\nExpected tenant approval unique index:');

  if (expectedIndex) {
    console.log('FOUND:', expectedIndex.name);
  } else {
    console.log('NOT FOUND — index still needs safe deployment.');
  }

  console.log('\nRead-only index inspection completed.');
}

checkApprovalIndexes()
  .catch((error: unknown) => {
    console.error('Index inspection failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
