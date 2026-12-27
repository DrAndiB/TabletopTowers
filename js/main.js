// Boot, the menus, and the three ways to play: the Cup (three kings, one after the other), single castles (bronze, silver
// and gold rounds) and Together (one phone, everybody shoots in turn).
import { GameRenderer } from './render.js';
import { Perf } from './perf.js';
import { Stick } from './stick.js';
import { Sound } from './audio.js';
import { Game } from './game.js';
import { Hud } from './hud.js';
import { CASTLES, castleById } from './castles/index.js';
import { KINGS, kingById, faceURL } from './data/kings.js';
import { hapticsOn, setHaptics } from './haptics.js';
import { save, store, reset, coinCount, crownCount, offerBest, lostGoes, noteLost, cupName, cupLv, HATS } from './save.js';
import { addGo, addError, logText, logCount, clearLog } from './log.js';

const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const params = new URLSearchParams(location.search);
// Running inside the Android app (Capacitor): no fullscreen button, the system back button drives the
// menus (window.__ttBack below) and the screen orientation can be picked in the options.
const IN_APP = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const CAN_TOUCH = IN_APP || matchMedia('(any-pointer: coarse)').matches;
document.documentElement.classList.toggle('in-app', IN_APP);
document.documentElement.classList.toggle('can-touch', CAN_TOUCH);
const TIERS = ['bronze', 'silver', 'gold'], TIER_NAME = ['Bronze', 'Silver', 'Gold'], ROUND = ['Quarter-final', 'Semi-final', 'Final'];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const seed = () => (Math.random() * 1e6) | 0;
const S = save();

// ---------- engine ----------
let quality = params.get('quality') || S.quality;
const R = new GameRenderer($('#game'), quality === 'auto' ? 'medium' : quality);
if (quality === 'auto') R.setQuality(Perf.autoTier(R));
const stick = new Stick($('#stick')), sound = new Sound(), hud = new Hud($('#hud'), R);
const game = new Game(R, stick, sound, hud);
const perf = new Perf(R, { onTierChange: (q) => R.setQuality(q) });
perf.setAuto(quality === 'auto');
perf.cap = params.get('fps') !== 'max';
if (params.get('debug')) perf.toggleOverlay(true);
sound.musicOn = S.music;

let screen = 'boot', warming = false, lastT = performance.now(), run = null, busy = false;
function show(name) {
  screen = name;
  for (const el of $$('.screen')) el.classList.toggle('active', el.id === 'screen-' + name);
  document.body.dataset.screen = name;
}

// ---------- who plays ----------
const player = (id, extra = {}) => { const k = kingById(id); return { look: k.id, name: k.name, face: faceURL(k.id), hat: 'none', ...extra }; };
const meAs = () => player(S.king, { hat: S.hat });
// every castle has its own king; if that is the player's, a cousin looks after it
const COUSIN = { bruno: 'snowy', flopsy: 'rosie', ginger: 'smoky', nelly: 'lilac', rex: 'spike', quack: 'swan', snowy: 'bruno', rosie: 'flopsy', smoky: 'ginger', lilac: 'nelly', spike: 'rex', swan: 'quack' };
const HOME = { gate: 'rex', wall: 'nelly', dominoes: 'ginger', piggy: 'rosie', windmill: 'quack', shoebox: 'smoky', seesaw: 'flopsy', train: 'bruno', jelly: 'lilac', draught: 'swan', cat: 'snowy', kings: 'spike' };
const kingOf = (id) => player(HOME[id] === S.king ? COUSIN[S.king] : HOME[id]);

// ---------- home ----------
const coin = (kind, cls = '') => `<span class="coin ${kind || 'none'} ${cls}"></span>`;
function renderHome() {
  $('#cup-name').textContent = cupName(S.level);
  $('#coin-count').textContent = coinCount() < CASTLES.length * 3 ? `${coinCount()} of ${CASTLES.length * 3} coins` : `${crownCount()} of ${CASTLES.length} crowns`;
  $('#btn-face').style.backgroundImage = `url(${faceURL(S.king)})`;
  $('#btn-sound').textContent = sound.muted ? '🔇' : '🔊';
  renderHat(HATS.findIndex((h) => h.id === S.hat));
}
let hatI = 0;
function renderHat(i) {
  hatI = (i + HATS.length) % HATS.length;
  const h = HATS[hatI], open = coinCount() >= h.need;
  $('#hat-name').innerHTML = open ? h.name : `${h.name}<br><i>at ${h.need} coin${h.need === 1 ? '' : 's'}</i>`;
  if (game.state === 'attract') game.ev?.me?.setHat(h.id);
  if (open && S.hat !== h.id) { S.hat = h.id; store(); }
}

async function home() {
  if (busy) return;
  run = null;
  hud.visible(false);
  if (game.state !== 'attract' || game.competitors[0]?.look !== S.king) {
    busy = true;
    if (screen !== 'boot') { $('#boot').classList.remove('done'); show('loading'); }
    await wait(30);
    await game.load(CASTLES[0], [meAs(), kingOf(CASTLES[0].id)], { attract: true, lv: 1, seed: 3 });
    await warmUp();
    busy = false;
    $('#boot').classList.add('done');
  }
  show('home'); renderHome();
  sound.startMusic();
}
async function warmUp() {
  warming = true;
  try { await R.warmUp(); } catch (e) { console.warn('warm-up skipped', e); }
  warming = false;
  lastT = performance.now();
  perf.resetWindow();
}

// ---------- starting ----------
// castles out of a bag that is refilled when it runs low, so nothing comes twice in a row
function draw(n, list = CASTLES) {
  const out = [];
  for (let k = 0; k < n; k++) {
    let pool = list.filter((c) => !S.bag.includes(c.id) && !out.includes(c.id));
    if (!pool.length) { S.bag = [...out]; pool = list.filter((c) => !out.includes(c.id)); }
    const c = pool[Math.floor(Math.random() * pool.length)];
    out.push(c.id); S.bag.push(c.id);
  }
  store();
  return out;
}
function startCup() {
  let castles = draw(3);
  // the very first castle is the one that explains itself
  if (!Object.keys(S.best).length && !coinCount() && S.level === 1) castles = ['gate', ...castles.filter((id) => id !== 'gate')].slice(0, 3);
  run = { mode: 'cup', castles, i: 0, lv: 0, again: 1, fails: 0 };
  cupRound();
  loadCastle();
}
const cupRound = () => { run.lv = cupLv(S.level) + run.i * 0.25; };
function startCastle(id) {
  run = { mode: 'castle', castles: [id], i: 0, fails: 0 };
  setTier();
  run.fails = Math.min(6, lostGoes(id, run.tier));
  loadCastle();
}
// the next round to win: bronze 0, silver 1, gold 2, and 3 for the champions
function setTier() { run.tier = Math.min(3, S.coins[run.castles[0]] || 0); run.lv = run.tier; }
function startParty() {
  run = { mode: 'party', castles: draw(S.partyN, CASTLES.filter((c) => !c.alone)), i: 0, lv: 0.8, points: S.party.map(() => 0), fails: 0 };
  loadCastle();
}

// ---------- a castle ----------
const crew = () => S.party.map((p, k) => player(p.look, { easy: !!p.easy, hat: k ? 'none' : S.hat }));
const roundName = () => (run.mode === 'cup' ? `${cupName(S.level)} · ${ROUND[run.i]}` : run.mode === 'party' ? (run.castles.length > 1 ? `Castle ${run.i + 1} of ${run.castles.length}` : 'Together') : run.tier < 3 ? `${TIER_NAME[run.tier]} round` : 'Champions\' round');
function card(def, ready) {
  const party = run.mode === 'party', foe = party ? null : kingOf(def.id);
  $('#card-kicker').textContent = roundName();
  $('#card-icon').innerHTML = `<img class="castle-pic" src="${castleURL(def.id)}" alt="">${foe ? `<img class="face" src="${foe.face}" alt="">` : ''}`;
  $('#card-title').textContent = def.name;
  $('#card-goal').textContent = def.goal;
  const how = party ? [def.how[0], { g: 'tap2', text: 'Three shots each. A point for every block that falls, and <b>ten for the king</b>' }] : def.how;
  $('#card-how').innerHTML = how.map((h) => `<div class="how"><span class="ph-g g-${h.g}"><i></i><i></i></span><span>${h.text}</span></div>`).join('');
  $('#card-foe').textContent = foe ? `King ${foe.name} is at home${S.best[def.id] ? `. Your best: ${shots(S.best[def.id])}` : ''}` : 'Pass the phone round';
  $('#card-foot').innerHTML = ready ? '<button class="btn big yellow" id="card-go">Go!</button>' : '<div class="dots"><i></i><i></i><i></i></div>';
}
const shots = (n) => `${n} shot${n === 1 ? '' : 's'}`;
const castleURL = (id) => new URL(`../img/castles/${id}.webp`, import.meta.url).href;
let cardReady = false;
async function loadCastle() {
  if (busy) return;
  busy = true;
  const mine = run, def = castleById(run.castles[run.i]), party = run.mode === 'party';
  cardReady = false; run.nth = 0;
  $('#confetti').innerHTML = '';
  hud.visible(false); sound.stopMusic(0.5);
  card(def, false);
  $('#screen-card').classList.add('solid');
  show('card');
  await wait(60);
  await game.load(def, party ? crew() : [meAs(), kingOf(def.id)], { lv: levelNow(), seed: seed(), easy: !party && S.easy, crash: party });
  await warmUp();
  busy = false;
  if (run !== mine) { home(); return; }
  $('#screen-card').classList.remove('solid');
  cardReady = true;
  card(def, true);
}
// after a few lost goes at the same round the king quietly eases off a little
const levelNow = () => Math.max(-0.4, run.lv - Math.min(0.6, Math.max(0, run.fails - 1) * 0.12));
function go() {
  if (screen !== 'card' || !cardReady) return;
  sound.ensure(); sound.click();
  show('none');
  game.start();
  lastT = performance.now();
}
function again() {
  show('none');
  $('#confetti').innerHTML = '';
  if (run.mode === 'castle') setTier();
  game.retry({ lv: levelNow(), seed: seed() });
  lastT = performance.now();
}

game.onEnd = (r) => {
  if (r.crash) { run.last = r; logGo('done', { text: r.rows.map((x) => `${x.c.name} ${x.value}`).join(', ') }); setTimeout(() => { if (run?.last === r) partyResult(); }, 350); return; }
  const record = r.won && !S.easy && offerBest(r.def.id, r.shots);
  run.last = { ...r, record };
  logGo('done', { won: r.won, text: r.won ? `in ${shots(r.shots)}` : `${r.why} after ${shots(r.shots)}`, record });
  const now = run.last;
  setTimeout(() => { if (run && run.last === now) showResult(); }, 250);
};

// a line in the game log for the go that is over, or was given up
function logGo(end, more = {}) {
  const k = game.track;
  if (!k || !run) return;
  game.track = null;
  run.nth = (run.nth || 0) + 1;
  const words = [...k.words].map(([w, n]) => (n > 1 ? `${n}x ${w}` : w)).join(', ');
  addGo({
    id: game.def.id, mode: run.mode, lv: +game.ev.ctx.lv.toFixed(2), easy: !!game.ev.ctx.easy, nth: run.nth, end,
    sec: Math.round(game.time), pauses: k.pauses, feel: k.feel, words, jots: k.jots,
    fps: k.frames > 30 ? Math.round((k.frames * 1000) / k.ms) : 0, slow: k.slow, q: R.qualityName, ...more,
  });
}

function buttons(list) {
  const box = $('#res-buttons');
  box.innerHTML = '';
  list.forEach((b, k) => {
    const el = document.createElement('button');
    el.className = 'btn' + (k === 0 ? ' yellow' : '');
    el.innerHTML = b.text;
    el.onclick = () => { sound.click(); b.fn(); };
    if (k === 0) el.id = 'res-main';
    box.appendChild(el);
  });
}
// what to say about a lost go: how little was missing
function nearly(r, foe) {
  const last = r.of > 1 ? (r.kings === 1 ? 'Only one king was left' : `${r.kings} kings were left`) : r.stage === 1 ? `King ${foe} was on his last floor` : r.stage === 2 ? `King ${foe} was one floor down` : `King ${foe} did not budge`;
  return { title: r.stage === 1 || (r.of > 1 && r.kings === 1) ? 'So close!' : r.why === 'tower' ? 'Knocked down!' : 'Out of marbles!', line: last };
}
function showResult() {
  const { def, won, record } = run.last, r = run.last, foe = kingOf(def.id), before = coinCount();
  hud.visible(false); stick.enable(false);
  $('#res-coin').innerHTML = ''; $('#res-list').innerHTML = '';
  const no = won ? null : nearly(r, foe.name), left = r.lives === 3 ? ', and your tower still stands tall' : r.lives === 1 ? ', on your last drum' : '';
  let title = won ? 'You win!' : no.title, line = won ? `${r.shots === 1 ? 'One single shot' : shots(r.shots)}${left}` : no.line;
  $('#res-kicker').textContent = run.mode === 'castle' ? `${def.name} · ${roundName()}` : roundName();
  if (run.mode === 'castle') {
    if (won) {
      run.fails = 0; noteLost(def.id, run.tier, 0);
      if (run.tier < 3) {
        S.coins[def.id] = run.tier + 1; store();
        title = `${TIER_NAME[run.tier]} coin!`;
        $('#res-coin').innerHTML = coin(TIERS[run.tier], 'huge');
        setTimeout(() => sound.slam(true), 180);
      } else {
        title = S.crown[def.id] ? 'Champion!' : 'The crown is yours!';
        $('#res-coin').innerHTML = coin('crown', 'huge');
        if (!S.crown[def.id]) { S.crown[def.id] = 1; store(); setTimeout(() => sound.slam(true), 180); }
      }
      confetti();
    } else noteLost(def.id, run.tier, ++run.fails);
    const tier = S.coins[def.id] || 0, next = CASTLES[(CASTLES.indexOf(def) + 1) % CASTLES.length];
    const list = [{ text: !won ? 'Again' : tier < 3 ? `On to ${TIER_NAME[tier].toLowerCase()}` : S.crown[def.id] ? 'Play on' : 'On to the crown', fn: again }];
    if (won) list.push({ text: `Next<small>${next.name}</small>`, fn: () => startCastle(next.id) });
    buttons([...list, { text: 'Castles', fn: castles }]);
  } else if (won) {
    confetti();
    if (run.i < 2) {
      const next = kingOf(run.castles[run.i + 1]);
      title = run.i ? 'Into the final!' : 'Into the semi-final!';
      $('#res-list').innerHTML = `<div class="next"><img src="${next.face}" alt=""><span>Next: King ${next.name}<small>${castleById(run.castles[run.i + 1]).name}</small></span></div>`;
      buttons([{ text: 'Go on', fn: () => { run.i++; run.fails = 0; cupRound(); loadCastle(); } }]);
    } else buttons([{ text: 'The podium', fn: podium }]);
  } else {
    const list = [];
    if (run.again > 0) list.push({ text: 'Second try<small>one per cup</small>', fn: () => { run.again--; run.fails++; again(); } });
    list.push({ text: 'New cup', fn: startCup }, { text: 'Home', fn: home });
    if (!run.again) line += `<br>Out in the ${ROUND[run.i].toLowerCase()}`;
    buttons(list);
  }
  $('#res-title').textContent = title;
  $('#res-line').innerHTML = `${line}${record ? '<br><span class="badge">Your best ever</span>' : ''}`;
  newHat(before);
  show('result');
  sound.result(won ? 0 : 3, record);
}
// a new hat? say so on the result card, and put it on
function newHat(before) {
  const now = coinCount(), h = HATS.find((x) => x.need > before && x.need <= now);
  if (!h) return;
  $('#res-line').insertAdjacentHTML('beforeend', `<br><span class="badge" style="background:#8a55c9">New hat: ${h.name}!</span>`);
  S.hat = h.id; store();
  game.ev?.me?.setHat(h.id);
}

// the end of a cup: the winner and the last two kings on their drums
async function podium() {
  const mine = run, name = cupName(S.level), kings = [meAs(), kingOf(run.castles[2]), kingOf(run.castles[1])];
  show('none');
  confetti();
  S.level++; S.wins++; store();
  await game.ceremony(kings, `You win ${name.replace('The', 'the')}!`, 'King of the kitchen table');
  if (run !== mine) return;
  $('#res-kicker').textContent = name;
  $('#res-coin').innerHTML = coin('gold', 'huge');
  $('#res-title').textContent = 'Champion!';
  $('#res-line').textContent = `Next: ${cupName(S.level)}, with stronger kings`;
  $('#res-list').innerHTML = '';
  buttons([{ text: 'Next cup', fn: startCup }, { text: 'Home', fn: home }]);
  show('result');
}

// ---------- together ----------
const row = (c, place, text, extra = '') => `<div class="row${place ? '' : ' me'}"><span class="p">${place + 1}</span><img src="${c.face}" alt=""><span>${c.name}</span><span>${text}</span>${extra || '<span></span>'}</div>`;
function partyResult() {
  const { def, rows } = run.last, last = run.i >= run.castles.length - 1;
  hud.visible(false); stick.enable(false);
  rows.forEach((r, k) => { run.points[k] += r.value; });
  const all = rows.map((r, k) => ({ ...r, sum: run.points[k] })), now = [...all].sort((a, b) => b.value - a.value), sum = run.standing = [...all].sort((a, b) => b.sum - a.sum);
  const many = run.castles.length > 1, list = many ? sum : now;
  $('#res-coin').innerHTML = '';
  $('#res-kicker').textContent = def.name;
  $('#res-title').textContent = now.length > 1 && now[0].value === now[1].value ? 'A tie!' : `${now[0].c.name} wins!`;
  $('#res-line').textContent = '';
  $('#res-list').innerHTML = list.map((r) => row(r.c, list.findIndex((o) => (many ? o.sum === r.sum : o.value === r.value)), many ? `${r.sum}` : `${r.value} points`, many ? `<span class="pts">+${r.value}</span>` : '')).join('');
  buttons(last ? [{ text: 'The podium', fn: partyPodium }] : [{ text: 'Next castle', fn: () => { run.i++; loadCastle(); } }]);
  show('result');
  sound.result(0);
}
async function partyPodium() {
  const mine = run, all = run.standing, tie = all.length > 1 && all[0].sum === all[1].sum;
  show('none'); confetti();
  await game.ceremony(all.slice(0, 3).map((r) => r.c), tie ? 'A tie!' : `${all[0].c.name} wins!`, `${all[0].sum} points`);
  if (run !== mine) return;
  $('#res-kicker').textContent = 'Together'; $('#res-coin').innerHTML = coin('gold', 'huge');
  $('#res-title').textContent = tie ? 'A tie!' : `${all[0].c.name} wins!`; $('#res-line').textContent = '';
  $('#res-list').innerHTML = all.map((r) => row(r.c, all.findIndex((o) => o.sum === r.sum), `${r.sum} points`)).join('');
  buttons([{ text: 'Once more', fn: startParty }, { text: 'Home', fn: home }]);
  show('result');
}
function renderParty() {
  const box = $('#party-list');
  box.innerHTML = '';
  S.party.forEach((p, k) => {
    const d = document.createElement('div');
    d.className = 'member';
    d.innerHTML = `<button class="face-btn" style="background-image:url(${faceURL(p.look)})" aria-label="Pick a king"></button><span>${kingById(p.look).name}</span><label><input type="checkbox" ${p.easy ? 'checked' : ''}>easy</label><button class="x" aria-label="Remove" ${S.party.length < 3 ? 'style="visibility:hidden"' : ''}>✕</button>`;
    d.querySelector('.face-btn').onclick = () => {
      sound.click();
      // whoever already has that king gets this one's in exchange
      pickKing((id) => { const o = S.party.find((q) => q.look === id); if (o) o.look = p.look; p.look = id; store(); renderParty(); show('party'); }, p.look, 'party');
    };
    d.querySelector('input').onchange = (e) => { p.easy = e.target.checked; store(); };
    d.querySelector('.x').onclick = () => { sound.click(); S.party.splice(k, 1); store(); renderParty(); };
    box.appendChild(d);
  });
  $('#party-add').style.display = S.party.length >= 4 ? 'none' : '';
  for (const b of $$('#party-n button')) b.classList.toggle('on', +b.dataset.n === S.partyN);
}
$('#party-add').onclick = () => {
  sound.click();
  const used = S.party.map((p) => p.look);
  S.party.push({ look: KINGS.find((k) => !used.includes(k.id)).id, easy: false });
  store(); renderParty();
};
for (const b of $$('#party-n button')) b.onclick = () => { sound.click(); S.partyN = +b.dataset.n; store(); renderParty(); };

// ---------- castles, kings, options ----------
function castles() { run = null; hud.visible(false); sound.startMusic(); renderCastles(); show('castles'); }
function renderCastles() {
  $('#castles-total').textContent = coinCount() < CASTLES.length * 3 ? `${coinCount()} / ${CASTLES.length * 3}` : `${crownCount()} / ${CASTLES.length}`;
  const g = $('#castle-grid');
  g.innerHTML = '';
  for (const c of CASTLES) {
    const n = S.coins[c.id] || 0, b = document.createElement('button');
    b.className = 'castle-card' + (n >= 3 ? ' full' : '');
    b.innerHTML = `<img class="castle-pic" src="${castleURL(c.id)}" alt="" loading="lazy"><b>${c.name}</b><span class="coins">${TIERS.map((t, k) => coin(k < n ? t : '')).join('')}${n >= 3 ? coin(S.crown[c.id] ? 'crown' : 'crown none') : ''}</span><span class="best">${S.best[c.id] ? `best: ${shots(S.best[c.id])}` : ''}</span>`;
    b.onclick = () => { sound.ensure(); sound.click(); startCastle(c.id); };
    g.appendChild(b);
  }
}
let kingBack = 'home';
function pickKing(pick, now, from) {
  kingBack = from;
  const g = $('#king-grid');
  g.innerHTML = '';
  for (const k of KINGS) {
    const b = document.createElement('button');
    b.className = 'king' + (k.id === now ? ' on' : '');
    b.innerHTML = `<img src="${faceURL(k.id)}" alt="">${k.name}`;
    b.onclick = () => { sound.pick(); pick(k.id); };
    g.appendChild(b);
  }
  show('kings');
}
function renderOptions() {
  const now = { easy: S.easy, music: S.music, haptics: hapticsOn(), quality: S.quality, orient: S.orient };
  for (const seg of $$('[data-opt]')) for (const b of seg.children) b.classList.toggle('on', String(now[seg.dataset.opt]) === b.dataset.v);
  renderLog(); renderReset();
}

// ---------- start afresh ----------
let resetT = 0, sureOf = '';
function renderReset(said = '') {
  clearTimeout(resetT); sureOf = '';
  $('#reset-n').textContent = said || 'only your bests, or all you have won';
  $('#reset-buttons [data-v="best"]').textContent = 'Bests'; $('#reset-buttons [data-v="all"]').textContent = 'Everything';
  if (said) resetT = setTimeout(renderReset, 4000);
}
for (const b of $$('#reset-buttons button')) {
  b.onclick = () => {
    sound.click();
    const all = b.dataset.v === 'all';
    if (sureOf === b.dataset.v) { reset(b.dataset.v); if (all) renderHat(0); renderReset(all ? 'Done, a fresh start' : 'Done, all bests are gone'); return; }
    renderReset(all ? 'Coins, crowns, hats, cups and bests: tap again and they are gone' : 'Tap again and your bests are gone');
    sureOf = b.dataset.v; b.textContent = 'Sure?';
  };
}

// ---------- the game log ----------
const logDevice = () => `${IN_APP ? 'app' : 'web'} ${innerWidth}x${innerHeight} at ${devicePixelRatio.toFixed(2)}, ${R.qualityName}${S.quality === 'auto' ? ' (auto)' : ''}`;
const theLog = () => logText({ castles: CASTLES, device: logDevice(), coins: `${coinCount()} of ${CASTLES.length * 3}, crowns ${crownCount()}`, level: S.level });
const canSend = IN_APP || !!navigator.share;
let sayT = 0, sure = false;
function renderLog(said = '') {
  const n = logCount();
  clearTimeout(sayT); sure = false;
  $('#log-n').textContent = said || (n ? `${n} ${n === 1 ? 'go' : 'goes'} so far. Kept on this device until you send it` : 'every go you play, kept on this device');
  $('#log-clear').textContent = 'Clear';
  $('#log-send').style.display = canSend ? '' : 'none';
  for (const b of $$('#log-buttons button')) b.disabled = !n;
  if (said) sayT = setTimeout(renderLog, 4000);
}
// the app's own plugin first (TextSharePlugin.java): Android's web view does not always allow the clipboard
const native = (what, text) => window.Capacitor.nativePromise('TextShare', what, { text });
async function copyLog() {
  const text = theLog();
  let ok = false;
  if (IN_APP) try { await native('copy', text); ok = true; } catch (e) { /* the web way then */ }
  if (!ok) try { await navigator.clipboard.writeText(text); ok = true; } catch (e) { /* the old way then */ }
  if (!ok) {
    const a = document.createElement('textarea');
    a.value = text; a.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(a); a.select();
    try { ok = document.execCommand('copy'); } catch (e) { /* no luck */ }
    a.remove();
  }
  renderLog(ok ? 'Copied. Now paste it into a message' : 'This browser does not allow copying');
}
async function sendLog() {
  const text = theLog();
  try { if (IN_APP) await native('share', text); else await navigator.share({ title: 'Tabletop Towers log', text }); } catch (e) { if (e?.name !== 'AbortError') copyLog(); }
}
$('#log-copy').onclick = () => { sound.click(); copyLog(); };
$('#log-send').onclick = () => { sound.click(); sendLog(); };
$('#log-clear').onclick = (e) => {
  sound.click();
  if (sure) { clearLog(); renderLog(); return; }
  renderLog('Tap again to delete the whole log'); sure = true; e.currentTarget.textContent = 'Sure?';
};
for (const seg of $$('[data-opt]')) {
  for (const b of seg.children) {
    b.onclick = () => {
      sound.click();
      const k = seg.dataset.opt, v = b.dataset.v === 'true' ? true : b.dataset.v === 'false' ? false : b.dataset.v;
      if (k === 'haptics') setHaptics(v); else { S[k] = v; store(); }
      if (k === 'music') { sound.musicOn = v; if (v) sound.startMusic(); else sound.stopMusic(0.2); }
      if (k === 'quality') { quality = v; if (v === 'auto') Perf.forgetTier(); R.setRenderScale(1); R.setQuality(v === 'auto' ? Perf.autoTier(R) : v); perf.setAuto(v === 'auto'); }
      if (k === 'orient') orientation(v);
      renderOptions();
    };
  }
}
// Android app: the screen orientation, through the app's own plugin (OrientationPlugin.java), called on
// Capacitor's bridge directly since the game loads no Capacitor JavaScript
function orientation(mode) {
  if (!IN_APP) return;
  try { window.Capacitor.nativePromise('Orientation', 'set', { mode }).catch(() => {}); } catch (e) { /* ignore */ }
}
orientation(S.orient);

function confetti() {
  sound.play('popper');
  const box = $('#confetti');
  box.innerHTML = '';
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cols = ['#d8412f', '#2f6fc4', '#3f9a4e', '#ffc93c'];
  for (let i = 0; i < 70; i++) {
    const el = document.createElement('i');
    el.style.cssText = `left:${Math.random() * 100}%;background:${cols[i % 4]};animation-duration:${2 + Math.random() * 2}s;animation-delay:${Math.random() * 0.7}s;rotate:${Math.random() * 360}deg`;
    box.appendChild(el);
  }
}

// ---------- buttons and keys ----------
const tap = (id, fn) => { $(id).onclick = () => { sound.ensure(); sound.click(); fn(); }; };
tap('#btn-cup', startCup);
tap('#btn-castles', () => { renderCastles(); show('castles'); });
tap('#btn-party', () => { renderParty(); show('party'); });
tap('#btn-party-go', startParty);
tap('#btn-face', () => pickKing((id) => { S.king = id; store(); home(); }, S.king, 'home'));
tap('#btn-options', () => { renderOptions(); show('options'); });
tap('#hat-prev', () => renderHat(hatI - 1));
tap('#hat-next', () => renderHat(hatI + 1));
$('#btn-sound').onclick = () => { sound.ensure(); sound.setMuted(!sound.muted); renderHome(); };
$('#btn-fs').onclick = () => { if (document.fullscreenElement) document.exitFullscreen?.(); else document.documentElement.requestFullscreen?.().catch(() => {}); };
$('#screen-card').addEventListener('click', go);
function back() {
  sound.click();
  if (screen === 'kings' && kingBack === 'party') { show('party'); return; }
  home();
}
for (const b of $$('[data-back]')) b.onclick = back;
function togglePause() {
  if (screen === 'pause') { game.pause(false); show('none'); lastT = performance.now(); } else if (screen === 'none' && game.pause(true)) show('pause');
}
function quit() { logGo(`left: ${game.ev?.where}`); game.paused = false; game.state = 'done'; if (run?.mode === 'castle') castles(); else home(); }
tap('#btn-pause', togglePause);
tap('#btn-resume', togglePause);
tap('#btn-restart', () => {
  // a go given up counts as lost, once it has really begun
  if (run?.mode === 'castle' && game.time > 5) noteLost(run.castles[0], run.tier, ++run.fails);
  logGo(`started again: ${game.ev?.where}`); game.paused = false; again();
});
tap('#btn-quit', quit);

window.addEventListener('keydown', (e) => {
  const k = e.code;
  if (k === 'Escape' || k === 'KeyP') {
    if (screen === 'none' || screen === 'pause') togglePause();
    else if (k === 'Escape' && !busy) { if (screen === 'result' || screen === 'card') home(); else if (['castles', 'party', 'kings', 'options'].includes(screen)) back(); }
  }
  if (k === 'F3') { e.preventDefault(); perf.toggleOverlay(); }
  if ((k === 'Enter' || k === 'Space') && !e.repeat) {
    if (screen === 'card') { e.preventDefault(); go(); } else if (screen === 'result') { e.preventDefault(); $('#res-main')?.click(); }
  }
});
// Android app: the system back button. 'exit' sends the app to the background (MainActivity.java).
window.__ttBack = () => {
  if (screen === 'home') return 'exit';
  if (screen === 'none' || screen === 'pause') togglePause();
  else if (screen === 'card' || screen === 'result') home();
  else if (!['boot', 'loading'].includes(screen)) back();
  return 'ok';
};
window.addEventListener('resize', () => R.resize());
document.addEventListener('visibilitychange', () => { sound.asleep(document.hidden); if (document.hidden && screen === 'none') togglePause(); });

// ---------- main loop ----------
function frame(now) {
  requestAnimationFrame(frame);
  if (!perf.frameStart(now) || warming) return;
  const dtMs = now - lastT, dt = Math.min(0.1, Math.max(0, dtMs / 1000));
  lastT = now;
  // presses carry real timestamps: map them onto the game clock
  game.clockOffset = now / 1000 - game.time - dt;
  game.update(dt);
  const live = screen === 'none' && game.state === 'running';
  perf.frameDone(dtMs, live);
  if (live && game.track && dtMs < 250) { const k = game.track; k.frames++; k.ms += dtMs; if (dtMs > 34) k.slow++; }
}
window.addEventListener('error', (e) => addError(`${e.message} ${String(e.filename || '').split('/').pop()}:${e.lineno}`));
window.addEventListener('unhandledrejection', (e) => addError(e.reason?.message || e.reason));

// ---------- boot ----------
(async function boot() {
  try { await Promise.race([Promise.all([document.fonts.load('40px "Lilita One"'), document.fonts.load('700 16px Rubik')]), wait(1500)]); } catch (e) { /* fonts optional */ }
  const test = params.get('test'), id = params.get('castle');
  window.__tt = { game, R, stick, sound, perf, hud, S, CASTLES, KINGS, HATS, show, screen: () => screen, run: () => run, busy: () => busy, startCup, startCastle, startParty, castles, home, go, again, player, kingOf };
  if (test && id) {
    // checks and quick looks: ?test=1&castle=gate&lv=0 loads one castle and lets the script drive the clock. crash=3: Together
    const n = +(params.get('crash') || 0), lv = +(params.get('lv') || 0);
    run = { mode: n ? 'party' : 'castle', castles: [id], i: 0, fails: 0, tier: 0, lv, points: Array(n).fill(0) };
    await game.load(castleById(id), n ? KINGS.slice(0, n).map((k) => player(k.id)) : [meAs(), kingOf(id)], { lv, seed: +(params.get('seed') || 11), crash: !!n });
    await warmUp();
    show('none');
    game.start();
  } else await home();
  $('#boot').classList.add('done');
  window.__tt.step = (sec = 0) => { game.simulate(sec); R.render(); return game.time; };
  window.__tt.ready = true;
  if (test !== '1') requestAnimationFrame(frame);
})().catch((err) => {
  console.error(err);
  window.__bootFailed(String((err && err.message) || err));
});
