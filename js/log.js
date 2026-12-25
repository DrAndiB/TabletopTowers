// The game log: one line about every go, so the game can be tuned to how it is really played. It stays on this
// device until the player copies or sends it (Options); nothing is uploaded.
//
// The stage writes into it through Play: hits and misses by themselves (Play.hit / Play.miss), anything else worth
// knowing with this.jot('…'). RULES goes up by one whenever the castles, timing windows or kings change, so that goes
// under different rules are not mixed up.
const KEY = 'tabletop-towers.log.v1';
export const RULES = 1;
const KEEP = 400, SHOWN = 100, JOTS = 1200;       // goes kept, goes in a copy, letters of detail per go

let list = null;
function all() {
  if (!list) {
    try { const s = JSON.parse(localStorage.getItem(KEY) || '[]'); list = Array.isArray(s) ? s : []; } catch (e) { list = []; }
  }
  return list;
}
function keep() {
  const L = all();
  if (L.length > KEEP) L.splice(0, L.length - KEEP);
  // storage full: let go of the older half and try once more
  try { localStorage.setItem(KEY, JSON.stringify(L)); } catch (e) { L.splice(0, L.length >> 1); try { localStorage.setItem(KEY, JSON.stringify(L)); } catch (e2) { /* only in memory then */ } }
}
export const logCount = () => all().length;
export function clearLog() { list = []; try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } }

// 'PPPgx' -> 'P3 g x'
const runs = (s) => (s.match(/(.)\1*/g) || []).map((r) => r[0] + (r.length > 1 ? r.length : '')).join(' ');

// go: { id, mode, lv, easy, nth, end, won, text, record, sec, pauses, feel, words, jots, fps, slow, q }
export function addGo(go) {
  const jots = (go.jots || []).join('; ');
  all().push({ t: Date.now(), r: RULES, ...go, feel: runs(go.feel || ''), jots: jots.length > JOTS ? jots.slice(0, JOTS) + '…' : jots });
  keep();
}
// something went wrong in the program itself
let errors = 0;
export function addError(text) {
  if (++errors > 20) return;
  all().push({ t: Date.now(), r: RULES, err: String(text).slice(0, 300) });
  keep();
}

const two = (n) => String(n).padStart(2, '0');
const when = (t) => { const d = new Date(t); return `${two(d.getDate())}.${two(d.getMonth() + 1)} ${two(d.getHours())}:${two(d.getMinutes())}`; };
function line(g) {
  if (g.err) return `${when(g.t)} ERROR ${g.err}`;
  const out = [`${when(g.t)} ${g.id}`, `${g.mode} lv${g.lv}${g.easy ? ' easy' : ''}${g.nth > 1 ? ` try ${g.nth}` : ''}`];
  out.push(g.end === 'done' ? `${g.won == null ? '' : g.won ? 'WON ' : 'LOST '}${g.text}${g.record ? ', record' : ''}` : `${g.end.toUpperCase()}`);
  out.push(`${g.sec} s${g.pauses ? `, ${g.pauses} pause${g.pauses > 1 ? 's' : ''}` : ''}`);
  if (g.feel) out.push(g.feel);
  if (g.words) out.push(g.words);
  if (g.jots) out.push(g.jots);
  if (g.fps) out.push(`${g.fps} fps${g.slow ? `, ${g.slow} slow frames` : ''} ${g.q || ''}`.trim());
  return out.join(' | ');
}

// what gets copied or sent: a few lines about the device and every castle, then the latest goes, oldest first
export function logText({ castles, device, coins, level }) {
  const L = all(), goes = L.filter((g) => !g.err), out = ['TABLETOP TOWERS LOG', `${when(Date.now())} | rules ${RULES} | ${device}`, `coins ${coins}, cup ${level}, ${goes.length} goes kept`, ''];
  for (const e of castles) {
    const G = goes.filter((g) => g.id === e.id && g.r === RULES), D = G.filter((g) => g.end === 'done');
    if (!G.length) continue;
    const lv = [...new Set(D.map((g) => Math.round(g.lv)))].sort().map((k) => { const at = D.filter((g) => Math.round(g.lv) === k && g.won != null); return at.length ? `lv${k} won ${at.filter((g) => g.won).length} of ${at.length}` : ''; }).filter(Boolean);
    out.push(`${e.id}: ${G.length} ${G.length === 1 ? 'go' : 'goes'}, ${G.length - D.length} given up${lv.length ? `, ${lv.join(', ')}` : ''}`);
  }
  out.push('', 'defence: P perfect, g good, x miss; a number is how many in a row. pull and side in percent', ...L.slice(-SHOWN).map(line));
  return out.join('\n');
}
