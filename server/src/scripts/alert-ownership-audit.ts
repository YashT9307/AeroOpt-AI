import dotenv from 'dotenv';
import path from 'node:path';
import mongoose from 'mongoose';

dotenv.config({
  path: path.resolve(process.cwd(), '../.env')
});

import {
  User,
  Organisation,
  AircraftRecord,
  MaintenanceRecord,
  InventoryRecord,
  Notification
} from '../models';

import { connectDatabase } from '../config/database';

async function audit() {
  try {
    if (!process.env.MONGODB_URI) {
      throw new Error('MONGODB_URI is missing');
    }

    await connectDatabase(process.env.MONGODB_URI);

    console.log('\n========== USER OWNERSHIP ==========');

    const users = await User.find({})
      .select('name email role organizationId status')
      .lean();

    console.dir(users, { depth: null });

    console.log('\n========== UNASSIGNED RESOURCE OWNERS ==========');

    const [aircraft, maintenance, inventory] = await Promise.all([
      AircraftRecord.find({
        $or: [
          { organizationId: { $exists: false } },
          { organizationId: null }
        ]
      })
        .select('resourceCode category createdBy createdAt')
        .populate('createdBy', 'name email role organizationId')
        .lean(),

      MaintenanceRecord.find({
        $or: [
          { organizationId: { $exists: false } },
          { organizationId: null }
        ]
      })
        .select('recordCode resourceCode status createdBy createdAt')
        .populate('createdBy', 'name email role organizationId')
        .lean(),

      InventoryRecord.find({
        $or: [
          { organizationId: { $exists: false } },
          { organizationId: null }
        ]
      })
        .select('itemCode itemName createdBy createdAt')
        .populate('createdBy', 'name email role organizationId')
        .lean()
    ]);

    console.log('\nAIRCRAFT:');
    console.dir(aircraft, { depth: null });

    console.log('\nMAINTENANCE:');
    console.dir(maintenance, { depth: null });

    console.log('\nINVENTORY:');
    console.dir(inventory, { depth: null });

    console.log('\n========== UNASSIGNED NOTIFICATION AUDIT ==========');

    const notifications = await Notification.find({
      $or: [
        { organizationId: { $exists: false } },
        { organizationId: null }
      ]
    })
      .select('category severity title alertKey relatedRecordId isActive createdAt')
      .lean();

    console.dir(notifications, { depth: null });

    console.log('\n========== AUDIT COMPLETE ==========');
  } catch (error) {
    console.error('Audit failed:', error);
  } finally {
    await mongoose.disconnect();
  }
}

audit();
