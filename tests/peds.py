"""People: their animation and how they react to you.

    python tests/peds.py

Checks that every clip poses without errors, that a gun pointed at someone (K or L) gets a reaction within a
second, that a person with their hands up really has their arms up and hands over a wallet when held up, that
they calm down when the gun is lowered, that a hostile one shoots back, that fleeing and fighting work, that
a dive and a witness's phone call happen, and how long posing a crowd takes. Ends with FAILS: 0 when all pass.
"""
import json
from playwright.sync_api import sync_playwright

from common import OUT, launch, goto
errors, fails = [], []


def check(cond, msg):
    print(('PASS ' if cond else 'FAIL ') + msg)
    if not cond:
        fails.append(msg)


# a fresh walker next to the player (on the pavement round the plaza), with a character set by the test
MAKE = """([dx, dy, force]) => { const P = __ph.player, g = __ph.game;
  const p = new __ph.Ped(Math.floor((P.x + dx) / 32), Math.floor((P.y + dy) / 32));
  p.x = P.x + dx; p.y = P.y + dy; p.state = 'walk'; p.spd = 0; p.vx = p.vy = 0;
  __ph.pedMind(p); p.mind.force = force; p.mind.mem = -99; p.dog = null;
  // (the test keeps its own list of the people it made: game.peds changes order as others come and go)
  g.peds.push(p); (window.__tps = window.__tps || []).push(p); return window.__tps.length - 1; }"""
CLEAR = """() => { const P = __ph.player, g = __ph.game; g.heat = 0; __ph.clearPolice(); g.fade = null;
  g.peds = g.peds.filter(q => Math.hypot(q.x - P.x, q.y - P.y) > 900); g.pedTarget = 0;
  for (const c of g.cars) if (!c.player && Math.hypot(c.x - P.x, c.y - P.y) < 500) c.x += 6000;
  __ph.lock.t = null; __ph.lock.manual = false; P.hp = 100; P.down = 0; }"""
AIM = """(i) => { const L = __ph.lock, p = window.__tps[i]; L.t = p; L.manual = true; L.lookT = 1; __ph.PEO.look = 0; }"""
UNAIM = """() => { __ph.lock.t = null; __ph.lock.manual = false; __ph.PEO.pointT = -99; __ph.player.aimT = 0; }"""

with sync_playwright() as p:
    browser = launch(p, args=['--autoplay-policy=no-user-gesture-required', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 1280, 'height': 800})
    page.on('console', lambda m: errors.append(m.type + ': ' + m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
    page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
    goto(page)
    page.evaluate("() => localStorage.clear()")
    page.reload(); page.wait_for_function('window.__phReady === true', timeout=180000)
    page.click('#play')
    page.wait_for_timeout(1500)
    ev = lambda c, a=None: page.evaluate(c, a) if a is not None else page.evaluate(c)
    tick = lambda n: ev("(n) => __ph.tick(n)", n)

    # on foot on the plaza with the pistol
    ev("""() => { const P = __ph.player, z = __ph.world.places.plaza; if (P.car) __ph.toggleVehicle();
      P.x = z.x; P.y = z.y + 110; P.vx = P.vy = 0; P.z = 0; P.weapon = 1; __ph.save.guns |= 2; }""")
    ev(CLEAR)
    tick(30)

    # ---- every clip poses, with sane numbers ----
    r = ev("""() => { const P = __ph.player, out = [];
      for (const name of Object.keys(__ph.CLIP)) for (const up of [null, 'aim', 'text']) {
        const p = new __ph.Ped(Math.floor(P.x / 32), Math.floor(P.y / 32)); p.x = P.x + 40; p.y = P.y; p.state = 'idle';
        p.animForce = name; p.animUp = up; p.animSpd = 60; p.animUpK = 0.5;
        for (let k = 0; k < 20; k++) { __ph.game.time += 0.03; __ph.animate(p); }
        const q = Array.from(p.an.q);
        if (!q.every(Number.isFinite) || Math.abs(q[1]) > 20) out.push(name + '/' + up + ':' + q.slice(0, 4).map(v => v.toFixed(2)));
      }
      return out; }""")
    check(r == [], 'every clip (and with an upper-body clip over it) gives a finite pose %s' % r)
    # feet on the ground standing, back on the ground lying
    r = ev("""() => { const P = __ph.player, mk = c => { const p = new __ph.Ped(1, 1); p.x = P.x; p.y = P.y; p.state = 'idle'; p.animForce = c; for (let k = 0; k < 30; k++) { __ph.game.time += 0.03; __ph.animate(p); } return p; };
      const s = mk('idle'), d = mk('down'), h = mk('handsup');
      return { standDy: s.an.q[1], downLow: __ph.fkLowest(d.an.q), lieDy: d.an.q[1], handsRaise: [h.an.q[13], h.an.q[17]] }; }""")
    print('poses', r)
    check(abs(r['standDy']) < 0.6, 'standing, the feet stay on the ground (%.2f)' % r['standDy'])
    check(abs(r['downLow'] + r['lieDy']) < 0.05 and r['lieDy'] < -4, 'lying down, the body rests on the ground (%s)' % r)
    check(min(r['handsRaise']) > 1.2, 'hands up raises both arms (%s)' % r['handsRaise'])

    # ---- aim at someone: they react within a second ----
    i = ev(MAKE, [60, 0, None])
    ev(AIM, i)
    tick(60)
    r = ev("(i) => { const p = window.__tps[i]; return { st: p.state, k: p.rx && p.rx.k, say: p.say > 0 ? p.sayText : null }; }", i)
    print('aimed at', r)
    check(r['st'] in ('react', 'flee'), 'pointing a gun at someone gets a reaction within a second (%s)' % r)
    check(bool(r['say']), 'and they say something (%s)' % r['say'])
    ev(UNAIM); ev(CLEAR)

    # ---- surrender, arms up, a hold-up, then calming down ----
    i = ev(MAKE, [50, 0, 'surrender'])
    cash0 = ev("() => __ph.save.cash")
    ev(AIM, i)
    tick(40)
    r = ev("(i) => { const p = window.__tps[i]; __ph.animate(p); return { k: p.rx && p.rx.k, clip: p.an.clip, raise: [p.an.q[13], p.an.q[17]], elbow: [p.an.q[15], p.an.q[19]] }; }", i)
    print('surrender', r)
    check(r['k'] == 'surrender' and r['clip'] == 'handsup', 'someone surrenders with their hands up (%s)' % r)
    for _ in range(40):
        tick(10)
        if ev("(i) => !!(window.__tps[i].rx && window.__tps[i].rx.paid)", i):
            break
    ev("(i) => __ph.animate(window.__tps[i])", i)
    r = ev("(i) => { const p = window.__tps[i]; return { paid: p.rx && p.rx.paid, crime: __ph.game.crime && __ph.game.crime.label, heat: __ph.game.heat, raise: p.an.q[13] }; }", i)
    gain = ev("() => __ph.save.cash") - cash0
    print('hold-up', r, 'gain', gain)
    check(r['paid'] and gain > 0, 'holding them up hands over their wallet (+$%d)' % gain)
    check(r['crime'] == 'Armed robbery' and r['heat'] < 1, 'a hold-up is a crime, and with no officer seeing it no star comes at once (%s)' % r)
    check(r['raise'] > 1.2, 'their arms are still up while held at gunpoint (%.2f)' % r['raise'])
    ev(UNAIM)
    tick(240)
    r = ev("(i) => { const p = window.__tps[i]; return { st: p.state, k: p.rx && p.rx.k, mem: __ph.game.time - p.mind.mem }; }", i)
    print('calm', r)
    check(r['k'] in (None, 'call'), 'with the gun lowered they calm down (%s)' % r)
    check(r['mem'] < 30, 'and they remember you (%s)' % r)
    ev(CLEAR)

    # ---- cower and beg ----
    for force, clip in [('cower', 'cower'), ('beg', 'beg')]:
        i = ev(MAKE, [50, 0, force]); ev(AIM, i); tick(40)
        r = ev("(i) => { const p = window.__tps[i]; __ph.animate(p); return [p.rx && p.rx.k, p.an.clip]; }", i)
        check(r == [force, clip], '%s works (%s)' % (force, r))
        ev(UNAIM); ev(CLEAR)

    # ---- a hostile one draws and shoots first ----
    i = ev(MAKE, [90, 0, 'gun'])
    ev(AIM, i)
    # (watched through the five seconds rather than read once at the end: a gunman may already have finished and
    # put the gun away by then, so the most shots and whether they were ever seen aiming are what count)
    r = ev("""(i) => { const p = window.__tps[i]; let shots = 0, gun = false, aimed = false, prop = 0, up = '';
      for (let k = 0; k < 15; k++) { __ph.tick(20); __ph.animate(p); if (p.rx && p.rx.k === 'gun') { gun = true; shots = Math.max(shots, p.rx.shots || 0); if (p.an.prop === 1 && (p.an.upC === 'aim' || p.an.upC === 'aim1')) { aimed = true; prop = p.an.prop; up = p.an.upC; } } }
      return { gun, shots, aimed, prop, up, hp: __ph.player.hp }; }""", i)
    print('gunman', r)
    check(r['gun'] and (r['shots'] >= 2 or r['hp'] < 100), 'a hostile one pulls a pistol and shoots (%s)' % r)
    check(r['aimed'], 'with the pistol in hand, aimed (%s)' % r)
    ev(UNAIM); ev(CLEAR)

    # ---- one runs away ----
    i = ev(MAKE, [60, 0, 'flee'])
    x0 = ev("(i) => [window.__tps[i].x, window.__tps[i].y]", i)
    ev(AIM, i); tick(180)  # (three seconds: a runner takes a moment to turn and get going)
    r = ev("([i, x, y]) => { const p = window.__tps[i]; __ph.animate(p); return { st: p.state, moved: Math.hypot(p.x - x, p.y - y), clip: p.an.clip }; }", [i] + x0)
    print('flee', r)
    check(r['st'] == 'flee' and r['moved'] > 40 and r['clip'] == 'flee', 'someone runs away screaming (%s)' % r)
    ev(UNAIM); ev(CLEAR)

    # ---- one fights back with fists ----
    i = ev(MAKE, [45, 0, 'fight'])
    ev(AIM, i); tick(360)
    r = ev("(i) => { const p = window.__tps[i]; return { k: p.rx && p.rx.k, swings: p.rx && p.rx.swingN, hp: __ph.player.hp, d: Math.hypot(p.x - __ph.player.x, p.y - __ph.player.y) }; }", i)
    print('fight', r)
    check(r['k'] == 'fight' and (r['swings'] or 0) >= 1 and r['hp'] < 100, 'someone squares up and punches you (%s)' % r)
    ev(UNAIM); ev(CLEAR)

    # ---- a dive out of a car's way, then up again ----
    i = ev(MAKE, [60, 0, None])
    r = ev("""(i) => { const p = window.__tps[i]; p.state = 'walk';
      const dove = __ph.pedDive(p, 1, 0, 5, 40, 300); return dove && p.rx && p.rx.k; }""", i)
    check(r == 'dive', 'someone right in the path of a fast car dives out of the way (%s)' % r)
    tick(300)
    r = ev("(i) => { const p = window.__tps[i]; return [p.state, p.rx && p.rx.k]; }", i)
    check(r[0] in ('return', 'walk', 'lost', 'busstop') and r[1] is None,  # (busstop: up again and off to wait for a bus, 08y_transit.js)
           'and gets back up and walks on (%s)' % r)
    ev(CLEAR)

    # ---- a witness phones the police ----
    for k in range(5):
        ev(MAKE, [140 + k * 12, 40, None])
    ev("""() => { for (const p of __ph.game.peds) if (p.mind) p.mind.brave = 0.9; __ph.PEO.callT = -99; __ph.PEO.caller = null;
      const r = Math.random; Math.random = () => 0.5; __ph.crime('assault'); Math.random = r; }""")
    r = ev("() => __ph.game.peds.filter(p => p.rx && p.rx.k === 'call').length")
    check(r == 1, 'a witness gets out their phone after a crime (%d)' % r)
    c0 = ev("() => __ph.PEO.calls")
    tick(420)
    c1 = ev("() => __ph.PEO.calls")
    check(c1 == c0 + 1, 'their call goes through to the police (%d calls)' % (c1 - c0))
    ev(CLEAR)

    # ---- a crowd: posing 150 people takes very little time ----
    ms = ev("""() => { const P = __ph.player, list = [];
      for (let k = 0; k < 150; k++) { const p = new __ph.Ped(1, 1); p.x = P.x + k; p.y = P.y; p.state = 'walk'; p.vx = 30; p.vy = 0; list.push(p); }
      for (const p of list) __ph.animate(p);
      const t0 = performance.now();
      for (let f = 0; f < 20; f++) { __ph.game.time += 0.016; for (const p of list) __ph.animate(p); }
      return (performance.now() - t0) / 20; }""")
    print('posing 150 people: %.2f ms a frame' % ms)
    check(ms < 4, 'posing 150 people costs %.2f ms a frame' % ms)

    page.screenshot(path=OUT + 'peds_end.png')
    r = ev("() => ({ err: window.__phErr || null, bad: __ph.game.peds.filter(p => !Number.isFinite(p.x) || !Number.isFinite(p.y)).length })")
    check(not r['err'] and r['bad'] == 0, 'no errors or NaN %s' % json.dumps(r))
    print('JS ERRORS', errors[:10])
    check(not errors, 'no console errors')
    print('FAILS:', len(fails))
    for f in fails:
        print('  ', f)
    browser.close()
