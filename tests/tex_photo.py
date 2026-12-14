"""Photograph the building materials (08a_surf.js) on the real graphics card: each spot with Building textures off
and at a level, side by side, so the difference shows.

    python tests/tex_photo.py                      every spot, textures off and Ultra, at 11:00
    python tests/tex_photo.py south house          only spots whose name contains one of these
    python tests/tex_photo.py --level 3 --hour 17.9
    python tests/tex_photo.py --only               only the textured shot, bigger (one sheet per spot)

Saves tests/out/tex/<spot>.png (off | on) and tests/out/tex/_all.png (every spot). The HUD is hidden.
"""
import math
import os
import sys

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

from common import OUT, launch, goto

D = OUT + 'tex' + os.sep
os.makedirs(D, exist_ok=True)


def opt(name, default):
    if name in sys.argv:
        return float(sys.argv[sys.argv.index(name) + 1])
    return default


LEVEL = int(opt('--level', 4))
HOUR = opt('--hour', 11.0)
ONLY = '--only' in sys.argv
skip = set()
for k in ('--level', '--hour'):
    if k in sys.argv:
        skip.add(sys.argv.index(k) + 1)
filt = [a for i, a in enumerate(sys.argv[1:], 1) if not a.startswith('--') and i not in skip]
VW, VH = 1280, 800
TMP = D + '_shot%d.png' % os.getpid()

# spots: (name, how to find the building, distance from its front, eye height, look up to, fov)
# find: an area of the designed buildings ('area:southcity', k picks which of them) or a landmark type ('lm:wainwright')
SPOTS = [
    ('south_close', 'area:southcity', 0.31, 70, 9, 18, 55),
    ('south_street', 'area:southcity', 0.55, 150, 14, 24, 62),
    ('hill_street', 'area:hill', 0.4, 140, 14, 22, 62),
    ('north_street', 'area:northcity', 0.5, 150, 14, 22, 62),
    ('house_close', 'area:southcounty', 0.4, 110, 10, 16, 58),
    ('house_inner', 'area:innerring', 0.6, 150, 12, 18, 60),
    ('house_west', 'area:westcounty', 0.3, 200, 14, 20, 58),
    ('midtown', 'area:midtown', 0.45, 160, 14, 40, 62),
    ('downtown', 'area:downtown', 0.3, 110, 14, 70, 70),
    ('clayton', 'area:clayton', 0.3, 120, 14, 70, 70),
    ('industrial', 'area:industrial', 0.35, 110, 14, 26, 62),
    ('strip', 'area:strip', 0.35, 110, 12, 22, 62),
    ('lm_wainwright', 'lm:wainwright', 0, 160, 14, 120, 66),
    ('lm_oldcourthouse', 'lm:oldcourthouse', 0, 140, 14, 90, 66),
    ('lm_unionstation', 'lm:unionstation', 0, 170, 14, 90, 66),
    ('lm_metsquare', 'lm:metsquare', 0, 380, 14, 420, 66),
    ('roofs_air', 'area:southcity', 0.65, 0, 0, 0, 50),
]


def shoot(page, eye, tgt, fov):
    page.evaluate("([e, t, f]) => { __ph.cam3.fixed = { eye: e, tgt: t, fov: f, fog: 9000 }; }", [eye, tgt, fov])
    for _ in range(6):
        page.evaluate("() => __ph.tick(3)")
        page.wait_for_timeout(60)
    page.wait_for_timeout(250)
    page.screenshot(path=TMP)
    return Image.open(TMP).convert('RGB')


with sync_playwright() as p:
    b = launch(p, ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'])
    page = b.new_page(viewport={'width': VW, 'height': VH})
    goto(page)
    page.click('#play')
    page.wait_for_timeout(800)
    page.add_style_tag(content='#game, .hudbtn { visibility: hidden !important; }')
    ev = page.evaluate
    ev("(h) => { __ph.CYCLE.run = false; __ph.game.clock = h; __ph.SETTINGS.bld = 3; __ph.GQ.level = 3; }", HOUR)
    page.on("console", lambda m: print("console:", m.text[:300]) if m.type == "error" else None)
    print("graphics:", ev("() => ({ soft: __ph.GQ.soft, level: __ph.GQ.level })"))
    rows = []
    for name, find, k, dist, eh, th, fov in SPOTS:
        if filt and not any(f in name for f in filt):
            continue
        kind, key = find.split(':')
        if kind == 'area':
            bl = ev("""([a, k]) => { const L = __ph.world.buildings.filter(b => b.area === a && b.proto && __ph.BLD[b.proto].role === 'main');
                if (!L.length) return null; const b = L[Math.floor(k * (L.length - 1))]; return [b.x, b.y, b.a, b.hw, b.hd, b.H]; }""", [key, k])
        else:
            bl = ev("""(t) => { const b = __ph.world.buildings.find(b => b.lm === t); if (!b) return null; const f = b.front || [0, 1];
                return [b.x, b.y, Math.atan2(-f[0], f[1]), b.hw, b.hd, __ph.lmTop(b)]; }""", key)
        if not bl:
            print(name, 'not found')
            continue
        x, y, a, hw, hd, H = bl
        fx, fy = -math.sin(a), math.cos(a)  # toward its street
        ax, ay = math.cos(a), math.sin(a)   # along the street
        ev("([x, y]) => { const P = __ph.player; if (P.car) __ph.toggleVehicle(); P.x = x; P.y = y; __ph.clearPolice(); __ph.game.heat = 0; }", [x + fx * (hd + 300), y + fy * (hd + 300)])
        if name == 'roofs_air':
            eye = [x + fx * 380 + ax * 260, 330, y + fy * 380 + ay * 260]
            tgt = [x, 0, y]
        else:
            d = hd + dist
            eye = [x + fx * d - ax * d * 0.4, eh, y + fy * d - ay * d * 0.4]
            tgt = [x + ax * hw * 0.2, th, y + ay * hw * 0.2]
        shots = []
        for lv in ([LEVEL] if ONLY else [0, LEVEL]):
            ev("(l) => { __ph.SETTINGS.tex = l; }", lv)
            shots.append(shoot(page, eye, tgt, fov))
        w = VW if ONLY else VW // 2
        h = VH if ONLY else VH // 2
        row = Image.new('RGB', (w * len(shots), h + 22), (16, 16, 20))
        for i, im in enumerate(shots):
            row.paste(im.resize((w, h)), (i * w, 22))
        ImageDraw.Draw(row).text((8, 5), name + ('' if ONLY else '   off | level %d' % LEVEL) + '   %.1fh' % HOUR, fill=(240, 240, 240))
        row.save(D + name + '.png')
        rows.append(row)
        print(name, 'saved')
    if rows and not ONLY:
        out = Image.new('RGB', (rows[0].width, sum(r.height for r in rows)), (16, 16, 20))
        yy = 0
        for r in rows:
            out.paste(r, (0, yy))
            yy += r.height
        out.save(D + '_all.png')
    if os.path.exists(TMP):
        os.remove(TMP)
    b.close()
