
import { Router } from 'express';
import { z } from 'zod';

import { DataSource, IngestionJob, DataQualityReport } from '../models';
import { authenticate, authorize } from '../middleware/auth';
import { writeAudit } from '../services/audit';

const router = Router();

router.use(authenticate);

// Get all configured data sources
router.get('/sources', async (_req, res, next) => {
  try {
    const data = await DataSource.find()
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      success: true,
      data,
    });
  } catch (e) {
    next(e);
  }
});

// Create a data source
router.post(
  '/sources',
  authorize('system_admin', 'data_manager'),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          name: z.string().trim().min(2).max(100),
          sourceType: z.enum(['csv', 'json', 'simulated_rest']),
          description: z.string().max(500).optional(),
          reliabilityScore: z.number().min(0).max(1).default(0.8),
        })
        .parse(req.body);

      const source = await DataSource.create({
        ...body,
        createdBy: req.user!.id,
      });

      await writeAudit({
        actorId: req.user!.id,
        actorRole: req.user!.role,
        action: 'data.source.create',
        resourceType: 'data_source',
        resourceId: source.id,
      });

      res.status(201).json({
        success: true,
        data: source,
      });
    } catch (e) {
      next(e);
    }
  }
);

// Get ingestion jobs
router.get('/jobs', async (_req, res, next) => {
  try {
    const data = await IngestionJob.find()
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    res.json({
      success: true,
      data,
    });
  } catch (e) {
    next(e);
  }
});

// Get data quality reports
router.get('/quality', async (_req, res, next) => {
  try {
    const data = await DataQualityReport.find()
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    res.json({
      success: true,
      data,
    });
  } catch (e) {
    next(e);
  }
});

// Get data lineage
router.get('/lineage', async (_req, res, next) => {
  try {
    const data = await IngestionJob.find()
      .populate('sourceId', 'name sourceType')
      .select(
        'sourceId fileName format status totalRows acceptedRows rejectedRows createdAt'
      )
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    res.json({
      success: true,
      data,
    });
  } catch (e) {
    next(e);
  }
});

// Ingestion is intentionally JSON-only in this phase.
// CSV parser/upload hardening is a separate milestone.
router.post(
  '/import',
  authorize('system_admin', 'data_manager'),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          sourceId: z.string().regex(/^[a-f\d]{24}$/i),
          fileName: z.string().max(150).optional(),
          format: z.enum(['json']),
          records: z
            .array(z.record(z.string(), z.unknown()))
            .min(1)
            .max(1000),
        })
        .parse(req.body);

      const source = await DataSource.findById(body.sourceId);

      if (!source || source.status !== 'active') {
        return res.status(400).json({
          success: false,
          message: 'Active data source not found',
        });
      }

      const job = await IngestionJob.create({
        sourceId: source.id,
        fileName: body.fileName,
        format: 'json',
        status: 'needs_review',
        totalRows: body.records.length,
        acceptedRows: 0,
        rejectedRows: body.records.length,
        issueSummary: [
          'Raw rows received. Map and validate records before importing; no records were automatically applied.',
        ],
        initiatedBy: req.user!.id,
      });

      await writeAudit({
        actorId: req.user!.id,
        actorRole: req.user!.role,
        action: 'data.import.submit',
        resourceType: 'ingestion_job',
        resourceId: job.id,
        approvalStatus: 'pending',
      });

      res.status(202).json({
        success: true,
        data: job,
        message:
          'Import queued for validation and human review. Records were not written to resource collections.',
      });
    } catch (e) {
      next(e);
    }
  }
);

export default router;
