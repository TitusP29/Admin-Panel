import { Router, Request, Response } from 'express';
import cors from 'cors';
import { getPublicSiteStatus, normalizeDomain } from '../utils/siteStatusRegistry.ts';

export const publicSitesRouter = Router();

// Strictly read-only public CORS for external static websites (GET only, no credentials).
const publicReadOnlyCors = cors({
  origin: '*',
  credentials: false,
  methods: ['GET'],
  allowedHeaders: ['Accept'],
});

publicSitesRouter.use(publicReadOnlyCors);

/**
 * Public read-only status check for frontend-only/static websites.
 * Returns only non-sensitive availability fields (never tokens, emails, or billing amounts).
 */
publicSitesRouter.get('/sites/:domain/status', async (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  const domain = normalizeDomain(String(req.params.domain || ''));
  if (!domain) {
    res.status(400).json({ error: 'Valid domain name is required.' });
    return;
  }

  const result = await getPublicSiteStatus(domain);
  if (!result) {
    res.status(400).json({ error: 'Valid domain name is required.' });
    return;
  }

  res.status(result.registered ? 200 : 404).json(result);
});

/**
 * Embeddable client-side guard script for static websites (HTML, React, Webflow, etc.).
 * Polls WebControl's public read-only status endpoint and renders a suspension overlay
 * using safe DOM textContent bindings (zero innerHTML / zero XSS).
 */
publicSitesRouter.get('/sites/:domain/guard.js', (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  const domain = normalizeDomain(String(req.params.domain || ''));
  if (!domain) {
    res.status(400).send('// Invalid domain parameter.\n');
    return;
  }

  const protoHeader = String(req.headers['x-forwarded-proto'] || req.protocol || 'https')
    .split(',')[0]
    .trim();
  const safeProto = protoHeader === 'http' ? 'http' : 'https';
  const rawHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
    .split(',')[0]
    .trim();
  const safeHost = /^[a-z0-9.:-]+$/i.test(rawHost) ? rawHost : '';
  const statusUrl = safeHost
    ? `${safeProto}://${safeHost}/api/public/sites/${encodeURIComponent(domain)}/status`
    : `/api/public/sites/${encodeURIComponent(domain)}/status`;

  const script = `(function () {
  var STATUS_URL = ${JSON.stringify(statusUrl)};
  var DOMAIN = ${JSON.stringify(domain)};
  var OVERLAY_ID = 'webcontrol-suspension-overlay';
  var POLL_MS = 15000;

  function removeOverlay() {
    var existing = document.getElementById(OVERLAY_ID);
    if (existing && existing.parentNode) {
      existing.parentNode.removeChild(existing);
    }
    if (document.documentElement) {
      document.documentElement.style.overflow = '';
    }
  }

  function showOverlay(reason) {
    var mount = document.body || document.documentElement;
    if (!mount) return;
    var existing = document.getElementById(OVERLAY_ID);
    if (existing) {
      var msgEl = existing.querySelector('[data-wc-reason]');
      if (msgEl) msgEl.textContent = reason;
      return;
    }

    var overlay = document.createElement('div');
    overlay.id = OVERLAY_ID;
    overlay.setAttribute('role', 'alertdialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.style.cssText =
      'position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:24px;background:#0f172a;color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;';

    var card = document.createElement('div');
    card.style.cssText =
      'max-width:460px;width:100%;border:1px solid #334155;border-radius:16px;background:#1e293b;padding:28px;box-sizing:border-box;box-shadow:0 25px 50px -12px rgba(0,0,0,0.5);';

    var code = document.createElement('div');
    code.textContent = 'HTTP 402 · SERVICE SUSPENDED';
    code.style.cssText =
      'font-size:11px;letter-spacing:0.08em;font-weight:700;color:#fca5a5;margin-bottom:10px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;';

    var heading = document.createElement('h1');
    heading.textContent = 'This website is temporarily unavailable';
    heading.style.cssText =
      'margin:0 0 10px;font-size:20px;line-height:1.3;font-weight:600;color:#ffffff;';

    var domainEl = document.createElement('p');
    domainEl.textContent = DOMAIN;
    domainEl.style.cssText =
      'margin:0 0 14px;font-size:13px;color:#94a3b8;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;';

    var reasonEl = document.createElement('p');
    reasonEl.setAttribute('data-wc-reason', 'true');
    reasonEl.textContent = reason;
    reasonEl.style.cssText =
      'margin:0;font-size:14px;line-height:1.5;color:#e2e8f0;';

    card.appendChild(code);
    card.appendChild(heading);
    card.appendChild(domainEl);
    card.appendChild(reasonEl);
    overlay.appendChild(card);
    mount.appendChild(overlay);
    if (document.documentElement) {
      document.documentElement.style.overflow = 'hidden';
    }
  }

  function checkStatus() {
    fetch(STATUS_URL, { method: 'GET', cache: 'no-store', credentials: 'omit' })
      .then(function (res) {
        if (!res.ok) return null;
        return res.json();
      })
      .then(function (data) {
        if (!data) return;
        if (data.status === 'deactivated' || data.active === false) {
          showOverlay(
            typeof data.reason === 'string' && data.reason
              ? data.reason
              : 'Monthly website hosting and management invoice is overdue.'
          );
        } else {
          removeOverlay();
        }
      })
      .catch(function () {
        // Keep the site accessible if the status service cannot be reached
      });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', checkStatus);
  } else {
    checkStatus();
  }
  window.setInterval(checkStatus, POLL_MS);
})();
`;

  res.status(200).send(script);
});
