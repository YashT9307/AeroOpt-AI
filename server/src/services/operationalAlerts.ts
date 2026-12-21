
import {
  AircraftRecord,
  MaintenanceRecord,
  InventoryRecord,
  Notification
} from '../models';

interface AlertInput {
  organizationId: string;
  alertKey: string;
  category: 'availability' | 'maintenance' | 'inventory';
  severity: 'warning' | 'critical';
  title: string;
  message: string;
  relatedRecordId: string;
}

async function syncAlert(alert: AlertInput): Promise<void> {
  await Notification.findOneAndUpdate(
    {
      organizationId: alert.organizationId,
      alertKey: alert.alertKey
    },
    {
      $set: {
        category: alert.category,
        severity: alert.severity,
        title: alert.title,
        message: alert.message,
        relatedRecordId: alert.relatedRecordId,
        isActive: true
      },
      $setOnInsert: {
        organizationId: alert.organizationId,
        alertKey: alert.alertKey,
        isRead: false
      },
      $unset: {
        resolvedAt: 1
      }
    },
    {
      upsert: true,
      new: true,
      runValidators: true,
      setDefaultsOnInsert: true
    }
  );
}

async function resolveMissingAlerts(
  organizationId: string,
  activeKeys: string[]
): Promise<void> {
  const filter: Record<string, unknown> = {
    organizationId,
    isActive: true,
    alertKey: { $exists: true }
  };

  if (activeKeys.length > 0) {
    filter.alertKey = {
      $exists: true,
      $nin: activeKeys
    };
  }

  await Notification.updateMany(
    filter,
    {
      $set: {
        isActive: false,
        resolvedAt: new Date()
      }
    }
  );
}

export async function generateOperationalAlerts(
  organizationId: string
): Promise<void> {
  if (!organizationId) {
    throw new Error('Organisation context is required to generate alerts');
  }

  const activeKeys: string[] = [];

  const sync = (alert: Omit<AlertInput, 'organizationId'>) =>
    syncAlert({
      ...alert,
      organizationId
    });

  // 1. UNAVAILABLE AIRCRAFT
  const unavailableAircraft = await AircraftRecord.find({
    organizationId,
    availabilityStatus: 'unavailable'
  })
    .select('_id resourceCode category')
    .lean();

  for (const aircraft of unavailableAircraft) {
    const alertKey = `aircraft-unavailable-${aircraft._id}`;
    activeKeys.push(alertKey);

    await sync({
      alertKey,
      category: 'availability',
      severity: 'warning',
      title: 'Aircraft Unavailable',
      message: `Aircraft ${aircraft.resourceCode} is currently unavailable.`,
      relatedRecordId: String(aircraft._id)
    });
  }

  // 2. AIRCRAFT MAINTENANCE OVERDUE
  const overdueAircraft = await AircraftRecord.find({
    organizationId,
    maintenanceStatus: 'overdue'
  })
    .select('_id resourceCode')
    .lean();

  for (const aircraft of overdueAircraft) {
    const alertKey = `aircraft-maintenance-overdue-${aircraft._id}`;
    activeKeys.push(alertKey);

    await sync({
      alertKey,
      category: 'maintenance',
      severity: 'critical',
      title: 'Aircraft Maintenance Overdue',
      message: `Aircraft ${aircraft.resourceCode} has overdue maintenance.`,
      relatedRecordId: String(aircraft._id)
    });
  }

  // 3. DELAYED MAINTENANCE
  const delayedMaintenance = await MaintenanceRecord.find({
    organizationId,
    status: 'delayed'
  })
    .select('_id recordCode resourceCode')
    .lean();

  for (const record of delayedMaintenance) {
    const alertKey = `maintenance-delayed-${record._id}`;
    activeKeys.push(alertKey);

    await sync({
      alertKey,
      category: 'maintenance',
      severity: 'critical',
      title: 'Maintenance Delayed',
      message: `Maintenance record ${record.recordCode} for ${record.resourceCode} is delayed.`,
      relatedRecordId: String(record._id)
    });
  }

  // 4. OVERDUE MAINTENANCE COMPLETION DATE
  const overdueDateMaintenance = await MaintenanceRecord.find({
    organizationId,
    status: { $in: ['planned', 'in_progress', 'delayed'] },
    estimatedCompletionAt: { $lt: new Date() }
  })
    .select('_id recordCode resourceCode')
    .lean();

  for (const record of overdueDateMaintenance) {
    const alertKey = `maintenance-date-overdue-${record._id}`;
    activeKeys.push(alertKey);

    await sync({
      alertKey,
      category: 'maintenance',
      severity: 'critical',
      title: 'Maintenance Deadline Passed',
      message: `Maintenance ${record.recordCode} for ${record.resourceCode} has passed its estimated completion date.`,
      relatedRecordId: String(record._id)
    });
  }

  // 5. LOW INVENTORY
  const lowStockItems = await InventoryRecord.find({
    organizationId,
    $expr: {
      $lte: ['$availableQuantity', '$minimumThreshold']
    }
  })
    .select('_id itemCode category availableQuantity minimumThreshold unit')
    .lean();

  for (const item of lowStockItems) {
    const alertKey = `inventory-low-stock-${item._id}`;
    activeKeys.push(alertKey);

    await sync({
      alertKey,
      category: 'inventory',
      severity: 'warning',
      title: 'Low Inventory Warning',
      message: `${item.itemCode} (${item.category}) has ${item.availableQuantity} ${item.unit} available. Minimum threshold is ${item.minimumThreshold}.`,
      relatedRecordId: String(item._id)
    });
  }

  // 6. RESOLVE ONLY THIS ORGANISATION'S INACTIVE ALERTS
  await resolveMissingAlerts(organizationId, activeKeys);
}
