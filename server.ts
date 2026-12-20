import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import {
  createApiApp,
  getSeoContextFromSupabase,
  resolveRequestBaseUrl,
} from './src/server/app.js';
import { buildSeoMetadata, injectSeoIntoHtml } from './src/utils/seo.js';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const app = createApiApp();
  const httpServer = http.createServer(app);

  const isProd = process.env.NODE_ENV === 'production';
  const seoRoutePatterns = [
    '/',
    '/request-care',
    '/careers',
    '/portal',
    '/portal/login',
    '/activate',
    '/family-activate',
    '/verify-documents',
    '/admin',
    '/admin/*',
    '/family',
    '/family/*',
    '/professional',
    '/professional/*',
  ];

  if (!isProd) {
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: disableHmr ? false : true,
        ws: disableHmr ? false : { server: httpServer },
      },
      appType: 'spa',
    });

    app.get('/@vite/client', async (_req: Request, res: Response, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result) return next();
        let code = result.code.replace(
          'ws.send(JSON.stringify(data));',
          'if (ws && ws.readyState === ws.OPEN) ws.send(JSON.stringify(data));'
        );
        if (disableHmr) {
          code = code.replace(
            'let wsTransport = createWebSocketModuleRunnerTransport(',
            'let wsTransport = ((_opts) => ({ async connect() {}, async disconnect() {}, send() {} }))('
          );
        }
        res
          .status(200)
          .set({
            'Content-Type': 'application/javascript; charset=utf-8',
            'Cache-Control': 'no-cache',
          })
          .send(code);
      } catch (err) {
        next(err);
      }
    });

    app.get(seoRoutePatterns, async (req: Request, res: Response, next) => {
      try {
        const templatePath = path.resolve(process.cwd(), 'index.html');
        const rawTemplate = fs.readFileSync(templatePath, 'utf8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawTemplate);
        const { companySettings, services } = await getSeoContextFromSupabase();
        const seoMeta = buildSeoMetadata({
          pathname: req.path,
          baseUrl: resolveRequestBaseUrl(req),
          companySettings,
          services,
        });
        const html = injectSeoIntoHtml(transformed, seoMeta);
        res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(html);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath, { index: false }));
      app.get('*', async (req: Request, res: Response) => {
        const indexPath = path.join(distPath, 'index.html');
        const rawHtml = fs.readFileSync(indexPath, 'utf8');
        const { companySettings, services } = await getSeoContextFromSupabase();
        const seoMeta = buildSeoMetadata({
          pathname: req.path,
          baseUrl: resolveRequestBaseUrl(req),
          companySettings,
          services,
        });
        res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).send(injectSeoIntoHtml(rawHtml, seoMeta));
      });
    }
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`ELIS-McCORNIEL CONSULT LTD platform listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
