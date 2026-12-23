import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { serverEnv } from '../config/env.ts';
import { sendTicketEmail } from '../utils/mailer.ts';
import { broadcastEvent, getActiveClientCount } from '../realtime/hub.ts';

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

/**
 * Broadcasts validated live events to all connected WebControl tabs in real time.
 */
realtimeRouter.post('/events', (req: Request, res: Response) => {
  const parsed = eventBroadcastSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid real-time event payload.' });
    return;
  }

  broadcastEvent(parsed.data.type, parsed.data.payload);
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
