"""Checks for the cheat tank (the M1A2 Abrams: src/08v_tank.js, tankDrive and tankCar in 04_physics.js, tankAim,
tankFire and tankShell in 06b_combat.js, spawnTank in 10_main.js). Ends with FAILS: 0 when everything passes.

    python tests/tank.py

It spawns, it never lands inside anything, it drives and stops, it turns on the spot, its turret follows the aim
at no more than its real traverse rate and holds a locked target while the hull turns, its gun fires a shell that
hurts what it hits, and it shoves cars aside and drives over wrecks.
"""
import json
import math
import os

from playwright.sync_api import sync_playwright

import common
from common import launch, goto

if os.environ.get('TANK_URL'):
    common.URL = os.environ['TANK_URL']
errors, fails = [], []


def check(cond, msg):
    print(('PASS ' if cond else 'FAIL ') + msg)
    if not cond:
        fails.append(msg)


with sync_playwright() as p:
    browser = launch(p, args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 1024, 'height': 640})
    page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
    page.on('console', lambda m: errors.append(m.type + ': ' + m.text) if m.type == 'error' else None)
    goto(page)
    page.evaluate("() => localStorage.clear()")
    page.reload()
    page.wait_for_function('window.__phReady === true', timeout=180000)
    page.click('#play')
    page.wait_for_timeout(600)
    ev = page.evaluate

    # ---- the model ----
    r = ev("() => __ph.STL_M1.count()")
    check(12000 < r['verts'] < 40000, 'the Abrams model is detailed but not too heavy (%s)' % r)

    # ---- spawning: on a street, lined up with it, clear of everything, in several parts of the map ----
    names = ['Home', 'South City', 'Downtown', 'The Hill', 'North City', 'Clayton', 'Central West End']
    for name in names:
        r = ev("""(name) => { const P = __ph.player; if (P.car) { P.car.vx = P.car.vy = 0; __ph.toggleVehicle(); }
          for (const c of __ph.game.cars.slice()) if (c.type === 'tank') __ph.game.cars.splice(__ph.game.cars.indexOf(c), 1);
          __ph.teleport(__ph.TELEPORTS.findIndex(t => t[0] === name)); __ph.tick(2);
          const t = __ph.spawnTank(); if (!t) return null;
          const k = __ph.game.cars.indexOf(t); __ph.game.cars.splice(k, 1);
          const lamps = __ph.world.lamps.filter(l => Math.hypot(l.x - t.x, l.y - t.y) < 200);
          const fits = __ph.tankFits(t.x, t.y, t.a, t.z, lamps); __ph.game.cars.push(t);
          const e = __ph.nearestEdge(t.x, t.y, 30, null);
          return { d: Math.round(Math.hypot(t.x - P.x, t.y - P.y)), fits, road: !!e, solid: __ph.tileAt(t.x, t.y) === 6,
            lamp: Math.round(Math.min(999, ...lamps.map(l => Math.hypot(l.x - t.x, l.y - t.y)))) }; }""", name)
        check(r and r['fits'] and r['road'] and not r['solid'] and r['d'] < 200 and r['lamp'] > 16,
              'the tank spawns on a clear street near you at %s (%s)' % (name, r))

    # ---- driving (on Lambert's runway 12R: flat, open and miles long). __reset puts the tank back at its start ----
    setup = """() => { const P = __ph.player; if (P.car) { P.car.vx = P.car.vy = 0; __ph.toggleVehicle(); }
      const L = __ph.TELEPORTS.find(t => t[0] === 'Lambert runways')[1](), a = L.a, x = L.x + Math.cos(a) * 500, y = L.y + Math.sin(a) * 500;
      const t = new __ph.Car('tank', x, y, a); t.z = __ph.groundAt(x, y, 0); __ph.game.cars.push(t); window.__t = t;
      window.__reset = () => {
        for (const c of __ph.game.cars.slice()) if (c !== t && Math.hypot(c.x - x, c.y - y) < 2500) __ph.game.cars.splice(__ph.game.cars.indexOf(c), 1);
        for (const q of __ph.game.peds.slice()) if (Math.hypot(q.x - x, q.y - y) < 2500) __ph.game.peds.splice(__ph.game.peds.indexOf(q), 1);
        __ph.clearPolice(); __ph.game.heat = 0; __ph.lock.t = null; __ph.lock.manual = false; __ph.cam3.orbit = 0; __ph.cam3.yaw = a;
        for (const k of ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyJ']) __ph.keys[k] = false;
        Object.assign(t, { x, y, a, vx: 0, vy: 0, w: 0, u: 0, turret: a, trel: 0, tv: 0, elev: 0, recoil: 0, _pp: 0, _pr: 0, _pv: 0, _rv: 0 });
        __ph.tick(2); };
      P.x = t.x - Math.sin(a) * (t.wid / 2 + 8); P.y = t.y + Math.cos(a) * (t.wid / 2 + 8); P.z = t.z; __ph.toggleVehicle();
      window.__reset(); return P.car === t; }"""
    check(ev(setup), 'you can get into the tank')
    r = ev("""() => { __reset(); const t = window.__t, x0 = t.x, y0 = t.y; __ph.keys.KeyW = true; __ph.tick(120);
      const d2 = Math.hypot(t.x - x0, t.y - y0), u2 = t.u; __ph.tick(240); const u6 = t.u; __ph.keys.KeyW = false;
      return { d2: Math.round(d2), u2: Math.round(u2), u6: Math.round(u6) }; }""")
    check(r['d2'] > 120 and r['u2'] > 150, 'the tank pulls away briskly: 2 s of throttle covers %s units at %s units/s' % (r['d2'], r['u2']))
    check(240 < r['u6'] < 330, 'its top speed is about the old tank\'s (%s units/s)' % r['u6'])
    r = ev("""() => { const t = window.__t; __ph.keys.KeyS = true; let n = 0, pmin = 0; while (t.u > 2 && n < 600) { __ph.tick(1); n++; pmin = Math.min(pmin, t._pp || 0); }
      __ph.keys.KeyS = false; __ph.tick(240); return { s: +(n / 60).toFixed(2), u: Math.round(t.u), nod: +pmin.toFixed(3), rest: +(t._pp || 0).toFixed(3) }; }""")
    check(r['s'] < 1.6 and abs(r['u']) < 30, 'S brakes it to a stop quickly (%s)' % r)
    check(r['nod'] < -0.015 and abs(r['rest']) < 0.01, 'the hull nods forward when it brakes hard and settles again (%s)' % r)
    r = ev("""() => { __reset(); const t = window.__t, a0 = t.a, x0 = t.x, y0 = t.y;
      __ph.keys.KeyD = true; __ph.tick(120); __ph.keys.KeyD = false;
      const turned = Math.abs(Math.atan2(Math.sin(t.a - a0), Math.cos(t.a - a0)));
      return { turned: +turned.toFixed(2), moved: Math.round(Math.hypot(t.x - x0, t.y - y0)) }; }""")
    check(r['turned'] > 1.4 and r['moved'] < 12, 'it turns on the spot (%s)' % r)
    r = ev("""() => { __reset(); const t = window.__t, x0 = t.x, y0 = t.y; __ph.keys.KeyS = true; __ph.tick(150); __ph.keys.KeyS = false;
      const back = -((t.x - x0) * Math.cos(t.a) + (t.y - y0) * Math.sin(t.a)); return { back: Math.round(back) }; }""")
    check(r['back'] > 60, 'it reverses (%s)' % r)

    # ---- the turret and gun ----
    r = ev("""() => { __reset(); const t = window.__t, U = __ph.STL_M1.U; let vmax = 0, prev = t.turret;
      __ph.cam3.orbit = 2.2; const want = () => __ph.cam3.yaw + __ph.cam3.orbit;
      for (let k = 0; k < 330; k++) { __ph.tick(1); const d = Math.abs(Math.atan2(Math.sin(t.turret - prev), Math.cos(t.turret - prev))) / 0.0167; vmax = Math.max(vmax, d); prev = t.turret; }
      const err = Math.atan2(Math.sin(want() - t.turret), Math.cos(want() - t.turret));
      return { err: +err.toFixed(3), vmax: +vmax.toFixed(3), lim: +U.traverse.toFixed(3), lock: !!__ph.lock.t }; }""")
    check(abs(r['err']) < 0.05, 'the turret turns to where the camera looks (%s)' % r)
    check(r['vmax'] <= r['lim'] * 1.06, 'it turns no faster than the real traverse rate (%s)' % r)
    r = ev("""() => { __reset(); const t = window.__t, ca = Math.cos(t.a + 0.6), sa = Math.sin(t.a + 0.6);
      const c = new __ph.Car('sedan', t.x + ca * 260, t.y + sa * 260, 0); c.parked = true; __ph.game.cars.push(c); window.__tg = c;
      __ph.lock.t = c; __ph.lock.manual = true; __ph.tick(300); const brg = () => Math.atan2(c.y - t.y, c.x - t.x), e0 = Math.atan2(Math.sin(brg() - t.turret), Math.cos(brg() - t.turret));
      let e1 = 0; const a0 = t.a; __ph.keys.KeyA = true; for (let k = 0; k < 90; k++) { __ph.tick(1); e1 = Math.max(e1, Math.abs(Math.atan2(Math.sin(brg() - t.turret), Math.cos(brg() - t.turret)))); } __ph.keys.KeyA = false;
      const hull = Math.abs(Math.atan2(Math.sin(t.a - a0), Math.cos(t.a - a0))); __ph.tick(120);
      return { e0: +e0.toFixed(3), e1: +e1.toFixed(3), hull: +hull.toFixed(2), lock: __ph.lock.t === c }; }""")
    check(r['lock'] and r['hull'] > 0.8 and abs(r['e0']) < 0.03 and r['e1'] < 0.08, 'with a target locked the turret holds on it while the hull turns under it (%s)' % r)
    r = ev("""() => { const t = window.__t, c = window.__tg, h0 = c.health; __ph.player.fireT = 0; let shells = 0;
      const G = __ph.grenades, push0 = G.push; G.push = function (...a) { shells += a.filter(g => g.shell).length; return push0.apply(this, a); };
      __ph.keys.KeyJ = true; __ph.tick(1); __ph.keys.KeyJ = false; G.push = push0; const rc = t.recoil;
      __ph.tick(90); return { shells, recoil: +rc.toFixed(2), dead: c.dead || c.health <= 0, hp0: h0, hp: Math.round(c.health) }; }""")
    check(r['shells'] == 1 and r['recoil'] > 0.8, 'J fires one shell from the gun and the gun recoils (%s)' % r)
    check(r['dead'], 'the shell wrecks the locked car it was laid on (%s)' % r)
    r = ev("""() => { __reset(); const t = window.__t; const m = __ph.STL_M1.muzzle(t);
      return { z: +(m.z - t.z).toFixed(1), ang: +(m.ang - t.turret).toFixed(3), len: Math.round(Math.hypot(m.x - t.x, m.y - t.y)) }; }""")
    check(40 < r['len'] < 56 and 14 < r['z'] < 22 and abs(r['ang']) < 1e-3, 'the muzzle point is out at the end of the gun (%s)' % r)

    # ---- shoving cars and driving over wrecks ----
    r = ev("""() => { __reset(); const t = window.__t, ca = Math.cos(t.a), sa = Math.sin(t.a);
      const c = new __ph.Car('sedan', t.x + ca * 160, t.y + sa * 160, t.a + 1.57); c.parked = true; c.sleep = true; __ph.game.cars.push(c);
      __ph.keys.KeyW = true; let umin = 1e9, hit = false;
      for (let k = 0; k < 150; k++) { __ph.tick(1); if (Math.hypot(c.x - t.x, c.y - t.y) < 60) hit = true; if (hit) umin = Math.min(umin, t.u); }
      __ph.keys.KeyW = false;
      return { hit, umin: Math.round(umin), u: Math.round(t.u), carHp: Math.round(c.health) }; }""")
    check(r['hit'] and r['umin'] > 60, 'the tank shoves a car out of its way without stopping dead (%s)' % r)
    r = ev("""() => { __reset(); const t = window.__t, ca = Math.cos(t.a), sa = Math.sin(t.a);
      const c = new __ph.Car('sedan', t.x + ca * 120, t.y + sa * 120, t.a + 0.3); c.dead = true; c.health = 0; c.deadAt = __ph.game.time; __ph.game.cars.push(c);
      __ph.keys.KeyW = true; let umin = 1e9; for (let k = 0; k < 160; k++) { __ph.tick(1); if (Math.hypot(c.x - t.x, c.y - t.y) < 40) umin = Math.min(umin, t.u); } __ph.keys.KeyW = false;
      return { crush: +(c.crush || 0).toFixed(2), umin: Math.round(umin), passed: (c.x - t.x) * ca + (c.y - t.y) * sa < 0 }; }""")
    check(r['crush'] > 0.5 and r['passed'] and r['umin'] > 40, 'it drives over a wreck and squashes it flat (%s)' % r)

    # ---- getting out, and nothing broken ----
    r = ev("""() => { __reset(); const t = window.__t; __ph.toggleVehicle(); __ph.tick(30);
      const bad = []; for (const k of ['x', 'y', 'a', 'vx', 'vy', 'w', 'z', 'turret', 'elev', 'recoil', 'u']) if (!Number.isFinite(t[k])) bad.push(k);
      return { out: !__ph.player.car, bad, err: window.__phErr ? String(window.__phErr) : null }; }""")
    check(r['out'] and not r['bad'] and not r['err'], 'you can get out, and nothing is NaN or broken (%s)' % r)
    browser.close()

errors = [e for e in errors if 'GPU stall' not in e and 'Failed to load resource' not in e and 'ERR_TUNNEL' not in e]
print('JS ERRORS:', json.dumps(errors[:10]) if errors else 'none')
print('FAILS:', len(fails))
for f in fails:
    print('  ', f)
