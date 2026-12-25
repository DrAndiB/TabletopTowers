"""Tabletop Towers: the catapult, what stands in the toy castles, and the cat that helps. 1 unit = 1 cm, Y up.

Unlike the other sets these are built the way they stand in the game: the player looks along +x, so the side towards -x is
the one that is seen. `front()` is only used to turn parts that are easier to write facing another way."""
from home import *      # the cat's colours, and the small helpers of living.py
from gear import pencil, prism
ERMINE, GINGER = (.98, .97, .94), (.735, .475, .25)
MAT.update(beech=((.90, .72, .48), .55, 0, .15, 35), beechy=((.90, .72, .48), .55, 0, .15, 36), beechz=((.90, .72, .48), .55, 0, .15, 0), endgrain=((.80, .60, .37), .7, 0, 0, 0), axlewood=((.42, .26, .15), .45, 0, .4, 0),
           redw=((.84, .17, .13), .40, 0, .45, 43), bluew=((.18, .42, .76), .40, 0, .45, 43), yellw=((.96, .72, .20), .40, 0, .45, 43), greenw=((.26, .60, .34), .40, 0, .45, 43), creamw=((.96, .91, .79), .45, 0, .35, 43), stonew=((.60, .64, .68), .5, 0, .3, 43), whitew=((.97, .96, .92), .42, 0, .4, 43), brickw=((.86, .58, .42), .5, 0, .3, 0), glassw=((.42, .66, .82), .12, 0, 1, 0), pencily=((.97, .74, .16), .32, 0, .6, 0), band=((.80, .10, .10), .50, 0, .1, 0),
           redp=((.84, .15, .11), .60, 0, .08, 43), whitep=((.98, .97, .94), .60, 0, .08, 43), pansteel=((.235, .24, .26), .38, .6, .2, 0), panworn=((.56, .57, .59), .30, .95, 0, 0), handler=((.86, .15, .12), .28, 0, .9, 0), shiny=((.86, .88, .91), .15, 1, 0, 0), 
           kgold=((.98, .74, .24), .28, .9, .2, 0), kvelvet=((.66, .06, .13), .95, 0, 0, 50), kermine=(ERMINE, .95, 0, 0, 33), kgem=((.9, .1, .1), .06, 0, 1, 0), pearl=((.98, .95, .90), .15, 0, 1, 0),
           cpink=((.95, .51, .59), .14, 0, 1, 0), cwhite=((.98, .965, .94), .20, 0, .7, 0), cbisque=((.93, .89, .82), .85, 0, 0, 0), cslot=((.20, .07, .09), .8, 0, 0, 0), cpaint=((1, 1, 1), .16, 0, 1, 0), ceye=((.04, .03, .035), .08, 0, 1, 0),
           coin=((1.0, .78, .28), .26, .9, .2, 0), sail=(W, .9, 0, 0, 51), jelly=(W, .045, 0, 1, 1), plate=((.975, .97, .95), .14, 0, 1, 0), plateb=((.20, .36, .74), .14, 0, 1, 0),
           ginger=(GINGER, .88, 0, 0, 30), ice=((.985, .975, .95), .45, 0, .3, 31), sweetie=(W, .12, 0, 1, 0), penn=(W, .75, 0, 0, 1), stick=((.90, .74, .50), .6, 0, .05, 36), drumi=(W, .28, 0, .8, 1), skin=((.95, .90, .78), .6, 0, .1, 0), cord=((.97, .96, .92), .7, 0, 0, 0), framei=(W, .40, 0, .45, 44),
           pouch=(W, .92, 0, 0, 51), string=((.92, .84, .62), .85, 0, 0, 0), bellbrass=((.95, .72, .30), .16, 1, .3, 0), claw=((.95, .91, .82), .3, 0, .5, 0))
BEECH, TOY = (.90, .72, .48), dict(r=(.90, .16, .13), y=(1, .80, .18), g=(.25, .68, .32), b=(.20, .48, .90), p=(.93, .42, .66), w=(.98, .97, .94), o=(.98, .52, .14))


# ------------------------------------------------------------------ shapes that look round on few triangles
def soft(p, a=95): q = smooth_part(p.V, p.F, p.mat, a); q.C, q.lit = p.C if len(q.F) == len(p.F) else None, p.lit; return q
_ball, _tube, _hoop = ball, tube, hoop
def ball(*a, **k): return soft(_ball(*a, **k))
def tube(*a, **k): return soft(_tube(*a, **k))
def hoop(*a, **k): return soft(_hoop(*a, **k))
def cprism(P, z0, z1, b, mat, skip=(), M=np.eye(3), t=(0, 0, 0), taper=None):
    """Convex outline (x, y), anticlockwise, from z0 to z1 with chamfered edges. The faces keep their own normals and the
    chamfers blend from one to the next, so it looks rounded off. skip: 'lo', 'hi' (caps with their chamfers) or numbers of sides."""
    P = np.array(P, float); n = len(P); e = np.roll(P, -1, 0) - P; L = np.linalg.norm(e, axis=1); e = e / L[:, None]; nn = np.c_[e[:, 1], -e[:, 0]]; V, N, F = [], [], []
    def put(p, z, m): V.append((p[0], p[1], z)); m = np.array(m, float); N.append(m / np.linalg.norm(m)); return len(V) - 1
    A, B, C = [], [None] * n, []; lo, hi = z0 + b * ('lo' not in skip), z1 - b * ('hi' not in skip)
    for i in range(n):
        a, d = nn[i - 1], nn[i]; q = np.linalg.solve(np.array([a, d]), [a @ P[i] - b, d @ P[i] - b]) if abs(a[0] * d[1] - a[1] * d[0]) > 1e-6 else P[i] - b * d; C.append([put(q, z0, (0, 0, -1)), put(q, z1, (0, 0, 1))]); soft = a @ d > .64
        if soft: m = a + d; A.append([put(P[i], lo, (*m, 0)), put(P[i], hi, (*m, 0))]); B[i - 1] = A[-1]
        else: s = min(b, .35 * L[i]); p = P[i] + e[i] * s; A.append([put(p, lo, (*d, 0)), put(p, hi, (*d, 0))]); s = min(b, .35 * L[i - 1]); p = P[i] - e[i - 1] * s; B[i - 1] = [put(p, lo, (*a, 0)), put(p, hi, (*a, 0))]
    for i in range(n):
        j = (i + 1) % n; h = i - 1
        if i not in skip: F += [[A[i][0], B[i][0], B[i][1]], [A[i][0], B[i][1], A[i][1]]]
        F += [[B[h][0], A[i][0], A[i][1]], [B[h][0], A[i][1], B[h][1]]]
        if 'hi' not in skip: F += [[A[i][1], B[i][1], C[j][1]], [A[i][1], C[j][1], C[i][1]], [B[h][1], A[i][1], C[i][1]]]
        if 'lo' not in skip: F += [[A[i][0], C[j][0], B[i][0]], [A[i][0], C[i][0], C[j][0]], [B[h][0], C[i][0], A[i][0]]]
        if 0 < i < n - 1: F += [[C[0][1], C[i][1], C[j][1]]] * ('hi' not in skip) + [[C[0][0], C[j][0], C[i][0]]] * ('lo' not in skip)
    V, N, F = np.array(V), np.array(N), np.array(F); V = taper(V) if taper else V; ok = np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1) > 1e-7; F = F[ok]; return Part(V, F, N[F], mat).moved(M, t)
def cbox(c, size, b, mat, M=np.eye(3), skip=(), taper=None):      # skip: 'lo', 'hi' = -z, +z; 0 to 3 = -y, +x, +y, -x
    x, y, z = np.array(size, float) / 2; return cprism([(-x, -y), (x, -y), (x, y), (-x, y)], -z, z, min(b, x * .8, y * .8, z * .8), mat, skip, M, c, taper)
def ridge(P, n, w, h, mat, c=None, ends=True):      # a bead of icing or cord lying on a surface: half width w, height h; n: normal(s) of the surface
    P = np.array(P, float); n = np.broadcast_to(np.array(n, float), P.shape); T = np.gradient(P, axis=0); d = np.diff(P, axis=0); d /= np.linalg.norm(d, axis=1)[:, None]; T[1:-1] = d[1:] + d[:-1]; T /= np.linalg.norm(T, axis=1)[:, None]; s = np.cross(n, T); k = np.ones(len(P)); k[1:-1] = 1 / np.clip((T[1:-1] * d[1:]).sum(1), .72, 1); s = s * k[:, None]
    V = np.stack([P - s * w - n * .02, P + n * h, P + s * w - n * .02], 1); m = len(P); N = np.stack([-s + n * .25, n, s + n * .25], 1); F = []
    for i in range(m - 1):
        for j in range(2): a, b_, c_, d_ = 3 * i + j, 3 * i + j + 1, 3 * i + j + 4, 3 * i + j + 3; F += [[a, d_, c_], [a, c_, b_]]
    if ends: F += [[0, 1, 2], [3 * m - 3, 3 * m - 1, 3 * m - 2]]
    V, N, F = V.reshape(-1, 3), N.reshape(-1, 3), np.array(F); N = N / np.linalg.norm(N, axis=1)[:, None]; f = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); bad = (f * N[F].mean(1)).sum(1) < 0; F[bad] = F[bad][:, ::-1]; p = Part(V, F, N[F], mat); p.lit = .5; return p if c is None else col(p, c)
def rings(rows, mat, angle=80, up=True):      # closed rows of points around the y axis, each as long as the one before, half as long, or one point
    V, F, off = [], [], 0; rows = [np.asarray(r, float).reshape(-1, 3) for r in rows]; at = []
    for r in rows: at.append(off); off += len(r); V.append(r)
    for a, b, i, j in zip(rows, rows[1:], at, at[1:]):
        n, m = len(a), len(b)
        for k in range(n):
            l = (k + 1) % n
            if m == 1: F.append([i + k, j, i + l])
            elif n == 1: pass
            elif m == n: F += [[i + k, j + k, j + l], [i + k, j + l, i + l]]
            elif k % 2 == 0: q = k // 2; F += [[i + k, j + q, i + l], [i + l, j + q, j + (q + 1) % m], [i + l, j + (q + 1) % m, i + (k + 2) % n]]
    p = smooth_part(np.concatenate(V), F, mat, angle); f = np.cross(p.V[p.F[:, 1]] - p.V[p.F[:, 0]], p.V[p.F[:, 2]] - p.V[p.F[:, 0]]); m = p.V[p.F].mean(1) - p.V.mean(0); return p if (f * m).sum() > 0 else smooth_part(p.V, p.F[:, ::-1], mat, angle)
def leaf2(rows, mat, k=.6):      # cloth or paper: two sides a hair apart
    out = []
    for p in twosided(rows, mat, 70, k): V = p.V.copy(); n = np.zeros_like(V); np.add.at(n, p.F.ravel(), p.N.reshape(-1, 3)); p.V = V + .012 * n / (np.linalg.norm(n, axis=1)[:, None] + 1e-9); out.append(p)
    return out
def gridout(rows, mat, angle, c, k):      # a grid with its front to the outside: away from c on its first k strips; from there it may fold back into a hollow
    p = grid_part(rows, mat, angle); f = np.cross(p.V[p.F[:, 1]] - p.V[p.F[:, 0]], p.V[p.F[:, 2]] - p.V[p.F[:, 0]]); m = p.V[p.F].mean(1) - np.array(c, float); first = p.F.min(1) < k * len(rows[0]); return p if (f * m)[first].sum() > 0 else grid_part(rows, mat, angle, True)
def lit(p, k=.35):
    for q in (p if isinstance(p, list) else [p]): q.lit = k
    return p
def prebake(parts, dist):
    """Occlusion of these parts among themselves. Afterwards paint and tufts can lie on them without leaving dark patches."""
    hidden = [(q, q.hide_render) for q in bpy.data.objects]; s = bpy.context.scene; old = s.world.light_settings.distance; s.world.light_settings.distance = dist
    for q, _ in hidden: q.hide_render = True
    ob = obj('pre', parts); a = np.clip(bake_ao(ob), 0, 1); me = ob.data; bpy.data.objects.remove(ob); bpy.data.meshes.remove(me); s.world.light_settings.distance = old; i = 0
    for q, h in hidden: q.hide_render = h
    V = np.concatenate([p.V[p.F].reshape(-1, 3) for p in parts]); N = np.concatenate([p.N.reshape(-1, 3) for p in parts]); inv = np.unique(np.c_[np.round(V, 4), np.round(N, 2)], axis=0, return_inverse=True)[1].ravel(); w = a.reshape(-1); a = (np.bincount(inv, w) / np.bincount(inv))[inv].reshape(-1, 3)
    for p in parts: p.ao, p.lit = np.maximum(a[i:i + len(p.F)], .1) ** .8, 1.; i += len(p.F)
    return parts
class Skin:      # finds points and normals on the solid d < 0 of a field
    def __init__(s, f, d): s.f = f; s.d = np.ascontiguousarray(np.broadcast_to(d, f.shape)).astype(np.float32); s.G = np.gradient(s.d, f.h)
    def on(s, P, n, back=2.5):      # from outside, against n
        P = np.atleast_2d(np.array(P, float)); n = np.array(n, float); n /= np.linalg.norm(n); X = P + n * back
        for _ in range(60): X = X - n * np.clip(sample(s.d, s.f, X), -.5, .5)[:, None] * .8
        N = np.stack([sample(k, s.f, X) for k in s.G], 1); return X, N / np.linalg.norm(N, axis=1)[:, None]
    def decal(s, c, n, out, mat, colour, lift=.03, a=0., mid=.55):      # paint with the outline [(u, v), ...] around c
        M = align(n) @ rot('y', a); out = np.array(out, float); m = len(out); q = np.concatenate([[[0, 0]], out * mid, out]) if mid else np.concatenate([[[0, 0]], out]); X, N = s.on(np.array(c, float) + q[:, :1] * M[:, 0] + q[:, 1:] * M[:, 2], n); F = []
        for i in range(m):
            j = (i + 1) % m; F.append([0, 1 + j, 1 + i])
            if mid: F += [[1 + i, 1 + j, 1 + m + j], [1 + i, 1 + m + j, 1 + m + i]]
        F = np.array(F); V = X + N * lift; f = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); bad = (f * N[F].mean(1)).sum(1) < 0; F[bad] = F[bad][:, ::-1]; return lit(col(Part(V, F, N[F], mat), colour), 1.)
BLOOM = lambda r: [(r * k * math.cos((i + t) * TAU / 5), r * k * math.sin((i + t) * TAU / 5)) for i in range(5) for t, k in ((0, .42), (.25, .92), (.5, 1), (.75, .92))]
STAR = lambda r, q=.42: [(r * (1 if k % 2 == 0 else q) * math.cos(PI / 2 + k * PI / 5), r * (1 if k % 2 == 0 else q) * math.sin(PI / 2 + k * PI / 5)) for k in range(10)]
OVAL = lambda a, b, n=10: [(a * math.cos(t), b * math.sin(t)) for t in np.arange(n) / n * TAU]
def flat(P, mat, c, M=np.eye(3), t=(0, 0, 0)):      # paint on a flat face: outline around (0, 0) facing +z before turning, star-shaped as seen from there
    n = len(P); V = [(0, 0, 0)] + [(x, y, 0) for x, y in P]; F = [[0, 1 + i, 1 + (i + 1) % n] for i in range(n)]; return lit(col(Part(V, F, np.tile((0, 0, 1.), (n, 3, 1)), mat), c).moved(M, t), 1.)
def grain(seed, lo=.86, hi=1.08):      # brightness of wood that grows along z: streaks across x, the same at z = -10 and +10
    T = np.random.default_rng(seed).uniform(lo, hi, 41); return lambda x, z: np.interp((x * 1.7 + 20) % 40, np.arange(41), T) + .035 * np.cos(z * TAU / 20 + x * 1.3)
def stickshape(L, w, n=5): return [(sx * (L / 2 - w / 2) + w / 2 * math.cos(a), w / 2 * math.sin(a)) for sx, a0 in ((1, -PI / 2), (-1, PI / 2)) for a in np.linspace(a0, a0 + PI, n)]


# ------------------------------------------------------------------ the catapult
def spoon():      # pivot at the origin, the bowl behind at x = -11, open to the top
    t, k = np.linspace(0, TAU, 27), np.linspace(0, TAU, 11); bowl = [(0, -.57), (.45, -.40), (.75, -.02), (.93, .46), (1, 1.0), (.985, 1.13), (.93, 1.16), (.885, 1.04), (.78, .48), (.55, .07), (.28, -.15), (0, -.22)]; rows = [np.stack([-11 + 3.55 * s * np.cos(t), np.full(27, y), 3.05 * s * np.sin(t)], 1) for s, y in bowl]
    neck = [np.stack([np.full(11, x), y + h * np.cos(k), w * np.sin(k)], 1) for x, y, w, h in ((-7.85, .74, .98, .24), (-7.2, .60, .76, .36), (-6.3, .36, .58, .44), (-4.8, .10, .50, .47), (-2, 0, .51, .50), (3, 0, .60, .58), (4.55, 0, .66, .64), (4.95, 0, .46, .45), (5.05, 0, 0, 0))]
    out = lit([shade(p, lambda x, y, z: 1 - .12 * np.exp(-((x + 11) ** 2 + z ** 2) / 5) * (y > -.35) - .16 * step(4.3, 5.0, x)) for p in (gridout(rows, 'beech', 75, (-11, 1, 0), 4), gridout(neck, 'beech', 75, (-3, .1, 0), 8))], .35)
    return out + [tube([(x + .06 * math.cos(a), .64 * math.cos(a), .66 * math.sin(a)) for a in np.arange(8) / 8 * TAU], .13, 'band', 4, True) for x in (-.78, .80)] + [tube([(-.78 * s, .66, -.18), (0, .78, 0), (.80 * s, .66, .18)], .12, 'band', 4, caps=False) for s in (-1, 1)]
def frame():      # on y = 0, the pivot at y = 5.5; free between z = -2.6 and 2.6 except for the pencil and the two low cross sticks
    out = []; sk = stickshape(13.2, 1.5); up = rot('x', -PI / 2)
    for s in (-1, 1):
        z = s * 3.42; out += [cprism(sk, 0, .32, .07, 'beech', ('lo',), up, (0, 0, z)), cbox((0, 1.42, z), (6.6, 2.2, 1.55), .16, 'redw', skip=(0,)), cbox((0, 4.72, z), (2.5, 4.4, 1.5), .16, 'beechy', skip=(0,))]
        for k, m in ((-1, 'bluew'), (1, 'yellw')): out.append(cprism([(0, 0), (1.85, 0), (0, 2.1)] if k > 0 else [(0, 0), (0, 2.1), (-1.85, 0)], -.66, .66, .12, m, t=(k * 1.30, 2.52, z)))
        out += [tube([(x * (1.25 + .10), y + .12 * x * k, z + w * (.75 + .10)) for x, w in ((-1, -.82), (-.86, -1), (.86, -1), (1, -.82), (1, .82), (.86, 1), (-.86, 1), (-1, .82))], .115, 'band', 4, True) for y, k in ((3.62, 1), (3.90, -1), (6.42, .6))]
    out += [cprism(stickshape(8.6, 1.2), .30, .60, .07, 'beechz', ('lo',), rot('y', PI / 2) @ up, (x, 0, 0)) for x in (-4.9, 4.9)]
    return lit(out, .45) + lit([p.moved(rot('y', -PI / 2), (0, 5.5, .15)) for p in pencil(10.6, .40, 'pencily')], .8)


# ------------------------------------------------------------------ what the kings hold
def pan():      # the grip's end at the origin, the disc above it at y = 9.6, its flat bottom towards +x
    c = (0, 9.6, 0); L = lambda P, m, a=40: lathe(P, m, 28, 'x', c, a); worn = lambda p: shade(p, lambda x, y, z: .95 + .45 * step(2.7, .2, np.sqrt((y - 9.6) ** 2 + z ** 2)))
    out = [worn(L([(.30, 0), (.26, 2.55), (.02, 2.98), (-.56, 3.30)], 'pansteel')), L([(-.56, 3.30), (-.70, 3.42), (-.64, 3.60), (-.40, 3.53)], 'panworn', 70), worn(L([(-.40, 3.53), (.36, 3.22), (.57, 2.98), (.60, 0)], 'pansteel', 30))]
    out += [cbox((-.08, 5.45, 0), (.32, 1.9, 1.0), .10, 'panworn', M=rot('z', .05))] + [lathe([(0, .17), (.07, .12), (.09, 0)], 'panworn', 6, 'x').moved(rot('y', PI), (-.25, 5.55, z)) for z in (-.24, .24)]
    return lit(out, .3) + [lathe([(0, 0), (.02, .30), (.25, .52), (1.2, .60), (2.6, .52), (3.9, .60), (4.75, .54), (4.98, .40), (5.0, 0)], 'handler', 10, 'y', angle=50).moved(np.diag([.72, 1, 1]))]
def lid():      # the knob at the origin, the disc in front of it at x = 1.2
    dome = lathe([(.34, 0), (.46, 1.60), (.62, 1.74), (.60, 1.95), (.80, 2.80), (1.12, 3.50), (1.08, 3.68), (1.20, 3.80), (1.32, 3.70), (1.30, 3.42), (1.06, 2.3), (.86, 0)], 'shiny', 24, 'x', angle=36)
    return [shade(dome, lambda x, y, z: 1 - .22 * (np.abs(np.sqrt(y * y + z * z) - 1.74) < .02) - .22 * (np.abs(np.sqrt(y * y + z * z) - 3.68) < .02))] + [lathe([(-.50, 0), (-.46, .42), (-.22, .72), (.02, .66), (.22, .34), (.38, .46)], 'handler', 10, 'x', angle=60)]


def crownking():      # sits on a head that is a ball of radius 1.25 around the origin, like the hats
    n = 40; pk = lambda t: .5 + .5 * math.cos(5 * t); Y = lambda t: 1.62 + .70 * pk(t) ** 1.15; R = lambda y: 1.07 + .16 * (y - 1.1) ; T = np.linspace(0, TAU, n + 1); mk = lambda s, ys: [[(s * R(y(t)) * math.cos(t), y(t), s * R(y(t)) * math.sin(t)) for t in T] for y in ys]
    o = mk(1, (lambda t: 1.2, lambda t: 1.52, Y)); i = mk(.955, (lambda t: 1.3, Y)); g = outward(o, 'kgold'); inn = outward(i, 'kgold'); inn = Part(inn.V, inn.F[:, ::-1], -inn.N[:, ::-1], 'kgold'); lip = sheet([o[-1], i[-1]], 'kgold', up=(0, 1, 0))
    out = lit([g, shade(inn, lambda x, y, z: .82 + 0 * x), lip], .4) + [hoop((0, 1.50, 0), R(1.5) + .01, R(1.5) + .01, .05, 'kgold', 25, 4), ball((0, 1.12, 0), 1.0, 'kvelvet', 15, 5, (1, .86, 1), lo=.05), hoop((0, 1.15, 0), 1.13, 1.13, .185, 'kermine', 24, 5)]
    for k in range(12): a = (k + .5) * TAU / 12; y, r = (1.24, 1.275) if k % 2 else (1.08, 1.285); out.append(lit(col(lathe([(0, .07), (.05, 0)], 'kgem', 4, 'y').moved(align((math.cos(a), .4 if k % 2 else -.35, math.sin(a))) @ np.diag([1.7, 1, 1]), (r * math.cos(a), y, r * math.sin(a))), (.08, .07, .08)), .8))
    for k in range(5):
        a, b = k * TAU / 5, (k + .5) * TAU / 5; out += [ball((R(2.40) * math.cos(a), 2.42, R(2.40) * math.sin(a)), .155, 'kgold', 8, 5), lit(col(lathe([(-.03, .20), (.05, .16), (.09, 0)], 'kgem', 7, 'y', angle=15).moved(align((math.cos(a), -.16, math.sin(a))) @ np.diag([1.3, 1, 1]), (R(1.84) * math.cos(a), 1.84, R(1.84) * math.sin(a))), ((.90, .07, .12), (.08, .32, .90), (.08, .66, .32), (.62, .14, .78), (.96, .50, .08))[k]), .6), ball((R(1.6) * math.cos(b), 1.72, R(1.6) * math.sin(b)), .09, 'pearl', 6, 3)]
    return front(shift(out, (-.08, .10, 0), rot('z', .08)) + SCALP())
SCALP = lambda: ghost([ball((0, .05, 0), 1.42, 'white', 20, 14)])


# ------------------------------------------------------------------ china
PIGTURN = .44
def piggy():      # on y = 0; the snout towards -x, turned a little so that a flank is seen too
    f = Field((-5.4, 5.7), (-.2, 8.3), (-4.1, 4.1), .13); A = both(f); d = smin(egg(f, (-.45, 3.85, 0), (4.05, 3.22, 3.40)), egg(f, (2.45, 4.35, 0), (2.25, 2.35, 2.50)), 1.1)
    for x, a in ((2.0, .25), (-2.45, -.10)): d = smin(d, cap(A, (x, 1.7, 1.6), (x + a, .25, 1.85), 1.22, 1.02), .5)
    sn = smax(np.sqrt((f.Y - 3.9) ** 2 + (f.Z * .88) ** 2) - 1.14, np.abs(f.X - 4.3) - .80, .30); d = smin(d, sn, .38); er = cap(A, (2.15, 5.7, 1.55), (2.75, 7.10, 2.45), 1.12, .34); er = smax(er, np.abs((f.X - 2.35) * .90 - (f.Y - 6.2) * .42) - .28, .24); d = smin(d, er, .3); d = smax(d, -egg(A, (3.02, 6.35, 2.02), (.40, .78, .56)), .16); d = smax(d, -f.Y, .25)
    skin = Skin(f, d); p = areas(solid(f, d, 'cpink', 1240, longest=2.6), [([lambda x, y, z: .17 - np.abs(z), lambda x, y, z: 1.15 - np.abs(x + .75), lambda x, y, z: y - 5.5], 'cslot')])
    def paintp(x, y, z):      # blushing cheeks, snout, ears and feet
        c = np.tile(MAT['cpink'][0], (len(x), 1)); c = lay(c, (.90, .36, .46), .75 * np.exp(-(((x - 3.0) / .9) ** 2 + ((y - 3.65) / .75) ** 2)) * step(1.5, 1.9, np.abs(z))); c = lay(c, (.93, .44, .53), .8 * step(4.75, 4.95, x)); c = lay(c, (.93, .44, .53), .85 * step(2.45, 2.62, x - .42 * (y - 6.2)) * step(5.9, 6.2, y)); return lay(c, (.88, .38, .47), .85 * step(.75, .45, y))
    p = [q.tint(paintp) if q.mat == 'cpink' else q for q in p]; T = np.linspace(0, 1, 15); tail_ = tube([(-4.30 - .30 * min(1, t * 3) - .45 * t, 4.55 + .52 * math.sin(t * 7.6), .56 * (1 - math.cos(t * 7.6)) - .10) for t in T], [.30, .24, .22, .20, .12], 'cpink', 6)
    out = prebake(p, 2.6) + lit([tail_], .4)
    for s in (-1, 1):
        X, N = skin.on((4.2, 5.30, s * 1.12), (1, .25, s * .25)); out += [ball((0, 0, 0), .34, 'ceye', 9, 6, (1, .42, 1.25)).moved(align(N[0]), X[0]), ball((0, 0, 0), .09, 'pearl', 5, 3).moved(np.eye(3), X[0] + N[0] * .09 + np.array([.03, .13, .06 * s]))]
        out += [skin.decal((5.0, 3.92, s * .42), (1, 0, 0), OVAL(.34, .20, 7), 'cpaint', (.42, .10, .18), a=0, mid=0)]
    P, N = skin.on([(4.0 - .25 * abs(t), 2.46 + .34 * t * t, t * 1.05) for t in np.linspace(-1, 1, 7)], (1, -.15, 0)); out.append(ridge(P, N, .07, .05, 'cpaint', (.66, .18, .27)))
    B, Y, R = (.18, .40, .84), (1, .84, .24), (.99, .97, .95); leaf = [(0, .05), (.35, .26), (.95, 0), (.35, -.26)]
    for c, n_, r, a, k in (((-.6, 4.5, 3.3), (0, .25, 1), 1.15, .2, B), ((-2.7, 3.1, 2.8), (-.35, -.1, 1), .80, .7, R), ((1.15, 2.85, 3.0), (.1, -.2, 1), .76, 0, R), ((-2.5, 5.7, 1.9), (-.5, .8, .75), .76, .3, R), ((-.6, 4.5, -3.3), (0, .25, -1), 1.15, .5, B), ((-2.7, 3.1, -2.8), (-.35, -.1, -1), .80, .2, R), ((1.15, 2.85, -3.0), (.1, -.2, -1), .76, .4, R), ((.9, 6.2, 0), (.42, 1, 0), .66, .4, B)):
        out += [skin.decal(c, n_, BLOOM(r), 'cpaint', k, .03, a, .5 if r > 1 else 0), skin.decal(c, n_, OVAL(r * .27, r * .27, 6), 'cpaint', Y, .055, a, 0)]
        if r > 1:
            for q in (.9, 2.5): M = align(n_) @ rot('y', a + q); out.append(skin.decal(np.array(c) + M[:, 0] * r * .95, n_, leaf, 'cpaint', (.24, .58, .34), .025, a + q, 0))
    return [p.moved(rot('y', PI - PIGTURN), (.0, 0, 0)) for p in out]
def shard(seed, outl, R=(3.5, 3.5), th=.36, flower=None):      # a broken piece of the pig: pink outside (up), white inside, the raw clay at the edge
    P = np.array(outl, float); n = len(P); lift = lambda q, r: np.sqrt(np.maximum(r * r - (q ** 2).sum(1) * np.array(1.0), .01)); rr = np.random.default_rng(seed).uniform(-.05, .05, (n, 2)); r0 = R[0]
    def lay3(q, r, s=1.): h = lift(q, r0); N_ = np.c_[q[:, 0], h, q[:, 1]] / r0; return N_ * r, N_
    Q = np.concatenate([[[0, 0]], P * .55, P]); To, No = lay3(Q, r0); Ti, Ni = lay3(np.concatenate([[[0, 0]], (P + rr) * .55, P + rr]), r0 - th); F = []
    for i in range(n): j = (i + 1) % n; F += [[0, 1 + j, 1 + i], [1 + i, 1 + j, 1 + n + j], [1 + i, 1 + n + j, 1 + n + i]]
    F = np.array(F); f = np.cross(To[F[:, 1]] - To[F[:, 0]], To[F[:, 2]] - To[F[:, 0]]); F = np.where(((f * No[F].mean(1)).sum(1) < 0)[:, None], F[:, ::-1], F); o = Part(To, F, No[F], 'cpink'); i_ = Part(Ti, F[:, ::-1], -Ni[F[:, ::-1]], 'cwhite'); E = grid_part([np.r_[To[1 + n:], To[1 + n:2 + n]], np.r_[Ti[1 + n:], Ti[1 + n:2 + n]]], 'cbisque', 5)
    if (np.cross(E.V[E.F[:, 1]] - E.V[E.F[:, 0]], E.V[E.F[:, 2]] - E.V[E.F[:, 0]]) * (E.V[E.F].mean(1) - To.mean(0)) * [1, 0, 1]).sum() < 0: E = grid_part([np.r_[Ti[1 + n:], Ti[1 + n:2 + n]], np.r_[To[1 + n:], To[1 + n:2 + n]]], 'cbisque', 5)
    out = [o, i_, E]
    if flower:
        c, r, k = flower; q = np.array(BLOOM(r)) + c; q = np.concatenate([[c], q]); V, N = lay3(q, r0 + .04); G = np.array([[0, 1 + (i + 1) % 20, 1 + i] for i in range(20)]); f = np.cross(V[G[:, 1]] - V[G[:, 0]], V[G[:, 2]] - V[G[:, 0]]); G = np.where(((f * N[G].mean(1)).sum(1) < 0)[:, None], G[:, ::-1], G); out.append(col(Part(V, G, N[G], 'cpaint'), k))
    V = np.concatenate([p.V for p in out]); m = (V.min(0) + V.max(0)) / 2; return lit([p.moved(np.eye(3), -m) for p in out], .5)
def shard1(): return shard(1, [(2.3, .2), (1.2, 1.35), (.5, 1.75), (-.6, 1.3), (-2.2, 1.1), (-1.75, -.1), (-2.1, -1.0), (-.4, -1.55), (.9, -1.1)], flower=((-.35, .05), .85, (.18, .40, .84)))
def shard2(): return shard(2, [(1.75, .9), (.3, 1.5), (-1.2, .8), (-1.75, -.5), (-.5, -.75), (.4, -1.6), (1.1, -.45)])
def shard3(): return shard(3, [(1.45, -.6), (1.0, .5), (.1, 1.55), (-.7, .4), (-1.5, -.2), (-.6, -1.0), (.5, -.75)])
def penny():      # flat on the xz plane
    n = 22; out = [lathe([(-.17, 1.30), (.17, 1.30)], 'coin', n, 'y')]; S = STAR(.76, .45)
    for s in (1, -1): out += [q.moved(np.diag([1., s, 1])) for q in (lathe([(.17, 1.30), (.175, 1.08)], 'coin', n, 'y'), shade(lathe([(.150, 1.08), (.09, 0)], 'coin', n, 'y', angle=20), lambda x, y, z: .52 + .34 * step(1.08, .55, np.sqrt(x * x + z * z))), smooth_part([(0, .175, 0)] + [(x, .125, z) for x, z in S], [[0, 1 + (i + 1) % 10, 1 + i] for i in range(10)], 'coin', 3))]
    return lit(out, .8)


# ------------------------------------------------------------------ the windmill
def sails():      # turn about the x axis; the player sees them from -x
    out = [cbox((.10, 0, 0), (.76, 42, 1.3), .16, 'beechy', taper=lambda V: V * np.c_[np.ones(len(V)), np.ones(len(V)), 1 - .32 * np.abs(V[:, 1]) / 21]), cbox((-.06, 0, 0), (.76, 1.3, 42), .16, 'beechz', taper=lambda V: V * np.c_[np.ones(len(V)), 1 - .32 * np.abs(V[:, 2]) / 21, np.ones(len(V))])]
    g = [[(-.14 - .34 * math.sin(PI * u) * math.sin(PI * (v * .92 + .04)) ** .5, 5.1 + 15.7 * v, .12 + 2.20 * u) for u in (0, .33, .67, 1)] for v in np.linspace(0, 1, 6)]
    arm = [cbox((.02, 13, s * 2.27), (.48, 16.2, .46), .10, 'beechy') for s in (-1, 1)] + [bx((.05, y, 0), (.36, .44, 4.4), 'beechz') for y in (5.12, 8.25, 11.4, 14.6, 17.75, 20.86)] + leaf2(g, 'sail')
    for k in range(4):
        for p in arm: q = p.moved(rot('x', k * PI / 2)); q.mat = {'beechy': 'beechz', 'beechz': 'beechy'}.get(p.mat, p.mat) if k % 2 else p.mat; out.append(q)
    hub = [lathe([(-.62, 0), (-.62, 1.25), (-.42, 1.55), (.42, 1.55), (.62, 1.25), (.62, 0)], 'redw', 16, 'x', angle=50), lathe([(-1.28, 0), (-1.18, .36), (-.92, .56), (-.72, .50), (-.62, .82), (-.58, .84)], 'brass', 12, 'x', angle=60)]; return lit(out, .6) + hub
def mill():      # on y = 0, the axle at y = 21; written facing +z, turned to face -x
    hw = lambda y: 4 - 1.5 * y / 19.4; body = cprism([(-4, 0), (4, 0), (2.5, 19.4), (-2.5, 19.4)], -1.3, 1.3, .25, 'creamw', (0,)); out = lit([body, cprism([(-4.05, 0), (4.05, 0), (3.9, 2.0), (-3.9, 2.0)], -1.48, 1.48, .16, 'stonew', (0,)), cprism([(-hw(10.1) - .15, 10.1), (hw(10.1) + .15, 10.1), (hw(10.9) + .15, 10.9), (-hw(10.9) - .15, 10.9)], -1.46, 1.46, .12, 'redw')], .9)
    roof = [(3.05, 19.0), (2.95, 20.6), (2.35, 23.0), (1.35, 25.3), (.35, 26.95)]; out += lit([cprism([(-x, y) for x, y in roof[:1]] + roof + [(-x, y) for x, y in roof[:0:-1]], -1.52, 1.52, .22, 'redw'), cprism([(-3.35, 18.5), (3.35, 18.5), (3.25, 19.3), (-3.25, 19.3)], -1.6, 1.6, .14, 'whitew')], .8)
    more = [lathe([(1.45, 1.15), (1.56, 1.15), (1.60, .62)], 'brass', 12, 'z', (0, 21, 0)), lathe([(1.5, .56), (2.32, .56), (2.40, .44), (2.40, 0)], 'axlewood', 9, 'z', (0, 21, 0))]
    arch = lambda w, h: [(-w, 0), (w, 0), (w, h - w * .85), (w * .72, h - w * .28), (0, h), (-w * .72, h - w * .28), (-w, h - w * .85)]
    more += [cprism(arch(1.62, 5.0), 1.2, 1.54, .08, 'whitew', ('lo', 0)), cprism(arch(1.22, 4.5), 1.3, 1.60, .08, 'bluew', ('lo', 0)), ball((.72, 2.1, 1.62), .17, 'brass', 6, 4)]
    def window(y, w, h, shut=True, zz=1.30):
        q = [cbox((0, y, zz + .06), (w + .5, h + .5, .3), .07, 'whitew', skip=('lo',)), bx((0, y, zz + .20), (w, h, .06), 'glassw', skip=('-z', '+y', '-y', '+x', '-x')), bx((0, y, zz + .20), (.16, h, .12), 'whitew', skip=('-z', '+y', '-y')), bx((0, y, zz + .20), (w, .16, .12), 'whitew', skip=('-z', '+x', '-x'))]
        return q + [cbox((s * (w / 2 + .62), y, zz + .04), (.66, h + .4, .26), .07, 'greenw', skip=('lo',)) for s in (-1, 1) if shut]
    more += window(7.9, 1.5, 1.9) + window(14.6, 1.3, 1.7); more += [bx((0, 6.45, 1.55), (2.3, .5, .42), 'axlewood', skip=('-z', '-y'))] + [col(ball((x, 6.86, 1.60), .27, 'sweetie', 6, 3), c) for x, c in ((-.8, TOY['r']), (-.27, TOY['y']), (.27, TOY['p']), (.8, TOY['r']))]
    for x, y in ((-2.6, 3.2), (2.5, 4.3), (-2.45, 5.6), (2.2, 8.6), (-2.3, 9.3), (-1.9, 12.3), (1.95, 12.0), (1.75, 17.0), (-1.55, 17.5)): more.append(flat([(-.5, -.22), (.5, -.22), (.5, .22), (-.5, .22)], 'brickw', np.array(MAT['brickw'][0]) * (.92 + .16 * (x > 0)), t=(x, y, 1.325)))
    B = rot('y', PI); more += [p.moved(B) for p in window(8.5, 1.5, 1.9, False)[:2] + window(14.6, 1.3, 1.7, False)[:2]]
    for p in more: p.lit = max(p.lit, .6)
    return front(out + more)


# ------------------------------------------------------------------ the jelly
def jelly():      # on y = 0, 12 flutes in two tiers, a ring on top with a dimple in it
    prof = [(0, 6.42, .50), (.45, 6.56, .54), (2.6, 6.40, .55), (6.4, 5.82, .52), (8.1, 5.32, .42), (8.75, 4.75, .30), (9.3, 4.62, .34), (12.0, 4.25, .34), (13.7, 3.65, .20)]; n = 60; t = np.arange(n) / n * TAU; lobe = np.array([-1.1, .52, 1, 1, .52])[np.arange(n) % 5]      # round lobes with a groove between them
    rows = [np.stack([(r + a * lobe) * np.cos(t), np.full(n, y) + .08 * a * lobe * (y > 0), (r + a * lobe) * np.sin(t)], 1) for y, r, a in prof]; u = t[::2]; rows += [np.stack([r * np.cos(u), np.full(n // 2, y), r * np.sin(u)], 1) for y, r in ((14.65, 2.85), (15.0, 1.95), (14.55, 1.05))] + [[(0, 13.6, 0)]]
    p = rings(rows, 'jelly', 75); R = lambda x, z: np.sqrt(x * x + z * z); return lit([p.tint(lambda x, y, z: grey(np.clip(.76 + .24 * step(0, 13, y) - .20 * np.exp(-((np.arctan2(z, x) * 12 / TAU + .5) % 1 - .5) ** 2 / .02) * (y < 13.8) * (R(x, z) > 3) - .14 * (R(x, z) < 1.2), 0, 1)))], .6)
def plate():      # the jelly stands in its well, at y = 0.35
    n = 42; prof = [(0, 6.1), (.88, 10.46), (1.0, 10.46), (.92, 9.95), (.84, 9.50), (.38, 7.5), (.35, 0)]; seg = lambda a, b, m: lathe(prof[a:b], m, n, 'y', angle=36); return lit([seg(0, 4, 'plate'), seg(3, 5, 'plateb'), seg(4, 7, 'plate')], .6)


# ------------------------------------------------------------------ the toy train's wagon and its track
def wagon():      # rolls along z; the platform's top at y = 6, 13 x 15
    out = [cbox((0, 5.55, (k - 2) * 3.0), (13, .9, 2.94), .16, 'beech', skip=(0,)) for k in range(5)] + [cbox((0, 4.36, 0), (11.6, 1.52, 14.4), .20, 'bluew')]
    for x in (-1, 1):
        for z in (-4.5, 4.5):
            w = [lathe([(-.70, 0), (-.70, 1.76), (-.44, 1.80), (-.36, 1.55), (.46, 1.50), (.28, 1.04), (.28, 0)], 'redw', 12, 'x', angle=40), lathe([(.28, .52), (.58, .44), (.68, 0)], 'brass', 7, 'x', angle=70)]; out += [p.moved(np.diag([1. * x, 1, 1]), (x * 4.45, 1.8, z)) for p in w]
    for s in (-1, 1): out += [lathe([(7.1, .34), (7.72, .34), (7.80, .80), (8.02, .74), (8.10, 0)], 'brass', 8, 'z', angle=40).moved(np.diag([1, 1, 1. * s]), (x, 4.4, 0)) for x in (-3.7, 3.7)] + [bx((0, 4.4, s * 7.4), (1.1, .5, .5), 'axlewood', skip=('-z' if s > 0 else '+z',))]
    return lit(out + [bx((0, 1.8, z), (8.2, .5, .5), 'axlewood', skip=('-x', '+x')) for z in (-4.5, 4.5)], .5)
def track():      # 20 long along z, fits its own ends
    half = [(0, .9)] + [(x, .9) for x in (.9, 1.8, 2.7)] + [(3.52, .9), (3.66, .42), (4.74, .42), (4.88, .9), (5.6, .9), (6.36, .9), (6.5, .74), (6.5, 0)]; P = [(-x, y) for x, y in half[:0:-1]] + half; g = grain(5); zs = np.linspace(-10, 10, 4); p = sheet([[(x, y, z) for x, y in P] for z in zs], 'beechz', angle=30)
    if p.N[:, :, 1].mean() < 0: p = sheet([[(x, y, z) for x, y in P[::-1]] for z in zs], 'beechz', angle=30)
    p = p.tint(lambda x, y, z: np.array(BEECH) * (g(x, z) * np.where(y < .5, .74, 1))[:, None]); V, F = prism([(x, y) for x, y in P if y > .5 or abs(x) > 4 or 1][::1], 10); F = np.array(F); k = np.abs(np.array(V)[F][:, :, 2].mean(1)) > 9.9; ends = smooth_part(V, F[k], 'endgrain', 5); return lit([p, ends], .75)


# ------------------------------------------------------------------ the seesaw
def wedge():      # a round bar along x at y = 5.6 on a trestle
    out = [lathe([(-5.72, 2.4), (5.72, 2.4)], 'beech', 22, 'x', (0, 5.6, 0))] + [q.moved(np.diag([1. * s, 1, 1]), (0, 5.6, 0)) for s in (-1, 1) for q in (lathe([(5.72, 2.4), (6.0, 2.1), (6.0, 0)], 'redw', 22, 'x', angle=60),)]
    side = [(-4.4, 0), (4.4, 0), (4.4, .9), (1.75, 5.4), (-1.75, 5.4), (-4.4, .9)]; out += [cprism(side, -.85, .85, .18, 'bluew', (), rot('y', PI / 2), (x, 0, 0)) for x in (-3.7, 3.7)]
    return lit(out + [lathe([(-2.9, .5), (-2.0, .5), (-1.7, .85), (-1.3, .55), (0, .74), (1.3, .55), (1.7, .85), (2.0, .5), (2.9, .5)], 'yellw', 9, 'x', (0, 1.7, 0), 50)], .45)
def plank():      # 12 x 1.6 x 50, its middle at the origin; red ends with a target on top
    k = .06; g = grain(11, .87, 1.07); box = cprism([(-6, -.8), (6, -.8), (6, .8), (-6, .8)], -25, 25, .22, 'beechz', (2,)); red = [(lambda x, y, z, s=s: (s * z - 18) * k, 'redp') for s in (-1, 1)]
    out = [q if q.mat == 'redp' else q.tint(lambda x, y, z: np.array(BEECH) * (g(x * 1.0 + y * 2, z) * np.where(np.abs(x) > 5.9, .96, 1))[:, None]) for q in areas(box, red)]; xs = np.linspace(-5.78, 5.78, 15)
    for a, b, m in ((-24.78, -18, 1), (-18, 18, 5), (18, 24.78, 1)):
        q = sheet([[(x, .8, z) for x in (xs if m > 1 else (-5.78, 5.78))] for z in np.linspace(a, b, m)] if m > 1 else [[(x, .8, z) for x in (-5.78, 5.78)] for z in (a, b)], 'beechz' if m > 1 else 'redp'); out.append(q.tint(lambda x, y, z: np.array(BEECH) * g(x, z)[:, None]) if m > 1 else q)
    out = prebake(out, 2.); up = rot('x', -PI / 2)
    for s in (-1, 1):
        T = rot('y', 0 if s < 0 else PI) @ up; c = (0, .845, s * 21.4); out.append(flat(STAR(1.75, .45), 'whitep', TOY['w'], T, c)); r = sheet([[(q * math.cos(t), 0, q * math.sin(t)) for t in np.linspace(0, TAU, 25)] for q in (2.25, 2.75)], 'whitep'); out.append(lit(r.moved(np.eye(3), c), 1.))
    return out


# ------------------------------------------------------------------ the bell
def bell():      # fits a ball of radius 1 around the origin; its foot reaches down to y = -1, where the post ends
    base = lathe([(-1.0, .34), (-.88, .36), (-.70, .70), (-.60, .80), (-.44, .80), (-.41, .3)], 'redw', 22, 'y', angle=35); dome = lathe([(-.36, .60), (-.35, .85), (-.30, .87), (-.12, .80), (.12, .71), (.34, .54), (.49, .32), (.56, .06)], 'bellbrass', 24, 'y', angle=48)
    return lit([base, dome], .25) + [lathe([(.52, .10), (.66, .075), (.69, .16), (.81, .19), (.94, .13), (.985, 0)], 'bellbrass', 10, 'y', angle=70)]
def bellpost():      # 1 high, stretched to any height by the game
    return lit([lathe([(0, 1.62), (.045, 1.62), (.065, 1.42)], 'redw', 14, 'y', angle=30), lathe([(.065, 1.42), (.09, .90), (.90, .88), (.925, 1.16), (.985, 1.16), (1.0, 0)], 'whitew', 14, 'y', angle=40)], .45)


# ------------------------------------------------------------------ the cat
def furry(parts, tufts, size, w=.11): n = sum(len(q.F) for q in parts); return parts + [fuzz(q, max(12, int(tufts * len(q.F) / n)), size, w) for q in parts if q.mat in ('gingf', 'gingd', 'cream_f')]
def paw():      # reaches towards +z: toes at z = 13, the leg goes back to z = -40
    f = Field((-41, 14), (-5.5, 6), (-7, 7), .36); A = both(f); d = chain(f, [(6, .2, 0, 3.0), (-3, .6, 0, 3.0), (-16, 1.4, 0, 3.4), (-36.2, 2.6, 0, 3.8)], 1.2); d = smin(d, egg(f, (6.4, -.2, 0), (5.0, 3.1, 5.4)), 1.4)
    for x, z in ((10.35, 1.52), (9.3, 4.2)): d = smin(d, egg(A, (x, -.55, z), (2.35, 2.25, 1.62)), .42)
    p = solid(f, d + .10 * wob(f.X, f.Y, f.Z, .5), 'gingf', 360, longest=11); st = [(band(lambda x, y, z, k=k: .3 * (x - k + .16 * y), .3 * w) + [lambda x, y, z: .3 * (y + 1.0)], 'gingd') for k, w in ((-4.2, .85), (-10.0, 1.0), (-16.6, 1.15), (-24.0, 1.25), (-32.0, 1.3))]; p = areas(p, [(lambda x, y, z: .3 * (x - 3.0 - .35 * y), 'cream_f')] + st)
    out = furry(p, 200, 1.0, .14); skin = Skin(f, d)
    for s in (-1, 1):
        for x, z, a in ((12.5, 1.55, .06), (11.4, 4.35, .22)): out.append(tube([(x - .7, -.95, s * z), (x + .25, -1.15, s * (z + a * .3)), (x + .75, -1.75, s * (z + a * .5))], [.36, .28, .04], 'claw', 4))
        for x, z in ((10.4, 1.5), (9.2, 4.0)): out.append(skin.decal((x, -2.6, s * z), (.15, -1, 0), OVAL(1.0, .72, 8), 'pink', MAT['pink'][0], .05, 0, 0))
    return front(out + [skin.decal((5.6, -3.0, 0), (0, -1, 0), OVAL(1.7, 2.4, 9), 'pink', MAT['pink'][0], .05, 0, 0)])
def sleephead():      # the head of home/cathead, asleep; facing +x, its turning point at the origin
    f = Field((-8.5, 10.5), (-7, 12), (-9.5, 9.5), .34); A = both(f); d = smin(egg(f, (0, .4, 0), (7.0, 6.4, 7.5)), egg(A, (5.2, -2.2, 1.5), (2.9, 2.2, 2.3)), 1.4); d = smin(d, egg(A, (3.0, -1.8, 4.2), (3.4, 3.2, 3.0)), 1.6); ear = smax(cap(A, (-1.2, 4.0, 4.2), (-1.6, 10.8, 5.6), 3.1, .35), np.abs(f.X + 1.0 - .12 * (f.Y - 4)) - 1.0, .7); d = smin(d, ear, .9); d = smax(d, -egg(A, (.4, 6.9, 4.8), (.9, 3.0, 1.55)), .3)
    p = areas(solid(f, d, 'gingf', 740, longest=4.5), [(lambda x, y, z: 1 - np.sqrt(((x - 8.0) / 4.6) ** 2 + ((y + 3.4) / 3.3) ** 2 + (z / 4.7) ** 2), 'cream_f'), ([lambda x, y, z: y - 5.0, lambda x, y, z: x + .35, lambda x, y, z: 1.35 - np.abs(np.abs(z) - 4.8)], 'pink')] + [([lambda x, y, z: y - 3.2, lambda x, y, z: x + 3.0] + band(lambda x, y, z, k=k: z - k, .42), 'gingd') for k in (-1.9, 0, 1.9)])
    skin = Skin(f, d); out = furry(p, 175, .95, .13) + [ball((8.0, -1.2, 0), .85, 'pink', 8, 5, (.7, .75, 1.2)), tube([(8.1, -1.8, 0), (7.9, -3.0, 0)], .13, 'nose', 4, caps=False)]
    for s in (-1, 1):
        P, N = skin.on([(6.5, 1.75 - .95 * math.sin(PI * u) + .55 * u, s * (1.75 + 3.3 * u)) for u in np.linspace(0, 1, 6)], (1, .15, s * .45), 3); out += [tube(P + N * .10, [.12, .22, .22, .20, .10], 'nose', 4), tube([(7.9, -3.0, 0), (7.4, -3.7, s * 1.0), (6.5, -3.5, s * 2.1)], .13, 'nose', 4, caps=False)]
        out += [tube([(6.9, -2.2 + k * .5, s * 2.6), (6.6, -2.1 + k * 1.3, s * 6.2), (5.4, -2.4 + k * 2.4, s * 10.2)], [.10, .08, .03], 'whisk', 3, caps=False) for k in (-1, 0, 1)]
    return out
def catsleep():      # curled up on y = 0: 44 along z, its face towards -x at the end of -z
    f = Field((-15.5, 15.5), (-.4, 18), (-22.5, 22.8), .5); d = chain(f, [(-1.2, 7.4, 12.6, 8.7), (5.2, 8.0, 4.5, 8.8), (5.4, 7.9, -5.0, 8.3), (1.0, 6.4, -13.0, 7.2)], 2.5); d = smin(d, egg(f, (-4.6, 5.8, 10.6), (7.2, 6.4, 8.2)), 1.3); d = smin(d, egg(f, (-2, 4.0, 0), (8, 4.5, 11)), 2)
    d = smin(d, chain(f, [(-6.0, 2.0, 8.5, 2.3), (-9.6, 1.9, 1.5, 2.0), (-9.9, 1.7, -.8, 2.1)], .6), .7); d = smin(d, chain(f, [(-2, 3.0, -4.5, 2.8), (-10.2, 2.0, -4.6, 2.2), (-12.2, 1.8, -5.4, 2.2)], .6), .8); d = smax(d + .16 * wob(f.X, f.Y, f.Z, .28), -f.Y, .5)
    c = (-5.5, 1.0); st = []; taper = lambda line, w: [lambda x, y, z: .3 * (w(x, y, z) - line(x, y, z)), lambda x, y, z: .3 * (w(x, y, z) + line(x, y, z))]      # times .3: split() leaves triangles whole on which a function changes by more than 6
    for a in (-.98, -.60, -.20, .20, .60, 1.02): u, v = math.cos(a), math.sin(a); st.append((taper(lambda x, y, z, u=u, v=v: (z - c[1]) * u - (x - c[0]) * v, lambda x, y, z, u=u, v=v: .10 + .085 * ((x - c[0]) * u + (z - c[1]) * v - 6)) + [lambda x, y, z, a=a: .3 * (y - 6.5 - 1.5 * math.sin(a * 9))], 'gingd'))
    for k, t in ((8.8, 13.6), (13.4, 13.0)): line = lambda x, y, z, k=k: z - k + .22 * (y - 6); st.append((taper(line, lambda x, y, z: .24 * (y - 4.0)) + taper(line, lambda x, y, z, t=t: .24 * (t - y)) + band(lambda x, y, z, k=k: .3 * (z - k + .22 * (y - 6)), .27) + [lambda x, y, z: .3 * (-5.5 - x)], 'gingd'))
    p = solid(f, d, 'gingf', 800, sym=False, longest=9); p = areas(cut_base(p, .05), st + [([lambda x, y, z: .3 * (2.0 - z), lambda x, y, z: .3 * (-6.6 - x), lambda x, y, z: .3 * (4.8 - y)], 'cream_f')]); out = furry(p, 370, 1.15, .14)
    T = [(-1.0, 2.8, 19.6), (-7.0, 2.5, 18.8), (-11.4, 2.3, 14.6), (-13.0, 2.2, 8.6), (-13.3, 2.2, 3.0), (-12.6, 2.1, -1.6)]; g = Field((-15.8, 1.5), (-.3, 5.8), (-4.2, 22.5), .34); P = np.array(T); e = chain(g, [(*q, r) for q, r in zip(T, (2.3, 2.2, 2.15, 2.1, 2.0, 1.6))], 1.0); L = np.linspace(0, 1, len(T))
    cuts = [((-4.2, 19.3), (1, .1)), ((-8.8, 17.4), (1, .75)), ((-11.9, 13.0), (.35, 1)), ((-13.0, 8.4), (.05, 1)), ((-13.3, 4.2), (-.05, 1))]; bands = []
    for (x0, z0), (u, v) in cuts: q = math.hypot(u, v); bands.append((band(lambda x, y, z, x0=x0, z0=z0, u=u / q, v=v / q: (x - x0) * u + (z - z0) * v, .85) + [lambda x, y, z, x0=x0, z0=z0: 4.2 - np.hypot(x - x0, z - z0)], 'gingd'))
    t = areas(cut_base(solid(g, smax(e, -g.Y, .3), 'gingf', 190, sym=False, longest=6), .05), bands); out += furry(t, 70, 1.0, .14)
    out += shift(sleephead(), (-6.6, 6.5, -12.6), rot('y', PI + .30) @ rot('z', -.10) @ rot('x', -.10))
    for q in out: q.V[:, 1] = np.maximum(q.V[:, 1], 0)
    return out


# ------------------------------------------------------------------ gingerbread
def biscuit(w, h, t, segs, seed):      # w along x, t along z; a wavy line of icing above and below on every side, sweets between them
    r = np.random.default_rng(seed); out = [cbox((0, 0, 0), (w, h, t), .42, 'ginger')]; k = 0; cs = [TOY[c] for c in 'rygbpo']
    for a in range(4):
        long = a % 2 == 0; L, dep, m = (w, t, segs[0]) if long else (t, w, segs[1]); M = rot('y', a * PI / 2)
        for y0 in (h / 2 - 1.02, -h / 2 + 1.02): x = np.linspace(-L / 2 + .66, L / 2 - .66, m + 1); out.append(ridge([(u, y0 + (.38 if i % 2 else -.38), dep / 2) for i, u in enumerate(x)], (0, 0, 1), .21, .20, 'ice', ends=False).moved(M))
        for x in ((-L / 4, L / 4) if L > 6 else (0,)): out.append(col(lathe([(0, .74), (.26, .60), (.40, 0)], 'sweetie', 8, 'z', angle=70).moved(M @ rot('z', r.uniform(0, 1)), M @ np.array([x, 0, dep / 2 - .01])), cs[(k * 5 + seed) % 6])); k += 1
    return lit(out, .6)
def gblock(): return biscuit(4.4, 6, 4.4, (6, 6), 0)
def gwall(): return biscuit(10, 6, 4, (11, 5), 3)
def iplate():      # 11 x 1.4 x 11: the icing runs over the edge
    n = 36; t = (np.arange(n) + .5) / n * TAU; q = lambda a: np.stack([a * np.sign(np.cos(t)) * np.abs(np.cos(t)) ** .26, a * np.sign(np.sin(t)) * np.abs(np.sin(t)) ** .26], 1); r = np.random.default_rng(4); drip = .14 - .72 * np.array([0, .75, 1, .7])[np.arange(n) % 4] * np.repeat(r.uniform(.35, 1, 9), 4); ring_ = lambda a, y: np.c_[q(a)[:, 0], np.broadcast_to(y, n), q(a)[:, 1]]
    c, k = 5.32, 1.5; P = [(sx * (c - k + k * u), sy * (c - k + k * v)) for sx, sy, o in ((1, -1, 0), (1, 1, 1), (-1, 1, 0), (-1, -1, 1)) for u, v in (((0, 1), (.71, .71), (1, 0)) if not o else ((1, 0), (.71, .71), (0, 1)))]
    return lit([cprism(P, -.70, .45, .20, 'ginger', ('hi',), rot('x', -PI / 2)), rings([ring_(5.26, drip - .05), ring_(5.50, drip + .12), ring_(5.46, .50), ring_(5.12, .70), [(0, .70, 0)]], 'ice', 62)], .6)


# ------------------------------------------------------------------ small things
def pouch():      # an open bag on its side, 8 long, the mouth towards +x
    n = 21; prof = [(-3.98, 0, 0), (-3.75, 1.25, .02), (-2.8, 2.25, .02), (-1.2, 2.62, .02), (.5, 2.30, .03), (1.55, 1.62, .06), (2.05, 1.32, .08), (2.65, 1.62, .08), (4.0, 2.42, .07), (3.94, 2.24, .07), (2.6, 1.42, .08), (1.8, .9, 0), (1.75, 0, 0)]; t = np.linspace(0, TAU, n + 1); rows = []
    for x, r, a in prof: R = r * (1 + a * np.cos(7 * t + .4 * x) + .035 * np.sin(3 * t + x * 1.7) * (x < 1.6) * (r > 0)); cy = max(r * .93, 1.58 if 1 < x < 3 else 0) + .03 * x; cy = 1.72 if r == 0 else cy; y = cy + R * np.sin(t); y = np.where(y < .25, .25 - .25 * np.tanh((.25 - y) / .25), y); rows.append(np.stack([x + .16 * np.cos(5 * t + 1) * (x > 3.5), y, R * np.cos(t) * 1.06], 1))
    p = gridout(rows, 'pouch', 80, (-1, 2.2, 0), 5); inner = p.F.min(1) >= 8 * (n + 1); p, q = take(p, ~inner), take(p, inner); q.tint(lambda x, y, z: grey(.22 + .62 * np.clip((x - 1.7) / 2.3, 0, 1)))
    cy = 1.61; out = lit([p, q], .35) + [hoop((0, 0, 0), 1.42, 1.38, .15, 'string', 12, 4).moved(rot('z', PI / 2), (2.05, cy, 0))]
    return out + [tube([(2.05, cy + .4, s * 1.35), (2.5 + .3 * s, .75, s * 2.15), (2.9 + .5 * s, .16, s * 3.0), (4.1 + .3 * s, .16, s * 3.3)], .13, 'string', 4, caps=False) for s in (-1, 1)] + [ball((4.1 + .3 * s, .24, s * 3.3), .27, 'string', 6, 4) for s in (-1, 1)]
def flagpole():      # a pennant on a toothpick, 11 high, pointing to +z
    g = [[(.34 * math.sin(u * 5.4) * u, 8.85 + (.5 - v) * 3.2 * (1 - u) - .25 * u, .06 + 5.2 * u) for v in (0, 1)] for u in np.linspace(0, 1, 6)]; return [lathe([(0, .04), (.8, .15), (10.5, .15), (11, .02)], 'stick', 5, 'y', angle=80)] + leaf2(g, 'penn')
def drumtoy():      # radius 4.6, 4.4 high, its middle at the origin
    n = 24; out = [lathe([(-1.75, 4.32), (1.75, 4.32)], 'drumi', n, 'y')]
    for s in (-1, 1): out += [q.moved(np.diag([1., s, 1])) for q in (lathe([(1.42, 4.30), (1.50, 4.58), (2.12, 4.58), (2.20, 4.42), (1.98, 4.12)], 'kgold', n, 'y', angle=40), lathe([(1.98, 4.12), (2.04, 0)], 'skin', n, 'y'))]
    t = np.arange(25) / 24 * TAU; P = [(4.32 * math.cos(a), 1.34 if k % 2 else -1.34, 4.32 * math.sin(a)) for k, a in enumerate(t)]; N = [(math.cos(a), 0, math.sin(a)) for a in t]; out += [ridge(P, N, .16, .20, 'cord', ends=False)]
    return lit(out, .5) + lit([lathe([(0, .30), (.36, 0)], 'kgold', 5, 'y', angle=80).moved(align(n_), np.array(p) * [1, .92, 1]) for p, n_ in list(zip(P, N))[:24]], .6)
def letterblock():      # 4 x 4 x 4 around the origin: painted frames round faces of plain wood
    out = []; a, b, c, w, dp = 2.0, .20, 1.80, .46, .14
    for ax in range(3):
        for s in (-1, 1):
            M = np.zeros((3, 3)); M[ax, 1] = s; u = np.roll([1., 0, 0], ax + 1); M[:, 0] = u; M[:, 2] = np.cross(u, M[:, 1]); i = c - w; o = [(-1, -1), (1, -1), (1, 1), (-1, 1)]; V = [(x * c, a, z * c) for x, z in o] + [(x * i, a, z * i) for x, z in o] + [(x * (i - .06), a - dp, z * (i - .06)) for x, z in o]; F = []
            for k in range(4): l = (k + 1) % 4; F += [[k, 4 + l, l], [k, 4 + k, 4 + l]]
            top = smooth_part(V, F, 'framei', 5); wall = smooth_part(V, [q for k in range(4) for l in [(k + 1) % 4] for q in ([4 + k, 8 + l, 4 + l], [4 + k, 8 + k, 8 + l])], 'framei', 5); mid = smooth_part(V, [[8, 10, 9], [8, 11, 10]], 'beech' if ax else 'beechy', 5); out += [q.moved(M) for q in (top, wall, mid)]
    e = cbox((0, 0, 0), (4, 4, 4), b, 'framei'); big = np.linalg.norm(np.cross(e.V[e.F[:, 1]] - e.V[e.F[:, 0]], e.V[e.F[:, 2]] - e.V[e.F[:, 0]]), axis=1) > 4; out = [take(e, ~big)] + out
    return lit(out, .55)


NAMES = 'spoon frame pan lid crownking piggy shard1 shard2 shard3 penny sails mill jelly plate wagon track wedge plank bell bellpost paw catsleep gblock gwall iplate pouch flagpole drumtoy letterblock'.split()
AO = dict(crownking=1.4, bell=.8, bellpost=.6, penny=.8, catsleep=7, paw=5, sails=3, jelly=5, mill=3)
def model(name):      # each with its own reach of the occlusion, and the same random numbers whatever else is built
    def fn(): RNG.bit_generator.state = np.random.default_rng(7).bit_generator.state; bpy.context.scene.world.light_settings.distance = AO.get(name, 2.5); return globals()[name]()
    return fn
MODELS = {k: model(k) for k in NAMES}
META = dict(ao=2.5, gap=24)
