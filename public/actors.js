/* Живой скелет крупных врагов: 15 костей, движения считаются по состоянию врага. Модель смотрит по +x, z вправо.
   Поворот кости: z вперёд и вверх для рук и ног, y разворот, x в сторону */
export const EXTRA = [[4, 'wr-', 'tip-'], [6, 'wr+', 'tip+'], [8, 'an-', 'toe-'], [10, 'an+', 'toe+']]; // кисти и стопы: к какой кости крепятся
const PARENT = [-1, 0, 1, 1, 3, 1, 5, 0, 7, 0, 9, 4, 6, 8, 10], PIV = ['hip0', 'waist', 'neck', 'sh-', 'el-', 'sh+', 'el+', 'hip-', 'knee-', 'hip+', 'knee+', 'wr-', 'wr+', 'an-', 'an+'];
const mix = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k), clamp = k => Math.max(0, Math.min(1, k)), out = k => 1 - (1 - k) ** 3;
export const STRIKE = { wind: .62, all: 1.35 };
/* s: { t время, ph фаза шага, run 0..1, strike вид или -1, st секунд от начала замаха, air высота в метрах, land секунд после приземления, roar секунд от начала рёва или -1, climb, hurt 0..1, side } -> 15 троек углов и сдвиг тела */
export function pose(s, o) {
  const P = o || Array.from({ length: 16 }, () => [0, 0, 0]), set = (i, x, y, z) => { P[i][0] = x; P[i][1] = y; P[i][2] = z; }, b = Math.sin(s.t * 1.7), w = s.run, S = Math.sin(s.ph), C = Math.cos(s.ph);
  // стойка и тяжёлый шаг: вес переваливается с ноги на ногу, плечи идут навстречу тазу
  const lift = v => Math.max(0, v), kL = .16 + .75 * lift(C) * w, kR = .16 + .75 * lift(-C) * w, lL = .10 + .46 * S * w, lR = .10 - .46 * S * w;
  set(0, .075 * C * w, .13 * S * w, -.05 * w); set(1, -.10 * C * w, -.26 * S * w, -.06 - .15 * w + b * .025); set(2, .05 * C * w, .15 * S * w, .06 + .10 * w - b * .02 + Math.sin(s.t * .7) * .05);
  set(3, .10 + b * .02 + .05 * w, 0, -.36 * S * w + b * .02); set(4, 0, 0, .10 + .16 * lift(-S) * w); set(5, -.10 - b * .02 - .05 * w, 0, .36 * S * w + b * .02); set(6, 0, 0, .10 + .16 * lift(S) * w);
  set(7, .03, 0, lL); set(8, 0, 0, -kL); set(9, -.03, 0, lR); set(10, 0, 0, -kR); set(11, 0, 0, .06 * b); set(12, 0, 0, .06 * b); set(13, 0, 0, (kL - lL) * .8); set(14, 0, 0, (kR - lR) * .8);
  set(15, 0, -.035 - .045 * Math.abs(S) * w + b * .004, .055 * C * w);
  const blend = (k, list) => { for (const i in list) for (let j = 0; j < 3; j++) P[i][j] = mix(P[i][j], list[i][j], k); };
  if (s.climb) { const q = Math.sin(s.t * 5), r = -q; blend(1, { 0: [0, 0, -.25], 1: [0, q * .25, -.25], 2: [0, 0, .5], 3: [.2, 0, 1.7 + q * .7], 4: [0, 0, .7 - q * .4], 5: [-.2, 0, 1.7 + r * .7], 6: [0, 0, .7 - r * .4], 7: [.25, 0, .8 + r * .5], 8: [0, 0, -1.2 - r * .4], 9: [-.25, 0, .8 + q * .5], 10: [0, 0, -1.2 - q * .4], 15: [0, .05, 0] }); return P; }
  if (s.air > .05) { const k = clamp(s.air / .9); blend(k, { 0: [0, 0, -.15], 1: [0, 0, .12], 2: [0, 0, -.35], 3: [1.05, 0, 1.5], 4: [0, 0, .9], 5: [-1.05, 0, 1.5], 6: [0, 0, .9], 7: [.25, 0, .95], 8: [0, 0, -1.35], 9: [-.25, 0, .55], 10: [0, 0, -1.0], 13: [0, 0, .3], 14: [0, 0, .3], 15: [0, .02, 0] }); }
  else if (s.land < 1.1) { const k = 1 - ease(clamp((s.land - .28) / .82)); blend(k, { 0: [0, 0, -.35], 1: [0, 0, -.62], 2: [0, 0, .65], 3: [.38, 0, .95], 4: [0, 0, .45], 5: [-.38, 0, .95], 6: [0, 0, .45], 7: [.34, 0, 1.15], 8: [0, 0, -1.55], 9: [-.34, 0, 1.15], 10: [0, 0, -1.55], 13: [0, 0, .75], 14: [0, 0, .75], 15: [-.02, -.24, 0] }); }
  if (s.roar >= 0 && s.roar < 1.5) { const k = ease(clamp(s.roar / .3)) * (1 - ease(clamp((s.roar - 1.15) / .35))), v = Math.sin(s.t * 47) * .035; blend(k, { 0: [0, 0, .06], 1: [v, 0, .32], 2: [v * 1.5, v, .42], 3: [1.0, .3, .55 + v], 4: [0, 0, .85], 5: [-1.0, -.3, .55 - v], 6: [0, 0, .85], 7: [.18, 0, .15], 8: [0, 0, -.32], 9: [-.18, 0, .15], 10: [0, 0, -.32], 15: [0, -.05, 0] }); }
  if (s.strike >= 0 && s.st < STRIKE.all) {
    const W = STRIKE.wind, up = ease(clamp(s.st / (W * .78))), hit = out(clamp((s.st - W * .82) / (W * .18))), off = ease(clamp((s.st - W - .22) / (STRIKE.all - W - .22))), k = up * (1 - off), A = [
      [{ 0: [0, 0, .10], 1: [0, 0, .38], 2: [0, 0, -.25], 3: [-.16, 0, 2.75], 4: [0, 0, .75], 5: [.16, 0, 2.75], 6: [0, 0, .75], 7: [.15, 0, .05], 8: [0, 0, -.15], 9: [-.15, 0, .05], 10: [0, 0, -.15], 11: [0, 0, -.2], 12: [0, 0, -.2], 15: [-.06, .03, 0] }, { 0: [0, 0, -.42], 1: [0, 0, -.78], 2: [0, 0, .62], 3: [-.14, 0, 1.22], 4: [0, 0, .22], 5: [.14, 0, 1.22], 6: [0, 0, .22], 7: [.24, 0, .85], 8: [0, 0, -.95], 9: [-.24, 0, .50], 10: [0, 0, -.9], 11: [0, 0, .5], 12: [0, 0, .5], 13: [0, 0, .45], 14: [0, 0, .5], 15: [.10, -.10, 0] }], // двумя кулаками сверху
      [{ 0: [0, -.30, 0], 1: [-.12, -.85, .05], 2: [0, .75, 0], 3: [.2, 0, .5], 4: [0, 0, .8], 5: [-1.15, -.6, .55], 6: [0, 0, .75], 7: [.12, 0, .35], 8: [0, 0, -.45], 9: [-.2, 0, -.25], 10: [0, 0, -.25], 15: [-.05, -.05, .05] }, { 0: [0, .35, -.12], 1: [.16, 1.0, -.22], 2: [0, -.75, .1], 3: [.35, 0, -.55], 4: [0, 0, .5], 5: [-.55, 1.35, 1.45], 6: [0, 0, .12], 7: [.12, 0, -.15], 8: [0, 0, -.35], 9: [-.12, 0, .6], 10: [0, 0, -.6], 15: [.13, -.09, -.05] }], // размах правой
      [{ 0: [0, .30, -.1], 1: [.14, .75, -.25], 2: [0, -.6, .2], 3: [.45, 0, -.95], 4: [0, 0, 1.05], 5: [-.25, 0, .6], 6: [0, 0, .9], 7: [.15, 0, -.2], 8: [0, 0, -.5], 9: [-.12, 0, .5], 10: [0, 0, -.65], 15: [-.04, -.13, 0] }, { 0: [0, -.32, .08], 1: [-.12, -.8, .22], 2: [0, .55, .05], 3: [.12, -.35, 2.15], 4: [0, 0, .85], 5: [-.45, 0, -.45], 6: [0, 0, .6], 7: [.12, 0, .55], 8: [0, 0, -.35], 9: [-.12, 0, -.25], 10: [0, 0, -.2], 15: [.11, .04, 0] }]][s.strike % 3]; // левой снизу
    for (const i in A[0]) for (let j = 0; j < 3; j++) P[i][j] = mix(P[i][j], mix(A[0][i][j], (A[1][i] || A[0][i])[j], hit), k);
  }
  if (s.hurt > 0) { const k = s.hurt * s.side; P[1][1] += k * .30; P[1][2] += s.hurt * .16; P[2][1] -= k * .35; P[2][0] += k * .2; P[0][1] += k * .1; P[15][0] -= s.hurt * .04; }
  return P;
}
export class Actor {
  constructor(T, geo, mat, joints, point, scale) {
    this.T = T; this.piv = PIV.map(n => new T.Vector3(...point(joints, n))); this.b = Array.from({ length: 15 }, () => { const q = new T.Bone(); q.matrixAutoUpdate = q.matrixWorldAutoUpdate = false; return q; }); this.mesh = new T.SkinnedMesh(geo, mat); this.mesh.bindMode = 'detached';
    this.mesh.bind(new T.Skeleton(this.b, this.piv.map(p => new T.Matrix4().makeTranslation(-p.x, -p.y, -p.z))), new T.Matrix4()); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.rel = this.piv.map((p, i) => PARENT[i] < 0 ? p.clone() : p.clone().sub(this.piv[PARENT[i]])); this.s = scale; this.cur = Array.from({ length: 16 }, () => [0, 0, 0]); this.want = Array.from({ length: 16 }, () => [0, 0, 0]); this.S = { t: Math.random() * 9, ph: 0, run: 0, strike: -1, st: 9, air: 0, land: 9, roar: -1, climb: false, hurt: 0, side: 1 };
    this.m = new T.Matrix4(); this.q = new T.Quaternion(); this.e = new T.Euler(0, 0, 0, 'YXZ'); this.v = new T.Vector3(); this.one = new T.Vector3(1, 1, 1); this.root = new T.Matrix4(); this.fresh = true;
  }
  // место в метрах, поворот yaw, шаг времени
  place(x, y, z, yaw, dt) {
    const S = this.S; S.t += dt; S.st += dt; S.land += dt; if (S.roar >= 0) S.roar += dt; S.hurt = Math.max(0, S.hurt - dt * 3.2); pose(S, this.want); const fast = S.strike >= 0 && S.st < STRIKE.wind + .12 || S.land < .12 ? 34 : S.air > .05 ? 12 : 15, k = this.fresh ? 1 : 1 - Math.exp(-dt * fast); this.fresh = false;
    for (let i = 0; i < 16; i++) for (let j = 0; j < 3; j++) this.cur[i][j] += (this.want[i][j] - this.cur[i][j]) * k;
    const c = this.cur, o = c[15]; this.root.compose(this.v.set(x, y, z), this.q.setFromAxisAngle(this.up ??= new this.T.Vector3(0, 1, 0), -yaw), this.one.setScalar(this.s)); this.one.setScalar(1);
    for (let i = 0; i < 15; i++) { const r = this.rel[i], a = c[i]; this.m.compose(i ? this.v.copy(r) : this.v.set(r.x + o[0], r.y + o[1], r.z + o[2]), this.q.setFromEuler(this.e.set(a[0], a[1], a[2])), this.one); this.b[i].matrixWorld.multiplyMatrices(i ? this.b[PARENT[i]].matrixWorld : this.root, this.m); }
  }
  // поза для физики: середина и поворот первых 11 костей
  frames(rest) { const T = this.T, p = new T.Vector3(), q = new T.Quaternion(), s = new T.Vector3(); return rest.map((r, i) => { const P = this.piv[i]; this.b[i].matrixWorld.decompose(p, q, s); const m = new T.Vector3(r[0] - P.x, r[1] - P.y, r[2] - P.z).applyMatrix4(this.b[i].matrixWorld); return { p: [m.x, m.y, m.z], q: [q.x, q.y, q.z, q.w] }; }); }
}
