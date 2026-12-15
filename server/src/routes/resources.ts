
import { Router } from 'express';
import { z } from 'zod';
import { Types } from 'mongoose';

import {
  AircraftRecord,
  CrewRecord,
  InventoryRecord,
  MaintenanceRecord,
  ApprovalRecord
} from '../models';

import { authenticate, authorize } from '../middleware/auth';
import { writeAudit } from '../services/audit';

const router = Router();

router.use(authenticate);

// Resource types
type ResourceKind =
  | 'aircraft'
  | 'crew'
  | 'maintenance'
  | 'inventory';

const resourceKinds = [
  'aircraft',
  'crew',
  'maintenance',
  'inventory'
] as const;

function isResourceKind(value: string): value is ResourceKind {
  return resourceKinds.includes(value as ResourceKind);
}

// Resource validation schemas
const schemas: Record<string, z.ZodObject<any>> = {
  aircraft: z.object({
    resourceCode: z.string().trim().min(2).max(40),
    category: z.string().trim().min(2).max(80),
    availabilityStatus: z.enum([
      'available',
      'unavailable',
      'under_review'
    ]),
    maintenanceStatus: z.enum([
      'clear',
      'scheduled',
      'in_progress',
      'overdue'
    ]),
    lastUpdatedAt: z.coerce.date().optional(),
    recordClassification: z.enum([
      'verified',
      'estimated',
      'simulated'
    ]).default('simulated')
  }),

  crew: z.object({
    personnelCode: z.string().trim().min(2).max(40),
    roleCategory: z.string().trim().min(2).max(80),
    availabilityStatus: z.enum([
      'available',
      'unavailable',
      'leave',
      'under_review'
    ]),
    qualificationValid: z.boolean(),
    dutyAvailable: z.boolean(),
    lastUpdatedAt: z.coerce.date().optional(),
    recordClassification: z.enum([
      'verified',
      'estimated',
      'simulated'
    ]).default('simulated')
  }),

  maintenance: z.object({
    recordCode: z.string().trim().min(2).max(40),
    resourceCode: z.string().trim().min(2).max(40),
    maintenanceCategory: z.string().trim().min(2).max(80),
    status: z.enum([
      'planned',
      'in_progress',
      'completed',
      'delayed'
    ]),
    openedAt: z.coerce.date(),
    estimatedCompletionAt: z.coerce.date().optional(),
    workloadHours: z.number().min(0).max(100000),
    notes: z.string().max(1000).optional(),
    recordClassification: z.enum([
      'verified',
      'estimated',
      'simulated'
    ]).default('simulated')
  }),

  inventory: z.object({
    itemCode: z.string().trim().min(2).max(40),
    itemName: z.string().trim().min(2).max(100),
    storageLocation: z.string().trim().max(100).optional().default(''),
    category: z.string().trim().min(2).max(80),
    availableQuantity: z.number().int().min(0),
    allocatedQuantity: z.number().int().min(0),
    minimumThreshold: z.number().int().min(0),
    unit: z.string().max(30).default('units'),
    lastUpdatedAt: z.coerce.date().optional(),
    recordClassification: z.enum([
      'verified',
      'estimated',
      'simulated'
    ]).default('simulated')
  })
};

// Resource model mapping
const models: Record<ResourceKind, any> = {
  aircraft: AircraftRecord,
  crew: CrewRecord,
  maintenance: MaintenanceRecord,
  inventory: InventoryRecord
};

const writers = ['system_admin', 'data_manager'];

// GET RESOURCE RECORDS
router.get('/:kind', async (req, res, next) => {
  try {
    const rawKind = req.params.kind;

    if (!isResourceKind(rawKind)) {
      return res.status(404).json({
        success: false,
        message: 'Unknown resource type'
      });
    }

    const kind: ResourceKind = rawKind;
    const Model = models[kind];

    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(
      100,
      Math.max(1, Number(req.query.limit) || 20)
    );

    const filter: Record<string, unknown> = {};
    const status = String(req.query.status || '');

    if (status) {
      if (kind === 'aircraft' || kind === 'crew') {
        filter.availabilityStatus = status;
      } else if (kind === 'maintenance') {
        filter.status = status;
      } else if (kind === 'inventory') {
        if (status === 'out_of_stock') {
          filter.availableQuantity = 0;
        } else if (status === 'low_stock') {
          filter.$expr = {
            $and: [
              { $gt: ['$availableQuantity', 0] },
              { $lte: ['$availableQuantity', '$minimumThreshold'] }
            ]
          };
        } else if (status === 'available') {
          filter.$expr = {
            $gt: ['$availableQuantity', '$minimumThreshold']
          };
        }
      }
    }

    const [items, total] = await Promise.all([
      Model.find(filter)
        .sort({ updatedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),

      Model.countDocuments(filter)
    ]);

    return res.json({
      success: true,
      data: items,
      meta: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (e) {
    next(e);
  }
});

// CREATE RESOURCE RECORD
router.post(
  '/:kind',
  authorize(...writers as any),
  async (req, res, next) => {
    try {
      const rawKind = req.params.kind;

      if (!isResourceKind(rawKind)) {
        return res.status(404).json({
          success: false,
          message: 'Unknown resource type'
        });
      }

      const kind: ResourceKind = rawKind;
      const Model = models[kind];
      const schema = schemas[kind];

      const parsed = schema.parse(req.body);
      const now = new Date();

      const item = await Model.create({
        ...parsed,
        lastUpdatedAt: parsed.lastUpdatedAt ?? now,
        createdBy: req.user!.id
      });

      await writeAudit({
        actorId: req.user!.id,
        actorRole: req.user!.role,
        action: `resource.${kind}.create`,
        resourceType: kind,
        resourceId: item.id,
        result: 'success',
        approvalStatus: 'not_required'
      });

      return res.status(201).json({
        success: true,
        data: item,
        message: 'Resource created successfully'
      });
    } catch (e) {
      next(e);
    }
  }
);

// SUBMIT RESOURCE UPDATE FOR APPROVAL
router.patch(
  '/:kind/:id',
  authorize(...writers as any),
  async (req, res, next) => {
    try {
      const rawKind = req.params.kind;

      if (!isResourceKind(rawKind)) {
        return res.status(404).json({
          success: false,
          message: 'Unknown resource type'
        });
      }

      const kind: ResourceKind = rawKind;
      const Model = models[kind];
      const schema = schemas[kind];

      if (!Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid resource ID'
        });
      }

      const parsed = schema.partial().parse(req.body);

      const {
        lastUpdatedAt,
        ...proposedChanges
      } = parsed;

      if (!Object.keys(proposedChanges).length) {
        return res.status(400).json({
          success: false,
          message: 'No valid fields supplied'
        });
      }

      const existingRecord = await Model.findById(req.params.id);

      if (!existingRecord) {
        return res.status(404).json({
          success: false,
          message: 'Record not found'
        });
      }

      const justification = req.body.justification
        ? z.string().min(10).max(1000).parse(req.body.justification)
        : 'Resource update submitted for independent review.';

      const pendingRequest = await ApprovalRecord.findOne({
        resourceType: kind,
        targetRecordId: req.params.id,
        status: 'pending'
      });

      if (pendingRequest) {
        return res.status(409).json({
          success: false,
          message: 'A pending approval request already exists for this record',
          approvalId: pendingRequest.id
        });
      }

      const approval = await ApprovalRecord.create({
        actionType: `resource.${kind}.update`,
        targetRecordId: req.params.id,
        resourceType: kind,
        proposedChanges,
        justification,
        requestedBy: req.user!.id,
        status: 'pending'
      });

      await writeAudit({
        actorId: req.user!.id,
        actorRole: req.user!.role,
        action: `resource.${kind}.update.request`,
        resourceType: kind,
        resourceId: req.params.id,
        result: 'success',
        approvalStatus: 'pending'
      });

      return res.status(202).json({
        success: true,
        message: 'Update submitted for independent approval',
        approvalRequired: true,
        data: approval
      });
    } catch (e) {
      next(e);
    }
  }
);

// DELETE RESOURCE RECORD
router.delete(
  '/:kind/:id',
  authorize('system_admin', 'data_manager'),
  async (req, res, next) => {
    try {
      const rawKind = req.params.kind;

      if (!isResourceKind(rawKind)) {
        return res.status(404).json({
          success: false,
          message: 'Unknown resource type'
        });
      }

      const kind: ResourceKind = rawKind;
      const Model = models[kind];

      if (!Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid resource ID'
        });
      }

      const item = await Model.findByIdAndDelete(req.params.id);

      if (!item) {
        return res.status(404).json({
          success: false,
          message: 'Record not found'
        });
      }

      await writeAudit({
        actorId: req.user!.id,
        actorRole: req.user!.role,
        action: `resource.${kind}.delete`,
        resourceType: kind,
        resourceId: item.id,
        result: 'success',
        approvalStatus: 'not_required'
      });

      return res.json({
        success: true,
        message: `${kind} record deleted successfully`,
        data: {
          id: item.id
        }
      });
    } catch (e) {
      next(e);
    }
  }
);

export default router;
