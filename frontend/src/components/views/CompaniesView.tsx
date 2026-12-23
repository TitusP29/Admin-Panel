import React, { useState } from 'react';
import {
  ArrowRight,
  Ban,
  CheckCircle2,
  KeyRound,
  Plus,
  Power,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import {
  Company,
  ConnectorType,
  PublishPolicy,
} from '../../types/webcontrol';
import { BANNER_GALLERY } from '../../data/seedData';
import { connectorLabel, formatRelativeTime, policyLabel } from '../../utils/format';
import { SafeImage, StatusText } from '../shared/StatusText';

interface CompaniesViewProps {
  companies: Company[];
  canManage: boolean;
  onAddCompany: (input: {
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
  }) => void;
  onDeleteCompany: (id: string) => void;
  onDeactivateCompany: (id: string, reason: string, createTicketAndEmail: boolean) => void;
  onReactivateCompany: (id: string) => void;
  onManageCompany: (id: string) => void;
  onTestConnector: (id: string) => void;
  onRotateToken: (id: string) => void;
}

export const CompaniesView: React.FC<CompaniesViewProps> = ({
  companies,
  canManage,
  onAddCompany,
  onDeleteCompany,
  onDeactivateCompany,
  onReactivateCompany,
  onManageCompany,
  onTestConnector,
  onRotateToken,
}) => {
  const [showAdd, setShowAdd] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deactivateTargetId, setDeactivateTargetId] = useState<string | null>(null);
  const [deactivateReason, setDeactivateReason] = useState(
    'Unpaid monthly website hosting & management invoice'
  );
  const [autoClockTicket, setAutoClockTicket] = useState(true);
  const [name, setName] = useState('');
  const [industry, setIndustry] = useState('');
  const [domain, setDomain] = useState('');
  const [technology, setTechnology] = useState('WordPress 6.7');
  const [hostingRegion, setHostingRegion] = useState('Cape Town (af-south-1)');
  const [connectorType, setConnectorType] = useState<ConnectorType>('wordpress_rest');
  const [endpointUrl, setEndpointUrl] = useState('');
  const [publishPolicy, setPublishPolicy] = useState<PublishPolicy>('hybrid');
  const [monthlyFeeZar, setMonthlyFeeZar] = useState(2500);
  const [heroImage, setHeroImage] = useState(BANNER_GALLERY[0].url);
  const [formError, setFormError] = useState('');

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !domain.trim()) {
      setFormError('Company name and domain are required.');
      return;
    }
    const cleanDomain = domain.trim().replace(/^https?:\/\//, '').replace(/\/+$/, '');
    onAddCompany({
      name: name.trim(),
      industry: industry.trim() || 'General Business',
      domain: cleanDomain,
      technology: technology.trim() || 'Custom Web App',
      hostingRegion: hostingRegion.trim() || 'Johannesburg (af-south-1)',
      connectorType,
      endpointUrl: endpointUrl.trim() || `https://${cleanDomain}/api/webcontrol`,
      publishPolicy,
      heroImage,
      monthlyFeeZar: Number(monthlyFeeZar) || 2500,
    });
    setName('');
    setIndustry('');
    setDomain('');
    setEndpointUrl('');
    setFormError('');
    setShowAdd(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Companies & connectors
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Register client tenants and maintain authorized API, SDK, CMS, or deployment webhook connections.
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-blue-700 hover:bg-blue-800 text-white transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            Add website
          </button>
        )}
      </div>

      {/* Company cards grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {companies.map((company) => (
          <article
            key={company.id}
            className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 overflow-hidden flex flex-col"
          >
            <div className="relative h-40 w-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <SafeImage
                src={company.content.heroImage}
                alt={`${company.name} website preview`}
                fallbackTitle={company.domain}
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-transparent" />
              <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-white leading-tight">
                    {company.name}
                  </h2>
                  <p className="text-xs font-mono text-slate-200 mt-0.5">
                    {company.domain}
                  </p>
                </div>
              </div>
            </div>

            <div className="p-5 flex-1 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-500 dark:text-slate-400">
                    {company.industry} · {company.technology}
                  </span>
                  <StatusText status={company.status} />
                </div>

                <dl className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                  <div className="py-2 flex items-center justify-between gap-2">
                    <dt className="text-slate-500 dark:text-slate-400">Monthly billing</dt>
                    <dd
                      className={`font-medium tabular-nums ${
                        company.billingStatus === 'suspended'
                          ? 'text-rose-700 dark:text-rose-400'
                          : company.billingStatus === 'overdue'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      R{company.monthlyFeeZar.toLocaleString('en-ZA')}/mo ·{' '}
                      {company.billingStatus === 'suspended'
                        ? 'Suspended'
                        : company.billingStatus === 'overdue'
                          ? 'Overdue'
                          : 'Paid'}
                    </dd>
                  </div>
                  <div className="py-2 flex items-center justify-between gap-2">
                    <dt className="text-slate-500 dark:text-slate-400">Connector</dt>
                    <dd className="text-slate-800 dark:text-slate-200 font-medium">
                      {connectorLabel(company.connector.type)}
                    </dd>
                  </div>
                  <div className="py-2 flex items-center justify-between gap-2">
                    <dt className="text-slate-500 dark:text-slate-400">Publish policy</dt>
                    <dd className="text-slate-800 dark:text-slate-200">
                      {policyLabel(company.publishPolicy)}
                    </dd>
                  </div>
                  <div className="py-2 flex items-center justify-between gap-2">
                    <dt className="text-slate-500 dark:text-slate-400">Token</dt>
                    <dd className="font-mono text-slate-700 dark:text-slate-300">
                      {company.connector.maskedToken}
                    </dd>
                  </div>
                  <div className="py-2 flex items-center justify-between gap-2">
                    <dt className="text-slate-500 dark:text-slate-400">Handshake</dt>
                    <dd className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-300">
                      {company.connector.verified && (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                      )}
                      {company.connector.verified
                        ? `Verified ${formatRelativeTime(company.connector.lastVerifiedAt)}`
                        : 'Unverified'}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onTestConnector(company.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    title="Verify connector handshake"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Test
                  </button>
                  {canManage && (
                    <>
                      {company.status === 'deactivated' ? (
                        <button
                          type="button"
                          onClick={() => onReactivateCompany(company.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 transition-colors"
                          title="Reactivate website immediately"
                        >
                          <Power className="h-3.5 w-3.5" />
                          Reactivate
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setDeactivateTargetId(company.id);
                            setDeactivateReason(
                              'Unpaid monthly website hosting & management invoice'
                            );
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                          title="Deactivate website immediately"
                        >
                          <Ban className="h-3.5 w-3.5" />
                          Deactivate
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onRotateToken(company.id)}
                        className="inline-flex items-center p-1.5 text-xs rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        title="Rotate connector token"
                        aria-label={`Rotate token for ${company.name}`}
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(company.id)}
                        className="inline-flex items-center p-1.5 text-xs rounded-md text-slate-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                        aria-label={`Delete ${company.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onManageCompany(company.id)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white transition-colors whitespace-nowrap"
                >
                  Open workspace
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>

      {/* Authorized Connection Architecture note */}
      <section className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 p-5">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Supported authorized connection methods
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-3xl leading-relaxed">
          A central dashboard cannot automatically modify third-party websites on the internet. Each connected website installs or authorizes one of the adapters below with scoped credentials and signed payloads.
        </p>
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 text-xs">
          <div>
            <p className="font-semibold text-slate-900 dark:text-slate-100">WordPress REST</p>
            <p className="text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              Dedicated plugin bridge authenticating via scoped application credentials for pages, sections, and SEO.
            </p>
          </div>
          <div>
            <p className="font-semibold text-slate-900 dark:text-slate-100">WebControl SDK</p>
            <p className="text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              Lightweight package for React, Next.js, and Node.js apps consuming signed content manifests in real time.
            </p>
          </div>
          <div>
            <p className="font-semibold text-slate-900 dark:text-slate-100">Headless CMS</p>
            <p className="text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              Proxies structured edits to Sanity, Strapi, or Contentful APIs using tenant-isolated tokens.
            </p>
          </div>
          <div>
            <p className="font-semibold text-slate-900 dark:text-slate-100">Git Webhook</p>
            <p className="text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              Commits content updates to a target branch and triggers Vercel, Netlify, or Render deployments.
            </p>
          </div>
        </div>
      </section>

      {/* Register Company Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Add new website
              </h2>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="p-1 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
              {formError && (
                <p className="text-xs text-red-700 dark:text-red-400 font-medium">
                  {formError}
                </p>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Company name
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. SolarPeak Energy"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Industry
                  </label>
                  <input
                    type="text"
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                    placeholder="e.g. Renewable Energy"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Primary domain
                  </label>
                  <input
                    type="text"
                    value={domain}
                    onChange={(e) => setDomain(e.target.value)}
                    placeholder="solarpeak.co.za"
                    className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Website technology
                  </label>
                  <input
                    type="text"
                    value={technology}
                    onChange={(e) => setTechnology(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Connector adapter
                  </label>
                  <select
                    value={connectorType}
                    onChange={(e) => setConnectorType(e.target.value as ConnectorType)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                  >
                    <option value="wordpress_rest">WordPress REST</option>
                    <option value="webcontrol_sdk">WebControl SDK</option>
                    <option value="headless_cms">Headless CMS</option>
                    <option value="git_webhook">Git Webhook</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Publishing policy
                  </label>
                  <select
                    value={publishPolicy}
                    onChange={(e) => setPublishPolicy(e.target.value as PublishPolicy)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                  >
                    <option value="approval_required">Approval required</option>
                    <option value="auto_publish">Auto-publish</option>
                    <option value="hybrid">Hybrid by change type</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Hosting region
                  </label>
                  <input
                    type="text"
                    value={hostingRegion}
                    onChange={(e) => setHostingRegion(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Connector endpoint URL
                  </label>
                  <input
                    type="text"
                    value={endpointUrl}
                    onChange={(e) => setEndpointUrl(e.target.value)}
                    placeholder="https://domain.co.za/api/webcontrol"
                    className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Monthly service fee (ZAR)
                </label>
                <input
                  type="number"
                  min={0}
                  step={50}
                  value={monthlyFeeZar}
                  onChange={(e) => setMonthlyFeeZar(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                  Initial homepage banner
                </label>
                <div className="grid grid-cols-3 gap-2.5">
                  {BANNER_GALLERY.map((item) => (
                    <button
                      key={item.url}
                      type="button"
                      onClick={() => setHeroImage(item.url)}
                      className={`rounded-lg overflow-hidden border-2 transition-colors ${
                        heroImage === item.url
                          ? 'border-blue-700'
                          : 'border-transparent hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <SafeImage
                        src={item.url}
                        alt={item.label}
                        className="h-16 w-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="px-3.5 py-2 text-xs font-medium rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium rounded-lg bg-blue-700 hover:bg-blue-800 text-white transition-colors"
                >
                  Add website
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Deactivate for Non-Payment Modal */}
      {deactivateTargetId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xl space-y-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Deactivate website immediately?
              </h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                This suspends the website in real time across every active dashboard session and replaces the live preview with a suspension notice until payment is settled.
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
                onClick={() => setDeactivateTargetId(null)}
                className="px-3.5 py-2 text-xs font-medium rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeactivateCompany(
                    deactivateTargetId,
                    deactivateReason.trim() || 'Unpaid monthly service invoice',
                    autoClockTicket
                  );
                  setDeactivateTargetId(null);
                }}
                className="px-3.5 py-2 text-xs font-medium rounded-lg bg-rose-700 hover:bg-rose-800 text-white transition-colors"
              >
                Deactivate now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete confirmation modal */}
      {confirmDeleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4">
          <div className="w-full max-w-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xl">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Delete website permanently?
            </h3>
            <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
              This removes the company website, snapshots, and connector profile in real time.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="px-3.5 py-2 text-xs font-medium rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteCompany(confirmDeleteId);
                  setConfirmDeleteId(null);
                }}
                className="px-3.5 py-2 text-xs font-medium rounded-lg bg-red-600 hover:bg-red-700 text-white transition-colors"
              >
                Delete website
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
