import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  RefreshCw,
  Search,
} from 'lucide-react';
import {
  AuditLogEntry,
  Company,
  SecurityAlert,
  SiteStatus,
} from '../../types/webcontrol';
import { connectorLabel, formatRelativeTime } from '../../utils/format';
import { LatencyChart } from '../shared/LatencyChart';
import { StatusText } from '../shared/StatusText';

interface OverviewViewProps {
  companies: Company[];
  alerts: SecurityAlert[];
  auditLogs: AuditLogEntry[];
  openTicketCount: number;
  canPublish: boolean;
  onManageCompany: (id: string) => void;
  onRunFleetCheck: () => void;
  onRunSiteCheck: (id: string) => void;
  onApprovePending: (companyId: string) => void;
  onRejectPending: (companyId: string) => void;
  onNavigateView: (view: 'companies' | 'monitoring' | 'tickets' | 'activity' | 'docs') => void;
}

const CHART_COLORS = ['#1D4ED8', '#0F766E', '#B91C1C', '#7C3AED', '#B45309'];

export const OverviewView: React.FC<OverviewViewProps> = ({
  companies,
  alerts,
  auditLogs,
  openTicketCount,
  canPublish,
  onManageCompany,
  onRunFleetCheck,
  onRunSiteCheck,
  onApprovePending,
  onRejectPending,
  onNavigateView,
}) => {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | SiteStatus>('all');
  const [checkingFleet, setCheckingFleet] = useState(false);

  const onlineCount = companies.filter((c) => c.status === 'online').length;
  const offlineCount = companies.filter((c) => c.status === 'offline').length;
  const deactivatedCount = companies.filter((c) => c.status === 'deactivated').length;
  const openCriticalAlerts = alerts.filter((a) => a.state !== 'resolved').length;
  const pendingApprovals = companies.filter((c) => Boolean(c.pendingChange));

  const avgResponseMs = useMemo(() => {
    const active = companies.filter(
      (c) => c.status !== 'offline' && c.status !== 'deactivated' && c.metrics.responseTimeMs > 0
    );
    if (!active.length) return 0;
    return Math.round(
      active.reduce((sum, c) => sum + c.metrics.responseTimeMs, 0) / active.length
    );
  }, [companies]);

  const filtered = useMemo(() => {
    return companies.filter((c) => {
      const matchesStatus = statusFilter === 'all' || c.status === statusFilter;
      const q = query.trim().toLowerCase();
      const matchesQuery =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.domain.toLowerCase().includes(q) ||
        c.industry.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [companies, query, statusFilter]);

  const chartSeries = useMemo(
    () =>
      companies.slice(0, 5).map((c, idx) => ({
        name: c.domain,
        color: CHART_COLORS[idx % CHART_COLORS.length],
        points: c.metrics.latencyHistory,
      })),
    [companies]
  );

  const handleFleetCheck = () => {
    setCheckingFleet(true);
    onRunFleetCheck();
    setTimeout(() => setCheckingFleet(false), 450);
  };

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Fleet overview
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Monitor availability, review pending updates, and jump into any connected company website.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleFleetCheck}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${checkingFleet ? 'animate-spin' : ''}`} />
            Check all websites
          </button>
        </div>
      </div>

      {/* Flat KPI strip with hairline dividers (no nested cards) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Connected companies</p>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 tabular-nums">
            {companies.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {onlineCount} online · {offlineCount} offline
            {deactivatedCount > 0 ? ` · ${deactivatedCount} suspended` : ''}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Avg. response time</p>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 font-mono tabular-nums">
            {avgResponseMs}
            <span className="text-sm font-sans font-normal text-slate-500 dark:text-slate-400 ml-1">
              ms
            </span>
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Across active online endpoints
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Open security alerts</p>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 tabular-nums">
            {openCriticalAlerts}
          </p>
          <button
            type="button"
            onClick={() => onNavigateView('monitoring')}
            className="mt-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
          >
            Open monitoring & security
          </button>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Open support tickets</p>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 tabular-nums">
            {openTicketCount}
          </p>
          <button
            type="button"
            onClick={() => onNavigateView('tickets')}
            className="mt-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
          >
            {openTicketCount > 0 ? 'Respond to tickets' : 'Clock a new ticket'}
          </button>
        </div>
      </div>

      {/* Managed Websites Directory Table */}
      <section className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Managed websites
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Select a company to edit content, sections, menus, SEO, deployments, or backups.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search company or domain"
                className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30 w-52"
              />
            </div>
            <div className="flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
              {(['all', 'online', 'offline', 'deactivated'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap ${
                    statusFilter === st
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-5 py-2.5 whitespace-nowrap">Company</th>
                <th className="px-4 py-2.5 whitespace-nowrap">Domain & Stack</th>
                <th className="px-4 py-2.5 whitespace-nowrap">Status</th>
                <th className="px-4 py-2.5 text-right whitespace-nowrap">Uptime</th>
                <th className="px-4 py-2.5 text-right whitespace-nowrap">Latency</th>
                <th className="px-4 py-2.5 text-right whitespace-nowrap">SSL</th>
                <th className="px-5 py-2.5 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-10 text-center text-sm text-slate-500 dark:text-slate-400"
                  >
                    No websites match your current filter. Try clearing your search or register a new company.
                  </td>
                </tr>
              ) : (
                filtered.map((company) => (
                  <tr
                    key={company.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="px-5 py-3.5 align-middle">
                      <button
                        type="button"
                        onClick={() => onManageCompany(company.id)}
                        className="text-left group"
                      >
                        <div className="font-medium text-slate-900 dark:text-slate-100 group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors">
                          {company.name}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {company.industry} · v{company.version}
                          {company.pendingChange && ' · Draft pending'}
                        </div>
                      </button>
                    </td>
                    <td className="px-4 py-3.5 align-middle">
                      <div className="font-mono text-xs text-slate-800 dark:text-slate-200">
                        {company.domain}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {connectorLabel(company.connector.type)} · {company.technology}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 align-middle">
                      <StatusText status={company.status} showHttp={company.metrics.httpStatus} />
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-700 dark:text-slate-300 tabular-nums align-middle">
                      {company.metrics.uptimePercent.toFixed(2)}%
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-700 dark:text-slate-300 tabular-nums align-middle">
                      {company.status === 'offline' || company.status === 'deactivated'
                        ? '—'
                        : `${company.metrics.responseTimeMs} ms`}
                    </td>
                    <td
                      className={`px-4 py-3.5 text-right font-mono text-xs tabular-nums align-middle ${
                        company.metrics.sslDaysRemaining <= 21
                          ? 'text-amber-700 dark:text-amber-400 font-medium'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {company.metrics.sslDaysRemaining}d
                    </td>
                    <td className="px-5 py-3.5 text-right align-middle whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onRunSiteCheck(company.id)}
                          className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 px-2 py-1 rounded transition-colors"
                          title="Run uptime check"
                        >
                          Check
                        </button>
                        <button
                          type="button"
                          onClick={() => onManageCompany(company.id)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 px-2 py-1 rounded transition-colors"
                        >
                          Manage
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Bottom 2-column grid: Latency Trend + Approvals / Recent Activity */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <section className="xl:col-span-7 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 p-5 flex flex-col justify-between">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Response time trend (24h)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Measured endpoint latency across connected production domains.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateView('monitoring')}
              className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
            >
              View vitals
            </button>
          </div>
          <LatencyChart series={chartSeries} height={220} />
        </section>

        <section className="xl:col-span-5 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 p-5 flex flex-col gap-5">
          {pendingApprovals.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Awaiting publish approval
                </h2>
                <span className="text-xs font-mono text-amber-700 dark:text-amber-400 tabular-nums">
                  {pendingApprovals.length} pending
                </span>
              </div>
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {pendingApprovals.map((c) => (
                  <div key={c.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                          {c.name}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {c.pendingChange?.summary}
                        </p>
                        <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                          {c.pendingChange?.submittedBy} ·{' '}
                          {c.pendingChange ? formatRelativeTime(c.pendingChange.submittedAt) : ''}
                        </p>
                      </div>
                    </div>
                    <div className="mt-2.5 flex items-center gap-2">
                      {canPublish ? (
                        <>
                          <button
                            type="button"
                            onClick={() => onApprovePending(c.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md bg-blue-700 hover:bg-blue-800 text-white transition-colors"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Approve & publish
                          </button>
                          <button
                            type="button"
                            onClick={() => onRejectPending(c.id)}
                            className="px-2.5 py-1 text-xs font-medium rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          >
                            Discard
                          </button>
                        </>
                      ) : (
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          Requires publish permission to approve
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <hr className="mt-4 border-slate-200 dark:border-slate-800" />
            </div>
          )}

          <div className="flex-1 flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Recent activity
              </h2>
              <button
                type="button"
                onClick={() => onNavigateView('activity')}
                className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
              >
                Full audit log
              </button>
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {auditLogs.slice(0, 4).map((entry) => (
                <div key={entry.id} className="py-2.5 first:pt-0 last:pb-0">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-xs font-medium text-slate-900 dark:text-slate-100">
                      {entry.action}
                    </p>
                    <span className="text-[11px] font-mono text-slate-400 dark:text-slate-500 shrink-0 tabular-nums">
                      {formatRelativeTime(entry.timestamp)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                    {entry.companyName} · {entry.actorName}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
