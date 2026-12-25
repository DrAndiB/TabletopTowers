"""Menu, "The Kitchen Table Castle": a proud little toy march in F with a wink, 112 bpm, 32 bars.
The motif: C, then F-F-F in march rhythm, up to A and back, a rest, and in the rest the bassoon's two short notes, the wink. A (recorder), A with the clarinet below, B in D minor (clarinet, the guard walking
the battlements, the xylophone taps the motif's rhythm), A with everybody. Original."""
from toyband import *
A_CH, B_CH = ['F', 'F', 'Bb', 'F', 'Gm', 'C7', 'F Bb', 'C F'], ['Dm', 'A', 'Dm', 'C', 'Bb', 'F', 'Gm', 'C7']
A = ['C5:1 F5:.75 F5:.25 F5:1 G5:1', 'A5:1.5 G5:.5 F5:1 r:1', 'Bb5:1 Bb5:.75 A5:.25 G5:1 Bb5:1', 'A5:1.5 F5:.5 C5:1 r:1',
     'D5:1 G5:.75 G5:.25 G5:1 A5:1', 'Bb5:1.5 A5:.5 G5:1 r:1', 'C6:1 A5:.5 F5:.5 D6:1 Bb5:1', 'A5:.5 G5:.5 E5:.5 G5:.5 F5:1 r:1']
WINK = ['r:4', "r:3 C3:.5' F3:.5'", 'r:4', "r:3 C3:.5' A2:.5'", 'r:4', "r:3 G2:.5' C3:.5'", 'r:4', "r:3 C3:.5' F2:.5'"]
CNT = ['A4:2 C5:2', 'C5:2 A4:2', 'D5:2 Bb4:2', 'C5:2 A4:2', 'Bb4:2 D5:2', 'E5:2 C5:2', 'A4:2 F5:2', 'C5:1 Bb4:1 A4:2']   # under the second A
Bt = ['D5:1.5 E5:.5 F5:1 D5:1', 'E5:1.5 F5:.5 E5:2', 'F5:1.5 G5:.5 A5:1 F5:1', 'G5:3 r:1', 'Bb5:1.5 A5:.5 G5:1 F5:1', 'A5:1.5 G5:.5 F5:1 C5:1', 'Bb4:1 D5:1 G5:1 Bb5:1', 'A5:1 G5:1 E5:2']
TAP = ['r:4', "r:2 A5:.5' A5:.25 A5:.25 C#6:.5' E5:.5'", 'r:4', "r:2 G5:.5' G5:.25 G5:.25 C6:.5' E5:.5'", 'r:4', "r:2 C6:.5' C6:.25 C6:.25 A5:.5' F5:.5'", 'r:4', "r:2 C5:.5' E5:.5' G5:.5' Bb5:.5'"]
B = Band('menu', 112, 32, A_CH * 2 + B_CH + A_CH, target=-17, scale={5, 7, 9, 10, 0, 2, 4}, seed=5); B.flats = True
SEC = lambda b: ('A0', 'A1', 'B', 'A2')[b // 8]
rec = B.part('rec', REC, -19.5, send=.22, width=.4, pan=.1); cl = B.part('cl', 'muse:cl', -20, send=.18, width=.4, pan=-.1); xyl = B.part('xyl', XYL, -21.5, send=.14, width=.5, pan=-.2); glk = B.part('glk', GLK, -28.5, send=.22, width=.5, pan=.3)
bn = B.part('bn', 'muse:bn', -20.5, send=.12, width=.4, pan=-.25); hn = B.part('hn', 'muse:hn', -23, send=.2, width=.5, pan=.2); tba = B.part('tba', 'muse:tba', -21.5, send=.08, width=.4); bass = B.part('bass', 'muse:cb:pizz.', -22, send=.06, width=.4)
strum = B.part('strum', STRUM, -24.5, send=.08, width=.8, pan=.3); kal = B.part('kal', KAL, -25, send=.18, width=.8, pan=-.35); dr = B.part('dr', 'kit:toy', -23, send=.1, width=.7)
B.tune(rec, 0, A, 90, legato=.88); B.tune(rec, 8, A, 90, legato=.88); B.tune(cl, 8, CNT, 74); B.tune(cl, 16, Bt, 90, legato=.95); B.tune(xyl, 16, TAP, 78)
B.tune(rec, 24, A, 92, legato=.88); B.tune(xyl, 24, crisp(A), 84); B.tune(glk, 24, crisp(A), 80, shift=12); B.tune(hn, 24, CNT, 78, shift=-12)
for b in (0, 8, 24): B.tune(bn, b, WINK, 92)
for t, d, sym in B.chords:
    s = SEC(int(t // 4)); r = B.bass_root(sym, 38); f = r + 7 if r + 7 < 51 else r - 5
    for k in range(0, int(d), 2):
        m = r if (t + k) % 4 == 0 or d == 2 else f                              # oom on one and three, the pah is the strumstick
        if s in ('A0', 'A2'): tba.add(t + k, .5, m, 88, ['staccato'])
        if s != 'A0': bass.add(t + k, .9, m, 88)
        if s == 'B' and k == 2: bass.add(t + 3, .45, r if m != r else f, 74)
B.comp_(strum, '....x.......x.o.', 65, 4, 80, length=.25, only=lambda b: SEC(b) != 'B'); B.comp_(strum, 'x...............', 65, 4, 70, length=2.6, only=lambda b: SEC(b) == 'B')
B.arp(kal, 69, step=.5, shape='updown', n=4, vel=70, only=lambda b: SEC(b) in ('A1', 'B'))
for b in range(32):
    s = SEC(b); B.pattern(dr, b, 'x.......x.......', KICK, 86)
    if s != 'B': B.pattern(dr, b, '....x.o.....x.oo' if b % 2 else '....x.......x...', SNARE, 66)
    else: B.pattern(dr, b, '....x.......x...', STICK, 58); B.pattern(dr, b, '..o...o...o...o.', SHAKER, 56)
    if s in ('A1', 'A2'): B.pattern(dr, b, 'x.o.x.o.x.o.x.o.', SHAKER, 54)
    if b in (7, 15, 23): B.pattern(dr, b, '........x.o.xxx.' if b != 23 else 'x.o.x.o.x.x.xxxx', SNARE, 62)
    if b in (8, 16, 24): B.pattern(dr, b, 'x...............', TRI, 80)
if __name__ == '__main__': B.finish(lead=('rec', 'cl', 'xyl', 'glk'), bus=bright)
