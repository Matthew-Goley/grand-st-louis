"""Shots, blasts and punches at different heights (06b_combat.js: shotZ, shotPasses, rayWall's height, blast's): up on
I-64's upper deck your shots start at the deck's height, pass over people and cars in the street under it and hit
the ones up on the deck with you; a locked target down in the street is shot at its height; a car on the deck shoots
from its own height; police on the ground shoot up at you; a grenade thrown on the deck goes off on the deck and
leaves the street under it alone. Ends with FAILS: 0 when everything passes.

    python tests/heights.py
"""
import json

from playwright.sync_api import sync_playwright

from common import launch, goto
errors, fails = [], []


def check(cond, msg):
    print(('PASS ' if cond else 'FAIL ') + msg)
    if not cond:
        fails.append(msg)


# the highest point of I-64's upper deck (as the debug panel's teleport finds it), and the way it runs
DECK = """() => { const W = __ph.world;
  for (const e of W.edges) { if (e.kind !== 'carriage' || !e.z) continue; const k = e.z.findIndex(v => v > 70);
    if (k > 0 && k < e.pts.length - 1) { const o = __ph.edgeSample(e, e.cum[k], new Array(5)); return { x: o[0], y: o[1], z: o[4], a: Math.atan2(o[3], o[2]) }; } }
  return null; }"""
# set the player on foot on the deck facing along it, with the pistol, and a person d ahead at height z
SETUP = """([D, d, z, kind]) => { const P = __ph.player, g = __ph.game;
  if (P.car) __ph.toggleVehicle(); g.fade = null; __ph.clearPolice(); __ph.lock.t = null; __ph.lock.manual = false;
  P.x = D.x; P.y = D.y; P.z = D.z; P.vz = 0; P.vx = P.vy = 0; P.dir = D.a; P.down = 0; P.hp = 100; P.weapon = 1; P.fireT = 0;
  g.peds.length = 0; g.cars = g.cars.filter(c => c === P.car);
  const x = D.x + Math.cos(D.a) * d, y = D.y + Math.sin(D.a) * d;
  let o;
  if (kind === 'ped') { o = new __ph.Ped(Math.floor(x / 32), Math.floor(y / 32)); o.x = x; o.y = y; o.z = z; o.state = 'idle'; g.peds.push(o); }
  else { o = new __ph.Car('sedan', x, y, D.a + 1.2); o.z = z; o.parked = true; o.sleep = true; g.cars.push(o); }
  window.__t = o; __ph.tracers.length = 0; return true; }"""
FIRE = """(lockIt) => { const o = window.__t, P = __ph.player; if (lockIt) { __ph.lock.t = o; __ph.lock.manual = true; }
  const hp0 = o.health, st0 = o.state; P.fireT = 0; __ph.keys.KeyJ = true; __ph.tick(1); __ph.keys.KeyJ = false;
  const t = __ph.tracers[0]; __ph.tick(2);
  return { hit: o instanceof __ph.Car ? o.health < hp0 : o.state !== st0 || !!o.rx, z0: t ? Math.round(t.z0) : null, z1: t ? Math.round(t.z1) : null, pz: Math.round(P.z), err: window.__phErr ? String(window.__phErr) : null }; }"""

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
    # (from here only __ph.tick moves the game)
    ev("() => { window.requestAnimationFrame = () => 0; __ph.CYCLE.run = false; __ph.game.clock = 13; __ph.INT.leave(); }")
    D = ev(DECK)
    check(D is not None and D['z'] > 70, 'found the upper deck ' + json.dumps(D))

    # ---- on foot on the deck: the shot starts at your height ----
    ev(SETUP, [D, 70, 0, 'ped'])
    r = ev(FIRE, False)
    print(json.dumps(r))
    check(r['z0'] is not None and abs(r['z0'] - (r['pz'] + 11)) < 2, 'on the deck your shot starts at your gun, %s up (you stand at %s)' % (r['z0'], r['pz']))
    check(not r['hit'], 'a level shot passes over a person in the street under the deck')
    ev(SETUP, [D, 70, D['z'], 'ped'])
    r = ev(FIRE, False)
    check(r['hit'], 'it hits a person up on the deck with you ' + json.dumps(r))
    ev(SETUP, [D, 90, 0, 'car'])
    r = ev(FIRE, False)
    check(not r['hit'], 'it passes over a car in the street under the deck')
    ev(SETUP, [D, 90, D['z'], 'car'])
    r = ev(FIRE, False)
    check(r['hit'], 'it hits a car up on the deck')

    # ---- locked on to someone below: the shot slopes down to them ----
    ev(SETUP, [D, 160, 0, 'ped'])
    r = ev(FIRE, True)
    print(json.dumps(r))
    check(r['z1'] is not None and r['z1'] < r['z0'] - 30, 'locked on to someone below, the shot slopes down toward them (%s to %s)' % (r['z0'], r['z1']))

    # ---- in a car on the deck: from the car's height ----
    r = ev("""(D) => { const P = __ph.player, g = __ph.game; __ph.lock.t = null; g.peds.length = 0;
      const c = new __ph.Car('sedan', D.x, D.y, D.a); c.z = D.z; g.cars.push(c); P.x = c.x; P.y = c.y; __ph.toggleVehicle();
      const inCar = P.car === c; c.vx = c.vy = 0; P.weapon = 1; P.fireT = 0; __ph.tracers.length = 0;
      __ph.keys.KeyJ = true; __ph.tick(1); __ph.keys.KeyJ = false; const t = __ph.tracers[0];
      const out = { inCar, cz: Math.round(c.z), z0: t ? Math.round(t.z0) : null }; __ph.toggleVehicle(); return out; }""", D)
    print(json.dumps(r))
    check(r['inCar'] and r['z0'] is not None and abs(r['z0'] - (r['cz'] + 12)) < 3, 'from a car on the deck the shot leaves at the car\'s height ' + json.dumps(r))

    # ---- someone on the street shooting at you up on the deck: off to the side, the shot rises to you; from right
    # under the deck, the deck is in the way ----
    SHOOT_UP = """([D, side, along]) => { const P = __ph.player; P.x = D.x; P.y = D.y; P.z = D.z; P.down = 0; P.hp = 100; __ph.tick(1);
      __ph.tracers.length = 0;
      // (side: the first spot out to either side, from that far, standing on open ground; along: straight along it)
      let x = 0, y = 0;
      for (const sd of side ? [side, -side, side * 0.8, -side * 0.8, side * 0.65, -side * 0.65, side * 1.2, -side * 1.2] : [0]) {
        x = D.x + Math.cos(D.a) * along - Math.sin(D.a) * sd; y = D.y + Math.sin(D.a) * along + Math.cos(D.a) * sd;
        if (__ph.tileAt(x, y) !== 6 && Math.abs(__ph.groundAt(x, y, 20)) < 1) break; }
      __ph.shoot(x, y, Math.atan2(D.y - y, D.x - x), 5, 800, true, null, false, null, 11, __ph.shotAtMe(x, y, 11));
      const t = __ph.tracers[0]; return { z0: t ? Math.round(t.z0) : null, z1: t ? Math.round(t.z1) : null, pz: Math.round(P.z), len: t ? Math.round(Math.hypot(t.x1 - t.x0, t.y1 - t.y0)) : null }; }"""
    r = ev(SHOOT_UP, [D, 600, 0])
    print(json.dumps(r))
    check(r['z1'] is not None and abs(r['z1'] - (r['pz'] + 11)) < 4 and r['len'] > 350, 'a shot from the street off to the side rises to you on the deck ' + json.dumps(r))
    r = ev(SHOOT_UP, [D, 0, 120])
    print(json.dumps(r))
    check(r['z1'] is not None and r['z1'] < r['pz'] - 2, 'from right under the deck, the deck stops it ' + json.dumps(r))

    # ---- a grenade blast on the deck leaves the street under it alone ----
    r = ev("""(D) => { const g = __ph.game; g.peds.length = 0; g.cars = g.cars.filter(c => c === __ph.player.car);
      const below = new __ph.Car('sedan', D.x + 40, D.y + 40, 0); below.z = 0; below.parked = true; g.cars.push(below);
      const above = new __ph.Car('sedan', D.x + 40, D.y - 40, 0); above.z = D.z; above.parked = true; g.cars.push(above);
      const P = __ph.player; P.x = D.x + 400; P.y = D.y; const h0 = below.health, h1 = above.health;
      __ph.blast(D.x, D.y, 90, 60, D.z); __ph.tick(1);
      return { below: below.health < h0, above: above.health < h1 }; }""", D)
    print(json.dumps(r))
    check(r['above'] and not r['below'], 'a blast on the deck hurts the car on the deck, not the one in the street under it ' + json.dumps(r))

    r = ev("() => ({ err: window.__phErr ? String(window.__phErr) : null })")
    check(not r['err'], 'no runtime errors ' + json.dumps(r))
    print('JS ERRORS', errors[:10])
    if errors:
        fails.append('js errors')
    print('FAILS:', len(fails))
    for f in fails:
        print('  ' + f)
    browser.close()
