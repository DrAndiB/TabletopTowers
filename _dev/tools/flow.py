"""Go through a whole cup, a Together session or one castle in real time, and save a picture of every screen.

usage:  python flow.py 412x892 out cup|party|castle:<id> [how bad the player is, 0..1]      (with serve.py running; TT_BASE)
"""
import asyncio, sys, os, time
from playwright.async_api import async_playwright
W, H = map(int, sys.argv[1].split('x')); OUT = sys.argv[2]; os.makedirs(OUT, exist_ok=True)
MODE = sys.argv[3] if len(sys.argv) > 3 else 'cup'; BAD = sys.argv[4] if len(sys.argv) > 4 else '0.4'
BASE = os.environ.get('TT_BASE', 'http://localhost:8171/')
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel='msedge', headless=True, args=['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'])
        c = await b.new_context(viewport={'width': W, 'height': H}, has_touch=True, is_mobile=True, device_scale_factor=1)
        pg = await c.new_page(); logs = []
        pg.on('console', lambda m: logs.append(f'{m.type}: {m.text}') if m.type in ('error', 'warning') and 'X4122' not in m.text else None)
        pg.on('pageerror', lambda e: logs.append(f'PAGEERROR: {e} {getattr(e, "stack", "")}'))
        pg.on('response', lambda r: logs.append(f'{r.status} {r.url}') if r.status >= 400 else None)
        n = [0]
        async def shot(name): await pg.screenshot(path=f'{OUT}/{n[0]:02d}_{name}.png'); n[0] += 1
        async def until(js, t=150): await pg.wait_for_function(js, timeout=t * 1000)
        t0 = time.time(); await pg.goto(BASE + '?quality=medium')
        await until('window.__tt && __tt.screen() === "home"'); print('home after', round(time.time() - t0, 1))
        await pg.wait_for_timeout(1200); await shot('home')
        await pg.evaluate(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'checks', 'auto.js'), encoding='utf-8').read() + ';0'); await pg.evaluate(f'(AUTO({BAD}), 0)')
        if MODE == 'cup': await pg.tap('#btn-cup')
        elif MODE == 'party': await pg.tap('#btn-party'); await pg.wait_for_timeout(300); await pg.tap('#party-add'); await shot('party'); await pg.tap('#btn-party-go')
        else: await pg.evaluate(f'(__tt.castles(), __tt.startCastle("{MODE.split(":")[1]}"), 0)')
        games = 0
        while games < 12:
            t1 = time.time(); await until('__tt.screen() === "card" && document.querySelector("#card-go") || __tt.screen() === "result"')
            scr = await pg.evaluate('__tt.screen()')
            if scr == 'card':
                await pg.wait_for_timeout(400); await shot('card_' + await pg.evaluate('__tt.game.def.id')); await pg.tap('#card-go'); t1 = time.time()
            games += 1
            if games == 1: await pg.wait_for_timeout(2300); await shot('play')
            await until('__tt.screen() === "result"'); await pg.wait_for_timeout(900)
            print(await pg.evaluate('__tt.game.def.id'), round(time.time() - t1, 1), 's |', await pg.evaluate('["#res-title", "#res-line", "#res-buttons"].map((s) => document.querySelector(s).innerText.replace(/\\n/g, " / ")).join(" | ")')); await shot('result')
            main = await pg.evaluate('document.querySelector("#res-main").textContent')
            if main == 'The podium':
                await pg.tap('#res-main'); await pg.wait_for_timeout(3000); await shot('podium'); await until('__tt.screen() === "result"'); await pg.wait_for_timeout(700); await shot('end'); break
            if main.startswith('New cup') or MODE.startswith('castle') and games >= 3: break
            await pg.tap('#res-main'); await pg.wait_for_timeout(200)
        print(await pg.evaluate('import(new URL("js/log.js", document.baseURI)).then((m) => m.logText({ castles: __tt.CASTLES, device: "check", coins: "", level: 1 }))'))
        for l in logs[:20]: print(l)
        await b.close()
sys.stdout.reconfigure(encoding='utf-8'); asyncio.run(main())
