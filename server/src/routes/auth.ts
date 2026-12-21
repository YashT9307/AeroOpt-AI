
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Types } from 'mongoose';
import { z } from 'zod';

import { User, Organisation } from '../models';
import type { AuthUser, Role } from '../middleware/auth';
import { authenticate } from '../middleware/auth';

import {
  hashToken,
  signAccessToken,
  signRefreshToken
} from '../services/tokens';

import { writeAudit } from '../services/audit';

const router = Router();

const validRoles: readonly Role[] = [
  'system_admin',
  'organization_admin',
  'data_manager',
  'analyst',
  'viewer',
  'auditor'
];

class AuthContextError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuthContextError';
  }
}

// ================================
// VALIDATION SCHEMAS
// ================================

const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(72)
});

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254)
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(72),
  newPassword: z.string().min(10).max(72)
});

// ================================
// COOKIE OPTIONS
// ================================

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict' as const,
  path: '/api/auth'
};

// ================================
// USER CONTEXT
// ================================

async function getUserContext(user: {
  _id: unknown;
  id: string;
  name: string;
  email: string;
  role: Role;
  organizationId?: unknown;
}): Promise<AuthUser> {
  if (!validRoles.includes(user.role)) {
    throw new AuthContextError('Invalid account role');
  }

  const safe: AuthUser = {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role
  };

  if (user.role === 'system_admin') {
    if (user.organizationId) {
      throw new AuthContextError(
        'Platform administrator cannot have organisation membership'
      );
    }

    return safe;
  }

  if (!user.organizationId) {
    throw new AuthContextError(
      'Organisation membership is required'
    );
  }

  const organisation = await Organisation.findOne({
    _id: user.organizationId,
    status: 'active'
  }).select('name');

  if (!organisation) {
    throw new AuthContextError(
      'Organisation is unavailable or inactive'
    );
  }

  safe.organizationId = String(organisation._id);
  safe.organizationName = organisation.name;

  return safe;
}

// ================================
// TOKEN GENERATION
// ================================

function issueTokens(user: AuthUser) {
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user.id);

  return {
    safe: user,
    accessToken,
    refreshToken
  };
}

// ================================
// REGISTRATION
// ================================

router.post('/register', (_req, res) => {
  return res.status(403).json({
    success: false,
    message:
      'Direct registration is disabled. Please apply through organisation onboarding.'
  });
});

// ================================
// LOGIN
// ================================

router.post('/login', async (req, res, next) => {
  try {
    const data = loginSchema.parse(req.body);

    const user = await User.findOne({
      email: data.email.toLowerCase()
    }).select('+passwordHash +refreshTokenHash');

    if (
      !user ||
      user.status !== 'active' ||
      !(await bcrypt.compare(data.password, user.passwordHash))
    ) {
      await writeAudit({
        action: 'auth.login',
        resourceType: 'user',
        result: 'denied'
      });

      return res.status(401).json({
        success: false,
        message: 'Email or password is incorrect'
      });
    }

    let safe: AuthUser;

    try {
      safe = await getUserContext({
        _id: user._id,
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role as Role,
        organizationId: user.organizationId
      });
    } catch (error) {
      if (error instanceof AuthContextError) {
        return res.status(403).json({
          success: false,
          message: error.message
        });
      }

      throw error;
    }

    const tokens = issueTokens(safe);

    user.refreshTokenHash = hashToken(tokens.refreshToken);
    user.lastLoginAt = new Date();

    await user.save();

    res.cookie(
      'aeroopt_refresh',
      tokens.refreshToken,
      cookieOptions
    );

    await writeAudit({
      actorId: user.id,
      actorRole: user.role,
      organizationId: safe.organizationId,
      action: 'auth.login',
      resourceType: 'user',
      resourceId: user.id
    });

    return res.json({
      success: true,
      data: {
        user: tokens.safe,
        accessToken: tokens.accessToken
      }
    });
  } catch (error) {
    next(error);
  }
});

// ================================
// REFRESH SESSION
// ================================

router.post('/refresh', async (req, res) => {
  try {
    const token = req.cookies?.aeroopt_refresh;

    if (!token || typeof token !== 'string') {
      return res.status(401).json({
        success: false,
        message: 'Refresh session missing'
      });
    }

    const secret = process.env.JWT_REFRESH_SECRET;

    if (!secret || secret.length < 32) {
      throw new Error(
        'JWT_REFRESH_SECRET must contain at least 32 characters'
      );
    }

    const payload = jwt.verify(token, secret, {
      algorithms: ['HS256']
    });

    if (
      typeof payload === 'string' ||
      payload.type !== 'refresh' ||
      typeof payload.sub !== 'string' ||
      !Types.ObjectId.isValid(payload.sub)
    ) {
      throw new Error('Invalid refresh token');
    }

    const user = await User.findById(payload.sub)
      .select('+refreshTokenHash');

    if (
      !user ||
      user.status !== 'active' ||
      !user.refreshTokenHash ||
      user.refreshTokenHash !== hashToken(token)
    ) {
      throw new Error('Refresh session expired');
    }

    const safe = await getUserContext({
      _id: user._id,
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role as Role,
      organizationId: user.organizationId
    });

    const tokens = issueTokens(safe);

    user.refreshTokenHash = hashToken(tokens.refreshToken);

    await user.save();

    res.cookie(
      'aeroopt_refresh',
      tokens.refreshToken,
      cookieOptions
    );

    return res.json({
      success: true,
      data: {
        user: tokens.safe,
        accessToken: tokens.accessToken
      }
    });
  } catch {
    res.clearCookie('aeroopt_refresh', cookieOptions);

    return res.status(401).json({
      success: false,
      message: 'Refresh session expired. Please log in again.'
    });
  }
});

// ================================
// LOGOUT
// ================================

router.post('/logout', async (req, res) => {
  const token = req.cookies?.aeroopt_refresh;

  if (token && typeof token === 'string') {
    try {
      const payload = jwt.decode(token);

      if (
        payload &&
        typeof payload !== 'string' &&
        typeof payload.sub === 'string' &&
        Types.ObjectId.isValid(payload.sub)
      ) {
        const user = await User.findById(payload.sub)
          .select('+refreshTokenHash');

        if (
          user &&
          user.refreshTokenHash &&
          user.refreshTokenHash === hashToken(token)
        ) {
          user.refreshTokenHash = undefined;
          await user.save();

          await writeAudit({
            actorId: user.id,
            actorRole: user.role,
            organizationId: user.organizationId
              ? String(user.organizationId)
              : undefined,
            action: 'auth.logout',
            resourceType: 'user',
            resourceId: user.id
          });
        }
      }
    } catch {
      // Logout remains idempotent.
    }
  }

  res.clearCookie('aeroopt_refresh', cookieOptions);

  return res.json({
    success: true,
    message: 'Logged out'
  });
});

// ================================
// UPDATE PROFILE
// PATCH /api/auth/profile
// ================================

router.patch('/profile', authenticate, async (req, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
    }

    const data = updateProfileSchema.parse(req.body);
    const email = data.email.toLowerCase();

    const user = await User.findById(req.user.id);

    if (!user || user.status !== 'active') {
      return res.status(404).json({
        success: false,
        message: 'User account not found'
      });
    }

    const existingUser = await User.findOne({
      email,
      _id: { $ne: user._id }
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'Email is already registered'
      });
    }

    user.name = data.name;
    user.email = email;

    await user.save();

    await writeAudit({
      actorId: user.id,
      actorRole: user.role,
      organizationId: req.user.organizationId,
      action: 'auth.profile.update',
      resourceType: 'user',
      resourceId: user.id
    });

    const safe = await getUserContext({
      _id: user._id,
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role as Role,
      organizationId: user.organizationId
    });

    return res.json({
      success: true,
      message: 'Profile updated successfully',
      data: {
        user: safe
      }
    });
  } catch (error) {
    next(error);
  }
});

// ================================
// CHANGE PASSWORD
// POST /api/auth/change-password
// ================================

router.post('/change-password', authenticate, async (req, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
    }

    const data = changePasswordSchema.parse(req.body);

    const user = await User.findById(req.user.id)
      .select('+passwordHash +refreshTokenHash');

    if (!user || user.status !== 'active') {
      return res.status(404).json({
        success: false,
        message: 'User account not found'
      });
    }

    const passwordMatches = await bcrypt.compare(
      data.currentPassword,
      user.passwordHash
    );

    if (!passwordMatches) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect'
      });
    }

    if (data.currentPassword === data.newPassword) {
      return res.status(400).json({
        success: false,
        message: 'New password must be different'
      });
    }

    user.passwordHash = await bcrypt.hash(
      data.newPassword,
      12
    );

    // Revoke the existing refresh session.
    user.refreshTokenHash = undefined;

    await user.save();

    res.clearCookie('aeroopt_refresh', cookieOptions);

    await writeAudit({
      actorId: user.id,
      actorRole: user.role,
      organizationId: req.user.organizationId,
      action: 'auth.password.change',
      resourceType: 'user',
      resourceId: user.id
    });

    return res.json({
      success: true,
      message:
        'Password changed successfully. Please log in again.'
    });
  } catch (error) {
    next(error);
  }
});

// ================================
// CURRENT USER
// GET /api/auth/me
// ================================

router.get('/me', authenticate, async (req, res) => {
  return res.json({
    success: true,
    data: {
      user: req.user
    }
  });
});

export default router;
