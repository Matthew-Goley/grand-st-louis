import json, time, random
from playwright.sync_api import sync_playwright

from common import URL, OUT, launch, goto
errors = []
fails = []

def check(cond, msg, info=None):
    print(('PASS ' if cond else 'FAIL ') + msg + ('' if info is None else ' ' + json.dumps(info)))
    if not cond: fails.append(msg)

NAN_CHECK = """() => {
  const bad = [];
  const g = __ph.game;
  for (const c of g.cars) for (const k of ['x','y','vx','vy','a','w','z','health']) if (!Number.isFinite(c[k])) bad.push('car.' + k);
  for (const p of g.peds) for (const k of ['x','y','vx','vy','dir']) if (!Number.isFinite(p[k])) bad.push('ped.' + k + ':' + p.state);
  for (const k of ['x','y','vx','vy']) if (!Number.isFinite(__ph.player[k])) bad.push('player.' + k);
  for (const k of ['x','y','z','F']) if (!Number.isFinite(__ph.cam[k])) bad.push('cam.' + k);
  if (!Number.isFinite(g.heat) || !Number.isFinite(g.boost) || !Number.isFinite(__ph.save.cash)) bad.push('state');
  return { bad: bad.slice(0, 10), err: window.__phErr || null };
}"""

def nan_ok(page, label):
    r = page.evaluate(NAN_CHECK)
    check(not r['bad'] and not r['err'], label + ' no NaN/errors ' + json.dumps(r))

with sync_playwright() as p:
    browser = launch(p, args=['--autoplay-policy=no-user-gesture-required', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 1280, 'height': 800})
    # 'GPU stall due to ReadPixels' is the headless browser copying each WebGL frame back for its software
    # display, not the game reading pixels; it is a performance note, not an error
    page.on('console', lambda m: errors.append(m.type + ': ' + m.text) if m.type in ('error', 'warning') and 'ERR_TUNNEL' not in m.text and 'Failed to load resource' not in m.text and 'GPU stall due to ReadPixels' not in m.text else None)
    page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
    goto(page)
    page.wait_for_timeout(1500)
    ev = lambda c: page.evaluate(c)
    on = lambda i: ev("() => document.getElementById('%s').classList.contains('on')" % i)
    # ---- title screen menus ----
    page.click('#setb'); page.wait_for_timeout(150)
    check(on('settings') and not on('title'), 'Settings opens from the title screen')
    page.click('#spdb'); page.wait_for_timeout(100)
    st = ev("() => JSON.parse(localStorage.getItem('port-halcyon-save-v1-set') || '{}')")
    check(st.get('spd') == 0, 'a changed setting is saved (%s)' % st)
    page.click('#spdb'); page.click('#setback'); page.wait_for_timeout(150)
    check(on('title') and not on('settings'), 'Back returns from Settings to the title screen')
    page.click('#ctlb'); page.wait_for_timeout(150)
    check(on('controls') and ev("() => document.querySelectorAll('#controls kbd').length") > 10, 'Controls lists the keys')
    page.keyboard.press('Escape'); page.wait_for_timeout(150)
    check(on('title') and not on('controls') and ev("() => __ph.game.state") == 'title', 'Esc closes Controls back to the title screen')
    page.click('#play')
    page.wait_for_timeout(500)
    ev("() => __ph.pauseGame()"); page.click('#psetb'); page.wait_for_timeout(150)
    check(on('settings') and not on('pause'), 'Settings opens from the pause menu')
    page.click('#setback'); page.wait_for_timeout(150)
    check(on('pause'), 'Back returns to the pause menu')
    ev("() => __ph.resumeGame()")

    # ---- traffic & pedestrian health (player stands still) ----
    samples = []
    for k in range(20):
        page.wait_for_timeout(1000)
        samples.append(ev("""() => { const g = __ph.game; const tr = g.cars.filter(c => c.ai && c.ai.constructor.name === 'TrafficAI');
          const moving = tr.filter(c => c.speed > 25).length, lost = tr.filter(c => c.ai.lost).length, crashed = tr.filter(c => c.ai.crashT > 0).length;
          const off = tr.filter(c => { const t = __ph.world.tiles[Math.floor(c.y/32)*Math.round(Math.sqrt(__ph.world.tiles.length)) + Math.floor(c.x/32)]; return t === 6 || (t === 0 && c.z < 2); }).length; // (a car up on a bridge deck over the water is fine)
          const st = {}; for (const p of g.peds) st[p.state] = (st[p.state] || 0) + 1;
          return { n: tr.length, moving, lost, crashed, off, peds: g.peds.length, st }; }"""))
    print('traffic samples', json.dumps(samples[::4]))
    avg_moving = sum(s['moving'] / max(1, s['n']) for s in samples) / len(samples)
    check(avg_moving > 0.5, 'traffic mostly moving (avg %.2f)' % avg_moving)
    check(max(s['lost'] for s in samples) <= 3, 'few lost traffic cars')
    check(max(s['off'] for s in samples) == 0, 'no traffic inside buildings or water')
    check(samples[-1]['peds'] > 20, 'pedestrians present')
    nan_ok(page, 'traffic soak')
    page.screenshot(path=OUT + '10_traffic.png')

    # ---- courier job ----
    ev("""() => { const c = __ph.game.cars.find(c => c.color === '#ff6a1f'); __ph.player.x = c.x - 28; __ph.player.y = c.y; }""")
    page.wait_for_timeout(200); page.keyboard.press('e'); page.wait_for_timeout(200)
    check(ev("() => !!__ph.player.car"), 'entered the start car')
    cash0 = ev("() => __ph.save.cash")
    ev("""() => { const m = __ph.game.markers.find(m => m.type === 'courier'); const c = __ph.player.car; c.x = m.x; c.y = m.y; c.vx = c.vy = 0; c.sleep = false; }""")
    page.wait_for_timeout(400)
    j = ev("() => __ph.game.job && { type: __ph.game.job.type, time: __ph.game.job.time, tx: __ph.game.job.tx }")
    check(bool(j) and j['type'] == 'courier', 'courier job started ' + json.dumps(j))
    page.screenshot(path=OUT + '11_job.png')
    ev("""() => { const J = __ph.game.job; const c = __ph.player.car; c.x = J.tx; c.y = J.ty; c.vx = c.vy = 0; }""")
    page.wait_for_timeout(400)
    cash1 = ev("() => __ph.save.cash")
    check(ev("() => __ph.game.job === null") and cash1 > cash0, 'courier job completed, cash %d -> %d' % (cash0, cash1))

    # ---- race job ----
    page.wait_for_timeout(2500)
    ev("""() => { __ph.refillMarkers(); const m = __ph.game.markers.find(m => m.type === 'race'); const c = __ph.player.car; c.x = m.x; c.y = m.y; c.vx = c.vy = 0; }""")
    page.wait_for_timeout(400)
    n = ev("() => __ph.game.job && __ph.game.job.type === 'race' ? __ph.game.job.cps.length : 0")
    check(n >= 5, 'race started with %d checkpoints' % n)
    for k in range(n):
        ev("""() => { const J = __ph.game.job; if (!J) return; const c = __ph.player.car; c.x = J.tx; c.y = J.ty; c.vx = c.vy = 0; }""")
        page.wait_for_timeout(150)
    check(ev("() => __ph.game.job === null"), 'race completed')

    # ---- getaway job ----
    page.wait_for_timeout(2500)
    ev("""() => { __ph.refillMarkers(); const m = __ph.game.markers.find(m => m.type === 'getaway'); const c = __ph.player.car; c.x = m.x; c.y = m.y; c.vx = c.vy = 0; }""")
    page.wait_for_timeout(300)
    ev("""() => { const J = __ph.game.job; const c = __ph.player.car; c.x = J.tx; c.y = J.ty; c.vx = c.vy = 0; }""")
    page.wait_for_timeout(3000)
    g1 = ev("() => ({ stage: __ph.game.job && __ph.game.job.stage, heat: __ph.game.heat })")
    check(g1['stage'] == 1 and g1['heat'] >= 3, 'getaway pickup done, heat up ' + json.dumps(g1))
    page.screenshot(path=OUT + '12_getaway.png')
    ev("""() => { __ph.clearPolice(); __ph.player.hp = 100; __ph.game.heat = 0.5; const J = __ph.game.job; const c = __ph.player.car; c.x = J.tx; c.y = J.ty; c.vx = c.vy = 0; }""")
    page.wait_for_timeout(500)
    gs = ev("() => ({ job: !!__ph.game.job, inCar: !!__ph.player.car, heat: __ph.game.heat, fade: __ph.game.fade && __ph.game.fade.title })")
    check(not gs['job'], 'getaway completed after losing heat ' + json.dumps(gs))
    page.wait_for_timeout(3000)
    ev("() => { __ph.game.heat = 0; }")

    # ---- shop ----
    ev("""() => { __ph.save.cash = 6000; const s = __ph.world.places.shop; const c = __ph.player.car; c.health = 40; c.x = s.x + 200; c.y = s.y; c.vx = c.vy = 0; }""")
    page.wait_for_timeout(300)
    ev("""() => { const s = __ph.world.places.shop; const c = __ph.player.car; c.x = s.x; c.y = s.y; }""")
    page.wait_for_timeout(400)
    check(ev("() => __ph.game.state") == 'shop', 'shop opened by driving in')
    page.screenshot(path=OUT + '13_shop.png')
    page.keyboard.press('1'); page.wait_for_timeout(100)
    page.keyboard.press('2'); page.wait_for_timeout(100)
    page.click('#buy3'); page.wait_for_timeout(100)
    r = ev("() => ({ hp: __ph.player.car.health, max: __ph.player.car.maxHp, eng: __ph.save.eng, tire: __ph.save.tire, armor: __ph.save.armor, cash: __ph.save.cash })")
    check(r['hp'] == r['max'] and r['eng'] == 1 and r['armor'] == 1, 'shop purchases applied ' + json.dumps(r))
    page.keyboard.press('Escape'); page.wait_for_timeout(200)
    check(ev("() => __ph.game.state") == 'play', 'left the shop')

    # ---- stunt jump ----
    ev("""() => { const r = __ph.world.ramps[0]; const c = __ph.player.car; const ca = Math.cos(r.a), sa = Math.sin(r.a); c.x = r.x - ca * 120; c.y = r.y - sa * 120; c.a = r.a; c.vx = ca * 420; c.vy = sa * 420; c.w = 0; c.z = 0; c.vz = 0; window.__maxZ = 0; }""")
    for k in range(12):
        page.wait_for_timeout(100)
        ev("() => { window.__maxZ = Math.max(window.__maxZ, __ph.player.car ? __ph.player.car.z : 0); }")
    page.wait_for_timeout(1200)
    mz = ev("() => window.__maxZ")
    check(mz > 20, 'car got airborne off a ramp (max z %.0f)' % mz)
    print('jumps found', ev("() => __ph.save.jumps"))
    nan_ok(page, 'after jump')

    # ---- explosion / knockout ----
    ev("() => { const c = __ph.player.car; c.damage(999); }")
    page.wait_for_timeout(1500)
    page.screenshot(path=OUT + '14_fire.png')
    page.wait_for_timeout(5500)
    # you wake at the nearest of the map's hospitals
    k = ev("() => ({ fade: !!__ph.game.fade, inCar: !!__ph.player.car, px: __ph.player.x, py: __ph.player.y, d: Math.min(...__ph.world.places.hospitals.map(h => Math.hypot(h.x - __ph.player.x, h.y - __ph.player.y))) })")
    check(not k['inCar'] and k['d'] < 5, 'knocked out and sent to hospital ' + json.dumps(k))
    page.wait_for_timeout(2500)

    # ---- arrest on foot ----
    ev("() => { __ph.addHeat(2.2); }")
    # police now take about 12 s to arrive at two stars, then officers walk in
    t0 = time.time(); arrested = False
    while time.time() - t0 < 45:
        page.wait_for_timeout(1000)
        st = ev("() => ({ fade: __ph.game.fade && __ph.game.fade.title, heat: __ph.game.heat, arrest: __ph.game.arrest, px: __ph.player.x, py: __ph.player.y, pol: __ph.world.places.police })")
        if st['fade'] == 'Arrested': arrested = True; break
    page.screenshot(path=OUT + '15_arrest.png')
    check(arrested, 'arrested on foot within 45 s ' + json.dumps(st))
    page.wait_for_timeout(3000)
    nan_ok(page, 'after arrest')
    # in a car the police cannot arrest you, however close they get
    ev("""() => { const g = __ph.game, P = __ph.player; __ph.clearPolice(); g.fade = null;
      const c = new __ph.Car('sedan', P.x + 30, P.y, 0); g.cars.push(c); P.x = c.x; P.y = c.y; __ph.enterCar ? __ph.enterCar(c) : null; }""")
    page.wait_for_timeout(200)
    if not ev("() => !!__ph.player.car"):
        page.keyboard.press('e'); page.wait_for_timeout(300)
    # at one to three stars the officers get out, pull you from a stopped car and cuff you
    ev("""() => { const P = __ph.PP, g = __ph.game; __ph.addHeat(0, 2.2); for (let k = 0; k < 2; k++) { const c = new __ph.Car('police', P.x + 40 + k * 10, P.y + 30, 0); c.ai = new __ph.PoliceAI(c); g.cars.push(c); } }""")
    # step the game by hand (half a second a time, up to 30 s of game time) so a slow test machine cannot run out the clock; it takes 5 to 15 s
    pulled = False
    for k in range(60):
        ev("() => __ph.tick(30)"); page.wait_for_timeout(50)
        if not ev("() => !!__ph.player.car"): pulled = True; break
    check(pulled, 'at two stars officers pull you out of a stopped car', None if pulled else ev("""() => { const P = __ph.PP, g = __ph.game; return { heat: g.heat, fade: g.fade && g.fade.title, p: [Math.round(P.x), Math.round(P.y)], v: __ph.player.car && Math.round(Math.hypot(__ph.player.car.vx, __ph.player.car.vy)),
      cops: g.cars.filter(c => c.type === 'police').map(c => [Math.round(c.x - P.x), Math.round(c.y - P.y), c.dead ? 'dead' : '', c.crew]), foot: (__ph.footCops || []).length }; }"""))
    page.wait_for_timeout(3000)
    # at four stars and up they shoot instead: in a car they cannot arrest you, however close they get
    ev("""() => { const g = __ph.game, P = __ph.player; __ph.clearPolice(); g.fade = null; g.arrest = 0; g.heat = 0; P.down = 0; P.hp = 100;
      if (!P.car) { const c = new __ph.Car('sedan', P.x + 30, P.y, 0); c.health = c.maxHp = 1e5; g.cars.push(c); P.x = c.x; P.y = c.y; } }""")
    page.wait_for_timeout(200)
    if not ev("() => !!__ph.player.car"):
        page.keyboard.press('e'); page.wait_for_timeout(300)
    ev("""() => { const P = __ph.PP, g = __ph.game; if (__ph.player.car) { __ph.player.car.health = __ph.player.car.maxHp = 1e5; } __ph.addHeat(0, 4.2); for (let k = 0; k < 2; k++) { const c = new __ph.Car('police', P.x + 40 + k * 10, P.y + 30, 0); c.ai = new __ph.PoliceAI(c); g.cars.push(c); } }""")
    page.wait_for_timeout(4000)
    st = ev("() => ({ inCar: !!__ph.player.car, fade: __ph.game.fade && __ph.game.fade.title, arrest: __ph.game.arrest })")
    check(st['inCar'] and st['fade'] != 'Arrested' and st['arrest'] == 0, 'no arrest while sitting in a car at four stars ' + json.dumps(st))
    ev("() => { __ph.clearPolice(); }")

    # ---- random driving soak ----
    ev("""() => { let best = null, bd = 1e9; for (const c of __ph.game.cars) { if (c.dead || c.ai) continue; const d = Math.hypot(c.x - __ph.player.x, c.y - __ph.player.y); if (d < bd) { bd = d; best = c; } } if (best) { __ph.player.x = best.x - best.wid; __ph.player.y = best.y; } }""")
    page.wait_for_timeout(200); page.keyboard.press('e'); page.wait_for_timeout(200)
    if not ev("() => !!__ph.player.car"):
        ev("""() => { let c = __ph.game.cars.find(c => !c.dead && !c.ai); if (!c) { c = new __ph.Car('sedan', __ph.player.x + 40, __ph.player.y, 0); c.parked = true; __ph.game.cars.push(c); } __ph.player.x = c.x; __ph.player.y = c.y - c.wid; }""")
        page.wait_for_timeout(200); page.keyboard.press('e'); page.wait_for_timeout(200)
    check(ev("() => !!__ph.player.car"), 'got a car for the soak test')
    keys = ['w', 'a', 'd', 's', 'Space', 'Shift']
    random.seed(7)
    held = set()
    t0 = time.time()
    while time.time() - t0 < 35:
        k = random.choice(keys)
        if k in held: page.keyboard.up(k); held.discard(k)
        else: page.keyboard.down(k); held.add(k)
        if 'w' not in held and random.random() < 0.5: page.keyboard.down('w'); held.add('w')
        if random.random() < 0.03: ev("() => __ph.addHeat(1.2)")
        page.wait_for_timeout(random.randint(80, 400))
    for k in list(held): page.keyboard.up(k)
    nan_ok(page, 'random soak')
    page.screenshot(path=OUT + '16_soak.png')
    print('soak state', ev("() => ({ cars: __ph.game.cars.length, peds: __ph.game.peds.length, parts: __ph.parts.length, heat: __ph.game.heat, cash: __ph.save.cash, inCar: !!__ph.player.car })"))

    # ---- garage: drive a car home to keep it, then take it out again ----
    ev("""() => { const g = __ph.game, P = __ph.player, s = __ph.world.places.startCar; __ph.clearPolice(); g.fade = null;
      if (P.car) __ph.toggleVehicle();
      // (somewhere open near home: the first spot out from the driveway that is road, paving or grass)
      let q = [s.x + 420, s.y + 420]; for (let r = 300; r < 900; r += 40) { const pts = [[r, r], [r, 0], [0, r], [-r, 0], [0, -r]].map(([dx, dy]) => [s.x + dx, s.y + dy]).filter(([x, y]) => [2, 3, 4, 5].includes(__ph.tileAt(x, y)) && [2, 3, 4, 5].includes(__ph.tileAt(x - 25, y))); if (pts.length) { q = pts[0]; break; } }
      const c = new __ph.Car('sedan', q[0], q[1], 0, '#2fae5f'); g.cars.push(c); window.__gc = c; window.__g0 = __ph.save.garage.length;
      P.x = c.x - 25; P.y = c.y; }""")
    page.wait_for_timeout(200); page.keyboard.press('e'); page.wait_for_timeout(400)
    ev("() => { const s = __ph.world.places.startCar, c = __gc; c.x = s.x + 12; c.y = s.y + 12; c.vx = c.vy = 0; }")
    page.wait_for_timeout(2500)
    st = ev("() => ({ n: __ph.save.garage.length, n0: __g0, inCar: !!__ph.player.car, gone: !__ph.game.cars.includes(__gc), saved: JSON.parse(localStorage.getItem('port-halcyon-save-v1')).garage.length })")
    check(st['n'] == st['n0'] + 1 and st['gone'] and not st['inCar'] and st['saved'] == st['n'], 'a car driven home and stopped goes into the garage ' + json.dumps(st))
    # (stored damaged, with $500 in the bank: taking it out services it to full health for its fee)
    page.evaluate("(n) => { __ph.save.garage[n - 1].h = 0.4; __ph.save.cash = 500; }", st['n'])
    page.keyboard.press('i'); page.wait_for_timeout(200)
    check(ev("() => __ph.game.state") == 'garage', 'I opens the garage')
    page.click('#gatake' + str(st['n'] - 1)); page.wait_for_timeout(300)
    st = page.evaluate("(n) => { const s = __ph.world.places.startCar, c = __ph.game.startCar; return { state: __ph.game.state, type: c && c.type, color: c && c.color, d: c ? Math.round(Math.hypot(c.x - s.x, c.y - s.y)) : -1, hp: c && c.health, max: c && c.maxHp, cash: __ph.save.cash, fee: __ph.garageFee('sedan') }; }", st['n'])
    check(st['state'] == 'play' and st['type'] == 'sedan' and st['color'] == '#2fae5f' and st['d'] < 5, 'taking it out at home puts it on the driveway ' + json.dumps(st))
    check(st['hp'] == st['max'] and st['cash'] == 500 - st['fee'] and 20 <= st['fee'] <= 100, 'it comes out at full health for its fee (%s) ' % st['fee'] + json.dumps(st))
    fees = ev("() => ({ cheap: __ph.garageFee('compact'), dear: __ph.garageFee('chiron'), top: Math.max(...Object.keys(__ph.CAR_SHOP).map(t => __ph.garageFee(t))) })")
    check(fees['cheap'] < fees['dear'] and fees['top'] <= 100, 'dearer cars cost more to take out, never over $100 ' + json.dumps(fees))

    # ---- on foot: Space is a small hop that does no harm ----
    ev("() => { const P = __ph.player, s = __ph.world.places.spawn; if (P.car) __ph.toggleVehicle(); __ph.game.fade = null; P.x = s.x; P.y = s.y; P.z = 0; P.vz = 0; P.down = 0; P.hp = 100; window.__peak = 0; window.__pk = setInterval(() => { window.__peak = Math.max(window.__peak, __ph.player.z); }, 16); }")
    page.wait_for_timeout(200); page.keyboard.press('Space'); page.wait_for_timeout(900)
    st = ev("() => { clearInterval(__pk); return { peak: __peak, z: __ph.player.z, hp: __ph.player.hp }; }")
    check(8 < st['peak'] < 40 and st['z'] < 1 and st['hp'] == 100, 'Space jumps a little on foot ' + json.dumps(st))

    # ---- the Cessna at Creve Coeur Airport: board it, take off, then jump out and fall ----
    ev("""() => { const P = __ph.player, g = __ph.game, p = g.planes[0], A = __ph.world.places.airport; window.__pl = p;
      P.x = p.x + 30; P.y = p.y; P.z = 0; }""")
    page.wait_for_timeout(200); page.keyboard.press('e'); page.wait_for_timeout(300)
    check(ev("() => __ph.player.plane === __pl"), 'E boards the Cessna')
    ev("""() => { const p = __pl, A = __ph.world.places.airport; p.x = A.c[0] - A.ca * (A.len / 2 - 120); p.y = A.c[1] - A.sa * (A.len / 2 - 120); p.a = A.a; p.v = 0; }""")
    page.keyboard.down('w'); page.wait_for_timeout(3500); page.keyboard.up('w')
    page.keyboard.down('ArrowUp')
    for k in range(40):
        page.wait_for_timeout(250)
        if ev("() => __pl.z > 60"): break
    page.keyboard.up('ArrowUp')
    st = ev("() => ({ z: __pl.z, v: __pl.v, air: __pl.air, dead: __pl.dead })")
    check(st['air'] and st['z'] > 60 and not st['dead'], 'the Cessna takes off and climbs ' + json.dumps(st))
    ev("() => { __pl.z = 400; __pl.pitch = 0; }")
    page.keyboard.press('e'); page.wait_for_timeout(200)
    check(ev("() => !__ph.player.plane && __ph.player.z > 100"), 'E in the air jumps out')
    for k in range(30):
        page.wait_for_timeout(200)
        if ev("() => !!__ph.game.fade"): break
    check(ev("() => __ph.game.fade && __ph.game.fade.title") == 'Knocked out', 'falling from the plane knocks you out')
    page.wait_for_timeout(3000)

    # ---- frame timing ----
    ft = ev("""() => new Promise(res => { const ts = []; let last = performance.now(); const f = (t) => { ts.push(t - last); last = t; if (ts.length < 180) requestAnimationFrame(f); else { ts.sort((a,b)=>a-b); res({ median: ts[90], p95: ts[171], max: ts[179] }); } }; requestAnimationFrame(f); })""")
    print('frame timing ms (headless, software GL)', ft)
    browser.close()

print('JS ERRORS:', len(errors))
for e in errors[:30]: print('  ', e)
print('FAILS:', len(fails))
for f in fails: print('  ', f)
