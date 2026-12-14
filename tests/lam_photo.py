"""Photograph Lambert airport for review, on the real graphics card.

    python tests/lam_photo.py            every view
    python tests/lam_photo.py t1 map     only the views whose names start with these

Writes tests/out/lam/<view>.png: the airfield from overhead and from the air, the buildings close up (Terminal 1's
vaults from the kerb and from the air, the concourses and their gates, the tower, the cargo ramp, the Boeing
plant, the hangars), a runway end with its approach lights, and the city map zoomed in and out over the airport.
The HUD is hidden except on the map views.
"""
import math
import os
import sys

from playwright.sync_api import sync_playwright

from common import OUT, launch, goto

D = OUT + 'lam' + os.sep
os.makedirs(D, exist_ok=True)
want = sys.argv[1:]
VW, VH = 1280, 800
C, S = math.cos(math.radians(32)), math.sin(math.radians(32))


def W(a, n):
    """A point of the airfield's own frame (08s_lambert.js: a along the runways, n square to them) on the map."""
    return 19155 + a * C + n * S, 10508 + a * S - n * C


def eye_at(a, n, h):
    x, y = W(a, n)
    return [x, h, y]


def ok(name):
    return not want or any(name.startswith(w) for w in want)


with sync_playwright() as p:
    b = launch(p, ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'])
    page = b.new_page(viewport={'width': VW, 'height': VH})
    page.on('console', lambda m: print('console:', m.text) if m.type in ('error', 'warning') else None)
    goto(page)
    page.click('#play')
    page.wait_for_timeout(800)
    x0, y0 = W(400, -400)
    page.evaluate("([x, y]) => { const P = __ph.player; if (P.car) __ph.toggleVehicle(); P.x = x; P.y = y; __ph.clearPolice(); __ph.game.heat = 0; }", [x0, y0])
    # the city map, zoomed out and in over the airport
    for nm, z, a, n in [('map_far', 3, 300, 200), ('map_mid', 9, 300, 100), ('map_near', 22, 1300, -700)]:
        if not ok(nm):
            continue
        cx, cy = W(a, n)
        page.evaluate("([z, x, y]) => { __ph.openMap(); __ph.MAPV.z = z; __ph.MAPV.cx = x; __ph.MAPV.cy = y; }", [z, cx, cy])
        for _ in range(3):
            page.evaluate("() => __ph.tick(2)")
            page.wait_for_timeout(100)
        page.screenshot(path=D + nm + '.png')
        page.evaluate("() => { __ph.game.state = 'play'; }")
    page.evaluate("() => { __ph.game.state = 'play'; if (__ph.resumeGame) __ph.resumeGame(); }")
    page.add_style_tag(content='#game, .hudbtn, #pause { visibility: hidden !important; }')
    views = [
        # name, eye (a, n, height), target (a, n, height), fov
        ('air_top', (100, 0, 6000), (100, 1, 0), 40),
        ('air_sw', (-700, -2900, 1500), (300, -300, 0), 50),
        ('air_se', (2900, -2300, 1300), (600, -300, 0), 48),
        ('air_n', (300, 3000, 1500), (300, 0, 0), 50),
        ('t1_front', (1435, -1010, 14), (1435, -800, 30), 70),
        ('t1_front2', (1250, -960, 9), (1500, -800, 36), 62),
        ('t1_air', (1700, -1300, 330), (1435, -800, 20), 46),
        ('t1_top', (1435, -1050, 520), (1435, -800, 0), 46),
        ('t1_side', (1900, -1000, 90), (1435, -800, 25), 50),
        ('conc_c', (600, -150, 160), (620, -682, 20), 55),
        ('conc_c_s', (500, -1250, 120), (620, -700, 20), 55),
        ('gate_close', (690, -380, 45), (620, -560, 25), 60),
        ('bridge', (440, -540, 60), (320, -610, 26), 50),
        ('bridge_e', (1750, -330, 60), (1800, -500, 26), 55),
        ('conc_e', (2300, -250, 180), (1875, -600, 20), 52),
        ('tower', (-50, -500, 140), (-230, -760, 150), 55),
        ('cargo', (-1000, -250, 220), (-860, -725, 20), 55),
        ('boeing', (100, 650, 260), (0, 1350, 40), 55),
        ('mcd', (-560, 1000, 90), (-560, 1280, 30), 58),
        ('hangar', (-1010, 700, 120), (-1010, 1010, 30), 55),
        ('garage', (1700, -1350, 150), (1430, -1100, 30), 55),
        ('rwy_end', (-1900, 60, 40), (-1000, 0, 0), 55),
        ('rwy_ground', (-1600, -30, 12), (400, 0, 0), 60),
        ('taxi', (0, -240, 30), (0, 400, 0), 65),
    ]
    for nm, e, t, fov in views:
        if not ok(nm):
            continue
        page.evaluate("([e, t, f]) => { __ph.cam3.fixed = { eye: e, tgt: t, fov: f, fog: 20000 }; }", [eye_at(*e), eye_at(*t), fov])
        for _ in range(10):
            page.evaluate("() => __ph.tick(4)")
            page.wait_for_timeout(80)
        page.wait_for_timeout(400)
        page.screenshot(path=D + nm + '.png')
        print(nm, 'saved')
    err = page.evaluate("() => window.__phErr ? String(window.__phErr) : ''")
    if err:
        print('JS ERROR:', err)
