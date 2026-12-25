# How the sound was made

Everything in `audio/`, `js/data/sounds.js` and `js/data/jingles.js` comes out of this folder. Python 3.10 with numpy,
scipy and soundfile, plus ffmpeg; run from here.

| What | How |
|---|---|
| Effects, instrument notes, loops, rooms, credits | `python -E tools/sounds.py ../.. [fx inst loops amb credits]` |
| Music | `python -E scores/NAME.py --encode ../..` with menu, battle, feast or jingles |

- **Sources.** Freesound previews under CC0 and the Versilian Community Sample Library (CC0). `raw/**/*.json` keeps the
  source and licence of each; the recordings themselves are not in git (`tools/fs_search.py --get` fetches them again).
- **Effects.** The table `FX` in `tools/sounds.py` lists every take: recording, start, length and, where it helps, the
  speed. Some takes are layered (a list of recordings with a delay and a level each): the collapsing castles, the heavy
  wood, the piggy bank, the jelly. Each take starts at the first sample of its hit and fades out over its last part.
- **Loops** (`wind` for the draught, `rattle` for the toy train, `sails` for the windmill) are stored twice in a row, so
  any window of one loop is seamless wherever the decoder starts. Single knocks and creaks (`shots`) are laid over the
  loop and run round its end.
- **Rooms** (`kitchen`, `kitchenNight`, `december`) hold one loop plus two seconds, and the game fades from copy to copy.
- **Music.** The game's own tunes, written as scores in Python for a toy band (`scores/toyband.py`): recorder,
  xylophone, glockenspiel, kalimba, strumstick, harp, clarinet, horn, bassoon, plucked basses, small drums. The scripts
  check every note against the render. A file holds one loop and its reverb; the game starts the next copy exactly one
  loop later (`SONG_LOOPS` in `js/samples.js`; it follows from tempo and bars, the script prints it).

| Tune | Key, tempo | Loop | Where |
|---|---|---|---|
| `menu`, "The Kitchen Table Castle" | F major, 112 bpm, 32 bars | 68.57 s | menus: a small proud march; the bassoon winks in the rest of the motif |
| `battle` | D dorian, 126 bpm, 32 bars | 60.95 s | duels: on tiptoe, then bold in F; nothing above A5 |
| `feast` | G with an F major chord, 6/8 (88 dotted quarters), 48 bars | 65.45 s | duels: a renaissance dance |
| `jingles` | F major, 126 bpm | | win, place, lose, record, podium, all from the menu motif |

## Levels
Set in `js/samples.js`, measured, not judged by ear. Short sounds: energy weighted like a phone speaker (`loud` in
`js/data/sounds.js`; nothing under 250 Hz, a little more above 1.5 kHz). Hits on the castle lie between -30 and -35, a big
collapse and the pan's perfect hit (`gong`) are the loudest at -28, small things and the cat's paw at -36 to -40.
Music and rooms: LUFS (tunes -17, kitchen -29 before the game's own gain); loops: `loud` per second.
