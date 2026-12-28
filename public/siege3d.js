/* Вид тёмной лаборатории: стены, два пола с дырой, двери, стёкла, лифт, завалы и свет. План берётся из siege.js, поверхности из surfaces.js */
import { SIEGE, FW, FD, L, FH, HOLES, LAMPS, LIFT, ROOMS, VENT_H, flat, flr } from './siege.js';
const U = 1 / 40, HI = FH * U, DOOR = 108;

/* Свет считается один раз: на каждом этаже карта освещённости с тенями от стен. Берут её стены, пол и все персонажи. RGB обычный свет, A красный аварийный */
const beamK = { value: .5 };
export const lightU = { map: { value: null }, k: { value: 0 }, red: { value: 1 } };
export const lightHook = s => {
  s.uniforms.uLM = lightU.map; s.uniforms.uLK = lightU.k; s.uniforms.uLR = lightU.red;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLW,vLN;').replace('#include <project_vertex>', '#include <project_vertex>\n{vec4 lw=vec4(transformed,1.);vec3 ln=normal;\n#ifdef USE_INSTANCING\nlw=instanceMatrix*lw;ln=mat3(instanceMatrix)*ln;\n#endif\nvLW=(modelMatrix*lw).xyz;vLN=normalize(mat3(modelMatrix)*ln);}');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uLM;uniform float uLK,uLR;varying vec3 vLW,vLN;').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
    if(uLK>0.){ float up=step(${(HI - .12).toFixed(2)},vLW.y); vec2 q=(vLW.xz+vLN.xz*.62)/vec2(${(FW * U).toFixed(1)},${(FD * U).toFixed(1)}); vec4 lm=texture2D(uLM,vec2(q.x,(q.y+up)*.5)); float hy=(vLW.y-up*${HI.toFixed(2)})/${HI.toFixed(2)}; float sh=.62+.38*vLN.y*sign(.5-hy+.35)+.10*vLN.x;
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*(lm.rgb*(.75+.5*hy)+vec3(1.,.13,.05)*lm.a*uLR)*sh*uLK; }`);
};
function bake(T) {
  const S = 20, w = FW / S, h = FD / S, d = new Float32Array(w * h * 2 * 4);
  for (const f of [0, 1]) {
    const tall = SIEGE.walls.filter(b => b.tall && !b.void && (b.f || 0) === f).concat(SIEGE.opens.filter(o => o.f === f && o.kind === 'door'));
    for (const [X, y, r, c] of LAMPS) { if (flr(X) !== f) continue; const x = flat(X), near = tall.filter(b => { const bx = flat(b.x); return bx < x + r && bx + b.w > x - r && b.y < y + r && b.y + b.h > y - r; }), red = c[0] === 1 && c[1] < .2;
      for (let j = Math.max(0, (y - r) / S | 0); j < Math.min(h, (y + r) / S); j++) for (let i = Math.max(0, (x - r) / S | 0); i < Math.min(w, (x + r) / S); i++) {
        const px = (i + .5) * S, py = (j + .5) * S, q = Math.hypot(px - x, py - y); if (q > r) continue; let lit = 1;
        for (const b of near) { const bx = flat(b.x), e = 1; if (px > bx + e && px < bx + b.w - e && py > b.y + e && py < b.y + b.h - e) { lit = 0; break; } let t0 = 0, t1 = 1; const dx = px - x, dy = py - y;
          if (Math.abs(dx) < 1e-6) { if (x < bx || x > bx + b.w) continue; } else { const a = (bx - x) / dx, z = (bx + b.w - x) / dx; t0 = Math.max(t0, Math.min(a, z)); t1 = Math.min(t1, Math.max(a, z)); }
          if (Math.abs(dy) < 1e-6) { if (y < b.y || y > b.y + b.h) continue; } else { const a = (b.y - y) / dy, z = (b.y + b.h - y) / dy; t0 = Math.max(t0, Math.min(a, z)); t1 = Math.min(t1, Math.max(a, z)); }
          if (t0 < t1 && t1 > 0) { lit = b.top ? .45 : 0; if (!lit) break; } }
        if (!lit) continue; const k = lit * (1 - q / r) ** 1.35 * 1.5, o = ((j + f * h) * w + i) * 4; if (red) d[o + 3] += k; else { d[o] += c[0] * k; d[o + 1] += c[1] * k; d[o + 2] += c[2] * k; }
      } }
  }
  const out = new Uint8Array(d.length); // мягкие края: среднее по соседям
  for (let j = 0; j < h * 2; j++) for (let i = 0; i < w; i++) for (let n = 0; n < 4; n++) { let v = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const J = Math.min((j / h | 0) * h + h - 1, Math.max((j / h | 0) * h, j + b)), I = Math.min(w - 1, Math.max(0, i + a)); v += d[(J * w + I) * 4 + n]; } out[(j * w + i) * 4 + n] = Math.min(255, v / 9 * 175 + (n < 3 ? [9, 12, 15][n] : 0)); }
  const t = new T.DataTexture(out, w, h * 2); t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; return t;
}

export function buildSiege(T, group, SF, model, vmat) {
  lightU.map.value ??= bake(T);
  const std = o => { const m = new T.MeshStandardMaterial(o); m.onBeforeCompile = lightHook; m.customProgramCacheKey = () => 'siege'; return m; };
  const surf = (q, o = {}) => std({ map: q.map, normalMap: q.normalMap, roughnessMap: q.roughnessMap, metalness: q.metalness, roughness: 1, normalScale: q.normalScale, ...o });
  const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
  /* сборка коробок в крупные куски: мало вызовов рисования */
  const bins = {}, M = {
    wall: surf(SF.wallDark), wall2: surf(SF.wallLab, { color: '#8fa0ac' }), trim: std({ color: '#2a333b', roughness: .45, metalness: .6 }), step: std({ map: canvas(256, 256, (x, w, h) => { x.fillStyle = '#5b6248'; x.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { x.fillStyle = Math.random() < .5 ? 'rgba(30,26,18,.10)' : 'rgba(170,165,130,.07)'; x.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 26, 2); } x.strokeStyle = '#33382a'; x.lineWidth = 12; x.strokeRect(6, 6, w - 12, h - 12); x.lineWidth = 7; x.beginPath(); x.moveTo(12, 12); x.lineTo(w - 12, h - 12); x.stroke(); x.fillStyle = '#8b9172'; for (const [a, b] of [[14, 14], [w - 22, 14], [14, h - 22], [w - 22, h - 22]]) x.fillRect(a, b, 8, 8); }), roughness: .75, metalness: .25 }), dark: std({ color: '#12171c', roughness: .7, metalness: .4 }),
    rack: std({ map: canvas(128, 256, (x, w, h) => { x.fillStyle = '#0c1116'; x.fillRect(0, 0, w, h); for (let y = 6; y < h; y += 15) { x.fillStyle = '#1a232b'; x.fillRect(6, y, w - 12, 11); for (let i = 0; i < 9; i++) if (Math.random() < .6) { x.fillStyle = ['#35e0ff', '#58ff9a', '#ffb13b', '#ff4b3a'][Math.random() * 4 | 0]; x.fillRect(12 + i * 8, y + 4, 3, 3); } } }), roughness: .5, metalness: .5 }),
    desk: std({ color: '#5c6972', roughness: .4, metalness: .5 }), rail: std({ color: '#3b4a55', roughness: .35, metalness: .7 }), cyan: new T.MeshBasicMaterial({ color: '#4fe6ff' }), warm: new T.MeshBasicMaterial({ color: '#ffd9a0' }), red: new T.MeshBasicMaterial({ color: '#ff3a22' }), white: new T.MeshBasicMaterial({ color: '#d8f2ff' }),
  };
  M.rack.emissiveMap = M.rack.map; M.rack.emissive = new T.Color('#ffffff'); M.rack.emissiveIntensity = .9;
  const FACES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  // x, z центр; y низ; размеры в метрах; uv: сколько метров на один повтор
  function box(mat, x, y, z, w, h, d, uv = [2.4, 2.6], skip = '') {
    const key = mat + (x / 22 | 0) + '_' + (z / 24 | 0) + (y >= HI - .5 ? 'b' : 'a'), q = bins[key] ??= { mat, p: [], n: [], u: [], i: [] };
    for (let f = 0; f < 6; f++) { if (skip.includes('xXyYzZ'['102354'.indexOf(f)])) continue; const [a, b, c] = FACES[f], o = q.p.length / 3, W = a ? d : w, H = b ? d : h;
      for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const v = a ? [a, t, -s * a] : b ? [s, b, -t * b] : [s * c, t, c]; q.p.push(x + v[0] * w / 2, y + h / 2 + v[1] * h / 2, z + v[2] * d / 2); q.n.push(a, b, c); q.u.push((s + 1) / 2 * W / uv[0], (t + 1) / 2 * H / uv[1]); }
      q.i.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  }
  const rect = (mat, b, z0, z1, uv, skip) => box(mat, (flat(b.x) + b.w / 2) * U, z0 * U + flr(b.x) * HI, (b.y + b.h / 2) * U, b.w * U, (z1 - z0) * U, b.h * U, uv, skip);
  for (const b of SIEGE.walls) {
    if (b.void) continue; const up = flr(b.x), wall = up ? 'wall2' : 'wall';
    if (b.tall && !b.kind) { rect(wall, b, b.vent ? VENT_H : 0, FH, [2.4, 2.5], 'yY'); if (b.vent) rect('trim', { ...b, x: b.x - 2, y: b.y - 2, w: b.w + 4, h: b.h + 4 }, VENT_H - 4, VENT_H + 3); else if (!b.thin) { rect('trim', { ...b, x: b.x - 1.5, y: b.y - 1.5, w: b.w + 3, h: b.h + 3 }, 0, 7, [2, 2], 'Y'); rect('trim', { ...b, x: b.x - 1.5, y: b.y - 1.5, w: b.w + 3, h: b.h + 3 }, 112, 117); } }
    else if (b.kind === 'rack') { rect('rack', b, 0, b.top, [1.2, 2.4], 'yY'); rect('dark', b, b.top, b.top + 2); }
    else if (b.kind === 'step') rect('step', b, 0, b.z - 9, [1.9, 1.15], 'Y');
    else if (b.kind === 'desk') { rect('desk', b, b.z - 4, b.z); const l = b.w > b.h; for (const k of [0, 1]) rect('dark', { x: b.x + (l ? k * (b.w - 6) : 3), y: b.y + (l ? 3 : k * (b.h - 6)), w: l ? 6 : b.w - 6, h: l ? b.h - 6 : 6 }, 0, b.z - 4); for (const k of [.28, .72]) { const s = { x: b.x + (l ? b.w * k - 12 : b.w / 2 - 1), y: b.y + (l ? b.h / 2 - 1 : b.h * k - 12), w: l ? 24 : 2, h: l ? 2 : 24 }; rect('dark', { x: s.x - 1, y: s.y - 1, w: s.w + 2, h: s.h + 2 }, b.z, b.z + 17); rect('cyan', { x: s.x + 1, y: s.y + 1.2, w: s.w - 2 || 1, h: s.h }, b.z + 3, b.z + 15); } }
    else if (b.kind === 'rail') { const x = (flat(b.x) + b.w / 2) * U, z = (b.y + b.h / 2) * U; box('rail', x, HI, z, .1, .92, .1); rails.push([x, z, b.a]); }
  }
  for (const o of SIEGE.opens) if (o.kind !== 'grille') { rect(flr(o.x) ? 'wall2' : 'wall', o, DOOR, FH, [2.4, 2.5], 'Y'); rect(o.gate ? 'red' : 'trim', { x: o.x - 1, y: o.y - 1, w: o.w + 2, h: o.h + 2 }, DOOR - 3, DOOR + (o.gate ? 0 : 2)); }
  for (const f of [0, 1]) for (const [x, z, w, d] of [[FW / 2, -20, FW + 80, 40], [FW / 2, FD + 20, FW + 80, 40], [-20, FD / 2, 40, FD], [FW + 20, FD / 2, 40, FD]]) box(f ? 'wall2' : 'wall', x * U, f * HI, z * U, w * U, HI, d * U, [2.4, 2.5], 'yY'); // внешняя стена здания
  // светильники на потолке
  for (const [X, y, r, c] of LAMPS) { const red = c[1] < .2, cy = c[0] < .3, b = { x: X - (red ? 10 : 46), y: y - (red ? 10 : 6), w: red ? 20 : 92, h: red ? 20 : 12 }; if (!holeOver(X, y)) rect(red ? 'red' : cy ? 'cyan' : c[0] === 1 ? 'warm' : 'white', b, FH - 14, FH - 10); }
  // видимый свет в воздухе: конусы под лампами и столб через дыру
  const beamM = c => new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { c: { value: new T.Color(...c) }, k: beamK }, vertexShader: 'varying vec2 u;varying float f;void main(){u=uv;vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);vec3 n=normalize(normalMatrix*mat3(instanceMatrix)*normal);f=pow(abs(dot(n,normalize(-p.xyz))),1.6)*smoothstep(1.2,4.,-p.z)*(1.-smoothstep(26.,44.,-p.z));gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform vec3 c;uniform float k;varying vec2 u;varying float f;void main(){gl_FragColor=vec4(c*f*k*pow(u.y,1.5),1.);}' });
  for (const kind of [0, 1, 2]) { const l = LAMPS.filter(([X, y, , c]) => (c[1] < .2 ? 2 : c[0] < .3 ? 1 : 0) === kind && !holeOver(X, y)); if (!l.length) continue; const m = new T.InstancedMesh(new T.CylinderGeometry(.35, 2.1, HI - .5, 20, 1, true), beamM([[.55, .62, .66], [.12, .5, .62], [.8, .10, .04]][kind]), l.length), O2 = new T.Object3D(); l.forEach(([X, y], i) => { O2.position.set(flat(X) * U, flr(X) * HI + (HI - .5) / 2 + .1, y * U); if (kind === 2) O2.scale.set(.6, 1, .6); O2.updateMatrix(); m.setMatrixAt(i, O2.matrix); O2.scale.setScalar(1); }); m.renderOrder = 6; m.frustumCulled = false; group.add(m); }
  { const m = new T.InstancedMesh(new T.CylinderGeometry(3.2, 6.4, HI * 2 - .3, 40, 1, true), beamM([.10, .42, .52]), 1); m.setMatrixAt(0, new T.Matrix4().makeTranslation(65, HI - .1, 45)); m.renderOrder = 6; group.add(m); }
  // кольцо света по краю дыры и столб в центре
  for (let i = 0; i < 72; i++) { const a = i / 72 * 6.2832, r = 440 * U + .06; const g = new T.BoxGeometry(.06, .10, r * .09); g.rotateY(-a); g.translate(65 + Math.cos(a) * r, HI - .02, 45 + Math.sin(a) * r); addGeo('cyan', g); }
  function addGeo(mat, g) { const q = bins[mat + 'ring'] ??= { mat, p: [], n: [], u: [], i: [] }, o = q.p.length / 3; q.p.push(...g.attributes.position.array); q.n.push(...g.attributes.normal.array); q.u.push(...g.attributes.uv.array); q.i.push(...[...g.index.array].map(v => v + o)); }
  for (const k in bins) { const q = bins[k], g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(q.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(q.n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(q.u, 2)); g.setIndex(q.i); const m = new T.Mesh(g, M[q.mat]); m.matrixAutoUpdate = false; group.add(m); }
  // перила: стеклянные щиты дугой
  const pane = new T.InstancedMesh(new T.BoxGeometry(.05, .78, 1.16), std({ color: '#8fd8ea', roughness: .15, metalness: .2, transparent: true, opacity: .34 }), rails.length), bar = new T.InstancedMesh(new T.BoxGeometry(.09, .07, 1.2), M.cyan, rails.length), O = new T.Object3D(); rails.forEach(([x, z, a], i) => { O.position.set(x, HI + .46, z); O.rotation.set(0, -a, 0); O.updateMatrix(); pane.setMatrixAt(i, O.matrix); O.position.y = HI + .9; O.updateMatrix(); bar.setMatrixAt(i, O.matrix); }); group.add(pane, bar); rails.length = 0;
  // мешки: укрытия и верх завалов
  const bagG = new T.SphereGeometry(1, 10, 7), bp = bagG.attributes.position; for (let i = 0; i < bp.count; i++) { const s = v => Math.sign(v) * Math.abs(v) ** .62; bp.setXYZ(i, s(bp.getX(i)) * .39, s(bp.getY(i)) * .16, s(bp.getZ(i)) * .21); } bagG.computeVertexNormals();
  const list = []; for (const b of SIEGE.walls) { if (b.tall || (b.kind !== 'bags' && b.kind !== 'step')) continue; const st = b.kind === 'step', lx = b.w >= b.h, W = Math.max(b.w, b.h) * U, D = Math.min(b.w, b.h) * U, n = Math.max(1, Math.round(W / .75)), k = Math.max(1, Math.round(D / (st ? .52 : .75))), y0 = flr(b.x) * HI; for (let z = 0; z < (st ? 1 : 3); z++) for (let j = 0; j < k; j++) for (let i = 0; i < n - (st ? j % 2 : z % 2); i++) { const a = (i + .5 + (st ? j % 2 : z % 2) * .5) * W / n, c = (j + .5) * D / k; list.push([flat(b.x) * U + (lx ? a : c), y0 + (st ? b.z * U - .15 : .15 + z * .27), b.y * U + (lx ? c : a), lx ? 0 : Math.PI / 2]); } }
  const bags = new T.InstancedMesh(bagG, surf(SF.sandbag), list.length); list.forEach(([x, y, z, r], i) => { O.position.set(x, y, z); O.rotation.set(Math.random() * .1 - .05, r + Math.random() * .16 - .08, Math.random() * .1 - .05); O.scale.set(1, 1, 1.12); O.updateMatrix(); bags.setMatrixAt(i, O.matrix); }); group.add(bags); O.scale.setScalar(1);
  // полы и потолки с дырами
  const slab = (y, mat, holes, flip) => { const s = new T.Shape(); s.moveTo(0, 0); s.lineTo(FW * U, 0); s.lineTo(FW * U, FD * U); s.lineTo(0, FD * U); if (holes) for (const q of HOLES) { const p = new T.Path(); if (q.r) p.absarc(q.x * U, q.y * U, q.r * U, 0, 6.2832, true); else { p.moveTo(q.x * U, q.y * U); p.lineTo(q.x * U, (q.y + q.h) * U); p.lineTo((q.x + q.w) * U, (q.y + q.h) * U); p.lineTo((q.x + q.w) * U, q.y * U); } s.holes.push(p); } const g = new T.ShapeGeometry(s, 40), p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { u.setXY(i, p.getX(i) / 5, p.getY(i) / 5); p.setXYZ(i, p.getX(i), y, p.getY(i)); n.setXYZ(i, 0, flip ? -1 : 1, 0); } if (!flip) g.index.array.reverse(); group.add(new T.Mesh(g, mat)); };
  const one = q => ({ ...q, map: q.map.clone(), normalMap: q.normalMap.clone(), roughnessMap: q.roughnessMap.clone() }), fix = q => { for (const k of ['map', 'normalMap', 'roughnessMap']) { q[k].repeat.set(1, 1); q[k].needsUpdate = true; } return q; };
  slab(0, surf(fix(one(SF.floorDark))), false); slab(HI, surf(fix(one(SF.floorLab)), { color: '#93a3ad' }), true); const ceil = std({ color: '#1b2228', roughness: .8, metalness: .3 }); slab(HI - .22, ceil, true, true); slab(HI * 2 - .1, ceil, false, true);
  { const g = new T.CylinderGeometry(440 * U, 440 * U, .24, 72, 1, true); const m = new T.Mesh(g, std({ color: '#39464f', roughness: .5, metalness: .6, side: T.DoubleSide })); m.position.set(65, HI - .11, 45); group.add(m); }

  /* двери, стёкла и решётки: отдельные вещи, меняются по состоянию */
  const doorM = surf(SF.gate), glassM = std({ color: '#9fdcec', roughness: .08, metalness: .1, transparent: true, opacity: .26, emissive: '#2a8fb0', emissiveIntensity: .35, depthWrite: false }), grid = canvas(64, 64, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#8b969e'; for (let i = 0; i < w; i += 16) { x.fillRect(i, 0, 5, h); x.fillRect(0, i, w, 4); } }), grilleM = std({ map: grid, alphaTest: .5, roughness: .4, metalness: .7, side: T.DoubleSide }), propM = std({ map: canvas(64, 64, (x, w, h) => { x.fillStyle = '#ffc61a'; x.fillRect(0, 0, w, h); x.fillStyle = '#1b1b1b'; for (let i = -64; i < 64; i += 24) { x.beginPath(); x.moveTo(i, 64); x.lineTo(i + 12, 64); x.lineTo(i + 76, 0); x.lineTo(i + 64, 0); x.fill(); } x.fillStyle = '#ffc61a'; x.fillRect(8, 8, w - 16, h - 16); x.strokeStyle = '#7a5a00'; x.lineWidth = 3; x.strokeRect(10, 10, w - 20, h - 20); }), roughness: .55, emissive: '#5a4200', emissiveIntensity: .7 }), propG = new T.BoxGeometry(1.05, 1.05, 1.05);
  const ops = SIEGE.opens.map(o => { const g = new T.Group(), lx = o.w > o.h, W = Math.max(o.w, o.h) * U, dy = DOOR * U; g.position.set((flat(o.x) + o.w / 2) * U, flr(o.x) * HI, (o.y + o.h / 2) * U); if (!lx) g.rotation.y = Math.PI / 2; group.add(g); const q = { g, o, s: '', a: 0, to: 0, parts: [] };
    if (o.kind === 'door') { for (const k of [-1, 1]) { const b = new T.BoxGeometry(W / 2, dy, .22), u = b.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, (u.getX(i) + (k > 0 ? 1 : 0)) / 2); const m = new T.Mesh(b, doorM); m.position.set(k * W / 4, dy / 2, 0); g.add(m); q.parts.push([m, k * W / 4, k * W / 2 * .94]); } q.prop = new T.Group(); for (const [x, y] of [[-.6, .53], [.55, .53], [0, 1.58]]) { const m = new T.Mesh(propG, propM); m.position.set(x, y, .78); m.rotation.y = x * .2; q.prop.add(m); const n = m.clone(); n.position.z = -.78; q.prop.add(n); } q.prop.visible = false; g.add(q.prop); }
    else if (o.kind === 'glass') { const m = new T.Mesh(new T.BoxGeometry(W, dy, .06), glassM); m.position.y = dy / 2; g.add(m); q.parts.push([m, 0, 0]); for (const x of [-W / 6, W / 6]) { const b = new T.Mesh(new T.BoxGeometry(.06, dy, .1), M.trim); b.position.set(x, dy / 2, 0); g.add(b); } }
    else { const b = new T.PlaneGeometry(W, VENT_H * U), u = b.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * W * 1.4, u.getY(i) * 1.5); const m = new T.Mesh(b, grilleM); m.position.y = VENT_H * U / 2; g.add(m); q.parts.push([m, 0, 0]); }
    return q; });
  // лифт и его кнопки
  const lift = new T.Group(), cx = (LIFT.x + LIFT.w / 2) * U, cz = (LIFT.y + LIFT.h / 2) * U, plate = new T.Mesh(new T.BoxGeometry(LIFT.w * U - .04, .2, LIFT.h * U - .04), surf(SF.crane)); plate.position.y = -.1; lift.add(plate); for (const [x, z, w, d] of [[0, -2.42, 4.9, .08], [0, 2.42, 4.9, .08], [-2.42, 0, .08, 4.9], [2.42, 0, .08, 4.9]]) { const m = new T.Mesh(new T.BoxGeometry(w, .05, d), M.warm); m.position.set(x, .02, z); lift.add(m); } lift.position.set(cx, 0, cz); group.add(lift);
  const btnM = [0, 1].map(() => new T.MeshBasicMaterial({ color: '#3dff8a' })); for (const f of [0, 1]) for (const s of [-1, 1]) { const p = new T.Mesh(new T.BoxGeometry(.22, 1.15, .22), M.dark), b = new T.Mesh(new T.BoxGeometry(.16, .16, .06), btnM[f]); p.position.set(cx + s * 2.9, f * HI + .58, cz + 2.75); b.position.set(cx + s * 2.9, f * HI + 1.05, cz + 2.88); group.add(p, b); }
  const inner = new T.Mesh(new T.BoxGeometry(.05, .3, .3), btnM[0]); inner.position.set(-2.38, 1.2, .8); lift.add(inner);
  // названия комнат на стене
  for (const r of ROOMS) { const t = canvas(512, 96, (x, w, h) => { x.fillStyle = '#0a141b'; x.fillRect(0, 0, w, h); x.strokeStyle = '#39d6ff'; x.lineWidth = 4; x.strokeRect(6, 6, w - 12, h - 12); x.fillStyle = '#bff3ff'; x.font = '700 54px system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(r.name.toUpperCase(), w / 2, h / 2 + 4); }), m = new T.Mesh(new T.PlaneGeometry(3, .56), new T.MeshBasicMaterial({ map: t, color: '#9fb6c0' })); const south = r.y < 1500; m.position.set((r.x + r.w / 2 + 170) * U, r.f * HI + 3.1, (south ? r.y + r.h + 42 + (r.f ? -1 : 0) : r.y - 62) * U + (south ? .04 : -.04)); if (!south) m.rotation.y = Math.PI; group.add(m); }
  let shake = 0;
  return {
    hit(k) { const q = ops[k]; if (q) q.a2 = 1; shake = 1; }, break() { shake = 1; },
    frame(state, z, dt, time, cam, dim) {
      lift.position.y = z * U + .01; btnM[0].color.set(z < 2 ? '#3dff8a' : '#ff9a2a'); btnM[1].color.set(z > FH - 2 ? '#3dff8a' : '#ff9a2a'); shake *= Math.exp(-dt * 1.4);
      beamK.value = (dim > 1 ? .42 : .16) * (1 - shake * .5); lightU.k.value = dim * (1 - shake * .55 * (Math.sin(time * 47) > .1 ? 1 : 0)); const p = time * 1.3 % 1; lightU.red.value = (.35 + .9 * Math.max(0, Math.sin(time * 4.2)) ** 2) * (p < .04 || (p > .09 && p < .12) ? .15 : 1);
      ops.forEach((q, i) => { const s = state[i] || '0'; if (s !== q.s) { const was = q.s; q.s = s; q.to = s === '1' ? 1 : 0; if (q.prop) q.prop.visible = s === '3'; for (const [m] of q.parts) m.visible = s !== '2' || q.o.kind === 'door'; if (s === '2' && q.o.kind === 'door') q.parts.forEach(([m, x], n) => { m.rotation.set(-1.42, 0, n ? .22 : -.3); m.position.set(x * 1.1, .14 + n * .1, n ? 1.1 : -1.2); }); else if (was === '2') q.parts.forEach(([m]) => m.rotation.set(0, 0, 0)); }
        q.a += (q.to - q.a) * Math.min(1, dt * 9); q.a2 = (q.a2 || 0) * Math.exp(-dt * 12); if (s !== '2') for (const [m, a, b] of q.parts) if (q.o.kind === 'door') { m.position.set(a + (b * 1.02 - a + (a > 0 ? 1 : -1) * Math.abs(a)) * q.a, m.geometry.parameters.height / 2, q.a2 * .1 * Math.sin(time * 60)); }
        q.g.visible = Math.abs(q.g.position.x - cam.x) + Math.abs(q.g.position.z - cam.z) < 62; });
    },
  };
}
const rails = [], holeOver = (X, y) => X < L && HOLES.some(q => q.r ? Math.hypot(X - q.x, y - q.y) < q.r : X > q.x && X < q.x + q.w && y > q.y && y < q.y + q.h);
