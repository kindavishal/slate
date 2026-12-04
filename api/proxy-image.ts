import type { IncomingMessage, ServerResponse } from 'node:http';
import { fetchProxiedImage } from './_lib/urlFetcher.ts';

type ServerlessRequest = IncomingMessage & {
  query?: Record<string, string | string[] | undefined>;
};

export default async function handler(req: ServerlessRequest, res: ServerResponse) {
  if (req.method !== 'GET') {
    res.statusCode = 405;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Method not allowed.' }));
    return;
  }

  const q = req.query?.url;
  let rawUrl = Array.isArray(q) ? q[0] || '' : typeof q === 'string' ? q : '';
  if (!rawUrl && req.url) {
    const parsedReq = new URL(req.url, 'https://localhost');
    rawUrl = parsedReq.searchParams.get('url') || '';
  }

  if (!rawUrl.trim()) {
    res.statusCode = 400;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Missing image URL.' }));
    return;
  }

  try {
    const { mime, buffer } = await fetchProxiedImage(rawUrl);
    res.statusCode = 200;
    res.setHeader('Content-Type', mime);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.end(buffer);
  } catch (err) {
    const isUnsupported = err instanceof Error && err.message === 'UNSUPPORTED_IMAGE';
    res.statusCode = isUnsupported ? 415 : 502;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(
      JSON.stringify({
        error: isUnsupported ? 'Unsupported remote image format.' : 'Could not load remote image.',
      }),
    );
  }
}
