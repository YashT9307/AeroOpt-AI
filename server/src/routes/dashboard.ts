
import { Router } from 'express';
import { Types } from 'mongoose';

import { authenticate, authorize } from '../middleware/auth';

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

router.use(
  authorize(
    'organization_admin',
    'data_manager',
    'analyst',
    'viewer',
    'auditor'
  )
);

function getOrganizationId(
  req: Parameters<Parameters<typeof router.get>[1]>[0]
): string {
  const organizationId = req.user?.organizationId;

  if (!organizationId || !Types.ObjectId.isValid(organizationId)) {
    throw new Error('Valid organisation context is required');
  }

  return organizationId;
}

// GET /api/dashboard/overview
router.get('/overview', async (req, res, next) => {
  try {
    const organizationId = getOrganizationId(req);

    // Aggregation pipelines do not automatically cast strings to ObjectIds.
    const organizationObjectId = new Types.ObjectId(organizationId);

    // Use ObjectId for aggregation $match stages.
    const aggregateScope = {
      organizationId: organizationObjectId
    };

    // Keep normal Mongoose query scope.
    const queryScope = {
      organizationId
    };

    await generateOperationalAlerts(organizationId);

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
        { $match: aggregateScope },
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
        { $match: aggregateScope },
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
        { $match: aggregateScope },
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
            hours: { $sum: '$workloadHours' }
          }
        }
      ]),

      InventoryRecord.aggregate([
        { $match: aggregateScope },
        {
          $group: {
            _id: null,
            items: { $sum: 1 },
            lowStock: {
              $sum: {
                $cond: [
                  {
                    $lte: [
                      '$availableQuantity',
                      '$minimumThreshold'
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

      DataSource.countDocuments({
        ...queryScope,
        status: 'active'
      }),

      Notification.countDocuments({
        ...queryScope,
        isRead: false,
        isActive: true
      }),

      AuditLog.find(queryScope)
        .sort({ occurredAt: -1, _id: -1 })
        .limit(8)
        .lean()
    ]);

    const aircraftData = aircraft[0] ?? {
      total: 0,
      available: 0
    };

    const crewData = crew[0] ?? {
      total: 0,
      available: 0
    };

    const inventoryData = inventory[0] ?? {
      items: 0,
      lowStock: 0
    };

    return res.json({
      success: true,
      data: {
        resources: {
          aircraft: {
            total: aircraftData.total,
            available: aircraftData.available,
            availabilityPercent: aircraftData.total
              ? Math.round(
                  (aircraftData.available / aircraftData.total) * 100
                )
              : 0
          },

          crew: {
            total: crewData.total,
            available: crewData.available,
            availabilityPercent: crewData.total
              ? Math.round(
                  (crewData.available / crewData.total) * 100
                )
              : 0
          },

          maintenance,

          inventory: {
            items: inventoryData.items,
            lowStock: inventoryData.lowStock
          }
        },

        activeDataSources: sources,
        unreadAlerts: alerts,
        recentActivity,
        lastSyncedAt: new Date().toISOString(),
        classification: 'synthetic administrative data'
      }
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/dashboard/analytics
router.get('/analytics', async (req, res, next) => {
  try {
    const organizationId = getOrganizationId(req);

    const organizationObjectId = new Types.ObjectId(organizationId);

    const aggregateScope = {
      organizationId: organizationObjectId
    };

    const queryScope = {
      organizationId
    };

    const [
      aircraft,
      maintenance,
      inventory
    ] = await Promise.all([
      AircraftRecord.aggregate([
        { $match: aggregateScope },
        {
          $group: {
            _id: '$availabilityStatus',
            count: { $sum: 1 }
          }
        }
      ]),

      MaintenanceRecord.aggregate([
        { $match: aggregateScope },
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
            workloadHours: { $sum: '$workloadHours' }
          }
        }
      ]),

      InventoryRecord.find(queryScope)
        .select(
          'itemCode category availableQuantity minimumThreshold'
        )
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
  } catch (error) {
    next(error);
  }
});

export default router;
