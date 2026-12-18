"""Checks for C4 (src/06f_c4.js, WEAPONS[10] in 06b_combat.js). Ends with FAILS: 0 when everything passes.

    python tests/c4.py

It is bought at the gun store, key 0 picks it, J throws a charge that lands on the street ahead, one thrown at a
locked car sticks to it and rides along, X sets every charge off (the car is wrecked, the charges are gone), at
most ten wait at once, it is refused indoors, and the weapon card counts the charges set. Photographs a charge on
the street and one on a car's door into tests/out/c4_*.png.
"""
import math

from playwright.sync_api import sync_playwright

from common import OUT, launch, goto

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
    page.wait_for_function('!window.__ph.game.fade && window.__ph.game.state === "play"', timeout=20000)
    ev = page.evaluate

    # ---- indoors it is refused (the game starts in the apartment) ----
    ev("() => { __ph.save.cash = 10000; __ph.save.guns |= 1 << 10; __ph.save.ammo[10] = 5; }")
    page.mouse.click(500, 320); page.keyboard.press('0'); page.wait_for_timeout(100)
    r = ev("() => { const n0 = __ph.C4.list.length; __ph.player.fireT = 0; __ph.keys.KeyJ = true; __ph.tick(1); __ph.keys.KeyJ = false;"
           " return { w: __ph.player.weapon, inside: __ph.INT.on, n: __ph.C4.list.length - n0, ammo: __ph.save.ammo[10] }; }")
    check(r['w'] == 10 and r['inside'] and r['n'] == 0 and r['ammo'] == 5, 'key 0 picks the C4, and indoors it is not thrown (%s)' % r)

    # ---- the gun store sells it ----
    ev("() => { __ph.INT.exitToStreet(); __ph.save.guns &= ~(1 << 10); __ph.save.ammo[10] = 0; __ph.player.weapon = 1; }")
    page.wait_for_timeout(200)
    r = ev("() => { const it = __ph.gunItems(); const k = it.findIndex(x => x.w.c4); return { k, n: it.length }; }")
    check(r['k'] >= 0, 'the gun store lists the C4 (%s)' % r)
    page.keyboard.press('b'); page.wait_for_timeout(200)
    page.keyboard.press(str(r['k'] + 1)); page.wait_for_timeout(150)
    page.keyboard.press('Escape'); page.wait_for_timeout(150)
    r = ev("() => ({ has: __ph.hasGun(10), ammo: __ph.save.ammo[10], w: __ph.player.weapon, state: __ph.game.state })")
    check(r['has'] and r['ammo'] == 5 and r['w'] == 10, 'buying it gives five charges and puts it in hand (%s)' % r)

    # ---- thrown on the street ----
    ev("() => { __ph.game.heat = 0; __ph.clearPolice(); __ph.lock.t = null; __ph.save.ammo[10] = 20; }")
    r = ev("""() => { const P = __ph.player; P.fireT = 0; __ph.lock.t = null;
      __ph.keys.KeyJ = true; __ph.tick(1); __ph.keys.KeyJ = false; __ph.tick(90);
      const k = __ph.C4.list[0]; if (!k) return null;
      const d = Math.hypot(k.x - P.x, k.y - P.y), g = __ph.groundAt(k.x, k.y, k.z + 4);
      return { d: Math.round(d), fly: k.fly, dz: Math.round((k.z - g) * 10) / 10, n: __ph.C4.list.length, ammo: __ph.save.ammo[10] }; }""")
    print('street throw', r)
    check(r and not r['fly'] and 30 < r['d'] < 260 and abs(r['dz']) < 1.5 and r['ammo'] == 19, 'a charge thrown with no target lands on the ground ahead (%s)' % r)
    page.wait_for_timeout(300)
    r = ev("() => { const k = __ph.C4.list[0]; __ph.cam3.fixed = { eye: [k.x - 40, k.z + 22, k.y - 30], tgt: [k.x, k.z + 1, k.y], fov: 30, fog: 6000 }; return 1; }")
    page.wait_for_timeout(500)
    page.screenshot(path=OUT + 'c4_street.png')
    r = ev("() => __ph.weaponText()")
    check(r[0] == 'C4 (1 set)' and r[1] == '19', 'the weapon card counts the charges set (%s)' % r)
    ev("() => { __ph.cam3.fixed = null; }")

    # ---- thrown at a locked car: it sticks and rides along ----
    r = ev("""() => { const P = __ph.player, a = P.dir, Car = __ph.Car;
      const c = new Car('sedan', P.x + Math.cos(a) * 90, P.y + Math.sin(a) * 90, a + Math.PI / 2); c.color = '#2a6cc4';
      __ph.game.cars.push(c); window.__c4car = c;
      __ph.lock.t = c; __ph.lock.manual = true; P.fireT = 0;
      __ph.keys.KeyJ = true; __ph.tick(1); __ph.keys.KeyJ = false; __ph.tick(60);
      const k = __ph.C4.list[__ph.C4.list.length - 1];
      return { car: k.car === c, fly: k.fly, n: __ph.C4.list.length, d: Math.round(Math.hypot(k.x - c.x, k.y - c.y)) }; }""")
    print('car throw', r)
    check(r['car'] and not r['fly'] and r['d'] < 30, 'a charge thrown at a locked car sticks to it (%s)' % r)
    r = ev("""() => { const c = window.__c4car, k = __ph.C4.list.find(q => q.car === c), x0 = k.x, y0 = k.y;
      c.x += 150; c.y += 40; c.a += 0.6; __ph.tick(1);
      const ca = Math.cos(c.a), sa = Math.sin(c.a);
      return { moved: Math.round(Math.hypot(k.x - x0, k.y - y0)), off: Math.round(Math.hypot(k.x - (c.x + k.lx * ca - k.ly * sa), k.y - (c.y + k.lx * sa + k.ly * ca)) * 10) / 10 }; }""")
    check(r['moved'] > 100 and r['off'] < 1, 'the stuck charge rides along with the car (%s)' % r)
    ev("() => { const c = window.__c4car; __ph.cam3.fixed = { eye: [c.x + 70, c.z + 40, c.y + 50], tgt: [c.x, c.z + 8, c.y], fov: 40, fog: 6000 }; __ph.lock.t = null; }")
    page.wait_for_timeout(600)
    page.screenshot(path=OUT + 'c4_car.png')
    ev("() => { __ph.cam3.fixed = null; }")

    # ---- the most at once ----
    r = ev("""() => { const P = __ph.player; __ph.lock.t = null; let thrown = 0;
      for (let n = 0; n < 14; n++) { const n0 = __ph.C4.list.length; P.fireT = 0; __ph.keys.KeyJ = true; __ph.tick(1); __ph.keys.KeyJ = false; __ph.tick(4); if (__ph.C4.list.length > n0) thrown++; }
      __ph.tick(80); return { n: __ph.C4.list.length, max: __ph.C4.MAX, thrown }; }""")
    check(r['n'] == r['max'], 'no more than %d charges wait at once (%s)' % (r['max'], r))

    # ---- X sets them all off ----
    n0 = ev("() => __ph.C4.list.length")
    page.keyboard.press('x'); page.wait_for_timeout(50)
    r = ev("""(n0) => { const c = window.__c4car; const going = __ph.C4.list.filter(k => k.fuse >= 0).length + (n0 - __ph.C4.list.length);
      __ph.tick(150); return { going, left: __ph.C4.list.length, dead: !!c.dead, heat: Math.round(__ph.game.heat * 100) / 100, crime: __ph.game.crime && __ph.game.crime.label }; }""", n0)
    print('detonate', r)
    check(r['going'] == n0 == 10 and r['left'] == 0, 'X sets every charge off, and then none are left (%s)' % r)
    check(r['dead'], 'the car with a charge on it is wrecked (%s)' % r)
    check(r['crime'] and r['heat'] < 1, 'setting it off is a crime, but with no officer about no star comes at once (%s)' % r)
    page.keyboard.press('x'); page.wait_for_timeout(50)
    check(ev("() => __ph.C4.list.length") == 0, 'X with nothing set does nothing')

    print('JS ERRORS:', len(errors))
    for e in errors[:10]:
        print('  ', e)
    print('FAILS:', len(fails))
    for f in fails:
        print('  ', f)
    browser.close()
