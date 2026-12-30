import {
  createBackup,
  createDefaultState,
  getErrorMessage,
  handleOptions,
  sendJson,
  writeState,
} from './_lib/store.js';

export default async function handler(req, res) {
  if (handleOptions(req, res)) return;
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: `Method not allowed: ${req.method}` });
    return;
  }

  try {
    await createBackup('before-reset');
    const fresh = createDefaultState();
    const saved = await writeState(fresh);
    sendJson(res, 200, saved);
  } catch (err) {
    console.error('[api/reset]', err);
    sendJson(res, 500, { error: getErrorMessage(err) });
  }
}
