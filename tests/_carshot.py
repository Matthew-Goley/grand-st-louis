"""quick single big shot of one car: python tests/_carshot.py type angle height dist [steer] [tx]"""
import math, sys
from playwright.sync_api import sync_playwright
from common import OUT, launch, goto
t = sys.argv[1]; ang = float(sys.argv[2]); h = float(sys.argv[3]); d = float(sys.argv[4]); tx = float(sys.argv[5]) if len(sys.argv) > 5 else 0
with sync_playwright() as p:
    b = launch(p, ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'])
    page = b.new_page(viewport={'width': 1200, 'height': 800}); goto(page); page.click('#play'); page.wait_for_timeout(800)
    page.add_style_tag(content='#game, .hudbtn { visibility: hidden !important; }')
    x0, y0 = page.evaluate("() => { const r = __ph.world.runways.filter(r => r.run).sort((p, q) => q.w - p.w)[0]; return [r.x, r.y]; }")
    page.evaluate("([x, y, t]) => { const P = __ph.player; P.x = x; P.y = y + 900; const fixed = ['police', 'taxi', 'riot', 'tank'].includes(t); const c = new __ph.Car(t, x, y, 0, fixed ? undefined : '#b8322c'); c.parked = true; c.sleep = true; __ph.game.cars.push(c); }", [x0, y0, t])
    page.evaluate("([e, g]) => { __ph.cam3.fixed = { eye: e, tgt: g, fov: 36, fog: 9000 }; }", [[x0 + tx + math.cos(ang) * d, h, y0 + math.sin(ang) * d], [x0 + tx, 6, y0]])
    for _ in range(5): page.evaluate("() => __ph.tick(3)"); page.wait_for_timeout(50)
    page.wait_for_timeout(300); page.screenshot(path=OUT + 'cars/_big.png')
    b.close()
