import dns from 'dns/promises';
import net from 'net';
import crypto from 'crypto';
import { isSafeExternalUrl } from '../middleware/security.ts';
import { signWebhookPayload } from './crypto.ts';

export type WebhookEventType =
  | 'connector.ping'
  | 'site.published'
  | 'site.deployed'
  | 'site.deactivated'
  | 'site.reactivated';

export interface WebhookDispatchInput {
  endpointUrl: string;
  event: WebhookEventType;
  companyId: string;
  domain: string;
  signingSecret: string;
  data: Record<string, unknown>;
}

export interface WebhookDeliveryResult {
  deliveryId: string;
  companyId: string;
  domain: string;
  event: WebhookEventType;
  endpointUrl: string;
  status: 'delivered' | 'failed' | 'blocked_ssrf' | 'timeout';
  httpStatus: number | null;
  latencyMs: number;
  timestamp: string;
  signaturePreview: string;
  responsePreview?: string;
  error?: string;
}

const REQUEST_TIMEOUT_MS = 8000;
const MAX_RESPONSE_PREVIEW = 400;

function isPrivateIpAddress(rawIp: string): boolean {
  const ip = rawIp.trim().toLowerCase();
  if (ip.startsWith('::ffff:')) {
    return isPrivateIpAddress(ip.slice(7));
  }

  const version = net.isIP(ip);
  if (version === 4) {
    const octets = ip.split('.').map(Number);
    if (octets.length !== 4 || octets.some((n) => Number.isNaN(n))) return true;
    const [a, b] = octets;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true; // Link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    return false;
  }

  if (version === 6) {
    if (ip === '::1' || ip === '::') return true;
    if (ip.startsWith('fc') || ip.startsWith('fd')) return true; // ULA
    if (ip.startsWith('fe80:')) return true; // Link-local
    return false;
  }

  return true;
}

async function resolveAndVerifyPublicHost(endpointUrl: string): Promise<boolean> {
  if (!isSafeExternalUrl(endpointUrl)) {
    return false;
  }
  const parsed = new URL(endpointUrl);
  const hostname = parsed.hostname.replace(/^\[|\]$/g, '');

  if (net.isIP(hostname) !== 0) {
    return !isPrivateIpAddress(hostname);
  }

  try {
    const records = await dns.lookup(hostname, { all: true, verbatim: true });
    if (records.length === 0) return false;
    return records.every((record) => !isPrivateIpAddress(record.address));
  } catch {
    // Let fetch surface a clean unreachable/DNS failure only for non-private hostnames.
    return true;
  }
}

function buildSignaturePreview(signatureHex: string): string {
  if (signatureHex.length <= 16) return `sha256=${signatureHex}`;
  return `sha256=${signatureHex.slice(0, 8)}…${signatureHex.slice(-6)}`;
}

/**
 * Sends a signed real outbound HTTP POST webhook to an authorized client site or deploy hook.
 * Enforces SSRF URL & DNS checks, manual redirect blocking, and an 8-second timeout.
 */
export async function dispatchOutboundWebhook(
  input: WebhookDispatchInput
): Promise<WebhookDeliveryResult> {
  const deliveryId = `wh_${crypto.randomBytes(8).toString('hex')}`;
  const timestamp = new Date().toISOString();

  const body = JSON.stringify({
    deliveryId,
    event: input.event,
    companyId: input.companyId,
    domain: input.domain,
    timestamp,
    data: input.data,
  });

  const signatureHex = signWebhookPayload(input.signingSecret, timestamp, body);
  const signaturePreview = buildSignaturePreview(signatureHex);

  const isPublic = await resolveAndVerifyPublicHost(input.endpointUrl);
  if (!isPublic) {
    return {
      deliveryId,
      companyId: input.companyId,
      domain: input.domain,
      event: input.event,
      endpointUrl: input.endpointUrl,
      status: 'blocked_ssrf',
      httpStatus: null,
      latencyMs: 0,
      timestamp,
      signaturePreview,
      error:
        'Blocked for security: endpoint must be a public http/https URL (private, loopback, and metadata addresses are disallowed).',
    };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const startedAt = Date.now();

  try {
    const response = await fetch(input.endpointUrl, {
      method: 'POST',
      redirect: 'manual',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'WebControl-Webhook/1.0',
        'X-WebControl-Event': input.event,
        'X-WebControl-Delivery': deliveryId,
        'X-WebControl-Timestamp': timestamp,
        'X-WebControl-Signature': `sha256=${signatureHex}`,
      },
      body,
    });

    const latencyMs = Math.max(1, Date.now() - startedAt);
    let responsePreview = '';
    try {
      const text = await response.text();
      responsePreview = text.replace(/\s+/g, ' ').trim().slice(0, MAX_RESPONSE_PREVIEW);
    } catch {
      responsePreview = '';
    }

    if (response.status >= 300 && response.status < 400) {
      return {
        deliveryId,
        companyId: input.companyId,
        domain: input.domain,
        event: input.event,
        endpointUrl: input.endpointUrl,
        status: 'failed',
        httpStatus: response.status,
        latencyMs,
        timestamp,
        signaturePreview,
        responsePreview,
        error: `Endpoint responded with redirect HTTP ${response.status}; redirects are disabled for webhook safety.`,
      };
    }

    const ok = response.status >= 200 && response.status < 300;
    return {
      deliveryId,
      companyId: input.companyId,
      domain: input.domain,
      event: input.event,
      endpointUrl: input.endpointUrl,
      status: ok ? 'delivered' : 'failed',
      httpStatus: response.status,
      latencyMs,
      timestamp,
      signaturePreview,
      responsePreview: responsePreview || undefined,
      error: ok ? undefined : `Remote endpoint responded with HTTP ${response.status}.`,
    };
  } catch (err) {
    const latencyMs = Math.max(1, Date.now() - startedAt);
    const isTimeout = err instanceof Error && err.name === 'AbortError';
    return {
      deliveryId,
      companyId: input.companyId,
      domain: input.domain,
      event: input.event,
      endpointUrl: input.endpointUrl,
      status: isTimeout ? 'timeout' : 'failed',
      httpStatus: null,
      latencyMs,
      timestamp,
      signaturePreview,
      error: isTimeout
        ? `Remote endpoint timed out after ${REQUEST_TIMEOUT_MS / 1000}s.`
        : 'Unable to reach remote webhook endpoint (DNS or network error).',
    };
  } finally {
    clearTimeout(timeoutId);
  }
}
