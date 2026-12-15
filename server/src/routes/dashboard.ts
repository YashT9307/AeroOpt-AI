
import { Router } from 'express';

import { authenticate } from '../middleware/auth';

import {
  AircraftRecord,
  CrewRecord,
  InventoryRecord,
  MaintenanceRecord,
  DataSource,
  Notification,
  AuditLog
} from '../models';

import { generateOperationalAlerts } from '../services/operationalAlerts';

const router = Router();

router.use(authenticate);

// DASHBOARD OVERVIEW
router.get('/overview', async (_req, res, next) => {
  try {
    // Generate and synchronize intelligent alerts
    await generateOperationalAlerts();

    const [
      aircraft,
      crew,
      maintenance,
      inventory,
      sources,
      alerts,
      recentActivity
    ] = await Promise.all([
      AircraftRecord.aggregate([
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            available: {
              $sum: {
                $cond: [
                  { $eq: ['$availabilityStatus', 'available'] },
                  1,
                  0
                ]
              }
            }
          }
        }
      ]),

      CrewRecord.aggregate([
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            available: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $eq: ['$availabilityStatus', 'available'] },
                      { $eq: ['$dutyAvailable', true] }
                    ]
                  },
                  1,
                  0
                ]
              }
            }
          }
        }
      ]),

      MaintenanceRecord.aggregate([
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
            hours: { $sum: '$workloadHours' }
          }
        }
      ]),

      InventoryRecord.aggregate([
        {
          $group: {
            _id: null,
            items: { $sum: 1 },
            lowStock: {
              $sum: {
                $cond: [
                  { $lte: ['$availableQuantity', '$minimumThreshold'] },
                  1,
                  0
                ]
              }
            }
          }
        }
      ]),

      DataSource.countDocuments({ status: 'active' }),

      Notification.countDocuments({
        isRead: false,
        isActive: true
      }),

      AuditLog.find()
        .sort({ occurredAt: -1 })
        .limit(8)
        .lean()
    ]);

    const a = aircraft[0] ?? { total: 0, available: 0 };
    const c = crew[0] ?? { total: 0, available: 0 };
    const i = inventory[0] ?? { items: 0, lowStock: 0 };

    return res.json({
      success: true,

      data: {
        resources: {
          aircraft: {
            total: a.total,
            available: a.available,
            availabilityPercent: a.total
              ? Math.round((a.available / a.total) * 100)
              : 0
          },

          crew: {
            total: c.total,
            available: c.available,
            availabilityPercent: c.total
              ? Math.round((c.available / c.total) * 100)
              : 0
          },

          maintenance,

          inventory: {
            items: i.items,
            lowStock: i.lowStock
          }
        },

        activeDataSources: sources,
        unreadAlerts: alerts,
        recentActivity,
        lastSyncedAt: new Date().toISOString(),
        classification: 'synthetic administrative data'
      }
    });
  } catch (e) {
    next(e);
  }
});

// DASHBOARD ANALYTICS
router.get('/analytics', async (_req, res, next) => {
  try {
    const [
      aircraft,
      maintenance,
      inventory
    ] = await Promise.all([
      AircraftRecord.aggregate([
        {
          $group: {
            _id: '$availabilityStatus',
            count: { $sum: 1 }
          }
        }
      ]),

      MaintenanceRecord.aggregate([
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
            workloadHours: { $sum: '$workloadHours' }
          }
        }
      ]),

      InventoryRecord.find()
        .select('itemCode category availableQuantity minimumThreshold')
        .lean()
    ]);

    return res.json({
      success: true,
      data: {
        aircraftByStatus: aircraft,
        maintenanceByStatus: maintenance,
        inventory
      }
    });
  } catch (e) {
    next(e);
  }
});

export default router;
