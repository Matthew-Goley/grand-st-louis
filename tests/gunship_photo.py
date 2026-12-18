"""Photograph the AC-130J Ghostrider model (src/08ta_ac130.js) for review, on the real graphics card.

    python tests/gunship_photo.py               every sheet
    python tests/gunship_photo.py ext close     only these sheets (ext, up, close, stores)
    python tests/gunship_photo.py dbg "s,y,z,ts,ty,tz,fov;..."   just these views (metres), for checking one spot

The gunship is moved onto the middle of Lambert's longest runway, nose east, its propellers stopped. Sheets go to
tests/out/gunship/: ext.png (eight views round it, wheels down), up.png (wheels up), close.png (the flight deck,
the 30 mm and the forward sensor, the 105 mm, the sponson and its sensor, an engine and its propeller, the wing's
GBU-39s, the ramp door's Griffin tubes, the tail) and stores.png (a GBU-39, a Griffin and a 105 mm shell on their own,
drawn as a gunship's mesh). The HUD is hidden. Positions are in metres on the real aircraft: s back from the nose, y up
from the ground, z to the right.
"""
import os
import sys

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

from common import OUT, launch, goto

D = OUT + 'gunship' + os.sep
os.makedirs(D, exist_ok=True)
args = [a for a in sys.argv[1:] if not a.startswith('--')]
DBG = args[1] if len(args) > 1 and args[0] == 'dbg' else None
if DBG:
    args = ['dbg']
VW, VH = 960, 600
TMP = D + '_shot%d.png' % os.getpid()


def want(name):
    return not args or name in args


with sync_playwright() as p:
    b = launch(p, ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'])
    page = b.new_page(viewport={'width': VW, 'height': VH})
    errs = []
    page.on('pageerror', lambda e: errs.append(str(e)))
    goto(page)
    page.click('#play')
    page.wait_for_timeout(800)
    page.add_style_tag(content='#game, .hudbtn, .fjhud, #dbgtab { visibility: hidden !important; }')
    ev = page.evaluate
    ev("() => { __ph.CYCLE.run = false; __ph.game.clock = 13.5; }")
    ev("() => { if (__ph.world.rings) __ph.world.rings.length = 0; }")
    K, XC = ev("() => [__ph.STL_AC130.K, __ph.STL_AC130.XC]")
    # (its own spot at the end of Lambert's north runway, 600 along it: open paving all round)
    R = ev("() => { const s = __ph.world.places.gunship; return [s.x + Math.cos(s.a) * 600, s.y + Math.sin(s.a) * 600]; }")
    X0, Y0 = R[0], R[1]
    ev("([x, y]) => { const P = __ph.player; if (P.car) __ph.toggleVehicle(); P.x = x; P.y = y + 700; __ph.clearPolice(); }", [X0, Y0])
    GZ = ev("([x, y]) => __ph.groundAt(x, y, 30)", [X0, Y0])

    def park(gear):
        ev("""([x, y, g]) => { const p = __ph.gunship(); Object.assign(p, { x, y, a: 0, pitch: 0, roll: 0, v: 0, vz: 0, air: false, dead: false,
          gear: g, thr: 0, spool: 0, prop: 0.3 }); }""", [X0, Y0, gear])

    def M(s, y, z):
        """a point on the aircraft (metres: back from the nose, up from the ground, to the right) in the world"""
        return [X0 + (XC - s) * K, y * K + GZ, Y0 + z * K]

    def shoot(eye, tgt, fov=40, fog=9000):
        ev("([e, t, f, g]) => { __ph.cam3.fixed = { eye: e, tgt: t, fov: f, fog: g }; }", [eye, tgt, fov, fog])
        for _ in range(5):
            ev("() => { __ph.tick(4); const p = __ph.gunship(); p.prop = 0.3; }")
            page.wait_for_timeout(50)
        page.wait_for_timeout(200)
        page.screenshot(path=TMP)
        return Image.open(TMP).convert('RGB')

    def view(e, t, fov=40):
        return shoot(M(*e), M(*t), fov)

    def sheet(shots, title, name, cols=3):
        rows = (len(shots) + cols - 1) // cols
        out = Image.new('RGB', (VW // 2 * cols, VH // 2 * rows + 24), (16, 16, 20))
        for i, im in enumerate(shots):
            out.paste(im.resize((VW // 2, VH // 2), Image.LANCZOS), ((i % cols) * VW // 2, 24 + (i // cols) * VH // 2))
        ImageDraw.Draw(out).text((8, 6), title, fill=(240, 240, 240))
        out.save(D + name + '.png')
        for i, im in enumerate(shots):
            im.save(D + name + '_%d.png' % i)
        print(name, 'saved')

    MID = (14.5, 3.5, 0)
    if DBG:
        park(0 if 'up' in sys.argv else 1)
        shots = []
        for v in DBG.split(';'):
            n = [float(x) for x in v.split(',')]
            shots.append(view(n[0:3], n[3:6], n[6] if len(n) > 6 else 40))
        sheet(shots, 'debug views', 'dbg')
    if want('ext'):
        park(1)
        shots = [view((-14, 6, -44), MID), view((-12, 5, 44), MID), view((14.5, 3, -60), MID, 36), view((14.5, 3, 60), MID, 36),
                 view((-30, 9, -30), MID), view((-26, 4, 0), MID, 36), view((14.5, 70, 2), MID, 42), view((44, 4, -22), MID),
                 view((-6, 0.6, -14), (10, 3, 0), 55)]
        sheet(shots, 'AC-130J: round it, wheels down', 'ext')
    if want('up'):
        park(0)
        shots = [view((-14, 3, -44), MID), view((-24, 1.2, -6), MID, 40), view((40, 3, 18), MID, 40)]
        sheet(shots, 'AC-130J: wheels up', 'up')
    if want('close'):
        park(1)
        shots = [view((-3, 5.5, -6), (3, 4.2, 0), 50),        # the flight deck and windscreen
                 view((3, 1.6, -7), (6, 1.8, -2), 45),          # the forward sensor, the crew door and the 30 mm
                 view((15, 2.4, -8), (19.4, 2.2, -2.5), 45),    # the 105 mm
                 view((7, 1.2, -7), (11, 1.5, -2.5), 45),       # the sponson's sensor and the gear
                 view((3, 4.5, -11), (9, 4.2, -5), 45),          # an inner engine and its propeller
                 view((6, 2.2, -12), (11.6, 4.0, -7.65), 40),    # the GBU-39s on the wing's carriage
                 view((32, 0.8, -4), (26, 3.4, 0), 50),          # the ramp door's Griffin tubes
                 view((34, 9, -12), (26, 7, 0), 45),              # the tail
                 view((14, 9, -10), (13, 5.5, -16), 50)]          # the wing's top and the nacelles
        sheet(shots, 'AC-130J: close up', 'close')
    if want('stores'):
        park(1)
        # (the stores alone: their meshes drawn in place of the gunship's for a moment)
        ev("() => { const M = __ph.MESH; __ph._gs = { a: M.gunship, b: M.gunshipUp }; M.gunship = __ph.STL_AC130.storeAt('sdb', 0.5); }")
        a = view((12.4, 1.2, -2.4), (14, 0.35, 0), 30)
        ev("() => { __ph.MESH.gunship = __ph.STL_AC130.storeAt('griffin', 0.2); }")
        g = view((12.8, 0.6, -1.8), (14, 0.2, 0), 30)
        ev("() => { __ph.MESH.gunship = __ph.STL_AC130.storeAt('shell', 0.1); }")
        s = view((13.4, 0.35, -0.8), (14, 0.1, 0), 30)
        ev("() => { __ph.MESH.gunship = __ph._gs.a; __ph.MESH.gunshipUp = __ph._gs.b; }")
        sheet([a, g, s], 'AC-130J stores: GBU-39, Griffin, 105 mm shell', 'stores')
    print('verts', ev("() => __ph.MESH.gunship.verts"), 'errors', errs[:5], ev("() => window.__phErr || null"))
    try:
        os.remove(TMP)
    except OSError:
        pass
    b.close()
