"""Photograph cars for modelling review: the exotics by default, or the types given.

    python tests/exo_photo.py                 every exotic
    python tests/exo_photo.py svj chiron      only these
    python tests/exo_photo.py --paint '#9aa4b0' svj   in another paint (default: each car's own show colour)
    python tests/exo_photo.py --noon svj      flat midday light (default), --dusk for the game's sunset light
    python tests/exo_photo.py --side svj      only the long-lens side view (a little larger), for tests/ref_overlay.py
    python tests/exo_photo.py --rear chiron   only the back, close up: tests/out/exo/<type>_rear.png, from behind at
                                              both quarters, high and low, straight on, from the side and from above

Each type gets tests/out/exo/<type>.png: front and rear three-quarter views and, through a long lens (near
orthographic, for judging proportions and finding anything poking through), the side, front, rear and top. The
long-lens side view is also saved alone at full size, tests/out/exo/<type>_side.png, with <type>_side.json
giving where its wheel centres and ground line fall in it and how many pixels make a unit, so a reference photo
can be laid over it at the same scale (tests/ref_overlay.py). tests/out/exo/_line.png has them all side by side.
"""
import json
import math
import os
import sys

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

from common import OUT, launch, goto

D = OUT + 'exo' + os.sep
os.makedirs(D, exist_ok=True)
argv = sys.argv[1:]
PAINT = None
if '--paint' in argv:
    i = argv.index('--paint'); PAINT = argv[i + 1]; del argv[i:i + 2]
HOUR = 17.9 if '--dusk' in argv else 12.5
SIDE_ONLY = '--side' in argv
REAR_ONLY = '--rear' in argv
args = [a for a in argv if not a.startswith('--')]
VW, VH = 960, 600


def shoot(page, eye, tgt, fov=40):
    dist = math.dist(eye, tgt)
    page.evaluate("([e, t, f, n]) => { __ph.cam3.fixed = { eye: e, tgt: t, fov: f, fog: 20000, near: n }; }", [eye, tgt, fov, max(3, dist - 60)])
    for _ in range(4):
        page.evaluate("() => __ph.tick(2)")
    page.wait_for_timeout(120)
    path = D + '_shot%d.png' % os.getpid()
    page.screenshot(path=path)
    return Image.open(path).convert('RGB')


with sync_playwright() as p:
    b = launch(p, ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'])
    page = b.new_page(viewport={'width': VW, 'height': VH})
    goto(page)
    page.click('#play')
    page.wait_for_timeout(800)
    page.add_style_tag(content='#game, .hudbtn, #dbgtab { visibility: hidden !important; }')
    # (lined up along the airport's longest runway, so the long lens looks down open tarmac front and back)
    x0, y0, HA = page.evaluate("""([h]) => { __ph.CYCLE.run = false; __ph.game.clock = h; __ph.INT.leave();
      const r = __ph.world.runways.filter(r => r.run).sort((p, q) => q.w - p.w)[0], a = r.a || 0;
      return [r.x - Math.cos(a) * r.w * 0.05, r.y - Math.sin(a) * r.w * 0.05, a]; }""", [HOUR])
    CA, SA = math.cos(HA), math.sin(HA)

    def W(fx, h, sz):
        """A point in the car's own frame (fx forward, sz to its right, h up) as the camera's [x, height, y]."""
        return [x0 + fx * CA - sz * SA, h, y0 + fx * SA + sz * CA]
    types = args or page.evaluate("() => Object.keys(__ph.CAR_TYPES).filter(t => __ph.CAR_TYPES[t].exotic)")
    # (the player out of the way, on the ground: Sandbox starts up in the apartment, and a fall from there knocks you out)
    page.evaluate("""([x, y]) => { const P = __ph.player; if (P.car) __ph.toggleVehicle(); P.x = x; P.y = y + 1500; P.z = 0; P.vz = 0;
      __ph.clearPolice(); __ph.game.heat = 0; __ph.game.fade = null; window.__photo = []; }""", [x0, y0])

    def place(specs):
        return page.evaluate("""([specs, paint]) => { const g = __ph.game;
          g.cars = g.cars.filter(c => !window.__photo.includes(c) && Math.hypot(c.x - specs[0][1], c.y - specs[0][2]) > 900);
          g.peds = g.peds.filter(q => Math.hypot(q.x - specs[0][1], q.y - specs[0][2]) > 600);
          window.__photo = specs.map(([t, x, y, a, st]) => { const c = new __ph.Car(t, x, y, a, paint || (__ph.TYPE_COLORS[t] || ['#b8322c'])[0]);
            c.parked = true; c.sleep = true; c.steer = st || 0; c.story = true; c.touched = true; g.cars.push(c); return c; });
          return specs.map(([t]) => { const m = __ph.MESH.cars[t], D = __ph.CAR_DEF[t] || {}; return { verts: m.verts || 0, len: __ph.CAR_TYPES[t].len, wid: __ph.CAR_TYPES[t].wid,
            roof: __ph.C3[t][1], ax: D.ax || null, wr: D.wr || __ph.C3[t][3], wrR: D.wrR || D.wr || __ph.C3[t][3], name: __ph.CAR_TYPES[t].name }; }); }""", [specs, PAINT])

    line = []
    for t in types:
        info = place([[t, x0, y0, HA, 0.3]])[0]
        L, H = info['len'], info['roof']
        mid = H * 0.45
        if REAR_ONLY:
            # (each view looks at the tail; fx back along the car from its middle, sz to its right, h up)
            xt = -L / 2
            views = [('rear quarter, left', W(xt - 34, 17, -40), W(xt + 6, 5, 0), 34), ('straight from behind', W(xt - 62, 8, 0), W(xt, 5, 0), 24),
                     ('rear quarter, right, high', W(xt - 28, 27, 34), W(xt + 6, 4.5, 0), 34), ('low, from behind', W(xt - 34, 2.5, 13), W(xt + 2, 4, 0), 32),
                     ('the tail from the side', W(xt + 9, 6, 46), W(xt + 9, 5, 0), 30), ('the tail from above', W(xt + 9, 58, 0.1), W(xt + 9, 0, 0), 32)]
            sheet = Image.new('RGB', (VW * 9 // 4, VH * 3 // 2 + 24), (16, 16, 20))
            for i, (name, e, tg, fov) in enumerate(views):
                im = shoot(page, e, tg, fov).resize((VW * 3 // 4, VH * 3 // 4))
                ImageDraw.Draw(im).text((8, 6), name, fill=(240, 240, 240))
                sheet.paste(im, ((i % 3) * VW * 3 // 4, 24 + (i // 3) * VH * 3 // 4))
            ImageDraw.Draw(sheet).text((8, 6), '%s (%s): the back, %d vertices' % (info['name'], t, info['verts']), fill=(240, 240, 240))
            sheet.save(D + t + '_rear.png')
            print(t, 'rear views')
            continue
        if SIDE_ONLY:
            far, fov = 450.0, 6.0
            side = shoot(page, W(0, mid, far), W(0, mid, 0), fov)
            ppu = VH / (2 * far * math.tan(math.radians(fov) / 2))
            ax = info['ax'] or [L * 0.3, -L * 0.3]
            meta = {'ppu': ppu, 'cx': VW / 2, 'cy': VH / 2, 'mid': mid, 'ground': VH / 2 + mid * ppu, 'ax': ax, 'wr': info['wr'], 'wrR': info['wrR'],
                    'front': [VW / 2 + ax[0] * ppu, VH / 2 + (mid - info['wr']) * ppu], 'rear': [VW / 2 + ax[1] * ppu, VH / 2 + (mid - info['wrR']) * ppu], 'len': L}
            side.save(D + t + '_side.png'); json.dump(meta, open(D + t + '_side.json', 'w'))
            # (and the glasshouse close up from the side and from the front three-quarter, for the pillars and windows)
            cab = shoot(page, W(0, H * 0.75, far), W(0, H * 0.75, 0), 3.4)
            q = shoot(page, W(L * 0.55, H * 1.1, L * 0.62), W(0, H * 0.72, 0), 26)
            pair = Image.new('RGB', (VW, VH), (0, 0, 0))
            pair.paste(cab.crop((0, VH // 4, VW, VH * 3 // 4)), (0, 0)); pair.paste(q.crop((0, VH // 4, VW, VH * 3 // 4)), (0, VH // 2))
            pair.save(D + t + '_cab.png')
            line.append(side.crop((int(VW / 2 - L / 2 * ppu) - 10, int(VH / 2 - (H - mid) * ppu) - 10, int(VW / 2 + L / 2 * ppu) + 10, int(meta['ground']) + 6)))
            print(t, 'side view')
            continue
        d = L * 0.95 + 18
        C0 = W(0, mid * 0.8, 0)
        shots = [shoot(page, W(math.cos(0.6) * d, mid + d * 0.32, math.sin(0.6) * d), C0),
                 shoot(page, W(math.cos(math.pi + 0.6) * d, mid + d * 0.34, math.sin(math.pi + 0.6) * d), C0)]
        # (and close three-quarter views at full size, front and rear, a little lower, for the details)
        dc = L * 0.78 + 8
        shoot(page, W(math.cos(0.7) * dc, mid + dc * 0.22, math.sin(0.7) * dc), W(0, mid * 0.7, 0), 34).save(D + t + '_fq.png')
        shoot(page, W(math.cos(math.pi + 0.72) * dc, mid + dc * 0.24, math.sin(math.pi + 0.72) * dc), W(0, mid * 0.7, 0), 34).save(D + t + '_rq.png')
        # the long lens: far off with a narrow view, so the picture is nearly flat
        far, fov = 450.0, 7.2
        side = shoot(page, W(0, mid, far), W(0, mid, 0), fov)
        ppu = VH / (2 * far * math.tan(math.radians(fov) / 2))
        # (where the wheel centres and the ground fall in the side view: the nose is to the right)
        ax = info['ax'] or [L * 0.3, -L * 0.3]
        meta = {'ppu': ppu, 'cx': VW / 2, 'cy': VH / 2, 'mid': mid, 'ground': VH / 2 + mid * ppu, 'ax': ax, 'wr': info['wr'], 'wrR': info['wrR'],
                'front': [VW / 2 + ax[0] * ppu, VH / 2 + (mid - info['wr']) * ppu], 'rear': [VW / 2 + ax[1] * ppu, VH / 2 + (mid - info['wrR']) * ppu], 'len': L}
        side.save(D + t + '_side.png'); json.dump(meta, open(D + t + '_side.json', 'w'))
        shots.append(side)
        shots.append(shoot(page, W(far, mid, 0), W(0, mid, 0), fov * 0.62))
        shots.append(shoot(page, W(-far, mid, 0), W(0, mid, 0), fov * 0.62))
        shots.append(shoot(page, W(-0.05, far, 0), W(0, 0, 0), fov))
        sheet = Image.new('RGB', (VW * 3 // 2, VH + 24), (16, 16, 20))
        for i, im in enumerate(shots):
            sheet.paste(im.resize((VW // 2, VH // 2)), ((i % 3) * VW // 2, 24 + (i // 3) * VH // 2))
        ImageDraw.Draw(sheet).text((8, 6), '%s (%s)  %d long, %d wide, roof %.1f, %d vertices' % (info['name'], t, L, info['wid'], H, info['verts']), fill=(240, 240, 240))
        sheet.save(D + t + '.png')
        line.append(side.crop((int(VW / 2 - L / 2 * ppu) - 10, int(VH / 2 - (H - mid) * ppu) - 10, int(VW / 2 + L / 2 * ppu) + 10, int(meta['ground']) + 6)))
        print(t, info['verts'], 'vertices')
    if len(line) > 1:
        wmax = max(im.width for im in line); hsum = sum(im.height for im in line)
        sheet = Image.new('RGB', (wmax, hsum), (16, 16, 20)); yy = 0
        for im in line:
            sheet.paste(im, (0, yy)); yy += im.height
        sheet.save(D + '_line.png')
    if os.path.exists(D + '_shot%d.png' % os.getpid()):
        os.remove(D + '_shot%d.png' % os.getpid())
    err = page.evaluate("() => String(window.__phErr || '')")
    if err:
        print('JS ERROR', err)
    b.close()
