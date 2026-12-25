// Together without pictures: how many points does a shot bring at each castle, and how often does the king come down?
//   node party.mjs [castles] [rounds]          LV=0.4 for another level than Together's
import { rng, clamp } from '../../../js/util.js';

const LV = +(process.env.LV || 0.8);
const { Duel, LOW, HIGH, REACH } = await import('../../../js/rules/duel.js'), { physics } = await import('../../../js/rules/world.js'), { CASTLES, castleById } = await import('../../../js/castles/index.js'), { solve } = await import('./bots.mjs');
const ids = process.argv[2] ? process.argv[2].split(',') : CASTLES.filter((c) => !c.alone).map((c) => c.id), N = +(process.argv[3] || 12);
await physics();
for (const id of ids) {
  const c = castleById(id), pts = []; let kings = 0;
  for (let seed = 1; seed <= N; seed++) {
    const r = rng(seed * 17 + 3), D = new Duel({ castle: c, lv: LV, seed, crash: true });
    let wait = 1, clean = true;
    for (let k = 0; k < 9;) {
      if (D.phase === 'aim' && (wait -= 1 / 120) < 0) {
        const clever = r() < 0.6, s = clever ? c.spot(D) : { h: 6 + r() * 18, z: r.gauss() * 9 };
        let h = s.h, z = s.z; if (s.x != null) { const q = solve(s); h = q.h; z = q.z; }
        if (D.wind) z -= 0.3 * D.wind * (1 + r.gauss() * 0.3);
        const before = D.count(), was = D.standing().length; h += r.gauss() * 4.5; z += r.gauss() * 4.5;
        D.release(clamp((h - LOW) / (HIGH - LOW), 0, 1), clamp(z / REACH, -1, 1));
        let g = 0; while (D.phase !== 'aim' && D.phase !== 'won' && D.phase !== 'lost' && g++ < 120 * 14) { D.step(); D.news.length = 0; }
        for (let q = 0; q < 60; q++) { D.step(); D.news.length = 0; }
        const king = D.standing().length < was, n = Math.max(0, D.count() - before) + (king ? 10 : 0);
        pts.push(n); if (king) kings++; k++; wait = 0.5;
        if (king || D.count() > D.stack.length * 0.72) D.setUp();
        if (D.phase !== 'aim') D.next(true);
      }
      D.step(); D.news.length = 0;
    }
    D.dispose();
  }
  pts.sort((a, b) => a - b);
  const q = (u) => pts[Math.floor(u * (pts.length - 1))];
  console.log(`${id.padEnd(9)} points per shot: a quarter below ${q(0.25)}, middle ${q(0.5)}, a quarter above ${q(0.75)}, best ${q(1)} | nothing ${Math.round(100 * pts.filter((x) => !x).length / pts.length)}% | king down ${Math.round(100 * kings / pts.length)}%`);
}
process.exit(0);
