"""The AC-130J gunship (06e_gunship.js): it waits on Lambert's north runway; boarding it; a click on the city map picks
the place to circle and the autopilot takes off, flies there and holds a left-hand orbit; manual flying cancels the
autopilot and O puts it back; the sensor view (V): its camera at the sensor ball looking at the spot, the mouse moving
the spot, the ball's limits, zoom and the infrared picture; the city filling in round where it looks; each weapon
landing where the crosshair is (the 30 mm, the 105 mm, a Griffin riding the laser, a GBU-39), the 105 wrecking a car,
tracking a moving car, ammunition and reloads, the guns safe on the ground, rearming at Lambert, jumping out.
Screenshots go to tests/out/gunship_*.png.

Run: python tests/gunship.py   (after python build.py). Ends with FAILS: 0 when everything passes."""
import json
from playwright.sync_api import sync_playwright

from common import OUT, launch, goto
fails = []


def check(cond, msg, extra=None):
    print(('PASS ' if cond else 'FAIL ') + msg + (' ' + json.dumps(extra) if extra is not None else ''))
    if not cond:
        fails.append(msg)


STATE = """() => { const g = __ph.gunship(), G = __ph.GS; return { air: g.air, dead: g.dead, z: g.z, v: g.v, roll: g.roll, a: g.a,
  d: Math.hypot(g.x - G.tx, g.y - G.ty), h: g.z - G.tz, ap: G.ap, err: window.__phErr || null }; }"""

with sync_playwright() as p:
    b = launch(p, ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'])
    page = b.new_page(viewport={'width': 1280, 'height': 720})
    errs = []
    page.on('pageerror', lambda e: errs.append(str(e)))
    goto(page)
    page.click('#play')
    page.wait_for_timeout(500)
    ev = page.evaluate
    ev("() => { __ph.CYCLE.run = false; __ph.game.clock = 13; __ph.INT.leave(); }")
    tick = lambda n, ms=33: ev("([n, ms]) => __ph.tick(n, ms)", [n, ms])

    # ---- it waits on the north runway at Lambert, lined up with it ----
    r = ev("""() => { const g = __ph.gunship(), L = __ph.LAM; if (!g) return null; const q = L.L(g.x, g.y);
      return { a: q[0], n: q[1], head: Math.abs(Math.atan2(Math.sin(g.a - L.TH), Math.cos(g.a - L.TH))), air: g.air, hp: g.hp, tile: __ph.tileAt(g.x, g.y) }; }""")
    check(r and abs(r['n'] - 560) < 5 and r['a'] < -1000 and r['head'] < 0.01, 'the gunship waits at the west end of runway 12L, lined up', r)

    # ---- boarding ----
    ev("() => { const g = __ph.gunship(), P = __ph.player; if (P.car) __ph.toggleVehicle(); P.x = g.x + 40; P.y = g.y + 90; P.z = g.z; __ph.toggleVehicle(); }")
    check(ev("() => __ph.gsIn() && __ph.GS.view === 'pilot'"), 'E boards it, in the pilot\'s view')

    # ---- safe on the ground ----
    ev("() => { __ph.GS.view = 'gunner'; __ph.gsSelect(1); __ph.GS.click = true; }"); tick(3)
    check(ev("() => __ph.gunship().am.how === 100 && __ph.GS.shots.length === 0"), 'the guns are safe on the ground')
    ev("() => { __ph.GS.view = 'pilot'; }")

    # ---- a click on the city map picks the orbit and closes the map ----
    # (a street in Ferguson, 5000 east of the gunship: low houses all round, so no tower stands between the guns and
    # the crosshair as it circles; downtown a tower can, and then the round stops on it as it should)
    T = ev("""() => { const s = __ph.gunship(); const e = __ph.nearestEdge(s.x + 5000, s.y, 900, q => !q.z && q.kind !== 'ramp' && q.kind !== 'carriage');
      const o = __ph.lanePoint(e.e, true, 0, e.e.len / 2, [0, 0, 0, 0, 0]); return [o[0], o[1]]; }""")
    page.keyboard.press('m'); page.wait_for_timeout(150)
    r = ev("""([x, y]) => { const M = __ph.MAPV, R = __ph.mapRect(), s = __ph.mapScale(R); M.cx = x; M.cy = y;
      const sx = R.x + R.w / 2, sy = R.y + R.h / 2; __ph.NAV.mapClick(sx, sy);
      return { state: __ph.game.state, tx: __ph.GS.tx, ty: __ph.GS.ty, ap: __ph.GS.ap, nav: __ph.NAV.on }; }""", T)
    check(r['state'] == 'play' and abs(r['tx'] - T[0]) < 30 and abs(r['ty'] - T[1]) < 30 and r['ap'] and not r['nav'],
          'a click on the map sets the orbit (not a route) and closes the map', r)

    # ---- the autopilot takes off, flies there and circles it to the left ----
    took = False
    for k in range(70):
        tick(30)
        s = ev(STATE)
        took = took or s['air']
        if s['dead'] or s['err']:
            break
        if k > 30 and abs(s['d'] - 2400) < 120 and abs(s['h'] - 2000) < 150:
            break
    check(took and not s['dead'], 'the autopilot takes off from the runway', s)
    tick(90)
    s0 = ev(STATE); tick(30); s1 = ev(STATE)
    turn = ((s1['a'] - s0['a'] + 3.14159) % 6.28318) - 3.14159
    check(abs(s1['d'] - 2400) < 150 and abs(s1['h'] - 2000) < 200, 'it holds the orbit: 2400 out, 2000 up', s1)
    check(s1['roll'] < -0.3 and turn < 0, 'a left-hand orbit (banked left, turning left)', [s1['roll'], turn])
    ev("() => __ph.BADGES.frame(1)")
    check(ev("() => __ph.save.badges.includes(__ph.BADGES.byId('gsup'))"), 'taking off earns the Spooky badge')
    page.screenshot(path=OUT + 'gunship_pilot.png')

    # ---- flying it by hand cancels the autopilot; O puts it back ----
    ev("() => { __ph.keys.KeyD = true; }"); tick(2); ev("() => { __ph.keys.KeyD = false; }")
    check(ev("() => !__ph.GS.ap"), 'a pilot\'s key takes over from the autopilot')
    page.keyboard.press('o'); page.wait_for_timeout(80)
    check(ev("() => __ph.GS.ap"), 'O puts the autopilot back on')
    tick(60)

    # ---- the sensor view ----
    page.keyboard.press('v'); page.wait_for_timeout(80)
    tick(5)
    r = ev("""() => { const G = __ph.GS, g = __ph.gunship(), E = __ph.cam3.eye, d = Math.hypot(E[0] - g.x, E[2] - g.y, E[1] - g.z);
      return { gunner: __ph.gsGunner(), eyeFromPlane: d, spot: Math.hypot(G.sx - G.tx, G.sy - G.ty), fov: __ph.cam3.fov * 180 / Math.PI, fx: Math.hypot(__ph.game.fx - G.sx, __ph.game.fy - G.sy), ir: G.irOn }; }""")
    check(r['gunner'] and r['eyeFromPlane'] < 140 and r['spot'] < 40, 'V: the sensor view, its camera at the ball looking at the orbit\'s middle', r)
    check(abs(r['fov'] - 13) < 0.5 and r['ir'], 'it starts in infrared, the medium field of view', r)
    check(r['fx'] < 1, 'the city fills in round where the sensor looks', r)
    tick(60)
    r = ev("""() => { const G = __ph.GS; let c = 0, q = 0; for (const o of __ph.game.cars) if (Math.hypot(o.x - G.sx, o.y - G.sy) < 1500) c++;
      for (const o of __ph.game.peds) if (Math.hypot(o.x - G.sx, o.y - G.sy) < 1200) q++; return { cars: c, peds: q }; }""")
    check(r['cars'] >= 3 and r['peds'] >= 3, 'cars and people round the spot', r)
    page.screenshot(path=OUT + 'gunship_sensor.png')

    # ---- moving the crosshair, and the ball's limits ----
    r = ev("""() => { const G = __ph.GS, x0 = G.sx, y0 = G.sy; __ph.gsSlew(0.08, 0); __ph.tick(1, 33); const m = Math.hypot(G.sx - x0, G.sy - y0);
      __ph.gsSlew(-0.08, 0); __ph.tick(1, 33); return { moved: m, back: Math.hypot(G.sx - x0, G.sy - y0) }; }""")
    check(r['moved'] > 15 and r['back'] < r['moved'], 'the mouse moves the crosshair over the ground', r)
    r = ev("""() => { const G = __ph.GS, g = __ph.gunship(); __ph.gsSlew(0, -40); __ph.tick(1, 33); const rel = ((G.az - g.a + 9 * Math.PI) % (2 * Math.PI)) - Math.PI;
      const out = { el: G.el, rel, lim: G.limit }; __ph.gsSetTarget(G.tx, G.ty); __ph.GS.ap = true; __ph.tick(2, 33); return out; }""")
    check(r['el'] < -0.05 and r['rel'] < 0, 'the ball cannot look up at the sky or out of the right side', r)
    ev("() => { __ph.GS.zoom = 3; __ph.tick(2, 33); }")
    check(abs(ev("() => __ph.cam3.fov * 180 / Math.PI") - 1.5) < 0.1, 'Z / the wheel zoom in to the narrowest view')
    page.screenshot(path=OUT + 'gunship_ufov.png')
    page.keyboard.press('x'); page.wait_for_timeout(60); tick(2)
    check(ev("() => __ph.GS.mode === 1 && __ph.GS.irOn && getComputedStyle(document.getElementById('gl')).filter.includes('invert')"), 'X: black hot')
    page.keyboard.press('x'); page.wait_for_timeout(60); tick(2)
    check(ev("() => __ph.GS.mode === 2 && !__ph.GS.irOn"), 'X again: TV')
    page.keyboard.press('x'); page.wait_for_timeout(60)
    ev("() => { __ph.GS.zoom = 1; }")

    # ---- each weapon lands where the crosshair is ----
    def fire(i, n, clicks=1):
        ev("(i) => { __ph.gsSelect(i); __ph.GS.lastHit = null; }", i)
        for c in range(clicks):
            ev("() => { __ph.GS.click = true; }"); tick(2)
        for k in range(n):
            tick(10)
            h = ev("() => __ph.GS.lastHit")
            if h:
                break
        return ev("() => { const G = __ph.GS, h = G.lastHit; return h ? { d: Math.hypot(h.x - G.sx, h.y - G.sy), k: h.k } : null; }")
    # (a fixed spot on the ground near the orbit's middle, with nothing tracked)
    ev("() => { __ph.GS.trk = null; __ph.gsSetTarget(__ph.GS.tx, __ph.GS.ty); __ph.tick(2, 33); }")
    r = fire(0, 8)
    check(r and r['d'] < 30, 'the 30 mm lands on the crosshair', r)
    r = fire(1, 10)
    check(r and r['d'] < 30, 'the 105 lands on the crosshair', r)
    check(ev("() => __ph.save.badges.includes(__ph.BADGES.byId('ghost'))"), 'a 105 landing earns the Ghostrider badge')
    page.screenshot(path=OUT + 'gunship_105.png')
    r = fire(2, 40)
    check(r and r['d'] < 40 and r['k'] == 'grf', 'a Griffin rides the laser to the crosshair', r)
    r = fire(3, 80)
    check(r and r['d'] < 60 and r['k'] == 'sdb', 'a GBU-39 glides to the crosshair', r)

    # ---- the 105 wrecks a car at the crosshair ----
    r = ev("""() => { const G = __ph.GS, c = new __ph.Car('sedan', G.sx, G.sy, 0, '#3d6e8f'); c.vx = c.vy = 0; __ph.game.cars.push(c); window.__gc = c;
      __ph.gsSetTarget(c.x, c.y); __ph.GS.ap = true; return c.health; }""")
    tick(2)
    fire(1, 10)
    tick(10)
    check(ev("() => window.__gc.dead"), 'a 105 shell wrecks a car under the crosshair')

    # ---- tracking a moving car: the crosshair follows it, and the 30 mm still hits it ----
    r = ev("""() => { const G = __ph.GS, e = __ph.nearestEdge(G.tx, G.ty, 1200, q => !q.z && q.kind !== 'ramp' && q.kind !== 'carriage'), o = __ph.lanePoint(e.e, true, 0, e.e.len / 2, [0, 0, 0, 0, 0]);
      const c = new __ph.Car('van', o[0], o[1], Math.atan2(o[3], o[2]), '#ffffff'); c.vx = Math.cos(c.a) * 180; c.vy = Math.sin(c.a) * 180; c.health = c.maxHp = 1e6; __ph.game.cars.push(c); window.__tc = c;
      __ph.gsSetTarget(c.x, c.y); __ph.GS.ap = true; __ph.tick(2, 33); __ph.gsTrack(); return __ph.GS.trk === c; }""")
    check(r, 'K locks the sensor onto the car under the crosshair')
    tick(20)
    r = ev("() => { const G = __ph.GS, c = window.__tc; return { d: Math.hypot(G.sx - c.x, G.sy - c.y), v: Math.hypot(c.vx, c.vy) }; }")
    check(r['d'] < 15, 'the tracked car stays under the crosshair as it drives', r)
    page.screenshot(path=OUT + 'gunship_track.png')
    h0 = ev("() => window.__tc.health")
    ev("() => { __ph.gsSelect(0); __ph.GS.trigger = true; }"); tick(20); ev("() => { __ph.GS.trigger = false; }"); tick(10)
    check(ev("() => window.__tc.health") < h0, 'the 30 mm leads a moving tracked car and hits it')
    ev("() => { __ph.GS.trk = null; }")

    # ---- ammunition and reloads ----
    r = ev("() => { const g = __ph.gunship(); g.am.how = 0; g.rl.how = 0; __ph.tick(40, 100); return { am: g.am.how, rl: g.rl.how }; }")
    check(r['am'] == 0 and r['rl'] > 3, 'an empty 105 counts toward its reload', r)
    r = ev("() => { const g = __ph.gunship(); g.rl.how = 34.9; __ph.tick(3, 100); return g.am.how; }")
    check(r == 100, 'and comes back full when the reload is done', r)

    # ---- the HUD draws in the sensor and pilot views without errors ----
    check(not ev("() => window.__phErr && String(window.__phErr)"), 'no errors in the sensor view')
    page.keyboard.press('v'); page.wait_for_timeout(60); tick(5)
    check(ev("() => !__ph.gsGunner() && __ph.GS.view === 'pilot' && getComputedStyle(document.getElementById('gl')).filter === 'none'"), 'V back to the pilot: the picture in colour again')

    # ---- rearming at Lambert: stopped on the ground there ----
    r = ev("""() => { const g = __ph.gunship(), h = __ph.gsHome(); g.air = false; g.x = h.x; g.y = h.y; g.z = 0; g.v = 0; g.thr = 0; g.spool = 0; g.gam = 0; g.pitch = 0; g.roll = 0; __ph.GS.ap = false;
      g.am.gun = 3; g.am.sdb = 0; g.hp = 100; __ph.tick(80, 33); return { gun: g.am.gun, sdb: g.am.sdb, hp: g.hp, dead: g.dead, mine: __ph.player.plane === g, z: g.z, v: g.v, air: g.air, fade: !!__ph.game.fade }; }""")
    check(r['gun'] == 600 and r['sdb'] > 0 and r['hp'] == 6000, 'stopped at Lambert it is rearmed and repaired', r)

    # ---- jumping out in the air ----
    r = ev("""() => { const g = __ph.gunship(); g.air = true; g.z = 1800; g.v = 420; g.gam = 0; g.gear = 0; __ph.GS.ap = true; __ph.tick(2, 33);
      __ph.toggleVehicle(); __ph.tick(2, 33); return { out: !__ph.player.plane, pz: __ph.player.z, flying: g.air && !g.dead }; }""")
    check(r['out'] and r['pz'] > 1000 and r['flying'], 'E in the air jumps out, and it flies on', r)

    check(not errs, 'no page errors', errs[:3])
    b.close()
print('FAILS:', len(fails), fails)
