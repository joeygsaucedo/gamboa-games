import { getPhoto, setPhoto, pinOk, fail } from './_lib/store.js';

// GET  /api/photo?k=KEY        -> the image (cached forever; keys never change)
// POST /api/photo {k, data}    -> stores a small JPEG data URL
export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const data = await getPhoto(String(req.query.k || ''));
      const m = /^data:(image\/[\w+.-]+);base64,(.+)$/.exec(data || '');
      if (!m) return res.status(404).end();
      res.setHeader('Content-Type', m[1]);
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      return res.end(Buffer.from(m[2], 'base64'));
    }
    if (req.method === 'POST') {
      if (!pinOk(req, res)) return;
      const { k, data } = req.body || {};
      if (!/^[\w-]{4,64}$/.test(k || '') || !/^data:image\//.test(data || '') || data.length > 400000) {
        return res.status(400).json({ error: 'bad photo' });
      }
      await setPhoto(k, data);
      return res.json({ ok: true });
    }
    res.status(405).end();
  } catch (e) { fail(res, e); }
}
