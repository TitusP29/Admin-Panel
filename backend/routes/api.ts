import { Router, Request, Response } from 'express';
import { serverEnv } from '../config/env.ts';
import { isDatabaseConnected } from '../config/db.ts';
import { isSafeExternalUrl } from '../middleware/security.ts';
import { getActiveClientCount } from '../realtime/hub.ts';
import { authRouter } from './auth.ts';
import { companiesRouter } from './companies.ts';
import { securityRouter } from './security.ts';
import { realtimeRouter } from './realtime.ts';
import { webhooksRouter } from './webhooks.ts';
import { netlifyRouter } from './netlify.ts';

export const apiRouter = Router();

apiRouter.get('/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    service: 'webcontrol-backend',
    database: isDatabaseConnected() ? 'connected' : 'disconnected',
    smtpConfigured: serverEnv.flags.smtpConfigured,
    activeClients: getActiveClientCount(),
    timestamp: new Date().toISOString(),
  });
});

// Safe boolean flags only — never exposes any secret values.
apiRouter.get('/config/status', (_req: Request, res: Response) => {
  res.json({
    environment: serverEnv.nodeEnv,
    databaseConnected: isDatabaseConnected(),
    secretsConfigured: {
      mongodbUri: serverEnv.flags.mongodbConfigured,
      jwtSecret: serverEnv.flags.jwtSecretConfigured,
      connectorEncryptionKey: serverEnv.flags.encryptionKeyConfigured,
      geminiApiKey: serverEnv.flags.geminiApiKeyConfigured,
      smtpConfigured: serverEnv.flags.smtpConfigured,
      netlifyConfigured: serverEnv.flags.netlifyConfigured,
    },
  });
});

apiRouter.post('/connectors/validate-url', (req: Request, res: Response) => {
  const endpointUrl =
    typeof req.body?.endpointUrl === 'string' ? req.body.endpointUrl.trim() : '';

  if (!endpointUrl) {
    res.status(400).json({ valid: false, message: 'Endpoint URL is required.' });
    return;
  }

  if (!isSafeExternalUrl(endpointUrl)) {
    res.status(400).json({
      valid: false,
      message:
        'Endpoint URL must use http/https and cannot target private, loopback, or metadata IP addresses.',
    });
    return;
  }

  res.json({
    valid: true,
    endpointUrl,
    checkedAt: new Date().toISOString(),
  });
});

apiRouter.use('/realtime', realtimeRouter);
apiRouter.use('/webhooks', webhooksRouter);
apiRouter.use('/netlify', netlifyRouter);
apiRouter.use('/auth', authRouter);
apiRouter.use('/companies', companiesRouter);
apiRouter.use('/', securityRouter);
