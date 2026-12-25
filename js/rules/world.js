// The table and everything that can fall over on it: Rapier (rigid bodies) behind a small set of toy pieces.
// Nothing here knows about pictures or players, so the same code runs in the game and in the checks (Node).
//
// Units: 1 = 1 cm of toy world. x points from the player to the castle, y up, z to the player's right.
import RAPIER from '../../vendor/rapier.mjs';

export const G = 260, STEP = 1 / 120;
export const TABLE = { x0: -45, x1: 225, z: 56 };      // the table top, at y = 0; whatever goes over the edge is gone
let ready = null;
export const physics = () => (ready ||= RAPIER.init().then(() => RAPIER));

// what things are made of: density (1 = beech wood), friction, bounce
export const STUFF = {
  wood: [1, 0.62, 0.08], firm: [1.6, 0.66, 0.06], heavy: [2.2, 0.7, 0.05], brick: [0.75, 0.6, 0.12], sugar: [0.95, 0.8, 0.02], card: [0.22, 0.6, 0.05], book: [1.3, 0.75, 0.02],
  ginger: [0.8, 0.85, 0.02], tin: [0.9, 0.45, 0.2], domino: [1.25, 0.45, 0.05], plush: [0.55, 0.9, 0.05], glass: [5, 0.3, 0.35], china: [1.4, 0.5, 0.1], jelly: [0.6, 0.6, 0.9], wool: [0.3, 0.9, 0.2],
};

const Q0 = { x: 0, y: 0, z: 0, w: 1 };
export function quat(rx = 0, ry = 0, rz = 0) {      // turned about y, then x, then z (the order the pictures use)
  const c1 = Math.cos(rx / 2), s1 = Math.sin(rx / 2), c2 = Math.cos(ry / 2), s2 = Math.sin(ry / 2), c3 = Math.cos(rz / 2), s3 = Math.sin(rz / 2);
  return { x: s1 * c2 * c3 + c1 * s2 * s3, y: c1 * s2 * c3 - s1 * c2 * s3, z: c1 * c2 * s3 - s1 * s2 * c3, w: c1 * c2 * c3 + s1 * s2 * s3 };
}
export const upY = (q) => 1 - 2 * (q.x * q.x + q.z * q.z);      // how upright a turned body still stands: 1 upright, 0 lying
export function turn(q, v) {      // a vector turned by a quaternion
  const { x, y, z, w } = q, tx = 2 * (y * v.z - z * v.y), ty = 2 * (z * v.x - x * v.z), tz = 2 * (x * v.y - y * v.x);
  return { x: v.x + w * tx + y * tz - z * ty, y: v.y + w * ty + z * tx - x * tz, z: v.z + w * tz + x * ty - y * tx };
}

export class World {
  constructor() {
    const w = this.w = new RAPIER.World({ x: 0, y: -G, z: 0 });
    w.timestep = STEP;
    w.integrationParameters.lengthUnit = 5;
    w.integrationParameters.numSolverIterations = 5;
    w.integrationParameters.maxCcdSubsteps = 2;
    this.events = new RAPIER.EventQueue(true);
    this.pieces = []; this.byCol = new Map(); this.hits = [];
    this.time = 0;
    const top = w.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation((TABLE.x0 + TABLE.x1) / 2, -4, 0));
    this.table = w.createCollider(RAPIER.ColliderDesc.cuboid((TABLE.x1 - TABLE.x0) / 2, 4, TABLE.z).setFriction(0.7).setRestitution(0.05), top);
  }

  // One piece. size: [sx, sy, sz] of a box (full lengths along x, y, z), or r and h of a cylinder, r of a ball; parts: boxes
  // [{ size, at }] glued together. The place is its middle. `kind` tells the pictures what it looks like.
  add({ kind, size, r, h, parts, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, stuff = 'wood', color = null, move = 'free', low = 0, asleep = true, listen = false, sensor = false, density = null, friction = null, bounce = null, ...more }) {
    const w = this.w, B = RAPIER.RigidBodyDesc, C = RAPIER.ColliderDesc, [d, f, b] = STUFF[stuff];
    const desc = (move === 'free' ? B.dynamic() : move === 'path' ? B.kinematicPositionBased() : B.fixed()).setTranslation(x, y, z).setRotation(quat(rx, ry, rz));
    if (move === 'free' && asleep) desc.setSleeping(true);
    if (r && !h && !size && !parts) desc.setCcdEnabled(true);
    desc.setAngularDamping(0.25).setLinearDamping(0.05);
    const body = w.createRigidBody(desc);
    const shapes = parts ? parts.map((p) => (p.r ? C.cylinder(p.h / 2, p.r) : C.cuboid(p.size[0] / 2, p.size[1] / 2, p.size[2] / 2)).setTranslation(...p.at)) : size ? [C.cuboid(size[0] / 2, size[1] / 2, size[2] / 2)] : h ? [C.cylinder(h / 2, r)] : [C.ball(r)];
    const p = { kind, size, r, h, parts, stuff, color, body, move, id: this.pieces.length, home: { x, y, z }, gone: false, down: false, still: true, p0: { x, y, z }, p1: { x, y, z }, q0: { ...Q0 }, q1: { ...Q0 }, ...more };
    body.rotation(p.q1); Object.assign(p.q0, p.q1); p.up0 = upY(p.q1);
    for (const s of shapes) {
      s.setDensity(density ?? d).setFriction(friction ?? f).setRestitution(bounce ?? b);
      if (sensor) s.setSensor(true);
      if (listen) s.setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS);
      this.byCol.set(w.createCollider(s, body).handle, p);
    }
    // a weight in the foot, so that it stands well (a tumbler toy)
    if (low && move === 'free') { const m = body.mass(); body.setAdditionalMassProperties(m * low, { x: 0, y: -(size?.[1] ?? h) * 0.42, z: 0 }, { x: m * 2, y: m * 2, z: m * 2 }, Q0, false); }
    this.pieces.push(p);
    return p;
  }
  remove(p) {
    if (p.gone) return;
    p.gone = true;
    for (let i = 0; i < p.body.numColliders(); i++) this.byCol.delete(p.body.collider(i).handle);
    this.w.removeRigidBody(p.body);
    this.pieces = this.pieces.filter((o) => o !== p);
  }

  step() {
    this.time += STEP;
    this.w.step(this.events);
    this.hits.length = 0;
    this.events.drainCollisionEvents((a, b, on) => { if (on) this.hits.push([this.byCol.get(a) || null, this.byCol.get(b) || null]); });
    let moving = 0;
    for (const p of this.pieces) {
      if (p.move === 'still') continue;
      const b = p.body;
      if (b.isSleeping()) { if (!p.still) { Object.assign(p.p0, p.p1); Object.assign(p.q0, p.q1); p.still = true; } continue; }
      p.still = false;
      Object.assign(p.p0, p.p1); Object.assign(p.q0, p.q1);
      b.translation(p.p1); b.rotation(p.q1);
      if (p.move !== 'free') continue;
      moving++;
      // over the edge of the table: gone
      if (p.p1.y < -60) this.over(p);
    }
    this.moving = moving;
  }
  over(p) { p.fell = true; p.body.setEnabled(false); p.still = true; }

  // how far a piece is from where it was built
  // (for a piece that rides on something: from its place on that)
  astray(p) { const a = p.home, b = p.p1, c = p.rides; return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z + (c ? c.p1.z - c.home.z : 0)); }
  // is it knocked out of its place? (more than 3 cm away or tipped over)
  isDown(p) { return p.fell || this.astray(p) > 3 || Math.abs(upY(p.q1) - p.up0) > 0.35; }
  // the fastest thing still on the move, in cm a second
  unrest(skip = null) {
    let v = 0; const t = this._v ||= { x: 0, y: 0, z: 0 };
    for (const p of this.pieces) if (p.move === 'free' && !p.still && !p.fell && p !== skip) { p.body.linvel(t); v = Math.max(v, Math.hypot(t.x, t.y, t.z)); }
    return v;
  }
  // the height of whatever is right below a piece
  under(p) {
    const ray = new RAPIER.Ray({ x: p.p1.x, y: p.p1.y, z: p.p1.z }, { x: 0, y: -1, z: 0 }), hit = this.w.castRay(ray, 100, true, undefined, undefined, undefined, p.body);
    return hit ? p.p1.y - (hit.timeOfImpact ?? hit.toi) : 0;
  }
  wake() { for (const p of this.pieces) if (p.move === 'free' && !p.fell) p.body.wakeUp(); }
  free() { this.events.free(); this.w.free(); this.pieces = []; this.byCol.clear(); }
}
export { RAPIER };
