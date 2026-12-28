import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { WebSocketServer } from 'ws';
import { Host, newCode } from './host.js';

const PORT = process.env.PORT || 8090;
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', bin: 'application/octet-stream', jpg: 'image/jpeg', webp: 'image/webp', png: 'image/png', json: 'application/json', wasm: 'application/wasm', txt: 'text/plain' };

const http = createServer(async (req, res) => {
  const path = req.url.split('?')[0] === '/' ? '/index.html' : req.url.split('?')[0], type = TYPES[path.split('.').pop()];
  if (!type || !/^\/[\w\-/]+\.[a-z.]+$/.test(path)) return res.writeHead(404).end(); // только простые имена внутри public
  try {
    const body = await readFile(new URL(`./public${path}`, import.meta.url));
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache' }).end(body);
  } catch (e) { res.writeHead(e.code === 'ENOENT' ? 404 : 500).end(); }
});

const hosts = new Map();
new WebSocketServer({ server: http, path: '/ws', maxPayload: 1024 }).on('connection', (ws, req) => {
  const q = new URL(req.url, 'http://x').searchParams, create = q.has('new');
  let code = String(q.get('code')).toUpperCase();
  if (create) do code = newCode(); while (hosts.has(code));
  const host = hosts.get(code) || new Host(code, () => hosts.delete(code));
  ws.on('error', e => console.error('Соединение:', e.message));
  ws.on('message', raw => { host.message(ws, raw.toString(), create); if (host.sim) hosts.set(code, host); });
  ws.on('close', () => host.close(ws));
});

// Слушаем только этот компьютер; для друзей игра публикуется через worker.js
http.listen(PORT, '127.0.0.1', () => console.log(`Игра: http://localhost:${PORT}`));
