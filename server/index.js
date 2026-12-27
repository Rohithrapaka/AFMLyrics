import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, '../dist');
const dataDir = path.resolve(process.env.DATA_DIR || path.resolve(__dirname, '../data'));
const songsFile = path.join(dataDir, 'songs.json');
const PORT = Number(process.env.PORT || 3001);
const BOOT_ID = crypto.randomUUID
  ? crypto.randomUUID()
  : `boot-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const SEED_SONGS = [
  {
    id: 'seed-te-1',
    title: 'ఆరాధనకు యోగ్యుడా (Aradhanaku Yogyuda)',
    singers: 'AFM Worship Team',
    language: 'Bilingual',
    preferredFormat: 'grouped',
    createdAt: Date.now() - 86400000 * 3,
    updatedAt: Date.now() - 86400000 * 3,
    lyrics: `Pallavi
ఆరాధనకు యోగ్యుడా యేసయ్యా
స్తుతులకు పాత్రుడా నా రాజా
నీ కృపయే నా ఆధారం
నీ ప్రేమయే నా ప్రాణం

Charanam 1
చీకటిలో నా వెలుగువై
కష్టాలలో నా తోడువై
నీవు నన్ను నడిపితివి
నిత్యజీవం ఇచ్చితివి

Charanam 2
నీ నామమే నా బలము
నీ వాక్యమే నా మార్గము
జీవకాలమంతా నిన్నే
స్తుతించెదను యేసయ్యా

Chorus
హల్లెలూయా హల్లెలూయా
మహిమ నీకే యేసయ్యా
Hallelujah Hallelujah
All glory be to You`,
  },
  {
    id: 'seed-en-1',
    title: 'Way Maker',
    singers: 'Sinach / Leeland',
    language: 'English',
    preferredFormat: 'grouped',
    createdAt: Date.now() - 86400000 * 2,
    updatedAt: Date.now() - 86400000 * 2,
    lyrics: `Verse 1
You are here, moving in our midst
I worship You, I worship You
You are here, working in this place
I worship You, I worship You

Chorus
Way maker, miracle worker
Promise keeper, light in the darkness
My God, that is who You are

Verse 2
You are here, touching every heart
I worship You, I worship You
You are here, healing every heart
I worship You, I worship You

Bridge
Even when I don't see it, You're working
Even when I don't feel it, You're working
You never stop, You never stop working`,
  },
  {
    id: 'seed-te-plain',
    title: 'యేసయ్య నా ప్రాణమా (Plain Lines Sample)',
    singers: 'Congregation',
    language: 'Telugu',
    preferredFormat: 'line',
    createdAt: Date.now() - 86400000,
    updatedAt: Date.now() - 86400000,
    lyrics: `యేసయ్య నా ప్రాణమా నా జీవిత ఆధారా
నీవు లేని క్షణమైనా నే జీవించలేనయ్యా
నీ ప్రేమ ఎంతో మధురము నీ కృప ఎంతో గొప్పది
నిత్యము నిన్నే స్తుతించెద నా రక్షకా యేసయ్యా`,
  },
];

const VALID_LANGUAGES = new Set(['Telugu', 'English', 'Bilingual', 'Hindi', 'Other']);

function sanitizeSong(raw, fallbackId) {
  if (!raw || typeof raw !== 'object') return null;
  const title = typeof raw.title === 'string' ? raw.title.trim() : '';
  const lyrics = typeof raw.lyrics === 'string' ? raw.lyrics : '';
  if (!title || !lyrics.trim()) return null;

  const now = Date.now();
  const id =
    typeof raw.id === 'string' && raw.id.trim()
      ? raw.id.trim()
      : fallbackId || `song-${now}-${Math.random().toString(36).slice(2, 6)}`;

  return {
    id,
    title,
    singers: typeof raw.singers === 'string' ? raw.singers.trim() : '',
    language: VALID_LANGUAGES.has(raw.language) ? raw.language : 'Telugu',
    songDate:
      typeof raw.songDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.songDate.trim())
        ? raw.songDate.trim()
        : undefined,
    lyrics,
    preferredFormat:
      raw.preferredFormat === 'grouped' ||
      raw.preferredFormat === 'line' ||
      raw.preferredFormat === 'two' ||
      raw.preferredFormat === 'custom'
        ? raw.preferredFormat
        : undefined,
    customLinesPerSlide:
      typeof raw.customLinesPerSlide === 'number' &&
      raw.customLinesPerSlide >= 1 &&
      raw.customLinesPerSlide <= 12
        ? Math.round(raw.customLinesPerSlide)
        : undefined,
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : now,
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : now,
  };
}

function ensureDataDir() {
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
}

function loadStoreFromDisk() {
  try {
    ensureDataDir();
    if (!fs.existsSync(songsFile)) {
      const initial = { songs: [...SEED_SONGS], deletedIds: {} };
      fs.writeFileSync(songsFile, JSON.stringify(initial, null, 2), 'utf8');
      return initial;
    }
    const raw = fs.readFileSync(songsFile, 'utf8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return {
        songs: parsed.map((s) => sanitizeSong(s)).filter(Boolean),
        deletedIds: {},
      };
    }
    if (parsed && typeof parsed === 'object') {
      return {
        songs: Array.isArray(parsed.songs)
          ? parsed.songs.map((s) => sanitizeSong(s)).filter(Boolean)
          : [...SEED_SONGS],
        deletedIds:
          parsed.deletedIds && typeof parsed.deletedIds === 'object' && !Array.isArray(parsed.deletedIds)
            ? parsed.deletedIds
            : {},
      };
    }
  } catch (err) {
    console.error('Failed to load songs from disk:', err?.message || err);
  }
  return { songs: [...SEED_SONGS], deletedIds: {} };
}

function persistSongs(nextSongs, nextDeletedIds) {
  try {
    ensureDataDir();
    const tmpFile = `${songsFile}.tmp`;
    fs.writeFileSync(
      tmpFile,
      JSON.stringify({ songs: nextSongs, deletedIds: nextDeletedIds }, null, 2),
      'utf8'
    );
    fs.renameSync(tmpFile, songsFile);
  } catch (err) {
    console.error('Failed to persist songs to disk:', err?.message || err);
  }
}

const initialStore = loadStoreFromDisk();
let songs = initialStore.songs;
let deletedIds = initialStore.deletedIds;
let songsRevision = 1;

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
  singerControlEnabled: true,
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

function sanitizeState(raw, isSingerRole = false) {
  const incomingSettings =
    raw && typeof raw.settings === 'object' && raw.settings !== null
      ? raw.settings
      : {};
  return {
    bootId: BOOT_ID,
    isLive: Boolean(raw?.isLive),
    activeCue: raw?.activeCue ?? null,
    // Only admin can toggle singerControlEnabled or change display settings from a singer remote
    singerControlEnabled: isSingerRole
      ? currentState.singerControlEnabled
      : typeof raw?.singerControlEnabled === 'boolean'
      ? raw.singerControlEnabled
      : currentState.singerControlEnabled,
    settings: isSingerRole
      ? currentState.settings
      : {
          ...DEFAULT_SETTINGS,
          ...incomingSettings,
        },
    revision: ++serverRevision,
    updatedAt: Date.now(),
  };
}

const MAX_BODY_BYTES = 8 * 1024 * 1024;

function readJsonBody(req, res, onParsed) {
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
      onParsed(parsed);
    } catch {
      if (!res.headersSent) {
        sendJson(res, 400, { error: 'Invalid JSON body' });
      }
    }
  });
}

function broadcastSongs(senderId) {
  songsRevision += 1;
  persistSongs(songs, deletedIds);
  broadcast({
    type: 'songs',
    senderId,
    bootId: BOOT_ID,
    songs,
    deletedIds,
    songsRevision,
  });
}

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
      songsRevision,
      songCount: songs.length,
      clients: clients.size,
    });
  }

  // ---- Shared Song Library API ----
  if (pathname === '/api/songs' && req.method === 'GET') {
    return sendJson(res, 200, {
      bootId: BOOT_ID,
      songs,
      deletedIds,
      revision: songsRevision,
    });
  }

  if (pathname === '/api/songs' && req.method === 'POST') {
    return readJsonBody(req, res, (parsed) => {
      const songInput = parsed?.song ?? parsed;
      const clean = sanitizeSong(songInput);
      if (!clean) {
        return sendJson(res, 400, { error: 'Song title and lyrics are required' });
      }
      // Explicit save clears any prior tombstone for this ID
      delete deletedIds[clean.id];
      const existingIdx = songs.findIndex((s) => s.id === clean.id);
      if (existingIdx >= 0) {
        songs[existingIdx] = { ...songs[existingIdx], ...clean, updatedAt: Date.now() };
      } else {
        songs = [clean, ...songs];
      }
      broadcastSongs(parsed?.senderId);
      sendJson(res, 200, {
        ok: true,
        song: existingIdx >= 0 ? songs[existingIdx] : clean,
        songs,
        deletedIds,
        revision: songsRevision,
      });
    });
  }

  if (pathname === '/api/songs/import' && req.method === 'POST') {
    return readJsonBody(req, res, (parsed) => {
      const incoming = Array.isArray(parsed?.songs) ? parsed.songs : [];
      const incomingDeleted =
        parsed?.deletedIds && typeof parsed.deletedIds === 'object' && !Array.isArray(parsed.deletedIds)
          ? parsed.deletedIds
          : {};
      if (incoming.length === 0 && Object.keys(incomingDeleted).length === 0) {
        return sendJson(res, 400, { error: 'No songs or deletions provided' });
      }

      let changed = false;
      for (const [id, ts] of Object.entries(incomingDeleted)) {
        if (typeof ts === 'number' && (deletedIds[id] ?? 0) < ts) {
          deletedIds[id] = ts;
          changed = true;
        }
      }

      const byId = new Map(songs.map((s) => [s.id, s]));
      let added = 0;
      let updated = 0;

      for (const raw of incoming) {
        const clean = sanitizeSong(raw);
        if (!clean) continue;
        const deletedAt = deletedIds[clean.id];
        if (deletedAt && deletedAt >= clean.updatedAt) continue;

        const prev = byId.get(clean.id);
        if (prev) {
          if (clean.updatedAt > prev.updatedAt) {
            byId.set(clean.id, { ...prev, ...clean });
            updated += 1;
            changed = true;
          }
        } else {
          byId.set(clean.id, clean);
          added += 1;
          changed = true;
        }
      }

      if (changed) {
        songs = Array.from(byId.values())
          .filter((s) => {
            const deletedAt = deletedIds[s.id];
            return !deletedAt || s.updatedAt > deletedAt;
          })
          .sort((a, b) => b.updatedAt - a.updatedAt);
        broadcastSongs(parsed?.senderId);
      }

      sendJson(res, 200, {
        ok: true,
        added,
        updated,
        songs,
        deletedIds,
        revision: songsRevision,
      });
    });
  }

  if (pathname.startsWith('/api/songs/') && req.method === 'PUT') {
    const id = decodeURIComponent(pathname.slice('/api/songs/'.length));
    return readJsonBody(req, res, (parsed) => {
      const idx = songs.findIndex((s) => s.id === id);
      if (idx < 0) {
        return sendJson(res, 404, { error: 'Song not found' });
      }
      const patch = parsed?.song ?? parsed;
      const merged = sanitizeSong(
        {
          ...songs[idx],
          ...patch,
          id,
          createdAt: songs[idx].createdAt,
          updatedAt: Date.now(),
        },
        id
      );
      if (!merged) {
        return sendJson(res, 400, { error: 'Invalid song fields' });
      }
      delete deletedIds[id];
      songs[idx] = merged;
      broadcastSongs(parsed?.senderId);
      sendJson(res, 200, { ok: true, song: merged, songs, deletedIds, revision: songsRevision });
    });
  }

  if (pathname.startsWith('/api/songs/') && req.method === 'DELETE') {
    const id = decodeURIComponent(pathname.slice('/api/songs/'.length));
    const senderId = url.searchParams.get('senderId') || undefined;
    deletedIds[id] = Date.now();
    songs = songs.filter((s) => s.id !== id);
    broadcastSongs(senderId);
    return sendJson(res, 200, { ok: true, songs, deletedIds, revision: songsRevision });
  }

  // ---- Presentation Live State API ----
  if (pathname === '/api/presentation/state' && req.method === 'GET') {
    return sendJson(res, 200, currentState);
  }

  if (pathname === '/api/presentation/state' && req.method === 'POST') {
    return readJsonBody(req, res, (parsed) => {
      const isSingerRole = parsed?.role === 'singer';
      if (isSingerRole && !currentState.singerControlEnabled) {
        return sendJson(res, 403, { error: 'Singer control is paused by Admin' });
      }
      if (parsed && typeof parsed.state === 'object' && parsed.state !== null) {
        currentState = sanitizeState(parsed.state, isSingerRole);
        broadcast({ type: 'state', senderId: parsed.senderId, state: currentState });
      }
      if (!res.headersSent) {
        sendJson(res, 200, {
          ok: true,
          bootId: BOOT_ID,
          revision: currentState.revision,
          singerControlEnabled: currentState.singerControlEnabled,
        });
      }
    });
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
    res.write(
      `data: ${JSON.stringify({
        type: 'init',
        bootId: BOOT_ID,
        state: currentState,
        songs,
        deletedIds,
        songsRevision,
      })}\n\n`
    );
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }

  // Reject unknown /api routes with 404 JSON instead of SPA index.html
  if (pathname.startsWith('/api/')) {
    return sendJson(res, 404, { error: 'Not found' });
  }

  // Serve built static frontend with SPA fallback for /admin, /display, /singer, /control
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
  console.log(`  Singer:  http://localhost:${PORT}/singer`);
  console.log(`  Display: http://localhost:${PORT}/display`);
  console.log(`  Songs:   ${songsFile} (${songs.length} loaded)`);
});
