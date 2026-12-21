
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import type { AuthUser } from '../middleware/auth';

export function signAccessToken(user: AuthUser) {
  const secret = process.env.JWT_ACCESS_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error(
      'JWT_ACCESS_SECRET must contain at least 32 characters'
    );
  }

  return jwt.sign(
    {
      email: user.email,
      role: user.role,
      name: user.name,
      type: 'access'
    },
    secret,
    {
      subject: user.id,
      expiresIn: '15m'
    }
  );
}

export function signRefreshToken(userId: string) {
  const secret = process.env.JWT_REFRESH_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error(
      'JWT_REFRESH_SECRET must contain at least 32 characters'
    );
  }

  return jwt.sign(
    { type: 'refresh' },
    secret,
    {
      subject: userId,
      expiresIn: '7d'
    }
  );
}

// Generate a cryptographically secure invitation token.
export function generateInvitationToken() {
  return crypto.randomBytes(32).toString('hex');
}

// Store only the SHA-256 hash, never the raw invitation token.
export function hashToken(token: string) {
  return crypto
    .createHash('sha256')
    .update(token)
    .digest('hex');
}
