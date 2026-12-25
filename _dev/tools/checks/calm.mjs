// does every castle stand still, or ride along, for 25 seconds without a shot?
import { Duel } from '../../../js/rules/duel.js';
import { physics } from '../../../js/rules/world.js';
import { CASTLES } from '../../../js/castles/index.js';
await physics();
for (const c of CASTLES) { const out = []; for (const lv of [-0.4, 0, 1, 2, 3]) { const D = new Duel({ castle: c, lv, seed: 3 }); D.fuse = 1e9; const kin = D.kings.map((k) => ({ ...k.p1 })); let bad = null; for (let i = 0; i < 25 * 120 && !bad; i++) { D.fuse = 1e9; D.step(); const e = D.news.find((n) => ['down', 'lower', 'getup'].includes(n.k)); if (e) bad = `${e.k} at ${D.time.toFixed(1)}s`; D.news.length = 0; } out.push(`lv${lv} ${bad || 'ok'} (${D.stack.filter((p) => !p.rides && D.world.isDown(p)).length}/${D.stack.length})`); D.dispose(); } console.log(c.id.padEnd(9), out.join(' | ')); }
