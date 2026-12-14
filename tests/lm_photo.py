"""Photograph landmark buildings for review, on the real graphics card.

    python tests/lm_photo.py                 every St. Louis landmark (the STL types)
    python tests/lm_photo.py metsquare attc  only these landmark types
    python tests/lm_photo.py --sky           also a wide view of the downtown skyline from across the river

Each type gets one contact sheet, tests/out/lm/<type>.png: four views from the corners at a middle height, one
from the street looking up at its front, and one close up of its top. The HUD is hidden. A sheet also lists
the building's size, so a model can be checked against its footprint.
"""
import math
import os
import sys

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

from common import OUT, launch, goto

D = OUT + 'lm' + os.sep
os.makedirs(D, exist_ok=True)
args = [a for a in sys.argv[1:] if not a.startswith('--')]
SKY = '--sky' in sys.argv
VW, VH = 960, 600


def shoot(page, eye, tgt, fov=50, fog=9000):
    page.evaluate("([e, t, f, g]) => { __ph.cam3.fixed = { eye: e, tgt: t, fov: f, fog: g }; }", [eye, tgt, fov, fog])
    for _ in range(6):
        page.evaluate("() => __ph.tick(4)")
        page.wait_for_timeout(60)
    page.wait_for_timeout(250)
    path = D + '_shot%d.png' % os.getpid()
    page.screenshot(path=path)
    return Image.open(path).convert('RGB')


with sync_playwright() as p:
    b = launch(p, ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'])
    page = b.new_page(viewport={'width': VW, 'height': VH})
    goto(page)
    page.click('#play')
    page.wait_for_timeout(800)
    page.add_style_tag(content='#game, .hudbtn { visibility: hidden !important; }')  # the HUD (its canvas and buttons)
    blds = page.evaluate("""() => __ph.world.buildings.filter(b => b.lm && __ph.STL_DEF[b.lm]).map(b => ({ t: b.lm, name: b.name, x: b.x, y: b.y, hw: b.hw, hd: b.hd, H: b.H, a: b.a, f: b.front || [0, 1] }))""")
    if args:
        blds = [q for q in blds if q['t'] in args]
    print(len(blds), 'landmarks')
    for q in blds:
        x, y, hw, hd, H = q['x'], q['y'], q['hw'], q['hd'], q['H']
        top = page.evaluate("(t) => { const b = __ph.world.buildings.find(b => b.lm === t); return __ph.lmTop ? __ph.lmTop(b) : b.H; }", q['t']) or H
        page.evaluate("([x, y]) => { const P = __ph.player; if (P.car) __ph.toggleVehicle(); P.x = x; P.y = y + 400; __ph.clearPolice(); __ph.game.heat = 0; }", [x, y])
        r = max(hw, hd, top * 0.55) * 2.6 + 120
        mid = top * 0.5
        shots = []
        fa = math.atan2(q['f'][1], q['f'][0])  # the way the front faces, on the map
        for k, da in enumerate([0.6, -0.6, math.pi - 0.6, math.pi + 0.6]):
            ang = fa + da
            eye = [x + math.cos(ang) * r, mid + r * 0.35, y + math.sin(ang) * r]
            shots.append(shoot(page, eye, [x, mid * 0.92, y]))
        # from the street in front, looking up its face
        # (stood on its own street, just past its front: far enough to see up the face, never in the next block)
        fd = hd + 70
        eye = [x + math.cos(fa) * fd + math.cos(fa + 1.57) * hw * 0.35, 12, y + math.sin(fa) * fd + math.sin(fa + 1.57) * hw * 0.35]
        shots.append(shoot(page, eye, [x, top * 0.55, y], fov=62))
        # the top, close
        cr = max(hw, hd) * 1.6 + 90
        eye = [x + math.cos(fa + 0.8) * cr, top + cr * 0.25, y + math.sin(fa + 0.8) * cr]
        shots.append(shoot(page, eye, [x, top - min(top * 0.25, 160), y], fov=48))
        sheet = Image.new('RGB', (VW * 3 // 2, VH * 2 // 2 + 24), (16, 16, 20))
        for i, im in enumerate(shots):
            im = im.resize((VW // 2, VH // 2))
            sheet.paste(im, ((i % 3) * VW // 2, 24 + (i // 3) * VH // 2))
        ImageDraw.Draw(sheet).text((8, 6), '%s (%s)  footprint %d x %d  roof %d  top %d' % (q['name'], q['t'], hw * 2, hd * 2, H, top), fill=(240, 240, 240))
        sheet.save(D + q['t'] + '.png')
        print(q['t'], 'saved')
    if SKY:
        ax, ay = page.evaluate("() => [__ph.world.arch ? __ph.world.arch.x : 0.845 * 36864, __ph.world.arch ? __ph.world.arch.y : 0.42 * 36864]")
        page.evaluate("([x, y]) => { const P = __ph.player; P.x = x - 600; P.y = y; }", [ax, ay])
        for nm, eye, tgt, fov in [('sky_east', [ax + 3800, 260, ay + 300], [ax - 900, 380, ay], 42),
                                  ('sky_south', [ax - 700, 420, ay + 4200], [ax - 900, 380, ay - 200], 42),
                                  ('sky_west', [ax - 5200, 520, ay - 600], [ax - 600, 380, ay], 40)]:
            shoot(page, eye, tgt, fov=fov, fog=14000).save(D + nm + '.png')
            print(nm, 'saved')
    if os.path.exists(D + '_shot%d.png' % os.getpid()):
        os.remove(D + '_shot%d.png' % os.getpid())
    b.close()
