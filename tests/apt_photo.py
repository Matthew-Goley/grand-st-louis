"""Photograph your apartment tower and its rooms for review (08df_apartment.js).

    python tests/apt_photo.py            every view
    python tests/apt_photo.py --night    the night views only

tests/out/apt/tower.png: the tower from the street, from across Busch Stadium, from the Arch's side and from above,
by day and at night; tests/out/apt/rooms.png: the apartment from several spots in interior view (the living room,
the view out of the window, the kitchen, the bedroom) and the lobby, as the player sees them (HUD hidden).
"""
import os
import sys

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

from common import OUT, launch, goto

D = OUT + 'apt' + os.sep
os.makedirs(D, exist_ok=True)
NIGHT = '--night' in sys.argv
VW, VH = 960, 600


def frames(page, n=6):
    for _ in range(n):
        page.evaluate("() => __ph.tick(3)")
        page.wait_for_timeout(60)
    page.wait_for_timeout(250)


def grab(page):
    path = D + '_shot%d.png' % os.getpid()
    page.screenshot(path=path)
    return Image.open(path).convert('RGB')


def sheet(name, shots, cols=3):
    tw, th = VW // 2, VH // 2
    rows = (len(shots) + cols - 1) // cols
    out = Image.new('RGB', (tw * cols, th * rows + 24), (16, 14, 22))
    dr = ImageDraw.Draw(out)
    dr.text((8, 6), name, fill=(240, 230, 220))
    for k, (label, im) in enumerate(shots):
        x, y = (k % cols) * tw, 24 + (k // cols) * th
        out.paste(im.resize((tw, th)), (x, y))
        dr.text((x + 6, y + 4), label, fill=(255, 220, 120))
    return out


# views of the tower, in its own frame (x across its front, y up, z toward the street, east): eye and target
TOWER = [
    ['from the street', -60, 20, 260, 0, 160, 0, 60],
    ['from the Arch side', 900, 260, 1500, 0, 300, 0, 45],
    ['over Busch Stadium', -1100, 420, -400, 0, 300, 0, 45],
    ['the entrance', 70, 14, 140, 0, 20, 70, 58],
    ['your floor up close', 140, 430, 190, 0, 420, 60, 50],
    ['from above', 500, 1100, 700, 0, 300, 0, 50],
]
# spots in the rooms: [label, room, x, z, facing (radians in the tower's frame), pitch]
ROOMS = [
    ['living room', 'apt', -24, 60, 0.6, -0.08], ['out of the window', 'apt', -10, 64, 1.57, -0.5], ['kitchen', 'apt', -60, 44, -2.2, -0.1],
    ['bedroom', 'apt', 50, 50, -1.0, -0.1], ['lobby', 'lobby', 0, 60, -1.57, 0], ['lobby doors', 'lobby', 40, 30, 2.2, 0],
]

with sync_playwright() as p:
    b = launch(p, ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'])
    page = b.new_page(viewport={'width': VW, 'height': VH})
    goto(page)
    page.click('#play')
    page.wait_for_timeout(800)
    page.evaluate("() => { __ph.CYCLE.run = false; }")
    shots = []
    for hour in ([] if NIGHT else [12.5]) + [21.5]:
        page.evaluate("(h) => { __ph.game.clock = h; __ph.INT.leave(); const s = __ph.world.places.spawn, P = __ph.player; P.x = s.x + 600; P.y = s.y; P.z = 0; }", hour)
        page.add_style_tag(content='#game, .hudbtn, #dbgtab { visibility: hidden !important; }')
        for v in TOWER:
            page.evaluate("""(v) => { const b = __ph.APT.b, O = __ph.OWN, e = O.toMap(b, v[1], v[3]), t = O.toMap(b, v[4], v[6]);
              __ph.cam3.fixed = { eye: [e[0], v[2], e[1]], tgt: [t[0], v[5], t[1]], fov: v[7], fog: 7000 }; }""", v)
            frames(page)
            shots.append((v[0] + (', night' if hour > 20 else ''), grab(page)))
    sheet('One Cardinal Way, outside', shots).save(D + 'tower.png')
    print('tower saved', len(shots))
    page.evaluate("() => { __ph.cam3.fixed = null; }")
    shots = []
    for hour in ([] if NIGHT else [17.6]) + [21.5]:
        page.evaluate("(h) => { __ph.game.clock = h; }", hour)
        for v in ROOMS:
            page.evaluate("""(v) => { const I = __ph.INT, A = __ph.APT; I.enter(v[1], [v[2], v[3], v[4]]); I.pitch = v[5]; __ph.lock.t = null; }""", v)
            frames(page, 8)
            shots.append((v[0] + (', night' if hour > 20 else ''), grab(page)))
    sheet('Your apartment and the lobby, in interior view', shots).save(D + 'rooms.png')
    print('rooms saved', len(shots))
    print('errors:', page.evaluate("() => window.__phErr || null"))
    b.close()
