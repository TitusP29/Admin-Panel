import { Router, Request, Response } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import {
  AuditLogModel,
  BackupModel,
  CompanyModel,
  DeploymentModel,
} from '../models/index.ts';
import {
  encryptSecret,
  generateConnectorToken,
  maskSecret,
} from '../utils/crypto.ts';
import { isSafeExternalUrl, isSafeHrefOrPath } from '../middleware/security.ts';
import {
  canAccessCompany,
  requireAuth,
  requireDatabase,
  requirePermission,
} from '../middleware/auth.ts';

export const companiesRouter = Router();

companiesRouter.use(requireDatabase, requireAuth);

const safeUrlSchema = z.string().max(500).refine(isSafeHrefOrPath, {
  message: 'URL must use https://, http://, or a relative path starting with /.',
});

const sectionSchema = z.object({
  id: z.string().min(1).max(80),
  type: z.enum(['hero', 'services', 'story', 'testimonials', 'gallery', 'contact', 'newsletter']),
  title: z.string().min(1).max(160),
  body: z.string().max(2000).default(''),
  visible: z.boolean().default(true),
  items: z.array(z.string().max(200)).max(50).optional(),
});

const menuSchema = z.object({
  id: z.string().min(1).max(80),
  label: z.string().min(1).max(80),
  url: safeUrlSchema,
  location: z.enum(['header', 'footer']),
  openInNewTab: z.boolean().default(false),
});

const contentSchema = z.object({
  heroHeadline: z.string().min(1).max(180),
  heroSubheadline: z.string().max(600).default(''),
  heroCtaLabel: z.string().max(60).default('Get in touch'),
  heroCtaUrl: safeUrlSchema.default('/contact'),
  heroImage: z.string().max(600).default(''),
  contactPhone: z.string().max(60).default(''),
  contactEmail: z.string().email().max(180).or(z.literal('')).default(''),
  contactAddress: z.string().max(240).default(''),
  openingHours: z.string().max(120).default(''),
  accentColor: z.string().max(20).default('#1D4ED8'),
  brandTagline: z.string().max(140).default(''),
});

const seoSchema = z.object({
  title: z.string().max(120).default(''),
  description: z.string().max(320).default(''),
  canonicalUrl: z.string().max(400).default(''),
  ogTitle: z.string().max(120).default(''),
  ogImage: z.string().max(600).default(''),
  indexable: z.boolean().default(true),
  includeInSitemap: z.boolean().default(true),
});

const createCompanySchema = z.object({
  name: z.string().trim().min(2).max(120),
  industry: z.string().trim().min(2).max(80),
  domain: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9.-]+\.[a-z]{2,}$/, 'Enter a valid domain name.'),
  technology: z.string().trim().max(100).default('Custom Web App'),
  hostingRegion: z.string().trim().max(80).default('Johannesburg (af-south-1)'),
  publishPolicy: z.enum(['approval_required', 'auto_publish', 'hybrid']).default('hybrid'),
  connectorType: z.enum(['wordpress_rest', 'webcontrol_sdk', 'headless_cms', 'git_webhook']),
  endpointUrl: z.string().trim().max(400).refine(isSafeExternalUrl, {
    message: 'Connector endpoint must be a valid public http/https URL.',
  }),
  heroImage: z.string().max(600).optional(),
});

const siteUpdateSchema = z.object({
  content: contentSchema,
  sections: z.array(sectionSchema).max(50),
  menus: z.array(menuSchema).max(60),
  seo: seoSchema,
  summary: z.string().max(400).default('Updated website content.'),
  submitForApproval: z.boolean().optional(),
});

// List only companies the authenticated user is allowed to access
companiesRouter.get('/', async (req: Request, res: Response) => {
  const user = req.authUser!;
  const query =
    user.role === 'super_admin' || user.companyScopeAll
      ? {}
      : { _id: { $in: user.companyIds.filter((id) => mongoose.isValidObjectId(id)) } };

  const companies = await CompanyModel.find(query)
    .sort({ createdAt: -1 })
    .limit(200)
    .lean();

  res.json({ companies });
});

companiesRouter.get('/:id', async (req: Request, res: Response) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    res.status(400).json({ error: 'Invalid company ID.' });
    return;
  }
  if (!canAccessCompany(req.authUser!, id)) {
    res.status(403).json({ error: 'Access denied for this company.' });
    return;
  }
  const company = await CompanyModel.findById(id).lean();
  if (!company) {
    res.status(404).json({ error: 'Company not found.' });
    return;
  }
  res.json({ company });
});

companiesRouter.post(
  '/',
  requirePermission('deploy_code'),
  async (req: Request, res: Response) => {
    const parsed = createCompanySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Validation failed.',
        details: parsed.error.issues.map((i) => i.message),
      });
      return;
    }

    const data = parsed.data;
    const exists = await CompanyModel.exists({ domain: data.domain });
    if (exists) {
      res.status(409).json({ error: 'A company with that domain is already registered.' });
      return;
    }

    const rawToken = generateConnectorToken();
    const company = await CompanyModel.create({
      name: data.name,
      industry: data.industry,
      domain: data.domain,
      technology: data.technology,
      hostingRegion: data.hostingRegion,
      publishPolicy: data.publishPolicy,
      connector: {
        type: data.connectorType,
        endpointUrl: data.endpointUrl,
        encryptedToken: encryptSecret(rawToken),
        maskedToken: maskSecret(rawToken),
        webhookActive: false,
        version: '2.4.0',
        verified: false,
      },
      content: {
        heroHeadline: `Welcome to ${data.name}`,
        heroSubheadline: `Managed centrally via WebControl.`,
        heroCtaLabel: 'Contact us',
        heroCtaUrl: '/contact',
        heroImage: data.heroImage || '',
        contactEmail: `hello@${data.domain}`,
        brandTagline: data.industry,
      },
      seo: {
        title: `${data.name} — Official Website`,
        description: `Official digital presence for ${data.name}.`,
        canonicalUrl: `https://${data.domain}/`,
        ogTitle: data.name,
        indexable: true,
        includeInSitemap: true,
      },
    });

    await AuditLogModel.create({
      actorId: req.authUser!.id,
      actorName: req.authUser!.name,
      actorRole: req.authUser!.role,
      companyId: company._id,
      companyName: company.name,
      category: 'connector',
      action: 'Registered company & connector',
      summary: `Connected ${company.domain} (${data.connectorType}).`,
    });

    const safeCompany = await CompanyModel.findById(company._id).lean();
    res.status(201).json({ company: safeCompany });
  }
);

// Publish live or submit for approval depending on RBAC & tenant policy
companiesRouter.put(
  '/:id/site',
  requirePermission('edit_content'),
  async (req: Request, res: Response) => {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      res.status(400).json({ error: 'Invalid company ID.' });
      return;
    }
    if (!canAccessCompany(req.authUser!, id)) {
      res.status(403).json({ error: 'Access denied for this company.' });
      return;
    }

    const parsed = siteUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid site payload.',
        details: parsed.error.issues.map((i) => i.message),
      });
      return;
    }

    const company = await CompanyModel.findById(id);
    if (!company) {
      res.status(404).json({ error: 'Company not found.' });
      return;
    }

    const { content, sections, menus, seo, summary, submitForApproval } = parsed.data;
    const canPublishLive =
      (req.authUser!.role === 'super_admin' || req.authUser!.permissions.publish_live) &&
      company.publishPolicy !== 'approval_required' &&
      !submitForApproval;

    if (!canPublishLive) {
      company.pendingChange = {
        submittedBy: req.authUser!.name,
        submittedAt: new Date(),
        summary,
        draft: { content, sections, menus, seo },
      };
      await company.save();

      await AuditLogModel.create({
        actorId: req.authUser!.id,
        actorName: req.authUser!.name,
        actorRole: req.authUser!.role,
        companyId: company._id,
        companyName: company.name,
        category: 'content',
        action: 'Submitted draft for approval',
        summary,
      });

      res.json({ status: 'pending_approval', company });
      return;
    }

    // Automatic pre-publish backup snapshot before mutating live site state
    await BackupModel.create({
      companyId: company._id,
      label: `v${company.version} Pre-publish snapshot`,
      triggerType: 'pre_publish',
      createdBy: req.authUser!.name,
      sizeKb: Math.max(12, Math.round(JSON.stringify(company.content).length / 1024) + 12),
      state: {
        content: company.content,
        sections: company.sections,
        menus: company.menus,
        seo: company.seo,
      },
    });

    company.content = content;
    company.sections = sections;
    company.menus = menus;
    company.seo = seo;
    company.version += 1;
    company.lastPublishedAt = new Date();
    company.pendingChange = undefined;
    await company.save();

    await DeploymentModel.create({
      companyId: company._id,
      commitRef: `live@v${company.version}`,
      message: summary,
      environment: 'production',
      status: 'succeeded',
      triggeredBy: req.authUser!.name,
      durationSec: 12,
    });

    await AuditLogModel.create({
      actorId: req.authUser!.id,
      actorName: req.authUser!.name,
      actorRole: req.authUser!.role,
      companyId: company._id,
      companyName: company.name,
      category: 'deployment',
      action: 'Published live update',
      summary: `${summary} (v${company.version})`,
    });

    res.json({ status: 'published', company });
  }
);

// Rotate encrypted connector secret (never returns plaintext secret after initial creation)
companiesRouter.post(
  '/:id/connector/rotate',
  requirePermission('deploy_code'),
  async (req: Request, res: Response) => {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id) || !canAccessCompany(req.authUser!, id)) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }

    const company = await CompanyModel.findById(id);
    if (!company) {
      res.status(404).json({ error: 'Company not found.' });
      return;
    }

    const newRaw = generateConnectorToken();
    company.connector.encryptedToken = encryptSecret(newRaw);
    company.connector.maskedToken = maskSecret(newRaw);
    await company.save();

    await AuditLogModel.create({
      actorId: req.authUser!.id,
      actorName: req.authUser!.name,
      actorRole: req.authUser!.role,
      companyId: company._id,
      companyName: company.name,
      category: 'security',
      action: 'Rotated connector token',
      summary: `Issued new encrypted credential (${company.connector.maskedToken}).`,
    });

    res.json({ maskedToken: company.connector.maskedToken });
  }
);

// Backups list, create, and atomic restore
companiesRouter.get('/:id/backups', async (req: Request, res: Response) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id) || !canAccessCompany(req.authUser!, id)) {
    res.status(403).json({ error: 'Access denied.' });
    return;
  }
  const backups = await BackupModel.find({ companyId: id })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();
  res.json({ backups });
});

companiesRouter.post(
  '/:id/backups',
  requirePermission('manage_backups'),
  async (req: Request, res: Response) => {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id) || !canAccessCompany(req.authUser!, id)) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }
    const company = await CompanyModel.findById(id);
    if (!company) {
      res.status(404).json({ error: 'Company not found.' });
      return;
    }

    const label =
      typeof req.body?.label === 'string' && req.body.label.trim()
        ? req.body.label.trim().slice(0, 160)
        : `Manual snapshot v${company.version}`;

    const backup = await BackupModel.create({
      companyId: company._id,
      label,
      triggerType: 'manual',
      createdBy: req.authUser!.name,
      sizeKb: Math.max(12, Math.round(JSON.stringify(company.content).length / 1024) + 12),
      state: {
        content: company.content,
        sections: company.sections,
        menus: company.menus,
        seo: company.seo,
      },
    });

    await AuditLogModel.create({
      actorId: req.authUser!.id,
      actorName: req.authUser!.name,
      actorRole: req.authUser!.role,
      companyId: company._id,
      companyName: company.name,
      category: 'backup',
      action: 'Created manual backup',
      summary: `Saved snapshot "${label}".`,
    });

    res.status(201).json({ backup });
  }
);

companiesRouter.post(
  '/:id/backups/:backupId/restore',
  requirePermission('manage_backups'),
  async (req: Request, res: Response) => {
    const { id, backupId } = req.params;
    if (
      !mongoose.isValidObjectId(id) ||
      !mongoose.isValidObjectId(backupId) ||
      !canAccessCompany(req.authUser!, id)
    ) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }

    const [company, backup] = await Promise.all([
      CompanyModel.findById(id),
      BackupModel.findOne({ _id: backupId, companyId: id }),
    ]);

    if (!company || !backup) {
      res.status(404).json({ error: 'Company or backup snapshot not found.' });
      return;
    }

    await BackupModel.create({
      companyId: company._id,
      label: `Pre-restore safety copy (v${company.version})`,
      triggerType: 'pre_restore',
      createdBy: req.authUser!.name,
      sizeKb: 16,
      state: {
        content: company.content,
        sections: company.sections,
        menus: company.menus,
        seo: company.seo,
      },
    });

    company.content = backup.state.content;
    company.sections = backup.state.sections;
    company.menus = backup.state.menus;
    company.seo = backup.state.seo;
    company.version += 1;
    company.lastPublishedAt = new Date();
    await company.save();

    await AuditLogModel.create({
      actorId: req.authUser!.id,
      actorName: req.authUser!.name,
      actorRole: req.authUser!.role,
      companyId: company._id,
      companyName: company.name,
      category: 'backup',
      action: 'Restored backup snapshot',
      summary: `Reverted ${company.domain} to "${backup.label}".`,
    });

    res.json({ company });
  }
);

companiesRouter.delete(
  '/:id',
  requirePermission('deploy_code'),
  async (req: Request, res: Response) => {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id) || !canAccessCompany(req.authUser!, id)) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }

    const deleted = await CompanyModel.findByIdAndDelete(id);
    if (!deleted) {
      res.status(404).json({ error: 'Company not found.' });
      return;
    }

    await Promise.all([
      BackupModel.deleteMany({ companyId: id }),
      DeploymentModel.deleteMany({ companyId: id }),
    ]);

    await AuditLogModel.create({
      actorId: req.authUser!.id,
      actorName: req.authUser!.name,
      actorRole: req.authUser!.role,
      companyId: deleted._id,
      companyName: deleted.name,
      category: 'connector',
      action: 'Removed company tenant',
      summary: `Disconnected ${deleted.domain} and removed dependent snapshots.`,
    });

    res.json({ deleted: true });
  }
);
