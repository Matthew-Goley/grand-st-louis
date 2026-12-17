import json
from playwright.sync_api import sync_playwright

from common import URL, OUT, launch, goto
errors, fails = [], []

def check(cond, msg):
    print(('PASS ' if cond else 'FAIL ') + msg)
    if not cond: fails.append(msg)

NAN_CHECK = """() => {
  const bad = [], g = __ph.game;
  for (const c of g.cars) for (const k of ['x','y','vx','vy','a','w','z','health']) if (!Number.isFinite(c[k])) bad.push('car.' + k + ':' + c.type);
  for (const p of g.peds) for (const k of ['x','y','vx','vy','dir']) if (!Number.isFinite(p[k])) bad.push('ped.' + k + ':' + p.state);
  for (const k of ['x','y','vx','vy','hp','dir']) if (!Number.isFinite(__ph.player[k])) bad.push('player.' + k);
  for (const k of ['x','y','z','F','sz']) if (!Number.isFinite(__ph.cam[k])) bad.push('cam.' + k);
  if (!Number.isFinite(g.heat) || !Number.isFinite(__ph.save.cash)) bad.push('state');
  for (const a of __ph.save.ammo) if (!Number.isFinite(a)) bad.push('ammo');
  return { bad: bad.slice(0, 10), err: window.__phErr || null };
}"""

def nan_ok(page, label):
    r = page.evaluate(NAN_CHECK)
    check(not r['bad'] and not r['err'], label + ' no NaN/errors ' + json.dumps(r))

# puts the player on foot with a clear shot at a target point from a nearby open tile
SETUP_SHOT = """([tx, ty, dist]) => {
  const P = __ph.player, T = 32;
  if (P.car) __ph.toggleVehicle();
  for (let k = 0; k < 16; k++) {
    const a = k * Math.PI / 8, x = tx - Math.cos(a) * dist, y = ty - Math.sin(a) * dist, t = __ph.tileAt(x, y);
    if (t === 6 || t === 0) continue;
    if (!__ph.lineOfSight(x, y, tx, ty, false)) continue;
    P.x = x; P.y = y; P.vx = P.vy = 0; P.dir = a; P.down = 0;
    return true;
  }
  return false;
}"""

ENSURE_CAR = """() => { const P = __ph.player;
  if (P.car) return true;
  const c = new __ph.Car('rally', P.x + 30, P.y, 0); __ph.game.cars.push(c);
  __ph.game.fade = null; P.down = 0; P.x = c.x - 25; P.y = c.y; __ph.toggleVehicle();
  return !!P.car; }"""

def hold_key(page, key, ms):
    page.keyboard.down(key); page.wait_for_timeout(ms); page.keyboard.up(key)

with sync_playwright() as p:
    browser = launch(p, args=['--autoplay-policy=no-user-gesture-required', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 1280, 'height': 800})
    # 'GPU stall due to ReadPixels' is the headless browser copying each WebGL frame back for its software
    # display, not the game reading pixels; it is a performance note, not an error
    page.on('console', lambda m: errors.append(m.type + ': ' + m.text) if m.type in ('error', 'warning') and 'ERR_TUNNEL' not in m.text and 'Failed to load resource' not in m.text and 'GPU stall due to ReadPixels' not in m.text else None)
    page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
    goto(page)
    page.wait_for_timeout(1500)
    page.evaluate("() => localStorage.clear()")
    page.reload(); page.wait_for_function('window.__phReady === true', timeout=180000)
    page.click('#play')
    ev = lambda c, a=None: page.evaluate(c, a) if a is not None else page.evaluate(c)
    # (the game begins up in your apartment: step out onto the street first)
    page.wait_for_timeout(300); ev("() => __ph.INT.exitToStreet()")

    # ---- crates ----
    info = ev("""() => ({ n: __ph.game.pickups.length, types: [...new Set(__ph.game.pickups.map(p => p.type))],
      bad: __ph.game.pickups.filter(p => { const t = __ph.tileAt(p.x, p.y); return t === 6 || t === 0; }).length,
      minGap: Math.min(...__ph.game.pickups.map((a, i) => Math.min(...__ph.game.pickups.filter((b, j) => j !== i).map(b => Math.hypot(a.x - b.x, a.y - b.y))))) })""")
    print('crates', info)
    check(info['n'] >= 12, 'crates placed (%d)' % info['n'])
    check(sorted(info['types']) == ['ammo', 'health', 'shotgun', 'smg'], 'all four crate types present')
    check(info['bad'] == 0, 'crates sit on open ground')
    check(info['minGap'] > 900, 'crates spread out (min gap %d)' % info['minGap'])

    # ---- zoom on foot ----
    page.wait_for_timeout(4500)
    sz = ev("() => __ph.cam.sz")
    check(abs(sz - 1.95) < 0.07, 'on foot the camera sits zoomed in close (sz %.2f)' % sz)
    check(ev("() => __ph.player.weapon === 0 && __ph.WEAPONS[0].name === 'Fists' && __ph.player.hp === 100"), 'player starts with fists and full health')
    check(not ev("() => __ph.hasGun(9)"), 'the Golden Gun is not owned until its cheat is typed')

    # ---- fists: a punch only reaches someone right in front, and takes a few to knock them down ----
    # (out on the open plaza with nobody else about, so passing traffic cannot knock anyone over)
    r = ev("""() => { const P = __ph.player, g = __ph.game, z = __ph.world.places.plaza; g.heat = 0; __ph.clearPolice();
      P.x = z.x; P.y = z.y + 110; P.dir = 0; P.vx = P.vy = 0;
      for (const q of g.peds) if (Math.hypot(q.x - P.x, q.y - P.y) < 300) q.x += 5000;
      for (const c of g.cars) if (!c.player && Math.hypot(c.x - P.x, c.y - P.y) < 300) c.x += 5000;
      const mk = dx => { const q = new __ph.Ped(Math.floor((P.x + dx) / 32), Math.floor(P.y / 32)); q.x = P.x + dx; q.y = P.y; q.state = 'idle'; q.vx = q.vy = 0; q.t = 99; g.peds.push(q); return q; };
      const p = mk(14), far = mk(70);
      __ph.lock.t = null; P.weapon = 0; P.fireT = 0;
      const hits = []; for (let k = 0; k < 6; k++) { __ph.keys.KeyJ = true; __ph.tick(1); __ph.keys.KeyJ = false; hits.push(p.state); __ph.tick(30); p.x = P.x + 14; p.y = P.y; far.x = P.x + 70; far.y = P.y; P.dir = 0; __ph.lock.t = null; }
      g.heat = 0; __ph.clearPolice(); g.fade = null;
      return { hits, farState: far.state }; }""")
    print('punches', r)
    check(r['hits'][0] != 'down' and 'down' in r['hits'], 'a punch takes a few hits to knock someone down (%s)' % r['hits'])
    check(r['farState'] != 'down', 'a punch does not reach someone a few steps away')

    # ---- shoot a pedestrian with auto aim ----
    ev("() => { __ph.game.heat = 0; __ph.player.weapon = 1; }")
    ok = ev("""() => {
      const peds = __ph.game.peds.filter(p => p.state === 'walk');
      for (const p of peds) { p.state = 'idle'; p.vx = p.vy = 0; window.__tgt = p; break; }
      return !!window.__tgt;
    }""")
    ok = ok and ev(SETUP_SHOT, [ev("() => __tgt.x"), ev("() => __tgt.y"), 90])
    check(ok, 'set up a clear shot at a pedestrian')
    # nobody else near the line of fire, so the shot is about the target and not a bystander walking in
    ev("() => { const P = __ph.player; for (const p of __ph.game.peds) if (p !== __tgt && (Math.hypot(p.x - P.x, p.y - P.y) < 200 || Math.hypot(p.x - __tgt.x, p.y - __tgt.y) < 200)) p.x += 4000; }")
    ev("() => { __ph.lock.t = __tgt; __ph.lock.manual = true; }")
    cash0 = ev("() => __ph.save.cash")
    hold_key(page, 'j', 160)
    page.wait_for_timeout(120)
    r = ev("() => ({ downs: __ph.game.peds.filter(p => p.state === 'down').length, tgt: __tgt.state, crime: __ph.game.crime && __ph.game.crime.label, heat: __ph.game.heat })")
    print('ped shot', r)
    check(r['downs'] >= 1, 'a pedestrian was knocked down by the shot')
    check(r['crime'] == 'Assault', 'callout reads Assault (%s)' % r['crime'])
    check(r['heat'] >= 0.9, 'shooting someone earns about a star (heat %.2f)' % r['heat'])
    gain = ev("() => __ph.save.cash") - cash0
    check(gain == 20, 'knocking someone down pays $20 (got %d)' % gain)
    page.screenshot(path=OUT + '40_foot_shot.png')
    # step the game by hand (8 s of game time), so a slow test machine cannot run out the clock
    for _ in range(48): ev("() => __ph.tick(10)")
    check(ev("() => __tgt.state === 'down'"), 'the pedestrian stays down for good')
    # (going far away puts them away; coming back lays them down again where they fell, and traffic drives over them)
    r = ev("""() => { const P = __ph.player, G = __ph.game, x0 = P.x, y0 = P.y, b = [__tgt.x, __tgt.y];
      P.x += 4500; for (let k = 0; k < 12; k++) __ph.tick(10); const away = G.bodies.includes(__tgt) && !G.peds.includes(__tgt);
      P.x = x0; P.y = y0; for (let k = 0; k < 12; k++) __ph.tick(10); const back = G.peds.includes(__tgt) && __tgt.state === 'down';
      return { away, back, moved: Math.round(Math.hypot(__tgt.x - b[0], __tgt.y - b[1])), hit: __ph.carHitsBody ? 1 : 0 }; }""")
    check(r['away'] and r['back'] and r['moved'] < 2, 'away from them they are put away, and back again they lie where they fell (%s)' % r)

    # ---- SMG crate ----
    print('before smg', ev("() => ({ fade: __ph.game.fade && __ph.game.fade.title, down: __ph.player.down, police: __ph.game.cars.filter(c => c.ai && c.ai.constructor.name === 'PoliceAI').length })"))
    ev("() => { __ph.clearPolice(); __ph.game.fade = null; const c = __ph.game.pickups.find(p => p.type === 'smg'); __ph.player.x = c.x; __ph.player.y = c.y; }")
    page.wait_for_timeout(400)
    r = ev("() => ({ guns: __ph.save.guns, ammo: __ph.save.ammo.slice(), w: __ph.player.weapon, crate: __ph.game.pickups.find(p => p.type === 'smg' && Math.hypot(p.x - __ph.player.x, p.y - __ph.player.y) < 30).t })")
    print('smg pickup', r)
    check(r['guns'] & 4 and r['ammo'][2] == 180 and r['w'] == 2, 'SMG crate gives the SMG with 180 rounds and equips it')
    check(r['crate'] > 40, 'crate goes on cooldown after pickup')
    store = ev("() => JSON.parse(localStorage.getItem('port-halcyon-save-v1') || '{}')")
    check(store.get('guns', 0) & 4 and store.get('ammo', [0, 0, 0])[2] == 180, 'weapons and ammo saved to localStorage')
    a0 = ev("() => __ph.save.ammo[2]")
    hold_key(page, 'j', 1000)
    a1 = ev("() => __ph.save.ammo[2]")
    check(9 <= a0 - a1 <= 20, 'SMG fires about 16 rounds a second (%d in 1 s)' % (a0 - a1))
    page.keyboard.press('q'); page.wait_for_timeout(100)
    check(ev("() => __ph.player.weapon") == 0, 'Q comes round from the SMG to the fists')
    page.keyboard.press('3'); page.wait_for_timeout(100)
    check(ev("() => __ph.player.weapon") == 2, 'number key 3 selects the SMG')
    page.keyboard.press('4'); page.wait_for_timeout(100)
    check(ev("() => __ph.player.weapon") == 2, 'number key 4 does nothing before finding the shotgun')

    # ---- shotgun: 7 pellets ----
    print('before shotgun', ev("() => ({ fade: __ph.game.fade && __ph.game.fade.title, heat: __ph.game.heat, down: __ph.player.down })"))
    ev("() => { __ph.game.heat = 0; __ph.clearPolice(); __ph.game.fade = null; __ph.player.down = 0; const c = __ph.game.pickups.find(p => p.type === 'shotgun'); __ph.player.x = c.x; __ph.player.y = c.y; }")
    page.wait_for_timeout(400)
    check(ev("() => __ph.player.weapon === 3 && __ph.save.ammo[3] === 16"), 'shotgun crate equips the shotgun with 16 shells')
    print('shotgun state', ev("() => ({ fireT: __ph.player.fireT, fire: __ph.ctl.fire, w: __ph.player.weapon, ammo: __ph.ammoOf(__ph.player.weapon), state: __ph.game.state, fade: !!__ph.game.fade, down: __ph.player.down, car: !!__ph.player.car, lock: !!__ph.lock.t, tracers: __ph.tracers.length })"))
    n = ev("() => { __ph.tracers.length = 0; __ph.player.fireT = 0; __ph.keys.KeyJ = true; __ph.tick(1); __ph.keys.KeyJ = false; return __ph.tracers.length; }")
    check(n >= 7, 'one shotgun blast fires 7 pellets (%d tracers)' % n)

    # ---- ammo crate and health crate ----
    ev("() => { __ph.player.hp = 40; const c = __ph.game.pickups.find(p => p.type === 'health' && p.t <= 0); __ph.player.x = c.x; __ph.player.y = c.y; }")
    page.wait_for_timeout(400)
    check(ev("() => __ph.player.hp") >= 99, 'health crate patches the player up')
    ev("() => { __ph.save.ammo[2] = 10; __ph.save.ammo[3] = 2; const c = __ph.game.pickups.find(p => p.type === 'ammo' && p.t <= 0); __ph.player.x = c.x; __ph.player.y = c.y; }")
    page.wait_for_timeout(400)
    r = ev("() => __ph.save.ammo.slice()")
    check(r[2] == 118 and r[3] == 12, 'ammo crate restocks both guns (%s)' % r)

    # ---- gun store ----
    ev("() => { __ph.game.heat = 0; __ph.clearPolice(); __ph.save.cash = 5000; }")
    page.keyboard.press('b'); page.wait_for_timeout(200)
    check(ev("() => __ph.game.state === 'guns' && document.getElementById('guns').classList.contains('on')"), 'B opens the gun store')
    n = ev("() => document.querySelectorAll('#gitems .item').length")
    check(n == 7, 'the store lists seven guns (%d)' % n)
    page.keyboard.press('3'); page.wait_for_timeout(150)
    r = ev("() => ({ own: __ph.hasGun(4), ammo: __ph.save.ammo[4], cash: __ph.save.cash, w: __ph.player.weapon })")
    check(r['own'] and r['ammo'] == 24 and r['cash'] == 4350 and r['w'] == 4, 'number key 3 buys the Hand Cannon and puts it in hand (%s)' % r)
    page.keyboard.press('3'); page.wait_for_timeout(150)
    check(ev("() => __ph.save.ammo[4]") == 48 and ev("() => __ph.save.cash") == 4250, 'buying an owned gun again adds an ammo pack')
    ev("() => { __ph.save.cash = 10; }")
    page.keyboard.press('7'); page.wait_for_timeout(150)
    check(not ev("() => __ph.hasGun(8)"), 'the Rail Gun cannot be bought without the cash')
    page.keyboard.press('Escape'); page.wait_for_timeout(150)
    check(ev("() => __ph.game.state") == 'play', 'Esc closes the gun store')
    page.screenshot(path=OUT + '46_gun_button.png')
    btn = ev("() => { const b = document.getElementById('gunbtn'), r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, on: b.classList.contains('on') }; }")
    check(btn['on'], 'the Gun store button shows during play')
    page.mouse.click(btn['x'], btn['y']); page.wait_for_timeout(200)
    check(ev("() => __ph.game.state") == 'guns', 'clicking the Gun store button opens the store')
    page.screenshot(path=OUT + '47_gun_store.png')
    ev("() => __ph.closeGuns()")
    check(not ev("() => document.getElementById('gunbtn').classList.contains('on') && __ph.game.state !== 'play'"), 'the button hides whenever the game is not in play')

    # ---- new guns: abilities, by calling shoot and blast directly so aim does not matter ----
    r = ev("""() => {
      const g = __ph.game, P = __ph.player, W = __ph.WEAPONS, T = __ph.tileAt, used = new Set(), out = {};
      g.heat = 0; __ph.clearPolice();
      let spot = null;
      for (let rad = 0; rad < 3000 && !spot; rad += 64) for (let a = 0; a < 6.28 && !spot; a += 0.4) {
        const x = P.x + Math.cos(a) * rad, y = P.y + Math.sin(a) * rad; let ok = true;
        for (let dx = -20; dx <= 340 && ok; dx += 16) for (let dy = -80; dy <= 80 && ok; dy += 16) { const t = T(x + dx, y + dy); if (t === 6 || t === 0) ok = false; }
        if (ok) spot = [x, y];
      }
      if (!spot) return { spot: false };
      const [x0, y0] = spot;
      for (const c of g.cars) if (!c.player && Math.abs(c.x - x0 - 160) < 260 && Math.abs(c.y - y0) < 160) c.x += 6000;
      const ped = (dx, dy) => { let p = g.peds.find(q => q.state !== 'down' && !q.cop && !used.has(q)); if (!p) { p = new __ph.Ped(Math.floor((x0 + dx) / 32), Math.floor((y0 + dy) / 32)); g.peds.push(p); } used.add(p); p.x = x0 + dx; p.y = y0 + dy; p.vx = p.vy = 0; p.state = 'idle'; p.t = 99; return p; };
      const car = (type, dx, dy) => { const c = new __ph.Car(type, x0 + dx, y0 + dy, Math.PI / 2); c.parked = true; c.sleep = true; g.cars.push(c); return c; };
      const downs = list => list.filter(p => p.state === 'down').length;
      let row = [60, 110, 160].map(d => ped(d, 0));
      __ph.shoot(x0, y0, 0, W[1].dmg, W[1].range, false, null, false, W[1]);
      out.pistolRow = downs(row);
      row = [60, 110, 160].map(d => ped(d, 50));
      __ph.shoot(x0, y0 + 50, 0, W[8].dmg, W[8].range, false, null, false, W[8]);
      out.railRow = downs(row);
      const cl = [[90, -60], [140, -20], [140, -100], [190, -60], [235, -30]].map(([a, b]) => ped(a, b));
      __ph.shoot(x0, y0 - 60, 0, W[5].dmg, W[5].range, false, null, false, W[5]);
      out.zapped = downs(cl);
      const v = car('van', 200, 0), ring = [[200, 50], [200, -50], [260, 0]].map(([a, b]) => ped(a, b));
      __ph.blast(x0 + 200, y0, W[7].blast, W[7].dmg);
      out.blastPeds = downs(ring); out.blastVan = Math.round(v.health); out.blastHop = Math.round(v.vz);
      const s = car('sedan', 120, 0);
      __ph.shoot(x0, y0, 0, W[4].dmg, W[4].range, false, null, false, W[4]);
      out.cannonPush = Math.round(Math.hypot(s.vx, s.vy)); s.x += 6000;
      const riot = car('riot', 150, 0);
      __ph.shoot(x0, y0, 0, W[9].dmg, W[9].range, false, null, false, W[9]);
      out.goldenRiotDead = riot.dead;
      g.heat = 0; __ph.clearPolice();
      return out;
    }""")
    print('gun abilities', r)
    check(r.get('pistolRow') == 1, 'a pistol bullet stops at the first person (%s)' % r.get('pistolRow'))
    check(r.get('railRow') == 3, 'a Rail Gun beam goes through a whole row of people (%s)' % r.get('railRow'))
    check(r.get('zapped', 0) >= 3, 'the Zapper bolt jumps on through a crowd (%s of 5)' % r.get('zapped'))
    check(r.get('blastPeds') == 3 and r.get('blastVan', 170) < 170 and r.get('blastHop', 0) > 0, 'a Boom Tube blast knocks people over, damages a van and bounces it (%s)' % r)
    check(r.get('cannonPush', 0) > 100, 'a Hand Cannon slug shoves a car (%s)' % r.get('cannonPush'))
    check(r.get('goldenRiotDead') is True, 'one Golden Gun bullet blows up a riot truck')
    nan_ok(page, 'gun store and new guns')
    ev("() => { __ph.player.weapon = 1; }")

    # ---- lock-on targeting ----
    import math
    ev("() => { __ph.game.heat = 0; __ph.player.weapon = 1; __ph.lock.t = null; __ph.lock.manual = false; __ph.clearPolice(); }")
    # two pedestrians on open ground at known distances, at right angles so one is never in the other's line of fire
    ok = ev("""() => { const P = __ph.player, T = 32, open = (x, y) => { const t = __ph.tileAt(x, y); return t !== 6 && t !== 0 && t !== 8; };
      for (const s of __ph.world.spots) {
        for (let k = 0; k < 4; k++) {
          const a1 = k * Math.PI / 2, a2 = a1 + Math.PI / 2, A = [s[0] + Math.cos(a1) * 70, s[1] + Math.sin(a1) * 70], B = [s[0] + Math.cos(a2) * 150, s[1] + Math.sin(a2) * 150];
          if (!open(A[0], A[1]) || !open(B[0], B[1]) || !__ph.lineOfSight(s[0], s[1], A[0], A[1], false) || !__ph.lineOfSight(s[0], s[1], B[0], B[1], false)) continue;
          P.x = s[0]; P.y = s[1]; P.vx = P.vy = 0;
          // clear the area of other targets
          for (const p of __ph.game.peds) { p.x += 9000; p.state = 'lost'; }
          for (const c of __ph.game.cars) if (!c.player && Math.hypot(c.x - P.x, c.y - P.y) < 1500) { c.x += 9000; c.sleep = false; }
          const peds = __ph.game.peds.slice(0, 2);
          [[peds[0], A], [peds[1], B]].forEach(([p, q]) => { p.x = q[0]; p.y = q[1]; p.state = 'idle'; p.vx = p.vy = 0; p.t = 99; });
          window.__A = peds[0]; window.__B = peds[1];
          __ph.cam.x = P.x; __ph.cam.y = P.y;
          return true;
        }
      }
      return false; }""")
    check(ok, 'set up two pedestrians at known distances')
    page.wait_for_timeout(600)
    who = lambda: ev("() => __ph.lock.t === __A ? 'A' : __ph.lock.t === __B ? 'B' : (__ph.lock.t ? 'other' : null)")
    check(who() == 'A', 'auto-lock picks the nearest target (%s)' % who())
    page.keyboard.press('k'); page.wait_for_timeout(150)
    check(who() == 'B' and ev("() => __ph.lock.manual"), 'K switches to the next target (%s)' % who())
    page.keyboard.press('l'); page.wait_for_timeout(150)
    check(who() == 'A', 'L switches back (%s)' % who())
    page.keyboard.press('k'); page.wait_for_timeout(150)
    r = ev("""async () => { const bAng = Math.atan2(__B.y - __ph.player.y, __B.x - __ph.player.x); __ph.tracers.length = 0; __ph.keys.KeyJ = true;
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      __ph.keys.KeyJ = false; const t = __ph.tracers[0];
      await new Promise(r => setTimeout(r, 150));
      return { A: __A.state, B: __B.state, dir: t ? Math.atan2(t.y1 - t.y0, t.x1 - t.x0) : 99, bAng }; }""")
    print('locked shot', r)
    check(r['B'] == 'down' and r['A'] != 'down', 'J hits the locked target, not the bystander (%s)' % r)
    check(abs(((r['dir'] - r['bAng']) + math.pi) % (2 * math.pi) - math.pi) < 0.2, 'the shot goes toward the locked target')
    page.wait_for_timeout(500)
    check(who() == 'A', 'once the target is down the dot moves to the next nearest (%s)' % who())
    page.screenshot(path=OUT + '40b_lock.png')
    # the bigger map spawns people and parked cars near you all the time, so hold spawning
    # and move everyone away for the 'nothing in range' checks
    ev("""() => { const g = __ph.game, P = __ph.player; window.__tg = [g.pedTarget, g.trafficTarget]; g.pedTarget = 0; g.trafficTarget = 0;
      __A.x = P.x + 2000;
      for (const p of g.peds) if (Math.hypot(p.x - P.x, p.y - P.y) < 1500) p.x += 9000;
      for (const c of g.cars) if (!c.player && Math.hypot(c.x - P.x, c.y - P.y) < 1500) { c.x += 9000; c.sleep = false; } }""")
    page.wait_for_timeout(500)
    check(who() is None, 'the lock clears when nothing is in range')
    page.keyboard.press('k'); page.wait_for_timeout(150)
    check(ev("() => __ph.lock.t === null"), 'K with nothing in range keeps no lock')
    ev("() => { __ph.game.pedTarget = __tg[0]; __ph.game.trafficTarget = __tg[1]; }")

    # ---- witnessed crime: a cop nearby forces at least one star ----
    ev("""() => { __ph.game.heat = 0; const P = __ph.player;
      const c = new __ph.Car('police', P.x + 60, P.y, 0); c.parked = true; c.sleep = true; __ph.game.cars.push(c); window.__wit = c; }""")
    seen = ev("() => __ph.copSeesPlayer()")
    ev("() => __ph.crime('carjack')")
    h = ev("() => __ph.game.heat")
    check(seen and h >= 1, 'a crime in front of a cop jumps straight to one star (heat %.2f)' % h)
    ev("() => { __ph.game.cars.splice(__ph.game.cars.indexOf(__wit), 1); __ph.game.heat = 0; }")
    # ---- crimes add less heat at high stars, so five stars takes a long build-up ----
    h4 = ev("() => { __ph.game.heat = 4; __ph.crime('assault'); const h = __ph.game.heat; __ph.game.heat = 0; return h; }")
    check(abs(h4 - 4.084) < 0.01, 'at four stars an assault adds an eighth of its heat (heat %.3f)' % h4)

    # ---- shoot a parked car until it burns and blows up ----
    ev("() => { window.__labels = []; window.__labId = setInterval(() => { const c = __ph.game.crime; if (c && __labels[__labels.length - 1] !== c.label) __labels.push(c.label); }, 40); }")
    # (the nearest parked car with a clear shot at it: in the built-up city the nearest may be boxed in by buildings)
    n = ev("""() => { const P = __ph.player; window.__cands = __ph.game.cars.filter(c => c.parked && !c.dead && !c.cop && c.color !== '#ff6a1f').sort((a, b) => Math.hypot(a.x - P.x, a.y - P.y) - Math.hypot(b.x - P.x, b.y - P.y)); return __cands.length; }""")
    ok = False
    for k in range(min(n, 12)):
        ev("(k) => { window.__vic = __cands[k]; }", k)
        if ev(SETUP_SHOT, [ev("() => __vic.x"), ev("() => __vic.y"), 110]):
            ok = True
            break
    if not ok:
        # (none in view: park one in the open 110 from the player, where the shot is clear)
        ok = ev("""() => { const P = __ph.player;
          for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2, x = P.x + Math.cos(a) * 110, y = P.y + Math.sin(a) * 110, t = __ph.tileAt(x, y);
            if (t === 6 || t === 0 || !__ph.lineOfSight(P.x, P.y, x, y, false)) continue;
            const c = new __ph.Car('sedan', x, y, 0); c.parked = true; c.sleep = true; __ph.game.cars.push(c); window.__vic = c; P.dir = a; return true; }
          return false; }""")
    check(ok, 'set up a clear shot at a parked car')
    ev("() => { __ph.lock.t = __vic; __ph.lock.manual = true; }")
    hp0 = ev("() => __vic.health")
    hold_key(page, 'j', 300)
    hp1 = ev("() => __vic.health")
    check(hp1 < hp0, 'bullets damage cars (%d -> %d)' % (hp0, hp1))
    ev("() => { __ph.game.heat = 0; }")
    for k in range(30):
        if ev("() => __vic.health <= 0 || __vic.dead"): break
        # keep the shooter on their feet and out of trouble, so only the shooting is being tested
        ev("() => { const g = __ph.game; g.fade = null; g.heat = 0; g.arrest = 0; __ph.clearPolice(); __ph.player.down = 0; __ph.player.hp = 100; if (__ph.player.weapon === 0) __ph.player.weapon = 1; __ph.lock.t = __vic; __ph.lock.manual = true; }")
        hold_key(page, 'j', 300)
    print('car kill state', ev("() => ({ hp: __vic.health, fire: __vic.fire, d: Math.round(Math.hypot(__vic.x - __ph.player.x, __vic.y - __ph.player.y)), los: __ph.lineOfSight(__ph.player.x, __ph.player.y, __vic.x, __vic.y, false), w: __ph.player.weapon, inCars: __ph.game.cars.includes(__vic) })"))
    ev("() => { const P = __ph.player; P.x -= Math.cos(P.dir) * 60; P.y -= Math.sin(P.dir) * 60; }")
    t0 = ev("() => __ph.game.time")
    page.wait_for_timeout(5500)
    if not ev("() => __vic.dead"):
        # not yet: say why (the game clock, its state), then let the burn finish frame by frame
        print('car kill wait', ev("() => ({ clock: __ph.game.time - %f, state: __ph.game.state, fade: __ph.game.fade && __ph.game.fade.title, fire: __vic.fire, hp: __vic.health })" % t0))
        ev("() => { for (let k = 0; k < 12; k++) { __ph.tick(30); const c = __ph.game.crime; if (c && __labels[__labels.length - 1] !== c.label) __labels.push(c.label); } }")
    r = ev("() => { clearInterval(__labId); return { dead: __vic.dead, heat: __ph.game.heat, labels: __labels }; }")
    print('car kill', r)
    check(r['dead'], 'a car shot to zero health catches fire and explodes')
    check('Vehicle destroyed' in r['labels'], 'blowing up a car you shot is logged as Vehicle destroyed')

    # ---- cops open fire at three stars ----
    ev("() => { __ph.clearPolice(); __ph.game.fade = null; __ph.game.heat = 0; __ph.player.hp = 100; __ph.player.weapon = 1; const z = __ph.world.places.plaza; __ph.player.x = z.x; __ph.player.y = z.y + 110; __ph.cam.x = z.x; __ph.cam.y = z.y; }")
    page.wait_for_timeout(300)
    ev("""() => { const P = __ph.player, a = Math.random() * 6.28;
      const c = new __ph.Car('police', P.x, P.y, 0);
      for (let k = 0; k < 24; k++) { const r = 200, x = P.x + Math.cos(k * 0.26) * r, y = P.y + Math.sin(k * 0.26) * r, t = __ph.tileAt(x, y);
        if (t !== 6 && t !== 0 && __ph.lineOfSight(x, y, P.x, P.y, false)) { c.x = x; c.y = y; break; } }
      c.ai = new __ph.PoliceAI(c); __ph.game.cars.push(c); window.__cop = c;
      __ph.addHeat(0, 3.4); window.__copShots = 0; window.__hpMin = 100;
      // (the officers who get out would arrest you first; this check is about the shooting)
      window.__copId = setInterval(() => { __ph.game.arrest = 0; window.__copShots += __ph.tracers.filter(t => t.cop).length; window.__hpMin = Math.min(window.__hpMin, __ph.player.hp); }, 50); }""")
    page.wait_for_timeout(500)
    page.screenshot(path=OUT + '41_cops_fire.png')
    page.wait_for_timeout(4500)
    r = ev("() => { clearInterval(window.__copId); return { shots: window.__copShots, hp: window.__hpMin, heat: __ph.game.heat, fade: __ph.game.fade && __ph.game.fade.title }; }")
    print('cops firing', r)
    # (at a low frame rate a tracer can come and go between samples, so a hit on the player counts too)
    check(r['shots'] > 0 or r['hp'] < 100, 'police fire at three stars')
    # below three stars patrol cars hold fire (officers on foot may shoot from two stars, so they are kept out of this check)
    ev("""() => { __ph.game.fade = null; __ph.clearPolice && __ph.clearPolice(); __ph.game.heat = 0; __ph.player.hp = 100;
      const P = __ph.player, c = new __ph.Car('police', P.x + 150, P.y, Math.PI); c.ai = new __ph.PoliceAI(c); c.ai.dropped = true; __ph.game.cars.push(c);
      __ph.addHeat(0, 2.2); window.__copShots = 0; window.__copId = setInterval(() => { const g = __ph.game; for (const p of __ph.footCops()) g.peds.splice(g.peds.indexOf(p), 1); window.__copShots += __ph.tracers.filter(t => t.cop).length; }, 50); }""")
    page.wait_for_timeout(3000)
    r = ev("() => { clearInterval(window.__copId); return window.__copShots; }")
    check(r == 0, 'patrol cars hold fire at two stars (%d)' % r)

    # ---- knocked out by gunfire goes to hospital, health restored ----
    ev("() => { __ph.game.fade = null; __ph.player.hp = 5; __ph.hurtPlayer(10); }")
    r = ev("() => __ph.game.fade && __ph.game.fade.title")
    check(r == 'Knocked out', 'running out of health knocks the player out (%s)' % r)
    # (the 2 s wasted moment, then the 2.8 s fade, WASTED_T in 06_systems.js; wait for all of it to end)
    page.wait_for_function('!__ph.game.fade', timeout=15000); page.wait_for_timeout(300)
    r = ev("() => ({ hp: __ph.player.hp, heat: __ph.game.heat, fade: !!__ph.game.fade, d: Math.min(...__ph.world.places.hospitals.map(h => Math.hypot(__ph.player.x - h.x, __ph.player.y - h.y))) })")
    check(r['hp'] == 100 and r['d'] < 40, 'wakes up at the hospital with full health (%s)' % r)

    # ---- helicopter at four stars, shot down ----
    ev("() => { __ph.game.heat = 0; __ph.addHeat(0, 4.4); }")
    # the helicopter takes 10 to 16 seconds to get airborne, then flies in
    for k in range(140):
        page.wait_for_timeout(250)
        # officers on foot arrive meanwhile; keep the arrest from completing so the check is about the helicopter
        if ev("() => { __ph.game.arrest = 0; __ph.game.fade = null; __ph.player.hp = 100; return __ph.heli.on && Math.hypot(__ph.heli.x - __ph.PP.x, __ph.heli.y - __ph.PP.y) < 260; }"): break
    check(ev("() => __ph.heli.on"), 'police helicopter joins at four stars')
    # the ground units go first, so none can shoot the player down while the lock is tried
    ev("""() => { const g = __ph.game; for (let k = g.cars.length - 1; k >= 0; k--) if (g.cars[k].ai && g.cars[k].ai.constructor.name === 'PoliceAI') g.cars.splice(k, 1);
      for (const p of __ph.footCops()) g.peds.splice(g.peds.indexOf(p), 1); __ph.player.hp = 100; g.fade = null; }""")
    got = False
    for k in range(12):
        page.keyboard.press('k'); page.wait_for_timeout(60)
        if ev("() => __ph.lock.t === __ph.heli"): got = True; break
    check(got, 'the helicopter can be locked on')
    page.screenshot(path=OUT + '42_heli.png')
    # send the ground units away so an arrest cannot interrupt, then park a car right in the line of fire
    ev("""() => { const g = __ph.game, P = __ph.player;
      for (let k = g.cars.length - 1; k >= 0; k--) if (g.cars[k].ai && g.cars[k].ai.constructor.name === 'PoliceAI') g.cars.splice(k, 1);
      for (const p of __ph.footCops()) g.peds.splice(g.peds.indexOf(p), 1);
      g.fade = null; P.down = 0; __ph.save.guns = 7; __ph.save.ammo[2] = 300; P.weapon = 2;
      __ph.lock.t = __ph.heli; __ph.lock.manual = true;
      const [hx, hy] = __ph.lockPos(__ph.heli), b = new __ph.Car('sedan', (P.x + hx) / 2, (P.y + hy) / 2, 0); b.parked = true; b.sleep = true; g.cars.push(b); window.__blk = b;
      window.__downT = null; window.__labels = []; window.__labId = setInterval(() => { const c = g.crime; if (c && __labels[__labels.length - 1] !== c.label) __labels.push(c.label); if (__downT === null && !__ph.heli.on) __downT = g.time; }, 16); }""")
    page.keyboard.down('j')
    for k in range(45):
        page.wait_for_timeout(150)
        # (keep the player standing: anything still shooting must not knock them out mid-check)
        if not ev("() => { __ph.player.hp = 100; __ph.game.arrest = 0; return __ph.heli.on; }"): break
    page.keyboard.up('j')
    r = ev("() => { clearInterval(__labId); return { on: __ph.heli.on, cool: __ph.heli.cool, heat: __ph.game.heat, labels: __labels, hitBefore: __downT !== null && __blk.playerHitT > 0 && __blk.playerHitT < __downT }; }")
    print('heli', r)
    check(not r['on'] and r['cool'] > 40, 'locking onto the helicopter and firing brings it down')
    check(not r['hitBefore'], 'shots at the helicopter fly over a car in the way')
    check(r['heat'] >= 5, 'downing it jumps to five stars (heat %.2f)' % r['heat'])
    check('Helicopter shot down' in r['labels'], 'callout reads Helicopter shot down (%s)' % r['labels'])
    page.wait_for_timeout(300)
    page.screenshot(path=OUT + '43_heli_down.png')

    # ---- riot trucks and roadblocks ----
    ev("() => { __ph.spawnPolice('riot'); }")
    r = ev("() => __ph.game.cars.filter(c => c.type === 'riot' && c.cop && c.ai && c.ai.constructor.name === 'PoliceAI').length")
    check(r >= 1, 'riot trucks join the chase at five stars')
    # put the player in a car on a long road, moving fast, then ask for a roadblock
    ev("() => { __ph.clearPolice(); __ph.heli.on = false; __ph.game.fade = null; __ph.addHeat(0, 3.5); }")
    check(ev(ENSURE_CAR), 'player is in a car for the driving tests')
    rb = ev("""() => { const W = __ph.world, T = 32;
      const car = __ph.player.car;
      const roads = W.edges.filter(e => (e.kind === 'street' || e.kind === 'avenue' || e.kind === 'carriage') && !e.z && e.len > 300), out = [0, 0, 0, 0, 0];
      for (let tries = 0; tries < 200; tries++) {
        const e = roads[Math.floor(Math.random() * roads.length)];
        __ph.lanePoint(e, true, 0, e.len * (0.3 + Math.random() * 0.4), out);
        car.x = out[0]; car.y = out[1]; car.z = 0; car.a = Math.atan2(out[3], out[2]);
        car.vx = Math.cos(car.a) * 420; car.vy = Math.sin(car.a) * 420; car.speed = 420; car.u = 420;
        if (__ph.tileAt(car.x, car.y) !== 3) continue;
        __ph.cam.x = car.x; __ph.cam.y = car.y;
        if (__ph.spawnRoadblock()) return { ok: true, tries, blocks: __ph.game.cars.filter(c => c.ai && c.ai.block).map(c => ({ x: c.x, y: c.y, t: c.type })), car: { x: car.x, y: car.y } };
      }
      return { ok: false }; }""")
    print('roadblock', json.dumps(rb)[:300])
    check(rb['ok'] and len(rb['blocks']) >= 2, 'roadblock of two police vehicles spawns ahead of a fast car')
    if rb['ok']:
        b = rb['blocks'][-1]; c = rb['car']
        d = math.hypot(b['x'] - c['x'], b['y'] - c['y'])
        check(d > 600, 'roadblock is placed out of sight ahead (%d px)' % d)
        ev("() => { const c = __ph.player.car; c.vx = c.vy = 0; c.speed = 0; c.u = 0; const b = __ph.game.cars.filter(c => c.ai && c.ai.block).pop(); c.x = b.x - Math.cos(c.a) * 230; c.y = b.y - Math.sin(c.a) * 230; }")
        page.wait_for_timeout(700)
        page.screenshot(path=OUT + '44_roadblock.png')
        moved = ev("() => { const b = __ph.game.cars.filter(c => c.ai && c.ai.block); return b.length ? Math.max(...b.map(c => c.speed)) : -1; }")
        print('after roadblock', ev("() => ({ inCar: !!__ph.player.car, fade: __ph.game.fade && __ph.game.fade.title })"))
        check(0 <= moved < 20, 'roadblock vehicles hold position (max speed %d)' % moved)

    # ---- speed zoom in a car ----
    ev("() => { __ph.game.fade = null; }")
    ev(ENSURE_CAR)
    ev("() => { __ph.clearPolice && __ph.clearPolice(); __ph.game.heat = 0; __ph.heli.on = false; window.__hold = setInterval(() => { const c = __ph.player.car; c.vx = c.vy = 0; c.u = 0; }, 16); }")
    page.wait_for_timeout(5000)
    z_slow = ev("() => { clearInterval(window.__hold); return __ph.cam.sz; }")
    page.screenshot(path=OUT + '45_zoom_slow.png')
    ev("""() => { const c = __ph.player.car, x = c.x, y = c.y; window.__hold = setInterval(() => { c.x = x; c.y = y; c.vx = Math.cos(c.a) * 540; c.vy = Math.sin(c.a) * 540; }, 16); }""")
    page.wait_for_timeout(4500)
    z_fast = ev("() => __ph.cam.sz")
    page.screenshot(path=OUT + '46_zoom_fast.png')
    ev("() => clearInterval(window.__hold)")
    print('zoom slow %.2f fast %.2f' % (z_slow, z_fast))
    check(z_slow > 1.7, 'stopped in a car the camera zooms in close (sz %.2f)' % z_slow)
    check(z_fast < 0.7, 'at top speed the camera zooms out (sz %.2f)' % z_fast)
    check(ev("() => __ph.viewR()") > 900, 'spawn ring grows with the zoomed out view')

    # ---- big map shows crates ----
    page.keyboard.press('m'); page.wait_for_timeout(300)
    page.screenshot(path=OUT + '47_map.png')
    page.keyboard.press('m'); page.wait_for_timeout(200)

    # ---- five star soak: drive and shoot with everything active ----
    # (a fade still playing from an earlier check would make addHeat ignore the call)
    ev("() => { __ph.game.fade = null; __ph.game.heat = 0; __ph.addHeat(0, 5.5); __ph.save.guns = 15; __ph.save.ammo = [0, 0, 400, 50]; __ph.player.weapon = 2; __ph.player.car.health = 1e4; __ph.player.car.maxHp = 1e4; }")
    import random
    random.seed(7)
    keys = ['w', 'a', 'd', 's', 'Space', 'j', 'Shift']
    peak = 0
    for step in range(30):
        down = [k for k in keys if random.random() < 0.4] + ['w', 'j']
        for k in set(down): page.keyboard.down(k)
        page.wait_for_timeout(600)
        for k in set(down): page.keyboard.up(k)
        # (the police keep sight of you: this is about the crowd five stars brings, not about losing them)
        ev("() => { __ph.game.lastSeen = __ph.game.time; }")
        peak = max(peak, ev("() => __ph.heatLevel() >= 5 ? __ph.game.cars.filter(c => c.ai && c.ai.constructor.name === 'PoliceAI').length : 0"))
        if step % 10 == 9: page.screenshot(path=OUT + '48_soak_%d.png' % step)
    r = ev("() => ({ heat: __ph.game.heat, cops: __ph.game.cars.filter(c => c.ai && c.ai.constructor.name === 'PoliceAI').length, riot: __ph.game.cars.filter(c => c.type === 'riot').length, cars: __ph.game.cars.length, peds: __ph.game.peds.length, parts: __ph.parts.length, tracers: __ph.tracers.length })")
    print('soak', r)
    check(peak >= 4, 'five stars brings a crowd of police (peak %d)' % peak)
    nan_ok(page, 'five star soak')
    times = ev("""async () => { const t = []; let last = performance.now();
      for (let k = 0; k < 60; k++) { await new Promise(r => requestAnimationFrame(r)); const n = performance.now(); t.push(n - last); last = n; }
      t.sort((a, b) => a - b); return { median: t[30], p95: t[57] }; }""")
    print('frame timing ms at five stars (headless software GL)', times)

    # ---- reload keeps weapons ----
    ev("() => { __ph.save.ammo = [0, 0, 77, 9]; __ph.save.guns = 15; }")
    page.wait_for_timeout(200)
    ev("() => { __ph.pauseGame(); }")
    page.wait_for_timeout(200)
    page.evaluate("() => { const s = JSON.parse(localStorage.getItem('port-halcyon-save-v1')); s.ammo = [0, 0, 77, 9]; s.guns = 15; localStorage.setItem('port-halcyon-save-v1', JSON.stringify(s)); }")
    page.reload(); page.wait_for_function('window.__phReady === true', timeout=180000)
    r = ev("() => ({ guns: __ph.save.guns, ammo: __ph.save.ammo })")
    check(r['guns'] == 15 and r['ammo'][2] == 77 and r['ammo'][3] == 9, 'weapons and ammo survive a reload (%s)' % r)
    # a save from before fists were added: pistol, SMG and shotgun in slots 0 to 2 move up one slot
    page.evaluate("() => { const s = JSON.parse(localStorage.getItem('port-halcyon-save-v1')); delete s.fists; s.ammo = [0, 77, 9]; s.guns = 7; localStorage.setItem('port-halcyon-save-v1', JSON.stringify(s)); }")
    page.reload(); page.wait_for_function('window.__phReady === true', timeout=180000)
    r = ev("() => ({ guns: __ph.save.guns, ammo: __ph.save.ammo.slice(0, 4) })")
    check(r['guns'] == 15 and r['ammo'][2] == 77 and r['ammo'][3] == 9, 'an older save moves its guns up a slot for the fists (%s)' % r)

    # ---- cheats: g u n and t a n k ----
    page.click('#play'); page.wait_for_timeout(700); ev("() => __ph.INT.exitToStreet()") # (out of the apartment)
    page.mouse.click(400, 300); page.keyboard.press('g'); page.keyboard.press('u'); page.keyboard.press('n'); page.wait_for_timeout(150)
    check(ev("() => __ph.hasGun(9) && __ph.player.weapon === 9"), 'typing g u n gives the Golden Gun and puts it in hand')
    page.keyboard.press('g'); page.keyboard.press('u'); page.keyboard.press('n'); page.wait_for_timeout(150)
    check(not ev("() => __ph.hasGun(9)"), 'typing g u n again takes it away')
    n0 = ev("() => __ph.game.cars.filter(c => c.type === 'tank').length")
    for k in 'tank': page.keyboard.press(k)
    page.wait_for_timeout(200)
    r = ev("() => { const t = __ph.game.cars.find(c => c.type === 'tank'), P = __ph.player; return t ? { d: Math.round(Math.hypot(t.x - P.x, t.y - P.y)), tanks: __ph.game.cars.filter(c => c.type === 'tank').length, inside: __ph.INT.on, state: __ph.game.state, fade: !!__ph.game.fade, down: P.down } : null; }")
    check(r and r['d'] < 120 and ev("() => __ph.game.cars.filter(c => c.type === 'tank').length") == n0 + 1, 'typing t a n k puts a tank right beside you (%s)' % r)
    r = ev("""() => { const P = __ph.player, t = __ph.game.cars.find(c => c.type === 'tank'); P.x = t.x - Math.sin(t.a) * (t.wid / 2 + 8); P.y = t.y + Math.cos(t.a) * (t.wid / 2 + 8); __ph.toggleVehicle();
      // count every shell fired, even one that bursts on a wall at once (the tank may face a house)
      const inTank = P.car === t; __ph.lock.t = null; P.fireT = 0; const G = __ph.grenades, push0 = G.push; let fired = 0;
      G.push = function (...a) { fired += a.length; return push0.apply(this, a); };
      const why = { state: __ph.game.state, fade: !!__ph.game.fade, down: P.down, inside: __ph.INT.on };
      __ph.keys.KeyJ = true; __ph.tick(2); why.fire = __ph.ctl.fire; why.fireT = P.fireT; why.after = __ph.game.state; why.err = window.__phErr ? String(window.__phErr) : null;
      __ph.keys.KeyJ = false; G.push = push0; return { inTank, shells: fired, ammo: __ph.save.ammo.slice(), why }; }""")
    check(r['inTank'] and r['shells'] >= 1, 'the tank fires a cannon shell (%s)' % r)

    # ---- rings in the sky: flying through one pays and counts it ----
    r = ev("""() => { const P = __ph.player; if (P.car) __ph.toggleVehicle(); const ring = __ph.world.rings[2], pl = __ph.game.planes[0]; P.x = pl.x; P.y = pl.y; __ph.enterPlane(pl);
      const ca = Math.cos(ring.a), sa = Math.sin(ring.a); pl.x = ring.x - ca * 120; pl.y = ring.y - sa * 120; pl.z = ring.z; pl.a = ring.a; pl.air = true; pl.v = 280; pl.thr = 0.7; pl.pitch = 0; pl.roll = 0;
      const cash = __ph.save.cash, bits = __ph.save.rings; __ph.tick(50); return { n: __ph.world.rings.length, got: (__ph.save.rings & ~bits) !== 0, paid: __ph.save.cash - cash }; }""")
    check(r['n'] == 20 and r['got'] and r['paid'] >= 150, 'flying through a sky ring collects it and pays (%s)' % r)
    browser.close()

    # ---- HUD layout: the corner panels stay on screen and apart, in a big and a small window ----
    for vw, vh, tag in [(1280, 800, 'large window'), (1024, 600, 'small window')]:
        browser = launch(p, args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
        page = browser.new_page(viewport={'width': vw, 'height': vh})
        page.on('pageerror', lambda e: errors.append('layout pageerror: ' + str(e)))
        goto(page); page.wait_for_timeout(1500)
        page.click('#play'); page.wait_for_timeout(700)
        # laid out as while driving, so the vehicle card is there too
        boxes = page.evaluate("""() => { const P = __ph.player, pc = P.car; P.car = pc || {}; const L = __ph.hudLayout(); P.car = pc;
          const s = L.hs, B = (x, y, w, h) => [x * s, y * s, (x + w) * s, (y + h) * s], r = L.radar;
          return { status: B(14, 14, 210, 56), stars: B(L.W - 187, 14, 173, 58), store: B(14, L.btnY, 132, 36), garage: B(14, L.btnY + 44, 132, 36), route: B(L.navBtn.x, L.navBtn.y, L.navBtn.w, L.navBtn.h), turn: B(L.navCue.x, L.navCue.y, L.navCue.w, L.navCue.h),
            minimap: B(r.x - r.r - 4, r.y - r.r - 4, 2 * r.r + 8, 2 * r.r + 8), weapon: B(L.weapon.x, L.weapon.y, L.cw, L.ch), vehicle: B(L.vehicle.x, L.vehicle.y, L.cw, L.ch) }; }""")
        bn = list(boxes.keys()); over = []
        for i in range(len(bn)):
            for j in range(i + 1, len(bn)):
                a, b = boxes[bn[i]], boxes[bn[j]]
                if a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]: over.append((bn[i], bn[j]))
        check(not over, tag + ': HUD panels do not overlap %s' % over)
        off = [n for n, b in boxes.items() if b[0] < 0 or b[1] < 0 or b[2] > vw or b[3] > vh]
        check(not off, tag + ': HUD panels fit on screen %s' % off)
        page.screenshot(path=OUT + '49_hud_%s.png' % tag.replace(' ', '_'))
        browser.close()

print('JS ERRORS:', len(errors))
for e in errors[:30]: print('  ', e)
print('FAILS:', len(fails))
for f in fails: print('  ', f)
