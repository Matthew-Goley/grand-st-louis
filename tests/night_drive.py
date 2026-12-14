"""Photograph driving at night through each kind of place, in the real chase camera, on the real graphics card.

    python tests/night_drive.py [hour]       (22.5 by default)

The player is put in a car on a street of each area (downtown, south city, north city, an inner suburb, west
county, the Metro East) and on I-64, pointed along the street, with traffic round them, and the game runs a few
seconds so the camera settles. One sheet: tests/out/tod/night_drive.png. The HUD is hidden.
"""
import math
import os
import sys

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

from common import OUT, launch, goto

D = OUT + 'tod' + os.sep
os.makedirs(D, exist_ok=True)
HOUR = float(sys.argv[1]) if len(sys.argv) > 1 else 22.5
VW, VH = 960, 600
TMP = D + '_drive%d.png' % os.getpid()
AREAS = ['downtown', 'southcity', 'northcity', 'hill', 'innerring', 'westcounty', 'metroeast', 'midtown']

with sync_playwright() as p:
    b = launch(p, ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'])
    page = b.new_page(viewport={'width': VW, 'height': VH})
    goto(page)
    page.click('#play')
    page.wait_for_timeout(800)
    page.add_style_tag(content='#game, .hudbtn, #dbgtab { visibility: hidden !important; }')
    ev = page.evaluate
    ev("(h) => { __ph.CYCLE.run = false; __ph.game.clock = h; }", HOUR)
    shots = []
    for area in AREAS:
        # a long street in the area, the car in its right-hand lane pointed along it
        ok = ev("""(area) => { const W = __ph.world; let best = null;
            // (an ordinary street on the ground with buildings along it: the one with the most of its area's buildings near)
            const near = e => { const m = e.pts[e.pts.length >> 1]; let n = 0; for (const b of W.buildings) if (b.area === area && Math.hypot(b.x - m[0], b.y - m[1]) < 350) n++; return n; };
            let bn = -1;
            for (const e of W.edges) { if (e.kind === 'carriage' || e.kind === 'ramp' || e.z || e.len < 400) continue; const m = e.pts[e.pts.length >> 1]; if (W.areaAt(m[0], m[1]) !== area) continue; if (Math.random() < 0.6) continue; const n = near(e); if (n > bn) { bn = n; best = e; } }
            if (!best) return false;
            const P = __ph.player; if (P.car) __ph.toggleVehicle();
            const p0 = __ph.lanePoint(best, true, 0, best.len * 0.3, [0, 0, 0, 0, 0]);
            const c = new __ph.Car('sedan', p0[0], p0[1], Math.atan2(p0[3], p0[2])); __ph.game.cars.push(c);
            P.x = c.x; P.y = c.y; __ph.toggleVehicle(); __ph.clearPolice(); __ph.game.heat = 0; __ph.setCamMode('chase'); __ph.cam3.fixed = null; return true; }""", area)
        if not ok:
            print(area, 'no street found')
            continue
        for _ in range(14):
            ev("() => __ph.tick(6)")
            page.wait_for_timeout(60)
        page.wait_for_timeout(400)
        page.screenshot(path=TMP)
        im = Image.open(TMP).convert('RGB').resize((VW // 2, VH // 2))
        ImageDraw.Draw(im).text((8, 6), area, fill=(255, 255, 255))
        shots.append(im)
        print(area, 'shot')
    cols = 4
    sheet = Image.new('RGB', (VW // 2 * cols, VH // 2 * ((len(shots) + cols - 1) // cols)), (16, 16, 20))
    for i, im in enumerate(shots):
        sheet.paste(im, ((i % cols) * VW // 2, (i // cols) * VH // 2))
    sheet.save(D + 'night_drive.png')
    if os.path.exists(TMP):
        os.remove(TMP)
    b.close()
