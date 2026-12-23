// Tiny Redis wrapper over the Upstash REST API (no dependencies).
// Vercel's Upstash integration injects KV_REST_API_URL / KV_REST_API_TOKEN.
// Without them (local dev) an in-memory store is used instead.

// The integration may add a custom prefix (e.g. STORAGE_KV_REST_API_URL), so match by suffix.
const envEnding = (...ends) => {
  for (const end of ends) {
    const k = Object.keys(process.env).find(k => k === end || k.endsWith('_' + end));
    if (k && process.env[k]) return process.env[k];
  }
};
const URL_ = envEnding('KV_REST_API_URL', 'UPSTASH_REDIS_REST_URL', 'REDIS_REST_URL');
const TOKEN = envEnding('KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_TOKEN', 'REDIS_REST_TOKEN');
const configured = Boolean(URL_ && TOKEN);
const mem = (globalThis.__gamboaMem ||= new Map());

export const STATE_KEY = 'gg:state';
export const VER_KEY = 'gg:ver';

async function redis(...args) {
  if (!configured) {
    if (process.env.VERCEL) {
      const err = new Error('Storage not configured: connect an Upstash Redis database in Vercel → Storage.');
      err.status = 503;
      throw err;
    }
    return memCmd(args);
  }
  const r = await fetch(URL_, {
    method: 'POST',
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });
  const d = await r.json();
  if (d.error) throw new Error(d.error);
  return d.result;
}

function memCmd([op, ...a]) {
  switch (op) {
    case 'GET': return mem.get(a[0]) ?? null;
    case 'MGET': return a.map(k => mem.get(k) ?? null);
    case 'SET': mem.set(a[0], String(a[1])); return 'OK';
    case 'DEL': return a.filter(k => mem.delete(k)).length;
    default: throw new Error('unsupported in memory store: ' + op);
  }
}

// Atomically replace the state only if nobody else saved since `base`.
// Returns the new version, or -1 on conflict.
const CAS = `
local cur = tonumber(redis.call('GET', KEYS[2]) or '0')
if cur ~= tonumber(ARGV[1]) then return -1 end
redis.call('SET', KEYS[1], ARGV[2])
return redis.call('INCR', KEYS[2])`;

export async function casState(base, json) {
  if (!configured && !process.env.VERCEL) {
    const cur = Number(mem.get(VER_KEY) || 0);
    if (cur !== Number(base)) return -1;
    mem.set(STATE_KEY, json);
    mem.set(VER_KEY, String(cur + 1));
    return cur + 1;
  }
  return redis('EVAL', CAS, '2', STATE_KEY, VER_KEY, String(base), json);
}

// One round trip: just the version if nothing changed, otherwise version + state.
const GET_IF_CHANGED = `
local v = redis.call('GET', KEYS[2]) or '0'
if v == ARGV[1] then return {v} end
return {v, redis.call('GET', KEYS[1]) or ''}`;

export async function getIfChanged(since) {
  let v, s;
  if (!configured && !process.env.VERCEL) {
    v = mem.get(VER_KEY) || '0';
    if (v === String(since)) return { v: Number(v), unchanged: true };
    s = mem.get(STATE_KEY) || '';
  } else {
    const r = await redis('EVAL', GET_IF_CHANGED, '2', STATE_KEY, VER_KEY, String(since));
    if (r.length === 1) return { v: Number(r[0]), unchanged: true };
    [v, s] = r;
  }
  return { v: Number(v), state: s ? JSON.parse(s) : null };
}

export async function getState() {
  const [s, v] = await redis('MGET', STATE_KEY, VER_KEY);
  return { v: Number(v || 0), state: s ? JSON.parse(s) : null };
}

export const getPhoto = k => redis('GET', 'gg:photo:' + k);
export const setPhoto = (k, data) => redis('SET', 'gg:photo:' + k, data);

// Writes need the admin PIN when ADMIN_PIN is set in Vercel.
export function pinOk(req, res) {
  const pin = process.env.ADMIN_PIN;
  if (!pin || req.headers['x-admin-pin'] === pin) return true;
  res.status(401).json({ error: 'pin' });
  return false;
}

export function fail(res, e) {
  res.status(e.status || 500).json({ error: e.message });
}
