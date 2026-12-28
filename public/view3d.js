// 3D-мир: карта, бойцы, враги, пули, огонь. Правил здесь нет, всё приходит из sim.js. 40 единиц правил = 1 метр; x -> X, y -> Z.
import * as T from 'three';
import { W, H, WEAPONS, ENEMIES, MAPS, SECTORS, DOME, SMOKE, PUFF, AURA, STRIKE, RAIN, segRect } from './sim.js';
import { makeSurfaces } from './surfaces.js';
import { makeFx } from './fx.js';
import { L as LX, FH, FW, FD, flat, flr, holeAt } from './siege.js';
import { buildSiege, lightHook, lightU } from './siege3d.js';
// Второй этаж в правилах сдвинут по x на LX, на экране он стоит над первым
const PX = x => flat(x) / 40, PY = x => x >= LX ? FH / 40 : 0; let siege = null;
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
/* Фактура тел: пятна, мелкое зерно, морщины и трещины, брызги. Одна картинка 256x256 на всех врагов */
const grime = (() => { const N = 256, d = new Uint8Array(N * N * 4), P = Array.from({ length: 5 }, (_, k) => Float32Array.from({ length: 65536 }, (_, i) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); }));
  const n = (x, y, f, k) => { x = (x + N * 4) * f / N; y = (y + N * 4) * f / N; const X = Math.floor(x), Y = Math.floor(y), a = x - X, b = y - Y, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), g = (i, j) => P[k][((Y + j) % f) * 256 + (X + i) % f]; return (g(0, 0) * (1 - u) + g(1, 0) * u) * (1 - v) + (g(0, 1) * (1 - u) + g(1, 1) * u) * v; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4, w = n(x, y, 8, 0) * 14; d[i] = 255 * (n(x, y, 4, 0) * .45 + n(x, y, 9, 1) * .3 + n(x, y, 22, 2) * .25); d[i + 1] = 255 * (n(x, y, 64, 3) * .55 + n(x, y, 128, 4) * .45); d[i + 2] = 255 * Math.min(1, Math.abs(n(x + w, y, 14, 1) - .5) * 1.92 + Math.abs(n(x, y + w, 30, 2) - .5) * 1.2); d[i + 3] = 255 * (n(x, y, 7, 4) * .5 + n(x, y, 19, 0) * .32 + n(x, y, 48, 1) * .18); }
  const t = new T.DataTexture(d, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true; return t; })();
// kind: 0 человек, 1 паук (ноги ходят веером), 2 зверь на четырёх лапах, 3 летун
function skin(kind, h, hipK = .5, armK = ['.095', '.125', '1.', '.36', '.60']) {
  /* 4: человек, у которого машут и руки: замах при ударе, качание на бегу */
  const arms9 = kind !== 4 ? '' : `{ float sd=p.z<0.?1.:-1., aw=max(smoothstep(uH*${armK[0]},uH*${armK[1]},abs(p.z)),smoothstep(uH*.17,uH*.22,p.x)*smoothstep(uH*.045,uH*.07,abs(p.z))*${armK[2]})*smoothstep(uH*${armK[3]},uH*${armK[4]},p.y+p.x*.5)*smoothstep(uH*.94,uH*.86,p.y); float an=-sin(ph)*sd*.30*run+kick*(1.1+.35*sd)+sin(uT*1.3+ph+sd)*.05; p.y-=uH*.79; p.x-=uH*.06; p.xy=rot(an*aw)*p.xy; p.x+=uH*.06; p.y+=uH*.79; }`;
  const m = std({ vertexColors: true, roughness: .7, metalness: 0 });
  m.onBeforeCompile = s => {
    s.uniforms.uT = time; s.uniforms.uH = { value: h }; s.uniforms.uGr = { value: grime };
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 mr; attribute vec4 aAnim; attribute vec3 aTint; varying vec2 vMr; varying float vGlow; varying vec3 vTint, vOp, vOn; uniform float uT, uH;
      mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
      vec3 move(vec3 p){ float ph=aAnim.x, run=aAnim.y, kick=aAnim.z, dead=aAnim.w;
        ${[`float hip=uH*${hipK.toFixed(2)}, knee=uH*${(hipK * .54).toFixed(3)}, side=p.z<0.?1.:-1., w=smoothstep(hip+.03,hip-.16,p.y)*(1.-smoothstep(.40,.52,abs(p.z)))*(1.-smoothstep(.5,.7,abs(p.x)));
          float k=smoothstep(knee+.05,knee-.09,p.y)*w; p.y-=knee; p.xy=rot(-max(0.,-cos(ph)*side)*1.0*run*k)*p.xy; p.y+=knee;
          p.y-=hip; p.xy=rot(sin(ph)*side*.62*run*w)*p.xy; p.y+=hip; p.y+=abs(cos(ph))*.035*run;
          float up=smoothstep(hip,hip+.35,p.y); p.x-=kick*.05*up; p.y-=hip; p.xz=rot(sin(ph)*.05*run*up)*p.xz; p.xy=rot(-run*.05*up+kick*.03*up)*p.xy; p.y+=hip; p.y+=sin(uT*1.7+ph)*.004*up;`,
          `float r=smoothstep(.16,.5,abs(p.z)); float leg=floor(p.x*4.+.5); float q=ph*1.6+leg*2.1+(p.z<0.?1.57:0.); p.x+=sin(q)*.13*run*r; p.y+=max(0.,cos(q))*.12*run*r+sin(uT*3.+ph)*.012; p.x+=kick*.12*step(.2,p.x);`,
          `float w=smoothstep(uH*.34,uH*.12,p.y)*step(.25,abs(p.z)); float s=(p.x>-.6?1.:-1.)*(p.z<0.?1.:-1.); p.x+=sin(ph)*s*.34*run*w; p.y+=max(0.,cos(ph)*s)*.2*run*w; float t=smoothstep(-1.6,-5.,p.x); p.z+=sin(uT*1.3+p.x*.7)*.7*t; float nk=smoothstep(1.7,3.2,p.y); p.z+=sin(uT*.8)*.12*nk; p.y+=sin(uT*1.6)*.03*smoothstep(1.,1.8,p.y); p.x+=kick*.35*nk;`,
          `float w=smoothstep(.10,.5,abs(p.z)); p.y+=sin(uT*13.+ph)*w*.42*abs(p.z)*1.6; p.y+=sin(uT*2.+ph)*.05; p.x+=kick*.1;`][kind % 4]}
        ${arms9}
        if(dead>0.){ p.xy=rot(1.5*dead)*p.xy; p.y+=.22*dead; } if(dead<0.){ p.xy=rot(1.45*dead)*p.xy; p.x-=uH*.45; p.y+=.24; } return p; }`)
      .replace('#include <begin_vertex>', 'vec3 transformed=move(position); vMr=mr.xy; vGlow=color.a; vTint=aTint; vOp=position; vOn=normal;')
      .replace('#include <color_vertex>', '#ifdef USE_COLOR_ALPHA\n vColor=vec4(color.rgb,1.);\n#else\n vColor=color.rgb;\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vMr; varying float vGlow; varying vec3 vTint, vOp, vOn; uniform sampler2D uGr; uniform float uH; float gB=0., gR=0., gS=0.;
      vec4 grimeAt(float f){ vec3 a=abs(vOn); a=a*a; a/=a.x+a.y+a.z+.001; return texture2D(uGr,vOp.zy*f)*a.x+texture2D(uGr,vOp.xz*f)*a.y+texture2D(uGr,vOp.xy*f)*a.z; }`)
      .replace('#include <color_fragment>', `vec3 vc=vColor.rgb; vc=mix(vc/12.92,pow((vc+.055)/1.055,vec3(2.4)),step(.04045,vc)); vc*=vTint;
      vec4 gA=grimeAt(1.15), gF=grimeAt(4.3); float body=1.-step(.01,vGlow);
      vc=mix(vc,vec3(dot(vc,vec3(.35,.5,.15))),.22*body); vc*=mix(1.,.24+.70*gA.r,body)*mix(1.,.72+.38*gF.g,body); vc=mix(vc,vc*vec3(.42,.36,.30),smoothstep(.34,.06,gF.b)*.75*body);
      ${kind % 4 === 0 ? 'gS=smoothstep(.58,.68,gA.a+.10*gF.r)*body*(1.-vMr.x*.8); vc=mix(vc,vec3(.045,.004,.003)*(.6+gF.g),gS*.9); vc*=mix(1.,smoothstep(-.1,.55,vOp.y/uH)*.45+.55,body);' : ''}
      gB=(gF.b*.9+gF.g*.45+gA.b*.5)*body; gR=(gF.r-.5)*.35-gS*.35; diffuseColor.rgb=vc;`)
      .replace('#include <normal_fragment_maps>', 'vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition), r1=cross(sy,normal), r2=cross(normal,sx); float dt9=dot(sx,r1), bk=.010*smoothstep(13.,2.5,length(vViewPosition)), hx=clamp(dFdx(gB),-.25,.25)*bk, hy=clamp(dFdy(gB),-.25,.25)*bk; normal=normalize(abs(dt9)*normal-sign(dt9)*(hx*r1+hy*r2));')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(vMr.y+gR,.16,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vMr.x*.75;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*vGlow*2.4;');
  };
  const base = m.onBeforeCompile; m.onBeforeCompile = s => { base(s); lightHook(s); };
  m.customProgramCacheKey = () => 'skin' + kind; return m;
}
// Краска вершин для бойцов, оружия и предметов: цвет, металл, шероховатость и свечение из Blender
// arms: вид из глаз, рисуются только руки (кости 3-8)
const vms = {}; export const vmat = (arms = false) => vms[arms] ??= (() => { const m = std({ vertexColors: true, roughness: .7 }); m.onBeforeCompile = s => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 mr;varying vec2 vMr;varying float vGlow;' + (arms ? 'varying float vArm;' : '')).replace('#include <begin_vertex>', '#include <begin_vertex>\nvMr=mr.xy;vGlow=color.a;' + (arms ? 'vArm=dot(skinWeight,step(vec4(3.),skinIndex)*step(skinIndex,vec4(8.)));' : '')).replace('#include <color_vertex>', '#ifdef USE_COLOR_ALPHA\n vColor=vec4(color.rgb,1.);\n#else\n vColor=color.rgb;\n#endif');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vMr;varying float vGlow;' + (arms ? 'varying float vArm;' : '')).replace('#include <color_fragment>', (arms ? 'if(vArm<.86)discard;' : '') + 'vec3 vc=vColor.rgb; vc=mix(vc/12.92,pow((vc+.055)/1.055,vec3(2.4)),step(.04045,vc)); diffuseColor.rgb=vc;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(vMr.y,.12,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vMr.x*.75;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*vGlow*2.4;'); }; const base = m.onBeforeCompile; m.onBeforeCompile = s => { base(s); lightHook(s); }; m.customProgramCacheKey = () => 'vmat' + arms; return m; })();
// Предмет на карте: модель, если она есть, иначе простая коробка
const missing = new Set(); export function item(name, x, h, y, rot = 0, s = 1, tilt = 0) { if (missing.has(name)) return null; const o = thing('m_' + name, () => { const g = new T.Group(); model(name).then(q => { const m = new T.Mesh(q, vmat()); m.castShadow = m.receiveShadow = true; g.add(m); }).catch(() => missing.add(name)); return g; }); o.position.set(PX(x), h + PY(x), y * U); o.rotation.set(tilt, -rot, 0, 'YXZ'); o.scale.setScalar(s); return o; }
// Толпа одного вида рисуется одним вызовом
const HIPS = { brute: .38 }, ARMS9 = { brute: ['.235', '.29', '0.', '-9.', '-8.'] }, crowds = {}, M4 = new T.Matrix4(), Q = new T.Quaternion(), UP = V(0, 1, 0), P3 = V(), S3 = V();
function crowd(name, kind, max) {
  return crowds[name] ??= (() => { const c = { n: 0, max, mesh: null }; c.ready = model(name).then(g0 => {
    const g = g0.clone(); g.userData = g0.userData; c.anim = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4); c.tint = new T.InstancedBufferAttribute(new Float32Array(max * 3), 3); g.setAttribute('aAnim', c.anim); g.setAttribute('aTint', c.tint);
    const m = c.mesh = new T.InstancedMesh(g, skin(kind, g.userData.h, HIPS[name], ARMS9[name]), max); m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; m.count = 0; scene.add(m); }).catch(e => console.warn('нет модели', e.message)); return c; })();
}
function put(name, kind, max, x, y, ang, s, ph, run, kick, dead, tint, lift = 0) {
  const c = crowd(name, kind, max); if (!c.mesh || c.n >= max) return; const i = c.n++;
  M4.compose(P3.set(PX(x), lift + PY(x), y * U), Q.setFromAxisAngle(UP, -ang), S3.set(s, s, s)); c.mesh.setMatrixAt(i, M4); c.anim.setXYZW(i, ph, run, kick, dead); c.tint.setXYZ(i, tint[0], tint[1], tint[2]);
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

/* ---------- частицы, взрывы, следы, снаряды: fx.js ---------- */
let fx; export { K } from './fx.js'; export let spark, puff, boom, muzzle, shell, impact, mark;
function particles() { fx = makeFx(T, scene, U, PX, PY, (X, Z) => siege && !holeAt(X / U, Z / U) ? FH * U : 0); ({ spark, puff, boom, muzzle, shell, impact, mark } = fx); tr.geometry = fx.traceG; tr.material = fx.traceM; tr.renderOrder = 4; }
// Снаряд носом по скорости: arrow, grenade, slug, missile рисует fx.js, остальное берём из models. Стрел много, они рисуются одним вызовом
let arrows, an = 0; const nose = V(), head = V(1, 0, 0), roll = new T.Quaternion();
export function fly(name, x, h, y, vx, vh, vy, s = 1, spin = 0) {
  Q.setFromUnitVectors(head, nose.set(vx * U, vh, vy * U).normalize()); if (spin) Q.multiply(roll.setFromAxisAngle(head, spin));
  if (name === 'arrow') { arrows ??= (() => { const m = new T.InstancedMesh(fx.shotG('arrow'), vmat(), 200); m.frustumCulled = false; scene.add(m); return m; })(); if (an < 200) arrows.setMatrixAt(an++, M4.compose(P3.set(PX(x), h + PY(x), y * U), Q, S3.setScalar(s))); return; }
  const o = thing('f_' + name, () => { const g = new T.Group(); if (name === 'rocketfw' || name === 'w_spear') model(name).then(q => g.add(new T.Mesh(q, vmat()))).catch(() => {}); else g.add(new T.Mesh(fx.shotG(name), vmat())); return g; }); o.position.set(PX(x), h + PY(x), y * U); o.quaternion.copy(Q); o.scale.setScalar(s);
}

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
export function circle(x, y, r, col, fill = 0) { const o = thing('ring', () => new T.Mesh(ringG, basic(col, .9))); o.material.color.set(col); o.position.set(PX(x), .05 + PY(x), y * U); o.scale.setScalar(r * U); if (fill) { const d = thing('disc', () => new T.Mesh(discG, basic(col, .2))); d.material.color.set(col); d.material.opacity = fill; d.position.set(PX(x), .04 + PY(x), y * U); d.scale.setScalar(r * U); } }
const boxG = new T.BoxGeometry(1, 1, 1), ballG = new T.SphereGeometry(1, 20, 14), BC = { gun: '#6b747d', drop: '#6b747d', ammo: '#2f8a3d', med: '#f0c22e', syr: '#12939b', nade: '#a34a22', smoke: '#8b949c', arrows: '#8e2a1c', helm: '#4c6078', vest: '#2f4f7d', nv: '#1f3d2a', defib: '#1f66d0', special: '#7a2f8a', miracle: '#ffd23c' };
export function solid(kind, x, h, y, sx, sy, sz, col, em = 0, rot = 0, ball = false) { const o = thing(kind, () => { const m = new T.Mesh(ball ? ballG : boxG, std({ roughness: .5, metalness: .3 })); m.castShadow = true; return m; }); o.material.color.set(col); o.material.emissive.set(col); o.material.emissiveIntensity = em; o.position.set(PX(x), h + PY(x), y * U); o.scale.set(sx, sy, sz); o.rotation.y = -rot; return o; }

/* ---------- бойцы и враги ---------- */
export const BODY = { titan: 'titan', phantom: 'phantom', spec: 'spec', shooter: 'shooter', gunner: 'gunner', spartan: 'spartan', jugg: 'jugg', jester: 'jester' };
const EU = new T.Euler(), QG = new T.Quaternion(); export function chunk(name, x, h, y, rx, ry, rz, s, tint = ONE) { const c = crowd(name, 0, 40); if (!c.mesh || c.n >= 40) return; const i = c.n++; c.mesh.setMatrixAt(i, M4.compose(P3.set(PX(x), h + PY(x), y * U), QG.setFromEuler(EU.set(rx, ry, rz, 'YXZ')), S3.setScalar(s))); c.anim.setXYZW(i, 0, 0, 0, 0); c.tint.setXYZ(i, tint[0], tint[1], tint[2]); }
const vt9 = [1, 1, 1], ONE = [1, 1, 1], FOE = { walker: [['zw1', 'zw2'], 4, 1, [1, 1, 1]], runner: [['zr1', 'zr2', 'zr3'], 4, .98, ONE], armored: ['zarm', 4, 1.08, ONE], spewer: ['zfat', 4, 1.1, [.8, 1.25, .5]], boomer: ['zfat', 4, 1.14, [1.35, .85, .5]], tank: ['brute', 4, 1.75, [1.1, .85, .72]], brute: ['brute', 4, 1.6, ONE], butcher: ['brute', 4, 1.95, [1.5, .75, .7]], colossus: ['brute', 4, 2.5, [.6, .7, .78]], plague: ['zfat', 4, 2.1, [.6, 1.0, .45]],
  spitter: ['bug', 1, .85, ONE], skitter: ['bug', 1, .62, [1.7, .7, .45]], queen: ['bug', 1, 2.1, [1.3, .55, 1.6]], dragon: ['dragon', 2, 1.25, [.8, .8, .85]], drakling: ['drakling', 3, 1.25, ONE], summoner: ['summoner', 0, .88, ONE], knight: ['knight', 0, 1.8, ONE], spider: ['spider', 1, 1.2, ONE], feeler: ['feeler', 0, 1.05, ONE], hugger: ['spider', 1, .45, [1.7, 1.2, .95]] };
export const heightOf = t => ({ dragon: 5.2, colossus: 4.6, plague: 3.9, butcher: 3.6, tank: 3.2, brute: 2.95, queen: 2.8, summoner: 2.5, nest: 1.8, cocoon: 1.6, drakling: 2.9, skitter: .95, spitter: 1.3, spider: .85, knight: 2.2, feeler: 2.1, hugger: .35 }[t] || 1.85);
export function foe(t, x, y, ang, ph, run, kick, cold, h = 0, crawl = 0, id = 0) {
  if (t === 'nest' || t === 'cocoon') { const k = 1 + Math.sin(time.value * 3 + x) * .05, c = t === 'nest' ? '#6d2f63' : '#7f9040'; solid(t, x, .7 * k, y, k, .9 * k, k, c, .12, 0, true); for (let i = 0; i < 5; i++) solid(t + 'b', x + Math.cos(i * 1.257) * 26, .7 + Math.sin(i * 2.1) * .3, y + Math.sin(i * 1.257) * 26, .22, .22, .22, t === 'nest' ? '#ff5ad0' : '#d6ff5a', 1.6, 0, true); return; }
  const f = FOE[t]; if (!f) return; const c = cold ? [.6, 1.1, 1.7] : f[3]; if (Array.isArray(f[0])) { const k = 1 + ((id * 7) % 5 - 2) * .03, q = 1 + ((id * 13) % 7 - 3) * .05; c === f[3] && (vt9[0] = c[0] * q, vt9[1] = c[1], vt9[2] = c[2] * (2 - q)); put(f[0][id % f[0].length], f[1], 96, x, y, ang, f[2] * k, ph, run, kick, crawl ? -.92 : 0, cold ? c : vt9, h); }
  else put(f[0], f[1], f[0] === 'dragon' ? 3 : f[0] === 'summoner' ? 9 : 96, x, y, ang, f[2], ph, run, kick, crawl && f[1] % 4 === 0 ? -.92 : 0, c, (f[1] === 3 ? 1.5 : 0) + h);
  if (siege) shade(x, y, ENEMIES[t].r * 1.5, h);
}
export function hero(cls, x, y, ang, ph, run, kick, down, ghost, lift = 0) { put(BODY[cls] || 'spec', 0, 24, x, y, ang, 1, ph, run, kick, down, ghost ? [2.2, 1.7, .9] : ONE, lift); }
const tr = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ color: '#fff', fog: false }), 160), tc = new T.Color(); let tn = 0; tr.frustumCulled = false;
const tq = new T.Quaternion(), td = V(), tx = V(1, 0, 0); export function tracer3(x, h, y, vx, vh, vy, L, w, col) { if (tn >= 160) return; td.set(vx, vh, vy).normalize(); M4.compose(P3.set(PX(x) - td.x * L / 2, h + PY(x) - td.y * L / 2, y * U - td.z * L / 2), tq.setFromUnitVectors(tx, td), S3.set(L, w * 5, w * 5)); tr.setMatrixAt(tn, M4); tr.setColorAt(tn++, tc.set(col).multiplyScalar(2.2)); }
export function tracer(x, y, ux, uy, L, w, col, h = 1.38) { if (tn >= 160) return; M4.compose(P3.set(PX(x) - ux * L / 2 * U, h + PY(x), (y - uy * L / 2) * U), Q.setFromAxisAngle(UP, -Math.atan2(uy, ux)), S3.set(L * U, w * 5, w * 5)); tr.setMatrixAt(tn, M4); tr.setColorAt(tn++, tc.set(col).multiplyScalar(2.2)); }

// Пятно тени под ногами: в лаборатории нет солнца
let shades, shn = 0; export function shade(x, y, r, h = 0) { if (!siege || shn >= 130) return; shades ??= (() => { const n = 64, d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) d[i * 4 + 3] = 190 * Math.max(0, 1 - Math.hypot((i % n) - 31.5, (i / n | 0) - 31.5) / 32) ** 1.4; const t = new T.DataTexture(d, n, n); t.magFilter = T.LinearFilter; t.needsUpdate = true; const m = new T.InstancedMesh(new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, color: '#000', fog: false }), 130); m.frustumCulled = false; m.renderOrder = 1; scene.add(m); return m; })(); const k = Math.max(.3, 1 - h / 6); shades.setMatrixAt(shn++, M4.compose(P3.set(PX(x), PY(x) + (x >= LX || h < 3 || !holeAt(x, y) ? .025 : .025), y * U), Q.identity(), S3.setScalar(r * U * k))); }

/* ---------- вещи способностей и мутанты ---------- */
const glossy = (c, o = {}) => { const m = std({ color: c, roughness: .22, metalness: .25, ...o }); m.onBeforeCompile = lightHook; m.customProgramCacheKey = () => 'gear'; return m; };
// Рояль Шута: лакированный корпус, открытая крышка, клавиши, три ножки, золотые педали
const pianoKeys = () => { const c = document.createElement('canvas'); c.width = 512; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#f3efe2'; x.fillRect(0, 0, 512, 64); x.fillStyle = '#b9b3a2'; for (let i = 0; i <= 52; i++) x.fillRect(i * 512 / 52, 0, 1, 64); x.fillStyle = '#15110f'; for (let i = 0; i < 52; i++) if (![2, 6].includes(i % 7)) x.fillRect((i + .68) * 512 / 52, 0, 6.2, 40); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };
export function piano(x, y, h, turn = 0, wob = 0, left = 2) {
  const o = thing('piano3', () => { const g = new T.Group(), lack = glossy('#3a1214', { roughness: .14, metalness: .3 }), red = glossy('#8a1420', { roughness: .3 }), gold = glossy('#d9a23a', { roughness: .25, metalness: .9 });
    const S = new T.Shape(); S.moveTo(-1.15, 0); S.lineTo(1.15, 0); S.lineTo(1.15, -.9); S.bezierCurveTo(1.15, -1.5, .5, -1.4, .35, -1.95); S.bezierCurveTo(.2, -2.6, -.5, -2.75, -.85, -2.5); S.bezierCurveTo(-1.15, -2.3, -1.15, -2, -1.15, -1.6); S.closePath();
    const body = new T.Mesh(new T.ExtrudeGeometry(S, { depth: .34, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 2, curveSegments: 18 }), lack); body.rotation.x = -Math.PI / 2; body.rotation.z = Math.PI; body.position.y = .78; const wrap = new T.Group(); wrap.add(body); const lid = new T.Mesh(new T.ExtrudeGeometry(S, { depth: .03, bevelEnabled: false, curveSegments: 18 }), lack); lid.rotation.x = -Math.PI / 2; lid.rotation.z = Math.PI; const hinge = new T.Group(); hinge.position.set(1.15, 1.17, 0); lid.position.x = -1.15; hinge.add(lid); hinge.rotation.z = -.62; wrap.add(hinge);
    const board = new T.Mesh(new T.BoxGeometry(2.3, .1, .42), lack); board.position.set(0, .83, -.22); const keys = new T.Mesh(new T.BoxGeometry(2.0, .05, .24), [lack, lack, glossy('#ffffff', { map: pianoKeys(), roughness: .35, metalness: 0 }), lack, lack, lack]); keys.position.set(0, .90, -.24); const felt = new T.Mesh(new T.BoxGeometry(2.04, .02, .03), red); felt.position.set(0, .93, -.10); wrap.add(board, keys, felt);
    for (const [a, b] of [[-.95, .15], [.95, .15], [-.35, 2.1]]) { const l = new T.Mesh(new T.CylinderGeometry(.09, .055, .78, 10), lack), w = new T.Mesh(new T.SphereGeometry(.07, 10, 8), gold); l.position.set(a, .42, b); w.position.set(a, .06, b); wrap.add(l, w); } for (const k of [-.12, 0, .12]) { const q = new T.Mesh(new T.BoxGeometry(.05, .02, .2), gold); q.position.set(k, .10, .02); wrap.add(q); } const rod = new T.Mesh(new T.CylinderGeometry(.02, .02, .5, 8), gold); rod.position.set(0, .33, .1); wrap.add(rod); wrap.position.set(0, 0, -.9); g.add(wrap); g.traverse(m => { if (m.isMesh) m.castShadow = true; }); return g; });
  o.position.set(PX(x) + wob, h + PY(x), y * U + wob * .7); o.rotation.set(wob * .6, turn, wob); o.scale.setScalar(1.05 + (left < .7 ? (.7 - left) * .25 : 0));
}
// Дрон Спецназовца: корпус, четыре винта, красный глаз
export function drone(x, y, h, a, now) { const o = thing('drone3', () => { const g = new T.Group(), dark = glossy('#56646e', { roughness: .4 }), eye = new T.MeshBasicMaterial({ color: '#ff3b22' }), blur = new T.MeshBasicMaterial({ color: '#9fb4c0', transparent: true, opacity: .28, side: T.DoubleSide, depthWrite: false }); g.add(new T.Mesh(new T.BoxGeometry(.26, .09, .18), dark)); const e = new T.Mesh(new T.SphereGeometry(.035, 8, 6), eye); e.position.set(.14, 0, 0); const gun = new T.Mesh(new T.CylinderGeometry(.014, .014, .2, 6).rotateZ(Math.PI / 2), dark); gun.position.set(.14, -.07, 0); g.add(e, gun); for (const [i, k] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const arm = new T.Mesh(new T.BoxGeometry(.2, .02, .025), dark), r = new T.Mesh(new T.CircleGeometry(.12, 16).rotateX(-Math.PI / 2), blur); arm.position.set(i * .11, .03, k * .11); arm.rotation.y = -i * k * .78; r.position.set(i * .19, .06, k * .19); g.add(arm, r); } return g; }); o.position.set(PX(x), h + PY(x), y * U); o.rotation.set(Math.sin(now / 90) * .05, -a - Math.PI / 2, Math.sin(now / 130) * .08); }
// Щупальца: из головы тянутся живые жгуты и шарят вокруг
let tent, tents = 0; const feelV = V(), feelW = V();
export function feelers(x, y, h, ang, now, reach) {
  tent ??= (() => { const m = new T.InstancedMesh(new T.CylinderGeometry(.75, 1, 1, 7), glossy('#5a2730', { roughness: .28, metalness: 0 }), 420); m.frustumCulled = false; scene.add(m); return m; })();
  for (let k = 0; k < 7; k++) { const far = k < 4 ? reach * U * (.55 + .45 * Math.sin(now / 900 + k * 1.7)) : .75, a = ang + (k < 4 ? Math.sin(now / 1400 + k * 2.1) * 2.6 : k * 2.1 + Math.sin(now / 500 + k)), N = k < 4 ? 14 : 6; let px = PX(x), py = h + PY(x), pz = y * U; for (let i = 1; i <= N && tents < 420; i++) { const q = i / N, w = (Math.sin(now / 420 + k * 2 + i * .85) * .34 + Math.sin(now / 700 + k * 5 + i * .4) * .3) * q, s = far * q, down = k < 4 ? (h - .12) * Math.min(1, q * 1.5) ** 1.6 : -.16 * Math.sin(q * 3.1) + q * q * .75, nx = PX(x) + Math.cos(a + w) * s - Math.sin(a) * w * .8, nz = y * U + Math.sin(a + w) * s + Math.cos(a) * w * .8, ny = h + PY(x) - down + Math.sin(now / 300 + i + k) * .05 + (k < 4 ? .06 : 0); feelV.set(nx - px, ny - py, nz - pz); const l = feelV.length() || .01; Q.setFromUnitVectors(UP, feelW.copy(feelV).divideScalar(l)); const t = .05 * (1.12 - q) ** .8 * (k < 4 ? 1 : .8) * (1 + .12 * (i % 2)); tent.setMatrixAt(tents++, M4.compose(P3.set((px + nx) / 2, (py + ny) / 2, (pz + nz) / 2), Q, S3.set(t, l * 1.12, t))); px = nx; py = ny; pz = nz; } }
}
// Паучок прыгает прямо в лицо
export function onFace(k) { const o = thing('face3', () => { const g = new T.Group(); model('spider').then(q => { const m = new T.Mesh(q, vmat()); m.rotation.set(0, -Math.PI / 2, 0); g.add(m); }); return g; }), d = dir(), z = .85 - Math.sin(Math.min(1, k * 2.2) * 1.57) * .52 + Math.max(0, k - .6) * 1.6; o.position.copy(cam.position).addScaledVector(d, z); o.quaternion.copy(cam.quaternion); o.rotateX(-1.25 + Math.sin(k * 40) * .12); o.rotateZ(Math.sin(k * 31) * .15); o.scale.setScalar(.42); }
// Блинчик: зомби, расплющенный молотком Шута
const flatT = {}; export function pancake(x, y, r, a, k, skin, cloth, blood) { const key = skin + cloth, m = flatT[key] ??= (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), e = (x, y, a, b, r, c2) => { g.fillStyle = c2; g.beginPath(); g.ellipse(x, y, a, b, r, 0, 7); g.fill(); }; g.translate(128, 128); for (let i = 0; i < 26; i++) { const q = Math.random() * 7, d = 60 + Math.random() * 60; e(Math.cos(q) * d, Math.sin(q) * d, 4 + Math.random() * 14, 3 + Math.random() * 9, q, blood); } e(0, 0, 74, 88, 0, blood); for (const s of [-1, 1]) { e(s * 30, 74, 15, 46, s * -.28, cloth); e(s * 34, 118, 15, 9, s * .4, '#1c1713'); e(s * 66, -4, 13, 48, s * .95, skin); e(s * 100, 28, 12, 10, 0, skin); } e(0, 12, 46, 62, 0, cloth); e(0, 30, 40, 26, 0, '#00000030'); e(0, -70, 34, 30, 0, skin); e(-12, -76, 8, 8, 0, '#f3efd8'); e(13, -74, 10, 10, 0, '#f3efd8'); e(-12, -76, 3, 3, 0, '#111'); e(13, -74, 4, 4, 0, '#111'); e(0, -54, 15, 6, 0, '#3a0b0b'); e(6, -48, 6, 11, .3, '#b4484a'); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const q = std({ map: t, transparent: true, roughness: .5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); q.onBeforeCompile = lightHook; q.customProgramCacheKey = () => 'flat'; return q; })(); const o = thing('flat' + key, () => new T.Mesh(new T.PlaneGeometry(3.4, 3.4).rotateX(-Math.PI / 2), m)); m.opacity = 1; o.position.set(PX(x), .03 + PY(x) - (1 - k) * .04, y * U); o.rotation.y = a; o.scale.setScalar(r * 1.35 * (.6 + .4 * k)); }

/* ---------- камера ---------- */
const ray = V();
export const dir = () => ray.set(0, 0, -1).applyEuler(cam.rotation);
// Точка под прицелом: земля, стена или враг. В неё и летит пуля, хотя камера стоит за плечом
const FLOOR = .02; export function target(walls, foes, from, far = 1600) {
  const d = dir().clone(), o = cam.position, ox = o.x / U, oy = o.z / U, dx = d.x / U, dz = d.z / U, fx = flat(from.x), up = PY(from.x), back = Math.max(0, ((fx - ox) * d.x + (from.y - oy) * d.z) * U / Math.max(.05, d.x * d.x + d.z * d.z)); let t = far * U, hit = false; const t0 = Math.min(back + .35, 6);
  const slab = y => { const q = (y - o.y) / d.y; if (q > .05 && q < t && !(y > 1 && y < 6 && holeAt(ox + dx * q, oy + dz * q))) t = q; };
  if (d.y < -.001) { if (siege) slab(FH * U + FLOOR); slab(FLOOR); } else if (siege && d.y > .001) { slab(FH * U - .2); slab(FH * U * 2 - .1); }
  for (const b of walls) { if (b.void) continue; let a = t0, e = t; const bx = flat(b.x), y0 = siege ? PY(b.x) : 0, top = y0 + (b.tall ? b.top ? b.top * U : b.z ? b.z * U : 2.6 : b.z ? b.z * U : .9), lo0 = b.vent ? y0 + 1.1 : y0; for (const [p, v, lo, hi] of [[ox, dx, bx, bx + b.w], [oy, dz, b.y, b.y + b.h], [o.y, d.y, lo0, top]]) { if (Math.abs(v) < 1e-9) { if (p < lo || p > hi) { a = 1e9; break; } continue; } let q = (lo - p) / v, w = (hi - p) / v; if (q > w) [q, w] = [w, q]; a = Math.max(a, q); e = Math.min(e, w); } if (a < e && a > t0) { t = a; hit = false; } }
  for (const [x, y, , ty, , , , fh = 0] of foes) { const r = ENEMIES[ty].r + 4, ex = ox - flat(x), ey = oy - y, A = dx * dx + dz * dz, B = ex * dx + ey * dz, C = ex * ex + ey * ey - r * r, D = B * B - A * C; if (D < 0) continue; const q = (-B - Math.sqrt(D)) / A; if (q < t0 * .6 || q > t) continue; const h = o.y + d.y * q - PY(x) - fh * U, fly = ty === 'drakling' ? 1.4 : 0; if (h > fly - .1 && h < heightOf(ty) + .15) { t = q; hit = true; } }
  return { x: ox + dx * t + (from.x >= LX ? LX : 0), y: oy + dz * t, z: siege ? (o.y + d.y * t - up) / U : Math.max(0, (o.y + d.y * t) / U), hit };
}
export function camera(pos, walls, dt, shake, down, mode = 0, lift = 0, fast = false) {
  const a = look.yaw, back = 2.75, side = .68, c = Math.cos(a), s = Math.sin(a), cp = Math.cos(look.pitch), hx = pos.x * U - s * side, hz = pos.y * U + c * side, hy = (down ? 1 : 1.82) - Math.max(-.6, Math.min(.6, look.pitch)) * .25; let k = 1; const bx = -c * cp * back, bz = -s * cp * back;
  for (const b of walls) if (b.tall || b.z > 60 && b.z > (pos.h || 0) + 45) { const q = segRect(pos.x, pos.y, (hx + bx) / U, (hz + bz) / U, b, 7); if (q >= 0) k = Math.min(k, Math.max(.12, q - .06)); }
  const wx = PX(pos.x), wy = PY(pos.x); cam.position.set(wx + (hx + bx - pos.x * U) * k, Math.max(.25, hy - Math.sin(look.pitch) * back * k), pos.y * U + (hz + bz - pos.y * U) * k); cam.rotation.set(look.pitch + (Math.random() - .5) * shake * .0022, -a - Math.PI / 2 + (Math.random() - .5) * shake * .0022, 0);
  cam.position.y += lift + wy;
  if (mode === 1 && !down) cam.position.set(wx + c * .10, 1.64 + lift + wy, pos.y * U + s * .10);
  if (mode === 2) { let q = 1; for (const b of walls) if (b.tall) { const t = segRect(pos.x, pos.y, pos.x + c * 120, pos.y + s * 120, b, 7); if (t >= 0) q = Math.min(q, Math.max(.25, t - .06)); } cam.position.set(wx + c * 3 * q, 1.7 + lift + wy, pos.y * U + s * 3 * q); cam.rotation.set(-.08, -a + Math.PI / 2, 0); }
  const want = (mode === 1 ? 74 : 64) + (fast ? 9 : 0); if (Math.abs(cam.fov - want) > .1) { cam.fov += (want - cam.fov) * Math.min(1, dt * 10); } cam.updateProjectionMatrix(); cam.updateMatrixWorld();
}
export function project(x, h, y, w, hh) { const p = P3.set(PX(x), h + PY(x), y * U).project(cam); return { x: (p.x + 1) / 2 * w, y: (1 - p.y) / 2 * hh, on: p.z < 1 && Math.abs(p.x) < 1.05 && Math.abs(p.y) < 1.1, behind: p.z >= 1, sx: p.x }; }

/* ---------- кадр ---------- */
export function begin(map, walls, key) { if (key !== wallKey) { wallKey = key; fx.clear(); const on = map === 'siege'; if (!on && siege) { sun.visible = true; lightU.k.value = 0; } siege = null; if (on) { if (level) scene.remove(level); level = new T.Group(); scene.add(level); siege = buildSiege(T, level, SF, model, vmat); sun.visible = false; floor.visible = false; } else { floor.visible = true; build(map, walls, map !== 'port'); } } for (const k in crowds) crowds[k].n = 0; for (const k in pool) { for (const o of pool[k].a) o.visible = false; pool[k].n = 0; } tn = 0; shn = 0; tents = 0; if (!tr.parent) scene.add(tr); }
export const siegeFrame = (state, z, dt, night) => siege?.frame(state, z, dt, time.value, cam.position, night ? .5 : 2.9);
export const siegeHit = (k, broke) => k >= 0 ? siege?.hit(k) : siege?.break();
let tick2 = 0; export function end(dt, pos, ang, night, lights, torchOn, w, h, q) {
  time.value += dt; fx.step(dt, R.domElement.height, cam.aspect, night); if (arrows) { arrows.count = an; arrows.visible = an > 0; arrows.instanceMatrix.needsUpdate = true; } an = 0; for (const k in crowds) { const c = crowds[k]; if (c.mesh) { c.mesh.count = c.n; c.mesh.visible = c.n > 0; c.mesh.instanceMatrix.needsUpdate = c.anim.needsUpdate = c.tint.needsUpdate = true; } } tr.count = tn; tr.instanceMatrix.needsUpdate = true; if (tr.instanceColor) tr.instanceColor.needsUpdate = true;
  if (tent) { tent.count = tents; tent.visible = tents > 0; tent.instanceMatrix.needsUpdate = true; }
  if (shades) { shades.count = shn; shades.visible = shn > 0; shades.instanceMatrix.needsUpdate = true; }
  const n = night ? 1 : 0; sky.material.uniforms.n.value = n; sky.position.copy(cam.position); scene.fog.color.copy(night ? fogNight : fogDay); scene.fog.near = night ? 4 : 12; scene.fog.far = night ? 42 : 95; sun.intensity = night ? .22 : 4.2; sun.color.set(night ? '#7fa0d8' : '#ffb878'); hemi.intensity = night ? .16 : 1.7; scene.environmentIntensity = night ? .05 : .55;
  if (siege) { scene.fog.color.set('#05090d'); scene.fog.near = 9; scene.fog.far = night ? 46 : 78; hemi.intensity = night ? .06 : .34; scene.environmentIntensity = night ? .02 : .07; }
  const px = PX(pos.x), py = PY(pos.x) + (siege ? (pos.h || 0) * U : 0), sx = Math.round(px), sz = Math.round(pos.y * U); sun.target.position.set(sx, 0, sz); sun.position.set(sx - 33, 17, sz + 18); sun.target.updateMatrixWorld();
  const dark = !!night || !!siege; if (torch.visible !== dark) torch.visible = dark; torch.intensity = torchOn ? siege && !night ? 60 : 130 : 0; torch.position.set(px + Math.cos(ang) * .95, 1.6 + py, pos.y * U + Math.sin(ang) * .95); /* впереди ствола, иначе засвечивает оружие в руках */ torch.target.position.set(px + Math.cos(ang) * 8, py + (siege ? 1.6 + Math.tan(look.pitch) * 8 : 1.0), pos.y * U + Math.sin(ang) * 8); torch.target.updateMatrixWorld();
  lamps.forEach((l, i) => { const s = lights[i]; l.intensity = s ? Math.min(200, s.r) * .16 * Math.max(0, s.life / s.max) : 0; if (s) { l.position.set(PX(s.x), (s.h || 1.4) + PY(s.x), s.y * U); l.distance = Math.max(6, s.r * U * 2.2); l.color.set(s.c || '#ffb060'); } });
  if (R.domElement.width !== (w * q | 0) || R.domElement.height !== (h * q | 0)) { R.setSize(w * q | 0, h * q | 0, false); cam.aspect = w / h; cam.updateProjectionMatrix(); } R.shadowMap.needsUpdate = !siege && (tick2 ^= 1) === 0; /* тени через кадр */ R.render(scene, cam);
}
const domeG = new T.SphereGeometry(DOME * U, 32, 16, 0, TAU, 0, Math.PI / 2);
export const dome = (x, y) => { const o = thing('dome', () => new T.Mesh(domeG, new T.MeshBasicMaterial({ color: '#48e5ff', transparent: true, opacity: .15, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending }))); o.position.set(PX(x), PY(x), y * U); return o; };
export const Vec = T.Vector3, Light = T.PointLight; const ev = V(); export const eyeIn = (x, h, y, ang) => { ev.copy(cam.position); const dx = ev.x - PX(x), dz = ev.z - y * U, c = Math.cos(ang), s = Math.sin(ang); return ev.set(dx * c + dz * s, ev.y - h * U - PY(x), -dx * s + dz * c); };
// Снимок модели для ячейки инвентаря
let shotR; export const shot = name => model(name).then(g => { shotR ??= (() => { const r = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); r.setSize(288, 216, false); r.toneMapping = T.ACESFilmicToneMapping; return r; })(); const s = new T.Scene(), m = new T.Mesh(g, vmat()), b = new T.Box3().setFromBufferAttribute(g.attributes.position), c = b.getCenter(V()), z = b.getSize(V()), w = Math.max(z.x * 1.05 + z.z * .4, (z.y + z.z * .4) * 4 / 3) * .54; s.add(m, new T.HemisphereLight('#dfe8f5', '#6a5a4a', 2.2)); const l = new T.DirectionalLight('#ffe0b8', 4); l.position.set(-1, 2, 2); s.add(l); const k = new T.OrthographicCamera(-w, w, w * .75, -w * .75, .01, 50); k.position.copy(c).add(V(1.2, 1.6, 6)); k.lookAt(c); shotR.render(s, k); const o = document.createElement('canvas'); o.width = 288; o.height = 216; o.getContext('2d').drawImage(shotR.domElement, 0, 0); return o; });
export { time, U, BC as CRATE };
