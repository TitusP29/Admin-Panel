import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { serverEnv } from '../config/env.ts';
import { isDatabaseConnected } from '../config/db.ts';
import { AuditLogModel } from '../models/index.ts';
import { normalizeDomain } from '../utils/siteStatusRegistry.ts';

export const netlifyRouter = Router();

const NETLIFY_API_BASE = 'https://api.netlify.com/api/v1';
const NETLIFY_TIMEOUT_MS = 10_000;
const SITE_ID_REGEX = /^[a-zA-Z0-9._-]{4,120}$/;

const disableSchema = z.object({
  reason: z.string().trim().min(1).max(200).default('Unpaid monthly website hosting invoice'),
  domain: z.string().trim().max(180).optional(),
  actorName: z.string().trim().max(120).optional(),
});

const enableSchema = z.object({
  domain: z.string().trim().max(180).optional(),
  actorName: z.string().trim().max(120).optional(),
});

interface NetlifyRawSite {
  id?: string;
  site_id?: string;
  name?: string;
  default_domain?: string;
  custom_domain?: string | null;
  domain_aliases?: string[];
  ssl_url?: string;
  url?: string;
  disabled?: boolean;
  updated_at?: string;
}

export interface NetlifySiteSummary {
  id: string;
  name: string;
  domain: string;
  customDomain: string | null;
  url: string;
  disabled: boolean;
  updatedAt: string | null;
}

function getNetlifyToken(): string {
  return process.env.NETLIFY_AUTH_TOKEN || serverEnv.netlify.authToken || '';
}

function summarizeSite(raw: NetlifyRawSite): NetlifySiteSummary | null {
  const id = typeof raw.id === 'string' && raw.id ? raw.id : raw.site_id;
  if (!id || !SITE_ID_REGEX.test(id)) return null;
  const fallbackDomain = raw.name ? `${raw.name}.netlify.app` : '';
  const domain = raw.custom_domain || raw.default_domain || fallbackDomain;
  return {
    id,
    name: typeof raw.name === 'string' ? raw.name : id,
    domain,
    customDomain: raw.custom_domain || null,
    url: raw.ssl_url || raw.url || (domain ? `https://${domain}` : ''),
    disabled: Boolean(raw.disabled),
    updatedAt: typeof raw.updated_at === 'string' ? raw.updated_at : null,
  };
}

async function callNetlifyApi(
  apiPath: string,
  options: { method: 'GET' | 'PUT'; token: string }
): Promise<globalThis.Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), NETLIFY_TIMEOUT_MS);
  try {
    return await fetch(`${NETLIFY_API_BASE}${apiPath}`, {
      method: options.method,
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${options.token}`,
        Accept: 'application/json',
        'User-Agent': 'WebControl-Netlify/1.0',
      },
    });
  } finally {
    clearTimeout(timeoutId);
  }
}

function mapNetlifyError(status: number): string {
  if (status === 401) {
    return 'Netlify rejected the token (HTTP 401). Check NETLIFY_AUTH_TOKEN in Settings -> Secrets.';
  }
  if (status === 403) {
    return 'Your Netlify token does not have permission for this site (HTTP 403).';
  }
  if (status === 404) {
    return 'Netlify site ID was not found (HTTP 404). Verify the Site ID in Connector settings.';
  }
  if (status === 422) {
    return 'Netlify could not apply that state change (HTTP 422).';
  }
  return `Netlify API responded with HTTP ${status}.`;
}

/**
 * Boolean configuration status only — never exposes NETLIFY_AUTH_TOKEN.
 */
netlifyRouter.get('/status', (_req: Request, res: Response) => {
  res.json({
    configured: Boolean(getNetlifyToken()),
  });
});

/**
 * Lists sites accessible to the configured server-side Netlify Personal Access Token.
 */
netlifyRouter.get('/sites', async (_req: Request, res: Response) => {
  const token = getNetlifyToken();
  if (!token) {
    res.status(503).json({
      error: 'NETLIFY_AUTH_TOKEN is not configured on the server yet. Add it in Settings -> Secrets.',
      configured: false,
      sites: [],
    });
    return;
  }

  try {
    const upstream = await callNetlifyApi('/sites?per_page=100&sort_by=updated_at', {
      method: 'GET',
      token,
    });

    if (!upstream.ok) {
      res.status(upstream.status >= 400 && upstream.status < 500 ? upstream.status : 502).json({
        error: mapNetlifyError(upstream.status),
        configured: true,
        sites: [],
      });
      return;
    }

    const rawSites = (await upstream.json()) as NetlifyRawSite[];
    const sites = Array.isArray(rawSites)
      ? rawSites.map(summarizeSite).filter((s): s is NetlifySiteSummary => s !== null)
      : [];

    res.json({ configured: true, sites });
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === 'AbortError';
    res.status(502).json({
      error: isTimeout
        ? 'Netlify API request timed out. Please try again.'
        : 'Unable to reach the Netlify API right now.',
      configured: true,
      sites: [],
    });
  }
});

/**
 * Checks a single Netlify site by Site ID to verify link status.
 */
netlifyRouter.get('/sites/:siteId', async (req: Request, res: Response) => {
  const siteId = String(req.params.siteId || '').trim();
  if (!SITE_ID_REGEX.test(siteId)) {
    res.status(400).json({ error: 'Invalid Netlify Site ID format.' });
    return;
  }

  const token = getNetlifyToken();
  if (!token) {
    res.status(503).json({
      error: 'NETLIFY_AUTH_TOKEN is not configured on the server yet. Add it in Settings -> Secrets.',
      configured: false,
    });
    return;
  }

  try {
    const upstream = await callNetlifyApi(`/sites/${encodeURIComponent(siteId)}`, {
      method: 'GET',
      token,
    });
    if (!upstream.ok) {
      res.status(upstream.status >= 400 && upstream.status < 500 ? upstream.status : 502).json({
        error: mapNetlifyError(upstream.status),
        configured: true,
      });
      return;
    }
    const raw = (await upstream.json()) as NetlifyRawSite;
    const site = summarizeSite(raw);
    if (!site) {
      res.status(502).json({ error: 'Unexpected response from Netlify API.' });
      return;
    }
    res.json({ configured: true, site });
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === 'AbortError';
    res.status(502).json({
      error: isTimeout
        ? 'Netlify API request timed out.'
        : 'Unable to reach the Netlify API right now.',
      configured: true,
    });
  }
});

/**
 * Matches a domain against the user's Netlify sites to auto-discover its Site ID.
 */
netlifyRouter.post('/sites/lookup', async (req: Request, res: Response) => {
  const rawDomain = typeof req.body?.domain === 'string' ? req.body.domain : '';
  const targetDomain = normalizeDomain(rawDomain);
  if (!targetDomain) {
    res.status(400).json({ error: 'Valid domain name is required.' });
    return;
  }

  const token = getNetlifyToken();
  if (!token) {
    res.status(503).json({
      error: 'NETLIFY_AUTH_TOKEN is not configured on the server yet. Add it in Settings -> Secrets.',
      configured: false,
    });
    return;
  }

  try {
    const upstream = await callNetlifyApi('/sites?per_page=100&sort_by=updated_at', {
      method: 'GET',
      token,
    });
    if (!upstream.ok) {
      res.status(upstream.status >= 400 && upstream.status < 500 ? upstream.status : 502).json({
        error: mapNetlifyError(upstream.status),
        configured: true,
      });
      return;
    }
    const rawSites = (await upstream.json()) as NetlifyRawSite[];
    const match = Array.isArray(rawSites)
      ? rawSites.find((site) => {
          const candidates = [
            site.custom_domain,
            site.default_domain,
            site.name ? `${site.name}.netlify.app` : null,
            ...(Array.isArray(site.domain_aliases) ? site.domain_aliases : []),
          ];
          return candidates.some(
            (c) => typeof c === 'string' && normalizeDomain(c) === targetDomain
          );
        })
      : undefined;

    if (!match) {
      res.status(404).json({
        error: `No Netlify site matched ${targetDomain}. Paste the Site ID manually or select from your sites.`,
        configured: true,
      });
      return;
    }

    res.json({ configured: true, site: summarizeSite(match) });
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === 'AbortError';
    res.status(502).json({
      error: isTimeout
        ? 'Netlify API request timed out.'
        : 'Unable to reach the Netlify API right now.',
      configured: true,
    });
  }
});

/**
 * Disables a live site directly on Netlify (PUT /api/v1/sites/{site_id}/disable?reason=...).
 */
netlifyRouter.post('/sites/:siteId/disable', async (req: Request, res: Response) => {
  const siteId = String(req.params.siteId || '').trim();
  if (!SITE_ID_REGEX.test(siteId)) {
    res.status(400).json({ error: 'Invalid Netlify Site ID format.' });
    return;
  }

  const parsed = disableSchema.safeParse(req.body || {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Valid suspension reason is required.' });
    return;
  }

  const token = getNetlifyToken();
  if (!token) {
    res.status(503).json({
      ok: false,
      configured: false,
      error: 'NETLIFY_AUTH_TOKEN is not configured on the server yet. Add it in Settings -> Secrets.',
    });
    return;
  }

  try {
    const query = new URLSearchParams({ reason: parsed.data.reason }).toString();
    const upstream = await callNetlifyApi(
      `/sites/${encodeURIComponent(siteId)}/disable?${query}`,
      { method: 'PUT', token }
    );

    if (!upstream.ok) {
      res.status(upstream.status >= 400 && upstream.status < 500 ? upstream.status : 502).json({
        ok: false,
        configured: true,
        httpStatus: upstream.status,
        error: mapNetlifyError(upstream.status),
      });
      return;
    }

    if (isDatabaseConnected()) {
      try {
        await AuditLogModel.create({
          companyName: parsed.data.domain || siteId,
          actorName: parsed.data.actorName || 'WebControl Admin',
          actorRole: 'super_admin',
          category: 'billing',
          action: 'Disabled site via Netlify API',
          summary: `Netlify site ${siteId} disabled (HTTP ${upstream.status}): ${parsed.data.reason}`,
        });
      } catch {
        // Non-fatal if audit write fails
      }
    }

    res.json({
      ok: true,
      configured: true,
      siteId,
      action: 'disable',
      httpStatus: upstream.status,
      message: `Site disabled live on Netlify (HTTP ${upstream.status}).`,
    });
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === 'AbortError';
    res.status(502).json({
      ok: false,
      configured: true,
      error: isTimeout
        ? 'Netlify API request timed out while disabling the site.'
        : 'Unable to reach the Netlify API right now.',
    });
  }
});

/**
 * Re-enables a disabled site directly on Netlify (PUT /api/v1/sites/{site_id}/enable).
 */
netlifyRouter.post('/sites/:siteId/enable', async (req: Request, res: Response) => {
  const siteId = String(req.params.siteId || '').trim();
  if (!SITE_ID_REGEX.test(siteId)) {
    res.status(400).json({ error: 'Invalid Netlify Site ID format.' });
    return;
  }

  const parsed = enableSchema.safeParse(req.body || {});
  const token = getNetlifyToken();
  if (!token) {
    res.status(503).json({
      ok: false,
      configured: false,
      error: 'NETLIFY_AUTH_TOKEN is not configured on the server yet. Add it in Settings -> Secrets.',
    });
    return;
  }

  try {
    const upstream = await callNetlifyApi(
      `/sites/${encodeURIComponent(siteId)}/enable`,
      { method: 'PUT', token }
    );

    if (!upstream.ok) {
      res.status(upstream.status >= 400 && upstream.status < 500 ? upstream.status : 502).json({
        ok: false,
        configured: true,
        httpStatus: upstream.status,
        error: mapNetlifyError(upstream.status),
      });
      return;
    }

    if (isDatabaseConnected()) {
      try {
        await AuditLogModel.create({
          companyName: parsed.success ? parsed.data.domain || siteId : siteId,
          actorName: (parsed.success && parsed.data.actorName) || 'WebControl Admin',
          actorRole: 'super_admin',
          category: 'billing',
          action: 'Enabled site via Netlify API',
          summary: `Netlify site ${siteId} re-enabled online (HTTP ${upstream.status}).`,
        });
      } catch {
        // Non-fatal if audit write fails
      }
    }

    res.json({
      ok: true,
      configured: true,
      siteId,
      action: 'enable',
      httpStatus: upstream.status,
      message: `Site re-enabled live on Netlify (HTTP ${upstream.status}).`,
    });
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === 'AbortError';
    res.status(502).json({
      ok: false,
      configured: true,
      error: isTimeout
        ? 'Netlify API request timed out while enabling the site.'
        : 'Unable to reach the Netlify API right now.',
    });
  }
});
