import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApiApp } from '../src/server/app.js';

const app = createApiApp();

export function normalizeVercelRewriteUrl(rawUrl: string | undefined): string {
  const input = rawUrl || '/';
  try {
    const parsed = new URL(input, 'http://localhost');
    const rewrittenPath = parsed.searchParams.get('__path');
    if (rewrittenPath) {
      parsed.searchParams.delete('__path');
      const normalizedPath = rewrittenPath.startsWith('/') ? rewrittenPath : `/${rewrittenPath}`;
      const remainingQuery = parsed.searchParams.toString();
      return remainingQuery ? `${normalizedPath}?${remainingQuery}` : normalizedPath;
    }
  } catch {
    // Fall back to original URL if parsing fails
  }
  return input;
}

export default function handler(req: IncomingMessage, res: ServerResponse) {
  req.url = normalizeVercelRewriteUrl(req.url);
  return app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1]);
}
