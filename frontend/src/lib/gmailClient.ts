export interface GmailMessageRecord {
  id: string;
  threadId: string;
  fromRaw: string;
  fromName: string;
  fromEmail: string;
  to: string;
  subject: string;
  date: string;
  snippet: string;
  bodyText: string;
  messageIdHeader?: string;
  referencesHeader?: string;
  labelIds: string[];
  isUnread: boolean;
}

export class GmailApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

const GMAIL_API_BASE = 'https://gmail.googleapis.com/gmail/v1/users/me';

function decodeBase64Url(input: string): string {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
}

function encodeBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function sanitizeHeaderValue(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

function stripHtmlTags(html: string): string {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  return (doc.body.textContent || '').replace(/\s+\n/g, '\n').trim();
}

interface GmailPayloadPart {
  mimeType?: string;
  body?: { data?: string };
  parts?: GmailPayloadPart[];
  headers?: { name: string; value: string }[];
}

function extractBodyText(payload?: GmailPayloadPart): string {
  if (!payload) return '';
  if (payload.mimeType === 'text/plain' && payload.body?.data) {
    return decodeBase64Url(payload.body.data).trim();
  }
  if (payload.parts && payload.parts.length > 0) {
    for (const part of payload.parts) {
      if (part.mimeType === 'text/plain' && part.body?.data) {
        return decodeBase64Url(part.body.data).trim();
      }
      if (part.parts) {
        const nested = extractBodyText(part);
        if (nested) return nested;
      }
    }
    for (const part of payload.parts) {
      if (part.mimeType === 'text/html' && part.body?.data) {
        return stripHtmlTags(decodeBase64Url(part.body.data));
      }
    }
  }
  if (payload.mimeType === 'text/html' && payload.body?.data) {
    return stripHtmlTags(decodeBase64Url(payload.body.data));
  }
  return '';
}

function getHeader(headers: { name: string; value: string }[] | undefined, key: string): string {
  if (!headers) return '';
  const match = headers.find((h) => h.name.toLowerCase() === key.toLowerCase());
  return match?.value || '';
}

export function parseSender(fromHeader: string): { name: string; email: string } {
  const angleMatch = fromHeader.match(/^(.*?)\s*<([^>]+)>$/);
  if (angleMatch) {
    return {
      name: angleMatch[1].replace(/^"|"$/g, '').trim() || angleMatch[2].trim(),
      email: angleMatch[2].trim(),
    };
  }
  const clean = fromHeader.trim();
  return { name: clean.split('@')[0] || clean, email: clean };
}

async function gmailFetch(path: string, accessToken: string, init?: RequestInit) {
  const res = await fetch(`${GMAIL_API_BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init?.headers || {}),
    },
  });

  if (res.status === 401) {
    throw new GmailApiError('Gmail session expired. Please sign in with Google again.', 401);
  }
  if (!res.ok) {
    let message = `Gmail API request failed (${res.status}).`;
    try {
      const errData = (await res.json()) as { error?: { message?: string } };
      if (errData.error?.message) message = errData.error.message;
    } catch {
      // Keep default message
    }
    throw new GmailApiError(message, res.status);
  }
  return res.json();
}

export async function listGmailMessages(params: {
  accessToken: string;
  query?: string;
  maxResults?: number;
}): Promise<GmailMessageRecord[]> {
  const sp = new URLSearchParams();
  sp.set('maxResults', String(params.maxResults ?? 15));
  if (params.query?.trim()) {
    sp.set('q', params.query.trim());
  }

  const listData = (await gmailFetch(
    `/messages?${sp.toString()}`,
    params.accessToken
  )) as { messages?: { id: string; threadId: string }[] };

  const refs = listData.messages || [];
  if (refs.length === 0) return [];

  const details = await Promise.all(
    refs.map(async (ref) => {
      const raw = (await gmailFetch(
        `/messages/${encodeURIComponent(ref.id)}?format=full`,
        params.accessToken
      )) as {
        id: string;
        threadId: string;
        snippet?: string;
        labelIds?: string[];
        internalDate?: string;
        payload?: GmailPayloadPart;
      };

      const headers = raw.payload?.headers;
      const fromRaw = getHeader(headers, 'From');
      const { name: fromName, email: fromEmail } = parseSender(fromRaw);
      const dateHeader = getHeader(headers, 'Date');
      const isoDate = dateHeader
        ? new Date(dateHeader).toISOString()
        : raw.internalDate
          ? new Date(Number(raw.internalDate)).toISOString()
          : new Date().toISOString();

      const labelIds = raw.labelIds || [];
      return {
        id: raw.id,
        threadId: raw.threadId,
        fromRaw,
        fromName,
        fromEmail,
        to: getHeader(headers, 'To'),
        subject: getHeader(headers, 'Subject') || '(No subject)',
        date: Number.isNaN(Date.parse(isoDate)) ? new Date().toISOString() : isoDate,
        snippet: raw.snippet || '',
        bodyText: extractBodyText(raw.payload) || raw.snippet || '',
        messageIdHeader: getHeader(headers, 'Message-ID') || undefined,
        referencesHeader: getHeader(headers, 'References') || undefined,
        labelIds,
        isUnread: labelIds.includes('UNREAD'),
      } satisfies GmailMessageRecord;
    })
  );

  return details.sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
}

export async function sendGmailMessage(params: {
  accessToken: string;
  to: string;
  subject: string;
  body: string;
  threadId?: string;
  inReplyTo?: string;
  references?: string;
}): Promise<{ id: string; threadId: string }> {
  const safeTo = sanitizeHeaderValue(params.to);
  const safeSubject = sanitizeHeaderValue(params.subject);

  const lines = [
    `To: ${safeTo}`,
    `Subject: ${safeSubject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
  ];
  if (params.inReplyTo) {
    lines.push(`In-Reply-To: ${sanitizeHeaderValue(params.inReplyTo)}`);
  }
  if (params.references) {
    lines.push(`References: ${sanitizeHeaderValue(params.references)}`);
  }
  lines.push('', params.body);

  const raw = encodeBase64Url(lines.join('\r\n'));
  const payload: { raw: string; threadId?: string } = { raw };
  if (params.threadId) payload.threadId = params.threadId;

  const result = (await gmailFetch('/messages/send', params.accessToken, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })) as { id: string; threadId: string };

  return result;
}
