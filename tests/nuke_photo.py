"""Photograph the nuke (08zn_nuke.js) going off, over time, into contact sheets in tests/out/nuke/:

    ground_day.png     from the ground 4 km off, by day: the flash, the fireball, the dome, the cap rising, the end
    ground_dusk.png    the same at sunset, low golden light from the side
    ground_night.png   the same at night, the glow lighting it from within
    ground_close.png   standing 1.7 km from it with the HUD on: the flash, the shockwave reaching you, the dust
    chase.png          from the F/A-18's chase camera, swung round to look at it, the shockwave catching the jet
    cockpit.png        from the F/A-18's cockpit 5 km off, the cloud off the left of the nose, with the HUD

    python tests/nuke_photo.py [sheet ...]     (all of them by default; also: perf)

The game only moves when the script steps it (the page's own frames are stopped), so every shot is at its exact
time. The canvas is drawn at full size and the nuke at a graphics card's quality (NUKE.forceQ), since the test
browser has no graphics card; 'perf' then measures frame times at the game's own quality without one, with the
cloud filling the screen and without it.
"""
import os
import sys
import time

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

from common import OUT, launch, goto

D = OUT + 'nuke' + os.sep
os.makedirs(D, exist_ok=True)
WANT = sys.argv[1:] or ['ground_day', 'ground_dusk', 'ground_night', 'ground_close', 'chase', 'cockpit', 'perf']
VW, VH = 960, 600
TMP = D + '_shot%d.png' % os.getpid()
W = 36864
GX, GY = 0.763 * W, 0.6 * W   # ground zero: a stretch of south city
HQ = "{ s: 0.5, steps: 120, st: 15, ring: 8, detail: 1 }"


def sheet(shots, name, cols=5):
    rows = (len(shots) + cols - 1) // cols
    sh = Image.new('RGB', (VW // 2 * cols, VH // 2 * rows), (14, 14, 18))
    for i, im in enumerate(shots):
        sh.paste(im, ((i % cols) * VW // 2, (i // cols) * VH // 2))
    sh.save(D + name + '.png')
    print('saved', D + name + '.png')


with sync_playwright() as p:
    b = launch(p, ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'])
    page = b.new_page(viewport={'width': VW, 'height': VH})
    errs = []
    page.on('pageerror', lambda e: errs.append(str(e)))
    goto(page)
    page.click('#play')
    page.wait_for_timeout(800)
    ev = page.evaluate
    ev("() => { window.requestAnimationFrame = () => 0; __ph.CYCLE.run = false; }")
    page.wait_for_timeout(500)
    ev("""() => { const g = document.getElementById('gl').getContext('webgl2'), px = new Uint8Array(4);
      window.__sync = () => g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px);
      window.__frame = n => { __sync(); const t0 = performance.now(); __ph.tick(n, 100); __sync(); return (performance.now() - t0) / n; }; }""")
    hud = page.add_style_tag(content='#game, .hudbtn, #dbgtab, #navbtn { visibility: hidden !important; }')

    def show_hud(on):
        ev("(on) => { for (const s of document.querySelectorAll('style')) if (s.textContent.includes('#game, .hudbtn')) s.disabled = on; }", on)

    def shot(label):
        page.screenshot(path=TMP)
        im = Image.open(TMP).convert('RGB').resize((VW // 2, VH // 2))
        ImageDraw.Draw(im).text((8, 6), label, fill=(255, 255, 255))
        return im

    def start(hour, quality=True):
        """a fresh blast at ground zero, the police kept away, the clock held at the hour"""
        ev("""([h, x, y, q]) => { __ph.game.clock = h; __ph.NUKE.list.length = 0; __ph.game.fade = null; __ph.FXP.length = 0;
          __ph.SETTINGS.gfx = 3; __ph.applySettings(); __ph.NUKE.forceQ = q ? """ + HQ + """ : null;
          __ph.NUKE.boom(x, y, 0); __ph.clearPolice(); }""", [hour, GX, GY, quality])

    def step_to(T, t):
        """steps the game from time t to T in tenths of a second, keeping the police away. Meanwhile the camera looks
        straight up at empty sky (a cheap picture), then goes back to whatever it was for the shot."""
        n = max(0, int((T - t) / 0.1 + 1e-6))
        rest = (T - t) - n * 0.1  # (the last part of a tenth, stepped exactly)
        ev("() => { window.__keepCam = __ph.cam3.fixed; const E = __ph.cam3.eye; __ph.cam3.fixed = { eye: [E[0], 30000, E[2]], tgt: [E[0] + 1, 40000, E[2]], fov: 30, fog: 2000 }; }")
        while n > 0:
            k = min(n, 25)
            ev("(k) => { __ph.clearPolice(); __ph.player.hp = 100; __ph.game.fade = null; __ph.tick(k, 100); }", k)
            n -= k
        if rest > 0.0005:
            ev("(ms) => __ph.tick(1, ms)", rest * 1000)
        ev("() => { __ph.cam3.fixed = window.__keepCam; }")
        return T

    def place_foot(x, y):
        ev("([x, y]) => { const P = __ph.player; if (P.plane) { P.plane.pilot = false; P.plane = null; } if (P.car) __ph.toggleVehicle(); P.x = x; P.y = y; P.z = 0; P.down = 0; P.hp = 100; __ph.clearPolice(); }", [x, y])

    # ---- from the ground, 4 km off ----
    for name, hour, times in [('ground_day', 14, [0.03, 0.35, 1.0, 1.8, 3, 5, 9, 16, 30, 55]),
                              ('ground_dusk', 17.6, [0.4, 1.5, 3, 6, 12, 22, 40, 70]),
                              ('ground_night', 22.5, [0.4, 1.5, 3, 6, 12, 22, 40, 70])]:
        if name not in WANT:
            continue
        show_hud(False)
        place_foot(GX + 6500, GY + 6500)
        ev("([e, t]) => { __ph.cam3.fixed = { eye: e, tgt: t, fov: 58, fog: 9000 }; }", [[GX - 3800, 380, GY + 1500], [GX, 1700, GY]])
        ev("(h) => { __ph.game.clock = h; __ph.tick(3, 100); }", hour)
        start(hour)
        shots, t = [], 0
        for T in times:
            t = step_to(T, t)
            ev("() => __ph.tick(1, 1)")
            shots.append(shot('%s  %.2f s' % (name.split('_')[1], T)))
        sheet(shots, name, 5 if len(times) > 8 else 4)
        ev("() => { __ph.cam3.fixed = null; }")

    # ---- standing 1.7 km from it, with the HUD: the flash, the front reaching you, the dust ----
    if 'ground_close' in WANT:
        show_hud(True)
        # (the spot 1.7 km out with the most open view toward ground zero: the lowest buildings in the way)
        sp = ev("""([gx, gy]) => { let best = null;
          for (let a = 0; a < 360; a += 10) {
            const r = a * Math.PI / 180, x = gx - Math.cos(r) * 1700, y = gy - Math.sin(r) * 1700;
            let top = 0;
            for (let s = 0; s < 700; s += 16) { const tx = Math.floor((x + Math.cos(r) * s) / 32), ty = Math.floor((y + Math.sin(r) * s) / 32); top = Math.max(top, __ph.world.hgt[ty * 1152 + tx] || 0); }
            if (!best || top < best.top) best = { x, y, top };
          }
          return best; }""", [GX, GY])
        print('close-up spot', sp)
        place_foot(sp['x'], sp['y'])
        ev("([e, t]) => { __ph.cam3.fixed = { eye: e, tgt: t, fov: 66, fog: 4000 }; }", [[sp['x'], 30, sp['y']], [GX, 900, GY]])
        ev("() => { __ph.game.clock = 15; __ph.tick(3, 100); }")
        start(15)
        shots, t = [], 0
        for T in [0.02, 0.15, 0.6, 1.0, 1.3, 1.6, 2.2, 4, 9, 20]:
            n = max(1, round((T - t) / 0.05))
            # (in twentieths of a second here, so the front's arrival is caught; you are not kept from being hit)
            ev("(n) => { __ph.clearPolice(); __ph.tick(n, 50); }", n)
            t = T
            info = ev("() => ({ me: __ph.NUKE.list[0] && __ph.NUKE.list[0].hitMe, down: __ph.player.down > 0, fade: __ph.game.fade && __ph.game.fade.title })")
            shots.append(shot('close  %.2f s%s%s' % (T, '  front passed' if info['me'] else '', '  ' + info['fade'] if info['fade'] else '')))
        sheet(shots, 'ground_close')
        ev("() => { __ph.cam3.fixed = null; __ph.game.fade = null; }")
        show_hud(False)

    # ---- the jet: chase camera swung round to the cloud, and the cockpit flying at it ----
    def board():
        # (the jet goes back to its stand first: you cannot climb into one in mid-air)
        return ev("""() => { const f = __ph.fighter(), P = __ph.player; if (P.plane === f) return true; if (P.car) __ph.toggleVehicle(); f.reset();
          __ph.game.fade = null; P.down = 0; P.chute = 0; P.vz = 0; P.x = f.x + 30; P.y = f.y + 40; P.z = f.z; __ph.toggleVehicle(); return P.plane === f; }""")

    for name, times in [('chase', [0.05, 0.6, 2, 4, 6.5, 8, 14, 30]), ('cockpit', [0.05, 0.5, 2, 5, 10, 20, 35, 60])]:
        if name not in WANT:
            continue
        show_hud(True)
        place_foot(GX - 9000, GY + 3000)
        board()
        ev("(v) => { __ph.FJ.view = v; __ph.game.clock = 15.5; }", name)
        start(15.5)
        shots, t = [], 0
        for T in times:
            t = step_to(T, t)
            board()
            ev("(v) => { __ph.FJ.view = v; }", name)
            if name == 'chase':
                # (flying past 6 km off at 2 km up, the camera swung round to look back past the jet at it; the shockwave
                # catches the jet about 6.5 s in)
                ev("""([x, y]) => { const f = __ph.fighter(); if (f.dead) f.reset(); if (__ph.player.plane !== f) return;
                  if (!f.shk) __ph.fjPlace(f, x - 3400, y + 4800, 2000, -0.12, 0, 820); __ph.cam3.orbit = -1.15; __ph.tick(3, 33); }""", [GX, GY])
            else:
                ev("""([x, y]) => { const f = __ph.fighter(); if (f.dead) f.reset(); if (__ph.player.plane !== f) return;
                  __ph.fjPlace(f, x - 5200, y + 1500, 1700, -0.02, -0.06, 760); __ph.tick(3, 33); }""", [GX, GY])
            info = ev("() => ({ hit: !!__ph.fighter().shk, hp: Math.round(__ph.fighter().hp) })")
            shots.append(shot('%s  %.2f s%s  airframe %d' % (name, T, '  SHOCKWAVE' if info['hit'] else '', info['hp'])))
        sheet(shots, name, 4)
        show_hud(False)

    # ---- frame times at the game's own quality without a graphics card ----
    # (each case on a fresh scene: no wrecks or fires left from the one before; the median of seven frames, with
    # the cloud drawn and, the same moment, with its drawing switched off, which leaves the fires and wrecks)
    if 'perf' in WANT:
        show_hud(False)
        ev("() => { __ph.SETTINGS.gfx = 0; __ph.applySettings(); __ph.NUKE.forceQ = null; }")
        place_foot(GX - 2600, GY + 900)
        med = lambda js: sorted(ev(js) for _ in range(7))[3]
        out = []
        for label, eye, tgt in [('cloud filling the screen', [GX - 2600, 260, GY + 900], [GX, 1500, GY]), ('far off', [GX - 6500, 600, GY + 2500], [GX, 1500, GY])]:
            ev("""([e, t]) => { __ph.NUKE.list.length = 0; __ph.FXP.length = 0; __ph.parts.length = 0;
              for (let k = __ph.game.cars.length - 1; k >= 0; k--) if (__ph.game.cars[k].dead) __ph.game.cars.splice(k, 1);
              __ph.cam3.fixed = { eye: e, tgt: t, fov: 62, fog: 4000 }; __ph.game.clock = 14; __ph.tick(4, 100); }""", [eye, tgt])
            base = med("() => __frame(1)")
            ev("([x, y]) => { __ph.NUKE.boom(x, y, 0); __ph.clearPolice(); }", [GX, GY])
            row = []
            t = 0
            for T in [0.5, 2, 8, 25]:
                t = step_to(T, t)
                on = med("() => __frame(1)")
                ev("() => { __ph.NUKE.off = true; }")
                off = med("() => __frame(1)")
                ev("() => { __ph.NUKE.off = false; }")
                row.append((T, on, off))
            out.append((label, base, row))
        with open(D + 'perf.txt', 'w') as f:
            f.write('Frame times without a graphics card (SwiftShader), the game at its own quality (level 0), 960 x 600\n')
            for label, base, row in out:
                line = '%s: %.0f ms a frame before it goes off; then %s' % (label, base, '; '.join('at %g s %.0f ms (%.0f without drawing the cloud)' % (T, on, off) for T, on, off in row))
                print(line)
                f.write(line + '\n')

    print('errors', errs[:5], ev("() => window.__phErr"))
    if os.path.exists(TMP):
        os.remove(TMP)
    b.close()
