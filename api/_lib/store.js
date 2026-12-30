import { Redis } from '@upstash/redis';

const STATE_KEY = 'fitness:state';
const BACKUPS_KEY = 'fitness:backups';
const MAX_BACKUPS = 15;
const MAX_BODY_BYTES = 5 * 1024 * 1024;

let _redis = null;

export function getRedis() {
  if (_redis) return _redis;

  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;

  if (!url || !token) {
    throw new Error(
      'Redis is not configured. In Vercel, open Storage and connect Upstash Redis (sets UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN), then redeploy.'
    );
  }

  _redis = new Redis({ url, token });
  return _redis;
}

export function daysAgoKey(daysAgo) {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - daysAgo);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function createDefaultCategories() {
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

export function createDefaultState() {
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

export function normalizeState(parsed) {
  const fallback = createDefaultState();
  if (!parsed || typeof parsed !== 'object') return fallback;
  return {
    ...fallback,
    ...parsed,
    version: 2,
    units: parsed.units === 'imperial' ? 'imperial' : 'metric',
    theme: parsed.theme === 'dark' ? 'dark' : 'light',
    startDate:
      typeof parsed.startDate === 'string' && parsed.startDate
        ? parsed.startDate
        : fallback.startDate,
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
      ...(parsed.targets && typeof parsed.targets === 'object' ? parsed.targets : {}),
    },
  };
}

export async function readState() {
  const redis = getRedis();
  const stored = await redis.get(STATE_KEY);
  if (!stored) {
    const initial = createDefaultState();
    await redis.set(STATE_KEY, initial);
    return initial;
  }
  const parsed = typeof stored === 'string' ? JSON.parse(stored) : stored;
  return normalizeState(parsed);
}

export async function writeState(state) {
  const redis = getRedis();
  const payload = {
    ...state,
    version: 2,
    updatedAt: new Date().toISOString(),
  };
  await redis.set(STATE_KEY, payload);
  return payload;
}

export async function createBackup(reason = 'manual') {
  const redis = getRedis();
  const stored = await redis.get(STATE_KEY);
  if (!stored) return null;

  const parsed = typeof stored === 'string' ? JSON.parse(stored) : stored;
  const createdAt = new Date().toISOString();
  const stamp = createdAt.replace(/[:.]/g, '-');
  const backupId = `fitness-data-${reason}-${stamp}.json`;

  await redis.lpush(BACKUPS_KEY, {
    id: backupId,
    reason,
    createdAt,
    state: parsed,
  });
  await redis.ltrim(BACKUPS_KEY, 0, MAX_BACKUPS - 1);

  return backupId;
}

export function setCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

export function sendJson(res, status, data) {
  setCorsHeaders(res);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.status(status).end(JSON.stringify(data));
}

export function handleOptions(req, res) {
  if (req.method === 'OPTIONS') {
    setCorsHeaders(res);
    res.status(204).end();
    return true;
  }
  return false;
}

export async function parseBody(req) {
  if (req.body !== undefined && req.body !== null) {
    if (Buffer.isBuffer(req.body) || req.body instanceof Uint8Array) {
      const text = Buffer.from(req.body).toString('utf8');
      return text ? JSON.parse(text) : {};
    }
    if (typeof req.body === 'string') {
      return req.body ? JSON.parse(req.body) : {};
    }
    if (typeof req.body === 'object') {
      return req.body;
    }
  }

  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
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
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

export function getErrorMessage(err) {
  return err instanceof Error ? err.message : 'Internal server error';
}
