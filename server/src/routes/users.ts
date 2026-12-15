
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { Types } from 'mongoose';

import { User } from '../models';
import { authenticate, authorize } from '../middleware/auth';
import { writeAudit } from '../services/audit';

const router = Router();

router.use(authenticate);
router.use(authorize('system_admin'));

const passwordSchema = z.object({
  password: z.string().min(10).max(72)
});

// GET ALL USERS
router.get('/', async (_req, res, next) => {
  try {
    const users = await User.find()
      .select('name email role status lastLoginAt createdAt')
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      success: true,
      count: users.length,
      data: users
    });
  } catch (error) {
    next(error);
  }
});

// GET USER BY ID
router.get('/:id', async (req, res, next) => {
  try {
    if (!Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid user ID'
      });
    }

    const user = await User.findById(req.params.id)
      .select('name email role status lastLoginAt createdAt')
      .lean();

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({ success: true, data: user });
  } catch (error) {
    next(error);
  }
});

// UPDATE USER ROLE
router.patch('/:id/role', async (req, res, next) => {
  try {
    if (!Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid user ID'
      });
    }

    if (req.params.id === req.user!.id) {
      return res.status(400).json({
        success: false,
        message: 'You cannot change your own role'
      });
    }

    const body = z.object({
      role: z.enum(['auditor', 'data_manager', 'analyst', 'viewer'])
    }).parse(req.body);

    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    if (user.role === 'system_admin') {
      return res.status(403).json({
        success: false,
        message: 'System administrator role cannot be changed'
      });
    }

    const previousRole = user.role;
    user.role = body.role;
    await user.save();

    await writeAudit({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'user.role.update',
      resourceType: 'user',
      resourceId: user.id
    });

    res.json({
      success: true,
      message: 'User role updated successfully',
      data: {
        id: user.id,
        name: user.name,
        email: user.email,
        previousRole,
        role: user.role
      }
    });
  } catch (error) {
    next(error);
  }
});

// UPDATE USER STATUS
router.patch('/:id/status', async (req, res, next) => {
  try {
    if (!Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid user ID'
      });
    }

    if (req.params.id === req.user!.id) {
      return res.status(400).json({
        success: false,
        message: 'You cannot change your own status'
      });
    }

    const body = z.object({
      status: z.enum(['active', 'disabled', 'locked'])
    }).parse(req.body);

    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    if (user.role === 'system_admin') {
      return res.status(403).json({
        success: false,
        message: 'System administrator status cannot be changed'
      });
    }

    const previousStatus = user.status;
    user.status = body.status;
    await user.save();

    await writeAudit({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'user.status.update',
      resourceType: 'user',
      resourceId: user.id
    });

    res.json({
      success: true,
      message: 'User status updated successfully',
      data: {
        id: user.id,
        name: user.name,
        email: user.email,
        previousStatus,
        status: user.status
      }
    });
  } catch (error) {
    next(error);
  }
});

// ADMIN RESET USER PASSWORD
router.patch('/:id/password', async (req, res, next) => {
  try {
    if (!Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid user ID'
      });
    }

    if (req.params.id === req.user!.id) {
      return res.status(400).json({
        success: false,
        message: 'Use the account password change flow for your own account'
      });
    }

    const body = passwordSchema.parse(req.body);

    const user = await User.findById(req.params.id)
      .select('+passwordHash +refreshTokenHash');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    if (user.role === 'system_admin') {
      return res.status(403).json({
        success: false,
        message: 'Admin password cannot be reset through this route'
      });
    }

    user.passwordHash = await bcrypt.hash(body.password, 12);

    // Invalidate the user's existing refresh session.
    user.set('refreshTokenHash', undefined);
    user.set('passwordResetTokenHash', undefined);
    user.set('passwordResetExpiresAt', undefined);

    await user.save();

    await writeAudit({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      action: 'user.password.reset',
      resourceType: 'user',
      resourceId: user.id
    });

    res.json({
      success: true,
      message: 'User password reset successfully. Please log in again.'
    });
  } catch (error) {
    next(error);
  }
});

export default router;
