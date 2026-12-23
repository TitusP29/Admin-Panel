export type SiteStatus = 'online' | 'degraded' | 'offline' | 'deactivated';

export type BillingStatus = 'active' | 'overdue' | 'suspended';

export type ConnectorType =
  | 'wordpress_rest'
  | 'webcontrol_sdk'
  | 'headless_cms'
  | 'git_webhook';

export type PublishPolicy = 'approval_required' | 'auto_publish' | 'hybrid';

export type UserRole =
  | 'super_admin'
  | 'operations'
  | 'content_editor'
  | 'client_viewer';

export type PermissionKey =
  | 'edit_content'
  | 'publish_live'
  | 'manage_seo'
  | 'manage_backups'
  | 'deploy_code'
  | 'manage_users'
  | 'view_security';

export interface SiteSection {
  id: string;
  type: 'hero' | 'services' | 'story' | 'testimonials' | 'gallery' | 'contact' | 'newsletter';
  title: string;
  body: string;
  visible: boolean;
  items?: string[];
}

export interface MenuItem {
  id: string;
  label: string;
  url: string;
  location: 'header' | 'footer';
  openInNewTab: boolean;
}

export interface SeoSettings {
  title: string;
  description: string;
  canonicalUrl: string;
  ogTitle: string;
  ogImage: string;
  indexable: boolean;
  includeInSitemap: boolean;
}

export interface SiteContent {
  heroHeadline: string;
  heroSubheadline: string;
  heroCtaLabel: string;
  heroCtaUrl: string;
  heroImage: string;
  contactPhone: string;
  contactEmail: string;
  contactAddress: string;
  openingHours: string;
  accentColor: string;
  brandTagline: string;
}

export interface MonitoringMetrics {
  uptimePercent: number;
  responseTimeMs: number;
  httpStatus: number;
  lcpSec: number;
  cls: number;
  inpMs: number;
  ttfbMs: number;
  sslDaysRemaining: number;
  lastCheckedAt: string;
  latencyHistory: { label: string; ms: number }[];
}

export interface ConnectorConfig {
  type: ConnectorType;
  endpointUrl: string;
  maskedToken: string;
  webhookActive: boolean;
  netlifySiteId?: string;
  version: string;
  lastVerifiedAt: string;
  verified: boolean;
}

export type WebhookEventType =
  | 'connector.ping'
  | 'site.published'
  | 'site.deployed'
  | 'site.deactivated'
  | 'site.reactivated';

export interface WebhookDeliveryRecord {
  deliveryId: string;
  companyId: string;
  domain: string;
  event: WebhookEventType;
  endpointUrl: string;
  status: 'delivered' | 'failed' | 'blocked_ssrf' | 'timeout';
  httpStatus: number | null;
  latencyMs: number;
  timestamp: string;
  signaturePreview: string;
  responsePreview?: string;
  error?: string;
}

export interface BackupSnapshot {
  id: string;
  companyId: string;
  label: string;
  triggerType: 'manual' | 'pre_publish' | 'scheduled' | 'pre_restore';
  createdBy: string;
  createdAt: string;
  sizeKb: number;
  state: {
    content: SiteContent;
    sections: SiteSection[];
    menus: MenuItem[];
    seo: SeoSettings;
  };
}

export interface DeploymentRecord {
  id: string;
  companyId: string;
  commitRef: string;
  message: string;
  environment: 'production' | 'preview';
  status: 'succeeded' | 'failed' | 'running';
  triggeredBy: string;
  durationSec: number;
  createdAt: string;
}

export interface PendingChange {
  id: string;
  submittedBy: string;
  submittedAt: string;
  summary: string;
  draft: {
    content: SiteContent;
    sections: SiteSection[];
    menus: MenuItem[];
    seo: SeoSettings;
  };
}

export interface Company {
  id: string;
  name: string;
  industry: string;
  domain: string;
  technology: string;
  hostingRegion: string;
  status: SiteStatus;
  billingStatus: BillingStatus;
  monthlyFeeZar: number;
  deactivatedReason?: string;
  deactivatedAt?: string;
  publishPolicy: PublishPolicy;
  lastPublishedAt: string;
  version: number;
  connector: ConnectorConfig;
  metrics: MonitoringMetrics;
  content: SiteContent;
  sections: SiteSection[];
  menus: MenuItem[];
  seo: SeoSettings;
  pendingChange?: PendingChange;
}

export type TicketStatus = 'open' | 'in_progress' | 'waiting_client' | 'resolved' | 'closed';
export type TicketPriority = 'low' | 'medium' | 'high' | 'critical';
export type TicketCategory = 'downtime' | 'billing' | 'content' | 'security' | 'performance' | 'other';

export interface TicketEmail {
  id: string;
  direction: 'outbound' | 'inbound';
  from: string;
  to: string;
  subject: string;
  body: string;
  sentAt: string;
  deliveryStatus: 'sent' | 'logged_smtp_unset' | 'received' | 'failed';
  provider?: 'gmail' | 'smtp' | 'local';
  messageId?: string;
  senderName?: string;
}

export interface SupportTicket {
  id: string;
  ticketNumber: string;
  companyId: string;
  companyName: string;
  companyDomain: string;
  reporterName: string;
  reporterEmail: string;
  subject: string;
  description: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  assignedTo: string;
  createdAt: string;
  updatedAt: string;
  emails: TicketEmail[];
}

export interface SecurityAlert {
  id: string;
  companyId: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  category: 'ssl' | 'uptime' | 'auth' | 'headers' | 'connector';
  title: string;
  description: string;
  state: 'open' | 'acknowledged' | 'resolved';
  detectedAt: string;
}

export interface PlatformUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatarUrl?: string;
  companyScope: 'all' | string[];
  permissions: Record<PermissionKey, boolean>;
  lastActiveAt: string;
  mfaEnabled: boolean;
}

export type AuditCategory =
  | 'content'
  | 'seo'
  | 'menu'
  | 'deployment'
  | 'backup'
  | 'security'
  | 'connector'
  | 'access'
  | 'billing'
  | 'ticket';

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: UserRole;
  companyId?: string;
  companyName: string;
  category: AuditCategory;
  action: string;
  summary: string;
}

export interface AppNotification {
  id: string;
  severity: 'critical' | 'warning' | 'info';
  title: string;
  body: string;
  companyId?: string;
  createdAt: string;
  read: boolean;
}

export interface AlertRules {
  downtimeAlertEnabled: boolean;
  sslExpiryThresholdDays: number;
  latencyThresholdMs: number;
  notifyOnPendingApproval: boolean;
}

export interface ProjectRequirements {
  companyScale: 'unlimited' | 'single';
  websiteTypes: string[];
  managedFeatures: string[];
  monitoringScope: string[];
  accessModel: 'super_admin_only' | 'admin_and_employees' | 'admin_employees_clients';
  publishWorkflow: 'approval' | 'automatic' | 'hybrid';
  techPreferences: string;
}

export type DocKey = 'prd' | 'srs' | 'sad' | 'roadmap' | 'security';

export interface SpecDocument {
  key: DocKey;
  filename: string;
  title: string;
  subtitle: string;
  content: string;
  updatedAt: string;
}

export type ViewId =
  | 'overview'
  | 'companies'
  | 'workspace'
  | 'tickets'
  | 'monitoring'
  | 'users'
  | 'activity'
  | 'docs';

export interface WebControlState {
  companies: Company[];
  tickets: SupportTicket[];
  alerts: SecurityAlert[];
  backups: BackupSnapshot[];
  deployments: DeploymentRecord[];
  webhookDeliveries: WebhookDeliveryRecord[];
  users: PlatformUser[];
  auditLogs: AuditLogEntry[];
  notifications: AppNotification[];
  alertRules: AlertRules;
  activeUserId: string;
  requirements: ProjectRequirements;
  docs: Record<DocKey, SpecDocument>;
}
