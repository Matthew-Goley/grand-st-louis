"""Photograph the city's designed buildings (08k_bld_kit.js and the area files), on the real graphics card.

    python tests/bld_photo.py southcity              every design of an area: one sheet each, and a line-up
    python tests/bld_photo.py sc_flat2 sc_shotgun    only these designs
    python tests/bld_photo.py --street southcity     real streets of the area as the map laid them out

Single designs stand alone in a showroom on Lambert's south runway (empty, flat and paved), coloured from their
area's palette; each gets tests/out/bld/<id>.png: four corner views, one from the sidewalk looking at the front, one
from above, plus the footprint, height and vertex count. An area's line-up (tests/out/bld/<area>_lineup.png) shows
all its designs side by side, from the front and from above, to compare sizes. --street photographs four spots of
the area on the real map (tests/out/bld/<area>_street.png): from a car on the street, and from the air.
The HUD is hidden.
"""
import math
import os
import sys

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

from common import OUT, launch, goto

D = OUT + 'bld' + os.sep
os.makedirs(D, exist_ok=True)
args = [a for a in sys.argv[1:] if not a.startswith('--')]
STREET = '--street' in sys.argv
VW, VH = 960, 600
TMP = D + '_shot%d.png' % os.getpid()


def shoot(page, eye, tgt, fov=50, fog=7000):
    page.evaluate("([e, t, f, g]) => { __ph.cam3.fixed = { eye: e, tgt: t, fov: f, fog: g }; }", [eye, tgt, fov, fog])
    for _ in range(6):
        page.evaluate("() => __ph.tick(4)")
        page.wait_for_timeout(50)
    page.wait_for_timeout(200)
    page.screenshot(path=TMP)
    return Image.open(TMP).convert('RGB')


def sheet(shots, title, path, cols=3):
    rows = (len(shots) + cols - 1) // cols
    out = Image.new('RGB', (VW // 2 * cols, VH // 2 * rows + 24), (16, 16, 20))
    for i, im in enumerate(shots):
        out.paste(im.resize((VW // 2, VH // 2)), ((i % cols) * VW // 2, 24 + (i // cols) * VH // 2))
    ImageDraw.Draw(out).text((8, 6), title, fill=(240, 240, 240))
    out.save(path)


with sync_playwright() as p:
    b = launch(p, ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'])
    page = b.new_page(viewport={'width': VW, 'height': VH})
    goto(page)
    page.click('#play')
    page.wait_for_timeout(800)
    page.add_style_tag(content='#game, .hudbtn { visibility: hidden !important; }')
    ev = page.evaluate
    ev("() => { __ph.SETTINGS.bld = 3; }")
    if STREET:
        for area in args:
            spots = ev("""(area) => { const L = __ph.world.buildings.filter(b => b.area === area && __ph.BLD[b.proto].role !== 'garage');
                if (!L.length) return []; const out = []; for (let k = 0; k < 4; k++) { const b = L[Math.floor((k + 0.5) / 4 * L.length * 0.97)]; out.push([b.x, b.y, b.a, b.hd, b.H]); } return out; }""", area)
            if not spots:
                print(area, 'has no buildings')
                continue
            shots = []
            for x, y, a, hd, h in spots:
                fx, fy = -math.sin(a), math.cos(a)  # the building's front, toward its street
                ev("([x, y]) => { const P = __ph.player; if (P.car) __ph.toggleVehicle(); P.x = x; P.y = y; __ph.clearPolice(); }", [x + fx * 200, y + fy * 200])
                sx, sy = x + fx * (hd + 90), y + fy * (hd + 90)  # in the street in front of it
                along = [math.cos(a), math.sin(a)]
                shots.append(shoot(page, [sx - along[0] * 260, 16, sy - along[1] * 260], [sx + along[0] * 300 - fx * 60, 30, sy + along[1] * 300 - fy * 60], 62))
                shots.append(shoot(page, [x + fx * 520 + along[0] * 300, 420, y + fy * 520 + along[1] * 300], [x, 0, y], 52))
            sheet(shots, area + ' streets: from a car, and from the air', D + area + '_street.png', 4)
            print(area, 'street sheet saved')
    else:
        ids = ev("(a) => { const B = __ph.BLD; const out = []; for (const x of a) { if (B[x]) out.push(x); else for (const id of Object.keys(B)) if (B[id].area === x) out.push(id); } return out; }", args)
        R = ev("() => { const L = __ph.world.lambert, r = __ph.world.runways.filter(r => r.run).sort((p, q) => Math.hypot(p.x - L.x, p.y - L.y) - Math.hypot(q.x - L.x, q.y - L.y)).filter(r => r.y > L.y)[0] || __ph.world.runways[0]; return [r.x, r.y, r.w]; }")
        x0, y0 = R[0] - R[2] / 2 + 500, R[1]
        ev("([x, y]) => { const P = __ph.player; if (P.car) __ph.toggleVehicle(); P.x = x; P.y = y + 300; __ph.clearPolice(); }", [x0 + 300, y0])
        for id in ids:
            info = ev("([id, x, y]) => __ph.bldShowroom([id], x, y, 0)[0]", [id, x0, y0])
            cx, cy, w, d, h, top = info['x'], info['y'], info['w'], info['d'], info['h'], info['top']
            role = ev("(id) => __ph.BLD[id].role + ' / ' + __ph.BLD[id].area + ' / verts ' + (__ph.BLD[id].gl ? __ph.BLD[id].gl.verts : '?')", id)
            r = max(w, d, top) * 1.35 + 60
            shots = []
            for da in [0.65, -0.65, math.pi - 0.65, math.pi + 0.65]:
                ang = math.pi / 2 + da  # the front faces +y on the map
                shots.append(shoot(page, [cx + math.cos(ang) * r, top * 0.6 + r * 0.25, cy + math.sin(ang) * r], [cx, top * 0.42, cy]))
            shots.append(shoot(page, [cx - w * 0.35, 14, cy + d / 2 + 70], [cx + w * 0.1, top * 0.45, cy], 64))
            shots.append(shoot(page, [cx + r * 0.35, top + r * 0.9, cy + r * 0.5], [cx, top * 0.3, cy], 50))
            sheet(shots, '%s (%s)  footprint %d x %d  roof %d  top %d' % (id, role, w, d, h, top), D + id + '.png')
            print(id, 'saved')
        areas = sorted(set(ev("(ids) => ids.map(id => __ph.BLD[id].area)", ids)))
        for area in areas:
            row = [i for i in ids if ev("(id) => __ph.BLD[id].area", i) == area]
            info = ev("([ids, x, y]) => __ph.bldShowroom(ids, x, y, 0)", [row, x0, y0])
            if not info:
                continue
            # (in groups of four, each group framed on its own, so every design is big enough to see)
            shots = []
            for g in range(0, len(info), 4):
                G = info[g:g + 4]
                a, z = G[0]['x'] - G[0]['w'] / 2, G[-1]['x'] + G[-1]['w'] / 2
                L, mx, tmax = z - a, (a + z) / 2, max(i['top'] for i in G)
                shots.append(shoot(page, [mx - L * 0.1, tmax * 0.55 + 30, y0 + L * 0.75 + 80], [mx, tmax * 0.35, y0], 52))
            sheet(shots, area + ' line-up: ' + ', '.join(row), D + area + '_lineup.png', 2)
            print(area, 'line-up saved')
        ev("() => __ph.bldShowroom(null)")
    if os.path.exists(TMP):
        os.remove(TMP)
    b.close()
