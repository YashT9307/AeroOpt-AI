import dotenv from 'dotenv';
dotenv.config({ path: '../.env' });

import mongoose from 'mongoose';
import {
  Organisation,
  AircraftRecord,
  MaintenanceRecord,
  InventoryRecord,
  Notification
} from '../models';

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI missing');

  await mongoose.connect(uri);

  const organisations = await Organisation.find().select('_id').lean();

  console.log('\n========== ALERT DATABASE DIAGNOSTIC ==========');
  console.log('Organisations:', organisations.length);

  for (const org of organisations) {
    const organizationId = org._id;

    const [
      aircraftTotal,
      unavailableAircraft,
      overdueAircraft,
      maintenanceTotal,
      delayedMaintenance,
      overdueDateMaintenance,
      inventoryTotal,
      lowStockItems,
      notificationTotal,
      activeNotifications,
      criticalNotifications
    ] = await Promise.all([
      AircraftRecord.countDocuments({ organizationId }),
      AircraftRecord.countDocuments({ organizationId, availabilityStatus: 'unavailable' }),
      AircraftRecord.countDocuments({ organizationId, maintenanceStatus: 'overdue' }),
      MaintenanceRecord.countDocuments({ organizationId }),
      MaintenanceRecord.countDocuments({ organizationId, status: 'delayed' }),
      MaintenanceRecord.countDocuments({
        organizationId,
        status: { $in: ['planned', 'in_progress', 'delayed'] },
        estimatedCompletionAt: { $lt: new Date() }
      }),
      InventoryRecord.countDocuments({ organizationId }),
      InventoryRecord.countDocuments({
        organizationId,
        $expr: { $lte: ['$availableQuantity', '$minimumThreshold'] }
      }),
      Notification.countDocuments({ organizationId }),
      Notification.countDocuments({ organizationId, isActive: true }),
      Notification.countDocuments({
        organizationId,
        isActive: true,
        severity: 'critical'
      })
    ]);

    console.log('\nOrganisation ID:', String(organizationId));
    console.log({
      aircraftTotal,
      unavailableAircraft,
      overdueAircraft,
      maintenanceTotal,
      delayedMaintenance,
      overdueDateMaintenance,
      inventoryTotal,
      lowStockItems,
      notificationTotal,
      activeNotifications,
      criticalNotifications
    });
  }

  const missingOrgFilter = {
    $or: [
      { organizationId: { $exists: false } },
      { organizationId: null }
    ]
  };

  console.log('\n========== RECORDS WITHOUT ORGANISATION ==========');
  console.log({
    aircraft: await AircraftRecord.countDocuments(missingOrgFilter),
    maintenance: await MaintenanceRecord.countDocuments(missingOrgFilter),
    inventory: await InventoryRecord.countDocuments(missingOrgFilter),
    notifications: await Notification.countDocuments(missingOrgFilter)
  });

  console.log('\n========== DIAGNOSTIC COMPLETE ==========');
  await mongoose.disconnect();
}

main().catch(async error => {
  console.error('Diagnostic failed:', error);
  await mongoose.disconnect();
  process.exitCode = 1;
});
