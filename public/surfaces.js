// Поверхности карт: краска, ржавчина, бетон, плитка, мешковина. Всё рисуется в браузере, файлов-картинок нет.
// makeSurfaces(T).floor и остальные можно отдавать прямо в MeshStandardMaterial (color белый). Каждая поверхность считается при первом обращении.
// Высота h везде в пикселях картинки, поэтому нормали выходят физически верными. Ось y в рисунках сверху вниз.
const S = 1024, M = S - 1;
const rng = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const sat = v => v < 0 ? 0 : v > 1 ? 1 : v;

/* ---------- общий бесшовный шум: значения выровнены, «> .9» это ровно 10% площади ---------- */
function field(seed, px, py, oct, gain) {
  const rn = rng(seed), out = new Float32Array(S * S), ix = new Int32Array(S), ax = new Float32Array(S); let amp = 1, sum = 0;
  for (let o = 0; o < oct; o++, px *= 2, py *= 2, amp *= gain) {
    const lat = new Float32Array(px * py); for (let i = 0; i < lat.length; i++) lat[i] = rn(); sum += amp;
    for (let x = 0; x < S; x++) { const f = x * px / S, i = f | 0, t = f - i; ix[x] = i; ax[x] = t * t * (3 - 2 * t); }
    const row = k => { const a = new Float32Array(S), b = k * px; for (let x = 0; x < S; x++) { const i = ix[x], p = lat[b + i], n = lat[b + (i + 1 === px ? 0 : i + 1)]; a[x] = p + (n - p) * ax[x]; } return a; };
    let k = -1, A, B; for (let y = 0; y < S; y++) { const f = y * py / S, c = f | 0; if (c !== k) { A = B || row(c); B = row((c + 1) % py); k = c; } let t = f - c; t = t * t * (3 - 2 * t); for (let x = 0, j = y * S; x < S; x++, j++) out[j] += amp * (A[x] + (B[x] - A[x]) * t); }
  }
  const bins = 4096, hist = new Float32Array(bins + 1), k = bins / sum; for (let i = 0; i < out.length; i++) hist[out[i] * k | 0]++;
  for (let i = 0, n = 0; i <= bins; i++) { n += hist[i]; hist[i] = n / out.length; } for (let i = 0; i < out.length; i++) out[i] = hist[out[i] * k | 0]; return out;
}
let F, G, D, W; // крупные пятна, мелкая рябь, вертикальные потёки, зерно
function fields() { F = field(11, 4, 4, 7, .55); G = field(23, 22, 22, 5, .6); D = field(37, 60, 3, 4, .6); W = new Float32Array(S * S); const r = rng(5); for (let i = 0; i < W.length; i++) W[i] = r(); }

/* ---------- запекание: рисунок даёт цвет r g b, высоту h и шероховатость q ---------- */
const $ = { r: .1, g: .1, b: .1, h: .1, q: .1 }; let st = 1; // поля объекта вместо переменных: втрое меньше мусора в памяти
const at = (A, x, y) => A[((y * st) & M) * S + ((x * st) & M)];
const to = (R, Gr, B, k) => { $.r += (R - $.r) * k; $.g += (Gr - $.g) * k; $.b += (B - $.b) * k; };
const dim = k => { $.r *= k; $.g *= k; $.b *= k; };
function bake(T, NX, NY, shade, { metalness = 0, bump = 1, cav = .03 } = {}) {
  st = S / NX; const C = new Uint8ClampedArray(NX * NY * 4), N = new Uint8ClampedArray(NX * NY * 4), hx = NX / 2, Q = new Float32Array(hx * NY / 2), HH = new Float32Array(NX * NY), RGB = new Float32Array(NX * NY * 3);
  for (let y = 0, i = 0; y < NY; y++) for (let x = 0; x < NX; x++, i++) { shade(x, y, i); HH[i] = $.h; RGB[i * 3] = $.r; RGB[i * 3 + 1] = $.g; RGB[i * 3 + 2] = $.b; Q[((NY - 1 - y) >> 1) * hx + (x >> 1)] += $.q; }
  const mx = NX - 1, my = NY - 1;
  for (let y = 0, i = 0; y < NY; y++) { const u = ((y - 1) & my) * NX, d = ((y + 1) & my) * NX, u3 = ((y - 3) & my) * NX, d3 = ((y + 3) & my) * NX, c = y * NX; for (let x = 0; x < NX; x++, i++) {
    const j = ((my - y) * NX + x) * 4, H = HH[i], a = (HH[c + ((x - 1) & mx)] - HH[c + ((x + 1) & mx)]) * .5 * bump, e = (HH[d + x] - HH[u + x]) * .5 * bump, n = 127 / Math.sqrt(a * a + e * e + 1);
    N[j] = 128 + a * n; N[j + 1] = 128 + e * n; N[j + 2] = 128 + n; N[j + 3] = 255;
    let k = 1 + (H * 4 - HH[u3 + x] - HH[d3 + x] - HH[c + ((x - 3) & mx)] - HH[c + ((x + 3) & mx)]) * cav; k = k < .45 ? .45 : k > 1.3 ? 1.3 : k; // щели темнее, кромки светлее
    C[j] = RGB[i * 3] * k; C[j + 1] = RGB[i * 3 + 1] * k; C[j + 2] = RGB[i * 3 + 2] * k; C[j + 3] = 255; } }
  const RG = new Uint8ClampedArray(Q.length * 2); for (let i = 0; i < Q.length; i++) RG[i * 2 + 1] = Q[i] * 63.75; // three читает шероховатость из зелёного
  const tex = (data, w, hh, f, cs) => { const t = new T.DataTexture(data, w, hh, f); t.colorSpace = cs; t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
  return { map: tex(C, NX, NY, T.RGBAFormat, T.SRGBColorSpace), normalMap: tex(N, NX, NY, T.RGBAFormat, T.NoColorSpace), roughnessMap: tex(RG, hx, NY / 2, T.RGFormat, T.NoColorSpace), metalness, roughness: 1, normalScale: new T.Vector2(1, 1) };
}

/* ---------- накладные детали: [номер, высота, скругление, x0, y0, x1, y1, радиус]; с радиусом стержень, без него плита ---------- */
function stamp(N, parts) {
  const H = new Float32Array(N * N), id = new Uint8Array(N * N), sh = new Float32Array(N * N).fill(1), m = N - 1, pad = 9;
  for (const [n, top, bev, x0, y0, x1, y1, R = 0] of parts) { const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy || 1;
    for (let y = Math.floor(Math.min(y0, y1) - R - pad); y <= Math.max(y0, y1) + R + pad; y++) for (let x = Math.floor(Math.min(x0, x1) - R - pad); x <= Math.max(x0, x1) + R + pad; x++) {
      let d; if (R) { const t = sat(((x - x0) * dx + (y - y0) * dy) / L); d = Math.hypot(x - x0 - dx * t, y - y0 - dy * t) - R; } else { const a = Math.abs(x - cx) - Math.abs(dx) / 2, e = Math.abs(y - cy) - Math.abs(dy) / 2; d = a > 0 && e > 0 ? Math.hypot(a, e) : Math.max(a, e); }
      const i = (y & m) * N + (x & m); if (d < 0) { const t = 1 - Math.min(1, -d / bev), v = top * Math.sqrt(1 - t * t); if (top < 0 ? v < H[i] : v >= H[i]) { H[i] = v; id[i] = n; sh[i] = 1; } } else if (top > 0 && d < pad && !id[i]) sh[i] = Math.min(sh[i], .5 + .5 * d / pad); } }
  return { H, id, sh };
}
const dents = (N, rn, n, deep) => { const H = new Float32Array(N * N), m = N - 1; for (let k = 0; k < n; k++) { const cx = rn() * N, cy = N * (.2 + rn() * .6), rx = 22 + rn() * 46, ry = 26 + rn() * 60, a = deep * (.5 + rn()); for (let y = -ry | 0; y < ry; y++) for (let x = -rx | 0; x < rx; x++) { const t = 1 - (x / rx) ** 2 - (y / ry) ** 2; if (t > 0) H[((cy + y | 0) & m) * N + ((cx + x | 0) & m)] -= a * t * t; } } return H; };

/* ---------- трафареты и трещины ---------- */
const FONT = '"Arial Narrow","Roboto Condensed",Arial,sans-serif';
function ink(N, draw, back) { const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d', { willReadFrequently: true }); if (back) { x.fillStyle = back; x.fillRect(0, 0, N, N); } draw(x); return x.getImageData(0, 0, N, N).data; }
// буквы с перемычками, как по трафарету; w = нужная ширина строки
function word(c, s, x, y, size, w, col, cut = size * .07) { c.save(); c.translate(x, y); c.font = `900 ${size}px ${FONT}`; c.textBaseline = 'alphabetic'; const W0 = c.measureText(s).width; c.scale(w / W0, 1); c.fillStyle = col; let p = 0; for (const l of s) { const a = c.measureText(l).width; c.fillText(l, p, 0); if (cut) c.clearRect(p + a / 2 - cut / 2, -size, cut, size * 1.3); p += a; } c.restore(); }
const arrow = (c, x, y, s, rot, col) => { c.save(); c.translate(x, y); c.rotate(rot); c.fillStyle = col; c.beginPath(); for (const [a, e] of [[0, -1], [.8, 0], [.3, 0], [.3, 1], [-.3, 1], [-.3, 0], [-.8, 0]]) c.lineTo(a * s, e * s); c.fill(); c.restore(); };
const hazard = (c, y, hh, step, A, B, N = 512) => { c.save(); c.beginPath(); c.rect(0, y, N, hh); c.clip(); c.fillStyle = B; c.fillRect(0, y, N, hh); c.fillStyle = A; for (let i = -hh - step; i < N + step; i += step) { const o = Math.round(i / step) * step; c.beginPath(); c.moveTo(o, y + hh); c.lineTo(o + step / 2, y + hh); c.lineTo(o + step / 2 + hh, y); c.lineTo(o + hh, y); c.fill(); } c.restore(); };
const triangle = (c, x, y, s) => { c.lineJoin = 'round'; c.beginPath(); c.moveTo(x, y - s); c.lineTo(x + s, y + s * .75); c.lineTo(x - s, y + s * .75); c.closePath(); c.lineWidth = s * .28; c.strokeStyle = '#15130f'; c.stroke(); c.fillStyle = '#d9a21c'; c.fill(); c.fillStyle = '#15130f'; c.beginPath(); for (const [a, e] of [[.12, -.55], [-.3, .15], [-.02, .15], [-.14, .62], [.3, -.05], [.03, -.05]]) c.lineTo(x + a * s, y + e * s); c.fill(); };
const tiled = (c, N, p) => { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { c.save(); c.translate(i * N, j * N); c.stroke(p); c.restore(); } };
function cracks(c, N, rn, n, len, col) { c.strokeStyle = col; for (let k = 0; k < n; k++) { let x = rn() * N, y = rn() * N, a = rn() * 6.28; const p = new Path2D(); p.moveTo(x, y); for (let i = 0; i < len; i++) { a += (rn() - .5) * .9; x += Math.cos(a) * 11; y += Math.sin(a) * 11; p.lineTo(x, y); if (rn() < .12) { let u = x, v = y, e = a + (rn() < .5 ? 1 : -1); for (let j = 0; j < 7; j++) { e += (rn() - .5); u += Math.cos(e) * 8; v += Math.sin(e) * 8; p.lineTo(u, v); } p.moveTo(x, y); } } c.lineWidth = 1 + rn() * 1.2; tiled(c, N, p); } }

/* ---------- ржавчина и сколы, общие для крашеной стали ---------- */
// edge 0..1: насколько место открыто ударам; wear: общий износ
function steelWear(x, y, ox, oy, edge, wear, run) {
  const c = at(G, x + ox, y + oy), a = at(F, x + oy + (c * 9 | 0), y + ox + (c * 9 | 0)), e = at(G, x * 1 + oy, y + ox), n = at(W, x, y);
  dim(.8 + a * .26 + (c - .5) * .1 + (n - .5) * .05); $.q = .5 + c * .16; $.h += (c - .5) * .5;
  if (run > 0) to(92, 60, 40, run * (.45 + c * .45)), $.q += run * .3;
  const p = a * .62 + e * .38 + edge * .13 + wear; // пятно: светлая кромка краски, грунт, ржавчина
  if (p > .8) { if (p < .822) { dim(1.22); $.h += .35; } else { const k = sat((p - .822) * 26); to(70 + c * 52, 45 + c * 31, 31 + c * 18, .55 + k * .45); $.q = .9; $.h += -.7 + (c - .5) * 1.1 + (n - .5) * .5; } }
  const s = e * .8 + n * .06 + edge * .15; if (s > .845) { to(58 + c * 36, 40 + c * 18, 30, sat((s - .845) * 40)); $.q = .85; $.h -= .5; } // мелкие сколы
}

const PAINT = [[176, 92, 54], [56, 114, 126], [48, 78, 122], [158, 142, 72], [112, 46, 42], [134, 140, 142]], WEAR = [.05, -.03, -.01, -.03, .02, -.045];
const CREAM = 'rgb(222,214,194)';
const MARKS = [
  c => { word(c, 'РОЙ', 62, 236, 128, 250, CREAM); word(c, '07-412', 66, 280, 34, 150, CREAM, 2); },
  c => { word(c, 'ПОРТ 07', 40, 214, 84, 300, CREAM); arrow(c, 398, 184, 34, Math.PI / 2, CREAM); c.fillStyle = CREAM; c.fillRect(40, 230, 390, 7); },
  c => { word(c, '23', 300, 212, 150, 150, CREAM); word(c, 'БРУТТО 30 480', 44, 340, 24, 150, CREAM, 0); word(c, 'НЕТТО 26 500', 44, 368, 24, 140, CREAM, 0); word(c, 'ОБЪЁМ 33,2', 44, 396, 24, 118, CREAM, 0); },
  c => { hazard(c, 402, 56, 64, '#1c1a16', '#c8a024'); word(c, 'НЕ СТОЯТЬ', 74, 190, 62, 260, '#1d1b17'); word(c, 'ПОД ГРУЗОМ', 74, 246, 62, 260, '#1d1b17'); },
  c => { arrow(c, 92, 150, 38, 0, CREAM); arrow(c, 172, 150, 38, 0, CREAM); c.fillStyle = CREAM; c.fillRect(54, 196, 156, 8); word(c, 'ВЕРХ', 56, 250, 46, 152, CREAM, 3); word(c, '118', 300, 420, 96, 150, CREAM); },
  c => { c.fillStyle = 'rgb(196,92,34)'; c.fillRect(0, 118, 512, 40); c.fillStyle = 'rgb(38,52,62)'; c.fillRect(0, 164, 512, 12); word(c, 'БЛОК Б', 50, 296, 92, 236, 'rgb(38,52,62)'); word(c, 'РОЙ-5', 340, 440, 40, 110, 'rgb(38,52,62)', 3); },
];
function container(T, v) {
  const N = 512, rn = rng(100 + v * 17), ox = rn() * S | 0, oy = rn() * S | 0, P = PAINT[v], I = ink(N, MARKS[v]), dn = dents(N, rn, 3 + v % 3, 9), wear = WEAR[v];
  return bake(T, N, N, (x, y, i) => {
    const d = Math.abs((x & 63) - 31.5) / 32, e = sat((Math.min(y - 24, 486 - y)) / 10); let p = sat((d - .3) / .32); p = p * p * (3 - 2 * p); p = 1 - (1 - p) * e; // восемь рёбер между верхней и нижней балкой
    $.h = p * 7.6 + dn[i] * e; $.r = P[0]; $.g = P[1]; $.b = P[2]; const bleach = (1 - y / N) * .12; to(190, 180, 165, bleach);
    const A = I[i * 4 + 3]; if (A) { const w = at(G, x + 300, y + ox); to(I[i * 4], I[i * 4 + 1], I[i * 4 + 2], A / 255 * sat((.96 - w) * 9) * .9); }
    const s = at(D, x + ox, y), fall = y < 24 ? .1 : (y - 24) / N; steelWear(x, y, ox, oy, e < 1 ? .9 : p * .35, wear, sat((s * 1.1 - .42 - fall * .85 + wear) * 3.4) * .8);
    const mud = sat((y / N - .74) * 3.2) * at(F, x + oy, y + oy); to(58, 48, 38, mud * .7); $.q += mud * .2; dim(.68 + .32 * p); if (y > 484 && y < 488 || y > 22 && y < 26) dim(.55);
  }, { metalness: .15 });
}

function doors(T) {
  const N = 512, parts = [[4, 4, 3, 0, 0, 512, 16], [4, 4, 3, 0, 494, 512, 512], [4, 4, 3, 0, 0, 12, 512], [4, 4, 3, 500, 0, 512, 512], [3, 3, 5, 249, 16, 263, 494]];
  for (const x of [62, 190, 322, 450]) { for (const y of [22, 470]) parts.push([2, 6, 3, x - 15, y, x + 15, y + 20]); for (const y of [118, 214, 392]) parts.push([2, 5, 3, x - 14, y, x + 14, y + 16], [5, 7, 2, x - 10, y + 8, x - 10, y + 8, 2.5], [5, 7, 2, x + 10, y + 8, x + 10, y + 8, 2.5]); parts.push([1, 10, 5.5, x, 26, x, 486, 5.5]); }
  for (const [x, s, y] of [[62, 1, 300], [190, -1, 322], [322, 1, 300], [450, -1, 322]]) parts.push([2, 9, 3, x + s * 84 - 12, y - 14, x + s * 84 + 12, y + 14], [1, 15, 4.5, x, y, x + s * 92, y, 4.5], [1, 14, 5, x, y - 12, x, y + 12, 8]);
  for (const y of [54, 170, 346, 450]) for (const x of [2, 482]) parts.push([2, 8, 3, x, y - 9, x + 28, y + 9]);
  const Z = stamp(N, parts), dn = dents(N, rng(9), 4, 6), I = ink(N, c => { word(c, 'РОЙ 07', 336, 66, 38, 100, '#22282c', 3); word(c, '412 880 6', 336, 92, 22, 100, '#22282c', 0); ['МАССА 30 480 КГ', 'ТАРА 2 230 КГ', 'ГРУЗ 28 250 КГ'].forEach((s, k) => word(c, s, 336, 158 + k * 19, 15, 98, '#22282c', 0)); triangle(c, 126, 64, 26); hazard(c, 404, 26, 32, '#1c1a16', '#c8a024'); c.clearRect(0, 400, 76, 34); c.clearRect(176, 400, 336, 34); });
  return bake(T, N, N, (x, y, i) => { const t = Z.id[i]; $.h = 0; $.r = 172; $.g = 170; $.b = 160;
    if (!t) { const v = Math.abs(((y - 16) % 95.6) / 95.6 - .5) * 2; let p = sat((v - .5) / .18); p = p * p * (3 - 2 * p); const sx = Math.min(x < 256 ? x - 12 : x - 263, x < 256 ? 249 - x : 500 - x), e = sat((sx - 8) / 9); p = 1 - (1 - p) * e; $.h = p * 5 + dn[i] - 5; const A = I[i * 4 + 3] / 255; if (A) to(I[i * 4], I[i * 4 + 1], I[i * 4 + 2], A * sat((.88 - at(G, x + 77, y + 5)) * 6) * .9); dim(.8 + .2 * p); }
    else { $.h = Z.H[i]; if (t === 1) { $.r = 142; $.g = 146; $.b = 146; } else if (t === 2) { $.r = 128; $.g = 126; $.b = 118; } else if (t === 5) { $.r = 90; $.g = 74; $.b = 60; } }
    if (t === 3) { $.r = 26; $.g = 26; $.b = 27; dim(.8 + at(G, x, y) * .5); $.q = .8; } else steelWear(x, y, 340, 190, t === 4 ? .7 : t === 2 ? .8 : t ? .3 : .1, t === 1 ? -.06 : .015, sat((at(D, x + 60, y) * 1.1 - .5 - ((y - 16 + N) % N) / N * .6) * 3) * .7);
    dim(Z.sh[i] * Z.sh[i]); const mud = sat((y / N - .8) * 4) * at(F, x, y + 100); to(58, 48, 38, mud * .6);
  }, { metalness: .2 });
}

function floor(T) {
  const N = 1024, rn = rng(71), I = ink(N, c => { c.globalCompositeOperation = 'lighter'; cracks(c, N, rn, 7, 34, 'rgb(230,0,0)');
    for (const [x0, sw, w, a] of [[150, 40, 40, 58], [330, 40, 40, 50], [700, -70, 30, 34]]) { const p = new Path2D(); for (let y = -20; y <= N + 20; y += 16) p.lineTo(x0 + sw * Math.sin(y / N * 6.283), y); c.strokeStyle = `rgb(0,${a},0)`; c.lineWidth = w; c.setLineDash([4, 4]); tiled(c, N, p); c.setLineDash([]); c.strokeStyle = `rgb(0,${a * .8 | 0},0)`; c.lineWidth = w * .5; tiled(c, N, p); }
    const p = new Path2D(); p.arc(820, 300, 250, 1.9, 3.9); c.strokeStyle = 'rgb(0,80,0)'; c.lineWidth = 34; tiled(c, N, p);
    for (const [x, y, R] of [[610, 690, 95], [560, 760, 40], [240, 300, 60], [890, 900, 46], [470, 180, 34]]) { const s = c.createRadialGradient(x, y, 0, x, y, R); s.addColorStop(0, 'rgb(0,0,255)'); s.addColorStop(.5, 'rgb(0,0,190)'); s.addColorStop(1, 'rgb(0,0,0)'); c.fillStyle = s; c.beginPath(); c.arc(x, y, R, 0, 7); c.fill(); } }, '#000');
  const tone = [.94, 1.05, 1.02, .9];
  return bake(T, N, N, (x, y, i) => { const a = at(F, x + 200, y + 90), c = at(G, x, y), n = at(W, x, y), c2 = at(G, x * 3 + 511, y * 3 + 333), jx = Math.abs(((x + 256) & 511) - 256), jy = Math.abs(((y + 256) & 511) - 256), j = Math.min(jx, jy) - (c2 > .8 ? (c2 - .8) * 18 : 0);
    const v = tone[(x >> 9) + (y >> 9) * 2] * (.78 + a * .3 + (c - .5) * .2 + (n - .5) * .13); $.r = 130 * v; $.g = 129 * v; $.b = 124 * v; $.q = .84 + c * .12; $.h = (c - .5) * .6 + (n - .5) * 1.1 + a * 1.5;
    if (n > .985 && c > .4) { dim(1.35); $.h += .6; } if (c2 < .02) { dim(.62); $.h -= 1.4; } // камешки и раковины
    const t = I[i * 4 + 1] / 255; if (t) { to(34, 32, 31, t * (.5 + c * .7)); $.q -= t * .15; }
    const o = I[i * 4 + 2] / 255 * (.45 + a * .5 + c * .45); if (o > .3) { const k = sat((o - .3) * 5); to(26, 23, 21, k * .78); $.q += (.24 - $.q) * k; }
    if (j < 9) dim(.82 + j * .02); if (j < 2.6) { to(30, 29, 28, .9); $.h -= 5; $.q = .9; }
    const f = I[i * 4] / 255; if (f > .1) { to(28, 26, 24, f * .85); $.h -= f * 3; }
    const pf = at(F, x + 640, y + 700) + (c - .5) * .035 - $.h * .004 + (j < 6 ? .04 : 0), damp = sat((pf - .64) * 7), w = sat((pf - .8) * 34); // лужи собираются в низинах и швах
    dim(1 - damp * .4); $.q += (.42 - $.q) * damp * .8; if (w) { to(34, 37, 40, w * .5); $.h *= 1 - w; $.q += (.035 - $.q) * w; } }, { cav: .05 });
}

function floorLab(T) {
  const N = 1024, bolts = []; for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) for (const [a, e] of [[18, 18], [238, 18], [18, 238], [238, 238]]) bolts.push([1, 1.6, 3, i * 256 + a, k * 256 + e, i * 256 + a, k * 256 + e, 6]);
  const Z = stamp(N, bolts), I = ink(N, c => { c.fillStyle = '#d0a01e'; c.fillRect(534, 0, 22, N); c.fillRect(980, 0, 22, N); for (let y = 0; y < N; y += 64) { c.beginPath(); c.moveTo(560, y + 60); c.lineTo(560, y + 28); c.lineTo(592, y - 4); c.lineTo(592, y + 28); c.fill(); } word(c, 'Б-2', 650, 690, 110, 180, '#d0a01e', 8); });
  const grate = new Set([2, 8, 13]), slick = new Set([5, 7, 10]);
  return bake(T, N, N, (x, y, i) => { const px = x & 255, py = y & 255, pl = (x >> 8) + (y >> 8) * 4, a = at(F, x + 90, y + 400), c = at(G, x, y), n = at(W, x, y), sc = at(G, x * 7, y), v = .84 + a * .22 + (pl * 37 % 11) * .014 + (n - .5) * .08; $.r = 104 * v; $.g = 112 * v; $.b = 118 * v; $.h = 0; $.q = .42 + c * .2;
    const j = Math.min(px, py, 255 - px, 255 - py); let top = 0;
    if (grate.has(pl) && j > 26) { const u = (px - 27) % 20, w = (py - 27) % 67; if (u > 7 && w > 9) { $.r = 9; $.g = 10; $.b = 11; $.h = -7; $.q = .9; } else { $.h = 0; dim(1.08); } }
    else if (!slick.has(pl) && j > 10) { const cx = (px & 15) - 7.5, cy = (py & 15) - 7.5, o = ((px >> 4) + (py >> 4)) & 1; let u = (cx + cy) * .707, w = (cx - cy) * .707; if (o) { const s = u; u = w; w = s; } top = sat((1 - u * u / 46 - w * w / 5) * 1.8); $.h = top * 1.9; dim(.86 + top * .34); $.q -= top * .12; }
    else if (sc > .93) { dim(1.18); $.q -= .1; }
    const walk = at(F, x + 700, y + 100); if (walk > .6) { const k = sat((walk - .6) * 3); dim(1 + top * k * .25); $.q -= k * .1; }
    const A = I[i * 4 + 3] / 255; if (A && $.h > -5) { const k = A * sat((.8 - c * .55 - walk * .45 + (1 - top) * .16) * 7); to(I[i * 4], I[i * 4 + 1], I[i * 4 + 2], k * .9); $.q += (.6 - $.q) * k; }
    if (Z.id[i] && !($.h < -5)) { $.h = Z.H[i]; dim(1.12); const bx = (px > 128 ? 238 : 18) - px, by = (py > 128 ? 238 : 18) - py; if (Math.abs(bx + by) < 1.6 && Math.hypot(bx, by) < 4.5) { dim(.35); $.h -= 1; } } else if (j < 27) dim(Z.sh[i]);
    if (j < 2) { $.h -= 3; dim(.3); $.q = .8; } else if (j < 5) $.h -= .6;
    const ds = sat((a - .72) * 5) + sat((9 - j) * .05); to(48, 40, 32, ds * .55); $.q += ds * .2; if (at(F, x + 333, y + 850) > .93) { to(92, 52, 28, .45 * c); $.q += .25; } }, { metalness: .5, cav: .06 });
}

function floorDark(T) {
  const N = 1024, rn = rng(404), kind = Array.from({ length: 256 }, () => [rn(), rn() - .5, rn() - .5, rn()]), I = ink(N, c => { cracks(c, N, rng(8), 3, 26, 'rgb(255,0,0)'); c.globalCompositeOperation = 'lighter'; for (const [x, y, R] of [[300, 620, 130], [380, 700, 70], [820, 210, 90], [120, 140, 50]]) { const s = c.createRadialGradient(x, y, 0, x, y, R); s.addColorStop(0, 'rgb(0,255,0)'); s.addColorStop(1, 'rgb(0,0,0)'); c.fillStyle = s; c.fillRect(x - R, y - R, R * 2, R * 2); } }, '#000');
  return bake(T, N, N, (x, y, i) => { const tx = x >> 6, ty = y >> 6, u = x & 63, w = y & 63, K = kind[ty * 16 + tx], a = at(F, x + 50, y + 610), c = at(G, x, y), n = at(W, x, y), j = Math.min(u, w, 63 - u, 63 - w), dark = (tx + ty) & 1;
    if (dark) { $.r = 58; $.g = 74; $.b = 73; } else { $.r = 142; $.g = 146; $.b = 130; } dim(.86 + K[3] * .2 + (c - .5) * .12); $.q = .2 + c * .16; $.h = 2 + (K[1] * (u - 32) + K[2] * (w - 32)) * .07;
    const chip = c > .9 && j < 12 && K[3] > .4; if (K[0] < .055 || chip) { const v = .8 + c * .4 + (n - .5) * .2; $.r = 92 * v; $.g = 86 * v; $.b = 76 * v; $.h = -1.5 + c * 1.6 + n * .5; $.q = .95; } // плитка отбита, виден раствор
    else if (K[0] < .15) { const s = Math.abs((u - 32) * (K[1] > 0 ? 1 : -.8) + (w - 32) * (.4 + K[2]) + (c - .5) * 12); if (s < 1.3) { to(22, 21, 19, .85); $.h -= 2; } }
    if (j < 2) { $.r = 44; $.g = 40; $.b = 34; $.h = -.6 + c * .6; $.q = .9; } else if (j < 4) $.h -= .8;
    const f = I[i * 4] / 255; if (f > .1) { to(20, 19, 17, f * .85); $.h -= f * 2.4; }
    const dirt = sat((a - .42) * 1.7) + sat((10 - j) * .035); to(50, 43, 31, dirt * .62); $.q += dirt * .38;
    const s = I[i * 4 + 1] / 255 + (at(F, x + 420, y + 77) - .5) * .7; if (s > .42 && I[i * 4 + 1] > 8) { const k = sat((s - .42) * 9); to(50, 26, 16, k * .78); $.q += (.3 - $.q) * k; }
    const p = at(F, x + 800, y + 300), wet = sat((p - .84) * 30); dim(1 - sat((p - .7) * 6) * .25); if (wet) { $.h *= 1 - wet * .85; $.q += (.04 - $.q) * wet; to(22, 28, 28, wet * .4); } }, { cav: .05 });
}

function wallLab(T) {
  const N = 512, P = []; for (let k = 0; k < 16; k++) for (const y of [10, 160, 180, 500]) P.push([1, 2, 3, 16 + k * 32, y, 16 + k * 32, y, 3]); for (let y = 210; y < 490; y += 32) for (const x of [10, 246, 266, 502]) P.push([1, 2, 3, x, y, x, y, 3]);
  P.push([2, 9, 3, 0, 52, 512, 86], [3, 5, 4.5, -20, 102, 532, 102, 4.5], [4, 5, 4.5, -20, 114, 532, 114, 4.5]); for (const x of [40, 168, 296, 424]) P.push([5, 11, 2, x, 46, x + 14, 124]);
  P.push([5, 5, 3, 292, 330, 476, 432]); for (let y = 344; y < 424; y += 12) P.push([6, -6, 3, 304, y, 464, y + 6]);
  const Z = stamp(N, P), I = ink(N, c => { triangle(c, 72, 262, 30); word(c, 'ОПАСНО', 116, 262, 32, 104, '#1c2024', 0); word(c, 'НАПРЯЖЕНИЕ 6 КВ', 116, 282, 15, 104, '#1c2024', 0); word(c, 'СЕКТОР Б', 292, 262, 50, 176, '#2b4a5c', 4); c.fillStyle = '#c4682a'; c.fillRect(0, 446, 512, 12); word(c, '02', 40, 408, 90, 84, '#2b4a5c', 6); arrow(c, 176, 376, 26, Math.PI / 2, '#2b4a5c'); });
  return bake(T, N, N, (x, y, i) => { const t = Z.id[i], jx = Math.abs(((x + 128) & 255) - 128), jy = Math.min(Math.abs(y - 170), y, N - y), j = Math.min(y < 170 ? 99 : jx, jy), c = at(G, x + 40, y + 9); $.r = 142; $.g = 162; $.b = 174; $.h = 0;
    if (t) { $.h = Z.H[i]; if (t === 2) { $.r = 96; $.g = 106; $.b = 112; } else if (t === 3) { $.r = 26; $.g = 27; $.b = 30; } else if (t === 4) { $.r = 140; $.g = 56; $.b = 24; } else if (t === 5) { $.r = 82; $.g = 90; $.b = 95; } else if (t === 6) { $.r = 14; $.g = 15; $.b = 17; } }
    else { if (y > 458) { $.r = 58; $.g = 66; $.b = 72; } else if (y > 170 && x < 256) dim(.95); const A = I[i * 4 + 3] / 255; if (A) to(I[i * 4], I[i * 4 + 1], I[i * 4 + 2], A * sat((.93 - c) * 8) * .92); if (j < 2.2) { $.h -= 4; dim(.25); } else if (j < 5) $.h -= .8; $.h += (at(F, x, y) - .5) * 1.6; }
    if (t !== 6) steelWear(x, y, 611, 47, t === 1 ? .1 : j < 7 && !t ? .75 : t ? .2 : 0, -.085, 0); $.q = t === 3 || t === 4 ? .5 : $.q - .1;
    const s = at(D, x + 210, y + 30), st1 = sat((s - .7) * 2.6) * sat(((y + N - 170) % N) / N < .7 ? .8 : .3); to(62, 64, 62, st1 * .4); const mud = sat((y / N - .8) * 4.2) * (.4 + c * .6) + sat((9 - j) * .06); to(50, 50, 48, mud * .5); $.q += mud * .25; dim(Z.sh[i]);
  }, { metalness: .2 });
}

function wallDark(T) {
  const N = 512, P = []; for (const y of [64, 320]) for (const x of [64, 192, 320, 448]) P.push([1, -7, 4, x, y, x, y, 7]); const Z = stamp(N, P), rn = rng(66), I = ink(N, c => cracks(c, N, rn, 3, 20, '#000')), L = ink(N, c => { word(c, 'СЕКТОР 4', 60, 232, 50, 170, '#c9c2a8', 3); });
  return bake(T, N, N, (x, y, i) => { const c = at(G, x, y), n = at(W, x, y), a = at(F, x + 480, y + 120), w = at(F, x + 120 + (c * 14 | 0), y + 800 + (c * 14 | 0)), e = at(G, x + 400, y + 250), bd = y >> 7, by = y & 127, v = .8 + a * .3 + (c - .5) * .24 + (n - .5) * .12 + [.05, -.05, .02, -.07][bd];
    $.r = 116 * v; $.g = 117 * v; $.b = 112 * v; $.q = .9; $.h = (c - .5) * 2.2 + (n - .5) * .7; if (by < 2) { $.h -= 1.8; dim(.62); } if (e < .05) { $.h -= 2.4; dim(.6); }
    const f = I[i * 4 + 3] / 255, m = w * .74 + e * .26 + (f > .2 ? .07 : 0) + (by < 4 ? .05 : 0); // краска отстаёт от трещин и швов
    if (m < .76) { const k = .8 + a * .26 + (c - .5) * .1; $.r = 70 * k; $.g = 116 * k; $.b = 124 * k; $.q = .44 + c * .2; $.h = $.h * .35 + 1.6; const A = L[i * 4 + 3] / 255; if (A) to(L[i * 4], L[i * 4 + 1], L[i * 4 + 2], A * sat((1.02 - e) * 5) * .55); if (m > .73) { $.h += (m - .73) * 60; dim(1 + (m - .73) * 6); } if (c > .965) { to(150, 144, 122, .7); $.h -= .8; } }
    else if (m < .782) { $.r = 150; $.g = 148; $.b = 132; dim(.82 + c * .25); $.h = $.h * .6 + .7; $.q = .7; }
    else if (m < .8) dim(.72);
    if (Z.id[i]) { $.h += Z.H[i]; to(24, 22, 20, .75); } const dx = Math.abs(((x + (c * 5 | 0)) & 127) - 66), dy = ((y - 68) & 255) / 150; if (dx < 7 && dy < 1) to(112, 58, 28, (1 - dy) * (1 - dx / 7) * .75);
    if (f > .15) { to(24, 22, 20, f * .8); $.h -= f * 2.4; } const s = at(D, x + 333, y + 200), k = sat((s - .62) * 2.4); dim(1 - k * .28); $.q -= k * .22; if (a > .8) to(46, 56, 36, (a - .8) * 2.2); }, { cav: .05 });
}

// мешок: шар с развёрткой по кругу. Картинка накрывает половину круга (повтор 2), края картинки это зашитые концы мешка, верх это верх
function sandbag(T) {
  const X = 512, Y = 256;
  const m = bake(T, X, Y, (x, y) => { const c = at(G, x, y), a = at(F, x, y + 60), n = at(W, x, y), fold = at(F, x * 2 + 90, y * 3 + 400), z = Math.min(x, X - x), pull = z < 130 ? Math.sin(y * .21 + a * 9) * (1 - z / 130) : 0; // к концам ткань собрана в сборку
    const wx = x + (a * 6 | 0), wy = y + (fold * 5 | 0), o = ((wx >> 2) + (wy >> 2)) & 1, u = (wx & 3) - 1.5, w = (wy & 3) - 1.5, t = o ? 1 - u * u * .4 : .9 - w * w * .4; // нити через одну
    const v = .72 + t * .16 + (a - .5) * .22 + (n - .5) * .24 + (fold - .5) * .14 + pull * .1 + ((wy >> 2) * 37 % 11 + (wx >> 2) * 53 % 13) * .006; $.r = 160 * v; $.g = 147 * v; $.b = 118 * v; $.h = t * .6 + fold * 4.5 + pull * 3.4 + (c - .5) + n * .4; $.q = .97;
    if (z < 24) { $.h += Math.cos(z / 24 * 1.57) * 5; dim(.86); if (z > 11 && z < 19 && y % 18 < 10) { $.r = 186; $.g = 174; $.b = 144; $.h += 1.6; } if (z < 2) { dim(.5); $.h -= 3; } }
    const s = Math.abs(y - 124 - Math.sin(x / X * 12.566) * 3); if (s < 9) { $.h += 5 - s * .55; if (s < 2.4) dim(x % 20 < 12 ? 1.22 : .7); } // боковой шов
    const dirt = sat((y / Y - .55) * 2.4) * .8 + sat((a - .7) * 2.2); to(66, 52, 36, sat(dirt) * .62); if (c > .96 && a > .5) to(44, 36, 27, .45); }, { cav: .05 });
  for (const k of ['map', 'normalMap', 'roughnessMap']) m[k].repeat.x = 2; return m;
}

function gate(T) {
  const N = 512, P = [[1, 6, 4, 0, 0, 512, 20], [1, 6, 4, 0, 492, 512, 512], [1, 5, 3, 8, 136, 244, 152], [1, 5, 3, 268, 136, 504, 152], [1, 5, 3, 8, 366, 244, 382], [1, 5, 3, 268, 366, 504, 382], [3, -9, 3, 253, 20, 259, 492]];
  for (const x of [0, 240, 260, 500]) P.push([1, 6, 4, x, 20, x + 12, 492]); for (const y of [10, 144, 374, 502]) for (let x = 24; x < 512; x += 58) P.push([2, 9, 4, x, y, x, y, 4]); for (const x of [214, 298]) P.push([2, 11, 5, x, 226, x, 296, 5], [1, 7, 3, x - 9, 214, x + 9, 230], [1, 7, 3, x - 9, 292, x + 9, 308]);
  const Z = stamp(N, P), dn = dents(N, rng(77), 5, 7), I = ink(N, c => { hazard(c, 20, 116, 128, '#16150f', '#d8a318'); hazard(c, 382, 110, 128, '#16150f', '#d8a318'); word(c, 'ШЛЮЗ', 34, 268, 66, 152, '#cfc9b4', 5); word(c, '07', 332, 306, 120, 140, '#cfc9b4', 9); word(c, 'НЕ СТОЯТЬ В ПРОЁМЕ', 34, 296, 18, 152, '#cfc9b4', 0); });
  return bake(T, N, N, (x, y, i) => { const t = Z.id[i]; $.r = 70; $.g = 77; $.b = 80; $.h = dn[i]; let p = 1; if (!t && y > 152 && y < 366) { p = sat((Math.abs((y - 152) % 42.8 / 42.8 - .5) * 2 - .25) * 5); $.h += p * 3.4; dim(.84 + p * .16); }
    if (t) { $.h = Z.H[i]; if (t === 2) { $.r = 122; $.g = 124; $.b = 122; } else if (t === 1) { $.r = 54; $.g = 58; $.b = 60; } } else { const A = I[i * 4 + 3] / 255; if (A) to(I[i * 4], I[i * 4 + 1], I[i * 4 + 2], A * sat((.92 - at(G, x + 170, y + 20)) * 6) * .95); }
    if (t === 3) { $.r = $.g = $.b = 10; $.q = .9; } else steelWear(x, y, 230, 870, t ? .7 : p * .1, -.02, sat((at(D, x + 400, y) - .55 - (y % 256) / 420) * 3) * .5);
    const sc = at(G, x, y * 9); if (!t && sc > .95 && at(F, x, y) > .5) { dim(1.35); $.q = .4; } dim(Z.sh[i]); const mud = sat((y / N - .76) * 3.4) * at(F, x + 90, y + 300); to(54, 45, 36, mud * .75); $.q += mud * .2; }, { metalness: .25 });
}

function crane(T) {
  const N = 256, P = [[1, 6, 3, 0, 0, 256, 22], [1, 6, 3, 0, 234, 256, 256], [1, 5, 3, 0, 22, 12, 234], [1, 5, 3, 128, 22, 140, 234]]; for (let x = 8; x < 256; x += 16) for (const y of [11, 245, 32, 224]) P.push([2, y === 11 || y === 245 ? 9 : 3, 3, x, y, x, y, 3]);
  const Z = stamp(N, P), I = ink(N, c => word(c, 'КРАН 3', 28, 144, 40, 90, '#d8cdb4', 3));
  return bake(T, N, N, (x, y, i) => { const t = Z.id[i]; $.r = 134; $.g = 54; $.b = 42; $.h = Z.H[i]; to(180, 124, 106, at(F, x + 60, y + 500) * .26); const A = I[i * 4 + 3] / 255; if (A && !t) to(I[i * 4], I[i * 4 + 1], I[i * 4 + 2], A * sat((.95 - at(G, x, y + 60)) * 8) * .85);
    steelWear(x, y, 150, 420, t ? .8 : 0, .04, y > 22 && y < 234 ? sat((at(D, x + 90, y) * 1.1 - .4 - (y - 22) / N * .8) * 3.2) * .85 : .15); dim(Z.sh[i]); }, { metalness: .15 });
}

// стены базы выше портовых: 3,2 м против 2,6 м. Растягиваем рисунок, чтобы сверху не вылезал обрезок следующего ряда
const tall = f => T => { const m = f(T); for (const k of ['map', 'normalMap', 'roughnessMap']) m[k].repeat.y = 2.6 / 3.2; return m; };

export function makeSurfaces(T) {
  fields(); const o = {}, lazy = (k, f) => { let v; Object.defineProperty(o, k, { enumerable: true, get: () => v ??= f(T) }); };
  lazy('container', () => PAINT.map((_, v) => container(T, v)));
  for (const f of [doors, floor, floorLab, floorDark, sandbag, crane]) lazy(f.name, f); for (const f of [wallLab, wallDark, gate]) lazy(f.name, tall(f));
  return o;
}
