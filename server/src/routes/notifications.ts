
import { Router } from 'express';
import { Types } from 'mongoose';

import {
  authenticate,
  authorize
} from '../middleware/auth';

import { Notification } from '../models';
import { writeAudit } from '../services/audit';

const router = Router();

router.use(authenticate);

// GET NOTIFICATION HISTORY
router.get('/', async (req, res, next) => {
  try {
    const filter: Record<string, unknown> = {};

    if (req.query.unread === 'true') {
      filter.isRead = false;
    }

    if (req.query.active === 'true') {
      filter.isActive = true;
    }

    if (req.query.active === 'false') {
      filter.isActive = false;
    }

    if (
      typeof req.query.category === 'string' &&
      req.query.category.trim()
    ) {
      filter.category = req.query.category;
    }

    if (
      typeof req.query.severity === 'string' &&
      req.query.severity.trim()
    ) {
      filter.severity = req.query.severity;
    }

    const data = await Notification.find(filter)
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    return res.json({
      success: true,
      count: data.length,
      data
    });
  } catch (e) {
    next(e);
  }
});

// GET NOTIFICATION SUMMARY
router.get('/summary', async (_req, res, next) => {
  try {
    const [
      unread,
      active,
      resolved,
      critical
    ] = await Promise.all([
      Notification.countDocuments({ isRead: false }),
      Notification.countDocuments({ isActive: true }),
      Notification.countDocuments({ isActive: false }),
      Notification.countDocuments({
        isActive: true,
        severity: 'critical'
      })
    ]);

    return res.json({
      success: true,
      data: {
        unread,
        active,
        resolved,
        critical
      }
    });
  } catch (e) {
    next(e);
  }
});

// ACKNOWLEDGE SINGLE NOTIFICATION
router.patch('/:id/read', async (req, res, next) => {
  try {
    if (!Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid notification ID'
      });
    }

    const item = await Notification.findByIdAndUpdate(
      req.params.id,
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

    if (!item) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found'
      });
    }

    await writeAudit({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'notification.acknowledge',
      resourceType: 'notification',
      resourceId: item.id,
      result: 'success'
    });

    return res.json({
      success: true,
      message: 'Notification acknowledged successfully',
      data: item
    });
  } catch (e) {
    next(e);
  }
});

// ACKNOWLEDGE ALL UNREAD NOTIFICATIONS
router.patch('/read-all', async (req, res, next) => {
  try {
    const now = new Date();

    const result = await Notification.updateMany(
      { isRead: false },
      {
        $set: {
          isRead: true,
          acknowledgedAt: now,
          acknowledgedBy: req.user!.id
        }
      }
    );

    await writeAudit({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'notification.acknowledge_all',
      resourceType: 'notification',
      result: 'success'
    });

    return res.json({
      success: true,
      message: 'All unread notifications acknowledged',
      modifiedCount: result.modifiedCount
    });
  } catch (e) {
    next(e);
  }
});

export default router;
