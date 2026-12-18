"""The F/A-18's secret fifth weapon, the nuke (08zn_nuke.js, FJ_W's fifth entry in 06d_fighter.js): Q and the
mouse wheel never step to it and the controls screen does not list it, the 5 key picks it, it is safe on the
ground, J drops it where the HUD's pipper says, it goes off, every car and person inside NUKE.R_KILL is wiped out
as the shockwave reaches them (and nothing further out), you go to five stars, the shockwave slams the jet and
shakes the camera, a blast right under the jet destroys it, on foot it throws you or knocks you out, in a car it
shoves you, it reloads and rearms, the cloud draws in the chase and cockpit views, and no runtime errors.

Run: python tests/nuke.py   (after python build.py). Ends with FAILS: 0 when everything passes.
The page's own animation frames are stopped, so the game only moves when __ph.tick steps it."""
import json
import math
from playwright.sync_api import sync_playwright

from common import OUT, launch, goto
errors, fails = [], []
W = 36864


def check(cond, msg):
    print(('PASS ' if cond else 'FAIL ') + msg)
    if not cond:
        fails.append(msg)


BOARD = """() => { const f = __ph.fighter(), P = __ph.player;
  if (P.plane === f) return true;
  if (P.car) __ph.toggleVehicle();
  if (f.dead) f.reset();
  __ph.game.fade = null; P.down = 0; P.x = f.x + 30; P.y = f.y + 40; P.z = f.z;
  __ph.toggleVehicle();
  return P.plane === f; }"""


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
    # (from here only __ph.tick moves the game: every check is exact, whatever the machine's speed)
    page.evaluate("() => { window.requestAnimationFrame = () => 0; __ph.CYCLE.run = false; __ph.game.clock = 14; }")
    page.wait_for_timeout(400)
    tick(page, 2)
    check(page.evaluate("() => !!__ph.NUKE"), 'the nuke is there (__ph.NUKE)')

    # ---- it is secret: not in the controls list, not on the Q cycle ----
    ctl = page.evaluate("() => document.getElementById('controls').textContent")
    check('nuke' not in ctl.lower() and 'b61' not in ctl.lower() and 'nuclear' not in ctl.lower(), 'the controls screen does not list it')
    r = page.evaluate("() => { const w = __ph.FJ_W[4]; return { n: __ph.FJ_W.length, k: w && w.k, secret: w && w.secret }; }")
    check(r == {'n': 5, 'k': 'nuke', 'secret': True}, 'the fifth weapon is the secret nuke ' + json.dumps(r))
    check(page.evaluate(BOARD), 'E boards the fighter')
    tick(page, 3)
    r = page.evaluate("""() => { const f = __ph.fighter(), fw = [], bw = [];
      __ph.fjSelect(0); for (let k = 0; k < 12; k++) { __ph.fjNext(1); fw.push(f.sel); }
      __ph.fjSelect(0); for (let k = 0; k < 12; k++) { __ph.fjNext(-1); bw.push(f.sel); }
      __ph.fjSelect(4); __ph.fjNext(1); const fromNuke = f.sel; __ph.fjSelect(4); __ph.fjNext(-1); const fromNukeBack = f.sel;
      __ph.fjSelect(0); return { fw, bw, fromNuke, fromNukeBack }; }""")
    print(json.dumps(r))
    check(4 not in r['fw'] and 4 not in r['bw'], 'Q (and the mouse wheel) never step to it, either way')
    check(sorted(set(r['fw'])) == [0, 1, 2, 3] and sorted(set(r['bw'])) == [0, 1, 2, 3], 'Q still steps through the other four')
    check(r['fromNuke'] == 0 and r['fromNukeBack'] == 3, 'from the nuke, Q goes on to the gun (and back to the Sidewinders)')
    # the 5 key, pressed for real
    page.focus('#game')
    page.keyboard.press('Digit5')
    tick(page, 1)
    r = page.evaluate("() => { const f = __ph.fighter(); return { sel: f.sel, nk: __ph.fjAmmo(f, 'nuke'), am: f.am, st: f.st.filter(s => s.type === 'nuke').length }; }")
    print(json.dumps(r))
    check(r['sel'] == 4, 'the 5 key picks it')
    check(r['nk'] == 1 and r['st'] == 1, 'one B61 hangs on the centreline station')
    check('nuke' not in r['am'], 'its count is kept apart from the four everyday weapons (am)')
    check(page.evaluate("() => __ph.NUKE.ready"), "picking it makes the blast's noise volume ready")

    # ---- safe on the ground ----
    r = page.evaluate("""() => { const f = __ph.fighter(); __ph.keys.KeyJ = true; __ph.tick(3, 16.7); __ph.keys.KeyJ = false; __ph.tick(1, 16.7);
      return { air: f.air, nk: __ph.fjAmmo(f, 'nuke'), falling: __ph.FJ.bombs.length, blasts: __ph.NUKE.list.length }; }""")
    check(not r['air'] and r['nk'] == 1 and r['falling'] == 0 and r['blasts'] == 0, 'on the ground J does not drop it (master arm safe) ' + json.dumps(r))

    # ---- the cards and the HUD with it picked, chase and cockpit ----
    G = page.evaluate("() => __ph.GEO.plan.downtown")
    # a stretch of south city to drop it on (away from downtown's towers, so the jet is clear of them)
    tx, ty = 0.763 * W, 0.6 * W
    page.evaluate("([x, y]) => { const f = __ph.fighter(); __ph.fjPlace(f, x - 2400, y + 300, 2200, 0, 0, 900); __ph.fjSelect(4); __ph.FJ.view = 'chase'; }", [tx, ty])
    # (the chase camera eases round after the jumps the test makes, so let it settle first)
    tick(page, 40)
    page.evaluate("([x, y]) => { const f = __ph.fighter(); __ph.fjPlace(f, x - 2400, y + 300, 2200, 0, 0, 900); __ph.FJ.ccip = null; }", [tx, ty])
    tick(page, 3)
    r = page.evaluate("""() => { const C = __ph.FJ.ccip; if (!C) return null; const q = __ph.w2s(C.x, C.z, C.y); return { sx: C.sx, sy: C.sy, qx: q[0], qy: q[1], err: window.__phErr || null }; }""")
    check(r is not None and not r['err'], 'the chase view draws the nuke card and its pipper')
    if r:
        check(abs(r['sx'] - r['qx']) < 1.5 and abs(r['sy'] - r['qy']) < 1.5, 'the nuke pipper sits exactly over the predicted impact')
    page.evaluate("() => { __ph.FJ.view = 'cockpit'; __ph.FJ.ccip = null; }")
    tick(page, 3)
    check(page.evaluate("() => !!__ph.FJ.ccip && !window.__phErr"), 'the cockpit HUD shows the nuke pipper without errors')
    page.screenshot(path=OUT + 'nuke_cockpit_pipper.png')
    page.evaluate("() => { __ph.FJ.view = 'chase'; }")

    # ---- the drop: cars and people round the predicted impact, inside and outside the blast's reach ----
    hit = page.evaluate("""() => { const f = __ph.fighter(), h = __ph.fjPredict(f, 'nuke'); return h && [h.x, h.y, h.z, h.t]; }""")
    check(hit is not None, 'the nuke has a predicted impact point')
    R = page.evaluate("() => __ph.NUKE.R_KILL")
    inside = [300, 900, 1500, 2100, R - 120]
    outside = [R + 650, R + 1300]
    page.evaluate("""([h, ins, outs]) => {
      // (a fixed camera high over the spot: everything placed stays on screen, so none of it is tidied away)
      __ph.cam3.fixed = { eye: [h[0] + 1, 7000, h[1] + 2600], tgt: [h[0], 0, h[1]], fov: 62, fog: 14000 };
      const put = (d, a, tag) => {
        const x = h[0] + Math.cos(a) * d, y = h[1] + Math.sin(a) * d;
        const c = new __ph.Car('sedan', x, y, a + 1); c.parked = true; c.ai = null; c.touched = true; c.nkTag = tag; c.nkD = d; c.x0 = x; c.y0 = y; __ph.game.cars.push(c);
        const q = new __ph.Ped(Math.floor(x / 32), Math.floor(y / 32)); q.x = x + Math.cos(a) * 40; q.y = y + Math.sin(a) * 40; q.state = 'idle'; q.nkTag = tag; q.nkD = d + 40; __ph.game.peds.push(q);
      };
      // (the ones inside are laid out away from the river to the east: with the buildings round ground zero vaporised,
      // nothing stops a wreck thrown from close in, and one that lands in the river is gone)
      // (and the ones further out on dry land: a car put in the river now drowns, 02c_river.js)
      ins.forEach((d, i) => put(d, Math.PI + (i - 2) * 0.55, 'in'));
      outs.forEach((d, i) => { let a = 0.6 + i * 2.1; for (let k = 0; k < 20 && __ph.bedAt(h[0] + Math.cos(a) * d, h[1] + Math.sin(a) * d) < -0.5; k++) a += 0.25; put(d, a, 'out'); });
    }""", [hit, inside, outside])
    tick(page, 2)
    r = page.evaluate("""() => { const f = __ph.fighter(); __ph.keys.KeyJ = true; __ph.tick(1, 16.7); __ph.keys.KeyJ = false;
      const b = __ph.FJ.bombs.find(b => b.W.k === 'nuke'); return { falling: !!b, nk: __ph.fjAmmo(f, 'nuke'), stores: f.st.filter(s => s.type === 'nuke' && s.n > 0).length, tti: b && b.tti }; }""")
    print(json.dumps(r))
    check(r['falling'] and r['nk'] == 0 and r['stores'] == 0, 'J drops it in the air, and it leaves the jet')
    check(r['tti'] and abs(r['tti'] - hit[3]) < 0.2, 'it knows how long it will fall (the HUD counts down)')
    # fly on, level, and wait for it to land
    boom = None
    for k in range(120):
        tick(page, 6)
        s = page.evaluate("() => { const b = __ph.NUKE.list[0]; return { n: __ph.NUKE.list.length, falling: __ph.FJ.bombs.length, b: b ? [b.x, b.y, b.z, b.t] : null, err: window.__phErr || null }; }")
        if s['b']:
            boom = s['b']
            break
    check(boom is not None, 'it goes off where it lands')
    if boom:
        dd = math.hypot(boom[0] - hit[0], boom[1] - hit[1])
        check(dd < 80, 'it goes off where the pipper said (%.0f off)' % dd)
        r = page.evaluate("() => ({ stars: __ph.heatLevel(), crime: __ph.game.crime && __ph.game.crime.label, decals: __ph.game.decals.length })")
        check(r['stars'] == 5, 'a nuke is five stars at once (%s)' % r['stars'])
        check(bool(r['crime']), 'with a callout (%s)' % r['crime'])
        # the front reaches each in turn: step until it is past the last one placed inside
        before = page.evaluate("() => { const f = __ph.fighter(); return { hp: f.hp, V: f.V, fv: f.fv.slice() }; }")
        hitT, kicked = None, None
        for k in range(400):
            tick(page, 1)
            # (each wreck's fastest speed outward, away from ground zero: a wreck thrown into a building stops at once)
            s = page.evaluate("""() => { const b = __ph.NUKE.list[0], f = __ph.fighter();
              for (const c of __ph.game.cars) if (c.nkTag) { const ux = (c.x0 - b.x) / c.nkD, uy = (c.y0 - b.y) / c.nkD; c.nkOut = Math.max(c.nkOut || 0, c.vx * ux + c.vy * uy); }
              return { t: b.t, rs: __ph.NUKE.front(b.t), me: b.hitMe, shk: !!f.shk, dead: f.dead, hp: f.hp, shake: __ph.cam.shake }; }""")
            if s['me'] and hitT is None:
                hitT = s
            if s['rs'] > R + 1400 and hitT:
                break
        r = page.evaluate("""() => {
          const cars = __ph.game.cars.filter(c => c.nkTag), peds = __ph.game.peds.filter(q => q.nkTag);
          const moved = c => ((c.x - c.x0) * (c.x0 - __ph.NUKE.list[0].x) + (c.y - c.y0) * (c.y0 - __ph.NUKE.list[0].y)) / Math.max(1, c.nkD);
          return { carsIn: cars.filter(c => c.nkTag === 'in').map(c => [Math.round(c.nkD), c.dead, Math.round(moved(c)), Math.round(c.nkOut || 0)]),
            carsOut: cars.filter(c => c.nkTag === 'out').map(c => [Math.round(c.nkD), c.dead, Math.round(c.health)]),
            pedsIn: peds.filter(q => q.nkTag === 'in').map(q => [Math.round(q.nkD), q.state]), pedsOut: peds.filter(q => q.nkTag === 'out').map(q => [Math.round(q.nkD), q.state]),
            nIn: cars.filter(c => c.nkTag === 'in').length, nPedIn: peds.filter(q => q.nkTag === 'in').length, stats: __ph.NUKE.stats }; }""")
        print(json.dumps(r))
        check(r['nIn'] == len(inside) and r['nPedIn'] == len(inside), 'every car and person placed inside is still there to check')
        check(all(c[1] for c in r['carsIn']), 'every car inside the blast\'s reach is wrecked')
        check(all(c[3] > 120 for c in r['carsIn']), 'and thrown outward, away from ground zero (fastest outward %s)' % [c[3] for c in r['carsIn']])
        check(all(q[1] == 'down' for q in r['pedsIn']), 'every person inside the blast\'s reach is knocked flat')
        check(not any(c[1] for c in r['carsOut']), 'cars further out are not wrecked')
        check(not any(q[1] == 'down' for q in r['pedsOut']), 'people further out are not knocked down (they run)')
        check(page.evaluate("() => __ph.game.cars.filter(c => !c.dead && !c.player && c.nkTag === undefined && Math.hypot(c.x - __ph.NUKE.list[0].x, c.y - __ph.NUKE.list[0].y) < __ph.NUKE.R_KILL - 100 && c.deadAt === undefined).length") == 0,
              'no car at all is left whole inside the reach')
        # the jet
        print('hit', json.dumps(hitT), json.dumps(before))
        check(hitT is not None, 'the shockwave reaches the jet')
        if hitT:
            check(hitT['shk'], 'it slams the jet (a shove and a tumble in its flight model)')
            check(hitT['hp'] < before['hp'], 'and damages it (%d of %d)' % (hitT['hp'], before['hp']))
            check(hitT['shake'] > 15, 'the camera shakes hard (%.1f)' % hitT['shake'])
        after = page.evaluate("() => { const f = __ph.fighter(); return { V: f.V, fv: f.fv.slice(), dead: f.dead, err: window.__phErr || null }; }")
        turn = math.degrees(math.acos(max(-1, min(1, sum(a * b for a, b in zip(before['fv'], after['fv']))))))
        check(turn > 3 or abs(after['V'] - before['V']) > 60, 'the shove changes the jet\'s flight (%.1f degrees, speed %d to %d)' % (turn, before['V'], after['V']))
        check(not after['dead'], 'released from high up, the jet survives it')
        check(page.evaluate("() => __ph.NUKE.stats.maxShake") > 20, 'the shake peaks hard')
        # (the pilot recovers: wings level again, flying on)
        page.evaluate("() => { const f = __ph.fighter(); __ph.fjPlace(f, f.x, f.y, Math.max(f.z, 1800), Math.PI, 0, 900); __ph.clearPolice(); }")
        page.evaluate("() => { __ph.cam3.fixed = null; }")
        tick(page, 2)
        page.screenshot(path=OUT + 'nuke_chase_after.png')
        # the cloud keeps drawing as it rises (a few frames later on), in the chase view and the cockpit
        tick(page, 60, 100)
        r = page.evaluate("() => ({ err: window.__phErr || null, n: __ph.NUKE.list.length, t: __ph.NUKE.list[0] && __ph.NUKE.list[0].t })")
        check(not r['err'] and r['n'] == 1, 'the cloud goes on (t %.1f s) without errors' % (r['t'] or 0))
        page.evaluate("([h]) => { const f = __ph.fighter(); __ph.fjPlace(f, h[0] - 6000, h[1] + 1500, 2000, -0.24, 0, 800); __ph.FJ.view = 'cockpit'; }", [hit])
        tick(page, 3)
        page.screenshot(path=OUT + 'nuke_cockpit_cloud.png')
        check(not page.evaluate("() => window.__phErr"), 'the cloud draws from the cockpit')
        page.evaluate("() => { __ph.FJ.view = 'chase'; }")

    # ---- reloading and rearming ----
    check(page.evaluate("() => __ph.fjIn() && !__ph.game.fade"), 'still flying the jet')
    r = page.evaluate("""() => { const f = __ph.fighter(), w = __ph.FJ_W[4]; __ph.clearPolice(); const before = __ph.fjAmmo(f, 'nuke'); f.nkRl = w.reload - 0.05; __ph.tick(10, 16.7); return { before, nk: __ph.fjAmmo(f, 'nuke'), rl: w.reload }; }""")
    check(r['before'] == 0 and r['nk'] == 1 and r['rl'] >= 90, 'after its long reload (%d s) it is back' % r['rl'])
    r = page.evaluate("() => { const f = __ph.fighter(); f.nk = 0; f.st.find(s => s.type === 'nuke').n = 0; __ph.fjRearm(f, true); return { nk: __ph.fjAmmo(f, 'nuke'), st: f.st.find(s => s.type === 'nuke').n }; }")
    check(r['nk'] == 1 and r['st'] == 1, 'rearming at Lambert brings a new one')

    # ---- right under the jet: destroyed ----
    page.evaluate("() => { __ph.NUKE.list.length = 0; __ph.clearPolice(); __ph.game.fade = null; }")
    check(page.evaluate(BOARD), 'back in the jet')
    r = page.evaluate("""([x, y]) => { const f = __ph.fighter(); __ph.fjPlace(f, x, y, 700, 0, 0, 700); __ph.NUKE.boom(x + 300, y, 0); __ph.tick(30, 16.7);
      return { dead: f.dead, fade: __ph.game.fade && __ph.game.fade.title, inJet: __ph.player.plane === f }; }""", [tx, ty])
    print(json.dumps(r))
    check(r['dead'] and not r['inJet'], 'a blast right under the jet destroys it')
    check(r['fade'] == 'Knocked out', 'and knocks you out')
    page.evaluate("() => { __ph.game.fade = null; __ph.NUKE.list.length = 0; __ph.clearPolice(); }")

    # ---- on foot: thrown and hurt further out, knocked out close in ----
    r = page.evaluate("""([x, y]) => { const P = __ph.player; if (P.plane) { P.plane = null; } if (P.car) __ph.toggleVehicle();
      P.x = x; P.y = y; P.z = 0; P.down = 0; P.hp = 100; P.vx = 0; P.vy = 0; __ph.game.fade = null;
      __ph.NUKE.boom(x - 1750, y, 0); __ph.tick(150, 16.7);
      const b = __ph.NUKE.list[0];
      return { met: b.hitMe, hp: P.hp, fade: !!__ph.game.fade, moved: P.x - x }; }""", [tx + 3000, ty + 2000])
    print(json.dumps(r))
    check(r['met'] and r['hp'] < 100 and not r['fade'], 'on foot further out it hurts you but you stay up (hp %d)' % r['hp'])
    check(r['moved'] > 20, 'and throws you away from the blast (%d)' % r['moved'])
    page.evaluate("() => { __ph.game.fade = null; __ph.NUKE.list.length = 0; __ph.clearPolice(); }")
    r = page.evaluate("""([x, y]) => { const P = __ph.player; P.x = x; P.y = y; P.hp = 100; P.down = 0; __ph.NUKE.boom(x - 500, y, 0); __ph.tick(60, 16.7);
      return { fade: __ph.game.fade && __ph.game.fade.title }; }""", [tx + 3000, ty + 2000])
    check(r['fade'] == 'Knocked out', 'on foot close in it knocks you out')
    page.evaluate("() => { __ph.game.fade = null; __ph.NUKE.list.length = 0; __ph.clearPolice(); }")
    tick(page, 5)

    # ---- in a car: shoved ----
    r = page.evaluate("""([x, y]) => { const P = __ph.player; P.down = 0; P.hp = 100; __ph.game.fade = null;
      const c = new __ph.Car('sedan', x, y, 0); __ph.game.cars.push(c); P.x = c.x + 20; P.y = c.y; __ph.toggleVehicle();
      const inCar = P.car === c; c.vx = 0; c.vy = 0; const x0 = c.x;
      __ph.NUKE.boom(x - 2600, y, 0); let top = 0; for (let k = 0; k < 220; k++) { __ph.tick(1, 16.7); top = Math.max(top, Math.hypot(c.vx, c.vy)); }
      return { inCar, top: Math.round(top), moved: Math.round(c.x - x0), hp: Math.round(c.health), max: c.maxHp, fade: !!__ph.game.fade }; }""", [tx + 3000, ty + 2000])
    print(json.dumps(r))
    check(r['inCar'], 'in a car')
    check(r['top'] > 120 and r['moved'] > 20, 'the shockwave shoves the car away from the blast (%d a second)' % r['top'])
    check(not r['fade'], 'out there it does not knock you out')

    # ---- the nuke's camera (NKCAM): two seconds before it goes off the view cuts to it from far off, circles it,
    # holds two seconds after the blast and cuts back; V ends it; a jet diving at the ground meanwhile pulls up ----
    DROP = """([x, y, view]) => { const f = __ph.fighter(), P = __ph.player, g = __ph.game;
      g.fade = null; __ph.cam3.fixed = null; __ph.clearPolice(); f.shk = null;
      __ph.fjPlace(f, x, y, 2200, 0, 0, 900); __ph.fjRearm(f); __ph.fjSelect(4); __ph.FJ.view = view;
      const n0 = __ph.NUKE.list.length; window.__nkN = __ph.NUKE.list.slice(-1)[0];
      __ph.keys.KeyJ = true; __ph.tick(1, 16.7); __ph.keys.KeyJ = false;
      const b = __ph.FJ.bombs.find(b => b.W.k === 'nuke'); window.__nkB = b;
      let left = null;
      for (let k = 0; k < 900 && !__ph.NKCAM.on; k++) { __ph.tick(1, 16.7); if (__ph.NKCAM.on) left = b.imp.t - b.t; }
      const F = __ph.cam3.fixed, N = __ph.NKCAM;
      return { b: !!b, imp: b && b.imp && [b.imp.x, b.imp.y, b.imp.z, b.imp.t], on: N.on, left, mine: F === N.F, ck: __ph.fjCockpit(),
        dist: F ? Math.hypot(F.eye[0] - N.x, F.eye[2] - N.y) : 0, look: F ? [F.tgt[0], F.tgt[2]] : null, err: window.__phErr || null }; }"""
    page.evaluate(BOARD)
    r = page.evaluate(DROP, [tx - 2400, ty + 300, 'cockpit'])
    print(json.dumps(r))
    check(r['b'] and r['imp'] is not None, 'a dropped nuke knows where and when it will land')
    check(r['on'] and r['mine'], 'the camera cuts away from the jet to the blast')
    check(r['left'] is not None and 1.8 < r['left'] <= 2.0, 'it cuts about two seconds before the blast (%s s)' % r['left'])
    check(not r['ck'], 'the cockpit view gives way to it')
    check(abs(r['dist'] - 5200) < 80, 'it watches from far off, about 5200 away (%d)' % r['dist'])
    if r['look'] and r['imp']:
        check(math.hypot(r['look'][0] - r['imp'][0], r['look'][1] - r['imp'][1]) < 5, 'it looks at where the nuke will go off')
    r = page.evaluate("""() => { const N = __ph.NUKE, a0 = __ph.NKCAM.ang; let t = 0, pull = false;
      for (let k = 0; k < 400 && __ph.FJ.bombs.includes(window.__nkB); k++) { __ph.tick(1, 16.7); pull = pull || !!__ph.fighter().apull; }
      const b = N.list[N.list.length - 1]; __ph.tick(60, 16.7); const at1 = __ph.NKCAM.on;
      __ph.tick(70, 16.7);
      return { boom: b && b !== window.__nkN ? [b.x, b.y] : null, turned: __ph.NKCAM.ang - a0, at1, after: __ph.NKCAM.on, fixed: !!__ph.cam3.fixed, ck: __ph.fjCockpit(), pull, err: window.__phErr || null }; }""")
    print(json.dumps(r))
    imp = page.evaluate("() => { const b = window.__nkB; return [b.imp.x, b.imp.y]; }")
    check(r['boom'] is not None and math.hypot(r['boom'][0] - imp[0], r['boom'][1] - imp[1]) < 30, 'it goes off where the camera was looking')
    check(r['turned'] > 0.05, 'the camera circles slowly round the blast')
    check(r['at1'] and not r['after'] and not r['fixed'], 'it stays about two seconds after the blast, then goes back to the jet')
    check(r['ck'], 'back in the cockpit view it came from')
    check(not r['pull'], 'flying level and high, the jet is left alone (no pull-up)')
    # V ends it
    page.evaluate(BOARD)
    r = page.evaluate(DROP, [tx - 2400, ty + 300, 'cockpit'])
    check(r['on'], 'the camera cuts away again for a second nuke')
    page.keyboard.press('v'); tick(page, 1)
    r = page.evaluate("() => ({ on: __ph.NKCAM.on, fixed: !!__ph.cam3.fixed, view: __ph.FJ.view })")
    check(not r['on'] and not r['fixed'] and r['view'] == 'cockpit', 'V cancels it, without also switching the jet view ' + json.dumps(r))
    tick(page, 300)
    # a jet diving at the ground while the camera is away pulls itself up
    page.evaluate(BOARD)
    r = page.evaluate(DROP, [tx - 2400, ty + 300, 'chase'])
    check(r['on'], 'the camera cuts away for a third nuke')
    r = page.evaluate("""([x, y]) => { const f = __ph.fighter(); __ph.fjPlace(f, x, y, 650, Math.PI, -0.55, 750);
      let low = 1e9, pull = false;
      for (let k = 0; k < 200; k++) { __ph.tick(1, 16.7); if (f.dead) break; low = Math.min(low, f.z - __ph.groundAt(f.x, f.y, f.z + 5)); pull = pull || !!f.apull; }
      return { dead: f.dead, low: Math.round(low), pull, climbing: f.fv[2] > 0, err: window.__phErr || null }; }""", [tx - 14000, ty])
    print(json.dumps(r))
    check(r['pull'] and not r['dead'] and r['low'] > 0 and r['climbing'], 'diving at the ground while it is away, the jet pulls itself up ' + json.dumps(r))
    tick(page, 300)

    r = page.evaluate("() => ({ err: window.__phErr || null })")
    check(not r['err'], 'no runtime errors ' + json.dumps(r))
    print('JS ERRORS', errors[:10])
    if errors:
        fails.append('js errors')
    print('FAILS:', len(fails))
    for f in fails:
        print('  ' + f)
    browser.close()
