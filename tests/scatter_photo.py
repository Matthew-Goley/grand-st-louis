"""The open grass filled in (fillGrass, 08zr_scatter.js): highway junctions, the county, the city and St. Charles from
the air and from the road, on the real graphics card, with frame rates. Sheet: tests/out/scatter/sheet.png.
python tests/scatter_photo.py"""
import os
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
from common import OUT, launch, goto
D = OUT + 'scatter' + os.sep
os.makedirs(D, exist_ok=True)
W = 36864
# name, map fraction x, y: highway junctions and open land round them
SPOTS = [('I-270 / I-64', 0.43, 0.505), ('I-270 / I-70', 0.44, 0.3), ('I-170 / I-64', 0.6, 0.5), ('I-44 / I-270', 0.44, 0.67),
         ('county junction', 0.33, 0.55), ('north county', 0.55, 0.22), ('St. Charles', 0.2, 0.25), ('Metro East', 0.9, 0.38)]
FPS = """async () => { await new Promise(r => setTimeout(r, 1500)); const t0 = performance.now(); let n = 0;
  await new Promise(res => { const f = () => { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
  return Math.round(n / (performance.now() - t0) * 1000); }"""
with sync_playwright() as p:
    b = launch(p, ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'])
    page = b.new_page(viewport={'width': 960, 'height': 600})
    goto(page); page.click('#play'); page.wait_for_timeout(800)
    page.add_style_tag(content='#game, .hudbtn, #dbgtab { visibility: hidden !important; }')
    ev = page.evaluate
    ev("() => { __ph.CYCLE.run = false; __ph.game.clock = 14; }")
    shots = []
    for name, fx, fy in SPOTS:
        x, y = fx * W, fy * W
        ev("([x, y]) => { const P = __ph.player; if (P.car) __ph.toggleVehicle(); P.x = x; P.y = y; __ph.cam3.fixed = { eye: [x - 900, 650, y + 900], tgt: [x, 0, y], fov: 50, fog: 9000 }; __ph.tick(30); }", [x, y])
        page.wait_for_timeout(1500)
        page.screenshot(path=D + '_t.png')
        im = Image.open(D + '_t.png').convert('RGB').resize((480, 300)); ImageDraw.Draw(im).text((6, 4), name + ' (air)', fill=(255, 255, 0)); shots.append(im)
        ev("([x, y]) => { __ph.cam3.fixed = { eye: [x - 260, 45, y + 120], tgt: [x + 200, 10, y - 60], fov: 60, fog: 6000 }; __ph.tick(10); }", [x, y])
        page.wait_for_timeout(900)
        page.screenshot(path=D + '_t.png')
        im = Image.open(D + '_t.png').convert('RGB').resize((480, 300)); ImageDraw.Draw(im).text((6, 4), name + ' (ground)', fill=(255, 255, 0)); shots.append(im)
    ev("() => { __ph.cam3.fixed = null; }")
    # frame rates in the chase camera, driving through the county woods and downtown
    for name, i in [('county', 4), ('downtown', 5)]:
        ev("(i) => { const P = __ph.player, c = __ph.game.startCar; if (!P.car) { c.x = P.x + 30; c.y = P.y; c.z = 0; c.dead = false; __ph.toggleVehicle(); } __ph.teleport(i); __ph.tick(20); }", i)
        print(name, 'fps', ev(FPS))
    s = Image.new('RGB', (480 * 4, 300 * 4))
    for i, im in enumerate(shots): s.paste(im, ((i % 4) * 480, (i // 4) * 300))
    s.save(D + 'sheet.png'); os.remove(D + '_t.png')
    print('err', ev("() => String(window.__phErr || '')"))
    b.close()
