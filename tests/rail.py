"""The main line (src/08z_fill.js): the freight crossing the map east to west, its level crossings, what it does to
a car or a person on the track, its respawn, and photographs of it (the Eads Bridge, a crossing, a car being hit,
the map marker) into tests/out/rail/. Usage: python tests/rail.py [nophoto]"""
import os
import sys
from playwright.sync_api import sync_playwright
from common import OUT, launch, goto

DIR = OUT + 'rail' + os.sep
os.makedirs(DIR, exist_ok=True)
PHOTO = 'nophoto' not in sys.argv
fails = []


def check(ok, what, info=None):
    print(('PASS ' if ok else 'FAIL ') + what + (' (' + str(info) + ')' if info is not None else ''))
    if not ok:
        fails.append(what)


with sync_playwright() as p:
    b = launch(p, ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'])
    page = b.new_page(viewport={'width': 1280, 'height': 800})
    errs = []
    page.on('pageerror', lambda e: errs.append(str(e)))
    goto(page); page.wait_for_timeout(800)
    page.click('#play'); page.wait_for_timeout(1000)
    ev = page.evaluate
    ev("() => { __ph.CYCLE.run = false; __ph.game.clock = 13; }")

    def shoot(name, eye, tgt, fov=55, hours=(13,)):
        for h in hours:
            ev("([e, t, f, h]) => { __ph.game.clock = h; __ph.cam3.fixed = { eye: e, tgt: t, fov: f, fog: 9000 }; }", [eye, tgt, fov, h])
            for _ in range(6):
                ev("() => __ph.tick(5)"); page.wait_for_timeout(80)
            page.screenshot(path=DIR + name + ('_night' if h > 20 else '') + '.png')

    # where things are: the line, its crossings and the train
    info = ev("""() => { const F = __ph.FILL, M = F.main, T = F.mainTrain;
      return { L: M.line.L, xings: F.xings.filter(S => S.tracks.some(q => q.tr === F.tracks[1])).map(S => ({ name: S.e.name, x: S.x, y: S.y, s: S.tracks.find(q => q.tr === F.tracks[1]).s })),
        cars: T.cars.length, total: T.total, river: M.ups.find(u => u[3] === 'river') }; }""")
    check(info['L'] > 30000, 'the main line runs across the map', round(info['L']))
    check(info['cars'] >= 20, 'the freight is long, with several locomotives', info['cars'])
    check(len(info['xings']) >= 5, 'it has level crossings', [x['name'] for x in info['xings']])
    # it runs west: put it in the county and let it go
    ev("() => { const T = __ph.FILL.mainTrain; T.s0 = 20000; T.v = 150; T.wait = 0; T.stops = []; }")
    s0 = ev("() => __ph.FILL.mainTrain.s0")
    ev("() => __ph.tick(120)")
    s1 = ev("() => __ph.FILL.mainTrain.s0")
    check(s1 < s0 - 50, 'the freight runs west', [round(s0), round(s1)])
    # off the west edge it starts again off the east edge
    ev("() => { const T = __ph.FILL.mainTrain; T.s0 = -T.total + 5; T.v = 120; }")
    ev("() => __ph.tick(10)")
    s2 = ev("() => __ph.FILL.mainTrain.s0")
    check(s2 > info['L'] - 400, 'past the west edge it starts again in the east', round(s2))
    # a crossing: the gates come down as it comes, and a car left on the track is hit and wrecked
    X = next(x for x in info['xings'] if x['name'] not in ('GRAND BLVD',))
    ev("""(X) => { const F = __ph.FILL, T = F.mainTrain, P = __ph.player; if (P.car) __ph.toggleVehicle(); P.x = X.x + 260; P.y = X.y + 260; __ph.clearPolice(); __ph.game.heat = 0;
      const c = new __ph.Car('sedan', X.x, X.y, Math.atan2(F.xings.find(S => S.e.name === X.name).ry, F.xings.find(S => S.e.name === X.name).rx)); __ph.game.cars.push(c); window.__victim = c;
      T.s0 = X.s + 260; T.v = 110; T.wait = 0; T.stops = []; }""", X)
    ev("() => __ph.tick(12)")
    down = ev("(X) => __ph.FILL.xings.find(S => S.e.name === X.name && Math.hypot(S.x - X.x, S.y - X.y) < 5).down", X)
    check(down, 'the crossing gates come down as the train comes', X['name'])
    if PHOTO:
        shoot('crossing_' + X['name'].replace(' ', '_'), [X['x'] - 220, 60, X['y'] - 260], [X['x'], 12, X['y']], 55)
    for _ in range(12):
        ev("() => __ph.tick(10)")
        if PHOTO and _ == 4:
            shoot('car_hit', [X['x'] - 160, 45, X['y'] - 200], [X['x'], 10, X['y']], 60)
    dead = ev("() => window.__victim.dead")
    print('  train front, crossing:', ev("(X) => [__ph.FILL.mainTrain.s0, X.s]", X))
    check(dead, 'a car left on the track is wrecked by the train')
    # you on foot on the track: knocked out
    ev("""(X) => { const F = __ph.FILL, T = F.mainTrain, P = __ph.player; __ph.game.fade = null; P.x = X.x; P.y = X.y; P.z = 0; T.s0 = X.s + 200; T.v = 110; T.wait = 0; T.stops = []; }""", X)
    for _ in range(12):
        ev("() => __ph.tick(10)")
    ko = ev("() => !!__ph.game.fade")
    check(ko, 'you on foot on the track are knocked out')
    ev("() => { __ph.game.fade = null; }")
    if PHOTO:
        # the Eads Bridge, with the train on it, by day and at night
        r = info['river']
        ev("(s) => { const T = __ph.FILL.mainTrain; T.s0 = s; T.v = 0; T.wait = 30; }", (r[0] + r[1]) / 2 - 900)
        ev("() => { const P = __ph.player; P.x = 31000; P.y = 19700; }")
        shoot('eads_side', [31950, 45, 18300], [31750, 45, 18880], 60, (13, 22))
        shoot('eads_air', [31400, 380, 18200], [31780, 30, 18880], 55)
        shoot('eads_deck', [31400, 62, 19000], [31900, 58, 18880], 65)
        # the train crossing I-270 on its girder bridge, the Forest Park tunnel portal, the truss at the west end
        ev("() => { const T = __ph.FILL.mainTrain; T.s0 = 14000; T.wait = 30; T.v = 0; }")
        ev("() => { const P = __ph.player; P.x = 13000; P.y = 16300; }")
        shoot('i270_bridge', [13300, 80, 16300], [12950, 40, 15930], 60)
        ev("() => { const P = __ph.player; P.x = 21000; P.y = 17800; }")
        shoot('portal_west', [20750, 160, 17380], [21150, -20, 17585], 55)
        ev("() => { const P = __ph.player; P.x = 26800; P.y = 17500; }")
        shoot('portal_east', [26900, 150, 17450], [26450, -30, 17556], 55)
        shoot('cut_east_top', [26750, 520, 17561], [26750, 0, 17560], 50)
        ev("() => { const P = __ph.player; P.x = 1600; P.y = 17300; }")
        shoot('truss_west', [1400, 120, 17600], [600, 10, 17180], 60)
        # the city map with the train marker, and the radar
        ev("() => { const T = __ph.FILL.mainTrain; T.s0 = 33000; T.wait = 0; T.v = 90; __ph.cam3.fixed = null; __ph.openMap(); __ph.MAPV.z = 2; __ph.MAPV.cx = 18432; __ph.MAPV.cy = 18432; }")
        page.wait_for_timeout(1200); page.screenshot(path=DIR + 'map.png')
        ev("() => { __ph.MAPV.z = 8; __ph.MAPV.cx = 30500; __ph.MAPV.cy = 19000; }")
        page.wait_for_timeout(1000); page.screenshot(path=DIR + 'map_zoom.png')
    print('JS ERRORS:', len(errs), errs[:3], ev("() => String(window.__phErr || '')")[:300])
    print('FAILS:', len(fails))
    b.close()
