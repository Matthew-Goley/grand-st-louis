"""The F/A-18 fighter: it waits at Lambert, can be boarded, takes off from a runway, lands, rearms; the cannon,
rockets, bombs and Sidewinders do damage; the HUD draws (and its bomb pipper sits exactly over the predicted
impact); the cockpit camera rides at the pilot's eye. Also photographs the HUD over downtown, a bombing run and
rockets firing (tests/out/fighter_*.png).

Run: python tests/fighter.py   (after python build.py). Ends with FAILS: 0 when everything passes."""
import json
from playwright.sync_api import sync_playwright

from common import URL, OUT, launch, goto
errors, fails = [], []


def check(cond, msg):
    print(('PASS ' if cond else 'FAIL ') + msg)
    if not cond:
        fails.append(msg)


NAN_CHECK = """() => {
  const f = __ph.fighter(), bad = [];
  for (const k of ['x', 'y', 'z', 'a', 'pitch', 'roll', 'v', 'V', 'alpha', 'n', 'hp']) if (!Number.isFinite(f[k])) bad.push('fighter.' + k);
  for (const k of ['x', 'y', 'z']) if (!Number.isFinite(__ph.player[k])) bad.push('player.' + k);
  for (const v of __ph.cam3.eye) if (!Number.isFinite(v)) bad.push('cam3.eye');
  return { bad, err: window.__phErr || null };
}"""


def nan_ok(page, label):
    r = page.evaluate(NAN_CHECK)
    check(not r['bad'] and not r['err'], label + ' no NaN/errors ' + json.dumps(r))


# boards the fighter wherever it is (the player stands beside it and presses E)
BOARD = """() => { const f = __ph.fighter(), P = __ph.player;
  if (P.plane === f) return true;
  if (P.car) __ph.toggleVehicle();
  if (f.dead) f.reset();
  __ph.game.fade = null; P.down = 0; P.x = f.x + 30; P.y = f.y + 40; P.z = f.z;
  __ph.toggleVehicle();
  return P.plane === f; }"""

# a clear stretch of Lambert's runway: start point, direction and length
RUNWAY = """() => __ph.fjRunway()"""

# keys held by the tests are set straight on __ph.keys (the page's own frames and __ph.tick both read them)
SET_KEYS = """(ks) => { for (const [k, v] of Object.entries(ks)) __ph.keys[k] = v; }"""
NO_KEYS = """() => { for (const k of ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'Space', 'KeyJ', 'KeyZ', 'KeyC']) __ph.keys[k] = false; }"""

# puts a parked car at map x, y with a name tag (game.cars changes order as cars come and go)
CAR_AT = """([x, y, a, tag]) => { const c = new __ph.Car('sedan', x, y, a || 0); c.parked = true; c.ai = null; c.fjTag = tag; __ph.game.cars.push(c); return tag; }"""
CAR = """(tag) => { const c = __ph.game.cars.find(c => c.fjTag === tag); return c ? { hp: c.health, max: c.maxHp, dead: c.dead } : { gone: true, dead: true }; }"""


def tick(page, n, ms=16.7):
    page.evaluate('([n, ms]) => __ph.tick(n, ms)', [n, ms])


with sync_playwright() as p:
    browser = launch(p, args=['--autoplay-policy=no-user-gesture-required', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 1280, 'height': 800})
    page.on('console', lambda m: errors.append(m.type + ': ' + m.text) if m.type in ('error', 'warning') and 'ERR_TUNNEL' not in m.text and 'Failed to load resource' not in m.text and 'GPU stall due to ReadPixels' not in m.text else None)
    page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
    goto(page)
    page.evaluate("() => localStorage.clear()")
    page.reload(); page.wait_for_function('window.__phReady === true', timeout=180000)
    page.click('#play')
    page.wait_for_timeout(800)

    # ---- it waits at Lambert ----
    r = page.evaluate("""() => { const f = __ph.fighter(), W = __ph.world, s = W.places.fighter || __ph.fjHome();
      const Z = __ph.fjZone();
      return { ok: !!f, type: f && f.type, dx: f && Math.hypot(f.x - s.x, f.y - s.y), tile: f && __ph.tileAt(f.x, f.y),
        inLambert: f && f.x > Z[0] && f.x < Z[2] && f.y > Z[1] && f.y < Z[3], dead: f && f.dead, ammo: f && f.am, hp: f && f.hp,
        stations: f && f.st.length, eye: __ph.FJ && typeof FIGHTER_EYE }; }""")
    print(json.dumps(r))
    check(r['ok'] and r['type'] == 'fighter', 'a fighter exists')
    check(r['dx'] is not None and r['dx'] < 1, 'it stands at its spot (world.places.fighter or the runway end)')
    check(r['inLambert'], 'its spot is at Lambert')
    check(r['tile'] in (3, 5), 'it stands on pavement')
    check(not r['dead'] and r['hp'] >= 2000, 'it is whole and much tougher than the other planes')
    check(r['ammo'] == {'gun': 578, 'rkt': r['ammo']['rkt'], 'bomb': r['ammo']['bomb'], 'aim9': r['ammo']['aim9']} and r['ammo']['rkt'] >= 19 and r['ammo']['bomb'] >= 2 and r['ammo']['aim9'] >= 2, 'it is armed: gun 578, rockets, bombs, Sidewinders ' + json.dumps(r['ammo']))

    # ---- boarding ----
    check(page.evaluate(BOARD), 'E boards the fighter')
    tick(page, 10)
    r = page.evaluate("() => ({ hud: __ph.fjIn(), err: window.__phErr || null })")
    check(r['hud'] and not r['err'], 'the HUD draws in the chase view without errors')
    page.screenshot(path=OUT + 'fighter_ramp.png')

    # ---- take-off from a runway ----
    rw = page.evaluate(RUNWAY)
    page.evaluate("""(rw) => { const f = __ph.fighter(), back = rw.len / 2 - 160;
      f.x = rw.x - Math.cos(rw.a) * back; f.y = rw.y - Math.sin(rw.a) * back; f.a = rw.a; f.v = 0; f.air = false; f.z = 0; f.pitch = 0; f.roll = 0; f.thr = 0; f.spool = 0; f.gear = 1; }""", rw)
    start = page.evaluate("() => { const f = __ph.fighter(); return [f.x, f.y, __ph.tileAt(f.x, f.y)]; }")
    check(start[2] in (3, 5), 'the take-off starts on the runway')
    page.evaluate(SET_KEYS, {'KeyW': True, 'ShiftLeft': True})
    lift = None
    for k in range(40):
        tick(page, 6)
        s = page.evaluate("() => { const f = __ph.fighter(); return [f.v, f.air, f.x, f.y, f.z, f.dead]; }")
        if s[0] > page.evaluate('() => __ph.FJ_SPEC.rotate') + 15:
            page.evaluate(SET_KEYS, {'ArrowUp': True})
        if s[1] and lift is None:
            lift = s
            page.evaluate(SET_KEYS, {'ArrowUp': False})
        if s[5] or (lift and s[4] > 40):
            break
    page.evaluate(SET_KEYS, {'ArrowUp': False})
    check(lift is not None, 'it lifts off')
    if lift:
        run = ((lift[2] - start[0]) ** 2 + (lift[3] - start[1]) ** 2) ** 0.5
        check(run < rw['len'] - 160, 'it lifts off within the runway (%d of %d)' % (run, rw['len']))
    # climb away, then level off: the wheels fold up
    page.evaluate(SET_KEYS, {'ArrowUp': True}); tick(page, 25); page.evaluate(SET_KEYS, {'ArrowUp': False})
    tick(page, 150)
    r = page.evaluate("() => { const f = __ph.fighter(); return { air: f.air, z: f.z, gear: f.gear, dead: f.dead, V: f.V }; }")
    print(json.dumps(r))
    check(r['air'] and not r['dead'] and r['z'] > 80, 'it is flying after take-off (height %d)' % r['z'])
    check(r['gear'] < 0.5, 'the wheels fold away in flight')
    check(r['V'] > 700, 'the afterburner makes it fast (%d)' % r['V'])
    page.evaluate(NO_KEYS)
    nan_ok(page, 'after take-off:')

    # ---- it rolls, loops and climbs straight up ----
    r = page.evaluate("""() => { const f = __ph.fighter(); __ph.fjPlace(f, 18000, 9000, 2500, 0, 0, 1200);
      __ph.keys.ArrowUp = true; __ph.tick(150, 16.7); const top = { roll: f.roll, pitch: f.pitch, z: f.z };
      __ph.keys.ArrowUp = false; __ph.keys.KeyD = true; __ph.tick(30, 16.7); const rolled = f.roll; __ph.keys.KeyD = false;
      return { top, rolled, dead: f.dead }; }""")
    print(json.dumps(r))
    check(not r['dead'] and abs(r['top']['roll']) > 2.0, 'pulling up holds it through a loop (inverted at the top)')
    check(not r['dead'], 'it survives the aerobatics')
    r = page.evaluate("""() => { const f = __ph.fighter(); __ph.fjPlace(f, 18000, 9000, 600, 0, 1.45, 900); f.spool = 1; f.ab = 1; __ph.keys.ShiftLeft = true;
      const z0 = f.z; __ph.tick(60, 16.7); __ph.keys.ShiftLeft = false; return { climbed: f.z - z0, V: f.V, pitch: f.pitch }; }""")
    print(json.dumps(r))
    check(r['climbed'] > 600 and r['V'] > 500, 'it climbs straight up in afterburner without stalling')

    # ---- the cockpit camera ----
    page.evaluate("""() => { const f = __ph.fighter(), W = 36864, G = __ph.GEO.plan.downtown; __ph.fjPlace(f, G[0] * W - 3800, G[1] * W + 600, 900, -0.12, -0.05, 950); __ph.lock.t = null; }""")
    if page.evaluate('() => __ph.FJ.view') != 'cockpit':
        page.evaluate('() => __ph.fjToggleView()')
    tick(page, 3)
    r = page.evaluate("""() => { const f = __ph.fighter(), A = __ph.fjAxes(f), e = __ph.fjEyeB(), E = __ph.cam3.eye;
      const x = f.x + A.F[0] * e[0] + A.U[0] * e[1] + A.R[0] * e[2], y = f.y + A.F[1] * e[0] + A.U[1] * e[1] + A.R[1] * e[2], z = f.z + A.F[2] * e[0] + A.U[2] * e[1] + A.R[2] * e[2];
      return { d: Math.hypot(E[0] - x, E[1] - z, E[2] - y), ck: __ph.fjCockpit(), upv: __ph.cam3.upv, err: window.__phErr || null }; }""")
    print(json.dumps(r))
    check(r['ck'] and r['d'] < 2, 'the cockpit camera sits at the pilot\'s eye (%.2f away)' % r['d'])
    check(r['upv'] is not None and not r['err'], 'the cockpit camera rolls with the jet, no errors')
    r = page.evaluate("""() => { const f = __ph.fighter(); f.roll = 0; __ph.keys.KeyD = true; __ph.tick(12, 16.7); __ph.keys.KeyD = false; __ph.tick(1, 16.7);
      const u = __ph.cam3.upv, A = __ph.fjAxes(f); return { roll: f.roll, camUpRight: u[0] * A.R[0] + u[2] * A.R[1] + u[1] * A.R[2] }; }""")
    check(abs(r['roll']) > 0.3 and abs(r['camUpRight']) < 0.1, 'the cockpit view banks with the jet ' + json.dumps(r))
    page.evaluate("""() => { const f = __ph.fighter(), W = 36864, G = __ph.GEO.plan.downtown; __ph.fjPlace(f, G[0] * W - 3800, G[1] * W + 600, 900, -0.12, -0.05, 950); __ph.fjSelect(0); }""")
    tick(page, 4)
    page.screenshot(path=OUT + 'fighter_hud_downtown.png')
    nan_ok(page, 'cockpit over downtown:')

    # ---- the cannon ----
    # a dive at a car on the runway: the car goes where the rounds will strike
    # (all in one go, so the page's own frames cannot move the jet between aiming and firing)
    hp0 = page.evaluate("""(rw) => { const f = __ph.fighter();
      const tx = rw.x, ty = rw.y, a = rw.a, pitch = -0.32, z = 420, back = z / Math.tan(-pitch) + 60;
      __ph.fjPlace(f, tx - Math.cos(a) * back, ty - Math.sin(a) * back, z, a, pitch, 800);
      __ph.fjSelect(0); __ph.FJ.view = 'chase'; __ph.lock.t = null;
      // where the rounds fired during the burst come down (the middle of it: the jet keeps moving meanwhile)
      const P = [0, 0, 0]; let pt = null;
      for (let k = 1; k < 800; k++) { __ph.fjRoundAt(f, k * 0.0005, P); if (P[2] < 8) { pt = [P[0] + f.fv[0] * f.V * 0.07, P[1] + f.fv[1] * f.V * 0.07]; break; } }
      const c = new __ph.Car('sedan', pt[0], pt[1], a); c.parked = true; c.ai = null; c.fjTag = 'gun'; __ph.game.cars.push(c);
      const hp = c.health;
      __ph.keys.Space = true; __ph.tick(9, 16.7); __ph.keys.Space = false;
      __ph.fjPlace(f, f.x, f.y, Math.max(f.z, 300), f.a, 0.3, f.V);
      return hp; }""", rw)
    page.screenshot(path=OUT + 'fighter_gun.png')
    tick(page, 20)
    r = page.evaluate(CAR, 'gun'); r['used'] = 578 - page.evaluate('() => __ph.fighter().am.gun')
    print(json.dumps(r))
    check(r['used'] > 5, 'Space fires the cannon (%d rounds)' % r['used'])
    check(r['dead'] or r['hp'] < hp0, 'the cannon damages a car (%s of %s)' % (r['hp'], hp0))

    # ---- rockets ----
    PULL_UP = "() => { const f = __ph.fighter(); __ph.fjPlace(f, f.x, f.y, Math.max(f.z, 300), f.a, 0.3, f.V); }"

    def run_at(kind, pitch, z, V, pull=True):
        """sets up a dive at the runway's middle, puts a car where the weapon will land, fires once"""
        return page.evaluate("""([rw, kind, pitch, z, V, pull]) => { const f = __ph.fighter();
          const back = z / Math.tan(-pitch) * (kind === 'bomb' ? 0.55 : 0.9);
          __ph.fjPlace(f, rw.x - Math.cos(rw.a) * back, rw.y - Math.sin(rw.a) * back, z, rw.a, pitch, V);
          __ph.fjSelect(kind === 'bomb' ? 2 : kind === 'rkt' ? 1 : 3);
          const hit = __ph.fjPredict(f, kind);
          if (!hit) return null;
          const c = new __ph.Car('sedan', hit.x, hit.y, rw.a); c.parked = true; c.ai = null; c.fjTag = kind; __ph.game.cars.push(c);
          const d0 = __ph.game.decals.length;
          __ph.keys.KeyJ = true; __ph.tick(1, 16.7); __ph.keys.KeyJ = false;
          // then pull out of the dive
          if (pull) __ph.fjPlace(f, f.x, f.y, Math.max(f.z, 300), f.a, 0.3, f.V);
          return { tag: kind, hit: [hit.x, hit.y, hit.z, hit.t], d0, hp0: c.health }; }""", [rw, kind, pitch, z, V, pull])

    page.evaluate("() => { __ph.FJ.view = 'chase'; }")
    r = run_at('rkt', -0.3, 700, 850, False)
    check(r is not None, 'the rocket pipper has an impact point')
    tick(page, 9)
    page.screenshot(path=OUT + 'fighter_rockets.png')
    page.evaluate(PULL_UP)
    for k in range(10):
        tick(page, 8)
        if page.evaluate("() => __ph.FJ.rockets.length") == 0:
            break
    s = page.evaluate("(r) => { const c = __ph.game.cars.find(c => c.fjTag === r.tag), f = __ph.fighter(); return { dead: !c || c.dead, hp: c ? c.health : 0, decals: __ph.game.decals.length, left: f.am.rkt, max: f.max.rkt }; }", r)
    print(json.dumps(s))
    check(s['left'] <= s['max'] - 2, 'J fires a ripple of rockets (%d left)' % s['left'])
    check(s['decals'] > r['d0'], 'the rockets explode where they land')
    check(s['dead'] or s['hp'] < r['hp0'], 'the rockets destroy the car at the pipper')
    tick(page, 30)

    # ---- bombs: a bombing run, the HUD's pipper exactly on the predicted impact ----
    page.evaluate("""(rw) => { const f = __ph.fighter(), back = 1500; __ph.fjPlace(f, rw.x - Math.cos(rw.a) * back, rw.y - Math.sin(rw.a) * back, 700, rw.a, -0.35, 800); __ph.fjSelect(2); __ph.FJ.view = 'cockpit'; __ph.FJ.ccip = null; }""", rw)
    tick(page, 2)
    r = page.evaluate("""() => { const C = __ph.FJ.ccip; if (!C) return null; const q = __ph.w2s(C.x, C.z, C.y); return { sx: C.sx, sy: C.sy, qx: q[0], qy: q[1] }; }""")
    check(r is not None, 'the HUD shows the bomb pipper (CCIP)')
    if r:
        check(abs(r['sx'] - r['qx']) < 1.5 and abs(r['sy'] - r['qy']) < 1.5, 'the pipper sits exactly over the predicted impact in the 3D view')
    page.screenshot(path=OUT + 'fighter_bombing_run.png')
    r = run_at('bomb', -0.4, 900, 750)
    check(r is not None, 'the bomb pipper has an impact point')
    peds = page.evaluate("""(r) => { for (let k = 0; k < 3; k++) { const q = new __ph.Ped(Math.floor(r.hit[0] / 32), Math.floor(r.hit[1] / 32)); q.x = r.hit[0] + 40 + k * 20; q.y = r.hit[1] + 30; q.fjTag = 'bombped'; __ph.game.peds.push(q); } return 3; }""", r)
    page.evaluate("() => { __ph.FJ.view = 'chase'; }")
    t_fall = r['hit'][3]
    tick(page, max(1, int(t_fall * 60 * 0.5)))
    page.screenshot(path=OUT + 'fighter_bomb_falling.png')
    for k in range(20):
        tick(page, 10)
        if page.evaluate("() => __ph.FJ.bombs.length") == 0:
            break
    # (a camera placed by hand, looking at where the bomb went off)
    page.evaluate("(h) => { __ph.cam3.fixed = { eye: [h[0] - 700, 420, h[1] - 500], tgt: [h[0], 40, h[1]], fov: 55, fog: 3000 }; }", r['hit'])
    tick(page, 4)
    page.screenshot(path=OUT + 'fighter_bomb_blast.png')
    page.evaluate("() => { __ph.cam3.fixed = null; }")
    s = page.evaluate("""(r) => { const c = __ph.game.cars.find(c => c.fjTag === r.tag), f = __ph.fighter(); return { dead: !c || c.dead, decals: __ph.game.decals.length, left: f.am.bomb, max: f.max.bomb,
      down: __ph.game.peds.filter(q => q.fjTag === 'bombped' && q.state === 'down').length }; }""", r)
    print(json.dumps(s))
    check(s['left'] == s['max'] - 1, 'J drops one bomb')
    check(s['decals'] > r['d0'], 'the bomb explodes where it lands')
    check(s['dead'], 'the bomb destroys the car at the pipper')
    check(s['down'] >= 2, 'the blast knocks people over (%d of 3)' % s['down'])

    # ---- a Sidewinder at a locked target ----
    check(page.evaluate(BOARD), 'still in the fighter')
    r = page.evaluate("""(rw) => { const f = __ph.fighter(), back = 2600; __ph.fjPlace(f, rw.x - Math.cos(rw.a) * back, rw.y - Math.sin(rw.a) * back + 300, 600, rw.a, -0.12, 800);
      const c = new __ph.Car('sedan', rw.x, rw.y, 0); c.parked = true; c.ai = null; c.fjTag = 'aim9'; __ph.game.cars.push(c);
      __ph.lock.t = c; __ph.lock.manual = true; __ph.fjSelect(3);
      __ph.keys.KeyJ = true; __ph.tick(1, 16.7); __ph.keys.KeyJ = false;
      __ph.fjPlace(f, f.x, f.y, f.z, f.a, 0.3, f.V);
      return { n: __ph.FJ.msl.length }; }""", rw)
    check(r['n'] == 1, 'J fires a Sidewinder at the locked target')
    for k in range(20):
        tick(page, 10)
        if page.evaluate("() => __ph.FJ.msl.length") == 0:
            break
    s = page.evaluate(CAR, 'aim9')['dead']
    check(s, 'the Sidewinder chases and destroys its target')
    nan_ok(page, 'after the weapons:')

    # ---- landing at Lambert, and the ground crew rearms it ----
    check(page.evaluate(BOARD), 'still in the fighter')
    r = page.evaluate("""(rw) => { const f = __ph.fighter(), back = rw.len / 2 - 50; __ph.fjPlace(f, rw.x - Math.cos(rw.a) * back, rw.y - Math.sin(rw.a) * back, 30, rw.a, -0.035, 430);
      f.gear = 1; f.thr = 0.3; f.spool = 0.3; __ph.lock.t = null; __ph.tick(220, 16.7);
      return { air: f.air, dead: f.dead, v: f.v }; }""", rw)
    print(json.dumps(r))
    check(not r['air'] and not r['dead'], 'it lands on the runway')
    r = page.evaluate("""() => { const f = __ph.fighter(); f.v = 0; f.thr = 0; f.spool = 0; __ph.keys.KeyS = true; __ph.tick(4, 16.7); __ph.keys.KeyS = false; __ph.tick(170, 16.7);
      return { am: f.am, max: f.max, hp: f.hp, mhp: f.T.hp }; }""")
    print(json.dumps(r))
    check(r['am'] == r['max'] and r['hp'] == r['mhp'], 'stopped at Lambert it is rearmed and repaired')

    # ---- getting out ----
    r = page.evaluate("() => { const f = __ph.fighter(); f.v = 0; __ph.toggleVehicle(); return { out: !__ph.player.plane, hud: __ph.fjIn() }; }")
    check(r['out'] and not r['hud'], 'E gets out on the ground')
    tick(page, 5)
    nan_ok(page, 'at the end:')

    print('JS ERRORS', errors[:10])
    if errors:
        fails.append('js errors')
    print('FAILS:', len(fails))
    for f in fails:
        print('  ' + f)
    browser.close()
