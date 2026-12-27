// Запуск на Cloudflare: страницу отдаёт раздел assets, каждая комната живёт в своём Durable Object.
import { Host, newCode, isCode } from './host.js';

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname !== '/ws') return new Response('Не найдено', { status: 404 });
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Нужен WebSocket', { status: 426 });
    if (req.headers.get('Origin') !== url.origin) return new Response('Чужой сайт', { status: 403 });
    const room = code => { url.searchParams.set('code', code); return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(new Request(url, req)); };
    if (!url.searchParams.has('new')) {
      const code = String(url.searchParams.get('code')).toUpperCase();
      return isCode(code) ? room(code) : room('NONE'); // в NONE комнаты нет, игрок увидит «не найдена»
    }
    for (let i = 0; i < 5; i++) { const res = await room(newCode()); if (res.status !== 409) return res; }
    return new Response('Нет свободной комнаты', { status: 503 });
  },
};

export class GameRoom {
  fetch(req) {
    const q = new URL(req.url).searchParams, create = q.has('new');
    if (create && this.host?.sim) return new Response(null, { status: 409 });
    const host = this.host ??= new Host(q.get('code')), [client, ws] = Object.values(new WebSocketPair());
    ws.accept();
    ws.addEventListener('message', e => host.message(ws, e.data, create));
    for (const t of ['close', 'error']) ws.addEventListener(t, () => host.close(ws));
    return new Response(null, { status: 101, webSocket: client });
  }
}
