# Tabletop Towers

Block castles and spoon catapults on the kitchen table, for one thumb: twelve castles, a stuffed king on each, and
yours on three toy drums with a frying pan in its paw. Pull back and let go to bring his castle down; tap when the ring
closes to bat away what he sends back. After the old Atari ST classic Ballerburg. Sibling of
[Tabletop Turbo](https://github.com/DrAndiB/TabletopTurbo) and [Tabletop Trials](https://github.com/DrAndiB/TabletopTrials).

## Play
- **The Cup**: three kings, one after the other, about two minutes. Win and the next cup opens, with stronger kings.
  One second try per cup.
- **Castles**: every castle on its own. Win the bronze round to open silver, then gold, then the champions' round,
  which is worth a crown. "Again" is back at the start within a second. Coins open hats.
- **Together**: two to four players hand one phone round and shoot at the same castle in turn, three shots each: a
  point for every block that falls and ten for the king. "Easy" gives small hands a longer line to aim by.

A duel goes shot by shot. You have a handful of marbles; he bats away whatever flies straight at him, so hit what he
stands on. Then he shoots: a good tap bats his ball away, a perfect one sends it back into his castle, and a miss
costs one of your three drums.

| Castle | The idea |
|---|---|
| The Gate | Knock the legs from under him. |
| The Wall | Toy bricks in front: over them, or through them? |
| The Dominoes | Push over the first one. Where one is missing, push again behind the gap. |
| The Piggy Bank | Walls too thick for a marble. Smash the pig: there are big ones in it. |
| The Windmill | The sails turn in front of him. Let go at the right moment. |
| The Shoebox | He sits inside. Shoot through the window. |
| The Seesaw | Land it on the end that is up, and off he flies. |
| The Toy Train | His tower goes for a ride. Aim ahead of it. |
| The Jelly | Whatever hits the jelly comes back. |
| The Draught | Somebody left the window open. Aim against the wind. |
| The Cat | A tower nothing can move, and a bell that wakes the cat behind it. |
| The Three Kings | Three towers of gingerbread, and all three kings have to come down. |

Touch, mouse or keys: hold space to pull, the arrows aim to the side, space bats; Escape pauses. It plays upright and
sideways. **Game log** (in the options): the game notes every go on the device, with every shot, every tap and the
frame rate. Nothing is uploaded. Copy or send it to whoever works on the game, and it can be tuned to how you really
play. **Reset** (also in the options) clears your bests, or everything you have won. There is an Android app too: the same game in a Capacitor wrapper, see [`app/README.md`](app/README.md).

## How it is meant to feel
1. One thumb and one idea per castle, clear after the first try.
2. Ten to forty seconds a duel, and no waiting for a computer's turn: his shot is your move too.
3. Safe is easy, greedy is better: a good tap keeps your tower, a perfect one is a free shot.
4. Losing by a little ("He was on his last floor"), and back at the start at once.

## Run it locally
No build step. Serve the folder and open it in a browser:

```powershell
python _dev/tools/serve.py 8171 .
# then open http://localhost:8171/
```

## Under the hood
- three.js r186 as a single local ES module bundle and [Rapier](https://rapier.rs/) 0.21 for the physics (both in
  `vendor/`), plain ES modules, no framework.
- `js/castles/index.js` holds the castles: what stands where, what moves by itself. `js/rules/` holds the rules and the
  physics on a fixed 120 Hz step, without any pictures, so scripted players can measure them in Node. `js/stages/` draws
  it all: `duel.js` the go itself, `pieces.js` the blocks, `king.js` the kings, `kitchen.js` the room. How to add a
  castle: `_dev/CASTLE_GUIDE.md`.
- Presses carry their real timestamps, so timing does not depend on the frame rate.
- Kings, blocks, furniture and the rest are modelled with Blender scripts (`_dev/models`) and loaded from
  `models/*.props` by `js/models.js`. They carry no textures: colour and material are stored per vertex, wood grain
  and fur are worked out in the shader.
- Sound: recorded effects and rooms, and our own tunes played by a toy band (`js/samples.js`, `audio/`, sources in
  `audio/CREDITS.md`, made with `_dev/sound`). `js/audio.js` has a synthesised stand-in for every recording that is
  missing or not loaded yet.
- "Auto" picks the picture quality and lowers it if frames drop.

## Checks
- `node _dev/tools/checks/bots.mjs`: four scripted players at every castle and level: how often they win, in how many
  shots and seconds. `node _dev/tools/checks/calm.mjs`: do all castles stand by themselves?
  `tricks.mjs`: does each castle's trick do what its card says? `party.mjs`: points per shot in Together.
- `python _dev/tools/flow.py 412x892 out cup`: plays a whole cup in real time and takes a picture of every screen (also
  `party`, `castle:<id>`). `python _dev/tools/drive.py`: moves the clock by script and takes pictures.
- `python _dev/tools/pictures.py`: takes the little pictures for the menus from the game itself.

These use Playwright with Edge and need `serve.py` running.

## Credits and licences
- [three.js](https://threejs.org/) r186, MIT licence (`vendor/LICENSE-three.txt`).
- [Rapier](https://rapier.rs/) 0.21 by Dimforge, Apache licence 2.0 (`vendor/LICENSE-rapier.txt`).
- Fonts [Lilita One](https://fonts.google.com/specimen/Lilita+One) and [Rubik](https://fonts.google.com/specimen/Rubik),
  SIL Open Font License (`fonts/LICENSE-*.txt`).
- Recordings: see `audio/CREDITS.md`.
- Inspired by Ballerburg (Eckhard Kruse, 1987). The first version of this game, a siege for two with pocket money and a
  swap shop, is on the `main` branch.

## Publishing to the website
Run the checks, commit and push, then copy the game into the website repo without the developer files (PowerShell, with
`DrAndiB.github.io` checked out next to this repo):

```powershell
robocopy . ..\DrAndiB.github.io\demos\tabletop-towers /MIR /XD .git .github _dev app node_modules out /XF README.md .gitignore .gitattributes
```
