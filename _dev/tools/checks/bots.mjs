// Scripted players for the rules (js/rules, js/castles), without any pictures: how often does somebody of a certain skill
// win, in how many shots and how many seconds?
//
//   node bots.mjs                     a table of all castles, levels 0 to 3, three kinds of players
//   node bots.mjs gate,wall 0,1 200   these castles, these levels, so many goes each
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { Duel, throwAt, sweet, plan as rule, REACH, LOW, HIGH } from '../../../js/rules/duel.js';
import { physics, STEP } from '../../../js/rules/world.js';
import { CASTLES, castleById } from '../../../js/castles/index.js';
import { rng, clamp } from '../../../js/util.js';

// aim: how far off a shot is, in cm at the castle; tap: how late a tap is on average and how much that varies, in seconds;
// (tap: against the moment the ring touches the white one, as in the rules)
// know: how often the player goes for the clever spot instead of shooting at the king's feet; think: seconds before a shot
export const PLAYERS = {
  casual: { aim: 5.5, tap: [0.02, 0.09], know: 0.5, think: 3.2 },
  decent: { aim: 3.6, tap: [0.01, 0.06], know: 0.8, think: 2.6 },
  good: { aim: 2.3, tap: [0, 0.04], know: 0.95, think: 2.1 },
  // a real player, from the first two game logs (27 December 2026): taps very well, aims well as far as the dotted line goes,
  // but far off beyond its end, and learns from the trace of the last shot
  real: { aim: 4.5, tap: [0.005, 0.037], know: 0.65, think: 4, low: 0.25, blind: true },
};

export function go(castle, lv, who, seed) {
  const r = rng(seed * 31 + 7), D = new Duel({ castle, lv, seed }), P = PLAYERS[who];
  // the shorter the dotted line, the harder it is to aim; every shot from the same place teaches something
  const seen = Math.min(1.15, rule('preview', lv) * (castle.dots || 1)), blur = () => (P.blind ? clamp(1.15 / seen, 1, 3.4) * Math.pow(0.75, Math.min(3, D.shots)) : 1 + 0.22 * Math.max(0, lv));
  let none = 0, back = false;
  let wait = P.think * (0.7 + r() * 0.6), plan = null, taps = [], n = 0;
  while (D.phase !== 'won' && D.phase !== 'lost' && D.time < 240 && ++n) {
    if (D.phase === 'aim') {
      if (!plan) plan = { t: D.time + wait, ez: r.gauss() * P.aim * blur(), eh: r.gauss() * P.aim * blur(), clever: r() < P.know, low: P.low && r() < P.low };
      if (D.time >= plan.t) {
        let s = plan.clever ? castle.spot(D) : { h: Math.max(4, (D.standing()[0] || D.king).p1.y - 9), z: (D.standing()[0] || D.king).p1.z };
        // spots at another depth than the aiming plane: turn them into the same line there
        let h = s.h, z = s.z;
        if (s.x != null) { const q = solve(s); h = q.h; z = q.z; }
        if (D.wind) z -= 0.5 * D.wind * 0.6 * (1 + r.gauss() * P.aim * 0.07);      // the wind is judged by the bend in the dots
        if (plan.low && s.x == null) h -= 14;
        h += plan.eh; z += plan.ez;
        const pull = clamp((h - LOW) / (HIGH - LOW), 0, 1), side = clamp(z / REACH, -1, 1);
        if (!castle.clear || castle.clear(D, D.aimAt(pull, side)) || D.time > plan.t + 5 || who === 'casual' && r() < 0.004) { D.release(pull, side); plan = null; wait = P.think * (0.7 + r() * 0.6); }
      }
    }
    if (D.phase === 'in') { for (const b of D.balls) if (b.tapAt == null) b.tapAt = sweet(b) + P.tap[0] + r.gauss() * P.tap[1] * Math.sqrt(1.3 / b.T); for (const b of D.balls) if (!b.tapped && D.time >= b.tapAt) { b.tapped = true; D.tap(b.tapAt); } }
    D.step();
    for (const m of D.news) { if (m.k === 'over' || (m.k === 'hit' && !m.on)) { if (D.shot.who === 'mine') none++; } if (m.k === 'won') back = D.shot.who === 'back'; }
    D.news.length = 0;
  }
  const out = { none, back, won: D.phase === 'won', shots: D.shots, sec: D.time, lives: D.lives, perfects: D.perfects, returns: D.returns, stage: Math.max(...D.kings.map((k) => k.stage)) };
  D.dispose();
  return out;
}
// the height and side at the aiming plane of the throw that goes through (x, h, z)
export function solve(s) { const t = throwAt(s.h, s.z, 0, undefined, s.x); const q = { h: 0, z: 0 }; const T = (117 - t.x) / t.vx; q.h = t.y + t.vy * T - 130 * T * T; q.z = t.z + t.vz * T; return q; }

// how the shots needed are spread (1, 2, 3 ...), and the lost goes: out of marbles (b) or the own tower gone (t)
const lost = (R) => { const S = []; for (const x of R) if (x.won) S[x.shots] = (S[x.shots] || 0) + 1; const L = R.filter((x) => !x.won); return `[${Array.from({ length: 8 }, (_, k) => S[k + 1] || '.').join('')}] b${L.filter((x) => x.lives > 0).length} t${L.filter((x) => x.lives <= 0).length}`; };
const med = (a) => { a.sort((x, y) => x - y); return a.length ? a[a.length >> 1] : NaN; };
async function table(id, lv, N) {
  await physics();
  const c = castleById(id), row = [`${c.id} lv${lv}`.padEnd(15)];
  for (const who of (process.env.WHO || Object.keys(PLAYERS).join()).split(',')) {
    const R = Array.from({ length: N }, (_, k) => go(c, lv, who, k + 1)), W = R.filter((x) => x.won), one = W.filter((x) => x.shots === 1).length;
    row.push(`${who} ${String(Math.round((W.length / R.length) * 100)).padStart(3)}% ${String(med(W.map((x) => x.shots))).padStart(2)}sh ${String(Math.round(med(R.map((x) => x.sec)))).padStart(3)}s ${lost(R)} nothing ${Math.round(100 * R.reduce((n, x) => n + x.none, 0) / R.reduce((n, x) => n + x.shots, 0))}% by return ${Math.round(100 * W.filter((x) => x.back).length / Math.max(1, W.length))}%`);
  }
  return row.join(' | ');
}
if (!isMainThread && workerData?.id) parentPort.postMessage(await table(workerData.id, workerData.lv, workerData.N));
else if (isMainThread && process.argv[1]?.endsWith('bots.mjs')) {
  const [ids, lvs, N = 40] = process.argv.slice(2), list = ids && ids !== 'all' ? ids.split(',') : CASTLES.map((c) => c.id), L = (lvs || '0,1,2,3').split(',').map(Number);
  const jobs = list.flatMap((id) => L.map((lv) => ({ id, lv, N: +N }))), out = new Array(jobs.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(+(process.env.JOBS || 8), jobs.length) }, async () => { while (next < jobs.length) { const k = next++; out[k] = await new Promise((ok) => { const w = new Worker(new URL(import.meta.url), { workerData: jobs[k] }); w.on('message', (m) => { console.log(m); ok(m); w.terminate(); }); w.on('error', (e) => ok(`${jobs[k].id} lv${jobs[k].lv}: ${e.stack}`)); }); } }));
  if (jobs.length > 8) console.log('\n' + out.join('\n'));
}
