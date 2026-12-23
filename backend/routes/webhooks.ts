import { Router, Request, Response } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { serverEnv } from '../config/env.ts';
import { isDatabaseConnected } from '../config/db.ts';
import { AuditLogModel, CompanyModel } from '../models/index.ts';
import { decryptSecret } from '../utils/crypto.ts';
import { dispatchOutboundWebhook } from '../utils/webhookDispatcher.ts';
import { broadcastEvent } from '../realtime/hub.ts';

export const webhooksRouter = Router();

const dispatchSchema = z.object({
  companyId: z.string().trim().min(1).max(100),
  domain: z.string().trim().min(1).max(180),
  endpointUrl: z.string().trim().min(1).max(500),
  event: z.enum([
    'connector.ping',
    'site.published',
    'site.deployed',
    'site.deactivated',
    'site.reactivated',
  ]),
  actorName: z.string().trim().max(120).default('WebControl Admin'),
  data: z.record(z.string(), z.unknown()).default({}),
});

/**
 * Dispatches a signed real HTTP POST webhook to the company's configured endpoint URL
 * (deploy hook, WordPress plugin, Node/React connector, or headless CMS webhook),
 * then broadcasts the honest delivery outcome in real time.
 */
webhooksRouter.post('/dispatch', async (req: Request, res: Response) => {
  const parsed = dispatchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Valid companyId, domain, endpointUrl, and event type are required.',
    });
    return;
  }

  const input = parsed.data;
  let signingSecret: string = serverEnv.connectorEncryptionKey;
  let resolvedCompanyName = input.domain;

  // If MongoDB is connected and companyId is a persisted record, sign using its encrypted connector secret.
  if (isDatabaseConnected() && mongoose.Types.ObjectId.isValid(input.companyId)) {
    try {
      const company = await CompanyModel.findById(input.companyId)
        .select('name connector.encryptedToken')
        .lean();
      if (company) {
        resolvedCompanyName = company.name || input.domain;
        const encryptedToken = company.connector?.encryptedToken;
        if (encryptedToken) {
          signingSecret = decryptSecret(encryptedToken);
        }
      }
    } catch {
      // Fall back to server signing key if stored token cannot be loaded
    }
  }

  const result = await dispatchOutboundWebhook({
    endpointUrl: input.endpointUrl,
    event: input.event,
    companyId: input.companyId,
    domain: input.domain,
    signingSecret,
    data: input.data,
  });

  if (isDatabaseConnected()) {
    try {
      await AuditLogModel.create({
        companyId: mongoose.Types.ObjectId.isValid(input.companyId)
          ? input.companyId
          : undefined,
        companyName: resolvedCompanyName,
        actorName: input.actorName,
        actorRole: 'super_admin',
        category: 'connector',
        action: `Outbound webhook ${input.event}`,
        summary:
          result.status === 'delivered'
            ? `Delivered HTTP ${result.httpStatus} in ${result.latencyMs} ms to ${input.endpointUrl}.`
            : `${result.status}: ${result.error || 'Delivery failed.'}`,
      });
    } catch {
      // Do not fail webhook response if audit persistence fails
    }
  }

  broadcastEvent('webhook:delivered', { delivery: result });

  res.status(result.status === 'blocked_ssrf' ? 400 : 200).json({
    delivery: result,
  });
});
