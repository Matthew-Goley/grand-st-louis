"""Photograph the navigation for review, on the real graphics card: the blue arrows on a city street and up on a
highway ramp, by day and by night, in the chase camera with the HUD (the next-turn card and the End route
button), and the city map with a route on it.

    python tests/nav_photo.py

Writes tests/out/nav/<view>.png.
"""
import os

from playwright.sync_api import sync_playwright

from common import OUT, launch, goto

D = OUT + 'nav' + os.sep
os.makedirs(D, exist_ok=True)
VW, VH = 1280, 800

with sync_playwright() as p:
    b = launch(p, ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'])
    page = b.new_page(viewport={'width': VW, 'height': VH})
    goto(page)
    page.click('#play')
    page.wait_for_timeout(800)
    page.add_style_tag(content='#dbgtab { visibility: hidden !important; }')
    ev = page.evaluate
    ev("() => { __ph.CYCLE.run = false; }")
    # the car at a quarter of the way along an edge, in its lane, and a destination some way on beyond the
    # edge's end (on the next road out of its far junction), so the route runs along it and turns
    place = """([kind, minZ, area]) => { const W = __ph.world; let best = null, bz = -1;
      for (const e of W.edges) {
        if (e.kind !== kind || e.len < 500) continue;
        const z = e.z ? Math.max(...e.z) : 0; if (z < minZ) continue;
        const m = e.pts[e.pts.length >> 1]; if (area && W.areaAt(m[0], m[1]) !== area) continue;
        const sc = (minZ > 0 ? Math.min(z, 60) : 0) + Math.random() * 30; if (sc > bz) { bz = sc; best = e; } }
      if (!best) return null;
      const P = __ph.player; if (P.car) __ph.toggleVehicle();
      // (on a ramp: where it has climbed to about 25 up, so the arrows run on up the deck ahead)
      let s0 = best.len * 0.2; if (minZ > 0) { const i = best.z.findIndex(z => z > 25); s0 = best.cum[Math.max(0, i)]; }
      const p0 = __ph.lanePoint(best, true, best.oneway ? 0 : 0, s0, [0, 0, 0, 0, 0]);
      const c = new __ph.Car('sedan', p0[0], p0[1], Math.atan2(p0[3], p0[2])); __ph.game.cars.push(c);
      // (get in on the ground, then lift the car onto the deck: a car up off the ground cannot be boarded)
      P.x = c.x; P.y = c.y; P.z = 0; P.vz = 0; __ph.toggleVehicle(); c.z = __ph.groundAt(p0[0], p0[1], p0[4] + 6); if (!P.car) return { failed: 'could not get in', down: P.down, z: P.z, g: __ph.groundAt(P.x, P.y, P.z + 2), cz: c.z, state: __ph.game.state, fade: !!__ph.game.fade }; __ph.clearPolice(); __ph.game.heat = 0; __ph.setCamMode('chase'); __ph.cam3.fixed = null;
      // the destination: a road out of the far end that turns away
      const N = W.nodes[best.b]; let tgt = null;
      for (const id of N.ends) { const e2 = W.edges[id]; if (e2 === best) continue; const fwd = e2.a === best.b; if (e2.oneway && !fwd) continue; const s = fwd ? Math.min(e2.len, 700) : Math.max(0, e2.len - 700); const q = __ph.edgeSample(e2, s, [0, 0, 0, 0, 0]); tgt = [q[0], q[1]]; if (Math.random() < 0.5) break; }
      if (!tgt) tgt = [N.x, N.y];
      __ph.NAV.set(tgt[0], tgt[1]); return { e: best.name, kind: best.kind, z: Math.round(bz) }; }"""
    for nm, kind, minz, area in [('city', 'street', 0, 'downtown'), ('ramp', 'ramp', 20, None)]:
        for hour, tag in [(13, 'day'), (21.5, 'night')]:
            ev("(h) => { __ph.game.clock = h; }", hour)
            r = ev(place, [kind, minz, area])
            if not r:
                r = ev(place, ['avenue', 0, None])
            for _ in range(16):
                ev("() => __ph.tick(5)")
                page.wait_for_timeout(50)
            page.wait_for_timeout(400)
            page.screenshot(path=D + '%s_%s.png' % (nm, tag))
            print(nm, tag, r)
    # the city map with the route on it
    ev("() => { __ph.game.clock = 13; const N = __ph.NAV, P = __ph.PP; __ph.openMap(); __ph.MAPV.z = 9; __ph.MAPV.cx = (P.x + N.dest.x) / 2; __ph.MAPV.cy = (P.y + N.dest.y) / 2; }")
    for _ in range(3):
        ev("() => __ph.tick(2)")
    page.screenshot(path=D + 'map.png')
    err = ev("() => window.__phErr ? String(window.__phErr) : ''")
    if err:
        print('JS ERROR:', err)
    b.close()
