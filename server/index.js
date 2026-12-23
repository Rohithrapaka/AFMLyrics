import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, '../dist');
const PORT = Number(process.env.PORT || 3001);
const BOOT_ID = crypto.randomUUID ? crypto.randomUUID() : `boot-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const DEFAULT_SETTINGS = {
  displayMode: 'classic',
  fontFamily: 'Noto Sans Telugu',
  fontSize: 64,
  autoScale: true,
  fontWeight: 700,
  textColor: '#ffffff',
  lineHeight: 1.38,
  letterSpacing: 0,
  wordSpacing: 0,
  textAlign: 'center',
  uppercase: false,
  dropShadow: true,
  shadowColor: '#000000',
  shadowOffsetY: 5,
  shadowBlur: 18,
  shadowOpacity: 0.85,
  textGlow: false,
  glowColor: '#f59e0b',
  glowIntensity: 18,
  textOutline: false,
  outlineWidth: 2,
  outlineColor: '#000000',
  showTitle: false,
  showSectionLabel: false,
  metaOpacity: 0.72,
  metaSize: 0,
  bannerStyle: 'broadcast',
  bannerShowTopBar: true,
  bannerShowNextBar: true,
  bannerTopBg: '#c8c4d1',
  bannerTopText: '#141418',
  bannerMainStart: '#b8173c',
  bannerMainEnd: '#080608',
  bannerMainText: '#ffffff',
  bannerNextBg: '#c4c0cc',
  bannerNextText: '#1a1a22',
  bannerShowAccent: true,
  bannerAccentColor: '#9e1030',
  bannerShadow: true,
  bannerAnimStyle: 'flip',
  bannerInnerBorder: false,
  bannerBorderColor: '#f5c84c',
  bannerBorderInset: 10,
  bannerBorderWidth: 2.5,
  bannerBorderStyle: 'solid',
  bannerShowTexture: true,
  boxX: 50,
  boxY: 50,
  boxWidth: 86,
  lineMode: 0,
  lockDisplay: false,
  backgroundType: 'solid',
  bgColor: '#000000',
  gradStart: '#09090b',
  gradEnd: '#1e1b2e',
  gradDirection: 'to bottom',
  bgImage: '',
  transitionType: 'fade',
  transitionDuration: 520,
};

let serverRevision = 0;

let currentState = {
  bootId: BOOT_ID,
  isLive: false,
  activeCue: null,
  settings: { ...DEFAULT_SETTINGS },
  revision: 0,
  updatedAt: Date.now(),
};

const clients = new Set();

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store, no-cache, must-revalidate',
  });
  res.end(JSON.stringify(data));
}

function broadcast(payload) {
  const chunk = `data: ${JSON.stringify(payload)}\n\n`;
  for (const client of clients) {
    try {
      client.write(chunk);
    } catch {
      clients.delete(client);
    }
  }
}

function sanitizeState(raw) {
  const incomingSettings =
    raw && typeof raw.settings === 'object' && raw.settings !== null
      ? raw.settings
      : {};
  return {
    bootId: BOOT_ID,
    isLive: Boolean(raw?.isLive),
    activeCue: raw?.activeCue ?? null,
    settings: {
      ...DEFAULT_SETTINGS,
      ...incomingSettings,
    },
    revision: ++serverRevision,
    updatedAt: Date.now(),
  };
}

const MAX_BODY_BYTES = 8 * 1024 * 1024;

const server = http.createServer((req, res) => {
  req.on('error', () => {
    // Ignore aborted client sockets gracefully
  });
  res.on('error', () => {
    clients.delete(res);
  });

  const url = new URL(req.url || '/', `http://localhost:${PORT}`);
  const pathname = url.pathname;

  if (pathname === '/api/health' && req.method === 'GET') {
    return sendJson(res, 200, {
      ok: true,
      bootId: BOOT_ID,
      revision: serverRevision,
      clients: clients.size,
    });
  }

  if (pathname === '/api/presentation/state' && req.method === 'GET') {
    return sendJson(res, 200, currentState);
  }

  if (pathname === '/api/presentation/state' && req.method === 'POST') {
    const chunks = [];
    let totalBytes = 0;
    let tooLarge = false;

    req.on('data', (chunk) => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_BYTES) {
        tooLarge = true;
        chunks.length = 0;
        if (!res.headersSent) {
          sendJson(res, 413, { error: 'Payload too large' });
        }
        req.resume();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (tooLarge) return;
      try {
        const body = Buffer.concat(chunks).toString('utf8');
        const parsed = JSON.parse(body || '{}');
        if (parsed && typeof parsed.state === 'object' && parsed.state !== null) {
          currentState = sanitizeState(parsed.state);
          broadcast({ senderId: parsed.senderId, state: currentState });
        }
        if (!res.headersSent) {
          sendJson(res, 200, {
            ok: true,
            bootId: BOOT_ID,
            revision: currentState.revision,
          });
        }
      } catch {
        if (!res.headersSent) {
          sendJson(res, 400, { error: 'Invalid JSON body' });
        }
      }
    });
    return;
  }

  if (pathname === '/api/presentation/stream' && req.method === 'GET') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.flushHeaders?.();
    res.write(`retry: 2000\n`);
    res.write(`data: ${JSON.stringify({ state: currentState })}\n\n`);
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }

  // Reject unknown /api routes with 404 JSON instead of SPA index.html
  if (pathname.startsWith('/api/')) {
    return sendJson(res, 404, { error: 'Not found' });
  }

  // Serve built static frontend with SPA fallback for /admin and /display
  const safePath = path.normalize(pathname).replace(/^(\.\.[/\\])+/, '');
  let filePath = path.join(distDir, safePath);
  let isSpaFallback = false;

  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(distDir, 'index.html');
    isSpaFallback = true;
  }

  if (!fs.existsSync(filePath)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Run `npm run build` first.');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const isHashedAsset = !isSpaFallback && safePath.includes(`${path.sep}assets${path.sep}`);
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': isHashedAsset
      ? 'public, max-age=31536000, immutable'
      : 'no-cache, must-revalidate',
  });
  fs.createReadStream(filePath).pipe(res);
});

const keepalive = setInterval(() => {
  for (const client of clients) {
    try {
      client.write(': keepalive\n\n');
    } catch {
      clients.delete(client);
    }
  }
}, 20000);

keepalive.unref?.();

server.listen(PORT, () => {
  console.log(`AFMLyrics server running on http://localhost:${PORT} (bootId=${BOOT_ID})`);
  console.log(`  Admin:   http://localhost:${PORT}/admin`);
  console.log(`  Display: http://localhost:${PORT}/display`);
});
