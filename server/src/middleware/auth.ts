import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { User } from '../models';

export type Role = 'system_admin' | 'data_manager' | 'analyst' | 'viewer' | 'auditor';
export interface AuthUser { id: string; email: string; role: Role; name: string }
declare global { namespace Express { interface Request { user?: AuthUser } } }

export async function authenticate(req: Request, res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) return res.status(401).json({ success: false, message: 'Authentication required' });
    const secret = process.env.JWT_ACCESS_SECRET;
    if (!secret) throw new Error('JWT_ACCESS_SECRET is not configured');
    const payload = jwt.verify(header.slice(7), secret) as jwt.JwtPayload;
    if (payload.type !== 'access' || typeof payload.sub !== 'string') return res.status(401).json({ success: false, message: 'Invalid access token' });
    const user = await User.findById(payload.sub).select('name email role status');
    if (!user || user.status !== 'active') return res.status(401).json({ success: false, message: 'Account unavailable' });
    req.user = { id: user.id, name: user.name, email: user.email, role: user.role as Role };
    next();
  } catch { res.status(401).json({ success: false, message: 'Invalid or expired access token' }); }
}

export function authorize(...roles: Role[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) return res.status(401).json({ success: false, message: 'Authentication required' });
    if (!roles.includes(req.user.role)) return res.status(403).json({ success: false, message: 'You do not have permission for this action' });
    next();
  };
}
