"""Keep only the models the game shows. The scripts here build whole sets (they come from Tabletop Trials, whose rooms
need more); this rewrites models/*.props with the ones named below, so that the game loads quickly.

usage:  python _dev/models/trim.py [folder the full sets are in, default models/]
"""
import gzip, json, os, struct, sys
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'models')
KEEP = {
    'crowd': 'bear bunny cat elephant dino duckling arms_fur arms_wing',
    'hats': 'hat_party hat_bobble hat_chef hat_cowboy hat_bunny hat_top hat_propeller hat_viking hat_unicorn hat_duck hat_crown',
    'gear': 'booklie bookup domino marble reel',
    'kitchen': 'bowl cake cookbook eggbox flourbag house1 mixer mug pepper salt toast',
    'home': 'candle fruitbowl jam jar milk taps teapot toastrack',
    'toys': 'loco',
}
for name, keep in KEEP.items():
    b = open(os.path.join(SRC, name + '.props'), 'rb').read()
    if b[:2] == b'\x1f\x8b': b = gzip.decompress(b)
    n = struct.unpack('<I', b[:4])[0]; head = json.loads(b[4:4 + n]); base = 4 + n; out = bytearray(); meshes = {}
    for key in keep.split():
        m = dict(head['meshes'][key]); size = {'pos': m['n'] * 8, 'nrm': m['n'] * 4, 'col': m['n'] * 4, 'mat': m['n'] * 4, 'idx': m['t'] * 3 * (4 if m['wide'] else 2)}
        for part, length in size.items():
            out += b'\0' * (-len(out) % 4); at = len(out); out += b[base + m[part]:base + m[part] + length]; m[part] = at
        meshes[key] = m
    text = json.dumps({**head, 'meshes': meshes}, separators=(',', ':')).encode(); text += b' ' * (-(len(text)) % 4)
    raw = struct.pack('<I', len(text)) + text + bytes(out); path = os.path.join(ROOT, 'models', name + '.props')
    open(path, 'wb').write(gzip.compress(raw, 9, mtime=0)); print(f'{name}: {len(meshes)} of {len(head["meshes"])} models, {os.path.getsize(path) // 1024} KB')
