// The pictures of a castle: every piece of the rules (js/rules/world.js) gets a model that follows it. Pieces that look
// alike are drawn together as one instanced mesh; the few with a life of their own are objects.
import * as THREE from '../../vendor/three.bundle.js';
import { BufferGeometryUtils } from '../../vendor/three.bundle.js';
import { bevelBox, S } from '../dressing.js';
import { paintGeometry } from '../models.js';
import { clamp } from '../util.js';
import { King } from './king.js';

export const has = (M, path) => { try { M.mesh(path); return true; } catch (e) { return false; } };
const PAINTED = new Set([0xd8412f, 0x2f6fc4, 0xf0b429, 0x3f9a4e, 0xf3ead8]);
const V = THREE.Vector3, UP = new V(0, 1, 0);

// ------------------------------------------------------------- shapes made in code, kept for the next castle
const shapes = new Map();
const shape = (key, make) => { if (!shapes.has(key)) { const g = make(); g.computeBoundingSphere(); g.computeBoundingBox(); shapes.set(key, g); } return shapes.get(key); };
function join(list) {
  const geos = list.map(([geo, look, at = [0, 0, 0], rot = null]) => { const g = geo.index ? geo.toNonIndexed() : geo; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); if (rot) g.rotateX(rot[0]).rotateY(rot[1]).rotateZ(rot[2]); g.translate(...at); return paintGeometry(g, look); });
  return BufferGeometryUtils.mergeGeometries(geos, false);
}
// a wooden block; painted ones are smooth and shiny, the others show their grain along the longest side
function block([x, y, z], painted) {
  return shape(`b${x},${y},${z},${painted}`, () => {
    const up = y >= x && y >= z, b = Math.min(0.42, Math.min(x, y, z) * 0.12);
    return paintGeometry(bevelBox(x, y, z, b), painted ? { rough: 0.4, coat: 0.45, code: 1 } : { rough: 0.55, code: up ? 48 : 44 });
  });
}
// a plastic brick with its studs on top
const brick = ([x, y, z]) => shape(`t${x},${y},${z.toFixed(2)}`, () => {
  const look = { rough: 0.3, coat: 0.5, code: 1 }, n = Math.max(1, Math.round(z / 2)), list = [[bevelBox(x, y, z, 0.14), look]];
  for (let j = 0; j < n; j++) for (const i of [-1, 1]) list.push([new THREE.CylinderGeometry(0.62, 0.62, 0.5, 12), look, [i, y / 2 + 0.22, (j - (n - 1) / 2) * (z / n)]]);
  return join(list);
});
// a box of matches, its drawer towards the player
const matchbox = ([x, y, z], c) => shape(`m${x},${y},${z},${c}`, () => {
  const card = (color) => ({ color, rough: 0.75, code: S.card }), cyl = (r, h) => new THREE.CylinderGeometry(r, r, h, 20);
  return join([[bevelBox(x, y, z, 0.18), card(c)], ...[-1, 1].flatMap((s) => [
    [bevelBox(0.5, y - 1.1, z - 1.1, 0.1), card(0xf3ead8), [s * (x / 2 - 0.12), 0, 0]], [cyl(0.7, 0.3), card(c), [s * (x / 2 + 0.05), 0.3, 0], [0, 0, Math.PI / 2]],
    [bevelBox(x - 1.2, y - 2, 0.12, 0.04), card(0x5a3b2a), [0, 0, s * (z / 2 + 0.01)]], [bevelBox(x - 1.4, 0.1, z - 1.4, 0.04), card(0xf6dc8a), [0, s * (y / 2), 0]], [cyl(1.5, 0.2), card(0xd8412f), [0, s * (y / 2), 0]]])]);
});
const sugarCube = (s) => shape(`s${s}`, () => paintGeometry(bevelBox(...s, 0.25), { color: 0xffffff, rough: 0.7, code: S.sugar || 32 }));

// ------------------------------------------------------------- what each kind looks like: [geometry or model, size, shift, turn, colour]
const LOOK = {
  block: (p) => [block(p.size, PAINTED.has(p.color)), 1, null, 0, p.color],
  toybrick: (p) => [brick(p.size), 1, null, 0, p.color],
  domino: (p) => ['gear/domino', [p.size[0] / 1.04, p.size[1] / 4.8, p.size[2] / 2.4], null, 0, null],
  reel: (p) => ['gear/reel', [p.r / 1.5, p.h / 2.84, p.r / 1.5], [0, -p.h / 2, 0], 0, p.color],
  book: (p) => (p.lies ? ['gear/booklie', [p.size[0] / 23, p.size[1] / 2.6, p.size[2] / 17], [0, -p.size[1] / 2, 0], 0, p.color] : ['gear/bookup', [p.size[0] / 4.1, p.size[1] / 24, p.size[2] / 18], [0, -p.size[1] / 2, 0], 0, p.color]),
  sugar: (p) => [sugarCube(p.size), 1, null, 0, null],
  matchbox: (p) => [matchbox(p.size, p.color), 1, null, 0, null],
  ginger: (p, M) => { const wide = p.size[0] > 6, path = wide ? 'castle/gwall' : 'castle/gblock', base = wide ? [10, 6, 4] : [4.4, 6, 4.4]; return has(M, path) ? [path, p.size.map((v, k) => v / base[k]), null, 0, null] : [shape(`g${p.size}`, () => paintGeometry(bevelBox(...p.size, 0.5), { color: 0xb9773f, rough: 0.9, code: 30 })), 1, null, 0, 0xffffff]; },
  icing: (p, M) => (has(M, 'castle/iplate') ? ['castle/iplate', [p.size[0] / 11, p.size[1] / 1.4, p.size[2] / 11], null, 0, null] : [shape(`i${p.size}`, () => paintGeometry(bevelBox(...p.size, 0.5), { color: 0xffffff, rough: 0.6, code: S.snow })), 1, null, 0, null]),
};

export class CastleView {
  // looks: the kings' looks (data/kings.js), for as many kings as the castle has
  constructor(K, D, looks) {
    this.K = K; this.D = D; this.M = K.M; this.t = 0;
    this.g = new THREE.Group(); K.group.add(this.g);
    this.kings = []; this.solo = []; this.sets = [];
    const sets = new Map();
    for (const p of D.world.pieces) {
      const make = this[`make_${p.kind}`];
      if (p.kind === 'king') { this.addKing(p, looks[this.kings.length % looks.length]); continue; }
      if (make) { make.call(this, p); continue; }
      const f = LOOK[p.kind];
      if (!f) continue;
      const [geo, s, at, , color] = f(p, this.M), key = `${typeof geo === 'string' ? geo : geo.uuid}${color == null}`;
      if (!sets.has(key)) sets.set(key, { geo, list: [], colors: color != null });
      const L = new THREE.Matrix4().compose(new V(...(at || [0, 0, 0])), new THREE.Quaternion(), Array.isArray(s) ? new V(...s) : new V(s, s, s));
      sets.get(key).list.push({ p, L, color });
    }
    for (const { geo, list, colors } of sets.values()) {
      const im = this.M.many(geo, list.map((o) => ({ x: 0, y: 0, z: 0, ...(colors ? { color: o.color } : {}) })), { parent: this.g });
      im.frustumCulled = false;
      this.sets.push({ im, list });
    }
    this.m = new THREE.Matrix4(); this.p = new V(); this.q = new THREE.Quaternion(); this.q2 = new THREE.Quaternion(); this.one = new V(1, 1, 1);
    this.update(1, 0, true);
  }
  // an object that goes wherever the piece goes
  follow(p, o) { const g = new THREE.Group(); g.add(o); this.g.add(g); const s = { p, g, o }; this.solo.push(s); return s; }
  place(path, opt = {}, parent = new THREE.Group()) { this.M.place(path, opt.x || 0, opt.y || 0, opt.z || 0, { ...opt, parent }); return parent; }

  addKing(p, look) {
    const s = this.follow(p, new THREE.Group()), k = new King(this.M, s.o, look, { hat: 'king', tool: p.noPan ? null : 'lid', size: 0.84 });
    s.o.position.y = -p.size[1] / 2; s.o.rotation.y = -Math.PI / 2;
    k.piece = p; k.at = s; this.kings.push(k); p.view = k;
  }
  make_piggy(p) {
    if (has(this.M, 'castle/piggy')) { this.pig = this.follow(p, this.place('castle/piggy', { y: -p.size[1] / 2 })); return; }
    this.pig = this.follow(p, this.M.build([{ geo: new THREE.SphereGeometry(3.8, 24, 16), scale: [1.2, 1, 1], color: 0xf0a0b0, rough: 0.2, coat: 1 }], { parent: this.g }));
  }
  make_sails(p) {
    if (has(this.M, 'castle/sails')) { this.sails = this.follow(p, this.place('castle/sails', { scale: 1 })); this.sails.o.children[0].scale.set(1, 1, 1); return; }
    this.sails = this.follow(p, this.M.build(p.parts.map((q) => ({ geo: bevelBox(...q.size, 0.3), color: 0xf3ead8, rough: 0.6, code: S.wood })), { parent: this.g }));
  }
  make_millpost(p) {
    const y = -p.size[1] / 2;
    if (has(this.M, 'castle/mill')) this.follow(p, this.place('castle/mill', { x: 0, y }));
    else this.follow(p, this.M.build([{ geo: bevelBox(...p.size, 0.3), color: 0xc9935a, rough: 0.6, code: S.woodUp }], { parent: this.g }));
  }
  make_shoebox(p) {
    const card = 0xc9a06c, red = 0xd8412f, dark = 0x8a6238, [W, H, dF, dB] = p.dims, [wz, y0, y1] = p.win, mid = (dF + dB) / 2;
    const parts = p.parts.map((q, k) => ({ geo: bevelBox(...q.size, 0.2), pos: q.at, color: k === 7 ? red : k < 4 ? card : dark, rough: 0.85, code: S.card }));
    // the lid's rim, and a cut frame round the window
    for (const s of [-1, 1]) parts.push({ geo: bevelBox(dB - dF + 4, 5, 0.6, 0.15), pos: [mid, H - 1.6, s * (W / 2 + 1.4)], color: red, rough: 0.8, code: S.card });
    parts.push({ geo: bevelBox(0.6, 5, W + 3.4, 0.15), pos: [dF - 1.5, H - 1.6, 0], color: red, rough: 0.8, code: S.card });
    for (const s of [-1, 1]) parts.push({ geo: bevelBox(0.8, y1 - y0 + 1.6, 0.8, 0.1), pos: [dF - 0.7, (y0 + y1) / 2, s * (wz + 0.4)], color: 0xf3ead8, rough: 0.8, code: S.card });
    for (const y of [y0 - 0.4, y1 + 0.4]) parts.push({ geo: bevelBox(0.8, 0.8, wz * 2 + 1.6, 0.1), pos: [dF - 0.7, y, 0], color: 0xf3ead8, rough: 0.8, code: S.card });
    this.box = this.follow(p, this.M.build(parts, { parent: this.g }));
    // a light inside, so that he can be seen
    const l = new THREE.PointLight(0xffd9a0, 900, 60, 1.6); l.position.set(-4, H - 6, 0); this.box.g.add(l);
  }
  make_wedge(p) {
    if (has(this.M, 'castle/wedge')) { const g = new THREE.Group(); this.place('castle/wedge', { x: p.p1.x, y: 0, z: p.p1.z }, g); this.g.add(g); return; }
    this.M.build([{ geo: new THREE.CylinderGeometry(p.r, p.r, p.h, 24), pos: [p.p1.x, p.p1.y, p.p1.z], rot: [0, 0, Math.PI / 2], color: 0xd8412f, rough: 0.5 }, { geo: bevelBox(5, p.p1.y, 4, 0.4), pos: [p.p1.x, p.p1.y / 2, p.p1.z], color: 0xd8412f, rough: 0.5 }], { parent: this.g });
  }
  make_plank(p) {
    this.follow(p, has(this.M, 'castle/plank') ? this.place('castle/plank') : this.M.build([{ geo: bevelBox(...p.size, 0.3), color: 0xe3b983, rough: 0.55, code: S.wood }], { parent: this.g }));
  }
  make_wagon(p) {
    this.follow(p, has(this.M, 'castle/wagon') ? this.place('castle/wagon', { y: -4.8 }) : this.M.build([{ geo: bevelBox(...p.size, 0.4), color: 0xd8412f, rough: 0.5, coat: 0.4 }], { parent: this.g }));
    if (has(this.M, 'castle/track')) this.M.many('castle/track', [-2, -1, 0, 1, 2].map((k) => ({ x: p.p1.x, y: 0, z: k * 20 })), { parent: this.g });
  }
  make_loco(p) { this.loco = this.follow(p, this.place('toys/loco', { y: -5.6, ry: -Math.PI / 2, scale: 1.55 })); }
  make_jelly(p) {
    if (has(this.M, 'castle/jelly')) { const o = new THREE.Group(), s = p.r / 7, im = this.M.place('castle/jelly', 0, -p.h / 2 + 0.35 * s, 0, { parent: o, color: p.color }); im.scale.set(s, (p.h - 0.35 * s) / 15, s); if (has(this.M, 'castle/plate')) this.M.place('castle/plate', 0, -p.h / 2, 0, { parent: o, scale: s }); (this.jellies ||= []).push(this.follow(p, o)); return; }
    (this.jellies ||= []).push(this.follow(p, this.M.build([{ geo: new THREE.CylinderGeometry(p.r * 0.72, p.r, p.h, 28), color: p.color, rough: 0.12, coat: 1 }], { parent: this.g })));
  }
  make_bellpost(p) { if (has(this.M, 'castle/bellpost')) { const o = this.place('castle/bellpost', { y: -p.h / 2 }); o.children[0].scale.set(1, p.h, 1); this.follow(p, o); } else this.follow(p, this.M.build([{ geo: new THREE.CylinderGeometry(0.8, 1.2, p.h, 14), color: 0xc9935a, rough: 0.6, code: S.woodUp }], { parent: this.g })); }
  make_bell(p) { this.bell = this.follow(p, has(this.M, 'castle/bell') ? this.place('castle/bell', { scale: p.rad }) : this.M.build([{ geo: new THREE.SphereGeometry(p.rad, 24, 16), color: 0xf0c040, rough: 0.2, metal: 1 }], { parent: this.g })); this.bell.piece = p; }
  make_paw(p) {
    this.paw = this.follow(p, has(this.M, 'castle/paw') ? this.place('castle/paw') : this.M.build([{ geo: new THREE.CapsuleGeometry(4, 18, 8, 16).rotateX(Math.PI / 2), color: 0xe59a4e, rough: 1, code: S.fur }], { parent: this.g }));
  }
  make_cat(p) {
    if (!has(this.M, 'castle/catsleep')) return;
    this.cat = new THREE.Group(); this.place('castle/catsleep', {}, this.cat); this.cat.position.set(p.p1.x, 0, p.p1.z); this.g.add(this.cat);
  }
  make_catapult(p) { this.gun = this.follow(p, new THREE.Group()); this.gun.o.position.y = -3; this.gun.o.rotation.y = Math.PI; this.gunSpoon = catapult(this.M, this.gun.o, 0.8); }
  make_shot() {}
  make_bigshot() {}

  // alpha: how far between the last two steps of the rules the picture is
  pose(p, alpha) {
    const a = p.still ? 1 : alpha;
    this.p.set(p.p0.x + (p.p1.x - p.p0.x) * a, p.p0.y + (p.p1.y - p.p0.y) * a, p.p0.z + (p.p1.z - p.p0.z) * a);
    this.q.set(p.q0.x, p.q0.y, p.q0.z, p.q0.w).slerp(this.q2.set(p.q1.x, p.q1.y, p.q1.z, p.q1.w), a);
  }
  update(alpha, dt, all = false) {
    this.t += dt;
    for (const s of this.sets) {
      let any = false;
      s.list.forEach((o, i) => {
        if (o.p.still && o.quiet && !all) return;
        o.quiet = o.p.still; any = true;
        if (o.p.gone || o.p.fell) this.m.makeScale(0, 0, 0); else { this.pose(o.p, alpha); this.m.compose(this.p, this.q, this.one).multiply(o.L); }
        s.im.setMatrixAt(i, this.m);
      });
      if (any) s.im.instanceMatrix.needsUpdate = true;
    }
    for (const s of this.solo) {
      s.g.visible = !(s.p.gone || s.p.fell);
      if (!s.g.visible) continue;
      this.pose(s.p, alpha);
      // a king who gets back on his feet does so in a moment, not in no time
      s.g.position.copy(this.p); s.g.quaternion.copy(this.q);
    }
    if (this.jellies) for (const s of this.jellies) { const w = s.p.wob ? this.D.time - s.p.wob : 9, k = Math.exp(-3.2 * w) * Math.sin(w * 26) * 0.22 + Math.sin(this.t * 3 + s.p.id) * 0.012; s.o.scale.set(1 - k * 0.5, 1 + k, 1 - k * 0.5); s.o.position.y = (k * s.p.h) / 2; }
    if (this.bell) { const w = this.D.time - this.bell.piece.rung; this.bell.o.rotation.z = Math.sin(w * 24) * Math.exp(-2.6 * w) * 0.5; }
    if (this.cat) { const b = 1 + Math.sin(this.t * 1.5) * 0.02; this.cat.scale.set(1, b, 1); }
    if (this.loco) this.loco.o.position.y = Math.abs(Math.sin(this.loco.p.p1.z * 0.9)) * 0.12;
  }
  dispose() {
    this.K.group.remove(this.g);
    this.g.traverse((o) => { if (o.isInstancedMesh) o.dispose(); });
  }
}

// A wooden spoon on its frame, throwing towards +x. Returns { set(angle) }: 0 the bowl low behind, 1 thrown
export function catapult(M, parent, size = 1) {
  const g = new THREE.Group(); g.scale.setScalar(size); parent.add(g);
  const arm = new THREE.Group(); arm.position.y = 5.5; g.add(arm);
  if (has(M, 'castle/frame')) { M.place('castle/frame', 0, 0, 0, { parent: g }); M.place('castle/spoon', 0, 0, 0, { parent: arm }); }
  else {
    M.build([...[-1, 1].flatMap((s) => [{ geo: bevelBox(14, 1.2, 1.6, 0.2), pos: [-2, 0.6, s * 3], color: 0xc9935a, rough: 0.6, code: S.wood }, { geo: bevelBox(1.6, 6.4, 1.2, 0.2), pos: [0, 3.2, s * 3], color: 0xc9935a, rough: 0.6, code: S.woodUp }]), { geo: new THREE.CylinderGeometry(0.5, 0.5, 7.4, 12), pos: [0, 5.5, 0], rot: [Math.PI / 2, 0, 0], color: 0xd8412f, rough: 0.4 }], { parent: g });
    M.build([{ geo: bevelBox(12, 0.7, 1.3, 0.25), pos: [-4, 0, 0], color: 0xe3b983, rough: 0.6, code: S.wood }, { geo: new THREE.SphereGeometry(2.4, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), pos: [-11, 0.6, 0], color: 0xe3b983, rough: 0.6, code: S.wood }], { parent: arm });
  }
  // the angle of the arm above the level behind: 0.16 pulled right back, 0.5 at rest, 2 thrown
  return { g, arm, bowl: new V(-11, 1.6, 0), set(a) { arm.rotation.z = -a; }, at(v) { return arm.localToWorld(v.set(-11, 1.9, 0)); } };
}
export { UP, clamp };
