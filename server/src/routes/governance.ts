
import { Router } from 'express';
import { z } from 'zod';
import { Types } from 'mongoose';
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
import {
  writeAudit,
  verifyAuditChain
} from '../services/audit';

const router = Router();

router.use(authenticate);

const resourceModels: Record<string, any> = {
  aircraft: AircraftRecord,
  crew: CrewRecord,
  maintenance: MaintenanceRecord,
  inventory: InventoryRecord
};

// VERIFY AUDIT HASH CHAIN
router.get(
  '/audit/verify',
  authorize('system_admin', 'auditor'),
  async (_req, res, next) => {
    try {
      const verification = await verifyAuditChain();

      return res.json({
        success: true,
        data: verification
      });
    } catch (e) {
      next(e);
    }
  }
);

// GET AUDIT LOGS
router.get(
  '/audit',
  authorize('system_admin', 'auditor'),
  async (_req, res, next) => {
    try {
      const data = await AuditLog.find()
        .sort({ occurredAt: -1 })
        .limit(200)
        .populate('actorId', 'name email role')
        .lean();

      return res.json({ success: true, data });
    } catch (e) {
      next(e);
    }
  }
);

// GET APPROVAL REQUESTS
router.get(
  '/approvals',
  authorize('system_admin', 'auditor', 'data_manager'),
  async (_req, res, next) => {
    try {
      const data = await ApprovalRecord.find()
        .sort({ createdAt: -1 })
        .populate('requestedBy', 'name email')
        .populate('reviewedBy', 'name email')
        .lean();

      return res.json({ success: true, data });
    } catch (e) {
      next(e);
    }
  }
);

// CREATE GENERAL APPROVAL REQUEST
router.post('/approvals', async (req, res, next) => {
  try {
    const body = z.object({
      actionType: z.string().min(3).max(80),
      targetRecordId: z.string().min(1).max(100),
      justification: z.string().min(10).max(1000)
    }).parse(req.body);

    const item = await ApprovalRecord.create({
      ...body,
      requestedBy: req.user!.id,
      status: 'pending'
    });

    await writeAudit({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'governance.approval.request',
      resourceType: 'approval',
      resourceId: item.id,
      result: 'success',
      approvalStatus: 'pending'
    });

    return res.status(201).json({
      success: true,
      data: item
    });
  } catch (e) {
    next(e);
  }
});

// REVIEW AND EXECUTE APPROVED RESOURCE CHANGE
router.patch(
  '/approvals/:id/review',
  authorize('system_admin', 'auditor'),
  async (req, res, next) => {
    try {
      if (!Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid approval ID'
        });
      }

      const body = z.object({
        status: z.enum(['approved', 'rejected']),
        justification: z.string().min(10).max(1000)
      }).parse(req.body);

      const item = await ApprovalRecord.findOne({
        _id: req.params.id,
        status: 'pending',
        requestedBy: { $ne: req.user!.id }
      });

      if (!item) {
        return res.status(404).json({
          success: false,
          message: 'Pending approval not found or self-review is not allowed'
        });
      }

      // Execute the proposed resource update only after approval.
      if (body.status === 'approved' && item.resourceType) {
        const Model = resourceModels[item.resourceType];

        if (!Model || !item.proposedChanges) {
          return res.status(400).json({
            success: false,
            message: 'Invalid resource approval data'
          });
        }

        if (!Types.ObjectId.isValid(item.targetRecordId)) {
          return res.status(400).json({
            success: false,
            message: 'Invalid target resource ID'
          });
        }

        const updated = await Model.findByIdAndUpdate(
          item.targetRecordId,
          {
            $set: {
              ...item.proposedChanges,
              lastUpdatedAt: new Date()
            }
          },
          {
            new: true,
            runValidators: true
          }
        );

        if (!updated) {
          return res.status(404).json({
            success: false,
            message: 'Target resource record not found'
          });
        }
      }

      item.status = body.status;
      item.justification = body.justification;
      item.reviewedBy = req.user!.id as any;
      item.reviewedAt = new Date();

      await item.save();

      await writeAudit({
        actorId: req.user!.id,
        actorRole: req.user!.role,
        action: 'governance.approval.review',
        resourceType: item.resourceType || 'approval',
        resourceId: item.id,
        result: 'success',
        approvalStatus: item.status
      });

      return res.json({
        success: true,
        message:
          body.status === 'approved'
            ? 'Approval completed successfully'
            : 'Approval rejected successfully',
        data: item
      });
    } catch (e) {
      next(e);
    }
  }
);

export default router;
