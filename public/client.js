import { W, H, WEAPONS, MELEE, CLASSES, ENEMIES, ITEMS, SLOTS, ARMOR, MAPS, MODES, LEVELS, ZONE, SECTORS, PVP_GOAL, DOME, SMOKE, PUFF, AURA, STRIKE, RAIN, RANK, GAP, segRect, sees, movePlayer, nadeTarget, strikeTarget, wallsOf } from './sim.js';
import * as V3 from './view3d.js';
import { Hero } from './heroes.js';
import { EYE_H, HOP, FALL, STEP_H, groundAt, floorOf, SLIDE, SLIDE_CD, slideMul } from './sim.js';
import { L as LX, FH, LIFT, SIEGE, holeAt, flat, flr } from './siege.js';
import { hillAt } from './forest.js';
// Физика тел грузится отдельно: пока её нет, игра идёт без неё
let phys = null, physKey = ''; const BODY_LIFE = 14, bodies = () => touch ? 5 : 12;
setTimeout(() => Promise.all([import('./physics.js'), import('/vendor/jolt/jolt-physics.wasm.js')]).then(([m, j]) => m.makePhysics(j.default, { locateFile: f => '/vendor/jolt/' + f })).then(p => { phys = p; }).catch(e => console.warn('без физики тел:', e.message)), 1500);

const $ = id => document.getElementById(id), cv = $('g'), g = cv.getContext('2d'), TAU = Math.PI * 2;
const TEAM = ['#4da3ff', '#ff5c5c'];
let ws, my = 0, hi = null, snaps = [], roster = new Map(), me = null, pos = null, owner = 0;
let nades = [], reloads = new Map(), bullets = new Map(), parts = [], lights = [], feed = [], shake = 0, ground, gc, lastT = 0, mute = false;
const keys = new Set(), tap = {}, mouse = { x: 0, y: 0, l: false, r: false };
let lamp = true;
// Телефон: левый палец ведёт (move), правый целится и стреляет (stick), кнопки с data-k заменяют клавиши
let touch = matchMedia('(pointer: coarse)').matches, move = null, stick = null, drag = null, face = { a: 0, k: .4 };
document.body.classList.toggle('touch', touch);
let sharp = 1, slow = 0; // слабому устройству, которое не успевает рисовать, снижаем чёткость
const dpr = () => sharp * (touch ? Math.min(1.5, devicePixelRatio) : devicePixelRatio); // на телефоне полное разрешение слишком тяжёлое
// В подсказках для телефона вместо клавиш названия кнопок
const RULES = [['E: открыть', '«Открыть»: открыть'], ['Держите правую кнопку', 'Держите «Себе»'], ['Держите левую кнопку: товарищу рядом. Правую: себе. X: бросить', 'Держите «Другу» или «Себе»'], ['(6) и левая кнопка', 'и кнопка «Другу»'], ['выберите 5', 'выберите «Патроны»'], [' (G)', ''],
  [/ N: включить (день|ночь)/, ''], ['E: даёт', '«Патроны»: даёт'], ['E: щит', '«Щит»: прикрывает спереди'], ['G: град', '«Стрелы»: град'], ['E, чтобы поднять', '«Поднять»'], ['держать E', 'держать «Поднять»'], [/\bE\b/g, '«Взять»'], [/на F\b/, 'кнопкой «Действие»'], [/\bF\b/g, '«Действие»'], [/\bX\b/g, '«Бросить»'], [/\bQ\b/g, '«Сила»']];
// Свои клавиши. Внутри игры действие называется клавишей по умолчанию, binds хранит, какой клавишей его вызывают
const ACTS = { KeyW: 'Вверх', KeyS: 'Вниз', KeyA: 'Влево', KeyD: 'Вправо', KeyG: 'Граната (у спартанца стрелы)', KeyH: 'Дымовая граната', KeyQ: 'Способность', KeyE: 'Взять, поднять, щит', KeyF: 'Действие и ремонт', KeyR: 'Перезарядка', Space: 'Ближний бой', KeyX: 'Бросить', KeyT: 'Фонарик',
  Digit1: 'Оружие 1', Digit2: 'Оружие 2', Digit3: 'Аптечка', Digit4: 'Шприцы', Digit5: 'Патроны', Digit6: 'Дефибриллятор', Digit7: 'Временное оружие', KeyN: 'День или ночь', KeyP: 'Пауза', KeyM: 'Звук' };
let binds = {};
try { for (const [a, c] of Object.entries(JSON.parse(localStorage.binds || '{}'))) if (ACTS[a] && typeof c === 'string') binds[a] = c; } catch { /* испорченная запись: клавиши по умолчанию */ }
const codeOf = a => binds[a] || a, actOf = code => Object.keys(ACTS).find(a => codeOf(a) === code);
const KEYS = { Space: 'Пробел', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', ShiftLeft: 'Shift', ShiftRight: 'Shift пр.', CapsLock: 'Caps', Backquote: 'Ё', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Backslash: '\\', Comma: ',', Period: '.', Slash: '/' };
const kn = a => { const c = codeOf(a); return KEYS[c] || c.replace(/^(Key|Digit)/, '').replace('Numpad', 'Num '); };
const K = s => touch ? RULES.reduce((q, [a, b]) => q.replace(a, b), s) : s.replace(/\b[EFGHNPQTX]\b/g, k => kn('Key' + k)); // подсказки называют назначенную клавишу
const walls = () => wallsOf(hi.map, snaps.at(-1)?.st[8] ?? 0); // вместе с закрытыми дверями

/* ---------- меню ---------- */
for (const [k, c] of Object.entries(CLASSES)) {
  const l = document.createElement('label'), i = document.createElement('input'), c2 = new Image(), b = document.createElement('b');
  Object.assign(i, { type: 'radio', name: 'cls', value: k, checked: k === (localStorage.cls || 'titan') });
  c2.src = `/faces/${k}.jpg`; c2.alt = ''; c2.width = c2.height = 150;
  b.textContent = c.name;
  l.append(i, c2, b, c.aboutEl = document.createElement('span')); $('cls').append(l);
}
for (const [k, m] of Object.entries(MAPS).sort((a, b) => (b[0] === 'siege') * 2 + (b[0] === 'forest') - (a[0] === 'siege') * 2 - (a[0] === 'forest'))) if (!m.doors) $('map').add(new Option(m.name, k));
for (const [k, m] of Object.entries(MODES)) {
  const l = document.createElement('label'), i = document.createElement('input'), b = document.createElement('b');
  Object.assign(i, { type: 'radio', name: 'mode', value: k, checked: k === (Object.hasOwn(MODES, localStorage.mode) ? localStorage.mode : 'power') });
  b.textContent = m.name; l.append(i, b, m.aboutEl = document.createElement('span')); $('mode').append(l);
}
const abouts = () => { for (const o of [...Object.values(CLASSES), ...Object.values(MODES)]) o.aboutEl.textContent = K(o.about); };
abouts();
LEVELS.forEach((l, i) => $('level').add(new Option(l.name, i)));
const mission = () => document.forms[0].elements.mode.value;
$('mode').onchange = () => { for (const k of ['siege', 'forest']) { const lab = $('map').querySelector(`[value=${k}]`); lab.disabled = lab.hidden = mission() !== 'pve'; } if (mission() !== 'pve' && /siege|forest/.test($('map').value)) $('map').value = 'port'; $('mapf').hidden = !!MODES[mission()].map; $('nightf').hidden = mission() === 'power'; $('levelf').hidden = mission() === 'pvp'; };
$('mode').onchange();
$('name').value = localStorage.name || '';
$('night').value = localStorage.night || '';
$('level').value = LEVELS[localStorage.level] ? localStorage.level : 0;
$('code').value = new URLSearchParams(location.search).get('room') || '';
if ($('code').value) { // приглашённому вход нужен сразу под выбором бойца, а не в конце страницы
  $('about').textContent = 'Вас пригласили в комнату. Выберите бойца и нажмите «Войти по коду»';
  $('cls').parentElement.after($('enter'), $('err'));
}
const form = document.forms[0];
const round = () => ({ mode: localStorage.mode = mission(), map: $('map').value, night: !!$('night').value, level: +(localStorage.level = $('level').value) });
form.onsubmit = e => {
  e.preventDefault();
  if (picking) { ws.send(JSON.stringify({ t: 'next', cls: localStorage.cls = form.elements.cls.value, ...(owner === my && round()) })); pick(false); }
  else e.submitter === $('create') ? connect(round()) : joinCode();
};
// Выбор следующего раунда и бойца, не выходя из комнаты: то же меню, но без имени и кода
let picking = false;
function pick(on) {
  picking = on; letGo();
  $('menu').hidden = !on; $('menu').className = on ? (owner === my ? 'pick' : 'pick guest') : ''; $('create').textContent = on ? 'Готово' : 'Создать комнату';
  $('pickt').textContent = owner === my ? 'Следующий раунд: выберите бойца и миссию' : 'Выберите бойца. Миссию выбирает создатель комнаты';
  if (!on) return;
  form.elements.cls.value = roster.get(my).cls; form.elements.mode.value = hi.mission; $('level').value = hi.level; $('night').value = snaps.at(-1).st[6] ? '1' : '';
  if (!MAPS[hi.map].doors) $('map').value = hi.map;
  $('mode').onchange(); $('menu').scrollTop = 0;
}
$('pickb').onclick = () => { $('pickb').blur(); pick(true); }; $('nopick').onclick = () => pick(false);
$('join').onclick = joinCode;
$('code').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); joinCode(); } };
function joinCode() { const code = $('code').value.trim(); code ? connect({ code }) : $('err').textContent = 'Введите код комнаты'; }

function connect(o) {
  const cls = form.elements.cls.value, name = $('name').value;
  localStorage.cls = cls; localStorage.name = name; localStorage.night = $('night').value;
  $('err').textContent = ''; bye = false;
  audio(); if (touch) wide();
  ws?.close();
  const s = ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?${o.code ? 'code=' + encodeURIComponent(o.code) : 'new'}`);
  s.onopen = () => s.send(JSON.stringify({ t: 'join', name, cls, ...o }));
  s.onmessage = e => s === ws && onMsg(JSON.parse(e.data));
  s.onclose = () => {
    if (s !== ws) return;
    if (!bye && (hi || !$('err').textContent)) $('err').textContent = 'Нет связи с сервером игры';
    $('code').value = hi?.code || $('code').value;
    toMenu();
  };
}
function toMenu() { pick(false); hi = null; $('hud').hidden = $('panel').hidden = $('binds').hidden = true; $('menu').hidden = false; }
function quit() { const s = ws; ws = null; toMenu(); s.close(); $('code').value = ''; $('err').textContent = ''; history.replaceState(null, '', '/'); }
const panel = on => { $('panel').hidden = !on; if (on) letGo(); };
let bye = false;
function onMsg(m) {
  if (m.t === 'bye') { bye = true; $('err').textContent = m.text; return; }
  if (m.t === 'err') { hi ? say(m.text) : $('err').textContent = m.text; }
  else if (m.t === 'hi') {
    hi = m; my = m.id; snaps = []; pos = null; clock.play = 0; late.length = 0; sharp = 1; slow = 0; bullets.clear(); reloads.clear(); nades = []; stuck = []; parts = [];
    history.replaceState(null, '', '?room=' + m.code);
    paintGround();
    $('hud').hidden = false; if (!picking) { $('menu').hidden = true; document.activeElement?.blur(); }
    $('room').textContent = `Комната ${m.code}`;
  } else if (m.t === 'r') owner = m.own, roster = new Map(m.list.map(([id, name, cls, team, k, d]) => [id, { name, cls, team, k, d }]));
  else if (m.t === 's') {
    late.push(performance.now() - m.tm); if (late.length > 45) late.shift();
    m.P = new Map(m.p.map(p => [p[0], p])); m.E = new Map(m.e.map(e => [e[0], e]));
    snaps.push(m); if (snaps.length > 20) snaps.shift();
    // Своего бойца ведёт браузер, сервер проверяет путь. Место берём с сервера, только если боец не ходит сам или fc сменился: его переставила игра
    if (!pos || m.P.get(my)[5] || m.me.tur || m.me.fc !== me.fc) pos = { ...pos, x: m.me.x, y: m.me.y, h: m.P.get(my)[19] || 0, vh: 0 };
    me = m.me;
    m.ev.forEach(onEvent);
  }
}
const say = t => { feed.push({ t, at: performance.now() }); if (feed.length > 5) feed.shift(); };

/* ---------- звук ---------- */
let ac, noise, out;
function audio() {
  if (ac) return ac.resume();
  ac = new AudioContext();
  out = ac.createDynamicsCompressor(); out.threshold.value = -14; out.ratio.value = 6; out.connect(ac.destination); // много выстрелов сразу не хрипят
  for (const k in GUNFX) fx[k] = record(...GUNFX[k]);
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
// f частота среза шума, tone частота тона (0 - без тона)
function snd(x, y, vol, len, f, tone = 0, type = 'square') {
  if (!ac || mute || !pos) return;
  const v = vol * Math.max(0, 1 - Math.hypot(flat(x) - flat(pos.x), y - pos.y) / 1300) * (flr(x) === flr(pos.x) ? 1 : .5);
  if (v < .004) return;
  const t = ac.currentTime, a = ac.createGain(), n = ac.createBufferSource(), q = ac.createBiquadFilter();
  a.gain.setValueAtTime(v, t); a.gain.exponentialRampToValueAtTime(.0005, t + len); a.connect(out);
  n.buffer = noise; q.type = 'lowpass'; q.frequency.setValueAtTime(f, t); q.frequency.exponentialRampToValueAtTime(f / 5, t + len);
  n.connect(q).connect(a); n.start(t, Math.random() * .5, len);
  if (tone) { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(tone, t); o.frequency.exponentialRampToValueAtTime(tone / 3, t + len); o.connect(a); o.start(t); o.stop(t + len); }
}
// Звук выстрела собран как у настоящего: щелчок пули, удар пороховых газов, низкий толчок и отзвук от стен.
// Записываем один раз при входе, в бою только проигрываем: так легче для телефона.
// длина, щелчок, газы, их затухание, срез частот, частота толчка, толчок, отзвук
const GUNFX = {
  ak: [.55, .9, 1, .045, 3400, 62, 1.1, .5], carbine: [.45, 1.2, .9, .032, 5200, 78, .8, .4], lmg: [.55, .8, 1.1, .05, 2900, 55, 1.2, .5], smg: [.32, .9, .9, .024, 4800, 105, .6, .3], uzi: [.3, 1, .85, .02, 5400, 118, .5, .3],
  shotgun: [.9, .7, 1.4, .1, 2300, 46, 1.5, .8], minigun: [.35, .8, 1, .03, 3600, 70, .9, .3], turret: [.6, .8, 1.2, .055, 2600, 48, 1.4, .5], grom: [.9, .5, 1.3, .09, 1700, 42, 1.7, .7], launcher: [.7, .3, .8, .08, 1100, 58, 1.7, .4],
  rotor: [.35, .8, 1, .03, 3400, 66, 1, .3], blaster: [.25, .7, .6, .022, 7000, 320, .7, .2], rail: [1.1, 1.4, 1, .05, 6000, 140, 1.6, .9], nova: [.4, .5, .8, .05, 3000, 210, 1.1, .4], boom: [1.8, .4, 1.6, .3, 900, 34, 1.8, 1.2], clip: [.09, .5, .5, .012, 6500, 900, .25, 0], bolt: [.12, .9, .6, .018, 5200, 620, .3, .1], thud: [.28, 0, 1, .05, 750, 70, 1, .1],
};
const LOUD = { rotor: .36, ak: .5, carbine: .42, lmg: .5, smg: .34, uzi: .3, shotgun: .75, minigun: .36, turret: .5, grom: .7, launcher: .6, blaster: .26, rail: .7, nova: .4, boom: .95, clip: .22, bolt: .26, thud: .3 };
const SHOT = { pike: [.2, .35, 1900], flame: [.05, .16, 1100], flame2: [.06, .18, 1000], ice: [.05, .16, 6500, 1300, 'sine'], blaster: [.15, .17, 5200, 1500, 'sawtooth'], fire: [.10, .5, 700], salute: [.16, .5, 5200, 900, 'triangle'], acid: [.12, .25, 900, 300, 'sine'] };
const fx = {};
function record(len, crack, gas, decay, cutoff, low, push, echo) {
  const R = ac.sampleRate, n = len * R | 0, b = ac.createBuffer(1, n, R), d = b.getChannelData(0);
  let was = 0, a1 = 0, a2 = 0, ph = 0, top = 0;
  for (let i = 0; i < n; i++) {
    const s = i / R, w = Math.random() * 2 - 1, k = 1 - Math.exp(-TAU * cutoff * (.18 + .82 * Math.exp(-s / decay)) / R);
    a1 += (w - a1) * k; a2 += (a1 - a2) * k; ph += TAU * low * (1 + 2.5 * Math.exp(-s * 55)) / R;
    d[i] = Math.tanh(2.4 * ((w - was) * crack * Math.exp(-s * 1100) * .6 + a2 * gas * 2 * Math.exp(-s / decay) + Math.sin(ph) * push * .7 * Math.exp(-s / (decay * 1.3))) + a2 * echo * .5 * Math.exp(-s / (len * .22)) * Math.min(1, s * 40));
    was = w;
  }
  for (const [at, k] of [[.031, .22], [.057, .15], [.093, .1]]) { const q = at * R | 0; for (let i = n - 1; i >= q; i--) d[i] += d[i - q] * k * Math.min(1, echo * 2); } // отражения от стен
  for (let i = 0; i < n; i++) { d[i] *= Math.min(1, (n - i) / (R * .02)); top = Math.max(top, Math.abs(d[i])); }
  for (let i = 0; i < n; i++) d[i] /= top;
  return b;
}
let voices = 0;
// Далёкий выстрел тише и глуше, слышно, с какой он стороны
function play(k, x, y, at = 0) {
  if (!ac || mute || !pos || voices > 28) return;
  const far = Math.hypot(flat(x) - flat(pos.x), y - pos.y) + (flr(x) === flr(pos.x) ? 0 : 260), v = LOUD[k] * Math.max(0, 1 - far / 1500) ** 1.5;
  if (v < .01) return;
  const s = ac.createBufferSource(), q = ac.createBiquadFilter(), a = ac.createGain(), p = ac.createStereoPanner();
  s.buffer = fx[k]; s.playbackRate.value = .94 + Math.random() * .12; q.type = 'lowpass'; q.frequency.value = 600 + 17000 * Math.exp(-far / 320); a.gain.value = v; p.pan.value = Math.max(-.7, Math.min(.7, (flat(x) - flat(pos.x)) / 800));
  s.connect(q).connect(a).connect(p).connect(out); voices++; s.onended = () => voices--; s.start(ac.currentTime + at);
}

/* ---------- события боя ---------- */
function onEvent(e) {
  const [k, a, b, c, d] = e;
  if (k === 's') {
    const [, id, x, y, vx, vy, kind, owner, life, pellet] = e;
    const H3 = heroes.get(owner), mz = H3?.ready && H3.root.visible ? H3.muzzle(new V3.Vec()) : null, z0 = e[10] ?? 55; if (H3) H3.shot = true;
    bullets.set(id, { x, y, z: z0, vz: e[11] || 0, vx, vy, kind, life, age: 0, j: pellet, o: mz ? (() => { const q = kind === 'salute' ? (pellet % 2 ? 2 : -2) : 0, l = Math.hypot(vx, vy) || 1; return [mz.x * 40 - flat(x) - vy / l * q, mz.z * 40 - y + vx / l * q, mz.y - flr(x) * FH / 40 - z0 / 40 + (kind === 'salute' ? (pellet < 2 ? .05 : -.05) : 0)]; })() : null }); // каждая ракета выходит из своего ствола
    if (pellet) return;
    SHOT[kind] ? snd(x, y, ...SHOT[kind]) : play(kind, x, y);
    const s = Math.hypot(vx, vy);
    if (owner && kind !== 'pike') { const W1 = WEAPONS[kind]; flash(x + vx / s * 34, y + vy / s * 34, owner === my && viewMode === 1 ? 9 : W1.splash ? 190 : 120, .07);
      if (mz && (!W1.pierce || kind === 'rail')) V3.muzzle(mz, vx, e[11] || 0, vy, kind, W1.splash || kind === 'shotgun' || kind === 'rail' ? 1.7 : 1); if (mz && BRASS.has(kind)) V3.shell(mz, vx, vy, kind === 'shotgun');
      if (owner === my) shake = Math.max(shake, W1.splash || kind === 'shotgun' ? 5 : 1.5); }
  } else if (k === 'h') {
    const B = bullets.get(a), kind = B?.kind, hz = e[6] ?? 44; bullets.delete(a);
    if (d === 4) return;
    if (d === 3) {
      if (kind === 'salute') { snd(b, c, .34, .16, 9000, 160, 'square'); for (let i = 0; i < 7; i++) setTimeout(() => snd(b, c, .07, .05, 9000, 2400 - i * 180, 'square'), 90 + i * 45 + Math.random() * 40); }
      if (phys) { const [X, Y, Z] = V3.metres(b, (e[6] ?? 30) / 40, c); phys.blast(X, Y, Z, e[5] / 40 * 1.6, 9); } flash(b, c, e[5] * 3, .22); V3.boom(b, c, (e[6] ?? 30) / 40 + .3, Math.min(170, e[5]), kind === 'nova' || kind === 'salute' ? kind : 'fire', kind === 'salute' ? FW[B.j % 4] : undefined);
      play('boom', b, c); shake = Math.max(shake, 4);
    } else if (d === 0) { const q = B && hi.map !== 'forest' && wallAt(b, c, B.vx, B.vy, hz); if (hi.map === 'forest' && hz > 6) for (let i = 0; i < 5; i++) V3.spark(b, hz / 40, c, between(-70, 70), between(.2, 1.8), between(-70, 70), .6, between(.05, .12), Math.random() < .5 ? '#5a4030' : '#6a7466', V3.K.chip); V3.impact(q?.x ?? b, Math.max(.04, hz / 40), q?.y ?? c, q?.n, GLOWS[kind] || null, !!q); if (!q && hz < 4) V3.mark(b, 0, c, 0, 1, 0, .16, 2); }
    else { if (kind === 'blaster') { for (let i = 0; i < 5; i++) V3.spark(b, hz / 40, c, between(-40, 40), between(.2, 1.4), between(-40, 40), .35, .07, '#6fe6ff', V3.K.ember); V3.spark(b, hz / 40, c, 0, 0, 0, .1, .34, '#48e5ff', V3.K.glow); V3.spark(b, hz / 40, c, 0, .4, 0, .7, .14, '#7a7a7a', V3.K.smoke); }
      if ((e[7] || 1) > 1) { snd(b, c, .1, .05, 7000, 1600, 'triangle'); burst(b, c, 8, '#b3201c', 150, 3, hz / 40); }
      burst(b, c, 6, d === 2 ? '#a6e22e' : '#b3201c', 190, 3, (e[6] ?? 44) / 40); snd(b, c, .05, .08, 700); if (Math.random() < .4) stain(b, c, 5, d === 2 ? '#7fae22aa' : '#7a1512aa', 3); }
  } else if (k === 'k') {
    const red = a === 'player' || ENEMIES[a].red, big = ENEMIES[a]?.heavy, r = big ? 60 : 20;
    const hy = ENEMIES[a] ? V3.heightOf(a) * .88 + (e[6] || 0) / 40 : 1.6; burst(b, c, big ? 70 : 18, red ? '#a01a16' : '#a6e22e', 260, 4); if (a !== 'player') cry(a, b, c, true);
    if (/^sp|^sk|queen/.test(a)) { burst(b, c, 14, '#a6e22e', 220, 5, .6); burst(b, c, 8, '#a01a16', 160, 4, .6); }
    if (d && a !== 'player') gore(a, b, c, d, e[5] || 0, (e[6] || 0) / 40, hy); if (phys && ENEMIES[a]?.spd && d !== 4 && d !== 3 && !(d === 6 && red && !/^dr|summ/.test(a))) fall(a, b, c, d || 0, e[5] || 0, (e[6] || 0) / 40);
    if (d !== 4) stain(b, c, r, red ? '#6b1210b0' : '#6d9a1eb0', 9);
    play('thud', b, c);
  } else if (k === 'm') {
    const p = snaps.at(-1).P.get(a), cls = roster.get(a)?.cls;
    if (!p || !cls) return;
    if (b === 'saw') snd(p[1], p[2], .1, .16, 2600, 130, 'sawtooth');
    else snd(p[1], p[2], .1, .18, 5000);
    heroes.get(a)?.hit(b, Math.max(.30, Math.min(.62, (MELEE[b]?.cd || .4) * (b === 'saw' ? 3 : .95))), c);
    if (b === 'slash' || b === 'sword') parts.push({ slash: a, kind: b, life: .2, max: .2 });
  } else if (k === 'r') { const p = snaps.at(-1).P.get(a); if (p) { play('clip', p[1], p[2]); play('clip', p[1], p[2], .16); } }
  else if (k === 'w') { nades.push({ x0: a - 260, y0: b - 620, x: a, y: b, T: c, age: 0, rocket: true }); snd(a, b, .12, .5, 2600, 500, 'sawtooth'); }
  else if (k === 'a') { // залп стрел: разлёт свой у каждой стрелы
    nades.push({ volley: Array.from({ length: 26 }, () => { const q = Math.random() * TAU, z = Math.sqrt(Math.random()) * RAIN; return [Math.cos(q) * z, Math.sin(q) * z, Math.random() * .12]; }), x0: a, y0: b, x: c, y: d, T: e[5], age: 0 });
    snd(a, b, .14, .4, 2600);
  } else if (k === 'b') { snd(a, b, .16, .2, 7000, 1100, 'triangle'); burst(a + Math.cos(c) * 24, b + Math.sin(c) * 24, 5, '#ffe2a0', 220, 2.5); }
  else if (k === 'z') { nades.push({ x: a, y: b, x0: a, y0: b, T: d, age: 0, zone: c, hot: e[5] }); snd(a, b, .2, .5, 500, 90, 'sawtooth'); }
  else if (k === 'u' && b === 'box') { for (let i = 0; i < 9; i++) setTimeout(() => pos && snd(pos.x, pos.y, .07, .12, 3000, 500 + i * 90, 'triangle'), i * 160); }
  else if (k === 'v') { burst(a, b, 12, '#5a4a38', 170, 6); stain(a, b, 16, 'rgba(0,0,0,.45)', 3); }
  else if (k === 'q') { heroes.get(a)?.do('cast', .9); const p = snaps.at(-1).P.get(a); if (p) { snd(p[1], p[2], .16, .6, 1500, 420, 'triangle'); flash(p[1], p[2], 260, .35); } }
  else if (k === 'u' && b === 'power') { const p = snaps.at(-1).P.get(a); if (p) { snd(p[1], p[2], .2, .8, 900, 160, 'sawtooth'); burst(p[1], p[2], 20, '#ffe04a', 260, 3); } }
  else if (k === 'g') { heroes.get(e[7])?.do('throw', .62, e[6] === 2 ? 'smoke' : 'nade'); nades.push({ x0: a, y0: b, x: c + (flr(a) - flr(c)) * LX, y: d, T: e[5], age: 0, smoke: e[6] === 2, tink: .28, dz: (flr(c) - flr(a)) * FH / 40 }); snd(a, b, .06, .15, 3000); }
  else if (k === 'u' && b === 'miracle') { if (pos) snd(pos.x, pos.y, .14, .9, 600, 1200, 'triangle'); }
  else if (k === 'u' && b === 'defib') { const p = snaps.at(-1).P.get(a); if (p) { snd(p[1], p[2], .25, .35, 7000, 60); flash(p[1], p[2], 160, .2); } }
  else if (k === 'u') { const p = snaps.at(-1).P.get(a); if (p && (b === 'med' || b === 'syr')) for (let i = 0; i < 9; i++) V3.spark(p[1] + between(-20, 20), between(.5, 1.7), p[2] + between(-20, 20), 0, between(.2, .7), 0, between(.7, 1.2), between(.12, .22), '#6dff9a', V3.K.heal); if (p) snd(p[1], p[2], .08, .2, 800, 700, 'triangle'); }
  else if (k === 'o') { heroes.get(a)?.flinch(); if (a === my) { shake = 7; hurtAt = performance.now(); } }
  else if (k === 'c') { // [номер, что случилось, x, y] у дверей; номер -1: приземления
    const x = a < 0 ? c : c, y = d; if (a >= 0) V3.siegeHit(a, b === 1);
    if (b === 0) { snd(x, y, .5, .22, 420, 62, 'square'); snd(x, y, .2, .1, 2400); } else if (b === 1) { const q = SIEGE.opens[a]; if (q?.kind === 'glass') { for (let i = 0; i < 34; i++) V3.spark(x + between(-60, 60) * (q.w > q.h ? 1 : .1), between(.3, 2.6), y + between(-60, 60) * (q.w > q.h ? .1 : 1), between(-90, 90), between(-.5, 2), between(-90, 90), between(.6, 1.2), between(.05, .12), '#bdefff', V3.K.chip); snd(x, y, .4, .5, 9000, 2600, 'triangle'); } else { burst(x, y, 20, '#777777', 160, 7); for (let i = 0; i < 14; i++) V3.spark(x, 1.2, y, between(-140, 140), between(0, 3), between(-140, 140), .9, .12, '#59636b', V3.K.chip); play('boom', x, y); } V3.siegeHit(-1); }
    else if (b === 2) { for (let i = 0; i < 16; i++) V3.spark(x, .8, y, between(-120, 120), between(.5, 3), between(-120, 120), 1, .16, '#ffc61a', V3.K.chip); snd(x, y, .5, .4, 700, 90); } else if (b === 3) { snd(x, y, .35, .3, 500, 80); } else if (b === 4 || b === 5) snd(x, y, .22, .35, 1500, b === 4 ? 180 : 120, 'sawtooth');
    else if (b === 19) { cry(e[5] || 'brute', x, y); snd(x, y, .16, .5, 700, 90, 'sawtooth'); }
    else if (b === 20) { dust(x, y, 26, 170); V3.mark(x, 0, y, 0, 1, 0, 2.2, 0, '#1a1614', .8); snd(x, y, .6, .4, 520, 48, 'square'); snd(x, y, .3, .7, 160, 40, 'sine'); if (pos && Math.hypot(flat(x) - flat(pos.x), y - pos.y) < 420) shake = Math.max(shake, 11); }
    else if (b === 21 || b === 22) { snd(x, y, .28, .28, 3800, 240, 'sawtooth'); if (pos && Math.hypot(flat(x) - flat(pos.x), y - pos.y) < 200) shake = Math.max(shake, 5); }
    else if (b === 23) { cry('brute', x, y); snd(x, y, .5, 1.5, 700, 58, 'sawtooth'); snd(x, y, .34, 1.4, 1500, 120, 'square'); if (pos && Math.hypot(flat(x) - flat(pos.x), y - pos.y) < 700) shake = Math.max(shake, 8); }
    else if (b === 13) { snd(x, y, .5, 1.9, 900, 62, 'sawtooth'); snd(x, y, .3, 1.4, 2600, 180, 'square'); for (let i = 0; i < 6; i++) setTimeout(() => pos && snd(x, y, .22, .3, 380, 60), 300 + i * 340); shake = Math.max(shake, 9); }
    else if (b === 14) { snd(x, y, .3, .9, 5200, 260, 'sawtooth'); snd(x, y, .2, 1, 600, 900, 'triangle'); burst(x, y, 16, '#777777', 160, 5, .2); }
    else if (b === 15) { snd(x, y, .4, .7, 1400, 90, 'sawtooth'); V3.boom(x, y, .1, 40, 'nova'); for (let i = 0; i < 46; i++) { const q = i / 46 * TAU; setTimeout(() => V3.spark(x + Math.cos(q) * 190, .2, y + Math.sin(q) * 190, Math.cos(q) * 120, 1.2, Math.sin(q) * 120, .9, .5, '#8a7a5c', V3.K.smoke), i * 9); } shake = Math.max(shake, 12); }
    else if (b === 16 || b === 18) chant(x, y, b === 18 ? 5 : 3);
    else if (b === 17) { for (let i = 0; i < 40; i++) { const q = i / 40 * TAU; V3.spark(x + Math.cos(q) * 30, 1.2, y + Math.sin(q) * 30, Math.cos(q) * 420, .2, Math.sin(q) * 420, .9, .3, '#b45cff', V3.K.star); } snd(x, y, .3, 1.2, 700, 220, 'triangle'); }
    else if (b === 8) { for (let i = 0; i < 6; i++) setTimeout(() => { if (pos) { snd(pos.x, pos.y, .16, .5, 900, i % 2 ? 620 : 900, 'sawtooth'); } }, i * 520); alarmAt = performance.now(); } else if (b === 9) { V3.boom(x, y, .2, 60, 'salute', '#ffe6a0'); burst(x, y, 20, '#777777', 200, 6, .2); shake = Math.max(shake, 14); play('boom', x, y); for (let i = 0; i < 9; i++) snd(x, y, .16, 1.6, 1200, 110 * 2 ** (i * 5 % 24 / 12), 'triangle'); } else if (b === 10) cry('spider', x, y); else if (b === 11) { cry('hugger', x, y, true); if (e[5] === my) { faceAt = performance.now(); snd(pos.x, pos.y, .34, .5, 7000, 1900, 'sawtooth'); shake = 9; } }
    else if (b === 6) { burst(x, y, 10, '#777777', 120, 5, .2); snd(x, y, .3, .25, 380, 70); } else if (b === 7) { dust(x, y, 60, 330); dust(x, y, 24, 120); V3.mark(x, 0, y, 0, 1, 0, 5, 0, '#1a1614', .9); for (let i = 0; i < 40; i++) { const q = i / 40 * TAU; V3.spark(x + Math.cos(q) * 40, .1, y + Math.sin(q) * 40, Math.cos(q) * 260, .6, Math.sin(q) * 260, .9, .5, '#8a7d6d', V3.K.smoke); } play('boom', x, y); if (pos && Math.hypot(x - pos.x, y - pos.y) < 700) shake = 18; } }
  else if (k === 'u' && b === 'lift') snd(LIFT.x + 100, LIFT.y + 100, .25, 1.6, 700, 110, 'sawtooth');
  else if (k === 't') say(a);
  else if (k === 'n') { nades.push({ x0: a, y0: b, x: c, y: d, T: e[5], age: 0, piano: true }); snd(a, b, .2, .9, 900, 220, 'triangle'); }
  else if (k === 'j') { const q = snaps.at(-1)?.P.get(a); circus(q ? q[1] : pos?.x, q ? q[2] : pos?.y); }
  else if (k === 'y') { for (let i = 0; i < 40; i++) { const q = i / 40 * TAU; V3.spark(a + Math.cos(q) * 34, 1.3 + Math.sin(q) * 1.1, b, Math.cos(q) * 40, Math.sin(q), 0, .9, .35, i % 2 ? '#8dff5a' : '#2fd36a', V3.K.star); } flash(a, b, 320, .5, 1.4, '#6dff5a'); snd(a, b, .2, 1.4, 900, 130, 'sine'); snd(a, b, .12, 2.4, 2600, 60, 'sawtooth'); }
}
// Тело падает от удара: ищем, каким был враг в последнем снимке, и отдаём его физике
function fall(t, x, y, how, a, h) {
  if (!pos || Math.hypot(flat(x) - flat(pos.x), y - pos.y) > 1700) return; let q = null, best = 90; for (const [id, b] of snaps.at(-1)?.E || []) { const l = b[1] === t ? Math.hypot(b[2] - x, b[3] - y) : 99; if (l < best) { best = l; q = b; } } for (const f of dbg.foes) if (f[3] === t && Math.hypot(f[0] - x, f[1] - y) < 9) q = [f[4], t, x, y, f[2]];
  const id = q ? q[0] : 0, yaw = q ? q[4] : a + Math.PI, b = V3.bodyOf(t, id), [X, Y, Z] = V3.metres(x, h, y); if (!b) return; const v = how === 6 ? 9 : how === 5 ? 4.5 : how === 1 ? 3 : 3.6, up = how === 6 ? 4.5 : how === 2 ? .3 : .9, k = Math.min(1, 1.3 / b.s);
  if (b.man) { const o = phys.doll(b.name, X, Y + .02, Z, yaw, b.name === 'summoner' ? b.s * 1.32 : b.s, [Math.cos(a) * v * k, up * k, Math.sin(a) * v * k], how === 1 || how === 2 ? 2 : how === 6 ? 0 : 1, bodies(), V3.poseOf(id, b.name)); V3.corpse(o, b.tint, how === 2); return; }
  const big = t === 'dragon', w = V3.heightOf(t) * (big ? .35 : .5), l = big ? 3.4 : .22 * b.s; phys.bit({ name: b.name, kind: b.kind, s: b.s, tint: b.tint, lift: l * .5, low: 1 }, X, Y + l / 2 + .05, Z, yaw, big ? 4 : w, l, big ? 1.5 : w, [Math.cos(a) * v * .7, big ? 1 : 2.6, Math.sin(a) * v * .7], big ? [Math.cos(yaw) * 1.9, 0, Math.sin(yaw) * 1.9] : [5 * (Math.random() < .5 ? -1 : 1), 0, 3], big ? 900 : 12);
}
let hurtAt = -1e9, gibs = [], flats = [];
const SKIN = { walker: '#7d8a5a', runner: '#8b8157', armored: '#6d7466', spewer: '#7f9a4a', boomer: '#a07a4a', tank: '#7a6a5c', brute: '#5f7a4c', butcher: '#9a6a5e', colossus: '#6a7078', plague: '#7a8f5a', feeler: '#8f7a86', knight: '#5b6670', kheavy: '#4a4d50', kmage: '#4a2368', crimson: '#8e1016', spider: '#3a2e2a', skitter: '#7a4a34', spitter: '#5e6b3a' }, CLOTH = { walker: '#4a5a6a', runner: '#7a3a30', armored: '#3d4650', tank: '#4a4038', brute: '#3c4a34' };
// Чем убит: 1 пуля в голову, 2 голова отсечена, 3 разрублен, 4 сплющен, 5 проткнут, 6 взорван
function gore(t, x, y, how, a, h0, hy) {
  const k = V3.heightOf(t) / 1.85, skin = SKIN[t] || '#6a5a4a', cloth = CLOTH[t] || skin, red = !/^sp|^sk|queen|hugger/.test(t), blood = red ? '#8e1512' : '#8fbf2a', K = red ? V3.K.blood : V3.K.acid;
  const jet = (n, h, up, sp) => { for (let i = 0; i < n; i++) V3.spark(x, h, y, between(-sp, sp), between(.4, up), between(-sp, sp), between(.5, 1.1), between(.10, .22), blood, K); };
  const part = (m, h, v, up, o = {}) => gibs.push({ m, x: x + between(-6, 6), y: y + between(-6, 6), h: h0 + h * k, s: k, vx: Math.cos(a) * v + between(-v, v) * .8, vy: Math.sin(a) * v + between(-v, v) * .8, vh: between(up * .6, up), r: [between(-.4, .4), between(0, 6), between(-.4, .4)], w: [between(-7, 7), between(-5, 5), between(-7, 7)], t: between(6, 9), low: m === 'g_head' ? .10 : m === 'g_torso' ? .15 : .07, ...o }) && phys && !o.half && (() => { const g = gibs.pop(), S = { g_head: [.2, .24, .19], g_arm: [.14, .62, .14], g_leg: [.18, .86, .18], g_torso: [.3, .5, .36] }[m], [X, Y, Z] = V3.metres(g.x, g.h, g.y); phys.bit({ name: m, kind: 0, s: k, tint: undefined, lift: 0, drip: 1 }, X, Math.max(Y, S[1] * k / 2), Z, g.r[1], S[0] * k, S[1] * k, S[2] * k, [g.vx / 40, g.vh, g.vy / 40], g.w, 6, touch ? 24 : 60); })(), parts9 = red && !/^dr/.test(t);
  if (how === 4) { flats.push({ x, y, r: 26 * k, a: between(0, 6), t: 14, skin, cloth, blood }); jet(18, .2, 1.2, 190); snd(x, y, .4, .16, 900, 90); snd(x, y, .3, .5, 1400, 320, 'triangle'); return; }
  if (how === 1) { jet(14, hy, 2.4, 80); snd(x, y, .16, .12, 1800, 240, 'square'); return; }
  if (how === 5) { jet(20, 1.1, 1.8, 130); snd(x, y, .2, .22, 3000, 300, 'sawtooth'); return; }
  if (how === 2) { jet(34, hy, 5, 90); if (parts9) part('g_head', 1.65, 70, 5.4); snd(x, y, .22, .2, 5200, 700, 'sawtooth'); return; }
  if (how === 3) { jet(46, 1.1, 4, 120); if (parts9) for (const s of [-1, 1]) part(s > 0 ? 'g_l' : 'g_r', .95, 0, 1.4, { x, y, vx: -Math.sin(-a) * s * -70, vy: Math.cos(a) * s * 70, r: [0, -a + Math.PI, 0], w: [s * -1.5, 0, 0], half: s, low: .16 }); snd(x, y, .3, .3, 4200, 260, 'sawtooth'); return; }
  jet(60, 1, 6, 230); if (parts9) { part('g_head', 1.6, 160, 6.5); part('g_torso', 1.2, 100, 3.4); for (let i = 0; i < 2; i++) { part('g_arm', 1.3, 190, 5); part('g_leg', .6, 150, 4.2); } } V3.mark(x, 0, y, 0, 1, 0, 2.6 * k, 1, red ? '#7a1210' : '#8fbf2a', .9);
}
// Голоса: у каждого вида свой тон, хрип и длина. [тон, глубина дрожи, частота дрожи, длина, громкость, шипение]
const VOICE = { walker: [92, 18, 7, 1.3, .16, .25], runner: [190, 60, 13, .7, .15, .35], armored: [70, 12, 6, 1.1, .17, .2], spewer: [120, 40, 22, 1, .15, .7], boomer: [150, 50, 5, 1.2, .16, .4], tank: [52, 12, 5, 1.6, .24, .3], brute: [40, 10, 4, 1.9, .30, .3], butcher: [60, 22, 9, 1.4, .26, .3], colossus: [34, 8, 3, 2.2, .32, .3], plague: [105, 60, 3, 2, .2, .8], knight: [80, 6, 30, .8, .12, .9], summoner: [210, 90, 2.2, 1.8, .14, .5], dragon: [38, 18, 6, 2.4, .4, .6], drakling: [420, 160, 11, .5, .11, .3], feeler: [130, 95, 1.6, 2.4, .2, .6], hugger: [900, 500, 24, .3, .12, 1], kheavy: [96, 60, 4, 1, .2, .8], kmage: [210, 120, 9, 1.1, .13, .6], crimson: [70, 44, 2.4, 2.2, .3, .7], spider: [0, 0, 0, .8, .13, 1], skitter: [0, 0, 0, .35, .12, 1], spitter: [70, 30, 28, .8, .13, .9], queen: [58, 26, 17, 1.8, .26, 1] };
// Цирковой марш, сочинён здесь: шарманка на 4 секунды
function circus(x, y) {
  if (!ac || mute || !pos) return; const far = Math.hypot(flat(x) - flat(pos.x), y - pos.y), v = .16 * Math.max(0, 1 - far / 1600); if (v < .01) return; const t0 = ac.currentTime + .02, B = .125, g0 = ac.createGain(); g0.gain.value = v; g0.connect(out);
  const N = m => 440 * 2 ** ((m - 69) / 12), tune = [76, 75, 76, 72, 0, 67, 69, 71, 72, 0, 76, 0, 74, 73, 74, 71, 0, 67, 69, 71, 74, 0, 77, 0, 76, 79, 84, 83, 81, 79, 77, 74, 72], bass = [48, 43, 48, 43, 47, 43, 47, 43, 48, 43, 47, 43, 48];
  const play1 = (f, at, len, k, type) => { const o = ac.createOscillator(), a = ac.createGain(); o.type = type; o.frequency.value = f; a.gain.setValueAtTime(.0004, at); a.gain.linearRampToValueAtTime(k, at + .01); a.gain.exponentialRampToValueAtTime(.0004, at + len); o.connect(a).connect(g0); o.start(at); o.stop(at + len + .02); };
  tune.forEach((m, i) => { if (m) { play1(N(m), t0 + i * B, .16, .5, 'square'); play1(N(m + 12) * 1.004, t0 + i * B, .12, .18, 'triangle'); } }); bass.forEach((m, i) => { play1(N(m), t0 + i * B * 2.5, .16, .8, 'triangle'); play1(N(m + 19), t0 + i * B * 2.5 + B * 1.25, .09, .3, 'square'); });
}
// Заклинание Призывателя: низкий многоголосый шёпот слогами, выдуман здесь
function chant(x, y, n) { if (!ac || mute || !pos) return; const v = .34 * Math.max(0, 1 - Math.hypot(flat(x) - flat(pos.x), y - pos.y) / 1500); if (v < .01) return; for (let i = 0; i < n * 2; i++) { const t = ac.currentTime + i * .24 + Math.random() * .04, base = [82, 92, 73, 87][i % 4]; for (const k of [1, 1.5, 2.02]) { const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(base * k, t); o.frequency.linearRampToValueAtTime(base * k * (i % 3 ? .94 : 1.08), t + .2); f.type = 'bandpass'; f.Q.value = 6; f.frequency.setValueAtTime([420, 760, 300, 1100][(i * 7) % 4], t); f.frequency.linearRampToValueAtTime([900, 380, 1200, 500][(i * 5) % 4], t + .2); g.gain.setValueAtTime(.0004, t); g.gain.linearRampToValueAtTime(v / k, t + .05); g.gain.exponentialRampToValueAtTime(.0004, t + .23); o.connect(f).connect(g).connect(out); o.start(t); o.stop(t + .26); } } }
// Пыль и осколки пола кольцом от удара
function dust(x, y, n, v) { for (let i = 0; i < n; i++) { const a = i / n * TAU + between(-.1, .1), q = v * between(.6, 1.1); V3.spark(x + Math.cos(a) * 18, .12, y + Math.sin(a) * 18, Math.cos(a) * q, between(.1, .9), Math.sin(a) * q, between(.7, 1.3), between(.4, .9), Math.random() < .5 ? '#8d857a' : '#6b655c', V3.K.smoke); if (i % 2) V3.spark(x, .1, y, Math.cos(a) * q * .8, between(1.4, 4.2), Math.sin(a) * q * .8, between(.6, 1.1), between(.05, .14), '#7c8a8c', V3.K.chip); } }
function cry(t, x, y, dying) {
  const V = VOICE[t]; if (!ac || mute || !pos || !V || voices > 24) return; const far = Math.hypot(flat(x) - flat(pos.x), y - pos.y) + (flr(x) === flr(pos.x) ? 0 : 240), v = V[4] * (dying ? 1.5 : 1) * Math.max(0, 1 - far / 1100) ** 1.6; if (v < .008) return;
  const now = ac.currentTime, len = V[3] * (dying ? .8 : between(.8, 1.2)), g0 = ac.createGain(), p = ac.createStereoPanner(), q = ac.createBiquadFilter(); g0.gain.setValueAtTime(.0004, now); g0.gain.linearRampToValueAtTime(v, now + len * .18); g0.gain.exponentialRampToValueAtTime(.0004, now + len); p.pan.value = Math.max(-.8, Math.min(.8, (flat(x) - flat(pos.x)) / 700)); q.type = 'lowpass'; q.frequency.value = 500 + 5200 * Math.exp(-far / 380); q.connect(g0).connect(p).connect(out); voices++;
  if (V[0]) for (const [mul, k] of [[1, .6], [1.51, .25]]) { const o = ac.createOscillator(), l = ac.createOscillator(), lg = ac.createGain(), m = ac.createGain(), f = V[0] * mul * between(.88, 1.14); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * (dying ? 1.5 : 1), now); o.frequency.exponentialRampToValueAtTime(f * (dying ? .45 : .8), now + len); l.frequency.value = V[2] * between(.8, 1.2); lg.gain.value = V[1]; l.connect(lg).connect(o.frequency); m.gain.value = k; o.connect(m).connect(q); o.start(now); l.start(now); o.stop(now + len); l.stop(now + len); }
  const n = ac.createBufferSource(), b = ac.createBiquadFilter(), m = ac.createGain(); n.buffer = noise; n.loop = true; b.type = 'bandpass'; b.Q.value = V[0] ? 1.4 : 3; b.frequency.setValueAtTime(V[0] ? V[0] * 9 : 5200, now); b.frequency.linearRampToValueAtTime(V[0] ? V[0] * 5 : 7600, now + len); m.gain.value = V[5]; n.connect(b).connect(m).connect(q); n.start(now, Math.random() * .5); n.stop(now + len); n.onended = () => voices--;
}
const said = new Map(); function growl(t, id, x, y, now) { const at = said.get(id); if (at === undefined) return void said.set(id, now + Math.random() * 5000); if (now > at) { said.set(id, now + 3500 + Math.random() * 7000); cry(t, x, y); if (said.size > 500) said.clear(); } }
const flash = (x, y, r, life) => lights.push({ x, y, r, life, max: life });
function burst(x, y, n, col, v, size, h = 1.1) { const k = /^#(b3|a0)/.test(col) ? V3.K.blood : col === '#a6e22e' ? V3.K.acid : /^#(7|5)/.test(col) ? V3.K.smoke : V3.K.streak; V3.puff(x, y, n, col, v, size * (k === V3.K.streak ? .13 : k === V3.K.smoke ? .07 : .045), h, k); if (k === V3.K.blood) V3.puff(x, y, 2, '#6b1512', v * .3, .22, h, V3.K.smoke); }
// Пятно на земле: кровь, слизь или копоть
const stain = (x, y, r, col) => V3.mark(x, 0, y, 0, 1, 0, Math.max(.35, r / 14), /^rgba/.test(col) ? 0 : 1, /^rgba/.test(col) ? '#ffffff' : /^#[67][ab]1/.test(col) ? '#7a1210' : '#8fbf2a', .85);
// Свои гильзы у пороховых стволов, свой цвет попаданий у лучевых
const BRASS = new Set(['ak', 'carbine', 'lmg', 'smg', 'uzi', 'shotgun', 'minigun', 'rotor', 'turret']), GLOWS = { blaster: '#48e5ff', rail: '#b79bff', nova: '#5dffa0', acid: '#c8ff3a', arcane: '#b45cff' };
// Какой гранью высокой стены остановлена пуля: точка и нормаль
function wallAt(x, y, vx, vy, z) {
  const l = Math.hypot(vx, vy) || 1, ux = vx / l, uy = vy / l, ox = x - ux * 50, oy = y - uy * 50; let best = 72, hit = null;
  for (const b of walls()) { if (!b.tall || z > 104) continue; const tx = ux ? ((ux > 0 ? b.x : b.x + b.w) - ox) / ux : -1e9, ty = uy ? ((uy > 0 ? b.y : b.y + b.h) - oy) / uy : -1e9, t = Math.max(tx, ty), X = ox + ux * t, Y = oy + uy * t; if (t < 0 || t > best || X < b.x - .5 || X > b.x + b.w + .5 || Y < b.y - .5 || Y > b.y + b.h + .5) continue; best = t; hit = { x: X, y: Y, n: tx > ty ? [-Math.sign(ux), 0, 0] : [0, 0, -Math.sign(uy)] }; }
  return hit;
}
let stuck = []; const between = (a, b) => a + Math.random() * (b - a);

/* ---------- карта ---------- */
const paintGround = () => {};
/* ---------- фигуры ---------- */
function el(x, c, X, Y, rx, ry, rot = 0) { x.fillStyle = c; x.beginPath(); x.ellipse(X, Y, rx, ry, rot, 0, TAU); x.fill(); }
function bx(x, c, X, Y, w, h, r = 2) { x.fillStyle = c; x.beginPath(); x.roundRect(X, Y, w, h, r); x.fill(); }
function drawGun(x, w) {
  if (w === 'turret') return; // за турелью руки на её рукоятях
  if (w === 'grom') { bx(x, '#30363d', 8, 4, 30, 11); bx(x, '#ff8a2a', 14, 6, 8, 7); bx(x, '#15181c', 36, 5, 7, 9); bx(x, '#454d57', 16, 14, 8, 8); }
  else if (w === 'blaster') { bx(x, '#20303a', 8, 5, 24, 7); bx(x, '#48e5ff', 12, 7, 16, 2); bx(x, '#0d161b', 30, 6, 6, 5); }
  else if (w === 'ak') { bx(x, '#7a4a25', 4, 6, 10, 5); bx(x, '#24272b', 13, 6, 13, 5); bx(x, '#7a4a25', 22, 6, 7, 5); bx(x, '#191b1e', 28, 7, 13, 2); bx(x, '#33373c', 17, 10, 4, 7); }
  else if (w === 'carbine') { bx(x, '#1a1d20', 6, 6, 24, 5); bx(x, '#3d444b', 14, 7, 8, 3); bx(x, '#0e1012', 29, 6, 12, 4); }
  else if (w === 'rail') { bx(x, '#2b3440', 4, 4, 18, 9, 2); for (const y of [4, 10]) bx(x, '#aebccb', 20, y, 30, 2.5, 1); bx(x, '#9a6bff', 20, 7, 28, 2, 0); bx(x, '#d9c8ff', 10, 6, 7, 4, 1); }
  else if (w === 'nova') { bx(x, '#23402f', 5, 3, 24, 11, 3); el(x, '#5dffa0', 17, 8, 5, 4); bx(x, '#8fb8a0', 28, 4, 9, 9, 3); el(x, '#d8ffe6', 17, 8, 2, 2); }
  else if (w === 'smg') { bx(x, '#23272c', 10, 5, 15, 6); bx(x, '#555e68', 24, 7, 6, 2); bx(x, '#3b424a', 15, 10, 3, 9); }
  else if (w === 'uzi') for (const y of [-12, 5]) { bx(x, '#2a2f35', 11, y, 15, 6); bx(x, '#6a7480', 25, y + 2, 5, 2); bx(x, '#14171a', 15, y + 5, 4, 7); }
  else if (w === 'shotgun') { bx(x, '#6b4023', 3, 5, 11, 6); bx(x, '#2a2d31', 13, 5, 23, 3); bx(x, '#2a2d31', 13, 9, 23, 3); bx(x, '#6b4023', 20, 5, 8, 7); }
  else if (w === 'flame' || w === 'flame2') { for (const y of w === 'flame' ? [6] : [-13, 7]) { bx(x, '#8a2f1e', 6, y - 2, 13, 9, 4); bx(x, '#3a3d42', 18, y, 17, 5); bx(x, '#ffb347', 35, y + 1, 4, 3, 1); } }
  else if (w === 'ice') { bx(x, '#dfeaf2', 6, 3, 20, 10, 4); bx(x, '#5fc4ff', 11, 5, 11, 6, 3); bx(x, '#9fb4c4', 25, 5, 11, 6); }
  else if (w === 'launcher') { bx(x, '#46523a', 6, 3, 28, 10, 3); bx(x, '#20241b', 33, 4, 5, 8); el(x, '#2d3526', 17, 12, 7, 6); }
  else if (w === 'minigun') { bx(x, '#3a3f46', 4, 1, 17, 14, 3); for (const y of [2, 6, 10]) bx(x, '#8d97a1', 20, y, 24, 2.5, 1); bx(x, '#22262b', 34, 1, 4, 13, 1); }
  else if (w === 'sword') { bx(x, '#5a3a1c', 7, 6, 8, 4, 2); bx(x, '#c9973a', 14, 2, 3, 12, 1); x.fillStyle = '#e6edf3'; x.beginPath(); x.moveTo(17, 5); x.lineTo(33, 4); x.lineTo(43, 8); x.lineTo(33, 12); x.lineTo(17, 11); x.fill(); bx(x, '#9fb0bd', 17, 7.4, 20, 1.2, 0); }
  else if (w === 'spear') { bx(x, '#8a5a2b', -14, 6.5, 66, 3, 1); bx(x, '#c9973a', 49, 5.5, 5, 5, 1); x.fillStyle = '#e6edf3'; x.beginPath(); x.moveTo(54, 4); x.lineTo(68, 8); x.lineTo(54, 12); x.fill(); }
  else if (w === 'med') { bx(x, '#f0c22e', 11, 0, 17, 14, 3); bx(x, '#d23b3b', 18, 2, 3, 10, 0); bx(x, '#d23b3b', 14.5, 5.5, 10, 3, 0); }
  else if (w === 'syr') { bx(x, '#d9f3ff', 12, 5, 13, 5, 1); bx(x, '#5fd38a', 14, 6, 7, 3, 0); bx(x, '#c0c8cf', 25, 7, 8, 1, 0); bx(x, '#889', 9, 4, 2, 7, 0); }
  else if (w === 'ammo') { bx(x, '#3f8f46', 11, 0, 16, 14, 2); for (const i of [13, 17, 21]) bx(x, '#e7c25a', i, 3, 3, 8, 1); }
  else if (w === 'cell') { bx(x, '#2a3138', 8, -13, 22, 26, 4); bx(x, '#48e5ff', 12, -9, 14, 18, 3); bx(x, '#d9fbff', 16, -6, 6, 12, 2); }
  else if (w === 'defib') { for (const y of [-10, 6]) { bx(x, '#2f7fe0', 12, y, 9, 7, 2); bx(x, '#cfd6dc', 21, y + 1, 4, 5, 1); } }
  else { bx(x, '#2c3127', 6, 5, 27, 7); bx(x, '#15181a', 32, 7, 15, 3); bx(x, '#5a6340', 14, 11, 12, 10); }
}
// Боец смотрит вправо; step - фаза шага, swing - 0..1 удар
function drawBody(x, cls, gun, step, swing, rl = 0, guard = false) {
  const s = Math.sin(step) * 7, leg = { titan: '#5a5f66', phantom: '#16222b', spec: '#3a4330', shooter: '#15161a', gunner: '#55452f', spartan: '#c48a5c' }[cls];
  if (cls === 'spartan') { // красный плащ развевается за спиной
    const f = Math.sin(performance.now() / 180) * 2.5;
    x.fillStyle = '#8e1414'; x.beginPath(); x.moveTo(2, -14); x.quadraticCurveTo(-14, -19, -27 + f, -15 - f); x.quadraticCurveTo(-23, 0, -27 - f, 15 + f); x.quadraticCurveTo(-14, 19, 2, 14); x.fill();
    x.strokeStyle = '#c42a22'; x.lineWidth = 2; for (const y of [-8, 0, 8]) { x.beginPath(); x.moveTo(-6, y * .8); x.lineTo(-23 + (y ? f : -f), y * 1.2); x.stroke(); }
  }
  bx(x, leg, -6 + s, -12, 13, 8, 4); bx(x, leg, -6 - s, 4, 13, 8, 4);
  if (cls === 'titan') {
    bx(x, '#3b4046', -17, -11, 9, 22, 3);
    bx(x, '#e9e4da', -10, -12, 20, 24, 5);
    for (const y of [-21, 8]) { bx(x, '#e9e4da', -10, y, 19, 13, 3); bx(x, '#ff8a2a', -6, y + 4, 11, 4, 1); }
    bx(x, '#c9c2b4', -6, -7, 15, 14, 3); bx(x, '#ff8a2a', 5, -5, 3, 10, 1);
  } else if (cls === 'phantom') {
    el(x, '#22343f', -1, 0, 10, 16); el(x, '#2f4957', 0, -11, 6, 5); el(x, '#2f4957', 0, 11, 6, 5);
    x.strokeStyle = '#48e5ff'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(-6, -12); x.lineTo(-2, 0); x.lineTo(-6, 12); x.stroke();
    el(x, '#182630', 1, 0, 8, 7.5); el(x, '#48e5ff', 6, 0, 2, 5);
  } else if (cls === 'spec') {
    el(x, '#4b563c', 0, 0, 10, 16); bx(x, '#2e3626', -9, -8, 14, 16, 3);
    el(x, '#5d6a4a', 1, 0, 8.5, 8); bx(x, '#1a1f16', 5, -5, 4, 10, 2);
  } else if (cls === 'shooter') {
    el(x, '#1d1f25', 0, 0, 9, 15); bx(x, '#e6e6e6', 2, -3, 6, 6, 1); bx(x, '#111', 3, -1, 6, 2, 0);
    el(x, '#d3a583', 2, 0, 7, 6.5); el(x, '#54371f', 0, 0, 7, 7);
  } else if (cls === 'spartan') {
    el(x, '#cf9565', 0, 0, 8.5, 16.5); el(x, '#dca878', 3, -6, 4.5, 5); el(x, '#dca878', 3, 6, 4.5, 5); // голый торс и плечи
    bx(x, '#6b3d1a', -5, 9, 13, 2.5, 1); el(x, '#c9973a', -2, -12, 2.5, 2.5); // ремень и застёжка плаща
    el(x, '#a8772a', 1, 0, 9.5, 8.5); el(x, '#d9a640', 1.5, -1, 7.5, 6); bx(x, '#2a1a0a', 7, -4.5, 2.5, 9, 1); bx(x, '#d9a640', 6, -1, 5, 2, 0); // бронзовый шлем с прорезью
    x.strokeStyle = '#e03326'; x.lineWidth = 2; for (let i = 0; i < 11; i++) { const X = 6 - i * 2.3, z = 4.2 - Math.abs(i - 5) * .25; x.beginPath(); x.moveTo(X, -z); x.lineTo(X - 1.5, z); x.stroke(); } bx(x, '#7c1310', -18, -1, 24, 2, 1); // грива
  } else {
    el(x, '#7a6340', 0, 0, 11, 17); bx(x, '#4e4029', -13, -9, 10, 18, 3);
    x.strokeStyle = '#d5b04c'; x.lineWidth = 3; x.beginPath(); x.moveTo(-6, -13); x.lineTo(6, 11); x.stroke();
    el(x, '#8f764f', 1, 0, 8.5, 8); el(x, '#6a5636', 0, 0, 5, 5);
  }
  if (CLASSES[cls].shield && (guard || WEAPONS[gun]?.blade)) { // круглый щит в левой руке, поднятый закрывает перед
    x.save(); if (guard) { x.translate(21, -3); x.scale(.42, 1.15); } else { x.translate(5, -17); x.scale(.8, .8); }
    el(x, '#6e4a14', 0, 0, 17, 17); el(x, '#c9973a', 0, 0, 15, 15); el(x, '#a8772a', 0, 0, 11.5, 11.5);
    x.strokeStyle = '#8e1414'; x.lineWidth = 3.5; x.beginPath(); x.moveTo(-6, 7); x.lineTo(0, -8); x.lineTo(6, 7); x.stroke(); x.restore();
  }
  if (rl) { // перезарядка: ствол опущен, рука несёт магазин от пояса к оружию
    const k = Math.sin(rl * Math.PI);
    x.save(); x.rotate(-.45 * k); drawGun(x, gun); x.restore();
    const hx = 15 - 20 * k, hy = 9 + 10 * k;
    if (rl > .35) bx(x, '#f0c24a', hx + 1, hy - 5, 6, 10, 1);
    bx(x, leg, hx, hy, 8, 7, 3);
    return;
  }
  if (!swing) { drawGun(x, gun); bx(x, leg, 10, 9, 7, 6, 3); return; }
  const m = WEAPONS[gun]?.blade || CLASSES[cls].melee;
  if (m === 'spear') { x.save(); x.translate(Math.sin(swing * Math.PI) * 46, 0); drawGun(x, 'spear'); bx(x, leg, 10, 5, 7, 6, 3); x.restore(); return; } // копьё колет вперёд
  x.save(); x.translate(10, 4);
  x.rotate(m === 'saw' ? Math.sin(performance.now() / 25) * .12 : 1 - swing * 2);
  if (m === 'saw') {
    bx(x, '#ff8a2a', 0, -5, 12, 10, 2); bx(x, '#8b939c', 12, -5, 38, 10, 4);
    x.fillStyle = '#e8edf2'; const o = performance.now() / 12 % 8;
    for (let i = 12 + o; i < 50; i += 8) { x.fillRect(i, -8, 4, 3); x.fillRect(62 - i, 5, 4, 3); }
  } else if (m === 'slash') { bx(x, '#223', 0, -2, 10, 4); bx(x, '#48e5ff', 10, -2, 58, 4, 2); bx(x, '#fff', 10, -.7, 56, 1.4, 1); }
  else if (m === 'sword') { x.translate(-8, -8); x.scale(1.35, 1); drawGun(x, 'sword'); }
  else if (m === 'machete') { bx(x, '#3a2616', 0, -3, 11, 6, 2); x.fillStyle = '#dfe6ec'; x.beginPath(); x.moveTo(11, -3); x.lineTo(42, -6); x.lineTo(48, 0); x.lineTo(40, 5); x.lineTo(11, 3); x.fill(); }
  else if (m === 'axe') { bx(x, '#c98a3c', 0, -2.5, 42, 5, 2); x.fillStyle = '#d5342b'; x.beginPath(); x.moveTo(33, -4); x.lineTo(46, -4); x.lineTo(49, 14); x.lineTo(30, 14); x.fill(); bx(x, '#eef3f7', 30, 12, 19, 4, 1); bx(x, '#aab4bd', 36, -11, 6, 8, 1); }
  else { x.translate(20, 0); x.scale(-1, 1); x.translate(-18, -8); drawGun(x, gun); } // приклад: оружие перевёрнуто
  x.restore();
}
function drawEnemy(x, type, t) {
  if (type === 'cocoon') {
    const k = 1 + Math.sin(t * 4) * .06;
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6; x.strokeStyle = '#b9c98a'; x.lineWidth = 4; x.beginPath(); x.moveTo(Math.cos(a) * 18, Math.sin(a) * 18); x.lineTo(Math.cos(a) * 44, Math.sin(a) * 44); x.stroke(); }
    el(x, '#6f7f3e', 0, 0, 31 * k, 24 * k); el(x, '#a8c04c', -2, -2, 24 * k, 17 * k); el(x, '#eaff9a', 2, 0, 11 * k, 7 * k); el(x, '#4a2a50', 3, 0, 5, 4);
    return;
  }
  if (type === 'nest') {
    const k = 1 + Math.sin(t * 3) * .05;
    for (let i = 0; i < 7; i++) { const a = i * TAU / 7; el(x, '#3a1a34', Math.cos(a) * 30, Math.sin(a) * 30, 17, 9, a); }
    el(x, '#4d2446', 0, 0, 33 * k, 31 * k); el(x, '#6d2f63', -3, -3, 25 * k, 23 * k);
    for (const [X, Y, R] of [[0, 0, 9], [-14, 6, 6], [11, -11, 6], [9, 12, 5], [-9, -13, 5]]) { el(x, '#ff5ad0', X, Y, R * k, R * k); el(x, '#ffd0f2', X - 1, Y - 1, R * .4, R * .4); }
    return;
  }
  if (type === 'walker' || type === 'runner') {
    const r = type === 'runner', s = Math.sin(t * (r ? 14 : 6)) * 6, skin = r ? '#a89a7a' : '#7f9468', cloth = r ? '#6b3434' : '#465062';
    bx(x, '#2d2f33', -6 + s, -11, 12, 7, 3); bx(x, '#2d2f33', -6 - s, 4, 12, 7, 3);
    bx(x, skin, 4, -14 + s * .3, 19, 6, 3); bx(x, skin, 4, 8 - s * .3, r ? 13 : 19, 6, 3);
    el(x, cloth, 0, 0, 9, 14); el(x, '#7a1512', -3, 5, 4, 3);
    el(x, skin, 3, 0, 7.5, 7); el(x, '#5d1a17', -1, -2, 3, 3); el(x, '#ffd84a', 8, -3, 1.6, 1.6); el(x, '#ffd84a', 8, 3, 1.6, 1.6);
    return;
  }
  // Зомби покрупнее и поопаснее: кожа, одежда, рост
  const Z = { armored: ['#7f9468', '#39424c', 1.08], spewer: ['#8fae4a', '#4d5a2a', 1.1], boomer: ['#c7a35a', '#7a4a2a', 1.1], tank: ['#8a6f5c', '#4a2f2a', 1.95], butcher: ['#b98a78', '#d8d0c4', 2.3], colossus: ['#6f7a80', '#3c454b', 2.9], plague: ['#93a84a', '#4b2f56', 2.55] }[type];
  if (Z) {
    const [skin, cloth, z] = Z, s = Math.sin(t * (z > 1.5 ? 4 : 6)) * 6, hulk = type === 'tank' || type === 'colossus';
    x.save(); x.scale(z, z);
    bx(x, '#2d2f33', -6 + s, -11, 12, 7, 3); bx(x, '#2d2f33', -6 - s, 4, 12, 7, 3);
    for (const q of [-1, 1]) { const w = hulk ? 10 : 6; bx(x, skin, 2, q * 11 - w / 2 + q * s * .2, 19, w, 3); if (hulk) el(x, cloth, 20, q * 11 + q * s * .2, 6, 6); }
    el(x, cloth, 0, 0, hulk ? 11 : 9, hulk ? 17 : 14);
    if (type === 'armored') { bx(x, '#6d7b88', -7, -11, 13, 22, 3); bx(x, '#94a3b1', -4, -8, 8, 16, 2); }
    if (type === 'boomer') { const k = 1 + Math.sin(t * 7) * .08; el(x, '#d9a94a', 1, 0, 14 * k, 14 * k); for (const [a, b] of [[-5, -6], [6, -5], [-3, 7], [6, 6]]) el(x, '#ff6b2a', a, b, 3 * k, 3 * k); }
    if (type === 'butcher') { bx(x, '#a3231c', 0, -8, 8, 16, 2); el(x, '#7a1512', -4, 5, 4, 3); bx(x, '#5a3a1c', 18, 10, 8, 4, 1); bx(x, '#dfe6ec', 24, 4, 13, 14, 2); bx(x, '#a3231c', 33, 5, 4, 12, 1); }
    if (type === 'colossus') { for (const [a, b, r] of [[-8, -9, 5], [-9, 8, 6], [-3, 0, 5]]) el(x, '#8f9ba2', a, b, r, r); x.strokeStyle = '#ff7a2a'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(-9, -4); x.lineTo(-3, 1); x.lineTo(-7, 7); x.stroke(); }
    if (type === 'plague' || type === 'spewer') for (const [a, b, r] of [[-7, -7, 3.5], [-8, 5, 4], [-2, 10, 3], [0, -11, 3]]) el(x, '#c8ff3a', a, b, r + Math.sin(t * 5 + a) * .5, r);
    el(x, skin, 4, 0, 7.5, 7); 
    if (type === 'armored') { el(x, '#5b6875', 2, 0, 8, 8); bx(x, '#1d2329', 7, -5, 3, 10, 1); } else el(x, '#5d1a17', 0, -2, 3, 3);
    if (type === 'spewer' || type === 'plague') el(x, '#c8ff3a', 11, 0, 3, 3.5);
    for (const q of [-3, 3]) el(x, hulk || type === 'butcher' ? '#ff4a2a' : '#ffd84a', 9, q, 1.6, 1.6);
    x.restore(); return;
  }
  const S = type === 'queen' ? 2.7 : type === 'spitter' ? 1.15 : 1;
  const [shell, dark, glow] = { skitter: ['#8a4b2a', '#4c2414', '#ffb020'], spitter: ['#5f7a2e', '#2f3f14', '#c8ff3a'], queen: ['#6d2f63', '#331330', '#ff5ad0'] }[type];
  x.save(); x.scale(S, S);
  x.strokeStyle = dark; x.lineWidth = 3; x.lineJoin = 'round';
  for (const q of [-1, 1]) for (let i = 0; i < 4; i++) {
    const w = Math.sin(t * 16 + i * 1.7 + q) * 3, X = 8 - i * 6;
    x.beginPath(); x.moveTo(X, q * 5); x.lineTo(X + (1.5 - i) * 4 + w, q * 14); x.lineTo(X + (1.5 - i) * 9 + w, q * 21); x.stroke();
  }
  el(x, dark, -9, 0, 13, 10); el(x, shell, -9, 0, 11, 8);
  if (type !== 'skitter') { el(x, glow, -10, 0, 6, 5); el(x, shell, -10, 0, 3, 3); }
  else for (const X of [-14, -9, -4]) bx(x, dark, X, -6, 1.5, 12, 0);
  el(x, dark, 6, 0, 8, 7); el(x, shell, 6, 0, 6.5, 5.5);
  x.lineWidth = 2.5; for (const q of [-1, 1]) { x.beginPath(); x.moveTo(11, q * 4); x.quadraticCurveTo(20, q * 8, 20, q * 1.5); x.stroke(); }
  for (const y of [-3.5, -1.2, 1.2, 3.5]) el(x, glow, 10, y, 1.2, 1.2);
  x.restore();
}
// Цвет предмета один и тот же на карте и в ячейке внизу
const CRATE = { gun: '#6b747d', ammo: '#2f8a3d', med: '#f0c22e', syr: '#12939b', nade: '#a34a22', smoke: '#8b949c', arrows: '#8e2a1c', helm: '#4c6078', vest: '#2f4f7d', nv: '#1f3d2a', defib: '#1f66d0', special: '#7a2f8a' };
const SHORT = { rotor: 'Ротор', salute: 'Салют', grom: 'Гром', blaster: 'Искра', ak: 'АК', carbine: 'Карабин', lmg: 'Пулемёт', smg: 'ПП', uzi: 'Два узи', shotgun: 'Дробовик', flame: 'Огнемёт', launcher: 'Гранатомёт', minigun: 'Миниган', flame2: 'Огонь ×2', ice: 'Лёд', rail: 'Рельса', nova: 'Нова', med: 'Аптечка', syr: 'Шприцы', ammo: 'Патроны', defib: 'Дефибр.', nade: 'Граната', smoke: 'Дым', sword: 'Меч', spear: 'Копьё', arrows: 'Стрелы' };
// Значок предмета с серединой в точке 0, 0
function icon(x, k) {
  if (k === 'med') { bx(x, '#d01f1f', -3, -9, 6, 18, 0); bx(x, '#d01f1f', -9, -3, 18, 6, 0); }
  else if (k === 'syr') { x.save(); x.rotate(-.7); bx(x, '#eafcff', -7, -3.5, 12, 7, 1); bx(x, '#ff7a8a', -3, -2, 7, 4, 0); bx(x, '#eafcff', 5, -.8, 8, 1.6, 0); bx(x, '#eafcff', -12, -1, 5, 2, 0); bx(x, '#eafcff', -13, -4, 2, 8, 0); x.restore(); }
  else if (k === 'ammo') for (const i of [-9, -2, 5]) { bx(x, '#f2cf5e', i, -4, 5, 12, 1); bx(x, '#c9622f', i, -10, 5, 7, 3); }
  else if (k === 'defib') { x.fillStyle = '#ffe04a'; x.beginPath(); for (const [a, b] of [[2, -11], [-7, 2], [-1, 2], [-3, 11], [7, -2], [1, -2]]) x.lineTo(a, b); x.fill(); }
  else if (k === 'nade' || k === 'smoke') {
    const c = k === 'nade' ? '#2f4a22' : '#dfe4e8';
    bx(x, '#c9ccd0', -3, -10, 6, 5, 1); x.strokeStyle = '#e8edf2'; x.lineWidth = 1.6; x.beginPath(); x.arc(6, -8, 3, 0, TAU); x.stroke();
    if (k === 'nade') { el(x, c, 0, 2, 7.5, 8.5); x.fillStyle = '#ffffff44'; for (const q of [-2, 3]) x.fillRect(-7, q, 14, 1.3); x.fillRect(-.6, -6, 1.3, 16); } else { bx(x, c, -6, -5, 12, 15, 2); bx(x, '#4a5259', -6, 0, 12, 4, 0); }
  } else if (k === 'helm') { x.fillStyle = '#b9c9da'; x.beginPath(); x.arc(0, 2, 10, Math.PI, 0); x.fill(); bx(x, '#dbe6f1', -12, 1, 24, 4, 2); }
  else if (k === 'vest') { bx(x, '#b9d2f2', -9, -4, 18, 14, 3); bx(x, '#b9d2f2', -9, -10, 5, 9, 2); bx(x, '#b9d2f2', 4, -10, 5, 9, 2); bx(x, '#2f4f7d', -6, 0, 5, 7, 1); bx(x, '#2f4f7d', 1, 0, 5, 7, 1); }
  else if (k === 'nv') for (const i of [-6, 6]) { el(x, '#0c1610', i, 0, 6, 6); el(x, '#4dff7c', i, 0, 4, 4); }
  else if (k === 'arrows') for (const i of [-7, 0, 7]) { x.save(); x.translate(i, -Math.abs(i) * .4); arrow1(x, Math.PI / 2, 20); x.restore(); }
  else { const z = k === 'spear' ? .4 : .62; x.save(); x.scale(z, z); x.translate(k === 'spear' ? -27 : -23, k === 'uzi' ? 0 : -8); drawGun(x, k); x.restore(); }
}
// Стрела остриём в точке 0, 0
function arrow1(x, a, L) {
  x.save(); x.rotate(a); x.strokeStyle = '#d8b98a'; x.lineWidth = 1.8; x.beginPath(); x.moveTo(-L, 0); x.lineTo(-3, 0); x.stroke();
  x.fillStyle = '#e8edf2'; x.beginPath(); x.moveTo(1, 0); x.lineTo(-6, -3); x.lineTo(-6, 3); x.fill(); x.strokeStyle = '#d5342b'; x.lineWidth = 4; x.beginPath(); x.moveTo(-L, 0); x.lineTo(-L + 6, 0); x.stroke(); x.restore();
}
function drawCrate([, k, X, Y, w], t) {
  if (k === 'miracle') return; // рисуется поверх темноты
  if (k === 'drop') {
    g.strokeStyle = WEAPONS[w]?.special ? '#d77bff' : '#ffd9a8'; g.lineWidth = 2; g.beginPath(); g.arc(X, Y, 24 + Math.sin(t / 250) * 2, 0, TAU); g.stroke();
    g.save(); g.translate(X - 22, Y - 7); drawGun(g, w); g.restore(); return;
  }
  if (k === 'special') { const f = g.createRadialGradient(X, Y, 5, X, Y, 55); f.addColorStop(0, '#d77bffaa'); f.addColorStop(1, '#d77bff00'); g.fillStyle = f; g.fillRect(X - 55, Y - 55, 110, 110); }
  bx(g, 'rgba(0,0,0,.3)', X - 14, Y - 9, 34, 26, 3); bx(g, '#1c1c1c', X - 18, Y - 14, 36, 28, 4); bx(g, CRATE[k], X - 16, Y - 12, 32, 24, 3);
  g.save(); g.translate(X, Y); icon(g, k === 'gun' || k === 'special' ? w : k); g.restore();
  g.strokeStyle = `rgba(255,255,255,${.35 + Math.sin(t / 250) * .25})`; g.lineWidth = 2; g.strokeRect(X - 19, Y - 15, 38, 30);
}
// Турели, щиты и реактор; people нужны, чтобы ствол поворачивался вместе со стрелком
function drawThing([k, x, y, v, w, f], people, now) {
  if (k === 'tur') {
    const who = people.find(p => p.st === 0 && p.tur && Math.hypot(p.x - x, p.y - y) < 12);
    el(g, 'rgba(0,0,0,.35)', x + 5, y + 6, 30, 28); el(g, '#2b3036', x, y, 29, 29); el(g, v ? '#4b5662' : '#33291f', x, y, 23, 23);
    g.save(); g.translate(x, y); g.rotate(who ? who.ang : w);
    bx(g, v ? '#7d8a97' : '#4a3a2c', 8, -17, 12, 34, 3); for (const q of [-9, 9]) { bx(g, '#20252a', 16, q - 4, 38, 8, 2); bx(g, v ? '#aab6c2' : '#5b4a3a', 46, q - 5, 10, 10, 2); }
    g.restore();
    if (v) { bx(g, '#0009', x - 28, y + 36, 56, 5, 0); bx(g, v < .3 ? '#e5533d' : '#6fc3ff', x - 28, y + 36, 56 * v, 5, 0); }
    else { if (Math.random() < .2) burst(x, y, 1, '#666', 60, 7); label('Турель разбита', x, y + 46, '#ff8d80'); if (f) ring(x, y - 46, f, '#ffe04a'); }
  } else if (k === 'gen') {
    bx(g, 'rgba(0,0,0,.35)', x - 22, y - 16, 54, 46, 4); bx(g, '#2a3138', x - 28, y - 22, 56, 44, 5); bx(g, '#566472', x - 24, y - 18, 48, 36, 3);
    bx(g, '#1b2026', x - 18, y - 12, 22, 24, 2); for (const q of [0, 1, 2]) bx(g, v >= 1 ? '#5fd38a' : (now / 300 + q | 0) % 3 ? '#5a2320' : '#ff5a3c', x + 10, y - 12 + q * 9, 9, 6, 1);
    g.fillStyle = v >= 1 ? '#ffe04a' : '#7a6a2a'; g.beginPath(); for (const [a, b] of [[-5, -10], [-14, 2], [-8, 2], [-10, 10], [-1, -2], [-7, -2]]) g.lineTo(x + a, y + b); g.fill();
    if (v < 1) { if (Math.random() < .08) burst(x, y, 5, '#ffe04a', 220, 2); if (v) ring(x, y - 42, v, '#ffe04a'); }
  } else if (k === 'core') {
    const p = 1 + Math.sin(now / 300) * .06, f = g.createRadialGradient(x, y, 6, x, y, 80); f.addColorStop(0, v < .3 ? '#ff6b5caa' : '#48e5ffaa'); f.addColorStop(1, '#48e5ff00');
    el(g, '#20272e', x, y, 44, 44); el(g, '#56636f', x, y, 37, 37); el(g, '#161c22', x, y, 27, 27); el(g, v < .3 ? '#ff6b5c' : '#48e5ff', x, y, 19 * p, 19 * p); el(g, '#fff', x, y, 8, 8);
    g.fillStyle = f; g.fillRect(x - 80, y - 80, 160, 160);
    bx(g, '#0009', x - 45, y + 52, 90, 7, 0); bx(g, v < .3 ? '#e5533d' : '#48e5ff', x - 45, y + 52, 90 * v, 7, 0);
  } else if (k === 'lever') { // v - включён, w - общий ход рычагов в «Шлюзах»
    bx(g, 'rgba(0,0,0,.35)', x - 14, y - 10, 38, 34, 4); bx(g, '#2a3138', x - 20, y - 16, 40, 32, 5); bx(g, v ? '#5fd38a' : '#d9a520', x - 15, y - 11, 30, 22, 3); bx(g, '#1b1d20', x - 10, y - 3, 20, 6, 3);
    g.save(); g.translate(x, y); g.rotate(v ? .8 : -.8); bx(g, '#cfd6dc', -3, -26, 6, 26, 3); el(g, v ? '#5fd38a' : '#ff4a3c', 0, -27, 7, 7); g.restore();
    if (v < 1 && v || w) ring(x, y - 50, w || v, '#ffe04a');
  } else if (k === 'block') {
    for (const [a, b, r, c] of [[-26, -14, 24, '#4a4f55'], [20, -18, 22, '#5d6369'], [-8, 16, 26, '#3f4449'], [28, 14, 20, '#6b7177'], [0, -4, 18, '#7b8289']]) { el(g, 'rgba(0,0,0,.3)', x + a + 4, y + b + 5, r, r * .8); el(g, c, x + a, y + b, r, r * .8); }
    g.save(); g.translate(x, y); g.rotate(.5); bx(g, '#8a4a28', -46, -5, 92, 9, 2); g.restore();
    if (v) ring(x, y - 50, v, '#ffe04a');
  } else if (k === 'cell') {
    const f = g.createRadialGradient(x, y, 4, x, y, 60); f.addColorStop(0, '#48e5ff99'); f.addColorStop(1, '#48e5ff00'); g.fillStyle = f; g.fillRect(x - 60, y - 60, 120, 120);
    g.save(); g.translate(x - 19, y); drawGun(g, 'cell'); g.restore();
  } else if (k === 'lift' || k === 'ship') {
    const R = k === 'lift' ? 85 : 120;
    g.strokeStyle = k === 'lift' ? '#ffd23c' : '#5fd38a'; g.lineWidth = 5; g.globalAlpha = .55 + Math.sin(now / 300) * .25; g.setLineDash([18, 12]); g.beginPath(); g.arc(x, y, R, 0, TAU); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
    if (k === 'lift') { bx(g, '#2a3138', x - 46, y - 46, 92, 92, 6); bx(g, '#5b6875', x - 38, y - 38, 76, 76, 4); g.fillStyle = '#ffd23c'; g.beginPath(); for (const [a, b] of [[0, -24], [20, 0], [8, 0], [8, 22], [-8, 22], [-8, 0], [-20, 0]]) g.lineTo(x + a, y + b); g.fill(); }
    else if (v) {
      g.fillStyle = '#8d99a5'; g.beginPath(); for (const [a, b] of [[78, 0], [34, -24], [-10, -26], [-44, -74], [-60, -74], [-48, -22], [-66, 0], [-48, 22], [-60, 74], [-44, 74], [-10, 26], [34, 24]]) g.lineTo(x + a, y + b); g.fill();
      bx(g, '#5b6875', x - 44, y - 14, 84, 28, 10); el(g, '#48e5ff', x + 44, y, 15, 9); for (const q of [-12, 12]) el(g, '#ff9a3c', x - 62, y + q, 7 + Math.random() * 4, 6);
    }
    label(k === 'lift' ? 'Лифт' : v ? 'Корабль' : 'Площадка для корабля', x, y - R - 10);
  } else if (k === 'cart') {
    el(g, 'rgba(0,0,0,.35)', x + 6, y + 8, 56, 44);
    g.strokeStyle = '#48e5ff66'; g.lineWidth = 3; g.setLineDash([10, 10]); g.beginPath(); g.arc(x, y, 190, 0, TAU); g.stroke(); g.setLineDash([]);
    g.save(); g.translate(x, y); g.rotate(w);
    for (const q of [-36, 26]) bx(g, '#1b1d20', -48, q, 96, 10, 3); bx(g, '#d9a520', -52, -28, 104, 56, 6); bx(g, '#3a4149', -44, -22, 88, 44, 4); bx(g, '#1b1d20', 36, -18, 12, 36, 3);
    g.restore(); el(g, '#20272e', x, y, 20, 20); el(g, '#48e5ff', x, y, 13 + Math.sin(now / 250), 13 + Math.sin(now / 250)); el(g, '#fff', x, y, 5, 5);
    bx(g, '#0009', x - 45, y + 58, 90, 9, 0); bx(g, f < .35 ? '#e5533d' : '#5fd38a', x - 45, y + 58, 90 * f, 9, 0); label(`${Math.ceil(f * 100)}%`, x, y + 84, f < .35 ? '#ff8d80' : '#fff');
    if (f < .35 && Math.random() < .3) burst(x, y, 1, '#555', 70, 8);
  } else if (k === 'zone') {
    const c = w ? '#5fd38a' : '#ffd23c'; g.globalAlpha = .1; el(g, c, x, y, ZONE, ZONE); g.globalAlpha = 1;
    g.strokeStyle = '#0007'; g.lineWidth = 12; g.beginPath(); g.arc(x, y, ZONE, 0, TAU); g.stroke(); g.strokeStyle = c; g.lineWidth = 3; g.stroke();
    g.lineWidth = 9; g.beginPath(); g.arc(x, y, ZONE, -TAU / 4, -TAU / 4 + TAU * v); g.stroke(); label(`${Math.floor(v * 100)}%`, x, y, c);
  } else if (k === 'box') { // v идёт прокрутка, w сколько секунд отдыхает
    const up = v ? 10 + Math.sin(now / 60) * 3 : 0;
    if (!w) { const s = g.createRadialGradient(x, y, 6, x, y, 75); s.addColorStop(0, '#b06bffaa'); s.addColorStop(1, '#b06bff00'); g.fillStyle = s; g.fillRect(x - 75, y - 75, 150, 150); }
    bx(g, 'rgba(0,0,0,.35)', x - 28, y - 12, 66, 38, 4); bx(g, '#3a2414', x - 33, y - 18, 66, 38, 5); bx(g, w ? '#5d4a3a' : '#8a5428', x - 30, y - 15 - up, 60, 18, 4); bx(g, w ? '#4a3b2e' : '#6e4020', x - 30, y + 4, 60, 13, 3);
    for (const q of [-22, 16]) bx(g, '#d9a640', x + q, y - 16, 6, 34, 1);
    if (v) { const l = Object.keys(SHORT).filter(q => WEAPONS[q] && !WEAPONS[q].blade), q = l[(now / 90 | 0) % l.length]; g.save(); g.translate(x - 23, y - 56); drawGun(g, q); g.restore(); }
    else label(w ? `${w} с` : '?', x, y + 6, w ? '#aab6c2' : '#ffe04a');
  } else if (k === 'npc') {
    if (!w) { g.strokeStyle = '#ffd23c'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 26 + Math.sin(now / 200) * 4, 0, TAU); g.stroke(); }
    el(g, 'rgba(0,0,0,.3)', x + 3, y + 4, 13, 13); el(g, ['', '#e8c34a', '#4f8fd0', '#d06a8c'][f], x, y, 10, 14); el(g, '#e0b490', x, y, 7, 7); el(g, '#5a3a22', x - 2, y, 6, 6.5);
    label(w ? 'Выживший' : 'Выживший: F', x, y - 26, '#ffe9a8'); bx(g, '#0009', x - 18, y - 22, 36, 4, 0); bx(g, '#5fd38a', x - 18, y - 22, 36 * v, 4, 0);
  } else if (k === 'strike') {
    g.strokeStyle = '#ff5a3c'; g.lineWidth = 3; g.setLineDash([16, 10]); g.beginPath(); g.arc(x, y, STRIKE, 0, TAU); g.stroke(); g.setLineDash([]); g.fillStyle = `rgba(255,70,40,${.1 + Math.sin(now / 90) * .05})`; g.fill();
  }
}
// Свои видят сквозь дым, для чужих в PvP он непрозрачный
function drawSmoke([, x, y, left, team, r], now, mine) {
  const k = Math.min(1, left / 1.5, ((r === PUFF ? 6 : 9) - left) / .5 + .15), foe = hi.mode === 'pvp' && team !== mine;
  g.save(); g.globalAlpha = k * (foe ? 1 : .3); el(g, '#8d949b', x, y, r, r);
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4 + now / 6000 * (i % 2 ? 1 : -1), d = r * (.35 + .55 * (i * 37 % 16) / 16), R = (48 + i * 7 % 30) * r / SMOKE;
    g.globalAlpha = k * (foe ? .9 : .16); el(g, i % 3 ? '#b4bac0' : '#767d84', x + Math.cos(a) * d, y + Math.sin(a) * d, R, R);
  }
  g.globalAlpha = k * .8; g.strokeStyle = '#d3d8dc'; g.lineWidth = 3; g.beginPath();
  for (let i = 0; i <= 72; i++) { const a = i / 72 * TAU, d = r + Math.sin(a * 9 + now / 700) * 7; g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); }
  g.stroke(); g.restore();
}
function drawMiracle([, , X, Y, left], t) {
  const f = g.createRadialGradient(X, Y, 5, X, Y, 110); f.addColorStop(0, '#fff3b0dd'); f.addColorStop(.4, '#ffd23c66'); f.addColorStop(1, '#ffd23c00');
  if (left > 8 || t / 160 % 2 < 1) {
    g.fillStyle = f; g.fillRect(X - 110, Y - 110, 220, 220);
    g.save(); g.translate(X, Y); g.rotate(t / 900); g.fillStyle = '#ffd23c'; g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 11 : 25 + Math.sin(t / 200) * 2, a = i * TAU / 10; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.closePath(); g.fill(); g.stroke(); g.restore();
  }
  label(`${left} с`, X, Y - 38, left > 8 ? '#fff' : '#ff8d80');
}
function label(s, x, y, c = '#fff') { g.textAlign = 'center'; g.font = '600 14px "Segoe UI"'; g.lineWidth = 3; g.strokeStyle = '#000b'; g.strokeText(s, x, y); g.fillStyle = c; g.fillText(s, x, y); }
function ring(x, y, k, c) { g.lineWidth = 5; g.strokeStyle = '#000a'; g.beginPath(); g.arc(x, y, 13, 0, TAU); g.stroke(); g.strokeStyle = c; g.beginPath(); g.arc(x, y, 13, -TAU / 4, -TAU / 4 + TAU * k); g.stroke(); }
/* ---------- кадр ---------- */
const mixA = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
// Показываем чуть прошлое по часам сервера: запас растёт, когда кадры приходят неровно, и тогда никто не прыгает
const late = [], clock = { play: 0 };
function tick(dt) {
  const base = Math.min(...late), wait = late.map(v => v - base).sort((a, b) => a - b)[late.length * .92 | 0];
  const want = performance.now() - base - Math.min(400, Math.max(95, wait + 75)), err = want - clock.play - dt;
  clock.play += Math.abs(err) > 700 ? dt + err : Math.max(0, dt + err * Math.min(1, dt / 400));
}
function lerpAll(key) {
  const T = clock.play;
  let i = snaps.length - 1; while (i > 0 && snaps[i].tm > T) i--;
  if (i && i === snaps.length - 1) i--; // свежего кадра ещё нет: недолго продолжаем движение
  const A = snaps[i], B = snaps[i + 1] || A, k = B === A ? 0 : Math.max(0, Math.min(1 + 90 / (B.tm - A.tm), (T - A.tm) / (B.tm - A.tm)));
  return { A: A[key], B: B[key], k };
}
const walk = new Map();
function phase(id, x, y) { // фаза шага растёт с пройденным путём
  const w = walk.get(id) || { x, y, s: 0 }; w.s += Math.min(20, Math.hypot(x - w.x, y - w.y)) * .12; w.x = x; w.y = y; walk.set(id, w); return w.s;
}
/* ---------- 3D-кадр: камера за плечом, прицел по центру экрана ---------- */
let viewMode = +(localStorage.view || 0) % 3; // вид: 0 из-за плеча, 1 из глаз, 2 спереди
binds.Space ??= 'KeyV';
const heroes = new Map(), jump = () => { if (pos && !pos.air && me && !me.tur && !snaps.at(-1)?.P.get(my)?.[5]) { pos.vh = HOP; pos.air = true; } };
// Высота лифта между снимками сервера
const elev = { z: 0 }, liftZ = () => elev.z;
const rise = dt => {
  const wl = walls(), lz = liftZ(), on = wl.siege, g = groundAt(wl, pos.x, pos.y, pos.h ||= 0, lz), was = pos.vh || 0; pos.vh = was - FALL * dt; pos.h += pos.vh * dt; pos.bump = (pos.bump || 0) * Math.exp(-dt * 13);
  const ride = on && !pos.air && Math.abs(g - pos.h) < 14 && flat(pos.x) > LIFT.x && flat(pos.x) < LIFT.x + LIFT.w && pos.y > LIFT.y && pos.y < LIFT.y + LIFT.h;
  if (wl.wood && !pos.air && was <= 0 && pos.h > g && pos.h - g < 13) pos.h = g; if (pos.h <= g || ride) { if (g - pos.h > 6) pos.bump += g - pos.h; if (was < -330) { shake = Math.max(shake, Math.min(12, -was / 45)); snd(pos.x, pos.y, .22, .22, 500); heroes.get(my) && (heroes.get(my).land = 1.4); } pos.h = g; pos.vh = 0; pos.air = false; } else pos.air = pos.h > g + 4 || pos.vh > 0;
  if (floorOf(pos, wl)) pos.lastX = pos.x;
};
// Скольжение: на бегу нажать Shift. Бесплатно, но с паузой; под низкими щелями боец сам остаётся пригнувшимся
const inGap = () => { const wl = walls(); return !!wl.siege && wl.some(b => b.vent && pos.x > b.x - 12 && pos.x < b.x + b.w + 12 && pos.y > b.y - 12 && pos.y < b.y + b.h + 12); };
function slide() { const i = inp(), now = performance.now(); if (!pos || pos.air || !(i.mx || i.my) || now < (pos.slideAt || 0) || snaps.at(-1)?.P.get(my)?.[17]) return false; pos.slide = SLIDE; pos.slideAt = now + (SLIDE + SLIDE_CD) * 1000; const l = Math.hypot(i.mx, i.my); pos.sx = i.mx / l; pos.sy = i.my / l; tap.sl = 1; snd(pos.x, pos.y, .16, .5, 2600); return true; }
addEventListener('keydown', e => { if (!hi || picking || asking) return; if (e.code === 'F5') { e.preventDefault(); turnView(); } if (e.code === 'Space' && !actOf('Space')) { e.preventDefault(); jump(); }
  if (e.code === 'ShiftLeft' && !e.repeat) { if (dash || pos?.slide > 0) slide(); squat = true; } if (e.code === 'ControlLeft' && !e.repeat) dash = !dash; });
// Присед: держать Shift. Бег: нажать Ctrl, действует, пока боец идёт и не выдохся. Держать Ctrl вместе с W нельзя: браузер закроет вкладку
let squat = false, dash = false; const turnView = () => { viewMode = (viewMode + 1) % 3; localStorage.view = viewMode; say(['Вид из-за плеча', 'Вид из глаз', 'Вид спереди'][viewMode]); };
addEventListener('keyup', e => { if (e.code === 'ShiftLeft') squat = false; }); addEventListener('blur', () => { squat = dash = false; });
addEventListener('beforeunload', e => { if (hi && snaps.at(-1)?.st[0] === 'play' && !touch) e.preventDefault(); });
const dbg = window.__game = { foes: [], V3, ev: e => onEvent(e), get pos() { return pos; }, get ms() { return slow; }, get sharp() { return sharp; }, heroes, get me() { return me; }, kick: () => frame(performance.now()), set view(v) { viewMode = v; }, mouse }; // для проверок: враги только на экране, на бой не влияют
let low3 = false; let aimPt = { x: 0, y: 0, z: 0, hit: false }, foes3 = [], fireHeld = false, kicks = new Map(), faceAt = -1e9, alarmAt = -1e9;
const reach = () => { const c = roster.get(my)?.cls; return (keys.has('KeyQ') && (c === 'titan' || c === 'jester')) || (keys.has('KeyG') && c === 'spartan' && !nk) ? 800 : 560; };
const spotAt = () => { const t = V3.target(walls(), [], pos, reach()), d = Math.hypot(t.x - pos.x, t.y - pos.y), k = Math.min(1, reach() / (d || 1)); return { x: pos.x + (t.x - pos.x) * k, y: pos.y + (t.y - pos.y) * k }; };
const tilt = () => pos ? Math.max(-1.45, Math.min(1.4, Math.atan2((aimPt.z ?? EYE_H) - (pos.h || 0) - EYE_H, Math.max(24, Math.hypot(aimPt.x - pos.x, aimPt.y - pos.y))))) : 0;
const aim = () => pos ? Math.atan2(aimPt.y - pos.y, aimPt.x - pos.x) : 0;
const SM = { ak: '#ffe9a8', blaster: '#48e5ff', rail: '#b79bff', grom: '#ff9a3c', launcher: '#9ad06a', nova: '#5dffa0', acid: '#c8ff3a', arcane: '#b45cff', fire: '#ff8a2a', pike: '#e6edf3', salute: '#ffd23c' }, FW = ['#ff5a4a', '#ffd23c', '#5dffd0', '#c79bff'];
function tag(x, y, h, s, c, w, H2, k = -1, k2 = 0) { const p = V3.project(x, h, y, w, H2); if (!p.on) return; label(s, p.x, p.y, c); if (k >= 0) { bx(g, '#000a', p.x - 24, p.y + 6, 48, 5, 0); bx(g, k < .35 ? '#e5533d' : '#5fd38a', p.x - 24, p.y + 6, 48 * k, 5, 0); if (k2) bx(g, '#9fc3ea', p.x - 24, p.y + 12, 48 * k2, 3, 0); } }
function mark(x, y, c, s, w, H2, h = 2.6) { // метка цели: над целью, а если она за кадром, стрелка у края
  const p = V3.project(x, h, y, w, H2), m = Math.round(Math.hypot(flat(x) - flat(pos.x), y - pos.y) / 40); if (p.on) { g.fillStyle = c; g.beginPath(); g.moveTo(p.x, p.y + 12); g.lineTo(p.x - 7, p.y); g.lineTo(p.x + 7, p.y); g.fill(); label(`${s} ${m} м`, p.x, p.y - 8, c); return; }
  const a = Math.atan2(y - pos.y, flat(x) - flat(pos.x)) - V3.look.yaw, X = w / 2 + Math.sin(a) * w * .40, Y = H2 / 2 - Math.cos(a) * H2 * .30; g.save(); g.translate(X, Y); g.rotate(a - Math.PI / 2); g.fillStyle = c; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.moveTo(15, 0); g.lineTo(-8, -9); g.lineTo(-3, 0); g.lineTo(-8, 9); g.closePath(); g.stroke(); g.fill(); g.restore(); label(`${s} ${m} м`, X, Y - 16, c);
}
// Магия и крылья: кристалл посоха, книга Призывателя, раскалённый меч, крылья дракона
const spread9 = new Map(); function court9(t, x, y, a, fl, h, s, now, id) {
  const c = Math.cos(a), n = Math.sin(a), at = (f, r) => [x + (c * f - n * r) * 40, y + (n * f + c * r) * 40]; if (Math.hypot(x - pos.x, y - pos.y) > 1700) return;
  if (t === 'kmage') { const [X, Y] = at(.43, .255), hot = fl & 32, col = hot ? '#b44cff' : '#3a8bff'; V3.spark(X, 1.90 + h, Y, 0, 0, 0, .09, hot ? .62 : .32, col, V3.K.glow); if (Math.random() < (hot ? .7 : .12)) V3.spark(X, 1.9 + h, Y, between(-14, 14), between(.1, .6), between(-14, 14), .6, .09, col, V3.K.star); }
  if (t === 'summoner') { if (fl & 32) { V3.runes(x, y, h, 2.1, '#5dff4a', .9); const [X, Y] = at(.75, .1); V3.item('book', X, 1.55 + h + Math.sin(now / 300) * .05, Y, a, 1.25, .5); V3.spark(X, 1.75 + h, Y, 0, 0, 0, .1, .8, '#8dff5a', V3.K.glow); if (Math.random() < .8) V3.spark(X + between(-10, 10), 1.6 + h, Y + between(-10, 10), between(-16, 16), between(.5, 1.6), between(-16, 16), .9, .13, Math.random() < .5 ? '#8dff5a' : '#b45cff', V3.K.star); } }
  if (t === 'crimson') { V3.runes(x, y, Math.max(0, h - .6), 1.5, '#ff3a22', .35); const [X, Y] = at(.9, .32); if (Math.random() < .5) V3.spark(X + between(-10, 10), 1.9 + h + between(-.5, .7), Y + between(-10, 10), between(-20, 20), between(.3, 1.2), between(-20, 20), .7, .13, '#ff5a28', V3.K.ember); if (Math.random() < .25) V3.spark(x + between(-14, 14), h + .1, y + between(-14, 14), 0, -.1, 0, .9, .55, '#5a0c10', V3.K.smoke); }
  if (t === 'dragon') { const w = (spread9.get(id) || 0) + ((fl & 64 ? 1 : 0) - (spread9.get(id) || 0)) * .06; spread9.set(id, w); V3.wings(x, y, h, a, w, now); }
  if (fl & 128 && Math.random() < .3) V3.spark(x + between(-14, 14), h + between(.2, 1.7), y + between(-14, 14), 0, .9, 0, .5, .13, '#ff4a5a', V3.K.ember);
}
const THING = { tur: ['#4b5662', 1, .9, 1], gen: ['#d9a520', 1.3, 1.7, 1], core: ['#48e5ff', 1.6, 2.2, 1.6], cart: ['#d9a520', 2.6, 1.2, 1.4], box: ['#8a5428', 1.6, .9, .9], lever: ['#ffe04a', .4, 1.3, .4], block: ['#6b5a48', 2, 1.4, 2], cell: ['#48e5ff', .6, .7, .5], ship: ['#5fd38a', 6, 2.4, 3], lift: ['#ffd23c', 3, .15, 3], brace: ['#ffc61a', .95, .95, .95] };
function fire(x, y, h, ux, uy, n = 3, spread = 60, sp = 420) { for (let i = 0; i < n; i++) V3.spark(x + (Math.random() - .5) * 14, h + (Math.random() - .5) * .3, y + (Math.random() - .5) * 14, ux * sp * (.6 + Math.random() * .6) + (Math.random() - .5) * spread, Math.random() * 1.2 - .5, uy * sp * (.6 + Math.random() * .6) + (Math.random() - .5) * spread, .5 + Math.random() * .7, .5 + Math.random() * .6, '#ffd080', 2); }
// Оружие лежит на боку: на земле или на своём ящике
const IN_HAND = new Set(['ak', 'blaster', 'carbine', 'grom', 'lmg', 'rotor', 'salute', 'shield', 'spear', 'toy']), lying = (v, x, h, y, a = (x * 3 + y) % 6.28) => V3.item((IN_HAND.has(v) ? 'w_' : '') + v, x, h, y, a, 1.2, Math.PI / 2);
function frame(now) {
  requestAnimationFrame(frame);
  const raw = now - lastT, dt = Math.min(.1, raw / 1000); lastT = now;
  if (!hi || !snaps.length || !me) { if (cv.width) g.clearRect(0, 0, cv.width, cv.height); return; }
  now = performance.now(); tick(raw);
  if (raw < 200 && document.hasFocus()) { slow = raw > 27 ? slow + raw : Math.max(-6000, slow - raw * .5); if (slow > 1500 && sharp > .55) { sharp = Math.max(.55, sharp - .12); slow = 0; } }
  const last = snaps.at(-1), mine = last.P.get(my); if (!mine || !roster.has(my)) return;
  const cls = roster.get(my).cls, w = innerWidth, h = innerHeight, D = Math.min(1.5, devicePixelRatio), night = !!last.st[6];
  const ox = pos.x, oy = pos.y; if (!mine[5] && !last.st[9]) { const i = inp(), wl = walls(); low3 = squat || pos.slide > 0 || inGap(); if (mine[14] & 256) { i.mx = i.my = 0; } if (pos.slide > 0) { pos.slide -= dt; movePlayer(pos, pos.sx, pos.sy, cls, (me.b || 1) * slideMul(pos.slide), wl, dt, true); if (Math.random() < .5) V3.spark(pos.x, .06, pos.y, between(-20, 20), .3, between(-20, 20), .5, .22, '#8f8474', V3.K.smoke); } else movePlayer(pos, i.mx, i.my, cls, me.v, wl, dt, low3); rise(dt); if (dash && (!i.mx && !i.my || squat && !(pos.slide > 0) || me.tired)) { if (me.tired) say('Боец выдохся'); dash = false; } } else pos.h = mine[19] || 0;
  pos.vx = (pos.vx || 0) * .7 + (pos.x - ox) / Math.max(dt, .004) * .3; pos.vy = (pos.vy || 0) * .7 + (pos.y - oy) / Math.max(dt, .004) * .3;
  if (last.st[10]) { const [z, to] = last.st[10]; elev.z += Math.max(-LIFT.speed * dt * 1.6, Math.min(LIFT.speed * dt * 1.6, (z === to ? z : z + Math.sign(to - z) * LIFT.speed * .09) - elev.z)); if (Math.abs(z - elev.z) > 60) elev.z = z; }
  if (cv.width !== (w * D | 0) || cv.height !== (h * D | 0)) { cv.width = w * D | 0; cv.height = h * D | 0; }
  g.setTransform(D, 0, 0, D, 0, 0); g.clearRect(0, 0, w, h); shake *= .88;
  const wl = walls(), gun = me.sel < 2 || me.sel === 6; V3.camera(pos, wl, dt, shake, mine[5], viewMode, ((pos.h || 0) - (pos.bump || 0)) / 40 - (pos.sq = (pos.sq || 0) + ((mine[14] & 256 ? 1.1 : pos.slide > 0 ? .72 : low3 && !mine[5] ? .44 : 0) - (pos.sq || 0)) * Math.min(1, dt * 11)), !!(mine[14] & 64));
  const E = lerpAll('E'), F = []; for (const [id, b] of E.B) { const a = E.A.get(id) || b, d = (flr(b[2]) - flr(a[2])) * LX, ax = a[2] + d, ah = (a[7] || 0) - (d ? Math.sign(d) * FH : 0); F.push([ax + (b[2] - ax) * E.k, a[3] + (b[3] - a[3]) * E.k, mixA(a[4], b[4], Math.min(1, E.k)), b[1], id, b[5], b[6], ah + ((b[7] || 0) - ah) * E.k]); } F.push(...dbg.foes); foes3 = F;
  aimPt = viewMode === 2 ? { x: pos.x + Math.cos(V3.look.yaw) * 900, y: pos.y + Math.sin(V3.look.yaw) * 900, z: (pos.h || 0) + EYE_H + Math.tan(V3.look.pitch) * 900, hit: false } : V3.target(wl, F, pos); if (touch) { const item = me.sel > 1 && me.sel < 6; mouse.l = !item && (fireHeld || (aimPt.hit && last.st[0] === 'play')) || held.has('mate'); if (mouse.l) tap.l = true; }
  V3.begin(hi.map, wl, hi.map === 'siege' ? 'siege' : hi.map + last.st[8]); if (hi.map === 'siege') V3.siegeFrame(String(last.st[8]), elev.z, dt, night);
  for (const [, k, x, y, v] of last.c) { const q = Math.sin(now / 400 + x) * .06; k === 'miracle' ? V3.item('miracle', x, 1.05 + q, y, now / 600) || V3.solid('orb', x, 1 + q, y, .35, .35, .35, '#ffd23c', 2.5, now / 600, true) : k === 'drop' ? (V3.circle(x, y, 24, WEAPONS[v]?.special ? '#d77bff' : '#ffd9a8', .16), lying(v, x, .07, y)) || V3.solid('crate', x, .5 + q, y, .8, .14, .22, '#5d666f', .3, now / 700) : V3.item('c_' + k, x, 0, y, (x * 7 + y) % 6.28) || V3.solid('crate', x, .32, y, .78, .56, .56, V3.CRATE[k] || '#777', .22, x); if (Math.hypot(x - pos.x, y - pos.y) < 170) tag(x, y, 1.25, SHORT[v] || CN[k] || '', '#ffe9a8', w, h); }
  for (const [, k, x, y, v] of last.c) if ((k === 'gun' || k === 'special') && v) lying(v, x, k === 'gun' ? .50 : .62, y, (x * 7 + y) % 6.28);
  for (const o of last.o) { const [k, x, y, v, q, f] = o; if (k === 'zone') { V3.circle(x, y, ZONE, q ? '#5fd38a' : '#ffd23c', .10); tag(x, y, 1.6, `${Math.floor(v * 100)}%`, '#ffd23c', w, h); } else if (k === 'strike') V3.circle(x, y, STRIKE, '#ff5a3c', .14 + Math.sin(now / 90) * .05); else if (k === 'smoke') { const R9 = f || PUFF, own = hi.mode !== 'pvp' || q === roster.get(my).team, inside = own && flr(x) === flr(pos.x) && Math.hypot(x - pos.x, y - pos.y) < R9 + 14; /* снаружи тёмная стена дыма, внутри свои видят ясно */ if (inside) { if (Math.random() < .10) { const a = Math.random() * TAU; V3.spark(x + Math.cos(a) * R9, .2, y + Math.sin(a) * R9, 0, .1, 0, 1.6, .5, '#4a4e52', V3.K.smoke); } g.strokeStyle = '#9fb0b855'; } else for (let i = 0; i < 3; i++) { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * R9; V3.spark(x + Math.cos(a) * r, .2 + Math.random() * 2, y + Math.sin(a) * r, between(-12, 12), .08, between(-12, 12), 2.4, 1.9, Math.random() < .5 ? '#2a2d30' : '#3a3e42', V3.K.smoke); } } else if (k === 'npc') { V3.hero('shooter', x, y, 0, now / 300, 0, 0, 0, true); tag(x, y, 2.2, q ? 'Выживший' : 'Выживший: F', '#ffe9a8', w, h, v); }
    else if (k === 'gate') V3.gate(x, y, v, q);
    else if (k === 'piano') V3.piano(x, y, 0, 2.5, v < .7 ? Math.sin(now / 24) * .05 : 0, v);
    else if (k === 'drone') { V3.drone(x, y, v / 40, q, now); if (Math.random() < .12) snd(x, y, .035, .12, 2600, 190, 'sawtooth'); }
    else if (THING[k]) { const [c, a, b, d] = THING[k], on = k === 'gen' ? v >= 1 : true; V3.item(k, x, 0, y, k === 'cart' ? q : 0, 1) || V3.solid(k, x, b / 2, y, a, b, d, c, on && (k === 'core' || k === 'gen' || k === 'cell' || k === 'lever') ? .9 : .06, k === 'cart' ? q : 0); if (k === 'tur') { const t = last.p.find(p => p[6] === 'turret' && Math.hypot(p[1] - x, p[2] - y) < 12), a2 = t ? (t[0] === my ? aim() : t[3]) : 0; V3.item('turbar', x, 1.15, y, a2) || V3.solid('barrel', x + Math.cos(a2) * 26, 1.15, y + Math.sin(a2) * 26, 1.5, .16, .3, '#23282e', 0, a2); } if (k === 'cart') tag(x, y, 1.9, `Платформа ${Math.ceil(f * 100)}%`, '#48e5ff', w, h, f); } }
  for (const [x, y, a, t, id, hp, fl, eh = 0] of F) { const s = phase('e' + id, x, y), pr = kicks.get(id) || { s: 0, run: 0 }, mv = Math.min(1, Math.abs(s - pr.s) / Math.max(.004, dt) / 5); pr.run += (mv - pr.run) * Math.min(1, dt * 8); pr.s = s; kicks.set(id, pr);
    V3.foe(t, x, y, a, s * (ENEMIES[t].big ? .55 : .9) + id, pr.run, Math.hypot(x - pos.x, y - pos.y) < ENEMIES[t].r + 40 ? Math.max(0, Math.sin(now / 110 + id)) : 0, fl & 4, eh / 40, fl & 8, id, { strike: fl & 256 ? fl >> 9 & 3 : -1, roar: fl & 2048, climb: fl & 24, hp }); if (/^k|^cri|^sum|^dragon/.test(t)) court9(t, x, y, a, fl, eh / 40, s, now, id); if (t === 'feeler') V3.feelers(x, y, 1.75, a, now, ENEMIES.feeler.reach); growl(t, id, x, y, now); if (fl & 1) fire(x, y, 1, 0, -.1, 1, 30, 40);
    const c = ENEMIES[t]; if (c.name) tag(x, y, V3.heightOf(t) + .3 + eh / 40, '', '#ff8d80', w, h, hp); else if (hp < 1) tag(x, y, V3.heightOf(t) + eh / 40, '', '#fff', w, h, hp);
    if (night && Math.random() < .25 && Math.hypot(x - pos.x, y - pos.y) < 620) V3.spark(x + Math.cos(a) * 10, V3.heightOf(t) * .8, y + Math.sin(a) * 10, 0, 0, 0, .12, .16, '#ff5a3c'); }
  if (kicks.size > 400) kicks.clear();
  const P = lerpAll('P'), people = [];
  for (const [id, b] of P.B) { const info = roster.get(id); if (!info) continue; const a = P.A.get(id) || b, self = id === my, d9 = (flr(b[1]) - flr(a[1])) * LX, k = Math.hypot(b[1] - a[1] - d9, b[2] - a[2]) > 150 ? 1 : P.k, p = { id, x: self ? pos.x : a[1] + d9 + (b[1] - a[1] - d9) * k, y: self ? pos.y : a[2] + (b[2] - a[2]) * k, ang: self && !b[5] ? aim() : mixA(a[3], b[3], Math.min(1, k)), st: b[5], team: info.team }; people.push(p); if (b[5] === 2 && hi.mode === 'pvp') continue;
    const s = phase(id, p.x, p.y), r = kicks.get('p' + id) || { s, run: 0, kick: 0 }, mv = Math.min(1, Math.abs(s - r.s) / Math.max(.004, dt) / 12); r.run += (mv - r.run) * Math.min(1, dt * 10); r.s = s; r.kick *= Math.exp(-dt * 16); if (b[7]) r.kick = 2.2; kicks.set('p' + id, r);
    let H3 = heroes.get(id); if (!H3 || H3.cls !== info.cls) { if (H3) H3.root.visible = false; heroes.set(id, H3 = new Hero(V3.scene, info.cls)); } const far = Math.hypot(flat(p.x) - flat(pos.x), p.y - pos.y) > 1700;
    if (!self) { H3.vx = (H3.vx || 0) * .8 + (p.x - (H3.lx ?? p.x)) / Math.max(dt, .004) * .2; H3.vy = (H3.vy || 0) * .8 + (p.y - (H3.ly ?? p.y)) / Math.max(dt, .004) * .2; H3.lx = p.x; H3.ly = p.y; }
    const a19 = (a[19] || 0) - (d9 ? Math.sign(d9) * FH : 0), kd = !!(b[14] & 256), hh = self ? (pos.h || 0) - (viewMode === 1 ? 0 : (pos.bump || 0)) : a19 + ((b[19] || 0) - a19) * k, gun3 = self && dbg.gun || (b[17] ? 'cell' : b[6]); /* dbg.gun: примерить любое оружие, только на экране */ H3.lastGun = gun3;
    if (!far) { const eyes = self && viewMode === 1 && !b[5], face = eyes ? V3.look.yaw : p.ang; if (b[17] === 2) V3.item('brace', p.x + Math.cos(p.ang) * 34, .55 + hh / 40, p.y + Math.sin(p.ang) * 34, p.ang) || V3.solid('brace', p.x + Math.cos(p.ang) * 34, .85 + hh / 40, p.y + Math.sin(p.ang) * 34, .9, .9, .9, '#ffc61a', .25, p.ang); V3.shade(p.x, p.y, 26, hh / 40); H3.root.scale.setScalar(H3.grow = (H3.grow || 1) + ((info.cls === 'spartan' && b[15] ? 1.3 : 1) - (H3.grow || 1)) * Math.min(1, dt * 5)); if (info.cls === 'spartan' && b[15] && Math.random() < .5) V3.spark(p.x + between(-16, 16), between(.2, 2), p.y + between(-16, 16), 0, .9, 0, .6, .16, '#ffb347', V3.K.ember); H3.gotUp = kd ? now + 650 : H3.gotUp || 0; H3.update({ x: flat(p.x), y: p.y, h: hh + flr(p.x) * FH, ang: face, pitch: eyes ? V3.look.pitch : self ? tilt() : b[20] || 0, vx: self ? pos.vx : H3.vx, vy: self ? pos.vy : H3.vy, gun: gun3, reload: b[12], fire: H3.shot, down: b[5] > 0 || kd, guard: !!(b[14] & 16), air: self ? !!pos.air : hh > 3 && ![0, 36, 45, 90, 135, 175].includes(Math.round(hh)) && b[19] !== a[19], use: b[13] > 0, sit: kd, crouch: b[13] > 0 && b[6] === 'med' || now < H3.gotUp || (self ? low3 : !!(b[14] & 32)), slide: self ? pos.slide > 0 : !!(b[14] & 128), sprint: !!(b[14] & 64), fix: b[16] > 0, fp: eyes && !kd ? { eye: V3.eyeIn(p.x, hh, p.y, face) } : null }, dt); } else H3.root.visible = false; H3.shot = false; H3.seen = now;
    if (b[14] & 64 && !b[5] && hh < 3 && Math.random() < .22) V3.spark(p.x, .07, p.y, between(-20, 20), .25, between(-20, 20), .7, .2, '#8f8474', V3.K.smoke);
    if (b[15]) { if (info.cls === 'phantom') { V3.circle(p.x, p.y, DOME, '#48e5ff', .12); const d = V3.dome(p.x, p.y); d.material.opacity = .13 + Math.sin(now / 200) * .03; } if (info.cls === 'shooter') V3.circle(p.x, p.y, AURA * (now / 1500 % 1), '#5fd38a', .1); if (info.cls === 'gunner') V3.circle(p.x, p.y, 34, '#ff9a2a', .3); }
    if (!self) tag(p.x, p.y, 2.25, info.name + (b[5] === 1 ? ` РАНЕН ${b[9]} с` : b[5] === 2 ? ' ПОГИБ' : ''), b[5] ? '#ff8d80' : hi.mode === 'pvp' ? TEAM[info.team] : '#fff', w, h, b[4] / CLASSES[info.cls].hp, b[18] / 100); if (b[14] & 1) fire(p.x, p.y, 1, 0, -.1, 1, 30, 40);
    const was = reloads.get(id) || { v: 0 }; if (was.v > .85 && !b[12]) { play('bolt', p.x, p.y); play('bolt', p.x, p.y, .11); } was.v = b[12]; reloads.set(id, was); }
  for (const [id, H3] of heroes) if (H3.seen !== now) H3.root.visible = false;
  for (const [id, b] of bullets) { b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.age += dt; if (hi.map === 'siege') { if (b.z < 0 && b.x >= LX && holeAt(b.x - LX, b.y)) { b.x -= LX; b.z += FH; } else if (b.z > FH && b.x < LX && holeAt(b.x, b.y)) { b.x += LX; b.z -= FH; } } if (b.age > b.life + .15) { bullets.delete(id); continue; }
    const q = Math.hypot(b.vx, b.vy) || 1, ux = b.vx / q, uy = b.vy / q, wp = WEAPONS[b.kind], of = Math.max(0, 1 - b.age * 7), hh = Math.max(.05, b.z / 40 + (b.o ? b.o[2] * of : 0)), BX = b.x + (b.o ? b.o[0] * of : 0), BY = b.y + (b.o ? b.o[1] * of : 0);
    if (b.kind === 'fire') { fire(b.x, b.y, hh, ux, uy, 1, 90, 260); continue; } if (b.kind === 'arcane') { V3.spark(b.x, hh, b.y, 0, 0, 0, .09, .55, '#b45cff', V3.K.glow); V3.spark(b.x, hh, b.y, 0, 0, 0, .08, .22, '#f0dcff', V3.K.ball); if (Math.random() < .7) V3.spark(b.x, hh, b.y, between(-30, 30), between(-.3, .5), between(-30, 30), .5, .14, '#8a3cff', V3.K.star); continue; } if (b.kind === 'acid') { V3.spark(b.x, hh, b.y, 0, 0, 0, .09, .42, '#b8ff30', V3.K.acid); if (Math.random() < .6) V3.spark(b.x, hh, b.y, b.vx * .2 + between(-20, 20), 0, b.vy * .2 + between(-20, 20), .45, .13, '#a6e22e', V3.K.acid); continue; }
    if (b.kind === 'salute') { const s = Math.sin(b.age * 13) * 16 * Math.min(1, b.age * 4), c = FW[b.j % 4], X = BX - uy * s, Y = BY + ux * s, z = Math.max(.1, hh); V3.fly('rocketfw', X, z, Y, b.vx - uy * Math.cos(b.age * 13) * 200, b.vz / 40, b.vy + ux * Math.cos(b.age * 13) * 200, 1.1, b.age * 9); V3.spark(X - ux * 14, z, Y - uy * 14, -ux * 120 + between(-40, 40), between(-.6, .6), -uy * 120 + between(-40, 40), .2, .22, Math.random() < .3 ? '#c99a50' : c, V3.K.streak); if (Math.random() < .5) V3.spark(X - ux * 14, z, Y - uy * 14, 0, 0, 0, .5, .16, c, V3.K.star); if (Math.random() < .35) V3.spark(X - ux * 16, z, Y - uy * 16, 0, 0, 0, .7, .16, '#86807a', V3.K.smoke); continue; }
    if (wp?.pierce && b.kind !== 'rail') { if (wp.cold) { V3.spark(BX, hh, BY, ux * 120 + between(-40, 40), between(-.2, .5), uy * 120 + between(-40, 40), .4, .14 + b.age * .25, '#bfeaff', V3.K.ice); if (Math.random() < .4) V3.spark(BX, hh, BY, ux * 80, .1, uy * 80, .4, .3 + b.age * .6, '#a9cfe2', V3.K.smoke); } else fire(BX, BY, hh, ux, uy, 1, 60, 160); continue; }
    if (b.kind === 'pike') { V3.fly('w_spear', b.x, hh, b.y, b.vx, b.vz / 40, b.vy, .95, b.age * 5); V3.tracer3(b.x - ux * 34, hh, b.y - uy * 34, b.vx, b.vz, b.vy, 1.6, .016, '#ffe2b0'); continue; }
    if (b.kind === 'launcher' || b.kind === 'grom') { V3.fly(b.kind === 'grom' ? 'slug' : 'grenade', BX, hh, BY, b.vx, b.vz / 40, b.vy, 1.5, b.age * 14); if (Math.random() < .8) V3.spark(BX - ux * 6, hh, BY - uy * 6, between(-8, 8), .05, between(-8, 8), between(.4, .8), .11, '#8d8780', V3.K.smoke); V3.spark(BX - ux * 5, hh, BY - uy * 5, 0, 0, 0, .06, b.kind === 'grom' ? .5 : .24, '#ff9a3c', V3.K.glow); if (b.kind === 'launcher') continue; }
    if (b.kind === 'nova') { V3.spark(BX, hh, BY, 0, 0, 0, .07, .52, '#2dff9a', V3.K.ball); V3.spark(BX, hh, BY, between(-30, 30), between(-.5, .5), between(-30, 30), .3, .07, '#8dffc4', V3.K.ember); }
    if (b.kind === 'rail') V3.spark(BX, hh, BY, between(-20, 20), between(-.4, .4), between(-20, 20), .5, .09, '#b79bff', V3.K.ember);
    V3.tracer3(BX, hh, BY, b.vx, b.vz, b.vy, Math.min(b.kind === 'rail' ? 320 : wp?.splash ? 22 : 80, b.age * q) / 40, b.kind === 'rail' ? .09 : wp?.splash ? .12 : .026, SM[b.kind] || SM.ak); }
  nades = nades.filter(n => { if ((n.age += dt) < n.T) return true; if (n.volley) { snd(n.x, n.y, .22, .16, 1500, 140); const vx = (n.x - n.x0) / n.T, vy = (n.y - n.y0) / n.T; for (const [q, z] of n.volley) { stuck.push({ x: n.x + q, y: n.y + z, vx, vy, vh: -6 * Math.PI / n.T, till: now + 4500 + Math.random() * 1500 }); V3.spark(n.x + q, .08, n.y + z, 0, .3, 0, .6, .22, '#8a7d6d', V3.K.smoke); } } if (n.zone && n.hot) for (let i = 0; i < 26; i++) { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * n.zone; fire(n.x + Math.cos(a) * r, n.y + Math.sin(a) * r, .3, 0, 0, 1, 80, 0); } return false; });
  stuck = stuck.filter(q => q.till > now); for (const q of stuck) V3.fly('arrow', q.x, .22, q.y, q.vx, q.vh, q.vy, 1.25);
  for (const n of nades) { const k = n.age / n.T, x = n.x0 + (n.x - n.x0) * k, y = n.y0 + (n.y - n.y0) * k; if (n.zone) { V3.circle(n.x, n.y, n.zone, '#ff4a2a', .10 + .12 * k); V3.circle(n.x, n.y, n.zone * k, '#ff8a2a'); continue; }
    if (n.volley) { V3.circle(n.x, n.y, RAIN, '#ff6b3c', .1); for (const [q, z] of n.volley) { const X = n.x0 + (n.x + q - n.x0) * k, Y = n.y0 + (n.y + z - n.y0) * k; V3.fly('arrow', X, 1.5 * (1 - k) + Math.sin(k * Math.PI) * 6, Y, (n.x - n.x0) / n.T, Math.cos(k * Math.PI) * 6 * Math.PI / n.T, (n.y - n.y0) / n.T, 1.25); } continue; }
    if (n.tink && n.age > n.tink) { snd(x, y, .10, .07, 7000, 3100 + Math.random() * 500, 'triangle'); n.tink += .17; }
    if (n.piano) { const z = (1 - k) ** 2 * (hi.map === 'siege' ? 4.2 : 12); V3.piano(n.x, n.y, z, .5 + k * 2, 0); V3.circle(n.x, n.y, 95, '#ff5a3c', .16 + .14 * k); if (Math.random() < .5) V3.spark(n.x + between(-40, 40), z + 1.5, n.y + between(-40, 40), 0, 1, 0, .4, .3, '#ffe6a0', V3.K.star); continue; }
    if (n.rocket) { const z = 14 * (1 - k), vx = (n.x - n.x0) / n.T, vy = (n.y - n.y0) / n.T, l = Math.hypot(vx / 40, 14 / n.T, vy / 40), bx = x - vx / l * .9, by = y - vy / l * .9, bz = z + 14 / n.T / l * .9; V3.fly('missile', x, z, y, vx, -14 / n.T, vy, 1.5, now / 200); fire(bx, by, bz, 0, 0, 2, 20, 0); V3.spark(bx, bz, by, between(-14, 14), 0, between(-14, 14), 1.3, .45, '#8f8a84', V3.K.smoke); continue; }
    if (Math.random() < .6) V3.spark(x, .2 + (Math.sin(k * Math.PI) * 2 + (n.dz || 0) * k), y, between(-6, 6), .1, between(-6, 6), .6, n.smoke ? .16 : .07, n.smoke ? '#c4cace' : '#8d8780', V3.K.smoke); if (!n.smoke) V3.spark(x, .28 + (Math.sin(k * Math.PI) * 2 + (n.dz || 0) * k), y, between(-60, 60), between(0, 1), between(-60, 60), .14, .16, '#ffb35a', V3.K.streak); V3.item(n.smoke ? 'smoke' : 'nade', x, .2 + (Math.sin(k * Math.PI) * 2 + (n.dz || 0) * k), y, now / 90, 1.6, now / 120) || V3.solid('nade', x, .2 + (Math.sin(k * Math.PI) * 2 + (n.dz || 0) * k), y, .1, .1, .1, n.smoke ? '#aeb6bd' : '#46603a', .2, 0, true); }
  if (phys) { const key = hi.map + (hi.map === 'siege' ? '' : last.st[8]); if (key !== physKey) { physKey = key; phys.world(...V3.solidWorld(hi.map, hi.map === 'siege' ? SIEGE.walls : wl)); } phys.step(dt, BODY_LIFE); V3.corpses(BODY_LIFE); for (const q of phys.bits) { const [X9, Y9, Z9] = q.pos[0]; V3.chunkQ(q.name, q.kind, [X9, Y9 - Math.max(0, q.t - 8.5) * .3, Z9], q.rot[0], q.s, q.tint, q.kind === 1 ? Math.min(1, q.t * 2.5) : 0, q.lift); if (q.drip && q.still < 1 && Math.random() < .3) V3.spark(q.pos[0][0] * 40 + (q.pos[0][1] > 5.1 && pos.x >= LX ? LX : 0), q.pos[0][1] % 5, q.pos[0][2] * 40, 0, -.2, 0, .5, .10, '#8e1512', V3.K.blood); } }
  if (gibs.length > 70) gibs.splice(0, gibs.length - 70); gibs = gibs.filter(q => (q.t -= dt) > 0); for (const q of gibs) { q.vh -= 9.8 * dt; q.h += q.vh * dt; q.x += q.vx * dt; q.y += q.vy * dt; const low = q.low * q.s + (hi.map === 'forest' ? hillAt(q.x, q.y) / 40 : 0); if (q.half && !q.lie) { q.r[0] += q.w[0] * dt; q.w[0] += -q.half * 5 * dt; if (Math.abs(q.r[0]) > 1.45) { q.r[0] = -q.half * 1.5; q.w[0] = 0; q.lie = 1; } if (q.h < Math.max(low, .9 * q.s * Math.cos(q.r[0]))) { q.h = Math.max(low, .9 * q.s * Math.cos(q.r[0])); q.vh = 0; } } else if (q.h < low) { q.h = low; if (Math.abs(q.vh) > 1.5 && Math.random() < .6) V3.mark(q.x, 0, q.y, 0, 1, 0, .5, 1, '#7a1210', .8); q.vh = Math.abs(q.vh) * .28; q.vx *= .5; q.vy *= .5; for (let i = 0; i < 3; i++) q.w[i] *= .45; if (!q.half && q.m !== 'g_head') q.r[2] += (1.5 - q.r[2]) * .4; q.lie = 1; } if (!q.half) for (let i = 0; i < 3; i++) q.r[i] += q.w[i] * dt; if (!q.lie && Math.random() < .35) V3.spark(q.x, q.h, q.y, 0, -.2, 0, .6, .11, '#8e1512', V3.K.blood); V3.chunk(q.m, q.x, q.h - Math.max(0, .5 - q.t) * .5, q.y, q.r[0], q.r[1], q.r[2], q.s); }
  flats = flats.filter(q => (q.t -= dt) > 0); for (const q of flats) V3.pancake(q.x, q.y, q.r / 40, q.a, Math.min(1, q.t / 3), q.skin, q.cloth, q.blood);
  parts = parts.filter(p => (p.life -= dt) > 0); for (const p of parts) if (p.slash) { const o = people.find(q => q.id === p.slash); if (!o) continue; const m = MELEE[p.kind], k = 1 - p.life / p.max; for (let i = 0; i < 7; i++) { const a = o.ang - m.arc / 2 + m.arc * Math.max(0, k - i * .05); V3.tracer(o.x + Math.cos(a) * m.range * .8, o.y + Math.sin(a) * m.range * .8, -Math.sin(a), Math.cos(a), 12, .05, p.kind === 'slash' ? '#7ff0ff' : '#fff0c8', 1.25); } }
  if (!mine[5] && keys.has('KeyQ') && me.ch >= 1 && CLASSES[cls].ab.aim) { const m = spotAt(), far = cls === 'titan' || cls === 'jester'; { const n = far ? strikeTarget(pos.x, pos.y, m.x, m.y) : nadeTarget(wl, pos.x, pos.y, m.x, m.y); V3.circle(n.x, n.y, cls === 'jester' ? 95 : far ? STRIKE : SMOKE, far ? '#ff5a3c' : '#d3d8dc', .15); } }
  if (!mine[5] && keys.has('KeyG') && !me.tur && stock(nk)) { const m = spotAt(), rain = cls === 'spartan' && !nk, n = rain ? strikeTarget(pos.x, pos.y, m.x, m.y) : nadeTarget(wl, pos.x, pos.y, m.x, m.y); V3.circle(n.x, n.y, nk ? PUFF : rain ? RAIN : 150, nk ? '#d3d8dc' : '#ff6b3c', .13); }
  for (const l of lights) l.life -= dt; lights = lights.filter(l => l.life > 0); const L5 = lights.slice().sort((a, b) => b.r * b.life / b.max - a.r * a.life / a.max).slice(0, 2); for (const b of bullets.values()) if (L5.length < 2 && b.kind === 'fire') L5.push({ x: b.x, y: b.y, r: 190, life: 1, max: 1, h: 2, c: '#ff7a20' });
  $('w3').style.filter = night && me.nv ? 'grayscale(1) brightness(3.4) sepia(1) hue-rotate(65deg) saturate(3)' : '';
  const fa = (now - faceAt) / 650; if (fa < 1) V3.onFace(fa);
  V3.end(dt, pos, aim(), night, L5, lamp && !mine[5], w, h, sharp * Math.min(touch ? 1.2 : hi.map === "forest" || hi.map === "siege" ? 1.05 : 1.25, devicePixelRatio));
  // метки целей
  for (const c of last.c) if (c[1] === 'miracle') mark(c[2], c[3], '#ffd23c', `Чудо-перк ${c[4]} с,`, w, h);
  for (const p of people) if (p.id !== my && p.team === roster.get(my).team && Math.hypot(flat(p.x) - flat(pos.x), p.y - pos.y) > 420) mark(p.x, p.y, p.st ? '#ff6b5c' : '#7be0a0', roster.get(p.id).name, w, h);
  for (const [x, y, , t] of F) if (t === 'nest' || t === 'cocoon' || ENEMIES[t].boss) mark(x, y, ENEMIES[t].boss ? '#ff6b5c' : '#ff8ae0', ENEMIES[t].name || (t === 'nest' ? 'Гнездо' : 'Кокон'), w, h, V3.heightOf(t) + .9);
  const lv = last.o.filter(o => o[0] === 'lever' && o[3] < 1), goals = hi.map === 'twin' ? lv.filter(o => (o[2] < H / 2) === (pos.y < H / 2)).slice(0, 1) : lv; for (const o of goals) mark(o[1], o[2], '#ffe04a', 'Рычаг', w, h);
  for (const o of last.o) { const q = { gen: o[3] < 1 && ['#ffe04a', 'Щит'], core: ['#48e5ff', `Реактор ${Math.ceil(o[3] * 100)}%`], cart: ['#48e5ff', 'Платформа'], zone: ['#ffd23c', 'Точка'], box: !o[4] && ['#c79bff', 'Ящик'], cell: ['#48e5ff', 'Энергоблок'], ship: ['#5fd38a', 'Корабль'], lift: ['#ffd23c', 'Лифт'], npc: !o[4] && ['#ffe9a8', 'Выживший'] }[o[0]]; if (q) mark(o[1], o[2], ...q, w, h); }
  if (hi.map === 'base' && last.st[8]) { const d = MAPS.base.doors[Math.log2(last.st[8])]; mark(d.x + d.w / 2, d.y + d.h / 2, '#ffd23c', 'Дверь', w, h); }
  // прицел, перезарядка, урон
  if (!mine[5]) { const c = aimPt.hit ? '#ff5a45' : '#fff', r = 6 + Math.min(12, shake * 2); g.strokeStyle = '#000a'; for (const lw of [4, 2]) { g.lineWidth = lw; if (lw === 2) g.strokeStyle = c; g.beginPath(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(w / 2 + a * r, h / 2 + b * r); g.lineTo(w / 2 + a * (r + 8), h / 2 + b * (r + 8)); } g.stroke(); } el(g, c, w / 2, h / 2, 1.5, 1.5); if (mine[12]) { g.save(); g.translate(w / 2, h / 2); ring(0, 0, mine[12], '#ffc93c'); g.restore(); } else if (mine[13] || mine[10]) ring(w / 2, h / 2, mine[13] || mine[10] / 2.5, '#5fd38a'); }
  if (me.stam < .995) { const X = touch ? w / 2 - 70 : 16, Y = touch ? 34 : h - 14, L = touch ? 140 : 240; bx(g, '#000a', X, Y, L, 6, 3); bx(g, me.tired ? '#e5533d' : '#f2c14e', X, Y, L * me.stam, 6, 3); }
  const hurt = 1 - (now - hurtAt) / 400; if (hurt > 0) { const f = g.createRadialGradient(w / 2, h / 2, h * .25, w / 2, h / 2, w * .6); f.addColorStop(0, 'rgba(200,20,20,0)'); f.addColorStop(1, `rgba(200,20,20,${hurt * .65})`); g.fillStyle = f; g.fillRect(0, 0, w, h); }
  if (mine[14] & 512) { const q = g.createRadialGradient(w / 2, h / 2, h * .32, w / 2, h / 2, w * .62); q.addColorStop(0, 'rgba(90,20,140,0)'); q.addColorStop(1, 'rgba(90,20,140,.5)'); g.fillStyle = q; g.fillRect(0, 0, w, h); } const al = (now - alarmAt) / 14000; if (al < 1) { g.fillStyle = `rgba(255,30,10,${.10 * (.5 + .5 * Math.sin(now / 130)) * (1 - al * .6)})`; g.fillRect(0, 0, w, h); if (al < .3) { g.font = '700 26px sans-serif'; g.textAlign = 'center'; g.fillStyle = '#ff6a50'; g.fillText('ТРЕВОГА', w / 2, h * .2); } }
  if (!touch && !document.pointerLockElement && last.st[0] !== 'lobby' && $('panel').hidden) label('Щёлкните, чтобы управлять мышью', w / 2, h * .62, '#ffe9a8');
  if (touch && move) { g.globalAlpha = .4; g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(move.x0, move.y0, STICK, 0, TAU); g.stroke(); el(g, '#fff', move.x0 + Math.cos(move.a) * move.k * STICK, move.y0 + Math.sin(move.a) * move.k * STICK, 22, 22); g.globalAlpha = 1; }
  hud(last, mine, cls, now);
}
const CN = { ammo: 'Патроны', med: 'Аптечка', syr: 'Шприцы', nade: 'Гранаты', smoke: 'Дым', arrows: 'Стрелы', helm: 'Каска', vest: 'Бронежилет', nv: 'Ночное видение', defib: 'Дефибриллятор', gun: 'Оружие', special: 'Особое' };
const grab = () => { if (!touch && hi) cv.requestPointerLock?.()?.catch?.(() => {}); };
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && hi && !picking && snaps.at(-1)?.st[0] !== 'lobby' && $('binds').hidden) panel(true); });
const put = (id, s) => { const t = K(s); if ($(id).textContent !== t) $(id).textContent = t; };
function lines(id, list) { // только textContent: имена приходят от других игроков
  list = list.map(([s, c]) => [K(s), c]);
  const key = JSON.stringify(list); if ($(id).dataset.k === key) return; $(id).dataset.k = key;
  $(id).replaceChildren(...list.map(([t, c]) => { const d = document.createElement('div'); d.textContent = t; if (c) d.style.color = c; return d; }));
}
// Какую гранату бросаем: 0 разрывная, 1 дымовая. На ПК у каждой своя клавиша, на телефоне выбирают ячейкой
let nk = 0, guard = false; // guard: щит спартанца на телефоне включается касанием, на ПК его держит E
const stock = k => k ? me.smk : me.nades;
// Картинка вещи из Blender; пока её нет, снимок 3D-модели, а совсем без модели старый рисунок
const pics = {}; function picture(c, x, k) {
  const draw = im => { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); const z = Math.min(c.width / im.width, c.height / im.height); x.drawImage(im, (c.width - im.width * z) / 2, (c.height - im.height * z) / 2, im.width * z, im.height * z); };
  if (pics[k]?.width) return draw(pics[k]); icon(x, k); const im = new Image(); im.onload = () => draw(pics[k] = im); im.onerror = () => V3.shot('w_' + k).then(q => draw(pics[k] = q)).catch(() => {}); im.src = `/icons/${k}.png`;
}
function cells(list) { // сами ячейки создаём редко, а число меняем в готовых: при стрельбе это 15 раз в секунду
  const key = list.map(c => c[1]).join();
  if ($('slots').dataset.k !== key) {
    $('slots').dataset.k = key;
    $('slots').replaceChildren(...list.map(([n, k, col]) => {
      const d = document.createElement('div'), c = document.createElement('canvas'), x = c.getContext('2d');
      d.dataset.n = n; d.style.setProperty('--c', col); c.width = 96; c.height = 72; x.translate(48, 36); x.scale(2.7, 2.7); if (k) picture(c, x, k);
      d.append(document.createElement('small'), document.createElement('b'), c, Object.assign(document.createElement('span'), { textContent: SHORT[k] || 'Пусто' })); return d;
    }));
  }
  list.forEach(([n, , , val, on, tag], i) => {
    const d = $('slots').children[i], cn = (on ? 'on' : '') + (val ? '' : ' no'), [a, b] = d.children;
    if (d.className !== cn) d.className = cn; if (a.textContent !== `${tag || n}`) a.textContent = tag || n; if (b.textContent !== `${val}`) b.textContent = val;
  });
}
function hud(s, mine, cls, now) {
  const [ph, wave, left, timer, score, msg] = s.st, pvp = hi.mode === 'pvp', max = CLASSES[cls].hp;
  put('top', ph === 'lobby' ? 'Сбор отряда' : pvp ? `Синие ${score[0]} : ${score[1]} Красные (до ${PVP_GOAL})` : s.st[7]);
  lines('team', [...roster.values()].map(p => [`${p.name} (${CLASSES[p.cls].name}): ${p.k}${pvp ? ' / ' + p.d : ''}`, pvp ? TEAM[p.team] : '']));
  feed = feed.filter(f => now - f.at < 5000); lines('feed', feed.map(f => [f.t]));
  put('hp', `${mine[4]} / ${max}`); put('arn', mine[18] ? `броня ${mine[18]}` : ''); $('arb').hidden = !mine[18]; $('arb').firstChild.style.width = mine[18] + '%'; $('bar').firstChild.style.width = mine[4] / max * 100 + '%';
  $('bar').firstChild.style.background = mine[4] < max * .35 ? '#e5533d' : '#5fd38a';
  // Способность: шкала и кнопка
  const ab = CLASSES[cls].ab, full = me.ch >= 1, key0 = cls === 'shooter' ? 'Q / E' : 'Q';
  put('abk', key0); put('abn', me.ab ? `${ab.name}: ${me.ab} с` : full ? `${ab.name}: готово!` : `${ab.name}: ${Math.floor(me.ch * 100)}%`);
  $('abil').className = me.ab || full ? 'on' : ''; $('abb').firstChild.style.width = (me.ab ? me.ab / ab.t : me.ch) * 100 + '%';
  const g0 = me.tur ? { w: 'turret' } : me.sel < 2 ? me.slots[me.sel] : me.sel === 6 ? me.sp : null, item = SLOTS[me.sel - 2], w0 = g0 && WEAPONS[g0.w];
  const nv = s.st[6] && me.nv ? [[`Ночное видение: ${me.nv} с`, '#4dff7c']] : [];
  lines('ammo', g0 ? [[w0.name], [me.rl > 0 ? 'Перезарядка' : me.tur ? `${Math.ceil(me.tur * 100)}%` : w0.blade ? 'Ближний бой' : w0.special ? `${g0.t} с` : `${g0.mag} / ${g0.res}`], ...nv]
    : [[ITEMS[item].name], [`× ${me.it[item]}`], ...nv]);
  if (touch && !stock(nk) && stock(1 - nk)) nk = 1 - nk;
  const cell = (n, k, val, col = CRATE[k]) => [n, k, col, val, me.sel === n - 1, touch ? n : kn('Digit' + n)], ammoOf = g => WEAPONS[g.w].blade ? '∞' : g.mag, [g1, g2] = me.slots, nade = (n, k, i) => [n, k, CRATE[k], stock(i), touch && nk === i, touch ? ' ' : kn(i ? 'KeyH' : 'KeyG')];
  cells([cell(1, g1.w, ammoOf(g1), '#5d666f'), cell(2, g2?.w || '', g2 ? ammoOf(g2) : 0, '#464e57'), ...SLOTS.filter(k => !pvp || k !== 'defib').map(k => cell(SLOTS.indexOf(k) + 3, k, me.it[k])), ...(me.sp ? [cell(7, me.sp.w, me.sp.t, CRATE.special)] : []), nade(8, cls === 'spartan' ? 'arrows' : 'nade', 0), nade(9, 'smoke', 1)]);
  const lobby = ph === 'lobby';
  const pause = s.st[9], mineRoom = owner === my;
  $('pause').hidden = !mineRoom || lobby; put('pause', pause ? 'Продолжить бой' : 'Поставить на паузу'); put('sound', mute ? 'Включить звук' : 'Выключить звук');
  put('midt', pause ? 'Пауза' : lobby ? `Код комнаты: ${hi.code}` : ph === 'end' ? msg : ph === 'break' ? `Волна ${wave} через ${timer}` : mine[5] === 1 ? 'Вы ранены' : mine[5] === 2 ? (pvp ? `Возврат в бой через ${mine[9]}` : 'Вы погибли') : msg);
  put('mids', pause ? (mineRoom ? 'Чтобы продолжить, откройте «Меню» или нажмите P' : `Бой остановил создатель комнаты: ${roster.get(owner)?.name || ''}`) : lobby ? `${MODES[hi.mission].name}. ${MODES[hi.mission].about}\n${pvp ? '' : `Сложность: ${LEVELS[hi.level].name.toLowerCase()}. `}Игроков: ${roster.size} из 6. Код или ссылку передайте друзьям.${hi.mission === 'sector' || hi.mission === 'power' ? '' : ` N: ${s.st[6] ? 'включить день' : 'включить ночь'}`}` : mine[5] === 1 ? (me.it.defib ? 'Держите правую кнопку: дефибриллятор поднимет вас' : 'Товарищ должен подойти и держать E') : mine[5] === 2 && !pvp ? `Товарищ может поднять вас дефибриллятором, иначе вы встанете ${{ sector: 'в следующей секции', power: 'после ремонта щита', nests: 'после уничтожения гнезда', cargo: 'после доставки энергоблока', convoy: 'когда платформа проедет дальше', caravan: 'когда отобьёте остановку', holdout: 'когда удержите точку', hunt: 'когда разобьют кокон', evac: 'когда выживший попадёт на борт', keys: 'когда включат рычаг' }[hi.mission] || 'после волны'}` : '');
  $('go').hidden = $('link').hidden = !lobby;
  $('pickb').hidden = !lobby && ph !== 'end'; put('pickb', mineRoom ? 'Выбрать раунд и бойца' : 'Сменить бойца');
  if (picking && !lobby && ph !== 'end') pick(false); // бой уже начали
  const gun = s.c.find(c => (c[1] === 'gun' || c[1] === 'drop') && Math.hypot(c[2] - pos.x, c[3] - pos.y) < 42);
  const down = s.p.find(p => p[0] !== my && p[5] && !pvp && Math.hypot(p[1] - pos.x, p[2] - pos.y) < 65);
  const near = (k, d) => s.o.find(o => o[0] === k && Math.hypot(o[1] - pos.x, o[2] - pos.y) < d), tur0 = near('tur', 80), own9 = tur0 && tur0.length > 6 ? tur0 : null, tur = own9 ? undefined : near('tur', 65), gen = s.o.find(o => o[0] === 'gen' && o[3] < 1 && Math.hypot(o[1] - pos.x, o[2] - pos.y) < 75), core = near('core', 95), cart = near('cart', 95), box = near('box', 70), hull = cart && cart[5] < 1 && cart, magic = box && !box[4] && !box[3], power = near('cell', 60), block = near('block', 95), lever = s.o.find(o => o[0] === 'lever' && o[3] < 1 && Math.hypot(o[1] - pos.x, o[2] - pos.y) < 75), npc = s.o.find(o => o[0] === 'npc' && !o[4] && Math.hypot(o[1] - pos.x, o[2] - pos.y) < 75);
  const busy = tur && s.p.some(p => p[0] !== my && p[6] === 'turret' && Math.hypot(p[1] - tur[1], p[2] - tur[2]) < 12);
  const sh9 = siegeHint(s, mine); put('hint', mine[5] ? '' : own9 ? own9[6] > .95 ? 'Турель заряжена' : me.it.ammo >= 2 ? `F: зарядить турель, осталось ${Math.round(own9[6] * 100)}%. Нужно 2 патронных ящика` : `Турель: осталось ${Math.round(own9[6] * 100)}%. Для зарядки нужно 2 единицы патронов` : sh9 ? sh9 : me.tur ? 'Турель: патроны бесконечны. F: сойти' : mine[17] ? 'Несите энергоблок к лифту. X: бросить, чтобы взял товарищ' : power ? 'F: взять энергоблок' : npc ? 'F: позвать выжившего за собой' : mine[16] ? 'Держите F, не отпускайте' : lever ? 'Держите F у рычага' : block ? 'Держите F, чтобы разобрать завал' : gen ? 'Держите F, чтобы починить щит' : tur && !tur[3] ? 'Держите F, чтобы починить турель' : tur && !busy ? 'F: встать за турель' : core && core[3] < 1 && !down ? 'Держите F, чтобы чинить реактор' : hull && !down && !gun && !magic ? 'Держите F, чтобы чинить платформу' : down ? (down[5] === 2 ? `Дефибриллятор (${kn('Digit6')}) и левая кнопка поднимут товарища` : 'Держите E, чтобы поднять товарища') : item ? (me.it[item] ? 'Держите левую кнопку: товарищу рядом. Правую: себе. X: бросить' : 'Предмет закончился, ищите ящик') : gun ? `E: взять «${(WEAPONS[gun[4]] || ITEMS[gun[4]]).name}»` : magic ? 'E: открыть волшебный ящик' : !w0.special && !g0.mag && !g0.res ? `Патроны кончились: выберите ${kn('Digit5')} или бейтесь врукопашную` : '');
  if (!touch) return;
  $('turn').hidden = !lobby;
  const live = !mine[5] && !lobby, act9 = hi.map === 'siege' && !!sh9, show = (k, on, name) => { const b = $('pad').querySelector(`[data-k=${k}]`); b.hidden = !on; if (name) put(b.id, name); };
  show('KeyF', live && (act9 || own9 || me.tur || mine[16] || power || npc || lever || block || gen || (tur && !busy) || (core && core[3] < 1) || hull), me.tur ? 'Сойти' : 'Действие');
  show('KeyE', live && (down || gun || magic || (cls === 'shooter' && full)), down ? 'Поднять' : gun ? 'Взять' : magic ? 'Открыть' : 'Патроны');
  show('mate', live && item); show('self', (live && item) || (mine[5] === 1 && me.it.defib));
  show('KeyT', s.st[6]); show('KeyN', lobby && hi.mission !== 'sector' && hi.mission !== 'power');
  const blade = w0?.blade, sh = CLASSES[cls].shield && blade; show('KeyR', live && !blade); show('guard', live && sh); $('bz').className = guard ? 'on' : '';
  for (const k of ['Space', 'KeyG', 'KeyQ', 'KeyX']) show(k, live);
  $('bq').className = me.ab || full ? 'on' : ''; $('bq').style.setProperty('--p', (me.ab ? me.ab / ab.t : me.ch) * 100 + '%');
  put('bg', `${nk ? 'Дым' : cls === 'spartan' ? 'Стрелы' : 'Граната'} ${stock(nk)}`);
}

// Подсказка у дверей, лифта и жёлтых ящиков
function siegeHint(s, mine) {
  if (hi.map !== 'siege') return ''; const X = flat(pos.x), st = String(s.st[8]), brace = mine[17] === 2;
  if (pos.y < LIFT.y + LIFT.h + 90 && pos.y > LIFT.y - 10 && X > LIFT.x - 40 && X < LIFT.x + LIFT.w + 40) { const inside = X > LIFT.x && X < LIFT.x + LIFT.w && pos.y < LIFT.y + LIFT.h; return elev.z > 2 && elev.z < FH - 2 ? 'Лифт едет' : inside ? 'F: кнопка лифта, поехали' : Math.abs(elev.z - flr(pos.x) * FH) < 3 ? 'Лифт здесь, заходите' : 'F: вызвать лифт'; }
  let k = -1, best = 78; SIEGE.opens.forEach((b, i) => { if (b.kind !== 'door') return; const q = Math.hypot(pos.x - Math.max(b.x, Math.min(b.x + b.w, pos.x)), pos.y - Math.max(b.y, Math.min(b.y + b.h, pos.y))); if (q < best) { best = q; k = i; } });
  const d = st[k]; if (k >= 0) { if (brace) return d === '0' ? 'F: подпереть дверь ящиком' : d === '1' ? 'Сначала закройте дверь (положите ящик: F)' : ''; return d === '0' ? 'F: открыть дверь. С жёлтым ящиком её можно подпереть' : d === '1' ? 'F: закрыть дверь' : d === '2' ? 'Держите F: починить дверь' : 'F: снять подпорку'; }
  if (brace) return 'Несите ящик к закрытой двери. F: положить'; if (s.o.some(o => o[0] === 'brace' && Math.hypot(o[1] - pos.x, o[2] - pos.y) < 60)) return 'F: взять жёлтый ящик, чтобы подпереть дверь'; return '';
}

/* ---------- управление ---------- */
const inp = () => { const a = V3.look.yaw, f = touch ? (move ? -Math.sin(move.a) * move.v : 0) : keys.has('KeyW') - keys.has('KeyS'), q = touch ? (move ? Math.cos(move.a) * move.v : 0) : keys.has('KeyD') - keys.has('KeyA'); return { mx: Math.round((Math.cos(a) * f - Math.sin(a) * q) * 100) / 100, my: Math.round((Math.sin(a) * f + Math.cos(a) * q) * 100) / 100 }; };
setInterval(() => {
  if (!hi || ws.readyState !== 1 || !pos) return;
  if (snaps.at(-1).st[9]) { for (const k in tap) delete tap[k]; return; }
  const on = c => keys.has(c) || !!tap[c];
  ws.send(JSON.stringify({ t: 'i', x: Math.round(pos.x * 10) / 10, y: Math.round(pos.y * 10) / 10, h: Math.round(pos.h || 0), pt: Math.round(tilt() * 1000) / 1000, fc: me.fc, ang: Math.round(aim() * 1000) / 1000, f: mouse.l || !!tap.l, a: mouse.r || !!tap.r, m: on('Space'), r: on('KeyR'), e: on('KeyE'), b: keys.has('KeyE') || (touch && guard), c: low3, run: dash && !(pos.slide > 0), ...(tap.sl && { sl: 1 }), u: on('KeyF'), drop: !!tap.KeyX, l: lamp,
    ...(tap.abil && { q: 1, qx: Math.round(tap.abil.x), qy: Math.round(tap.abil.y) }),
    ...(tap.sel && { s: tap.sel }), ...(tap.nade && { g: tap.nade.k + 1, gx: Math.round(tap.nade.x), gy: Math.round(tap.nade.y) }) }));
  for (const k in tap) delete tap[k];
}, 50); // 20 раз в секунду: входящие сообщения расходуют бесплатный лимит Cloudflare
addEventListener('keydown', e => {
  if (asking) { // ждём новую клавишу для действия
    e.preventDefault();
    if (e.code !== 'Escape') { if (!e.code || /^(Control|Alt|Meta|F\d|Enter|Tab|Context)/.test(e.code)) return; rebind(asking, e.code); }
    asking = ''; return drawBinds();
  }
  if (e.code === 'Escape' && !$('binds').hidden) return void ($('binds').hidden = true);
  if (!hi || e.metaKey) return; if (e.ctrlKey) e.preventDefault();
  if (picking || !$('binds').hidden) { if (e.code === 'Escape') pick(false); return; }
  const a = actOf(e.code);
  if (a) e.preventDefault();
  if (e.repeat) return;
  if (e.code === 'Escape') panel($('panel').hidden); else if (a && ($('panel').hidden || a === 'KeyP')) press(nade(a));
});
// Обе гранаты дальше живут как одно действие KeyG, вид хранит nk
function nade(a) { if (a !== 'KeyG' && a !== 'KeyH') return a; nk = a === 'KeyH' ? 1 : 0; return 'KeyG'; }
let asking = '';
// Занятая клавиша меняется местами с прежней, поэтому двух действий на одной не бывает
function rebind(a, code) {
  const other = actOf(code), was = codeOf(a);
  if (other) binds[other] = was;
  binds[a] = code;
  localStorage.binds = JSON.stringify(binds); abouts();
}
function drawBinds() {
  $('blist').replaceChildren(...Object.entries(ACTS).map(([a, name]) => {
    const l = document.createElement('div'), b = document.createElement('button');
    b.type = 'button'; b.className = asking === a ? '' : 'alt'; b.textContent = asking === a ? 'Нажмите клавишу' : kn(a); b.setAttribute('aria-label', `${name}: ${b.textContent}`);
    b.onclick = () => { asking = asking === a ? '' : a; drawBinds(); };
    l.append(name, b); return l;
  }));
}
for (const b of document.querySelectorAll('.keys')) b.onclick = () => { asking = ''; panel(false); drawBinds(); $('binds').hidden = false; };
$('bok').onclick = () => { asking = ''; $('binds').hidden = true; };
$('breset').onclick = () => { asking = ''; binds = { Space: 'KeyV' }; delete localStorage.binds; drawBinds(); abouts(); };
function press(code) {
  keys.add(code); tap[code] = 1;
  if (/^Digit[1-7]$/.test(code)) tap.sel = +code[5];
  if (code === 'KeyP') ws.send('{"t":"pause"}');
  const cls = roster.get(my)?.cls;
  if (code === 'KeyQ' && me && cls) { if (me.ch < 1) { if (!me.ab) say(`Способность копится за убийства: ${Math.floor(me.ch * 100)}%`); } else if (!CLASSES[cls].ab.aim) tap.abil = spotAt(); }
  if (code === 'KeyX' && me && !snaps.at(-1)?.P.get(my)?.[17] && me.sel < 2 && me.slots.length < 2) say('Последнее оружие бросить нельзя');
  if (code === 'KeyE' && $('hint').textContent) heroes.get(my)?.do('pick', .55);
  if (code === 'KeyN') ws.send('{"t":"night"}');
  if (code === 'KeyT') lamp = !lamp;
  if (code === 'KeyM') { mute = !mute; say(mute ? 'Звук выключен' : 'Звук включён'); }
}
function release(code) {
  if (code === 'KeyG' && keys.has('KeyG') && hi) tap.nade = { ...spotAt(), k: nk };
  if (code === 'KeyQ' && keys.has('KeyQ') && hi && me?.ch >= 1 && CLASSES[roster.get(my)?.cls]?.ab.aim) tap.abil = spotAt();
  keys.delete(code);
}
addEventListener('keyup', e => { const a = actOf(e.code); if (a) release(a === 'KeyH' ? 'KeyG' : a); });
addEventListener('wheel', e => {
  if (!hi || !me || !e.deltaY || picking || !$('binds').hidden) return;
  const free = [1, ...(me.slots[1] ? [2] : []), 3, 4, 5, ...(hi.mode === 'pve' ? [6] : []), ...(me.sp ? [7] : [])], i = free.indexOf(tap.sel || me.sel + 1);
  tap.sel = free[(i + Math.sign(e.deltaY) + free.length) % free.length];
});
function letGo() { keys.clear(); held.clear(); mouse.l = mouse.r = false; move = stick = drag = null; }
addEventListener('blur', letGo);
const turn = (dx, dy, k) => { V3.look.yaw += dx * k; V3.look.pitch = Math.max(-1.45, Math.min(1.35, V3.look.pitch - dy * k)); };
addEventListener('mousemove', e => { if (document.pointerLockElement) turn(Math.max(-200, Math.min(200, e.movementX)), Math.max(-200, Math.min(200, e.movementY)), .0023); });
cv.addEventListener('mousedown', e => { if (!touch && !document.pointerLockElement && snaps.at(-1)?.st[0] !== 'lobby') return grab(); if (e.button === 0) mouse.l = tap.l = true; if (e.button === 2) mouse.r = tap.r = true; });
addEventListener('mouseup', e => { if (e.button === 0) mouse.l = false; if (e.button === 2) mouse.r = false; });
addEventListener('contextmenu', e => { if (hi) e.preventDefault(); });
$('link').onclick = async () => {
  $('link').blur();
  if (touch && navigator.share) return navigator.share({ title: 'Осада Роя', url: location.href }).catch(() => {}); // отказ от отправки не ошибка
  try { await navigator.clipboard.writeText(location.href); say('Ссылка скопирована'); } catch { say('Скопируйте адрес страницы из строки браузера'); }
};
$('mb').onclick = () => panel(true); $('back').onclick = () => { panel(false); grab(); }; $('exit').onclick = quit;
$('sound').onclick = () => press('KeyM'); $('pause').onclick = () => { ws.send('{"t":"pause"}'); panel(false); };
$('go').onclick = () => { grab(); ws.send('{"t":"start"}'); $('go').blur(); };
/* ---------- телефон ---------- */
const STICK = 55, held = new Map(); // held: кнопка - палец, который её держит
let gunSel = 1; // последнее оружие в руках, к нему возвращаемся после аптечки
// Стреляем, когда палец оттянут или просто лежит на правой половине дольше 0,15 с
function stickFire() {
  const item = me.sel > 1 && me.sel < 6 && !me.tur, pulled = stick.k > .3 || performance.now() - stick.at > 150;
  if (!item) gunSel = me.sel + 1;
  else if (pulled) tap.sel = (gunSel === 2 && me.slots[1]) || (gunSel === 7 && me.sp) ? gunSel : 1;
  mouse.l = pulled && !item;
  if (mouse.l) tap.l = true;
}
// Полный экран и поворот; на iPhone браузер этого не умеет, там вместо кнопки подсказка про значок на экране «Домой»
function wide() {
  if (document.fullscreenElement) return;
  document.documentElement.requestFullscreen?.().then(() => {
    navigator.keyboard?.lock?.().catch(() => {}); // Esc остаётся за меню игры, из полного экрана выводит долгое нажатие
    screen.orientation?.lock?.('landscape').catch(() => {}); // на ноутбуке поворота нет
  }, () => { for (const p of document.querySelectorAll('.nofs')) p.hidden = false; });
}
const home = navigator.standalone || matchMedia('(display-mode: standalone)').matches; // запущена со значка
for (const b of document.querySelectorAll('.fs')) {
  b.hidden = !document.fullscreenEnabled;
  b.onclick = () => document.fullscreenElement ? document.exitFullscreen() : wide();
}
for (const p of document.querySelectorAll('.nofs')) p.hidden = document.fullscreenEnabled || home;
addEventListener('fullscreenchange', () => { panel(false); for (const b of document.querySelectorAll('.fs')) b.textContent = document.fullscreenElement ? 'Выйти из полного экрана' : 'Во весь экран'; });
const pull = (o, e, R) => { const x = e.clientX - o.x0, y = e.clientY - o.y0; o.k = Math.min(1, Math.hypot(x, y) / R); if (o.k > .1) o.a = Math.atan2(y, x); };
// Последнее касание решает, чем управляют: важно для ноутбуков с сенсорным экраном
addEventListener('pointerdown', e => { const on = e.pointerType !== 'mouse'; if (on !== touch) { touch = on; document.body.classList.toggle('touch', on); abouts(); } if (ac?.state === 'suspended') ac.resume(); if (on && e.isPrimary) letGo(); }, true); // первый палец на экране: всё прежнее уже отпущено
cv.addEventListener('pointerdown', e => {
  if (!touch) return;
  e.preventDefault(); // без этого браузер добавит ложный щелчок мыши
  const p = { id: e.pointerId, x0: e.clientX, y0: e.clientY, a: 0, k: 0, v: 0, at: performance.now() };
  if (e.clientX < innerWidth / 2) move ??= p; else if (!stick) { stick = p; p.lx = e.clientX; p.ly = e.clientY; }
});
cv.addEventListener('pointermove', e => {
  if (move?.id === e.pointerId) {
    pull(move, e, STICK); move.v = move.k < .15 ? 0 : Math.min(1, move.k * 1.3);
  } else if (stick?.id === e.pointerId) {
    turn(e.clientX - stick.lx, e.clientY - stick.ly, .0062); stick.lx = e.clientX; stick.ly = e.clientY;
  }
});
const lift = e => { if (move?.id === e.pointerId) move = null; if (stick?.id === e.pointerId) stick = null; };
cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift);
for (const b of $('pad').querySelectorAll('button')) {
  const k = b.dataset.k, aimed = k === 'KeyG' || k === 'KeyQ';
  b.addEventListener('pointerdown', e => {
    e.preventDefault(); if (held.has(k)) return; held.set(k, e.pointerId); b.setPointerCapture(e.pointerId);
    if (k === 'fire') fireHeld = true; else if (k === 'squat') squat = !squat; else if (k === 'dash') dash = !dash; else if (k === 'view') turnView(); else if (k === 'hop') jump(); else if (k === 'guard') guard = !guard; else if (k === 'mate') mouse.l = tap.l = true; else if (k === 'self') mouse.r = tap.r = true;
    else { press(k); if (aimed) { drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, a: face.a, k: 0 }; face = { a: face.a, k: .5 }; } }
  });
  // Гранату, ракеты и дым наводят, ведя палец от кнопки
  b.addEventListener('pointermove', e => { if (drag?.id === e.pointerId) { pull(drag, e, 80); if (drag.k > .1) face = { a: drag.a, k: drag.k }; } });
  const up = e => {
    if (held.get(k) !== e.pointerId) return;
    held.delete(k);
    if (k === 'fire') fireHeld = false; else if (k === 'squat' || k === 'dash' || k === 'view' || k === 'hop') return; else if (k === 'mate') mouse.l = false; else if (k === 'self') mouse.r = false;
    else if (aimed && e.type === 'pointercancel') keys.delete(k); else release(k);
    if (drag?.id === e.pointerId) drag = null;
  };
  b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
}
$('slots').addEventListener('pointerdown', e => { const n = e.target.closest('[data-n]')?.dataset.n; if (n) { e.preventDefault(); n > 7 ? nk = n - 8 : tap.sel = +n; } });
V3.init($('w3')); for (const n of ['zw1', 'zw2', 'zr1', 'zr2', 'zr3', 'g_head', 'g_arm', 'g_leg', 'g_torso', 'g_l', 'g_r', 'bug', 'spider', 'feeler', 'brute', 'zfat', 'zarm']) V3.model(n).catch(() => {});
requestAnimationFrame(frame);
