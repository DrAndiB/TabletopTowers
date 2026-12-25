// Does each castle's trick do what its card promises? One player who always goes for the trick (castle.spot) and hits it
// almost exactly, and never bats: how often does the king come down, and with how many shots?
//   node tricks.mjs [castles] [goes]
import { Duel, LOW, HIGH, REACH } from '../../../js/rules/duel.js';
import { physics } from '../../../js/rules/world.js';
import { CASTLES, castleById } from '../../../js/castles/index.js';
import { rng, clamp } from '../../../js/util.js';
import { solve } from './bots.mjs';

const ids = process.argv[2] ? process.argv[2].split(',') : CASTLES.map((c) => c.id), N = +(process.argv[3] || 16);
await physics();
for (const id of ids) {
  const c = castleById(id), cells = [];
  for (const lv of [0, 1, 2, 3]) {
    let won = 0, off = 0; const shots = [];
    for (let seed = 1; seed <= N; seed++) {
      const r = rng(seed * 13 + 5), D = new Duel({ castle: c, lv, seed }); let wait = 1;
      while (D.phase !== 'won' && D.phase !== 'lost' && D.time < 120) {
        if (D.phase === 'aim' && (wait -= 1 / 120) < 0) {
          const s = c.spot(D); let h = s.h, z = s.z; if (s.x != null) { const q = solve(s); h = q.h; z = q.z; }
          if (D.wind) z -= 0.3 * D.wind;
          const pull = (h - LOW) / (HIGH - LOW) + r.gauss() * 0.012, side = z / REACH + r.gauss() * 0.02;
          if (!c.clear || c.clear(D, D.aimAt(pull, side)) || wait < -6) { if (pull < 0.02 || pull > 0.98 || Math.abs(side) > 0.95) off++; D.release(clamp(pull, 0, 1), clamp(side, -1, 1)); wait = 0.6; }
        }
        D.step(); D.news.length = 0;
      }
      if (D.phase === 'won') { won++; shots.push(D.shots); }
      D.dispose();
    }
    shots.sort((a, b) => a - b);
    cells.push(`lv${lv} ${String(Math.round((100 * won) / N)).padStart(3)}% in ${shots[shots.length >> 1] ?? '-'}${off ? `, ${off} OUT OF REACH` : ''}`);
  }
  console.log(`${id.padEnd(9)} ${cells.join(' | ')}`);
}
process.exit(0);
