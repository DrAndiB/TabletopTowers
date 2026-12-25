"""The duels: on tiptoe round the castle, then bold, D dorian with major turns, 126 bpm, 32 bars.
A (clarinet, low and short, over a plucked bass that never quite sits still), A with the marimba answering in the gaps,
B bold in F (horn and clarinet), A again, softer, that ends in D major. Kept low and thin on purpose: nothing above A5. Original."""
from toyband import *
A_CH, B_CH, Z_CH = ['Dm', 'Dm', 'G', 'Dm', 'F', 'C', 'G', 'A'], ['F', 'C', 'G', 'Dm', 'F', 'C', 'Bb', 'A7'], ['Dm', 'Dm', 'G', 'Dm', 'F', 'C', 'G A', 'D']
A = ["D4:.5' r:.5 F4:.5' r:.5 A4:1 G4:.5' F4:.5'", "E4:.5' F4:.5' D4:1 r:2", "G4:.5' r:.5 B4:.5' r:.5 D5:1 C5:.5' B4:.5'", "A4:.5' G4:.5' A4:1 r:2",
     "A4:1 C5:1 F5:1 C5:.5' A4:.5'", "G4:1 E4:1 r:1 G4:.5' E4:.5'", "G4:.5' A4:.5' B4:1 D5:1 B4:1", 'A4:1.5 E4:.5 C#5:1 r:1']
Z = A[:6] + ["G4:.5' A4:.5' B4:1 C#5:.5' B4:.5' A4:.5' E4:.5'", 'F#4:1 A4:1 D5:1 r:1']
ANS = ['r:4', "r:2 D5:.5' r:.5 F5:.5' D5:.5'", 'r:4', "r:2 D5:.5' r:.5 A4:.5' D5:.5'", 'r:4', "r:2 E5:.5' G5:.5' r:1", 'r:4', "r:3 C#5:.5' E5:.5'"]
Bt = ['C5:1.5 A4:.5 F5:1 C5:1', 'E5:1.5 D5:.5 C5:2', 'D5:1.5 B4:.5 G4:1 B4:1', 'A4:3 r:1', 'C5:1.5 A4:.5 F5:1 A5:1', 'G5:1.5 F5:.5 E5:1 C5:1', 'D5:1 F5:1 Bb4:1 D5:1', 'C#5:2 E5:1 r:1']
B = Band('battle', 126, 32, A_CH * 2 + B_CH + Z_CH, target=-17, scale={2, 4, 5, 7, 9, 11, 0}, seed=11)
SEC = lambda b: ('A0', 'A1', 'B', 'Z')[b // 8]
cl = B.part('cl', 'muse:cl', -20.5, send=.2, width=.4, pan=.05); hn = B.part('hn', 'muse:hn', -23, send=.22, width=.5, pan=-.2); mar = B.part('mar', 'vcsl:Struck Idiophones/Marimba|med', -23, send=.2, width=.5, pan=.3)
bass = B.part('bass', 'muse:cb:pizz.', -19.5, send=.06, width=.4); va = B.part('va', 'muse:va:pizz.', -21.5, send=.16, width=.6, pan=-.3); bn = B.part('bn', 'muse:bn', -24.5, send=.14, width=.4, pan=-.15); kal = B.part('kal', KAL, -26, send=.2, width=.8, pan=.35); dr = B.part('dr', 'kit:toy', -21.5, send=.1, width=.7)
B.tune(cl, 0, A, 82); B.tune(cl, 8, A, 84); B.tune(mar, 8, ANS, 80); B.tune(cl, 16, Bt, 92, legato=.92); B.tune(hn, 16, Bt, 84, shift=-12, legato=.92); B.tune(cl, 24, Z, 82); B.tune(mar, 24, ANS[:6] + ['r:4', "r:3 D5:.5' F#5:.5'"], 78)
B.tune(bn, 24, A[:6] + Z[6:], 72, shift=-12)
for t, d, sym in B.chords:
    s = SEC(int(t // 4)); r = B.bass_root(sym, 38); f = r + 7 if r + 7 < 50 else r - 5
    F = ((0, r, 94, .5), (1.5, r, 78, .25), (2, f, 88, .5), (3, r, 80, .25), (3.5, f, 70, .25)) if s != 'B' else ((0, r, 94, .9), (1.5, r, 78, .25), (2, f, 90, .9), (3, r, 82, .25), (3.5, r, 74, .25))
    for k, m, v, l in F:
        if k < d: bass.add(t + k, l, m, v, ['staccato'] if l < .9 else [])
B.comp_(va, '....x.......x...', 60, 2, 74, length=.25, only=lambda b: SEC(b) in ('A1', 'Z')); B.comp_(va, '....x...o...x...', 62, 3, 78, length=.3, only=lambda b: SEC(b) == 'B')
B.arp(kal, 65, step=.5, shape='updown', n=4, vel=66, only=lambda b: SEC(b) == 'B')
for b in range(32):
    s = SEC(b); B.pattern(dr, b, 'x.....x...x.....' if s != 'B' else 'x.....x.x.....x.', KICK, 88)
    if s != 'B': B.pattern(dr, b, '....x.......x..o', STICK, 58)
    else: B.pattern(dr, b, '....x..o....x.oo', SNARE, 62); B.pattern(dr, b, '..x...x...x...x.', SHAKER, 50)
    if s in ('A1', 'Z'): B.pattern(dr, b, 'o.x.o.x.o.x.o.x.', SHAKER, 48)
    if b in (15, 23): B.pattern(dr, b, '........o.o.xxx.', SNARE, 60)
if __name__ == '__main__': B.finish(lead=('cl', 'hn', 'mar'), bus=lambda x: eq(eq(bright(x), 'highshelf', 5000, .7, -2), 'lowshelf', 200, .7, -2.5))
