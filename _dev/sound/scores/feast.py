"""The other duel tune: a feast in the castle hall, an old round dance in G with the F major chord of the old modes,
6/8 (written 3/4), dotted quarter = 88, 48 bars. A (alto recorder, the lilt long-short-long), A with the plucked psaltery, B twice
(brighter, the bassoon joins), C in E minor in plain three (clarinet), A. Drone on the strumstick, frame drum, tambourine. Original."""
from toyband import *
A_CH, B_CH, C_CH = ['G', 'G', 'F', 'G', 'G', 'C', 'D', 'G'], ['G', 'C', 'G', 'D', 'Em', 'C', 'G D', 'G'], ['Em', 'D', 'C', 'G', 'Am', 'Em', 'C', 'D']
A = ['G4:.75 A4:.25 B4:.5 B4:1 D5:.5', 'C5:.5 B4:.5 A4:.5 B4:1 G4:.5', 'A4:.75 G4:.25 A4:.5 C5:1 A4:.5', 'B4:.5 A4:.5 G4:.5 D5:1.5',
     'G4:.75 A4:.25 B4:.5 B4:1 D5:.5', 'E5:.5 D5:.5 C5:.5 E5:1 C5:.5', 'B4:.5 C5:.5 A4:.5 F#4:1 A4:.5', 'G4:2.5 r:.5']
Bt = ['D5:1 D5:.5 D5:.5 E5:.5 D5:.5', 'C5:1 E5:.5 C5:1 G4:.5', 'B4:1 B4:.5 B4:.5 C5:.5 B4:.5', 'A4:2.5 r:.5', 'G4:.5 A4:.5 B4:.5 E5:1 D5:.5', 'C5:.5 D5:.5 E5:.5 G5:1 E5:.5', 'D5:.5 B4:.5 G4:.5 A4:1 F#4:.5', 'G4:2.5 r:.5']
LOW = ['B3:1.5 B3:1.5', 'E4:1.5 C4:1.5', 'D4:1.5 G3:1.5', 'F#3:1.5 A3:1.5', 'B3:1.5 G3:1.5', 'E4:1.5 C4:1.5', 'B3:1.5 D4:1.5', 'B3:2.5 r:.5']   # the bassoon under the second B
C = ['E4:1 G4:1 B4:1', 'A4:1.5 F#4:.5 D4:1', 'E4:1 G4:1 C5:1', 'B4:2 G4:1', 'C5:1 B4:.5 A4:.5 E5:1', 'B4:1.5 A4:.5 G4:1', 'A4:.5 G4:.5 E4:1 G4:1', 'F#4:1 A4:1.5 r:.5']
B = Band('feast', 132, 48, A_CH * 2 + B_CH * 2 + C_CH + A_CH, meter=3, target=-17, scale={7, 9, 11, 0, 2, 4, 6}, seed=13)
SEC = lambda b: ('A0', 'A1', 'B0', 'B1', 'C', 'A2')[b // 8]
ALT, PSA, HARP = 'vcsl:Baroque Alto Recorder/Sustain', 'vcsl:Psaltery, Bowed and Plucked/Pluck~', 'vcsl:Composite Chordophones/Folk Harp~'
rec = B.part('rec', ALT, -19.5, send=.24, width=.4, pan=.1); psa = B.part('psa', PSA, -22.5, send=.18, width=.6, pan=-.25); cl = B.part('cl', 'muse:cl', -19.5, send=.2, width=.4); bn = B.part('bn', 'muse:bn', -23, send=.16, width=.4, pan=-.2)
bass = B.part('bass', 'muse:cb:pizz.', -21.5, send=.08, width=.4); harp = B.part('harp', HARP, -24, send=.18, width=.7, pan=.3); strum = B.part('strum', STRUM, -25, send=.08, width=.8, pan=.25); dr = B.part('dr', 'kit:toy', -22.5, send=.12, width=.7)
B.tune(rec, 0, A, 88, legato=.88); B.tune(rec, 8, A, 88, legato=.88); B.tune(psa, 8, A, 84); B.tune(rec, 16, Bt, 90, legato=.88); B.tune(rec, 24, Bt, 90, legato=.88); B.tune(psa, 24, Bt, 82); B.tune(bn, 24, LOW, 80)
B.tune(cl, 32, C, 86); cl.ride = [(32, 40, -2.5)]; B.tune(rec, 40, A, 92, legato=.88); B.tune(psa, 40, A, 84); B.tune(cl, 40, A, 70, shift=-12)
for t, d, sym in B.chords:
    s = SEC(int(t // 3)); r = B.bass_root(sym, 38); f = r + 7 if r + 7 < 50 else r - 5
    bass.add(t, .9 if s != 'C' else 1.8, r, 90)
    if d == 3: bass.add(t + (1.5 if s != 'C' else 2), .9 if s != 'C' else .8, f, 78)
B.comp_(strum, 'x.....o.x.o.', 62, 3, 76, length=.6, only=lambda b: SEC(b)[0] in 'AB'); B.arp(harp, 64, step=.5, shape='updown', n=4, vel=68, only=lambda b: SEC(b) in ('B0', 'B1', 'C'))
for b in range(48):
    s = SEC(b)
    if s != 'C':
        B.pattern(dr, b, 'x.....x...o.', KICK, 84)
        if s != 'A0': B.pattern(dr, b, '....x.....x.', TAMB, 54)
        if b % 8 == 7: B.pattern(dr, b, '......x.x.x.', SNARE, 58)
    else: B.pattern(dr, b, 'x...o...o...', KICK, 72); B.pattern(dr, b, '....x...x...', STICK, 46)
    if b in (8, 16, 32, 40): B.pattern(dr, b, 'x...........', TRI, 76)
if __name__ == '__main__': B.finish(lead=('rec', 'psa', 'cl'), bus=bright)
