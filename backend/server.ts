import express, { Request, Response, NextFunction } from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { serverEnv } from './config/env.ts';
import { connectDatabase, disconnectDatabase } from './config/db.ts';
import {
  apiRateLimiter,
  corsPolicy,
  mongoSanitizeMiddleware,
  securityHeaders,
} from './middleware/security.ts';
import { initRealtimeHub } from './realtime/hub.ts';
import { apiRouter } from './routes/api.ts';
import { publicSitesRouter } from './routes/publicSites.ts';

const rootDir = process.cwd();
const frontendDir = path.resolve(rootDir, 'frontend');
const distDir = path.resolve(rootDir, 'dist');

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Global security hardening middleware
  app.use(securityHeaders);
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '100kb' }));
  app.use(mongoSanitizeMiddleware);

  // Public read-only status & guard script for external static websites (GET only, no credentials)
  app.use('/api/public', apiRateLimiter, publicSitesRouter);

  // Strict CORS policy for all authenticated/internal API routes
  app.use(corsPolicy);

  // Rate-limited, tenant-isolated REST API under /api/*
  app.use('/api', apiRateLimiter, apiRouter);

  // Unknown API routes return clean JSON 404
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (serverEnv.nodeEnv !== 'production') {
    const vite = await createViteServer({
      root: frontendDir,
      configFile: path.resolve(rootDir, 'vite.config.ts'),
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Safe global error handler — never leaks stack traces or internal DB details
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    if (err.message === 'Origin not allowed by CORS policy') {
      res.status(403).json({ error: 'Cross-origin request blocked by policy.' });
      return;
    }
    console.error('[WebControl Server Error]:', err.message);
    res.status(500).json({ error: 'An unexpected server error occurred.' });
  });

  // Attach real-time WebSocket hub on /ws/realtime sharing port 3000
  initRealtimeHub(httpServer);

  // Connect MongoDB without blocking startup when MONGODB_URI isn't configured yet
  void connectDatabase();

  httpServer.listen(serverEnv.port, '0.0.0.0', () => {
    console.log(
      `WebControl server & real-time WS hub running at http://0.0.0.0:${serverEnv.port}`
    );
  });

  const shutdown = async () => {
    httpServer.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start WebControl server:', err);
  process.exit(1);
});
