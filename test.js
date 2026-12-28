import assert from 'node:assert/strict';
import { Host } from './host.js';
import { SIEGE, L, FH, HOLES, holeAt, CLIMBS, LIFT, SPAWNS, BRACES, LAMPS } from './public/siege.js';
import { FOREST, HILLS, ROCKS, hillAt } from './public/forest.js';
import { floorOf, zoneOf, Room, MODES, LEVELS, ZONE, MELEE, MAPS, ENEMIES, WEAPONS, CLASSES, ITEMS, W, H, nadeTarget, movePlayer, groundAt, LOW_H, segRect, Flow, SECTORS, SMOKE, inside } from './public/sim.js';
// node test.js - всё сразу; node test.js rules (или siege, logic и maps [карта]) | new | 1 | 4 | 6 | sector | power | defend | nests - одна часть, чтобы запускать параллельно
const part = process.argv[2], DT = 1 / 30, run = (r, s) => { for (let i = 0; i < s * 30; i++) { r.step(DT); r.ev = []; } };
const flrOf = x => x >= L ? 1 : 0, dist2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const a100 = v => Math.round(v * 100) / 100, idle = { mx: 0, my: 0, ang: 0 };

if (!part || part === 'phys') { // тела убитых: падают, не проваливаются сквозь пол, засыпают и исчезают
  const { readFileSync } = await import('node:fs'), { makePhysics, BONE_COUNT, jointsOf } = await import('./public/physics.js'), init = (await import('./public/vendor/jolt/jolt-physics.wasm.js')).default, P = await makePhysics(init, { wasmBinary: readFileSync(new URL('./public/vendor/jolt/jolt-physics.wasm.wasm', import.meta.url)) });
  P.world([[0, -.5, 0, 80, 1, 80], [3, .5, 0, 1, 1, 8]], [[[10, 0, 10], [10, 0, 20], [20, 3, 10]]]);
  for (const [n, s] of [['zw1', 1], ['zr2', 1], ['brute', 1.6], ['knight', 1.04], ['crimson', 1.38]]) { const d = P.doll(n, 0, 0, 0, 1, s, [3, 1, 1], 1); assert.equal(d.bodies.length, BONE_COUNT); let low = 9; for (let i = 0; i < 300; i++) { P.step(1 / 60); for (const q of d.pos) { assert(q.every(isFinite)); low = Math.min(low, q[1]); } } assert(low > -.05, n + ' провалился: ' + low); assert(d.pos[2][1] < 1.3 * s, n + ' не упал: голова ' + d.pos[2][1]); const j = jointsOf(n), span = Math.hypot(...d.pos[2].map((v, k) => v - d.pos[1][k])); assert(span < 1.2 * s, n + ' порвался в шее ' + span); P.clear(); }
  for (let i = 0; i < 30; i++) P.doll('zw1', i % 5, 0, i / 5, i, 1, [1, 1, 1], 1, 12); assert.equal(P.dolls.length, 12, 'тел не больше 12'); for (let i = 0; i < 80; i++) P.bit({}, 0, 2, 0, 0, .2, .3, .2, [1, 2, 1], [1, 1, 1]); assert.equal(P.bits.length, 60); P.blast(0, 0, 0, 5, 9); for (let i = 0; i < 60 * 15; i++) P.step(1 / 60); assert(!P.dolls.length && !P.bits.length, 'старые тела исчезают');
}
if (!part || part === 'rules' || part === 'forest') { // лес: всё достижимо, холмы и скалы, рыцари, Призыватель, дракон, Багровый рыцарь
  const mk = (cls = 'spec') => { const r = new Room('pve', 'forest'); r.join(1, 'А', cls); r.phase = 'play'; r.queue = ['knight']; r.spawnT = 1e9; r.crates = []; const p = r.players.get(1); p.hp = 1e9; p.inv = 0; p.in.pt = 0; return [r, p]; };
  const put = (p, x, y, h = 0) => Object.assign(p, { x, y, lx: x, ly: y, h }), sec = (r, s, f) => { for (let i = 0; i < s * 30; i++) { r.step(DT); f?.(r, i); r.ev = []; } };
  { const [r, p] = mk(); r.flow.update([p]); r.flowBig.update([p]); for (const [x, y] of [...FOREST.gates, ...FOREST.corners]) for (const f of [r.flow, r.flowBig]) assert(f.d[Math.floor(y / 40) * f.w + Math.floor(x / 40)] < 1e6 && f.d[Math.floor(y / 40) * f.w + Math.floor(x / 40)] >= 0, `нет пути от входа ${x},${y}`); for (let i = 0; i < 30; i++) { r.fillCrates(); assert(r.crates.every(c => hillAt(c.x, c.y) === 0 && !r.walls.some(b => segRect(c.x, c.y, c.x, c.y, b, 20) >= 0))); } }
  { const [r, p] = mk(), [x, y, , z] = HILLS[0]; assert(Math.abs(groundAt(r.walls, x, y, 0) - z) < 1); for (const [a, b, q] of HILLS) for (let k = 0; k < 20; k++) { const t = k / 20 * q, g = Math.abs(hillAt(a + t, b) - hillAt(a + t + 8, b)); assert(g < 14, 'склон слишком крутой'); }
    const c = ROCKS[0]; r.addEnemy('knight', c.x + c.w / 2, c.y + c.h + 60); put(p, c.x + c.w / 2, c.y + c.h / 2, c.z); const e = r.enemies[0]; let hit = 0; sec(r, 6, r => { hit += r.ev.some(v => v[0] === 'o') ? 1 : 0; }); assert(hit && e.h > 100, `рыцарь должен залезть на скалу: ${e.h | 0} ударов ${hit}`); }
  for (const t of ['knight', 'kheavy', 'kmage', 'crimson', 'dragon', 'summoner', 'drakling']) for (const g of [0, 5, 8]) { const [r, p] = mk(); put(p, FOREST.C.x, FOREST.C.y); r.addEnemy(t, ...FOREST.gates[g]); const e = r.enemies[0]; let ok = false; for (let i = 0; i < 75 * 30 && !ok; i++) { r.step(DT); r.ev = []; ok = dist2(e, p) < Math.max(ENEMIES[t].keep || 0, ENEMIES[t].range || 120); } assert(ok, `${t} застрял в ${e.x | 0},${e.y | 0}`); }
  { const [r, p] = mk('spartan'); put(p, 2600, 2300); r.addEnemy('kheavy', 2700, 2300); const e = r.enemies[0]; e.ang = Math.PI; e.up = 1; let h = e.hp; r.hurtEnemy(e, 50, p, 100, 0, 0); assert(Math.abs(h - e.hp - 5) < .01, 'щит держит спереди'); h = e.hp; r.hurtEnemy(e, 30, p, -100, 0, 1); assert(Math.abs(h - e.hp - 90) < .01, 'в шею сзади втрое'); h = e.hp; r.hurtEnemy(e, 30, p, -100, 0, 0); assert(Math.abs(h - e.hp - 30) < .01); }
  { const [r, p] = mk(); put(p, 2600, 2300); r.addEnemy('kmage', 2750, 2300); const e = r.enemies[0]; let far = 0, bolts = 0; sec(r, 7, r => { far = Math.max(far, dist2(e, p)); bolts += r.ev.filter(v => v[0] === 's' && v[6] === 'arcane').length; }); assert(far > 260 && bolts >= 1 && bolts <= 4, `маг: отбежал на ${far | 0}, выстрелов ${bolts}`); }
  { const [r, p] = mk(); put(p, 2600, 2300); r.addEnemy('summoner', 2600, 2680); const e = r.enemies[0]; let sh = 0, form = 0, max = 0, weak = 0; sec(r, 16, r => { sh += r.ev.filter(v => v[0] === 's').length && r.enemies.length === 1 ? 1 : 0; form = Math.max(form, r.enemies.filter(q => q.form).length); max = Math.max(max, r.enemies.length); weak = Math.max(weak, p.weak || 0); }); assert.equal(form, 6, 'строй из шести'); assert(max === 7 && weak > 0 && !sh, `${max} ${weak} ${sh}`); }
  { const [r, p] = mk(); put(p, 2600, 2300); r.addEnemy('dragon', 2600, 2700); const e = r.enemies[0]; sec(r, 2); assert(!e.fly); e.hp = e.max * .45; let top = 0, kd = 0; sec(r, 26, () => { top = Math.max(top, e.h); kd = Math.max(kd, p.kd || 0); put(p, 2600, 2300); }); assert(top > 140 && kd > 0, `дракон: высота ${top | 0}, сбил ${kd}`); }
  { const [r, p] = mk(); put(p, 2600, 2300); r.addEnemy('crimson', 2600, 2850); const e = r.enemies[0]; let top = 0; sec(r, 48, (r, i) => { top = Math.max(top, e.h); put(p, 2600, 2300); if (i % 180 === 0 && !e.leap) for (let q = 0; q < 24; q++) { const X = 2600 + Math.cos(q * .262) * 380, Y = 2300 + Math.sin(q * .262) * 380; if (!r.walls.some(b => b.tall && segRect(2600, 2300, X, Y, b, 30) >= 0)) { Object.assign(e, { x: X, y: Y, rcd: 0, cd: 0 }); break; } } }); assert(top > 120, 'прыжок с мечом ' + top); }
  { const [r] = mk(); r.wave = 9; for (let w = 1; w < 16; w++) assert(r.types(w).every(t => ['knight', 'kheavy', 'kmage', 'drakling'].includes(t))); const n = [...Array(80)].map((_, i) => { const g = FOREST.gates[i % 12]; r.addEnemy(['knight', 'kheavy', 'kmage'][i % 3], g[0] + i % 7 * 6, g[1] + i % 5 * 6); }); const t = performance.now(); sec(r, 3); const ms = (performance.now() - t) / 90; console.log('лес: ход правил при 80 врагах, мс:', ms.toFixed(1)); assert(ms < 25); }
}
if (!part || part === 'rules' || part === 'maps') for (const map of Object.keys(MAPS).filter(m => !process.argv[3] || m === process.argv[3])) { // ящики всегда на свободном месте, вся карта проходима
  const r = new Room('pve', map, true);
  if (MAPS[map].doors) { r.walls = MAPS[map].walls; r.flow = new Flow(r.walls, 18); }
  for (let i = 0; i < 100; i++) {
    r.fillCrates();
    for (const c of r.crates) assert(!r.walls.some(b => segRect(c.x, c.y, c.x, c.y, b, 30) >= 0), `ящик ${c.k} в стене: ${map}`);
  }
  r.flow.update([map === 'base' ? { x: 180, y: 180 } : { x: W / 2, y: H / 2 - 100 }]);
  r.flow.d.forEach((d, i) => assert(r.flow.blocked[i] || d < Infinity, `замкнутое место на карте ${map}, клетка ${i}`));
}
if (!part || part === 'rules' || part === 'siege') { // лаборатория на два этажа
  const mk = (cls = 'spec') => { const r = new Room('pve', 'siege'); r.join(1, 'Б', cls); r.phase = 'play'; r.crates = []; r.box = null; r.queue = []; const p = r.players.get(1); p.inv = 0; return [r, p]; };
  const put = (p, x, y, h = 0) => Object.assign(p, { x, y, lx: x, ly: y, h, path: [] }), sec = (r, n, f) => { for (let i = 0; i < n * 30; i++) { r.step(DT); r.ev = []; if (f?.()) return i / 30; } return n; };
  { // из каждой точки роя и с каждого места внутри есть дорога к бойцу на обоих этажах
    const [r, p] = mk(); for (const at of [[2600, 1800], [2600 + L, 2500], [760, 780], [4440 + L, 2840]]) { put(p, ...at); r.flow.update([p]); r.flowB.update([p]); r.flowBig.update([p]); for (const [x, y] of SPAWNS) for (const f of ['flow', 'flowB', ...(flrOf(x) === flrOf(at[0]) ? ['flowBig'] : [])]) assert(r[f].d[(y / 40 | 0) * r[f].w + (x / 40 | 0)] < 1e9, `нет дороги ${f} от ${x},${y} к ${at}`); }
    r.flow.update([p]); let bad = 0; for (let i = 0; i < r.flow.d.length; i++) { const x = (i % r.flow.w + .5) * 40, y = ((i / r.flow.w | 0) + .5) * 40; if (!r.flow.blocked[i] && r.flow.d[i] === 1e9) bad++; } assert(bad < 12, 'замкнутых клеток ' + bad);
    for (const c of r.cells) assert(!r.walls.some(b => segRect(c.x, c.y, c.x, c.y, b, 18) >= 0), `ящик в стене ${c.x},${c.y}`);
  }
  { // паркур: по ступеням 45, 90, 135, 175 на второй этаж; с края дыры падает обратно
    const [r] = mk(), w = r.walls; for (const [z, a] of [[45, 0], [90, 45], [135, 90], [175, 135]]) assert(a + 43 + 14 >= z, 'ступень высока');
    const q = { x: 1565, y: 2920, h: 175 }; assert.equal(groundAt(w, q.x, q.y, 175), 175); q.h = 210; assert.equal(floorOf(q, w), 1); assert(q.x > L && q.h === 10); q.x = 1690 + L; assert.equal(groundAt(w, q.x, q.y, q.h), 0, 'пол второго этажа');
    assert.equal(groundAt(w, 2600 + L, 1800, 0), -FH, 'в дыре видно первый этаж'); const f = { x: 2600 + L, y: 1800, h: -1 }; assert.equal(floorOf(f, w), -1); assert(f.x === 2600 && f.h === FH - 1);
    const u = { x: 1600, y: 2700, h: 150 }; movePlayer(u, 0, -1, 'spec', 1, w, .2); assert(u.y >= 2680, 'под перекрытие не войти'); }
  { // щель: стоя не пройти, приседом и скольжением можно; скольжение быстрее бега и с паузой
    const [r] = mk(), v = r.vents.find(b => b.w === 40 && b.h === 120 && b.x < 1300), go = low => { const q = { x: v.x - 40, y: v.y + 60, h: 0 }; for (let i = 0; i < 40; i++) movePlayer(q, 1, 0, 'spec', 1, r.walls, DT, low); return q.x > v.x + 60; }; assert(!go(false)); assert(go(true));
    const [r2, p] = mk(); put(p, 2600, 1800); r2.input(1, { mx: 1, my: 0, ang: 0, sl: 1 }); r2.step(DT); assert(p.slide > 0 && p.mul > 2 && p.cr); r2.input(1, { mx: 1, my: 0, ang: 0, sl: 1 }); sec(r2, 1); r2.input(1, { mx: 1, my: 0, ang: 0, sl: 1 }); r2.step(DT); assert(!p.slide, 'пауза между скольжениями'); assert(p.stam > 4.9, 'выносливость цела'); }
  { // лифт по кнопке
    const [r, p] = mk(); put(p, 2600, 480); r.input(1, { mx: 0, my: 0, ang: 0, u: 1 }); r.step(DT); assert.equal(r.el.to, FH); r.input(1, { mx: 0, my: 0, ang: 0 }); sec(r, 3); assert.equal(r.el.z, FH); assert.equal(groundAt(r.walls, 2600, 480, FH - 5, r.el.z), FH); }
  { // дверь: открыть, закрыть, подпереть ящиком; ящик тащат медленнее и без стрельбы
    const [r, p] = mk(), k = SIEGE.opens.findIndex(o => o.kind === 'door' && !o.gate && o.f === 0), b = SIEGE.opens[k]; put(p, b.x + b.w / 2 + (b.w < b.h ? 50 : 0), b.y + b.h / 2 + (b.w < b.h ? 0 : 50)); const F = () => { r.input(1, { mx: 0, my: 0, ang: 0, u: 1, f: 1 }); r.step(DT); r.input(1, { mx: 0, my: 0, ang: 0, f: 1 }); r.step(DT); };
    F(); assert.equal(r.ops[k].s, 1); F(); assert.equal(r.ops[k].s, 0); const c = r.cells[0]; Object.assign(c, { x: p.x, y: p.y }); p.carry = c; c.by = p; const m = p.slots[0].mag; r.step(DT); assert(p.mul < .9 && p.mul > .6); assert.equal(p.slots[0].mag, m, 'с ящиком не стреляет'); F(); assert.equal(r.ops[k].s, 3); assert.equal(p.carry, null); assert.equal(r.cells.length, BRACES.length - 1);
    const at = (r.flow.cost.reduce((a, v) => a + (v === 12 ? 1 : 0), 0)), far = r.flowB.cost.reduce((a, v) => a + (v === 150 ? 1 : 0), 0); assert(at > 0 && far === at, 'половине роя подпёртая дверь дорогая'); r.hurtOp(k, 9999); assert.equal(r.ops[k].s, 0, 'сначала ломают подпорку'); r.hurtOp(k, 9999); assert.equal(r.ops[k].s, 2); }
  { // рой прорывается внутрь; стекло бьётся пулей; подпёртая дверь держится дольше
    const [r, p] = mk('jugg'); put(p, 760, 780); p.hp = 1e9; for (let i = 0; i < 12; i++) r.addEnemy(i % 3 ? 'walker' : 'runner', 150, 760 + i); const t = sec(r, 60, () => r.enemies.some(e => dist2(e, p) < 60)); assert(t < 60, 'рой не дошёл'); assert(r.ops.some(o => o.s === 2), 'никто ничего не сломал');
    const [g, q] = mk(), k = SIEGE.opens.findIndex(o => o.kind === 'glass' && o.f === 0 && o.w > o.h && o.y > 1000 && o.y < 1300), b = SIEGE.opens[k]; put(q, b.x + b.w / 2, b.y + 120); g.addEnemy('walker', b.x + b.w / 2, b.y - 90); const hp = g.enemies[0].hp; g.input(1, { mx: 0, my: 0, ang: -Math.PI / 2, pt: 0, f: 1 }); sec(g, .4); assert.equal(g.ops[k].s, 2); assert(!g.enemies.length || g.enemies[0].hp < hp, 'пуля не прошла сквозь стекло'); }
  { // ходячий прыгает в дыру всегда и теряет здоровье, раненый бегун ищет спуск
    const [r, p] = mk(); put(p, 2600, 1800); p.hp = 1e9; r.addEnemy('walker', 2060 + L, 1800); const e = r.enemies[0]; assert(sec(r, 12, () => e.x < L && !e.h) < 12, 'не спрыгнул'); assert(e.hp < e.max * .75 && e.hp > 0); r.enemies = []; r.addEnemy('runner', 2060 + L, 1800); const u = r.enemies[0]; u.hp = u.max * .6; let fell = false; const s = sec(r, 60, () => { if (u.h > 150 && !u.climb && u.x < L) fell = true; return u.x < L && !u.h; }); assert(!fell && s < 60, 'раненый бегун ' + (fell ? 'прыгнул' : 'не спустился')); }
  { // в лаз по одному и ползком; пули летят в дыру; голова, тело, ноги
    const [r, p] = mk(), v = r.vents.find(b => b.w === 40 && b.h === 120 && b.x < 1300); put(p, v.x + 200, v.y + 60); p.hp = 1e9; for (let i = 0; i < 4; i++) r.addEnemy('walker', v.x - 60 - i * 34, v.y + 60); let most = 0; sec(r, 6, () => { most = Math.max(most, r.enemies.filter(e => segRect(e.x, e.y, e.x, e.y, v) >= 0).length); }); assert(most === 1, 'в лазе врагов ' + most);
    const [g, q] = mk(); put(q, 2600 + L + 460, 1800); g.addEnemy('walker', 2600, 1800); const w = g.enemies[0]; w.sleep = true; const hp = w.hp, pt = Math.atan2(40 - (FH + 55), 460); g.input(1, { mx: 0, my: 0, ang: Math.PI, pt, f: 1 }); sec(g, 2.4); assert(w.hp < hp, 'сверху в дыру не попасть');
    assert.equal(zoneOf({ type: 'walker', x: 0, y: 0 }, 0, 0, 66, 1, 0), 1.8); assert.equal(zoneOf({ type: 'walker', x: 0, y: 0 }, 0, 0, 45, 1, 0), 1); assert.equal(zoneOf({ type: 'walker', x: 0, y: 0 }, 0, 0, 15, 1, 0), .7); assert.equal(zoneOf({ type: 'spider', x: 0, y: 0 }, 0, 0, 30, 1, 0), 1); }
  { // после начала боя правила двух этажей не выключаются, а боец проходит весь путь как в браузере: по завалу наверх, прыжок в дыру
    const r = new Room('pve', 'siege'); r.join(1, 'А', 'spartan'); r.start(); assert(r.lab && r.ops && r.open.length === SIEGE.opens.length); const p = r.players.get(1); put(p, 2850, 1900); const pos = { x: 2850, y: 1900, h: 0, vh: 0 }; let fc = p.fc, sent = 0, fix = 0, up = false;
    const walk = (x, y, jump, max = 4) => { for (let t = 0; t < max * 60; t++) { const X = pos.x >= L ? pos.x - L : pos.x, d = Math.hypot(x - X, y - pos.y); if (d < 20 && !pos.air) return true; if (jump && !pos.air) { pos.vh = 232; pos.air = true; } movePlayer(pos, d > 4 ? (x - X) / d : 0, d > 4 ? (y - pos.y) / d : 0, 'spartan', 1, r.walls, 1 / 60); const g = groundAt(r.walls, pos.x, pos.y, pos.h, 0); pos.vh -= 620 / 60; pos.h += pos.vh / 60; if (pos.h <= g) { pos.h = g; pos.vh = 0; pos.air = false; } else pos.air = true; floorOf(pos, r.walls); if (t % 2) { r.enemies = []; r.queue = []; r.phase = 'play'; r.step(DT); r.ev = []; } if (++sent % 3 === 0) r.input(1, { x: pos.x, y: pos.y, h: Math.round(pos.h), mx: 0, my: 0, ang: 0, fc }); if (p.fc !== fc) { fc = p.fc; fix++; Object.assign(pos, { x: p.x, y: p.y, h: p.h, vh: 0 }); } if (pos.x >= L) up = true; } return false; };
    for (const q of [[2943, 1925], [2875, 2040], [2769, 2125], [2644, 2162], [2660, 2380]]) assert(walk(...q, true), 'не залез к ' + q); assert(pos.x >= L && p.x >= L && Math.abs(p.h) < 60, 'не на втором этаже'); walk(2600, 2100, false, 3); sec(r, .5); assert(pos.x < L && p.x < L, 'не упал в дыру'); assert(fix < 2, 'сервер дёргал бойца раз: ' + fix); }
  { // способности: Дух Воина, турель, дроны, пианино, купол
    const use = (cls, foes, at = [2600, 1800]) => { const [r, p] = mk(cls); put(p, ...at); p.hp = 1e9; for (const [t, x, y] of foes) r.addEnemy(t, x, y); p.ch = 1; r.input(1, { mx: 0, my: 0, ang: 0, pt: 0, q: 1, qx: at[0] + 200, qy: at[1] }); r.step(DT); r.ev = []; return [r, p]; };
    { const [r, p] = use('spartan', [['tank', 2900, 1800], ['tank', 2300, 1800]]); assert(p.ab > 29); const h = r.enemies.map(e => e.hp); sec(r, 2); assert(r.enemies.every((e, i) => e.hp < h[i]), 'копья должны лететь в обе стороны'); }
    { const [r, p] = use('jugg', [['tank', 3050, 1700], ['walker', 3000, 1900]]); const t = r.turrets.find(t => t.auto === 1); assert(t && t.ammo > 100); sec(r, 1); assert(t.ammo < 170, 'турель не стреляет'); t.ammo = 0; r.enemies = []; r.addEnemy('walker', 2850, 1800); put(p, 2850, 1900); sec(r, 6); assert(t.hp < t.max, 'зомби должны идти к турели, а не к бойцу'); const [q, w] = use('jugg', []); const u = q.turrets[0]; u.ammo = 0; put(w, u.x + 30, u.y); w.it.ammo = 1; const F = () => { q.input(1, { mx: 0, my: 0, ang: 0, u: 1 }); q.step(DT); q.input(1, { mx: 0, my: 0, ang: 0 }); q.step(DT); }; F(); assert.equal(u.ammo, 0, 'одной единицы мало'); w.it.ammo = 2; F(); assert(u.ammo > 100 && w.it.ammo === 0); }
    { const [r] = use('spec', [['walker', 2850, 1800], ['walker', 2860, 1840], ['walker', 2850, 1760], ['walker', 2880, 1800], ['walker', 2870, 1780]]); assert.equal(r.drones.length, 2); sec(r, 8); assert(r.enemies.length < 5, 'дроны никого не убили'); }
    { const [r] = use('jester', [['walker', 2800, 1800], ['tank', 2820, 1800], ['tank', 2990, 1960]]); r.enemies.at(-1).sleep = true; sec(r, 1.4); assert(!r.enemies.some(e => e.type === 'walker'), 'не придавило'); assert.equal(r.pianos.length, 1); const far = r.enemies.at(-1).hp; sec(r, 2.2); assert.equal(r.pianos.length, 0); assert(!r.enemies.length || r.enemies.at(-1).hp < far); }
    { const [r, p] = use('phantom', [['walker', 2850, 1800]]); p.inv = 0; const e = r.enemies[0]; let near = 1e9; sec(r, 5, () => { near = Math.min(near, dist2(e, p)); }); assert(p.hp === 1e9, 'под куполом ранили'); const [q, w] = use('phantom', [['feeler', 2760, 1800]]); sec(q, 2, () => q.alarm); assert(q.alarm, 'щупальце должно пройти сквозь купол'); } }
  { // Громила: замах полсекунды, стоящего бьёт, отошедшего нет; раненый наполовину ревёт
    const go = away => { const [r, p] = mk(); put(p, 2600, 1800); p.hp = 1e6; r.addEnemy('brute', 2640, 1800); const e = r.enemies[0]; e.cd = 0; let t0 = -1, hit = -1; for (let i = 0; i < 60; i++) { r.step(DT); if (e.sw && t0 < 0) t0 = i; if (away && t0 >= 0 && i === t0 + 5) put(p, 2300, 1800); if (hit < 0 && p.hp < 1e6) hit = i; r.ev = []; } return [t0, hit]; };
    const [t0, hit] = go(false); assert(t0 >= 0 && hit - t0 >= 15 && hit - t0 <= 22, `замах ${t0}, удар ${hit}`); assert.equal(go(true)[1], -1, 'ушёл из-под удара'); const [r, p] = mk(); r.addEnemy('brute', 2700, 1800); const e = r.enemies[0]; r.hurtEnemy(e, e.max * .6, p, 0, 0); assert(e.roar > 0 && e.pow > 0); }
  { // паук держит дистанцию и плюёт, вплотную кусает; щупальца поднимают тревогу; враг сверху стреляет вниз сквозь дыру
    const [r, p] = mk(); put(p, 2300, 1800); p.hp = 1e9; r.addEnemy('spider', 2700, 1800); const e = r.enemies[0]; let shots = 0, near = 1e9; for (let i = 0; i < 180; i++) { r.step(DT); shots += r.ev.filter(q => q[0] === 's' && !q[7]).length; r.ev = []; near = Math.min(near, dist2(e, p)); } assert(shots >= 2 && near > 180, `паук: плевков ${shots}, ближе всего ${near | 0}`); Object.assign(e, { x: p.x + 90, y: p.y, bite: 0 }); const hp = p.hp; sec(r, 2); assert(e.bite > 0 || p.hp < hp, 'вплотную не прыгнул');
    const [g, q] = mk(); put(q, 2600, 1800); g.addEnemy('feeler', 2720, 1800); g.addEnemy('walker', 760, 780); g.step(DT); assert(g.alarm && g.ev.some(v => v[0] === 'c' && v[2] === 8)); const [b, z] = mk(); put(z, 2600, 1800); z.hp = 1e9; b.addEnemy('spitter', 2600 + L, 1290); let seen = 0; for (let i = 0; i < 120; i++) { b.step(DT); seen += b.ev.filter(v => v[0] === 's' && !v[7]).length; b.ev = []; } assert(b.through({ type: 'spitter', x: 2600 + L, y: 1340 }, z) >= 0); }
  { // удары: сверху разрубает, молоток сплющивает, взрыв рвёт на куски
    const how = (cls, kind, want) => { for (let n = 0; n < 60; n++) { const [r, p] = mk(cls); put(p, 2600, 1800); r.addEnemy('walker', 2650, 1800); r.enemies[0].hp = 5; p.ang = 0; p.in.pt = 0; r.swing(p, kind); const k = r.ev.find(e => e[0] === 'k'); if (k && k[4] === want) return true; } return false; }; assert(how('spartan', 'sword', 3)); assert(how('spartan', 'sword', 5)); assert(how('jester', 'toy', 4)); assert(how('spartan', 'sword', 2)); const [r, p] = mk(); put(p, 2600, 1800); r.addEnemy('walker', 2700, 1800); r.explode(2700, 1790, { w: { dmg: 200, splash: 150 }, owner: p }); assert(r.ev.some(e => e[0] === 'k' && e[4] === 6)); }
  { // скорость: 90 врагов на карте
    const [r, p] = mk(); p.hp = 1e9; for (let i = 0; i < 90; i++) { const s = SPAWNS[i % SPAWNS.length]; r.addEnemy(i % 9 ? 'walker' : 'tank', s[0] + i % 7 * 5, s[1] + i % 5 * 5); } const t = performance.now(); sec(r, 3); const ms = (performance.now() - t) / 90; console.log('ход правил при 90 врагах, мс:', ms.toFixed(2)); assert(ms < 25); }
}
if (!part || part === 'rules' || part === 'logic') {
{ // места и команды
  const r = new Room('pvp', 'port');
  for (let i = 1; i <= 6; i++) assert(r.join(i, 'p' + i, 'spec'));
  assert(!r.join(7, 'x', 'spec'));
  assert.equal([...r.players.values()].filter(p => p.team === 1).length, 3);
  r.input(1, { mx: 'x', my: null, ang: Infinity, n: {} }); run(r, .1);
  assert(Number.isFinite(r.players.get(1).x), 'мусор в управлении не ломает бойца');
}
{ // 3D: пуля летит по наклону прицела, поверх мешков, а на мешки можно залезть
  const shot = (pt, h, dist, type = 'walker') => { const r = new Room('pve', 'port'); r.join(1, 'А', 'spec'); r.phase = 'play'; r.walls = [{ x: 560, y: 480, w: 30, h: 60, tall: false }]; const p = r.players.get(1); Object.assign(p, { x: 500, y: 510, h, ang: 0 }); p.in.pt = pt; r.addEnemy(type, 500 + dist, 510); const e = r.enemies[0]; e.hp = e.max = 1000; r.shoot(p.x, p.y, 0, { dmg: 50, spd: 900, life: 1 }, 'ak', p); for (let i = 0; i < 40; i++) r.stepBullets(1 / 30); return 1000 - e.hp; };
  assert(shot(0, 0, 250) > 0, 'стоя стреляет поверх мешков'); assert.equal(shot(.6, 0, 250), 0, 'задрал ствол: выше головы'); assert.equal(shot(-.5, 0, 250), 0, 'в землю'); assert.equal(shot(0, 0, 250, 'spider'), 0, 'над пауком'); assert(shot(-.33, 36, 250, 'spider') > 0, 'с мешков вниз по пауку');
  const w = [{ x: 560, y: 480, w: 30, h: 60, tall: false }], q = { x: 540, y: 510, h: 0 }; for (let i = 0; i < 20; i++) movePlayer(q, 1, 0, 'spec', 1, w, 1 / 30); assert(q.x < 550, 'с земли мешки не пройти');
  q.h = 40; for (let i = 0; i < 4; i++) movePlayer(q, 1, 0, 'spec', 1, w, 1 / 30); assert(q.x > 560 && groundAt(w, q.x, q.y, 40) === LOW_H, 'в прыжке встаёт на мешки');
}
{ // фейерверки шута: квадрат из четырёх ракет, который не расползается
  const r = new Room('pve', 'port'); r.join(1, 'Ш', 'jester'); r.phase = 'play'; r.walls = []; const p = r.players.get(1); Object.assign(p, { x: 500, y: 500, ang: 0, cd: 0 }); p.in.pt = 0; const w = WEAPONS.salute;
  r.fire(p, r.gun('salute'), w, { f: true }, 1 / 30); assert.equal(r.bullets.length, 4); for (let i = 0; i < 12; i++) r.stepBullets(1 / 30);
  const ys = [...new Set(r.bullets.map(b => Math.round(b.y)))], zs = [...new Set(r.bullets.map(b => Math.round(b.z)))]; assert.equal(ys.length, 2); assert.equal(zs.length, 2); assert.equal(Math.abs(ys[0] - ys[1]), 2 * w.quad); assert.equal(Math.abs(zs[0] - zs[1]), 2 * w.quad); assert(r.bullets.every(b => b.x === r.bullets[0].x), 'летят вровень');
}
for (const map of Object.keys(MAPS)) { // призывателей трое, каждый из своего угла карты, на свободном месте; зовут только рыцарей и магов
  const r = new Room('pve', map, true); r.join(1, 'А', 'spec'); r.phase = 'play'; r.wave = 3; r.enemies = []; r.queue = r.horde(8, ['summoner']).filter(t => t === 'summoner'); assert.equal(r.queue.length, 3);
  while (r.queue.length) r.arrive(); const q = r.enemies, RW = r.wood ? r.W : W, RH = r.wood ? r.H : H, side = e => (e.x > RW / 2 ? 1 : 0) + (e.y > RH / 2 ? 2 : 0); assert.equal(new Set(q.map(side)).size, 3, `углы: ${map} ${q.map(e => [e.x, e.y])}`);
  for (const e of q) { assert(!r.walls.some(b => segRect(e.x, e.y, e.x, e.y, b, 18) >= 0), 'призыватель в стене'); assert(Math.min(e.x, RW - e.x) < 560 && Math.min(e.y, RH - e.y) < 560, `далеко от угла: ${map} ${e.x} ${e.y}`); }
  const Z = q[0]; r.enemies = [Z]; Z.cast = .01; Z.spell = 'gate'; const P9 = r.players.get(1); r.summon(Z, P9, 0, .1); assert.equal(r.gates9.length, 3); for (let i = 0; i < 80; i++) r.stepGates(DT); const kids = r.enemies.slice(1); assert.deepEqual(kids.map(e => e.type).sort(), ['kheavy', 'kheavy', 'kmage', 'kmage', 'knight', 'knight']); assert(kids.every(e => e.form), 'сначала строй'); assert(!ENEMIES.roach);
}
{ // бег тратит выносливость и быстрее шага, присед медленнее; выдохшийся не бежит
  const r = new Room('pve', 'port'); r.join(1, 'Б', 'spec'); r.phase = 'play'; r.walls = []; r.crates = []; r.box = null; const p = r.players.get(1);
  const go = (keys, sec) => { Object.assign(p, { x: 500, y: 500, lx: 500, ly: 500 }); Object.assign(p.in, { mx: 1, my: 0, pos: false, c: false, run: false, f: false }, keys); const n = sec * 30, x = p.x; for (let i = 0; i < n; i++) r.stepPlayer ? r.stepPlayer(p, 1 / 30) : r.step(1 / 30); return p.x - x; };
  const walk = go({}, 1); p.stam = 5; go({ run: true }, .2); const run = go({ run: true }, 1), sq = (go({ c: true }, .2), go({ c: true }, 1)); assert(run > walk * 1.3, `бег ${run} шаг ${walk}`); assert(sq < walk * .65, `присед ${sq}`);
  p.stam = 5; go({ run: true }, 6); assert(p.tired && !p.run, 'выдохся'); Object.assign(p.in, { mx: 0, run: false }); for (let i = 0; i < 200; i++) r.stepPlayer ? r.stepPlayer(p, 1 / 30) : r.step(1 / 30); assert(!p.tired && p.stam > 4, 'отдышался');
}
{ // укрытие: издалека не пробить, прижавшись можно стрелять поверх
  const duel = (ax, bx) => {
    const r = new Room('pvp', 'port', false, () => .5);
    r.join(1, 'a', 'spec'); r.join(2, 'b', 'spec'); r.start();
    const a = r.players.get(1), b = r.players.get(2);
    Object.assign(a, { x: ax, y: 1140, inv: 0 }); Object.assign(b, { x: bx, y: 1140, inv: 0 });
    r.input(1, { ...idle, f: 1 }); run(r, 1);
    return CLASSES.spec.hp - b.hp;
  };
  assert.equal(duel(900, 1100), 0, 'укрытие защищает');
  assert(duel(975, 1200) > 0, 'поверх укрытия можно стрелять');
}
{ // PvP до 20 очков, затем снова сбор
  const r = new Room('pvp', 'port');
  r.join(1, 'a', 'titan'); assert(r.start()); r.join(2, 'b', 'spec'); assert.equal(r.start(), '');
  const [a, b] = [r.players.get(1), r.players.get(2)];
  for (let i = 0; i < 20; i++) { b.inv = 0; b.st = 0; b.hp = 1; r.hurtPlayer(b, 5, a); }
  assert.equal(r.phase, 'end'); assert.equal(r.score[0], 20);
  run(r, 9); assert.equal(r.phase, 'lobby');
}
{ // ранение, помощь, предметы, перезарядка, ящики
  const r = new Room('pve', 'port');
  r.join(1, 'a', 'titan'); r.join(2, 'a', 'phantom'); r.start(); r.phase = 'play'; r.queue = ['walker']; r.spawnT = 1e9; r.crates = [];
  const [a, b] = [r.players.get(1), r.players.get(2)], hold = (id, o, s) => { r.input(id, { ...idle, ...o }); run(r, s); r.input(id, idle); run(r, .1); };
  assert.equal(b.name, 'a 2');
  const fall = p => { p.inv = 0; p.burn = 0; r.hurtPlayer(p, 999, null); };
  fall(b); assert.equal(b.st, 1);
  a.x = b.x + 20; a.y = b.y; hold(1, { e: 1 }, 3); assert.equal(b.st, 0, 'подняли руками');
  fall(b); b.t = .1; run(r, .3); assert.equal(b.st, 2);
  hold(1, { e: 1 }, 3); assert.equal(b.st, 2, 'умершего руками не поднять');
  hold(1, { s: 6, f: 1 }, 2); assert.deepEqual([b.st, a.it.defib], [0, 0], 'дефибриллятор');
  fall(b); hold(2, { a: 1 }, 2); assert.deepEqual([b.st, b.it.defib], [0, 0], 'поднял себя сам');
  b.hp = 10; hold(1, { s: 3, f: 1 }, 1); assert.equal(b.hp, 10, 'короткое нажатие не лечит');
  hold(1, { f: 1 }, 2.4); assert.deepEqual([b.hp, a.it.med], [60, 0], 'аптечка даёт половину');
  hold(2, { s: 4, a: 1 }, 1); assert.deepEqual([b.hp, b.it.syr, b.it.med], [85, 0, 1], 'шприц даёт четверть');
  hold(1, { s: 1, f: 1 }, 3); assert.equal(a.slots[0].mag, 0);
  run(r, 3); assert.deepEqual([a.slots[0].mag, a.slots[0].res], [8, 48]);
  a.slots[0].res = 0; hold(1, { s: 5, a: 1 }, 1.5); assert.deepEqual([a.slots[0].res, a.it.ammo], [28, 0], 'патроны себе');
  r.crates = [{ id: 0, k: 'gun', w: 'smg', x: a.x, y: a.y, t: 0 }, { id: 1, k: 'special', w: 'ice', x: a.x, y: a.y, t: 0 }];
  hold(1, { e: 1 }, .1); assert.equal(a.slots[1].w, 'smg'); assert.equal(a.sp.w, 'ice'); a.sel = 6;
  r.crates = []; run(r, 26); assert.deepEqual([a.sp, a.sel], [null, 0], 'временное оружие кончилось');
  a.hp = 5; b.hp = 5; r.miracle = { x: a.x, y: a.y, t: 9 }; run(r, .1);
  assert.deepEqual([a.hp, b.hp, a.slots[0].res], [170, 100, 56], 'чудо-перк для всех');
  r.miracle = { x: 100, y: 100, t: 1 }; run(r, 1.2); assert.equal(r.miracle, null, 'чудо-перк исчез');
}
{ // сброс и передача оружия, ночь и очки
  const r = new Room('pve', 'port');
  r.join(1, 'a', 'spec'); r.join(2, 'b', 'titan'); r.crates = [];
  const [a, b] = [r.players.get(1), r.players.get(2)], act = (id, o) => { r.input(id, { ...idle, ...o }); run(r, .1); r.input(id, idle); run(r, .1); };
  act(1, { drop: 1 }); assert.deepEqual([a.slots.length, r.crates.length], [1, 0], 'последнее оружие не бросить');
  a.slots[1] = { w: 'smg', mag: 7, res: 11 }; a.sel = 1; act(1, { drop: 1 });
  assert.deepEqual([a.slots.length, a.sel, r.crates.length], [1, 0, 1]);
  r.fillCrates(); r.crates = r.crates.filter(c => c.k === 'drop'); assert.equal(r.crates.length, 1, 'лежит и после волны');
  b.x = r.crates[0].x; b.y = r.crates[0].y; act(2, { e: 1 });
  assert.deepEqual([b.slots[1], r.crates.length], [{ w: 'smg', mag: 7, res: 11 }, 0], 'товарищ взял с теми же патронами');
  a.x = 1700; a.y = 1000; a.sp = { ...r.gun('ice'), t: 20 }; a.sel = 6; act(1, { drop: 1 }); b.x = r.crates[0].x; b.y = r.crates[0].y; act(2, { e: 1 });
  assert(!a.sp && b.sp.w === 'ice' && b.sp.t > 19 && b.sp.t <= 20, 'временное оружие передано с остатком');
  assert.equal(r.toggleNight(1), ''); assert.equal(r.crates.filter(c => c.k === 'nv').length, 2);
  Object.assign(a, { x: r.crates.at(-1).x, y: r.crates.at(-1).y }); run(r, .1); assert(a.nv > 39 && !b.nv, 'очки только у подобравшего');
  r.toggleNight(1); assert(!r.crates.some(c => c.k === 'nv'));
  const v = new Room('pvp', 'port'); v.join(1, 'a', 'spec'); v.join(2, 'b', 'spec'); v.start(); assert(v.toggleNight(1)); assert(!v.night);
}
{ // комната: вход, лишние и испорченные сообщения, выход
  const sock = () => ({ got: [], send(s) { this.got.push(JSON.parse(s)); }, close() { this.closed = true; } });
  const h = new Host('ABCD'), a = sock(), b = sock(), join = o => JSON.stringify({ t: 'join', name: 'x', cls: 'spec', ...o });
  h.message(a, join({ mode: 'pve', map: 'port' }), false); assert.equal(a.got[0].text, 'Комната не найдена'); assert(!h.sim);
  for (const bad of ['{', 'null', '5', join({ cls: '__proto__' }), join({ mode: 'pve', map: 'constructor' }), 'x'.repeat(2000)]) h.message(a, bad, true);
  assert(!h.sim);
  h.message(a, join({ mode: 'pve', map: 'port', night: true }), true); assert.equal(a.got[1].code, 'ABCD'); assert(h.sim.night);
  h.message(b, join({}), false); assert.equal(h.sim.players.size, 2);
  h.message(b, '{"t":"night"}'); assert(!h.sim.night);
  h.last -= 100; h.loop(); assert(b.got.some(m => m.t === 's' && m.me));
  h.socks.get(b).at -= 16 * 60000; h.last -= 100; h.loop(); assert(b.closed && h.sim.players.size === 1, 'бездействующий отключён');
  for (let i = 0; i < 300 && !a.closed; i++) h.message(a, '{"t":"i"}'); assert(a.closed, 'поток сообщений обрывается');
  h.close(a); h.emptyAt -= 61000; h.loop(); assert(!h.sim, 'пустая комната закрыта');
}
{ // граната, огонь, лёд, дробовик
  const r = new Room('pve', 'port', false, () => .5);
  r.join(1, 'a', 'spec'); r.start(); r.phase = 'play'; r.queue = ['walker']; r.spawnT = 1e9; r.crates = [];
  const p = r.players.get(1); Object.assign(p, { x: 1700, y: 1000, inv: 1e9 });
  const foe = (x, type = 'walker') => { r.enemies = []; r.addEnemy(type, x, 1000); return r.enemies[0]; };
  foe(2000); r.input(1, { ...idle, g: 1, gx: 1980, gy: 1000 }); run(r, 1); assert.deepEqual([r.enemies.length, p.nades], [0, 1]);
  const t = nadeTarget(r.walls, 1700, 1000, 9000, 1000); assert(t.x < 2300);
  assert(nadeTarget(r.walls, 1500, 820, 1700, 820).x < 1580, 'граната не проходит сквозь стену');
  let e = foe(1850); p.sp = { ...r.gun('ice'), t: 99 }; r.input(1, { ...idle, s: 7, f: 1 }); run(r, 1.2); assert(e.ice > 0, 'заморозка');
  e = foe(1850); p.sp = null; p.sel = 0; p.slots[0] = r.gun('flame'); r.input(1, { ...idle, f: 1 }); run(r, .5); assert(!r.enemies.length || e.burn > 0, 'горит');
  foe(1760); p.slots[0] = r.gun('shotgun'); p.cd = 0; r.bullets = []; run(r, .2); assert.equal(r.enemies.length, 0, 'дробовик в упор');
  const s = Object.entries(WEAPONS).filter(([, w]) => !w.special); assert(s.every(([k, w]) => k === 'smg' || w.dual || (w.rps <= WEAPONS.smg.rps && w.rl > WEAPONS.smg.rl)));
}
for (const map of ['port', 'lab']) { // каждый враг доходит до бойца с любой точки появления
  for (const type of Object.keys(ENEMIES).filter(k => ENEMIES[k].spd && !ENEMIES[k].reach)) for (const [x, y] of [[60, 60], [W - 60, 60], [60, H - 60], [1700, H - 60], [60, 800]]) {
    const r = new Room('pve', map);
    r.join(1, 'a', 'spec'); r.start(); r.phase = 'play'; r.queue = ['walker']; r.spawnT = 999;
    const p = r.players.get(1); Object.assign(p, { x: 1100, y: 1050, inv: 999 });
    r.addEnemy(type, x, y); const e = r.enemies[0];
    let ok = false;
    for (let i = 0; i < 90 * 30 && !ok; i++) { r.step(DT); ok = Math.hypot(e.x - p.x, e.y - p.y) < (ENEMIES[type].range || 90); }
    assert(ok, `${type} застрял: ${map} из ${x},${y}, стоит в ${e.x | 0},${e.y | 0}`);
  }
}
}
if (!part || part === 'new') {
const fight = (...cls) => { // бой без волн: врагов ставим сами
  const r = new Room('pve', 'port', false, () => .5);
  cls.forEach((c, i) => r.join(i + 1, c, c)); r.start(); r.phase = 'play'; r.queue = ['walker']; r.spawnT = 1e9; r.crates = [];
  const P = [...r.players.values()]; P.forEach((p, i) => Object.assign(p, { x: 1700 + i * 60, y: 1000, inv: 0, ch: 1 }));
  return [r, ...P];
};
const press = (r, id, o) => { r.input(id, { ...idle, ...o }); r.step(DT); r.input(id, idle); };
{ // шкала: только убийства, медленно, хранится между волнами и после гибели, в новой игре пустая
  const [r, p] = fight('spec'); p.ch = 0;
  const kill = type => { r.addEnemy(type, 100, 100); r.hurtEnemy(r.enemies.at(-1), 1e6, p, 0, 0); };
  for (let i = 0; i < 24; i++) kill('walker'); assert(p.ch < 1); press(r, 1, { q: 1, qx: 1900, qy: 1000 }); assert(!p.ab, 'рано');
  kill('walker'); assert(p.ch > .999); p.ch = 1; kill('queen'); assert.equal(p.ch, 1);
  r.enemies = []; r.queue = []; r.step(DT); assert.equal(r.phase, 'break'); run(r, 11); assert.equal(r.wave, 2); assert.equal(p.ch, 1, 'сохранилась на следующую волну');
  p.inv = 0; r.hurtPlayer(p, 1e4, null); assert.equal(p.st, 1); r.raise(p, 1); assert.equal(p.ch, 1);
  p.ab = 1; p.ch = 0; kill('queen'); assert.equal(p.ch, 0, 'во время способности не растёт');
  r.phase = 'lobby'; p.ch = 1; r.start(); assert.equal(p.ch, 0);
}
{ // титан: броня и ракеты по области
  const [r, p] = fight('titan'); r.hurtPlayer(p, 100, null); assert(p.hp > 100 && p.hp < 105);
  let seed = 7; r.rand = () => (seed = seed * 16807 % 2147483647) / 2147483647; // повторяемый разброс ракет
  for (let i = 0; i < 6; i++) r.addEnemy('walker', 2150 + i * 25, 1000);
  press(r, 1, { q: 1, qx: 2200, qy: 1000 }); assert.equal(p.ch, 0); p.x = 100; p.y = 1140; run(r, 4.2); assert(r.enemies.length <= 2, 'ракеты накрыли область: ' + r.enemies.length); assert.equal(r.strikes.length, 0);
}
{ // фантом: купол закрывает союзника и турель, не пускает врагов, замедляет и кончается
  const [r, p, m] = fight('phantom', 'spec'); press(r, 1, { q: 1 }); assert(p.ab > 7); run(r, .1); assert(p.mul < .7);
  r.hurtPlayer(m, 50, null); r.hurtPlayer(p, 50, null); assert.deepEqual([p.hp, m.hp], [100, 120]);
  r.addTurret({ x: 1700, y: 1060 }); m.tur = r.turrets[0]; r.hurtPlayer(m, 50, null); assert.equal(m.tur.hp, 700); m.tur = null;
  r.addEnemy('walker', 1760, 1300); run(r, 6); assert(Math.hypot(r.enemies[0].x - p.x, r.enemies[0].y - p.y) > 125, 'враг снаружи');
  run(r, 2); m.inv = 0; r.hurtPlayer(m, 50, null); assert(m.hp <= 70, 'купол кончился');
  const v = new Room('pvp', 'port', false, () => .5); v.join(1, 'a', 'phantom'); v.join(2, 'b', 'spec'); v.start(); v.crates = [];
  const [a, b] = v.players.values(); Object.assign(a, { x: 1700, y: 1000, ch: 1, inv: 0 }); Object.assign(b, { x: 2000, y: 1000 });
  press(v, 1, { q: 1 }); v.input(2, { ...idle, ang: Math.PI, f: 1 }); run(v, 2); assert.equal(a.hp, 100, 'чужие пули не проходят'); run(v, 8); assert(a.hp < 100 || a.d);
}
{ // спецназовец: в дыму враги не видят и не бьют
  const [r, p] = fight('spec'); r.smokes.push({ x: 1700, y: 1000, t: 9, r: SMOKE, team: p.team }); run(r, 1); assert.equal(r.smokes.length, 1);
  r.addEnemy('walker', 1730, 1000); r.addEnemy('spitter', 1700, 1000 + SMOKE + 60); run(r, 5); assert.equal(p.hp, 120, 'в дыму не ранят');
  run(r, 9); assert.equal(r.smokes.length, 0); assert(p.hp < 120 || p.st, 'дым рассеялся');
}
{ // стрелок: Q лечит рядом, E даёт патроны, впустую не тратится
  const [r, p, m] = fight('shooter', 'titan'); press(r, 1, { q: 1 }); assert.equal(p.ch, 1, 'все здоровы'); press(r, 1, { e: 1 }); assert.equal(p.ch, 1, 'патроны полные');
  m.hp = 10; p.hp = 10; press(r, 1, { q: 1 }); assert.equal(p.ch, 0); run(r, 8); assert(m.hp > 100 && p.hp > 60);
  p.ch = 1; m.slots[0] = { w: 'grom', mag: 0, res: 0 }; press(r, 1, { e: 1 }); assert.deepEqual([p.ch, m.slots[0].mag, m.slots[0].res], [0, 8, 56]);
  p.ch = 1; m.slots[0].res = 0; r.crates = [{ id: 0, k: 'gun', w: 'smg', x: p.x, y: p.y, t: 0 }]; press(r, 1, {}); press(r, 1, { e: 1 }); assert.deepEqual([p.ch, p.slots.length], [1, 2], 'у ящика E берёт оружие');
}
{ // пулемётчик: 8 секунд огня без расхода
  const [r, p] = fight('gunner'); p.slots[0].mag = 1; p.rl = 2; press(r, 1, { q: 1 }); r.input(1, { ...idle, f: 1 }); let n = 0;
  for (let i = 0; i < 150; i++) { r.step(DT); n += r.ev.filter(e => e[0] === 's').length; r.ev = []; assert.equal(p.rl, 0); }
  assert(n > 45); assert.equal(p.slots[0].mag, 1);
}
{ // турель: встать, стрелять, принять удар, сломаться, починить; щит чинится удержанием
  const [r, p, m] = fight('spec', 'titan'); r.addTurret({ x: 1720, y: 1000 }); const t = r.turrets[0], hold = s => { r.input(1, { ...idle, u: 1 }); run(r, s); r.input(1, idle); r.step(DT); };
  press(r, 1, { u: 1 }); assert.equal(p.tur, t); r.step(DT); m.x = 1720; press(r, 2, { u: 1 }); assert(!m.tur, 'занята');
  r.input(1, { ...idle, f: 1, mx: 1 }); run(r, 3); assert.deepEqual([p.x, p.slots[0].mag], [1720, 30]);
  r.hurtPlayer(p, 100, null); assert.deepEqual([p.hp, t.hp], [120, 600]); r.hurtPlayer(p, 700, null); assert(!p.tur && t.hp === 0);
  press(r, 1, {}); hold(.2); assert(!p.tur); hold(5); assert.equal(t.hp, 700); press(r, 1, { u: 1 }); assert.equal(p.tur, t); r.step(DT); press(r, 1, { u: 1 }); assert(!p.tur, 'сошёл');
  r.leave(1); r.step(DT); press(r, 2, { u: 1 }); assert.equal(m.tur, t); r.leave(2);
}
{ // «Прорыв»: дверь ждёт всех, отставшего переносит через 25 секунд
  const r = new Room('sector', 'base'); r.join(1, 'a', 'spec'); r.join(2, 'b', 'spec'); r.start(); const [a, b] = r.players.values();
  assert(r.toggleNight(1)); run(r, .1); r.enemies = []; r.queue = []; r.step(DT); assert.deepEqual([r.moving, r.open, r.sect], [true, 1, 0]); assert(r.enemies.length > 0); r.enemies = [];
  Object.assign(a, { x: 940, y: 960, inv: 1e9 }); b.inv = 1e9; run(r, 20); assert(r.moving, 'ждём второго'); run(r, 6);
  assert.deepEqual([r.moving, r.open, r.sect], [false, 0, 1]); assert(inside(b, SECTORS[1]), 'отставший перенесён');
  r.join(3, 'c', 'spec'); assert(inside(r.players.get(3), SECTORS[1]), 'опоздавший появляется у отряда'); r.leave(3);
  assert(r.crates.every(c => inside(c, SECTORS[1], 0))); run(r, 5); assert(r.enemies.every(e => inside(e, SECTORS[1], 0)));
}
{ // ближний бой есть у всех, приклад отбрасывает; X бросает и предметы
  for (const c of Object.keys(CLASSES)) { const [r, p] = fight(c); r.addEnemy('walker', 1745, 1000); const e = r.enemies[0]; e.hp = e.max = 1e4; e.ice = 9; r.input(1, { ...idle, m: 1 }); run(r, .1); assert(e.hp < 1e4, c + ' бьёт'); assert(MELEE[CLASSES[c].melee].name); }
  const [r, a, b] = fight('spec', 'titan'), act = (id, o) => { press(r, id, o); run(r, .1); }, near = () => { b.x = r.crates.at(-1).x; b.y = r.crates.at(-1).y; };
  act(1, { s: 3 }); act(1, { drop: 1 }); assert.deepEqual([a.it.med, r.crates.at(-1).w], [0, 'med']); act(1, { drop: 1 }); assert.equal(r.crates.length, 1, 'пусто - нечего бросать');
  near(); act(2, { e: 1 }); assert.deepEqual([b.it.med, r.crates.length], [2, 0], 'товарищ взял аптечку');
  act(1, { s: 5 }); act(1, { drop: 1 }); near(); act(2, { e: 1 }); assert.deepEqual([a.it.ammo, b.it.ammo], [0, 2]);
  act(1, { s: 6 }); act(1, { drop: 1 }); near(); act(2, { e: 1 }); assert.deepEqual([a.it.defib, b.it.defib], [0, 2]);
}
{ // броня раньше здоровья, дым вместо гранаты, парные узи, ящики
  const [r, a] = fight('spec', 'titan'), at = k => { r.crates = [{ id: 0, k, x: a.x, y: a.y, t: 0, w: '' }]; press(r, 1, {}); };
  at('vest'); assert.equal(a.ar, 100); at('helm'); assert.deepEqual([a.ar, r.crates[0].t], [100, 0], 'каска не ухудшает броню');
  a.inv = 0; r.hurtPlayer(a, 130, null); assert.deepEqual([a.ar, a.hp], [0, 90]); at('helm'); assert.equal(a.ar, 40);
  at('syr'); at('med'); assert.deepEqual([a.it.syr, a.it.med], [3, 2], 'шприцы и аптечка вместе');
  r.crates = []; const was = a.nades; r.input(1, { ...idle, g: 2, gx: a.x + 200, gy: a.y }); run(r, 1); assert.deepEqual([a.smk, a.nades, r.smokes.length, r.smokes[0].r], [0, was, 1, 140]);
  a.slots[0] = r.gun('uzi'); r.step(DT); r.ev = []; r.input(1, { ...idle, f: 1 }); r.step(DT); assert.deepEqual([r.ev.filter(e => e[0] === 's').length, a.slots[0].mag], [2, 62]);
}
{ // пауза: только создатель; комната переходит к следующему
  const [r, a] = fight('spec', 'titan'); assert(r.togglePause(2)); assert.equal(r.togglePause(1), ''); const x = a.x;
  r.input(1, { ...idle, mx: 1 }); run(r, 1); assert.equal(a.x, x); r.leave(1); assert.equal(r.owner, 2); assert.equal(r.togglePause(2), ''); assert(!r.paused);
}
{ // путь из браузера: замирание связи не сдвигает бойца, а телепорт и проход сквозь стену не работают
  const [r, a] = fight('spec', 'titan'), go = (x, y) => r.input(1, { ang: 0, x, y, fc: a.fc }); r.crates = []; r.step(DT);
  const x0 = a.x, y0 = a.y; for (let i = 1; i <= 8; i++) go(x0 + i * 11, y0); run(r, .5); assert(Math.hypot(a.x - x0 - 88, a.y - y0) < 1, 'догнал пачку'); 
  const fc = a.fc, x1 = a.x; go(x1 + 900, y0); run(r, .2); assert(a.fc > fc && a.x - x1 < 200, 'телепорт отклонён'); r.input(1, { ang: 0, x: 50, y: 50, fc }); run(r, .2); assert(a.x - x1 > -1, 'устаревший путь не принят');
  a.x += 300; r.step(DT); assert(a.fc > fc + 1, 'игра переставила бойца');
  const b = r.walls.find(b => b.tall && b.w < 200); a.x = b.x - 20; a.y = b.y + b.h / 2; r.step(DT); for (let i = 1; i <= 20; i++) { go(b.x - 20 + i * 11, a.y); r.step(DT); r.step(DT); assert(!(a.x > b.x && a.x < b.x + b.w && a.y > b.y && a.y < b.y + b.h), 'в стене'); }
}
{ // спартанец: меч и копьё, щит спереди, град стрел, шеренга копий
  let [r, p] = fight('spartan'); const foe = x => { r.enemies = []; r.addEnemy('walker', x, 1000); const e = r.enemies[0]; e.hp = e.max = 1e4; e.ice = 99; return e; };
  assert.deepEqual(p.slots.map(g => g.w), ['sword', 'spear']);
  let e = foe(1770); r.input(1, { ...idle, f: 1 }); r.step(DT); assert.equal(e.hp, 1e4 - 135, 'меч с повышенным уроном');
  e = foe(1825); run(r, .6); assert.equal(e.hp, 1e4, 'мечом не достать'); r.input(1, { ...idle, s: 2, f: 1 }); run(r, .5); assert(e.hp < 1e4, 'копьё длиннее');
  p.inv = 0; p.hp = 150; r.input(1, { ...idle, b: 1 }); r.step(DT); r.hurtPlayer(p, 100, null, { x: p.x + 50, y: p.y }); assert.equal(p.hp, 135, 'щит спереди'); assert(p.mul < .7);
  r.hurtPlayer(p, 100, null, { x: p.x - 50, y: p.y }); assert.equal(p.hp, 35, 'спина открыта'); p.hp = 150; p.sel = 0; p.slots[0] = r.gun('ak'); r.step(DT); assert(!p.guard, 'с автоматом щита нет');
  p.slots[0] = r.gun('sword'); e = foe(2100); const n = p.nades; r.input(1, { ...idle, g: 1, gx: 2100, gy: 1000 }); r.step(DT); r.input(1, idle); run(r, .7); assert.equal(e.hp, 1e4, 'стрелы ещё летят'); run(r, 1.2); assert.deepEqual([e.hp, p.nades, r.rains.length], [1e4 - 135, n - 1, 0], 'три залпа');
  p.ch = 1; r.ev = []; r.input(1, { ...idle, q: 1 }); r.step(DT); let k = 0; for (let i = 0; i < 31 * 30; i++) { r.input(1, idle); r.ev = []; r.step(DT); if (r.ev.some(e => e[6] === 'pike')) k++; } assert(k >= 5 && k <= 7 && !p.ab, 'копья примерно раз в пять секунд, полминуты: ' + k); assert(e.hp < 1e4 - 135);
}
{ // у каждой миссии есть имя и описание; рычаги, грузы и дороги достижимы на всех картах
  for (const [k, m] of Object.entries(MODES)) assert(m.name && m.about.length < 130, k);
  for (const s of SECTORS) for (const [x, y] of s.levers || []) assert(!MAPS.base.walls.some(b => segRect(x, y, x, y, b, 30) >= 0), `рычаг ${x},${y}`);
  for (const map of ['port', 'lab']) { const r = new Room('convoy', map); r.join(1, 'a', 'spec'); r.start(); const p = r.cart.path, e = p.at(-1); assert(e.x > W - 300, 'дорога до конца ' + map); assert(p.every(q => !r.walls.some(b => b.tall && segRect(q.x, q.y, q.x, q.y, b, 15) >= 0)), 'дорога не в стене ' + map); }
  const t = new Room('keys', 'twin'); t.join(1, 'a', 'spec'); t.start(); assert(t.levers.every(l => !t.walls.some(b => segRect(l.x, l.y, l.x, l.y, b, 30) >= 0)));
}
{ // груз: взять, не стрелять, передать, уронить при ранении, донести
  const r = new Room('cargo', 'port'); r.join(1, 'a', 'spec'); r.join(2, 'b', 'spec'); r.start(); r.spawnT = 1e9; r.crates = []; const [a, b] = r.players.values(), c = r.cells[0];
  Object.assign(a, { x: c.x, y: c.y }); press(r, 1, { u: 1 }); assert.equal(a.carry, c); r.step(DT); r.input(1, { ...idle, f: 1 }); run(r, .5); assert.equal(a.slots[0].mag, 30); assert(a.mul < .7);
  press(r, 1, { drop: 1 }); assert(!a.carry && !c.by); Object.assign(b, { x: c.x, y: c.y }); press(r, 2, { u: 1 }); assert.equal(b.carry, c, 'передан');
  b.inv = 0; r.hurtPlayer(b, 1e4, null); assert(!b.carry && !c.by, 'уронил'); r.raise(b, 1); press(r, 2, {}); press(r, 2, { u: 1 }); assert.equal(b.carry, c);
  Object.assign(b, { x: r.lift.x, y: r.lift.y }); run(r, .1); assert.deepEqual([r.cells.length, b.carry], [3, null]);
  Object.assign(a, { x: r.cells[0].x, y: r.cells[0].y }); press(r, 1, { u: 1 }); assert(a.carry); r.leave(1); assert(!r.cells[0].by, 'вышел из игры');
}
{ // гнездо: коконы отрастают, если не успеть
  const r = new Room('hunt', 'lab'); r.join(1, 'a', 'spec'); r.join(2, 'b', 'spec'); r.start(); r.spawnT = 1e9; for (const p of r.players.values()) p.inv = 1e9;
  const p = r.players.get(1), cs = () => r.enemies.filter(e => e.type === 'cocoon'), kill = e => r.hurtEnemy(e, 1e6, p, 0, 0), q = r.enemies[0];
  assert.equal(cs().length, 2); assert(q.sleep); kill(cs()[0]); assert(!q.sleep); q.hp = 100; run(r, 1); assert(q.hp > 100, 'лечится'); run(r, 10); assert.equal(cs().length, 2, 'отрос'); assert(!r.final);
  cs().forEach(kill); r.step(DT); assert(r.final); q.hp = 100; run(r, .5); assert(q.hp <= 100, 'больше не лечится');
}
{ // эвакуация: выживший идёт следом, гибнет, время кончается
  const r = new Room('evac', 'port'); r.join(1, 'a', 'spec'); r.start(); r.spawnT = 1e9; const p = r.players.get(1), n = r.npcs[0]; p.inv = 1e9;
  Object.assign(p, { x: n.x, y: n.y }); press(r, 1, { u: 1 }); assert.equal(n.lead, p); for (let i = 0; i < 60; i++) { p.x += 5; r.step(DT); } assert(Math.hypot(n.x - p.x, n.y - p.y) < 80, 'не отстаёт');
  r.hurtPlayer(r.npcs[1], 1e4, null); assert.equal(r.npcs.length, 2); r.clock = .1; run(r, .3); assert.equal(r.msg, 'Корабль улетел без вас');
}
{ // два ключа: рычаг открывает чужую дверь; если там пусто, то и свою
  const mk = n => { const r = new Room('keys', 'twin'); for (let i = 1; i <= n; i++) r.join(i, 'p' + i, 'spec'); r.start(); for (const p of r.players.values()) p.inv = 1e9; return r; };
  let r = mk(2); const [a, b] = r.players.values(); assert((a.y < H / 2) !== (b.y < H / 2), 'в разных коридорах');
  const l = r.levers.find(l => l.col === 0 && l.side === (a.y < H / 2 ? 0 : 1)); Object.assign(a, { x: l.x, y: l.y }); r.input(1, { ...idle, u: 1 }); run(r, 4.3); assert.equal(r.open, 1 << 1 - l.side);
  r = mk(1); const p = r.players.get(1), k = r.levers.find(l => l.col === 0 && l.side === (p.y < H / 2 ? 0 : 1)); Object.assign(p, { x: k.x, y: k.y }); r.input(1, { ...idle, u: 1 }); run(r, 4.3); assert.equal(r.open, 3);
}
{ // шлюзы: одного рычага на двоих мало
  const r = new Room('sector', 'base'); r.join(1, 'a', 'spec'); r.join(2, 'b', 'spec'); r.start(); r.sect = 1; r.fillSector(1); r.crates = []; const [a, b] = r.players.values(), [l, m] = r.levers; a.inv = b.inv = 1e9;
  Object.assign(a, l); a.v = 0; Object.assign(b, { x: 1000, y: 900 }); r.input(1, { ...idle, u: 1 }); run(r, 6); assert(r.levers.length); Object.assign(b, { x: m.x, y: m.y }); r.input(2, { ...idle, u: 1 }); run(r, 5.5); assert.equal(r.levers.length, 0);
}
{ // новые враги: броня держит пули, но не удары; раздутый рвётся; колосс бьёт по земле; танк делает рывок
  const [r, p] = fight('spec'); const foe = (type, x) => { r.enemies = []; r.addEnemy(type, x, 1000); return r.enemies[0]; };
  let e = foe('armored', 1850), hp = e.hp; e.ice = 99; r.strike(e, { w: WEAPONS.ak, owner: p, vx: 1, vy: 0 }, 0, 0); assert(Math.abs(hp - e.hp - 19 * .45) < 1e-6);
  hp = e.hp; r.strike(e, { w: WEAPONS.grom, owner: p, vx: 1, vy: 0 }, 0, 0); assert(Math.abs(hp - e.hp - WEAPONS.grom.dmg) < 1e-6, 'взрыв броню не замечает');
  e = foe('boomer', 1760); r.addEnemy('walker', 1790, 1000); p.inv = 0; r.hurtEnemy(e, 1e4, p, 0, 0); assert.deepEqual([r.enemies.length, p.hp, p.k], [0, 82, 2], 'взрыв задел обоих');
  p.hp = 120; e = foe('boomer', 1735); e.cd = 0; run(r, .1); assert.deepEqual([r.enemies.length, p.hp], [0, 82], 'рвётся вплотную');
  p.hp = 120; e = foe('colossus', 1850); e.rcd = e.cd = 0; r.step(DT); assert.equal(r.zones.length, 1); r.enemies = []; p.x = 2200; run(r, 1.1); assert.equal(p.hp, 120, 'успел уйти'); 
  p.x = 1700; e = foe('colossus', 1850); e.rcd = e.cd = 0; r.step(DT); r.enemies = []; run(r, 1.1); assert.equal(p.hp, 72, 'не успел');
  p.inv = 1e9; e = foe('tank', 2050); e.rcd = e.cd = 0; run(r, .5); assert(Math.abs(e.x - 2050) < 5, 'замах'); run(r, .6); assert(e.x < 1900, 'рывок');
  for (const t of Object.keys(ENEMIES).filter(k => ENEMIES[k].boss)) { e = foe(t, 1900); e.cold = 1; r.strike(e, { w: WEAPONS.ice, owner: p, vx: 1, vy: 0 }, 0, 0); assert(e.ice <= 0, t + ' не замерзает'); assert(ENEMIES[t].name); }
}
{ // волшебный ящик: крутится, отдаёт оружие, отдыхает
  const [r, p] = fight('spec'); Object.assign(p, { x: r.box.x, y: r.box.y + 40 }); press(r, 1, { e: 1 }); assert(r.box.spin > 1); run(r, 1.6);
  const d = r.crates.find(c => c.k === 'drop'); assert(WEAPONS[d.w] && !WEAPONS[d.w].fixed && !WEAPONS[d.w].blade); assert(r.box.t > 19); Object.assign(p, { x: r.box.x, y: r.box.y - 50 }); press(r, 1, {}); press(r, 1, { e: 1 }); assert.equal(r.box.spin, 0, 'ящик отдыхает');
  Object.assign(p, { x: d.x, y: d.y }); press(r, 1, {}); press(r, 1, { e: 1 }); assert(p.sp?.w === d.w || p.slots.some(g => g.w === d.w)); run(r, 21); assert.equal(r.box.t, 0);
}
{ // сложность: врагов больше, предел выше
  const n = LEVELS.map((l, i) => { const r = new Room('pve', 'port', false, () => .5, i); r.join(1, 'a', 'spec'); r.start(); run(r, 4.1); return r.queue.length + r.enemies.length; }); assert(n[1] > n[0] && n[2] === n[0] * 2 && n[3] === n[0] * 3, n.join());
  const r = new Room('pve', 'port', false, Math.random, 3); r.join(1, 'a', 'spec'); r.start(); r.phase = 'play'; r.wave = 15; r.players.get(1).inv = 1e9; r.queue = r.horde(80, ['queen']); let worst = 0; for (let i = 0; i < 900; i++) { const s = performance.now(); r.step(DT); worst = Math.max(worst, performance.now() - s); r.ev = []; }
  assert(r.enemies.length >= 80); console.log(`90 врагов: шаг до ${worst.toFixed(1)} мс`);
}
{ // платформу ломают и чинят; караван встаёт на остановке
  const r = new Room('caravan', 'port'); r.join(1, 'a', 'spec'); r.start(); r.spawnT = 1e9; const p = r.players.get(1), c = r.cart; p.inv = 1e9; const near = s => { for (let i = 0; i < s * 30; i++) { Object.assign(p, { x: c.x, y: c.y + 60 }); r.spawnT = 1e9; r.queue = []; r.step(DT); r.ev = []; if (r.siege) break; } };
  r.addEnemy('walker', c.x + 60, c.y); Object.assign(p, { x: c.x, y: c.y - 180 }); run(r, 3); assert(c.hp < c.max, 'враги бьют платформу'); r.enemies = [];
  const hp = c.hp; Object.assign(p, { x: c.x, y: c.y + 60 }); r.input(1, { ...idle, u: 1 }); run(r, 1); assert(c.hp > hp, 'ремонт'); r.input(1, idle);
  near(60); assert(r.siege); assert(r.queue.length > 5); const d = c.d; c.hp = 100; run(r, 1); assert.equal(c.d, d, 'стоит'); r.queue = []; r.enemies = []; r.step(DT); assert.deepEqual([r.siege, r.wave], [false, 2]); assert(c.hp > 900);
  r.hurtPlayer(c, 1e6, null); r.step(DT); assert.equal(r.msg, 'Платформа уничтожена');
}
{ // удержание: круг заполняется, пока в нём стоят, и убывает без бойцов; босс не даёт закончить
  const r = new Room('holdout', 'port'); r.join(1, 'a', 'spec'); r.start(); const p = r.players.get(1), hold = s => { for (let i = 0; i < s * 30; i++) { r.queue = r.queue.filter(t => ENEMIES[t].boss); r.enemies = []; r.spawnT = 1e9; if (r.point) Object.assign(p, { x: r.point.x, y: r.point.y }); r.step(DT); r.ev = []; } }; p.inv = 1e9;
  hold(10); const v = r.point.v; assert(v > .2); Object.assign(p, { x: r.point.x + ZONE + 60, y: r.point.y }); r.queue = []; r.spawnT = 1e9; run(r, 2); assert(r.point.v < v); hold(30); assert.equal(r.wave, 2); hold(36); assert.equal(r.wave, 3); hold(50); assert.equal(r.wave, 3, 'босс жив'); assert(r.point.v >= .98); r.queue = []; r.spawnT = 1e9; r.step(DT); r.step(DT); hold(1); assert.equal(r.wave, 4);
}
{ // следующий раунд тем же составом
  const sock = () => ({ got: [], send(s) { this.got.push(JSON.parse(s)); }, close() {} }), h = new Host('ABCD'), a = sock(), b = sock(), say = (s, o) => h.message(s, JSON.stringify(o));
  h.message(a, JSON.stringify({ t: 'join', name: 'x', cls: 'spec', mode: 'pve', map: 'port', level: 2 }), true); h.message(b, JSON.stringify({ t: 'join', name: 'y', cls: 'spec' }), false); assert.equal(h.sim.level, 2);
  say(b, { t: 'next', cls: 'titan' }); assert.equal(h.sim.players.get(2).cls, 'titan'); say(b, { t: 'next', mode: 'pvp', map: 'port' }); assert.equal(b.got.at(-1).t, 'err'); assert.equal(h.sim.mission, 'pve');
  h.sim.start(); say(a, { t: 'next', mode: 'keys' }); assert.equal(a.got.at(-1).t, 'err', 'в бою нельзя'); h.sim.end('x'); for (const bad of [{ mode: 'constructor' }, { mode: 'pve', map: 'base' }]) say(a, { t: 'next', ...bad }); assert.equal(h.sim.mission, 'pve');
  say(a, { t: 'next', cls: 'gunner', mode: 'keys', level: 'length' }); assert.deepEqual([h.sim.mission, h.sim.map, h.sim.level, h.sim.phase, h.sim.owner], ['keys', 'twin', 0, 'lobby', 1]); assert.deepEqual([...h.sim.players.values()].map(p => [p.id, p.cls]), [[1, 'gunner'], [2, 'titan']]);
  assert.deepEqual([b.got.at(-1).t, b.got.at(-1).id, b.got.at(-1).mission], ['hi', 2, 'keys']); h.last -= 100; h.loop(); assert(b.got.at(-1).me && b.got.some(m => m.t === 'r')); say(b, { t: 'start' }); assert.equal(h.sim.phase, 'play'); clearInterval(h.timer);
}
{ // реактор можно потерять
  const r = new Room('defend', 'lab'); r.join(1, 'a', 'spec'); r.start(); r.phase = 'play'; r.queue = []; Object.assign([...r.players.values()][0], { x: 100, y: 100 });
  r.addEnemy('walker', r.core.x + 200, r.core.y); r.queue = ['walker']; r.spawnT = 1e9; run(r, 10); assert(r.core.hp < r.core.max, 'враги бьют реактор');
  r.hurtPlayer(r.core, 1e5, null); r.step(DT); assert.deepEqual([r.phase, r.msg], ['end', 'Реактор разрушен']); run(r, 9); assert.equal(r.phase, 'lobby');
}
}
for (const [mode, map] of [['sector', 'base'], ['power', 'port'], ['power', 'lab'], ['defend', 'port'], ['nests', 'lab'], ['nests', 'port'], ['keys', 'twin'], ['convoy', 'port'], ['convoy', 'lab'], ['cargo', 'port'], ['cargo', 'lab'], ['hunt', 'port'], ['hunt', 'lab'], ['evac', 'port'], ['evac', 'lab'], ['caravan', 'port'], ['caravan', 'lab'], ['holdout', 'port'], ['holdout', 'lab']]) if (!part || part === mode) {
  for (const god of [true, false]) { // неуязвимые боты обязаны победить: миссия проходима. Обычные показывают сложность
    const r = new Room(mode, map), cls = Object.keys(CLASSES), n = god ? 2 : 4, nav = {};
    for (let i = 1; i <= n; i++) r.join(i, 'b' + i, cls[i % 5]);
    r.start();
    let t = 0, k = 0, worst = 0, size = 0;
    while (r.phase !== 'end' && t < 1200) {
      if (k++ % 5 === 0) for (const p of r.players.values()) {
        if (god) { p.inv = 1e9; for (const c of r.hubs()) c.hp = c.max; for (const g of p.slots) g.res = 99; }
        const D = o => Math.hypot(o.x - p.x, o.y - p.y), by = a => a.sort((x, y) => D(x) - D(y))[0], gen = by(r.gens.filter(g => g.v < 1)), foe = by(r.enemies.filter(e => D(e) < 130 || !r.walls.some(b => segRect(p.x, p.y, e.x, e.y, b) >= 0)));
        let to = r.moving ? { x: SECTORS[r.sect + 1].in[0], y: SECTORS[r.sect + 1].in[1] } : gen || by(r.enemies.filter(e => e.type === 'nest')) || by([...r.enemies]) || p;
        const side = p.y < H / 2 ? 0 : 1, own = a => a[p.id % a.length], held = r.npcs.some(n => n.lead === p);
        const lever = r.levers.length && !r.moving && (mode === 'keys' ? r.levers.find(l => l.side === side && (l.col === 2 || l.v < 1)) : own(r.levers));
        const job = lever || (mode === 'cargo' && (p.carry ? r.lift : by(r.cells.filter(c => !c.by)))) || (mode === 'convoy' && !r.final && (r.stuck() || r.cart)) || (mode === 'caravan' && !r.siege && r.cart) || (mode === 'holdout' && r.point) || (mode === 'hunt' && own([...r.enemies.filter(e => e.type === 'cocoon'), null].slice(0, -1))) || (mode === 'evac' && (held ? r.ship : by(r.npcs.filter(n => !n.lead)) || r.ship));
        if (job) to = job;
        const f = nav[p.id] ??= {}; if (f.x !== to.x || f.y !== to.y || f.walls !== r.walls) { Object.assign(f, { x: to.x, y: to.y, walls: r.walls }); f.flow = new Flow(r.walls, 18); f.flow.update([to]); }
        const near = D(to) < 40, a = f.flow.dir(p.x, p.y), stop = near || (!god && foe && D(foe) < 250 && !r.moving);
        r.input(p.id, { mx: stop ? 0 : Math.cos(a), my: stop ? 0 : Math.sin(a), ang: foe ? Math.atan2(foe.y - p.y, foe.x - p.x) : a, f: !!foe && D(foe) < 600, m: !!foe && D(foe) < 60, u: (near && !!gen || !!job && D(job) < 55 && (!!lever || mode === 'convoy' || k % 10 < 5)) && !(foe && D(foe) < 200 && !god), e: 0, s: 1 });
      }
      const s = performance.now(); r.step(DT); worst = Math.max(worst, performance.now() - s); size = Math.max(size, JSON.stringify(r.snapshot()).length); r.ev = []; t += DT;
      for (const o of [...r.players.values(), ...r.enemies]) assert(Number.isFinite(o.x + o.y + o.hp));
    }
    console.log(`${mode} ${map}, боты ${n}${god ? ' неуязвимые' : ''}: ${r.msg || r.goal()}, ${t | 0} с, шаг до ${worst.toFixed(1)} мс, кадр до ${size} байт`);
    if (r.phase !== 'end') console.log(JSON.stringify([r.enemies.map(e => [e.type, e.x | 0, e.y | 0, e.hp | 0, a100(e.halt), a100(e.cd)]), [...r.players.values()].map(p => [p.x | 0, p.y | 0, p.st]), r.queue]));
    assert.equal(r.phase, 'end'); if (god) assert(r.msg.startsWith('Победа'));
  }
}
{ // боты проходят партию целиком: волны идут, матч завершается
  for (const n of [1, 4, 6].filter(n => !part || +part === n)) {
    const r = new Room('pve', 'port'), cls = Object.keys(CLASSES);
    for (let i = 1; i <= n; i++) r.join(i, 'b' + i, cls[i % 5]);
    r.start();
    let t = 0, worst = 0, size = 0;
    while (r.phase !== 'end' && t < 1200) {
      for (const p of r.players.values()) {
        const near = r.enemies.map(e => [Math.hypot(e.x - p.x, e.y - p.y), e]).sort((a, b) => a[0] - b[0])[0];
        const ang = near ? Math.atan2(near[1].y - p.y, near[1].x - p.x) : 0;
        const g = p.slots[0], dry = !g.mag && !g.res, away = dry ? 1 : near && near[0] < 220 ? -1 : 0;
        r.input(p.id, { mx: Math.cos(ang + .7) * away, my: Math.sin(ang + .7) * away, ang, f: near && near[0] < 600, m: near && near[0] < 60, s: dry && p.it.ammo ? 5 : 1, a: p.st === 1 || (dry && p.it.ammo > 0), e: 0 });
      }
      const s = performance.now(); r.step(DT); worst = Math.max(worst, performance.now() - s);
      size = Math.max(size, JSON.stringify(r.snapshot()).length); r.ev = []; t += DT;
    }
    assert.equal(r.phase, 'end', JSON.stringify([r.wave, r.queue.length, r.snapshot().p, r.snapshot().e.slice(0, 5), [...r.players.values()].map(p => [p.it, p.slots])]));
    console.log(`боты ${n}: ${r.msg}, ${t | 0} с, самый долгий шаг ${worst.toFixed(1)} мс, кадр до ${size} байт`);
  }
}
console.log('Все проверки пройдены');
