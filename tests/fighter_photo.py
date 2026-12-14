"""Photograph the F/A-18C Hornet model (src/08t_fighter.js) for review, on the real graphics card.

    python tests/fighter_photo.py               every sheet
    python tests/fighter_photo.py ext close     only these sheets (ext, up, close, gear, stores, cockpit)

The jet stands in a showroom on the middle of the longest runway (STL_F18.show borrows an airliner and swaps its mesh for
the fighter's, drawn in its real greys). Sheets go to tests/out/fighter/: ext.png (eight views round it, wheels
down), up.png (the same with the wheels up, in the air), close.png (nose and canopy, LEX and intakes, wing roots,
tails, nozzles), gear.png (the landing gear), stores.png (the weapons on their pylons and on their own) and
cockpit.png (the view from FIGHTER_EYE, ahead, to the sides and down at the panel). The HUD is hidden. Positions in
the script are in metres on the real aircraft: s back from the nose, y up from the ground, z to the right.
"""
import math
import os
import sys

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

from common import OUT, launch, goto

D = OUT + 'fighter' + os.sep
os.makedirs(D, exist_ok=True)
args = [a for a in sys.argv[1:] if not a.startswith('--')]
# (dbg "s,y,z,ts,ty,tz,fov;...": photograph just these views, eye and target in metres, for checking one spot;
# add up or cockpit to the views to show the wheels up or the cockpit mesh)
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
    goto(page)
    page.click('#play')
    page.wait_for_timeout(800)
    page.add_style_tag(content='#game, .hudbtn, .fjhud, #dbgtab { visibility: hidden !important; }')
    ev = page.evaluate
    K, XC = ev("() => [__ph.STL_F18.K, __ph.STL_F18.XC]")
    # (the middle of the longest runway: flat, open and paved)
    R = ev("() => { const r = __ph.world.runways.filter(r => r.run).sort((p, q) => q.w - p.w)[0]; return [r.x, r.y]; }")
    X0, Y0 = R[0], R[1]
    ev("([x, y]) => { const P = __ph.player; if (P.car) __ph.toggleVehicle(); P.x = x; P.y = y + 400; __ph.clearPolice(); }", [X0, Y0])
    state = {'z': 0}

    def M(s, y, z):
        """a point on the aircraft (metres: back from the nose, up from the ground, to the right) in the world"""
        return [X0 + (XC - s) * K, (y * K) + state['z'], Y0 + z * K]

    def show(**o):
        o.update({'x': X0, 'y': Y0, 'z': state['z']})
        return ev("(o) => __ph.STL_F18.show(o)", o)

    def shoot(eye, tgt, fov=40, fog=9000):
        ev("([e, t, f, g]) => { __ph.cam3.fixed = { eye: e, tgt: t, fov: f, fog: g }; }", [eye, tgt, fov, fog])
        for _ in range(5):
            ev("() => __ph.tick(4)")
            page.wait_for_timeout(50)
        page.wait_for_timeout(200)
        page.screenshot(path=TMP)
        return Image.open(TMP).convert('RGB')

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

    def ring(n=8, r=24, h=6, fov=40):
        shots = []
        for k in range(n):
            a = k / n * math.tau + 0.4
            shots.append(shoot(M(8.5 - math.cos(a) * r, 2 + h, math.sin(a) * r), M(8.5, 2.3, 0), fov))
        return shots

    if DBG:
        mode = 'up' if 'up' in sys.argv else 'cockpit' if 'cockpit' in sys.argv else 'down'
        show(gear=mode == 'down', cockpit=mode == 'cockpit', stores='stores' in sys.argv, flame='flame' in sys.argv)
        sh = []
        for v in DBG.split(';'):
            q = [float(t) for t in v.split(',')]
            sh.append(shoot(M(q[0], q[1], q[2]), M(q[3], q[4], q[5]), q[6] if len(q) > 6 else 40))
        sheet(sh, 'Views: ' + DBG, 'dbg', min(3, len(sh)))
    if want('ext'):
        info = show(gear=True)
        sh = ring()
        sh.append(shoot(M(8.5, 40, 0.01), M(8.5, 0, 0), 40))  # from straight above
        sheet(sh, 'F/A-18C, wheels down: %d vertices, %d triangles' % (info['verts'], info['tris']), 'ext')
    if want('up'):
        state['z'] = 120
        info = show(gear=False)
        ev("() => { __ph.game.state = 'photo'; }")  # (held still in the air: nothing updates, it is only drawn)
        sh = ring(8, 24, -4)
        sh.append(shoot(M(8.5, -7, 0.01), M(8.5, 2, 0), 60))  # from straight below
        sheet(sh, 'F/A-18C, wheels up: %d vertices, %d triangles' % (info['verts'], info['tris']), 'up')
        ev("() => { __ph.game.state = 'play'; }")
        state['z'] = 0
    if want('close'):
        show(gear=True)
        sh = [
            shoot(M(-3.0, 3.4, 3.2), M(3.0, 2.6, 0), 34),       # the nose from ahead and to the right
            shoot(M(3.5, 4.6, 4.2), M(5.2, 2.9, 0), 40),        # the canopy and windscreen
            shoot(M(4.0, 1.6, 3.6), M(6.6, 1.9, 0.9), 42),      # the intake from in front, low
            shoot(M(5.0, 4.4, 4.5), M(8.2, 2.4, 1.2), 44),      # the LEX from above
            shoot(M(10.5, 4.5, 4.0), M(10.2, 2.3, 1.4), 46),    # the wing root from above, behind
            shoot(M(9.5, 0.6, 3.5), M(9.5, 1.9, 1.2), 50),      # the wing root and intake from below
            shoot(M(16.0, 5.0, 3.5), M(12.8, 3.3, 1.0), 44),    # the tails from behind
            shoot(M(21.0, 2.4, 1.6), M(16.5, 2.0, 0.4), 34),    # the nozzles from behind
            shoot(M(15.5, 3.6, 4.5), M(15.0, 2.1, 1.1), 44),    # the stabilator root and nozzle side
        ]
        sheet(sh, 'Close-ups: nose, canopy, intake, LEX, wing root (top and bottom), tails, nozzles, stabilator', 'close')
    if want('gear'):
        show(gear=True)
        sh = [
            shoot(M(1.5, 1.0, 3.0), M(4.9, 0.8, 0), 42),        # the nose gear
            shoot(M(4.9, 0.7, 3.2), M(4.9, 0.8, 0), 46),        # the nose gear from the side
            shoot(M(10.3, 0.8, 4.6), M(10.3, 0.9, 1.3), 46),    # the main gear from the side
            shoot(M(7.0, 0.6, 3.0), M(10.3, 0.9, 1.3), 46),     # the main gear from ahead
            shoot(M(13.5, 0.7, 3.4), M(10.3, 0.9, 1.3), 46),    # the main gear from behind
            shoot(M(8.0, 0.25, 0.01), M(8.0, 1.5, 0.02), 70),   # underneath
        ]
        sheet(sh, 'Landing gear', 'gear')
    if want('stores'):
        show(gear=True, stores=True)
        sh = [
            shoot(M(4.0, 1.2, 6.5), M(10.0, 1.6, 2.5), 44),
            shoot(M(15.0, 1.0, 7.0), M(10.0, 1.6, 2.5), 44),
            shoot(M(9.0, 3.0, 9.0), M(10.4, 2.0, 5.6), 34),     # the wingtip missile
            shoot(M(7.0, 0.5, 2.0), M(9.8, 1.3, 0), 50),        # the centreline bomb
        ]
        show(gear=True, stores='alone')
        sh.append(shoot(M(4.5, 3.2, 3.5), M(8.0, 1.0, 0), 40))
        sh.append(shoot(M(11.5, 3.2, -3.5), M(8.0, 1.0, 0), 40))
        sheet(sh, 'Stores on the stations, and on their own (bomb, rocket pod, rocket, AIM-9)', 'stores')
    if want('cockpit'):
        show(cockpit=True)
        ev("() => { __ph.cam3.near = 0.25; }")
        e = ev("() => __ph.FIGHTER_EYE")
        E = [X0 + e[0], e[1], Y0 + e[2]]

        def look(yaw, pitch, fov=70):
            d = [math.cos(pitch) * math.cos(yaw), math.sin(pitch), math.cos(pitch) * math.sin(yaw)]
            return shoot(E, [E[0] + d[0] * 100, E[1] + d[1] * 100, E[2] + d[2] * 100], fov)
        sh = [look(0, -0.07), look(0, -0.45), look(0.9, -0.25), look(-0.9, -0.25), look(1.9, -0.1), look(0, 0.4)]
        sheet(sh, 'The cockpit from the pilot\'s eye: ahead, down at the panel, right, left, over the right shoulder, up', 'cockpit')
    ev("() => { __ph.cam3.near = 3; __ph.STL_F18.show(null); }")
    if os.path.exists(TMP):
        os.remove(TMP)
    b.close()
