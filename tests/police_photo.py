"""Screenshots of the police HUD (tests/out/police/): a reported crime, a pursuit with units, the search circle on
the radar and the city map, the escape bar, the radio, the F8 debug view, the Interceptor and SWAT van."""
import os
from playwright.sync_api import sync_playwright
from common import URL, OUT, launch, goto
D = OUT + 'police' + os.sep
os.makedirs(D, exist_ok=True)
with sync_playwright() as p:
    browser = launch(p, args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 1280, 'height': 800})
    goto(page)
    page.click('#play')
    ev = lambda c, a=None: page.evaluate(c, a) if a is not None else page.evaluate(c)
    # (the arrest meter is held at 0 so the pictures are not of being cuffed)
    tick = lambda n=1: ev('(n) => { for (let k = 0; k < n; k++) { __ph.game.arrest = 0; __ph.tick(1); } }', n)
    page.wait_for_timeout(300); ev("() => __ph.INT.exitToStreet()"); tick(60)
    ev("() => { const P = __ph.player, c = new __ph.Car('sports', P.x + 14, P.y, P.dir || 0); __ph.game.cars.push(c); __ph.toggleVehicle(); }"); tick(20)
    shot = lambda n: page.screenshot(path=D + n + '.png')
    ev("() => { const P = __ph.player; __ph.polReport(P.x + 200, P.y); __ph.player.x += 150; }")
    tick(40); shot('01_reported')
    ev("() => { __ph.clearPolice(); __ph.addHeat(0, 3); __ph.POL.meter = 0.45; }")
    for _ in range(30): tick(30)
    shot('02_pursuit')
    ev("() => { const S = __ph.POL; S.state = 'search'; S.searchC.x = __ph.PP.x - 300; S.searchC.y = __ph.PP.y; S.searchR = 750; S.escapeT = 7; S.lostT = 9; __ph.polRadio('lost'); }")
    tick(20); shot('03_search')
    ev("() => __ph.openMap()"); tick(10); shot('04_map'); ev("() => { __ph.game.state = 'play'; }")
    ev("() => { __ph.POL.debug = true; }"); tick(10); shot('05_debug'); ev("() => { __ph.POL.debug = false; }")
    ev("""() => { __ph.clearPolice(); const P = __ph.player, g = __ph.game; const a = new __ph.Car('interceptor', P.x + 50, P.y - 10, 0); const b = new __ph.Car('swat', P.x + 50, P.y + 40, 0); a.siren = b.siren = true; g.cars.push(a, b);
      __ph.cam3.fixed = { eye: [P.x - 30, 45, P.y + 110], tgt: [P.x + 50, 10, P.y + 15], fov: 45, fog: 6000 }; }""")
    tick(10); shot('06_new_units')
    ev("() => { __ph.cam3.fixed = null; }")
    browser.close()
print('done')
