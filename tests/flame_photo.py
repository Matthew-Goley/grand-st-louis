"""Photograph the boost flames and the backfires coming out of each car's tailpipes, on the real graphics card
(tests/out/flame/): every type given (or a spread of them), boosting from behind at an angle, from the side and in
the chase camera, then a single backfire pop. python tests/flame_photo.py [type ...]"""
import os, sys
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
from common import OUT, launch, goto
D = OUT + 'flame' + os.sep
os.makedirs(D, exist_ok=True)
TMP = D + '_t.png'
VW, VH = 960, 600
TYPES = sys.argv[1:] or ['sports', 'muscle', 'rally', 'compact', 'pickup', 'truck', 'bus', 'turbos', 'urus', 'revuelto', 'chiron', 'tank']
# camera spots in the car's own frame: [back (+ is behind), right, up] for the eye, and where it looks
VIEWS = [('rear 3/4', [62, 34, 16], [-20, 0, 4]), ('side', [30, 52, 8], [30, 0, 4]), ('chase', [130, 0, 46], [-60, 0, 0])]
with sync_playwright() as p:
    b = launch(p, ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'])
    page = b.new_page(viewport={'width': VW, 'height': VH})
    goto(page); page.click('#play'); page.wait_for_timeout(800)
    page.add_style_tag(content='#game, .hudbtn, #dbgtab { visibility: hidden !important; }')
    ev = page.evaluate
    ev("() => { __ph.CYCLE.run = false; __ph.game.clock = 21.5; __ph.INT.leave(); }")
    for t in TYPES:
        shots = []
        for name, e, tg in VIEWS + [('backfire', VIEWS[0][1], VIEWS[0][2])]:
            pop = name == 'backfire'
            ev("""([t, e, tg, pop]) => {
              const g = __ph.game, P = __ph.player; g.state = 'play';
              // (a street out in the open, away from the apartment tower's door)
              if (!window.__fs) { const h = __ph.world.places.houseSpawn || __ph.world.places.spawn, ne = __ph.nearestEdge(h.x + 300, h.y + 300, 900, q => !q.z && q.kind !== 'ramp' && q.kind !== 'carriage'), o = __ph.lanePoint(ne.e, true, 0, ne.e.len / 2, [0, 0, 0, 0, 0]); window.__fs = { x: o[0], y: o[1], dir: Math.atan2(o[3], o[2]) }; }
              const s = window.__fs;
              if (!window.__fc || window.__fc.type !== t) {
                if (P.car) __ph.toggleVehicle();
                if (window.__fc) g.cars.splice(g.cars.indexOf(window.__fc), 1);
                const c = new __ph.Car(t, s.x, s.y, s.dir || 0, '#3d6e8f'); g.cars.push(c); window.__fc = c;
                P.x = c.x; P.y = c.y; P.z = 0; __ph.toggleVehicle();
              }
              const c = window.__fc; c.x = s.x; c.y = s.y; c.a = s.dir || 0; c.vx = c.vy = c.w = 0; c.z = 0;
              __ph.save.boost = 1; g.boost = 1;
              __ph.keys.KeyW = !pop; __ph.keys.ShiftLeft = !pop; __ph.tick(3);
              c.x = s.x; c.y = s.y; c.vx = c.vy = 0;
              if (pop) { c.boosting = false; c.bfT = 0.09; c.bfK = 1; }
              const ca = Math.cos(c.a), sa = Math.sin(c.a), Q = q => [c.x - ca * q[0] - sa * q[1], c.y - sa * q[0] + ca * q[1], c.z + q[2]];
              const E = Q(e), T = Q(tg); __ph.cam3.fixed = { eye: [E[0], E[2], E[1]], tgt: [T[0], T[2], T[1]], fov: 50, fog: 4000 };
              __ph.tick(1, 1); g.state = 'paused'; __ph.tick(1, 1); }""", [t, e, tg, pop])
            page.wait_for_timeout(120)
            page.screenshot(path=TMP)
            im = Image.open(TMP).convert('RGB').resize((VW // 2, VH // 2))
            ImageDraw.Draw(im).text((8, 6), '%s  %s' % (t, name), fill=(255, 255, 255))
            shots.append(im)
        s = Image.new('RGB', (VW // 2 * 4, VH // 2))
        for i, im in enumerate(shots): s.paste(im, (i * VW // 2, 0))
        s.save(D + t + '.png')
    ev("() => { __ph.keys.KeyW = false; __ph.keys.ShiftLeft = false; __ph.cam3.fixed = null; __ph.game.state = 'play'; }")
    print('err:', ev("() => String(window.__phErr || '')"), 'pipes:', ev("() => Object.fromEntries(Object.entries(__ph.CAR_PIPES).map(([k, v]) => [k, v.length]))"))
    os.remove(TMP)
    b.close()
