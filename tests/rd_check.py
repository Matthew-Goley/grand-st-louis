"""Render distance: photograph the same chase view at every Render distance setting on the real graphics card and
measure the frame rate (tests/out/rd/)."""
import os, json
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
from common import OUT, launch, goto
D = OUT + 'rd' + os.sep
import sys
GPU = [] if '--soft' in sys.argv else ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader']
os.makedirs(D, exist_ok=True)
with sync_playwright() as p:
    b = launch(p, GPU)
    page = b.new_page(viewport={'width': 1280, 'height': 720})
    goto(page); page.click('#play'); page.wait_for_timeout(800)
    ev = page.evaluate
    ev("() => { __ph.CYCLE.run = false; __ph.game.clock = 14; const P = __ph.player; const c = __ph.game.startCar; c.x = P.x + 30; c.y = P.y; __ph.toggleVehicle(); }")
    shots = []
    for spot in [5, 13]:
        for rd in range(5):
            r = ev("""async ([spot, rd]) => { __ph.SETTINGS.rd = rd; __ph.teleport(spot); __ph.tick(40);
                await new Promise(r => setTimeout(r, 1500));
                const t0 = performance.now(); let n = 0; await new Promise(res => { const f = () => { n++; if (performance.now() - t0 < 2500) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
                return { fps: Math.round(n / (performance.now() - t0) * 1000), fogE: Math.round(__ph.cam3.fogE), soft: __ph.GQ.soft, lvl: __ph.GQ.level, err: String(window.__phErr || '') }; }""", [spot, rd])
            print(spot, rd, r)
            page.screenshot(path=D + '_t.png')
            im = Image.open(D + '_t.png').convert('RGB').resize((640, 360))
            ImageDraw.Draw(im).text((8, 340), 'rd %d  fogE %d  fps %d' % (rd, r['fogE'], r['fps']), fill=(255, 255, 0))
            shots.append(im)
    s = Image.new('RGB', (640 * 5, 360 * 2))
    for i, im in enumerate(shots): s.paste(im, ((i % 5) * 640, (i // 5) * 360))
    s.save(D + 'sheet.png')
    b.close()
