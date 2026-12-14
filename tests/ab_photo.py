"""Photograph the fighter's afterburner on the real graphics card (tests/out/ab/): parked at full burner on the
Boeing ramp, seen from the side, from behind at an angle, straight up the tailpipe and from above, by day and at
night, and in flight. python tests/ab_photo.py"""
import os
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
from common import OUT, launch, goto
D = OUT + 'ab' + os.sep
os.makedirs(D, exist_ok=True)
TMP = D + '_t.png'
VW, VH = 960, 600
# camera spots in the jet's own frame: [back (+ is behind), right, up] for the eye, and where it looks
VIEWS = [('side', [55, 150, 14], [50, 0, 10]), ('rear 3/4', [190, 95, 30], [30, 0, 10]), ('up the tailpipe', [160, 0, 12], [0, 0, 12]),
         ('above', [70, 30, 150], [55, 0, 0]), ('low rear', [110, -70, 4], [40, 0, 14]), ('close side', [95, 70, 12], [95, 0, 12])]
with sync_playwright() as p:
    b = launch(p, ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'])
    page = b.new_page(viewport={'width': VW, 'height': VH})
    goto(page); page.click('#play'); page.wait_for_timeout(800)
    page.add_style_tag(content='#game, .hudbtn, #dbgtab { visibility: hidden !important; }')
    ev = page.evaluate
    ev("() => { __ph.CYCLE.run = false; const f = __ph.fighter(), P = __ph.player; P.x = f.x + 40; P.y = f.y; __ph.enterPlane(f); }")
    shots = []
    for hour in [14, 22.5]:
        for name, e, t in VIEWS:
            ev("""([h, e, t]) => { __ph.game.clock = h; const f = __ph.fighter(); f.thr = 1; f.spool = 1; __ph.keys.ShiftLeft = true; __ph.keys.KeyS = true; __ph.tick(20); f.v = 0; f.x = f.home.x; f.y = f.home.y; f.a = f.home.a;
              const A = __ph.fjAxes(f), P = (q) => [f.x - A.F[0] * q[0] + A.R[0] * q[1], f.y - A.F[1] * q[0] + A.R[1] * q[1], f.z - A.F[2] * q[0] + q[2]];
              const E = P(e), T = P(t); __ph.cam3.fixed = { eye: [E[0], E[2], E[1]], tgt: [T[0], T[2], T[1]], fov: 50, fog: 6000 }; __ph.tick(2); }""", [hour, e, t])
            page.wait_for_timeout(150)
            page.screenshot(path=TMP)
            im = Image.open(TMP).convert('RGB').resize((VW // 2, VH // 2))
            ImageDraw.Draw(im).text((8, 6), '%s  %s' % ('day' if hour < 20 else 'night', name), fill=(255, 255, 255))
            shots.append(im)
    ev("() => { __ph.keys.ShiftLeft = false; __ph.keys.KeyS = false; }")
    s = Image.new('RGB', (VW // 2 * 6, VH // 2 * 2))
    for i, im in enumerate(shots): s.paste(im, ((i % 6) * VW // 2, (i // 6) * VH // 2))
    s.save(D + 'sheet.png')
    print('err:', ev("() => String(window.__phErr || '')"), 'ab:', ev("() => __ph.fighter().ab"))
    os.remove(TMP)
    b.close()
