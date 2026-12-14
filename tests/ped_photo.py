"""Photograph people's animation clips and reactions close up, on the real graphics card.

    python tests/ped_photo.py              every clip, a contact sheet each, and a line-up of all of them
    python tests/ped_photo.py walk flee    only these clips
    python tests/ped_photo.py --perf       only the frame rate downtown in the chase camera, with the usual crowd
                                           and with 150 people about (people drawn, frame times)

Each clip gets tests/out/peds/<clip>.png: the same person from the front three-quarter, the side, the back and
up close at three moments of the clip. tests/out/peds/_all.png has every clip in a row of people side by side.
The people stand on an airport runway with nothing in the way, and the HUD is hidden.
"""
import math
import os
import sys

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

from common import OUT, launch, goto

D = OUT + 'peds' + os.sep
os.makedirs(D, exist_ok=True)
args = [a for a in sys.argv[1:] if not a.startswith('--')]
PERF = '--perf' in sys.argv
VW, VH = 960, 600
# [clip, upper-body clip, speed, prop, k, getting-up fraction]
CLIPS = [
    ['idle', None, 0, 0, 0, 0], ['move', None, 30, 0, 0, 0], ['move', None, 110, 0, 0, 0], ['flee', None, 120, 0, 0, 0],
    ['handsup', None, 0, 0, 0, 0], ['cower', None, 0, 0, 0, 0], ['beg', None, 0, 0, 0, 0],
    ['stand', 'aim', 0, 1, 0, 0], ['stand', 'aim1', 0, 1, 0, 0], ['move', 'aim', 40, 1, 0, 0], ['punch', None, 0, 0, 0, 0], ['fight', None, 0, 0, 0, 0],
    ['down', None, 0, 0, 0, 0], ['down', None, 0, 0, 1, 0], ['down', None, 0, 0, 0, 0.4], ['down', None, 0, 0, 0, 0.75],
    ['call', None, 0, 2, 0, 0], ['text', None, 0, 2, 0, 0], ['move', 'text', 28, 2, 0, 0], ['film', None, 0, 2, 0, 0],
    ['wave', None, 0, 0, 0, 0], ['clap', None, 0, 0, 0, 0], ['cheer', None, 0, 0, 0, 0], ['talk', None, 0, 0, 1, 0],
    ['point', None, 0, 0, 0, 0], ['shakefist', None, 0, 0, 0, 0], ['dive', None, 0, 0, 0, 0], ['jump', None, 0, 0, 0, 0],
    ['stand', 'cuff', 0, 0, 0, 0], ['idle', 'easy', 0, 0, 0, 0], ['stand', 'rifle', 0, 1, 0, 0],
]


def name_of(c):
    n = c[0] + ('-' + c[1] if c[1] else '')
    if c[0] == 'move':
        n += '-run' if c[2] > 60 else '-walk'
    if c[0] == 'down':
        n += '-face' if c[4] else '-back'
        if c[5]:
            n += '-up%d' % round(c[5] * 100)
    return n


with sync_playwright() as p:
    b = launch(p, ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'])
    page = b.new_page(viewport={'width': VW, 'height': VH})
    errs = []
    page.on('pageerror', lambda e: errs.append(str(e)))
    goto(page)
    page.click('#play')
    page.wait_for_timeout(800)
    page.add_style_tag(content='#game, .hudbtn { visibility: hidden !important; }')
    if PERF:
        # downtown by the Arch, on foot, chase camera; real frames (requestAnimationFrame) over 4 s
        page.evaluate("() => { __ph.teleport(4); __ph.game.clock = 13; __ph.CYCLE.run = false; }")
        page.wait_for_timeout(3000)
        FT = """() => new Promise(res => { const t = []; let last = performance.now(), n = 0;
          const f = now => { t.push(now - last); last = now; if (++n < 240) requestAnimationFrame(f); else { t.sort((a, b) => a - b);
            res({ avg: t.reduce((a, b) => a + b, 0) / t.length, p90: t[Math.floor(t.length * 0.9)], peds: __ph.game.peds.length, lvl: __ph.GQ.level }); } };
          requestAnimationFrame(f); })"""
        for target in [52, 150]:
            page.evaluate("(n) => { __ph.game.pedTarget = n; for (let k = 0; k < 400 && __ph.game.peds.length < n; k++) __ph.spawnPedNear(); }", target)
            page.wait_for_timeout(2500)
            print('crowd %d:' % target, page.evaluate(FT))
            page.screenshot(path=D + '_crowd%d.png' % target)
        # a hold-up in the street, from the chase camera: the nearest walker, a pistol pointed at them
        page.evaluate("""() => { const P = __ph.player, g = __ph.game; P.weapon = 1; __ph.save.guns |= 2;
          const z = __ph.world.places.plaza, p = new __ph.Ped(Math.floor(z.x / 32), Math.floor(z.y / 32));
          p.x = z.x + 50; p.y = z.y; p.state = 'walk'; g.peds.push(p); P.x = z.x - 20; P.y = z.y; P.dir = 0; __ph.cam3.yaw = 0; __ph.pedMind(p).force = 'surrender'; __ph.lock.t = p; __ph.lock.manual = true; __ph.lock.lookT = 1; }""")
        page.wait_for_timeout(2500)
        page.screenshot(path=D + '_holdup.png')
        print('errors', errs, page.evaluate("() => window.__phErr || null"))
        b.close()
        sys.exit(0)
    x0, y0 = page.evaluate("""() => { const r = __ph.world.runways.filter(r => r.run).sort((p, q) => q.w - p.w)[0], a = r.a || 0;
      return [r.x - Math.cos(a) * r.w * 0.32, r.y - Math.sin(a) * r.w * 0.32]; }""")
    page.evaluate("""([x, y]) => { const P = __ph.player; if (P.car) __ph.toggleVehicle(); P.x = x; P.y = y + 900;
      __ph.clearPolice(); __ph.game.heat = 0; __ph.game.clock = 12; __ph.CYCLE.run = false; __ph.game.pedTarget = 0; }""", [x0, y0])

    def place(clips, gap=34):
        """Clears people and stands one per clip in a row along x."""
        return page.evaluate("""([clips, x, y, gap]) => { const g = __ph.game; g.peds.length = 0; g.pedTarget = 0;
          const S = ['#e04e3c', '#2f6fb3', '#f2c230', '#3c9a5f', '#9b59b6', '#e67e22'];
          return clips.map((c, i) => { const p = new __ph.Ped(Math.floor(x / 32), Math.floor(y / 32)); p.x = x + i * gap; p.y = y; p.state = 'idle'; p.t = 1e9;
            p.dir = Math.PI / 2; p.vx = p.vy = 0; p.shirt = S[i % S.length]; p.pants = '#2b4a6b'; p.skin = '#c68b62'; p.hair = '#3b2516';
            p.animForce = c[0]; p.animUp = c[1]; p.animSpd = c[2]; p.animProp = c[3]; p.animK = c[4]; p.animUpK = c[5];
            p.av = undefined; p.an = undefined; g.peds.push(p); return p.x; }); }""", [clips, x0, y0, gap])

    def tick(n=3):
        page.evaluate("(n) => __ph.tick(n)", n)

    def shoot(eye, tgt, fov=34, settle=4):
        page.evaluate("([e, t, f]) => { __ph.cam3.fixed = { eye: e, tgt: t, fov: f, fog: 9000 }; }", [eye, tgt, fov])
        for _ in range(settle):
            tick(2)
            page.wait_for_timeout(30)
        path = D + '_shot%d.png' % os.getpid()
        page.screenshot(path=path)
        return Image.open(path).convert('RGB')

    clips = [c for c in CLIPS if not args or c[0] in args or name_of(c) in args]
    for c in clips:
        place([c])
        tick(40)  # let the blend in finish
        shots = []
        # (people face +y here: the front is toward +y)
        for ang, h in [(math.pi / 2 - 0.6, 0.35), (0.0, 0.15), (-math.pi / 2, 0.3)]:
            d = 52
            shots.append(shoot([x0 + math.cos(ang) * d, 10 + d * h, y0 + math.sin(ang) * d], [x0, 9, y0]))
        for k in range(3):
            tick(9)
            shots.append(shoot([x0 + 22, 14, y0 + 34], [x0, 10, y0], 40, 1))
        sheet = Image.new('RGB', (VW * 3 // 2, VH + 24), (16, 16, 20))
        for i, im in enumerate(shots):
            sheet.paste(im.resize((VW // 2, VH // 2)), ((i % 3) * VW // 2, 24 + (i // 3) * VH // 2))
        ImageDraw.Draw(sheet).text((8, 5), name_of(c), fill=(230, 230, 230))
        sheet.save(D + name_of(c) + '.png')
        print('saved', name_of(c))
    if not args:
        xs = place(CLIPS, 30)
        tick(40)
        mid = (xs[0] + xs[-1]) / 2
        n = len(CLIPS)
        row = []
        for half in range(2):
            a, bb = xs[0] + half * (n // 2) * 30, xs[0] + (half * (n // 2) + n // 2 + (n % 2) * half - 1) * 30
            cx = (a + bb) / 2
            row.append(shoot([cx, 34, y0 + 270], [cx, 9, y0], 62))
        sheet = Image.new('RGB', (VW, VH * 2), (16, 16, 20))
        for i, im in enumerate(row):
            sheet.paste(im, (0, i * VH))
        sheet.save(D + '_all.png')
        print('saved _all', [name_of(c) for c in CLIPS])
    page.evaluate("() => { __ph.cam3.fixed = null; }")
    print('errors', errs, page.evaluate("() => window.__phErr || null"))  # (the whole stack, if there was one)
    b.close()
