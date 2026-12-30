import { createBackup, getErrorMessage, handleOptions, sendJson } from './_lib/store.js';

export default async function handler(req, res) {
  if (handleOptions(req, res)) return;
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: `Method not allowed: ${req.method}` });
    return;
  }

  try {
    const file = await createBackup('manual');
    sendJson(res, 200, { ok: true, backupFile: file });
  } catch (err) {
    console.error('[api/backup]', err);
    sendJson(res, 500, { error: getErrorMessage(err) });
  }
}
