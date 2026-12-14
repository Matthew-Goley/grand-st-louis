"""Try every teleport in the debug panel, on foot and in a car, and photograph where each lands (tests/out/tp/)."""
import os
from playwright.sync_api import sync_playwright
from common import OUT, launch, goto
D = OUT + 'tp' + os.sep
os.makedirs(D, exist_ok=True)
with sync_playwright() as p:
    b = launch(p)
    page = b.new_page(viewport={'width': 960, 'height': 600})
    goto(page); page.click('#play'); page.wait_for_timeout(800)
    ev = page.evaluate
    ev("() => { __ph.CYCLE.run = false; __ph.game.clock = 13; }")
    names = ev("() => __ph.TELEPORTS.map(t => t[0])")
    fails = 0
    for car in [False, True]:
        for i, n in enumerate(names):
            r = ev("""([i, car]) => { const P = __ph.player;
                if (car && !P.car) { const c = __ph.game.startCar; c.x = P.x + 30; c.y = P.y; c.z = 0; c.dead = false; __ph.toggleVehicle(); } if (!car && P.car) __ph.toggleVehicle();
                __ph.teleport(i); __ph.tick(30);
                const o = P.car || P; return { x: Math.round(o.x), y: Math.round(o.y), z: Math.round(o.z || 0), car: !!P.car, err: String(window.__phErr || '') }; }""", [i, car])
            bad = r['err'] != ''
            fails += bad
            print(('FAIL ' if bad else 'ok   ') + ('car ' if car else 'foot') + ' %-22s' % n, r)
            if car:
                page.screenshot(path=D + '%02d_%s.png' % (i, n.replace(' ', '_').replace('.', '')))
    print('FAILS:', fails)
    b.close()
