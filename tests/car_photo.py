"""Photograph every car type for review, on the real graphics card.

    python tests/car_photo.py                every car type
    python tests/car_photo.py sedan taxi     only these types
    python tests/car_photo.py --row          only the sheet of all types side by side

Each type gets one contact sheet, tests/out/cars/<type>.png: front three-quarter, rear three-quarter, side,
front, top and a close-up of a front wheel (turned a little, to show the steering). tests/out/cars/_all.png has
every type side by side for scale. The cars are parked on an airport runway, where nothing gets in the way, and
the HUD is hidden. A sheet also lists the model's vertex count.
"""
import math
import os
import sys

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

from common import OUT, launch, goto

D = OUT + 'cars' + os.sep
os.makedirs(D, exist_ok=True)
args = [a for a in sys.argv[1:] if not a.startswith('--')]
ROW_ONLY = '--row' in sys.argv
VW, VH = 960, 600
PAINT = '#b8322c'  # a red that shows the shading well (police, taxi and riot trucks keep their own colours)


def shoot(page, eye, tgt, fov=40):
    page.evaluate("([e, t, f]) => { __ph.cam3.fixed = { eye: e, tgt: t, fov: f, fog: 9000 }; }", [eye, tgt, fov])
    for _ in range(5):
        page.evaluate("() => __ph.tick(3)")
        page.wait_for_timeout(50)
    page.wait_for_timeout(200)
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
    # a clear spot: toward the far end of the airport's longest runway, away from the parked planes
    x0, y0 = page.evaluate("""() => { const r = __ph.world.runways.filter(r => r.run).sort((p, q) => q.w - p.w)[0], a = r.a || 0;
      return [r.x - Math.cos(a) * r.w * 0.32, r.y - Math.sin(a) * r.w * 0.32]; }""")
    types = page.evaluate("() => Object.keys(__ph.CAR_TYPES)")
    if args:
        types = [t for t in types if t in args]
    page.evaluate("""([x, y]) => { const P = __ph.player; if (P.car) __ph.toggleVehicle(); P.x = x; P.y = y + 900;
      __ph.clearPolice(); __ph.game.heat = 0; window.__photo = []; }""", [x0, y0])

    def place(specs):
        """Removes the last photo cars and parks new ones: [type, x, y, heading, steer]."""
        return page.evaluate("""(specs) => { const g = __ph.game;
          g.cars = g.cars.filter(c => !window.__photo.includes(c) && Math.hypot(c.x - specs[0][1], c.y - specs[0][2]) > 700);
          window.__photo = specs.map(([t, x, y, a, st]) => { const fixed = ['police', 'taxi', 'riot', 'tank'].includes(t);
            const c = new __ph.Car(t, x, y, a, fixed ? undefined : '""" + PAINT + """'); c.parked = true; c.sleep = true; c.steer = st || 0; g.cars.push(c); return c; });
          return specs.map(([t]) => { const m = __ph.MESH.cars[t]; return [m.verts || 0, __ph.CAR_TYPES[t].len, __ph.CAR_TYPES[t].wid, __ph.C3[t][1]]; }); }""", specs)

    if not ROW_ONLY:
        for t in types:
            verts, L, W, H = place([[t, x0, y0, 0, 0.35]])[0]
            d = L * 0.95 + 16
            mid = H * 0.42
            shots = []
            for ang, h in [(0.62, 0.55), (math.pi + 0.68, 0.6), (math.pi / 2, 0.18)]:
                shots.append(shoot(page, [x0 + math.cos(ang) * d, mid + d * h, y0 + math.sin(ang) * d], [x0, mid, y0]))
            shots.append(shoot(page, [x0 + d * 1.15, mid + 3, y0], [x0, mid, y0]))
            shots.append(shoot(page, [x0 - 4, d * 1.55, y0 + 0.5], [x0, 0, y0], 44))
            # the front wheel on the + side (map y), close
            wx = L * 0.3
            shots.append(shoot(page, [x0 + wx + 10, 6, y0 + W * 0.5 + 14], [x0 + wx, 3.5, y0 + W * 0.4], 42))
            sheet = Image.new('RGB', (VW * 3 // 2, VH + 24), (16, 16, 20))
            for i, im in enumerate(shots):
                sheet.paste(im.resize((VW // 2, VH // 2)), ((i % 3) * VW // 2, 24 + (i // 3) * VH // 2))
            name = page.evaluate("(t) => __ph.CAR_TYPES[t].name", t)
            ImageDraw.Draw(sheet).text((8, 6), '%s (%s)  %d x %d, roof %.1f, %d vertices' % (name, t, L, W, H, verts), fill=(240, 240, 240))
            sheet.save(D + t + '.png')
            print(t, verts, 'vertices, saved')
    # every type side by side, nose to the camera's right
    if not args:
        allt = page.evaluate("() => Object.keys(__ph.CAR_TYPES)")
        specs, y = [], y0 - len(allt) * 17
        for t in allt:
            w = page.evaluate("(t) => __ph.CAR_TYPES[t].wid", t)
            y += w / 2 + 9
            specs.append([t, x0, y, 0, 0])
            y += w / 2 + 9
        place(specs)
        mid = (specs[0][2] + specs[-1][2]) / 2
        shoot(page, [x0 + 330, 150, mid + 120], [x0, 4, mid + 10], 50).save(D + '_all.png')
        shoot(page, [x0 - 150, 26, specs[-1][2] + 190], [x0 + 10, 8, mid + 60], 44).save(D + '_all_rear.png')
        print('_all saved')
    if os.path.exists(D + '_shot%d.png' % os.getpid()):
        os.remove(D + '_shot%d.png' % os.getpid())
    err = page.evaluate("() => String(window.__phErr || '')")
    if err:
        print('JS ERROR', err)
    b.close()
