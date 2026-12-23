import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { serverEnv } from '../config/env.ts';
import { sendTicketEmail } from '../utils/mailer.ts';
import { broadcastEvent, getActiveClientCount } from '../realtime/hub.ts';
import {
  bulkSyncSiteStatuses,
  removeSiteStatus,
  setSiteStatus,
} from '../utils/siteStatusRegistry.ts';

export const realtimeRouter = Router();

const eventBroadcastSchema = z.object({
  type: z.enum([
    'company:created',
    'company:updated',
    'company:status_changed',
    'company:deleted',
    'ticket:created',
    'ticket:updated',
    'ticket:email_sent',
    'webhook:delivered',
    'audit:created',
    'notification:created',
  ]),
  payload: z.record(z.string(), z.unknown()),
});

const sendEmailSchema = z.object({
  ticketId: z.string().min(1).max(80),
  ticketNumber: z.string().min(1).max(30),
  to: z.string().trim().email().max(180),
  subject: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(4000),
  replyTo: z.string().trim().email().max(180).optional(),
  senderName: z.string().trim().max(100).default('WebControl Support'),
});

realtimeRouter.get('/status', (_req: Request, res: Response) => {
  res.json({
    activeClients: getActiveClientCount(),
    smtpConfigured: serverEnv.flags.smtpConfigured,
  });
});

const syncStatusesSchema = z.object({
  sites: z
    .array(
      z.object({
        domain: z.string().trim().min(1).max(180),
        status: z.enum(['online', 'degraded', 'offline', 'deactivated']),
        reason: z.string().max(250).nullable().optional(),
      })
    )
    .max(200),
});

/**
 * Syncs the current dashboard websites into the public status registry so
 * static-site guard scripts immediately see accurate status even without MongoDB.
 */
realtimeRouter.post('/sync-statuses', (req: Request, res: Response) => {
  const parsed = syncStatusesSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Valid sites list is required.' });
    return;
  }
  const synced = bulkSyncSiteStatuses(parsed.data.sites);
  res.json({ ok: true, synced });
});

/**
 * Broadcasts validated live events to all connected WebControl tabs in real time.
 */
realtimeRouter.post('/events', (req: Request, res: Response) => {
  const parsed = eventBroadcastSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid real-time event payload.' });
    return;
  }

  const { type, payload } = parsed.data;
  if (type === 'company:created') {
    const company = payload.company as
      | { domain?: unknown; status?: unknown; deactivatedReason?: unknown }
      | undefined;
    if (company && typeof company.domain === 'string') {
      setSiteStatus({
        domain: company.domain,
        status: typeof company.status === 'string' ? company.status : 'online',
        reason:
          typeof company.deactivatedReason === 'string'
            ? company.deactivatedReason
            : null,
      });
    }
  } else if (type === 'company:status_changed') {
    if (typeof payload.domain === 'string' && typeof payload.status === 'string') {
      setSiteStatus({
        domain: payload.domain,
        status: payload.status,
        reason:
          typeof payload.deactivatedReason === 'string'
            ? payload.deactivatedReason
            : null,
      });
    }
  } else if (type === 'company:deleted') {
    if (typeof payload.domain === 'string') {
      removeSiteStatus(payload.domain);
    }
  }

  broadcastEvent(type, payload);
  res.json({
    ok: true,
    activeClients: getActiveClientCount(),
    timestamp: new Date().toISOString(),
  });
});

/**
 * Dispatches real ticket email via SMTP when configured in server env,
 * or safely records the email as logged (without faking delivery) when SMTP is unset.
 */
realtimeRouter.post('/tickets/send-email', async (req: Request, res: Response) => {
  const parsed = sendEmailSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Valid recipient email, subject, and message body are required.',
    });
    return;
  }

  const data = parsed.data;
  const result = await sendTicketEmail({
    to: data.to,
    subject: `[${data.ticketNumber}] ${data.subject}`,
    body: data.body,
    replyTo: data.replyTo,
  });

  const emailRecord = {
    id: `em-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    direction: 'outbound' as const,
    from: serverEnv.smtp.from,
    to: data.to,
    subject: data.subject,
    body: data.body,
    sentAt: new Date().toISOString(),
    deliveryStatus: result.deliveryStatus,
    messageId: result.messageId,
    senderName: data.senderName,
  };

  broadcastEvent('ticket:email_sent', {
    ticketId: data.ticketId,
    email: emailRecord,
  });

  res.status(result.deliveryStatus === 'failed' ? 502 : 200).json({
    email: emailRecord,
    smtpConfigured: serverEnv.flags.smtpConfigured,
    error: result.error,
  });
});
