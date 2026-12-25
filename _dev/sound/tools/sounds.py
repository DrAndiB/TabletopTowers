"""Build every recorded sound of the game except the music: python -E tools/sounds.py GAME_DIR [fx inst loops amb credits]

  audio/fx.mp3          one mono file with all short sounds; the cuts go to js/data/sounds.js
  audio/inst.mp3        single notes of four instruments (VCSL, CC0) that the game plays itself
  audio/loops/*.mp3     wind, rattle, sails: each a seamless loop stored twice (any window of one length is seamless)
  audio/amb/*.mp3       one background per room: loop + 2 s, the game crossfades the copies
  js/data/sounds.js     the numbers for js/samples.js
Sources: raw/<group>/<id>.mp3 from Freesound (CC0 only, fetch with fs_search.py), and vcsl: files.
A take is (source, start in s, length in s[, speed]); by default it is cut at the very start of the hit near that time.
A list is a take in layers: [take, (seconds later, dB against the first, take), ...]
"""
import glob, json, os, re, subprocess, sys, numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from scipy.signal import butter, sosfilt
from scipy.ndimage import uniform_filter1d
from hit_scan import load, env, SR, FF
import vcsl
LAB = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
V = 'vcsl:'

# hp / lp: filters in Hz; soften: dB by which peaks are rounded off; free: keep the take as cut (sounds that swell); tail: part of the take that fades out
RS = V + 'Struck Membranophones/Snare Drum, Rope Tension/Hi|vl'
FX = {
    # wood
    'wood': dict(soften=4, hp=250, lp=9000, takes=[(883788, 2.572, .2), (883789, 6.137, .2), (883788, 10.407, .2), [(640602, 7.924, .1), (0, -3, (475273, 12.335, .16))], [(640602, 8.997, .16), (0, -3, (475273, 10.225, .16)), (0, -8, (883788, 4.724, .12))]]),
    'woodbig': dict(soften=3, hp=110, lp=7000, takes=[[(475273, 28.292, .32, .75), (0, 0, (640602, 7.924, .16, .6)), (0, -5, (883789, 6.137, .25, .6))], [(475273, 10.225, .32, .75), (0, 0, (640602, 8.997, .28, .6)), (0, -5, (883788, 10.407, .25, .65))],
                                                      [(475273, 16.129, .32, .7), (0, 0, (640602, 2.728, .28, .6)), (0, -5, (883788, 2.572, .25, .6))]]),
    'crash': dict(soften=4, hp=130, lp=9000, tail=.3, takes=[[(478238, 1.56, 1.05), (.0, -3, (620026, .45, .95))], [(478238, .02, .85), (.05, -2, (749304, 10.93, 1.05))],
                                                            [(395677, 7.46, .95), (.04, -2, (749304, 1.66, 1.45))], [(478238, 8.13, .75), (.03, -2, (749304, 4.75, 1.25))]]),
    'crashbig': dict(soften=5, hp=90, lp=8500, tail=.35, takes=[[(746613, 8.56, 1.65), (0, 1, (478238, 1.56, 1.1, .8)), (.3, -2, (395677, 7.46, 1.3, .85)), (0, -3, (475273, 28.292, .3, .6))],
                                                               [(749304, 13.72, 1.95), (0, 1, (620026, .45, .95, .75)), (.45, -1, (478238, 6.6, 1.1, .85)), (.02, -3, (475273, 12.335, .3, .6))]]),
    'tumble': dict(soften=2, hp=200, takes=[(475273, 12.130, .45), (475273, 4.097, .42), (475273, 8.122, .42), (475273, 10.104, .4)]),
    'domino': dict(soften=3, hp=250, lp=9000, takes=[(439454, .10, .55), (439454, 1.2, .5), (326470, .518, .7)]),
    'spoon': dict(soften=3, hp=140, lp=9000, takes=[[(829247, .67, .3), (0, -2, (873217, .03, .5))], [(829247, 4.28, .3), (0, -2, (478730, .04, .5, 1.25))], [(640602, 7.924, .1), (0, -1, (873217, .03, .55, .8))]]),
    'creak': dict(free=1, hp=200, lp=7000, takes=[(504137, .01, .4), (676987, .08, .42)]),
    # the glass marbles
    'glass': dict(soften=4, hp=300, takes=[[(639754, .065, .3), (0, -3, (640602, 7.924, .1))], [(628994, 2.87, .185), (0, -4, (639754, .575, .25))], [(639754, 1.95, .24), (0, -4, (640602, 8.997, .16))], [(628994, .43, .235), (0, -4, (639754, 1.045, .25))]]),
    'roll': dict(free=1, hp=180, lp=8000, tail=.65, takes=[(707545, 5.22, 1.25), (707545, 7.25, 1.25)]),
    # metal
    'clang': dict(soften=3, hp=250, tail=.8, takes=[(530828, 1.48, .4), (530828, 4.51, .42), (873858, .115, .4)]),
    'gong': dict(soften=3, hp=180, tail=.7, takes=[[(202009, .09, 1.4), (0, -5, (530828, 1.48, .6))], [(201998, .41, 1.4), (0, -5, (530828, 4.51, .6))]]),
    'lid': dict(soften=3, hp=350, tail=.6, takes=[(741357, .14, .5), (157155, 8.889, .55), [(741357, .14, .5, .84), (.11, -5, (741357, .14, .4, .92))]]),
    'coin': dict(soften=2, hp=400, takes=[(63524, .199, .8)]),
    'coins': dict(soften=3, hp=350, tail=.3, takes=[(621103, 2.24, 1.1), (621103, .06, 1.15)]),
    'cap': dict(soften=4, hp=500, lp=9000, takes=[(578870, .261, .5), (578870, 6.040, .45), (578870, 9.391, .45), (816751, .273, .5)]),
    'bellring': dict(soften=2, hp=300, tail=.6, takes=[(765637, .4, 1.5), (221515, .25, 1.5)]),
    # the player's things
    'drum': dict(soften=3, hp=110, takes=[[(545515, 4.172, .45), (0, -1, (RS + '4_rr1', 0, .5))], [(545515, 12.647, .45), (0, -2, (RS + '4_rr2', 0, .5))], [(403621, 8.118, .5), (0, -1, (RS + '3_rr1', 0, .5))]]),
    'smash': dict(soften=3, hp=200, tail=.3, takes=[[(338018, .07, 1.0), (.28, -5, (621103, .06, 1.2))], [(186363, 2.72, 1.15), (.35, -5, (403574, 4.6, .85)), (1.0, -10, (621103, 5.48, .75))]]),
    'cardbox': dict(soften=3, hp=90, lp=6000, takes=[(465450, 1.6, .4), (411678, 1.02, .4), (465450, 4.14, .4)]),
    'book': dict(soften=3, hp=80, lp=7000, takes=[(836521, 1.24, .5), (729104, 1.76, .45), (729104, 2.64, .45)]),
    'jelly': dict(soften=2, hp=120, lp=6000, free=1, tail=.4, takes=[[(542195, .0, .75, 1.35), (.0, -5, (593990, .2, .3))], [(542195, .0, .8, 1.15), (.02, -5, (593990, 8.84, .26))], [(542195, .0, .65, 1.6), (.0, -5, (593990, 2.76, .24))]]),
    'biscuit': dict(soften=3, hp=200, takes=[[(660866, 20.966, .12), (.01, 0, (443469, .64, .27))], [(660866, 2.54, .26), (.02, -2, (257443, 2.81, .3))], [(660866, 16.545, .2), (.03, 0, (443469, .725, .2))]]),
    'sugar': dict(soften=3, hp=300, lp=7000, takes=[(558204, .28, .65), (629982, .1, .9)]),
    'train': dict(free=1, hp=200, tail=.25, takes=[(V + 'Edge-blown Aerophones/Train Whistle, Toy|TrainLow_Double', 0, 1.35), (V + 'Edge-blown Aerophones/Train Whistle, Toy|TrainMed_Short', 0, .6)]),
    # soft and alive
    'plush': dict(soften=2, hp=80, lp=3000, takes=[[(627330, 31.885, .35), (0, -4, (728541, .08, .42))], [(627330, 41.49, .3), (.01, -3, (872227, .08, .3, 1.1))], [(627330, 22.48, .35), (.005, -4, (728541, .08, .42, 1.15))]]),
    'pillow': dict(soften=2, hp=70, takes=[(108521, 2.760, .5), (449443, 1.460, .4), (449443, 9.412, .4), (582114, .198, .5)]),
    'squeak': dict(free=1, hp=400, lp=8000, tail=.2, takes=[(24729, .08, .55), (595075, 3.86, .6), (468443, 0, .44)]),
    'meow': dict(free=1, hp=250, tail=.2, takes=[(728095, 3.43, .8), (110011, .16, .8), (412017, .28, .8)]),
    'purr': dict(free=1, hp=90, lp=7000, tail=.25, takes=[(656500, .92, 1.6)]),
    'swipe': dict(free=1, hp=350, lp=8000, takes=[(391448, .575, .2), (391448, 6.87, .24), (391448, 9.75, .24)]),
    'whoosh': dict(free=1, hp=150, takes=[(427979, t - .12, .55) for t in (.285, 1.327, 2.330, 4.701, 9.205, 11.442)]),
    # small things
    'pop': dict(soften=5, hp=180, takes=[(415125, 0, .32), (563197, .02, .3), (178475, .08, .085)]),
    'twang': dict(soften=2, hp=120, takes=[(873217, .03, 1.1), (478730, .04, 1.2)]),
    'boing': dict(free=1, hp=150, takes=[(543641, .14, .75)]),
    'cork': dict(soften=2, hp=250, takes=[(622150, .116, .24), (757257, .035, .2), (202230, .195, .3)]),
    'popper': dict(soften=3, hp=120, takes=[(26349, .065, .45)]),
    'card': dict(soften=2, hp=250, takes=[(84322, .498, .32)]),
    'click': dict(soften=4, hp=400, takes=[(V + 'Struck Idiophones/Woodblock|wood_click_mp', 0, .09)]),
    'block': dict(soften=3, hp=300, takes=[(V + 'Struck Idiophones/Woodblock|wood_click_f_rr1', 0, .2)]),
}
# Loops: steady stretches of a recording joined by crossfades (keep: with its own ups and downs); shots [(source, start, length, at s, dB against the loop)], around the seam too
LOOPS = {
    'wind': dict(segs=[(454092, 8.0, 6.0)], xf=.8, hp=120, lp=5000),
    'rattle': dict(segs=[(850301, 4.25, 2.65)], xf=.25, hp=180, lp=7000, keep=1, shots=[(640602, t, .1, at, lv) for t, at, lv in ((3.731, .15, 5), (7.117, .29, 3), (4.669, 1.35, 5), (9.963, 1.49, 3))]),
    'sails': dict(segs=[(454092, 14.0, 5.2)], xf=.8, hp=200, lp=5000, shots=[(320144, .05, 1.05, .0, 7), (320144, .05, 1.05, 2.2, 5), (862995, 4.42, .44, .75, 5), (862995, 5.83, .46, 2.95, 4), (640602, 11.796, .12, 1.55, 3), (640602, 13.610, .12, 3.75, 1)]),
}
# Rooms: beds [(source, start or None = the calmest stretch, level dB, hp, lp)], shots [(source, start, length, at s, level dB, pan)]; lufs: steady hiss and clocks lower
T = 26; XF = 2
AMB = {
    'december': dict(lufs=-30, beds=[(211192, None, -1, 80, 7000), (187292, None, -5, 80, 2500)], shots=[(V + 'Struck Idiophones/Sleigh Bells', 0, 1.0, 17, -12, -.6), (V + 'Struck Idiophones/Sleigh Bells', 0, 1.0, 17.4, -14, -.6), (V + 'Struck Idiophones/Sleigh Bells', 0, 1.0, 17.8, -15, -.6)]),
    'kitchenNight': dict(lufs=-30, beds=[(338115, None, 0, 60, 3500), (211192, None, -4, 600, 8000)], shots=[]),
    'kitchen': dict(lufs=-29, beds=[(473723, None, -2, 120, 7000), (608154, None, -4, 800, 8000)], shots=[(665189, None, 2.2, 8, -4, .4), (565723, None, 1.6, 19, -7, -.4)]),
}
# Instruments: folder, regex, MIDI notes to keep (nearest sample is used), seconds
INST = {
    'xyl': ('Struck Idiophones/Xylophone', None, (72, 77, 82, 87, 92, 97), .7),
    'glk': ('Struck Idiophones/Glockenspiel', None, (79, 86, 93, 100), 1.3),
    'rec': ('Edge-blown Aerophones/Baroque Soprano Recorder/Staccato', None, (72, 76, 80, 84, 88, 92), .32),
    'mar': ('Struck Idiophones/Marimba', 'med', (41, 47, 53, 59, 65), .6),
}

_c = {}
def raw(s, ch=1):
    k = (s, ch)
    if k in _c: return _c[k]
    if isinstance(s, str) and s.startswith(V): f, _, r = s[5:].partition('|'); x = vcsl.wav(vcsl.files(f, r or None)[0]); x = x if ch == 2 else x.mean(1)
    else:
        p = next(iter(glob.glob(os.path.join(LAB, 'raw', '*', f'{s}.mp3'))))
        r = subprocess.run([FF, '-v', 'error', '-i', p, '-ac', str(ch), '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
        x = np.frombuffer(r, np.float32).astype(np.float64); x = x.reshape(-1, 2) if ch == 2 else x
    _c[k] = x; return x
def hp(x, f, n=2): return sosfilt(butter(n, f, 'highpass', fs=SR, output='sos'), x, axis=0)
def lp(x, f, n=2): return sosfilt(butter(n, f, 'lowpass', fs=SR, output='sos'), x, axis=0)
def loud(x):
    """energy (dB) weighted roughly as the ear does, and as a phone speaker plays it: 250 Hz high-pass, +4 dB above 1.5 kHz"""
    y = hp(x, 250); y = y + .58 * hp(y, 1500, 1); return 10 * np.log10((y ** 2).sum() / SR + 1e-12)
def cut(s, t, d, free, r=1):
    """one recording from t, d seconds long as heard at speed r; free: as it is, otherwise from the first sample of the hit near t"""
    x = raw(s)
    if free: y = x[int(t * SR):int((t + d * r) * SR)].copy(); n = int(.03 * SR); y[:n] *= np.linspace(0, 1, n)
    else:
        a = max(0, int((t - .012) * SR)); q = x[a:a + int(.045 * SR)]; e = np.abs(q); a = max(0, a + int(np.flatnonzero(e > e.max() * .05)[0]) - 40)
        y = x[a:a + int(d * r * SR)].copy(); y[:30] *= np.linspace(0, 1, 30)
    return y if r == 1 else np.interp(np.arange(int(len(y) / r)) * r, np.arange(len(y)), y)
def take(T, S):
    """a take with its layers and its fade; every layer is first brought to one loudness"""
    free = S.get('free'); T = T if isinstance(T, list) else [T]; fade = lambda y, f: y * np.concatenate([np.ones(len(y) - int(len(y) * f)), np.cos(np.linspace(0, np.pi / 2, int(len(y) * f))) ** 2])
    f = S.get('tail', .35 if free else .45); one = lambda t, fr: (lambda y: y * 10 ** (-loud(y) / 20))(fade(cut(*t[:3], fr, *t[3:]), f)); y = one(T[0], free)
    for at, lv, t in T[1:]: z = one(t, 0) * 10 ** (lv / 20); i = int(at * SR); y = np.pad(y, (0, max(0, i + len(z) - len(y)))); y[i:i + len(z)] += z
    return y
def even(y, q):
    if q < 1: c = np.abs(y).max() * q ** (1 / 3); y = np.tanh(y / c * 1.2) * c / 1.2
    return y * 10 ** (-loud(y) / 20)
def mp3(x, out, kbps):
    os.makedirs(os.path.dirname(out), exist_ok=True); tmp = out + '.tmp.wav'; sf.write(tmp, x.astype(np.float32), SR, subtype='FLOAT'); ch = 1 if x.ndim == 1 else 2
    subprocess.run([FF, '-v', 'error', '-y', '-i', tmp, '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', '-ac', str(ch), out], check=True); os.remove(tmp)
    print(f'  {os.path.basename(out)}: {os.path.getsize(out) / 1024:.0f} KB, {len(x) / SR:.2f} s', flush=True)

def fx():
    pos = .2; out = [np.zeros(int(.2 * SR))]; D = {}
    for k, s in FX.items():
        ys = [hp(take(t, s), s['hp']) for t in s['takes']]
        if 'lp' in s: ys = [lp(y, s['lp']) for y in ys]
        q = 10 ** (-s.get('soften', 0) / 20)
        for i in range(4): ys = [even(y, q if i < 3 else 1) for y in ys]
        m = max(np.abs(y).max() for y in ys); ys = [y * .55 / m for y in ys]; cuts = []                       # (the mp3 swings up to 5 dB over)
        for y in ys: cuts.append([round(pos, 3), round(len(y) / SR, 3)]); g = int(.1 * SR); out += [y, np.zeros(g)]; pos += (len(y) + g) / SR
        D[k] = dict(loud=round(loud(ys[0]), 1), cuts=cuts); print(f'  {k:12s} loud {D[k]["loud"]:6.1f} dB, {len(cuts)} takes')
    return D, np.concatenate(out)

def inst():
    pos = .1; out = [np.zeros(int(.1 * SR))]; D = {}
    for k, (f, rgx, keep, sec) in INST.items():
        S = vcsl.inst(f, rgx); have = sorted(S); rows = []
        for m in keep:
            n = min(have, key=lambda h: abs(h - m)); L = S[n]; x, true = L[sorted(L)[len(L) // 2]][0]
            if any(abs(r[0] - true) < .3 for r in rows): continue
            y = x[:int(sec * SR)].mean(1); w = int(len(y) * .5); y = y.copy(); y[-w:] *= np.cos(np.linspace(0, np.pi / 2, w)) ** 2; y = hp(y, 100); y = y * 10 ** (-loud(y) / 20); rows.append([round(float(true), 2), y])
        mx = max(np.abs(r[1]).max() for r in rows); L = []
        for true, y in rows: y = y * .8 / mx; L.append([true, round(pos, 3), round(len(y) / SR, 3)]); g = int(.08 * SR); out += [y, np.zeros(g)]; pos += (len(y) + g) / SR
        D[k] = dict(loud=round(loud(rows[0][1] * .8 / mx), 1), notes=L); print(' ', k, [r[0] for r in L], D[k]['loud'])
    return D, np.concatenate(out)

def flat(y, sec=.12):
    """level ridden flat over sec, and single crackles rounded off"""
    e = np.sqrt(uniform_filter1d(y ** 2, int(sec * SR), mode='reflect') + 1e-12); y = y / e * .1; return np.tanh(y / .4) * .4
def loops(game):
    D = {}
    for name, S in LOOPS.items():
        n = int(S['xf'] * SR); fi = np.sin(np.linspace(0, np.pi / 2, n)); fo = fi[::-1]; f = (lambda y: y * .1 / np.sqrt((y ** 2).mean())) if S.get('keep') else (lambda y: flat(y, S.get('ride', .12)))
        segs = [f(hp(raw(s), S['hp'], 4)[int(a * SR):int((a + d) * SR)]) for s, a, d in S['segs']]; y = segs[0]
        for q in segs[1:]: y = np.concatenate([y[:-n], y[-n:] * fo + q[:n] * fi, q[n:]])
        L = len(y) - n; loop = y[:L].copy(); loop[:n] = y[:n] * fi + y[L:] * fo
        for s, a, d, at, lv in S.get('shots', []): z = hp(raw(s), S['hp'], 4)[int(a * SR):int((a + d) * SR)].copy(); k = len(z) // 5; z[:k // 4] *= np.linspace(0, 1, k // 4); z[-2 * k:] *= np.linspace(1, 0, 2 * k); z *= .1 * 10 ** (lv / 20) / np.sqrt((z ** 2).mean()); np.add.at(loop, (int(at * SR) + np.arange(len(z))) % L, z)
        e = env(np.tile(loop, 2), 80)[SR // 8:-SR // 8]; loop = lp(np.tile(loop, 3), S['lp'])[L:]; loop *= .1 / np.sqrt((loop ** 2).mean()); pk = np.abs(loop).max(); loop *= min(1, .9 / pk)
        D[name] = dict(loop=round(L / SR, 6), loud=round(loud(loop[:L]) - 10 * np.log10(L / SR), 1)); print(f'  {name}: loop {L / SR:.3f} s, level swing {20 * np.log10(e.max() / e.min()):.1f} dB, loud {D[name]["loud"]}/s')
        mp3(loop, os.path.join(game, f'audio/loops/{name}.mp3'), 80)
    return D

def calm(x, n):
    """start of the calmest n samples: no spikes, little swing"""
    m = x.mean(1); w = int(.4 * SR); hop = SR // 2; c = np.concatenate([[0], np.cumsum(m ** 2)]); idx = np.arange(0, len(m) - w, hop); e = 10 * np.log10((c[idx + w] - c[idx]) / w + 1e-12); pk = np.array([20 * np.log10(np.abs(m[i:i + w]).max() + 1e-9) for i in idx]); k = n // hop; best = (1e9, 0)
    for s in range(0, max(1, len(idx) - k)):
        E = e[s:s + k]; best = min(best, ((pk[s:s + k] - np.median(E)).max() * .5 + E.std() + .02 * (np.percentile(e, 90) - E.mean()), s * hop))
    return best[1]
def loudest(x, n):
    c = np.concatenate([[0], np.cumsum(x.mean(1) ** 2)]); hop = SR // 10; i = np.arange(0, max(1, len(x) - n), hop); return int(i[np.argmax(c[np.minimum(i + n, len(x))] - c[i])])
def rel(x): return 10 * np.log10((hp(x, 200) ** 2).mean() + 1e-12)
def amb(game):
    from musemix import lufs
    D = {}
    for room, S in AMB.items():
        t = S.get('loop', T); n = int((t + XF) * SR); y = np.zeros((n, 2))
        for s, a, lv, h, l in S['beds']:
            x = lp(hp(raw(s, 2), h), l)
            if len(x) < n: k = int(1.5 * SR); r = np.linspace(0, 1, k)[:, None] ** .5; z = x                       # too short: joined to itself
            while len(x) < n: x = np.concatenate([x[:-k], x[-k:] * r[::-1] + z[:k] * r, z[k:]])
            i = calm(x, n) if a is None else int(a * SR); b = x[i:i + n]; y[:len(b)] += b * 10 ** ((-40 + lv - rel(b)) / 20)
        for s, a, d, at, lv, pan in S['shots']:
            x = hp(raw(s, 2), 200); m = int(d * SR); i = loudest(x, m) if a is None else int(a * SR); b = x[i:i + m].copy(); f = min(int(.25 * SR), len(b) // 4); b[:f // 8] *= np.linspace(0, 1, f // 8)[:, None]; b[-f:] *= np.linspace(1, 0, f)[:, None]
            b = b.mean(1, keepdims=True) * np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)]); j = int(at * SR); y[j:j + len(b)] += b * 10 ** ((-36 + lv - rel(b)) / 20)
        L = lufs(y); y *= 10 ** ((S.get('lufs', -26) - L) / 20); pk = np.abs(y).max(); y = np.tanh(y / .7) * .7 if pk > .7 else y
        D[room] = dict(loop=t, xf=XF); print(f'  {room}: peak {20 * np.log10(pk):.1f} dB'); mp3(y, os.path.join(game, f'audio/amb/{room}.mp3'), 64)
    return D

def credits(game):
    meta = {str(json.load(open(f, encoding='utf-8'))['id']): json.load(open(f, encoding='utf-8')) for f in glob.glob(os.path.join(LAB, 'raw', '*', '*.json'))}
    ids = lambda t: [t[0]] if isinstance(t, tuple) else [t[0][0]] + [q[2][0] for q in t[1:]]
    use = {'fx.mp3': [i for s in FX.values() for t in s['takes'] for i in ids(t)], **{f'loops/{k}.mp3': [x[0] for x in s['segs'] + s.get('shots', [])] for k, s in LOOPS.items()}, **{f'amb/{k}.mp3': [b[0] for b in s['beds'] + s['shots']] for k, s in AMB.items()}}
    spare = set(meta) - {str(i) for v in use.values() for i in v}
    if spare: print('  source notes no sound uses:', *sorted(spare))
    out = ['# Sound credits', '', 'Recordings: Freesound previews released under CC0 1.0 (public domain dedication), and samples of the Versilian Community', 'Sample Library (CC0 1.0, https://github.com/sgossner/VCSL). Credit is not required by the licence; it is given here with', 'thanks. Edited (cut, looped, filtered, levelled) for Tabletop Towers.', '']
    for f, ids in use.items():
        out.append(f'- `{f}`')
        for i in dict.fromkeys(map(str, ids)):
            if i.startswith(V): out.append(f'  - VCSL: {i[5:].split("|")[0]}'); continue
            d = meta[i]; assert 'publicdomain/zero' in d['license'], i
            t = re.sub(r' by [^ ]+$', '', re.sub(r'^Freesound - ', '', d['title'])); out.append(f"  - {t} by {d['user']} — {d['url']} ({d['license']})")
    out += ['- `inst.mp3`', '  - VCSL: ' + ', '.join(v[0] for v in INST.values()), '', '# Music credits', '', 'All music is original, composed for Tabletop Towers. Played by MuseScore 4 (https://musescore.org) with Muse Sounds', '(https://www.musehub.com) and its basic sound set, and with instruments of the Versilian Community Sample Library.', '']
    open(os.path.join(game, 'audio', 'CREDITS.md'), 'w', encoding='utf-8', newline='\n').write('\n'.join(out)); print('  CREDITS.md', len(use) + 1, 'files')

if __name__ == '__main__':
    game = sys.argv[1]; what = sys.argv[2:] or ['fx', 'inst', 'loops', 'amb', 'credits']; js = os.path.join(game, 'js/data/sounds.js')
    D = json.loads(re.search(r'export default (.*);', open(js, encoding='utf-8').read(), re.S)[1]) if os.path.exists(js) else {}
    for w in what:
        print(w, flush=True)
        if w == 'fx': D['fx'], x = fx(); mp3(x, os.path.join(game, 'audio/fx.mp3'), 96)
        if w == 'inst': D['inst'], x = inst(); mp3(x, os.path.join(game, 'audio/inst.mp3'), 96)
        if w == 'loops': D['loops'] = loops(game)
        if w == 'amb': D['amb'] = amb(game)
        if w == 'credits': credits(game)
    body = '{\n' + ',\n'.join(f'  "{a}": {{\n' + ',\n'.join(f'    "{k}": {json.dumps(v)}' for k, v in b.items()) + '\n  }' for a, b in D.items()) + '\n}'
    open(js, 'w', encoding='utf-8', newline='\n').write('// Written by _dev/sound/tools/sounds.py: do not edit by hand. Times in seconds; loud: dB, as a phone speaker plays it.\nexport default ' + body + ';\n')
