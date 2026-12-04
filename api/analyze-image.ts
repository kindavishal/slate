import type { IncomingMessage, ServerResponse } from 'node:http';
import { analyzeUploadedImage } from './_lib/imageAnalyzer.ts';

type ServerlessRequest = IncomingMessage & {
  body?: unknown;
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
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  const body = await readRequestBody(req);
  const imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64 : '';
  const mimeType = typeof body.mimeType === 'string' ? body.mimeType : '';

  if (!imageBase64 || !mimeType) {
    sendJson(res, 400, { error: 'Missing image data or MIME type.' });
    return;
  }

  try {
    const analysis = await analyzeUploadedImage({ imageBase64, mimeType });
    sendJson(res, 200, analysis);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Unable to analyze the uploaded image.';
    const status = message.includes('not configured') ? 503 : 422;
    sendJson(res, status, { error: message });
  }
}
