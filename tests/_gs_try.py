import json, sys
from playwright.sync_api import sync_playwright
from common import OUT, launch, goto
with sync_playwright() as p:
    b = launch(p, ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'])
    page = b.new_page(viewport={'width': 1280, 'height': 720})
    errs = []
    page.on('pageerror', lambda e: errs.append(str(e)))
    goto(page); page.click('#play'); page.wait_for_timeout(500)
    ev = page.evaluate
    ev("() => { __ph.CYCLE.run = false; __ph.game.clock = float_clock; }".replace('float_clock', sys.argv[1] if len(sys.argv) > 1 else '13'))
    r = ev("""() => { const g = __ph.gunship(), P = __ph.player; if (P.car) __ph.toggleVehicle(); P.x = g.x + 40; P.y = g.y + 80; P.z = g.z; __ph.toggleVehicle(); return __ph.gsIn(); }""")
    # a target: a street downtown
    r = ev("""() => { const s = __ph.world.places.spawn; const e = __ph.nearestEdge(s.x + 1500, s.y, 900, q => !q.z && q.kind !== 'ramp' && q.kind !== 'carriage'); const o = __ph.lanePoint(e.e, true, 0, e.e.len / 2, [0,0,0,0,0]); __ph.gsSetTarget(o[0], o[1]); return [Math.round(o[0]), Math.round(o[1])]; }""")
    print('target', r)
    for k in range(40):
        ev("() => __ph.tick(60, 33)")
        r = ev("""() => { const g = __ph.gunship(); return { t: Math.round(__ph.game.time), air: g.air, z: Math.round(g.z), v: Math.round(g.v), roll: +g.roll.toFixed(2), d: Math.round(Math.hypot(g.x - __ph.GS.tx, g.y - __ph.GS.ty)), lim: __ph.GS.limit, dead: g.dead, err: window.__phErr || null }; }""")
        if k % 4 == 0 or r['dead']: print(r)
        if r['dead']: break
    page.screenshot(path=OUT + 'gs_1_chase.png')
    ev("() => { __ph.GS.view = 'gunner'; __ph.tick(30, 33); }")
    print('cars near', ev("() => __ph.game.cars.filter(c => Math.hypot(c.x - __ph.GS.sx, c.y - __ph.GS.sy) < 900).length"), 'peds', ev("() => __ph.game.peds.filter(c => Math.hypot(c.x - __ph.GS.sx, c.y - __ph.GS.sy) < 900).length"))
    for z in [0, 1, 2, 3]:
        ev("(z) => { __ph.GS.zoom = z; __ph.tick(3, 33); }", z)
        page.wait_for_timeout(250); page.screenshot(path=OUT + 'gs_2_zoom%d.png' % z)
    ev("() => { __ph.GS.zoom = 2; __ph.GS.mode = 1; __ph.tick(3, 33); }"); page.wait_for_timeout(200); page.screenshot(path=OUT + 'gs_3_bhot.png')
    ev("() => { __ph.GS.mode = 2; __ph.tick(3, 33); }"); page.wait_for_timeout(200); page.screenshot(path=OUT + 'gs_3_tv.png')
    ev("() => { __ph.GS.mode = 0; __ph.GS.zoom = 1; __ph.gsSelect(0); __ph.GS.trigger = true; __ph.tick(10, 33); __ph.GS.trigger = false; __ph.tick(4, 33); }")
    page.wait_for_timeout(200); page.screenshot(path=OUT + 'gs_4_30.png')
    ev("() => { __ph.gsSelect(1); __ph.GS.click = true; __ph.tick(10, 33); }")
    page.wait_for_timeout(200); page.screenshot(path=OUT + 'gs_5_105.png')
    ev("() => { __ph.gsSelect(2); __ph.GS.click = true; __ph.tick(30, 33); }")
    page.wait_for_timeout(200); page.screenshot(path=OUT + 'gs_6_grf.png')
    ev("() => { __ph.gsSelect(3); __ph.GS.click = true; __ph.tick(60, 33); }")
    page.wait_for_timeout(200); page.screenshot(path=OUT + 'gs_7_sdb.png')
    print('after', ev("() => ({ am: __ph.gunship().am, shots: __ph.GS.shots.length, msl: __ph.GS.msl.length, bombs: __ph.GS.bombs.length, heat: __ph.game.heat, err: window.__phErr || null })"))
    ev("() => { __ph.GS.view = 'pilot'; __ph.tick(3, 33); }"); page.wait_for_timeout(200); page.screenshot(path=OUT + 'gs_8_pilot.png')
    print('errors', errs[:5])
    b.close()
