"""The jingles in F, 126 bpm, all from the motif of the march in menu.py; the toy band with two trumpets and a tuba; every
one starts on the beat. Original.
  win     the motif rushed upwards, a cadence, and the bassoon's wink        place   the motif once, a short friendly turn
  lose    the motif sinking, soft, then two steps up again (try again)       record  a new best: glockenspiel run
  podium  the whole march: eight bars, everybody in
One file, audio/music/jingles.mp3; the places go to js/data/jingles.js.   python -E scores/jingles.py [--encode ../..]"""
from toyband import *
import json
# bar: 0-2 win, 4-5 place, 7-8 lose, 10-11 record, 13-20 podium
CH = ['F', 'Bb C', 'F', 'F', 'F', 'C F', 'F', 'Dm Bb', 'F', 'F', 'F', 'F', 'F', 'F', 'F', 'Bb', 'F', 'Gm', 'C7', 'Bb C', 'F', 'F', 'F', 'F']
B = Band('jingles', 126, 24, CH, target=-15, scale={5, 7, 9, 10, 0, 2, 4}, seed=4); B.flats = True
WIN = ["C5:.5' F5:.75 F5:.25 F5:.5' G5:.5' A5:.5' C6:1!", "D6:1! Bb5:.5' D6:.5' C6:.5' A5:.5' G5:.5' E5:.5'", "F5:.5' A5:.5' F6:1! r:2"]
PLC = ["C5:.5' F5:.75 F5:.25 F5:.5' G5:.5' A5:1.5", "G5:.5' A5:.5' G5:.5' E5:.5' F5:1.5! r:.5"]
LOS = ['A4:1 F5:.75 E5:.25 D5:1 Bb4:1', "A4:.5' C5:.5' F5:1.5 r:1.5"]
REC_ = ['C6:.25 F6:.25 A6:.25 C7:.25 D7:.25 C7:.25 F7:.5 C7:2']
POD = ["C5:1! F5:.75 F5:.25 F5:1 G5:1", 'A5:1.5! G5:.5 F5:1 C5:1', 'Bb5:1! Bb5:.75 A5:.25 G5:1 Bb5:1', 'A5:1.5 F5:.5 C5:2', 'D5:1 G5:.75! G5:.25 G5:1 A5:1', 'Bb5:1.5! A5:.5 G5:1 E5:1', "D6:1! Bb5:.5' D6:.5' C6:.5' A5:.5' G5:.5' E5:.5'", "F5:.5' F5:.25' F5:.25' F5:2.5! r:.5"]
tp = B.part('tp', 'muse:tpt', -17, send=.22, width=.5); rec = B.part('rec', REC, -20, send=.2, width=.4, pan=.15); xyl = B.part('xyl', XYL, -20, send=.14, width=.5, pan=-.2); glk = B.part('glk', GLK, -21, send=.25, width=.5, pan=.3)
cl = B.part('cl', 'muse:cl', -19, send=.2, width=.4); bn = B.part('bn', 'muse:bn', -20, send=.14, width=.4, pan=-.2); hn = B.part('hn', 'muse:hn', -22, send=.2, width=.5); tb = B.part('tba', 'muse:tba', -21, send=.1, width=.4); strum = B.part('strum', STRUM, -24, send=.1, width=.8, pan=.3); dr = B.part('dr', 'kit:toy', -20, send=.12, width=.7)
B.tune(tp, 0, WIN, 96, shift=-12); B.tune(rec, 0, WIN, 94); B.tune(xyl, 0, WIN, 92)
B.tune(rec, 4, PLC, 92); B.tune(xyl, 4, PLC, 88); B.tune(cl, 7, LOS, 84); B.tune(glk, 10, REC_, 92); B.tune(xyl, 10, REC_, 84, shift=-12)
B.tune(tp, 13, POD, 98); B.tune(rec, 17, POD[4:], 88); B.tune(glk, 17, crisp(POD[4:]), 80, shift=12); B.tune(bn, 2, ["r:2.5 C3:.5' F2:.5' r:.5"], 96); B.tune(bn, 8, ["r:2.5 C3:.5' F3:.5' r:.5"], 80)
def stab(t, d, sym, v=96):
    r = B.bass_root(sym, 41); tb.add(t, d, r - 12 if r > 47 else r, v); [hn.add(t, d, m, v - 8) for m in voicing(sym, 60, 3)[-2:]]
for t, d, sym in B.chords:
    b = int(t // 4)
    if b in (0, 1, 4) or 13 <= b < 20:
        r = B.bass_root(sym, 41); f = r + 7 if r + 7 < 53 else r - 5
        for k in range(int(d)):
            tb.add(t + k, .5, r if k % 2 == 0 else f, 92, ['staccato']); [hn.add(t + k + .5, .25, m, 76, ['staccato']) for m in voicing(sym, 60, 3)[-2:]]
            for m in voicing(sym, 66, 4): strum.add(t + k + .5, .3, m, 84)
stab(9, 1, 'F'); stab(20, 1.5, 'C', 78); stab(22, 1.5, 'F', 84); stab(81, 2.5, 'F', 100)
for m in voicing('F', 66, 4): strum.add(9, 1.2, m, 88); strum.add(22, 1.5, m, 78); strum.add(33, 1.5, m, 70)
for b in (0, 1, 4) + tuple(range(13, 20)): B.pattern(dr, b, 'x...o...x...o...', KICK, 94); B.pattern(dr, b, '..x...x...x.x.xx' if b in (1, 16, 19) else '..x...x...x...x.', SNARE, 78)
for t in (9, 81): B.hit(dr, t, CRASH, 72); B.hit(dr, t, KICK, 98)
for t in (0, 16, 52, 68): B.hit(dr, t, TRI, 84)
if __name__ == '__main__':
    main, _ = B.layer(B.main); main = limit(bright(main), 12); beat = 60 / 126; pos = .2; pad = np.zeros((round(.2 * SR), 2)); out = [pad]; P = {}; pre = round(PRE * SR)
    for name, a, sec, lv in (('win', 0, 5.6, -15), ('place', 16, 4.0, -16), ('lose', 28, 4.0, -19), ('record', 40, 2.4, -17), ('podium', 52, 17.4, -15)):
        i = max(0, pre + round(a * beat * SR) - 600); y = main[i:i + round(sec * SR)].copy(); k = round(.8 * SR); y[-k:] *= (np.cos(np.linspace(0, np.pi / 2, k)) ** 2)[:, None]; y[:200] *= np.linspace(0, 1, 200)[:, None]
        y *= db(lv - lufs(y)); pk = np.abs(y).max(); y *= min(1, .89 / pk); P[name] = [round(pos, 3), round(len(y) / SR, 3)]; out += [y, pad]; pos += len(y) / SR + .2
        print(f'{name}: {lufs(y):.1f} LUFS, peak {20 * np.log10(np.abs(y).max()):.1f} dBFS, phone speaker {rms(phone(y)):.1f} dB')
    print('missing notes', getattr(B, 'miss', 0)); x = np.concatenate(out); o = os.path.join(B.out, 'jingles.wav'); sf.write(o, x, SR, subtype='PCM_16')
    if '--encode' in sys.argv:
        g = sys.argv[sys.argv.index('--encode') + 1]; d = os.path.join(g, 'audio', 'music', 'jingles.mp3'); os.makedirs(os.path.dirname(d), exist_ok=True)
        subprocess.run([FF, '-v', 'error', '-y', '-i', o, '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '112k', d], check=True); print('wrote', os.path.getsize(d) // 1024, 'KB')
        open(os.path.join(g, 'js', 'data', 'jingles.js'), 'w', encoding='utf-8', newline='\n').write('// Written by _dev/sound/scores/jingles.py: [start, length] in audio/music/jingles.mp3\nexport default ' + json.dumps(P) + ';\n')
