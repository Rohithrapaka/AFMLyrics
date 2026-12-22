import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, '../dist');
const PORT = Number(process.env.PORT || 3001);

let currentState = {
  isLive: false,
  activeCue: null,
  settings: {
    fontFamily: 'Noto Sans Telugu',
    fontSize: 64,
    autoScale: true,
    fontWeight: 700,
    textColor: '#ffffff',
    lineHeight: 1.38,
    letterSpacing: 0,
    wordSpacing: 0,
    textAlign: 'center',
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
    uppercase: false,
    displayMode: 'classic',
    showTitle: false,
    showSectionLabel: false,
    metaOpacity: 0.72,
    metaSize: 0,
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
    bannerShowNextBar: true,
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
    transitionDuration: 420,
  },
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
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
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

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', `http://localhost:${PORT}`);
  const pathname = url.pathname;

  if (pathname === '/api/health' && req.method === 'GET') {
    return sendJson(res, 200, { ok: true, clients: clients.size });
  }

  if (pathname === '/api/presentation/state' && req.method === 'GET') {
    return sendJson(res, 200, currentState);
  }

  if (pathname === '/api/presentation/state' && req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 8 * 1024 * 1024) {
        req.destroy();
      }
    });
    req.on('end', () => {
      try {
        const parsed = JSON.parse(body || '{}');
        if (parsed.state) {
          currentState = parsed.state;
          broadcast({ senderId: parsed.senderId, state: currentState });
        }
        sendJson(res, 200, { ok: true, revision: currentState.revision });
      } catch {
        sendJson(res, 400, { error: 'Invalid JSON body' });
      }
    });
    return;
  }

  if (pathname === '/api/presentation/stream' && req.method === 'GET') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    });
    res.write(`data: ${JSON.stringify({ state: currentState })}\n\n`);
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }

  // Serve built static frontend with SPA fallback for /admin and /display
  const safePath = path.normalize(pathname).replace(/^(\.\.[/\\])+/, '');
  let filePath = path.join(distDir, safePath);
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(distDir, 'index.html');
  }

  if (!fs.existsSync(filePath)) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Run `npm run build` first.');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

setInterval(() => {
  for (const client of clients) {
    try {
      client.write(': keepalive\n\n');
    } catch {
      clients.delete(client);
    }
  }
}, 25000);

server.listen(PORT, () => {
  console.log(`AFMLyrics server running on http://localhost:${PORT}`);
  console.log(`  Admin:   http://localhost:${PORT}/admin`);
  console.log(`  Display: http://localhost:${PORT}/display`);
});
