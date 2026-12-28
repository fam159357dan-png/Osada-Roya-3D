// «Сказочный лес»: план карты. Те же данные читают сервер и экран. Один этаж, холмы, скалы, тропы между чащами.
// Единицы те же: 40 = 1 метр. Чаща, стволы и валуны это обычные стены; холмы это высота земли hillAt().
export const FOW = 5200, FOD = 3800, CX = 2600, CY = 1900;
const rnd = (() => { let a = 20261228; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })();
// Поляны: место, радиус, что на ней. Центральная самая большая
export const GLADES = [[CX, CY, 520, 'heart'], [900, 800, 330, 'stones'], [2550, 620, 300, 'mush'], [4250, 760, 340, 'ruin'], [4500, 2050, 300, 'giant'], [4180, 3080, 330, 'stones'], [2620, 3230, 300, 'pond'], [950, 3020, 340, 'ruin'], [640, 1900, 300, 'giant']];
// Тропы: ломаные линии между полянами, по ним и ходит бой
export const PATHS = [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7], [0, 8], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 1]].map(([a, b], i) => { const [x0, y0] = GLADES[a], [x1, y1] = GLADES[b], d = Math.hypot(x1 - x0, y1 - y0), s = (i % 2 ? 1 : -1) * d * (.10 + rnd() * .08), mx = (x0 + x1) / 2 - (y1 - y0) / d * s, my = (y0 + y1) / 2 + (x1 - x0) / d * s; return Array.from({ length: 13 }, (_, k) => { const t = k / 12, u = 1 - t; return [u * u * x0 + 2 * u * t * mx + t * t * x1, u * u * y0 + 2 * u * t * my + t * t * y1]; }); });
// Откуда приходит орда: края леса
export const GATES9 = [[120, 420], [1500, 110], [3500, 110], [5080, 420], [5080, 1500], [5080, 2650], [4900, 3680], [3350, 3690], [1750, 3690], [160, 3600], [120, 2500], [120, 1300]];
const ways = [...PATHS, ...GATES9.map(([x, y]) => { const g = GLADES.slice(1).sort((a, b) => Math.hypot(a[0] - x, a[1] - y) - Math.hypot(b[0] - x, b[1] - y))[0]; return [[x, y], [(x + g[0]) / 2, (y + g[1]) / 2], [g[0], g[1]]]; })];
const segD = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t); };
export const pathD = (x, y) => { let m = 1e9; for (const w of ways) for (let i = 1; i < w.length; i++) m = Math.min(m, segD(x, y, w[i - 1], w[i])); return m; };
export const gladeD = (x, y) => { let m = 1e9; for (const [a, b, r] of GLADES) m = Math.min(m, Math.hypot(x - a, y - b) - r); return m; };
// Холмы: [x, y, радиус подножия, высота]. Склон пологий, забегают без прыжка
export const HILLS = [[2110, 1560, 330, 120], [3150, 2230, 340, 130], [820, 700, 250, 95], [4330, 880, 260, 110], [4080, 3190, 270, 115], [900, 3130, 260, 100], [3560, 1330, 210, 85], [1650, 2560, 220, 90]];
export function hillAt(x, y) { let h = 0; for (const [a, b, r, z] of HILLS) { const d2 = (x - a) * (x - a) + (y - b) * (y - b); if (d2 < r * r) { const q = 1 - Math.sqrt(d2) / r, s = q > .72 ? 1 : q / .72; h = Math.max(h, z * s * s * (3 - 2 * s)); } } return h; }
/* ---------- стены ---------- */
const G = 130, NX = FOW / G, NY = Math.ceil(FOD / G), solid = [], walls = [], free = (x, y, m) => pathD(x, y) > 118 + m && gladeD(x, y) > m;
for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const x = (i + .5) * G, y = (j + .5) * G; solid.push(free(x, y, 46) && !GATES9.some(g => Math.hypot(g[0] - x, g[1] - y) < 270) && hillAt(x, y) < 1 && !HILLS.some(([a, b, r]) => Math.hypot(x - a, y - b) < r + 60)); }
export const THICK = solid.map((s, k) => s ? [(k % NX + .5) * G, ((k / NX | 0) + .5) * G] : null).filter(Boolean);
{ const used = new Uint8Array(NX * NY); for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { if (!solid[j * NX + i] || used[j * NX + i]) continue; let w = 1, h = 1; while (i + w < NX && solid[j * NX + i + w] && !used[j * NX + i + w] && w < 7) w++; for (; j + h < NY && h < 7; h++) { let ok = true; for (let q = 0; q < w; q++) if (!solid[(j + h) * NX + i + q] || used[(j + h) * NX + i + q]) ok = false; if (!ok) break; } for (let a = 0; a < h; a++) for (let q = 0; q < w; q++) used[(j + a) * NX + i + q] = 1; walls.push({ x: i * G, y: j * G, w: w * G, h: h * G, tall: true, kind: 'thick', top: 520 }); } }
// Отдельные деревья на полянах и у троп: [x, y, толщина]
export const TREES = []; const put = (x, y, r) => { if (HILLS.some(([a, b, q]) => Math.hypot(x - a, y - b) < q * .5) || Math.hypot(x - CX, y - CY) < 210 || TREES.some(t => Math.hypot(t[0] - x, t[1] - y) < 150 + r) || GATES9.some(g => Math.hypot(g[0] - x, g[1] - y) < 260)) return; TREES.push([Math.round(x), Math.round(y), r]); walls.push({ x: Math.round(x - r), y: Math.round(y - r), w: r * 2, h: r * 2, tall: true, kind: 'tree', top: 700 }); };
for (const [x, y, r, k] of GLADES) if (k === 'giant') put(x, y, 74);
for (const [x, y] of [[CX - 430, CY + 330], [CX + 400, CY - 360], [CX + 60, CY - 455], [CX - 30, CY + 470]]) put(x, y, 34);
for (let i = 0; i < 900 && TREES.length < 74; i++) { const x = 150 + rnd() * (FOW - 300), y = 150 + rnd() * (FOD - 300), p = pathD(x, y), g = gladeD(x, y); if (g < -60 ? rnd() < .12 : p > 96 && p < 150) put(x, y, 18 + rnd() * 14 | 0); }
// Скалы: ступени 40 единиц, на верх запрыгивают в три-четыре прыжка. [x, y, w, h, высота]
export const ROCKS = [];
const rock = (x, y, w, h, z) => { const b = { x: Math.round(x - w / 2), y: Math.round(y - h / 2), w, h, tall: false, z, kind: 'rock' }; ROCKS.push(b); walls.push(b); };
const crag = (x, y, a, top) => { const c = Math.cos(a), s = Math.sin(a), P = d => [x + c * d, y + s * d]; rock(x, y, 190, 170, top); let d = 128; for (let z = top - 40; z > 0; z -= 40) { rock(...P(d), 108, 108, z); d += 84; a += .25; } };
crag(CX, CY + 20, 2.4, 160); crag(1010, 930, .6, 120); crag(4180, 620, 2.8, 120); crag(4260, 2960, -.8, 120); crag(860, 2860, .9, 120); crag(2700, 3330, -1.4, 120); crag(2420, 560, 1.5, 120);
for (let i = 0, n = 0; i < 400 && n < 26; i++) { const x = 200 + rnd() * (FOW - 400), y = 200 + rnd() * (FOD - 400), w = 60 + rnd() * 50 | 0; if (pathD(x, y) < 55 || (pathD(x, y) > 120 && gladeD(x, y) > -70) || hillAt(x, y) > 0 || walls.some(b => x > b.x - 90 && x < b.x + b.w + 90 && y > b.y - 90 && y < b.y + b.h + 90)) continue; rock(x, y, w, w, 36); n++; }
// Украшения полян со своими стенами: колонны руин, стоячие камни с рунами, гигантские грибы. [x, y, вид, высота в единицах]
export const DECOR = []; const ring = (k, kind, n, q, r, top) => GLADES.forEach(([x, y, R, t], g) => { if (t !== k) return; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + g, X = Math.round(x + Math.cos(a) * R * q), Y = Math.round(y + Math.sin(a) * R * q); if (hillAt(X, Y) > 0 || walls.some(b => X > b.x - 70 && X < b.x + b.w + 70 && Y > b.y - 70 && Y < b.y + b.h + 70)) continue; const z = Math.round(top * (.55 + rnd() * .6)); DECOR.push([X, Y, kind, z, r]); walls.push({ x: X - r, y: Y - r, w: r * 2, h: r * 2, tall: true, kind, top: z }); } });
ring('ruin', 'pillar', 9, .62, 20, 190); ring('stones', 'stone', 7, .66, 22, 150); ring('mush', 'gmush', 6, .6, 14, 170); ring('giant', 'gmush', 4, .72, 12, 120); ring('heart', 'stone', 9, .78, 22, 160);
// Поваленные стволы: можно перепрыгнуть или укрыться
export const LOGS = [[1500, 1350, 210, 0], [3400, 2900, 0, 210], [3700, 1750, 200, 0], [1450, 2080, 0, 200], [2100, 2780, 220, 0], [3050, 900, 0, 200]].filter(([x, y]) => !walls.some(b => x > b.x - 60 && x < b.x + b.w + 60 && y > b.y - 60 && y < b.y + b.h + 60)).map(([x, y, w, h]) => { const b = { x: x - (w || 34) / 2, y: y - (h || 34) / 2, w: w || 34, h: h || 34, tall: false, z: 34, kind: 'log' }; walls.push(b); return b; });
export const MUSH = (() => { const o = []; for (let i = 0; i < 2600 && o.length < 170; i++) { const x = rnd() * FOW, y = rnd() * FOD, p = pathD(x, y), g = gladeD(x, y); if ((p > 80 && p < 170 || Math.abs(g) < 70) && hillAt(x, y) === 0) o.push([x, y, .5 + rnd() * rnd() * 2.2]); } return o; })();
export const FOREST = { C: { x: CX, y: CY + 260 }, walls, gates: GATES9, corners: [[300, 520], [4900, 520], [4860, 3480], [330, 3440]] };
