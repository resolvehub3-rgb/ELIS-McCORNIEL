import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import handler, { normalizeVercelRewriteUrl } from '../../api/index.js';

test('normalizeVercelRewriteUrl restores rewritten /api path and preserves query params', () => {
  assert.equal(
    normalizeVercelRewriteUrl('/api/index?__path=/api/staff/activation-info&token=abc123'),
    '/api/staff/activation-info?token=abc123'
  );
  assert.equal(
    normalizeVercelRewriteUrl('/api/index?__path=/robots.txt'),
    '/robots.txt'
  );
  assert.equal(
    normalizeVercelRewriteUrl('/api/index?__path=/sitemap.xml'),
    '/sitemap.xml'
  );
  assert.equal(normalizeVercelRewriteUrl('/api/system/status'), '/api/system/status');
});

test('Vercel serverless handler serves /api/system/status, /robots.txt, and /sitemap.xml via rewrites', async () => {
  const prevAppUrl = process.env.APP_URL;
  const prevVercel = process.env.VERCEL;
  process.env.APP_URL = 'http://localhost:3000';
  process.env.VERCEL = '1';

  const server = http.createServer((req, res) => {
    handler(req, res);
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  try {
    const addr = server.address();
    assert.ok(addr && typeof addr === 'object');
    const origin = `http://127.0.0.1:${addr.port}`;

    const statusRes = await fetch(`${origin}/api/index?__path=/api/system/status`);
    assert.equal(statusRes.status, 200);
    const statusJson = (await statusRes.json()) as Record<string, unknown>;
    assert.equal(typeof statusJson.supabasePublicConfigured, 'boolean');
    assert.equal(typeof statusJson.timezone, 'string');

    const robotsRes = await fetch(`${origin}/api/index?__path=/robots.txt`, {
      headers: {
        'x-forwarded-proto': 'https',
        'x-forwarded-host': 'elismccorniel.vercel.app',
      },
    });
    assert.equal(robotsRes.status, 200);
    const robotsText = await robotsRes.text();
    assert.match(robotsText, /Sitemap: https:\/\/elismccorniel\.vercel\.app\/sitemap\.xml/);

    const sitemapRes = await fetch(`${origin}/api/index?__path=/sitemap.xml`, {
      headers: {
        'x-forwarded-proto': 'https',
        'x-forwarded-host': 'elismccorniel.vercel.app',
      },
    });
    assert.equal(sitemapRes.status, 200);
    const sitemapXml = await sitemapRes.text();
    assert.match(sitemapXml, /<loc>https:\/\/elismccorniel\.vercel\.app\/careers<\/loc>/);
  } finally {
    if (prevAppUrl === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = prevAppUrl;
    if (prevVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = prevVercel;

    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve()))
    );
  }
});
