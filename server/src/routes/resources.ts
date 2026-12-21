
import { Router, type Request } from 'express';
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

const tenantRoles = [
  'organization_admin',
  'data_manager',
  'analyst',
  'viewer',
  'auditor'
] as const;

const writers = [
  'organization_admin',
  'data_manager'
] as const;

function isResourceKind(value: string): value is ResourceKind {
  return resourceKinds.includes(value as ResourceKind);
}

function getOrganizationId(req: Request): string | null {
  const organizationId = req.user?.organizationId;

  if (
    !organizationId ||
    !Types.ObjectId.isValid(organizationId)
  ) {
    return null;
  }

  return organizationId;
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: number }).code === 11000
  );
}

function getErrorMessage(error: unknown): string {
  if (error instanceof z.ZodError) {
    return error.issues
      .map(issue => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
  }

  return 'Request could not be processed';
}

// RESOURCE VALIDATION SCHEMAS
const schemas: Record<ResourceKind, z.ZodObject<any>> = {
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

// RESOURCE MODEL MAPPING
const models: Record<ResourceKind, any> = {
  aircraft: AircraftRecord,
  crew: CrewRecord,
  maintenance: MaintenanceRecord,
  inventory: InventoryRecord
};

// VERIFY AIRCRAFT BELONGS TO THE SAME ORGANISATION
async function aircraftBelongsToOrganisation(
  organizationId: string,
  resourceCode: string
): Promise<boolean> {
  const aircraft = await AircraftRecord.exists({
    organizationId: new Types.ObjectId(organizationId),
    resourceCode: resourceCode.trim().toUpperCase()
  });

  return Boolean(aircraft);
}

// GET RESOURCE RECORDS
router.get(
  '/:kind',
  authorize(...tenantRoles),
  async (req, res, next) => {
    try {
      const rawKind = String(req.params.kind);

      if (!isResourceKind(rawKind)) {
        return res.status(404).json({
          success: false,
          message: 'Unknown resource type'
        });
      }

      const organizationId = getOrganizationId(req);

      if (!organizationId) {
        return res.status(403).json({
          success: false,
          message: 'Valid organisation access is required'
        });
      }

      const kind = rawKind;
      const Model = models[kind];

      const page = Math.max(
        1,
        Number(req.query.page) || 1
      );

      const limit = Math.min(
        100,
        Math.max(1, Number(req.query.limit) || 20)
      );

      const filter: Record<string, any> = {
        organizationId: new Types.ObjectId(organizationId)
      };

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
                {
                  $lte: [
                    '$availableQuantity',
                    '$minimumThreshold'
                  ]
                }
              ]
            };
          } else if (status === 'available') {
            filter.$expr = {
              $gt: [
                '$availableQuantity',
                '$minimumThreshold'
              ]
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
    } catch (error) {
      next(error);
    }
  }
);

// CREATE RESOURCE RECORD
router.post(
  '/:kind',
  authorize(...writers),
  async (req, res, next) => {
    try {
      const rawKind = String(req.params.kind);

      if (!isResourceKind(rawKind)) {
        return res.status(404).json({
          success: false,
          message: 'Unknown resource type'
        });
      }

      const organizationId = getOrganizationId(req);

      if (!organizationId) {
        return res.status(403).json({
          success: false,
          message: 'Valid organisation access is required'
        });
      }

      const kind = rawKind;
      const Model = models[kind];
      const parsed = schemas[kind].parse(req.body);

      // Validate maintenance-to-aircraft relationship within tenant.
      if (kind === 'maintenance') {
        const resourceCode = String(parsed.resourceCode);

        const belongs = await aircraftBelongsToOrganisation(
          organizationId,
          resourceCode
        );

        if (!belongs) {
          return res.status(400).json({
            success: false,
            message: 'Linked aircraft was not found in this organisation'
          });
        }
      }

      const now = new Date();

      const item = await Model.create({
        ...parsed,
        organizationId: new Types.ObjectId(organizationId),
        lastUpdatedAt: parsed.lastUpdatedAt ?? now,
        createdBy: req.user!.id
      });

      await writeAudit({
        organizationId,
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
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        return res.status(409).json({
          success: false,
          message: 'A resource with this code already exists in this organisation'
        });
      }

      if (error instanceof z.ZodError) {
        return res.status(400).json({
          success: false,
          message: getErrorMessage(error)
        });
      }

      next(error);
    }
  }
);

// SUBMIT RESOURCE UPDATE FOR INDEPENDENT APPROVAL
router.patch(
  '/:kind/:id',
  authorize(...writers),
  async (req, res, next) => {
    try {
      const rawKind = String(req.params.kind);

      if (!isResourceKind(rawKind)) {
        return res.status(404).json({
          success: false,
          message: 'Unknown resource type'
        });
      }

      const organizationId = getOrganizationId(req);

      if (!organizationId) {
        return res.status(403).json({
          success: false,
          message: 'Valid organisation access is required'
        });
      }

      const kind = rawKind;
      const Model = models[kind];
      const resourceId = String(req.params.id);

      if (!Types.ObjectId.isValid(resourceId)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid resource ID'
        });
      }

      const parsed = schemas[kind].partial().parse(req.body);

      const {
        lastUpdatedAt: _ignoredLastUpdatedAt,
        ...proposedChanges
      } = parsed;

      if (!Object.keys(proposedChanges).length) {
        return res.status(400).json({
          success: false,
          message: 'No valid fields supplied'
        });
      }

      const recordFilter = {
        _id: new Types.ObjectId(resourceId),
        organizationId: new Types.ObjectId(organizationId)
      };

      const existingRecord = await Model.findOne(recordFilter);

      if (!existingRecord) {
        return res.status(404).json({
          success: false,
          message: 'Record not found'
        });
      }

      // If maintenance aircraft link changes, verify tenant ownership.
      if (kind === 'maintenance') {
        const resourceCode = String(
          proposedChanges.resourceCode ??
          existingRecord.resourceCode
        );

        const belongs = await aircraftBelongsToOrganisation(
          organizationId,
          resourceCode
        );

        if (!belongs) {
          return res.status(400).json({
            success: false,
            message: 'Linked aircraft was not found in this organisation'
          });
        }
      }

      const justification = req.body.justification
        ? z.string().trim().min(10).max(1000).parse(
            req.body.justification
          )
        : 'Resource update submitted for independent review.';

      const pendingRequest = await ApprovalRecord.findOne({
        organizationId: new Types.ObjectId(organizationId),
        resourceType: kind,
        targetRecordId: resourceId,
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
        organizationId: new Types.ObjectId(organizationId),
        actionType: `resource.${kind}.update`,
        targetRecordId: resourceId,
        resourceType: kind,
        proposedChanges,
        justification,
        requestedBy: req.user!.id,
        status: 'pending'
      });

      await writeAudit({
        organizationId,
        actorId: req.user!.id,
        actorRole: req.user!.role,
        action: `resource.${kind}.update.request`,
        resourceType: kind,
        resourceId,
        result: 'success',
        approvalStatus: 'pending'
      });

      return res.status(202).json({
        success: true,
        message: 'Update submitted for independent approval',
        approvalRequired: true,
        data: approval
      });
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        return res.status(409).json({
          success: false,
          message: 'A pending approval request already exists for this record'
        });
      }

      if (error instanceof z.ZodError) {
        return res.status(400).json({
          success: false,
          message: getErrorMessage(error)
        });
      }

      next(error);
    }
  }
);

// DELETE RESOURCE RECORD
router.delete(
  '/:kind/:id',
  authorize(...writers),
  async (req, res, next) => {
    try {
      const rawKind = String(req.params.kind);

      if (!isResourceKind(rawKind)) {
        return res.status(404).json({
          success: false,
          message: 'Unknown resource type'
        });
      }

      const organizationId = getOrganizationId(req);

      if (!organizationId) {
        return res.status(403).json({
          success: false,
          message: 'Valid organisation access is required'
        });
      }

      const kind = rawKind;
      const Model = models[kind];
      const resourceId = String(req.params.id);

      if (!Types.ObjectId.isValid(resourceId)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid resource ID'
        });
      }

      const recordFilter = {
        _id: new Types.ObjectId(resourceId),
        organizationId: new Types.ObjectId(organizationId)
      };

      const existingRecord = await Model.findOne(recordFilter);

      if (!existingRecord) {
        return res.status(404).json({
          success: false,
          message: 'Record not found'
        });
      }

      const pendingRequest = await ApprovalRecord.exists({
        organizationId: new Types.ObjectId(organizationId),
        resourceType: kind,
        targetRecordId: resourceId,
        status: 'pending'
      });

      if (pendingRequest) {
        return res.status(409).json({
          success: false,
          message: 'Cannot delete a record while an approval request is pending'
        });
      }

      const item = await Model.findOneAndDelete(recordFilter);

      if (!item) {
        return res.status(404).json({
          success: false,
          message: 'Record not found'
        });
      }

      await writeAudit({
        organizationId,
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
    } catch (error) {
      next(error);
    }
  }
);

export default router;
