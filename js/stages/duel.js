// The stage of every castle: draws what js/rules/duel.js works out, and feeds it the player's thumb. Pull back and let go
// to shoot; tap when the ring closes to bat the king's ball away. With ctx.crash everybody takes turns at one castle.
import * as THREE from '../../vendor/three.bundle.js';
import { clamp, damp, lerp } from '../util.js';
import { ease } from '../play.js';
import { Particles } from '../fx.js';
import { physics, TABLE, upY, RAPIER } from '../rules/world.js';
import { Duel, along, plan, sweet, X0, PAN, DRUM, BIG, FROM } from '../rules/duel.js';
import { kingById } from '../data/kings.js';
import { Kitchen } from './kitchen.js';
import { CAT } from '../castles/index.js';
import { King } from './king.js';
import { CastleView, catapult, has } from './pieces.js';

const FULL = 150;                 // a pull this long throws the furthest, in 1/360 of the screen's short side
const DEAD = 10;                  // shorter than this is no pull at all
const WIDE = 105;                 // this far sideways is all the way to the side
const SHOTS = 3;                  // Together: shots for everybody
const SEAT = { x: -1, z: -9 };    // where the player's tower stands
const REST = 0.52, BACK = 0.16, THROWN = 2.02;     // the spoon's arm
const DOTS = 26, GOLD = 0xffc93c, RED = 0xff6a4a, WHITE = 0xffffff;
const MOOD = { gate: 'morning', wall: 'noon', dominoes: 'evening', piggy: 'morning', windmill: 'noon', shoebox: 'evening', seesaw: 'morning', train: 'winter', jelly: 'noon', draught: 'morning', cat: 'evening', kings: 'winter' };
const NICE = ['Good shot!', 'Crash!', 'Down they go!', 'What a mess!'];
const things = (n) => `${n} block${n === 1 ? '' : 's'} down`;
const V = THREE.Vector3;

export class DuelStage extends Kitchen {
  constructor(ctx, castle) { super(ctx); this.castle = castle; this.pull = 0; this.side = 0; this.stat = { bat: 0, perfect: 0 }; }

  async build() {
    const { kit: K, me, rivals, crash } = this.ctx, M = K.M;
    await physics();
    this.mood = MOOD[this.castle.id] || 'noon';
    this.buildRoom(K, this.mood);
    this.players = crash ? this.ctx.competitors : [me];
    this.foe = kingById(rivals[0]?.look || 'rex');
    if (crash) this.foe = ['rex', 'bruno', 'nelly', 'smoky', 'quack'].map(kingById).find((k) => !this.players.some((c) => c.look === k.id));
    // the player's side: a tower of three toy drums with the king on it, and the spoon
    this.drums = [0, 1, 2].map(() => { const g = new THREE.Group(); K.group.add(g); this.drum(M, g, kingById(me.look).paint); return { g, y: 0, off: null }; });
    this.kings = this.players.map((c) => { const k = new King(M, K.group, kingById(c.look), { hat: c.hat || 'none', tool: crash ? null : 'pan', size: 0.84 }); k.c = c; return k; });
    this.me = this.kings[0];
    const cg = new THREE.Group(); cg.position.set(0, 0, FROM.z); K.group.add(cg); this.spoon = catapult(M, cg); this.arm = REST;
    this.under = [K.contact(-2, FROM.z, 9, 5, 0.35), K.contact(SEAT.x, SEAT.z, 6.5, 6.5, 0.45)];
    // marbles: in the air, in the bowl and waiting beside the spoon
    const ball = (color) => { const g = new THREE.Group(), im = M.place('gear/marble', 0, -1.5, 0, { parent: g, color }); im.frustumCulled = false; K.group.add(g); g.visible = false; g.im = im; return g; };
    this.mine = [0, 1, 2, 3, 4].map(() => ball(kingById(me.look).paint[0])); this.his = [0, 1].map(() => ball(this.foe.paint[0]));
    this.loaded = ball(kingById(me.look).paint[0]);
    this.spare = M.many('gear/marble', Array.from({ length: 8 }, () => ({ x: 0, z: 0, color: 0xffffff })), { parent: K.group }); this.spare.frustumCulled = false;
    // aiming: the dots of this shot and the faint ones of the last
    const dot = new THREE.SphereGeometry(0.62, 12, 8), basic = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false });
    this.dots = new THREE.InstancedMesh(dot, basic(WHITE, 0.95), DOTS); this.trace = new THREE.InstancedMesh(dot, basic(0xffe9c0, 0.42), DOTS);
    for (const d of [this.dots, this.trace]) { d.frustumCulled = false; d.renderOrder = 4; d.castShadow = false; d.count = 0; K.group.add(d); }
    // the ring round the pan
    const flat = (r0, r1, color, opacity) => { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 56), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })); m.renderOrder = 9; m.visible = false; K.group.add(m); return m; };
    this.goal = flat(4.2, 4.65, WHITE, 0.95); this.rings = [flat(0.955, 1.045, GOLD, 1), flat(0.955, 1.045, GOLD, 1)];
    this.flash = flat(0.8, 1, GOLD, 1); this.flashT = 9;
    this.fx = new Particles(K.group, 700);
    if (this.castle.id === 'draught') this.buildWind(K, M);
    if (this.castle.id === 'cat') K.contact(X0 + CAT.d, CAT.z, 17, 23, 0.45);
    this.toys(M);
    this.reset();
  }
  drum(M, g, [a, b]) {
    if (has(M, 'castle/drumtoy')) { M.place('castle/drumtoy', 0, DRUM / 2, 0, { parent: g, color: a }); return; }
    const r = 4.6; M.build([{ geo: new THREE.CylinderGeometry(r - 0.2, r - 0.2, DRUM, 36), pos: [0, DRUM / 2, 0], color: a, rough: 0.4, coat: 0.4 }, ...[0.35, DRUM - 0.35].map((y) => ({ geo: new THREE.CylinderGeometry(r, r, 0.7, 36), pos: [0, y, 0], color: b, rough: 0.45 })), { geo: new THREE.CylinderGeometry(r - 0.4, r - 0.4, 0.06, 36), pos: [0, DRUM, 0], color: 0xfaf3e2, rough: 0.8 }], { parent: g });
  }
  // what else lies about: a bag of marbles beside the spoon, and letter blocks that nobody needed
  toys(M) {
    if (has(M, 'castle/pouch')) M.place('castle/pouch', -12, 0, 27, { ry: 0.5, scale: 1.15, color: kingById(this.players[0].look).paint[1] });
    if (has(M, 'castle/letterblock')) M.many('castle/letterblock', [{ x: 46, z: 37, ry: 0.3, color: 0xd8412f }, { x: 50.6, z: 35.5, ry: -0.2, color: 0x2f6fc4 }, { x: 48.2, y: 4, z: 36.2, ry: 0.6, color: 0xf0b429 }, { x: 168, z: 37, ry: 0.5, color: 0x3f9a4e }, { x: 171, z: 42, ry: 1.1, color: 0xf0b429 }].map((o) => ({ ...o, y: (o.y || 0) + 2 })));
  }
  // a window left open: a strip of paper on a stick shows where the wind goes
  buildWind(K, M) {
    const g = this.vane = new THREE.Group(); g.position.set(X0 + 24, 0, -21); K.group.add(g);
    M.build([{ geo: new THREE.CylinderGeometry(0.35, 0.45, 34, 10), pos: [0, 17, 0], color: 0xe3b983, rough: 0.6 }, { geo: new THREE.CylinderGeometry(3.4, 3.8, 1.2, 24), pos: [0, 0.6, 0], color: 0xd8412f, rough: 0.5 }], { parent: g });
    this.flagG = new THREE.PlaneGeometry(17, 5, 16, 1); this.flagG.translate(8.5, 0, 0); this.flag = new THREE.Mesh(this.flagG, new THREE.MeshStandardMaterial({ color: 0xe8432f, roughness: 0.8, side: THREE.DoubleSide })); this.flag.position.y = 31; this.flag.castShadow = true; g.add(this.flag);
  }

  newCastle(seed) {
    const c = this.ctx;
    this.view3?.dispose(); this.D?.dispose();
    this.D = new Duel({ castle: this.castle, lv: c.lv, easy: c.easy, seed, crash: !!c.crash });
    this.wind = this.D.wind; this.D.news.length = 0;
    this.look();
  }
  look() {
    const others = ['quack', 'spike', 'lilac', 'snowy'].filter((id) => id !== this.foe.id && id !== this.ctx.me.look).map(kingById);
    this.view3 = new CastleView(this.ctx.kit, this.D, [this.foe, ...others]);
    this.foes = this.view3.kings; this.speeds = new Map();
  }

  // ------------------------------------------------------------- start and end
  reset() {
    this.newCastle((this.r() * 1e6) | 0);
    this.drums.forEach((d, k) => { d.off = null; d.v = 0; d.y = k * DRUM; d.g.position.set(SEAT.x, d.y, SEAT.z); d.g.rotation.set(0, k * 0.7, 0); d.g.visible = true; });
    Object.assign(this, { myY: 3 * DRUM, myV: 0, pull: 0, side: 0, pulling: false, arm: REST, throwT: 9, gunT: 9, gunCock: 0, lastT: null, over: null, strays: [], foeJoy: 0, foeSad: 0, joy: 0, focus: null, streak: 0, bestStreak: 0,
      turnN: 0, points: this.players.map(() => 0), who: 0, wasBat: false, toldBat: false, fuseTick: 9, lastKnock: 0, taps: 0, early: null, dropped: 0, kingFell: false, rebuild: false, result: null, sadKing: null, hitOn: null, lastShot: null, tapHint: false, spareKey: null, dull: 0 });
    this.trace.count = 0; this.dots.count = 0;
    for (const b of [...this.mine, ...this.his, this.loaded]) b.visible = false;
    for (const k of this.kings) k.face = null;
    this.seatAll(true);
  }
  start() {
    this.to('play');
    this.hudRows(); this.pips();
    this.beginAim(true);
  }
  get crash() { return this.ctx.crash; }
  get now() { return this.players[this.who]; }
  get where() { return `${this.D?.phase}, shot ${this.D?.shots}`; }      // for the game log

  // everybody who waits sits on the table beside the tower
  seatAll(at = false) {
    let q = 0;
    this.kings.forEach((k, i) => {
      const up = i === this.who; k.seat = up ? { x: SEAT.x, z: SEAT.z, ry: Math.PI / 2 } : { x: -1, z: -22 - q++ * 10, ry: Math.PI / 2 - 0.5 };
      if (at || !k.now) k.now = { ...k.seat };
    });
    this.me = this.kings[this.who];
  }
  tint(b, color) { b.im.setColorAt(0, (this._c ||= new THREE.Color()).set(color)); b.im.instanceColor.needsUpdate = true; }

  hudRows() {
    const { hud, me, rivals } = this.ctx, D = this.D;
    if (this.crash) { hud.ladder(this.players.map((c, i) => ({ c, text: String(this.points[i]), v: this.points[i] })).sort((a, b) => b.v - a.v), this.now.index); hud.num(String(this.points[this.who]), this.now.name); return; }
    const pip = (n, of, cls) => Array.from({ length: of }, (_, k) => `<i class="pip ${cls}${k < n ? ' on' : ''}"></i>`).join(''), up = D.standing();
    hud.ladder([{ c: rivals[0], text: D.kings.length > 1 ? pip(up.length, D.kings.length, 'king') : pip(up.length ? Math.min(3, up[0].stage) : 0, 3, 'king') }, { c: me, text: pip(D.lives, 3, 'drum') }]);
    hud.num(String(D.shots), D.shots === 1 ? 'shot' : 'shots');
  }
  pips() {
    const { hud } = this.ctx;
    if (this.crash) { const n = Math.floor(this.turnN / this.players.length); hud.tries(Array.from({ length: SHOTS }, (_, k) => ({ s: k < n ? 'done' : k === n ? 'now' : '' }))); return; }
    hud.tries(Array.from({ length: Math.max(this.D.bag, 0) }, (_, k) => ({ s: this.D.ammo === BIG && k < this.D.bigs ? 'big' : 'ball' })));
  }

  beginAim(first = false) {
    this.pulling = false; this.pull = 0; this.side = 0; this.fuseTick = 6; this.focus = null; this.early = null;
    const { hud } = this.ctx;
    if (this.crash) { if (this.players.length > 1 || first) hud.say(this.now.name, 'white', { big: true, dur: 1.1 }); hud.hint(first ? 'pull' : '', first ? 'Pull back and let go' : ''); return; }
    if (this.D.shots === 0) hud.hint('pull', 'Pull back anywhere, then let go');
    else if (this.wasBat && !this.toldBat && this.ctx.lv < 1.5) { this.toldBat = true; hud.hint('pull', 'He bats away what flies at him: hit <em>below</em> him'); } else hud.hint('');
  }

  // ------------------------------------------------------------- the player's thumb
  update(dt) {
    this.t += dt;
    const D = this.D;
    if (this.phase === 'attract' || this.phase === 'podium') { D.step(dt); D.news.length = 0; return; }
    if (this.phase === 'play' || this.phase === 'end') {
      const evs = this.ctx.presses();
      this.D0 = this.ctx.time() - D.time;      // the rules' clock against the game's
      if (this.phase === 'play') {
        if (D.phase === 'aim') this.aiming(evs, dt);
        else if (D.phase === 'in') for (const e of evs) if (e.k === 'down') { this.taps++; D.tap(e.t - this.D0); }
      }
      D.step(dt);
      this.listen();
      for (const n of D.news) this[`on_${n.k}`]?.(n);
      D.news.length = 0;
      if (this.phase === 'play') this.teach();
    } else if (this.phase === 'done') { D.step(dt); D.news.length = 0; }
    if (this.crash && this.over != null) { this.over -= dt; if (this.over <= 0) { this.over = null; this.nextShot(); } } else if (this.phase === 'end' && this.t > this.endAfter) this.finish();
  }
  aiming(evs, dt) {
    const { stick, hud, sound, buzz } = this.ctx, D = this.D;
    if (this.crash && this.over != null) return;
    for (const e of evs) {
      if (e.k === 'down') { this.pulling = true; this.key = !!e.key; this.keyT = 0; this.full = clamp((stick.room ?? 400) - 14, 80, FULL); }
      if (e.k === 'up' && this.pulling && !e.more) {
        this.pulling = false;
        // where the finger was when it let go, whatever has been drawn since
        if (!this.key) this.read(e.dx, e.dy);
        if (this.key ? this.keyT > 0.12 : this.pull > 0) { D.release(this.pull, this.side); hud.hint(''); hud.gauge(null); this.dots.count = 0; return; }
        if (!this.key) hud.hint('pull', 'Pull back further, then let go');
      }
    }
    if (this.pulling) {
      const before = this.pull;
      if (this.key) { this.keyT += dt; this.pull = 0.5 - 0.5 * Math.cos((this.keyT / 1.5) * Math.PI); this.side = clamp(stick.kx * 0.9, -1, 1); } else this.read(stick.dx, stick.dy);
      if (Math.floor(before * 8) !== Math.floor(this.pull * 8)) { buzz('tick'); this.fxs('creak', { v: 0.2 + this.pull * 0.35, rate: 0.9 + this.pull * 0.3 }); }
    }
    if (!this.crash && D.shots > 0 && D.fuse < 4.05) {
      hud.gauge(D.fuse / 4, { tone: D.fuse < 2 ? 'red' : 'gold' });
      const n = Math.ceil(D.fuse * (D.fuse < 2 ? 2 : 1)); if (n !== this.fuseTick) { this.fuseTick = n; sound.blipAt(D.fuse < 2 ? 1500 : 1100, 0.05); }
    } else hud.gauge(null);
    // the first shot of all may take as long as it takes
    if (D.shots === 0) D.fuse = Math.max(D.fuse, 5);
  }
  read(dx, dy) { this.pull = clamp((dy - DEAD) / (this.full - DEAD), 0, 1); this.side = clamp(-dx / WIDE, -1, 1); }
  // the king's first ball comes in slow motion, until one has been batted
  teach() {
    const D = this.D, { hud } = this.ctx;
    if (D.phase !== 'in') { if (this.tapHint) { this.tapHint = false; hud.hint(''); } return; }
    const learn = this.ctx.lv < 0.5 && this.stat.bat < 2, b = D.balls.find((o) => !o.res);
    if ((learn || D.round === 0) && !this.tapHint) { this.tapHint = true; hud.hint('tap', 'Tap when the ring closes'); }
    if (learn && b && D.time > b.t0 + b.T * 0.35 && !this.taps) this.ctx.slow(this.stat.bat ? 0.75 : 0.55, 0.06);
  }

  // ------------------------------------------------------------- what happens
  fxs(name, opt = {}, other = null) { if (!this.ctx.sound.play(name, opt) && other) other(); }
  panOf(z) { return clamp(z / 50, -0.8, 0.8); }
  // everything that knocks against something: whatever loses speed all of a sudden makes a noise
  listen() {
    const D = this.D;
    this.nth = (this.nth || 0) + 1;
    if (this.nth & 1 || D.phase === 'aim') return;
    let loud = 0, who = null; const v = this._lv ||= { x: 0, y: 0, z: 0 };
    for (const p of D.world.pieces) {
      if (p.move !== 'free' || p.still || p.gone || p.fell) continue;
      p.body.linvel(v); const s = Math.hypot(v.x, v.y, v.z), was = this.speeds.get(p) || 0; this.speeds.set(p, s);
      const k = (was - s) * Math.min(2, Math.cbrt(p.size ? (p.size[0] * p.size[1] * p.size[2]) / 200 : 1)); if (k > loud) { loud = k; who = p; }
    }
    if (loud < 22 || D.time - this.lastKnock < 0.045) return;
    this.lastKnock = D.time;
    const big = who.size && who.size[0] * who.size[1] * who.size[2] > 150;
    const name = { domino: 'domino', ginger: 'biscuit', icing: 'biscuit', sugar: 'sugar', book: 'book', matchbox: 'cardbox', king: 'plush', shot: 'glass', bigshot: 'glass' }[who.kind] || (big ? 'woodbig' : 'wood');
    const at = clamp(loud / 130, 0.12, 1), pan = this.panOf(who.p1.z); this.fxs(name, { v: at, pan, rate: 0.94 + Math.random() * 0.12 }, () => this.ctx.sound.clack(pan, 'domino', at));
  }
  on_launch(n) {
    const { sound, buzz } = this.ctx;
    this.throwT = 0; this.trace.count = 0; buzz('tap');
    this.fxs('spoon', {}, () => sound.boing(0.6)); sound.whoosh(0.3 + n.pull * 0.4);
    this.lastShot = { ...this.D.last }; this.pullWas = n.pull; this.loaded.visible = false; this.hitOn = null; this.pips(); this.hudRows();
  }
  on_hit(n) {
    const o = n.on, kind = o?.kind || 'table', back = n.who === 'back', big = this.D.shot?.kind === 'bigshot', { sound, hud } = this.ctx;
    this.hitOn = kind; this.focusAt(n);
    if (o && kind !== 'king') { this.shake(big ? 1.1 : 0.5); this.punch(big ? 0.08 : 0.04); this.ctx.buzz(big ? 'thump' : 'tap'); }
    const name = { sails: 'wood', millpost: 'wood', shoebox: 'cardbox', jelly: '', bell: '', piggy: '', book: 'book', domino: 'domino', ginger: 'biscuit', icing: 'biscuit', sugar: 'sugar', matchbox: 'cardbox', table: 'wood', paw: 'plush', king: 'plush' }[kind] ?? (big ? 'crashbig' : 'crash');
    if (name) this.fxs(name, { v: kind === 'table' ? 0.5 : 0.9, pan: this.panOf(n.z) }, () => sound.land('tumble', 0.8));
    const tint = o?.color ?? { ginger: 0xb9773f, icing: 0xffffff, sugar: 0xffffff, book: 0xf3ead8 }[kind] ?? 0xe3b983;
    this.fx.emit(n.x, n.y, n.z, { n: kind === 'table' ? 5 : 14, vx: -14, spread: 46, up: 34, color: tint, size: 1.1, life: 0.7, grav: 90, alpha: 0.95 });
    this.fx.emit(n.x, n.y, n.z, { n: 6, spread: 14, up: 8, color: 0xfff4dc, size: 5, life: 0.5, grav: -4, alpha: 0.35, grow: 2 });
    const word = { sails: 'The sails!', shoebox: 'The box!', millpost: 'The mill!' }[kind];
    if (word) hud.say(word, 'white', { dur: 0.7 }); else if (back && o && kind !== 'king') hud.say('Take that!', 'gold', { dur: 0.7 });
  }
  on_over() { this.hitOn = 'over'; this.ctx.hud.say(this.pullWas > 0.7 ? 'Too far!' : 'Missed!', 'red', { dur: 0.8 }); this.ctx.sound.miss(); this.foeJoy = 1; }
  on_boing(n) { this.fxs('jelly', { pan: this.panOf(n.on.p1.z) }, () => this.ctx.sound.boing()); this.ctx.hud.say('Boing!', 'white', { dur: 0.7 }); this.hitOn = 'jelly'; }
  on_kingbat(n) {
    n.king.view?.swing(); this.wasBat = true; this.hitOn = 'kingbat'; this.foeJoy = 1;
    this.fxs('lid', {}, () => this.ctx.sound.block(true)); this.flashAt(n.x, n.y, n.z, RED); this.fx.emit(n.x, n.y, n.z, { n: 10, spread: 50, up: 26, color: 0xffe9a0, size: 0.9, life: 0.4, grav: 40 });
    this.ctx.hud.say('Batted away!', 'red', { dur: 0.9 }); this.ctx.buzz('bad'); this.focusAt(n);
  }
  on_smash(n) {
    this.fxs('smash', { pan: this.panOf(n.z) }, () => this.ctx.sound.land('tumble')); this.fxs('coins', { when: 0.12 });
    this.fx.emit(n.x, n.y, n.z, { n: 34, spread: 70, up: 60, color: 0xf0a0b0, size: 1.6, life: 0.9, grav: 120 }); this.fx.emit(n.x, n.y, n.z, { n: 22, spread: 50, up: 80, color: GOLD, size: 1.3, life: 1.1, grav: 120 });
    this.ctx.hud.say('Big marbles!', 'gold', { dur: 1.2, sub: 'from now on' }); this.shake(0.8); this.ctx.buzz('good'); this.pips();
    const M = this.ctx.kit.M; if (!has(M, 'castle/shard1')) return;
    for (let k = 0; k < 6; k++) this.strays.push({ g: M.place(`castle/shard${(k % 3) + 1}`, n.x, n.y, n.z, { parent: this.view3.g }), x: n.x, y: n.y, z: n.z, vx: (this.r() - 0.4) * 70, vy: 30 + this.r() * 50, vz: (this.r() - 0.5) * 80, w: 6, floor: 0.6 });
  }
  on_ring() { this.fxs('bellring', {}, () => this.ctx.sound.bell()); this.ctx.hud.say('Wake up!', 'gold', { dur: 0.8 }); this.fxs('meow', { when: 0.26 }); this.fxs('swipe', { when: 0.75 }); this.focus = { x: X0, y: 14, z: -6, d: 1.15 }; }
  on_caught() { this.fxs('purr', {}); this.ctx.hud.say('She has got him!', 'gold', { dur: 1 }); }
  on_hop(n) { this.ctx.sound.boing(0.8); if (n.v > 80) this.ctx.hud.say('Up he goes!', 'gold', { dur: 0.9 }); }
  on_shaken() { this.fxs('train', { v: 0.8 }); this.ctx.hud.say('Off my engine!', 'gold', { dur: 0.8 }); }
  on_getup(n) { this.fxs('squeak', { v: 0.6 }); this.fx.emit(n.king.p1.x, n.king.p1.y, n.king.p1.z, { n: 8, spread: 20, up: 12, color: 0xf3ead8, size: 3, life: 0.4, alpha: 0.4 }); }
  on_lower(n) { this.foeSad = 1; this.dropped = n.stage; this.hudRows(); }
  on_down(n) {
    const p = n.king.p1, { hud, sound } = this.ctx; this.hudRows(); this.focus = { x: p.x, y: Math.max(5, p.y), z: p.z, d: 0.66 };
    this.fxs('squeak', { v: 0.9 }, () => sound.puff()); this.shake(0.9); this.ctx.buzz('good'); this.sadKing = n.king;
    this.fx.emit(p.x, 2, p.z, { n: 16, spread: 44, up: 12, color: 0xf3ead8, size: 5, life: 0.7, alpha: 0.4, grav: 0, grow: 2 });
    if (n.left) { hud.say('One king down!', 'gold', { dur: 1.1, sub: n.left > 1 ? `${n.left} to go` : 'one to go' }); sound.climb(1); } else this.ctx.slow(0.32, 0.75);
  }
  on_result(n) {
    const L = this.lastShot, { hud, sound } = this.ctx, side = Math.round((L?.side ?? 0) * 100);
    if (this.hitOn) this.jot(`${n.who === 'back' ? 'return' : `shot ${this.D.shots} pull ${Math.round((L?.pull ?? 0) * 100)} side ${side}${this.D.wind ? ` wind ${Math.round(this.D.wind)}` : ''}`}: ${this.hitOn}, ${n.felled} down${this.crash ? '' : `, king at ${n.stage}${this.D.kings.length > 1 ? `, ${n.left} left` : ''}`}`);
    if (L && n.who !== 'back') this.lastT = L;
    this.hitOn = null;
    if (this.crash) { this.score(n.felled); return; }
    if (this.dropped) { hud.say('Lower and lower!', 'gold', { dur: 0.9, sub: n.felled ? things(n.felled) : '' }); sound.climb(3 - this.dropped); this.dropped = 0; }
    else if (n.felled >= 4) { hud.say(NICE[(this.r() * NICE.length) | 0], 'green', { dur: 0.8, sub: things(n.felled) }); sound.hit(1, 2); } else if (n.felled) hud.say(things(n.felled), 'white', { dur: 0.7 });
    // two shots in a row that did next to nothing: say what would
    if (n.who !== 'back') {
      this.dull = n.felled > 2 || n.stage < 3 && this.D.kings.length < 2 ? 0 : (this.dull || 0) + 1;
      const tip = this.dull >= 2 && this.D.bag > 0 && (this.castle.tip ? this.castle.tip(this.D, L) : L && L.pull < 0.46 ? 'Aim higher, just below his feet' : '');
      if (tip) { hud.say(tip, 'white', { dur: 1.6 }); this.jot('tip'); this.dull = 0; }
    }
    this.hudRows();
  }
  on_turn() { if (!this.crash) this.beginAim(); }
  on_late() { this.pulling = false; this.dots.count = 0; this.ctx.hud.gauge(null); this.ctx.hud.say('Too slow!', 'red', { dur: 0.8 }); this.ctx.sound.miss(); this.jot(`shot ${this.D.shots}: out of time`); this.pips(); this.hudRows(); }
  on_warn() { this.gunCock = 1; this.taps = 0; this.early = null; this.focus = null; this.fxs('creak', { v: 0.6, pan: this.panOf(this.D.side * 24) }); }
  on_shootback(n) { this.gunT = 0; this.gunCock = 0; this.foeJoy = 0; this.fxs('spoon', { v: 0.8, pan: this.panOf(this.D.side * 24) }, () => this.ctx.sound.boing(0.5)); this.ctx.sound.whoosh(0.35); if (n.balls.length > 1) this.ctx.hud.say('Two of them!', 'white', { dur: 0.8 }); }
  on_swing() { this.me.swing(); this.ctx.sound.whoosh(0.15); }
  on_early(n) { this.early = n.off; this.ctx.hud.say('Too early!', 'red', { dur: 0.6 }); }
  on_bat(n) {
    const w = n.q > 1 ? (this.streak > 1 ? 'Perfect again!' : 'Perfect!')  : n.off < 0 ? 'A bit early' : 'A bit late', y = this.D.panY;
    this.stat.bat++; if (n.q > 1) this.stat.perfect++;
    this.hit(n.q, w, { dur: 0.7, punch: 0.06 }); this.fxs(n.q > 1 ? 'gong' : 'clang', {}, () => this.ctx.sound.block(n.q > 1));
    this.jot(`bat ${n.off >= 0 ? '+' : ''}${Math.round(n.off * 1000)} ms`); this.early = null;
    this.flashAt(PAN.x, y, PAN.z, n.q > 1 ? GOLD : 0x9be8ff); this.fx.emit(PAN.x, y, PAN.z, { n: n.q > 1 ? 26 : 10, spread: 60, up: 30, color: n.q > 1 ? GOLD : WHITE, size: 1, life: 0.5, grav: 50 });
    if (n.q < 2) this.strays.push({ ball: this.D.balls.indexOf(n.ball), x: PAN.x, y, z: PAN.z, vx: 40 + this.r() * 50, vy: 62 + this.r() * 24, vz: -(40 + this.r() * 40), w: 9, floor: 1.6 }); else this.ctx.slow(0.4, 0.16);
  }
  on_drum(n) {
    const tapped = this.early != null;
    this.miss(tapped ? null : 'Too late!', { shake: 1.2, dur: 0.7 });
    this.jot(tapped ? `missed, tapped ${Math.round(-this.early * 1000)} ms early` : 'missed, no tap'); this.early = null;
    this.fxs('drum', {}, () => this.ctx.sound.land('tumble'));
    // the lowest drum goes flying, and everything above comes down
    const d = this.drums.find((o) => !o.off); if (d) d.off = { vx: -34 - this.r() * 14, vy: 20, vz: -58, wx: -7, wz: 4 };
    this.strays.push({ ball: this.D.balls.indexOf(n.ball), x: PAN.x, y: 5, z: PAN.z, vx: -20, vy: 34, vz: -30, w: 9, floor: 1.6 });
    this.fx.emit(SEAT.x + 3, 3, SEAT.z, { n: 18, spread: 60, up: 30, color: kingById(this.ctx.me.look).paint[0], size: 1.2, life: 0.6, grav: 90 });
    this.foeJoy = 1; this.hudRows();
  }
  on_back() { this.ctx.hud.say('Right back at him!', 'gold', { dur: 0.9 }); this.lastShot = null; this.hitOn = null; this.ctx.sound.whoosh(0.8); }
  on_nogun() { this.ctx.hud.say('No catapult, no shot!', 'green', { dur: 1.1 }); this.ctx.sound.hit(1, 3); this.jot('his catapult was down'); }
  on_wind(n) { this.wind = n.wind; this.ctx.sound.setLoop?.('wind', this.phase === 'attract' ? 0 : 0.35 + Math.abs(n.wind) / 160); }

  on_won() {
    if (this.crash) { this.over = 1.5; this.kingFell = true; this.joy = 1; return; }
    const { hud, sound } = this.ctx, n = this.D.shots;
    this.to('end'); this.endAfter = 2.5; this.joy = 1; hud.hint(''); hud.gauge(null);
    this.result = { won: true };
    hud.say(n === 1 ? 'In one shot!' : 'The king is down!', 'gold', { big: true, dur: 1.5, sub: n === 1 ? '' : `${n} shots` });
    sound.climb(0); this.fxs('popper', { when: 0.2 });
    if (this.hitOn) { const L = this.lastShot; this.jot(`${L ? `shot ${n} pull ${Math.round(L.pull * 100)} side ${Math.round(L.side * 100)}` : 'return'}: ${this.hitOn}, king down`); }
    this.jot(`won with ${this.D.lives} drums and ${this.D.bag} marbles left`);
  }
  on_lost(n) {
    const { hud } = this.ctx;
    this.to('end'); this.endAfter = n.why === 'tower' ? 2.1 : 1.8; this.result = { won: false, why: n.why }; this.foeJoy = 2; hud.hint(''); hud.gauge(null);
    hud.say(n.why === 'tower' ? 'Your tower is down!' : 'No marbles left!', 'red', { big: true, dur: 1.5 });
    this.fxs(n.why === 'tower' ? 'plush' : 'roll', {}); this.jot(`lost: ${n.why === 'tower' ? 'own tower down' : 'no marbles left'}`);
  }
  finish() {
    if (this.phase === 'done') return;
    this.to('done');
    const D = this.D, up = D.standing();
    this.ctx.finish({ won: this.result.won, shots: D.shots, lives: D.lives, why: this.result.why || null, stage: up.length ? Math.min(...up.map((k) => k.stage)) : 0, kings: up.length, of: D.kings.length, perfects: D.perfects });
  }

  // ------------------------------------------------------------- Together
  score(felled) {
    const extra = this.kingFell ? 10 : 0, n = felled + extra, { hud, sound } = this.ctx; this.kingFell = false;
    this.points[this.who] += n;
    this.jot(`${this.now.name} ${n}`);
    hud.say(n ? `+${n}` : 'Nothing', n ? (extra ? 'gold' : 'green') : 'red', { big: true, dur: 1.1, sub: extra ? `${felled} blocks and the king!` : n ? things(felled) : '' });
    if (n) { sound.hit(extra ? 2 : 1, Math.min(6, 1 + (n >> 1))); hud.bump(); } else sound.miss();
    this.joy = n > 3 ? 1 : 0; this.hudRows();
    this.over = extra ? 1.3 : 1.1;
    if (extra) this.rebuild = true;
  }
  nextShot() {
    const D = this.D;
    if (this.kingFell) { this.score(Math.max(0, D.count() - (D.before || 0))); return; }
    this.turnN++;
    if (this.turnN >= SHOTS * this.players.length) {
      this.to('done');
      this.ctx.finish({ crash: true, rows: this.players.map((c, i) => ({ c, value: this.points[i], text: `${this.points[i]} points` })) });
      return;
    }
    this.joy = 0; this.who = this.turnN % this.players.length; D.easy = !!this.now.easy;
    // a castle that lies in ruins, or has lost its king, is built up again
    if (this.rebuild || D.count() > D.stack.length * 0.72) { this.rebuild = false; this.view3.dispose(); D.setUp(); this.look(); this.fxs('wood', { v: 0.6 }); }
    this.seatAll(); this.trace.count = 0; this.lastT = null;
    D.next(true); D.news.length = 0; this.hudRows(); this.pips(); this.beginAim();
  }

  // ------------------------------------------------------------- pictures
  focusAt(n) { this.focus = { x: lerp(n.x, X0, 0.5), y: lerp(n.y, 18, 0.5), z: n.z * 0.4, d: 1 }; }
  flashAt(x, y, z, c) { this.flash.position.set(x, y, z); this.flash.material.color.set(c); this.flashT = 0; }
  dotsOf(im, s, share, size = 1) {
    const m = this._m ||= new THREE.Matrix4(), p = this._p ||= new V(), T = s.T * share, N = Math.min(DOTS, Math.max(3, Math.round(DOTS * Math.min(1, share)))); let k = 0;
    for (let i = 0; i < N; i++) {
      along(s, ((i + 0.6) / N) * T, p);
      if (p.y < 0.4) break;
      const far = (0.85 + (p.x / X0) * 1.15) * size; m.makeScale(far, far, far).setPosition(p); im.setMatrixAt(k++, m);
    }
    im.count = k; im.instanceMatrix.needsUpdate = true;
  }
  // what would this shot run into?
  ahead(s) {
    const w = this.D.world, a = {}, b = {}; along(s, 0.05, a);
    for (let i = 1; i <= 22; i++) {
      along(s, 0.05 + (i / 22) * s.T * 1.3, b);
      const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L = Math.hypot(dx, dy, dz), hit = w.w.castRay(new RAPIER.Ray(a, { x: dx / L, y: dy / L, z: dz / L }), L, true);
      if (hit) return w.byCol.get(hit.collider.handle) || null;
      Object.assign(a, b);
    }
    return null;
  }

  frame(dt, real) {
    if (!this.D) return;
    const { R } = this.ctx, alpha = this.alpha ?? 1, T = this.T = (this.T || 0) + dt;
    this.fairy?.update(T);
    this.view3.update(alpha, dt);
    this.drawMine(dt, real); this.drawFoe(dt); this.drawBalls(dt); this.drawAim(); this.drawRing(real);
    if (this.flag) this.drawFlag(T);
    this.hums();
    this.fx.update(dt);
    this.camera(real);
    this.fx.setScale(R.renderer.domElement.height / (2 * Math.tan((R.camera.fov * Math.PI) / 360)));
  }
  // what keeps humming by itself: the train on its rails, the sails in the air
  hums() {
    const D = this.D, on = this.phase === 'play' || this.phase === 'end', { sound } = this.ctx;
    if (D.car) sound.setLoop?.('rattle', on ? 0.15 + Math.min(1, Math.abs(D.car.v) / 26) * 0.6 : 0);
    if (D.sails) sound.setLoop?.('sails', on ? 0.55 : 0);
  }
  drawFlag(T) {
    const w = this.wind || 0, k = Math.min(1, Math.abs(w) / 110), p = this.flagG.attributes.position, droop = 1 - k;
    this.vane.rotation.y = damp(this.vane.rotation.y, w > 0 ? -Math.PI / 2 : Math.PI / 2, 4, 1 / 60);
    for (let i = 0; i < p.count; i++) { const u = (i % 17) / 16; p.setZ(i, Math.sin(u * 7 - T * (5 + k * 9)) * 1.6 * u); p.setY(i, (i < 17 ? 2.5 : -2.5) - droop * droop * u * u * 13 + Math.sin(u * 5 - T * 7) * 0.5 * u); }
    p.needsUpdate = true; this.flagG.computeVertexNormals();
  }
  drawMine(dt, real) {
    const D = this.D;
    // the drums: one that was hit flies off, the others drop
    let y = 0;
    for (const d of this.drums) {
      if (d.off) {
        const o = d.off, p = d.g.position; if (!d.g.visible) continue;
        o.vy -= 260 * dt; p.x += o.vx * dt; p.y += o.vy * dt; p.z += o.vz * dt; d.g.rotation.x += o.wx * dt; d.g.rotation.z += o.wz * dt;
        if (p.y < 2 && Math.abs(p.z) < TABLE.z && p.x > TABLE.x0) { p.y = 2; o.vy = Math.abs(o.vy) * 0.35; o.vx *= 0.7; o.vz *= 0.7; o.wx *= 0.6; o.wz *= 0.6; }
        if (p.y < -90) d.g.visible = false;
        continue;
      }
      if (d.y > y) { d.v = (d.v || 0) + 260 * dt; d.y = Math.max(y, d.y - d.v * dt); if (d.y === y) { if (d.v > 30) this.fxs('wood', { v: 0.4 }); d.v = 0; } }
      d.g.position.set(SEAT.x, d.y, SEAT.z); y += DRUM;
    }
    const top = this.drums.reduce((a, d) => (d.off ? a : Math.max(a, d.y + DRUM)), 0);
    if (this.myY > top) { this.myV += 260 * dt; this.myY = Math.max(top, this.myY - this.myV * dt); if (this.myY === top) { if (this.myV > 20) this.fxs('plush', { v: 0.6 }); this.myV = 0; } } else this.myY = top;
    const lost = this.result && !this.result.won, ready = this.phase === 'play' && D.phase === 'in' ? 1 : D.phase === 'warn' ? 0.6 : 0, attract = this.phase === 'attract', turned = this.phase === 'end' || this.phase === 'done';
    this.kings.forEach((k, i) => {
      const up = i === this.who, s = k.seat, n = k.now; for (const a of ['x', 'z', 'ry']) n[a] = damp(n[a], s[a], 9, real);
      const hop = Math.hypot(n.x - s.x, n.z - s.z), face = attract ? -Math.PI / 2 + 0.2 : up && turned && !this.crash ? Math.PI / 2 + 0.35 : n.ry;
      k.root.position.set(n.x, (up ? this.myY : 0) + Math.min(8, hop * 0.6), n.z);
      k.face = k.face == null ? face : damp(k.face, face, 5, real); k.root.rotation.y = k.face;
      k.update(dt, { joy: up ? this.joy : 0, sad: up && lost ? 1 : 0, ready: up ? ready : 0 });
    });
    // the spoon: pulled back with the thumb, thrown, and slowly back again
    this.throwT += dt;
    const g = this.throwT, want = g < 0.5 ? THROWN : D.phase === 'aim' ? lerp(REST, BACK, this.pulling ? 0.25 + this.pull * 0.75 : 0) : THROWN - ease((g - 0.5) / 0.6) * (THROWN - REST);
    this.arm = damp(this.arm, want, g < 0.5 ? 45 : 12, dt); this.spoon.set(this.arm);
    this.spoon.g.rotation.y = damp(this.spoon.g.rotation.y, D.phase === 'aim' ? -Math.atan2(this.side * 40, X0) : 0, 14, real);
    const load = this.loaded; load.visible = this.phase !== 'podium' && ((D.phase === 'aim' && g > 0.75) || attract);
    if (load.visible) { this.spoon.g.updateWorldMatrix(true, true); this.spoon.at(load.position); load.scale.setScalar((D.ammo.r / 1.5) * 0.92); load.position.y += D.ammo.r * 0.35; const c = D.ammo === BIG ? GOLD : kingById(this.now.look).paint[0]; if (load.col !== c) { load.col = c; this.tint(load, c); } }
    // the marbles that are left
    const n = this.crash ? 0 : Math.max(0, D.bag - 1), key = `${n}${this.now.look}`;
    if (key !== this.spareKey) {
      const m = this._m2 ||= new THREE.Matrix4(), c = (this._c ||= new THREE.Color()).set(kingById(this.now.look).paint[0]); this.spareKey = key;
      for (let i = 0; i < 8; i++) { const s = i < n ? 1.25 : 0; m.makeScale(s, s, s).setPosition(-9 + (i % 4) * 4.1, 0, 14.5 + Math.floor(i / 4) * 4.1 + (i % 2) * 0.5); this.spare.setMatrixAt(i, m); this.spare.setColorAt(i, c); }
      this.spare.instanceMatrix.needsUpdate = true; this.spare.instanceColor.needsUpdate = true;
    }
  }
  drawFoe(dt) {
    const D = this.D; this.gunT += dt; if (this.phase === 'play') this.foeJoy = Math.max(0, this.foeJoy - dt * 0.9); this.foeSad = Math.max(0, this.foeSad - dt * 0.8);
    for (const k of this.foes) { const p = k.piece, low = upY(p.q1) < 0.75; k.update(dt, { joy: p.out || low ? 0 : clamp(this.foeJoy, 0, 1), sad: p.out ? 1 : this.foeSad, ready: D.phase === 'fly' && !p.out && !p.noPan ? 1 : 0 }); }
    const s = this.view3.gunSpoon; if (s) { const g = this.gunT; s.a = damp(s.a ?? REST, g < 0.35 ? THROWN : this.gunCock ? BACK : REST, g < 0.35 ? 40 : 9, dt); s.set(s.a); }
  }
  drawBalls(dt) {
    const D = this.D, live = [...D.old, D.shot].filter((p) => p && !p.gone);
    this.mine.forEach((b, i) => {
      const p = live[i]; b.visible = !!p && !p.fell; if (!b.visible) return;
      this.view3.pose(p, this.alpha ?? 1); b.position.copy(this.view3.p); b.quaternion.copy(this.view3.q); b.scale.setScalar(p.r / 1.5);
      if (b.of !== p) { b.of = p; this.tint(b, p.kind === 'bigshot' ? GOLD : p.who === 'back' ? this.foe.paint[0] : kingById(this.now.look).paint[0]); }
      if (p.free && dt) this.fx.emit(b.position.x, b.position.y, b.position.z, { spread: 2, up: 1, color: p.who === 'back' ? GOLD : 0xfff4dc, size: p.r * 1.1, life: 0.28, alpha: 0.4, grav: 0, grow: 0.4 });
    });
    const q = this._bp ||= {};
    this.his.forEach((b, i) => {
      const o = D.balls[i], st = this.strays.find((s) => s.ball === i);
      b.visible = false; b.scale.setScalar(2.2 / 1.5);
      if (o && !o.res && D.phase === 'in' && D.time >= o.t0) {
        D.ballAt(o, D.time, q); b.visible = true; b.position.set(q.x, q.y, q.z); b.rotation.z += dt * 9;
        if (dt) this.fx.emit(q.x, q.y, q.z, { spread: 1.5, up: 1, color: 0xffd0b0, size: 2.2, life: 0.25, alpha: 0.4, grav: 0, grow: 0.4 });
      } else if (st) { b.visible = true; b.position.set(st.x, st.y, st.z); }
    });
    for (const s of this.strays) {
      s.vy -= 260 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      if (s.y < s.floor && Math.abs(s.z) < TABLE.z && s.x > TABLE.x0 && s.vy < 0) { s.y = s.floor; s.vy *= -0.45; s.vx *= 0.75; s.vz *= 0.75; s.w *= 0.7; }
      if (s.g) { s.g.position.set(s.x, s.y, s.z); s.g.rotation.x += s.w * dt; s.g.rotation.z += s.w * 0.7 * dt; }
    }
    this.strays = this.strays.filter((s) => s.y > -80);
  }
  drawAim() {
    const D = this.D, on = this.phase === 'play' && D.phase === 'aim' && this.over == null;
    if (on && this.pulling && (this.pull > 0 || this.key)) {
      const s = D.aimAt(this.pull, this.side), share = Math.min(1.15, (this.crash ? 0.8 : plan('preview', this.ctx.lv)) * (this.castle.dots || 1) * (this.ctx.easy || this.now.easy ? 1.6 : 1));
      this.dotsOf(this.dots, s, share);
      let c = WHITE;
      if (share > 0.65) { const p = this.ahead(s); if (p) c = p.kind === 'king' && !p.noPan ? RED : p.counts || ['piggy', 'bell', 'plank', 'king', 'catapult'].includes(p.kind) ? GOLD : WHITE; }
      this.dots.material.color.set(c);
    } else this.dots.count = 0;
    // where the last one went
    if (on && this.lastT && !this.trace.count) this.dotsOf(this.trace, this.lastT, 1, 0.62);
    if (!on) this.trace.count = 0;
  }
  drawRing(real) {
    const D = this.D, cam = this.ctx.R.camera, on = this.phase === 'play' && (D.phase === 'in' || D.phase === 'warn'), y = D.panY;
    this.goal.visible = on; if (on) { this.goal.position.set(PAN.x, y, PAN.z); this.goal.quaternion.copy(cam.quaternion); this.goal.material.opacity = D.phase === 'warn' ? 0.45 : 0.95; this.goal.material.color.set(WHITE); }
    this.rings.forEach((r, i) => {
      const b = D.balls[i], live = on && D.phase === 'in' && b && !b.res && D.time >= b.t0; r.visible = !!live; if (!live) return;
      const left = b.at - D.time, u = clamp(left / b.T, 0, 1), near = Math.abs(D.time - sweet(b)) < plan('perfect', this.ctx.lv) * (this.ctx.easy ? 1.7 : 1);
      r.position.set(PAN.x, y, PAN.z); r.quaternion.copy(cam.quaternion); r.scale.setScalar(Math.max(1, 4.425 * (left >= 0 ? 1 + 3.1 * u : 1 + left * 1.6))); r.material.color.set(near ? 0x7be495 : left < 0 ? RED : GOLD); r.material.opacity = clamp((1 - u) * 4, 0.15, 1);
      if (near) this.goal.material.color.set(0x7be495);
    });
    this.flashT += real; const f = this.flashT / 0.35; this.flash.visible = f < 1; if (f < 1) { this.flash.quaternion.copy(cam.quaternion); this.flash.scale.setScalar(4 + ease(f) * 12); this.flash.material.opacity = 1 - f; }
  }

  // ------------------------------------------------------------- camera
  camera(real) {
    const D = this.D, a = this.ctx.R.camera.aspect, tall = clamp((1.2 - a) / 0.75, 0, 1), W = -Math.PI / 2;
    // the soft focus: while aiming, everything from the spoon up to the king is sharp
    const wide = this.phase === 'play' && ['aim', 'warn', 'in'].includes(D.phase), F = this.soft ||= [0.5, 0.3], to = wide ? [lerp(0.62, 0.55, tall), 0.4] : this.phase === 'attract' ? [0.56, 0.3] : [0.52, 0.3];
    F[0] = damp(F[0], to[0], 5, real); F[1] = damp(F[1], to[1], 5, real); this.ctx.R.setFocus(F[0], F[1], 1);
    if (this.phase === 'attract') { const s = Math.sin((this.T || 0) * 0.25); this.view({ x: SEAT.x + 4, y: lerp(15, 17.6, tall), z: SEAT.z + lerp(9, 3.6, tall), yaw: W + lerp(0.1, 0.012, tall) + s * lerp(0.09, 0.035, tall), pitch: 0.12 + s * 0.015, d: lerp(46, 63, tall), fov: 34 }, 3, real); return; }
    if (this.phase === 'podium') { const card = document.body.dataset.screen === 'result'; this.view({ x: 34, y: card ? lerp(12, 4, tall) : lerp(16, 10, tall), z: card ? lerp(16, 0, tall) : 0, yaw: W + 0.12, pitch: 0.16, d: lerp(76, 122, tall), fov: 34 }, 3, real); return; }
    if ((this.phase === 'end' || this.phase === 'done') && !this.crash) {
      const back = this.result && (this.result.why === 'tower' || (this.result.won && (this.t > 1.25 || this.phase === 'done')));
      if (back) { this.view({ x: SEAT.x, y: this.myY + lerp(3, 5, tall), z: SEAT.z - lerp(13, 0, tall), yaw: Math.PI / 2 - 0.5, pitch: 0.2, d: lerp(48, 56, tall), fov: 34 }, 4.5, real); return; }
      const k = (this.result?.won && this.sadKing ? this.sadKing : D.king).p1; this.view({ x: k.x, y: Math.max(6, k.y + 1), z: k.z, yaw: W + 0.35, pitch: 0.3, d: lerp(62, 80, tall), fov: 32 }, 4, real); return;
    }
    if (D.phase === 'aim' || D.phase === 'warn' || D.phase === 'in') {
      const aim = D.phase === 'aim', v = { x: lerp(95, 78, tall), y: lerp(10, 5, tall), z: lerp(1, -0.5, tall), yaw: W, pitch: lerp(0.19, 0.288, tall), d: lerp(265, 252, tall), fov: lerp(21.5, 27, tall) };
      if (aim) { v.d *= 1 - this.pull * 0.05; v.z += this.side * 5; } else { v.z -= 2.5; v.d *= 0.93; }
      this.view(v, aim ? 4.5 : 6.5, real); return;
    }
    // a king on his way down (or up) takes the camera with him
    const k = D.phase === 'watch' && D.kings.find((o) => !o.rides && !o.out && Math.hypot(o.p1.x - o.p0.x, o.p1.y - o.p0.y, o.p1.z - o.p0.z) > 0.2);
    if (k) this.focus = { x: lerp(X0, k.p1.x, 0.7), y: Math.max(9, k.p1.y * 0.9), z: k.p1.z * 0.85, d: 0.95 };
    const f = this.focus || { x: X0 - 20, y: 14, z: 0, d: 1.25 };
    this.view({ x: f.x, y: f.y, z: f.z, yaw: W + 0.16, pitch: 0.27, d: lerp(100, 150, tall) * f.d, fov: 34 }, this.focus ? 4.5 : 3, real);
  }

  // the end of a cup: up to three kings on drums, in front of the last castle
  podium(list) {
    const K = this.ctx.kit, g = new THREE.Group(), at = [[0, 3], [-11.5, 2], [11.5, 1]]; g.position.set(34, 0, 0); K.group.add(g);
    for (const o of [...this.kings.map((k) => k.root), ...this.drums.map((d) => d.g), this.spoon.g, this.loaded, this.spare, ...this.under]) if (o) o.visible = false;
    this.stand = list.slice(0, 3).map((c, i) => {
      const [z, n] = at[i], look = kingById(c.look);
      for (let q = 0; q < n; q++) { const d = new THREE.Group(); d.position.set(0, q * DRUM, z); d.rotation.y = q; g.add(d); this.drum(K.M, d, look.paint); }
      const k = new King(K.M, g, look, { hat: i ? c.hat || 'none' : 'king', size: 0.9 }); k.root.position.set(0, n * DRUM, z); k.root.rotation.y = -Math.PI / 2; return k;
    });
    this.to('podium'); this.cut();
    const frame = this.frame;
    this.frame = (dt, real) => {
      this.stand.forEach((k, i) => k.update(dt, { joy: i ? 0.25 : 1 }));
      if (Math.random() < 0.35) this.fx.emit(34 + (Math.random() - 0.5) * 30, 46, (Math.random() - 0.5) * 50, { spread: 8, up: -4, color: [GOLD, 0xd8412f, 0x2f6fc4, 0x3f9a4e][(Math.random() * 4) | 0], size: 1.5, life: 2.4, grav: 14, alpha: 1 });
      frame.call(this, dt, real);
    };
  }
  dispose() { this.view3?.dispose(); this.D?.dispose(); this.D = null; this.ctx.sound.silenceLoops?.(); }
}
