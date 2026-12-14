"""Photograph Forest Park for review, on the real graphics card.

    python tests/fp_photo.py            every view, by day and at night, and the city map of the park
    python tests/fp_photo.py basin zoo  only the views whose names contain these words

Pictures go to tests/out/fp/: one per view (<name>_day.png, <name>_night.png), a contact sheet of them all
(_sheet_day.png, _sheet_night.png) and the city map zoomed out and in (_map1.png, _map2.png). The HUD is hidden.
"""
import os
import sys

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

from common import OUT, launch, goto

D = OUT + 'fp' + os.sep
os.makedirs(D, exist_ok=True)
args = [a for a in sys.argv[1:] if not a.startswith('--')]
VW, VH = 960, 600
# name: eye [x, height, y], target [x, height, y], field of view
VIEWS = [
    ('overview', [26200, 1100, 18700], [23700, 0, 16500], 55),
    ('northwest', [21300, 520, 15200], [22600, 0, 16000], 55),
    ('basin_arthill', [22800, 40, 16470], [22800, 60, 17000], 62),
    ('artmuseum', [22560, 40, 16720], [22800, 70, 17000], 60),
    ('muny', [22480, 40, 16460], [22200, 40, 15990], 64),
    ('lake_boathouse', [23150, 22, 16300], [23000, 30, 15790], 62),
    ('pavilion', [23200, 24, 16620], [23330, 30, 16890], 60),
    ('historymuseum', [24400, 30, 15440], [24150, 50, 15790], 64),
    ('rink_visitor', [24900, 170, 15420], [25200, 10, 15830], 60),
    ('jewelbox', [24020, 20, 17120], [24150, 50, 17420], 62),
    ('planetarium', [24760, 24, 17180], [25150, 90, 17405], 62),
    ('zoo_gate', [22760, 26, 17140], [22920, 34, 17360], 62),
    ('zoo_air', [22400, 420, 17000], [22900, 0, 17450], 55),
    ('golf', [24400, 360, 16250], [24700, 0, 16850], 55),
    ('lagoon_bridge', [24300, 28, 16470], [24120, 10, 16250], 62),
    ('roundlake', [25120, 60, 16560], [25380, 0, 16330], 60),
    ('kennedy_forest', [21880, 16, 16620], [22060, 14, 16540], 66),
    ('hanley_culvert', [23620, 22, 16520], [23593, 10, 16100], 60),
    ('dual_path', [25560, 20, 16420], [25670, 14, 15900], 62),
]
NIGHT = {'overview', 'basin_arthill', 'artmuseum', 'muny', 'jewelbox', 'planetarium', 'rink_visitor', 'dual_path', 'historymuseum', 'lake_boathouse'}


def shoot(page, eye, tgt, fov, path):
    page.evaluate("([e, t, f]) => { __ph.cam3.fixed = { eye: e, tgt: t, fov: f, fog: 12000 }; }", [eye, tgt, fov])
    for _ in range(8):
        page.evaluate("() => __ph.tick(4)")
        page.wait_for_timeout(60)
    page.wait_for_timeout(300)
    page.screenshot(path=path)
    return Image.open(path).convert('RGB')


def sheet(shots, path, cols=4):
    w, h = VW // 2, VH // 2
    rows = (len(shots) + cols - 1) // cols
    im = Image.new('RGB', (w * cols, h * rows), (20, 20, 22))
    for k, (name, s) in enumerate(shots):
        im.paste(s.resize((w, h)), ((k % cols) * w, (k // cols) * h))
        ImageDraw.Draw(im).text(((k % cols) * w + 6, (k // cols) * h + 4), name, fill=(255, 255, 0))
    im.save(path)


with sync_playwright() as p:
    b = launch(p, ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'])
    page = b.new_page(viewport={'width': VW, 'height': VH})
    goto(page)
    page.click('#play')
    page.wait_for_timeout(800)
    page.add_style_tag(content='#game, .hudbtn { visibility: hidden !important; }')
    # stand in the park a while, so people come out onto its paths
    page.evaluate("() => { const P = __ph.player; if (P.car) __ph.toggleVehicle(); P.x = 24600; P.y = 16540; __ph.clearPolice(); __ph.CYCLE.run = false; __ph.game.clock = 12.5; }")
    for _ in range(40):
        page.evaluate("() => __ph.tick(10)")
    views = [v for v in VIEWS if not args or any(a in v[0] for a in args)]
    for when, hour in (('day', 12.5), ('night', 21.5)):
        page.evaluate("(h) => { __ph.game.clock = h; }", hour)
        shots = []
        for name, eye, tgt, fov in views:
            if when == 'night' and name not in NIGHT:
                continue
            dx, dy = eye[0] - tgt[0], eye[2] - tgt[2]; dl = max(1, (dx * dx + dy * dy) ** 0.5)
            page.evaluate("([x, y]) => { __ph.player.x = x; __ph.player.y = y; }", [eye[0] + dx / dl * 120, eye[2] + dy / dl * 120])  # (behind the camera, out of the picture)
            shots.append((name, shoot(page, eye, tgt, fov, D + name + '_' + when + '.png')))
            print('  ', when, name)
        if shots:
            sheet(shots, D + '_sheet_' + when + '.png')
    page.evaluate("() => { __ph.cam3.fixed = null; }")
    if not args or 'map' in args:
        # the city map, zoomed out to the park and its neighbours, then right in on it
        page.add_style_tag(content='#game { visibility: visible !important; }')  # (the map is drawn on the HUD's canvas)
        page.evaluate("() => { __ph.game.clock = 12.5; __ph.openMap(); }")
        page.wait_for_timeout(400)
        for k, z in ((1, 5), (2, 14)):
            page.evaluate("(z) => { __ph.MAPV.cx = 23700; __ph.MAPV.cy = 16640; __ph.MAPV.z = z; __ph.tick(3); }", z)
            page.wait_for_timeout(500)
            page.screenshot(path=D + '_map%d.png' % k)
        print('   map')
    b.close()
print('done')
