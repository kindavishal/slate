import type { IncomingMessage, ServerResponse } from 'node:http';
import { fetchUrlMetadata } from './_lib/urlFetcher.ts';

type ServerlessRequest = IncomingMessage & {
  body?: unknown;
  query?: Record<string, string | string[] | undefined>;
};

async function readRequestBody(req: ServerlessRequest): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string' && req.body.trim()) {
    try {
      return JSON.parse(req.body) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function sendJson(res: ServerResponse, statusCode: number, payload: unknown) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

export default async function handler(req: ServerlessRequest, res: ServerResponse) {
  if (req.method !== 'POST' && req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  let rawUrl = '';
  if (req.method === 'GET') {
    const q = req.query?.url;
    rawUrl = Array.isArray(q) ? q[0] || '' : typeof q === 'string' ? q : '';
    if (!rawUrl && req.url) {
      const parsedReq = new URL(req.url, 'https://localhost');
      rawUrl = parsedReq.searchParams.get('url') || '';
    }
  } else {
    const body = await readRequestBody(req);
    rawUrl = typeof body.url === 'string' ? body.url : '';
  }

  if (!rawUrl.trim()) {
    sendJson(res, 400, { error: 'Please paste a valid URL.' });
    return;
  }

  try {
    const metadata = await fetchUrlMetadata(rawUrl);
    sendJson(res, 200, metadata);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Unable to fetch metadata from that link.';
    sendJson(res, 422, { error: message });
  }
}
