"""The little pictures for the menus, taken from the game itself: img/kings/<id>.webp (faces) and img/castles/<id>.webp.

usage:  python pictures.py [kings] [castles]      (the game has to be served, see serve.py; TT_BASE is its address)
"""
import asyncio, base64, io, os, sys
from PIL import Image
from playwright.async_api import async_playwright
BASE = os.environ.get('TT_BASE', 'http://localhost:8171/'); ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
what = sys.argv[1:] or ['kings', 'castles']
FACES = '''async () => {
  const [THREE, { King }, { roomModels, loadModels }, { KINGS }] = await Promise.all(['vendor/three.bundle.js', 'js/stages/king.js', 'js/models.js', 'js/data/kings.js'].map((p) => import('/' + p)));
  await loadModels('crowd', 'hats');
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }), out = {};
  r.setSize(320, 320, false); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.25;
  for (const k of KINGS) {
    const s = new THREE.Scene(), g = new THREE.Group(), cam = new THREE.PerspectiveCamera(20, 1, 1, 200); s.add(g);
    s.add(new THREE.HemisphereLight(0xffffff, 0xc8a888, 2.3)); const l = new THREE.DirectionalLight(0xfff0dc, 2.8); l.position.set(-3, 6, 8); s.add(l);
    new King(roomModels(g), g, k, {}); g.rotation.y = 0.28;
    const ears = k.kind === 'bunny' ? 1.9 : 0, far = { bunny: 30, elephant: 26 }[k.kind] || 21.5; cam.position.set(0, 9 + ears, far); cam.lookAt(0, 7.7 + ears, 0);
    r.setClearColor(0, 0); r.render(s, cam); out[k.id] = r.domElement.toDataURL('image/png');
  }
  return out;
}'''
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel='msedge', headless=True, args=['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'])
        pg = await b.new_page(viewport={'width': 640, 'height': 480}, device_scale_factor=1.5); pg.set_default_timeout(300000)
        pg.on('pageerror', lambda e: print('ERR', e))
        if 'kings' in what:
            await pg.goto(BASE + 'LICENSE' if os.path.exists(os.path.join(ROOT, 'LICENSE')) else BASE + 'css/game.css')
            for id, url in (await pg.evaluate(FACES)).items():
                im = Image.open(io.BytesIO(base64.b64decode(url.split(',')[1]))).resize((160, 160), Image.LANCZOS)
                im.save(os.path.join(ROOT, 'img', 'kings', id + '.webp'), quality=88, method=6)
        if 'castles' in what:
            await pg.goto(BASE + '?test=1&quality=high&castle=gate&lv=1')
            await pg.wait_for_function('window.__tt && window.__tt.ready')
            for id in await pg.evaluate('__tt.CASTLES.map((c) => c.id)'):
                await pg.evaluate("""async (id) => { const T = __tt; await T.game.load(T.CASTLES.find((c) => c.id === id), [T.player('bruno'), T.kingOf(id)], { lv: 1, seed: 5 }); await T.R.warmUp(); T.show('none'); T.game.start(); T.hud.visible(false);
                  const e = T.game.ev, wide = { dominoes: 1.12, cat: 1.02, kings: 1.08, seesaw: 0.95, train: 0.96, windmill: 1.04, piggy: 1.1, gate: 1.04 }[id] || 1; if (e.view3.gun) e.view3.gun.o.visible = false; e.camera = () => { e.cam = null; e.view({ x: 125, y: { piggy: 21, gate: 19.5, seesaw: 13, train: 16 }[id] || 18.5, z: { dominoes: -6, piggy: -5, windmill: -4, cat: 0, train: 6 }[id] || 0, yaw: -Math.PI / 2 + (id === 'cat' ? -0.3 : 0.3), pitch: 0.2, d: 128 * wide, fov: 30 }, 0); }; T.R.setFocus(0.5, 0.6, 1); T.step(id === 'cat' ? 0.4 : 0.8); }""", id)
                im = Image.open(io.BytesIO(await pg.screenshot())).convert('RGB').resize((480, 360), Image.LANCZOS)
                im.save(os.path.join(ROOT, 'img', 'castles', id + '.webp'), quality=82, method=6)
        await b.close()
asyncio.run(main())
