import React, { useEffect, useState } from 'react';
import {
  ArchiveRestore,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Ban,
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Plus,
  Power,
  RefreshCw,
  Rocket,
  Save,
  Trash2,
} from 'lucide-react';
import {
  BackupSnapshot,
  Company,
  DeploymentRecord,
  MenuItem,
  PermissionKey,
  PublishPolicy,
  SiteContent,
  SiteSection,
  SeoSettings,
  WebhookDeliveryRecord,
} from '../../types/webcontrol';
import { BANNER_GALLERY } from '../../data/seedData';
import { NetlifyControlPanel } from '../shared/NetlifyControlPanel';
import {
  connectorLabel,
  formatRelativeTime,
  formatTimestamp,
  makeId,
  sanitizeUrl,
} from '../../utils/format';
import { SafeImage, StatusText } from '../shared/StatusText';

type WorkspaceTab =
  | 'content'
  | 'sections'
  | 'menus'
  | 'seo'
  | 'backups'
  | 'connector';

interface CompanyWorkspaceProps {
  company: Company;
  allCompanies: Company[];
  backups: BackupSnapshot[];
  deployments: DeploymentRecord[];
  permissions: Record<PermissionKey, boolean>;
  onBack: () => void;
  onSelectCompany: (id: string) => void;
  onPublishOrSubmit: (
    companyId: string,
    draft: {
      content: SiteContent;
      sections: SiteSection[];
      menus: MenuItem[];
      seo: SeoSettings;
    },
    summary: string,
    forceApproval: boolean
  ) => void;
  onApprovePending: (companyId: string) => void;
  onRejectPending: (companyId: string) => void;
  onCreateBackup: (companyId: string, label: string) => void;
  onRestoreBackup: (companyId: string, backupId: string) => void;
  onTriggerDeploy: (companyId: string, message: string) => void;
  onTestConnector: (companyId: string) => void;
  onRotateToken: (companyId: string) => void;
  onUpdatePolicy: (companyId: string, policy: PublishPolicy) => void;
  onUpdateEndpointUrl: (companyId: string, endpointUrl: string) => void;
  onUpdateNetlifySiteId: (companyId: string, netlifySiteId: string) => void;
  actorName: string;
  webhookDeliveries: WebhookDeliveryRecord[];
  onDeactivateCompany: (id: string, reason: string, createTicketAndEmail: boolean) => void;
  onReactivateCompany: (id: string) => void;
}

const TABS: { id: WorkspaceTab; label: string }[] = [
  { id: 'content', label: 'Pages & Content' },
  { id: 'sections', label: 'Sections' },
  { id: 'menus', label: 'Navigation & Menus' },
  { id: 'seo', label: 'SEO & Metadata' },
  { id: 'backups', label: 'Deployments & Backups' },
  { id: 'connector', label: 'Connector' },
];

export const CompanyWorkspace: React.FC<CompanyWorkspaceProps> = ({
  company,
  allCompanies,
  backups,
  deployments,
  permissions,
  onBack,
  onSelectCompany,
  onPublishOrSubmit,
  onApprovePending,
  onRejectPending,
  onCreateBackup,
  onRestoreBackup,
  onTriggerDeploy,
  onTestConnector,
  onRotateToken,
  onUpdatePolicy,
  onUpdateEndpointUrl,
  onUpdateNetlifySiteId,
  actorName,
  webhookDeliveries,
  onDeactivateCompany,
  onReactivateCompany,
}) => {
  const [tab, setTab] = useState<WorkspaceTab>('content');
  const [content, setContent] = useState<SiteContent>(company.content);
  const [sections, setSections] = useState<SiteSection[]>(company.sections);
  const [menus, setMenus] = useState<MenuItem[]>(company.menus);
  const [seo, setSeo] = useState<SeoSettings>(company.seo);
  const [dirty, setDirty] = useState(false);

  const [newSectionType, setNewSectionType] = useState<SiteSection['type']>('story');
  const [newSectionTitle, setNewSectionTitle] = useState('');
  const [newSectionBody, setNewSectionBody] = useState('');

  const [newMenuLabel, setNewMenuLabel] = useState('');
  const [newMenuUrl, setNewMenuUrl] = useState('');
  const [newMenuLocation, setNewMenuLocation] = useState<'header' | 'footer'>('header');

  const [backupLabel, setBackupLabel] = useState('');
  const [deployMsg, setDeployMsg] = useState('');
  const [endpointDraft, setEndpointDraft] = useState(company.connector.endpointUrl);
  const [snippetTab, setSnippetTab] = useState<'static' | 'node' | 'wordpress'>('static');
  const [copiedSnippet, setCopiedSnippet] = useState(false);
  const [copiedStatusUrl, setCopiedStatusUrl] = useState(false);
  const [showDeactivateModal, setShowDeactivateModal] = useState(false);
  const [deactivateReason, setDeactivateReason] = useState(
    'Unpaid monthly website hosting & management invoice'
  );
  const [autoClockTicket, setAutoClockTicket] = useState(true);

  useEffect(() => {
    setContent(company.content);
    setSections(company.sections);
    setMenus(company.menus);
    setSeo(company.seo);
    setDirty(false);
  }, [company.id, company.version, company.lastPublishedAt]);

  useEffect(() => {
    setEndpointDraft(company.connector.endpointUrl);
  }, [company.id, company.connector.endpointUrl]);

  const canEdit = permissions.edit_content;
  const canPublish =
    permissions.publish_live && company.publishPolicy !== 'approval_required';
  const companyBackups = backups.filter((b) => b.companyId === company.id);
  const companyDeploys = deployments.filter((d) => d.companyId === company.id);
  const companyWebhooks = webhookDeliveries.filter((w) => w.companyId === company.id);

  const normalizedDomain = company.domain
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .split('/')[0]
    .replace(/^www\./, '');
  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://your-webcontrol-url';
  const publicStatusUrl = `${origin}/api/public/sites/${encodeURIComponent(normalizedDomain)}/status`;
  const publicGuardScriptUrl = `${origin}/api/public/sites/${encodeURIComponent(normalizedDomain)}/guard.js`;

  const staticGuardSnippet = `<!-- Paste before </body> on ${company.domain} (no backend required) -->
<script src="${publicGuardScriptUrl}" async></script>

<!-- Optional: check status yourself in JS / React -->
<!--
<script>
  fetch('${publicStatusUrl}', { cache: 'no-store' })
    .then(r => r.json())
    .then(data => {
      if (data.status === 'deactivated') {
        console.log('Suspended:', data.reason);
      }
    });
</script>
-->`;

  const nodeConnectorSnippet = `// Client site connector (Express) — verifies HMAC-SHA256 webhook from WebControl
import crypto from 'crypto';
import express from 'express';

const app = express();
let siteStatus = 'online'; // persisted in your DB/cache in production
let suspensionReason = '';

app.use('/api/webcontrol', express.raw({ type: 'application/json' }));

app.post('/api/webcontrol', (req, res) => {
  const sig = req.header('X-WebControl-Signature') || '';
  const ts = req.header('X-WebControl-Timestamp') || '';
  const rawBody = req.body.toString('utf8');
  const secret = process.env.WEBCONTROL_SIGNING_SECRET;
  if (!secret) return res.status(500).json({ error: 'Missing signing secret' });

  const expected = 'sha256=' + crypto.createHmac('sha256', secret).update(\`\${ts}.\${rawBody}\`).digest('hex');
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return res.status(401).json({ error: 'Invalid signature' });
  }

  const event = JSON.parse(rawBody);
  if (event.event === 'site.deactivated') {
    siteStatus = 'deactivated';
    suspensionReason = event.data?.reason || 'Monthly invoice overdue';
  } else if (event.event === 'site.reactivated') {
    siteStatus = 'online';
    suspensionReason = '';
  }
  // Handle event.event === 'site.published' or 'site.deployed' to update content / rebuild
  res.json({ ok: true, status: siteStatus });
});

// Middleware: block public traffic with HTTP 402 when deactivated
app.use((req, res, next) => {
  if (siteStatus === 'deactivated') {
    return res.status(402).send(\`<h1>Website Suspended</h1><p>\${suspensionReason}</p>\`);
  }
  next();
});`;

  const wpConnectorSnippet = `<?php
// WordPress REST receiver for WebControl (${company.domain})
add_action('rest_api_init', function () {
  register_rest_route('webcontrol/v1', '/webhook', [
    'methods'  => 'POST',
    'permission_callback' => '__return_true',
    'callback' => function (WP_REST_Request $req) {
      $secret = getenv('WEBCONTROL_SIGNING_SECRET');
      $sig = $req->get_header('X-WebControl-Signature') ?? '';
      $ts  = $req->get_header('X-WebControl-Timestamp') ?? '';
      $raw = $req->get_body();
      $expected = 'sha256=' . hash_hmac('sha256', $ts . '.' . $raw, $secret);
      if (!$secret || !hash_equals($expected, $sig)) {
        return new WP_REST_Response(['error' => 'Invalid signature'], 401);
      }
      $payload = json_decode($raw, true);
      if (($payload['event'] ?? '') === 'site.deactivated') {
        update_option('webcontrol_suspended', true);
      } elseif (($payload['event'] ?? '') === 'site.reactivated') {
        update_option('webcontrol_suspended', false);
      }
      return new WP_REST_Response(['ok' => true], 200);
    },
  ]);
});`;

  const updateContent = <K extends keyof SiteContent>(key: K, value: SiteContent[K]) => {
    setContent((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  };

  const updateSeo = <K extends keyof SeoSettings>(key: K, value: SeoSettings[K]) => {
    setSeo((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  };

  const handleMoveSection = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= sections.length) return;
    const copy = [...sections];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    setSections(copy);
    setDirty(true);
  };

  const handleAddSection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSectionTitle.trim()) return;
    setSections((prev) => [
      ...prev,
      {
        id: makeId('sec'),
        type: newSectionType,
        title: newSectionTitle.trim(),
        body: newSectionBody.trim() || 'Editable content block managed from WebControl.',
        visible: true,
      },
    ]);
    setNewSectionTitle('');
    setNewSectionBody('');
    setDirty(true);
  };

  const handleAddMenu = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMenuLabel.trim() || !newMenuUrl.trim()) return;
    setMenus((prev) => [
      ...prev,
      {
        id: makeId('menu'),
        label: newMenuLabel.trim(),
        url: newMenuUrl.trim(),
        location: newMenuLocation,
        openInNewTab: false,
      },
    ]);
    setNewMenuLabel('');
    setNewMenuUrl('');
    setDirty(true);
  };

  const handleMoveMenu = (id: string, dir: -1 | 1) => {
    const idx = menus.findIndex((m) => m.id === id);
    if (idx === -1) return;
    const target = idx + dir;
    if (target < 0 || target >= menus.length) return;
    const copy = [...menus];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    setMenus(copy);
    setDirty(true);
  };

  const handleSave = (forceApproval: boolean) => {
    const summary =
      tab === 'seo'
        ? 'Updated SEO metadata and search snippet fields.'
        : tab === 'menus'
          ? 'Updated header/footer navigation links.'
          : tab === 'sections'
            ? 'Updated website page section structure.'
            : 'Updated homepage banner, copy, and contact details.';
    onPublishOrSubmit(company.id, { content, sections, menus, seo }, summary, forceApproval);
    setDirty(false);
  };

  const headerMenus = menus.filter((m) => m.location === 'header');
  const footerMenus = menus.filter((m) => m.location === 'footer');

  return (
    <div className="space-y-5">
      {/* Workspace header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All websites
          </button>
          <span className="text-slate-300 dark:text-slate-700">/</span>
          <select
            aria-label="Switch company"
            value={company.id}
            onChange={(e) => onSelectCompany(e.target.value)}
            className="text-sm font-semibold bg-transparent text-slate-900 dark:text-slate-100 focus:outline-none cursor-pointer"
          >
            {allCompanies.map((c) => (
              <option key={c.id} value={c.id} className="bg-white dark:bg-slate-900">
                {c.name} ({c.domain})
              </option>
            ))}
          </select>
          <StatusText status={company.status} showHttp={company.metrics.httpStatus} />
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
            v{company.version} · published {formatRelativeTime(company.lastPublishedAt)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {permissions.deploy_code &&
            (company.status === 'deactivated' ? (
              <button
                type="button"
                onClick={() => onReactivateCompany(company.id)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/50 transition-colors whitespace-nowrap"
              >
                <Power className="h-3.5 w-3.5" />
                Reactivate website
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setDeactivateReason(
                    'Unpaid monthly website hosting & management invoice'
                  );
                  setShowDeactivateModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-rose-200 dark:border-rose-900 bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors whitespace-nowrap"
              >
                <Ban className="h-3.5 w-3.5" />
                Deactivate
              </button>
            ))}
          {canEdit && dirty && (
            <button
              type="button"
              onClick={() => handleSave(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <Save className="h-3.5 w-3.5" />
              Submit for approval
            </button>
          )}
          {canEdit && (
            <button
              type="button"
              disabled={!dirty}
              onClick={() => handleSave(!canPublish)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                dirty
                  ? 'bg-blue-700 hover:bg-blue-800 text-white'
                  : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-not-allowed'
              }`}
            >
              <Check className="h-3.5 w-3.5" />
              {canPublish ? 'Publish live' : 'Send for approval'}
            </button>
          )}
        </div>
      </div>

      {/* Inline Deactivate Confirmation Modal */}
      {showDeactivateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xl space-y-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Deactivate {company.domain}?
              </h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                This immediately suspends the live website across every connected WebControl session and displays a payment-required notice until reactivated.
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Deactivation reason
              </label>
              <input
                type="text"
                value={deactivateReason}
                onChange={(e) => setDeactivateReason(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={autoClockTicket}
                onChange={(e) => setAutoClockTicket(e.target.checked)}
                className="rounded border-slate-300 text-blue-700"
              />
              Clock a billing ticket & email the client automatically
            </label>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowDeactivateModal(false)}
                className="px-3.5 py-2 text-xs font-medium rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeactivateCompany(
                    company.id,
                    deactivateReason.trim() || 'Unpaid monthly service invoice',
                    autoClockTicket
                  );
                  setShowDeactivateModal(false);
                }}
                className="px-3.5 py-2 text-xs font-medium rounded-lg bg-rose-700 hover:bg-rose-800 text-white"
              >
                Deactivate now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pending approval banner */}
      {company.pendingChange && (
        <div className="border border-amber-300/70 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/25 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-amber-900 dark:text-amber-200">
              Pending draft awaiting review
            </p>
            <p className="text-xs text-amber-800/90 dark:text-amber-300/80 mt-0.5">
              {company.pendingChange.summary} · Submitted by {company.pendingChange.submittedBy}{' '}
              ({formatRelativeTime(company.pendingChange.submittedAt)})
            </p>
          </div>
          {permissions.publish_live && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setContent(company.pendingChange!.draft.content);
                  setSections(company.pendingChange!.draft.sections);
                  setMenus(company.pendingChange!.draft.menus);
                  setSeo(company.pendingChange!.draft.seo);
                }}
                className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/40"
              >
                Preview draft
              </button>
              <button
                type="button"
                onClick={() => onApprovePending(company.id)}
                className="px-3 py-1.5 text-xs font-medium rounded-md bg-blue-700 hover:bg-blue-800 text-white"
              >
                Approve & publish
              </button>
              <button
                type="button"
                onClick={() => onRejectPending(company.id)}
                className="px-2.5 py-1.5 text-xs font-medium rounded-md text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/40"
              >
                Discard
              </button>
            </div>
          )}
        </div>
      )}

      {/* Sub-navigation tabs */}
      <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-200 dark:border-slate-800 pb-px">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              tab === t.id
                ? 'border-blue-700 text-blue-700 dark:text-blue-400 dark:border-blue-400'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Pages & Content + Live Website Preview */}
      {tab === 'content' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-5 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 p-5 space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Homepage banner & contact details
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {canEdit
                  ? 'Edits reflect instantly inside the live website preview.'
                  : 'Your current role has read-only access to site content.'}
              </p>
            </div>

            <fieldset disabled={!canEdit} className="space-y-3.5 disabled:opacity-70">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Hero headline
                </label>
                <input
                  type="text"
                  value={content.heroHeadline}
                  onChange={(e) => updateContent('heroHeadline', e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Subheadline
                </label>
                <textarea
                  rows={3}
                  value={content.heroSubheadline}
                  onChange={(e) => updateContent('heroSubheadline', e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    CTA button label
                  </label>
                  <input
                    type="text"
                    value={content.heroCtaLabel}
                    onChange={(e) => updateContent('heroCtaLabel', e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    CTA destination
                  </label>
                  <input
                    type="text"
                    value={content.heroCtaUrl}
                    onChange={(e) => updateContent('heroCtaUrl', e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Homepage banner image
                </label>
                <div className="grid grid-cols-3 gap-2 mb-2">
                  {BANNER_GALLERY.map((g) => (
                    <button
                      key={g.url}
                      type="button"
                      onClick={() => updateContent('heroImage', g.url)}
                      className={`rounded-md overflow-hidden border-2 transition-colors ${
                        content.heroImage === g.url
                          ? 'border-blue-700'
                          : 'border-transparent hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                      title={g.label}
                    >
                      <SafeImage src={g.url} alt={g.label} className="h-14 w-full object-cover" />
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={content.heroImage}
                  onChange={(e) => updateContent('heroImage', e.target.value)}
                  placeholder="https://... or /src/assets/..."
                  className="w-full px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>

              <hr className="border-slate-200 dark:border-slate-800" />

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Contact phone
                  </label>
                  <input
                    type="text"
                    value={content.contactPhone}
                    onChange={(e) => updateContent('contactPhone', e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Contact email
                  </label>
                  <input
                    type="email"
                    value={content.contactEmail}
                    onChange={(e) => updateContent('contactEmail', e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Street address
                </label>
                <input
                  type="text"
                  value={content.contactAddress}
                  onChange={(e) => updateContent('contactAddress', e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Operating hours
                </label>
                <input
                  type="text"
                  value={content.openingHours}
                  onChange={(e) => updateContent('openingHours', e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
            </fieldset>
          </div>

          {/* Live Preview Frame */}
          <div className="xl:col-span-7 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 text-xs">
              <span className="font-mono text-slate-500 dark:text-slate-400 truncate">
                https://{company.domain}/
              </span>
              <span className="text-slate-500 dark:text-slate-400 shrink-0">
                {dirty ? 'Live preview (unsaved changes)' : 'Live preview (synced)'}
              </span>
            </div>

            <div className="relative bg-white text-slate-900">
              {company.status === 'deactivated' && (
                <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-950/90 text-white p-8 text-center backdrop-blur-[2px]">
                  <div className="h-12 w-12 rounded-full bg-rose-500/20 border border-rose-400/40 flex items-center justify-center mb-4">
                    <Ban className="h-6 w-6 text-rose-300" />
                  </div>
                  <p className="text-[11px] font-mono uppercase tracking-wider text-rose-300">
                    HTTP 402 · Payment Required
                  </p>
                  <h3 className="mt-2 text-xl font-semibold tracking-tight">
                    Website Deactivated
                  </h3>
                  <p className="mt-2 text-sm text-slate-300 max-w-md leading-relaxed">
                    {company.domain} is currently suspended in real time.{' '}
                    {company.deactivatedReason ||
                      'Please settle the outstanding monthly service invoice to restore access.'}
                  </p>
                  {company.deactivatedAt && (
                    <p className="mt-2 text-xs font-mono text-slate-400">
                      Suspended {formatTimestamp(company.deactivatedAt)}
                    </p>
                  )}
                  {permissions.deploy_code && (
                    <button
                      type="button"
                      onClick={() => onReactivateCompany(company.id)}
                      className="mt-5 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-colors"
                    >
                      <Power className="h-3.5 w-3.5" />
                      Reactivate website now
                    </button>
                  )}
                </div>
              )}
              {/* Mocked Site Navbar */}
              <div className="px-6 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4">
                <span className="font-semibold text-sm tracking-tight text-slate-900 whitespace-nowrap">
                  {company.name}
                </span>
                <div className="hidden sm:flex items-center gap-5 text-xs text-slate-600">
                  {headerMenus.slice(0, 5).map((m) => (
                    <span key={m.id} className="whitespace-nowrap">
                      {m.label}
                    </span>
                  ))}
                </div>
              </div>

              {/* Hero Preview */}
              <div className="relative h-64 w-full bg-slate-900 overflow-hidden">
                <SafeImage
                  src={content.heroImage}
                  alt={company.name}
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-black/15" />
                <div className="absolute inset-x-0 bottom-0 p-6">
                  <p className="text-xs text-white/80 mb-1">{content.brandTagline}</p>
                  <h3 className="text-2xl font-semibold text-white leading-tight max-w-lg">
                    {content.heroHeadline}
                  </h3>
                  <p className="text-xs text-white/85 mt-2 max-w-lg leading-relaxed">
                    {content.heroSubheadline}
                  </p>
                  <div className="mt-4">
                    <span
                      className="inline-flex items-center px-4 py-2 rounded-md text-xs font-medium text-white"
                      style={{ backgroundColor: content.accentColor || '#1D4ED8' }}
                    >
                      {content.heroCtaLabel}
                    </span>
                  </div>
                </div>
              </div>

              {/* Visible Sections Preview */}
              <div className="p-6 space-y-5">
                {sections
                  .filter((s) => s.visible && s.type !== 'hero')
                  .map((sec) => (
                    <div
                      key={sec.id}
                      className="pb-5 border-b border-slate-200 last:border-b-0 last:pb-0"
                    >
                      <h4 className="text-sm font-semibold text-slate-900">{sec.title}</h4>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">{sec.body}</p>
                      {sec.items && sec.items.length > 0 && (
                        <ul className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-700">
                          {sec.items.map((item, idx) => (
                            <li
                              key={idx}
                              className="py-1.5 border-b border-slate-100"
                            >
                              {item}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
              </div>

              {/* Contact & Footer Preview */}
              <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600">
                <div>
                  <span className="font-medium text-slate-900">{content.contactPhone}</span>
                  {' · '}
                  <span>{content.contactEmail}</span>
                  <div className="text-slate-500 mt-0.5">
                    {content.contactAddress} · {content.openingHours}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-slate-500">
                  {footerMenus.map((m) => (
                    <a
                      key={m.id}
                      href={sanitizeUrl(m.url)}
                      onClick={(e) => e.preventDefault()}
                      className="hover:text-slate-900"
                    >
                      {m.label}
                    </a>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Sections Builder */}
      {tab === 'sections' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-8 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 divide-y divide-slate-200 dark:divide-slate-800">
            {sections.map((sec, idx) => (
              <div key={sec.id} className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="flex-1 space-y-2">
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono">{String(idx + 1).padStart(2, '0')}</span>
                    <span>·</span>
                    <span className="capitalize">{sec.type} section</span>
                    {!sec.visible && <span>· Hidden from live site</span>}
                  </div>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={sec.title}
                    onChange={(e) => {
                      setSections((prev) =>
                        prev.map((s) => (s.id === sec.id ? { ...s, title: e.target.value } : s))
                      );
                      setDirty(true);
                    }}
                    className="w-full px-3 py-1.5 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:opacity-60"
                  />
                  <textarea
                    rows={2}
                    disabled={!canEdit}
                    value={sec.body}
                    onChange={(e) => {
                      setSections((prev) =>
                        prev.map((s) => (s.id === sec.id ? { ...s, body: e.target.value } : s))
                      );
                      setDirty(true);
                    }}
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:opacity-60"
                  />
                </div>
                {canEdit && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleMoveSection(idx, -1)}
                      disabled={idx === 0}
                      className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
                      aria-label="Move section up"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoveSection(idx, 1)}
                      disabled={idx === sections.length - 1}
                      className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
                      aria-label="Move section down"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSections((prev) =>
                          prev.map((s) => (s.id === sec.id ? { ...s, visible: !s.visible } : s))
                        );
                        setDirty(true);
                      }}
                      className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                      aria-label={sec.visible ? 'Hide section' : 'Show section'}
                    >
                      {sec.visible ? (
                        <Eye className="h-3.5 w-3.5" />
                      ) : (
                        <EyeOff className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSections((prev) => prev.filter((s) => s.id !== sec.id));
                        setDirty(true);
                      }}
                      className="p-1.5 rounded-md text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                      aria-label="Remove section"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </section>

          <form
            onSubmit={handleAddSection}
            className="lg:col-span-4 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 p-5 space-y-3.5 h-fit"
          >
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Add website section
            </h2>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Section type
              </label>
              <select
                disabled={!canEdit}
                value={newSectionType}
                onChange={(e) => setNewSectionType(e.target.value as SiteSection['type'])}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value="story">Featured story</option>
                <option value="services">Services / Offerings</option>
                <option value="testimonials">Testimonials</option>
                <option value="gallery">Gallery</option>
                <option value="contact">Contact strip</option>
                <option value="newsletter">Newsletter signup</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Section title
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={newSectionTitle}
                onChange={(e) => setNewSectionTitle(e.target.value)}
                placeholder="e.g. Regional Offices"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Copy
              </label>
              <textarea
                rows={3}
                disabled={!canEdit}
                value={newSectionBody}
                onChange={(e) => setNewSectionBody(e.target.value)}
                placeholder="Brief section summary..."
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <button
              type="submit"
              disabled={!canEdit || !newSectionTitle.trim()}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" />
              Add section
            </button>
          </form>
        </div>
      )}

      {/* Tab 3: Navigation & Menus */}
      {tab === 'menus' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-5">
            {(['header', 'footer'] as const).map((loc) => {
              const items = menus.filter((m) => m.location === loc);
              return (
                <section
                  key={loc}
                  className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 overflow-hidden"
                >
                  <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800">
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 capitalize">
                      {loc} navigation
                    </h2>
                  </div>
                  <div className="divide-y divide-slate-200 dark:divide-slate-800">
                    {items.length === 0 ? (
                      <p className="p-5 text-xs text-slate-500 dark:text-slate-400">
                        No {loc} links configured yet.
                      </p>
                    ) : (
                      items.map((item) => (
                        <div
                          key={item.id}
                          className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 flex-1">
                            <input
                              type="text"
                              disabled={!canEdit}
                              value={item.label}
                              onChange={(e) => {
                                setMenus((prev) =>
                                  prev.map((m) =>
                                    m.id === item.id ? { ...m, label: e.target.value } : m
                                  )
                                );
                                setDirty(true);
                              }}
                              className="px-2.5 py-1.5 text-sm font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 w-44"
                            />
                            <input
                              type="text"
                              disabled={!canEdit}
                              value={item.url}
                              onChange={(e) => {
                                setMenus((prev) =>
                                  prev.map((m) =>
                                    m.id === item.id ? { ...m, url: e.target.value } : m
                                  )
                                );
                                setDirty(true);
                              }}
                              className="px-2.5 py-1.5 text-xs font-mono rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 flex-1"
                            />
                          </div>
                          {canEdit && (
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleMoveMenu(item.id, -1)}
                                className="p-1.5 rounded text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                                aria-label="Move link up"
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleMoveMenu(item.id, 1)}
                                className="p-1.5 rounded text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                                aria-label="Move link down"
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setMenus((prev) => prev.filter((m) => m.id !== item.id));
                                  setDirty(true);
                                }}
                                className="p-1.5 rounded text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                                aria-label="Delete link"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </section>
              );
            })}
          </div>

          <form
            onSubmit={handleAddMenu}
            className="lg:col-span-4 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 p-5 space-y-3.5 h-fit"
          >
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Add menu item
            </h2>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Location
              </label>
              <select
                disabled={!canEdit}
                value={newMenuLocation}
                onChange={(e) => setNewMenuLocation(e.target.value as 'header' | 'footer')}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value="header">Header navigation</option>
                <option value="footer">Footer links</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Label
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={newMenuLabel}
                onChange={(e) => setNewMenuLabel(e.target.value)}
                placeholder="e.g. Careers"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Path or URL
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={newMenuUrl}
                onChange={(e) => setNewMenuUrl(e.target.value)}
                placeholder="/careers or https://..."
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <button
              type="submit"
              disabled={!canEdit || !newMenuLabel.trim() || !newMenuUrl.trim()}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" />
              Add link
            </button>
          </form>
        </div>
      )}

      {/* Tab 4: SEO & Metadata */}
      {tab === 'seo' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              SEO metadata & indexing
            </h2>
            <fieldset disabled={!permissions.manage_seo} className="space-y-4 disabled:opacity-70">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <label className="font-medium text-slate-700 dark:text-slate-300">
                    Meta title
                  </label>
                  <span
                    className={`font-mono tabular-nums ${
                      seo.title.length > 60 ? 'text-amber-600' : 'text-slate-400'
                    }`}
                  >
                    {seo.title.length}/60 chars
                  </span>
                </div>
                <input
                  type="text"
                  value={seo.title}
                  onChange={(e) => updateSeo('title', e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <label className="font-medium text-slate-700 dark:text-slate-300">
                    Meta description
                  </label>
                  <span
                    className={`font-mono tabular-nums ${
                      seo.description.length > 160 ? 'text-amber-600' : 'text-slate-400'
                    }`}
                  >
                    {seo.description.length}/160 chars
                  </span>
                </div>
                <textarea
                  rows={3}
                  value={seo.description}
                  onChange={(e) => updateSeo('description', e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Canonical URL
                  </label>
                  <input
                    type="text"
                    value={seo.canonicalUrl}
                    onChange={(e) => updateSeo('canonicalUrl', e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Open Graph title
                  </label>
                  <input
                    type="text"
                    value={seo.ogTitle}
                    onChange={(e) => updateSeo('ogTitle', e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-6 pt-1 text-xs">
                <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={seo.indexable}
                    onChange={(e) => updateSeo('indexable', e.target.checked)}
                    className="rounded border-slate-300 text-blue-700"
                  />
                  Allow search engines to index
                </label>
                <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={seo.includeInSitemap}
                    onChange={(e) => updateSeo('includeInSitemap', e.target.checked)}
                    className="rounded border-slate-300 text-blue-700"
                  />
                  Include in XML sitemap
                </label>
              </div>
            </fieldset>
          </div>

          <div className="lg:col-span-5 space-y-4">
            <section className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 p-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-3">
                Search result preview
              </p>
              <div className="space-y-1">
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono truncate">
                  {seo.canonicalUrl || `https://${company.domain}/`}
                </p>
                <p className="text-base font-medium text-blue-700 dark:text-blue-400 leading-snug">
                  {seo.title || company.name}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {seo.description}
                </p>
              </div>
            </section>

            <section className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 overflow-hidden">
              <div className="h-32 w-full bg-slate-100 dark:bg-slate-800">
                <SafeImage
                  src={seo.ogImage || content.heroImage}
                  alt={seo.ogTitle}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="p-4">
                <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  {company.domain}
                </p>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                  {seo.ogTitle}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                  {seo.description}
                </p>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* Tab 5: Deployments & Backups */}
      {tab === 'backups' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          {/* Backups */}
          <section className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Backups & restore points
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Restore any prior snapshot to revert content, sections, menus, and SEO metadata.
              </p>
              {permissions.manage_backups && (
                <div className="mt-3 flex items-center gap-2">
                  <input
                    type="text"
                    value={backupLabel}
                    onChange={(e) => setBackupLabel(e.target.value)}
                    placeholder="Snapshot label (optional)"
                    className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      onCreateBackup(
                        company.id,
                        backupLabel.trim() || `Manual snapshot v${company.version}`
                      );
                      setBackupLabel('');
                    }}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 whitespace-nowrap"
                  >
                    Create backup
                  </button>
                </div>
              )}
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {companyBackups.length === 0 ? (
                <p className="p-5 text-xs text-slate-500 dark:text-slate-400">
                  No snapshots saved yet.
                </p>
              ) : (
                companyBackups.map((bk) => (
                  <div
                    key={bk.id}
                    className="px-5 py-3.5 flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {bk.label}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                        {bk.triggerType.replace('_', ' ')} · {bk.sizeKb} KB ·{' '}
                        {formatTimestamp(bk.createdAt)}
                      </p>
                    </div>
                    {permissions.manage_backups && (
                      <button
                        type="button"
                        onClick={() => onRestoreBackup(company.id, bk.id)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                      >
                        <ArchiveRestore className="h-3.5 w-3.5" />
                        Restore
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Deployments */}
          <section className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Deployments
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Trigger authorized builds via {connectorLabel(company.connector.type)}.
              </p>
              {permissions.deploy_code && (
                <div className="mt-3 flex items-center gap-2">
                  <input
                    type="text"
                    value={deployMsg}
                    onChange={(e) => setDeployMsg(e.target.value)}
                    placeholder="Release note (e.g. Deploy banner update)"
                    className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      onTriggerDeploy(
                        company.id,
                        deployMsg.trim() || `Manual production deploy v${company.version}`
                      );
                      setDeployMsg('');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-blue-700 hover:bg-blue-800 text-white whitespace-nowrap"
                  >
                    <Rocket className="h-3.5 w-3.5" />
                    Deploy update
                  </button>
                </div>
              )}
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {companyDeploys.length === 0 ? (
                <p className="p-5 text-xs text-slate-500 dark:text-slate-400">
                  No deployments recorded for this site yet.
                </p>
              ) : (
                companyDeploys.map((dep) => (
                  <div
                    key={dep.id}
                    className="px-5 py-3.5 flex items-start justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {dep.message}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                        {dep.commitRef} · {dep.durationSec}s · {formatTimestamp(dep.createdAt)}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-medium whitespace-nowrap ${
                        dep.status === 'succeeded'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : dep.status === 'failed'
                            ? 'text-red-700 dark:text-red-400'
                            : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {dep.status === 'succeeded'
                        ? 'Succeeded'
                        : dep.status === 'failed'
                          ? 'Failed'
                          : 'Running'}
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {/* Tab 6: Connector Settings */}
      {tab === 'connector' && (
        <div className="space-y-6 max-w-4xl">
          <section className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 p-5 space-y-5">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Authorized outbound webhook connector
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Every publish, deployment, deactivation, reactivation, and handshake check dispatches a signed HTTP POST (<span className="font-mono">X-WebControl-Signature</span>) from the backend to this URL.
              </p>
            </div>

            <dl className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <dt className="text-xs text-slate-500 dark:text-slate-400">Adapter type</dt>
                <dd className="font-medium text-slate-900 dark:text-slate-100">
                  {connectorLabel(company.connector.type)} · agent {company.connector.version}
                </dd>
              </div>
              <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <dt className="text-xs text-slate-500 dark:text-slate-400 shrink-0">
                  Endpoint URL
                </dt>
                <dd className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1 sm:max-w-lg">
                  <input
                    type="url"
                    disabled={!permissions.deploy_code}
                    value={endpointDraft}
                    onChange={(e) => setEndpointDraft(e.target.value)}
                    placeholder="https://your-site.co.za/api/webcontrol"
                    className="flex-1 px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:opacity-60"
                  />
                  {permissions.deploy_code && (
                    <button
                      type="button"
                      disabled={
                        !endpointDraft.trim() ||
                        endpointDraft.trim() === company.connector.endpointUrl
                      }
                      onClick={() => onUpdateEndpointUrl(company.id, endpointDraft.trim())}
                      className="px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 disabled:opacity-40 whitespace-nowrap"
                    >
                      Save URL
                    </button>
                  )}
                </dd>
              </div>
              <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <dt className="text-xs text-slate-500 dark:text-slate-400">Signing credential</dt>
                <dd className="font-mono text-xs text-slate-800 dark:text-slate-200">
                  {company.connector.maskedToken}
                </dd>
              </div>
              <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <dt className="text-xs text-slate-500 dark:text-slate-400">Publishing policy</dt>
                <dd>
                  <select
                    disabled={!permissions.publish_live}
                    value={company.publishPolicy}
                    onChange={(e) =>
                      onUpdatePolicy(company.id, e.target.value as PublishPolicy)
                    }
                    className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:opacity-60"
                  >
                    <option value="approval_required">Approval required before live publish</option>
                    <option value="auto_publish">Auto-publish authorized updates</option>
                    <option value="hybrid">Hybrid by change type</option>
                  </select>
                </dd>
              </div>
            </dl>

            <div className="flex flex-wrap items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => onTestConnector(company.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Send live webhook ping
              </button>
              {permissions.deploy_code && (
                <button
                  type="button"
                  onClick={() => onRotateToken(company.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  Rotate secret token
                </button>
              )}
            </div>
          </section>

          {/* Direct Netlify API Hosting Control */}
          <NetlifyControlPanel
            company={company}
            canManage={permissions.deploy_code}
            actorName={actorName}
            onSaveSiteId={onUpdateNetlifySiteId}
          />

          {/* Outbound Webhook Delivery Log */}
          <section className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Recent outbound webhook deliveries
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Live HTTP responses returned by your endpoint URL (updates in real time across sessions).
              </p>
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {companyWebhooks.length === 0 ? (
                <p className="p-5 text-xs text-slate-500 dark:text-slate-400">
                  No outbound webhooks sent yet. Save a real endpoint URL (such as a deploy hook or connector URL) and click “Send live webhook ping” to verify.
                </p>
              ) : (
                companyWebhooks.slice(0, 10).map((wh) => (
                  <div key={wh.deliveryId} className="px-5 py-3.5 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 font-mono">
                        <span
                          className={`font-semibold ${
                            wh.status === 'delivered'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : wh.status === 'blocked_ssrf'
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-red-700 dark:text-red-400'
                          }`}
                        >
                          {wh.status === 'delivered'
                            ? `HTTP ${wh.httpStatus}`
                            : wh.status === 'blocked_ssrf'
                              ? 'Blocked (SSRF)'
                              : wh.status === 'timeout'
                                ? 'Timeout'
                                : wh.httpStatus
                                  ? `HTTP ${wh.httpStatus}`
                                  : 'Unreachable'}
                        </span>
                        <span className="text-slate-900 dark:text-slate-100">{wh.event}</span>
                        <span className="text-slate-400 tabular-nums">{wh.latencyMs} ms</span>
                      </div>
                      <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                        {formatTimestamp(wh.timestamp)}
                      </span>
                    </div>
                    <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                      {wh.signaturePreview} · {wh.endpointUrl}
                    </p>
                    {(wh.error || wh.responsePreview) && (
                      <p
                        className={`text-xs ${
                          wh.error
                            ? 'text-red-700 dark:text-red-400'
                            : 'text-slate-600 dark:text-slate-300 font-mono text-[11px]'
                        } break-words`}
                      >
                        {wh.error || wh.responsePreview}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Ready-to-paste client connector snippet */}
          <section className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Client site connection snippet
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {snippetTab === 'static'
                    ? `For websites without a backend — paste one script tag into ${company.domain} to deactivate it in real time.`
                    : `Install this endpoint on ${company.domain} to verify signed webhooks and enforce real-time deactivation (HTTP 402).`}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs">
                  <button
                    type="button"
                    onClick={() => setSnippetTab('static')}
                    className={`px-2.5 py-1 rounded-md font-medium ${
                      snippetTab === 'static'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    Static / No Backend
                  </button>
                  <button
                    type="button"
                    onClick={() => setSnippetTab('node')}
                    className={`px-2.5 py-1 rounded-md font-medium ${
                      snippetTab === 'node'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    Node / Express
                  </button>
                  <button
                    type="button"
                    onClick={() => setSnippetTab('wordpress')}
                    className={`px-2.5 py-1 rounded-md font-medium ${
                      snippetTab === 'wordpress'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    WordPress PHP
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const code =
                      snippetTab === 'static'
                        ? staticGuardSnippet
                        : snippetTab === 'node'
                          ? nodeConnectorSnippet
                          : wpConnectorSnippet;
                    void navigator.clipboard?.writeText(code).then(() => {
                      setCopiedSnippet(true);
                      window.setTimeout(() => setCopiedSnippet(false), 1800);
                    });
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Copy className="h-3.5 w-3.5" />
                  {copiedSnippet ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>
            {snippetTab === 'static' && (
              <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-slate-600 dark:text-slate-400">
                    Public status URL (read-only)
                  </span>
                  <div className="flex items-center gap-2 min-w-0">
                    <code className="text-[11px] font-mono text-slate-800 dark:text-slate-200 truncate max-w-md">
                      {publicStatusUrl}
                    </code>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(publicStatusUrl).then(() => {
                          setCopiedStatusUrl(true);
                          window.setTimeout(() => setCopiedStatusUrl(false), 1800);
                        });
                      }}
                      className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline shrink-0"
                    >
                      {copiedStatusUrl ? 'Copied' : 'Copy URL'}
                    </button>
                  </div>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Checks status on page load and every 15 seconds while the page is open, displaying a suspension notice if deactivated. For unbypassable server-level blocking, use the Node / Express or WordPress webhook snippet instead.
                </p>
              </div>
            )}
            <pre className="p-4 text-[11px] font-mono leading-relaxed bg-slate-950 text-slate-100 overflow-x-auto">
              <code>
                {snippetTab === 'static'
                  ? staticGuardSnippet
                  : snippetTab === 'node'
                    ? nodeConnectorSnippet
                    : wpConnectorSnippet}
              </code>
            </pre>
          </section>
        </div>
      )}
    </div>
  );
};
