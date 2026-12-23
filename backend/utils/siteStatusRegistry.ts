import { isDatabaseConnected } from '../config/db.ts';
import { CompanyModel } from '../models/index.ts';

export type PublicSiteState = 'online' | 'deactivated';

export interface SiteStatusEntry {
  domain: string;
  status: PublicSiteState;
  reason: string | null;
  updatedAt: string;
}

const DOMAIN_REGEX =
  /^(?=.{1,180}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

const registry = new Map<string, SiteStatusEntry>();

/**
 * Normalizes a raw domain/URL string to a safe lowercase hostname (no protocol, path, port, or www.).
 * Returns null if invalid.
 */
export function normalizeDomain(raw: string): string | null {
  if (typeof raw !== 'string') return null;
  let candidate = raw.trim().toLowerCase();
  if (!candidate) return null;

  if (candidate.startsWith('http://') || candidate.startsWith('https://')) {
    try {
      candidate = new URL(candidate).hostname.toLowerCase();
    } catch {
      return null;
    }
  } else {
    candidate = candidate.split('/')[0]?.split('?')[0]?.split('#')[0] || '';
    candidate = candidate.split(':')[0] || '';
  }

  candidate = candidate.replace(/^www\./, '').replace(/\.$/, '');
  if (!DOMAIN_REGEX.test(candidate)) {
    return null;
  }
  return candidate;
}

function clampReason(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().slice(0, 200);
  return trimmed || null;
}

export function setSiteStatus(input: {
  domain: string;
  status: string;
  reason?: string | null;
  updatedAt?: string;
}): SiteStatusEntry | null {
  const domain = normalizeDomain(input.domain);
  if (!domain) return null;

  const normalizedStatus: PublicSiteState =
    input.status === 'deactivated' ? 'deactivated' : 'online';

  const entry: SiteStatusEntry = {
    domain,
    status: normalizedStatus,
    reason:
      normalizedStatus === 'deactivated'
        ? clampReason(input.reason) || 'Monthly hosting & management invoice overdue'
        : null,
    updatedAt: input.updatedAt || new Date().toISOString(),
  };

  registry.set(domain, entry);
  return entry;
}

export function removeSiteStatus(rawDomain: string): void {
  const domain = normalizeDomain(rawDomain);
  if (domain) {
    registry.delete(domain);
  }
}

export function bulkSyncSiteStatuses(
  entries: Array<{ domain: string; status: string; reason?: string | null }>
): number {
  let count = 0;
  for (const item of entries) {
    if (setSiteStatus(item)) count++;
  }
  return count;
}

/**
 * Resolves the public status for a domain without exposing any internal/private data.
 * Prefers MongoDB when connected, falling back to the live in-memory registry.
 */
export async function getPublicSiteStatus(rawDomain: string): Promise<{
  domain: string;
  status: PublicSiteState;
  active: boolean;
  reason: string | null;
  updatedAt: string | null;
  registered: boolean;
} | null> {
  const domain = normalizeDomain(rawDomain);
  if (!domain) return null;

  if (isDatabaseConnected()) {
    try {
      const company = await CompanyModel.findOne({
        $or: [{ domain }, { domain: `www.${domain}` }],
      })
        .select('domain status deactivatedReason deactivatedAt updatedAt')
        .lean();

      if (company) {
        const isDeactivated = company.status === 'deactivated';
        return {
          domain,
          status: isDeactivated ? 'deactivated' : 'online',
          active: !isDeactivated,
          reason: isDeactivated
            ? clampReason(company.deactivatedReason) ||
              'Monthly hosting & management invoice overdue'
            : null,
          updatedAt: (company.deactivatedAt || company.updatedAt || new Date()).toISOString(),
          registered: true,
        };
      }
    } catch {
      // Fall through to in-memory registry if DB read fails
    }
  }

  const cached = registry.get(domain);
  if (!cached) {
    return {
      domain,
      status: 'online',
      active: true,
      reason: null,
      updatedAt: null,
      registered: false,
    };
  }

  const isDeactivated = cached.status === 'deactivated';
  return {
    domain: cached.domain,
    status: cached.status,
    active: !isDeactivated,
    reason: isDeactivated ? cached.reason : null,
    updatedAt: cached.updatedAt,
    registered: true,
  };
}
