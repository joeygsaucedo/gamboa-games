// Local preview: serves index.html and the /api functions with an in-memory store.
// Run: npm run dev  ->  http://127.0.0.1:3000
import http from 'node:http';
import { readFile } from 'node:fs/promises';

const routes = {
  '/api/state': (await import('./api/state.js')).default,
  '/api/photo': (await import('./api/photo.js')).default,
};

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const fn = routes[url.pathname];
  if (!fn) {
    if (url.pathname !== '/' && url.pathname !== '/index.html') { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'Content-Type': 'text/html', 'Cache-Control': 'no-store' }).end(await readFile('index.html'));
    return;
  }
  let body = '';
  for await (const c of req) body += c;
  req.query = Object.fromEntries(url.searchParams);
  req.body = body ? JSON.parse(body) : undefined;
  res.status = c => { res.statusCode = c; return res; };
  res.json = o => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); };
  await fn(req, res);
}).listen(3000, '127.0.0.1', () => console.log('Gamboa Games on http://127.0.0.1:3000'));
