
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';

import { ApprovalRecord } from '../models';

dotenv.config({
  path: path.resolve(__dirname, '../../../.env')
});

async function createApprovalUniqueIndex() {
  const mongoUri = process.env.MONGODB_URI;

  if (!mongoUri) {
    throw new Error('MONGODB_URI is missing.');
  }

  await mongoose.connect(mongoUri);

  console.log('\nMongoDB connected.');

  // Recheck duplicate pending approvals immediately before deployment.
  const duplicates = await ApprovalRecord.aggregate([
    {
      $match: {
        status: 'pending',
        organizationId: { $exists: true }
      }
    },
    {
      $group: {
        _id: {
          organizationId: '$organizationId',
          actionType: '$actionType',
          targetRecordId: '$targetRecordId',
          resourceType: '$resourceType'
        },
        count: { $sum: 1 }
      }
    },
    {
      $match: {
        count: { $gt: 1 }
      }
    }
  ]);

  if (duplicates.length > 0) {
    throw new Error(
      `Deployment stopped: ${duplicates.length} duplicate groups found.`
    );
  }

  console.log('Duplicate check passed.');

  const indexName = await ApprovalRecord.collection.createIndex(
    {
      organizationId: 1,
      actionType: 1,
      targetRecordId: 1,
      resourceType: 1
    },
    {
      name: 'unique_pending_approval_per_org_resource',
      unique: true,
      partialFilterExpression: {
        organizationId: { $exists: true },
        status: 'pending'
      }
    }
  );

  console.log('\nApproval unique index created:', indexName);

  const indexes = await ApprovalRecord.collection.indexes();

  const verified = indexes.find(
    (index) =>
      index.name === 'unique_pending_approval_per_org_resource' &&
      index.unique === true
  );

  if (!verified) {
    throw new Error('Index creation verification failed.');
  }

  console.log('PASS: Unique approval index verified.');
}

createApprovalUniqueIndex()
  .catch((error: unknown) => {
    console.error('Index deployment failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
