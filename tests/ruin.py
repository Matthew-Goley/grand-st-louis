"""What a nuke leaves behind (08zo_ruin.js, GLSL_NK in 08_gl.js): the crater is real ground you and cars go down
into; the power goes out with the flash; buildings, trees, raised roads and the height map planes crash into change
only as the front reaches them (rubble you can stand on, vaporised ones gone); no traffic or people appear in the
dead zone; the city map draws it; a tower brought down sends Go home to your house; a fifth blast puts the oldest
back; Clear nuke damage puts everything back; and no runtime errors.

Run: python tests/ruin.py   (after python build.py). Ends with FAILS: 0 when everything passes.
The page's own animation frames are stopped, so the game only moves when __ph.tick steps it."""
import json
from playwright.sync_api import sync_playwright

from common import launch, goto

errors, fails = [], []
W = 36864
GX, GY = 0.763 * W, 0.6 * W   # a stretch of south city


def check(cond, msg, info=None):
    print(('PASS ' if cond else 'FAIL ') + msg + ('' if info is None else ' ' + json.dumps(info)))
    if not cond:
        fails.append(msg)


with sync_playwright() as p:
    browser = launch(p)
    page = browser.new_page(viewport={'width': 1280, 'height': 800})
    page.on('pageerror', lambda e: errors.append(str(e)))
    goto(page)
    page.click('#play')
    page.wait_for_timeout(700)
    ev = page.evaluate
    ev("() => { window.requestAnimationFrame = () => 0; __ph.INT.exitToStreet(); __ph.CYCLE.run = false; __ph.game.clock = 13; }")

    def tick(n, ms=100):
        ev("([n, ms]) => { __ph.clearPolice(); __ph.player.hp = 100; __ph.game.fade = null; __ph.tick(n, ms); }", [n, ms])

    # what to watch, picked before it goes off: a building in the rubble ring and one in the fireball's reach, a tree
    # in the rubble ring, a raised road in the fireball's reach, a street lamp, a tall building for the height map
    pick = ev("""([x, y]) => { const W = __ph.world, R = __ph.NKR, d = (o) => Math.hypot(o.x - x, o.y - y);
      const b1 = W.buildings.findIndex(b => d(b) > R.R0 + 150 && d(b) < R.R1 - 150 && b.cTop > 30 && !b.hollow);
      const b0 = W.buildings.findIndex(b => d(b) > R.RR + 60 && d(b) < R.R0 - 100 && b.cTop > 20);
      const t1 = W.trees.findIndex(t => d(t) > R.R0 + 100 && d(t) < R.R1);
      const l1 = W.lamps.findIndex(l => d(l) > R.R1 && d(l) < R.R3);
      const dk = W.decks.findIndex(k => Math.max(k[4], k[5]) > 8 && Math.hypot((k[0] + k[2]) / 2 - x, (k[1] + k[3]) / 2 - y) < R.R0 - 100);
      return { b1, b0, t1, l1, dk }; }""", [GX, GY])
    print('watching', pick)
    NKR_RC = ev("() => __ph.NKR.RC")
    before = ev("""([x, y, P]) => { const W = __ph.world, b = W.buildings[P.b1], k = W.decks[P.dk];
      const tile = Math.floor(b.y / 32) * 1152 + Math.floor(b.x / 32);
      return { g: __ph.groundAt(x, y, 0), cTop: b.cTop, roof: b.roofZ, hgt: W.hgt[tile], tile,
        deck: k ? __ph.groundAt((k[0] + k[2]) / 2, (k[1] + k[3]) / 2, Math.max(k[4], k[5]) + 2) : null, lampOff: !!W.lamps[P.l1].off }; }""", [GX, GY, pick])
    check(abs(before['g']) < 0.01 and pick['b1'] >= 0 and pick['t1'] >= 0 and pick['l1'] >= 0, 'before: the ground is flat, and there are buildings, trees and lamps to watch', before)

    # the player well out of it, to the side
    ev("([x, y]) => { const P = __ph.player; P.x = x + 7000; P.y = y + 7000; P.z = 0; }", [GX, GY])
    ev("([x, y]) => { window.__cars0 = new Set(__ph.game.cars); window.__peds0 = new Set(__ph.game.peds); __ph.NUKE.boom(x, y, 0); }", [GX, GY])
    tick(1, 16)
    r = ev("""([x, y, P]) => { const W = __ph.world, b = W.buildings[P.b1], S = __ph.RUIN.sites[0];
      return { n: __ph.RUIN.n, g: __ph.groundAt(x, y, 0), rg: __ph.ruinGround(x, y), slot: S.slot, u3: __ph.RUIN.u[S.slot * 4 + 3],
        cTop: b.cTop, lampOff: !!W.lamps[P.l1].off, crater: !!S.crater, heaps: S.rubble.length, dead: __ph.ruinDead(x + 1500, y), alive: __ph.ruinDead(x + 4000, y) }; }""", [GX, GY, pick])
    check(r['n'] == 1 and r['crater'] and r['heaps'] > 0, 'a blast makes its crater and rubble', r)
    check(r['g'] < -70 and abs(r['g'] - r['rg']) < 0.5, 'the crater is real ground, about 78 down at ground zero', r)
    check(r['lampOff'], 'the street lamps go dark with the flash')
    check(r['cTop'] == before['cTop'], 'a building out in the rubble ring stands until the front reaches it', r)
    check(r['dead'] and not r['alive'], 'the dead zone reaches out to R2 and no further', r)

    tick(30)  # (3 s: the front is well past R1)
    r = ev("""([x, y, P, tile]) => { const W = __ph.world, b = W.buildings[P.b1], b0 = P.b0 >= 0 ? W.buildings[P.b0] : null, k = P.dk >= 0 ? W.decks[P.dk] : null, t = W.trees[P.t1];
      return { cTop: b.cTop, roof: b.roofZ, cut: b.nkCut, hgt: W.hgt[tile], tree: !!t.gone, b0: b0 ? { cTop: b0.cTop, roof: b0.roofZ } : null,
        deck: k ? __ph.groundAt((k[0] + k[2]) / 2, (k[1] + k[3]) / 2, Math.max(k[4], k[5]) + 2) : null, deckGone: k ? !!k[10] : null,
        stand: __ph.groundAt(b.x, b.y, b.cTop + 2) }; }""", [GX, GY, pick, before['tile']])
    check(r['cTop'] < before['cTop'] and r['cTop'] < 30 and abs(r['roof'] - r['cTop']) < 0.01, 'once the front passes, a building in the rubble ring is cut down to a stump you can stand on', {'before': before['cTop'], 'after': r})
    check(abs(r['stand'] - r['cTop']) < 0.5, 'the rubble is a surface (groundAt finds its top)', r)
    check(r['hgt'] < before['hgt'] or before['hgt'] <= r['cTop'] + 2, 'the height map planes crash into comes down with it', {'before': before['hgt'], 'after': r['hgt']})
    check(r['tree'], 'a tree in the rubble ring is knocked down out of the way')
    if r['b0']:
        check(r['b0']['cTop'] < 0 and r['b0']['roof'] == 0, 'a building in the fireball\'s reach is gone altogether', r['b0'])
    if pick['dk'] >= 0:
        check(r['deckGone'] and r['deck'] < before['deck'] - 5, 'a raised road in the fireball\'s reach is gone (no surface up there)', {'before': before['deck'], 'after': r['deck']})
    else:
        print('(no raised road in the fireball\'s reach here)')

    # you and a car go down into the crater (once the shockwave is long past where you were: walking into it would
    # knock you out)
    tick(60)
    # (stood on the floor: dropping in from the rim's height is a fall that knocks you out, like any other)
    r = ev("""([x, y]) => { const P = __ph.player; P.x = x + 40; P.y = y; P.z = __ph.groundAt(P.x, P.y, 0) + 1; P.vz = 0; __ph.tick(40, 50); return { z: P.z, g: __ph.groundAt(P.x, P.y, P.z), fade: !!__ph.game.fade }; }""", [GX, GY])
    check(r['z'] < -60 and abs(r['z'] - r['g']) < 3 and not r['fade'], 'on foot you stand on the crater\'s floor', r)
    r = ev("""([x, y]) => { const P = __ph.player, R = __ph.NKR; if (P.car) __ph.toggleVehicle();
      const c = new __ph.Car('sedan', x - R.RC * 0.45, y, Math.PI); __ph.game.cars.push(c); __ph.tick(20, 50);
      const z0 = c.z, g0 = __ph.groundAt(c.x, c.y, c.z);
      P.x = c.x + Math.sin(c.a) * 20; P.y = c.y - Math.cos(c.a) * 20; P.z = __ph.groundAt(P.x, P.y, c.z + 20); P.vz = 0; P.down = 0; __ph.toggleVehicle();
      const inCar = P.car === c; __ph.keys.KeyW = true; __ph.tick(120, 50); __ph.keys.KeyW = false;
      return { z0, g0, inCar, z1: c.z, r1: Math.round(Math.hypot(c.x - x, c.y - y)), g1: __ph.groundAt(c.x, c.y, c.z) }; }""", [GX, GY])
    check(r['z0'] < -40 and abs(r['z0'] - r['g0']) < 3, 'a car down in the crater sits on its slope', r)
    check(r['inCar'] and r['r1'] > NKR_RC * 0.9 and r['z1'] > r['z0'] + 30 and abs(r['z1'] - r['g1']) < 8, 'and can be driven up and out of it', r)
    if ev("() => !!__ph.player.car"):
        ev("() => __ph.toggleVehicle()")

    # nothing new in the dead zone
    ev("([x, y]) => { const P = __ph.player; P.x = x + 2000; P.y = y - 600; P.z = 0; }", [GX, GY])
    tick(150)
    r = ev("""([x, y]) => { let R = __ph.NKR.R2 - 50, c = __ph.game.cars.filter(c => !window.__cars0.has(c) && !c.player && !c.dead && Math.hypot(c.x - x, c.y - y) < R),
      q = __ph.game.peds.filter(p => !window.__peds0.has(p) && Math.hypot(p.x - x, p.y - y) < R);
      const moving = c.filter(c => c.ai); q = q.filter(p => p.state === 'walk' || p.state === 'idle');
      return { cars: c.length, moving: moving.length, peds: q.length, types: moving.map(c => c.type).slice(0, 5), all: __ph.game.cars.length }; }""", [GX, GY])
    check(r['moving'] == 0 and r['peds'] == 0, 'no traffic drives and nobody walks in the dead zone (a car that drove in in sight stops there, people run from it)', r)

    # the city map and the minimap draw it
    ev("() => { __ph.openMap(); __ph.tick(2, 16); }")
    page.keyboard.press('m')
    ev("() => __ph.tick(2, 16)")
    check(not ev("() => window.__phErr && String(window.__phErr)"), 'the city map and the minimap draw the crater')
    ev("() => { if (__ph.game.state === 'map') __ph.mapAct('close'); }")

    # a fifth blast puts the oldest back
    r = ev("""([x, y]) => { const R = __ph.RUIN; for (let k = 1; k <= 4; k++) { __ph.NUKE.boom(x + k * 9000 % 20000, y - 9000, 0); __ph.tick(1, 16); }
      return { n: R.n, slots: R.sites.map(s => s.slot).sort(), first: Math.round(R.sites[0].x), g: __ph.groundAt(x, y, 0) }; }""", [GX, GY])
    check(r['n'] == 4 and r['slots'] == [0, 1, 2, 3] and abs(r['g']) < 0.01, 'a fifth blast puts the city back where the first was', r)

    # Clear nuke damage puts everything back
    r = ev("""([x, y, P]) => { const W = __ph.world; __ph.RUIN.clear(); const b = W.buildings[P.b1], k = P.dk >= 0 ? W.decks[P.dk] : null;
      return { n: __ph.RUIN.n, cTop: b.cTop, roof: b.roofZ, tree: !!W.trees[P.t1].gone, lamp: !!W.lamps[P.l1].off, deck: k ? !!k[10] : false,
        u: Array.from(__ph.RUIN.u).filter((v, i) => i % 4 === 3), g: __ph.groundAt(x, y, 0) }; }""", [GX, GY, pick])
    check(r['n'] == 0 and r['cTop'] == before['cTop'] and r['roof'] == before['roof'] and not r['tree'] and r['lamp'] == before['lampOff'] and not r['deck'] and all(v < 0 for v in r['u']) and abs(r['g']) < 0.01,
          'Clear nuke damage puts every building, tree, lamp, road and the ground back', r)
    r = ev("() => { const t = __ph.world.hgt; return true; }")

    # a blast that brings your tower down: home is your house
    r = ev("""() => { const A = __ph.APT, b = A.b, P = __ph.player; P.x = b.x + 9000; P.y = b.y; __ph.NUKE.boom(b.x + 1200, b.y, 0); __ph.tick(40, 100);
      const wrecked = __ph.RUIN.wrecked(b, A.AF + 40); __ph.game.fade = null; __ph.goHome(); const msg = __ph.game.fade && __ph.game.fade.sub;
      for (let k = 0; k < 80 && __ph.game.fade; k++) __ph.tick(1, 100);
      const h = __ph.world.places.houseSpawn; return { wrecked, msg, d: Math.round(Math.hypot(P.x - h.x, P.y - h.y)), inside: __ph.INT.on }; }""")
    check(r['wrecked'] and r['d'] < 200 and not r['inside'], 'with your tower brought down, Go home takes you to your house', r)
    ev("() => __ph.RUIN.clear()")

    err = ev("() => window.__phErr && String(window.__phErr)")
    check(not err and not errors, 'no runtime errors', {'err': err, 'page': errors[:3]})
    print('JS ERRORS', errors[:5])
    print('FAILS:', len(fails), fails)
    browser.close()
