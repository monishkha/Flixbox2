import express, { Request, Response } from 'express';
import fs from 'fs';
import net from 'net';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const UPSTREAM_API = (
  process.env.VITE_API_TARGET || 'http://80.96.108.239:3000'
).replace(/\/+$/, '');

interface CatalogCacheEntry {
  status: number;
  contentType: string;
  body: Buffer;
  ts: number;
}

const CATALOG_CACHE = new Map<string, CatalogCacheEntry>();
const INFLIGHT_CATALOG = new Map<string, Promise<CatalogCacheEntry>>();
const CATALOG_FRESH_MS = 5 * 60 * 1000;
const CATALOG_STALE_MS = 30 * 60 * 1000;

function isPrivateOrLocalHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (
    host === 'localhost' ||
    host === 'ip6-localhost' ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return true;
  }
  const ipVer = net.isIP(host);
  if (ipVer === 4) {
    const parts = host.split('.').map(Number);
    if (parts[0] === 0 || parts[0] === 10 || parts[0] === 127) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127) return true;
  } else if (ipVer === 6) {
    if (host === '::' || host === '::1') return true;
    if (host.startsWith('fe80:') || host.startsWith('fc') || host.startsWith('fd')) {
      return true;
    }
  }
  return false;
}

function validateSafeExternalUrl(raw: string): URL | null {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    if (isPrivateOrLocalHost(parsed.hostname)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function decodeForwardedHeaders(rawB64: string): Record<string, string> {
  if (!rawB64) return {};
  try {
    const jsonStr = Buffer.from(rawB64, 'base64url').toString('utf8');
    const obj = JSON.parse(jsonStr) as Record<string, unknown>;
    const allowed = new Set([
      'referer',
      'referrer',
      'origin',
      'user-agent',
      'accept',
      'accept-language',
    ]);
    const clean: Record<string, string> = {};
    for (const [k, v] of Object.entries(obj)) {
      const lower = k.toLowerCase();
      if (allowed.has(lower) && typeof v === 'string' && v.trim()) {
        clean[lower === 'referrer' ? 'Referer' : k] = v.trim();
      }
    }
    return clean;
  } catch {
    return {};
  }
}

async function fetchUpstreamCatalog(originalUrl: string): Promise<CatalogCacheEntry> {
  const existing = INFLIGHT_CATALOG.get(originalUrl);
  if (existing) return existing;

  const p = (async (): Promise<CatalogCacheEntry> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 16000);
    try {
      const target = `${UPSTREAM_API}${originalUrl}`;
      const res = await fetch(target, {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      const buf = Buffer.from(await res.arrayBuffer());
      const contentType = res.headers.get('content-type') || 'application/json; charset=utf-8';
      const entry: CatalogCacheEntry = {
        status: res.status,
        contentType,
        body: buf,
        ts: Date.now(),
      };
      if (res.ok && buf.length > 2) {
        CATALOG_CACHE.set(originalUrl, entry);
      }
      return entry;
    } finally {
      clearTimeout(timer);
      INFLIGHT_CATALOG.delete(originalUrl);
    }
  })();

  INFLIGHT_CATALOG.set(originalUrl, p);
  return p;
}

function warmUpstreamCatalogOnBoot(): void {
  const warmPaths = [
    '/api/catalog/category?type=movie&brand=all&tab=All&region=IN',
    '/api/catalog/category?type=series&brand=all&tab=All&region=IN',
    '/api/catalog/category?type=movie&brand=none&tab=All&region=IN',
    '/api/catalog/category?type=series&brand=none&tab=All&region=IN',
    '/api/catalog/category?type=movie&brand=none&tab=All&language=hi&region=IN',
    '/api/catalog/category?type=series&brand=none&tab=All&language=hi&region=IN',
    '/api/catalog/category?type=movie&brand=none&tab=All&language=te&region=IN',
    '/api/catalog/category?type=series&brand=none&tab=All&language=te&region=IN',
    '/api/catalog/category?type=movie&brand=netflix&tab=All&region=IN',
    '/api/catalog/category?type=series&brand=netflix&tab=All&region=IN',
    '/api/catalog/category?type=movie&brand=prime&tab=All&region=IN',
    '/api/catalog/category?type=series&brand=prime&tab=All&region=IN',
    '/api/catalog/category?type=movie&brand=jiohotstar&tab=All',
    '/api/catalog/category?type=series&brand=jiohotstar&tab=All',
    '/api/catalog/category?type=movie&brand=zee5&tab=All&region=IN',
    '/api/catalog/category?type=series&brand=zee5&tab=All&region=IN',
    '/api/catalog/category?type=movie&brand=apple&tab=All',
    '/api/catalog/category?type=series&brand=apple&tab=All',
    '/api/catalog/category?type=movie&brand=sonyliv&tab=All',
    '/api/catalog/category?type=series&brand=sonyliv&tab=All',
    '/api/catalog/category?type=movie&brand=discovery&tab=All',
    '/api/catalog/category?type=series&brand=discovery&tab=All',
    '/api/catalog/category?type=movie&brand=aha&tab=All',
    '/api/catalog/category?type=series&brand=aha&tab=All',
    '/api/live-tv/channels',
  ];

  void (async () => {
    // Warm in small batches of 4 so upstream isn't saturated
    for (let i = 0; i < warmPaths.length; i += 4) {
      const slice = warmPaths.slice(i, i + 4);
      await Promise.allSettled(slice.map((p) => fetchUpstreamCatalog(p)));
    }
  })();
}

function rewriteM3u8Playlist(
  playlist: string,
  baseUrl: string,
  headersB64: string,
): string {
  const buildProxyPath = (resolvedUrl: string) => {
    const qs = new URLSearchParams({ url: resolvedUrl });
    if (headersB64) qs.set('h', headersB64);
    return `/api/stream-proxy?${qs.toString()}`;
  };

  return playlist
    .split(/\r?\n/)
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return line;
      if (trimmed.startsWith('#')) {
        return line.replace(/URI="([^"]+)"/g, (_match, uri: string) => {
          try {
            const abs = new URL(uri, baseUrl).toString();
            return `URI="${buildProxyPath(abs)}"`;
          } catch {
            return `URI="${uri}"`;
          }
        });
      }
      try {
        const abs = new URL(trimmed, baseUrl).toString();
        return buildProxyPath(abs);
      } catch {
        return line;
      }
    })
    .join('\n');
}

async function handleStreamProxy(req: Request, res: Response): Promise<void> {
  const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
  const headersB64 = typeof req.query.h === 'string' ? req.query.h : '';
  const parsedUrl = validateSafeExternalUrl(rawUrl);

  if (!parsedUrl) {
    res.status(400).json({ error: 'Invalid or disallowed stream URL' });
    return;
  }

  const forwarded = decodeForwardedHeaders(headersB64);
  const upstreamHeaders: Record<string, string> = {
    'User-Agent':
      forwarded['user-agent'] ||
      forwarded['User-Agent'] ||
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    Accept: '*/*',
    ...forwarded,
  };

  if (typeof req.headers.range === 'string') {
    upstreamHeaders.Range = req.headers.range;
  }

  const controller = new AbortController();
  req.on('close', () => controller.abort());

  try {
    const upstreamRes = await fetch(parsedUrl.toString(), {
      method: req.method === 'HEAD' ? 'HEAD' : 'GET',
      headers: upstreamHeaders,
      redirect: 'follow',
      signal: controller.signal,
    });

    const contentType = upstreamRes.headers.get('content-type') || '';
    const finalUrl = upstreamRes.url || parsedUrl.toString();
    const looksLikeM3u8Header =
      contentType.toLowerCase().includes('mpegurl') ||
      contentType.toLowerCase().includes('m3u8') ||
      /\.m3u8(\?|$)/i.test(finalUrl);

    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader(
      'Access-Control-Expose-Headers',
      'Content-Length, Content-Range, Accept-Ranges, Content-Type',
    );

    if (!upstreamRes.body || req.method === 'HEAD') {
      res.status(upstreamRes.status);
      if (looksLikeM3u8Header) {
        res.setHeader('Content-Type', 'application/vnd.apple.mpegurl; charset=utf-8');
      } else if (contentType) {
        res.setHeader('Content-Type', contentType);
      }
      const acceptRanges = upstreamRes.headers.get('accept-ranges');
      if (acceptRanges) res.setHeader('Accept-Ranges', acceptRanges);
      const contentLength = upstreamRes.headers.get('content-length');
      if (contentLength) res.setHeader('Content-Length', contentLength);
      res.end();
      return;
    }

    if (looksLikeM3u8Header && upstreamRes.ok) {
      const playlistText = await upstreamRes.text();
      const rewritten = rewriteM3u8Playlist(playlistText, finalUrl, headersB64);
      res.status(200);
      res.setHeader('Content-Type', 'application/vnd.apple.mpegurl; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.send(rewritten);
      return;
    }

    // Sniff first chunk: CDNs often disguise HLS playlists as .jpg/.png with image/jpeg Content-Type
    const reader = upstreamRes.body.getReader();
    const first = await reader.read();
    const firstBytes = first.value ? Buffer.from(first.value) : Buffer.alloc(0);
    const startsWithExm3u =
      upstreamRes.ok &&
      firstBytes.length >= 7 &&
      firstBytes.subarray(0, 16).toString('utf8').trimStart().startsWith('#EXTM3U');

    if (startsWithExm3u) {
      const chunks: Buffer[] = [firstBytes];
      let totalBytes = firstBytes.length;
      while (!first.done && totalBytes < 2 * 1024 * 1024) {
        const next = await reader.read();
        if (next.value) {
          const b = Buffer.from(next.value);
          chunks.push(b);
          totalBytes += b.length;
        }
        if (next.done) break;
      }
      const playlistText = Buffer.concat(chunks).toString('utf8');
      const rewritten = rewriteM3u8Playlist(playlistText, finalUrl, headersB64);
      res.status(200);
      res.setHeader('Content-Type', 'application/vnd.apple.mpegurl; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.send(rewritten);
      return;
    }

    res.status(upstreamRes.status);
    if (contentType) res.setHeader('Content-Type', contentType);
    const acceptRanges = upstreamRes.headers.get('accept-ranges');
    if (acceptRanges) res.setHeader('Accept-Ranges', acceptRanges);
    const contentLength = upstreamRes.headers.get('content-length');
    if (contentLength) res.setHeader('Content-Length', contentLength);
    const contentRange = upstreamRes.headers.get('content-range');
    if (contentRange) res.setHeader('Content-Range', contentRange);

    if (firstBytes.length > 0) {
      res.write(firstBytes);
    }
    if (first.done) {
      res.end();
      return;
    }

    const pump = async () => {
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value && value.length > 0) {
            const ok = res.write(Buffer.from(value));
            if (!ok) {
              await new Promise<void>((resolve) => res.once('drain', resolve));
            }
          }
        }
      } catch {
        // stream aborted or closed
      } finally {
        if (!res.writableEnded) res.end();
      }
    };
    void pump();
  } catch (err) {
    if (!controller.signal.aborted && !res.headersSent) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Stream relay failed',
      });
    }
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');

  app.get('/api/stream-proxy', (req, res) => {
    void handleStreamProxy(req, res);
  });

  app.head('/api/stream-proxy', (req, res) => {
    void handleStreamProxy(req, res);
  });

  // Fast server-side SWR cache for catalog + live channel GET endpoints
  app.get(['/api/catalog/*', '/api/live-tv/channels'], async (req, res) => {
    const key = req.originalUrl;
    const now = Date.now();
    const cached = CATALOG_CACHE.get(key);

    if (cached && now - cached.ts <= CATALOG_STALE_MS) {
      if (now - cached.ts > CATALOG_FRESH_MS) {
        void fetchUpstreamCatalog(key).catch(() => {});
      }
      res.status(cached.status);
      res.setHeader('Content-Type', cached.contentType);
      res.setHeader('X-Cache', 'HIT');
      res.send(cached.body);
      return;
    }

    try {
      const fresh = await fetchUpstreamCatalog(key);
      res.status(fresh.status);
      res.setHeader('Content-Type', fresh.contentType);
      res.setHeader('X-Cache', 'MISS');
      res.send(fresh.body);
    } catch {
      res.status(502).json({ error: 'Upstream catalog unavailable' });
    }
  });

  // Pass-through proxy for playback POSTs & other API routes
  app.use(
    '/api',
    express.raw({ type: '*/*', limit: '2mb' }),
    async (req: Request, res: Response) => {
      try {
        const targetUrl = `${UPSTREAM_API}${req.originalUrl}`;
        const headers: Record<string, string> = {};
        if (typeof req.headers['content-type'] === 'string') {
          headers['Content-Type'] = req.headers['content-type'];
        }
        if (typeof req.headers.accept === 'string') {
          headers.Accept = req.headers.accept;
        }
        const hasBody =
          req.method !== 'GET' &&
          req.method !== 'HEAD' &&
          Buffer.isBuffer(req.body) &&
          req.body.length > 0;

        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 24000);
        try {
          const upstream = await fetch(targetUrl, {
            method: req.method,
            headers,
            body: hasBody ? (req.body as unknown as BodyInit) : undefined,
            signal: controller.signal,
          });
          const buf = Buffer.from(await upstream.arrayBuffer());
          const ct = upstream.headers.get('content-type');
          res.status(upstream.status);
          if (ct) res.setHeader('Content-Type', ct);
          res.send(buf);
        } finally {
          clearTimeout(timer);
        }
      } catch (err) {
        res.status(502).json({
          error: err instanceof Error ? err.message : 'Upstream proxy error',
        });
      }
    },
  );

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
    warmUpstreamCatalogOnBoot();
  });
}

void startServer();
