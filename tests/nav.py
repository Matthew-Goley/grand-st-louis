"""Navigation: a click on the city map sets a route, the route reaches the spot along the roads, the blue arrows
sit on the road ahead, leaving the route finds a new one, arriving shows the End route button, and the button and
the N key both end it. Ends with FAILS: 0 when everything passes.

    python tests/nav.py
"""
import math

from playwright.sync_api import sync_playwright

from common import OUT, launch, goto

fails, errors = [], []


def check(ok, what):
    print(('ok   ' if ok else 'FAIL ') + what)
    if not ok:
        fails.append(what)


with sync_playwright() as p:
    browser = launch(p, args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 1280, 'height': 800})
    page.on('pageerror', lambda e: errors.append(str(e)))
    goto(page)
    page.click('#play')
    page.wait_for_timeout(700)
    ev = page.evaluate

    def settle(n=40):
        """Run frames by hand until the search has finished (it is spread over frames)."""
        for _ in range(n):
            ev("() => __ph.tick(2)")
            if ev("() => !__ph.NAV.search"):
                break

    # in the start car, at home in St. Charles; a destination about 3000 away along the roads
    # (the game begins in your apartment downtown: the start car is taken to your house's driveway in St. Charles)
    ev("() => { const P = __ph.player, s = __ph.world.places.houseCar; __ph.clearPolice(); __ph.game.heat = 0; __ph.INT.leave(); if (!P.car) { const c = __ph.game.cars.find(c => c.color === '#ff6a1f'); if (c) { c.x = s.x; c.y = s.y; c.a = s.a; c.vx = c.vy = 0; P.x = c.x; P.y = c.y; P.z = 0; __ph.toggleVehicle(); } } }")
    check(ev("() => !!__ph.player.car"), 'starts in a car')
    tgt = ev("""() => { const W = __ph.world, P = __ph.PP; let best = null;
      for (const e of W.edges) { if (e.kind !== 'avenue' && e.kind !== 'street') continue; const q = e.pts[Math.floor(e.pts.length / 2)], d = Math.hypot(q[0] - P.x, q[1] - P.y);
        if (d > 2600 && d < 3400 && (!best || Math.abs(d - 3000) < best.dd)) best = { x: q[0] + 70, y: q[1] + 50, dd: Math.abs(d - 3000) }; }
      return best; }""")
    # ---- a click on the map sets a route there ----
    ev("([x, y]) => { __ph.openMap(); __ph.MAPV.z = 6; __ph.MAPV.cx = x; __ph.MAPV.cy = y; }", [tgt['x'], tgt['y']])
    ev("() => __ph.tick(2)")
    sx, sy = ev("""([x, y]) => { const R = __ph.mapRect(), s = __ph.mapScale(R), hs = __ph.view.hud; __ph.mapClamp && 0;
      return [(R.x + R.w / 2 + (x - __ph.MAPV.cx) * s) * hs, (R.y + R.h / 2 + (y - __ph.MAPV.cy) * s) * hs]; }""", [tgt['x'], tgt['y']])
    page.mouse.click(sx, sy)
    page.wait_for_timeout(100)
    r = ev("() => ({ on: __ph.NAV.on, d: __ph.NAV.dest })")
    check(r['on'] and math.hypot(r['d']['x'] - tgt['x'], r['d']['y'] - tgt['y']) < 60, 'a click on the city map sets a destination there (%s)' % r['d'])
    # a drag does not
    ev("() => { __ph.NAV.on = false; }")
    page.mouse.move(sx, sy); page.mouse.down(); page.mouse.move(sx + 60, sy + 40, steps=5); page.mouse.up()
    check(not ev("() => __ph.NAV.on"), 'dragging the map does not set a route')
    page.mouse.click(sx + 60, sy + 40)
    ev("() => { __ph.game.state = 'play'; }")
    # (a fresh route to the target itself, through the same call a click makes)
    ev("([x, y]) => __ph.NAV.set(x, y)", [tgt['x'], tgt['y']])
    t0 = ev("() => performance.now()")
    frames = 0
    worst = 0
    for _ in range(60):
        w = ev("() => { const a = performance.now(); __ph.NAV.frame(1 / 60); return performance.now() - a; }")
        worst = max(worst, w); frames += 1
        if ev("() => !__ph.NAV.search"):
            break
    check(ev("() => !!__ph.NAV.pts") and not ev("() => __ph.NAV.fail"), 'a route is found (%d frames, the slowest %.1f ms)' % (frames, worst))
    check(worst < 60, 'no frame of the search takes long (slowest %.1f ms in the software test browser)' % worst)
    r = ev("""() => { const N = __ph.NAV, P = N.pts, a = P[0], b = P[P.length - 1], pp = __ph.PP;
      // every step of the route keeps to the roads: no jump between points longer than a road's own pieces
      let gap = 0; for (let i = 1; i < P.length; i++) gap = Math.max(gap, Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
      // and every point is on a road (the driving lane is inside the road's width)
      let off = 0; for (let i = 0; i < P.length; i += 3) { const n = __ph.nearestEdge(P[i][0], P[i][1], 200); off = Math.max(off, n ? n.d - n.e.w / 2 : 999); }
      return { start: Math.hypot(a[0] - pp.x, a[1] - pp.y), end: Math.hypot(b[0] - N.dest.x, b[1] - N.dest.y), len: N.cum[N.cum.length - 1], gap, off, turns: N.turns.length }; }""")
    check(r['start'] < 200 and r['end'] < 200 and r['off'] < 4, 'the route runs on the roads from the car to the destination (%s)' % r)
    # one-way roads only the right way: along every highway carriageway or ramp the route uses, it goes a to b
    r = ev("""() => { const N = __ph.NAV, W = __ph.world; let bad = 0, n = 0;
      for (let i = 1; i < N.pts.length; i++) { const p = N.pts[i - 1], q = N.pts[i], mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2;
        const ne = __ph.nearestEdge(mx, my, 30); if (!ne || !ne.e.oneway || ne.d > 8 || ne.s < 80 || ne.s > ne.e.len - 80) continue; // (and not in a junction, where a ramp's end and the street meet) // (the road it is on: at a junction that may be the street, not the ramp ending there)
        const t = []; __ph.edgeSample(ne.e, ne.s, t);
        if (Math.abs(t[4] - (p[2] + q[2]) / 2) > 10) continue; n++; // (a road over or under the route, not the one it is on: a street crossing a highway on a bridge)
        if (t[2] * (q[0] - p[0]) + t[3] * (q[1] - p[1]) < 0) bad++; }
      return { n, bad }; }""")
    check(r['bad'] == 0, 'one-way carriageways and ramps are only taken the right way (%s)' % r)
    nt = ev("() => __ph.NAV.turns.length")
    check(nt >= 1, 'the route knows its turns (%s)' % nt)
    # a long route across the region, over the highways: quick in every frame, and one-way roads the right way
    far = ev("""() => { const W = __ph.world, P = __ph.PP; let best = null;
      for (const e of W.edges) { if (e.kind !== 'avenue') continue; const q = e.pts[0], d = Math.hypot(q[0] - P.x, q[1] - P.y); if (d > 14000 && (!best || d < best.d)) best = { x: q[0], y: q[1], d }; }
      return best; }""")
    ev("([x, y]) => { window.__nt = 0; window.__nw = 0; const a = performance.now(); __ph.NAV.set(x, y); window.__nw = performance.now() - a; }", [far['x'], far['y']])
    frames = 0
    for _ in range(200):
        w = ev("() => { const a = performance.now(); __ph.NAV.frame(1 / 60); const t = performance.now() - a; window.__nw = Math.max(window.__nw, t); return t; }")
        frames += 1
        if ev("() => !__ph.NAV.search"):
            break
    worst = ev("() => window.__nw")
    r2 = ev("""() => { const N = __ph.NAV, W = __ph.world; let bad = 0, n = 0;
      for (let i = 1; i < N.pts.length; i++) { const p = N.pts[i - 1], q = N.pts[i], mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2;
        const ne = __ph.nearestEdge(mx, my, 30); if (!ne || !ne.e.oneway || ne.d > 8 || ne.s < 80 || ne.s > ne.e.len - 80) continue; // (and not in a junction, where a ramp's end and the street meet) // (the road it is on: at a junction that may be the street, not the ramp ending there)
        const t = []; __ph.edgeSample(ne.e, ne.s, t);
        if (Math.abs(t[4] - (p[2] + q[2]) / 2) > 10) continue; n++; // (a road over or under the route, not the one it is on: a street crossing a highway on a bridge)
        if (t[2] * (q[0] - p[0]) + t[3] * (q[1] - p[1]) < 0) { bad++; window.__bad = { at: [Math.round(mx), Math.round(my)], name: ne.e.name, kind: ne.e.kind, z: Math.round(t[4]), rz: Math.round((p[2] + q[2]) / 2), names: [N.names[i - 1], N.names[i]] }; } }
      return { bad1: window.__bad, n, bad, len: N.cum ? Math.round(N.cum[N.cum.length - 1]) : 0, end: N.pts ? Math.round(Math.hypot(N.pts[N.pts.length - 1][0] - N.dest.x, N.pts[N.pts.length - 1][1] - N.dest.y)) : -1 }; }""")
    check(r2['n'] > 20 and r2['bad'] == 0 and r2['end'] < 200, 'a long route takes the highways, each carriageway and ramp the right way (%s)' % r2)
    check(worst < 40, 'the long search is spread over frames (%d frames, the slowest %.1f ms in the software test browser)' % (frames, worst))
    ev("([x, y]) => __ph.NAV.set(x, y)", [tgt['x'], tgt['y']])
    settle()
    # ---- the arrows: ahead of the car, on the road, pointing along it ----
    ev("() => __ph.tick(3)")
    r = ev("""() => { const A = __ph.NAV.arrows(), pp = __ph.PP; let worstD = 0, worstZ = 0;
      for (const a of A) { const n = __ph.nearestEdge(a.x, a.y, 200); worstD = Math.max(worstD, n ? n.d - n.e.w / 2 : 999); worstZ = Math.max(worstZ, Math.abs(a.z - __ph.groundAt(a.x, a.y, a.z + 2))); }
      return { n: A.length, worstD, worstZ, near: A.length ? Math.hypot(A[0].x - pp.x, A[0].y - pp.y) : 0, far: A.length ? Math.hypot(A[A.length - 1].x - pp.x, A[A.length - 1].y - pp.y) : 0 }; }""")
    check(r['n'] >= 5 and r['worstD'] < 2 and r['worstZ'] < 1 and r['far'] < 700, 'blue arrows lie on the road ahead, the next 600 or so (%s)' % r)
    check(ev("() => document.getElementById('navbtn').classList.contains('on')"), 'the End route button shows while a route is set')
    # ---- leaving the route: a new one from where you are ----
    r0 = ev("() => __ph.NAV.lastRoute")
    ev("""() => { const c = __ph.player.car, N = __ph.NAV, P = N.pts[0]; // somewhere off the route, on another road
      const W = __ph.world; let best = null; for (const e of W.edges) { if (e.kind === 'carriage' || e.kind === 'ramp') continue; const q = e.pts[0], d = Math.hypot(q[0] - P[0], q[1] - P[1]); if (d > 600 && d < 900) { best = q; break; } }
      c.x = best[0]; c.y = best[1]; c.vx = c.vy = 0; }""")
    for _ in range(12):
        ev("() => { __ph.game.time += 0.2; __ph.NAV.frame(0.2); }")
    settle()
    r = ev("() => { const N = __ph.NAV, a = N.pts[0], c = __ph.player.car; return { again: N.lastRoute, start: Math.hypot(a[0] - c.x, a[1] - c.y) }; }")
    check(r['again'] > r0 and r['start'] < 150, 'leaving the route finds a new one from where you are (%s)' % r)
    # on foot the route changes to a walking one (off the highways)
    ev("() => { __ph.toggleVehicle(); }")
    for _ in range(8):
        ev("() => { __ph.game.time += 0.3; __ph.NAV.frame(0.3); }")
    settle()
    check(ev("() => __ph.NAV.mode") == 'foot', 'getting out of the car changes the route to a walking one')
    # ---- arriving ----
    ev("() => { const G = __ph.NAV.goal, P = __ph.player; P.x = G.x + 10; P.y = G.y; }")
    for _ in range(3):
        ev("() => { __ph.game.time += 0.1; __ph.NAV.frame(0.1); __ph.NAV.syncButton(); }")
    r = ev("() => ({ arrived: __ph.NAV.arrived, arrows: __ph.NAV.arrows().length, btn: document.getElementById('navbtn').classList.contains('on') })")
    check(r['arrived'] and r['arrows'] == 0 and r['btn'], 'arriving says so, stops the arrows and shows the End route button (%s)' % r)
    page.screenshot(path=OUT + 'nav_arrived.png')
    page.click('#navbtn')
    ev("() => __ph.NAV.syncButton()")
    check(not ev("() => __ph.NAV.on") and not ev("() => document.getElementById('navbtn').classList.contains('on')"), 'the End route button ends the route and goes away')
    # the N key ends it too
    ev("([x, y]) => __ph.NAV.set(x, y)", [tgt['x'], tgt['y']])
    settle()
    page.keyboard.press('n')
    ev("() => __ph.tick(1)")
    check(not ev("() => __ph.NAV.on"), 'the N key ends the route')
    # clicking the pin on the map clears it
    ev("([x, y]) => { __ph.NAV.set(x, y); __ph.openMap(); __ph.MAPV.z = 6; __ph.MAPV.cx = x; __ph.MAPV.cy = y; }", [tgt['x'], tgt['y']])
    ev("() => __ph.tick(2)")
    sx, sy = ev("""([x, y]) => { const R = __ph.mapRect(), s = __ph.mapScale(R), hs = __ph.view.hud; return [(R.x + R.w / 2 + (x - __ph.MAPV.cx) * s) * hs, (R.y + R.h / 2 + (y - __ph.MAPV.cy) * s - 16) * hs]; }""", [tgt['x'], tgt['y']])
    page.mouse.click(sx, sy)
    check(not ev("() => __ph.NAV.on"), 'clicking the pin on the map clears the route')
    ev("() => { __ph.game.state = 'play'; }")
    browser.close()

print('JS ERRORS:', len(errors))
for e in errors[:20]:
    print('  ', e)
print('FAILS:', len(fails))
for f in fails:
    print('  ', f)
