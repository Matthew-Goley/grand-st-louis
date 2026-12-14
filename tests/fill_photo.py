"""Photographs the downtown fill (src/08z_fill.js): the Mill Creek Valley rail corridor and its yard, the Grand Blvd
level crossing, the MetroLink station, the drainage channel and its bridges, the small parks, by day and at
night, from the air and from the ground, and the city map over the area. Pictures go to tests/out/fill/.
Usage: python tests/fill_photo.py [filter]   (only the shots whose name contains filter)"""
import os
import sys
from playwright.sync_api import sync_playwright
from common import OUT, launch, goto

DIR = OUT + 'fill' + os.sep
os.makedirs(DIR, exist_ok=True)
FILTER = sys.argv[1] if len(sys.argv) > 1 else ''
# name: (eye x, eye height, eye y), (target x, height, y), field of view
SHOTS = {
    'rail_air_west': ([26500, 520, 17050], [26900, 0, 17680], 55),
    'rail_air_grand': ([27600, 380, 17800], [27850, 0, 18350], 55),
    'grand_xing': ([27840, 18, 18020], [27790, 8, 18340], 60),
    'grand_station': ([27230, 24, 17860], [27560, 12, 18170], 60),
    'yard_air': ([29200, 600, 19700], [29900, 0, 19050], 55),
    'yard_tower': ([29300, 70, 18600], [29400, 70, 18950], 60),
    'yard_ground': ([30700, 20, 19080], [29900, 12, 19050], 55),
    'mlink_east': ([30500, 160, 19500], [30250, 10, 19180], 55),
    'chan_air': ([29200, 900, 22300], [29600, 0, 21800], 55),
    'chan_bridge': ([29400, 18, 21470], [29640, 0, 21545], 60),
    'chan_in': ([29620, -10, 21430], [29560, -14, 21900], 65),
    'chan_head': ([29560, 40, 22420], [29440, -10, 22630], 60),
    'park_greenway': ([26300, 26, 17470], [26150, 26, 17415], 60),
    'park_greenway_air': ([26450, 520, 17000], [26750, 0, 17480], 55),
    'park_adams': ([26250, 320, 18650], [26380, 0, 18220], 55),
    'park_dog': ([26880, 300, 19150], [27240, 0, 19000], 55),
    'park_desperes': ([29250, 260, 21100], [29620, 0, 21420], 55),
    'park_mcree': ([27250, 220, 20350], [27400, 0, 19990], 55),
    'park_river': ([30990, 40, 18900], [31190, 12, 19500], 60),
    'park_river_air': ([30800, 500, 19200], [31200, 0, 19700], 55),
    'park_salvage': ([30960, 220, 20560], [30720, 0, 20240], 55),
}
HOURS = {'day': 13.0, 'night': 22.0}

with sync_playwright() as p:
    b = launch(p, ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'])
    page = b.new_page(viewport={'width': 1280, 'height': 800})
    goto(page); page.wait_for_timeout(1000)
    page.click('#play'); page.wait_for_timeout(1200)
    ev = page.evaluate
    ev("() => { __ph.SETTINGS && (__ph.SETTINGS.gfx = 3); __ph.CYCLE.run = false; }")

    def shoot(name, eye, tgt, fov):
        ev("([e, t, f]) => { __ph.cam3.fixed = { eye: e, tgt: t, fov: f, fog: 9000 }; }", [eye, tgt, fov])
        for _ in range(8):
            ev("() => __ph.tick(10)"); page.wait_for_timeout(80)
        page.wait_for_timeout(250)
        page.screenshot(path=DIR + name + '.png')

    for name, (eye, tgt, fov) in SHOTS.items():
        if FILTER not in name:
            continue
        ev("([x, y]) => { const P = __ph.player; if (P.car) __ph.toggleVehicle(); P.x = x; P.y = y; __ph.clearPolice(); __ph.game.heat = 0; }", [tgt[0] + 300, tgt[2] + 300])
        for h, hour in HOURS.items():
            ev("(h) => { __ph.game.clock = h; }", hour)
            shoot(name + '_' + h, eye, tgt, fov)
        print('shot', name)
    if 'map' in FILTER or not FILTER:
        ev("() => { __ph.cam3.fixed = null; __ph.openMap(); __ph.MAPV.z = 9; __ph.MAPV.cx = 28600; __ph.MAPV.cy = 19700; }")
        page.wait_for_timeout(1200); page.screenshot(path=DIR + 'map_area.png')
        ev("() => { __ph.MAPV.z = 4; __ph.MAPV.cx = 0.74 * 36864; __ph.MAPV.cy = 0.52 * 36864; }")
        page.wait_for_timeout(1200); page.screenshot(path=DIR + 'map_wide.png')
        print('shot map')
    print('JS error:', ev("() => String(window.__phErr || '')") or 'none')
    b.close()
