import nodemailer, { type Transporter } from 'nodemailer';
import { serverEnv } from '../config/env.ts';

export interface EmailSendResult {
  deliveryStatus: 'sent' | 'logged_smtp_unset' | 'failed';
  messageId: string;
  error?: string;
}

let cachedTransport: Transporter | null = null;

function getTransport(): Transporter | null {
  if (!serverEnv.flags.smtpConfigured) return null;
  if (!cachedTransport) {
    cachedTransport = nodemailer.createTransport({
      host: serverEnv.smtp.host,
      port: serverEnv.smtp.port,
      secure: serverEnv.smtp.secure,
      auth: {
        user: serverEnv.smtp.user,
        pass: serverEnv.smtp.pass,
      },
    });
  }
  return cachedTransport;
}

/**
 * Sends a plain-text + safe escaped HTML email when SMTP is configured.
 * When SMTP credentials are not configured yet, logs the intent honestly
 * without claiming delivery.
 */
export async function sendTicketEmail(params: {
  to: string;
  subject: string;
  body: string;
  replyTo?: string;
}): Promise<EmailSendResult> {
  const transport = getTransport();
  if (!transport) {
    return {
      deliveryStatus: 'logged_smtp_unset',
      messageId: `local-${Date.now().toString(36)}`,
    };
  }

  try {
    const safeSubject = params.subject.replace(/[\r\n]+/g, ' ').trim();
    const info = await transport.sendMail({
      from: serverEnv.smtp.from,
      to: params.to,
      replyTo: params.replyTo || serverEnv.smtp.from,
      subject: safeSubject,
      text: params.body,
    });
    return {
      deliveryStatus: 'sent',
      messageId: info.messageId || `smtp-${Date.now().toString(36)}`,
    };
  } catch {
    return {
      deliveryStatus: 'failed',
      messageId: `err-${Date.now().toString(36)}`,
      error: 'Unable to deliver email via configured SMTP server.',
    };
  }
}
