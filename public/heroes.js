// Бойцы со скелетом: ноги, руки и туловище считаются каждый кадр. Руки тянутся к рукояти и цевью того оружия, которое в руках.
// Оси модели: x вперёд, y вверх, z вправо. Высоты в метрах.
import * as T from 'three';
import { model, vmat, U } from './view3d.js';
const V = (x, y, z) => new T.Vector3(x, y, z), Q = () => new T.Quaternion(), X1 = V(1, 0, 0), Y1 = V(0, 1, 0), Z1 = V(0, 0, 1);
const mix = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), bell = (k, a, b, c, d) => clamp((k - a) / (b - a), 0, 1) * clamp((d - k) / (d - c), 0, 1);
// где у оружия цевьё, магазин и конец ствола (от рукояти); hip: держат у пояса
export const POINT = {
  ak: { fore: [.322, .078, 0], mag: [.17, -.02, 0], muzzle: [.70, .085, 0] }, carbine: { fore: [.32, .08, 0], mag: [.17, -.02, 0], muzzle: [.80, .085, 0] }, blaster: { fore: [.315, .08, 0], mag: [.12, 0, 0], muzzle: [.66, .085, 0] }, lmg: { fore: [.33, .06, 0], mag: [.12, -.02, 0], muzzle: [.90, .08, 0], hip: 1 },
  rotor: { fore: [.39, 0, 0], mag: [.2, -.25, 0], muzzle: [1.04, -.165, 0], hip: 1 }, grom: { fore: [.21, .08, -.30], mag: [.05, .06, 0], muzzle: [.52, .0, 0], hip: 1 }, salute: { fore: [.24, .03, 0], mag: [.32, .10, 0], muzzle: [.52, .08, 0] },
  spear: { muzzle: [.94, 0, 0] }, sword: { muzzle: [.6, 0, 0] }, turret: { fore: [.1, 0, -.3], muzzle: [1, 0, 0] },
};
fetch('/models/points.json').then(r => r.ok ? r.json() : {}).then(j => { for (const k in j) POINT[k] = { ...j[k], ...(/flame|minigun|launcher|ice/.test(k) ? { hip: 1 } : {}) }; }).catch(() => {});
const SHOULDER = { spec: [.318, 1.385, .122], shooter: [.316, 1.405, .122], phantom: [.316, 1.385, .122], gunner: [.30, 1.33, .15], jugg: [.36, 1.40, .20], titan: [.38, 1.42, .24], spartan: [.32, 1.38, .13], jester: [.32, 1.36, .13] };
const HIP = { jugg: [.155, 1.170, .175], titan: [.275, 1.085, .215], gunner: [.20, 1.20, .17] };
const BLADE = { sword: 1, spear: 1 }, HOLD = new Set(['med', 'syr', 'ammo', 'defib', 'cell']);

export class Hero {
  constructor(scene, cls) {
    this.root = new T.Group(); this.root.visible = false; scene.add(this.root); this.cls = cls; this.t = Math.random() * 9; this.run = 0; this.air = 0; this.land = 0; this.kick = 0; this.swing = null; this.combo = 0; this.items = {}; this.look = Q();
    model(cls).then(g => {
      const h = g.userData; this.J = h.joints.map(j => V(...j)); this.B = h.joints.map(() => new T.Bone()); this.B.forEach((b, i) => { const p = h.par[i]; b.position.copy(this.J[i]); if (p >= 0) { b.position.sub(this.J[p]); this.B[p].add(b); } });
      this.mesh = new T.SkinnedMesh(g, vmat()); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.root.add(this.B[0], this.mesh); this.root.updateMatrixWorld(true); this.mesh.bind(new T.Skeleton(this.B), new T.Matrix4());
      this.gun = new T.Group(); this.hand2 = new T.Group(); this.root.add(this.gun, this.hand2); this.wq = this.B.map(Q); this.wp = this.J.map(j => j.clone()); this.ready = true;
      const m = this.magMesh = new T.Mesh(new T.BoxGeometry(.05, .13, .028), new T.MeshStandardMaterial({ color: '#23262a', roughness: .5, metalness: .4 })); m.visible = false; this.root.add(m);
    }).catch(e => console.warn('нет бойца', cls, e.message));
  }
  // предмет в руке: каждая модель грузится один раз
  item(slot, name) {
    const k = slot + name; for (const q in this.items) if (q.startsWith(slot)) this.items[q].visible = q === k; if (!name) return null;
    if (!this.items[k]) { const o = this.items[k] = new T.Group(); if (HOLD.has(name)) o.rotation.y = -Math.PI / 2; (slot === 'L' ? this.hand2 : this.gun).add(o); const put = n => model(n).then(g => { const m = new T.Mesh(g, vmat()); m.castShadow = true; o.add(m); }); put('w_' + name).catch(() => put(name)).catch(() => slot === 'R' ? put('w_ak').catch(() => {}) : 0); }
    return this.items[k];
  }
  // поворот кости i так, чтобы её отрезок смотрел из a в b (в осях модели)
  point(i, rest, a, b) { this.wq[i].setFromUnitVectors(rest, t1.copy(b).sub(a).normalize()); }
  limb(i, j, k, target, pole) { // два сустава: плечо-локоть-кисть или бедро-колено-стопа
    const A = this.wp[i], l1 = this.J[j].distanceTo(this.J[i]), l2 = this.J[k].distanceTo(this.J[j]), d = t2.copy(target).sub(A), L = clamp(d.length(), Math.abs(l1 - l2) + .02, (l1 + l2) * .998); d.normalize();
    const c = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), s = Math.sqrt(Math.max(0, 1 - c * c)); t3.copy(pole).addScaledVector(d, -pole.dot(d)).normalize(); const mid = this.wp[j].copy(A).addScaledVector(d, l1 * c).addScaledVector(t3, l1 * s), end = this.wp[k].copy(A).addScaledVector(d, L);
    r1.copy(this.J[j]).sub(this.J[i]).normalize(); this.wq[i].setFromUnitVectors(r1, t1.copy(mid).sub(A).normalize()); r1.copy(this.J[k]).sub(this.J[j]).normalize(); this.wq[j].setFromUnitVectors(r1, t1.copy(end).sub(mid).normalize());
  }
  // v: 0 сверху, 1 слева, 2 справа, 3 тычок; без него удары чередуются
  hit(kind, dur, v) { this.swing = { kind, t: 0, dur, v }; this.combo = v === undefined ? (this.combo + 1) % 3 : v < 3 ? v : 2; }
  // разовые действия: throw бросок, cast способность, pick подобрать
  do(k, dur = .6, thing) { this.act = { k, t: 0, dur, thing }; }
  flinch() { this.fl = 1; }
  // s: x, y, h (ед. правил), ang, pitch, vx, vy (скорость, ед/с), gun, reload 0..1, fire, down, guard, air, use, fp (вид из глаз)
  update(s, dt) {
    this.root.visible = true; if (!this.ready) return; this.used = true; this.t += dt; const J = this.J, wp = this.wp, wq = this.wq, B = this.B;
    const c = Math.cos(s.ang), n = Math.sin(s.ang), sp = Math.hypot(s.vx, s.vy), fwd = sp > 8 ? (s.vx * c + s.vy * n) / sp : 0, sid = sp > 8 ? (-s.vx * n + s.vy * c) / sp : 0; this.run = mix(this.run, clamp(sp / 190, 0, 1.15), 1 - Math.exp(-dt * 11)); this.ph = (this.ph || 0) + dt * (2 + sp * .047) * Math.min(1, this.run * 4);
    if (this.air > .02 && !s.air) this.land = 1; this.air = mix(this.air, s.air ? 1 : 0, 1 - Math.exp(-dt * 16)); this.land *= Math.exp(-dt * 9); if (s.fire) this.kick = 1; this.kick *= Math.exp(-dt * 17); const run = this.run * (1 - this.air), ph = this.ph;
    const near_ = (k, v, r) => this[k] = mix(this[k] || 0, v, 1 - Math.exp(-dt * r)), act = this.act; let aw = 0; if (act) { act.t += dt / act.dur; if (act.t >= 1) this.act = null; else aw = bell(act.t, 0, .22, .7, 1); }
    const sl = near_('sl', s.slide ? 1 : 0, 14), cr = near_('cr', s.slide ? .9 : s.crouch ? 1 : s.fix ? .85 : act?.k === 'pick' ? .55 * aw : 0, 12), spr = near_('spr', s.sprint && this.run > .3 ? 1 : 0, 9); this.fl = (this.fl || 0) * Math.exp(-dt * 9); if (this.was !== s.gun) { if (this.was) this.sw = 1; this.was = s.gun; } this.sw = (this.sw || 0) * Math.exp(-dt * 7);
    this.dx = mix(this.dx || 0, fwd, 1 - Math.exp(-dt * 12)); this.dz = mix(this.dz || 0, sid, 1 - Math.exp(-dt * 12));
    let twist = 0, lunge = 0, lean = 0; const blade = BLADE[s.gun], sw = this.swing; let k = 0; if (sw) { sw.t += dt / sw.dur; if (sw.t >= 1) this.swing = null; else k = sw.t; }
    const thrust = sw && (sw.kind === 'spear' || sw.v === 3 && sw.kind !== 'butt'), over = sw && !thrust && (this.combo === 0 || sw.kind === 'axe'), back = sw && !thrust && !over && this.combo === 1, wind = k ? ease(clamp(k / .28, 0, 1)) : 0, go = k ? ease(clamp((k - .26) / .26, 0, 1)) : 0, rest = k ? ease(clamp((k - .66) / .34, 0, 1)) : 0;
    if (sw) { twist = thrust ? mix(-.55 * wind, .55, go) : over ? mix(-.25 * wind, .25, go) : (back ? -1 : 1) * mix(-.75 * wind, .75, go); twist *= 1 - rest; lunge = go * (1 - rest) * (thrust ? .20 : .11); lean = go * (1 - rest) * (over ? .26 : .12) - wind * (1 - go) * .08; }
    // таз и туловище
    const breath = Math.sin(this.t * 1.7) * .006, bob = Math.abs(Math.cos(ph)) * .045 * run, hip = wp[0].copy(J[0]); hip.x += lunge + this.dx * .03 * run; hip.y += bob - .055 * run - .13 * this.land + .02 * this.air - lunge * .25; hip.z += Math.sin(ph) * .018 * run; hip.y -= .36 * cr + .03 * spr; hip.x -= .05 * cr + .05 * this.fl; twist += .30 * this.fl * (this.combo % 2 ? 1 : -1) + (act?.k === 'throw' ? mix(-.45, .45, ease(clamp((act.t - .25) / .25, 0, 1))) * aw : 0); const bent = -.62 * sl + .24 * cr + .20 * spr - (act?.k === 'cast' ? .16 * aw : 0) - .10 * this.fl;
    e1.set(Math.sin(ph) * .03 * run - this.dz * .06 * run, -Math.sin(ph) * .10 * run * this.dx, -this.dx * .07 * run - this.land * .10, 'YXZ'); wq[0].setFromEuler(e1);
    this.pt = s.fp ? s.pitch || 0 : mix(this.pt || 0, s.pitch || 0, 1 - Math.exp(-dt * 16)); /* прицел скачет, корпус поворачивается плавно */ const pitch = clamp(this.pt, s.fp ? -1.5 : -1.2, s.fp ? 1.45 : 1.1) * (s.down ? 0 : 1); wp[1].copy(J[1]).sub(J[0]).applyQuaternion(wq[0]).add(wp[0]); wp[1].y += breath; e1.set(0, twist, pitch * .72 - lean - bent - this.dx * .05 * run - this.land * .12, 'YZX'); wq[1].setFromEuler(e1);
    const onSpine = (j, o) => o.copy(j).sub(J[1]).applyQuaternion(wq[1]).add(wp[1]); onSpine(J[2], wp[2]); onSpine(J[3], wp[3]); onSpine(J[6], wp[6]); e1.set(0, twist * .25, pitch * .9 - this.land * .05, 'YZX'); wq[2].setFromEuler(e1);
    // ноги: стопа отталкивается от земли в сторону движения, в прыжке колени поджаты
    for (const [i, side, off] of [[9, 1, 0], [12, -1, Math.PI]]) { onHip(J[i], J[0], wq[0], wp[0], wp[i]); const f = ph + off, st = Math.sin(f), up = Math.max(0, Math.cos(f)), a = J[i + 2], q = Math.min(1, run * 2.2), foot = t4.set(mix(a.x, J[i].x + .02, q), a.y, mix(a.z, J[i].z * 1.05, q)); foot.x += this.dx * st * (.40 + .16 * spr - .12 * cr) * run + (sw && side < 0 ? lunge * 1.9 : 0); foot.z += this.dz * st * .30 * run; foot.y += up * (.10 + .13 * run + .12 * spr) * run;
      if (sl > .01) { foot.x = mix(foot.x, J[i].x + (side > 0 ? .78 : .30), sl); foot.y = mix(foot.y, a.y + (side > 0 ? .10 : .02), sl); } /* скольжение: одна нога вперёд */
      if (this.air > .01) { foot.x = mix(foot.x, J[i].x + (side > 0 ? -.20 : .22), this.air); foot.y = mix(foot.y, a.y + (side > 0 ? .30 : .20), this.air); } this.limb(i, i + 1, i + 2, foot, POLE); e1.set(0, 0, -up * .55 * run * (this.dx < -.3 ? -.4 : 1) + Math.max(0, st) * .25 * run - this.air * .5); wq[i + 2].setFromEuler(e1); }
    // оружие
    const P = POINT[s.gun] || POINT.ak, G = this.gun, melee = sw && !blade, held = melee ? (sw.kind === 'butt' ? s.gun : sw.kind) : s.gun; let two = !blade && !HOLD.has(s.gun) && !(melee && sw.kind !== 'butt' && sw.kind !== 'axe' && sw.kind !== 'toy');
    this.item('R', held === 'turret' ? null : held); const shield = this.cls === 'spartan'; this.item('L', act?.k === 'throw' && act.t < .48 ? act.thing || 'nade' : shield && blade ? 'shield' : s.gun === 'uzi' && !melee ? 'uzi' : null);
    const base = (P.hip && !HOLD.has(s.gun) ? HIP[this.cls] || [.22, SHOULDER[this.cls]?.[1] - .24 || 1.15, .17] : SHOULDER[this.cls]) || SHOULDER.spec, g0 = t5.set(...base), q0 = q1.identity();
    const rl = s.reload || 0, dip = rl ? bell(rl, 0, .14, .84, 1) : 0;
    if (HOLD.has(s.gun)) { g0.set(.36, 1.14 + Math.sin(this.t * 9) * .012 * (s.use ? 1 : 0), .02); }
    else if (blade || melee) {
      const spear = held === 'spear'; if (spear) { g0.set(.02, 1.26, .34); q0.setFromAxisAngle(Z1, -.05); } else { g0.set(.24, 1.10, .30); q0.setFromEuler(e1.set(.0, .35, 1.05, 'YZX')); }
      if (sw && thrust) { g0.x = mix(mix(.02, -.22, wind), .62, go); g0.x = mix(g0.x, .02, rest); g0.y += .10 * wind - .02 * go; g0.z = mix(.34, .20, go * (1 - rest)); }
      else if (sw && sw.kind === 'butt') { g0.set(...base); g0.x += -.10 * wind + .36 * go * (1 - rest); g0.y += .05; q0.setFromEuler(e1.set(0, mix(-.4 * wind, 1.1, go) * (1 - rest), .3 * go * (1 - rest), 'YZX')); }
      else if (sw) { // дуга удара: справа, слева или сверху
        const a = over ? 0 : (back ? 1 : -1) * mix(1.75 * wind, -1.25, go), hgt = over ? mix(mix(1.10, 1.92, wind), .86, go) : mix(mix(1.10, 1.52, wind), 1.04, go), rad = over ? mix(mix(.24, .02, wind), .60, go) : .54, el = over ? mix(mix(1.05, 2.25, wind), -.55, go) : mix(.5, -.08, go);
        q2.setFromEuler(e1.set(0, a, el, 'YZX')); t6.set(Math.cos(a) * rad, hgt, -Math.sin(a) * rad * .9 + .06); const kk = Math.max(wind, go) * (1 - rest); g0.lerp(t6, kk); q0.slerp(q2, kk); }
      if (s.guard && !sw) { g0.set(.06, 1.30, .34); q0.setFromAxisAngle(Z1, -.05); }
    } else { g0.x -= this.kick * .055; q0.setFromAxisAngle(Z1, this.kick * .05); if (dip) { q2.setFromEuler(e1.set(-.55 * dip, .18 * dip, .30 * dip, 'YZX')); q0.multiply(q2); g0.y -= .09 * dip; g0.x -= .05 * dip; } g0.y -= .05 * this.run * (1 - Math.min(1, this.kick * 4)) * .5; g0.z += Math.sin(ph) * .010 * run; g0.y += Math.cos(ph * 2) * .008 * run; if (s.use) { g0.y -= .1; } }
    if (this.sw > .02) { g0.y -= .34 * this.sw; q0.multiply(q2.setFromAxisAngle(Z1, -.8 * this.sw)); } // достаёт новое оружие снизу
    if (HOLD.has(s.gun) && s.use) { const q = this.t * 7; if (s.gun === 'med') { g0.y += Math.sin(q) * .05; g0.z += Math.cos(q) * .06; } else if (s.gun === 'syr') { g0.z -= .10 + Math.abs(Math.sin(q * .6)) * .07; g0.y += .06; } else if (s.gun === 'defib') g0.x += Math.max(0, Math.sin(q * .7)) * .14; else g0.y += Math.abs(Math.sin(q)) * .06; }
    if (spr > .02 && !blade && !sw) { g0.lerp(t6.set(.20, 1.17 + Math.abs(Math.sin(ph)) * .05, .05 + Math.sin(ph) * .05), spr * .85); q0.slerp(q2.setFromEuler(e1.set(.25, .95, .42, 'YZX')), spr * .85); } // на бегу ствол поперёк груди
    if (s.fp) { // вид из глаз: оружие держится у камеры, руки дотягиваются сами
      const eye = t6.copy(s.fp.eye); this.ads = mix(this.ads || 0, s.aim ? 1 : 0, 1 - Math.exp(-dt * 14)); const near = blade || melee, b0 = near && !(sw && sw.kind === 'butt') ? (held === 'spear' ? [.02, 1.26, .34] : [.24, 1.10, .30]) : base, r = near ? (held === 'spear' ? [.10, -.24, .26] : [.46, -.34, .27]) : HOLD.has(s.gun) ? [.42, -.24, .02] : P.hip ? [.34, -.31, .21] : [.32, mix(-.20, -.130, this.ads), mix(.135, .0, this.ads)], pq = q3.setFromAxisAngle(Z1, pitch);
      if (HOLD.has(s.gun)) t4.set(...r); else t4.set(g0.x - b0[0] + r[0], g0.y - b0[1] + r[1], g0.z - b0[2] + r[2]); G.position.copy(t4.applyQuaternion(pq)).add(eye); G.quaternion.copy(pq).multiply(q0); wp[3].copy(eye).add(t4.set(-.10, -.26, .21).applyQuaternion(pq)); wp[6].copy(eye).add(t4.set(-.10, -.26, -.21).applyQuaternion(pq)); this.fpq = this.fpq || Q(); this.fpq.copy(pq); this.eye = this.eye || V(0, 0, 0); this.eye.copy(eye);
    } else { G.position.copy(g0).sub(J[1]).applyQuaternion(wq[1]).add(wp[1]); G.quaternion.copy(wq[1]).multiply(q2.setFromAxisAngle(Z1, pitch * .28 * (blade ? .3 : 1) + bent * (1 - spr))).multiply(q0); }
    { const grow = sw && sw.kind === 'toy' && sw.v === 0 ? 1 + 1.9 * wind * (1 - rest) : 1; this.big = mix(this.big || 1, grow, 1 - Math.exp(-dt * 22)); G.scale.setScalar(this.big); } // молоток Шута вырастает в ударе сверху
    // правая кисть на рукояти
    const inGun = (x, y, z, o) => o.set(x, y, z).applyQuaternion(G.quaternion).add(G.position); const oneHand = blade || melee && sw.kind !== 'butt'; this.limb(3, 4, 5, inGun(-.030, oneHand ? -.045 : -.022, .055, t4), EL_R); wq[5].copy(G.quaternion);
    // левая: цевьё, магазин при перезарядке, щит или второй пистолет
    this.magMesh.visible = false; const H2 = this.hand2; if (shield && blade) { const up = s.guard ? 1 : 0; this.gd = mix(this.gd || 0, up, 1 - Math.exp(-dt * 14)); t4.set(mix(.33, .50, this.gd) + run * .02, mix(1.16, 1.34, this.gd) + Math.sin(ph) * .02 * run, mix(-.20, -.03, this.gd)); if (sw) t4.x -= .10 * go * (1 - rest); if (s.fp) { t4.set(mix(.44, .46, this.gd) - (sw ? .10 * go * (1 - rest) : 0), mix(-.40, -.16, this.gd) + Math.sin(ph) * .015 * run, mix(-.36, -.06, this.gd)); H2.position.copy(t4.applyQuaternion(this.fpq)).add(this.eye); H2.quaternion.copy(this.fpq); } else { H2.position.copy(t4).sub(J[1]).applyQuaternion(wq[1]).add(wp[1]); H2.quaternion.copy(wq[1]); } this.limb(6, 7, 8, t4.copy(H2.position).add(t6.set(-.03, 0, -.03)), EL_L); wq[8].copy(H2.quaternion); }
    else if (s.gun === 'uzi' && !melee) { H2.position.copy(inGun(0, 0, -.30, t4)); H2.quaternion.copy(G.quaternion); this.limb(6, 7, 8, inGun(-.03, -.022, -.355, t4), EL_L); wq[8].copy(H2.quaternion); }
    else if (two || HOLD.has(s.gun)) {
      const f = P.fore || [.24, .05, 0], fz = P.hip || HOLD.has(s.gun) ? -.09 : -.11, F = inGun((HOLD.has(s.gun) ? .02 : f[0]) - .075, (HOLD.has(s.gun) ? 0 : f[1]) - .062, f[2] + fz, t4);
      if (rl) { const m = P.mag || [.16, -.02, 0], M = inGun(m[0] - .05, m[1] - .10, m[2] - .07, t6), belt = t7.set(.12, 1.00, -.24).sub(J[1]).applyQuaternion(wq[1]).add(wp[1]); const a = ease(clamp(rl / .16, 0, 1)), b = ease(clamp((rl - .22) / .18, 0, 1)), d = ease(clamp((rl - .46) / .18, 0, 1)), z = ease(clamp((rl - .84) / .16, 0, 1)); F.lerp(M, a).lerp(belt, b).lerp(M, d); if (z) F.lerp(inGun(f[0] - .075, f[1] - .062, f[2] + fz, t6), z); if (rl > .20 && rl < .30 || rl > .44 && rl < .70) { this.magMesh.visible = !s.noMag; this.magMesh.position.copy(F).add(t6.set(.03, .03, .05).applyQuaternion(G.quaternion)); this.magMesh.quaternion.copy(G.quaternion); } }
      this.limb(6, 7, 8, F, EL_L); wq[8].copy(G.quaternion); }
    else { t4.set(.20 + lunge, 1.12, -.36).sub(J[1]).applyQuaternion(wq[1]).add(wp[1]); t4.x += Math.sin(ph + Math.PI) * .10 * run; this.limb(6, 7, 8, t4, EL_L); wq[8].copy(wq[7]); }
    if (s.fix || act && act.k !== 'pick' || act?.k === 'pick') { // левая рука занята действием
      const k2 = act ? act.t : 0, T4 = act?.k === 'throw' ? (k2 < .3 ? t6.set(mix(.1, -.28, k2 / .3), 1.62, -.30) : t6.set(mix(-.28, .62, ease(clamp((k2 - .3) / .22, 0, 1))), 1.62 + Math.sin(clamp((k2 - .3) / .22, 0, 1) * Math.PI) * .22, -.18)) : act?.k === 'cast' ? t6.set(.16, 2.0, -.24) : act?.k === 'pick' ? t6.set(.46, .62, -.10) : t6.set(.46 + Math.sin(this.t * 9) * .06, .98 + Math.cos(this.t * 9) * .04, -.12);
      if (s.fp) t7.set(T4.x + .10, T4.y - 1.72, T4.z).applyQuaternion(this.fpq).add(this.eye); else t7.copy(T4).sub(J[1]).applyQuaternion(wq[1]).add(wp[1]); t4.copy(wp[8]).lerp(t7, act ? aw : 1); this.limb(6, 7, 8, t4, EL_L); wq[8].copy(wq[7]);
      if (act?.k === 'throw' && k2 < .48) { H2.position.copy(wp[8]); H2.quaternion.copy(wq[8]); } }
    // из осей модели в кости
    B[0].position.copy(wp[0]); for (let i = 0; i < 15; i++) { const p = PAR[i]; B[i].quaternion.copy(p < 0 ? wq[i] : q2.copy(wq[p]).invert().multiply(wq[i])); if (i === 1) B[1].position.copy(wp[1]).sub(wp[0]).applyQuaternion(q2.copy(wq[0]).invert()); if (i === 3 || i === 6) s.fp ? B[i].position.copy(wp[i]).sub(wp[1]).applyQuaternion(q2.copy(wq[1]).invert()) : B[i].position.copy(J[i]).sub(J[1]); }
    if (this.fpMat !== !!s.fp) { this.fpMat = !!s.fp; this.mesh.material = vmat(this.fpMat); this.mesh.castShadow = !this.fpMat; }
     this.root.position.set(s.x * U, s.h * U, s.y * U); this.root.rotation.set(0, -s.ang, 0); if (s.down) { this.fall = mix(this.fall || 0, s.sit ? -.52 : 1, 1 - Math.exp(-dt * 7)); } else this.fall = mix(this.fall || 0, 0, 1 - Math.exp(-dt * 9)); if (Math.abs(this.fall) > .01) { this.root.rotateZ(1.45 * this.fall); this.root.position.y += this.fall > 0 ? .22 * this.fall : .55 * this.fall; }
    this.root.updateMatrixWorld(true); this.mesh.visible = true;
  }
  muzzle(o) { const m = (POINT[this.lastGun] || POINT.ak).muzzle; return this.ready ? this.gun.localToWorld(o.set(...m)) : null; }
}
const onHip = (j, j0, q, p, o) => o.copy(j).sub(j0).applyQuaternion(q).add(p);
const t1 = V(), t2 = V(), t3 = V(), t4 = V(), t5 = V(), t6 = V(), t7 = V(), r1 = V(), q1 = Q(), q2 = Q(), q3 = Q(), e1 = new T.Euler(), POLE = V(1, .1, 0), EL_R = V(-.25, -.75, .75), EL_L = V(-.1, -.8, -.55), PAR = [-1, 0, 1, 1, 3, 4, 1, 6, 7, 0, 9, 10, 0, 12, 13];
