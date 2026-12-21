
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';

import { ApprovalRecord } from '../models';

dotenv.config({
  path: path.resolve(__dirname, '../../../.env')
});

async function checkPendingApprovalDuplicates() {
  const mongoUri = process.env.MONGODB_URI;

  if (!mongoUri) {
    throw new Error('MONGODB_URI is missing from environment.');
  }

  await mongoose.connect(mongoUri);

  console.log('\nMongoDB connected.');
  console.log('Checking pending approval duplicates...\n');

  const duplicates = await ApprovalRecord.aggregate([
    {
      $match: {
        status: 'pending'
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
        count: { $sum: 1 },
        approvalIds: { $push: '$_id' },
        requestedBy: { $push: '$requestedBy' }
      }
    },
    {
      $match: {
        count: { $gt: 1 }
      }
    },
    {
      $sort: {
        count: -1
      }
    }
  ]);

  if (duplicates.length === 0) {
    console.log('PASS: No duplicate pending approvals found.');
  } else {
    console.log(`WARNING: ${duplicates.length} duplicate groups found.\n`);

    for (const duplicate of duplicates) {
      console.log({
        organizationId: duplicate._id.organizationId?.toString() ?? null,
        actionType: duplicate._id.actionType,
        targetRecordId: duplicate._id.targetRecordId,
        resourceType: duplicate._id.resourceType ?? null,
        count: duplicate.count,
        approvalIds: duplicate.approvalIds.map(
          (id: mongoose.Types.ObjectId) => id.toString()
        ),
        requestedBy: duplicate.requestedBy.map(
          (id: mongoose.Types.ObjectId) => id.toString()
        )
      });
    }
  }

  const totalPending = await ApprovalRecord.countDocuments({
    status: 'pending'
  });

  console.log('\nTotal pending approvals:', totalPending);
  console.log('Duplicate groups:', duplicates.length);
  console.log('\nRead-only check completed.');
}

checkPendingApprovalDuplicates()
  .catch((error: unknown) => {
    console.error('Duplicate check failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
