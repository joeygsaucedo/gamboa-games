import { casState, getState, getVersion, pinOk, fail } from './_lib/store.js';

// GET  /api/state?since=N  -> {v, state} or {v, unchanged:true}
// POST /api/state {base, state} -> {v} | 409 {v, state}
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET') {
      const since = req.query.since;
      if (since !== undefined && (await getVersion()) === Number(since)) {
        return res.json({ v: Number(since), unchanged: true });
      }
      return res.json(await getState());
    }
    if (req.method === 'POST') {
      if (!pinOk(req, res)) return;
      const { base, state } = req.body || {};
      if (!state || !Array.isArray(state.players)) return res.status(400).json({ error: 'bad state' });
      const v = await casState(Number(base) || 0, JSON.stringify(state));
      if (v === -1) return res.status(409).json(await getState());
      return res.json({ v });
    }
    res.status(405).end();
  } catch (e) { fail(res, e); }
}
