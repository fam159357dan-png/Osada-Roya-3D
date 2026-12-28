/* Выстрелы, взрывы, снаряды, мелкие частицы и следы. Все текстуры рисуются здесь же, файлов с картинками нет. */
const TAU = Math.PI * 2, rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), step = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = step(0, 1, x - i), v = step(0, 1, y - j); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
const fbm = (x, y) => noise(x, y) * .5 + noise(x * 2.1 + 7, y * 2.1 + 3) * .27 + noise(x * 4.3 + 1, y * 4.3 + 9) * .15 + noise(x * 8.7, y * 8.7) * .08;

/* ---------- рисунки: x, y от -1 до 1, ответ [яркость или цвет, прозрачность] ---------- */
const cloud = q => (x, y) => { const den = (X, Y) => clamp((1 - Math.hypot(X, Y)) * 1.9 - fbm(X * 2.3 + q, Y * 2.3 + q) * 1.25 + .12), a = den(x, y); return [clamp(.62 + (a - den(x - .10, y + .16)) * 1.5 + (fbm(x * 5 + q, y * 5) - .5) * .35, .2, 1), step(0, .75, a)]; };
const chip = q => (x, y) => { const t = Math.atan2(y, x), k = Math.floor((t / TAU + .5) * 6), R = .45 + hash(k, q) * .42, f = Math.abs(((t / TAU + .5) * 6) % 1 - .5); return [.35 + hash(k + 3, q) * .6 + (fbm(x * 6 + q, y * 6) - .5) * .4, Math.hypot(x, y) < R * (1 - f * .25) ? 1 : 0]; };
const star = (x, y, n, thin, q = 0) => { const d = Math.hypot(x, y), t = Math.atan2(y, x), k = Math.floor((t / TAU + .5) * n), s = Math.abs(((t / TAU + .5) * n) % 1 - .5) * 2, L = .55 + hash(k, q) * .45; return clamp(1 - d / L) * clamp(1 - s * (thin * d + .25)); };
const DRAW = [
  (x, y) => { const a = clamp(1 - Math.hypot(x, y)); return [1, a * a * (1.5 - .5 * a)]; },                                    // 0 свет
  cloud(3.1), cloud(11.7),                                                                                                    // 1, 2 клубы дыма
  (x, y) => { const h = (y + 1) / 2, sway = (fbm(3, h * 3) - .5) * .7 * h, w = .62 * Math.pow(1 - h, .6) * step(0, .16, h) + .02, e = clamp(1 - Math.abs(x - sway) / w - (fbm(x * 4, h * 4 - 2) - .35) * .9); return [.45 + .75 * e, step(0, .5, e)]; }, // 3 язык пламени
  (x, y) => { const r = Math.hypot(x, y), n = fbm(x * 3.1 + 5, y * 3.1 + 5), v = Math.abs(noise(x * 4 + 2, y * 4 + 8) - .5) * 2, a = clamp((1 - r) * 2.1 - n * 1.15); return [clamp(.25 + (1 - v) * .75 + (.5 - r) * .5, .1, 1.15), step(0, .55, a)]; }, // 4 огненный шар
  (x, y) => { const w = .05 + .09 * step(-1, .8, x), a = Math.exp(-(y * y) / (w * w)) * step(-1, .75, x) * (1 - step(.82, 1, x)); return [.7 + .5 * step(0, .9, x), a]; }, // 5 росчерк искры и пули, голова справа
  (x, y) => { const d = Math.hypot(x, y); return [1.1, clamp(star(x, y, 7, 3.2, 4) * 1.5 + Math.pow(clamp(1 - d * 1.7), 1.5))]; },   // 6 вспышка у ствола
  chip(2), chip(8),                                                                                                           // 7, 8 осколки
  (x, y) => { let m = 0; for (const [a, b, r, k] of [[.52, 0, .20, 1.7], [.12, .05, .12, 2.6], [-.22, -.06, .09, 3], [-.52, .07, .06, 2.4], [-.80, -.02, .035, 2], [.30, .34, .055, 1.4], [-.10, -.36, .045, 1.4]]) { const X = (x - a) / k, Y = y - b; m += r * r / (X * X + Y * Y + .0008); } return [.5 + clamp((x + y) * -.2 + .25) + (Math.hypot((x - .56) * .8, y + .07) < .06 ? .9 : 0), step(.85, 1.25, m)]; }, // 9 капли крови вдоль полёта, голова справа
  (x, y) => { const e = Math.hypot(x, y) + (fbm(x * 2.2 + 4, y * 2.2) - .5) * .55; return [.58 + .2 * (y - x) + .25 * noise(x * 5, y * 5) + .8 * (1 - step(.05, .22, Math.hypot(x + .24, y - .26))), 1 - step(.60, .78, e)]; }, // 10 капля кислоты
  (x, y) => { const d = Math.hypot(x, y), t = (Math.atan2(y, x) / TAU * 6 + 6.5) % 1 - .5, arm = Math.abs(t) * d * 1.05, sub = Math.abs(((d * 4.2 + Math.abs(t) * 3) % 1) - .5); return [.75 + .4 * (1 - d), d < .92 ? clamp(step(.09, .02, arm) || 0) + clamp((1 - d * 2.6)) + (arm < .3 * (1 - d) && sub < .13 ? .8 : 0) : 0]; }, // 11 ледышка
  (x, y) => { const body = Math.abs(y) < .26 && x > -.8 && x < .72, rim = Math.abs(y) < .33 && x >= -.9 && x < -.74, l = .35 + .75 * Math.exp(-((y - .09) ** 2) / .012) + .15 * (y + .3); return [body && x > .6 ? .18 : rim ? l * .8 : l, body || rim ? 1 : 0]; }, // 12 гильза
  (x, y) => { const d = Math.hypot(x, y), c = Math.exp(-Math.abs(x) * 22) * (1 - Math.abs(y)) + Math.exp(-Math.abs(y) * 22) * (1 - Math.abs(x)); return [1.1, clamp(c * step(1, .3, d) + Math.pow(clamp(1 - d * 2.2), 2) * 1.3)]; }, // 13 звезда салюта
  (x, y) => { const a = Math.abs(x), b = Math.abs(y), k = (a < .24 && b < .72) || (b < .24 && a < .72); return [k ? 1 : .8, k ? 1 : clamp(1 - Math.hypot(x, y)) * .35]; }, // 14 лечение
  (x, y) => { const d = Math.hypot(x, y); return [.7 + .6 * noise(x * 6, y * 6), clamp((.55 - d) * 5) + clamp(1 - d) ** 3 * .4]; },  // 15 уголёк
];
const MARKS = [
  (x, y) => { const d = Math.hypot(x, y), t = Math.atan2(y, x), ray = noise(t * 7 + 20, d * 1.5) * .55 + fbm(x * 4, y * 4) * .5; return [.10 + .25 * fbm(x * 9, y * 9) * step(.1, .5, d), clamp((1 - d) * 1.7 - ray * .75) * .9]; }, // 0 копоть
  (x, y) => { let m = 0; for (let i = 0; i < 15; i++) { const t = hash(i, 1) * TAU, r = i ? .25 + hash(i, 2) * .6 : 0, s = i ? .05 + hash(i, 3) * .10 : .34; m += s * s / ((x - Math.cos(t) * r) ** 2 + (y - Math.sin(t) * r) ** 2 + .001); } return [.6 + .5 * fbm(x * 5, y * 5), step(.8, 1.1, m - Math.max(0, Math.hypot(x, y) - .8) * 6) * .85]; }, // 1 пятно крови или слизи
  (x, y) => { const d = Math.hypot(x, y), t = Math.atan2(y, x), e = .30 + .10 * noise(t * 3 + 9, 1), c = Math.abs(noise(t * 5, 4) - .5) * 2; return d < e * .55 ? [.02, 1] : d < e ? [.55 + .4 * noise(x * 14, y * 14), .95] : [.12, clamp((1 - d) * .45) + (c < .10 && d < .85 ? .5 * (1 - d) : 0)]; }, // 2 дыра от пули
  (x, y) => { const d = Math.hypot(x, y); return [.12 + .2 * fbm(x * 8, y * 8), clamp((1 - d) * 1.5 - fbm(x * 5 + 2, y * 5) * .8)]; }, // 3 ожог на стене
];
function atlas(T, list, n, N) {
  const S = n * N, d = new Uint8Array(S * S * 4);
  list.forEach((f, k) => { for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = (i + .5) / N * 2 - 1, y = (j + .5) / N * 2 - 1, [l, a] = f(x * 1.04, y * 1.04), o = ((Math.floor(k / n) * N + j) * S + (k % n) * N + i) * 4; d[o] = d[o + 1] = d[o + 2] = clamp(l / 1.25) * 255; d[o + 3] = (i && j && i < N - 1 && j < N - 1 ? clamp(a) : 0) * 255; } });
  const t = new T.DataTexture(d, S, S); t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}

/* ---------- виды частиц: t рисунки, g тяжесть (м/с²), v рост, s вращение, d торможение, b отскок, m: 1 вдоль полёта, 2 видна вплотную, 3 плотный огонь (закрывает фон) ---------- */
export const K = { glow: 0, smoke: 1, flame: 2, blood: 3, chip: 4, streak: 5, muzzle: 6, ice: 7, acid: 8, star: 9, shell: 10, heal: 11, ember: 12, ball: 13 };
const KIND = [
  { t: [0], g: -4, add: 1 }, { t: [1, 2], g: .25, v: .6, s: .7, d: 1.6, a: .62, in: .12 }, { t: [3, 4], g: 2.2, v: 1.1, s: 1.2, d: 1.2, add: 1, m: 3 },
  { t: [9], g: -9, m: 1 }, { t: [7, 8], g: -9.8, s: 14, b: .35 }, { t: [5], g: -7, add: 1, b: .4, m: 1, d: .8 }, { t: [6], g: 0, add: 1, m: 2 },
  { t: [11], g: -1.4, s: 3, d: 1.5, add: 1 }, { t: [10], g: -5, v: .3 }, { t: [13], g: -1.6, s: 2, d: 1.9, add: 1 }, { t: [12], g: -9.8, s: 17, b: .38, m: 2 },
  { t: [14], g: .5, d: 1 }, { t: [15], g: .7, add: 1, d: .6, w: 2.4 }, { t: [4], g: .9, v: 1.7, s: 1.1, d: 3, add: 1, m: 3 },
];

// PX, PY: место и высота на экране; slab: высота перекрытия над точкой, там лежат частицы второго этажа
export function makeFx(T, scene, U, PX, PY, slab, gy = () => 0) {
  const NP = 2400, tex = atlas(T, DRAW, 4, 128), geo = new T.BufferGeometry(), A = {}, vel = new Float32Array(NP * 3), life = new Float32Array(NP), full = new Float32Array(NP), kind = new Uint8Array(NP), spin = new Float32Array(NP), base = new Float32Array(NP * 3), gnd = new Float32Array(NP); let at = 0, hold = 0; // hold: через сколько секунд частица появится
  for (const [k, n] of [['position', 3], ['aC', 4], ['aS', 1], ['aT', 3], ['aV', 3]]) geo.setAttribute(k, A[k] = new T.BufferAttribute(k === 'aV' ? vel : new Float32Array(NP * n), n).setUsage(T.DynamicDrawUsage));
  const mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { uP: { value: 600 }, uA: { value: 1.7 }, uL: { value: 1 }, map: { value: tex } },
    vertexShader: `attribute vec4 aC;attribute float aS;attribute vec3 aT,aV;varying vec4 c;varying vec2 cell,cs;varying float den;uniform float uP,uA;
      void main(){c=aC;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;float r=aT.y;
      if(aT.z>.5&&aT.z<1.5){vec4 q=projectionMatrix*modelViewMatrix*vec4(position+aV*.01,1.);vec2 d=(q.xy/q.w-gl_Position.xy/gl_Position.w)*vec2(uA,1.);r=atan(d.y,d.x);}
      den=aT.z>2.5?.8:0.;if(aT.z<1.5||aT.z>2.5)c.a*=smoothstep(.5,2.6,-p.z);cs=vec2(cos(r),sin(r));cell=vec2(mod(aT.x,4.),floor(aT.x/4.));gl_PointSize=min(420.,aS*uP/max(.3,-p.z));}`,
    fragmentShader: `uniform sampler2D map;uniform float uL;varying vec4 c;varying vec2 cell,cs;varying float den;
      void main(){vec2 q=gl_PointCoord-.5;q.y=-q.y;q=vec2(q.x*cs.x+q.y*cs.y,q.y*cs.x-q.x*cs.y);if(max(abs(q.x),abs(q.y))>.495)discard;
      vec4 t=texture2D(map,(cell+q+.5)*.25);float k=t.a*abs(c.a);if(k<.01)discard;vec3 col=c.rgb*t.rgb*1.25;gl_FragColor=c.a<0.?vec4(col*k*uL,k):vec4(col*k,k*den);}` });
  const pts = new T.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 5; scene.add(pts);
  const hue = {}, rgb = c => c.isColor ? [c.r, c.g, c.b] : hue[c] ??= (() => { const o = {}; new T.Color(c).getRGB(o, T.SRGBColorSpace); return [o.r, o.g, o.b]; })();

  // x, y в единицах правил, h в метрах; скорость: vx, vy в единицах, vh в метрах за секунду
  function spark(x, h, y, vx, vh, vy, t, size, col, k = 0) {
    const i = at = (at + 1) % NP, q = KIND[k], c = rgb(col); const X9 = PX(x), hl = gy(x, y), H9 = h + PY(x) + (h < hl ? hl : 0), top = slab(X9, y * U); gnd[i] = hl || (top && H9 > top - .3 ? top : 0); A.position.setXYZ(i, X9, H9, y * U); vel[i * 3] = vx * U; vel[i * 3 + 1] = vh; vel[i * 3 + 2] = vy * U;
    full[i] = t; life[i] = t + hold; kind[i] = k; spin[i] = (q.s || 0) * rnd(-1, 1); base.set(c, i * 3); A.aS.setX(i, size); A.aT.setXYZ(i, q.t[Math.random() * q.t.length | 0], k === K.flame ? rnd(-.5, .5) : q.m === 1 ? 0 : rnd(TAU), q.m || 0); A.aC.setXYZW(i, ...c, hold ? 0 : q.in ? -.02 : q.add ? 1 : -1);
  }
  function puff(x, y, n, col, v, size, h = 1, k = 0) { for (let i = 0; i < Math.min(n, 40); i++) { const a = rnd(TAU), s = v * Math.random(); spark(x, h, y, Math.cos(a) * s, rnd(v * U * .8), Math.sin(a) * s, rnd(.35, .75), size * rnd(.5, 1.5), col, k); } }

  function stepAll(dt) {
    const { position: P, aC: C, aS: S, aT: R } = A;
    for (let i = 0; i < NP; i++) {
      if (life[i] <= 0) continue; const l = life[i] -= dt; if (l <= 0) { S.setX(i, 0); continue; } if (l > full[i]) continue;
      const q = KIND[kind[i]], k = l / full[i], j = i * 3, f = q.d ? Math.exp(-q.d * dt) : 1; let y = P.getY(i);
      vel[j] *= f; vel[j + 2] *= f; vel[j + 1] = vel[j + 1] * f + q.g * dt; if (q.w) { vel[j] += rnd(-q.w, q.w) * dt * 4; vel[j + 2] += rnd(-q.w, q.w) * dt * 4; }
      y += vel[j + 1] * dt; if (y < gnd[i] + .03) { y = gnd[i] + .03; if (q.b) { vel[j + 1] = Math.abs(vel[j + 1]) * q.b; vel[j] *= .55; vel[j + 2] *= .55; spin[i] *= .4; } else if (kind[i] === K.blood) life[i] = Math.min(l, .05); }
      P.setXYZ(i, P.getX(i) + vel[j] * dt, y, P.getZ(i) + vel[j + 2] * dt); if (spin[i]) R.setY(i, R.getY(i) + spin[i] * dt); if (q.v) S.setX(i, S.getX(i) * (1 + dt * q.v));
      const r = base[j], g = base[j + 1], b = base[j + 2];
      if (kind[i] === K.flame) { if (k > .66) C.setXYZW(i, 1, .58, .18, .5); else if (k > .28) C.setXYZW(i, .95 * k + .25, .52 * k, .03, .75 * k + .1); else { if (R.getX(i) > 2) R.setX(i, 1 + (i & 1)); C.setXYZW(i, .10, .09, .085, -k * 1.7); } }
      else if (kind[i] === K.ball) { const w = clamp((k - .8) / .2); C.setXYZW(i, r + (1 - r) * w, g * (.35 + .65 * k) + (1 - g) * w * .85, b * k + (1 - b) * w * .6, Math.min(1, k * 1.7) * .8); }
      else if (q.add) C.setW(i, kind[i] === K.star ? k * (.6 + .4 * Math.sin(l * 40 + i)) + .02 : k);
      else C.setW(i, -(q.a || 1) * (q.in ? Math.min(1, (1 - k) / q.in) * k : Math.min(1, k * 3)) - .001);
    }
    for (const k in A) A[k].needsUpdate = true;
  }

  /* ---------- следы: копоть, пятна, дыры от пуль ---------- */
  const NM = 180, mt = new Float32Array(NM), mc = new Float32Array(NM * 4), plane = new T.PlaneGeometry(1, 1); let mi = 0, mn = 0;
  plane.setAttribute('iT', new T.InstancedBufferAttribute(mt, 1)); plane.setAttribute('iC', new T.InstancedBufferAttribute(mc, 4));
  const mm = new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { uL: { value: 1 }, map: { value: atlas(T, MARKS, 2, 128) } },
    vertexShader: 'attribute float iT;attribute vec4 iC;varying vec4 c;varying vec2 u;void main(){vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;c=iC;c.a*=1.-smoothstep(22.,45.,-p.z);u=(vec2(mod(iT,2.),floor(iT/2.))+uv)*.5;}',
    fragmentShader: 'uniform sampler2D map;uniform float uL;varying vec4 c;varying vec2 u;void main(){vec4 t=texture2D(map,u);float a=t.a*c.a;if(a<.02)discard;gl_FragColor=vec4(c.rgb*t.rgb*1.25*uL,a);}' });
  const marks = new T.InstancedMesh(plane, mm, NM), M = new T.Matrix4(), Q = new T.Quaternion(), Q2 = new T.Quaternion(), P = new T.Vector3(), S = new T.Vector3(), Z = new T.Vector3(0, 0, 1), N = new T.Vector3(), X1 = new T.Vector3(1, 0, 0); marks.count = 0; marks.frustumCulled = false; marks.renderOrder = 1; scene.add(marks);
  // n: нормаль поверхности (в осях сцены)
  function mark(x, h, y, nx, nh, ny, size, t, col = '#ffffff', a = 1) {
    if (nh === 1 && !h) h = gy(x, y); const i = mi; mi = (mi + 1) % NM; marks.count = mn = Math.max(mn, i + 1); N.set(nx, nh, ny); Q.setFromUnitVectors(Z, N).multiply(Q2.setFromAxisAngle(Z, rnd(TAU))); const e = (nh ? .012 : .05) + (i % 9) * .0012; /* стена ребристая, след лежит поверх рёбер */
    marks.setMatrixAt(i, M.compose(P.set(PX(x) + nx * e, h + PY(x) + nh * e, y * U + ny * e), Q, S.setScalar(size))); mt[i] = t; mc.set([...rgb(col), a], i * 4); marks.instanceMatrix.needsUpdate = plane.attributes.iT.needsUpdate = plane.attributes.iC.needsUpdate = true;
  }

  /* ---------- волна по земле ---------- */
  const ringT = (() => { const n = 128, d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { const x = (i % n) / 63.5 - 1, y = (i / n | 0) / 63.5 - 1, r = Math.hypot(x, y), a = Math.exp(-(((r - .84) / .07) ** 2)) + .35 * step(.35, .84, r) * (r < .84 ? 1 : 0) * fbm(Math.atan2(y, x) * 4 + 9, r * 3); d.set([255, 255, 255, clamp(a) * 255], i * 4); } const t = new T.DataTexture(d, n, n); t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; return t; })();
  const waves = Array.from({ length: 5 }, () => { const m = new T.Mesh(new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: ringT, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false })); m.visible = false; m.renderOrder = 2; scene.add(m); return { m, t: 9, d: 1, r: 1 }; }); let wi = 0;
  function wave(x, y, r, col, d = .38) { const w = waves[wi = (wi + 1) % waves.length]; w.t = 0; w.d = d; w.r = r * U; w.m.position.set(PX(x), .06 + PY(x) + gy(x, y), y * U); w.m.material.color.set(col); }

  // Взрыв: r в единицах правил, h в метрах. look: fire обычный, nova плазма, salute фейерверк
  function boom(x, y, h, r, look = 'fire', col = '#ff8a2a') {
    const R = Math.max(1, r * U), dir = (v, up = 1) => { const a = rnd(TAU), z = Math.acos(rnd(-.15, 1)), s = v * rnd(.45, 1) / U; return [Math.cos(a) * Math.sin(z) * s, Math.cos(z) * v * up * rnd(.4, 1), Math.sin(a) * Math.sin(z) * s]; };
    const many = (n, k, v, t, size, c, up) => { for (let i = 0; i < n; i++) { const [a, b, d] = dir(v, up); spark(x, h, y, a, b, d, t * rnd(.6, 1.2), size * rnd(.6, 1.3), Array.isArray(c) ? c[i % c.length] : c, k); } };
    spark(x, h, y, 0, 0, 0, .11, R * 2.6, '#fff1d0', K.glow); spark(x, h, y, 0, 0, 0, .09, R * 1.5, '#ffe3b0', K.muzzle);
    if (look === 'salute') { many(26, K.star, 7.5, .85, .24, [col, '#fff2c8', col]); many(8, K.streak, 9, .35, .5, col); many(3, K.smoke, .7, .9, .5, '#77736e'); return; }
    if (look === 'nova') { many(7, K.ball, 2.2, .36, R * .55, '#2dff9a'); many(16, K.streak, 9, .4, .55, '#9dffcf'); many(8, K.ember, 2.5, .8, .10, '#5dffa0'); wave(x, y, r, '#3dffa4'); if (h < 1.2) mark(x, 0, y, 0, 1, 0, R * .9, 0, '#7dffc0', .7); return; }
    many(10, K.ball, R * 1.7, .55, R * .7, '#ff7418'); many(6, K.flame, R * 1.2, .75, R * .42, col); hold = .2; many(9, K.smoke, R * .7, 1.9, R * .62, '#5d564f', 1.5); hold = 0; many(16, K.streak, 11, .55, .7, '#ffc05a'); many(12, K.chip, 7, 1.1, .13, ['#5d554c', '#3b3733', '#7a6f62']); many(12, K.ember, 3.2, 1.7, .075, '#ff8a3a', 1.4);
    if (h < 1.8) { for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + rnd(.4); spark(x, .15, y, Math.cos(a) * R * 1.6 / U, .1, Math.sin(a) * R * 1.6 / U, .9, R * .34, '#8a7d6d', K.smoke); } wave(x, y, r * 1.15, '#ffb066'); mark(x, 0, y, 0, 1, 0, R * 1.35, 0, '#ffffff', .95); }
  }
  // Вспышка у ствола: точка в метрах, направление в единицах правил
  function muzzle(m, vx, vh, vy, look, size = 1) {
    const L = Math.hypot(vx, vy) || 1, ux = vx / L, uy = vy / L, X = m.x / U, Y = m.z / U, c = look === 'blaster' ? '#6fe6ff' : look === 'nova' ? '#7dffb8' : look === 'rail' ? '#c3a6ff' : '#ffcf7a';
    spark(X + ux * 3, m.y, Y + uy * 3, 0, 0, 0, .08, .42 * size * rnd(.8, 1.2), c, K.muzzle); spark(X + ux * 7, m.y, Y + uy * 7, ux * 60, 0, uy * 60, .05, .5 * size, c, K.glow);
    if (c !== '#ffcf7a') return; for (let i = 0; i < 3 * size; i++) spark(X, m.y, Y, ux * rnd(150, 330) + rnd(-50, 50), rnd(-.6, 1.4), uy * rnd(150, 330) + rnd(-50, 50), rnd(.06, .16), .22, '#ffd58a', K.streak);
    if (Math.random() < .5 * size) spark(X + ux * 8, m.y, Y + uy * 8, ux * 45, .3, uy * 45, .5, .16 * size, '#8f8a84', K.smoke);
  }
  const shell = (m, vx, vy, big) => { const L = Math.hypot(vx, vy) || 1, ux = vx / L, uy = vy / L, X = m.x / U - ux * 20, Y = m.z / U - uy * 20; spark(X, m.y, Y, -uy * rnd(50, 90), rnd(1.4, 2.4), ux * rnd(50, 90), 1.1, big ? .06 : .036, big ? '#c2412c' : '#e0a83e', K.shell); };
  // Пуля попала в твёрдое: n нормаль стены, либо null, если это земля или воздух
  function impact(x, h, y, n, col, wall) {
    const [nx, nh, ny] = n || [0, 1, 0], energy = col !== null;
    for (let i = 0; i < 6; i++) spark(x, h, y, (nx * rnd(2, 5) + rnd(-2, 2)) / U, nh * 3 + rnd(-.5, 2.4), (ny * rnd(2, 5) + rnd(-2, 2)) / U, rnd(.12, .34), .30, col || '#ffd58a', K.streak);
    spark(x, h, y, 0, 0, 0, .06, .5, col || '#ffe2a8', K.glow); for (let i = 0; i < 2; i++) spark(x, h, y, nx * rnd(20, 60), .3, ny * rnd(20, 60), rnd(.4, .8), .2, wall ? '#8b8078' : '#9a8a72', K.smoke);
    if (!energy) for (let i = 0; i < 3; i++) spark(x, h, y, (nx * 2 + rnd(-1.4, 1.4)) / U, rnd(.4, 2.2), (ny * 2 + rnd(-1.4, 1.4)) / U, .7, .045, wall ? '#6b625a' : '#a08c68', K.chip);
    if (wall) mark(x, h, y, nx, nh, ny, energy ? .4 : .24, energy ? 3 : 2, '#ffffff', 1);
  }

  /* ---------- трассы пуль: три плоскости с рисунком, голова светится ---------- */
  const uvOf = (t, u, v) => [(t % 4 + .02 + u * .96) / 4, (Math.floor(t / 4) + .02 + v * .96) / 4], pos = [], uvs = [], idx = [];
  for (const [t, c] of [[5, [[-.5, -.5, 0], [.5, -.5, 0], [.5, .5, 0], [-.5, .5, 0]]], [5, [[-.5, 0, -.5], [.5, 0, -.5], [.5, 0, .5], [-.5, 0, .5]]], [0, [[.38, -.42, -.42], [.38, .42, -.42], [.38, .42, .42], [.38, -.42, .42]]]]) { const o = pos.length / 3; c.forEach((p, i) => { pos.push(...p); uvs.push(...uvOf(t, i === 1 || i === 2 ? 1 : 0, i > 1 ? 1 : 0)); }); idx.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  const traceG = new T.BufferGeometry(); traceG.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); traceG.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2)); traceG.setIndex(idx);
  const traceM = new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false });

  /* ---------- снаряды: точёное тело вдоль x, оперение, цвет, металл, шероховатость в вершинах ---------- */
  function turned(rows, fins = [], seg = 14) {
    const p = [], n = [], c = [], r = [], ix = [], put = (a, b, col, gl, me, ro) => { p.push(...a); n.push(...b); const g = .82 + .3 * noise(a[0] * 90, (a[1] + a[2]) * 90); c.push(...rgb(col).map(v => clamp(v * g) * 255), gl * 255); r.push(me * 255, ro * 255, 0, 0); return p.length / 3 - 1; };
    for (let i = 0; i + 1 < rows.length; i++) { const [x0, r0, col, me = 0, ro = .6, gl = 0] = rows[i], [x1, r1] = rows[i + 1], l = Math.hypot(x1 - x0, r1 - r0) || 1, nx = (r0 - r1) / l, nr = (x1 - x0) / l; for (let j = 0; j < seg; j++) { const q = [j, j + 1].map(v => [Math.cos(v / seg * TAU), Math.sin(v / seg * TAU)]), o = [[x0, r0, 0], [x1, r1, 0], [x1, r1, 1], [x0, r0, 1]].map(([x, R, k]) => put([x, q[k][0] * R, q[k][1] * R], [nx, q[k][0] * nr, q[k][1] * nr], col, gl, me, ro)); ix.push(o[0], o[2], o[1], o[0], o[3], o[2]); } }
    for (const [cnt, pts, col] of fins) for (let j = 0; j < cnt; j++) { const a = j / cnt * TAU, C = Math.cos(a), D = Math.sin(a); for (const s of [1, -1]) { const o = pts.map(([x, R]) => put([x, C * R - D * .0006 * s, D * R + C * .0006 * s], [0, -D * s, C * s], col, 0, 0, .85)); for (let i = 1; i + 1 < o.length; i++) s > 0 ? ix.push(o[0], o[i], o[i + 1]) : ix.push(o[0], o[i + 1], o[i]); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('color', new T.BufferAttribute(new Uint8Array(c), 4, true)); g.setAttribute('mr', new T.BufferAttribute(new Uint8Array(r), 4, true)); g.setIndex(ix); return g;
  }
  const wood = '#8a6238', steel = '#b9bec4', dark = '#3a3d40';
  const SHOTS = {
    arrow: () => turned([[-.42, 0, dark], [-.42, .008, dark, .2, .5], [-.39, .0065, wood, 0, .75], [-.10, .0065, '#7c5630', 0, .75], [.22, .0065, wood, 0, .75], [.34, .0065, '#c9a24a', .8, .35], [.36, .010, steel, 1, .28], [.375, .019, '#dfe4ea', 1, .22], [.47, 0, steel]], [[3, [[-.40, .006], [-.385, .036], [-.27, .030], [-.22, .006]], '#b8382c']], 8),
    grenade: () => turned([[-.075, 0, '#b8923c'], [-.075, .030, '#b8923c', .9, .35], [-.055, .034, '#8f7030', .9, .4], [-.05, .031, '#3f5233', .1, .6], [.02, .031, '#d9b23a', .1, .5], [.032, .031, '#4c6340', .1, .55], [.052, .026, '#c9ced4', .9, .3], [.082, .012, '#e3e7eb', .9, .25], [.088, 0, steel]]),
    slug: () => turned([[-.09, 0, '#ff7a20'], [-.09, .022, '#ff7a20', 0, .5, 1], [-.06, .030, dark, .8, .4], [.03, .030, '#c26a2a', .9, .3], [.06, .020, '#ffb050', .5, .4, .8], [.10, 0, '#ffd890']]),
    missile: () => turned([[-.62, 0, '#ff9a40'], [-.62, .055, '#ffb060', 0, .5, 1], [-.60, .085, dark, .9, .4], [-.50, .095, '#d6dadd', .3, .45], [.10, .095, '#b5382c', .2, .5], [.18, .095, '#d6dadd', .3, .45], [.34, .092, '#2d3033', .7, .4], [.46, .062, '#b9bec4', .9, .3], [.60, 0, '#e8edf2']], [[4, [[-.60, .08], [-.66, .25], [-.50, .25], [-.30, .09]], '#8f979e']]),
  }, made = {};
  const shotG = k => made[k] ??= SHOTS[k]();

  function step2(dt, height, aspect, night) {
    stepAll(dt); mat.uniforms.uP.value = height * .8; mat.uniforms.uA.value = aspect; mat.uniforms.uL.value = night ? .22 : 1; mm.uniforms.uL.value = night ? .16 : .85;
    for (const w of waves) { w.t += dt; const k = w.t / w.d; w.m.visible = k < 1; if (k < 1) { w.m.scale.setScalar(w.r * (.15 + .95 * Math.sqrt(k))); w.m.material.opacity = (1 - k) * .8; } }
  }
  return { spark, puff, step: step2, mark, wave, boom, muzzle, shell, impact, traceG, traceM, shotG, X1, clear() { marks.count = mn = mi = 0; } };
}
