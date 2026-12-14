"""Photograph the city at different times of day, on the real graphics card.

    python tests/tod_photo.py                  the skyline from across the river and a street, through the day
    python tests/tod_photo.py 0.76,0.6,40,-1.2  a spot of your own: map u, v, camera height, heading

Each view gets one sheet (tests/out/tod/<name>.png) of nine times of day: 3:00, 5:30 (blue hour), 6:20 (sunrise),
9:00, 13:00, 17:00 (golden hour), 17:57 (the sunset), 18:45 (dusk), 19:40 (blue hour) and 23:00. The cycle is
stopped, so each shot is exactly that time; the HUD is hidden.
"""
import math
import os
import sys

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

from common import OUT, launch, goto

D = OUT + 'tod' + os.sep
os.makedirs(D, exist_ok=True)
W = 36864
HOURS = [3, 5.5, 6.33, 9, 13, 17, 17.95, 18.75, 19.67, 23]
VW, VH = 960, 600
TMP = D + '_shot%d.png' % os.getpid()
# name: eye (u, v, height), target (u, v, height), field of view
VIEWS = {
    'skyline': ((0.872, 0.438, 160), (0.83, 0.426, 300), 50),
    'downtown_street': ((0.8205, 0.4255, 14), (0.8205, 0.4095, 60), 64),
    'southcity': ((0.765, 0.606, 120), (0.757, 0.596, 0), 60),
    'northcity': ((0.745, 0.368, 140), (0.738, 0.358, 0), 60),
    'suburb': ((0.565, 0.613, 130), (0.558, 0.603, 0), 60),
}
if len(sys.argv) > 1:
    u, v, h, a = [float(t) for t in sys.argv[1].split(',')]
    VIEWS = {'custom': ((u, v, h), (u + math.cos(a) * 0.006, v + math.sin(a) * 0.006, h * 0.6), 60)}

with sync_playwright() as p:
    b = launch(p, ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'])
    page = b.new_page(viewport={'width': VW, 'height': VH})
    goto(page)
    page.click('#play')
    page.wait_for_timeout(800)
    page.add_style_tag(content='#game, .hudbtn, #dbgtab { visibility: hidden !important; }')
    ev = page.evaluate
    ev("() => { __ph.CYCLE.run = false; }")
    for name, (eye, tgt, fov) in VIEWS.items():
        E = [eye[0] * W, eye[2], eye[1] * W]
        Tg = [tgt[0] * W, tgt[2], tgt[1] * W]
        ev("([x, y]) => { const P = __ph.player; if (P.car) __ph.toggleVehicle(); P.x = x; P.y = y; __ph.clearPolice(); }", [Tg[0], Tg[2]])
        shots = []
        for h in HOURS:
            ev("([e, t, f, h]) => { __ph.game.clock = h; __ph.cam3.fixed = { eye: e, tgt: t, fov: f, fog: 9000 }; }", [E, Tg, fov, h])
            for _ in range(6):
                ev("() => __ph.tick(4)")
                page.wait_for_timeout(50)
            page.wait_for_timeout(250)
            page.screenshot(path=TMP)
            im = Image.open(TMP).convert('RGB').resize((VW // 2, VH // 2))
            ImageDraw.Draw(im).text((8, 6), '%02d:%02d' % (int(h), round((h % 1) * 60)), fill=(255, 255, 255))
            shots.append(im)
        sheet = Image.new('RGB', (VW // 2 * 5, VH // 2 * 2), (16, 16, 20))
        for i, im in enumerate(shots):
            sheet.paste(im, ((i % 5) * VW // 2, (i // 5) * VH // 2))
        sheet.save(D + name + '.png')
        print(name, 'saved')
    if os.path.exists(TMP):
        os.remove(TMP)
    b.close()
