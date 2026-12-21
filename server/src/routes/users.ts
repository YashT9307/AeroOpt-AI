
import { Router, type Request } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { Types } from 'mongoose';

import { User } from '../models';
import { authenticate, authorize } from '../middleware/auth';
import { writeAudit } from '../services/audit';

const router = Router();

router.use(authenticate);

const passwordSchema = z.object({
  password: z.string().min(12).max(72)
});

const tenantRoles = [
  'organization_admin',
  'data_manager',
  'analyst',
  'viewer',
  'auditor'
] as const;

const organizationManagedRoles = [
  'data_manager',
  'analyst',
  'viewer',
  'auditor'
] as const;

function getOrganizationId(req: Request): Types.ObjectId | null {
  const id = req.user?.organizationId;

  if (!id || !Types.ObjectId.isValid(id)) {
    return null;
  }

  return new Types.ObjectId(id);
}

function getUserScope(req: Request) {
  if (req.user?.role === 'system_admin') {
    return {};
  }

  const organizationId = getOrganizationId(req);

  if (!organizationId) {
    return null;
  }

  return { organizationId };
}

function canManageTarget(req: Request, target: any): boolean {
  if (!target || target.role === 'system_admin') {
    return false;
  }

  if (req.user?.role === 'system_admin') {
    return true;
  }

  if (req.user?.role !== 'organization_admin') {
    return false;
  }

  const organizationId = getOrganizationId(req);

  if (!organizationId || !target.organizationId) {
    return false;
  }

  return (
    String(organizationId) === String(target.organizationId) &&
    target.role !== 'organization_admin'
  );
}

function handleError(error: unknown, res: any, next: any) {
  if (error instanceof z.ZodError) {
    return res.status(400).json({
      success: false,
      message: 'Invalid request data',
      errors: error.issues
    });
  }

  return next(error);
}

function getAuditOrganizationId(user: any): string | undefined {
  return user.organizationId
    ? String(user.organizationId)
    : undefined;
}

// GET ALL USERS
router.get(
  '/',
  authorize('system_admin', 'organization_admin'),
  async (req, res, next) => {
    try {
      const scope = getUserScope(req);

      if (!scope) {
        return res.status(403).json({
          success: false,
          message: 'Valid organisation context is required'
        });
      }

      const users = await User.find(scope)
        .select(
          'name email role status organizationId lastLoginAt createdAt'
        )
        .sort({ createdAt: -1 })
        .lean();

      return res.json({
        success: true,
        count: users.length,
        data: users
      });
    } catch (error) {
      return next(error);
    }
  }
);

// GET USER BY ID
router.get(
  '/:id',
  authorize('system_admin', 'organization_admin'),
  async (req, res, next) => {
    try {
      if (!Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid user ID'
        });
      }

      const scope = getUserScope(req);

      if (!scope) {
        return res.status(403).json({
          success: false,
          message: 'Valid organisation context is required'
        });
      }

      const user = await User.findOne({
        _id: req.params.id,
        ...scope
      })
        .select(
          'name email role status organizationId lastLoginAt createdAt'
        )
        .lean();

      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      return res.json({
        success: true,
        data: user
      });
    } catch (error) {
      return next(error);
    }
  }
);

// UPDATE USER ROLE
router.patch(
  '/:id/role',
  authorize('system_admin', 'organization_admin'),
  async (req, res, next) => {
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

      const allowedRoles =
        req.user!.role === 'system_admin'
          ? tenantRoles
          : organizationManagedRoles;

      const body = z.object({
        role: z.enum(allowedRoles)
      }).parse(req.body);

      const scope = getUserScope(req);

      if (!scope) {
        return res.status(403).json({
          success: false,
          message: 'Valid organisation context is required'
        });
      }

      const user = await User.findOne({
        _id: req.params.id,
        ...scope
      });

      if (!user || !canManageTarget(req, user)) {
        return res.status(404).json({
          success: false,
          message: 'User not found or cannot be managed'
        });
      }

      const previousRole = user.role;

      user.role = body.role;
      await user.save();

      await writeAudit({
        ...(getAuditOrganizationId(user)
          ? { organizationId: getAuditOrganizationId(user) }
          : {}),
        actorId: req.user!.id,
        actorRole: req.user!.role,
        action: 'user.role.update',
        resourceType: 'user',
        resourceId: String(user._id),
        result: 'success'
      });

      return res.json({
        success: true,
        message: 'User role updated successfully',
        data: {
          id: String(user._id),
          name: user.name,
          email: user.email,
          previousRole,
          role: user.role
        }
      });
    } catch (error) {
      return handleError(error, res, next);
    }
  }
);

// UPDATE USER STATUS
router.patch(
  '/:id/status',
  authorize('system_admin', 'organization_admin'),
  async (req, res, next) => {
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

      const scope = getUserScope(req);

      if (!scope) {
        return res.status(403).json({
          success: false,
          message: 'Valid organisation context is required'
        });
      }

      const user = await User.findOne({
        _id: req.params.id,
        ...scope
      });

      if (!user || !canManageTarget(req, user)) {
        return res.status(404).json({
          success: false,
          message: 'User not found or cannot be managed'
        });
      }

      const previousStatus = user.status;

      user.status = body.status;

      if (body.status !== 'active') {
        user.set('refreshTokenHash', undefined);
      }

      await user.save();

      await writeAudit({
        ...(getAuditOrganizationId(user)
          ? { organizationId: getAuditOrganizationId(user) }
          : {}),
        actorId: req.user!.id,
        actorRole: req.user!.role,
        action: 'user.status.update',
        resourceType: 'user',
        resourceId: String(user._id),
        result: 'success'
      });

      return res.json({
        success: true,
        message: 'User status updated successfully',
        data: {
          id: String(user._id),
          name: user.name,
          email: user.email,
          previousStatus,
          status: user.status
        }
      });
    } catch (error) {
      return handleError(error, res, next);
    }
  }
);

// ADMIN RESET USER PASSWORD
router.patch(
  '/:id/password',
  authorize('system_admin', 'organization_admin'),
  async (req, res, next) => {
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
          message:
            'Use the account password change flow for your own account'
        });
      }

      const body = passwordSchema.parse(req.body);

      const scope = getUserScope(req);

      if (!scope) {
        return res.status(403).json({
          success: false,
          message: 'Valid organisation context is required'
        });
      }

      const user = await User.findOne({
        _id: req.params.id,
        ...scope
      }).select(
        '+passwordHash +refreshTokenHash'
      );

      if (!user || !canManageTarget(req, user)) {
        return res.status(404).json({
          success: false,
          message: 'User not found or cannot be managed'
        });
      }

      user.passwordHash = await bcrypt.hash(body.password, 12);

      // Invalidate existing sessions and pending password reset tokens.
      user.set('refreshTokenHash', undefined);
      user.set('passwordResetTokenHash', undefined);
      user.set('passwordResetExpiresAt', undefined);

      await user.save();

      await writeAudit({
        ...(getAuditOrganizationId(user)
          ? { organizationId: getAuditOrganizationId(user) }
          : {}),
        actorId: req.user!.id,
        actorRole: req.user!.role,
        action: 'user.password.reset',
        resourceType: 'user',
        resourceId: String(user._id),
        result: 'success'
      });

      return res.json({
        success: true,
        message:
          'User password reset successfully. Please log in again.'
      });
    } catch (error) {
      return handleError(error, res, next);
    }
  }
);

export default router;
