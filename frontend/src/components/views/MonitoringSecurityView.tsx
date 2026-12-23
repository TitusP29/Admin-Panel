import React, { useState } from 'react';
import { Check, RefreshCw } from 'lucide-react';
import {
  AlertRules,
  Company,
  SecurityAlert,
} from '../../types/webcontrol';
import { formatRelativeTime } from '../../utils/format';
import { LatencyChart } from '../shared/LatencyChart';
import { SeverityText, StatusText } from '../shared/StatusText';

interface MonitoringSecurityViewProps {
  companies: Company[];
  alerts: SecurityAlert[];
  alertRules: AlertRules;
  canManageSecurity: boolean;
  onRunFleetCheck: () => void;
  onRunSiteCheck: (companyId: string) => void;
  onUpdateAlertState: (alertId: string, state: SecurityAlert['state']) => void;
  onUpdateAlertRules: (rules: AlertRules) => void;
  onManageCompany: (companyId: string) => void;
}

const COLORS = ['#1D4ED8', '#0F766E', '#B91C1C', '#7C3AED', '#B45309'];

export const MonitoringSecurityView: React.FC<MonitoringSecurityViewProps> = ({
  companies,
  alerts,
  alertRules,
  canManageSecurity,
  onRunFleetCheck,
  onRunSiteCheck,
  onUpdateAlertState,
  onUpdateAlertRules,
  onManageCompany,
}) => {
  const [alertFilter, setAlertFilter] = useState<'active' | 'resolved' | 'all'>('active');

  const visibleAlerts = alerts.filter((a) => {
    if (alertFilter === 'all') return true;
    if (alertFilter === 'resolved') return a.state === 'resolved';
    return a.state !== 'resolved';
  });

  const companyName = (id: string) =>
    companies.find((c) => c.id === id)?.name || 'Unknown company';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Monitoring & security
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Track availability, Core Web Vitals, SSL expirations, and actionable security findings.
          </p>
        </div>
        <button
          type="button"
          onClick={onRunFleetCheck}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg bg-blue-700 hover:bg-blue-800 text-white transition-colors whitespace-nowrap shrink-0"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Run fleet check
        </button>
      </div>

      {/* Core Web Vitals table */}
      <section className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Performance & Core Web Vitals
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-5 py-2.5">Website</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">TTFB</th>
                <th className="px-4 py-2.5 text-right">LCP</th>
                <th className="px-4 py-2.5 text-right">INP</th>
                <th className="px-4 py-2.5 text-right">CLS</th>
                <th className="px-4 py-2.5 text-right">SSL Expiry</th>
                <th className="px-5 py-2.5 text-right">Check</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              {companies.map((c) => (
                <tr
                  key={c.id}
                  className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <td className="px-5 py-3.5">
                    <button
                      type="button"
                      onClick={() => onManageCompany(c.id)}
                      className="text-left group"
                    >
                      <div className="font-medium text-slate-900 dark:text-slate-100 group-hover:text-blue-700 dark:group-hover:text-blue-400">
                        {c.name}
                      </div>
                      <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
                        {c.domain}
                      </div>
                    </button>
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusText status={c.status} showHttp={c.metrics.httpStatus} />
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                    {c.metrics.ttfbMs} ms
                  </td>
                  <td
                    className={`px-4 py-3.5 text-right font-mono text-xs tabular-nums ${
                      c.metrics.lcpSec > 2.5
                        ? 'text-red-700 dark:text-red-400 font-medium'
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {c.metrics.lcpSec.toFixed(1)} s
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                    {c.metrics.inpMs} ms
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                    {c.metrics.cls.toFixed(2)}
                  </td>
                  <td
                    className={`px-4 py-3.5 text-right font-mono text-xs tabular-nums ${
                      c.metrics.sslDaysRemaining <= alertRules.sslExpiryThresholdDays
                        ? 'text-amber-700 dark:text-amber-400 font-medium'
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {c.metrics.sslDaysRemaining} days
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => onRunSiteCheck(c.id)}
                      className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
                    >
                      Run check
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Security Alerts */}
        <section className="xl:col-span-8 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Security alerts
            </h2>
            <div className="flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
              {(['active', 'resolved', 'all'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setAlertFilter(f)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize transition-colors ${
                    alertFilter === f
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {visibleAlerts.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                No {alertFilter === 'all' ? '' : `${alertFilter} `}security alerts.
              </p>
            ) : (
              visibleAlerts.map((alert) => (
                <div key={alert.id} className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <SeverityText severity={alert.severity} />
                      <span className="text-slate-300 dark:text-slate-700">·</span>
                      <span className="text-slate-500 dark:text-slate-400">
                        {companyName(alert.companyId)}
                      </span>
                      <span className="text-slate-300 dark:text-slate-700">·</span>
                      <span className="text-slate-500 dark:text-slate-400 font-mono">
                        {formatRelativeTime(alert.detectedAt)}
                      </span>
                      <span className="text-slate-300 dark:text-slate-700">·</span>
                      <span className="capitalize text-slate-600 dark:text-slate-300">
                        {alert.state}
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {alert.title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed max-w-2xl">
                      {alert.description}
                    </p>
                  </div>

                  {canManageSecurity && alert.state !== 'resolved' && (
                    <div className="flex items-center gap-2 shrink-0">
                      {alert.state === 'open' && (
                        <button
                          type="button"
                          onClick={() => onUpdateAlertState(alert.id, 'acknowledged')}
                          className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                        >
                          Acknowledge
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onUpdateAlertState(alert.id, 'resolved')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md bg-emerald-700 hover:bg-emerald-800 text-white whitespace-nowrap"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Resolve
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </section>

        {/* Alert Thresholds */}
        <section className="xl:col-span-4 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Notification rules
          </h2>
          <fieldset disabled={!canManageSecurity} className="space-y-4 text-xs disabled:opacity-70">
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <span className="text-slate-700 dark:text-slate-300">
                Alert immediately on downtime
              </span>
              <input
                type="checkbox"
                checked={alertRules.downtimeAlertEnabled}
                onChange={(e) =>
                  onUpdateAlertRules({
                    ...alertRules,
                    downtimeAlertEnabled: e.target.checked,
                  })
                }
                className="rounded border-slate-300 text-blue-700"
              />
            </label>
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <span className="text-slate-700 dark:text-slate-300">
                Notify on pending publish approvals
              </span>
              <input
                type="checkbox"
                checked={alertRules.notifyOnPendingApproval}
                onChange={(e) =>
                  onUpdateAlertRules({
                    ...alertRules,
                    notifyOnPendingApproval: e.target.checked,
                  })
                }
                className="rounded border-slate-300 text-blue-700"
              />
            </label>
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-slate-700 dark:text-slate-300">
                  SSL expiry warning threshold
                </span>
                <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {alertRules.sslExpiryThresholdDays} days
                </span>
              </div>
              <input
                type="range"
                min={7}
                max={60}
                value={alertRules.sslExpiryThresholdDays}
                onChange={(e) =>
                  onUpdateAlertRules({
                    ...alertRules,
                    sslExpiryThresholdDays: Number(e.target.value),
                  })
                }
                className="w-full accent-blue-700"
              />
            </div>
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-slate-700 dark:text-slate-300">
                  High latency warning
                </span>
                <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {alertRules.latencyThresholdMs} ms
                </span>
              </div>
              <input
                type="range"
                min={250}
                max={2000}
                step={50}
                value={alertRules.latencyThresholdMs}
                onChange={(e) =>
                  onUpdateAlertRules({
                    ...alertRules,
                    latencyThresholdMs: Number(e.target.value),
                  })
                }
                className="w-full accent-blue-700"
              />
            </div>
          </fieldset>
        </section>
      </div>

      <section className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 p-5">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
          Endpoint response history
        </h2>
        <LatencyChart
          series={companies.slice(0, 5).map((c, idx) => ({
            name: c.domain,
            color: COLORS[idx % COLORS.length],
            points: c.metrics.latencyHistory,
          }))}
          height={230}
        />
      </section>
    </div>
  );
};
