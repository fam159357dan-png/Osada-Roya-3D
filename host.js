// Комната: подключения, проверка сообщений и ход времени. Общая для server.js (ваш ПК) и worker.js (Cloudflare).
import { Room, MAPS, MODES, CLASSES, LEVELS } from './public/sim.js';

const STEP = 1 / 30, IDLE = 5 * 60000, KEEP = 60000;
const has = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export const newCode = () => [...crypto.getRandomValues(new Uint32Array(4))].map(n => letters[n % 24]).join('');
export const isCode = s => /^[A-Z]{4}$/.test(s);

export class Host {
  constructor(code, onEmpty = () => {}) { Object.assign(this, { code, onEmpty, sim: null, socks: new Map(), nextId: 1 }); }
  send(ws, o) { try { ws.send(typeof o === 'string' ? o : JSON.stringify(o)); } catch { /* уже отключился, придёт close */ } }

  // create - этот игрок пришёл создавать комнату, а не входить по коду
  message(ws, raw, create) {
    if (typeof raw !== 'string' || raw.length > 1024) return;
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    const c = this.socks.get(ws);
    if (!c) return this.join(ws, m, create);
    const now = Date.now();
    if (now - c.sec > 1000) { c.sec = now; c.n = 0; }
    if (++c.n > 200) return ws.close();
    let err = '';
    if (m.t === 'i') {
      if (m.ang !== c.ang || m.x !== c.x || m.y !== c.y || m.mx || m.my || m.f || m.a || m.m || m.e || m.s || m.u || m.q) c.at = now;
      c.ang = m.ang; c.x = m.x; c.y = m.y;
      this.sim.input(c.id, m);
    } else if (m.t === 'start') err = this.sim.start();
    else if (m.t === 'next') { err = this.next(c.id, m); c.at = now; }
    else if (m.t === 'night') err = this.sim.toggleNight(c.id);
    else if (m.t === 'pause' && !(err = this.sim.togglePause(c.id))) for (const s of this.socks.values()) s.at = now;
    if (err) this.send(ws, { t: 'err', text: err });
  }
  join(ws, m, create) {
    if (m.t !== 'join' || !has(CLASSES, m.cls)) return;
    const no = text => this.send(ws, { t: 'err', text });
    if (!this.sim) {
      if (!create) return no('Комната не найдена');
      if (!(this.sim = this.make(m))) return;
      this.last = Date.now(); this.acc = this.tick = 0;
      this.timer = setInterval(() => this.loop(), 15);
    }
    const id = this.nextId++, name = (typeof m.name === 'string' && m.name.trim().slice(0, 16)) || 'Боец';
    if (!this.sim.join(id, name, m.cls)) return no('В комнате уже 6 игроков');
    this.socks.set(ws, { id, at: Date.now(), sec: 0, n: 0 });
    this.hello(ws, id);
  }
  hello(ws, id) { this.send(ws, { t: 'hi', id, code: this.code, mode: this.sim.mode, mission: this.sim.mission, map: this.sim.map, level: this.sim.level }); }
  // Бой по присланным настройкам или null, если они испорчены
  make(m) {
    if (!has(MODES, m.mode)) return null;
    const own = MODES[m.mode].map, map = own || ((m.map === 'siege' || m.map === 'forest') && m.mode !== 'pve' ? 'port' : m.map); // у миссии своя карта с дверями; лаборатория и лес пока только для волн
    if (!has(MAPS, map) || (!own && MAPS[map].doors)) return null;
    return new Room(m.mode, map, !!m.night, Math.random, Number.isInteger(m.level) && LEVELS[m.level] ? m.level : 0);
  }
  // Следующий раунд тем же составом: бойца меняет каждый, миссию создатель комнаты
  next(id, m) {
    const old = this.sim, p = old.players.get(id);
    if (old.phase !== 'lobby' && old.phase !== 'end') return 'Сменить раунд и бойца можно после боя';
    if (m.mode !== undefined && id !== old.owner) return 'Раунд выбирает создатель комнаты';
    if (has(CLASSES, m.cls) && m.cls !== p.cls) { p.cls = m.cls; old.spawn(p); old.rosterDirty = true; }
    if (m.mode === undefined) return '';
    const sim = this.make(m);
    if (!sim) return 'Такого раунда нет';
    sim.owner = old.owner;
    for (const q of old.players.values()) sim.join(q.id, q.name, q.cls);
    this.sim = sim;
    for (const [ws, c] of this.socks) this.hello(ws, c.id);
    return '';
  }
  close(ws) {
    const c = this.socks.get(ws);
    if (!c) return;
    this.sim.leave(c.id); this.socks.delete(ws); this.emptyAt = Date.now();
  }
  loop() {
    const now = Date.now(), dt = Math.min(.25, (now - this.last) / 1000);
    this.last = now;
    if (!this.socks.size) {
      // Пустая комната ждёт минуту: вдруг игрок просто обновил страницу
      if (now - this.emptyAt > KEEP) { clearInterval(this.timer); this.sim = null; this.onEmpty(); }
      return;
    }
    for (this.acc += dt; this.acc >= STEP; this.acc -= STEP) {
      this.sim.step(STEP);
      if (++this.tick % (this.sim.paused ? 10 : 2)) continue; // на паузе почти не тратим лимит
      if (this.sim.rosterDirty) {
        this.sim.rosterDirty = false;
        const s = JSON.stringify({ t: 'r', own: this.sim.owner, list: this.sim.roster() });
        for (const ws of this.socks.keys()) this.send(ws, s);
      }
      const base = JSON.stringify({ t: 's', tm: Math.round(this.tick * STEP * 1000), ...this.sim.snapshot() }).slice(0, -1);
      this.sim.ev = [];
      for (const [ws, c] of [...this.socks]) {
        this.send(ws, `${base},"me":${JSON.stringify(this.sim.me(c.id))}}`);
        // Забытая вкладка тратит бесплатный лимит, поэтому через 5 минут без действий отключаем
        if (now - c.at > IDLE * (this.sim.paused || this.sim.phase === 'lobby' ? 3 : 1)) { this.send(ws, { t: 'bye', text: 'Вы отключены: слишком долго без действий' }); this.close(ws); ws.close(); }
      }
    }
  }
}
