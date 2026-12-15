
import { Router } from 'express';
import { z } from 'zod';
import { Types } from 'mongoose';
import {
  AircraftRecord,
  CrewRecord,
  InventoryRecord,
  MaintenanceRecord
} from '../models';
import { authenticate, authorize } from '../middleware/auth';
import { writeAudit } from '../services/audit';

const router = Router();
router.use(authenticate);

const schemas: Record<string, z.ZodObject<any>> = {
  aircraft: z.object({
    resourceCode: z.string().trim().min(2).max(40),
    category: z.string().trim().min(2).max(80),
    availabilityStatus: z.enum(['available', 'unavailable', 'under_review']),
    maintenanceStatus: z.enum(['clear', 'scheduled', 'in_progress', 'overdue']),
    lastUpdatedAt: z.coerce.date().optional(),
    recordClassification: z.enum(['verified', 'estimated', 'simulated']).default('simulated')
  }),

  crew: z.object({
    personnelCode: z.string().trim().min(2).max(40),
    roleCategory: z.string().trim().min(2).max(80),
    availabilityStatus: z.enum(['available', 'unavailable', 'leave', 'under_review']),
    qualificationValid: z.boolean(),
    dutyAvailable: z.boolean(),
    lastUpdatedAt: z.coerce.date().optional(),
    recordClassification: z.enum(['verified', 'estimated', 'simulated']).default('simulated')
  }),

  maintenance: z.object({
    recordCode: z.string().trim().min(2).max(40),
    resourceCode: z.string().trim().min(2).max(40),
    maintenanceCategory: z.string().trim().min(2).max(80),
    status: z.enum(['planned', 'in_progress', 'completed', 'delayed']),
    openedAt: z.coerce.date(),
    estimatedCompletionAt: z.coerce.date().optional(),
    workloadHours: z.number().min(0).max(100000),
    notes: z.string().max(1000).optional(),
    recordClassification: z.enum(['verified', 'estimated', 'simulated']).default('simulated')
  }),

  inventory: z.object({
    itemCode: z.string().trim().min(2).max(40),
    category: z.string().trim().min(2).max(80),
    availableQuantity: z.number().int().min(0),
    allocatedQuantity: z.number().int().min(0),
    minimumThreshold: z.number().int().min(0),
    unit: z.string().max(30).default('units'),
    lastUpdatedAt: z.coerce.date().optional(),
    recordClassification: z.enum(['verified', 'estimated', 'simulated']).default('simulated')
  })
};

const models: Record<string, any> = {
  aircraft: AircraftRecord,
  crew: CrewRecord,
  maintenance: MaintenanceRecord,
  inventory: InventoryRecord
};

const writers = ['system_admin', 'data_manager'];

router.get('/:kind', async (req, res, next) => {
  try {
    const kind = req.params.kind;
    const Model = models[kind];

    if (!Model) {
      return res.status(404).json({
        success: false,
        message: 'Unknown resource type'
      });
    }

    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));

    const filter: Record<string, unknown> = {};
    const status = String(req.query.status || '');

    if (status) {
      if (kind === 'aircraft' || kind === 'crew') {
        filter.availabilityStatus = status;
      } else if (kind === 'maintenance') {
        filter.status = status;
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

    res.json({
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

router.post('/:kind', authorize(...writers as any), async (req, res, next) => {
  try {
    const kind = req.params.kind;
    const Model = models[kind];
    const schema = schemas[kind];

    if (!Model || !schema) {
      return res.status(404).json({
        success: false,
        message: 'Unknown resource type'
      });
    }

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
      resourceId: item.id
    });

    res.status(201).json({
      success: true,
      data: item
    });
  } catch (e) {
    next(e);
  }
});

router.patch('/:kind/:id', authorize(...writers as any), async (req, res, next) => {
  try {
    const kind = req.params.kind;
    const Model = models[kind];
    const schema = schemas[kind];

    if (!Model || !schema) {
      return res.status(404).json({
        success: false,
        message: 'Unknown resource type'
      });
    }

    // Validate MongoDB ObjectId before querying MongoDB.
    if (!Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid resource ID'
      });
    }

    const parsed = schema.partial().parse(req.body);

    if (!Object.keys(parsed).length) {
      return res.status(400).json({
        success: false,
        message: 'No valid fields supplied'
      });
    }

    const item = await Model.findByIdAndUpdate(
      req.params.id,
      {
        $set: {
          ...parsed,
          lastUpdatedAt: new Date()
        }
      },
      {
        new: true,
        runValidators: true
      }
    );

    if (!item) {
      return res.status(404).json({
        success: false,
        message: 'Record not found'
      });
    }

    await writeAudit({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: `resource.${kind}.update`,
      resourceType: kind,
      resourceId: item.id,
      approvalStatus: 'pending'
    });

    res.json({
      success: true,
      data: item,
      message: 'Updated. Review this change through the governance workflow if it is consequential.'
    });
  } catch (e) {
    next(e);
  }
});
router.delete(
  '/:kind/:id',
  authorize('system_admin', 'data_manager'),
  async (req, res, next) => {
    try {
      const kind = req.params.kind;
      const Model = models[kind];

      if (!Model) {
        return res.status(404).json({
          success: false,
          message: 'Unknown resource type'
        });
      }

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
