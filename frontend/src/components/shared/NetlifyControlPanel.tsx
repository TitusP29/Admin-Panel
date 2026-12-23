import React, { useEffect, useState } from 'react';
import { Power, RefreshCw, Search } from 'lucide-react';
import { Company } from '../../types/webcontrol';

interface NetlifySiteOption {
  id: string;
  name: string;
  domain: string;
  customDomain: string | null;
  url: string;
  disabled: boolean;
  updatedAt: string | null;
}

interface NetlifyControlPanelProps {
  company: Company;
  canManage: boolean;
  actorName: string;
  onSaveSiteId: (companyId: string, netlifySiteId: string) => void;
}

export const NetlifyControlPanel: React.FC<NetlifyControlPanelProps> = ({
  company,
  canManage,
  actorName,
  onSaveSiteId,
}) => {
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [siteIdDraft, setSiteIdDraft] = useState(company.connector.netlifySiteId || '');
  const [sites, setSites] = useState<NetlifySiteOption[]>([]);
  const [busy, setBusy] = useState<'lookup' | 'list' | 'verify' | 'disable' | 'enable' | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: 'ok' | 'warn' | 'err';
    message: string;
  } | null>(null);

  useEffect(() => {
    setSiteIdDraft(company.connector.netlifySiteId || '');
    setFeedback(null);
  }, [company.id, company.connector.netlifySiteId]);

  useEffect(() => {
    let active = true;
    fetch('/api/netlify/status')
      .then((res) => res.json())
      .then((data) => {
        if (active) setConfigured(Boolean(data?.configured));
      })
      .catch(() => {
        if (active) setConfigured(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const currentSiteId = (company.connector.netlifySiteId || '').trim();

  const handleLoadSites = async () => {
    setBusy('list');
    setFeedback(null);
    try {
      const res = await fetch('/api/netlify/sites');
      const data = await res.json();
      if (typeof data?.configured === 'boolean') setConfigured(data.configured);
      if (!res.ok) {
        setFeedback({ tone: 'err', message: data?.error || 'Could not load Netlify sites.' });
        return;
      }
      const list = Array.isArray(data?.sites) ? (data.sites as NetlifySiteOption[]) : [];
      setSites(list);
      setFeedback({
        tone: list.length > 0 ? 'ok' : 'warn',
        message:
          list.length > 0
            ? `Loaded ${list.length} Netlify site${list.length === 1 ? '' : 's'}. Select the matching site below.`
            : 'Connected to Netlify, but no sites were returned for this token.',
      });
    } catch {
      setFeedback({ tone: 'err', message: 'Unable to reach WebControl Netlify route.' });
    } finally {
      setBusy(null);
    }
  };

  const handleLookupByDomain = async () => {
    setBusy('lookup');
    setFeedback(null);
    try {
      const res = await fetch('/api/netlify/sites/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain: company.domain }),
      });
      const data = await res.json();
      if (typeof data?.configured === 'boolean') setConfigured(data.configured);
      if (!res.ok || !data?.site?.id) {
        setFeedback({
          tone: 'warn',
          message: data?.error || `No Netlify site matched ${company.domain}.`,
        });
        return;
      }
      const matched = data.site as NetlifySiteOption;
      setSiteIdDraft(matched.id);
      onSaveSiteId(company.id, matched.id);
      setFeedback({
        tone: 'ok',
        message: `Linked ${matched.name} (${matched.domain}) — currently ${
          matched.disabled ? 'disabled on Netlify' : 'live on Netlify'
        }.`,
      });
    } catch {
      setFeedback({ tone: 'err', message: 'Unable to reach WebControl Netlify route.' });
    } finally {
      setBusy(null);
    }
  };

  const handleVerifyLink = async () => {
    const id = (siteIdDraft || currentSiteId).trim();
    if (!id) return;
    setBusy('verify');
    setFeedback(null);
    try {
      const res = await fetch(`/api/netlify/sites/${encodeURIComponent(id)}`);
      const data = await res.json();
      if (typeof data?.configured === 'boolean') setConfigured(data.configured);
      if (!res.ok || !data?.site) {
        setFeedback({ tone: 'err', message: data?.error || 'Could not verify Netlify Site ID.' });
        return;
      }
      const site = data.site as NetlifySiteOption;
      setFeedback({
        tone: 'ok',
        message: `Verified ${site.name} (${site.domain}) — currently ${
          site.disabled ? 'disabled' : 'live'
        } on Netlify.`,
      });
    } catch {
      setFeedback({ tone: 'err', message: 'Unable to reach WebControl Netlify route.' });
    } finally {
      setBusy(null);
    }
  };

  const handleToggleNetlify = async (action: 'disable' | 'enable') => {
    const id = currentSiteId || siteIdDraft.trim();
    if (!id) {
      setFeedback({ tone: 'warn', message: 'Save or select a Netlify Site ID first.' });
      return;
    }
    setBusy(action);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/netlify/sites/${encodeURIComponent(id)}/${action}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(
            action === 'disable'
              ? {
                  reason:
                    company.deactivatedReason ||
                    `Suspended via WebControl for ${company.domain}`,
                  domain: company.domain,
                  actorName,
                }
              : { domain: company.domain, actorName }
          ),
        }
      );
      const data = await res.json();
      if (typeof data?.configured === 'boolean') setConfigured(data.configured);
      if (!res.ok || !data?.ok) {
        setFeedback({
          tone: 'err',
          message: data?.error || `Failed to ${action} site on Netlify.`,
        });
        return;
      }
      setFeedback({
        tone: 'ok',
        message: data.message || `Site ${action}d on Netlify.`,
      });
    } catch {
      setFeedback({ tone: 'err', message: 'Unable to reach WebControl Netlify route.' });
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Netlify API hosting control
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Link this website to its Netlify Site ID so Deactivate and Reactivate turn the real Netlify site off and on at the server level.
          </p>
        </div>
        <span
          className={`text-[11px] font-medium ${
            configured === true
              ? 'text-emerald-700 dark:text-emerald-400'
              : configured === false
                ? 'text-amber-700 dark:text-amber-400'
                : 'text-slate-400'
          }`}
        >
          {configured === true
            ? 'Token configured'
            : configured === false
              ? 'Token not configured'
              : 'Checking status…'}
        </span>
      </div>

      {configured === false && (
        <div className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
          Add your Netlify Personal Access Token as <span className="font-mono font-semibold">NETLIFY_AUTH_TOKEN</span> in <strong>Settings → Secrets</strong> (server-side only, never exposed in the browser). Once added, click <strong>Auto-match domain</strong> or <strong>Load sites</strong> below.
        </div>
      )}

      <dl className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
        <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <dt className="text-xs text-slate-500 dark:text-slate-400 shrink-0">
            Netlify Site ID
          </dt>
          <dd className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1 sm:max-w-lg">
            <input
              type="text"
              disabled={!canManage}
              value={siteIdDraft}
              onChange={(e) => setSiteIdDraft(e.target.value)}
              placeholder="e.g. a1b2c3d4-e5f6-..."
              className="flex-1 px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:opacity-60"
            />
            {canManage && (
              <button
                type="button"
                disabled={siteIdDraft.trim() === currentSiteId}
                onClick={() => {
                  onSaveSiteId(company.id, siteIdDraft.trim());
                  setFeedback({
                    tone: 'ok',
                    message: siteIdDraft.trim()
                      ? `Saved Netlify Site ID (${siteIdDraft.trim()}).`
                      : 'Unlinked Netlify Site ID.',
                  });
                }}
                className="px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 disabled:opacity-40 whitespace-nowrap"
              >
                Save Site ID
              </button>
            )}
          </dd>
        </div>

        {sites.length > 0 && (
          <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <dt className="text-xs text-slate-500 dark:text-slate-400 shrink-0">
              Select from Netlify
            </dt>
            <dd className="flex-1 sm:max-w-lg">
              <select
                value={siteIdDraft}
                onChange={(e) => {
                  const val = e.target.value;
                  setSiteIdDraft(val);
                  if (val && canManage) {
                    onSaveSiteId(company.id, val);
                  }
                }}
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value="">Choose a Netlify site…</option>
                {sites.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} — {s.domain} ({s.disabled ? 'disabled' : 'live'})
                  </option>
                ))}
              </select>
            </dd>
          </div>
        )}
      </dl>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => void handleLookupByDomain()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
        >
          <Search className="h-3.5 w-3.5" />
          {busy === 'lookup' ? 'Matching…' : 'Auto-match domain'}
        </button>
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => void handleLoadSites()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          {busy === 'list' ? 'Loading…' : 'Load sites'}
        </button>
        {currentSiteId && (
          <>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void handleVerifyLink()}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
            >
              {busy === 'verify' ? 'Checking…' : 'Verify on Netlify'}
            </button>
            {canManage && (
              <>
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => void handleToggleNetlify('disable')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-950/50 disabled:opacity-50"
                >
                  <Power className="h-3.5 w-3.5" />
                  {busy === 'disable' ? 'Disabling…' : 'Disable on Netlify'}
                </button>
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => void handleToggleNetlify('enable')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/50 disabled:opacity-50"
                >
                  <Power className="h-3.5 w-3.5" />
                  {busy === 'enable' ? 'Enabling…' : 'Enable on Netlify'}
                </button>
              </>
            )}
          </>
        )}
      </div>

      {feedback && (
        <p
          className={`text-xs ${
            feedback.tone === 'ok'
              ? 'text-emerald-700 dark:text-emerald-400'
              : feedback.tone === 'warn'
                ? 'text-amber-700 dark:text-amber-400'
                : 'text-red-700 dark:text-red-400'
          }`}
        >
          {feedback.message}
        </p>
      )}
    </section>
  );
};
