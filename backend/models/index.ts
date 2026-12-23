import mongoose, { Schema } from 'mongoose';

export type UserRole = 'super_admin' | 'operations' | 'content_editor' | 'client_viewer';

export type PermissionKey =
  | 'edit_content'
  | 'publish_live'
  | 'manage_seo'
  | 'manage_backups'
  | 'deploy_code'
  | 'manage_users'
  | 'view_security';

const PermissionsSchema = new Schema(
  {
    edit_content: { type: Boolean, default: false },
    publish_live: { type: Boolean, default: false },
    manage_seo: { type: Boolean, default: false },
    manage_backups: { type: Boolean, default: false },
    deploy_code: { type: Boolean, default: false },
    manage_users: { type: Boolean, default: false },
    view_security: { type: Boolean, default: false },
  },
  { _id: false }
);

const UserSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 180 },
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: ['super_admin', 'operations', 'content_editor', 'client_viewer'],
      required: true,
      default: 'content_editor',
    },
    companyScopeAll: { type: Boolean, default: false },
    companyIds: [{ type: Schema.Types.ObjectId, ref: 'Company' }],
    permissions: { type: PermissionsSchema, required: true },
    mfaEnabled: { type: Boolean, default: false },
    lastActiveAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

const SectionSchema = new Schema(
  {
    id: { type: String, required: true },
    type: {
      type: String,
      enum: ['hero', 'services', 'story', 'testimonials', 'gallery', 'contact', 'newsletter'],
      required: true,
    },
    title: { type: String, required: true, maxlength: 160 },
    body: { type: String, default: '', maxlength: 2000 },
    visible: { type: Boolean, default: true },
    items: [{ type: String, maxlength: 200 }],
  },
  { _id: false }
);

const MenuItemSchema = new Schema(
  {
    id: { type: String, required: true },
    label: { type: String, required: true, maxlength: 80 },
    url: { type: String, required: true, maxlength: 500 },
    location: { type: String, enum: ['header', 'footer'], required: true },
    openInNewTab: { type: Boolean, default: false },
  },
  { _id: false }
);

const SiteContentSchema = new Schema(
  {
    heroHeadline: { type: String, required: true, maxlength: 180 },
    heroSubheadline: { type: String, default: '', maxlength: 600 },
    heroCtaLabel: { type: String, default: 'Get in touch', maxlength: 60 },
    heroCtaUrl: { type: String, default: '/contact', maxlength: 300 },
    heroImage: { type: String, default: '', maxlength: 600 },
    contactPhone: { type: String, default: '', maxlength: 60 },
    contactEmail: { type: String, default: '', maxlength: 180 },
    contactAddress: { type: String, default: '', maxlength: 240 },
    openingHours: { type: String, default: '', maxlength: 120 },
    accentColor: { type: String, default: '#1D4ED8', maxlength: 20 },
    brandTagline: { type: String, default: '', maxlength: 140 },
  },
  { _id: false }
);

const SeoSettingsSchema = new Schema(
  {
    title: { type: String, default: '', maxlength: 120 },
    description: { type: String, default: '', maxlength: 320 },
    canonicalUrl: { type: String, default: '', maxlength: 400 },
    ogTitle: { type: String, default: '', maxlength: 120 },
    ogImage: { type: String, default: '', maxlength: 600 },
    indexable: { type: Boolean, default: true },
    includeInSitemap: { type: Boolean, default: true },
  },
  { _id: false }
);

const CompanySchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    industry: { type: String, required: true, trim: true, maxlength: 80 },
    domain: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 180 },
    technology: { type: String, default: 'Custom Web App', maxlength: 100 },
    hostingRegion: { type: String, default: 'Johannesburg (af-south-1)', maxlength: 80 },
    status: { type: String, enum: ['online', 'degraded', 'offline', 'deactivated'], default: 'online' },
    billingStatus: { type: String, enum: ['active', 'overdue', 'suspended'], default: 'active' },
    monthlyFeeZar: { type: Number, default: 2500 },
    deactivatedReason: { type: String, default: '', maxlength: 300 },
    deactivatedAt: { type: Date, default: null },
    publishPolicy: {
      type: String,
      enum: ['approval_required', 'auto_publish', 'hybrid'],
      default: 'hybrid',
    },
    version: { type: Number, default: 1 },
    lastPublishedAt: { type: Date, default: Date.now },
    connector: {
      type: {
        type: String,
        enum: ['wordpress_rest', 'webcontrol_sdk', 'headless_cms', 'git_webhook'],
        required: true,
      },
      endpointUrl: { type: String, required: true, maxlength: 400 },
      // Encrypted at rest using AES-256-GCM; hidden from default queries
      encryptedToken: { type: String, required: true, select: false },
      maskedToken: { type: String, required: true },
      webhookActive: { type: Boolean, default: false },
      netlifySiteId: { type: String, default: '', maxlength: 120 },
      version: { type: String, default: '2.4.0' },
      verified: { type: Boolean, default: false },
      lastVerifiedAt: { type: Date, default: null },
    },
    metrics: {
      uptimePercent: { type: Number, default: 100 },
      responseTimeMs: { type: Number, default: 0 },
      httpStatus: { type: Number, default: 200 },
      lcpSec: { type: Number, default: 0 },
      cls: { type: Number, default: 0 },
      inpMs: { type: Number, default: 0 },
      ttfbMs: { type: Number, default: 0 },
      sslDaysRemaining: { type: Number, default: 90 },
      lastCheckedAt: { type: Date, default: Date.now },
    },
    content: { type: SiteContentSchema, required: true },
    sections: { type: [SectionSchema], default: [] },
    menus: { type: [MenuItemSchema], default: [] },
    seo: { type: SeoSettingsSchema, default: () => ({}) },
    pendingChange: {
      submittedBy: { type: String },
      submittedAt: { type: Date },
      summary: { type: String, maxlength: 400 },
      draft: { type: Schema.Types.Mixed },
    },
  },
  { timestamps: true }
);

const TicketEmailSchema = new Schema(
  {
    id: { type: String, required: true },
    direction: { type: String, enum: ['outbound', 'inbound'], required: true },
    from: { type: String, required: true, maxlength: 180 },
    to: { type: String, required: true, maxlength: 180 },
    subject: { type: String, required: true, maxlength: 200 },
    body: { type: String, required: true, maxlength: 4000 },
    sentAt: { type: Date, default: Date.now },
    deliveryStatus: {
      type: String,
      enum: ['sent', 'logged_smtp_unset', 'received', 'failed'],
      default: 'logged_smtp_unset',
    },
    messageId: { type: String, default: '' },
  },
  { _id: false }
);

const TicketSchema = new Schema(
  {
    ticketNumber: { type: String, required: true, unique: true, maxlength: 30 },
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    companyName: { type: String, required: true, maxlength: 140 },
    companyDomain: { type: String, required: true, maxlength: 180 },
    reporterName: { type: String, required: true, maxlength: 120 },
    reporterEmail: { type: String, required: true, maxlength: 180 },
    subject: { type: String, required: true, maxlength: 200 },
    description: { type: String, required: true, maxlength: 4000 },
    category: {
      type: String,
      enum: ['downtime', 'billing', 'content', 'security', 'performance', 'other'],
      default: 'downtime',
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'high',
    },
    status: {
      type: String,
      enum: ['open', 'in_progress', 'waiting_client', 'resolved', 'closed'],
      default: 'open',
    },
    assignedTo: { type: String, default: 'Nadia Patel', maxlength: 120 },
    emails: { type: [TicketEmailSchema], default: [] },
  },
  { timestamps: true }
);

const BackupSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    label: { type: String, required: true, maxlength: 160 },
    triggerType: {
      type: String,
      enum: ['manual', 'pre_publish', 'scheduled', 'pre_restore'],
      default: 'manual',
    },
    createdBy: { type: String, required: true, maxlength: 120 },
    sizeKb: { type: Number, default: 0 },
    state: {
      content: { type: SiteContentSchema, required: true },
      sections: { type: [SectionSchema], default: [] },
      menus: { type: [MenuItemSchema], default: [] },
      seo: { type: SeoSettingsSchema, default: () => ({}) },
    },
  },
  { timestamps: true }
);

const DeploymentSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    commitRef: { type: String, required: true, maxlength: 80 },
    message: { type: String, required: true, maxlength: 300 },
    environment: { type: String, enum: ['production', 'preview'], default: 'production' },
    status: { type: String, enum: ['succeeded', 'failed', 'running'], default: 'succeeded' },
    triggeredBy: { type: String, required: true, maxlength: 120 },
    durationSec: { type: Number, default: 0 },
  },
  { timestamps: true }
);

const SecurityAlertSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    severity: { type: String, enum: ['critical', 'high', 'medium', 'low'], required: true },
    category: { type: String, enum: ['ssl', 'uptime', 'auth', 'headers', 'connector'], required: true },
    title: { type: String, required: true, maxlength: 180 },
    description: { type: String, default: '', maxlength: 1000 },
    state: { type: String, enum: ['open', 'acknowledged', 'resolved'], default: 'open' },
    detectedAt: { type: Date, default: Date.now },
    resolvedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// Append-only audit log schema
const AuditLogSchema = new Schema(
  {
    actorId: { type: Schema.Types.ObjectId, ref: 'User' },
    actorName: { type: String, required: true, maxlength: 120 },
    actorRole: {
      type: String,
      enum: ['super_admin', 'operations', 'content_editor', 'client_viewer', 'system'],
      required: true,
    },
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', index: true },
    companyName: { type: String, required: true, maxlength: 140 },
    category: {
      type: String,
      enum: ['content', 'seo', 'menu', 'deployment', 'backup', 'security', 'connector', 'access', 'billing', 'ticket'],
      required: true,
    },
    action: { type: String, required: true, maxlength: 160 },
    summary: { type: String, default: '', maxlength: 600 },
    timestamp: { type: Date, default: Date.now, immutable: true },
  },
  { timestamps: false, versionKey: false }
);

AuditLogSchema.index({ timestamp: -1 });

export const UserModel = mongoose.models.User || mongoose.model('User', UserSchema);
export const CompanyModel = mongoose.models.Company || mongoose.model('Company', CompanySchema);
export const TicketModel = mongoose.models.Ticket || mongoose.model('Ticket', TicketSchema);
export const BackupModel = mongoose.models.Backup || mongoose.model('Backup', BackupSchema);
export const DeploymentModel = mongoose.models.Deployment || mongoose.model('Deployment', DeploymentSchema);
export const SecurityAlertModel = mongoose.models.SecurityAlert || mongoose.model('SecurityAlert', SecurityAlertSchema);
export const AuditLogModel = mongoose.models.AuditLog || mongoose.model('AuditLog', AuditLogSchema);
