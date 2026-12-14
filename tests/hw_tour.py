"""Screenshot tour of the highway system: every highway junction and every diamond interchange, from
the air and from road level. Pictures go to tests/out/hw/. Usage: python tests/hw_tour.py [filter]
where filter (optional) keeps only spots whose label contains it."""
import json
import os
import sys
from playwright.sync_api import sync_playwright
from common import URL, OUT, launch, goto

HW = OUT + 'hw' + os.sep
os.makedirs(HW, exist_ok=True)
FILTER = sys.argv[1] if len(sys.argv) > 1 else ''
# or give spots by hand: name@x,y,r ...
HAND = [a for a in sys.argv[1:] if '@' in a]
if HAND: FILTER = ''

with sync_playwright() as p:
    b = launch(p, ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'])
    page = b.new_page(viewport={'width': 1280, 'height': 800})
    goto(page); page.wait_for_timeout(1500)
    page.click('#play'); page.wait_for_timeout(1500)
    ev = page.evaluate
    print('soft GL:', ev("() => __ph.GQ.soft"), 'level', ev("() => __ph.GQ.level"))
    ev("() => { __ph.SETTINGS && (__ph.SETTINGS.gfx = 3); }")
    # spots: highway junctions, then clusters of diamond ramps (ramp edges named after a main road)
    spots = ev("""() => {
      const W = __ph.world, out = [];
      W.hwJunctions.forEach((j, k) => out.push({ label: (j.cross ? 'cross' : 'tee') + k, x: j.x, y: j.y, r: 1700 }));
      const cl = [];
      for (const e of W.edges) {
        if (e.kind !== 'ramp' || / to /.test(e.name)) continue;
        const m = e.pts[e.pts.length >> 1];
        let c = cl.find(c => Math.hypot(c.x - m[0], c.y - m[1]) < 1400);
        if (!c) { c = { x: m[0], y: m[1], n: 0, sx: 0, sy: 0, name: e.name }; cl.push(c); }
        c.n++; c.sx += m[0]; c.sy += m[1];
      }
      cl.forEach((c, k) => out.push({ label: 'diamond' + k + '_' + c.name.replace(/[^A-Za-z0-9]+/g, ''), x: c.sx / c.n, y: c.sy / c.n, r: 1100 }));
      return out; }""")
    spots = [s for s in spots if FILTER in s['label']]
    if HAND:
        spots = []
        for a in HAND:
            nm, xyr = a.split('@'); x, y, r = (float(v) for v in xyr.split(','))
            spots.append({'label': nm, 'x': x, 'y': y, 'r': r})
    print(len(spots), 'spots')
    json.dump(spots, open(HW + 'spots.json', 'w'), indent=1)

    def shoot(name, eye, tgt, fov=55, fog=6000, frames=60):
        ev("([e, t, f, g]) => { __ph.cam3.fixed = { eye: e, tgt: t, fov: f, fog: g }; }", [eye, tgt, fov, fog])
        for _ in range(frames // 10):
            ev("() => __ph.tick(10)"); page.wait_for_timeout(60)
        page.wait_for_timeout(150)
        page.screenshot(path=HW + name + '.png')

    for s in spots:
        x, y, r = s['x'], s['y'], s['r']
        # park the player on foot near the spot so the world around it is live, and clear the police
        ev("([x, y]) => { const P = __ph.player; if (P.car) __ph.toggleVehicle(); if (P.plane) __ph.exitPlane && __ph.exitPlane(); P.x = x + 400; P.y = y + 400; __ph.clearPolice(); __ph.game.heat = 0; }", [x, y])
        # WebGL: X = x, Y = height, Z = y. Straight down (a hair tilted so 'up' is defined), then oblique from two sides
        shoot(s['label'] + '_top', [x, r * 1.9, y + 1], [x, 0, y], 50, r * 4, 90)
        shoot(s['label'] + '_obA', [x - r * 0.9, r * 0.75, y + r * 0.9], [x, 0, y], 55, r * 4)
        shoot(s['label'] + '_obB', [x + r * 0.9, r * 0.6, y - r * 0.9], [x, 0, y], 55, r * 4)
        print('shot', s['label'])
    err = ev("() => String(window.__phErr || '')")
    print('JS error:', err or 'none')
    b.close()
