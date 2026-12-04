import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyzeUploadedImage } from './api/_lib/imageAnalyzer.ts';
import { fetchProxiedImage, fetchUrlMetadata } from './api/_lib/urlFetcher.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEFAULT_PUBLIC_ORIGIN =
  'https://ais-pre-pawkwhfp5moypne67emqic-479000834577.asia-east1.run.app';

async function startServer() {
  const app = express();
  app.disable('x-powered-by');

  app.post(
    '/api/analyze-image',
    express.json({ limit: '10mb' }),
    async (req: Request, res: Response) => {
      const imageBase64 = typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64 : '';
      const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType : '';

      if (!imageBase64 || !mimeType) {
        res.status(400).json({ error: 'Missing image data or MIME type.' });
        return;
      }

      try {
        const analysis = await analyzeUploadedImage({ imageBase64, mimeType });
        res.json(analysis);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unable to analyze the uploaded image.';
        const status = message.includes('not configured') ? 503 : 422;
        res.status(status).json({ error: message });
      }
    },
  );

  app.use(express.json({ limit: '128kb' }));

  app.post('/api/fetch-url', async (req: Request, res: Response) => {
    const rawUrl = typeof req.body?.url === 'string' ? req.body.url : '';
    if (!rawUrl.trim()) {
      res.status(400).json({ error: 'Please paste a valid URL.' });
      return;
    }

    try {
      const metadata = await fetchUrlMetadata(rawUrl);
      res.json(metadata);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to fetch metadata from that link.';
      res.status(422).json({ error: message });
    }
  });

  app.get('/api/proxy-image', async (req: Request, res: Response) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    if (!rawUrl.trim()) {
      res.status(400).json({ error: 'Missing image URL.' });
      return;
    }

    try {
      const { mime, buffer } = await fetchProxiedImage(rawUrl);
      res.setHeader('Content-Type', mime);
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(buffer);
    } catch (err) {
      const isUnsupported = err instanceof Error && err.message === 'UNSUPPORTED_IMAGE';
      res.status(isUnsupported ? 415 : 502).json({
        error: isUnsupported ? 'Unsupported remote image format.' : 'Could not load remote image.',
      });
    }
  });

  const resolveSiteOrigin = (req: Request): string => {
    const rawHost = (
      (req.headers['x-forwarded-host'] as string | undefined) ||
      req.headers.host ||
      ''
    )
      .split(',')[0]
      .trim();
    const safeHost = /^[a-zA-Z0-9.-]+(?::\d{1,5})?$/.test(rawHost) ? rawHost : '';
    const hostnameOnly = safeHost.split(':')[0].toLowerCase();
    const isLocalHost =
      !hostnameOnly ||
      hostnameOnly === 'localhost' ||
      hostnameOnly === '127.0.0.1' ||
      hostnameOnly === '0.0.0.0';

    // Always prefer the real incoming public request host so crawlers hitting
    // the shared/production URL never receive an auth-walled dev host in og:image.
    if (!isLocalHost) {
      const rawProto = (req.headers['x-forwarded-proto'] as string | undefined)
        ?.split(',')[0]
        ?.trim()
        ?.toLowerCase();
      const proto =
        rawProto === 'https' || rawProto === 'http'
          ? rawProto
          : hostnameOnly.endsWith('.run.app')
            ? 'https'
            : req.protocol || 'https';
      return `${proto}://${safeHost}`;
    }

    const envUrl = process.env.SITE_URL?.trim() || process.env.SHARED_APP_URL?.trim();
    if (envUrl && envUrl !== 'MY_APP_URL') {
      try {
        const parsed = new URL(envUrl);
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
          return parsed.origin;
        }
      } catch {
        // Fall through to default public origin
      }
    }

    return DEFAULT_PUBLIC_ORIGIN;
  };

  const hydrateHtmlOrigin = (html: string, origin: string): string =>
    html.replaceAll(DEFAULT_PUBLIC_ORIGIN, origin).replaceAll('__SITE_URL__', origin);

  // Serve the OpenGraph / Twitter social preview image with crawler-friendly headers
  const ogImagePath =
    process.env.NODE_ENV === 'production'
      ? path.resolve(__dirname, 'dist', 'og-image.jpg')
      : path.resolve(__dirname, 'public', 'og-image.jpg');

  app.get('/og-image.jpg', async (_req: Request, res: Response, next) => {
    try {
      const imgBuf = await fs.readFile(ogImagePath);
      res.setHeader('Content-Type', 'image/jpeg');
      res.setHeader('Content-Length', String(imgBuf.byteLength));
      res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.status(200).send(imgBuf);
    } catch (err) {
      next(err);
    }
  });

  app.get('/robots.txt', (req: Request, res: Response) => {
    const origin = resolveSiteOrigin(req);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(`User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${origin}/sitemap.xml\n`);
  });

  app.get('/sitemap.xml', (req: Request, res: Response) => {
    const origin = resolveSiteOrigin(req);
    const lastmod = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(
      `<?xml version="1.0" encoding="UTF-8"?>\n` +
        `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
        `  <url>\n` +
        `    <loc>${origin}/</loc>\n` +
        `    <lastmod>${lastmod}</lastmod>\n` +
        `    <changefreq>weekly</changefreq>\n` +
        `    <priority>1.0</priority>\n` +
        `  </url>\n` +
        `</urlset>\n`,
    );
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });

    // When HMR/WS is disabled in middlewareMode, Vite still injects /@vite/client
    // which attempts to open a WebSocket and logs "WebSocket closed without opened."
    // Serve a minimal no-WebSocket shim that preserves CSS injection and HMR API stubs.
    app.get('/@vite/client', (_req: Request, res: Response) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      res.send(`const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url) {
  return url;
}
export class ErrorOverlay {}
`);
    });

    // Hydrate absolute origin into canonical, OpenGraph, Twitter Card, and JSON-LD tags
    app.get(['/', '/index.html'], async (req: Request, res: Response, next) => {
      try {
        const origin = resolveSiteOrigin(req);
        const rawHtml = await fs.readFile(path.resolve(__dirname, 'index.html'), 'utf-8');
        const hydrated = hydrateHtmlOrigin(rawHtml, origin);
        const transformed = await vite.transformIndexHtml(req.originalUrl, hydrated);
        res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').send(transformed);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    const prodHtmlTemplate = await fs.readFile(path.join(distPath, 'index.html'), 'utf-8');
    app.use(express.static(distPath, { index: false }));
    app.get('*', (req: Request, res: Response) => {
      const origin = resolveSiteOrigin(req);
      const hydrated = hydrateHtmlOrigin(prodHtmlTemplate, origin);
      res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').send(hydrated);
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Slate server running at http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Slate server:', err);
  process.exit(1);
});
