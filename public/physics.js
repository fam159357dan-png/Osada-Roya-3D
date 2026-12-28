/* Физика тел на Jolt Physics (vendor/jolt, лицензия MIT). Работает только на экране игрока: на правила и сеть не влияет.
   Метры, x вправо, y вверх, z вглубь, как в Three.js. Тела сталкиваются с картой, но не друг с другом: так дешевле */
const FIX = 0, MOVE = 1, STEP = 1 / 60;
// Суставы в покое, метры модели ростом 1,76: ось x вперёд, z вправо. s: сторона
const MAN = { hip: [0, .90, .09], knee: [.05, .49, .105], foot: [.03, .08, .105], waist: [0, 1.02, 0], neck: [.12, 1.47, 0], top: [.21, 1.74, 0], sh: [.10, 1.385, .19], el: [.27, 1.17, .24], hand: [.52, 1.06, .20], r: [.13, .15, .095, .05, .042, .08, .05] };
const JOINTS = { brute: { hip: [0, .70, .15], knee: [.09, .40, .18], foot: [.02, .08, .185], waist: [.03, .88, 0], neck: [.16, 1.44, 0], top: [.33, 1.76, 0], sh: [.08, 1.38, .46], el: [.16, .92, .68], hand: [.47, .42, .62], wr: [.41, .55, .615], tip: [.50, .10, .64], an: [0, .11, .18], toe: [.22, .03, .205], skull: [.335, 1.61, 0, .20], r: [.23, .32, .13, .14, .13, .12, .08] },
  knight: { ...MAN, hip: [0, .92, .085], knee: [.06, .52, .10], el: [.10, 1.16, .27], hand: [.34, 1.04, .24], neck: [.065, 1.49, 0], top: [.09, 1.80, 0], sh: [.06, 1.40, .18] } };
JOINTS.kheavy = { ...JOINTS.knight, sh: [.06, 1.40, .21], el: [.14, 1.17, .31] }; JOINTS.kmage = JOINTS.knight; JOINTS.crimson = { ...JOINTS.kheavy, hand: [.36, 1.10, .24] };
export const jointsOf = name => JOINTS[name] || MAN;
// Кости: имя, откуда, куда, толщина, масса в долях, родитель, размах сустава в радианах (конус, скручивание)
const BONES = [['pelvis', 'hip0', 'waist', 0, .20], ['chest', 'waist', 'neck', 1, .26, 0, .45, .3], ['head', 'neck', 'top', 2, .07, 1, .7, .6],
  ['armL', 'sh-', 'el-', 3, .035, 1, 1.35, .7], ['foreL', 'el-', 'hand-', 4, .03, 3, 1.1, .3], ['armR', 'sh+', 'el+', 3, .035, 1, 1.35, .7], ['foreR', 'el+', 'hand+', 4, .03, 5, 1.1, .3],
  ['legL', 'hip-', 'knee-', 5, .11, 0, 1.0, .35], ['shinL', 'knee-', 'foot-', 6, .06, 7, .95, .15], ['legR', 'hip+', 'knee+', 5, .11, 0, 1.0, .35], ['shinR', 'knee+', 'foot+', 6, .06, 9, .95, .15]];
export const point = (j, k) => { const s = k.at(-1), n = s === '-' || s === '+' ? k.slice(0, -1) : k === 'hip0' ? 'hip' : k, p = j[n] || { wr: j.hand, tip: [j.hand[0] + .10, j.hand[1] - .06, j.hand[2]], an: j.foot, toe: [j.foot[0] + .15, .03, j.foot[2]] }[n]; return [p[0], p[1], k === 'hip0' ? 0 : s === '-' ? -p[2] : p[2]]; };
export const BONE_COUNT = BONES.length;
export const restOf = j => BONES.map(([, a, b]) => { const p = point(j, a), q = point(j, b); return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2]; });

export async function makePhysics(init, opts = {}) {
  const J = await init(opts), pairs = new J.ObjectLayerPairFilterTable(2); pairs.EnableCollision(FIX, MOVE);
  const bp = new J.BroadPhaseLayerInterfaceTable(2, 2); bp.MapObjectToBroadPhaseLayer(FIX, new J.BroadPhaseLayer(0)); bp.MapObjectToBroadPhaseLayer(MOVE, new J.BroadPhaseLayer(1));
  const st = new J.JoltSettings(); st.mMaxBodies = 2600; st.mMaxBodyPairs = 4096; st.mMaxContactConstraints = 4096; st.mObjectLayerPairFilter = pairs; st.mBroadPhaseLayerInterface = bp; st.mObjectVsBroadPhaseLayerFilter = new J.ObjectVsBroadPhaseLayerFilterTable(bp, 2, pairs, 2);
  const jolt = new J.JoltInterface(st); J.destroy(st); const sys = jolt.GetPhysicsSystem(), bi = sys.GetBodyInterface(), g = new J.Vec3(0, -9.8, 0); sys.SetGravity(g); J.destroy(g);
  const V = (x, y, z) => new J.Vec3(x, y, z), free = (...a) => a.forEach(o => J.destroy(o)), qv = (x, y, z, w) => new J.Quat(x, y, z, w);
  const make = (shape, x, y, z, q, dynamic, mass, tune) => { const p = new J.RVec3(x, y, z), r = qv(...q), s = new J.BodyCreationSettings(shape, p, r, dynamic ? J.EMotionType_Dynamic : J.EMotionType_Static, dynamic ? MOVE : FIX); s.mFriction = dynamic ? .8 : .9; s.mRestitution = dynamic ? .08 : 0; if (dynamic) { s.mLinearDamping = .12; s.mAngularDamping = .5; s.mOverrideMassProperties = J.EOverrideMassProperties_CalculateInertia; s.mMassPropertiesOverride.mMass = mass; } tune?.(s); const b = bi.CreateBody(s); bi.AddBody(b.GetID(), dynamic ? J.EActivation_Activate : J.EActivation_DontActivate); free(s, p, r); return b; };
  let ground = [], left = 0; const dolls = [], bits = [];
  const kill = b => { bi.RemoveBody(b.GetID()); bi.DestroyBody(b.GetID()); };
  const api = { dolls, bits, J,
    // Карта: коробки [x, y, z, ширина, высота, глубина] по центру и сетка треугольников для холмов
    world(boxes, tris) { api.clear(); ground.forEach(kill); ground = []; for (const [x, y, z, w, h, d] of boxes) { const e = V(Math.max(.03, w / 2), Math.max(.03, h / 2), Math.max(.03, d / 2)), s = new J.BoxShape(e, .02); ground.push(make(s, x, y, z, [0, 0, 0, 1])); free(e); }
      if (tris?.length) { const l = new J.TriangleList(), F = (a) => new J.Float3(...a); l.resize(tris.length); tris.forEach((t, i) => { const q = l.at(i); t.forEach((c, k) => { const v = q.get_mV(k); v.x = c[0]; v.y = c[1]; v.z = c[2]; }); }); const ms = new J.PhysicsMaterialList(), set = new J.MeshShapeSettings(l, ms), r = set.Create(); if (r.IsValid()) ground.push(make(r.Get(), 0, 0, 0, [0, 0, 0, 1])); free(l, ms, set); }
      sys.OptimizeBroadPhase(); },
    // Тело врага: name вид модели, s рост, yaw поворот, push [x, y, z] скорость удара, where номер кости, в которую попали
    doll(name, x, y, z, yaw, s, push, where = 1, max = 12, pose = null) {
      while (dolls.length >= max) api.drop(dolls[0]); const j = jointsOf(name), c = Math.cos(yaw), n = Math.sin(yaw), W = p => [x + (p[0] * c - p[2] * n) * s, y + p[1] * s, z + (p[0] * n + p[2] * c) * s], q = [0, Math.sin(-yaw / 2), 0, Math.cos(-yaw / 2)], M = 78 * s ** 2.4, bodies = [], links = [];
      BONES.forEach(([nm, a, b, r, m], i) => { const A = point(j, a), B = point(j, b), d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], L = Math.hypot(...d) || .01, R = j.r[r] * s, half = Math.max(.01, L * s / 2 - R * .55), from = V(0, 1, 0), to = V(d[0] / L, d[1] / L, d[2] / L), rot = J.Quat.prototype.sFromTo(from, to), zero = V(0, 0, 0), rs = new J.RotatedTranslatedShapeSettings(zero, rot, new J.CapsuleShapeSettings(half, R)), sh = rs.Create().Get(), P = W([(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2]);
        bodies.push(make(sh, P[0], P[1], P[2], q, true, M * m)); free(from, to, zero); });
      BONES.forEach(([nm, a, b, , , parent, cone, twist], i) => { if (parent === undefined) return; const A = point(j, a), B = point(j, b), P = W(A), d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], L = Math.hypot(...d) || .01, t = [(d[0] * c - d[2] * n) / L, d[1] / L, (d[0] * n + d[2] * c) / L], side = [-n, 0, c], k = side[0] * t[0] + side[2] * t[2], pl = [side[0] - t[0] * k, -t[1] * k, side[2] - t[2] * k], pn = Math.hypot(...pl) || 1, S = new J.SwingTwistConstraintSettings(), pp = new J.RVec3(...P), ta = V(...t), pa = V(pl[0] / pn, pl[1] / pn, pl[2] / pn);
        S.mPosition1 = S.mPosition2 = pp; S.mTwistAxis1 = S.mTwistAxis2 = ta; S.mPlaneAxis1 = S.mPlaneAxis2 = pa; S.mNormalHalfConeAngle = cone * .75; S.mPlaneHalfConeAngle = cone; S.mTwistMinAngle = -twist; S.mTwistMaxAngle = twist; S.mMaxFrictionTorque = 2.5 * s * s; const k2 = S.Create(bodies[parent], bodies[i]); sys.AddConstraint(k2); links.push(k2); free(S, pp, ta, pa); });
      if (pose) pose.forEach(({ p, q: r }, i) => { const P = new J.RVec3(...p), R = qv(...r); bi.SetPositionAndRotation(bodies[i].GetID(), P, R, J.EActivation_Activate); free(P, R); }); // падает из той позы, в которой был
      const v = V(push[0] * .55, push[1] * .5, push[2] * .55), hit = V(push[0] * 1.7, push[1] * 1.2 + .4, push[2] * 1.7); bodies.forEach((b, i) => bi.SetLinearVelocity(b.GetID(), i === where ? hit : v)); free(v, hit);
      const o = { name, s, bodies, links, t: 0, rest: restOf(j), pos: bodies.map(() => [0, 0, 0]), rot: bodies.map(() => [0, 0, 0, 1]), still: 0 }; dolls.push(o); api.read(o); return o; },
    // Кусок: коробка w h d
    bit(data, x, y, z, yaw, w, h, d, v, spin, mass = 4, max = 60) { while (bits.length >= max) api.drop(bits[0]); const e = V(w / 2, h / 2, d / 2), b = make(new J.BoxShape(e, Math.min(.015, w / 4, h / 4, d / 4)), x, y, z, [0, Math.sin(-yaw / 2), 0, Math.cos(-yaw / 2)], true, mass), lv = V(...v), av = V(...spin); bi.SetLinearVelocity(b.GetID(), lv); bi.SetAngularVelocity(b.GetID(), av); free(e, lv, av); const o = { ...data, bodies: [b], links: [], t: 0, pos: [[x, y, z]], rot: [[0, 0, 0, 1]], still: 0, bit: 1 }; bits.push(o); return o; },
    read(o) { o.bodies.forEach((b, i) => { const p = b.GetPosition(), q = b.GetRotation(), P = o.pos[i], Q = o.rot[i]; P[0] = p.GetX(); P[1] = p.GetY(); P[2] = p.GetZ(); Q[0] = q.GetX(); Q[1] = q.GetY(); Q[2] = q.GetZ(); Q[3] = q.GetW(); }); },
    // Толчок взрывом
    blast(x, y, z, r, power) { for (const o of [...dolls, ...bits]) o.bodies.forEach((b, i) => { const P = o.pos[i], dx = P[0] - x, dy = P[1] - y + .3, dz = P[2] - z, d = Math.hypot(dx, dy, dz); if (d > r) return; const k = power * (1 - d / r) / (d || 1), v = V(dx * k, dy * k + power * .3, dz * k); bi.ActivateBody(b.GetID()); bi.AddLinearVelocity(b.GetID(), v); free(v); o.still = 0; }); },
    drop(o) { const l = o.bit ? bits : dolls, i = l.indexOf(o); if (i < 0) return; l.splice(i, 1); o.links.forEach(c => sys.RemoveConstraint(c)); o.bodies.forEach(kill); o.gone = 1; o.onDrop?.(); },
    clear() { while (dolls.length) api.drop(dolls[0]); while (bits.length) api.drop(bits[0]); },
    step(dt, life = 14) { left = Math.min(.05, left + dt); let n = 0; const all = dolls.length || bits.length; while (left >= STEP) { left -= STEP; if (all) { jolt.Step(STEP, 1); n++; } } for (const l of [dolls, bits]) for (const o of [...l]) { o.t += dt; if (n && o.still < 3) { api.read(o); o.still = o.bodies.some(b => b.IsActive()) ? 0 : o.still + 1; } if (o.t > life + (o.bit ? -4 : 0) || o.pos[0][1] < -6) api.drop(o); } return n; } };
  return api;
}
