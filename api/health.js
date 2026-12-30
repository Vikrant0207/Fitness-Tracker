import { getErrorMessage, handleOptions, readState, sendJson } from './_lib/store.js';

export default async function handler(req, res) {
  if (handleOptions(req, res)) return;
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: `Method not allowed: ${req.method}` });
    return;
  }

  try {
    const db = await readState();
    sendJson(res, 200, {
      ok: true,
      storage: 'upstash-redis',
      loggedDays: Object.keys(db.logsByDate || {}).length,
      updatedAt: db.updatedAt || null,
    });
  } catch (err) {
    console.error('[api/health]', err);
    sendJson(res, 500, { error: getErrorMessage(err) });
  }
}
