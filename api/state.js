import {
  createDefaultState,
  daysAgoKey,
  getErrorMessage,
  handleOptions,
  parseBody,
  readState,
  sendJson,
  writeState,
} from './_lib/store.js';

export default async function handler(req, res) {
  if (handleOptions(req, res)) return;

  try {
    if (req.method === 'GET') {
      const db = await readState();
      sendJson(res, 200, db);
      return;
    }

    // Accept both PUT (normal save) and POST (navigator.sendBeacon flush on tab close)
    if (req.method === 'PUT' || req.method === 'POST') {
      const incoming = await parseBody(req);
      if (!incoming || typeof incoming !== 'object' || !Array.isArray(incoming.categories)) {
        sendJson(res, 400, { error: 'Invalid state payload' });
        return;
      }

      const saved = await writeState({
        version: 2,
        units: incoming.units === 'imperial' ? 'imperial' : 'metric',
        theme: incoming.theme === 'dark' ? 'dark' : 'light',
        startDate:
          typeof incoming.startDate === 'string' && incoming.startDate
            ? incoming.startDate
            : daysAgoKey(6),
        categories: incoming.categories,
        logsByDate:
          incoming.logsByDate && typeof incoming.logsByDate === 'object'
            ? incoming.logsByDate
            : {},
        targets:
          incoming.targets && typeof incoming.targets === 'object'
            ? incoming.targets
            : createDefaultState().targets,
      });

      sendJson(res, 200, saved);
      return;
    }

    sendJson(res, 405, { error: `Method not allowed: ${req.method}` });
  } catch (err) {
    console.error('[api/state]', err);
    sendJson(res, 500, { error: getErrorMessage(err) });
  }
}
