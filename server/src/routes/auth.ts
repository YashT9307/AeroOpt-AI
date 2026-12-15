
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';

import { User } from '../models';
import { authenticate } from '../middleware/auth';
import {
  hashToken,
  signAccessToken,
  signRefreshToken
} from '../services/tokens';
import { writeAudit } from '../services/audit';

const router = Router();

// ================================
// VALIDATION SCHEMAS
// ================================

const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().email().max(254),
  password: z.string().min(10).max(72)
});

const loginSchema = z.object({
  email: z.string().email(),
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
// TOKEN GENERATION
// ================================

function issueTokens(user: {
  _id: unknown;
  name: string;
  email: string;
  role:
    | 'system_admin'
    | 'data_manager'
    | 'analyst'
    | 'viewer'
    | 'auditor';
}) {
  const userId = String(user._id);

  const safe = {
    id: userId,
    name: user.name,
    email: user.email,
    role: user.role
  };

  const accessToken = signAccessToken(safe);
  const refreshToken = signRefreshToken(userId);

  return {
    safe,
    accessToken,
    refreshToken
  };
}

// ================================
// REGISTER
// ================================

router.post('/register', async (req, res, next) => {
  try {
    const data = registerSchema.parse(req.body);
    const email = data.email.toLowerCase();

    if (await User.exists({ email })) {
      return res.status(409).json({
        success: false,
        message: 'Email is already registered'
      });
    }

    const user = await User.create({
      name: data.name,
      email,
      passwordHash: await bcrypt.hash(data.password, 12),
      role: 'viewer'
    });

    const tokens = issueTokens(user);

    user.refreshTokenHash = hashToken(tokens.refreshToken);
    await user.save();

    res.cookie(
      'aeroopt_refresh',
      tokens.refreshToken,
      cookieOptions
    );

    await writeAudit({
      actorId: user.id,
      actorRole: user.role,
      action: 'auth.register',
      resourceType: 'user',
      resourceId: user.id
    });

    return res.status(201).json({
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

    const tokens = issueTokens(user);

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

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Refresh session missing'
      });
    }

    const secret = process.env.JWT_REFRESH_SECRET;

    if (!secret) {
      throw new Error('JWT_REFRESH_SECRET is not configured');
    }

    const payload = jwt.verify(token, secret) as jwt.JwtPayload;

    if (
      payload.type !== 'refresh' ||
      typeof payload.sub !== 'string'
    ) {
      throw new Error('Invalid refresh token');
    }

    const user = await User.findById(payload.sub)
      .select('+refreshTokenHash');

    if (
      !user ||
      user.status !== 'active' ||
      user.refreshTokenHash !== hashToken(token)
    ) {
      throw new Error('Refresh session expired');
    }

    const tokens = issueTokens(user);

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

  if (token) {
    try {
      const payload = jwt.decode(token) as jwt.JwtPayload;

      if (payload?.sub) {
        const user = await User.findById(payload.sub)
          .select('+refreshTokenHash');

        if (
          user &&
          user.refreshTokenHash === hashToken(token)
        ) {
          user.refreshTokenHash = undefined;
          await user.save();

          await writeAudit({
            actorId: user.id,
            actorRole: user.role,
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
      action: 'auth.profile.update',
      resourceType: 'user',
      resourceId: user.id
    });

    return res.json({
      success: true,
      message: 'Profile updated successfully',
      data: {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role
        }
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

    user.passwordHash = await bcrypt.hash(data.newPassword, 12);

    // Invalidate the existing refresh session.
    user.refreshTokenHash = undefined;

    await user.save();

    res.clearCookie('aeroopt_refresh', cookieOptions);

    await writeAudit({
      actorId: user.id,
      actorRole: user.role,
      action: 'auth.password.change',
      resourceType: 'user',
      resourceId: user.id
    });

    return res.json({
      success: true,
      message: 'Password changed successfully. Please log in again.'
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
