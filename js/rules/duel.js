// The rules of a duel, without any pictures: two spoon catapults, two towers. The player shoots at the castle until its
// king comes down; after every shot the king shoots back at the player's own tower of three drums, and a tap at the right
// moment bats the ball away. Also the rules for Together ('crash'): everybody shoots in turn at one castle, for points.
//
// step() runs at 120 Hz. What happened since the last step is in `news`: [{ k: 'launch' | 'hit' | ... , ...details }].
import { World, RAPIER, G, STEP, TABLE, upY } from './world.js';
import { clamp, lerp, rng } from '../util.js';

export const X0 = 125;                               // the middle of the castle
export const FROM = { x: 5, y: 15, z: 5.5 };         // where the player's ball leaves the spoon
export const PAN = { x: 4.5, y: 0, z: -9 };          // where the player's king holds the pan (y: see panY)
export const DRUM = 4.4;                             // height of a drum
export const ELEV = (36 * Math.PI) / 180;            // the spoon always throws at this angle
export const REACH = 44, LOW = -20, HIGH = 62;       // how far to the side, how low and how high a ball can be sent at the castle
export const SHOT = { r: 2.7, density: 9 }, BIG = { r: 3.6, density: 9 }, PARTY = { r: 3, density: 9 };      // PARTY: Together
export const GUN_Z = 23.5;                         // his spoon stands this far to the side
const LOWEST = 0.34;                                 // a king below this share of his first height is beaten

// a number that goes with the level, from a list for lv 0, 1, 2, 3; below 0 (after lost goes) it goes on in the same direction
export function at(P, lv) { const k = Math.min(lv, P.length - 1), i = Math.max(0, Math.floor(k)); return lerp(P[i], P[Math.min(P.length - 1, i + 1)], k - i); }

// The throw that passes the castle's plane at height h, z to the side: start speed and a function for the way
export function throwAt(h, z, wind = 0, from = FROM, x = X0 - 8, elev = ELEV) {
  let zz = z, v = 0, T = 1, dx = x - from.x, dz = 0, L = 1;
  for (let k = 0; k < (wind ? 4 : 1); k++) {        // the wind is not in the aim: it pushes the ball off its line
    dz = zz - from.z; L = Math.hypot(dx, dz);
    const drop = Math.max(4, L * Math.tan(elev) - (h - from.y));
    v = Math.sqrt((G * L * L) / (2 * Math.cos(elev) ** 2 * drop));
    T = L / (v * Math.cos(elev));
  }
  const c = v * Math.cos(elev);
  return { x: from.x, y: from.y, z: from.z, vx: (c * dx) / L, vy: v * Math.sin(elev), vz: (c * dz) / L, az: wind, T, h, z1: z };
}
export const along = (s, t, out = {}) => { out.x = s.x + s.vx * t; out.y = s.y + s.vy * t - (G * t * t) / 2; out.z = s.z + s.vz * t + (s.az * t * t) / 2; return out; };

const PLAN = {
  fuse: [14, 11, 9, 7.5],                 // seconds to aim
  low: [5, 13, 18, 20], wide: [9, 24, 32, 36],      // how far a batted ball strays from the spot below the king's feet, in cm
  preview: [1.15, 0.82, 0.57, 0.36],      // how much of the way the dots show (1: up to the castle)
  flight: [1.55, 1.32, 1.14, 1.0],        // seconds the king's ball takes in the first round
  faster: [0.965, 0.955, 0.945, 0.93],    // times this every round
  good: [0.14, 0.12, 0.104, 0.094],      // the tap may be this much off, in seconds
  perfect: [0.042, 0.037, 0.032, 0.028],
  bag: [6, 4, 3, 3],                      // marbles for one duel (some castles give a few more)
};
export const plan = (key, lv) => at(PLAN[key], lv);
const GRIP = { wood: 0.05, firm: 0.08, heavy: 0.13 };      // see loosen()
// People tap when the ring touches the white one, not when it covers it: the windows sit around the middle of the two.
// The ring shrinks with the ball's flight, so this is a share of the flight
const TOUCH = 0.024;
export const sweet = (b) => b.at - TOUCH * b.T;

export class Duel {
  // castle: a definition from js/castles; crash: the rules for Together
  constructor({ castle, lv = 0, easy = false, seed = 1, crash = false }) {
    Object.assign(this, { castle, lv, easy, crash });
    this.r = rng(seed * 7919 + 13);
    this.news = []; this.time = 0;
    this.shots = 0; this.round = 0; this.bag = crash ? 99 : Math.round(plan('bag', lv)) + (castle.bag || 0); this.lives = 3; this.hold = 0; this.perfects = 0; this.goods = 0; this.missed = 0; this.returns = 0;
    this.wind = 0; this.ammo = crash ? PARTY : SHOT; this.bigs = 0; this.balls = []; this.live = null; this.last = null; this.skip = 0;
    this.setUp();
    this.to('aim'); this.fuse = this.fuseTime();
  }
  say(k, more = {}) { this.news.push({ k, ...more }); }
  to(phase) { this.phase = phase; this.t = 0; }
  fuseTime() { return this.crash ? 20 : plan('fuse', this.lv) * (this.easy ? 1.6 : 1); }

  // builds the castle and lets it settle, so that nothing moves when the first ball comes
  setUp() {
    this.world?.free();
    const w = this.world = new World(), b = new Builder(w, this);
    this.king = null; this.kings = []; this.ticks = []; this.shot = null; this.old = [];
    this.castle.build(b, this.lv, this.r);
    this.king = this.kings[0];
    if (!this.crash && this.castle.catapult !== false) {
      const s = this.side = this.castle.catapult ?? 1;
      this.gun = b.piece({ kind: 'catapult', size: [9, 6, 6], x: X0 - 26, y: 3, z: s * GUN_Z, density: 0.55, friction: 0.8 });
    } else this.gun = null;
    this.stack = w.pieces.filter((p) => p.counts);
    // wake it all for half a second to let the last gaps close, then take that as the starting place
    w.wake();
    for (let k = 0; k < 70; k++) { for (const f of this.ticks) f(STEP, true); w.step(); }
    for (const p of w.pieces) { p.home = { ...p.p1 }; p.up0 = upY(p.q1); if (p.move === 'free') { p.body.setLinvel({ x: 0, y: 0, z: 0 }, false); p.body.setAngvel({ x: 0, y: 0, z: 0 }, false); p.body.sleep(); } }
    for (const k of this.kings) { k.top = k.home.y - k.size[1] / 2; k.out = false; k.lie = 0; k.stage = 3; k.foot = k.top; }
    this.fallen = 0;
  }

  get panY() { return this.lives * DRUM + 6.2; }
  dispose() { this.world.free(); }

  // ------------------------------------------------------------- the player
  // pull 0..1, side -1..1: where the ball goes
  aimAt(pull, side) { return throwAt(lerp(LOW, HIGH, clamp(pull, 0, 1)), clamp(side, -1, 1) * REACH, this.wind); }
  release(pull, side) {
    if (this.phase !== 'aim') return false;
    const s = this.aimAt(pull, side);
    this.last = { ...s, pull, side }; this.shots++; this.bag--;
    this.fire(s, this.ammo, 'mine');
    if (this.ammo === BIG && --this.bigs <= 0) this.ammo = this.crash ? PARTY : SHOT;
    this.say('launch', { pull, side, T: s.T });
    this.to('fly');
    return true;
  }
  fire(s, ammo, who) {
    const w = this.world;
    if (this.shot) { this.old.push(this.shot); while (this.old.length > 3) w.remove(this.old.shift()); }
    const p = this.shot = w.add({ kind: ammo === BIG ? 'bigshot' : 'shot', r: ammo.r, density: ammo.density, stuff: 'glass', x: s.x, y: s.y, z: s.z, asleep: false, listen: true, who });
    p.body.setLinearDamping(0);
    p.body.setLinvel({ x: s.vx, y: s.vy + (G * STEP) / 2, z: s.vz }, true);
    p.free = true; p.az = s.az; p.flown = 0;
    this.before = this.count();
  }
  // a tap while the king's ball is on its way
  tap(t = this.time) {
    if (this.phase !== 'in' || t < (this.swingFree || 0)) return;
    const b = this.balls.find((o) => !o.res);
    if (!b) return;
    const off = t - sweet(b), k = this.easy ? 1.7 : 1, good = plan('good', this.lv) * k, perfect = plan('perfect', this.lv) * k;
    this.swingFree = t + 0.3;
    this.say('swing');
    if (Math.abs(off) > good) { if (off < 0) this.say('early', { off, ball: b }); return; }
    b.off = off;
    this.resolve(b, Math.abs(off) <= perfect ? 'perfect' : 'good');
  }
  resolve(b, res) {
    b.res = res; b.t1 = this.time;
    if (res === 'miss') {
      this.missed++; this.lives--;
      this.say('drum', { ball: b, lives: this.lives });
    } else {
      if (res === 'perfect') { this.perfects++; b.back = true; } else this.goods++;
      this.say('bat', { q: res === 'perfect' ? 2 : 1, off: b.off, ball: b });
    }
  }

  // ------------------------------------------------------------- the king
  shootBack() {
    const lv = this.lv, T = Math.max(0.72, plan('flight', lv) * Math.pow(plan('faster', lv), this.round)) * (this.easy ? 1.25 : 1);
    // from silver on now and then two balls, one behind the other; the later the round, the likelier
    const two = lv >= 0.9 && this.round > 0 && this.r() < 0.16 + 0.1 * Math.min(lv, 3) + 0.05 * this.round;
    const lob = this.r() < 0.35, T1 = lob ? T * 1.28 : T;
    this.balls = [{ from: this.gunAt(), t0: this.time, T: T1, at: this.time + T1, lob, res: null }];
    if (two) { const gap = lerp(0.62, 0.46, clamp(lv / 3, 0, 1)); this.balls.push({ from: this.gunAt(), t0: this.time + gap, T: T1, at: this.time + gap + T1, lob, res: null }); }
    this.say('shootback', { balls: this.balls });
    this.to('in');
  }
  gunAt() { const s = this.side || 1; return { x: X0 - 28, y: 13, z: s * GUN_Z }; }
  // where a ball of the king's is now: along an arc that ends at the pan
  ballAt(b, t = this.time, out = {}) {
    const u = (t - b.t0) / b.T, a = b.from, y1 = this.panY, H = b.lob ? 46 : 24;
    out.x = lerp(a.x, PAN.x, u); out.z = lerp(a.z, PAN.z, u); out.y = lerp(a.y, y1, u) + 4 * H * u * (1 - u);
    out.u = u;
    return out;
  }
  // a perfect return: back at whatever holds the king up
  // (at bronze. From silver on it flies at the castle, but no longer finds the right spot by itself: that is up to the spoon)
  sendBack() {
    const k = this.standing()[0] || this.king, y = clamp(k.p1.y - k.size[1] / 2 - 4 - this.r() * plan('low', this.lv), 3, 60), z = k.p1.z + (this.r() - 0.5) * plan('wide', this.lv);
    this.returns++;
    this.fire(throwAt(y, z, 0, { x: PAN.x, y: this.panY, z: PAN.z }, k.p1.x - 6, 0.42), SHOT, 'back');
    this.say('back', {});
    this.to('fly');
  }
  standing() { return this.kings.filter((k) => !k.out); }

  // ------------------------------------------------------------- time
  step(dt = STEP) {
    this.time += dt; this.t += dt;
    for (const f of this.ticks) f(dt, false);
    const s = this.shot;
    if (s?.free) { s.flown += dt; if (s.az) { const v = s.body.linvel(); s.body.setLinvel({ x: v.x, y: v.y, z: v.z + s.az * dt }, true); } this.batAway(s); }
    if (s?.free) s.fast = s.body.linvel();
    this.world.step();
    this.contacts();
    this.watchKings(dt);
    // he may also come down late, when the shot has long been counted
    if (!this.crash && ['aim', 'warn', 'in'].includes(this.phase) && !this.standing().length) { this.win(); return; }
    this[`in_${this.phase}`]?.(dt);
  }
  contacts() {
    const s = this.shot;
    for (const [a, b] of this.world.hits) {
      const o = a === s ? b : b === s ? a : null;
      if (s && (a === s || b === s) && s.free) {
        s.free = false; s.hitAt = this.time;
        this.say('hit', { on: o, x: s.p1.x, y: s.p1.y, z: s.p1.z, who: s.who });
        this.touched = o;
      }
      if (o?.leg && s.fast && (s.who !== 'back' || this.lv < 0.5)) this.loosen(s, o);
      a?.onHit?.(b, this); b?.onHit?.(a, this);
    }
  }
  // the leg of a tower that a marble hits loses its grip, and so does the one behind it: they slide out from under the load
  // (heavier wood holds on a little better). Without this only shots at the top would do anything, and people aim at the foot
  loosen(s, o) {
    if (this.time - s.hitAt > 0.12) return;
    const v = s.fast, dx = (p) => p.p1.x - o.p1.x;
    for (const p of this.stack) {
      if (!p.leg || p.loose || p.fell || Math.abs(p.p1.y - o.p1.y) > 3 || Math.abs(dx(p)) > 11 || Math.abs(p.p1.z - o.p1.z - (dx(p) * v.z) / v.x) > 2.5) continue;
      p.loose = true;
      const c = p.body.collider(0); c.setFriction(GRIP[p.stuff] ?? 0.1); c.setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min);
    }
  }
  // the kings bat away whatever flies straight at them, as long as they stand well
  batAway(s) {
    for (const k of this.kings) {
      if (k.out || k.noPan || k.batT > this.time || upY(k.q1) < 0.9) continue;
      const dx = k.p1.x - s.p1.x, dy = k.p1.y + 0.5 - s.p1.y, dz = k.p1.z - s.p1.z, d = Math.hypot(dx, dy, dz);
      if (d > 10.5 || dx < 0) continue;
      const v = s.body.linvel(), sp = Math.hypot(v.x, v.y, v.z) || 1, near = Math.hypot(dy - (v.y / v.x) * dx, dz - (v.z / v.x) * dx);
      if (near > s.r + 3.4) continue;             // it will pass by
      k.batT = this.time + 0.6;
      const out = dz > 0 ? -1 : 1;
      s.body.setLinvel({ x: -sp * 0.42, y: sp * 0.5, z: out * sp * (0.3 + this.r() * 0.2) }, true);
      s.free = false; s.hitAt = this.time; s.batted = true;
      this.say('kingbat', { king: k, x: s.p1.x, y: s.p1.y, z: s.p1.z, who: s.who });
      return;
    }
  }
  // A king is beaten once he is on the table, or nearly. Fallen over higher up in the rubble, he gets back on his feet
  watchKings(dt) {
    for (const k of this.kings) {
      if (k.out) continue;
      const up = upY(k.q1), foot = k.p1.y - (k.size[1] / 2) * Math.max(up, 0) - (k.size[0] / 2) * Math.sqrt(Math.max(0, 1 - up * up));
      k.foot = foot;
      k.lie = up < 0.6 ? k.lie + dt : 0;
      const share = foot / k.top, stage = foot < 1.2 || share < LOWEST ? 0 : clamp(Math.ceil(share * 3 - 0.12), 1, 3);
      const v = k.body.linvel(), slow = Math.hypot(v.x, v.y, v.z) < 12;
      if (k.fell || k.caught || foot < 1.2 || (stage === 0 && (slow || k.lie > 0.3))) {
        k.out = true; k.stage = 0;
        this.say('down', { king: k, left: this.standing().length });
        continue;
      }
      if (stage && stage < k.stage && slow) { k.stage = stage; this.say('lower', { king: k, stage }); }
      if (k.lie > 0.55 && slow) this.getUp(k);
    }
  }
  getUp(k) {
    const q = k.q1, yaw = Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.z * q.z)), hit = this.world.under(k), y = Math.max(hit, k.foot) + k.size[1] / 2 + 0.3;
    k.lie = 0; k.rose = this.time; k.from = { ...k.q1, y: k.p1.y };
    k.body.setTranslation({ x: k.p1.x, y, z: k.p1.z }, true); k.body.setRotation({ x: 0, y: Math.sin(yaw * 0.15), z: 0, w: Math.cos(yaw * 0.15) }, true);
    k.body.setLinvel({ x: 0, y: 0, z: 0 }, true); k.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.say('getup', { king: k });
  }
  count() { let n = 0; for (const p of this.stack) if (this.world.isDown(p)) n++; return n; }

  in_aim() { this.fuse -= STEP; if (this.fuse <= 0 && !this.crash) { this.say('late'); this.shots++; this.bag--; this.after(); } }
  in_fly() {
    const s = this.shot;
    if (!s.free || s.flown > 3 || s.fell || s.p1.x > TABLE.x1) { if (s.free) { s.free = false; this.say('over', { x: s.p1.x, y: s.p1.y, z: s.p1.z }); this.touched = null; } this.to('watch'); this.calm = 0; }
  }
  // the castle comes down, or not: on as soon as nothing much moves any more
  in_watch(dt) {
    const wobble = this.world.unrest(this.shot), kings = this.standing(), tense = kings.some((k) => !k.riding && (upY(k.q1) < 0.8 || k.body.linvel().y < -6));
    this.calm = wobble < 7 ? this.calm + dt : 0;
    if (!kings.length) { if (this.t > 0.2) this.win(); return; }
    if (this.hold > 0) { this.hold -= dt; return; }        // something is still to come: the cat's paw
    const enough = tense ? this.t > 3.2 : this.t > 1.5 || (this.t > 0.55 && this.calm > 0.15);
    if (enough) this.after();
  }
  // the shot is over: say what it did, and it is the other side's turn
  after() {
    const n = this.count(), felled = Math.max(0, n - (this.before || 0));
    this.fallen = n;
    this.say('result', { felled, stage: Math.min(3, ...this.standing().map((k) => k.stage)), left: this.standing().length, who: this.shot?.who, on: this.touched?.kind || null, batted: !!this.shot?.batted });
    if (this.shot?.who === 'back' || this.crash) this.next(true); else this.next();
  }
  next(mine = false) {
    if (this.bag <= 0) { this.to('lost'); this.say('lost', { why: 'bag' }); return; }
    if (this.gun && !mine) {
      if (this.world.isDown(this.gun)) { this.say('nogun'); this.setGun(); mine = true; }
    }
    if (mine || !this.gun) { this.round++; this.to('aim'); this.fuse = this.fuseTime(); this.say('turn'); return; }
    this.to('warn'); this.say('warn');
  }
  setGun() { const g = this.gun, b = g.body; this.regun = this.time; b.setTranslation(g.home, true); b.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true); b.setLinvel({ x: 0, y: 0, z: 0 }, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true); b.setEnabled(true); g.fell = false; Object.assign(g.p0, g.home); Object.assign(g.p1, g.home); }
  in_warn() { if (this.t > at([0.75, 0.62, 0.52, 0.45], this.lv)) this.shootBack(); }
  in_in() {
    const good = plan('good', this.lv) * (this.easy ? 1.7 : 1);
    for (const b of this.balls) if (!b.res && this.time > sweet(b) + good) this.resolve(b, 'miss');
    const last = this.balls[this.balls.length - 1];
    if (this.lives <= 0) { this.to('lost'); this.say('lost', { why: 'tower' }); return; }
    if (this.balls.every((b) => b.res) && this.time > last.t1 + (last.res === 'miss' ? 0.55 : 0.16)) {
      if (this.balls.some((b) => b.back)) this.sendBack(); else { this.round++; this.to('aim'); this.fuse = this.fuseTime(); this.say('turn'); }
    }
  }
  win() { if (this.phase !== 'won') { this.to('won'); this.say('won', { shots: this.shots }); } }
}

// What the castles are built with. d: depth from the castle's middle (minus: towards the player), y: the underside, z: to the side
export class Builder {
  constructor(world, duel) { this.world = world; this.duel = duel; }
  // Together is about how much comes down: nothing is heavy there
  piece(o) { return this.world.add(this.duel.crash && (o.stuff === 'heavy' || o.stuff === 'firm') ? { ...o, stuff: 'wood' } : o); }
  // a box of any kind: sx deep, sy high, sz wide
  box(kind, [sx, sy, sz], d, y, z, more = {}) { return this.piece({ kind, size: [sx, sy, sz], x: X0 + d, y: y + sy / 2, z, counts: true, ...more }); }
  rod(kind, r, h, d, y, z, more = {}) { return this.piece({ kind, r, h, x: X0 + d, y: y + h / 2, z, counts: true, ...more }); }
  king(d, y, z, more = {}) {
    const p = this.piece({ kind: 'king', size: [6, 9, 6], x: X0 + d, y: y + 4.5, z, stuff: 'plush', low: 1.2, ...more });
    this.duel.kings.push(p);
    return p;
  }
  tick(f) { this.duel.ticks.push(f); }
}
