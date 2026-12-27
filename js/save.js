// What this device remembers: coins, records, the cup, the player's king and hat, the family and the options.
const KEY = 'tabletop-towers.v2';
const BLANK = {
  king: null, hat: 'none', coins: {}, crown: {}, best: {}, level: 1, wins: 0, bag: [],
  easy: false, music: true, quality: 'auto', orient: 'auto',
  party: [{ look: 'bruno', easy: false }, { look: 'flopsy', easy: true }], partyN: 3,
  lost: {}, since: 0,
};
// the number goes up when the old results cannot be compared any more: all records start anew then. Coins, hats and the
// cup stay
const SINCE = 2;
let data = null;
export function save() {
  if (!data) {
    data = JSON.parse(JSON.stringify(BLANK));
    try {
      const s = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (s && typeof s === 'object') for (const k of Object.keys(BLANK)) if (s[k] != null && Array.isArray(s[k]) === Array.isArray(BLANK[k])) data[k] = s[k];
    } catch (e) { /* no storage: play without */ }
    data.king = data.king || 'bruno';
    if (data.since !== SINCE) { data.best = {}; data.since = SINCE; store(); }
  }
  return data;
}
export function store() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* ignore */ } }

// start afresh: only the records ('best'), or everything that was won. The king, the family, the options and the game log stay
export function reset(what) {
  const d = save(), blank = JSON.parse(JSON.stringify(BLANK));
  for (const k of what === 'best' ? ['best'] : ['best', 'coins', 'crown', 'hat', 'level', 'wins', 'bag', 'lost']) d[k] = blank[k];
  store();
}

// a crown for every castle won in the champions' round
export const crownCount = () => Object.keys(save().crown).length;
export const coinCount = () => Object.values(save().coins).reduce((a, b) => a + b, 0);
// the fewest shots a castle has fallen to. -> true when it beats the record (a first result is one too, but not to shout about)
export function offerBest(id, shots) {
  const b = save().best, cur = b[id];
  if (cur && shots >= cur) return false;
  b[id] = shots;
  store();
  return !!cur;
}

// goes lost in a row at the round a castle is on: the king eases off, also after a break
export const lostGoes = (id, tier) => { const l = save().lost[id]; return l && l.tier === tier ? l.n : 0; };
export function noteLost(id, tier, n) { if (n) save().lost[id] = { tier, n }; else delete save().lost[id]; store(); }

// The cups, one after the other: each win opens the next, with stronger kings
export const CUPS = ['The Egg Cup', 'The Tea Cup', 'The Coffee Cup', 'The Cocoa Cup', 'The Soup Cup', 'The Sunday Cup', 'The Birthday Cup', 'The Winter Cup', 'The Royal Cup', 'The Golden Cup'];
export const cupName = (n) => (n <= CUPS.length ? CUPS[n - 1] : `${CUPS[CUPS.length - 1]} ${n - CUPS.length + 1}`);
export const cupLv = (n) => Math.min(3.6, (n - 1) * 0.4);

// Hats, each opened by a number of coins
export const HATS = [
  { id: 'none', name: 'No hat', need: 0 },
  { id: 'party', name: 'Party hat', need: 1 },
  { id: 'bobble', name: 'Bobble hat', need: 3 },
  { id: 'chef', name: 'Cook\'s hat', need: 6 },
  { id: 'cowboy', name: 'Cowboy hat', need: 9 },
  { id: 'bunny', name: 'Bunny ears', need: 12 },
  { id: 'top', name: 'Top hat', need: 16 },
  { id: 'propeller', name: 'Propeller cap', need: 20 },
  { id: 'viking', name: 'Viking helmet', need: 24 },
  { id: 'unicorn', name: 'Unicorn horn', need: 28 },
  { id: 'duck', name: 'Duck on the head', need: 32 },
  { id: 'king', name: 'Golden crown', need: 36 },
];
