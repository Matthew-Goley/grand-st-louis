"""Photograph the civic buildings, gas stations, bus stops and buses for review, on the real graphics card.

    python tests/civic_photo.py                every hospital, school, police station and gas station, then the
                                               bus stops and the buses
    python tests/civic_photo.py bjh gas_coop   only these building types
    python tests/civic_photo.py --buses        only the bus stops and the buses

Each building gets one contact sheet, tests/out/civic/<type>.png: from the street in front of it by day, from
its two front corners, from behind, and from the street at night. The bus stops' sheet (_stops.png) shows the
three kinds of stop by day and at night, the buses' (_buses.png) every livery side by side and a bus at work in
traffic. The HUD is hidden.
"""
import math
import os
import sys

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

from common import OUT, launch, goto

D = OUT + 'civic' + os.sep
os.makedirs(D, exist_ok=True)
args = [a for a in sys.argv[1:] if not a.startswith('--')]
BUSES = '--buses' in sys.argv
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


def clock(page, h):
    page.evaluate("(h) => { __ph.CYCLE.run = false; __ph.game.clock = h; }", h)


def sheet(shots, title, path, cols=3):
    w, h = VW // 2, VH // 2
    rows = (len(shots) + cols - 1) // cols
    im = Image.new('RGB', (w * cols, h * rows + 24), (20, 20, 22))
    for k, s in enumerate(shots):
        im.paste(s.resize((w, h)), ((k % cols) * w, 24 + (k // cols) * h))
    ImageDraw.Draw(im).text((8, 5), title, fill=(255, 255, 255))
    im.save(path)


def go(page, x, y):
    page.evaluate("([x, y]) => { const P = __ph.player; if (P.car) __ph.toggleVehicle(); P.x = x; P.y = y; __ph.clearPolice(); __ph.game.heat = 0; }", [x, y])
    page.evaluate("() => __ph.tick(20)")


with sync_playwright() as p:
    b = launch(p, ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'])
    page = b.new_page(viewport={'width': VW, 'height': VH})
    goto(page)
    page.click('#play')
    page.wait_for_timeout(800)
    page.add_style_tag(content='#game, .hudbtn { visibility: hidden !important; }')
    blds = page.evaluate("""() => __ph.world.civicB.map(b => ({ t: b.lm, name: b.name, x: b.x, y: b.y, hw: b.hw, hd: b.hd, H: b.H, top: b.top3 || b.H, f: b.front, fit: b.fit, gas: !!b.gas, lot: b.lotD || 60 }))""")
    if args:
        blds = [q for q in blds if q['t'] in args]
    if BUSES:
        blds = []
    print(len(blds), 'buildings')
    for q in blds:
        x, y, hw, hd, top = q['x'], q['y'], q['hw'], q['hd'], q['top']
        fx, fy = q['f']
        go(page, x - fx * (hd + 300), y - fy * (hd + 300))  # (the player behind it, out of the pictures)
        r = max(hw, hd, min(top, 360) * 0.6) * 2.2 + (260 if q['gas'] else 140)
        mid = min(top, 300) * 0.4
        fa = math.atan2(fy, fx)
        clock(page, 12.5)
        shots = []
        # (from the street in front, low; from the front corners; from behind)
        # (from across the street: the far kerb, a little to one side, at a person's height and a bit)
        sd = hd + q['lot'] + 130
        eye = [x + fx * sd - fy * hw * 0.35, 30, y + fy * sd + fx * hw * 0.35]
        tg = [x + fx * hd * 0.3, min(top, 200) * 0.35, y + fy * hd * 0.3]
        shots.append(shoot(page, eye, tg, 72))
        for da in (0.75, -0.75):
            ang = fa + da
            shots.append(shoot(page, [x + math.cos(ang) * r, mid + r * 0.3, y + math.sin(ang) * r], [x + fx * hd * 0.5, mid * 0.8, y + fy * hd * 0.5]))
        ang = fa + math.pi + 0.5
        shots.append(shoot(page, [x + math.cos(ang) * r, mid + r * 0.35, y + math.sin(ang) * r], [x, mid * 0.8, y]))
        clock(page, 21.5)
        shots.append(shoot(page, eye, tg, 72))
        ang = fa + 0.75
        shots.append(shoot(page, [x + math.cos(ang) * r, mid + r * 0.3, y + math.sin(ang) * r], [x + fx * hd * 0.5, mid * 0.8, y + fy * hd * 0.5]))
        sheet(shots, '%s  (%s)  %dx%d top %d fit %s' % (q['name'], q['t'], hw * 2, hd * 2, top, q['fit']), D + q['t'] + '.png')
        print('  ', q['t'])
    if not args:
        # the bus stops: one of each kind, by day and at night
        stops = page.evaluate("""() => { const out = []; for (const v of [0, 1, 2]) { const s = __ph.CIVIC.stops.find(s => s.v === v && __ph.world.areaAt(s.x, s.y)); if (s) out.push({ x: s.x, y: s.y, tx: s.tx, ty: s.ty, rx: s.rx, ry: s.ry, v }); } return out; }""")
        shots = []
        for s in stops:
            go(page, s['x'] - s['rx'] * 200, s['y'] - s['ry'] * 200)
            page.evaluate("([x, y]) => { for (let k = 0; k < 6; k++) __ph.tick(10); }", [0, 0])
            for h in (12.5, 21.5):
                clock(page, h)
                ex, ey = s['x'] - s['rx'] * 120 + s['tx'] * 60, s['y'] - s['ry'] * 120 + s['ty'] * 60
                shots.append(shoot(page, [ex, 30, ey], [s['x'], 12, s['y']], 50))
        sheet(shots, 'bus stops: glass shelter, old shelter, bench (day, night)', D + '_stops.png', 2)
        # every livery parked in a row on Lambert's south runway, seen from the side; then a bus at work in traffic
        n = page.evaluate("""() => { const L = __ph.LAM_RUNWAY || null; const W = __ph.world, A = W.places.planes ? null : null;
          const x0 = 19155 - 700, y0 = 10508 + 300; __ph.player.x = x0; __ph.player.y = y0 - 300;
          for (const c of __ph.game.cars.filter(c => c.showroom)) __ph.game.cars.splice(__ph.game.cars.indexOf(c), 1);
          __ph.BUS_LIVERIES.forEach((Lv, i) => { const c = new __ph.Car(Lv.type || 'bus', x0 + i * 140, y0, 0, Lv.paint); c.stripe = Lv.stripe; c.parked = true; c.sleep = true; c.showroom = true; __ph.game.cars.push(c); });
          return __ph.BUS_LIVERIES.length; }""")
        clock(page, 12.5)
        x0, y0 = 19155 - 700, 10508 + 300
        shots = [shoot(page, [x0 + 770, 260, y0 - 700], [x0 + 770, 10, y0], 60)]
        for i in range(0, n, 2):
            bx = x0 + i * 140 + 70
            shots.append(shoot(page, [bx - 40, 40, y0 - 200], [bx, 14, y0], 50))
        shots.append(shoot(page, [x0 + 120, 34, y0 + 60], [x0 + 52, 14, y0], 55))
        shots.append(shoot(page, [x0 - 90, 30, y0 + 50], [x0, 14, y0], 55))
        page.evaluate("() => { for (const c of __ph.game.cars.filter(c => c.showroom)) __ph.game.cars.splice(__ph.game.cars.indexOf(c), 1); }")
        # a bus in traffic: follow one from behind and the side
        bus = page.evaluate("""() => { const s = __ph.CIVIC.stops.find(s => __ph.world.areaAt(s.x, s.y) === 'midtown') || __ph.CIVIC.stops[0]; __ph.player.x = s.x; __ph.player.y = s.y; __ph.game.fx = s.x; __ph.game.fy = s.y; return [s.x, s.y]; }""")
        for k in range(40):
            page.evaluate("() => __ph.tick(30)")
            got = page.evaluate("() => { const c = __ph.game.cars.find(c => c.bus && c.ai && Math.hypot(c.x - __ph.player.x, c.y - __ph.player.y) < 2500); return c ? [c.x, c.y, c.a, c.speed] : null; }")
            if got:
                break
        if got:
            page.evaluate("([x, y]) => { __ph.player.x = x; __ph.player.y = y; }", got[:2])
            page.evaluate("() => __ph.tick(60)")
            got = page.evaluate("() => { const c = __ph.game.cars.filter(c => c.bus && c.ai).sort((a, b) => Math.hypot(a.x - __ph.player.x, a.y - __ph.player.y) - Math.hypot(b.x - __ph.player.x, b.y - __ph.player.y))[0]; return c ? [c.x, c.y, c.a, c.speed] : null; }")
            if got:
                bx, by, ba = got[0], got[1], got[2]
                shots.append(shoot(page, [bx - math.cos(ba) * 260, 170, by - math.sin(ba) * 260], [bx, 14, by], 55))
                shots.append(shoot(page, [bx + math.cos(ba) * 220, 150, by + math.sin(ba) * 220], [bx, 14, by], 55))
        sheet(shots, 'buses: every livery, and one at work', D + '_buses.png', 3)
    page.evaluate("() => { __ph.cam3.fixed = null; }")
    b.close()
print('done')
