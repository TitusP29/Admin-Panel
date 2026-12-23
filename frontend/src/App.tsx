import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Bell,
  Building2,
  FileText,
  History,
  LayoutDashboard,
  LifeBuoy,
  Menu,
  Moon,
  ShieldCheck,
  Sun,
  Users,
  X,
} from 'lucide-react';
import {
  AlertRules,
  AuditCategory,
  AuditLogEntry,
  Company,
  ConnectorType,
  DocKey,
  MenuItem,
  PermissionKey,
  PlatformUser,
  ProjectRequirements,
  PublishPolicy,
  SecurityAlert,
  SiteContent,
  SiteSection,
  SeoSettings,
  SupportTicket,
  TicketCategory,
  TicketEmail,
  TicketPriority,
  TicketStatus,
  UserRole,
  ViewId,
  WebhookDeliveryRecord,
  WebhookEventType,
  WebControlState,
} from './types/webcontrol';
import { createInitialState } from './data/seedData';
import { DEFAULT_REQUIREMENTS, generateSpecsFromRequirements } from './data/docsGenerator';
import { makeId, roleLabel } from './utils/format';
import { useRealtime, RealtimeMessage } from './hooks/useRealtime';
import {
  clearGmailAccessToken,
  gmailSignOut,
  googleSignInForGmail,
  initGmailAuth,
} from './lib/gmailAuth';
import {
  GmailApiError,
  type GmailMessageRecord,
  listGmailMessages,
  sendGmailMessage,
} from './lib/gmailClient';
import { SafeImage } from './components/shared/StatusText';
import { OverviewView } from './components/views/OverviewView';
import { CompaniesView } from './components/views/CompaniesView';
import { CompanyWorkspace } from './components/views/CompanyWorkspace';
import { MonitoringSecurityView } from './components/views/MonitoringSecurityView';
import { TicketsView } from './components/views/TicketsView';
import { UsersPermissionsView } from './components/views/UsersPermissionsView';
import { ActivityLogView } from './components/views/ActivityLogView';
import { DocsView } from './components/views/DocsView';
import { NotificationsPanel } from './components/NotificationsPanel';

const STORAGE_KEY = 'webcontrol_state_v1';
const THEME_KEY = 'webcontrol_theme';

function loadInitialState(): WebControlState {
  const baseline = createInitialState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<WebControlState>;
      if (parsed && Array.isArray(parsed.companies) && parsed.docs) {
        const migratedCompanies: Company[] = parsed.companies.map((c) => ({
          ...c,
          billingStatus: c.billingStatus || (c.status === 'deactivated' ? 'suspended' : 'active'),
          monthlyFeeZar: typeof c.monthlyFeeZar === 'number' ? c.monthlyFeeZar : 2500,
        }));
        return {
          ...baseline,
          ...parsed,
          companies: migratedCompanies,
          tickets: Array.isArray(parsed.tickets) ? parsed.tickets : baseline.tickets,
          webhookDeliveries: Array.isArray(parsed.webhookDeliveries)
            ? parsed.webhookDeliveries
            : [],
        } as WebControlState;
      }
    }
  } catch {
    // Fallback to clean baseline seed
  }
  return baseline;
}

function defaultPermissionsForRole(role: UserRole): Record<PermissionKey, boolean> {
  switch (role) {
    case 'super_admin':
      return {
        edit_content: true,
        publish_live: true,
        manage_seo: true,
        manage_backups: true,
        deploy_code: true,
        manage_users: true,
        view_security: true,
      };
    case 'operations':
      return {
        edit_content: true,
        publish_live: true,
        manage_seo: true,
        manage_backups: true,
        deploy_code: true,
        manage_users: false,
        view_security: true,
      };
    case 'content_editor':
      return {
        edit_content: true,
        publish_live: false,
        manage_seo: true,
        manage_backups: false,
        deploy_code: false,
        manage_users: false,
        view_security: false,
      };
    case 'client_viewer':
      return {
        edit_content: false,
        publish_live: false,
        manage_seo: false,
        manage_backups: false,
        deploy_code: false,
        manage_users: false,
        view_security: false,
      };
  }
}

export default function App() {
  const [state, setState] = useState<WebControlState>(loadInitialState);
  const [view, setView] = useState<ViewId>('overview');
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>(
    () => loadInitialState().companies[0]?.id || ''
  );
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [dark, setDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_KEY) === 'dark';
    } catch {
      return false;
    }
  });
  const [gmailEmail, setGmailEmail] = useState<string | null>(null);
  const [gmailToken, setGmailToken] = useState<string | null>(null);
  const [isGmailSigningIn, setIsGmailSigningIn] = useState(false);
  const [gmailAuthNotice, setGmailAuthNotice] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = initGmailAuth(
      (signedInUser, accessToken) => {
        setGmailEmail(signedInUser.email || null);
        setGmailToken(accessToken);
        setGmailAuthNotice(null);
      },
      () => {
        setGmailEmail(null);
        setGmailToken(null);
      }
    );
    return unsubscribe;
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (dark) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light');
    } catch {
      // Ignore storage failures
    }
  }, [dark]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota issues
    }
  }, [state]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3200);
  };

  const handleRealtimeEvent = useCallback((event: RealtimeMessage) => {
    const p = event.payload;
    switch (event.type) {
      case 'company:created': {
        const incoming = p.company as Company | undefined;
        if (!incoming?.id) return;
        setState((prev) =>
          prev.companies.some((c) => c.id === incoming.id)
            ? prev
            : { ...prev, companies: [incoming, ...prev.companies] }
        );
        break;
      }
      case 'company:updated': {
        const incoming = p.company as Company | undefined;
        if (!incoming?.id) return;
        setState((prev) => ({
          ...prev,
          companies: prev.companies.map((c) => (c.id === incoming.id ? incoming : c)),
        }));
        break;
      }
      case 'company:status_changed': {
        const companyId = typeof p.companyId === 'string' ? p.companyId : '';
        if (!companyId) return;
        setState((prev) => ({
          ...prev,
          companies: prev.companies.map((c) =>
            c.id !== companyId
              ? c
              : {
                  ...c,
                  status: (p.status as Company['status']) || c.status,
                  billingStatus: (p.billingStatus as Company['billingStatus']) || c.billingStatus,
                  deactivatedReason:
                    typeof p.deactivatedReason === 'string'
                      ? p.deactivatedReason
                      : p.deactivatedReason === null
                        ? undefined
                        : c.deactivatedReason,
                  deactivatedAt:
                    typeof p.deactivatedAt === 'string'
                      ? p.deactivatedAt
                      : p.deactivatedAt === null
                        ? undefined
                        : c.deactivatedAt,
                  metrics: {
                    ...c.metrics,
                    httpStatus:
                      typeof p.httpStatus === 'number' ? p.httpStatus : c.metrics.httpStatus,
                    responseTimeMs:
                      typeof p.responseTimeMs === 'number'
                        ? p.responseTimeMs
                        : c.metrics.responseTimeMs,
                    lastCheckedAt: new Date().toISOString(),
                  },
                }
          ),
        }));
        break;
      }
      case 'company:deleted': {
        const companyId = typeof p.companyId === 'string' ? p.companyId : '';
        if (!companyId) return;
        setState((prev) => ({
          ...prev,
          companies: prev.companies.filter((c) => c.id !== companyId),
          alerts: prev.alerts.filter((a) => a.companyId !== companyId),
          backups: prev.backups.filter((b) => b.companyId !== companyId),
          deployments: prev.deployments.filter((d) => d.companyId !== companyId),
          tickets: prev.tickets.filter((t) => t.companyId !== companyId),
        }));
        break;
      }
      case 'ticket:created': {
        const incoming = p.ticket as SupportTicket | undefined;
        if (!incoming?.id) return;
        setState((prev) =>
          prev.tickets.some((t) => t.id === incoming.id)
            ? prev
            : { ...prev, tickets: [incoming, ...prev.tickets] }
        );
        break;
      }
      case 'ticket:updated': {
        const incoming = p.ticket as SupportTicket | undefined;
        if (!incoming?.id) return;
        setState((prev) => ({
          ...prev,
          tickets: prev.tickets.map((t) => (t.id === incoming.id ? incoming : t)),
        }));
        break;
      }
      case 'ticket:email_sent': {
        const ticketId = typeof p.ticketId === 'string' ? p.ticketId : '';
        const email = p.email as TicketEmail | undefined;
        if (!ticketId || !email?.id) return;
        setState((prev) => ({
          ...prev,
          tickets: prev.tickets.map((t) =>
            t.id !== ticketId || t.emails.some((e) => e.id === email.id)
              ? t
              : {
                  ...t,
                  updatedAt: email.sentAt,
                  emails: [...t.emails, email],
                }
          ),
        }));
        break;
      }
      case 'webhook:delivered': {
        const delivery = p.delivery as WebhookDeliveryRecord | undefined;
        if (!delivery?.deliveryId) return;
        setState((prev) =>
          prev.webhookDeliveries.some((w) => w.deliveryId === delivery.deliveryId)
            ? prev
            : {
                ...prev,
                webhookDeliveries: [delivery, ...prev.webhookDeliveries].slice(0, 50),
              }
        );
        break;
      }
      case 'audit:created': {
        const entry = p.entry as AuditLogEntry | undefined;
        if (!entry?.id) return;
        setState((prev) =>
          prev.auditLogs.some((l) => l.id === entry.id)
            ? prev
            : { ...prev, auditLogs: [entry, ...prev.auditLogs] }
        );
        break;
      }
      case 'notification:created': {
        const notification = p.notification as WebControlState['notifications'][number] | undefined;
        if (!notification?.id) return;
        setState((prev) =>
          prev.notifications.some((n) => n.id === notification.id)
            ? prev
            : { ...prev, notifications: [notification, ...prev.notifications] }
        );
        break;
      }
    }
  }, []);

  const { connectionState, activeClients, smtpConfigured, broadcast } =
    useRealtime(handleRealtimeEvent);

  const publicStatusSignature = useMemo(
    () =>
      state.companies
        .map((c) => `${c.domain}|${c.status}|${c.deactivatedReason || ''}`)
        .join(';;'),
    [state.companies]
  );

  useEffect(() => {
    if (state.companies.length === 0) return;
    const sites = state.companies.map((c) => ({
      domain: c.domain,
      status: c.status,
      reason: c.status === 'deactivated' ? c.deactivatedReason || null : null,
    }));
    void fetch('/api/realtime/sync-statuses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sites }),
    }).catch(() => {
      // Non-fatal if backend is restarting
    });
  }, [publicStatusSignature]);

  const activeUser: PlatformUser =
    state.users.find((u) => u.id === state.activeUserId) || state.users[0];

  const scopedCompanies = useMemo(() => {
    if (activeUser.companyScope === 'all') return state.companies;
    return state.companies.filter((c) => activeUser.companyScope.includes(c.id));
  }, [state.companies, activeUser.companyScope]);

  const selectedCompany =
    scopedCompanies.find((c) => c.id === selectedCompanyId) || scopedCompanies[0] || null;

  const scopedAlerts = useMemo(() => {
    const ids = new Set(scopedCompanies.map((c) => c.id));
    return state.alerts.filter((a) => ids.has(a.companyId));
  }, [state.alerts, scopedCompanies]);

  const scopedTickets = useMemo(() => {
    const ids = new Set(scopedCompanies.map((c) => c.id));
    return state.tickets.filter((t) => ids.has(t.companyId));
  }, [state.tickets, scopedCompanies]);

  const openTicketCount = scopedTickets.filter(
    (t) => t.status === 'open' || t.status === 'in_progress'
  ).length;

  const unreadCount = state.notifications.filter((n) => !n.read).length;

  const appendAudit = (
    prev: WebControlState,
    entry: {
      companyId?: string;
      companyName: string;
      category: AuditCategory;
      action: string;
      summary: string;
    }
  ) => [
    {
      id: makeId('log'),
      timestamp: new Date().toISOString(),
      actorName: activeUser.name,
      actorRole: activeUser.role,
      ...entry,
    },
    ...prev.auditLogs,
  ];

  const openCompanyWorkspace = (companyId: string) => {
    setSelectedCompanyId(companyId);
    setView('workspace');
    setMobileNavOpen(false);
  };

  const handleRunSiteCheck = (companyId: string) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const target = prev.companies.find((c) => c.id === companyId);
      if (!target) return prev;
      if (target.status === 'deactivated') {
        return {
          ...prev,
          companies: prev.companies.map((c) =>
            c.id !== companyId
              ? c
              : {
                  ...c,
                  metrics: {
                    ...c.metrics,
                    httpStatus: 402,
                    responseTimeMs: 0,
                    lastCheckedAt: now,
                  },
                }
          ),
          auditLogs: appendAudit(prev, {
            companyId,
            companyName: target.name,
            category: 'billing',
            action: 'Checked deactivated website',
            summary: `${target.domain} returned HTTP 402 (Suspended for unpaid invoice).`,
          }),
        };
      }
      const isOnlineNow = target.status === 'offline' ? Math.random() > 0.35 : true;
      const nextMs = isOnlineNow
        ? Math.max(95, Math.round((target.metrics.responseTimeMs || 220) + (Math.random() * 50 - 25)))
        : 0;
      const nextStatus = isOnlineNow ? 'online' : 'offline';
      const updatedCompanies = prev.companies.map((c) =>
        c.id !== companyId
          ? c
          : {
              ...c,
              status: nextStatus as Company['status'],
              metrics: {
                ...c.metrics,
                httpStatus: isOnlineNow ? 200 : 503,
                responseTimeMs: nextMs,
                lastCheckedAt: now,
                latencyHistory: [
                  ...c.metrics.latencyHistory.slice(1),
                  { label: 'Now', ms: nextMs },
                ].map((pt, i, arr) => {
                  if (i === arr.length - 1 || pt.label !== 'Now') return pt;
                  const prevTime = new Date(c.metrics.lastCheckedAt || now);
                  const hh = String(prevTime.getHours()).padStart(2, '0');
                  const mm = String(prevTime.getMinutes()).padStart(2, '0');
                  return { ...pt, label: `${hh}:${mm}` };
                }),
              },
            }
      );
      void broadcast('company:status_changed', {
        companyId,
        status: nextStatus,
        httpStatus: isOnlineNow ? 200 : 503,
        responseTimeMs: nextMs,
      });
      return {
        ...prev,
        companies: updatedCompanies,
        auditLogs: appendAudit(prev, {
          companyId,
          companyName: target.name,
          category: 'security',
          action: 'Ran manual uptime check',
          summary: isOnlineNow
            ? `${target.domain} responded HTTP 200 in ${nextMs} ms.`
            : `${target.domain} remained unreachable (HTTP 503).`,
        }),
      };
    });
    showToast('Website health check completed.');
  };

  const handleRunFleetCheck = () => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      companies: prev.companies.map((c) => {
        if (c.status === 'offline' || c.status === 'deactivated') {
          return { ...c, metrics: { ...c.metrics, lastCheckedAt: now } };
        }
        const jitter = Math.round(Math.random() * 34 - 17);
        const ms = Math.max(85, c.metrics.responseTimeMs + jitter);
        return {
          ...c,
          metrics: {
            ...c.metrics,
            responseTimeMs: ms,
            lastCheckedAt: now,
          },
        };
      }),
      auditLogs: appendAudit(prev, {
        companyName: 'All companies',
        category: 'security',
        action: 'Ran fleet health check',
        summary: `Verified availability and latency across ${prev.companies.length} connected websites.`,
      }),
    }));
    showToast('Fleet health check completed.');
  };

  const handleAddCompany = (input: {
    name: string;
    industry: string;
    domain: string;
    technology: string;
    hostingRegion: string;
    connectorType: ConnectorType;
    endpointUrl: string;
    publishPolicy: PublishPolicy;
    heroImage: string;
    monthlyFeeZar: number;
  }) => {
    const now = new Date().toISOString();
    const id = makeId('comp');
    const tokenSuffix = Math.random().toString(16).slice(2, 6);
    const newCompany: Company = {
      id,
      name: input.name,
      industry: input.industry,
      domain: input.domain,
      technology: input.technology,
      hostingRegion: input.hostingRegion,
      status: 'online',
      billingStatus: 'active',
      monthlyFeeZar: input.monthlyFeeZar || 2500,
      publishPolicy: input.publishPolicy,
      lastPublishedAt: now,
      version: 1,
      connector: {
        type: input.connectorType,
        endpointUrl: input.endpointUrl,
        maskedToken: `wc_live_••••${tokenSuffix}`,
        webhookActive: true,
        version: '2.4.0',
        lastVerifiedAt: now,
        verified: true,
      },
      metrics: {
        uptimePercent: 100,
        responseTimeMs: 186,
        httpStatus: 200,
        lcpSec: 1.6,
        cls: 0.02,
        inpMs: 68,
        ttfbMs: 112,
        sslDaysRemaining: 89,
        lastCheckedAt: now,
        latencyHistory: [
          { label: '00:00', ms: 194 },
          { label: '04:00', ms: 178 },
          { label: '08:00', ms: 182 },
          { label: '12:00', ms: 198 },
          { label: '16:00', ms: 190 },
          { label: '20:00', ms: 184 },
          { label: 'Now', ms: 186 },
        ],
      },
      content: {
        heroHeadline: `Welcome to ${input.name}`,
        heroSubheadline: `Connected via WebControl for centralized content, monitoring, SEO, and backup management.`,
        heroCtaLabel: 'Get in touch',
        heroCtaUrl: '/contact',
        heroImage: input.heroImage,
        contactPhone: '+27 11 000 0100',
        contactEmail: `hello@${input.domain}`,
        contactAddress: input.hostingRegion,
        openingHours: 'Mon–Fri · 08:00 – 17:00',
        accentColor: '#1D4ED8',
        brandTagline: input.industry,
      },
      sections: [
        {
          id: makeId('sec'),
          type: 'hero',
          title: 'Primary Hero Banner',
          body: 'Lead homepage visual managed in WebControl.',
          visible: true,
        },
        {
          id: makeId('sec'),
          type: 'services',
          title: 'Services & Capabilities',
          body: 'Edit or expand your service highlights directly from the Sections tab.',
          visible: true,
          items: ['Primary Offering', 'Advisory & Support', 'Regional Delivery'],
        },
      ],
      menus: [
        { id: makeId('menu'), label: 'Home', url: '/', location: 'header', openInNewTab: false },
        { id: makeId('menu'), label: 'Services', url: '/services', location: 'header', openInNewTab: false },
        { id: makeId('menu'), label: 'Contact', url: '/contact', location: 'header', openInNewTab: false },
        { id: makeId('menu'), label: 'Privacy', url: '/privacy', location: 'footer', openInNewTab: false },
      ],
      seo: {
        title: `${input.name} — Official Website`,
        description: `Official digital presence for ${input.name} (${input.industry}).`,
        canonicalUrl: `https://${input.domain}/`,
        ogTitle: input.name,
        ogImage: input.heroImage,
        indexable: true,
        includeInSitemap: true,
      },
    };

    const auditEntry: AuditLogEntry = {
      id: makeId('log'),
      timestamp: now,
      actorName: activeUser.name,
      actorRole: activeUser.role,
      companyId: id,
      companyName: input.name,
      category: 'connector',
      action: 'Registered company & connector',
      summary: `Connected ${input.domain} using ${input.connectorType.replace('_', ' ')} adapter.`,
    };

    setState((prev) => ({
      ...prev,
      companies: [newCompany, ...prev.companies],
      auditLogs: [auditEntry, ...prev.auditLogs],
    }));
    void broadcast('company:created', { company: newCompany });
    void broadcast('audit:created', { entry: auditEntry });
    showToast(`${input.name} added live.`);
  };

  const handleDeleteCompany = (id: string) => {
    const target = state.companies.find((c) => c.id === id);
    const auditEntry: AuditLogEntry = {
      id: makeId('log'),
      timestamp: new Date().toISOString(),
      actorName: activeUser.name,
      actorRole: activeUser.role,
      companyId: id,
      companyName: target?.name || id,
      category: 'connector',
      action: 'Removed company tenant',
      summary: `Disconnected ${target?.domain || id} from WebControl.`,
    };
    setState((prev) => {
      const nextCompanies = prev.companies.filter((c) => c.id !== id);
      if (selectedCompanyId === id) {
        setSelectedCompanyId(nextCompanies[0]?.id || '');
      }
      return {
        ...prev,
        companies: nextCompanies,
        alerts: prev.alerts.filter((a) => a.companyId !== id),
        backups: prev.backups.filter((b) => b.companyId !== id),
        deployments: prev.deployments.filter((d) => d.companyId !== id),
        tickets: prev.tickets.filter((t) => t.companyId !== id),
        auditLogs: [auditEntry, ...prev.auditLogs],
      };
    });
    void broadcast('company:deleted', { companyId: id, domain: target?.domain || '' });
    void broadcast('audit:created', { entry: auditEntry });
    showToast('Website removed in real time.');
  };

  const handleGmailSignIn = async () => {
    setIsGmailSigningIn(true);
    setGmailAuthNotice(null);
    try {
      const result = await googleSignInForGmail();
      if (result) {
        setGmailEmail(result.user.email || null);
        setGmailToken(result.accessToken);
        showToast(`Connected Gmail (${result.user.email || 'Google account'}).`);
      }
    } catch {
      setGmailAuthNotice(
        'Sign-in was cancelled or blocked. Please allow pop-ups and try again.'
      );
    } finally {
      setIsGmailSigningIn(false);
    }
  };

  const handleGmailSignOut = async () => {
    try {
      await gmailSignOut();
    } finally {
      setGmailEmail(null);
      setGmailToken(null);
      showToast('Disconnected Gmail.');
    }
  };

  const handleGmailTokenExpired = useCallback(() => {
    clearGmailAccessToken();
    setGmailToken(null);
    setGmailAuthNotice('Your Gmail session expired. Please sign in with Google again.');
  }, []);

  const handleSyncGmailReplies = async (ticketId: string) => {
    if (!gmailToken) return;
    const ticket = state.tickets.find((t) => t.id === ticketId);
    if (!ticket) return;
    try {
      const query = `${ticket.ticketNumber} OR from:${ticket.reporterEmail}`;
      const messages = await listGmailMessages({
        accessToken: gmailToken,
        query,
        maxResults: 10,
      });
      const existingIds = new Set(
        ticket.emails.map((e) => e.messageId).filter(Boolean)
      );
      const freshEmails: TicketEmail[] = messages
        .filter((m) => !existingIds.has(m.id))
        .reverse()
        .map((m) => ({
          id: makeId('em'),
          direction:
            gmailEmail && m.fromEmail.toLowerCase() === gmailEmail.toLowerCase()
              ? 'outbound'
              : 'inbound',
          from: m.fromEmail,
          to: m.to || gmailEmail || 'support@webcontrol.local',
          subject: m.subject,
          body: m.bodyText,
          sentAt: m.date,
          deliveryStatus:
            gmailEmail && m.fromEmail.toLowerCase() === gmailEmail.toLowerCase()
              ? 'sent'
              : 'received',
          provider: 'gmail',
          messageId: m.id,
          senderName: m.fromName,
        }));

      if (freshEmails.length === 0) {
        showToast('No new Gmail replies found for this ticket.');
        return;
      }

      setState((prev) => ({
        ...prev,
        tickets: prev.tickets.map((t) =>
          t.id !== ticketId
            ? t
            : {
                ...t,
                updatedAt: freshEmails[freshEmails.length - 1].sentAt,
                emails: [...t.emails, ...freshEmails],
              }
        ),
      }));
      for (const email of freshEmails) {
        void broadcast('ticket:email_sent', { ticketId, email });
      }
      showToast(`Synced ${freshEmails.length} email(s) from Gmail.`);
    } catch (err) {
      if (err instanceof GmailApiError && err.status === 401) {
        handleGmailTokenExpired();
        showToast('Gmail session expired. Please reconnect Google.');
      } else {
        showToast(
          err instanceof Error ? err.message : 'Unable to sync Gmail replies.'
        );
      }
    }
  };

  const handleClockTicketFromEmail = (email: GmailMessageRecord, companyId: string) => {
    const company = state.companies.find((c) => c.id === companyId) || state.companies[0];
    if (!company) return;
    const now = new Date().toISOString();
    const ticketId = makeId('tkt');
    const ticketNumber = `TKT-${1043 + state.tickets.length}`;
    const importedEmail: TicketEmail = {
      id: makeId('em'),
      direction: 'inbound',
      from: email.fromEmail,
      to: gmailEmail || 'support@webcontrol.local',
      subject: email.subject,
      body: email.bodyText,
      sentAt: email.date,
      deliveryStatus: 'received',
      provider: 'gmail',
      messageId: email.id,
      senderName: email.fromName,
    };
    const newTicket: SupportTicket = {
      id: ticketId,
      ticketNumber,
      companyId: company.id,
      companyName: company.name,
      companyDomain: company.domain,
      reporterName: email.fromName,
      reporterEmail: email.fromEmail,
      subject: email.subject,
      description: email.bodyText.slice(0, 400) || email.snippet || email.subject,
      category: 'other',
      priority: 'medium',
      status: 'open',
      assignedTo: activeUser.name,
      createdAt: now,
      updatedAt: now,
      emails: [importedEmail],
    };
    const auditEntry: AuditLogEntry = {
      id: makeId('log'),
      timestamp: now,
      actorName: activeUser.name,
      actorRole: activeUser.role,
      companyId: company.id,
      companyName: company.name,
      category: 'ticket',
      action: `Clocked ticket ${ticketNumber} from Gmail`,
      summary: `${email.subject} (${email.fromEmail})`,
    };
    setState((prev) => ({
      ...prev,
      tickets: [newTicket, ...prev.tickets],
      auditLogs: [auditEntry, ...prev.auditLogs],
    }));
    void broadcast('ticket:created', { ticket: newTicket });
    void broadcast('audit:created', { entry: auditEntry });
    showToast(`Clocked ${ticketNumber} from Gmail message.`);
  };

  const handleSendEmailReply = async (input: {
    ticketId: string;
    to: string;
    subject: string;
    body: string;
  }) => {
    const ticket = state.tickets.find((t) => t.id === input.ticketId);
    const ticketNumber = ticket?.ticketNumber || 'TKT-0000';

    // When Gmail OAuth is connected, send directly from the user's real Gmail account.
    if (gmailToken) {
      try {
        const sent = await sendGmailMessage({
          accessToken: gmailToken,
          to: input.to,
          subject: input.subject.startsWith(`[${ticketNumber}]`)
            ? input.subject
            : `[${ticketNumber}] ${input.subject}`,
          body: input.body,
        });
        const sentEmail: TicketEmail = {
          id: makeId('em'),
          direction: 'outbound',
          from: gmailEmail || 'gmail-user',
          to: input.to,
          subject: input.subject,
          body: input.body,
          sentAt: new Date().toISOString(),
          deliveryStatus: 'sent',
          provider: 'gmail',
          messageId: sent.id,
          senderName: activeUser.name,
        };
        setState((prev) => ({
          ...prev,
          tickets: prev.tickets.map((t) =>
            t.id !== input.ticketId
              ? t
              : { ...t, updatedAt: sentEmail.sentAt, emails: [...t.emails, sentEmail] }
          ),
        }));
        void broadcast('ticket:email_sent', {
          ticketId: input.ticketId,
          email: sentEmail,
        });
        showToast(`Email sent via Gmail to ${input.to}.`);
        return;
      } catch (err) {
        if (err instanceof GmailApiError && err.status === 401) {
          handleGmailTokenExpired();
          showToast('Gmail session expired. Please reconnect Google to send.');
          return;
        }
        showToast(
          err instanceof Error ? err.message : 'Failed to send email via Gmail.'
        );
        return;
      }
    }

    try {
      const res = await fetch('/api/realtime/tickets/send-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ticketId: input.ticketId,
          ticketNumber,
          to: input.to,
          subject: input.subject,
          body: input.body,
          senderName: activeUser.name,
        }),
      });
      const data = (await res.json()) as {
        email?: TicketEmail;
        smtpConfigured?: boolean;
        error?: string;
      };
      if (data.email) {
        const sentEmail: TicketEmail = {
          ...data.email,
          provider: data.email.deliveryStatus === 'sent' ? 'smtp' : 'local',
        };
        setState((prev) => ({
          ...prev,
          tickets: prev.tickets.map((t) =>
            t.id !== input.ticketId || t.emails.some((e) => e.id === sentEmail.id)
              ? t
              : { ...t, updatedAt: sentEmail.sentAt, emails: [...t.emails, sentEmail] }
          ),
        }));
        if (sentEmail.deliveryStatus === 'sent') {
          showToast(`Email sent to ${input.to}.`);
        } else if (sentEmail.deliveryStatus === 'logged_smtp_unset') {
          showToast('Email logged in thread — connect Gmail or configure SMTP_* for inbox delivery.');
        } else {
          showToast(data.error || 'Email delivery failed — recorded in thread.');
        }
      }
    } catch {
      const fallbackEmail: TicketEmail = {
        id: makeId('em'),
        direction: 'outbound',
        from: 'support@webcontrol.local',
        to: input.to,
        subject: input.subject,
        body: input.body,
        sentAt: new Date().toISOString(),
        deliveryStatus: 'logged_smtp_unset',
        provider: 'local',
        senderName: activeUser.name,
      };
      setState((prev) => ({
        ...prev,
        tickets: prev.tickets.map((t) =>
          t.id !== input.ticketId
            ? t
            : { ...t, updatedAt: fallbackEmail.sentAt, emails: [...t.emails, fallbackEmail] }
        ),
      }));
      showToast('Email saved in ticket thread.');
    }
  };

  const handleClockTicket = (input: {
    companyId: string;
    reporterName: string;
    reporterEmail: string;
    subject: string;
    description: string;
    category: TicketCategory;
    priority: TicketPriority;
    sendEmailNow: boolean;
  }) => {
    const company = state.companies.find((c) => c.id === input.companyId);
    if (!company) return;
    const now = new Date().toISOString();
    const ticketId = makeId('tkt');
    const ticketNumber = `TKT-${1043 + state.tickets.length}`;
    const newTicket: SupportTicket = {
      id: ticketId,
      ticketNumber,
      companyId: company.id,
      companyName: company.name,
      companyDomain: company.domain,
      reporterName: input.reporterName,
      reporterEmail: input.reporterEmail,
      subject: input.subject,
      description: input.description,
      category: input.category,
      priority: input.priority,
      status: 'open',
      assignedTo: activeUser.name,
      createdAt: now,
      updatedAt: now,
      emails: [],
    };
    const auditEntry: AuditLogEntry = {
      id: makeId('log'),
      timestamp: now,
      actorName: activeUser.name,
      actorRole: activeUser.role,
      companyId: company.id,
      companyName: company.name,
      category: 'ticket',
      action: `Clocked ticket ${ticketNumber}`,
      summary: `${input.subject} (${input.priority} priority).`,
    };
    const notification: WebControlState['notifications'][number] = {
      id: makeId('nt'),
      severity: input.priority === 'critical' ? 'critical' : 'warning',
      title: `New ticket ${ticketNumber}: ${company.name}`,
      body: input.subject,
      companyId: company.id,
      createdAt: now,
      read: false,
    };

    setState((prev) => ({
      ...prev,
      tickets: [newTicket, ...prev.tickets],
      auditLogs: [auditEntry, ...prev.auditLogs],
      notifications: [notification, ...prev.notifications],
    }));
    void broadcast('ticket:created', { ticket: newTicket });
    void broadcast('audit:created', { entry: auditEntry });
    void broadcast('notification:created', { notification });
    showToast(`Ticket ${ticketNumber} clocked.`);

    if (input.sendEmailNow) {
      void handleSendEmailReply({
        ticketId,
        to: input.reporterEmail,
        subject: input.subject,
        body: `Hello ${input.reporterName},\n\nWe have clocked support ticket ${ticketNumber} for ${company.domain}.\n\nSummary: ${input.description}\n\nOur team is reviewing this right away and will follow up shortly.\n\nRegards,\n${activeUser.name} · WebControl Support`,
      });
    }
  };

  const handleUpdateTicketStatus = (ticketId: string, status: TicketStatus) => {
    const existing = state.tickets.find((t) => t.id === ticketId);
    if (!existing) return;
    const now = new Date().toISOString();
    const updated: SupportTicket = { ...existing, status, updatedAt: now };
    const auditEntry: AuditLogEntry = {
      id: makeId('log'),
      timestamp: now,
      actorName: activeUser.name,
      actorRole: activeUser.role,
      companyId: existing.companyId,
      companyName: existing.companyName,
      category: 'ticket',
      action: `Marked ${existing.ticketNumber} ${status.replace('_', ' ')}`,
      summary: existing.subject,
    };
    setState((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t) => (t.id === ticketId ? updated : t)),
      auditLogs: [auditEntry, ...prev.auditLogs],
    }));
    void broadcast('ticket:updated', { ticket: updated });
    void broadcast('audit:created', { entry: auditEntry });
    showToast(`Ticket ${existing.ticketNumber} updated.`);
  };

  const handleLogIncomingReply = (input: {
    ticketId: string;
    from: string;
    subject: string;
    body: string;
  }) => {
    const email: TicketEmail = {
      id: makeId('em'),
      direction: 'inbound',
      from: input.from,
      to: 'support@webcontrol.local',
      subject: input.subject,
      body: input.body,
      sentAt: new Date().toISOString(),
      deliveryStatus: 'received',
    };
    setState((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t) =>
        t.id !== input.ticketId
          ? t
          : { ...t, updatedAt: email.sentAt, emails: [...t.emails, email] }
      ),
    }));
    void broadcast('ticket:email_sent', { ticketId: input.ticketId, email });
    showToast('Client reply logged in thread.');
  };

  const handleDeactivateCompany = (
    companyId: string,
    reason: string,
    createTicketAndEmail: boolean
  ) => {
    const target = state.companies.find((c) => c.id === companyId);
    if (!target) return;
    const now = new Date().toISOString();
    const auditEntry: AuditLogEntry = {
      id: makeId('log'),
      timestamp: now,
      actorName: activeUser.name,
      actorRole: activeUser.role,
      companyId,
      companyName: target.name,
      category: 'billing',
      action: 'Deactivated website in real time',
      summary: `${target.domain} suspended (HTTP 402): ${reason}`,
    };
    const notification: WebControlState['notifications'][number] = {
      id: makeId('nt'),
      severity: 'critical',
      title: `Website deactivated: ${target.domain}`,
      body: reason,
      companyId,
      createdAt: now,
      read: false,
    };

    setState((prev) => ({
      ...prev,
      companies: prev.companies.map((c) =>
        c.id !== companyId
          ? c
          : {
              ...c,
              status: 'deactivated',
              billingStatus: 'suspended',
              deactivatedReason: reason,
              deactivatedAt: now,
              metrics: {
                ...c.metrics,
                httpStatus: 402,
                responseTimeMs: 0,
                lastCheckedAt: now,
              },
            }
      ),
      auditLogs: [auditEntry, ...prev.auditLogs],
      notifications: [notification, ...prev.notifications],
    }));

    void broadcast('company:status_changed', {
      companyId,
      domain: target.domain,
      status: 'deactivated',
      billingStatus: 'suspended',
      deactivatedReason: reason,
      deactivatedAt: now,
      httpStatus: 402,
      responseTimeMs: 0,
    });
    void broadcast('audit:created', { entry: auditEntry });
    void broadcast('notification:created', { notification });

    void dispatchWebhook(target, 'site.deactivated', {
      status: 'deactivated',
      httpStatus: 402,
      reason,
      monthlyFeeZar: target.monthlyFeeZar,
      deactivatedAt: now,
    });

    if (target.connector.netlifySiteId) {
      void fetch(
        `/api/netlify/sites/${encodeURIComponent(target.connector.netlifySiteId)}/disable`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            reason,
            domain: target.domain,
            actorName: activeUser.name,
          }),
        }
      )
        .then(async (res) => {
          const data = await res.json().catch(() => ({}));
          if (res.ok && data?.ok) {
            showToast(`${target.domain} disabled directly on Netlify.`);
          } else {
            showToast(
              data?.error ||
                `Netlify did not disable ${target.domain}. Check NETLIFY_AUTH_TOKEN.`
            );
          }
        })
        .catch(() => {
          showToast(`Unable to reach Netlify API route for ${target.domain}.`);
        });
    }

    if (createTicketAndEmail) {
      handleClockTicket({
        companyId,
        reporterName: `${target.name} Accounts`,
        reporterEmail: target.content.contactEmail || `accounts@${target.domain}`,
        subject: `Website suspended — unpaid invoice (${target.domain})`,
        description: `Your website ${target.domain} has been deactivated in real time. Reason: ${reason}. Outstanding monthly service fee: R${target.monthlyFeeZar.toLocaleString('en-ZA')}/mo. Please settle payment so we can reactivate your website immediately.`,
        category: 'billing',
        priority: 'high',
        sendEmailNow: true,
      });
    }

    showToast(`${target.domain} deactivated in real time.`);
  };

  const handleReactivateCompany = (companyId: string) => {
    const target = state.companies.find((c) => c.id === companyId);
    if (!target) return;
    const now = new Date().toISOString();
    const auditEntry: AuditLogEntry = {
      id: makeId('log'),
      timestamp: now,
      actorName: activeUser.name,
      actorRole: activeUser.role,
      companyId,
      companyName: target.name,
      category: 'billing',
      action: 'Reactivated website in real time',
      summary: `Restored ${target.domain} online (HTTP 200) and marked billing active.`,
    };
    setState((prev) => ({
      ...prev,
      companies: prev.companies.map((c) =>
        c.id !== companyId
          ? c
          : {
              ...c,
              status: 'online',
              billingStatus: 'active',
              deactivatedReason: undefined,
              deactivatedAt: undefined,
              metrics: {
                ...c.metrics,
                httpStatus: 200,
                responseTimeMs: 185,
                lastCheckedAt: now,
              },
            }
      ),
      auditLogs: [auditEntry, ...prev.auditLogs],
    }));

    void broadcast('company:status_changed', {
      companyId,
      domain: target.domain,
      status: 'online',
      billingStatus: 'active',
      deactivatedReason: null,
      deactivatedAt: null,
      httpStatus: 200,
      responseTimeMs: 185,
    });
    void broadcast('audit:created', { entry: auditEntry });
    void dispatchWebhook(target, 'site.reactivated', {
      status: 'online',
      httpStatus: 200,
      reactivatedAt: now,
    });

    if (target.connector.netlifySiteId) {
      void fetch(
        `/api/netlify/sites/${encodeURIComponent(target.connector.netlifySiteId)}/enable`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            domain: target.domain,
            actorName: activeUser.name,
          }),
        }
      )
        .then(async (res) => {
          const data = await res.json().catch(() => ({}));
          if (res.ok && data?.ok) {
            showToast(`${target.domain} re-enabled directly on Netlify.`);
          } else {
            showToast(
              data?.error ||
                `Netlify did not re-enable ${target.domain}. Check NETLIFY_AUTH_TOKEN.`
            );
          }
        })
        .catch(() => {
          showToast(`Unable to reach Netlify API route for ${target.domain}.`);
        });
    }

    showToast(`${target.domain} reactivated live.`);
  };

  const dispatchWebhook = async (
    target: Company,
    event: WebhookEventType,
    data: Record<string, unknown>
  ): Promise<WebhookDeliveryRecord | null> => {
    try {
      const res = await fetch('/api/webhooks/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyId: target.id,
          domain: target.domain,
          endpointUrl: target.connector.endpointUrl,
          event,
          actorName: activeUser.name,
          data,
        }),
      });
      const json = (await res.json()) as { delivery?: WebhookDeliveryRecord };
      const delivery = json.delivery;
      if (!delivery) return null;

      setState((prev) => ({
        ...prev,
        webhookDeliveries: prev.webhookDeliveries.some(
          (w) => w.deliveryId === delivery.deliveryId
        )
          ? prev.webhookDeliveries
          : [delivery, ...prev.webhookDeliveries].slice(0, 50),
        companies: prev.companies.map((c) =>
          c.id !== target.id
            ? c
            : {
                ...c,
                connector: {
                  ...c.connector,
                  verified: delivery.status === 'delivered',
                  webhookActive: delivery.status === 'delivered',
                  lastVerifiedAt: delivery.timestamp,
                },
              }
        ),
        auditLogs: appendAudit(prev, {
          companyId: target.id,
          companyName: target.name,
          category: 'connector',
          action: `Webhook ${event} (${delivery.status})`,
          summary:
            delivery.status === 'delivered'
              ? `Delivered HTTP ${delivery.httpStatus} in ${delivery.latencyMs} ms to ${delivery.endpointUrl}.`
              : delivery.error || `Webhook delivery failed for ${delivery.endpointUrl}.`,
        }),
      }));

      if (delivery.status === 'delivered') {
        showToast(
          `Webhook ${event} delivered (HTTP ${delivery.httpStatus} · ${delivery.latencyMs} ms).`
        );
      } else if (delivery.status === 'blocked_ssrf') {
        showToast('Webhook blocked: endpoint must be a public http/https URL.');
      } else {
        showToast(delivery.error || `Webhook ${event} failed to deliver.`);
      }
      return delivery;
    } catch {
      showToast(`Unable to reach backend webhook dispatcher for ${event}.`);
      return null;
    }
  };

  const handleUpdateEndpointUrl = (companyId: string, endpointUrl: string) => {
    const target = state.companies.find((c) => c.id === companyId);
    if (!target) return;
    const updated: Company = {
      ...target,
      connector: { ...target.connector, endpointUrl },
    };
    setState((prev) => ({
      ...prev,
      companies: prev.companies.map((c) => (c.id === companyId ? updated : c)),
      auditLogs: appendAudit(prev, {
        companyId,
        companyName: target.name,
        category: 'connector',
        action: 'Updated webhook endpoint URL',
        summary: `Configured outbound webhook target to ${endpointUrl}.`,
      }),
    }));
    void broadcast('company:updated', { company: updated });
    showToast('Webhook endpoint URL saved.');
  };

  const handleUpdateNetlifySiteId = (companyId: string, netlifySiteId: string) => {
    const target = state.companies.find((c) => c.id === companyId);
    if (!target) return;
    const updated: Company = {
      ...target,
      connector: { ...target.connector, netlifySiteId: netlifySiteId || undefined },
    };
    setState((prev) => ({
      ...prev,
      companies: prev.companies.map((c) => (c.id === companyId ? updated : c)),
      auditLogs: appendAudit(prev, {
        companyId,
        companyName: target.name,
        category: 'connector',
        action: netlifySiteId ? 'Linked Netlify Site ID' : 'Unlinked Netlify Site ID',
        summary: netlifySiteId
          ? `Linked ${target.domain} to Netlify site ${netlifySiteId}.`
          : `Removed Netlify site link from ${target.domain}.`,
      }),
    }));
    void broadcast('company:updated', { company: updated });
    showToast(
      netlifySiteId
        ? `Linked ${target.domain} to Netlify.`
        : `Unlinked Netlify from ${target.domain}.`
    );
  };

  const handleTestConnector = (companyId: string) => {
    const target = state.companies.find((c) => c.id === companyId);
    if (!target) return;
    showToast(`Sending signed webhook ping to ${target.connector.endpointUrl}…`);
    void dispatchWebhook(target, 'connector.ping', {
      domain: target.domain,
      status: target.status,
      version: target.version,
    });
  };

  const handleRotateToken = (companyId: string) => {
    const suffix = Math.random().toString(16).slice(2, 6);
    setState((prev) => {
      const target = prev.companies.find((c) => c.id === companyId);
      if (!target) return prev;
      const nextToken = `wc_live_••••${suffix}`;
      return {
        ...prev,
        companies: prev.companies.map((c) =>
          c.id !== companyId
            ? c
            : { ...c, connector: { ...c.connector, maskedToken: nextToken } }
        ),
        auditLogs: appendAudit(prev, {
          companyId,
          companyName: target.name,
          category: 'security',
          action: 'Rotated connector token',
          summary: `Issued replacement credential (${nextToken}) for ${target.domain}.`,
        }),
      };
    });
    showToast('Connector token rotated.');
  };

  const handlePublishOrSubmit = (
    companyId: string,
    draft: {
      content: SiteContent;
      sections: SiteSection[];
      menus: MenuItem[];
      seo: SeoSettings;
    },
    summary: string,
    forceApproval: boolean
  ) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const target = prev.companies.find((c) => c.id === companyId);
      if (!target) return prev;

      if (forceApproval) {
        return {
          ...prev,
          companies: prev.companies.map((c) =>
            c.id !== companyId
              ? c
              : {
                  ...c,
                  pendingChange: {
                    id: makeId('pc'),
                    submittedBy: activeUser.name,
                    submittedAt: now,
                    summary,
                    draft,
                  },
                }
          ),
          notifications: prev.alertRules.notifyOnPendingApproval
            ? [
                {
                  id: makeId('nt'),
                  severity: 'warning',
                  title: `Approval requested: ${target.name}`,
                  body: `${activeUser.name}: ${summary}`,
                  companyId,
                  createdAt: now,
                  read: false,
                },
                ...prev.notifications,
              ]
            : prev.notifications,
          auditLogs: appendAudit(prev, {
            companyId,
            companyName: target.name,
            category: 'content',
            action: 'Submitted draft for approval',
            summary,
          }),
        };
      }

      const preBackup = {
        id: makeId('bk'),
        companyId,
        label: `v${target.version} Pre-publish snapshot`,
        triggerType: 'pre_publish' as const,
        createdBy: activeUser.name,
        createdAt: now,
        sizeKb: 360 + target.sections.length * 14,
        state: {
          content: { ...target.content },
          sections: target.sections.map((s) => ({ ...s })),
          menus: target.menus.map((m) => ({ ...m })),
          seo: { ...target.seo },
        },
      };

      const updatedCompany: Company = {
        ...target,
        ...draft,
        version: target.version + 1,
        lastPublishedAt: now,
        pendingChange: undefined,
      };
      void broadcast('company:updated', { company: updatedCompany });
      void dispatchWebhook(updatedCompany, 'site.published', {
        version: updatedCompany.version,
        summary,
        content: updatedCompany.content,
        sections: updatedCompany.sections,
        menus: updatedCompany.menus,
        seo: updatedCompany.seo,
      });
      return {
        ...prev,
        companies: prev.companies.map((c) =>
          c.id !== companyId ? c : updatedCompany
        ),
        backups: [preBackup, ...prev.backups],
        deployments: [
          {
            id: makeId('dep'),
            companyId,
            commitRef: `live@v${target.version + 1}`,
            message: summary,
            environment: 'production',
            status: 'succeeded',
            triggeredBy: activeUser.name,
            durationSec: 18,
            createdAt: now,
          },
          ...prev.deployments,
        ],
        auditLogs: appendAudit(prev, {
          companyId,
          companyName: target.name,
          category: 'deployment',
          action: 'Published live update',
          summary: `${summary} (v${target.version + 1})`,
        }),
      };
    });
    showToast(forceApproval ? 'Draft submitted for approval.' : 'Changes published & webhook dispatched.');
  };

  const handleApprovePending = (companyId: string) => {
    const target = state.companies.find((c) => c.id === companyId);
    if (!target?.pendingChange) return;
    handlePublishOrSubmit(
      companyId,
      target.pendingChange.draft,
      `Approved: ${target.pendingChange.summary}`,
      false
    );
  };

  const handleRejectPending = (companyId: string) => {
    setState((prev) => {
      const target = prev.companies.find((c) => c.id === companyId);
      if (!target) return prev;
      return {
        ...prev,
        companies: prev.companies.map((c) =>
          c.id === companyId ? { ...c, pendingChange: undefined } : c
        ),
        auditLogs: appendAudit(prev, {
          companyId,
          companyName: target.name,
          category: 'content',
          action: 'Discarded pending draft',
          summary: `Rejected draft submitted by ${target.pendingChange?.submittedBy || 'editor'}.`,
        }),
      };
    });
    showToast('Pending draft discarded.');
  };

  const handleCreateBackup = (companyId: string, label: string) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const target = prev.companies.find((c) => c.id === companyId);
      if (!target) return prev;
      return {
        ...prev,
        backups: [
          {
            id: makeId('bk'),
            companyId,
            label,
            triggerType: 'manual',
            createdBy: activeUser.name,
            createdAt: now,
            sizeKb: 350 + target.sections.length * 16,
            state: {
              content: { ...target.content },
              sections: target.sections.map((s) => ({ ...s })),
              menus: target.menus.map((m) => ({ ...m })),
              seo: { ...target.seo },
            },
          },
          ...prev.backups,
        ],
        auditLogs: appendAudit(prev, {
          companyId,
          companyName: target.name,
          category: 'backup',
          action: 'Created manual backup',
          summary: `Saved snapshot "${label}".`,
        }),
      };
    });
    showToast('Backup snapshot created.');
  };

  const handleRestoreBackup = (companyId: string, backupId: string) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const target = prev.companies.find((c) => c.id === companyId);
      const bk = prev.backups.find((b) => b.id === backupId);
      if (!target || !bk) return prev;
      return {
        ...prev,
        companies: prev.companies.map((c) =>
          c.id !== companyId
            ? c
            : {
                ...c,
                content: { ...bk.state.content },
                sections: bk.state.sections.map((s) => ({ ...s })),
                menus: bk.state.menus.map((m) => ({ ...m })),
                seo: { ...bk.state.seo },
                version: c.version + 1,
                lastPublishedAt: now,
              }
        ),
        backups: [
          {
            id: makeId('bk'),
            companyId,
            label: `Pre-restore safety copy (v${target.version})`,
            triggerType: 'pre_restore',
            createdBy: activeUser.name,
            createdAt: now,
            sizeKb: 342,
            state: {
              content: { ...target.content },
              sections: target.sections.map((s) => ({ ...s })),
              menus: target.menus.map((m) => ({ ...m })),
              seo: { ...target.seo },
            },
          },
          ...prev.backups,
        ],
        auditLogs: appendAudit(prev, {
          companyId,
          companyName: target.name,
          category: 'backup',
          action: 'Restored backup snapshot',
          summary: `Reverted ${target.domain} to "${bk.label}".`,
        }),
      };
    });
    showToast('Backup snapshot restored.');
  };

  const handleTriggerDeploy = (companyId: string, message: string) => {
    const target = state.companies.find((c) => c.id === companyId);
    if (!target) return;
    const now = new Date().toISOString();
    const ref = `main@${Math.random().toString(16).slice(2, 9)}`;
    const depId = makeId('dep');

    setState((prev) => ({
      ...prev,
      deployments: [
        {
          id: depId,
          companyId,
          commitRef: ref,
          message,
          environment: 'production',
          status: 'running',
          triggeredBy: activeUser.name,
          durationSec: 0,
          createdAt: now,
        },
        ...prev.deployments,
      ],
    }));

    showToast(`Dispatching live deploy webhook to ${target.connector.endpointUrl}…`);
    void dispatchWebhook(target, 'site.deployed', {
      commitRef: ref,
      message,
      version: target.version,
      environment: 'production',
    }).then((delivery) => {
      const ok = delivery?.status === 'delivered';
      const durationSec = delivery ? Math.max(1, Math.round(delivery.latencyMs / 1000)) : 0;
      setState((prev) => ({
        ...prev,
        deployments: prev.deployments.map((d) =>
          d.id !== depId
            ? d
            : {
                ...d,
                status: ok ? 'succeeded' : 'failed',
                durationSec,
                message: ok
                  ? `${message} (HTTP ${delivery.httpStatus})`
                  : `${message} — ${delivery?.error || 'Webhook failed'}`,
              }
        ),
        auditLogs: appendAudit(prev, {
          companyId,
          companyName: target.name,
          category: 'deployment',
          action: ok ? 'Deploy webhook succeeded' : 'Deploy webhook failed',
          summary: ok
            ? `${message} (${ref}, HTTP ${delivery.httpStatus})`
            : `${message} (${ref}) — ${delivery?.error || 'Remote endpoint unreachable'}`,
        }),
      }));
    });
  };

  const handleUpdateAlertState = (alertId: string, nextState: SecurityAlert['state']) => {
    setState((prev) => {
      const al = prev.alerts.find((a) => a.id === alertId);
      const comp = prev.companies.find((c) => c.id === al?.companyId);
      return {
        ...prev,
        alerts: prev.alerts.map((a) => (a.id === alertId ? { ...a, state: nextState } : a)),
        auditLogs: al
          ? appendAudit(prev, {
              companyId: al.companyId,
              companyName: comp?.name || 'Platform',
              category: 'security',
              action: `Marked alert ${nextState}`,
              summary: al.title,
            })
          : prev.auditLogs,
      };
    });
    showToast(`Alert marked ${nextState}.`);
  };

  const handleUpdatePolicy = (companyId: string, policy: PublishPolicy) => {
    setState((prev) => {
      const target = prev.companies.find((c) => c.id === companyId);
      return {
        ...prev,
        companies: prev.companies.map((c) =>
          c.id === companyId ? { ...c, publishPolicy: policy } : c
        ),
        auditLogs: target
          ? appendAudit(prev, {
              companyId,
              companyName: target.name,
              category: 'access',
              action: 'Updated publish policy',
              summary: `Set ${target.domain} to ${policy.replace('_', ' ')}.`,
            })
          : prev.auditLogs,
      };
    });
    showToast('Publish policy saved.');
  };

  const handleTogglePermission = (userId: string, key: PermissionKey) => {
    setState((prev) => {
      const target = prev.users.find((u) => u.id === userId);
      return {
        ...prev,
        users: prev.users.map((u) =>
          u.id !== userId
            ? u
            : {
                ...u,
                permissions: { ...u.permissions, [key]: !u.permissions[key] },
              }
        ),
        auditLogs: target
          ? appendAudit(prev, {
              companyName: 'Platform RBAC',
              category: 'access',
              action: 'Updated user permission',
              summary: `Toggled ${key.replace('_', ' ')} for ${target.name}.`,
            })
          : prev.auditLogs,
      };
    });
  };

  const handleAddUser = (input: {
    name: string;
    email: string;
    role: UserRole;
    companyScope: 'all' | string[];
  }) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      users: [
        ...prev.users,
        {
          id: makeId('usr'),
          name: input.name,
          email: input.email,
          role: input.role,
          companyScope: input.companyScope,
          permissions: defaultPermissionsForRole(input.role),
          lastActiveAt: now,
          mfaEnabled: false,
        },
      ],
      auditLogs: appendAudit(prev, {
        companyName: 'Platform RBAC',
        category: 'access',
        action: 'Added platform user',
        summary: `Granted ${roleLabel(input.role)} access to ${input.email}.`,
      }),
    }));
    showToast(`Added ${input.name}.`);
  };

  const handleRemoveUser = (userId: string) => {
    setState((prev) => {
      const target = prev.users.find((u) => u.id === userId);
      return {
        ...prev,
        users: prev.users.filter((u) => u.id !== userId),
        activeUserId: prev.activeUserId === userId ? prev.users[0]?.id || '' : prev.activeUserId,
        auditLogs: target
          ? appendAudit(prev, {
              companyName: 'Platform RBAC',
              category: 'access',
              action: 'Removed platform user',
              summary: `Revoked dashboard access for ${target.email}.`,
            })
          : prev.auditLogs,
      };
    });
    showToast('User removed.');
  };

  const handleUpdateDoc = (key: DocKey, content: string) => {
    const updatedAt = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      docs: {
        ...prev.docs,
        [key]: { ...prev.docs[key], content, updatedAt },
      },
    }));
  };

  const handleApplyRequirements = (req: ProjectRequirements) => {
    const updatedAt = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      requirements: req,
      docs: generateSpecsFromRequirements(req, updatedAt),
      auditLogs: appendAudit(prev, {
        companyName: 'Specification Docs',
        category: 'access',
        action: 'Regenerated specification documents',
        summary: `Updated PRD, SRS, SAD, ROADMAP, and SECURITY from project requirements.`,
      }),
    }));
    showToast('All 5 specification documents regenerated.');
  };

  const handleResetDocs = () => {
    setState((prev) => ({
      ...prev,
      requirements: DEFAULT_REQUIREMENTS,
      docs: generateSpecsFromRequirements(DEFAULT_REQUIREMENTS),
    }));
    showToast('Documents reset to defaults.');
  };

  const navItems: { id: ViewId; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: 'companies', label: 'Companies', icon: <Building2 className="h-4 w-4" /> },
    { id: 'monitoring', label: 'Monitoring & Security', icon: <Activity className="h-4 w-4" /> },
    {
      id: 'tickets',
      label: 'Support Tickets',
      icon: <LifeBuoy className="h-4 w-4" />,
      badge: openTicketCount > 0 ? openTicketCount : undefined,
    },
    { id: 'users', label: 'Users & Permissions', icon: <Users className="h-4 w-4" /> },
    { id: 'activity', label: 'Activity Log', icon: <History className="h-4 w-4" /> },
    { id: 'docs', label: 'Specs & Docs', icon: <FileText className="h-4 w-4" /> },
  ];

  const breadcrumbLabel =
    view === 'workspace' && selectedCompany
      ? `Companies / ${selectedCompany.name}`
      : navItems.find((n) => n.id === view)?.label || 'Overview';

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="h-14 px-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
        <button
          type="button"
          onClick={() => {
            setView('overview');
            setMobileNavOpen(false);
          }}
          className="text-base font-semibold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap"
        >
          WebControl
        </button>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="lg:hidden p-1 text-slate-500"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const active =
            view === item.id || (view === 'workspace' && item.id === 'companies');
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setView(item.id);
                setMobileNavOpen(false);
              }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                active
                  ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {item.icon}
              <span className="flex-1 text-left">{item.label}</span>
              {item.badge !== undefined && (
                <span className="font-mono text-[10px] tabular-nums opacity-80">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}

        <div className="pt-5 mt-4 border-t border-slate-200 dark:border-slate-800">
          <p className="px-3 mb-2 text-[11px] font-medium text-slate-400 dark:text-slate-500">
            Quick open website
          </p>
          <div className="space-y-0.5">
            {scopedCompanies.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => openCompanyWorkspace(c.id)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 text-xs rounded-lg transition-colors text-left ${
                  view === 'workspace' && selectedCompany?.id === c.id
                    ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-300 font-medium'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                }`}
              >
                <span className="truncate">{c.domain}</span>
                <span
                  className={`text-[10px] shrink-0 ${
                    c.status === 'online'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : c.status === 'degraded'
                        ? 'text-amber-700 dark:text-amber-400'
                        : c.status === 'deactivated'
                          ? 'text-rose-700 dark:text-rose-400'
                          : 'text-red-700 dark:text-red-400'
                  }`}
                >
                  {c.status === 'deactivated' ? 'suspended' : c.status}
                </span>
              </button>
            ))}
          </div>
        </div>
      </nav>

      {/* Active user footer */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800 shrink-0">
        <button
          type="button"
          onClick={() => {
            setView('users');
            setMobileNavOpen(false);
          }}
          className="w-full flex items-center gap-2.5 p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-left"
        >
          {activeUser.avatarUrl ? (
            <SafeImage
              src={activeUser.avatarUrl}
              alt={activeUser.name}
              className="h-8 w-8 rounded-full object-cover shrink-0"
            />
          ) : (
            <div className="h-8 w-8 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center justify-center shrink-0">
              {activeUser.name
                .split(' ')
                .map((p) => p[0])
                .slice(0, 2)
                .join('')}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
              {activeUser.name}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {roleLabel(activeUser.role)}
            </p>
          </div>
          <ShieldCheck className="h-3.5 w-3.5 text-slate-400 shrink-0" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <aside className="w-64 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 h-full shadow-xl">
            {sidebarContent}
          </aside>
          <div
            className="flex-1 bg-slate-950/40"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumb left, clean actions right */}
        <header className="h-14 sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="text-sm font-medium text-slate-700 dark:text-slate-300 truncate">
              <span className="text-slate-400 dark:text-slate-500">WebControl / </span>
              <span className="text-slate-900 dark:text-slate-100">{breadcrumbLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden sm:inline text-[11px] font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap tabular-nums">
              {connectionState === 'connected'
                ? `Live sync${activeClients > 1 ? ` · ${activeClients} sessions` : ''}`
                : connectionState === 'reconnecting'
                  ? 'Reconnecting'
                  : 'Sync offline'}
            </span>
            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-label="Toggle color theme"
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setNotificationsOpen(true)}
              className="relative p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-label={`Notifications (${unreadCount} unread)`}
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 min-w-[15px] h-[15px] px-1 rounded-full bg-red-600 text-white text-[10px] font-mono leading-[15px] text-center tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {view === 'overview' && (
            <OverviewView
              companies={scopedCompanies}
              alerts={scopedAlerts}
              auditLogs={state.auditLogs}
              openTicketCount={openTicketCount}
              canPublish={activeUser.permissions.publish_live}
              onManageCompany={openCompanyWorkspace}
              onRunFleetCheck={handleRunFleetCheck}
              onRunSiteCheck={handleRunSiteCheck}
              onApprovePending={handleApprovePending}
              onRejectPending={handleRejectPending}
              onNavigateView={(next) => setView(next)}
            />
          )}

          {view === 'companies' && (
            <CompaniesView
              companies={scopedCompanies}
              canManage={activeUser.permissions.deploy_code}
              onAddCompany={handleAddCompany}
              onDeleteCompany={handleDeleteCompany}
              onDeactivateCompany={handleDeactivateCompany}
              onReactivateCompany={handleReactivateCompany}
              onManageCompany={openCompanyWorkspace}
              onTestConnector={handleTestConnector}
              onRotateToken={handleRotateToken}
            />
          )}

          {view === 'workspace' && selectedCompany && (
            <CompanyWorkspace
              company={selectedCompany}
              allCompanies={scopedCompanies}
              backups={state.backups}
              deployments={state.deployments}
              permissions={activeUser.permissions}
              onBack={() => setView('overview')}
              onSelectCompany={(id) => setSelectedCompanyId(id)}
              onPublishOrSubmit={handlePublishOrSubmit}
              onApprovePending={handleApprovePending}
              onRejectPending={handleRejectPending}
              onCreateBackup={handleCreateBackup}
              onRestoreBackup={handleRestoreBackup}
              onTriggerDeploy={handleTriggerDeploy}
              onTestConnector={handleTestConnector}
              onRotateToken={handleRotateToken}
              onUpdatePolicy={handleUpdatePolicy}
              onUpdateEndpointUrl={handleUpdateEndpointUrl}
              onUpdateNetlifySiteId={handleUpdateNetlifySiteId}
              actorName={activeUser.name}
              webhookDeliveries={state.webhookDeliveries}
              onDeactivateCompany={handleDeactivateCompany}
              onReactivateCompany={handleReactivateCompany}
            />
          )}

          {view === 'monitoring' && (
            <MonitoringSecurityView
              companies={scopedCompanies}
              alerts={scopedAlerts}
              alertRules={state.alertRules}
              canManageSecurity={activeUser.permissions.view_security}
              onRunFleetCheck={handleRunFleetCheck}
              onRunSiteCheck={handleRunSiteCheck}
              onUpdateAlertState={handleUpdateAlertState}
              onUpdateAlertRules={(alertRules: AlertRules) => {
                setState((prev) => ({ ...prev, alertRules }));
                showToast('Notification rules updated.');
              }}
              onManageCompany={openCompanyWorkspace}
            />
          )}

          {view === 'tickets' && (
            <TicketsView
              tickets={scopedTickets}
              companies={scopedCompanies}
              smtpConfigured={smtpConfigured}
              gmailEmail={gmailEmail}
              gmailToken={gmailToken}
              isGmailSigningIn={isGmailSigningIn}
              gmailAuthNotice={gmailAuthNotice}
              onGmailSignIn={() => void handleGmailSignIn()}
              onGmailSignOut={() => void handleGmailSignOut()}
              onGmailTokenExpired={handleGmailTokenExpired}
              onSyncGmailReplies={handleSyncGmailReplies}
              onClockTicketFromEmail={handleClockTicketFromEmail}
              onClockTicket={handleClockTicket}
              onUpdateTicketStatus={handleUpdateTicketStatus}
              onSendEmailReply={handleSendEmailReply}
              onLogIncomingReply={handleLogIncomingReply}
              onNotify={showToast}
            />
          )}

          {view === 'users' && (
            <UsersPermissionsView
              users={state.users}
              companies={state.companies}
              activeUserId={activeUser.id}
              canManageUsers={activeUser.permissions.manage_users}
              onSwitchActiveUser={(id) => {
                setState((prev) => ({ ...prev, activeUserId: id }));
                const u = state.users.find((x) => x.id === id);
                if (u) showToast(`Previewing as ${u.name} (${roleLabel(u.role)})`);
              }}
              onTogglePermission={handleTogglePermission}
              onAddUser={handleAddUser}
              onRemoveUser={handleRemoveUser}
            />
          )}

          {view === 'activity' && (
            <ActivityLogView logs={state.auditLogs} companies={scopedCompanies} />
          )}

          {view === 'docs' && (
            <DocsView
              docs={state.docs}
              requirements={state.requirements}
              onUpdateDoc={handleUpdateDoc}
              onApplyRequirements={handleApplyRequirements}
              onResetDocs={handleResetDocs}
            />
          )}
        </main>
      </div>

      {/* Notifications Drawer */}
      <NotificationsPanel
        open={notificationsOpen}
        notifications={state.notifications}
        onClose={() => setNotificationsOpen(false)}
        onMarkRead={(id) =>
          setState((prev) => ({
            ...prev,
            notifications: prev.notifications.map((n) =>
              n.id === id ? { ...n, read: true } : n
            ),
          }))
        }
        onMarkAllRead={() =>
          setState((prev) => ({
            ...prev,
            notifications: prev.notifications.map((n) => ({ ...n, read: true })),
          }))
        }
        onJumpToCompany={openCompanyWorkspace}
      />

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium shadow-lg border border-slate-700/40 dark:border-slate-300/40"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
