
import { Router, type Request } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';

import {
  DataSource,
  IngestionJob,
  DataQualityReport
} from '../models';

import {
  authenticate,
  authorize
} from '../middleware/auth';

import { writeAudit } from '../services/audit';

const router = Router();

router.use(authenticate);

const tenantRoles = [
  'organization_admin',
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

// GET ALL CONFIGURED DATA SOURCES
router.get(
  '/sources',
  authorize(...tenantRoles),
  async (req, res, next) => {
    try {
      const organizationId = getOrganizationId(req);

      if (!organizationId) {
        return res.status(403).json({
          success: false,
          message: 'Valid organisation context is required'
        });
      }

      const data = await DataSource.find({ organizationId })
        .sort({ createdAt: -1 })
        .lean();

      return res.json({
        success: true,
        count: data.length,
        data
      });
    } catch (error) {
      return next(error);
    }
  }
);

// CREATE DATA SOURCE
router.post(
  '/sources',
  authorize('organization_admin', 'data_manager'),
  async (req, res, next) => {
    try {
      const organizationId = getOrganizationId(req);

      if (!organizationId) {
        return res.status(403).json({
          success: false,
          message: 'Valid organisation context is required'
        });
      }

      const body = z.object({
        name: z.string().trim().min(2).max(100),
        sourceType: z.enum(['csv', 'json', 'simulated_rest']),
        description: z.string().trim().max(500).optional(),
        reliabilityScore: z.number().min(0).max(1).default(0.8)
      }).parse(req.body);

      const source = await DataSource.create({
        ...body,
        organizationId,
        createdBy: req.user!.id
      });

      await writeAudit({
        organizationId: String(organizationId),
        actorId: req.user!.id,
        actorRole: req.user!.role,
        action: 'data.source.create',
        resourceType: 'data_source',
        resourceId: String(source._id),
        result: 'success'
      });

      return res.status(201).json({
        success: true,
        data: source
      });
    } catch (error) {
      return handleError(error, res, next);
    }
  }
);

// GET INGESTION JOBS
router.get(
  '/jobs',
  authorize(...tenantRoles),
  async (req, res, next) => {
    try {
      const organizationId = getOrganizationId(req);

      if (!organizationId) {
        return res.status(403).json({
          success: false,
          message: 'Valid organisation context is required'
        });
      }

      const data = await IngestionJob.find({ organizationId })
        .sort({ createdAt: -1 })
        .limit(100)
        .lean();

      return res.json({
        success: true,
        count: data.length,
        data
      });
    } catch (error) {
      return next(error);
    }
  }
);

// GET DATA QUALITY REPORTS
router.get(
  '/quality',
  authorize(...tenantRoles),
  async (req, res, next) => {
    try {
      const organizationId = getOrganizationId(req);

      if (!organizationId) {
        return res.status(403).json({
          success: false,
          message: 'Valid organisation context is required'
        });
      }

      const data = await DataQualityReport.find({ organizationId })
        .sort({ createdAt: -1 })
        .limit(100)
        .lean();

      return res.json({
        success: true,
        count: data.length,
        data
      });
    } catch (error) {
      return next(error);
    }
  }
);

// GET DATA LINEAGE
router.get(
  '/lineage',
  authorize(...tenantRoles),
  async (req, res, next) => {
    try {
      const organizationId = getOrganizationId(req);

      if (!organizationId) {
        return res.status(403).json({
          success: false,
          message: 'Valid organisation context is required'
        });
      }

      const data = await IngestionJob.find({ organizationId })
        .populate({
          path: 'sourceId',
          match: { organizationId },
          select: 'name sourceType'
        })
        .select(
          'sourceId fileName format status totalRows acceptedRows rejectedRows createdAt'
        )
        .sort({ createdAt: -1 })
        .limit(100)
        .lean();

      // Do not expose lineage records whose source reference
      // is missing or belongs to another organisation.
      const scopedData = data.filter(
        (job) => job.sourceId !== null
      );

      return res.json({
        success: true,
        count: scopedData.length,
        data: scopedData
      });
    } catch (error) {
      return next(error);
    }
  }
);

// JSON INGESTION SUBMISSION
// Raw records are queued for review, never automatically applied.
router.post(
  '/import',
  authorize('organization_admin', 'data_manager'),
  async (req, res, next) => {
    try {
      const organizationId = getOrganizationId(req);

      if (!organizationId) {
        return res.status(403).json({
          success: false,
          message: 'Valid organisation context is required'
        });
      }

      const body = z.object({
        sourceId: z.string().regex(/^[a-f\d]{24}$/i),
        fileName: z.string().trim().min(1).max(150).optional(),
        format: z.literal('json'),
        records: z.array(
          z.record(z.string(), z.unknown())
        ).min(1).max(1000)
      }).parse(req.body);

      const source = await DataSource.findOne({
        _id: new Types.ObjectId(body.sourceId),
        organizationId,
        status: 'active'
      });

      if (!source) {
        return res.status(400).json({
          success: false,
          message: 'Active data source not found in your organisation'
        });
      }

      const job = await IngestionJob.create({
        organizationId,
        sourceId: source._id,
        fileName: body.fileName,
        format: 'json',
        status: 'needs_review',
        totalRows: body.records.length,
        acceptedRows: 0,
        rejectedRows: body.records.length,
        issueSummary: [
          'Raw rows received. Map and validate records before importing; no records were automatically applied.'
        ],
        initiatedBy: req.user!.id
      });

      await writeAudit({
        organizationId: String(organizationId),
        actorId: req.user!.id,
        actorRole: req.user!.role,
        action: 'data.import.submit',
        resourceType: 'ingestion_job',
        resourceId: String(job._id),
        result: 'success',
        approvalStatus: 'pending'
      });

      return res.status(202).json({
        success: true,
        data: job,
        message:
          'Import queued for validation and human review. Records were not written to resource collections.'
      });
    } catch (error) {
      return handleError(error, res, next);
    }
  }
);

export default router;
