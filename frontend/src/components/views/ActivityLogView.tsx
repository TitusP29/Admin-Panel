import React, { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import { AuditCategory, AuditLogEntry, Company } from '../../types/webcontrol';
import { downloadTextFile, formatTimestamp, roleLabel } from '../../utils/format';

interface ActivityLogViewProps {
  logs: AuditLogEntry[];
  companies: Company[];
}

const CATEGORIES: ('all' | AuditCategory)[] = [
  'all',
  'content',
  'seo',
  'menu',
  'deployment',
  'backup',
  'security',
  'connector',
  'access',
];

export const ActivityLogView: React.FC<ActivityLogViewProps> = ({
  logs,
  companies,
}) => {
  const [query, setQuery] = useState('');
  const [companyId, setCompanyId] = useState('all');
  const [category, setCategory] = useState<'all' | AuditCategory>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter((entry) => {
      const matchCompany = companyId === 'all' || entry.companyId === companyId;
      const matchCat = category === 'all' || entry.category === category;
      const matchQuery =
        !q ||
        entry.action.toLowerCase().includes(q) ||
        entry.summary.toLowerCase().includes(q) ||
        entry.actorName.toLowerCase().includes(q) ||
        entry.companyName.toLowerCase().includes(q);
      return matchCompany && matchCat && matchQuery;
    });
  }, [logs, query, companyId, category]);

  const handleExportCsv = () => {
    const header = 'Timestamp,Actor,Role,Company,Category,Action,Summary\n';
    const rows = filtered
      .map((l) =>
        [
          l.timestamp,
          l.actorName,
          roleLabel(l.actorRole),
          l.companyName,
          l.category,
          l.action,
          l.summary,
        ]
          .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
          .join(',')
      )
      .join('\n');
    downloadTextFile('webcontrol-audit-log.csv', header + rows, 'text/csv;charset=utf-8');
  };

  const handleExportJson = () => {
    downloadTextFile(
      'webcontrol-audit-log.json',
      JSON.stringify(filtered, null, 2),
      'application/json;charset=utf-8'
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Activity & change history
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Searchable audit trail of content publishes, backups, security events, connector changes, and user actions.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Export JSON
          </button>
        </div>
      </div>

      <section className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search actor, action, or summary"
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>
          <select
            aria-label="Filter by company"
            value={companyId}
            onChange={(e) => setCompanyId(e.target.value)}
            className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          >
            <option value="all">All companies</option>
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by category"
            value={category}
            onChange={(e) => setCategory(e.target.value as 'all' | AuditCategory)}
            className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 capitalize"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'all' ? 'All categories' : cat}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-5 py-2.5 whitespace-nowrap">Timestamp</th>
                <th className="px-4 py-2.5 whitespace-nowrap">Actor</th>
                <th className="px-4 py-2.5 whitespace-nowrap">Company</th>
                <th className="px-4 py-2.5 whitespace-nowrap">Category</th>
                <th className="px-5 py-2.5">Change summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-10 text-center text-sm text-slate-500 dark:text-slate-400"
                  >
                    No activity entries match your filters.
                  </td>
                </tr>
              ) : (
                filtered.map((entry) => (
                  <tr
                    key={entry.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="px-5 py-3 font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap tabular-nums">
                      {formatTimestamp(entry.timestamp)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {entry.actorName}
                      </div>
                      <div className="text-slate-500 dark:text-slate-400">
                        {roleLabel(entry.actorRole)}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {entry.companyName}
                    </td>
                    <td className="px-4 py-3 capitalize text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {entry.category}
                    </td>
                    <td className="px-5 py-3">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {entry.action}
                      </div>
                      <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                        {entry.summary}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
