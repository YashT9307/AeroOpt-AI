import crypto from 'node:crypto';
import { AuditLog } from '../models';

export async function writeAudit(input: { actorId?: string; actorRole?: string; action: string; resourceType?: string; resourceId?: string; result?: 'success'|'denied'|'failure'; approvalStatus?: string }) {
  const previous = await AuditLog.findOne().sort({ occurredAt: -1 }).select('entryHash').lean();
  const occurredAt = new Date();
  const payload = { ...input, occurredAt, previousHash: previous?.entryHash ?? 'GENESIS' };
  const entryHash = crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex');
  await AuditLog.create({ ...payload, result: input.result ?? 'success', entryHash });
}
