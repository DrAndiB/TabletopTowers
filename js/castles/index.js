// The twelve castles, in the order the menus show them. One idea each. Only what the rules need: which pieces stand where,
// what moves by itself, and where a clever player would aim (for the scripted players that measure how hard it is).
// How they look is in js/stages/. bag: marbles more than usual; alone: too few blocks to be fun for points (Together). d: depth from the castle's middle (minus: towards the player), y: height, z: to the side.
import { at, BIG, X0 } from '../rules/duel.js';
import { quat, upY } from '../rules/world.js';

const RED = 0xd8412f, BLUE = 0x2f6fc4, YELLOW = 0xf0b429, GREEN = 0x3f9a4e, BEECH = 0xe3b983, OAK = 0xc9935a, WALNUT = 0x9c6a42, WHITE = 0xf3ead8;
const PAINT = [RED, BLUE, YELLOW, GREEN];
const pick = (list, k) => list[((k % list.length) + list.length) % list.length];
const n = (P, lv) => Math.round(at(P, lv));
const solid = (lv) => (lv >= 1.5 ? 'heavy' : lv >= 0.5 ? 'firm' : 'wood');      // the towers' wood gets heavier from round to round

// a tower of upright bricks, two by two, `floors` high (8 cm each), with a plate on every floor. Returns the height of its top
function tower(b, d, z, floors, { y = 0, w = 10, c = 0, stuff = 'wood', plate = true, wide = 4, above = 0 } = {}) {
  for (let k = 0; k < floors; k++) {
    for (const i of [-1, 1]) for (const j of [-1, 1]) b.box('block', [wide, 8, wide], d + i * (w / 2 - wide / 2), y, z + j * (w / 2 - wide / 2), { color: (i * j > 0) === (k % 2 === 0) ? pick(PAINT, c + k) : BEECH, stuff, leg: floors - 1 - k + above });
    y += 8;
    if (plate) { b.box('block', [w, 1.6, w], d, y, z, { color: k % 2 ? OAK : BEECH }); y += 1.6; }
  }
  return y;
}
// little battlements round the edge of a platform
function teeth(b, d, y, z, w, dep, c = BEECH) { for (const j of [-1, 0, 1]) b.box('block', [2.4, 2.8, 2.8], d - dep / 2 + 1.2, y, z + j * (w / 2 - 1.4), { color: c }); }
// the piece that carries the king: aim a little below his feet
const under = (D, drop = 7) => { const k = D.standing()[0] || D.king; return { h: Math.max(3, k.p1.y - k.size[1] / 2 - drop), z: k.p1.z }; };

const gate = {
  id: 'gate', name: 'The Gate', goal: 'Bring the king down off his gate',
  how: [{ g: 'pull', text: 'Pull back anywhere and let go. <b>Hit his castle</b>: he bats away whatever comes at him' }, { g: 'tap', text: 'Then he shoots at you. <b>Tap when the ring closes</b> to bat it away' }],
  build(b, lv) {
    const F = 3, Z = 13;
    let top = 0;
    for (const s of [-1, 1]) top = tower(b, 0, s * Z, F, { c: s > 0 ? 0 : 1, stuff: solid(lv) });
    if (lv >= 0.5) tower(b, 1, 0, F, { c: 2, w: 9, stuff: solid(lv - 0.5) });
    // with a third tower the boards meet in the middle, right under him: every one of the three towers matters
    for (const i of [-1, 1]) for (const j of lv >= 0.5 ? [-1, 1] : [0]) b.box('block', [5, 2.4, j ? 17.9 : 36], i * 2.6, top, j * 9, { color: i < 0 ? OAK : BEECH });
    teeth(b, 0, top + 2.4, 0, 34, 10, YELLOW);
    b.king(0.6, top + 2.4, 0);
  },
  spot(D) { const u = under(D, 12); return D.lv >= 0.5 ? u : { h: u.h, z: D.r() < 0.5 ? -13 : 13 }; },
};

const wall = {
  id: 'wall', name: 'The Wall', goal: 'He hides behind a wall: over it, or through it?',
  how: [{ g: 'pull', text: 'Pull further to throw <b>over the wall</b>' }, { g: 'tap', text: 'Tap when the ring closes to bat his ball away' }],
  build(b, lv) {
    const rows = n([4, 5, 6, 7], lv), stuff = lv >= 2.5 ? 'heavy' : 'brick';
    for (let k = 0; k < rows; k++) {
      const odd = k % 2, len = odd ? 6 : 5;
      for (let i = 0; i < len; i++) { const end = odd && (i === 0 || i === len - 1), w = end ? 4 : 8, z = odd ? (i === 0 ? -18 : i === len - 1 ? 18 : -20 + i * 8 - 0) : -16 + i * 8; b.box('toybrick', [4, 4, w - 0.06], -15, k * 4, z, { color: pick(PAINT, i + k * 2), stuff }); }
    }
    const top = tower(b, 6, 0, 3, { c: 1, w: 13, wide: 5, stuff: solid(lv) });
    b.king(6, top, 0);
  },
  spot(D) { return under(D, 7); },
};

const dominoes = {
  id: 'dominoes', name: 'The Dominoes', goal: 'One little push, and they all go',
  how: [{ g: 'pull', text: 'Push over <b>the first domino</b>. Where some are missing, the row stops: push again behind the gap' }, { g: 'tap', text: 'Tap when the ring closes to bat his ball away' }],
  build(b, lv) {
    // the row starts out in front, facing the player, and comes round in a bend. The dominoes grow on the way, and the king's
    // board stands on two giant ones. Each must be thin enough for its gap to fall instead of just leaning on the next
    const N = 10, gaps = [[], [3, 4], [5, 6], [2, 6, 7]][Math.max(0, Math.min(3, Math.round(lv)))], small = at([1, 0.95, 0.88, 0.82], lv), H = 7.4, SP = 0.5 * H, bend = 1.134, c = Math.cos(bend), s = Math.sin(bend);
    const g = [], way = [0], POST = 20, K = { d: 18, z: 8 };
    for (let k = 0; k < N; k++) { g.push(small * Math.pow(1.6 / small, k / (N - 1))); if (k) way.push(way[k - 1] + (SP * (g[k - 1] + g[k])) / 2); }
    const L = way[N - 1], R = L / bend, off = 3 + SP * (g[N - 1] * 0.6 + (POST / H) * 0.4), d1 = K.d - off * c, z1 = K.z - off * s;
    const domino = (q, d, z, a, more) => b.box('domino', [1.2 * q, H * q, 4 * q], d, 0, z, { ry: -a, stuff: 'domino', ...more });
    const row = []; let first = true;
    for (let k = 0; k < N; k++) {
      if (gaps.includes(k)) { first = true; continue; }
      const a = (way[k] / L) * bend; row.push(domino(g[k], d1 - R * (s - Math.sin(a)), z1 - R * (Math.cos(a) - c), a, { first })); first = false;
    }
    const legs = [-1, 1].map((i) => domino(POST / H, K.d + i * c * 3, K.z + i * s * 3, bend));
    const board = b.box('block', [11, 1.6, 9], K.d, POST, K.z, { ry: -bend, color: BEECH }), king = b.king(K.d, POST + 1.6, K.z);
    // books keep the balls off the two giants
    const rows = n([2, 3, 4, 5], lv), tall = at([20, 23.5, 27, 29], lv);
    for (let k = 0; k < rows; k++) b.box('book', [3.4, tall - (k % 2) * 2.5, 9], 5, 0, 1.5 + k * 9.2, { color: pick([0xb5473a, 0x2f4f7a, 0x2f8a56, 0xe0aa38, 0x7a4fa8], k), stuff: 'heavy' });
    // as long as the row is falling, everybody waits. When its last domino leans on the giants, they go over the same way
    const D = b.duel, last = row[row.length - 1], lean = ({ q1: q }) => 2 * (q.x * q.y - q.w * q.z) * c + 2 * (q.y * q.z + q.w * q.x) * s; let fell = 0, done = false;
    b.tick(() => {
      const now = row.filter((p) => upY(p.q1) < 0.95).length;
      if (now > fell) D.hold = Math.max(D.hold, 0.8);
      fell = now;
      if (done || upY(last.q1) > 0.97 || last.p1.y > 14 || lean(last) < 0.15) return;
      done = true; D.hold = Math.max(D.hold, 1.2); const w = 1.4, v = w * POST;
      for (const l of legs) { l.body.setLinvel({ x: (c * v) / 2, y: 0, z: (s * v) / 2 }, true); l.body.setAngvel({ x: s * w, y: 0, z: -c * w }, true); }
      for (const o of [board, king]) o.body.setLinvel({ x: c * v, y: 0, z: s * v }, true);
    });
  },
  tip: () => 'Hit the first domino behind the gap',
  spot(D) { const f = D.stack.filter((p) => p.first && !D.world.isDown(p)).pop(); if (f) return { h: f.p1.y + 1.5, z: f.p1.z, x: f.p1.x }; return under(D, 8); },
};

const piggy = {
  id: 'piggy', name: 'The Piggy Bank', goal: 'Thick walls. But there are big marbles in the pig',
  bag: 1,
  how: [{ g: 'pull', text: 'Smash <b>the piggy bank</b>: from then on you shoot with the big marbles' }, { g: 'tap', text: 'Tap when the ring closes to bat his ball away' }],
  build(b, lv, r) {
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) for (const i of [-1, 1]) b.box('block', [7, 8, 7], i * 3.6, k * 8, s * 11, { color: k % 2 ? WHITE : OAK, stuff: 'heavy' });
    for (let k = 0; k < 2; k++) b.box('block', [8, 8, 14.6], 1, k * 8, 0, { color: k ? BEECH : WALNUT, stuff: 'heavy' });
    b.box('block', [14, 3, 34], 0, 24, 0, { color: OAK, stuff: 'heavy' });
    for (const s of [-1, 1]) b.box('block', [8, 6, 6], 1, 27, s * 6, { color: pick(PAINT, s + 2), stuff: 'heavy' });
    b.box('block', [9, 1.6, 19], 1, 33, 0, { color: BEECH });
    b.king(1, 34.6, 0);
    const D = b.duel, z = -26;
    b.box('block', [9, at([5, 7, 9, 11], lv), 9], -10, 0, z, { color: BLUE, counts: false });
    const pig = b.piece({ kind: 'piggy', size: [9, 7.5, 7], x: X0 - 10, y: at([5, 7, 9, 11], lv) + 3.75, z, stuff: 'china', density: 0.5 });
    D.pig = pig;
    pig.onHit = (o) => { if (!pig.gone && !pig.broken && o && (o.kind === 'shot' || o.kind === 'bigshot')) { pig.broken = true; D.ammo = BIG; D.bigs = 9; D.say('smash', { x: pig.p1.x, y: pig.p1.y, z: pig.p1.z }); D.later = () => D.world.remove(pig); } };
    b.tick(() => { if (D.later) { D.later(); D.later = null; } });
  },
  tip: (D) => (D.pig.broken ? '' : 'Too thick! Hit the piggy bank'),
  spot(D) { return D.ammo !== BIG && !D.pig.broken ? { h: D.pig.p1.y, z: D.pig.p1.z } : under(D, 6); },
};

const TURN = [0.85, 1.25, 1.65, 2.05];
const windmill = {
  id: 'windmill', name: 'The Windmill', goal: 'Between the sails, if you can',
  bag: 1,
  how: [{ g: 'pull', text: 'The sails turn in front of him: <b>let go at the right moment</b>' }, { g: 'tap', text: 'Tap when the ring closes to bat his ball away' }],
  build(b, lv) {
    const top = tower(b, 6, 5, 3, { c: 3, w: 12, wide: 4.6, stuff: solid(lv) });
    b.king(6, top, 5);
    const w0 = at(TURN, lv), wide = 5, L = 21, D = b.duel;
    const sails = b.piece({ kind: 'sails', parts: [{ size: [1.2, L * 2, wide], at: [0, 0, 0] }, { size: [1.2, wide, L * 2], at: [0, 0, 0] }], x: X0 - 13, y: 23.5, z: -11, move: 'path', stuff: 'wood', bounce: 0.35 });
    D.sails = sails; sails.wide = wide; sails.turn = 0.4;
    b.tick((dt) => { sails.turn += w0 * dt; sails.body.setNextKinematicRotation(quat(sails.turn, 0, 0)); });
    b.piece({ kind: 'millpost', size: [3, 21, 4], x: X0 - 10.4, y: 10.5, z: -11, move: 'still' });
  },
  spot(D) { return under(D, 7); },
  // when to let go, for the scripted players: is there a gap where the ball will be?
  clear(D, s) { const T = (X0 - 13 - s.x) / s.vx, y = s.y + s.vy * T - 130 * T * T, z = s.z + s.vz * T + 11, a = D.sails.turn + at(TURN, D.lv) * T, dy = y - 23.5; const u = Math.cos(a) * dy + Math.sin(a) * z, v = -Math.sin(a) * dy + Math.cos(a) * z, m = D.sails.wide / 2 + 2.6; return Math.hypot(dy, z) > 24 || (Math.abs(u) > m && Math.abs(v) > m); },
};

const shoebox = {
  id: 'shoebox', name: 'The Shoebox', goal: 'He sits in his box. The window is open',
  alone: true,
  how: [{ g: 'pull', text: 'Shoot <b>through the window</b> and knock his blocks away' }, { g: 'tap', text: 'Tap when the ring closes to bat his ball away' }],
  build(b, lv) {
    const W = 40, H = 34, wz = at([21, 17, 15, 13.5], lv) / 2, y0 = 3, y1 = at([26, 24.5, 23, 22], lv), t = 1.4, dF = -11, dB = 24, dep = dB - dF;
    const parts = [
      { size: [t, H, W / 2 - wz], at: [dF, H / 2, -(W / 4 + wz / 2)] }, { size: [t, H, W / 2 - wz], at: [dF, H / 2, W / 4 + wz / 2] },
      { size: [t, y0, wz * 2], at: [dF, y0 / 2, 0] }, { size: [t, H - y1, wz * 2], at: [dF, (H + y1) / 2, 0] },
      { size: [t, H, W], at: [dB, H / 2, 0] }, { size: [dep, H, t], at: [(dF + dB) / 2, H / 2, -W / 2] }, { size: [dep, H, t], at: [(dF + dB) / 2, H / 2, W / 2] }, { size: [dep + 3, t, W + 3], at: [(dF + dB) / 2, H + t / 2, 0] },
    ];
    b.duel.window = b.piece({ kind: 'shoebox', parts, x: X0, y: 0, z: 0, move: 'still', stuff: 'card', win: [wz, y0, y1], dims: [W, H, dF, dB] });
    const reels = n([2, 2, 3, 3], lv), h = reels > 2 ? 4.4 : 5.4;
    for (let k = 0; k < reels; k++) b.rod('reel', 3.2, h, 4, k * h, 0, { color: pick(PAINT, k), stuff: 'wood' });
    b.box('block', [7.4, 1.4, 7.4], 4, reels * h, 0, { color: BEECH });
    b.king(4, reels * h + 1.4, 0, { noPan: true });
  },
  spot(D) { const u = under(D, 4); return { h: Math.max(8, Math.min(D.window.win[2] - 3.5, u.h + 8)), z: 0 }; },
};

const seesaw = {
  id: 'seesaw', name: 'The Seesaw', goal: 'What goes down on one side…',
  alone: true,
  how: [{ g: 'pull', text: 'Land it on <b>the end that is up</b>, and off he flies' }, { g: 'tap', text: 'Tap when the ring closes to bat his ball away' }],
  build(b, lv) {
    // the plank lies across a wedge; the king sits on the low end with some weight beside him
    const L = 25, piv = 8, tilt = Math.asin(6.4 / L);
    b.piece({ kind: 'wedge', r: 2.4, h: 12, x: X0, y: piv - 2.4, z: 0, rx: 0, rz: Math.PI / 2, move: 'still', friction: 1 });
    const cz = Math.cos(tilt), sz = Math.sin(tilt), plank = b.piece({ kind: 'plank', size: [12, 1.6, L * 2], x: X0, y: piv + 0.85, z: 0, rx: tilt, stuff: 'wood', density: 0.4, friction: 0.9, counts: false });
    b.duel.plank = plank;
    const seat = (z, h) => ({ y: piv + 0.85 - z * sz + 0.8 / cz + h, z: z * cz });
    const load = n([0, 1, 2, 3], lv);
    for (let k = 0; k < load; k++) { const s = seat(11 - k * 5, 2.2); b.piece({ kind: 'sugar', size: [4.2, 4.2, 4.2], x: X0, y: s.y, z: s.z, rx: tilt, stuff: 'sugar', counts: true }); }
    const s = seat(19, 4.6);
    const k = b.king(0, 0, 0, { x: X0, y: s.y, z: s.z, rx: tilt, noPan: true, riding: true }); k.p1.y = s.y;
    // a ball on the end that is up throws him into the air, the further out the higher. Weights beside him slow it down
    const D = b.duel, edge = at([6, 10, 14, 17], lv); let last = -9;
    plank.onHit = (o) => {
      if (!o?.who || o.p1.z > -edge || D.time - last < 1 || k.p1.z < 8) return;
      last = D.time;
      const far = Math.min(1, (-o.p1.z - edge) / (22 - edge)), v = (45 + 75 * far) * at([1, 0.95, 0.9, 0.85], lv);
      plank.body.setAngvel({ x: -v / 19, y: 0, z: 0 }, true);
      k.body.setLinvel({ x: 4 + D.r() * 14, y: v, z: 6 + 16 * far }, true); k.body.setAngvel({ x: 2 + 3 * far, y: 0, z: -1 }, true);
      D.say('hop', { king: k, v });
    };
    // a little wall that hides the plank from flat shots
    const rows = n([0, 1, 2, 3], lv);
    for (let i = 0; i < rows; i++) for (let j = 0; j < 5; j++) b.box('block', [4, 4, 7.9], -14, i * 4, -16 + j * 8, { color: pick(PAINT, i + j) });
  },
  tip: () => 'Land it on the end that is up',
  spot(D) { const p = D.plank.p1, e = 21, q = D.plank.q1, up = 2 * (q.y * -1 * 0 + q.x * q.w); return { h: p.y + Math.abs(up) * e + 0.5, z: -e, x: X0 }; },
};

const train = {
  id: 'train', name: 'The Toy Train', goal: 'His tower goes for a ride',
  alone: true,
  bag: 1,
  how: [{ g: 'pull', text: 'Aim <b>ahead of the train</b>: the ball takes a moment to get there' }, { g: 'tap', text: 'Tap when the ring closes to bat his ball away' }],
  build(b, lv) {
    const D = b.duel, A = at([15, 19, 22, 24], lv), P = at([9, 7, 5.8, 5], lv);
    const car = D.car = b.piece({ kind: 'wagon', size: [13, 2.4, 15], x: X0, y: 4.8, z: 0, move: 'path', friction: 1.3 });
    const loco = D.loco = b.piece({ kind: 'loco', size: [10, 10, 15], x: X0, y: 5.6, z: 17.5, move: 'path', listen: true, friction: 0.2 });
    // nobody rides on the engine: a king who lands there is shaken off to the side
    loco.onHit = (o) => { if (o?.kind !== 'king' || o.p1.y < 12) return; const s = o.p1.x < X0 ? -1 : 1; o.body.setLinvel({ x: s * 34, y: 26, z: (o.p1.z - loco.p1.z) * 2 }, true); o.body.setAngvel({ x: 0, y: 0, z: -s * 5 }, true); D.say('shaken', { king: o }); };
    car.z = 0; car.v = 0; let t = 0;
    b.tick((dt, still) => { if (!still) t += dt; const e = Math.min(1, t / 1.5), z = A * Math.sin((t * Math.PI * 2) / P) * e; car.v = (z - car.z) / dt; car.z = z; car.body.setNextKinematicTranslation({ x: X0, y: 4.8, z }); loco.body.setNextKinematicTranslation({ x: X0, y: 5.6, z: z + 17.5 }); });
    const from = b.world.pieces.length, rows = n([3, 3, 4, 4], lv);
    let y = 6;
    for (let k = 0; k < rows; k++) { for (const j of k % 2 ? [0] : [-1, 1]) b.box('block', k % 2 ? [6, 5, 11] : [10, 5, 5.4], 0, y, j * 2.8, { color: k % 2 ? OAK : pick(PAINT, k + j), stuff: lv < 0.8 ? 'wood' : 'heavy' }); y += 5; }
    b.king(0, y, 0);
    for (const p of b.world.pieces.slice(from)) p.rides = car;
  },
  spot(D) { const T = 0.8, k = D.king, t0 = Math.asin(Math.max(-1, Math.min(1, D.car.z / at([15, 19, 22, 24], D.lv)))), w = (Math.PI * 2) / at([9, 7, 5.8, 5], D.lv), ph = D.car.v < 0 ? Math.PI - t0 : t0; return { h: Math.max(8.6, k.p1.y - 4.5 - 7), z: k.p1.z - D.car.z + at([15, 19, 22, 24], D.lv) * Math.sin(ph + w * T) }; },
};

const jelly = {
  id: 'jelly', name: 'The Jelly', goal: 'Whatever hits the jelly comes back',
  how: [{ g: 'pull', text: 'The jelly throws your ball back. <b>Hit the blocks</b> beside and above it' }, { g: 'tap', text: 'Tap when the ring closes to bat his ball away' }],
  build(b, lv) {
    const top = tower(b, 7, 0, 3, { c: 2, w: 13, wide: 5, stuff: 'heavy' }), H = at([20, 23, 25, 26], lv);
    b.king(7, top, 0);
    const D = b.duel, r = at([7.5, 8, 8.5, 9], lv), swing = at([8, 11, 13, 15], lv), P = at([6.5, 5.4, 4.4, 3.7], lv);
    const put = (z, k) => { const j = b.piece({ kind: 'jelly', r, h: H, x: X0 - 13, y: H / 2, z, move: 'path', stuff: 'jelly', bounce: 1.35, friction: 0.2, color: k ? 0x4fae5a : 0xd9304a }); j.onHit = (o) => { if (o && o.who) { j.wob = D.time; D.say('boing', { on: j }); } }; return j; };
    const a = D.jelly = put(0, 0); let t = 0;
    const c = lv >= 1.5 ? put(18, 1) : null;
    b.tick((dt, still) => { if (!still) t += dt; a.body.setNextKinematicTranslation({ x: X0 - 13, y: H / 2, z: Math.sin((t * 6.283) / P) * swing }); if (c) c.body.setNextKinematicTranslation({ x: X0 - 13, y: H / 2, z: 18 + Math.sin((t * 6.283) / P + 2) * 4 }); });
  },
  spot(D) { return under(D, 6); },
  clear(D, s) { const T = (X0 - 13 - s.x) / s.vx, z = s.z + s.vz * T, y = s.y + s.vy * T - 130 * T * T, P = at([6.5, 5.4, 4.4, 3.7], D.lv), W = 6.283 / P, a = at([8, 11, 13, 15], D.lv), j = D.jelly, now = Math.asin(Math.max(-1, Math.min(1, j.p1.z / a))), ph = j.p1.z < j.p0.z ? Math.PI - now : now; return y > j.h + 2.4 || Math.abs(z - a * Math.sin(ph + W * T)) > j.r + 2.6; },
};

const draught = {
  id: 'draught', name: 'The Draught', goal: 'Somebody left the window open',
  how: [{ g: 'pull', text: 'The wind pushes the ball sideways: <b>aim against it</b>' }, { g: 'tap', text: 'Tap when the ring closes to bat his ball away' }],
  dots: 0.75, bag: 1,
  build(b, lv) {
    const D = b.duel, top0 = tower(b, 0, 0, 2, { c: 1, w: 13, wide: 5, stuff: solid(lv), above: 1 });
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) b.box('matchbox', [9, 5, 6], 0, k * 5, s * 12, { color: pick([BLUE, RED, GREEN], k + (s > 0)), stuff: 'card' });
    const top = tower(b, 0, 0, 1, { y: top0, c: 3, w: 11, wide: 4.6, stuff: solid(lv) });
    b.king(0, top, 0);
    const W = at([45, 70, 95, 115], lv);
    let round = -1;
    b.tick(() => { if (round !== D.round) { round = D.round; const s = D.r() < 0.5 ? -1 : 1; D.wind = s * W * (0.45 + D.r() * 0.55); D.say('wind', { wind: D.wind }); } });
  },
  spot(D) { return under(D, 9); },
};

export const CAT = { d: 44, z: -6 };                // where the cat lies
const cat = {
  id: 'cat', name: 'The Cat', goal: 'Solid as a rock. But the cat is asleep behind it',
  alone: true,
  how: [{ g: 'pull', text: 'Ring <b>the little bell</b>: the cat stretches, and a paw is stronger than any marble' }, { g: 'tap', text: 'Tap when the ring closes to bat his ball away' }],
  catapult: -1,
  build(b, lv) {
    // a tower of thick books: hardly anything moves it, except a paw
    let y = 0;
    const rows = n([6, 7, 8, 9], lv);
    for (let k = 0; k < rows; k++) { b.box('book', [14, 3.4, 20], 0, y, (k % 2 - 0.5) * 1.6, { color: pick([0xb5473a, 0x2f4f7a, 0x2f8a56, 0xe0aa38, 0x7a4fa8, 0xd9742c], k), stuff: 'heavy', lies: true, ry: (k % 3 - 1) * 0.05 }); y += 3.4; }
    b.king(0, y, 0);
    // she sleeps behind the tower. Whoever lands on her stays there
    const pet = b.piece({ kind: 'cat', size: [26, 11, 38], x: X0 + CAT.d, y: 5.5, z: CAT.z, move: 'still', stuff: 'wool', listen: true });
    pet.onHit = (o, D) => { if (o?.kind === 'king' && !o.caught && !o.out) { o.caught = true; D.say('caught', { king: o }); } };
    const D = b.duel, hb = at([10, 13, 16, 19], lv), rad = at([4.4, 3.9, 3.5, 3.2], lv);
    b.piece({ kind: 'bellpost', r: 1, h: hb - rad, x: X0 - 12, y: (hb - rad) / 2, z: 27, move: 'still' });
    const bell = D.bell = b.piece({ kind: 'bell', r: rad, h: rad * 2, x: X0 - 12, y: hb, z: 27, move: 'still' });
    bell.rad = rad; bell.rung = -9;
    const paw = D.paw = b.piece({ kind: 'paw', size: [15, 7, 26], x: X0 + 2, y: 60, z: -70, move: 'path', stuff: 'wool' });
    let t = -1, swept = false; const H = at([9, 9.5, 10, 10.5], lv), far = at([24, 22, 20, 18], lv);
    bell.onHit = (o) => { if (o?.who && t < 0) { bell.rung = D.time; t = 0; D.say('ring', {}); D.hold = 2.1; } };
    b.tick((dt) => {
      if (t < 0) { paw.body.setNextKinematicTranslation({ x: X0 + 2, y: 60, z: -70 }); return; }
      t += dt;
      // out of the way, a stretch, one sweep through the tower, and back to sleep
      const u = t < 0.45 ? 0 : t < 0.8 ? (t - 0.45) / 0.35 : t < 1.6 ? 1 - (t - 0.8) / 0.8 : -1;
      const z = -48 + (48 - 13 + far) * Math.max(0, u);
      paw.body.setNextKinematicTranslation({ x: X0 + 2, y: u < 0 || t < 0.05 ? 60 : H, z: u < 0 ? -70 : z });
      // the books shoot out from under him, and he goes after them
      const k = b.duel.king; if (!swept && u > 0.7 && !k.out) { swept = true; k.body.setLinvel({ x: 0, y: 16, z: at([80, 78, 76, 74], lv) }, true); k.body.setAngvel({ x: 2, y: 0, z: 0 }, true); }
      if (t > 1.7) { t = -1; swept = false; }
      paw.swipe = t;
    });
  },
  tip: () => 'Ring the little bell',
  spot(D) { return { h: D.bell.p1.y, z: D.bell.p1.z, x: D.bell.p1.x }; },
};

const kings = {
  id: 'kings', name: 'The Three Kings', goal: 'Three kings, three towers of gingerbread',
  how: [{ g: 'pull', text: 'All <b>three kings</b> have to come down' }, { g: 'tap', text: 'Tap when the ring closes to bat their balls away' }],
  build(b, lv) {
    const stuff = 'ginger', G = 0xb9773f, cone = lv >= 1.5;
    [[-24, 2], [0, 4], [24, 3]].forEach(([z, f], q) => {
      let y = 0; const d = q === 1 ? 6 : 0;
      for (let k = 0; k < f; k++) {
        if (cone || k % 2) for (const i of [-1, 1]) for (const j of [-1, 1]) b.box('ginger', [4.4, 6, 4.4], d + i * 3, y, z + j * 3, { color: G, stuff });
        else for (const j of [-1, 1]) b.box('ginger', [10, 6, 4], d, y, z + j * 3.2, { color: G, stuff });
        y += 6; b.box('icing', [11, 1.4, 11], d, y, z, { color: 0xffffff, stuff }); y += 1.4;
      }
      b.king(d, y, z);
    });
    for (const s of [-1, 1]) for (let k = 0; k < 2; k++) b.box('sugar', [4, 4, 4], -2, k * 4, s * 12, { stuff: 'sugar' });
  },
  spot(D) { return under(D, 6); },
  bag: 2,
};

export const CASTLES = [gate, wall, dominoes, piggy, windmill, shoebox, seesaw, train, jelly, draught, cat, kings];
export const castleById = (id) => CASTLES.find((c) => c.id === id) || gate;
