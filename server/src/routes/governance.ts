
import { Router, type Request } from 'express';
import mongoose, { Types } from 'mongoose';
import { z } from 'zod';

import {
  authenticate,
  authorize
} from '../middleware/auth';

import {
  AuditLog,
  ApprovalRecord,
  AircraftRecord,
  CrewRecord,
  InventoryRecord,
  MaintenanceRecord
} from '../models';

import { writeAudit, verifyAuditChain } from '../services/audit';

const router = Router();

router.use(authenticate);

const resourceModels = {
  aircraft: AircraftRecord,
  crew: CrewRecord,
  maintenance: MaintenanceRecord,
  inventory: InventoryRecord
};

type ResourceType = keyof typeof resourceModels;

class GovernanceError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'GovernanceError';
    this.status = status;
  }
}

function getOrganizationId(req: Request): Types.ObjectId | null {
  const organizationId = req.user?.organizationId;

  if (!organizationId || !Types.ObjectId.isValid(organizationId)) {
    return null;
  }

  return new Types.ObjectId(organizationId);
}

function isResourceType(value: string): value is ResourceType {
  return Object.prototype.hasOwnProperty.call(resourceModels, value);
}

function getSafeChanges(
  changes: Record<string, unknown>
): Record<string, unknown> {
  const protectedFields = new Set([
    '_id',
    'id',
    'organizationId',
    'createdBy',
    'createdAt',
    'updatedAt',
    '__v',
    'lastUpdatedAt'
  ]);

  return Object.fromEntries(
    Object.entries(changes).filter(
      ([key]) => !protectedFields.has(key)
    )
  );
}

// VERIFY AUDIT HASH CHAIN
router.get(
  '/audit/verify',
  authorize('system_admin', 'auditor'),
  async (req, res, next) => {
    try {
      const verification = await verifyAuditChain();

      const data =
        req.user!.role === 'system_admin'
          ? verification
          : {
              valid: verification.valid,
              message: verification.valid
                ? 'Global audit chain integrity verified'
                : 'Global audit chain integrity verification failed'
            };

      return res.json({
        success: true,
        data
      });
    } catch (error) {
      next(error);
    }
  }
);

// GET AUDIT LOGS
router.get(
  '/audit',
  authorize('system_admin', 'auditor'),
  async (req, res, next) => {
    try {
      const filter: Record<string, unknown> = {};

      if (req.user!.role !== 'system_admin') {
        const organizationId = getOrganizationId(req);

        if (!organizationId) {
          return res.status(403).json({
            success: false,
            message: 'Valid organisation context is required'
          });
        }

        filter.organizationId = organizationId;
      }

      const data = await AuditLog.find(filter)
        .sort({ occurredAt: -1, _id: -1 })
        .limit(200)
        .populate('actorId', 'name email role')
        .lean();

      return res.json({
        success: true,
        data
      });
    } catch (error) {
      next(error);
    }
  }
);

// GET ORGANISATION APPROVAL REQUESTS
router.get(
  '/approvals',
  authorize('organization_admin', 'auditor', 'data_manager'),
  async (req, res, next) => {
    try {
      const organizationId = getOrganizationId(req);

      if (!organizationId) {
        return res.status(403).json({
          success: false,
          message: 'Valid organisation context is required'
        });
      }

      const data = await ApprovalRecord.find({ organizationId })
        .sort({ createdAt: -1 })
        .populate('requestedBy', 'name email')
        .populate('reviewedBy', 'name email')
        .lean();

      return res.json({
        success: true,
        data
      });
    } catch (error) {
      next(error);
    }
  }
);

// CREATE GENERAL APPROVAL REQUEST
router.post(
  '/approvals',
  authorize('organization_admin', 'data_manager'),
  async (req, res, next) => {
    try {
      const organizationId = getOrganizationId(req);

      if (!organizationId) {
        return res.status(403).json({
          success: false,
          message: 'Valid organisation context is required'
        });
      }

      const body = z.object({
        actionType: z.string().min(3).max(80),
        targetRecordId: z.string().min(1).max(100),
        justification: z.string().min(10).max(1000)
      }).parse(req.body);

      const item = await ApprovalRecord.create({
        ...body,
        organizationId,
        requestedBy: req.user!.id,
        status: 'pending'
      });

      await writeAudit({
        organizationId: String(organizationId),
        actorId: req.user!.id,
        actorRole: req.user!.role,
        action: 'governance.approval.request',
        resourceType: 'approval',
        resourceId: String(item._id),
        result: 'success',
        approvalStatus: 'pending'
      });

      return res.status(201).json({
        success: true,
        data: item
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          success: false,
          message: 'Invalid approval request',
          errors: error.issues
        });
      }

      next(error);
    }
  }
);

// REVIEW APPROVAL AND APPLY RESOURCE CHANGE ATOMICALLY
router.patch(
  '/approvals/:id/review',
  authorize('organization_admin', 'auditor'),
  async (req, res, next) => {
    const organizationId = getOrganizationId(req);

    if (!organizationId) {
      return res.status(403).json({
        success: false,
        message: 'Valid organisation context is required'
      });
    }

    if (!Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid approval ID'
      });
    }

    let body: {
      status: 'approved' | 'rejected';
      justification: string;
    };

    try {
      body = z.object({
        status: z.enum(['approved', 'rejected']),
        justification: z.string().min(10).max(1000)
      }).parse(req.body);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          success: false,
          message: 'Invalid review details',
          errors: error.issues
        });
      }

      return next(error);
    }

    const session = await mongoose.startSession();

    try {
      let reviewedApproval: unknown;

      await session.withTransaction(async () => {
        const approval = await ApprovalRecord.findOneAndUpdate(
          {
            _id: req.params.id,
            organizationId,
            status: 'pending',
            requestedBy: { $ne: req.user!.id }
          },
          {
            $set: {
              status: body.status,
              justification: body.justification,
              reviewedBy: req.user!.id,
              reviewedAt: new Date()
            }
          },
          {
            new: true,
            session,
            runValidators: true
          }
        );

        if (!approval) {
          throw new GovernanceError(
            'Pending approval not found, already reviewed, or self-review is not allowed',
            404
          );
        }

        if (body.status === 'approved' && approval.resourceType) {
          if (!isResourceType(approval.resourceType)) {
            throw new GovernanceError(
              'Unsupported resource type in approval',
              400
            );
          }

          if (!Types.ObjectId.isValid(approval.targetRecordId)) {
            throw new GovernanceError(
              'Invalid target resource ID',
              400
            );
          }

          if (
            !approval.proposedChanges ||
            typeof approval.proposedChanges !== 'object' ||
            Array.isArray(approval.proposedChanges)
          ) {
            throw new GovernanceError(
              'Invalid proposed resource changes',
              400
            );
          }

          const safeChanges = getSafeChanges(
            approval.proposedChanges as Record<string, unknown>
          );

          if (Object.keys(safeChanges).length === 0) {
            throw new GovernanceError(
              'No valid resource changes were supplied',
              400
            );
          }

          // Explicit model typing resolves incompatible union signatures.
          const Model: any = resourceModels[approval.resourceType];

          const updated = await Model.findOneAndUpdate(
            {
              _id: approval.targetRecordId,
              organizationId
            },
            {
              $set: {
                ...safeChanges,
                lastUpdatedAt: new Date()
              }
            },
            {
              new: true,
              runValidators: true,
              session
            }
          );

          if (!updated) {
            throw new GovernanceError(
              'Target resource record not found in this organisation',
              404
            );
          }
        }

        await writeAudit(
          {
            organizationId: String(organizationId),
            actorId: req.user!.id,
            actorRole: req.user!.role,
            action: 'governance.approval.review',
            resourceType: approval.resourceType || 'approval',
            resourceId: String(approval._id),
            result: 'success',
            approvalStatus: body.status
          },
          session
        );

        reviewedApproval = approval;
      });

      return res.json({
        success: true,
        message:
          body.status === 'approved'
            ? 'Approval completed successfully'
            : 'Approval rejected successfully',
        data: reviewedApproval
      });
    } catch (error) {
      if (error instanceof GovernanceError) {
        return res.status(error.status).json({
          success: false,
          message: error.message
        });
      }

      if (error instanceof mongoose.Error.ValidationError) {
        return res.status(400).json({
          success: false,
          message: error.message
        });
      }

      next(error);
    } finally {
      await session.endSession();
    }
  }
);

export default router;
