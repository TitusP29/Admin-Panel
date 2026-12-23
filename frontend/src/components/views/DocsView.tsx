import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Edit3,
  Eye,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import {
  DocKey,
  ProjectRequirements,
  SpecDocument,
} from '../../types/webcontrol';
import { downloadTextFile } from '../../utils/format';
import { MarkdownView } from '../shared/MarkdownView';

interface DocsViewProps {
  docs: Record<DocKey, SpecDocument>;
  requirements: ProjectRequirements;
  onUpdateDoc: (key: DocKey, content: string) => void;
  onApplyRequirements: (req: ProjectRequirements) => void;
  onResetDocs: () => void;
}

const DOC_ORDER: DocKey[] = ['prd', 'srs', 'sad', 'roadmap', 'security'];

const WEBSITE_TYPE_OPTIONS = [
  'WordPress websites',
  'Custom React / Next.js websites',
  'Node.js / Express websites',
  'Headless CMS websites',
  'Static / Git-deployed sites',
  'E-commerce (Shopify / WooCommerce)',
];

const FEATURE_OPTIONS = [
  'Content, images, text and pages',
  'Website sections builder',
  'Navigation and menus',
  'SEO settings and metadata',
  'Deployments and rollbacks',
  'Backups and version restore',
  'Users and permissions (RBAC)',
];

const MONITORING_OPTIONS = [
  'Online / offline availability',
  'Loading speed & Core Web Vitals',
  'SSL certificate expiration',
  'Security headers & connector health',
  'Failed login spikes & audit alerts',
];

export const DocsView: React.FC<DocsViewProps> = ({
  docs,
  requirements,
  onUpdateDoc,
  onApplyRequirements,
  onResetDocs,
}) => {
  const [selectedKey, setSelectedKey] = useState<DocKey | 'requirements'>('prd');
  const [mode, setMode] = useState<'preview' | 'edit'>('preview');
  const [copied, setCopied] = useState(false);
  const [draftReq, setDraftReq] = useState<ProjectRequirements>(requirements);

  const toggleItem = (
    field: 'websiteTypes' | 'managedFeatures' | 'monitoringScope',
    value: string
  ) => {
    setDraftReq((prev) => {
      const exists = prev[field].includes(value);
      return {
        ...prev,
        [field]: exists
          ? prev[field].filter((v) => v !== value)
          : [...prev[field], value],
      };
    });
  };

  const activeDoc = selectedKey !== 'requirements' ? docs[selectedKey] : null;

  const handleCopy = () => {
    if (!activeDoc) return;
    navigator.clipboard?.writeText(activeDoc.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleDownloadAll = () => {
    DOC_ORDER.forEach((k) => {
      downloadTextFile(docs[k].filename, docs[k].content);
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Specification documents
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Read, edit, export, or regenerate all five WebControl Markdown specifications from your requirements.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadAll}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5" />
          Download all 5 (.md)
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Document list sidebar */}
        <nav className="lg:col-span-3 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 divide-y divide-slate-200 dark:divide-slate-800 overflow-hidden">
          {DOC_ORDER.map((key) => {
            const doc = docs[key];
            const isActive = selectedKey === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setSelectedKey(key)}
                className={`w-full text-left px-4 py-3.5 transition-colors ${
                  isActive
                    ? 'bg-blue-50/70 dark:bg-blue-950/30 text-blue-800 dark:text-blue-300'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/50 text-slate-700 dark:text-slate-300'
                }`}
              >
                <div className="text-xs font-mono text-slate-400 dark:text-slate-500">
                  {doc.filename}
                </div>
                <div className="text-sm font-medium mt-0.5 leading-snug">
                  {doc.title}
                </div>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setSelectedKey('requirements')}
            className={`w-full text-left px-4 py-3.5 flex items-start gap-2.5 transition-colors ${
              selectedKey === 'requirements'
                ? 'bg-blue-50/70 dark:bg-blue-950/30 text-blue-800 dark:text-blue-300'
                : 'hover:bg-slate-50 dark:hover:bg-slate-800/50 text-slate-700 dark:text-slate-300'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4 mt-0.5 shrink-0" />
            <div>
              <div className="text-sm font-medium leading-snug">
                Project requirements
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Configure & regenerate specs
              </div>
            </div>
          </button>
        </nav>

        {/* Main document panel */}
        <section className="lg:col-span-9 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 overflow-hidden">
          {selectedKey === 'requirements' ? (
            <div className="p-6 space-y-6">
              <div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  Project requirements questionnaire
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Update the architectural decisions below and regenerate all five Markdown specification documents to match.
                </p>
              </div>

              <div className="space-y-5 text-sm">
                <div>
                  <p className="font-medium text-slate-900 dark:text-slate-100 mb-2">
                    1. How many companies should the platform manage?
                  </p>
                  <div className="flex flex-wrap gap-4 text-xs">
                    <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
                      <input
                        type="radio"
                        checked={draftReq.companyScale === 'unlimited'}
                        onChange={() =>
                          setDraftReq((p) => ({ ...p, companyScale: 'unlimited' }))
                        }
                        className="accent-blue-700"
                      />
                      Multiple companies (unlimited multi-tenant)
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
                      <input
                        type="radio"
                        checked={draftReq.companyScale === 'single'}
                        onChange={() =>
                          setDraftReq((p) => ({ ...p, companyScale: 'single' }))
                        }
                        className="accent-blue-700"
                      />
                      One company only
                    </label>
                  </div>
                </div>

                <div>
                  <p className="font-medium text-slate-900 dark:text-slate-100 mb-2">
                    2. Supported website types
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    {WEBSITE_TYPE_OPTIONS.map((opt) => (
                      <label
                        key={opt}
                        className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300"
                      >
                        <input
                          type="checkbox"
                          checked={draftReq.websiteTypes.includes(opt)}
                          onChange={() => toggleItem('websiteTypes', opt)}
                          className="rounded border-slate-300 text-blue-700"
                        />
                        {opt}
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="font-medium text-slate-900 dark:text-slate-100 mb-2">
                    3. Features you should be able to manage
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    {FEATURE_OPTIONS.map((opt) => (
                      <label
                        key={opt}
                        className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300"
                      >
                        <input
                          type="checkbox"
                          checked={draftReq.managedFeatures.includes(opt)}
                          onChange={() => toggleItem('managedFeatures', opt)}
                          className="rounded border-slate-300 text-blue-700"
                        />
                        {opt}
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="font-medium text-slate-900 dark:text-slate-100 mb-2">
                    4. What should the system monitor?
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    {MONITORING_OPTIONS.map((opt) => (
                      <label
                        key={opt}
                        className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300"
                      >
                        <input
                          type="checkbox"
                          checked={draftReq.monitoringScope.includes(opt)}
                          onChange={() => toggleItem('monitoringScope', opt)}
                          className="rounded border-slate-300 text-blue-700"
                        />
                        {opt}
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="font-medium text-slate-900 dark:text-slate-100 mb-2">
                    5. Who will access the management panel?
                  </p>
                  <div className="space-y-1.5 text-xs">
                    {(
                      [
                        ['super_admin_only', 'Only me (Super Administrator)'],
                        ['admin_and_employees', 'Me and my employees'],
                        ['admin_employees_clients', 'Me, employees and company clients (restricted access)'],
                      ] as const
                    ).map(([val, label]) => (
                      <label
                        key={val}
                        className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300"
                      >
                        <input
                          type="radio"
                          checked={draftReq.accessModel === val}
                          onChange={() => setDraftReq((p) => ({ ...p, accessModel: val }))}
                          className="accent-blue-700"
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="font-medium text-slate-900 dark:text-slate-100 mb-2">
                    6. Should website changes publish automatically?
                  </p>
                  <div className="space-y-1.5 text-xs">
                    {(
                      [
                        ['approval', 'I make changes and approve before publishing'],
                        ['automatic', 'Changes can be published automatically'],
                        ['hybrid', 'Both, depending on the type of change'],
                      ] as const
                    ).map(([val, label]) => (
                      <label
                        key={val}
                        className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300"
                      >
                        <input
                          type="radio"
                          checked={draftReq.publishWorkflow === val}
                          onChange={() =>
                            setDraftReq((p) => ({ ...p, publishWorkflow: val }))
                          }
                          className="accent-blue-700"
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block font-medium text-slate-900 dark:text-slate-100 mb-1.5">
                    7. Technology preferences
                  </label>
                  <textarea
                    rows={3}
                    value={draftReq.techPreferences}
                    onChange={(e) =>
                      setDraftReq((p) => ({ ...p, techPreferences: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    onApplyRequirements(draftReq);
                    setSelectedKey('prd');
                    setMode('preview');
                  }}
                  className="px-4 py-2 text-xs font-medium rounded-lg bg-blue-700 hover:bg-blue-800 text-white"
                >
                  Apply & regenerate all 5 specs
                </button>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Updates PRD, SRS, SAD, ROADMAP, and SECURITY immediately.
                </span>
              </div>
            </div>
          ) : (
            activeDoc && (
              <>
                <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                      docs/{activeDoc.filename} · updated {activeDoc.updatedAt.slice(0, 10)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
                      <button
                        type="button"
                        onClick={() => setMode('preview')}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                          mode === 'preview'
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Preview
                      </button>
                      <button
                        type="button"
                        onClick={() => setMode('edit')}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                          mode === 'edit'
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      {copied ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      {copied ? 'Copied' : 'Copy'}
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadTextFile(activeDoc.filename, activeDoc.content)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download
                    </button>
                    <button
                      type="button"
                      onClick={onResetDocs}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
                      title="Reset documents to defaults"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reset
                    </button>
                  </div>
                </div>

                {mode === 'preview' ? (
                  <div className="p-6 max-w-4xl">
                    <MarkdownView content={activeDoc.content} />
                  </div>
                ) : (
                  <div className="p-4">
                    <textarea
                      aria-label={`Edit ${activeDoc.filename}`}
                      value={activeDoc.content}
                      onChange={(e) => onUpdateDoc(activeDoc.key, e.target.value)}
                      rows={26}
                      className="w-full font-mono text-xs leading-relaxed p-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                    />
                  </div>
                )}
              </>
            )
          )}
        </section>
      </div>
    </div>
  );
};
