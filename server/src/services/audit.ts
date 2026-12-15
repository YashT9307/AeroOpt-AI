
import crypto from 'node:crypto';
import { AuditLog } from '../models';

type AuditResult = 'success' | 'denied' | 'failure';

type ApprovalStatus =
  | 'not_required'
  | 'pending'
  | 'approved'
  | 'rejected';

type AuditInput = {
  actorId?: string;
  actorRole?: string;
  action: string;
  resourceType?: string;
  resourceId?: string;
  result?: AuditResult;
  approvalStatus?: ApprovalStatus;
};

function createAuditHash(payload: Record<string, unknown>): string {
  return crypto
    .createHash('sha256')
    .update(JSON.stringify(payload))
    .digest('hex');
}

export async function writeAudit(input: AuditInput) {
  const previous = await AuditLog.findOne()
    .sort({ occurredAt: -1, _id: -1 })
    .select('entryHash')
    .lean();

  const occurredAt = new Date();
  const previousHash = previous?.entryHash ?? 'GENESIS';

  const payload = {
    actorId: input.actorId ?? null,
    actorRole: input.actorRole ?? null,
    action: input.action,
    resourceType: input.resourceType ?? null,
    resourceId: input.resourceId ?? null,
    result: input.result ?? 'success',
    approvalStatus: input.approvalStatus ?? 'not_required',
    occurredAt,
    previousHash,
    hashVersion: 2
  };

  const entryHash = createAuditHash(payload);

  await AuditLog.create({
    ...payload,
    entryHash
  });
}

export async function verifyAuditChain() {
  const records = await AuditLog.find()
    .sort({ occurredAt: 1, _id: 1 })
    .lean();

  let expectedPreviousHash = 'GENESIS';
  let verified = 0;
  let legacyUnverified = 0;

  for (const record of records) {
    if (record.previousHash !== expectedPreviousHash) {
      return {
        valid: false,
        verified,
        legacyUnverified,
        total: records.length,
        failedRecordId: String(record._id),
        reason: 'Previous hash mismatch'
      };
    }

    if (
      typeof record.entryHash !== 'string' ||
      record.entryHash.length === 0
    ) {
      return {
        valid: false,
        verified,
        legacyUnverified,
        total: records.length,
        failedRecordId: String(record._id),
        reason: 'Missing entry hash'
      };
    }

    if (record.hashVersion === 2) {
      const payload = {
        actorId: record.actorId
          ? String(record.actorId)
          : null,
        actorRole: record.actorRole ?? null,
        action: record.action,
        resourceType: record.resourceType ?? null,
        resourceId: record.resourceId ?? null,
        result: record.result,
        approvalStatus: record.approvalStatus ?? 'not_required',
        occurredAt: record.occurredAt,
        previousHash: record.previousHash,
        hashVersion: 2
      };

      const calculatedHash = createAuditHash(payload);

      if (calculatedHash !== record.entryHash) {
        return {
          valid: false,
          verified,
          legacyUnverified,
          total: records.length,
          failedRecordId: String(record._id),
          reason: 'Entry hash mismatch'
        };
      }

      verified++;
    } else {
      legacyUnverified++;
    }

    expectedPreviousHash = record.entryHash;
  }

  return {
    valid: true,
    verified,
    legacyUnverified,
    total: records.length,
    message: 'Hash chain links and all version 2 hashes verified'
  };
}
