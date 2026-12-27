# Tabletop Towers: how to build a castle

A castle is one entry in `js/castles/index.js`: which pieces stand where, what moves by itself, and where a clever player
would aim. Pieces of a kind that is already there need no pictures of their own.

## What makes a good one
- One idea, clear from the picture on the card. If the card needs a third sentence, the castle is too clever.
- The king is never the target (he bats away what flies at him): it is what he stands on.
- People aim at the foot of a tower, not under the king's feet. The legs from `tower()` therefore slide out when a marble hits
  them (`loosen` in `js/rules/duel.js`): a low shot should be worth about half a high one.
- A hit must do something worth watching, even a poor one. A shot that changes nothing feels like a bug.
- He comes down in one good shot, two or three ordinary ones. From silver on the same idea gets a little harder, not
  another idea.
- Every castle stands by itself: `node _dev/tools/checks/calm.mjs`.

## Units, axes
- 1 unit = 1 cm. The player shoots along +x: his spoon is at x = 0, the castle's middle at x = 125 (`X0`). y is up, the
  table is y = 0, z goes to the player's right. The table is 112 wide (z ±56) and ends at x = 225.
- In `build(b, lv, r)`: `d` is the depth from the castle's middle (minus is towards the player), `y` the underside.
- An upright phone shows about z ±28 at the castle.

## The entry
```js
const gate = {
  id: 'gate', name: 'The Gate', goal: 'Bring the king down off his gate',
  how: [{ g: 'pull', text: '…' }, { g: 'tap', text: '…' }],     // what the card says; g picks the little finger animation
  bag: 1,              // so many marbles more than usual
  alone: true,         // too few blocks to be fun for points: not in Together
  catapult: -1,        // his spoon stands on the left
  dots: 0.75,          // a shorter line to aim by
  build(b, lv, r) {},  // lv 0 (bronze) to 3 (champions), down to -0.4 after lost goes; at([a, b, c, d], lv) picks a number
  spot(D) {},          // { h, z, x? }: where the scripted players aim
  tip(D, last) {},     // what to say after two shots that did nothing ('' for nothing)
  clear(D, throw) {},  // may they let go now? (windmill, jelly)
};
```
- `b.box(kind, [deep, high, wide], d, y, z, more)`, `b.rod(kind, r, h, d, y, z, more)`, `b.king(d, y, z)`, `b.piece(…)` for
  anything else, `b.tick((dt, still) => …)` for what moves by itself (`still`: the castle is settling, do not start yet).
- `stuff` is what it is made of (`js/rules/world.js`): wood, firm, heavy (`solid(lv)` picks one of these), brick, card, china, sugar, ginger, wool, glass …
- `onHit(other, duel)` on a piece: what happens when something touches it. `duel.say('word', …)` tells the picture, which
  answers in `on_word` in `js/stages/duel.js`.
- A new kind of piece gets its looks in `js/stages/pieces.js`: an entry in `LOOK` (many alike, drawn together) or a
  `make_kind` (one of its own).

## Measuring it
First of all: does the trick work? `node _dev/tools/checks/tricks.mjs gate` hits `spot(D)` almost exactly and never bats. If
the king stays up, or the spot is out of reach, the card promises something the castle does not do. The win rates do not show
that: the scripted players also win with balls they bat back.

`node _dev/tools/checks/bots.mjs gate 0,1,2,3 40` plays 40 goes each with a casual, a decent, a good and a "real" player (built from the
first two game logs: taps very well, but is far off beyond the end of the dotted line). "by return" is the share of wins with a
ball batted back: it should stay well below half, or tapping beats aiming. Aim for
about 95 / 100 / 100 % at bronze, 75 / 90 / 95 at silver, 60 / 80 / 90 at gold and 50 / 70 / 85 for champions, in one to
three shots. `node _dev/tools/checks/party.mjs gate` shows the points a shot brings in Together. Then take its picture: `python _dev/tools/pictures.py castles`.

## The game log
`js/log.js` keeps one line per go; `jot('…')` adds to it. Raise `RULES` there whenever scoring, timing, marbles or castles
change, so that old and new goes are not mixed up. People tap late and aim low: believe the log, not the bots.
