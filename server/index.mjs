import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const DATA_DIR = path.join(__dirname, 'data');
const BACKUP_DIR = path.join(DATA_DIR, 'backups');
const DB_FILE = path.join(DATA_DIR, 'fitness-data.json');

const PORT = Number(process.env.PORT) || 4173;
const HOST = process.env.HOST || '127.0.0.1';

function ensureDirs() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
}

function daysAgoKey(daysAgo) {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - daysAgo);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function createDefaultCategories() {
  return [
    {
      id: 'running',
      name: 'Running',
      accent: 'coral',
      isDefault: true,
      fields: [
        { id: 'distance', label: 'Distance', unit: 'km', inputType: 'number', placeholder: '0.0', isDefault: true },
        { id: 'pace', label: 'Pace', unit: 'min/km', inputType: 'pace', placeholder: '5:30', isDefault: true },
      ],
    },
    {
      id: 'walking',
      name: 'Walking',
      accent: 'blue',
      isDefault: true,
      fields: [
        { id: 'distance', label: 'Distance', unit: 'km', inputType: 'number', placeholder: '0.0', isDefault: true },
        { id: 'time', label: 'Time', unit: 'min', inputType: 'number', placeholder: '0', isDefault: true },
        { id: 'steps', label: 'Steps', unit: 'steps', inputType: 'integer', placeholder: '0', isDefault: true },
      ],
    },
    {
      id: 'exercise',
      name: 'Physical Exercise',
      accent: 'emerald',
      isDefault: true,
      fields: [
        { id: 'push-ups', label: 'Push Ups', unit: 'reps', inputType: 'integer', placeholder: '0', isDefault: true },
        { id: 'sit-ups', label: 'Sit Ups', unit: 'reps', inputType: 'integer', placeholder: '0', isDefault: true },
        { id: 'squats', label: 'Squats', unit: 'reps', inputType: 'integer', placeholder: '0', isDefault: true },
      ],
    },
  ];
}

function createDefaultState() {
  return {
    version: 2,
    units: 'metric',
    theme: 'light',
    startDate: daysAgoKey(6),
    categories: createDefaultCategories(),
    logsByDate: {},
    targets: {
      dailyRunDistanceKm: 3,
      targetRunPaceSecPerKm: 360,
      dailyWalkSteps: 8000,
      dailyWalkDistanceKm: 5,
      dailyWalkMinutes: 45,
      dailyPushUps: 40,
      dailySitUps: 40,
      dailySquats: 50,
    },
    updatedAt: new Date().toISOString(),
  };
}

function readDb() {
  ensureDirs();
  if (!fs.existsSync(DB_FILE)) {
    const initial = createDefaultState();
    writeDbAtomic(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    const fallback = createDefaultState();
    return {
      ...fallback,
      ...parsed,
      categories:
        Array.isArray(parsed.categories) && parsed.categories.length > 0
          ? parsed.categories
          : fallback.categories,
      logsByDate:
        parsed.logsByDate && typeof parsed.logsByDate === 'object'
          ? parsed.logsByDate
          : {},
      targets: {
        ...fallback.targets,
        ...(parsed.targets || {}),
      },
    };
  } catch (err) {
    console.error('[db] Failed reading DB file, falling back to default:', err);
    return createDefaultState();
  }
}

function writeDbAtomic(state) {
  ensureDirs();
  const payload = {
    ...state,
    version: 2,
    updatedAt: new Date().toISOString(),
  };
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(payload, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
  return payload;
}

function createBackup(reason = 'manual') {
  ensureDirs();
  if (!fs.existsSync(DB_FILE)) return null;
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupPath = path.join(BACKUP_DIR, `fitness-data-${reason}-${stamp}.json`);
  fs.copyFileSync(DB_FILE, backupPath);

  // Keep only latest 15 backups so disk stays clean
  const files = fs
    .readdirSync(BACKUP_DIR)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .reverse();
  for (const old of files.slice(15)) {
    fs.rmSync(path.join(BACKUP_DIR, old), { force: true });
  }
  return backupPath;
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 5 * 1024 * 1024) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? JSON.parse(text) : {});
      } catch (err) {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function serveStatic(req, res, pathname) {
  if (!fs.existsSync(DIST_DIR)) {
    res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Frontend build not found. Run "npm run build" first.');
    return;
  }

  let safePath = path.normalize(pathname).replace(/^(\.\.[/\\])+/, '');
  if (safePath === '/' || safePath === '\\') {
    safePath = '/index.html';
  }
  let filePath = path.join(DIST_DIR, safePath);

  if (!filePath.startsWith(DIST_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  // SPA fallback to index.html for client-side routes
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html');
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const cacheControl = ext === '.html' ? 'no-cache' : 'public, max-age=31536000, immutable';

  res.writeHead(200, {
    'Content-Type': contentType,
    'Cache-Control': cacheControl,
  });
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;
  const method = req.method || 'GET';

  if (method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    res.end();
    return;
  }

  // --- API ROUTES ---
  try {
    if (pathname === '/api/health' && method === 'GET') {
      const db = readDb();
      sendJson(res, 200, {
        ok: true,
        storage: 'file',
        dbFile: DB_FILE,
        loggedDays: Object.keys(db.logsByDate || {}).length,
        updatedAt: db.updatedAt || null,
      });
      return;
    }

    if (pathname === '/api/state' && method === 'GET') {
      const db = readDb();
      sendJson(res, 200, db);
      return;
    }

    if (pathname === '/api/state' && (method === 'PUT' || method === 'POST')) {
      const incoming = await readJsonBody(req);
      if (!incoming || typeof incoming !== 'object' || !Array.isArray(incoming.categories)) {
        sendJson(res, 400, { error: 'Invalid state payload' });
        return;
      }
      const saved = writeDbAtomic({
        version: 2,
        units: incoming.units === 'imperial' ? 'imperial' : 'metric',
        theme: incoming.theme === 'dark' ? 'dark' : 'light',
        startDate: typeof incoming.startDate === 'string' && incoming.startDate ? incoming.startDate : daysAgoKey(6),
        categories: incoming.categories,
        logsByDate: incoming.logsByDate && typeof incoming.logsByDate === 'object' ? incoming.logsByDate : {},
        targets: incoming.targets && typeof incoming.targets === 'object' ? incoming.targets : createDefaultState().targets,
      });
      sendJson(res, 200, saved);
      return;
    }

    if (pathname.startsWith('/api/logs/') && method === 'PATCH') {
      const date = decodeURIComponent(pathname.slice('/api/logs/'.length));
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        sendJson(res, 400, { error: 'Date must be YYYY-MM-DD' });
        return;
      }
      const patch = await readJsonBody(req);
      const db = readDb();
      const existing = db.logsByDate[date] || { date, entries: {} };
      db.logsByDate[date] = {
        ...existing,
        ...patch,
        date,
        entries: patch.entries || existing.entries,
      };
      const saved = writeDbAtomic(db);
      sendJson(res, 200, { date, log: saved.logsByDate[date], updatedAt: saved.updatedAt });
      return;
    }

    if (pathname === '/api/reset' && method === 'POST') {
      createBackup('before-reset');
      const fresh = createDefaultState();
      const saved = writeDbAtomic(fresh);
      sendJson(res, 200, saved);
      return;
    }

    if (pathname === '/api/backup' && method === 'POST') {
      const file = createBackup('manual');
      sendJson(res, 200, { ok: true, backupFile: file });
      return;
    }

    if (pathname.startsWith('/api/')) {
      sendJson(res, 404, { error: `Unknown API route: ${method} ${pathname}` });
      return;
    }
  } catch (err) {
    console.error(`[api error] ${method} ${pathname}:`, err);
    sendJson(res, 500, { error: err instanceof Error ? err.message : 'Internal server error' });
    return;
  }

  // --- STATIC FRONTEND ---
  serveStatic(req, res, pathname);
});

// Ensure database file is created immediately on server boot
readDb();

server.listen(PORT, HOST, () => {
  console.log(`Fitness Tracker backend + app running at http://${HOST === '127.0.0.1' ? 'localhost' : HOST}:${PORT}/`);
  console.log(`Database file: ${DB_FILE}`);
});
