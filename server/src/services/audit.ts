
import crypto from 'node:crypto';
import mongoose, {
  Types,
  type ClientSession
} from 'mongoose';

import {
  AuditLog,
  AuditChainHead
} from '../models';

type AuditResult = 'success' | 'denied' | 'failure';

type ApprovalStatus =
  | 'not_required'
  | 'pending'
  | 'approved'
  | 'rejected';

type AuditInput = {
  organizationId?: string;
  actorId?: string;
  actorRole?: string;
  action: string;
  resourceType?: string;
  resourceId?: string;
  result?: AuditResult;
  approvalStatus?: ApprovalStatus;
};

function createAuditHash(
  payload: Record<string, unknown>
): string {
  return crypto
    .createHash('sha256')
    .update(JSON.stringify(payload))
    .digest('hex');
}

async function writeAuditInSession(
  input: AuditInput,
  organizationId: Types.ObjectId | undefined,
  session: ClientSession
): Promise<void> {
  const head = await AuditChainHead
    .findById('global')
    .session(session)
    .lean();

  if (!head) {
    throw new Error(
      'Audit chain head is not initialized. Audit write rejected.'
    );
  }

  const sequence = head.sequence + 1;
  const now = new Date();

  const occurredAt =
    head.lastOccurredAt &&
    now.getTime() <= head.lastOccurredAt.getTime()
      ? new Date(head.lastOccurredAt.getTime() + 1)
      : now;

  const previousHash = head.lastEntryHash;

  const reservation = await AuditChainHead.updateOne(
    {
      _id: 'global',
      sequence: head.sequence,
      lastEntryHash: head.lastEntryHash
    },
    {
      $set: {
        sequence,
        updatedAt: new Date()
      }
    },
    { session }
  );

  if (reservation.matchedCount !== 1) {
    throw new Error(
      'Audit chain head changed concurrently. Transaction must retry.'
    );
  }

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
    hashVersion: 3,
    organizationId: organizationId
      ? String(organizationId)
      : null
  };

  const entryHash = createAuditHash(payload);

  await AuditLog.create(
    [
      {
        ...(organizationId ? { organizationId } : {}),
        actorId: input.actorId,
        actorRole: input.actorRole,
        action: input.action,
        resourceType: input.resourceType,
        resourceId: input.resourceId,
        result: payload.result,
        approvalStatus: payload.approvalStatus,
        occurredAt,
        previousHash,
        entryHash,
        hashVersion: 3
      }
    ],
    { session }
  );

  const updatedHead = await AuditChainHead.updateOne(
    {
      _id: 'global',
      sequence,
      lastEntryHash: previousHash
    },
    {
      $set: {
        lastEntryHash: entryHash,
        lastOccurredAt: occurredAt,
        updatedAt: new Date()
      }
    },
    { session }
  );

  if (updatedHead.matchedCount !== 1) {
    throw new Error('Failed to update audit chain head');
  }
}

export async function writeAudit(
  input: AuditInput,
  existingSession?: ClientSession
): Promise<void> {
  let organizationId: Types.ObjectId | undefined;

  if (input.organizationId) {
    if (!Types.ObjectId.isValid(input.organizationId)) {
      throw new Error('Invalid organisation ID for audit record');
    }

    organizationId = new Types.ObjectId(input.organizationId);
  }

  // Reuse an existing transaction when supplied.
  if (existingSession) {
    if (!existingSession.inTransaction()) {
      throw new Error(
        'Provided audit session must belong to an active transaction'
      );
    }

    await writeAuditInSession(
      input,
      organizationId,
      existingSession
    );

    return;
  }

  // Backward-compatible standalone audit transaction.
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      await writeAuditInSession(
        input,
        organizationId,
        session
      );
    });
  } finally {
    await session.endSession();
  }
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
    } else if (record.hashVersion === 3) {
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
        hashVersion: 3,
        organizationId: record.organizationId
          ? String(record.organizationId)
          : null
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
    message: 'Hash chain links and all version 2 and version 3 hashes verified'
  };
}
