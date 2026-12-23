export type SiteStatus = 'online' | 'degraded' | 'offline';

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
  version: string;
  lastVerifiedAt: string;
  verified: boolean;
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
  | 'access';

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
  | 'monitoring'
  | 'users'
  | 'activity'
  | 'docs';

export interface WebControlState {
  companies: Company[];
  alerts: SecurityAlert[];
  backups: BackupSnapshot[];
  deployments: DeploymentRecord[];
  users: PlatformUser[];
  auditLogs: AuditLogEntry[];
  notifications: AppNotification[];
  alertRules: AlertRules;
  activeUserId: string;
  requirements: ProjectRequirements;
  docs: Record<DocKey, SpecDocument>;
}
