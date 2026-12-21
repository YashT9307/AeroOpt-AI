
import { Router, type Request } from 'express';
import { Types } from 'mongoose';

import {
  Notification
} from '../models';

import {
  authenticate,
  authorize
} from '../middleware/auth';

import { writeAudit } from '../services/audit';

const router = Router();

router.use(authenticate);

const tenantRoles = [
  'organization_admin',
  'data_manager',
  'analyst',
  'viewer',
  'auditor'
] as const;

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

// GET NOTIFICATION HISTORY
router.get(
  '/',
  authorize(...tenantRoles),
  async (req, res, next) => {
    try {
      const organizationId = getOrganizationId(req);

      if (!organizationId) {
        return res.status(403).json({
          success: false,
          message: 'Valid organisation access is required'
        });
      }

      const page = Math.max(
        1,
        Number(req.query.page) || 1
      );

      const limit = Math.min(
        100,
        Math.max(1, Number(req.query.limit) || 50)
      );

      const filter: Record<string, unknown> = {
        organizationId: new Types.ObjectId(organizationId)
      };

      if (req.query.severity) {
        filter.severity = String(req.query.severity);
      }

      if (req.query.category) {
        filter.category = String(req.query.category);
      }

      if (req.query.isRead !== undefined) {
        const value = String(req.query.isRead);

        if (value !== 'true' && value !== 'false') {
          return res.status(400).json({
            success: false,
            message: 'Invalid isRead filter'
          });
        }

        filter.isRead = value === 'true';
      }

      if (req.query.isActive !== undefined) {
        const value = String(req.query.isActive);

        if (value !== 'true' && value !== 'false') {
          return res.status(400).json({
            success: false,
            message: 'Invalid isActive filter'
          });
        }

        filter.isActive = value === 'true';
      }

      const [notifications, total] = await Promise.all([
        Notification.find(filter)
          .sort({
            createdAt: -1,
            _id: -1
          })
          .skip((page - 1) * limit)
          .limit(limit)
          .lean(),

        Notification.countDocuments(filter)
      ]);

      return res.json({
        success: true,
        data: notifications,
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

// GET NOTIFICATION SUMMARY
router.get(
  '/summary',
  authorize(...tenantRoles),
  async (req, res, next) => {
    try {
      const organizationId = getOrganizationId(req);

      if (!organizationId) {
        return res.status(403).json({
          success: false,
          message: 'Valid organisation access is required'
        });
      }

      const scope = {
        organizationId: new Types.ObjectId(organizationId)
      };

      const [
        total,
        unread,
        active,
        critical
      ] = await Promise.all([
        Notification.countDocuments(scope),

        Notification.countDocuments({
          ...scope,
          isRead: false
        }),

        Notification.countDocuments({
          ...scope,
          isActive: true
        }),

        Notification.countDocuments({
          ...scope,
          severity: 'critical',
          isActive: true
        })
      ]);

      return res.json({
        success: true,
        data: {
          total,
          unread,
          active,
          critical
        }
      });
    } catch (error) {
      next(error);
    }
  }
);

// MARK SINGLE NOTIFICATION AS READ
router.patch(
  '/:id/read',
  authorize(...tenantRoles),
  async (req, res, next) => {
    try {
      const organizationId = getOrganizationId(req);

      if (!organizationId) {
        return res.status(403).json({
          success: false,
          message: 'Valid organisation access is required'
        });
      }

      if (!Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid notification ID'
        });
      }

      const notification = await Notification.findOneAndUpdate(
        {
          _id: new Types.ObjectId(req.params.id),
          organizationId: new Types.ObjectId(organizationId)
        },
        {
          $set: {
            isRead: true,
            acknowledgedAt: new Date(),
            acknowledgedBy: req.user!.id
          }
        },
        {
          new: true,
          runValidators: true
        }
      );

      if (!notification) {
        return res.status(404).json({
          success: false,
          message: 'Notification not found'
        });
      }

      await writeAudit({
        organizationId,
        actorId: req.user!.id,
        actorRole: req.user!.role,
        action: 'notification.mark_read',
        resourceType: 'notification',
        resourceId: notification.id,
        result: 'success',
        approvalStatus: 'not_required'
      });

      return res.json({
        success: true,
        message: 'Notification marked as read',
        data: notification
      });
    } catch (error) {
      next(error);
    }
  }
);

// MARK ALL NOTIFICATIONS AS READ
router.patch(
  '/read-all',
  authorize(...tenantRoles),
  async (req, res, next) => {
    try {
      const organizationId = getOrganizationId(req);

      if (!organizationId) {
        return res.status(403).json({
          success: false,
          message: 'Valid organisation access is required'
        });
      }

      const result = await Notification.updateMany(
        {
          organizationId: new Types.ObjectId(organizationId),
          isRead: false
        },
        {
          $set: {
            isRead: true,
            acknowledgedAt: new Date(),
            acknowledgedBy: req.user!.id
          }
        }
      );

      await writeAudit({
        organizationId,
        actorId: req.user!.id,
        actorRole: req.user!.role,
        action: 'notification.mark_all_read',
        resourceType: 'notification',
        resourceId: 'all',
        result: 'success',
        approvalStatus: 'not_required'
      });

      return res.json({
        success: true,
        message: 'All notifications marked as read',
        data: {
          modifiedCount: result.modifiedCount
        }
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
