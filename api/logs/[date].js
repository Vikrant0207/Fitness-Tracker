import {
  getErrorMessage,
  handleOptions,
  parseBody,
  readState,
  sendJson,
  writeState,
} from '../_lib/store.js';

export default async function handler(req, res) {
  if (handleOptions(req, res)) return;
  if (req.method !== 'PATCH') {
    sendJson(res, 405, { error: `Method not allowed: ${req.method}` });
    return;
  }

  const rawDate = Array.isArray(req.query?.date) ? req.query.date[0] : req.query?.date;
  const date = typeof rawDate === 'string' ? decodeURIComponent(rawDate) : '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    sendJson(res, 400, { error: 'Date must be YYYY-MM-DD' });
    return;
  }

  try {
    const patch = await parseBody(req);
    const db = await readState();
    const existing = db.logsByDate[date] || { date, entries: {} };
    db.logsByDate[date] = {
      ...existing,
      ...patch,
      date,
      entries: patch.entries || existing.entries,
    };
    const saved = await writeState(db);
    sendJson(res, 200, { date, log: saved.logsByDate[date], updatedAt: saved.updatedAt });
  } catch (err) {
    console.error('[api/logs/[date]]', err);
    sendJson(res, 500, { error: getErrorMessage(err) });
  }
}
