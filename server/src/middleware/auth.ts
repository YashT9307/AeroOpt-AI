
import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { Types } from 'mongoose';

import { User, Organisation } from '../models';

export type Role =
  | 'system_admin'
  | 'organization_admin'
  | 'data_manager'
  | 'analyst'
  | 'viewer'
  | 'auditor';

export interface AuthUser {
  id: string;
  email: string;
  role: Role;
  name: string;
  organizationId?: string;
  organizationName?: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

const validRoles: readonly Role[] = [
  'system_admin',
  'organization_admin',
  'data_manager',
  'analyst',
  'viewer',
  'auditor'
];

function isValidRole(role: unknown): role is Role {
  return (
    typeof role === 'string' &&
    validRoles.includes(role as Role)
  );
}

export async function authenticate(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const header = req.headers.authorization;

    if (!header?.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
    }

    const token = header.slice(7).trim();

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication token is missing'
      });
    }

    const secret = process.env.JWT_ACCESS_SECRET;

    if (!secret || secret.length < 32) {
      throw new Error(
        'JWT_ACCESS_SECRET is not configured correctly'
      );
    }

    const payload = jwt.verify(
      token,
      secret,
      {
        algorithms: ['HS256']
      }
    );

    if (
      typeof payload === 'string' ||
      payload.type !== 'access' ||
      typeof payload.sub !== 'string' ||
      !Types.ObjectId.isValid(payload.sub)
    ) {
      return res.status(401).json({
        success: false,
        message: 'Invalid access token'
      });
    }

    // Resolve current account and permissions from MongoDB.
    // Never trust role or organisation information from the JWT.
    const user = await User.findById(payload.sub)
      .select('name email role status organizationId')
      .lean();

    if (!user || user.status !== 'active') {
      return res.status(401).json({
        success: false,
        message: 'Account unavailable'
      });
    }

    if (!isValidRole(user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Invalid account role'
      });
    }

    const role = user.role;

    // Platform administrator must never belong to a tenant.
    if (role === 'system_admin') {
      if (user.organizationId) {
        return res.status(403).json({
          success: false,
          message:
            'Platform administrator cannot have organisation membership'
        });
      }

      req.user = {
        id: String(user._id),
        name: user.name,
        email: user.email,
        role
      };

      return next();
    }

    // Every non-platform account must belong to an active organisation.
    if (!user.organizationId) {
      return res.status(403).json({
        success: false,
        message:
          'Organisation membership is required. Contact your platform administrator.'
      });
    }

    const organisation = await Organisation.findOne({
      _id: user.organizationId,
      status: 'active'
    })
      .select('name status')
      .lean();

    if (!organisation) {
      return res.status(403).json({
        success: false,
        message: 'Organisation is unavailable or inactive'
      });
    }

    const organizationId = String(organisation._id);

    req.user = {
      id: String(user._id),
      name: user.name,
      email: user.email,
      role,
      organizationId,
      organizationName: organisation.name
    };

    return next();
  } catch (error) {
    if (
      error instanceof jwt.TokenExpiredError
    ) {
      return res.status(401).json({
        success: false,
        message: 'Access token expired'
      });
    }

    if (
      error instanceof jwt.JsonWebTokenError
    ) {
      return res.status(401).json({
        success: false,
        message: 'Invalid access token'
      });
    }

    console.error(
      'Authentication middleware error:',
      error instanceof Error ? error.message : 'Unknown error'
    );

    return res.status(500).json({
      success: false,
      message: 'Authentication service temporarily unavailable'
    });
  }
}

export function authorize(...roles: Role[]) {
  return (
    req: Request,
    res: Response,
    next: NextFunction
  ) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission for this action'
      });
    }

    return next();
  };
}
