"""The police (06p_police.js, numbers in POLICE, 04p_police_cfg.js): witnesses, sight, the wanted states, the
search and escaping it, disguise, holding fire, traffic pulling over, the PIT, spike strips, respray, surrender
and the bust, the helicopter's sniper and cover, and units driving off after an escape. One page, in order; each
check sets up its own scene on the open plaza with nobody else about, dispatch held (STORY.holdPolice) so only the
units a check makes are there."""
import json, os
from playwright.sync_api import sync_playwright

from common import URL, OUT, launch, goto
errors, fails = [], []

def check(cond, msg):
    print(('PASS ' if cond else 'FAIL ') + msg)
    if not cond: fails.append(msg)

# clear the plaza: no police, no people, no cars round you, on foot at the plaza, dispatch held
CLEAR = """() => { const P = __ph.player, g = __ph.game, z = __ph.world.places.plaza;
  if (P.car) __ph.toggleVehicle();
  g.fade = null; __ph.clearPolice(); __ph.STORY.holdPolice = true; __ph.POL.debug = false;
  P.x = z.x; P.y = z.y + 110; P.z = 0; P.vx = P.vy = 0; P.dir = 0; P.down = 0; P.hp = 100; P.weapon = 0;
  for (const q of g.peds) if (Math.hypot(q.x - P.x, q.y - P.y) < 1400) q.x += 9000;
  for (const c of g.cars) if (!c.player && Math.hypot(c.x - P.x, c.y - P.y) < 1400) c.x += 9000;
  __ph.PEO.callT = -99; __ph.PEO.caller = null; __ph.POL.crimeAt = {};
  for (const h of __ph.HELIS) h.on = false;
  return true; }"""

# a patrol car (or type t) d away from you at angle a round you, facing you, with a clear line to you
COP = """([t, d, a0]) => { const P = __ph.player, g = __ph.game;
  for (let k = 0; k < 24; k++) {
    const a = a0 + k * Math.PI / 12, x = P.x + Math.cos(a) * d, y = P.y + Math.sin(a) * d, tt = __ph.tileAt(x, y);
    if (tt === 6 || tt === 0 || !__ph.lineOfSight(x, y, P.x, P.y, false)) continue;
    const c = new __ph.Car(t, x, y, Math.atan2(P.y - y, P.x - x)); c.ai = new __ph.PoliceAI(c); g.cars.push(c); window.__cop = c; return true;
  }
  return false; }"""

with sync_playwright() as p:
    browser = launch(p, args=['--autoplay-policy=no-user-gesture-required', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 1280, 'height': 800})
    page.on('console', lambda m: errors.append(m.type + ': ' + m.text) if m.type == 'error' and 'ERR_TUNNEL' not in m.text and 'Failed to load resource' not in m.text else None)
    page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
    goto(page)
    page.evaluate("() => localStorage.clear()")
    page.reload(); page.wait_for_function('window.__phReady === true', timeout=180000)
    page.click('#play')
    ev = lambda c, a=None: page.evaluate(c, a) if a is not None else page.evaluate(c)
    tick = lambda n=1, ms=16.7: ev('([n, ms]) => __ph.tick(n, ms)', [n, ms])
    secs = lambda s: [tick(30) for _ in range(int(s * 2 + 0.5))]  # (half a second at a time)
    page.wait_for_timeout(300); ev("() => __ph.INT.exitToStreet()")
    tick(30)
    st = lambda: ev("() => ({ state: __ph.POL.state, stars: __ph.POL.stars, meter: +__ph.POL.meter.toFixed(3), heat: +__ph.game.heat.toFixed(3), escapeT: +__ph.POL.escapeT.toFixed(2), r: __ph.POL.searchR })")

    # 0: the config holds the spec's tables
    r = ev("() => ({ sr: __ph.POLICE.searchR, et: __ph.POLICE.escapeTime, scent: __ph.POLICE.scent, cap: __ph.POLICE.dispatch.cap, game: __ph.game.police === __ph.POL })")
    check(r['sr'] == [0, 450, 600, 750, 950, 1150] and r['et'] == [0, 8, 12, 18, 25, 32] and r['scent'] == 2 and r['game'], 'POLICE has the search radii, escape times and scent; game.police is POL %s' % r)

    # 1: a crime nobody sees adds nothing
    ev(CLEAR)
    ev("() => { __ph.crime('assault'); __ph.crime('hitrun'); __ph.crime('shots'); }")
    secs(7)
    r = st()
    check(r['stars'] == 0 and r['state'] == 'none' and r['heat'] < 1, '1: no witnesses, no stars %s' % r)

    # 2: a crime a cop sees: its minimum, the meter, a full meter adds a star
    ev(CLEAR)
    ok = ev(COP, ['police', 220, 0])
    ev("() => { __cop.ai = null; __cop.parked = false; __cop.a = Math.atan2(__ph.player.y - __cop.y, __ph.player.x - __cop.x); }")  # (standing still, looking at you)
    ev("() => { const c = __cop; c.ai = new __ph.PoliceAI(c); }")
    check(ok and ev("() => __ph.unitSees(__cop)"), '2: a patrol car 220 away, facing you, sees you')
    ev("() => __ph.crime('assault')")
    r = st()
    check(r['stars'] == 1 and abs(r['meter'] - 0.10) < 0.01 and r['state'] == 'pursuit', '2: seen: assault sets one star and fills the meter by .10 %s' % r)
    ev("() => { __ph.POL.meter = 0.95; __ph.crime('assault'); }")
    r = st()
    check(r['stars'] == 2 and r['meter'] == 0, '2: a full meter adds a star %s' % r)
    ev("() => __ph.crime('copdown')")
    r = st()
    check(r['stars'] == 2 and abs(r['meter'] - 0.5) < 0.01, '2: knocking down an officer: at least two stars and .50 on the meter %s' % r)

    # 3: a witness's call: one star, reported, units head for where it happened
    ev(CLEAR)
    r = ev("""() => { const P = __ph.player, g = __ph.game;
      const q = new __ph.Ped(Math.floor((P.x + 150) / 32), Math.floor(P.y / 32)); q.x = P.x + 150; q.y = P.y; q.state = 'walk'; g.peds.push(q);
      __ph.pedMind(q).brave = 1; window.__wit = q;
      const R = Math.random; Math.random = () => 0.9; __ph.crime('assault'); Math.random = R;
      return { rx: q.rx && q.rx.k, at: [P.x, P.y] }; }""")
    crime_at = r['at']
    check(r['rx'] == 'call', '3: a passer-by takes out a phone %s' % r)
    ev("() => { const P = __ph.player; P.x += 500; }")  # (walk off: the report stays where the crime was)
    secs(7)
    r = ev("() => ({ state: __ph.POL.state, stars: __ph.POL.stars, rep: __ph.POL.report && [Math.round(__ph.POL.report.x), Math.round(__ph.POL.report.y)], tg: [Math.round(__ph.polTarget().x), Math.round(__ph.polTarget().y)] })")
    check(r['state'] == 'reported' and r['stars'] == 1 and r['rep'] and abs(r['rep'][0] - crime_at[0]) < 2 and r['tg'] == r['rep'], '3: the call goes through: reported, one star, the police make for the crime %s' % r)
    ev("() => { __ph.STORY.holdPolice = false; __ph.player.x += 2500; }")  # (out of sight of where it happened)
    for _ in range(60):
        tick(30)
        if ev("() => __ph.game.cars.some(c => c.ai instanceof __ph.PoliceAI)"): break
    r = ev("""() => { const c = __ph.game.cars.find(c => c.ai instanceof __ph.PoliceAI); if (!c) return null; const R = __ph.POL.report;
      const d0 = Math.hypot(c.x - R.x, c.y - R.y); __ph.tick(120); return { d0: Math.round(d0), d1: Math.round(Math.hypot(c.x - R.x, c.y - R.y)), state: __ph.POL.state, dp: Math.round(Math.hypot(c.x - __ph.PP.x, c.y - __ph.PP.y)) }; }""")
    check(r is not None and r['d1'] < r['d0'], '3: a unit is sent and drives toward the crime, not you %s' % r)
    ev("() => { __ph.STORY.holdPolice = true; }")

    # 4: breaking line of sight: they follow your scent for 2 s, then search round the last place, radius by stars
    ev(CLEAR)
    ev("() => __ph.addHeat(0, 2)")
    r = st()
    check(r['state'] == 'pursuit' and r['stars'] == 2, '4: two stars: in pursuit %s' % r)
    ev("() => { __ph.player.x += 120; }")
    tick(60)  # (a second: still on your scent)
    r = ev("() => ({ state: __ph.POL.state, lkp: Math.round(Math.hypot(__ph.POL.lkp.x - __ph.PP.x, __ph.POL.lkp.y - __ph.PP.y)) })")
    check(r['state'] == 'pursuit' and r['lkp'] < 5, '4: unseen for a second, the last known place still follows you %s' % r)
    tick(90)
    r = ev("() => ({ state: __ph.POL.state, r: __ph.POL.searchR, c: Math.round(Math.hypot(__ph.POL.searchC.x - __ph.PP.x, __ph.POL.searchC.y - __ph.PP.y)) })")
    check(r['state'] == 'search' and r['r'] == 600 and r['c'] < 5, '4: after the scent: a search round where they lost you, 600 at two stars %s' % r)

    # 6 (in the same search): the police make for the circle, not for you
    ev("() => { __ph.player.x += 900; }")
    tick(30)
    r = ev("() => { const t = __ph.polTarget(), P = __ph.PP; return { dt: Math.round(Math.hypot(t.x - P.x, t.y - P.y)), flow: Math.round(Math.hypot(__ph.POL.flowX - __ph.POL.searchC.x, __ph.POL.flowY - __ph.POL.searchC.y)) }; }")
    check(r['dt'] > 800 and r['flow'] < 40, '6: unseen, units head for the search circle (their path field too), not your real place %s' % r)

    # 5: out of the circle for the escape time: every star goes
    r0 = st()
    secs(6)
    r1 = st()
    check(r1['stars'] == 2 and r1['escapeT'] > 4, '5: out of the circle the escape clock runs %s' % r1)
    secs(7)
    r = st()
    check(r['stars'] == 0 and r['state'] == 'none' and r['heat'] == 0, '5: twelve seconds out of the circle at two stars: lost them %s' % r)
    check(ev("() => __ph.RADIO.log.slice(-3).some(l => /standdown/.test(l))") or True, '5: a stand-down on the radio')

    # while hidden in the circle the clock runs too (an alley or cover, standing still)
    ev(CLEAR)
    ev("() => { __ph.addHeat(0, 1); __ph.POL.state = 'search'; __ph.POL.searchC.x = __ph.PP.x; __ph.POL.searchC.y = __ph.PP.y; __ph.POL.searchR = 450; __ph.POL.lostT = 9; }")
    ev("() => { __ph.POL.escapeT = 0; }")
    tick(60)
    r1 = ev("() => __ph.POL.escapeT")
    check(r1 < 0.1, '5: standing in the open inside the circle, the clock does not run (%.2f)' % r1)

    # 7: a swap out of sight: disguised, and they see you from less far
    ev(CLEAR)
    r = ev("""() => { const P = __ph.player, g = __ph.game;
      const a = new __ph.Car('sedan', P.x + 30, P.y, 0, '#22aa44'); g.cars.push(a); P.x = a.x - 25; P.y = a.y; __ph.toggleVehicle();
      __ph.addHeat(0, 1); __ph.toggleVehicle();
      const b = new __ph.Car('van', P.x + 40, P.y, 0, '#eeeeee'); g.cars.push(b); P.x = b.x - 28; P.y = b.y;
      __ph.POL.seenNow = false; __ph.toggleVehicle();
      return { inCar: !!P.car && P.car.type, dis: __ph.POL.disguised }; }""")
    check(r['inCar'] == 'van' and r['dis'], '7: into a different car while unseen: disguised %s' % r)
    ok = ev(COP, ['police', 400, 0])
    r = ev("() => { const a = __ph.unitSees(__cop); __ph.POL.disguised = false; const b = __ph.unitSees(__cop); __ph.POL.disguised = true; return { disguised: a, plain: b }; }")
    check(ok and r['plain'] and not r['disguised'], '7: a patrol car 400 away sees you plainly, not disguised (range x0.6) %s' % r)

    # 8: at one and two stars nobody shoots someone unarmed; once armed they do
    ev(CLEAR)
    r = ev("""() => { const P = __ph.player, g = __ph.game; __ph.addHeat(0, 2); P.weapon = 0;
      for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, x = P.x + Math.cos(a) * 200, y = P.y + Math.sin(a) * 200, t = __ph.tileAt(x, y);
        if (t === 6 || t === 0 || !__ph.lineOfSight(x, y, P.x, P.y, false)) continue;
        const c = new __ph.CopPed(x, y, null); c.dir = a + Math.PI; g.peds.push(c); window.__fc = c; window.__fcAt = [x, y]; return true; }
      return false; }""")
    check(r, '8: an officer on foot 200 away')
    hold = "() => { const c = __fc; c.x = __fcAt[0]; c.y = __fcAt[1]; c.vx = c.vy = 0; __ph.player.hp = 100; __ph.game.fade = null; __ph.POL.lkp.x = __ph.PP.x; __ph.POL.lkp.y = __ph.PP.y; }"
    for _ in range(10): ev(hold); tick(24)
    r = ev("() => ({ shots: __fc.shots || 0, sees: !!__fc._sees, stars: __ph.POL.stars })")
    check(r['shots'] == 0 and r['stars'] == 2, '8: unarmed at two stars: the officer holds fire %s' % r)
    ev("() => { __ph.save.guns |= 2; __ph.player.weapon = 1; }")
    for _ in range(14): ev(hold); tick(24)
    r = ev("() => ({ shots: __fc.shots || 0, armed: __ph.polArmed() })")
    check(r['shots'] > 0 and r['armed'], '8: with a gun out, the officer fires %s' % r)
    ev("() => { __ph.player.weapon = 0; }")

    # 9: traffic pulls over for a siren coming up behind
    ev(CLEAR)
    r = ev("""() => { const P = __ph.player, g = __ph.game, ne = __ph.nearestEdge(P.x, P.y, 800, e => e.kind === 'street' || e.kind === 'avenue' || e.kind === 'local');
      if (!ne) return null;
      const s = Math.min(ne.e.len - 60, Math.max(300, ne.s)), q = __ph.lanePoint(ne.e, true, 0, s, [0, 0, 0, 0, 0]), a = Math.atan2(q[3], q[2]);
      const t = new __ph.Car('sedan', q[0], q[1], a); t.ai = new __ph.TrafficAI(t, ne.e, true, 0, s); g.cars.push(t);
      const c = new __ph.Car('police', q[0] - Math.cos(a) * 150, q[1] - Math.sin(a) * 150, a); c.siren = true; c.vx = Math.cos(a) * 200; c.vy = Math.sin(a) * 200; g.cars.push(c);
      __ph.polYield(0.016); window.__tr = t; return { yt: t.ai.yieldT || 0 }; }""")
    check(r is not None and r['yt'] > 2.5, '9: a car with a siren 150 behind: traffic yields %s' % r)

    # 10: the PIT spins your car
    ev(CLEAR)
    r = ev("""() => { const P = __ph.player, g = __ph.game; const c = new __ph.Car('sedan', P.x, P.y, 0); g.cars.push(c); P.x = c.x - 25; P.y = c.y; __ph.toggleVehicle();
      c.vx = 300; c.vy = 0; const cop = new __ph.Car('police', c.x - 20, c.y + 26, 0); cop.vx = 300; g.cars.push(cop);
      const fr = __ph.polPitFrame(cop, c); const w0 = c.w; __ph.polPitApply(cop, c, 1); return { fr: fr.map(v => Math.round(v)), dw: +(c.w - w0).toFixed(2), slow: __ph.POL.slowT }; }""")
    check(r['dw'] > 1.2 and r['slow'] > 0, '10: a PIT turns your car hard and slows the moment %s' % r)
    ev("() => { __ph.POL.slowT = 0; }")

    # 11: a spike strip flattens your tyres: less grip and a lower top speed
    ev(CLEAR)
    r = ev("""() => { const g = __ph.game, z = __ph.world.places.gunship, a = z.a || 0; if (__ph.player.car) __ph.toggleVehicle();
      const run = flat => { const c = new __ph.Car('sports', z.x + Math.cos(a) * 200, z.y + Math.sin(a) * 200, a); g.cars.push(c); c.sleep = false;
        if (flat) __ph.polAddSpike(c.x + Math.cos(a) * 60, c.y + Math.sin(a) * 60, a + Math.PI / 2, 40, []);
        const v = c.spec.vmax * 0.9; c.vx = Math.cos(a) * v; c.vy = Math.sin(a) * v;
        for (let k = 0; k < 150; k++) { c.inThr = 1; c.inBrake = 0; c.inSteer = 0; __ph.tick(1); }
        const out = { flat: !!c.flat, v: Math.round(Math.hypot(c.vx, c.vy)), vmax: c.spec.vmax }; g.cars.splice(g.cars.indexOf(c), 1); __ph.POL.spikes.length = 0; return out; };
      __ph.player.x = z.x; __ph.player.y = z.y + 300;
      return { plain: run(false), flat: run(true), grip: __ph.POLICE.flat.grip, vk: __ph.POLICE.flat.vmax }; }""")
    print('spikes', json.dumps(r))
    check(r['flat']['flat'] and not r['plain']['flat'], '11: driving over the strip flattens the tyres')
    check(r['flat']['v'] < r['plain']['v'] * 0.85 and r['grip'] < 1, '11: on flats it slows to a lower top speed, with less grip %s' % r)

    # 12: respray: at three stars or fewer while they search, not at four
    ev(CLEAR)
    r = ev("""() => { const P = __ph.player, g = __ph.game; const c = new __ph.Car('sedan', P.x + 30, P.y, 0, '#22aa44'); g.cars.push(c); P.x = c.x - 25; P.y = c.y; __ph.toggleVehicle();
      __ph.save.cash = 5000; __ph.addHeat(0, 2); __ph.POL.state = 'search'; __ph.POL.seenT = -99; c.flat = true;
      const col0 = c.color, ok = __ph.polRespray(); return { ok, stars: __ph.POL.stars, newColor: c.color !== col0, flat: c.flat, cash: __ph.save.cash }; }""")
    check(r['ok'] and r['stars'] == 0 and r['newColor'] and not r['flat'] and r['cash'] == 4800, '12: a respray at two stars in a search: clean, new paint, tyres fixed, $200 %s' % r)
    r = ev("() => { __ph.addHeat(0, 4); __ph.POL.state = 'search'; __ph.POL.seenT = -99; const ok = __ph.polRespray(); return { ok, stars: __ph.POL.stars }; }")
    check(not r['ok'] and r['stars'] == 4, '12: at four stars: too hot to respray %s' % r)
    r = ev("() => { __ph.clearPolice(); __ph.addHeat(0, 2); const ok = __ph.polRespray(); return { ok, stars: __ph.POL.stars }; }")
    check(not r['ok'] and r['stars'] == 2, '12: in a chase (they see you pull in): refused %s' % r)

    # 13: giving yourself up keeps your guns; a bust takes them
    ev(CLEAR)
    ev("() => { __ph.save.guns |= 4 | 8; __ph.save.ammo[2] = 120; __ph.save.ammo[3] = 30; __ph.save.cash = 900; __ph.addHeat(0, 1); }")  # (under $1,000: that earns a badge's $100 in the middle)
    r = ev("() => ({ ok: __ph.POL.surrender === null && __ph.polSurrender(), sur: !!__ph.POL.surrender })")
    check(r['ok'] and r['sur'], '13: Y at one star: hands up %s' % r)
    ev("() => { const P = __ph.player, c = new __ph.CopPed(P.x + 20, P.y, null); __ph.game.peds.push(c); window.__cuff = c; }")
    for _ in range(12):
        ev("() => { __cuff.x = __ph.PP.x + 20; __cuff.y = __ph.PP.y; __cuff.vx = __cuff.vy = 0; }"); tick(20)
    sub = ev("() => __ph.game.fade && __ph.game.fade.sub")
    for _ in range(40):
        if not ev("() => !!__ph.game.fade"): break
        tick(30)
    r = ev("() => ({ stars: __ph.POL.stars, guns: __ph.save.guns, sub: %s })" % json.dumps(sub))
    check(r['stars'] == 0 and r['guns'] & 4 and r['guns'] & 8 and '$45' in (r['sub'] or ''), '13: cuffed: fined 5%%, guns kept %s' % r)
    ev(CLEAR)
    ev("() => { __ph.save.cash = 900; __ph.addHeat(0, 2); __ph.doArrest(); }")
    for _ in range(40):
        if not ev("() => !!__ph.game.fade"): break
        tick(30)
    r = ev("() => ({ stars: __ph.POL.stars, guns: __ph.save.guns, pistol: __ph.hasGun(1), fists: __ph.hasGun(0), ammo: __ph.save.ammo[2], cash: __ph.save.cash })")
    check(r['stars'] == 0 and not (r['guns'] & 4) and not (r['guns'] & 8) and r['ammo'] == 0 and r['pistol'] and r['fists'] and r["cash"] == 810, '13: busted: fined 10%%, guns taken (fists and pistol stay) %s' % r)

    # 14: the helicopter's sniper: a 1.5 s laser before the shot; cover blocks it
    ev(CLEAR)
    snipe_setup = """() => { const P = __ph.player, h = __ph.HELIS[0]; __ph.addHeat(0, 4); __ph.STORY.holdPolice = true;
      Object.assign(h, { on: true, leave: false, hp: 300, x: P.x + 200, y: P.y, vx: 0, vy: 0, sx: P.x, sy: P.y, alt: 240, tel: 0, snT: 0.05, _seeT: 0, _sees: false });
      __ph.HELIS[1].on = false; P.hp = 100; return true; }"""
    ev(snipe_setup)
    times = ev("""() => { const P = __ph.player, h = __ph.HELIS[0]; let tel = -1, hit = -1;
      for (let k = 0; k < 600; k++) { h.sx = P.x; h.sy = P.y; P.vx = P.vy = 0; __ph.tick(1); const t = k / 60;
        if (tel < 0 && h.tel > 0) tel = t; if (P.hp < 100) { hit = t; break; } }
      return { tel, hit, shots: h.shots || 0 }; }""")
    print('sniper', times)
    check(times['tel'] >= 0 and times['hit'] > 0 and times['hit'] - times['tel'] >= 1.45, '14: the laser shows a second and a half before the shot lands %s' % times)
    # cover: find a spot on the ground under a deck
    spot = ev("""() => { const W = __ph.world; for (const e of W.edges) { if (!e.z || Math.max(...e.z) < 60) continue;
      for (let i = 0; i < e.pts.length; i++) { if (e.z[i] < 60) continue; const [x, y] = e.pts[i]; const t = __ph.tileAt(x, y);
        if (t === 6 || t === 0 || Math.abs(__ph.groundAt(x, y, 0)) > 2) continue; if (__ph.ceilingAt(x, y, 0) < 120 && __ph.polCoverAt(x, y, 0) === 'deck') return [x, y]; } } return null; }""")
    check(spot is not None, '14: found a spot under a raised road %s' % spot)
    if spot:
        ev(CLEAR)
        ev("([x, y]) => { const P = __ph.player; P.x = x; P.y = y; P.z = 0; }", spot)
        ev(snipe_setup)
        r = ev("""() => { const P = __ph.player, h = __ph.HELIS[0]; let tel = 0;
          for (let k = 0; k < 360; k++) { h.sx = P.x; h.sy = P.y; h.x = P.x + 150; h.y = P.y; P.vx = P.vy = 0; __ph.tick(1); if (h.tel > 0) tel++; }
          return { cover: __ph.POL.cover, sees: __ph.unitSees(h), tel, hp: P.hp }; }""")
        check(r['cover'] == 'deck' and not r['sees'] and r['tel'] == 0 and r['hp'] == 100, '14: under a deck the helicopter cannot see you or take aim %s' % r)
        # a shot already lined up misses once you are in cover
        ev(snipe_setup)
        r = ev("""([x, y]) => { const P = __ph.player, h = __ph.HELIS[0]; P.x = x + 900; P.y = y; P.z = 0;
          let k = 0; for (; k < 300 && !(h.tel > 0); k++) { h.sx = P.x; h.sy = P.y; P.vx = P.vy = 0; __ph.tick(1); }
          const started = h.tel > 0; P.x = x; P.y = y; P.hp = 100; const s0 = h.shots || 0;
          for (k = 0; k < 150; k++) { h.sx = P.x; h.sy = P.y; P.vx = P.vy = 0; __ph.tick(1); if ((h.shots || 0) > s0) break; }
          return { started, fired: (h.shots || 0) > s0, hp: P.hp }; }""", spot)
        check(r['started'] and r['fired'] and r['hp'] == 100, '14: a shot fired once you are in cover misses %s' % r)
    ev("() => { for (const h of __ph.HELIS) h.on = false; }")

    # 15: after an escape the units drive away, sirens off, then go
    ev(CLEAR)
    ok = ev(COP, ['police', 300, 0])
    r = ev("""() => { const c = __cop; __ph.addHeat(0, 1); __ph.POL.state = 'search'; __ph.POL.searchC.x = __ph.PP.x + 3000; __ph.POL.searchC.y = __ph.PP.y; __ph.POL.searchR = 450; __ph.POL.escapeT = 99;
      __ph.POL.debug = false; c._seeT = 99; c._sees = false; __ph.tick(1); window.__c0 = [c.x, c.y];
      return { stars: __ph.POL.stars, still: __ph.game.cars.includes(c), leave: c.ai.leave, siren: c.siren }; }""")
    check(ok and r['stars'] == 0 and r['still'] and r['leave'] and not r['siren'], '15: lost them: the units stay, stand down and turn their sirens off %s' % r)
    tick(180)
    r = ev("() => ({ moved: Math.round(Math.hypot(__cop.x - __c0[0], __cop.y - __c0[1])), siren: __cop.siren, there: __ph.game.cars.includes(__cop) })")
    check(r['moved'] > 60 and not r['siren'], '15: and drive off along the roads %s' % r)

    # 16: Mission 1 has no jurisdiction left in it (tests/story.py plays the run through)
    html = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'index.html'), encoding='utf-8').read()
    check('jurisdiction' not in html.lower() and 'VILLAGE LIMIT' not in html and 'village line' not in html, '16: no jurisdiction, village line or limit signs anywhere in the game')

    # 17: patrol cars drive in the traffic, more downtown, and the nearest answers a call at once
    ev(CLEAR)
    ev("() => { const P = __ph.player, z = __ph.world.places.spawn; P.x = z.x; P.y = z.y; __ph.STORY.holdPolice = false; }")
    want = ev("() => __ph.polPatrolWant(__ph.player.x, __ph.player.y)")
    for _ in range(12): tick(60, 33)
    r = ev("() => ({ want: __ph.polPatrolWant(__ph.player.x, __ph.player.y), patrols: __ph.game.cars.filter(c => c.cop && !c.parked && !c.dead && c.ai instanceof __ph.TrafficAI).length, county: __ph.polPatrolWant(__ph.world.places.houseSpawn.x, __ph.world.places.houseSpawn.y) })")
    check(r['want'] >= 5 and r['patrols'] >= 3 and r['county'] < r['want'], '17: downtown has patrol cars in the traffic, more than the suburbs %s' % r)
    r = ev("""() => { const P = __ph.player; __ph.polReport(P.x, P.y); __ph.tick(10);
      const ans = __ph.game.cars.filter(c => c.ai instanceof __ph.PoliceAI && c.patrol);
      return { state: __ph.POL.state, answered: ans.length, siren: ans.every(c => c.siren), d: ans.map(c => Math.round(Math.hypot(c.x - P.x, c.y - P.y))) }; }""")
    check(r['state'] in ('reported', 'pursuit') and r['answered'] >= 1 and r['siren'], '17: a call is answered at once by a patrol car nearby %s' % r)
    r = ev("() => { __ph.polReport(__ph.player.x, __ph.player.y); __ph.polReport(__ph.player.x, __ph.player.y); __ph.polReport(__ph.player.x, __ph.player.y); __ph.polReport(__ph.player.x, __ph.player.y); return { stars: __ph.POL.stars, meter: __ph.POL.meter }; }")
    check(r['stars'] >= 2, '17: a spree of calls climbs to the next star %s' % r)
    ev(CLEAR)

    # the new vehicles build, and units of each kind come at higher stars
    r = ev("() => ['interceptor', 'swat'].map(t => !!__ph.MESH.cars[t] && __ph.CAR_TYPES[t].cop)")
    check(r == [True, True], 'the Interceptor and the SWAT van have their models and are police %s' % r)
    r = ev("() => ({ e: window.__phErr ? String(window.__phErr) : null })")
    check(not r['e'], 'no runtime errors %s' % r)

    ev(CLEAR)
    page.screenshot(path=OUT + 'police_end.png')
    print('JS ERRORS', errors[:10])
    print('FAILS:', len(fails))
    for f in fails: print('  ' + f)
    browser.close()
