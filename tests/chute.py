"""The parachute and the wasted moment: jump out of a plane high up, open the chute with Space, steer, land
safely; then jump without one and check the slow-motion black-and-white "KNOCKED OUT" moment; and an arrest's.
Photos go to tests/out/chute/. python tests/chute.py"""
import os, json
from playwright.sync_api import sync_playwright
from common import OUT, launch, goto
D = OUT + 'chute' + os.sep
os.makedirs(D, exist_ok=True)
fails = []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok: fails.append(what)
JUMP = """(z) => { const P = __ph.player, g = __ph.game; g.fade = null; __ph.clearPolice();
  const pl = g.planes.find(p => p.type === 'cessna');
  if (P.car) __ph.toggleVehicle(); P.x = pl.x + 20; P.y = pl.y; __ph.enterPlane(pl);
  pl.z = z; pl.air = true; pl.v = 200; pl.vz = 0; pl.gear = 0; __ph.tick(2);
  __ph.exitPlane(); return { z: P.z, plane: !!P.plane }; }"""
with sync_playwright() as p:
    b = launch(p, ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'])
    page = b.new_page(viewport={'width': 1100, 'height': 700})
    errs = []
    page.on('pageerror', lambda e: errs.append(str(e)))
    goto(page); page.click('#play'); page.wait_for_timeout(800)
    ev = page.evaluate
    ev("() => { __ph.CYCLE.run = false; __ph.game.clock = 15; }")
    # ---- out of the plane, chute open ----
    r = ev(JUMP, 1400)
    check(not r['plane'] and r['z'] > 1000, 'out of the plane in flight, falling (%s)' % r)
    ev("() => __ph.tick(30)")
    r = ev("() => ({ can: __ph.chuteCan(), vz: __ph.player.vz })")
    check(r['can'] and r['vz'] < -100, 'free fall: the chute can open (%s)' % r)
    ev("() => { __ph.keys.Space = true; __ph.tick(1); __ph.keys.Space = false; __ph.tick(90); }")
    r = ev("() => ({ chute: __ph.player.chute, vz: __ph.player.vz, z: __ph.player.z })")
    check(r['chute'] == 1 and -70 < r['vz'] < -35, 'Space opens it and the fall slows to a gentle sink (%s)' % r)
    d0 = ev("() => __ph.player.dir")
    ev("() => { __ph.keys.KeyD = true; __ph.tick(60); __ph.keys.KeyD = false; }")
    d1 = ev("() => __ph.player.dir")
    check(d1 - d0 > 0.6, 'D turns it (%.2f rad)' % (d1 - d0))
    # photos from behind and the side, as it glides
    for name, e in [('behind', [-150, 40, 0]), ('side', [0, 20, 140]), ('below', [-60, -90, 60])]:
        ev("""(e) => { const P = __ph.player, c = Math.cos(P.dir), s = Math.sin(P.dir);
          const x = P.x + c * e[0] - s * e[2], y = P.y + s * e[0] + c * e[2];
          __ph.cam3.fixed = { eye: [x, P.z + 40 + e[1], y], tgt: [P.x, P.z + 40, P.y], fov: 55, fog: 6000 }; __ph.tick(1); }""", e)
        page.wait_for_timeout(150); page.screenshot(path=D + 'glide_%s.png' % name)
    ev("() => { __ph.cam3.fixed = null; }")
    hp0 = ev("() => __ph.player.hp")
    ev("() => { for (let k = 0; k < 120 && __ph.player.chute; k++) __ph.tick(30); }")
    r = ev("() => { const P = __ph.player; return { chute: P.chute, z: P.z, hp: P.hp, fade: !!__ph.game.fade, down: P.down }; }")
    check(r['chute'] == 0 and r['hp'] == hp0 and not r['fade'], 'it lands softly, unhurt, and the chute closes (%s)' % r)
    page.screenshot(path=D + 'landed.png')
    # ---- out of the plane with no chute: the wasted moment ----
    ev(JUMP, 900)
    ev("() => { for (let k = 0; k < 200 && !__ph.game.fade; k++) __ph.tick(5); }")
    r = ev("() => { const f = __ph.game.fade; return f && { title: f.title, w: f.w }; }")
    check(r and r['title'] == 'Knocked out' and r['w'] == 2, 'falling without it knocks you out with the wasted moment (%s)' % r)
    # time runs slow: in 0.5 s of frames the game moves about 0.15 s
    t0 = ev("() => __ph.game.time"); ev("() => __ph.tick(30)"); t1 = ev("() => __ph.game.time")
    check(0.08 < t1 - t0 < 0.25, 'time slows down (%.3f s of game in 0.5 s)' % (t1 - t0))
    ev("() => __ph.tick(40)"); page.wait_for_timeout(120)
    flt = ev("() => document.getElementById('gl').style.filter")
    check('grayscale' in flt, 'the picture goes black and white (%s)' % flt)
    page.screenshot(path=D + 'wasted_knockedout.png')
    ev("() => __ph.tick(80)")
    r = ev("() => { const f = __ph.game.fade; return { w: f && f.w, t: f && f.t, filter: document.getElementById('gl').style.filter }; }")
    check(r['w'] == 0, 'after 2 seconds it goes on to the usual fade (%s)' % r)
    ev("() => { for (let k = 0; k < 400 && __ph.game.fade; k++) __ph.tick(1); }")
    flt = ev("() => { __ph.tick(2); return document.getElementById('gl').style.filter; }")
    check(flt == '', 'and the colour comes back (%r)' % flt)
    # ---- an arrest ----
    ev("() => { __ph.game.fade = null; __ph.doArrest(); __ph.tick(70); }")
    page.wait_for_timeout(120)
    r = ev("() => { const f = __ph.game.fade; return f && { title: f.title, w: f.w }; }")
    check(r and r['title'] == 'Arrested' and r['w'] == 2, 'an arrest gets the same moment (%s)' % r)
    page.screenshot(path=D + 'wasted_arrested.png')
    ev("() => { for (let k = 0; k < 400 && __ph.game.fade; k++) __ph.tick(1); }")
    # ---- crashing: the camera pulls back to show the explosion ----
    for kind in ['car', 'plane']:
        ev("() => { __ph.game.fade = null; __ph.cam3.fixed = null; __ph.teleport(5); __ph.tick(20); }")
        if kind == 'car':
            ev("""() => { const P = __ph.player, c = __ph.game.startCar; if (!P.car) { c.x = P.x + 30; c.y = P.y; c.z = 0; c.dead = false; c.health = c.maxHp; __ph.toggleVehicle(); } __ph.tick(10); __ph.explode(P.car); }""")
        else:
            ev("""() => { const P = __ph.player, pl = __ph.game.planes.find(p => p.type === 'cessna'); if (P.car) __ph.toggleVehicle();
              pl.dead = false; P.x = pl.x + 20; P.y = pl.y; __ph.enterPlane(pl); pl.z = 300; pl.air = true; __ph.tick(2); __ph.crashPlane(pl, false); }""")
        r = ev("() => { const f = __ph.game.fade; return f && { crash: !!f.crash, title: f.title }; }")
        check(r and r['crash'] and r['title'] == 'Knocked out', 'a %s crash knocks you out and remembers where (%s)' % (kind, r))
        ds = []
        # (read straight after stepping: the browser's own frames also count toward the two seconds meanwhile)
        for i, n in enumerate([3, 40]):
            ds.append(ev("""(n) => { __ph.tick(n); const f = __ph.game.fade, w = f && f.crash, E = __ph.cam3.eye; return w && f.w > 0 ? Math.round(Math.hypot(E[0] - w.x, E[2] - w.y, E[1] - w.z)) : -1; }""", n))
            page.screenshot(path=D + 'crash_%s_%d.png' % (kind, i))
        check(ds[-1] > 220 and ds[-1] > ds[0], 'the camera pulls back from the %s wreck (%s)' % (kind, ds))
        ev("() => { for (let k = 0; k < 400 && __ph.game.fade; k++) __ph.tick(1); }")
    check(not errs and not ev("() => window.__phErr || null"), 'no JS errors %s' % errs)
    print('FAILS:', len(fails))
    b.close()
