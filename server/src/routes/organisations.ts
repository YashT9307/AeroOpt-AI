import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { z } from 'zod';

import { User, Organisation } from '../models';
import { authenticate, authorize } from '../middleware/auth';
import {
  generateInvitationToken,
  hashToken
} from '../services/tokens';
import { sendEmail } from '../services/email';
import { writeAudit } from '../services/audit';

const router = Router();

const INVITATION_HOURS = 48;

// ==========================================
// VALIDATION SCHEMAS
// ==========================================

const applicationSchema = z.object({
  name: z.string().trim().min(2).max(150),
  contactName: z.string().trim().min(2).max(100),
  contactEmail: z.string().trim().email().max(254),
  contactPhone: z.string().trim().min(5).max(30),
  requestedAdminName: z.string().trim().min(2).max(100),
  requestedAdminEmail: z.string().trim().email().max(254)
});

const reviewSchema = z.object({
  action: z.enum(['approve', 'reject']),
  rejectionReason: z.string().trim().max(1000).optional()
});

const acceptInvitationSchema = z.object({
  token: z.string().min(32).max(256),
  password: z.string().min(10).max(72)
});

// ==========================================
// HELPER FUNCTIONS
// ==========================================

function createSlug(name: string): string {
  const base = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 85);

  return `${base || 'organisation'}-${crypto.randomBytes(5).toString('hex')}`;
}

function getInvitationUrl(token: string): string {
  const origin = (
    process.env.CLIENT_APP_URL ||
    process.env.CLIENT_ORIGIN?.split(',')[0]?.trim() ||
    'http://localhost:5173'
  ).replace(/\/+$/, '');

  return `${origin}/accept-invitation?token=${encodeURIComponent(token)}`;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character] || character);
}

async function sendInvitation(
  email: string,
  name: string,
  organisationName: string,
  token: string
): Promise<void> {
  const url = getInvitationUrl(token);

  await sendEmail({
    to: email,
    subject: 'AeroOpt AI - Organisation Admin Invitation',
    text:
      `Hello ${name},\n\n` +
      `Your organisation ${organisationName} has been approved.\n\n` +
      `Activate your administrator account using this link:\n${url}\n\n` +
      `This invitation expires in ${INVITATION_HOURS} hours and can only be used once.`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;padding:28px;color:#172033">
        <h2 style="color:#087da5">AeroOpt AI</h2>
        <h3>Organisation Admin Invitation</h3>
        <p>Hello ${escapeHtml(name)},</p>
        <p>
          Your organisation
          <strong>${escapeHtml(organisationName)}</strong>
          has been approved.
        </p>
        <p>
          Activate your administrator account and set your password
          using the secure link below.
        </p>
        <p>
          <a
            href="${escapeHtml(url)}"
            style="display:inline-block;padding:13px 22px;background:#06b6d4;color:#061321;text-decoration:none;border-radius:8px;font-weight:bold"
          >
            Activate Administrator Account
          </a>
        </p>
        <p>
          This invitation expires in ${INVITATION_HOURS} hours
          and can only be used once.
        </p>
        <p>If you did not expect this invitation, contact AeroOpt AI support.</p>
      </div>
    `
  });
}

// ==========================================
// 1. SYSTEM ADMIN DASHBOARD STATISTICS
// GET /api/organisations/stats
// SYSTEM ADMIN ONLY
// ==========================================

router.get(
  '/stats',
  authenticate,
  authorize('system_admin'),
  async (_req, res, next) => {
    try {
      const [
        total,
        pending,
        active,
        rejected,
        suspended
      ] = await Promise.all([
        Organisation.countDocuments({}),
        Organisation.countDocuments({ status: 'pending' }),
        Organisation.countDocuments({ status: 'active' }),
        Organisation.countDocuments({ status: 'rejected' }),
        Organisation.countDocuments({ status: 'suspended' })
      ]);

      return res.status(200).json({
        success: true,
        data: {
          total,
          pending,
          active,
          rejected,
          suspended
        }
      });
    } catch (error) {
      next(error);
    }
  }
);

// ==========================================
// 2. PUBLIC ORGANISATION APPLICATION
// POST /api/organisations/apply
// ==========================================

router.post('/apply', async (req, res, next) => {
  try {
    const data = applicationSchema.parse(req.body);

    const adminEmail = data.requestedAdminEmail.toLowerCase();
    const contactEmail = data.contactEmail.toLowerCase();

    const existingUser = await User.findOne({
      email: adminEmail
    }).lean();

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'Requested administrator email is already registered.'
      });
    }

    const existingApplication = await Organisation.findOne({
      $or: [
        { requestedAdminEmail: adminEmail },
        { name: data.name }
      ],
      status: { $in: ['pending', 'active'] }
    }).lean();

    if (existingApplication) {
      return res.status(409).json({
        success: false,
        message:
          'A pending or active application already exists for this organisation or administrator email.'
      });
    }

    const organisation = await Organisation.create({
      name: data.name,
      slug: createSlug(data.name),
      contactName: data.contactName,
      contactEmail,
      contactPhone: data.contactPhone,
      requestedAdminName: data.requestedAdminName,
      requestedAdminEmail: adminEmail,
      status: 'pending'
    });

    await writeAudit({
      organizationId: String(organisation._id),
      action: 'organisation.application.submit',
      resourceType: 'organisation',
      resourceId: String(organisation._id),
      result: 'success',
      approvalStatus: 'pending'
    });

    return res.status(201).json({
      success: true,
      message:
        'Organisation application submitted successfully. Await System Admin review.',
      data: {
        applicationId: String(organisation._id),
        name: organisation.name,
        status: organisation.status
      }
    });
  } catch (error) {
    next(error);
  }
});

// ==========================================
// 3. LIST ORGANISATION APPLICATIONS
// GET /api/organisations
// SYSTEM ADMIN ONLY
// ==========================================

router.get(
  '/',
  authenticate,
  authorize('system_admin'),
  async (req, res, next) => {
    try {
      const statusSchema = z.enum([
        'pending',
        'active',
        'rejected',
        'suspended'
      ]).optional();

      const status = statusSchema.parse(req.query.status);

      const filter = status ? { status } : {};

      const organisations = await Organisation.find(filter)
        .sort({ createdAt: -1 })
        .limit(200)
        .populate('reviewedBy', 'name email')
        .lean();

      return res.status(200).json({
        success: true,
        data: organisations
      });
    } catch (error) {
      next(error);
    }
  }
);

// ==========================================
// 4. APPROVE OR REJECT APPLICATION
// PATCH /api/organisations/:id/review
// SYSTEM ADMIN ONLY
// ==========================================

router.patch(
  '/:id/review',
  authenticate,
  authorize('system_admin'),
  async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid organisation ID.'
        });
      }

      const data = reviewSchema.parse(req.body);

      const organisation = await Organisation.findById(req.params.id);

      if (!organisation) {
        return res.status(404).json({
          success: false,
          message: 'Organisation application not found.'
        });
      }

      if (organisation.status !== 'pending') {
        return res.status(409).json({
          success: false,
          message: 'This application has already been reviewed.'
        });
      }

      // REJECT APPLICATION

      if (data.action === 'reject') {
        organisation.status = 'rejected';

        organisation.rejectionReason =
          data.rejectionReason ||
          'Application rejected by System Admin.';

        organisation.reviewedBy =
          new mongoose.Types.ObjectId(req.user!.id);

        organisation.reviewedAt = new Date();

        await organisation.save();

        await writeAudit({
          actorId: req.user!.id,
          actorRole: req.user!.role,
          action: 'organisation.application.reject',
          resourceType: 'organisation',
          resourceId: String(organisation._id),
          result: 'success',
          approvalStatus: 'rejected'
        });

        return res.status(200).json({
          success: true,
          message: 'Organisation application rejected.'
        });
      }

      // APPROVE APPLICATION

      if (
        !organisation.requestedAdminEmail ||
        !organisation.requestedAdminName
      ) {
        return res.status(400).json({
          success: false,
          message: 'Requested administrator details are incomplete.'
        });
      }

      const adminEmail =
        organisation.requestedAdminEmail.toLowerCase();

      const existingUser = await User.findOne({
        email: adminEmail
      }).lean();

      if (existingUser) {
        return res.status(409).json({
          success: false,
          message: 'Administrator email is already registered.'
        });
      }

      const rawToken = generateInvitationToken();
      const tokenHash = hashToken(rawToken);

      const expiresAt = new Date(
        Date.now() + INVITATION_HOURS * 60 * 60 * 1000
      );

      const temporaryPassword = crypto.randomBytes(48).toString('hex');

      const temporaryPasswordHash = await bcrypt.hash(
        temporaryPassword,
        12
      );

      const session = await mongoose.startSession();

      let createdUserId = '';

      try {
        await session.withTransaction(async () => {
          const currentOrganisation = await Organisation.findOne({
            _id: organisation._id,
            status: 'pending'
          }).session(session);

          if (!currentOrganisation) {
            throw new Error('Application is no longer pending.');
          }

          const user = new User({
            name: organisation.requestedAdminName,
            email: adminEmail,
            passwordHash: temporaryPasswordHash,
            role: 'organization_admin',
            organizationId: organisation._id,
            status: 'disabled',
            invitationTokenHash: tokenHash,
            invitationExpiresAt: expiresAt
          });

          await user.save({ session });

          currentOrganisation.status = 'active';

          currentOrganisation.reviewedBy =
            new mongoose.Types.ObjectId(req.user!.id);

          currentOrganisation.reviewedAt = new Date();

          await currentOrganisation.save({ session });

          await writeAudit({
            actorId: req.user!.id,
            actorRole: req.user!.role,
            organizationId: String(organisation._id),
            action: 'organisation.application.approve',
            resourceType: 'organisation',
            resourceId: String(organisation._id),
            result: 'success',
            approvalStatus: 'approved'
          }, session);

          createdUserId = String(user._id);
        });
      } finally {
        await session.endSession();
      }

      // SEND INVITATION EMAIL

      let invitationSent = true;

      try {
        await sendInvitation(
          adminEmail,
          organisation.requestedAdminName,
          organisation.name,
          rawToken
        );
      } catch (emailError) {
        invitationSent = false;

        console.error(
          'Organisation invitation email failed:',
          emailError
        );
      }

      return res.status(invitationSent ? 200 : 202).json({
        success: true,
        invitationSent,
        message: invitationSent
          ? 'Organisation approved and administrator invitation sent.'
          : 'Organisation approved, but invitation delivery failed. Use resend-invitation.',
        data: {
          organisationId: String(organisation._id),
          administratorId: createdUserId,
          invitationEmail: adminEmail
        }
      });
    } catch (error) {
      next(error);
    }
  }
);

// ==========================================
// 5. RESEND ADMIN INVITATION
// POST /api/organisations/:id/resend-invitation
// SYSTEM ADMIN ONLY
// ==========================================

router.post(
  '/:id/resend-invitation',
  authenticate,
  authorize('system_admin'),
  async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid organisation ID.'
        });
      }

      const organisation = await Organisation.findOne({
        _id: req.params.id,
        status: 'active'
      });

      if (!organisation?.requestedAdminEmail) {
        return res.status(404).json({
          success: false,
          message:
            'Active organisation or administrator email not found.'
        });
      }

      const user = await User.findOne({
        organizationId: organisation._id,
        role: 'organization_admin',
        email: organisation.requestedAdminEmail,
        status: 'disabled',
        invitationAcceptedAt: { $exists: false }
      });

      if (!user) {
        return res.status(409).json({
          success: false,
          message:
            'No pending administrator invitation is available.'
        });
      }

      const rawToken = generateInvitationToken();

      user.invitationTokenHash = hashToken(rawToken);

      user.invitationExpiresAt = new Date(
        Date.now() + INVITATION_HOURS * 60 * 60 * 1000
      );

      await user.save();

      try {
        await sendInvitation(
          user.email,
          user.name,
          organisation.name,
          rawToken
        );
      } catch (emailError) {
        console.error(
          'Invitation resend email failed:',
          emailError
        );

        return res.status(502).json({
          success: false,
          message:
            'Invitation token was renewed but email delivery failed. Retry sending a new invitation.'
        });
      }

      await writeAudit({
        actorId: req.user!.id,
        actorRole: req.user!.role,
        organizationId: String(organisation._id),
        action: 'organisation.invitation.resend',
        resourceType: 'user',
        resourceId: String(user._id),
        result: 'success'
      });

      return res.status(200).json({
        success: true,
        message: 'Administrator invitation resent successfully.'
      });
    } catch (error) {
      next(error);
    }
  }
);

// ==========================================
// 6. ACCEPT INVITATION AND ACTIVATE ACCOUNT
// POST /api/organisations/accept-invitation
// PUBLIC
// ==========================================

router.post('/accept-invitation', async (req, res, next) => {
  try {
    const data = acceptInvitationSchema.parse(req.body);

    const tokenHash = hashToken(data.token);

    const invitedUser = await User.findOne({
      invitationTokenHash: tokenHash,
      invitationExpiresAt: { $gt: new Date() },
      status: 'disabled',
      invitationAcceptedAt: { $exists: false }
    }).select('+invitationTokenHash');

    if (!invitedUser) {
      return res.status(400).json({
        success: false,
        message:
          'Invitation is invalid, expired, or already used.'
      });
    }

    const organisation = await Organisation.findOne({
      _id: invitedUser.organizationId,
      status: 'active'
    });

    if (!organisation) {
      return res.status(403).json({
        success: false,
        message: 'This organisation is not currently active.'
      });
    }

    const passwordHash = await bcrypt.hash(data.password, 12);

    const activatedUser = await User.findOneAndUpdate(
      {
        _id: invitedUser._id,
        invitationTokenHash: tokenHash,
        invitationExpiresAt: { $gt: new Date() },
        status: 'disabled',
        invitationAcceptedAt: { $exists: false }
      },
      {
        $set: {
          passwordHash,
          status: 'active',
          invitationAcceptedAt: new Date()
        },
        $unset: {
          invitationTokenHash: 1,
          invitationExpiresAt: 1
        }
      },
      { new: true }
    );

    if (!activatedUser) {
      return res.status(409).json({
        success: false,
        message:
          'Invitation has already been used or is no longer valid.'
      });
    }

    await writeAudit({
      organizationId: String(organisation._id),
      actorId: String(activatedUser._id),
      actorRole: 'organization_admin',
      action: 'organisation.invitation.accept',
      resourceType: 'user',
      resourceId: String(activatedUser._id),
      result: 'success'
    });

    return res.status(200).json({
      success: true,
      message:
        'Your account has been activated. You can now log in.',
      data: {
        email: activatedUser.email
      }
    });
  } catch (error) {
    next(error);
  }
});

export default router;