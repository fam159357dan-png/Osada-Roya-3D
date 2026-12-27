// 3D-мир: карта, бойцы, враги, пули, огонь. Правил здесь нет, всё приходит из sim.js. 40 единиц правил = 1 метр; x -> X, y -> Z.
import * as T from 'three';
import { W, H, WEAPONS, ENEMIES, MAPS, SECTORS, DOME, SMOKE, PUFF, AURA, STRIKE, RAIN, segRect } from './sim.js';
import { makeSurfaces } from './surfaces.js';
const U = 1 / 40, TAU = Math.PI * 2, V = (x, y, z) => new T.Vector3(x, y, z);
export let R, scene, cam; let sun, hemi, sky, level, floor, fogDay = new T.Color('#c9a58c'), fogNight = new T.Color('#0a0f18');
const glow = { value: 1 }, time = { value: 0 };
export const look = { yaw: 0, pitch: -.12 };

/* ---------- картинки поверхностей, считаются в браузере ---------- */
function paint(N, f) { const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), d = x.createImageData(N, N); for (let i = 0; i < N * N; i++) { const [r, g, b, a = 255] = f(i % N, i / N | 0); d.data.set([r, g, b, a], i * 4); } x.putImageData(d, 0, 0); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t; }
const rnd = Float32Array.from({ length: 4096 }, Math.random), lat = (x, y, p) => rnd[((y % p + p) % p * 57 + (x % p + p) % p * 131) & 4095];
function ns(x, y, p) { const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (lat(X, Y, p) * (1 - a) + lat(X + 1, Y, p) * a) * (1 - b) + (lat(X, Y + 1, p) * (1 - a) + lat(X + 1, Y + 1, p) * a) * b; }
const fbm = (x, y, p) => ns(x, y, p) * .5 + ns(x * 2, y * 2, p * 2) * .25 + ns(x * 4, y * 4, p * 4) * .15 + ns(x * 8, y * 8, p * 8) * .1;
const std = o => new T.MeshStandardMaterial(o);

/* ---------- модели из Blender: свой формат, движение ног считает видеокарта ---------- */
const cache = {};
export const model = name => cache[name] ??= fetch(`/models/${name}.bin`).then(r => { if (!r.ok) throw Error(name); return r.arrayBuffer(); }).then(b => {
  const n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), g = new T.BufferGeometry(); let o = 4 + n;
  const at = (k, A, s, norm) => { g.setAttribute(k, new T.BufferAttribute(new A(b, o, h.n * s), s, norm)); o += h.n * s * A.BYTES_PER_ELEMENT; };
  at('position', Float32Array, 3); at('normal', Int8Array, 4, true); at('color', Uint8Array, 4, true); at('mr', Uint8Array, 4, true); if (h.sk) { at('skinIndex', Uint8Array, 4, false); at('skinWeight', Uint8Array, 4, true); }
  g.setIndex(new T.BufferAttribute(h.n < 65536 ? new Uint16Array(b, o, h.i) : new Uint32Array(b, o, h.i), 1)); g.userData = h; g.computeBoundingSphere(); return g;
});
// kind: 0 человек, 1 паук (ноги ходят веером), 2 зверь на четырёх лапах, 3 летун
function skin(kind, h) {
  const m = std({ vertexColors: true, roughness: .7, metalness: 0 });
  m.onBeforeCompile = s => {
    s.uniforms.uT = time; s.uniforms.uH = { value: h };
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 mr; attribute vec4 aAnim; attribute vec3 aTint; varying vec2 vMr; varying float vGlow; varying vec3 vTint; uniform float uT, uH;
      mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
      vec3 move(vec3 p){ float ph=aAnim.x, run=aAnim.y, kick=aAnim.z, dead=aAnim.w;
        ${[`float hip=uH*.5, knee=uH*.27, side=p.z<0.?1.:-1., w=smoothstep(hip+.03,hip-.16,p.y)*(1.-smoothstep(.40,.52,abs(p.z)))*(1.-smoothstep(.5,.7,abs(p.x)));
          float k=smoothstep(knee+.05,knee-.09,p.y)*w; p.y-=knee; p.xy=rot(-max(0.,-cos(ph)*side)*1.0*run*k)*p.xy; p.y+=knee;
          p.y-=hip; p.xy=rot(sin(ph)*side*.62*run*w)*p.xy; p.y+=hip; p.y+=abs(cos(ph))*.035*run;
          float up=smoothstep(hip,hip+.35,p.y); p.x-=kick*.05*up; p.y-=hip; p.xz=rot(sin(ph)*.05*run*up)*p.xz; p.xy=rot(-run*.05*up+kick*.03*up)*p.xy; p.y+=hip; p.y+=sin(uT*1.7+ph)*.004*up;`,
          `float r=smoothstep(.16,.5,abs(p.z)); float leg=floor(p.x*4.+.5); float q=ph*1.6+leg*2.1+(p.z<0.?1.57:0.); p.x+=sin(q)*.13*run*r; p.y+=max(0.,cos(q))*.12*run*r+sin(uT*3.+ph)*.012; p.x+=kick*.12*step(.2,p.x);`,
          `float w=smoothstep(uH*.34,uH*.12,p.y)*step(.25,abs(p.z)); float s=(p.x>-.6?1.:-1.)*(p.z<0.?1.:-1.); p.x+=sin(ph)*s*.34*run*w; p.y+=max(0.,cos(ph)*s)*.2*run*w; float t=smoothstep(-1.6,-5.,p.x); p.z+=sin(uT*1.3+p.x*.7)*.7*t; float nk=smoothstep(1.7,3.2,p.y); p.z+=sin(uT*.8)*.12*nk; p.y+=sin(uT*1.6)*.03*smoothstep(1.,1.8,p.y); p.x+=kick*.35*nk;`,
          `float w=smoothstep(.10,.5,abs(p.z)); p.y+=sin(uT*13.+ph)*w*.42*abs(p.z)*1.6; p.y+=sin(uT*2.+ph)*.05; p.x+=kick*.1;`][kind]}
        if(dead>0.){ p.xy=rot(1.5*dead)*p.xy; p.y+=.22*dead; } return p; }`)
      .replace('#include <begin_vertex>', 'vec3 transformed=move(position); vMr=mr.xy; vGlow=color.a; vTint=aTint;')
      .replace('#include <color_vertex>', '#ifdef USE_COLOR_ALPHA\n vColor=vec4(color.rgb,1.);\n#else\n vColor=color.rgb;\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vMr; varying float vGlow; varying vec3 vTint;')
      .replace('#include <color_fragment>', 'vec3 vc=vColor.rgb; vc=mix(vc/12.92,pow((vc+.055)/1.055,vec3(2.4)),step(.04045,vc)); diffuseColor.rgb=vc*vTint;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(vMr.y,.12,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vMr.x*.75;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*vGlow*2.4;');
  };
  m.customProgramCacheKey = () => 'skin' + kind; return m;
}
// Краска вершин для бойцов, оружия и предметов: цвет, металл, шероховатость и свечение из Blender
// arms: вид из глаз, рисуются только руки (кости 3-8)
const vms = {}; export const vmat = (arms = false) => vms[arms] ??= (() => { const m = std({ vertexColors: true, roughness: .7 }); m.onBeforeCompile = s => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 mr;varying vec2 vMr;varying float vGlow;' + (arms ? 'varying float vArm;' : '')).replace('#include <begin_vertex>', '#include <begin_vertex>\nvMr=mr.xy;vGlow=color.a;' + (arms ? 'vArm=dot(skinWeight,step(vec4(3.),skinIndex)*step(skinIndex,vec4(8.)));' : '')).replace('#include <color_vertex>', '#ifdef USE_COLOR_ALPHA\n vColor=vec4(color.rgb,1.);\n#else\n vColor=color.rgb;\n#endif');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vMr;varying float vGlow;' + (arms ? 'varying float vArm;' : '')).replace('#include <color_fragment>', (arms ? 'if(vArm<.86)discard;' : '') + 'vec3 vc=vColor.rgb; vc=mix(vc/12.92,pow((vc+.055)/1.055,vec3(2.4)),step(.04045,vc)); diffuseColor.rgb=vc;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(vMr.y,.12,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vMr.x*.75;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*vGlow*2.4;'); }; m.customProgramCacheKey = () => 'vmat' + arms; return m; })();
// Предмет на карте: модель, если она есть, иначе простая коробка
const missing = new Set(); export function item(name, x, h, y, rot = 0, s = 1, tilt = 0) { if (missing.has(name)) return null; const o = thing('m_' + name, () => { const g = new T.Group(); model(name).then(q => { const m = new T.Mesh(q, vmat()); m.castShadow = m.receiveShadow = true; g.add(m); }).catch(() => missing.add(name)); return g; }); o.position.set(x * U, h, y * U); o.rotation.set(tilt, -rot, 0, 'YXZ'); o.scale.setScalar(s); return o; }
// Толпа одного вида рисуется одним вызовом
const crowds = {}, M4 = new T.Matrix4(), Q = new T.Quaternion(), UP = V(0, 1, 0), P3 = V(), S3 = V();
function crowd(name, kind, max) {
  return crowds[name] ??= (() => { const c = { n: 0, max, mesh: null }; c.ready = model(name).then(g0 => {
    const g = g0.clone(); g.userData = g0.userData; c.anim = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4); c.tint = new T.InstancedBufferAttribute(new Float32Array(max * 3), 3); g.setAttribute('aAnim', c.anim); g.setAttribute('aTint', c.tint);
    const m = c.mesh = new T.InstancedMesh(g, skin(kind, g.userData.h), max); m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; m.count = 0; scene.add(m); }).catch(e => console.warn('нет модели', e.message)); return c; })();
}
function put(name, kind, max, x, y, ang, s, ph, run, kick, dead, tint, lift = 0) {
  const c = crowd(name, kind, max); if (!c.mesh || c.n >= max) return; const i = c.n++;
  M4.compose(P3.set(x * U, lift, y * U), Q.setFromAxisAngle(UP, -ang), S3.set(s, s, s)); c.mesh.setMatrixAt(i, M4); c.anim.setXYZW(i, ph, run, kick, dead); c.tint.setXYZ(i, tint[0], tint[1], tint[2]);
}

/* ---------- карта ---------- */
let wallM, doorM, bagM, contM = []; let wallKey = '', ribs, rust, concrete, wet, sand;
const RUST = ['#c4835c', '#4f8d99', '#b87a58', '#a5a25c', '#94564c', '#5f7c9c'];
let SF; const surf = (q, o = {}) => std({ map: q.map, normalMap: q.normalMap, roughnessMap: q.roughnessMap, metalness: q.metalness, roughness: q.roughness, normalScale: q.normalScale, ...o });
function textures() {
  SF = makeSurfaces(T);
  const N = 256;
  rust = paint(N, (x, y) => { const a = fbm(x / 32, y / 128, 8), b = fbm(x / 16 + 9, y / 40, 16), k = a * .6 + b * .4 > .56 ? 1 : 0, v = 175 + a * 80; return k ? [96 + b * 40, 52 + b * 24, 30] : [v, v, v]; });
  ribs = paint(N, (x, y) => { const q = x / N * 8 % 1, d = q > .30 && q < .48 ? 1 : q > .78 && q < .96 ? -1 : 0; return [128 + d * 95, 128 + (fbm(x / 8, y / 8, 32) - .5) * 26, 215]; });
  concrete = paint(512, (x, y) => { const a = fbm(x / 64, y / 64, 8), b = fbm(x / 9, y / 9, 57), j = x % 256 < 3 || y % 256 < 3 ? .42 : 1, v = (92 + a * 58 + b * 24) * j; return [v, v * .97, v * .92]; });
  wet = paint(512, (x, y) => { const a = fbm(x / 80 + 3, y / 80, 6.4 | 0), v = a > .54 ? 18 : a > .49 ? 18 + (.54 - a) * 3600 : 205; return [255, v, 0]; });
  sand = paint(128, (x, y) => { const a = fbm(x / 6, y / 6, 21), v = 150 + a * 80 + ((x + y) % 3 ? 0 : -16); return [v, v * .87, v * .63]; });
}
function build(map, walls, lab) {
  if (level) { scene.remove(level); level.traverse(o => { o.geometry?.dispose(); }); }
  level = new T.Group(); scene.add(level); const tall = walls.filter(b => b.tall), low = walls.filter(b => !b.tall), hT = lab ? 3.2 : 2.6;
  const box = new T.BoxGeometry(1, 1, 1), col = new T.Color(), Tm = new T.Object3D();
  // стены: у каждой своя развёртка, чтобы рёбра были одинаковой ширины
  const parts = tall.map((b, i) => { const g = new T.BoxGeometry(b.w * U, hT, b.h * U), uv = g.attributes.uv, n = g.attributes.normal; for (let k = 0; k < uv.count; k++) { const L = Math.abs(n.getX(k)) > .5 ? b.h * U : b.w * U, Hh = Math.abs(n.getY(k)) > .5 ? b.h * U : hT; uv.setXY(k, uv.getX(k) * L / 2.4, uv.getY(k) * Hh / 2.6); }
    const m = new T.Mesh(g, b.door ? surf(SF.gate, { emissive: '#d9a520', emissiveIntensity: .12 }) : lab ? wallM ??= surf(map === 'lab' || map === 'dark' ? SF.wallDark : SF.wallLab) : (() => { const v = contM[i % 6] ??= surf(SF.container[i % 6]), d = doorM ??= surf(SF.doors); return b.w * U < 2 ? [v, v, v, v, d, d] : b.h * U < 2 ? [d, d, v, v, v, v] : v; })()); m.position.set((b.x + b.w / 2) * U, hT / 2, (b.y + b.h / 2) * U); m.castShadow = m.receiveShadow = true; level.add(m); return m; });
  const frame = new T.InstancedMesh(box, std({ color: lab ? '#3a4c5a' : '#6b4a3a', roughness: .5, metalness: .5 }), tall.length * 8); let f = 0;
  for (const b of tall) { const x0 = b.x * U, z0 = b.y * U, x1 = x0 + b.w * U, z1 = z0 + b.h * U, t = .14; for (const [x, y, z, a, h, d] of [[x0, hT / 2, z0, t, hT, t], [x1, hT / 2, z0, t, hT, t], [x0, hT / 2, z1, t, hT, t], [x1, hT / 2, z1, t, hT, t], [(x0 + x1) / 2, hT, z0, x1 - x0, t, t], [(x0 + x1) / 2, hT, z1, x1 - x0, t, t], [x0, hT, (z0 + z1) / 2, t, t, z1 - z0], [x1, hT, (z0 + z1) / 2, t, t, z1 - z0]]) { Tm.position.set(x, y, z); Tm.rotation.set(0, 0, 0); Tm.scale.set(a, h, d); Tm.updateMatrix(); frame.setMatrixAt(f++, Tm.matrix); } }
  frame.castShadow = true; level.add(frame);
  // мешки с песком в три ряда
  const bagG = new T.SphereGeometry(1, 16, 10), bp = bagG.attributes.position; for (let i = 0; i < bp.count; i++) { const s = v => Math.sign(v) * Math.abs(v) ** .62; bp.setXYZ(i, s(bp.getX(i)) * .39, s(bp.getY(i)) * .16, s(bp.getZ(i)) * .21); } bagG.computeVertexNormals();
  const list = []; for (const b of low) { const lx = b.w >= b.h, L = Math.max(b.w, b.h) * U, D = Math.min(b.w, b.h) * U, n = Math.max(1, Math.round(L / .75)), k = Math.max(1, Math.round(D / .75)); for (let z = 0; z < 3; z++) for (let j = 0; j < k; j++) for (let i = 0; i < n - z % 2; i++) { const a = (i + .5 + z % 2 * .5) * L / n, c = (j + .5) * D / k; list.push([b.x * U + (lx ? a : c), .15 + z * .27, b.y * U + (lx ? c : a), lx ? 0 : Math.PI / 2]); } }
  const bags = new T.InstancedMesh(bagG, bagM ??= surf(SF.sandbag), Math.max(1, list.length)); list.forEach(([x, y, z, r], i) => { Tm.position.set(x, y, z); Tm.rotation.set(Math.random() * .1 - .05, r + Math.random() * .16 - .08, Math.random() * .1 - .05); Tm.scale.set(1, 1, 1.12); Tm.updateMatrix(); bags.setMatrixAt(i, Tm.matrix); }); bags.count = list.length; bags.castShadow = bags.receiveShadow = true; level.add(bags);
  // за границей карты: ограда, штабеля, краны
  if (!lab) { const wall = new T.InstancedMesh(box, std({ map: rust, normalMap: ribs, roughness: .7 }), 260), crane = new T.InstancedMesh(box, surf(SF.crane), 90); let n = 0, c = 0; const add = (m, i, x, y, z, a, h, d) => { Tm.position.set(x, y, z); Tm.rotation.set(0, 0, 0); Tm.scale.set(a, h, d); Tm.updateMatrix(); m.setMatrixAt(i, Tm.matrix); };
    for (let side = 0; side < 4; side++) for (let i = 0; i < 15; i++) { const h = 1 + (rnd[side * 40 + i] * 3 | 0), X = side < 2 ? -4 + i * 7 : side === 2 ? -3 : W * U + 3, Z = side === 0 ? -2.6 : side === 1 ? H * U + 2.6 : -2 + i * 4.4; if (side > 1 && i > 13) continue; for (let k = 0; k < h; k++) { add(wall, n, X, 1.3 + k * 2.62, Z, side < 2 ? 6.7 : 2.5, 2.6, side < 2 ? 2.5 : 4.2); wall.setColorAt(n++, col.set(RUST[rnd[side * 90 + i * 5 + k] * 6 | 0])); } }
    for (const [x, z] of [[14, -22], [58, -26], [100, 20], [30, 82], [-24, 30]]) { for (const a of [-6, 6]) for (const b of [-4, 4]) add(crane, c++, x + a, 13, z + b, 1, 26, 1); add(crane, c++, x, 26, z, 15, 1.6, 10); add(crane, c++, x, 29, z, 3, 2, 52); add(crane, c++, x, 9, z - 4, 13, .8, .8); add(crane, c++, x, 35, z, .8, 12, .8); }
    wall.count = n; crane.count = c; wall.receiveShadow = true; level.add(wall, crane); }
  else { const g = new T.BoxGeometry(1, 1, 1), m = std({ color: '#2c3a46', roughness: .6, metalness: .4 }); for (const [x, z, a, d] of [[W / 2, -20, W + 80, 40], [W / 2, H + 20, W + 80, 40], [-20, H / 2, 40, H], [W + 20, H / 2, 40, H]]) { const q = new T.Mesh(g, m); q.position.set(x * U, 1.6, z * U); q.scale.set(a * U, 3.2, d * U); level.add(q); } }
  const fl = map === 'port' ? SF.floor : map === 'lab' || map === 'dark' ? SF.floorDark : SF.floorLab; for (const k of ['map', 'normalMap', 'roughnessMap']) { fl[k].repeat.set((W * U + 60) / 5, (H * U + 60) / 5); floor.material[k] = fl[k]; } floor.material.normalScale.copy(fl.normalScale || new T.Vector2(1, 1)); floor.material.metalness = fl.metalness || 0; floor.material.roughness = 1; floor.material.needsUpdate = true; wallM = null;
}
const doorMat = () => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#1b1d20'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#d9a520'; for (let i = -64; i < 64; i += 32) { x.beginPath(); x.moveTo(i, 64); x.lineTo(i + 16, 64); x.lineTo(i + 80, 0); x.lineTo(i + 64, 0); x.fill(); } const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; return std({ map: t, roughness: .5, emissive: '#d9a520', emissiveMap: t, emissiveIntensity: .25 }); };

/* ---------- частицы: огонь, искры, дым, кровь ---------- */
const NP = 1800; let pg, pi = 0; const pv = new Float32Array(NP * 3), pl = new Float32Array(NP * 2), pk = new Float32Array(NP);
function particles() {
  pg = new T.BufferGeometry(); for (const [k, n] of [['position', 3], ['aC', 4], ['aS', 1]]) pg.setAttribute(k, new T.BufferAttribute(new Float32Array(NP * n), n).setUsage(T.DynamicDrawUsage));
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { uP: { value: 600 } }, vertexShader: 'attribute vec4 aC;attribute float aS;varying vec4 c;uniform float uP;void main(){c=aC;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;c*=smoothstep(.9,3.2,-p.z);gl_PointSize=min(200.,aS*uP/max(.3,-p.z));}', fragmentShader: 'varying vec4 c;void main(){float d=length(gl_PointCoord-.5)*2.;float a=max(0.,1.-d);a*=a*(1.5-.5*a);if(a<.01)discard;float add=c.a<0.?0.:1.;float k=abs(c.a)*a;gl_FragColor=vec4(c.rgb*k,add>0.?0.:k);}' });
  const p = new T.Points(pg, m); p.frustumCulled = false; p.renderOrder = 5; scene.add(p); pg.userData = m;
}
// kind: 0 светится и гаснет (искра), 1 дым и брызги, 2 пламя: белое, рыжее, красное, затем дым
export function spark(x, h, y, vx, vh, vy, life, size, col, kind = 0) { const i = pi = (pi + 1) % NP; pg.attributes.position.setXYZ(i, x * U, h, y * U); pv.set([vx * U, vh, vy * U], i * 3); pl[i * 2] = pl[i * 2 + 1] = life; pk[i] = kind; pg.attributes.aS.setX(i, size); col.isColor || (col = new T.Color(col)); pg.attributes.aC.setXYZW(i, col.r, col.g, col.b, kind === 1 ? -.7 : 1); }
export function puff(x, y, n, col, v, size, h = 1, kind = 0) { const c = new T.Color(col); for (let i = 0; i < Math.min(n, 40); i++) { const a = Math.random() * TAU, s = v * Math.random(); spark(x, h, y, Math.cos(a) * s, Math.random() * v * U * .8, Math.sin(a) * s, .35 + Math.random() * .4, size * (.5 + Math.random()), c, kind); } }
function stepParts(dt) { const p = pg.attributes.position, c = pg.attributes.aC, s = pg.attributes.aS; for (let i = 0; i < NP; i++) { if (pl[i * 2] <= 0) continue; const l = pl[i * 2] -= dt, k = Math.max(0, l / pl[i * 2 + 1]); if (l <= 0) { s.setX(i, 0); continue; } const q = pk[i]; pv[i * 3 + 1] += (q === 2 ? 2.2 : q === 1 ? -3 : -6) * dt; p.setXYZ(i, p.getX(i) + pv[i * 3] * dt, Math.max(.03, p.getY(i) + pv[i * 3 + 1] * dt), p.getZ(i) + pv[i * 3 + 2] * dt);
  if (q === 2) { s.setX(i, s.getX(i) * (1 + dt * 1.1)); k > .7 ? c.setXYZW(i, .95, .50, .14, .5) : k > .3 ? c.setXYZW(i, .80 * k + .1, .24 * k, .012, .5 * k) : c.setXYZW(i, .035, .03, .03, -k * .8); } else c.setW(i, q === 1 ? -.75 * k : k); } p.needsUpdate = c.needsUpdate = s.needsUpdate = true; }

/* ---------- запуск ---------- */
export function init(canvas) {
  R = new T.WebGLRenderer({ canvas, antialias: /[?&]aa=1/.test(location.search), powerPreference: 'high-performance' }); R.shadowMap.enabled = true; R.shadowMap.autoUpdate = false; R.shadowMap.type = T.PCFShadowMap; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.22;
  scene = new T.Scene(); scene.fog = new T.Fog('#c9a58c', 12, 95); cam = new T.PerspectiveCamera(62, 1, .08, 260); cam.rotation.order = 'YXZ'; textures();
  sky = new T.Mesh(new T.SphereGeometry(220, 24, 14), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { n: { value: 0 } }, vertexShader: 'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 v;uniform float n;void main(){vec3 d=normalize(v);float h=max(0.,d.y);vec3 a=mix(vec3(.86,.55,.36),vec3(.55,.45,.46),smoothstep(0.,.22,h));a=mix(a,vec3(.16,.24,.36),smoothstep(.15,.8,h));float s=max(0.,dot(d,normalize(vec3(-.82,.36,.45))));a+=vec3(1.,.5,.2)*(pow(s,9.)*.45+pow(s,260.)*3.);vec3 b=mix(vec3(.035,.05,.08),vec3(.008,.012,.03),smoothstep(0.,.5,h));gl_FragColor=vec4(mix(a,b,n),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); sky.frustumCulled = false; scene.add(sky);
  const pm = new T.PMREMGenerator(R), es = new T.Scene(); es.add(sky.clone()); scene.environment = pm.fromScene(es, .03).texture; scene.environmentIntensity = .55;
  hemi = new T.HemisphereLight('#a9bdd6', '#5a4636', 1.1); sun = new T.DirectionalLight('#ffb878', 4.2); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 90 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .04; scene.add(hemi, sun, sun.target);
  for (const t of [concrete, wet]) t.repeat.set(W * U / 5, H * U / 5); wet.repeat.set(W * U / 16, H * U / 16);
  floor = new T.Mesh(new T.PlaneGeometry(W * U + 60, H * U + 60).rotateX(-Math.PI / 2), std({ map: concrete, roughnessMap: wet, roughness: 1, metalness: 0, envMapIntensity: 1.5 })); concrete.repeat.set((W * U + 60) / 5, (H * U + 60) / 5); floor.position.set(W * U / 2, 0, H * U / 2); floor.receiveShadow = true; scene.add(floor);
  particles(); for (let i = 0; i < 2; i++) { const l = new T.PointLight('#ffb060', 0, 12, 1.8); lamps.push(l); scene.add(l); } torch = new T.SpotLight('#fff0d0', 0, 26, .5, .55, 1); scene.add(torch, torch.target);
  things = new T.Group(); scene.add(things);
}
const lamps = []; let torch, things; const pool = {};
function thing(kind, make) { const p = pool[kind] ??= { n: 0, a: [] }; if (!p.a[p.n]) { const o = make(); p.a.push(o); things.add(o); } const o = p.a[p.n++]; o.visible = true; return o; }
const basic = (c, o = 1) => new T.MeshBasicMaterial({ color: c, transparent: o < 1, opacity: o, depthWrite: o >= 1, side: T.DoubleSide, fog: false });
const ringG = new T.RingGeometry(.93, 1, 48).rotateX(-Math.PI / 2), discG = new T.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
export function circle(x, y, r, col, fill = 0) { const o = thing('ring', () => new T.Mesh(ringG, basic(col, .9))); o.material.color.set(col); o.position.set(x * U, .05, y * U); o.scale.setScalar(r * U); if (fill) { const d = thing('disc', () => new T.Mesh(discG, basic(col, .2))); d.material.color.set(col); d.material.opacity = fill; d.position.set(x * U, .04, y * U); d.scale.setScalar(r * U); } }
const boxG = new T.BoxGeometry(1, 1, 1), ballG = new T.SphereGeometry(1, 20, 14), BC = { gun: '#6b747d', drop: '#6b747d', ammo: '#2f8a3d', med: '#f0c22e', syr: '#12939b', nade: '#a34a22', smoke: '#8b949c', arrows: '#8e2a1c', helm: '#4c6078', vest: '#2f4f7d', nv: '#1f3d2a', defib: '#1f66d0', special: '#7a2f8a', miracle: '#ffd23c' };
export function solid(kind, x, h, y, sx, sy, sz, col, em = 0, rot = 0, ball = false) { const o = thing(kind, () => { const m = new T.Mesh(ball ? ballG : boxG, std({ roughness: .5, metalness: .3 })); m.castShadow = true; return m; }); o.material.color.set(col); o.material.emissive.set(col); o.material.emissiveIntensity = em; o.position.set(x * U, h, y * U); o.scale.set(sx, sy, sz); o.rotation.y = -rot; return o; }

/* ---------- бойцы и враги ---------- */
export const BODY = { titan: 'titan', phantom: 'phantom', spec: 'spec', shooter: 'shooter', gunner: 'gunner', spartan: 'spartan', jugg: 'jugg', jester: 'jester' };
const ONE = [1, 1, 1], FOE = { walker: ['zombie', 0, 1, [1, 1, 1]], runner: ['zombie', 0, .94, [1.25, .85, .75]], armored: ['zombie', 0, 1.06, [.62, .72, .85]], spewer: ['zombie', 0, 1.1, [.9, 1.35, .5]], boomer: ['zombie', 0, 1.16, [1.7, .8, .4]], tank: ['zombie', 0, 1.75, [.85, .65, .55]], butcher: ['zombie', 0, 1.95, [1.5, .75, .7]], colossus: ['zombie', 0, 2.5, [.6, .7, .78]], plague: ['zombie', 0, 2.1, [.75, 1.2, .55]],
  spitter: ['bug', 1, .85, ONE], skitter: ['bug', 1, .62, [1.7, .7, .45]], queen: ['bug', 1, 2.1, [1.3, .55, 1.6]], dragon: ['dragon', 2, 1.25, [.8, .8, .85]], drakling: ['drakling', 3, 1.25, ONE], summoner: ['summoner', 0, 1.15, ONE], knight: ['knight', 0, 1.15, ONE], roach: ['roach', 1, 1.5, ONE], spider: ['spider', 1, 1.2, ONE] };
export const heightOf = t => ({ dragon: 5.2, colossus: 4.6, plague: 3.9, butcher: 3.6, tank: 3.2, queen: 2.8, summoner: 3.1, nest: 1.8, cocoon: 1.6, drakling: 2.9, skitter: .95, spitter: 1.3, spider: .85, roach: .4, knight: 1.4 }[t] || 1.85);
export function foe(t, x, y, ang, ph, run, kick, cold) {
  if (t === 'nest' || t === 'cocoon') { const k = 1 + Math.sin(time.value * 3 + x) * .05, c = t === 'nest' ? '#6d2f63' : '#7f9040'; solid(t, x, .7 * k, y, k, .9 * k, k, c, .12, 0, true); for (let i = 0; i < 5; i++) solid(t + 'b', x + Math.cos(i * 1.257) * 26, .7 + Math.sin(i * 2.1) * .3, y + Math.sin(i * 1.257) * 26, .22, .22, .22, t === 'nest' ? '#ff5ad0' : '#d6ff5a', 1.6, 0, true); return; }
  const f = FOE[t]; if (!f) return; const c = cold ? [.6, 1.1, 1.7] : f[3]; put(f[0], f[1], f[0] === 'dragon' || f[0] === 'summoner' ? 3 : 96, x, y, ang, f[2], ph, run, kick, 0, c, f[1] === 3 ? 1.5 : 0);
}
export function hero(cls, x, y, ang, ph, run, kick, down, ghost, lift = 0) { put(BODY[cls] || 'spec', 0, 24, x, y, ang, 1, ph, run, kick, down, ghost ? [2.2, 1.7, .9] : ONE, lift); }
const tr = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ color: '#fff', fog: false }), 160), tc = new T.Color(); let tn = 0; tr.frustumCulled = false;
const tq = new T.Quaternion(), td = V(), tx = V(1, 0, 0); export function tracer3(x, h, y, vx, vh, vy, L, w, col) { if (tn >= 160) return; td.set(vx, vh, vy).normalize(); M4.compose(P3.set(x * U - td.x * L / 2, h - td.y * L / 2, y * U - td.z * L / 2), tq.setFromUnitVectors(tx, td), S3.set(L, w, w)); tr.setMatrixAt(tn, M4); tr.setColorAt(tn++, tc.set(col).multiplyScalar(2.2)); }
export function tracer(x, y, ux, uy, L, w, col, h = 1.38) { if (tn >= 160) return; M4.compose(P3.set((x - ux * L / 2) * U, h, (y - uy * L / 2) * U), Q.setFromAxisAngle(UP, -Math.atan2(uy, ux)), S3.set(L * U, w, w)); tr.setMatrixAt(tn, M4); tr.setColorAt(tn++, tc.set(col).multiplyScalar(2.2)); }

/* ---------- камера ---------- */
const ray = V();
export const dir = () => ray.set(0, 0, -1).applyEuler(cam.rotation);
// Точка под прицелом: земля, стена или враг. В неё и летит пуля, хотя камера стоит за плечом
const FLOOR = .02; export function target(walls, foes, from, far = 1600) {
  const d = dir().clone(), o = cam.position, ox = o.x / U, oy = o.z / U, dx = d.x / U, dz = d.z / U, back = Math.max(0, ((from.x - ox) * d.x + (from.y - oy) * d.z) * U / Math.max(.05, d.x * d.x + d.z * d.z)); let t = far * U, hit = false; const t0 = Math.min(back + .35, 6);
  if (d.y < -.001) t = Math.min(t, (o.y - FLOOR) / -d.y);
  for (const b of walls) { let a = t0, e = t; const top = b.tall ? 2.6 : .9; for (const [p, v, lo, hi] of [[ox, dx, b.x, b.x + b.w], [oy, dz, b.y, b.y + b.h], [o.y, d.y, 0, top]]) { if (Math.abs(v) < 1e-9) { if (p < lo || p > hi) { a = 1e9; break; } continue; } let q = (lo - p) / v, w = (hi - p) / v; if (q > w) [q, w] = [w, q]; a = Math.max(a, q); e = Math.min(e, w); } if (a < e && a > t0) { t = a; hit = false; } }
  for (const [x, y, , ty] of foes) { const r = ENEMIES[ty].r + 4, ex = ox - x, ey = oy - y, A = dx * dx + dz * dz, B = ex * dx + ey * dz, C = ex * ex + ey * ey - r * r, D = B * B - A * C; if (D < 0) continue; const q = (-B - Math.sqrt(D)) / A; if (q < t0 * .6 || q > t) continue; const h = o.y + d.y * q, fly = ty === 'drakling' ? 1.4 : 0; if (h > fly - .1 && h < heightOf(ty) + .15) { t = q; hit = true; } }
  return { x: ox + dx * t, y: oy + dz * t, z: Math.max(0, (o.y + d.y * t) / U), hit };
}
export function camera(pos, walls, dt, shake, zoom, down, mode = 0, lift = 0, fast = false) {
  const a = look.yaw, back = (zoom ? 1.5 : 2.75), side = zoom ? .55 : .68, c = Math.cos(a), s = Math.sin(a), cp = Math.cos(look.pitch), hx = pos.x * U - s * side, hz = pos.y * U + c * side, hy = (down ? 1 : 1.82) - Math.max(-.6, Math.min(.6, look.pitch)) * .25; let k = 1; const bx = -c * cp * back, bz = -s * cp * back;
  for (const b of walls) if (b.tall) { const q = segRect(pos.x, pos.y, (hx + bx) / U, (hz + bz) / U, b, 7); if (q >= 0) k = Math.min(k, Math.max(.12, q - .06)); }
  cam.position.set(pos.x * U + (hx + bx - pos.x * U) * k, Math.max(.25, hy - Math.sin(look.pitch) * back * k), pos.y * U + (hz + bz - pos.y * U) * k); cam.rotation.set(look.pitch + (Math.random() - .5) * shake * .0022, -a - Math.PI / 2 + (Math.random() - .5) * shake * .0022, 0);
  cam.position.y += lift;
  if (mode === 1 && !down) cam.position.set(pos.x * U + c * .10, 1.64 + lift, pos.y * U + s * .10);
  if (mode === 2) { let q = 1; for (const b of walls) if (b.tall) { const t = segRect(pos.x, pos.y, pos.x + c * 120, pos.y + s * 120, b, 7); if (t >= 0) q = Math.min(q, Math.max(.25, t - .06)); } cam.position.set(pos.x * U + c * 3 * q, 1.7 + lift, pos.y * U + s * 3 * q); cam.rotation.set(-.08, -a + Math.PI / 2, 0); }
  const want = (zoom ? 46 : mode === 1 ? 74 : 64) + (fast ? 9 : 0); if (Math.abs(cam.fov - want) > .1) { cam.fov += (want - cam.fov) * Math.min(1, dt * 10); } cam.updateProjectionMatrix(); cam.updateMatrixWorld();
}
export function project(x, h, y, w, hh) { const p = P3.set(x * U, h, y * U).project(cam); return { x: (p.x + 1) / 2 * w, y: (1 - p.y) / 2 * hh, on: p.z < 1 && Math.abs(p.x) < 1.05 && Math.abs(p.y) < 1.1, behind: p.z >= 1, sx: p.x }; }

/* ---------- кадр ---------- */
export function begin(map, walls, key) { if (key !== wallKey) { wallKey = key; build(map, walls, map !== 'port'); } for (const k in crowds) crowds[k].n = 0; for (const k in pool) { for (const o of pool[k].a) o.visible = false; pool[k].n = 0; } tn = 0; if (!tr.parent) scene.add(tr); }
let tick2 = 0; export function end(dt, pos, ang, night, lights, torchOn, w, h, q) {
  time.value += dt; stepParts(dt); for (const k in crowds) { const c = crowds[k]; if (c.mesh) { c.mesh.count = c.n; c.mesh.visible = c.n > 0; c.mesh.instanceMatrix.needsUpdate = c.anim.needsUpdate = c.tint.needsUpdate = true; } } tr.count = tn; tr.instanceMatrix.needsUpdate = true; if (tr.instanceColor) tr.instanceColor.needsUpdate = true;
  const n = night ? 1 : 0; sky.material.uniforms.n.value = n; sky.position.copy(cam.position); scene.fog.color.copy(night ? fogNight : fogDay); scene.fog.near = night ? 4 : 12; scene.fog.far = night ? 42 : 95; sun.intensity = night ? .22 : 4.2; sun.color.set(night ? '#7fa0d8' : '#ffb878'); hemi.intensity = night ? .16 : 1.7; scene.environmentIntensity = night ? .05 : .55;
  const sx = Math.round(pos.x * U), sz = Math.round(pos.y * U); sun.target.position.set(sx, 0, sz); sun.position.set(sx - 33, 17, sz + 18); sun.target.updateMatrixWorld();
  if (torch.visible !== !!night) torch.visible = !!night; torch.intensity = torchOn ? 130 : 0; torch.position.set(pos.x * U, 1.6, pos.y * U); torch.target.position.set(pos.x * U + Math.cos(ang) * 8, 1.0, pos.y * U + Math.sin(ang) * 8); torch.target.updateMatrixWorld();
  lamps.forEach((l, i) => { const s = lights[i]; l.intensity = s ? Math.min(200, s.r) * .16 * Math.max(0, s.life / s.max) : 0; if (s) { l.position.set(s.x * U, s.h || 1.4, s.y * U); l.distance = Math.max(6, s.r * U * 2.2); l.color.set(s.c || '#ffb060'); } });
  if (R.domElement.width !== (w * q | 0) || R.domElement.height !== (h * q | 0)) { R.setSize(w * q | 0, h * q | 0, false); cam.aspect = w / h; cam.updateProjectionMatrix(); } pg.userData.uniforms.uP.value = R.domElement.height * .8; R.shadowMap.needsUpdate = (tick2 ^= 1) === 0; /* тени через кадр */ R.render(scene, cam);
}
const domeG = new T.SphereGeometry(DOME * U, 32, 16, 0, TAU, 0, Math.PI / 2);
export const dome = (x, y) => { const o = thing('dome', () => new T.Mesh(domeG, new T.MeshBasicMaterial({ color: '#48e5ff', transparent: true, opacity: .15, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending }))); o.position.set(x * U, 0, y * U); return o; };
export const Vec = T.Vector3; const ev = V(); export const eyeIn = (root, ang) => { ev.copy(cam.position); const dx = ev.x - root.position.x, dz = ev.z - root.position.z, c = Math.cos(ang), s = Math.sin(ang); return ev.set(dx * c + dz * s, ev.y - root.position.y, -dx * s + dz * c); };
// Снимок модели для ячейки инвентаря
let shotR; export const shot = name => model(name).then(g => { shotR ??= (() => { const r = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); r.setSize(288, 216, false); r.toneMapping = T.ACESFilmicToneMapping; return r; })(); const s = new T.Scene(), m = new T.Mesh(g, vmat()), b = new T.Box3().setFromBufferAttribute(g.attributes.position), c = b.getCenter(V()), z = b.getSize(V()), w = Math.max(z.x * 1.05 + z.z * .4, (z.y + z.z * .4) * 4 / 3) * .54; s.add(m, new T.HemisphereLight('#dfe8f5', '#6a5a4a', 2.2)); const l = new T.DirectionalLight('#ffe0b8', 4); l.position.set(-1, 2, 2); s.add(l); const k = new T.OrthographicCamera(-w, w, w * .75, -w * .75, .01, 50); k.position.copy(c).add(V(1.2, 1.6, 6)); k.lookAt(c); shotR.render(s, k); const o = document.createElement('canvas'); o.width = 288; o.height = 216; o.getContext('2d').drawImage(shotR.domElement, 0, 0); return o; });
export { time, U, BC as CRATE };
