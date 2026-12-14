"""Photograph the M1A2 Abrams (the cheat tank, src/08v_tank.js) for review, on the real graphics card.

    python tests/tank_photo.py                every sheet
    python tests/tank_photo.py ext close      only these sheets (ext, close, gear, poses, drive, fire)
    python tests/tank_photo.py dbg "x,y,z,tx,ty,tz,fov;..."   just these views (metres from the tank's middle)

The tank stands on the middle of Lambert's longest runway (flat, open and paved), at noon. Sheets go to
tests/out/tank/: ext.png (eight views round it and one from above), close.png (the turret front and mantlet, the
roof and its sights, the weapon station, the bustle rack, the gun's evacuator and muzzle, the glacis, the back),
gear.png (the running gear: road wheels, idler, sprocket, rollers and track, from low down and below the
skirts), poses.png (the turret turned and the gun up and down, in recoil), drive.png (driving away, turning on the
spot, braking, in the chase camera) and fire.png (the gun firing: the blast, the dust ring and the shell's burst).
Positions in the script are in metres on the real tank: x forward from the middle of the hull, y up from the
ground, z to the right. The HUD is hidden.
"""
import math
import os
import sys

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

from common import OUT, launch, goto

D = OUT + 'tank' + os.sep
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
    K = ev("() => __ph.STL_M1.K")
    # (the middle of the longest runway, a little to one side of its centre line)
    R = ev("() => { const r = __ph.world.runways.filter(r => r.run).sort((p, q) => q.w - p.w)[0]; return [r.x, r.y, r.a]; }")
    A = R[2]
    X0, Y0 = R[0] + math.cos(A) * 300, R[1] + math.sin(A) * 300
    ev("""([x, y, a]) => { const P = __ph.player; if (P.car) __ph.toggleVehicle(); P.x = x; P.y = y + 500; __ph.clearPolice();
      __ph.CYCLE.run = false; __ph.game.clock = 12.5; __ph.game.heat = 0;
      for (const c of __ph.game.cars.slice()) if (Math.hypot(c.x - x, c.y - y) < 900) __ph.game.cars.splice(__ph.game.cars.indexOf(c), 1);
      for (const q of __ph.game.peds.slice()) if (Math.hypot(q.x - x, q.y - y) < 900) __ph.game.peds.splice(__ph.game.peds.indexOf(q), 1);
      const t = new __ph.Car('tank', x, y, a); t.z = __ph.groundAt(x, y, 0); t.turret = 0; t.elev = 0; t.recoil = 0;
      t.turret = a; __ph.game.cars.push(t); window.__tank = t; }""", [X0, Y0, A])
    GZ = ev("() => window.__tank.z")
    print('tank mesh:', ev("() => __ph.STL_M1.count()"))

    def M(x, y, z):
        """a point on the tank (metres: forward, up, right) in the world (the tank faces along the runway)"""
        ca, sa = math.cos(A), math.sin(A)
        return [X0 + (x * ca - z * sa) * K, y * K + GZ, Y0 + (x * sa + z * ca) * K]

    def pose(turret=0.0, elev=0.0, recoil=0.0):
        ev("([t, e, r]) => { const c = window.__tank; c.a = %r; c.x = %r; c.y = %r; c.vx = c.vy = c.w = c.u = 0; c.turret = c.a + t; c.trel = t; c.tv = 0; c.elev = e; c.recoil = r; c._pp = c._pr = c._pv = c._rv = 0; }" % (A, X0, Y0),
           [turret, elev, recoil])

    def shoot(eye, tgt, fov=40, fog=9000):
        ev("([e, t, f, g]) => { __ph.cam3.fixed = { eye: e, tgt: t, fov: f, fog: g }; }", [eye, tgt, fov, fog])
        for _ in range(4):
            ev("() => __ph.tick(3)")
            page.wait_for_timeout(40)
        page.wait_for_timeout(150)
        page.screenshot(path=TMP)
        return Image.open(TMP).convert('RGB')

    def live(n=1):
        """a screenshot in the game's own camera, after n frames"""
        ev("(n) => __ph.tick(n)", n)
        page.wait_for_timeout(120)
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

    def ring(n=8, r=14, h=4, fov=40):
        shots = []
        for k in range(n):
            a = k / n * math.tau + 0.35
            shots.append(shoot(M(math.cos(a) * r, 1.4 + h, math.sin(a) * r), M(0.6, 1.3, 0), fov))
        return shots

    if DBG:
        pose()
        sh = []
        for v in DBG.split(';'):
            q = [float(t) for t in v.split(',')]
            sh.append(shoot(M(q[0], q[1], q[2]), M(q[3], q[4], q[5]), q[6] if len(q) > 6 else 40))
        sheet(sh, 'Views: ' + DBG, 'dbg', min(3, len(sh)))
    if want('ext'):
        pose()
        sh = ring()
        sh.append(shoot(M(0.5, 22, 0.01), M(0.5, 0, 0), 40))
        info = ev("() => __ph.STL_M1.count()")
        sheet(sh, 'M1A2 Abrams: %d vertices, %d triangles' % (info['verts'], info['tris']), 'ext')
    if want('close'):
        pose()
        sh = [
            shoot(M(5.2, 2.6, 2.4), M(1.9, 2.0, 0.2), 36),      # the turret front, cheeks and mantlet
            shoot(M(2.2, 4.6, 2.8), M(-0.3, 2.5, 0.2), 44),     # the roof: sights, hatches and the weapon station
            shoot(M(0.6, 3.6, 2.6), M(0.1, 2.9, 0.9), 34),      # the weapon station (CROWS) close
            shoot(M(-6.6, 3.4, 2.6), M(-3.4, 2.1, 0), 40),      # the bustle rack from behind
            shoot(M(4.2, 2.6, 1.6), M(3.4, 2.05, 0), 34),       # the bore evacuator and sleeve
            shoot(M(7.6, 2.5, 1.0), M(5.7, 2.05, 0), 30),       # the muzzle and its sensor
            shoot(M(6.4, 2.4, -1.8), M(3.0, 1.4, 0), 40),       # the glacis, driver's hatch and headlights
            shoot(M(-7.0, 1.6, -2.2), M(-3.9, 1.1, 0), 40),     # the back: grille, tail lights, numbers
            shoot(M(2.0, 2.6, 3.4), M(1.2, 2.05, 1.6), 34),     # the smoke launchers and the cheek's side
        ]
        sheet(sh, 'Close-ups: turret front, roof, weapon station, bustle rack, evacuator, muzzle, glacis, back, smoke launchers', 'close')
    if want('gear'):
        pose()
        ev("() => { const c = window.__tank; c._ta = { L: 0, R: 0, bl: 0, br: 0 }; }")
        sh = [
            shoot(M(0.0, 0.5, 6.5), M(0.0, 0.6, 1.4), 44),      # the side, low: the wheels under the skirts
            shoot(M(-4.8, 0.5, 3.6), M(-3.3, 0.6, 1.5), 40),    # the sprocket
            shoot(M(4.6, 0.6, 3.6), M(3.2, 0.6, 1.5), 40),      # the idler at the front
            shoot(M(1.2, 0.25, 4.0), M(1.0, 0.45, 1.4), 46),    # under the skirt: road wheels and track
            shoot(M(-5.6, 1.6, 1.4), M(-3.4, 0.7, 1.4), 40),    # the track from behind, over the sprocket
            shoot(M(5.8, 0.35, 0.0), M(2.0, 0.6, 0.0), 50),     # from in front, low: both tracks and the belly
        ]
        # (the same side view after the tracks have run half a shoe: the pattern and the wheels move)
        ev("() => { const c = window.__tank; c.u = 46; __ph.STL_M1.anim(c, 0.0176); c.u = 0; }")
        sh.append(shoot(M(1.2, 0.25, 4.0), M(1.0, 0.45, 1.4), 46))
        sheet(sh, 'Running gear: side, sprocket, idler, under the skirt, track over the sprocket, front low; the last after the tracks ran', 'gear')
    if want('poses'):
        sh = []
        for tr, el, rc in [(0.8, 0.0, 0), (1.57, 0.2, 0), (3.14, 0.0, 0), (-0.8, 0.349, 0), (0.0, -0.157, 0), (0.0, 0.0, 0.93)]:
            pose(tr, el, rc)
            sh.append(shoot(M(6.5, 6.0, 9.0), M(0.5, 1.6, 0), 42))
        sheet(sh, 'Turret 45 right, 90 right with the gun up a little, to the rear, 45 left gun up 20 degrees, gun down 9, in recoil', 'poses')
    if want('drive'):
        pose()
        ev("() => { __ph.cam3.fixed = null; const P = __ph.player, t = window.__tank; P.x = t.x - 0; P.y = t.y + t.wid / 2 + 8; __ph.toggleVehicle(); __ph.setCamMode && 0; }")
        ok = ev("() => __ph.player.car === window.__tank")
        print('in the tank:', ok)
        sh = []
        ev("() => { __ph.keys.KeyW = true; }")
        sh.append(live(40)); sh.append(live(80))
        sp = ev("() => Math.round(window.__tank.u)")
        ev("() => { __ph.keys.KeyW = false; __ph.keys.KeyS = true; }")
        sh.append(live(8))
        ev("() => { __ph.keys.KeyS = false; }")
        ev("() => __ph.tick(120)")
        ev("() => { __ph.keys.KeyD = true; }")
        sh.append(live(50))
        ev("() => { __ph.keys.KeyD = false; __ph.cam3.orbit = 1.2; }")
        sh.append(live(120))
        ev("() => { __ph.cam3.orbit = -2.4; }")
        sh.append(live(150))
        ev("() => { __ph.cam3.orbit = 0; }")
        sheet(sh, 'Driving (top speed after 2 s %s): pulling away, at speed, braking hard, turning on the spot, turret following the camera right then left-back' % sp, 'drive')
    if want('fire'):
        pose()
        ev("() => { __ph.cam3.fixed = null; const P = __ph.player, t = window.__tank; if (P.car !== t) { P.x = t.x; P.y = t.y + t.wid / 2 + 8; __ph.toggleVehicle(); } __ph.lock.t = null; __ph.cam3.orbit = 0; __ph.tick(60); }")
        sh = []
        ev("() => { __ph.player.fireT = 0; __ph.keys.KeyJ = true; __ph.tick(1); __ph.keys.KeyJ = false; }")
        sh.append(live(1)); sh.append(live(4)); sh.append(live(14)); sh.append(live(30))
        # (from the side, a fixed camera: the blast and the dust ring round the tank)
        pose()
        ev("() => { __ph.player.fireT = 0; __ph.keys.KeyJ = true; __ph.tick(1); __ph.keys.KeyJ = false; }")
        sh.append(shoot(M(4.0, 6.0, 24.0), M(6.0, 1.5, 0), 50))
        ev("() => __ph.tick(20)")
        sh.append(shoot(M(4.0, 8.0, 34.0), M(10.0, 1.5, 0), 55))
        sheet(sh, 'Firing: the blast, the gun in recoil, the shell in flight, its burst; from the side the blast and the dust ring', 'fire')
    ev("() => { __ph.cam3.fixed = null; }")
    if errs:
        print('PAGE ERRORS:', errs[:5])
    print('runtime error:', ev("() => window.__phErr ? String(window.__phErr) : null"))
    if os.path.exists(TMP):
        os.remove(TMP)
    b.close()
