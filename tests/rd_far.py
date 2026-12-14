"""Stupid far render distance: the region from the ground and from the fighter up high, by day and night, against
Extreme and Normal, on the real graphics card, with frame rates (tests/out/rd/far.png)."""
import os
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
from common import OUT, launch, goto
D = OUT + 'rd' + os.sep
os.makedirs(D, exist_ok=True)
FPS = """async () => { await new Promise(r => setTimeout(r, 2500)); const t0 = performance.now(); let n = 0;
  await new Promise(res => { const f = () => { n++; if (performance.now() - t0 < 3000) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
  return { fps: Math.round(n / (performance.now() - t0) * 1000), fogE: Math.round(__ph.cam3.fogE), err: String(window.__phErr || '') }; }"""
with sync_playwright() as p:
    b = launch(p, ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'])
    page = b.new_page(viewport={'width': 1280, 'height': 720})
    goto(page); page.click('#play'); page.wait_for_timeout(800)
    ev = page.evaluate
    ev("() => { __ph.CYCLE.run = false; }")
    shots = []
    def shot(label, r):
        page.screenshot(path=D + '_t.png')
        im = Image.open(D + '_t.png').convert('RGB').resize((640, 360))
        ImageDraw.Draw(im).text((8, 344), '%s  fogE %d  fps %d' % (label, r['fogE'], r['fps']), fill=(255, 255, 0))
        shots.append(im); print(label, r)
    # in the jet, 1500 up over north county, heading for downtown
    ev("() => { const f = __ph.fighter(), P = __ph.player; P.x = f.x + 40; P.y = f.y; __ph.enterPlane(f); }")
    for h in [13, 22.5]:
        for rd in [0, 3, 4]:
            ev("([h, rd]) => { __ph.game.clock = h; __ph.SETTINGS.rd = rd; const f = __ph.fighter(); __ph.fjPlace(f, 0.66 * 36864, 0.3 * 36864, 1500, 0.75, -0.12, 900); f.thr = 0.7; f.spool = 0.7; __ph.tick(10); }", [h, rd])
            shot(('day' if h < 20 else 'night') + ' jet rd%d' % rd, ev(FPS))
    for rd in [3, 4]:
        ev("([rd]) => { __ph.game.clock = 23; __ph.SETTINGS.rd = rd; const f = __ph.fighter(); __ph.fjPlace(f, 0.5 * 36864, 0.62 * 36864, 5000, -0.6, -0.18, 900); f.thr = 0.7; f.spool = 0.7; __ph.tick(10); }", [rd])
        shot('night high rd%d' % rd, ev(FPS))
    for h in [22.5]:
        for rd in [0, 3, 4]:
            ev("([h, rd]) => { __ph.game.clock = h; __ph.SETTINGS.rd = rd; const f = __ph.fighter(); __ph.fjPlace(f, 0.66 * 36864, 0.3 * 36864, 1500, 0.75, -0.12, 900); __ph.fjToggleView(); __ph.tick(10); }", [h, rd])
            shot('night cockpit rd%d' % rd, ev(FPS))
            ev("() => __ph.fjToggleView()")
    s = Image.new('RGB', (640 * 3, 360 * 4))
    for i, im in enumerate(shots): s.paste(im, ((i % 3) * 640, (i // 3) * 360))
    s.save(D + 'far.png'); os.remove(D + '_t.png')
    b.close()
