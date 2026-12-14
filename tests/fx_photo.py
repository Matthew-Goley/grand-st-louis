"""Photograph explosions as they grow and fade, on the real graphics card.

    python tests/fx_photo.py [size ...]      (1 and 2.5 by default: a car, a bomb)

For each size, an explosion is set off in a street (fxBoom) by day and at night, and photographed from a car's
distance at 0.1, 0.3, 0.7, 1.5, 3 and 6 seconds, stepping the game by hand. Sheets: tests/out/fx/boom_<size>.png.
"""
import math
import os
import sys

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

from common import OUT, launch, goto

D = OUT + 'fx' + os.sep
os.makedirs(D, exist_ok=True)
SIZES = [float(a) for a in sys.argv[1:]] or [1, 2.5]
TIMES = [0.1, 0.3, 0.7, 1.5, 3, 6]
VW, VH = 960, 600
TMP = D + '_shot%d.png' % os.getpid()
W = 36864

with sync_playwright() as p:
    b = launch(p, ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'])
    page = b.new_page(viewport={'width': VW, 'height': VH})
    goto(page)
    page.click('#play')
    page.wait_for_timeout(800)
    page.add_style_tag(content='#game, .hudbtn, #dbgtab { visibility: hidden !important; }')
    ev = page.evaluate
    ev("() => { __ph.CYCLE.run = false; }")
    # a street in south city: the blast in the middle of it
    x, y = 0.763 * W, 0.6 * W
    for size in SIZES:
        shots = []
        for hour in [15, 22]:
            ev("([x, y, h]) => { const P = __ph.player; if (P.car) __ph.toggleVehicle(); P.x = x + 400; P.y = y + 400; __ph.clearPolice(); __ph.game.clock = h; }", [x, y, hour])
            r = 260 + size * 200
            ev("([e, t]) => { __ph.cam3.fixed = { eye: e, tgt: t, fov: 55, fog: 9000 }; }", [[x - r * 0.8, 70 + size * 40, y + r * 0.6], [x, 60 + size * 50, y]])
            for _ in range(10):
                ev("() => __ph.tick(4)")
            ev("([x, y, s]) => __ph.fxBoom(x, y, 0, s)", [x, y, size])
            t = 0
            for T in TIMES:
                steps = max(1, round((T - t) / 0.0167))
                ev("(n) => __ph.tick(n)", steps)
                t = T
                page.wait_for_timeout(120)
                page.screenshot(path=TMP)
                im = Image.open(TMP).convert('RGB').resize((VW // 2, VH // 2))
                ImageDraw.Draw(im).text((8, 6), '%s  %.1f s' % ('day' if hour < 20 else 'night', T), fill=(255, 255, 255))
                shots.append(im)
            ev("() => { __ph.FXP.length = 0; }")
        sheet = Image.new('RGB', (VW // 2 * 6, VH // 2 * 2), (16, 16, 20))
        for i, im in enumerate(shots):
            sheet.paste(im, ((i % 6) * VW // 2, (i // 6) * VH // 2))
        sheet.save(D + 'boom_%s.png' % size)
        print('size', size, 'saved')
    if os.path.exists(TMP):
        os.remove(TMP)
    b.close()
