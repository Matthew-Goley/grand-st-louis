"""Checks for the civic buildings, gas stations, bus stops, buses and the police stations at work.

    python tests/civic.py

Like the other suites it is one run in one browser page, later checks relying on earlier ones, and ends with
FAILS: 0 when everything passes.
"""
import json
from playwright.sync_api import sync_playwright

from common import launch, goto

errors = []
fails = []


def check(cond, msg, info=None):
    print(('PASS ' if cond else 'FAIL ') + msg + ('' if info is None else ' ' + json.dumps(info)))
    if not cond:
        fails.append(msg)


with sync_playwright() as p:
    browser = launch(p, args=['--autoplay-policy=no-user-gesture-required', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 1280, 'height': 800})
    page.on('console', lambda m: errors.append(m.type + ': ' + m.text) if m.type == 'error' or (m.type == 'warning' and 'not placed' in m.text) else None)
    page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
    goto(page)
    ev = lambda c, a=None: page.evaluate(c, a) if a is not None else page.evaluate(c)
    page.click('#play')
    page.wait_for_timeout(600)

    # ---- every civic building and gas station is placed, each gas station its own design ----
    r = ev("""() => { const W = __ph.world, D = __ph.CIVIC.DEF, types = W.civicB.map(b => b.lm);
      return { want: Object.keys(D).length, got: W.civicB.length, missing: Object.keys(D).filter(k => !types.includes(k)),
        gas: W.gasStations.length, gasTypes: new Set(W.gasStations.map(g => g.b.lm)).size, models: W.civicB.filter(b => !b.top3).map(b => b.lm),
        roles: W.civicB.reduce((o, b) => (o[b.civic] = (o[b.civic] || 0) + 1, o), {}) }; }""")
    check(r['got'] == r['want'] and not r['missing'], 'every civic building and gas station is placed', r)
    check(r['gas'] >= 12 and r['gasTypes'] == r['gas'], 'a dozen or more gas stations, none repeating a design', {'gas': r['gas'], 'types': r['gasTypes']})
    check(not r['models'], 'every one has a model that built (no plain block)', r['models'])
    check(r['roles'].get('hospital', 0) >= 4 and r['roles'].get('school', 0) >= 6 and r['roles'].get('police', 0) >= 5, 'hospitals, schools and police stations', r['roles'])
    # ---- the real hospitals and stations are the places you wake up and are released ----
    r = ev("""() => { const W = __ph.world, H = W.places.hospitals, P = W.places.polices, near = (L, b) => L.some(q => Math.hypot(q.x - b.door[0], q.y - b.door[1]) < 1);
      return { hosp: W.civicB.filter(b => b.civic === 'hospital').every(b => near(H, b)), pol: W.civicB.filter(b => b.civic === 'police').every(b => near(P, b)), nh: H.length, np: P.length }; }""")
    check(r['hosp'] and r['pol'], 'the real hospitals and police stations are where you wake and are released', r)
    # ---- nothing civic stands on a road, and the gas stations' posts are solid ----
    r = ev("""() => { const W = __ph.world, bad = [];
      for (const b of W.civicB) for (let i = -1; i <= 1; i += 0.5) for (let j = -1; j <= 1; j += 0.5) { const x = b.x + b.ca * i * b.hw * 0.95 - b.sa * j * b.hd * 0.95, y = b.y + b.sa * i * b.hw * 0.95 + b.ca * j * b.hd * 0.95; if (__ph.tileAt(x, y) === 3) { bad.push(b.lm); i = j = 9; } }
      const posts = W.walls.filter(w => w[7] === 'post').length; return { bad, posts }; }""")
    check(not r['bad'] and r['posts'] > 30, 'no civic building over a road; canopy posts are solid', r)

    # ---- bus stops along the main roads, people waiting at them ----
    r = ev("""() => { const S = __ph.CIVIC.stops, W = __ph.world; return { n: S.length, kinds: [0, 1, 2].map(v => S.filter(s => s.v === v).length), onWalk: S.every(s => __ph.tileAt(s.x, s.y) === 4) }; }""")
    check(r['n'] > 150 and min(r['kinds']) > 10 and r['onWalk'], 'bus stops of three kinds along the main roads, on the sidewalk', r)
    # go to a stop in the city and let the world fill in round it
    ev("""() => { const s = __ph.CIVIC.stops.find(s => __ph.world.areaAt(s.x, s.y) === 'southcity') || __ph.CIVIC.stops[0]; const P = __ph.player; P.x = s.x + s.rx * 30; P.y = s.y + s.ry * 30; __ph.game.heat = 0; window.__stop = s; }""")
    for k in range(30):
        ev("() => __ph.tick(30)")
    r = ev("""() => ({ waiting: __ph.game.peds.filter(p => p.stop && p.state === 'busstop').length, buses: __ph.game.cars.filter(c => c.bus).length,
      liveries: __ph.game.cars.filter(c => c.bus).map(c => c.livery) })""")
    check(r['waiting'] > 0, 'people wait at the bus stops near you', r)
    check(r['buses'] >= 2 and len(set(r['liveries'])) == len(r['liveries']), 'buses run near you, each in its own livery', r)
    # a bus driving its route stops at a stop and people get on
    ev("""() => { const s = window.__stop, e = __ph.world.edges[s.e], L = __ph.game.cars, lp = [0, 0, 0, 0, 0];
      __ph.lanePoint(e, s.fwd, e.lanes - 1, Math.max(__ph.world.nodes[s.fwd ? e.a : e.b].r + 50, s.s - 220), lp);
      for (let k = L.length - 1; k >= 0; k--) if (!L[k].player && Math.hypot(L[k].x - s.x, L[k].y - s.y) < 400) L.splice(k, 1);
      const c = new __ph.Car('bus', lp[0], lp[1], Math.atan2(lp[3], lp[2]), '#f2f2ee'); c.stripe = '#1f4fa8'; c.bus = true; c.livery = 0;
      c.ai = new __ph.BusAI(c, e, s.fwd, e.lanes - 1, Math.max(__ph.world.nodes[s.fwd ? e.a : e.b].r + 50, s.s - 220)); L.push(c); window.__bus = c;
      for (let k = 0; k < 2; k++) { const p = new __ph.Ped(Math.floor(s.x / 32), Math.floor(s.y / 32)); p.x = s.x - s.rx * 4 + s.tx * k * 9; p.y = s.y - s.ry * 4 + s.ty * k * 9; p.state = 'busstop'; p.stop = s; __ph.game.peds.push(p); }
      window.__b0 = __ph.CIVIC.boarded; window.__s0 = __ph.CIVIC.served; }""")
    stopped = False
    for k in range(60):
        ev("() => __ph.tick(10)")
        q = ev("() => ({ d: window.__bus.ai.dwell, sp: window.__bus.speed, dist: Math.hypot(window.__bus.x - window.__stop.bx, window.__bus.y - window.__stop.by) })")
        if q['d'] > 0:
            stopped = True
            break
    check(stopped and q['dist'] < 40, 'a bus pulls up and stops at the stop', q)
    for k in range(40):
        ev("() => __ph.tick(10)")
    r = ev("() => ({ boarded: __ph.CIVIC.boarded - window.__b0, served: __ph.CIVIC.served - window.__s0, moving: window.__bus.speed, ai: window.__bus.ai.served || 0 })")
    check(r['boarded'] >= 1, 'the people waiting get on the bus', r)
    for k in range(30):
        ev("() => __ph.tick(10)")
    r2 = ev("() => ({ served: __ph.CIVIC.served - window.__s0, speed: window.__bus.speed })")
    check(r2['served'] >= 2 or (r2['served'] >= 1 and r2['speed'] > 20), 'the bus pulls away again after the stop', r2)

    # ---- the police stations: cars parked out front, officers at the door ----
    ev("""() => { const st = __ph.world.stations[0]; window.__st = st; const P = __ph.player; if (P.car) __ph.toggleVehicle(); __ph.clearPolice(); __ph.game.heat = 0;
      P.x = st.lot.x + Math.cos(st.lot.a) * (st.lot.hw + 160); P.y = st.lot.y + Math.sin(st.lot.a) * (st.lot.hw + 160);
      // (looking away from it: its cars and officers are only put there while nobody is looking)
      __ph.cam3.fixed = { eye: [P.x, 40, P.y], tgt: [2 * P.x - st.x, 40, 2 * P.y - st.y], fov: 50, fog: 9000 }; }""")
    for k in range(8):
        ev("() => __ph.tick(30)")
    ev("() => { __ph.cam3.fixed = null; }")
    r = ev("""() => { const st = window.__st; return { name: st.name, parked: __ph.game.cars.filter(c => c.parked && c.type === 'police' && c.slot && c.slot.station === st).length, cops: st.cops.length, slots: st.slots.length, heat: __ph.game.heat, fade: !!__ph.game.fade, err: window.__phErr || null }; }""")
    check(r['parked'] >= 1 and r['cops'] >= 1, 'patrol cars parked at the station and officers at its door', r)
    # stealing one of them is a crime
    ev("""() => { const st = window.__st, c = __ph.game.cars.find(c => c.parked && c.type === 'police' && c.slot && c.slot.station === st); window.__pc = c; const P = __ph.player; P.x = c.x + Math.sin(c.a) * 24; P.y = c.y - Math.cos(c.a) * 24; __ph.game.heat = 0; }""")
    ev("() => __ph.toggleVehicle()")
    ev("() => __ph.tick(5)")
    r = ev("() => ({ inCar: __ph.player.car === window.__pc, heat: __ph.game.heat })")
    check(r['inCar'] and r['heat'] >= 1, 'taking a patrol car from the station is a crime', r)
    # wanted, the next patrol car sent comes out of the nearest station
    ev("() => { if (__ph.player.car) __ph.toggleVehicle(); }")
    r = ev("""() => { const st = window.__st; let from = null; for (let k = 0; k < 12 && !from; k++) { const c = __ph.spawnPolice('police'); if (c && c.fromStation) from = { name: c.fromStation, d: Math.hypot(c.x - st.x, c.y - st.y) }; } return { from, sorties: __ph.CIVIC.sorties }; }""")
    check(r['from'] is not None and r['from']['d'] < 400, 'a patrol car answering the call comes out of the nearest station', r)
    # onto the lot while wanted: the officers at the door come at you (first away from it, so they are back at their post)
    ev("""() => { const st = window.__st, P = __ph.player; __ph.clearPolice(); P.x = st.x + 700; P.y = st.y; }""")
    for k in range(8):
        ev("() => __ph.tick(10)")
    ev("""() => { const st = window.__st, P = __ph.player; __ph.addHeat(0, 1.5); P.x = st.lot.x; P.y = st.lot.y; }""")
    for k in range(4):
        ev("() => __ph.tick(5)")
    r = ev("() => ({ alarm: window.__st.alarm > __ph.game.time, chasing: window.__st.cops.filter(p => !p.post).length, heat: __ph.game.heat })")
    check(r['alarm'] and r['chasing'] >= 1, 'driving onto a station lot wanted brings its officers out', r)
    # arrested, you are released at the nearest real station's door
    r = ev("""() => { __ph.doArrest(); for (let k = 0; k < 400; k++) __ph.tick(1, 30); const P = __ph.player, st = window.__st;
      return { d: Math.hypot(P.x - st.door[0], P.y - st.door[1]), heat: __ph.game.heat }; }""")
    check(r['d'] < 5 and r['heat'] == 0, 'released at the station after an arrest', r)

    # ---- Forest Park: its buildings at the houses' scale, its narrow park roads, water, paths, benches, people ----
    r = ev("""() => { const F = __ph.FP, W = __ph.world, [X0, Y0, X1, Y1] = F.Z; let water = 0, walk = 0;
      for (let ty = Math.floor(Y0 / 32); ty < Y1 / 32; ty++) for (let tx = Math.floor(X0 / 32); tx < X1 / 32; tx++) { const t = __ph.tileAt(tx * 32 + 16, ty * 32 + 16); if (t === 0) water++; if (t === 4) walk++; }
      const pe = F.parkEdges.map(id => W.edges[id]);
      return { bld: F.B.length, built: F.B.filter(b => b.top3).length, art: F.B.find(b => b.lm === 'artmuseum').w, roads: pe.length, narrow: pe.every(e => e.lanes === 1 && !e.walk),
        names: [...new Set(pe.map(e => e.name))], benches: W.benches.filter(b => F.inPark(b.x, b.y)).length, water, walk, bridges: F.bridges.length, lamps: F.lamps.length }; }""")
    check(r['bld'] >= 12 and r['built'] == r['bld'] and r['art'] >= 600, 'Forest Park: its buildings stand, at the houses\' scale', r)
    check(r['roads'] >= 6 and r['narrow'] and 'HANLEY RD' in r['names'] and 'OLIVE BLVD' in r['names'] and 'GOVERNMENT DR' in r['names'], 'Forest Park: Hanley, Olive and its own drives are two-lane park roads', r)
    check(r['water'] > 300 and r['walk'] > 1000 and r['bridges'] >= 2 and r['benches'] > 80 and r['lamps'] > 60, 'Forest Park: lakes, paths, footbridges, benches and lamps', r)
    # the park roads join the rest of the graph: from Hanley's middle in the park, Kingshighway can be reached
    r = ev("""() => { const W = __ph.world, e0 = W.edges.find(e => e.name === 'GOVERNMENT DR'), seen = new Set([e0.a]), q = [e0.a]; let king = false;
      while (q.length && !king) { const n = q.shift(); for (const id of W.nodes[n].ends) { const e = W.edges[id]; if (e.name === 'KINGSHIGHWAY' || e.name === 'PAGE AVE') king = true; for (const m of [e.a, e.b]) if (!seen.has(m)) { seen.add(m); q.push(m); } } }
      return { king, nodes: seen.size }; }""")
    check(r['king'], 'Forest Park: its drives are joined to the city\'s roads', r)
    ev("() => { const P = __ph.player; if (P.car) __ph.toggleVehicle(); __ph.clearPolice(); P.x = 24600; P.y = 16540; }")
    for k in range(40):
        ev("() => __ph.tick(10)")
    r = ev("() => ({ peds: __ph.game.peds.filter(p => __ph.FP.inPark(p.x, p.y)).length, joggers: __ph.FP.joggers })")
    check(r['peds'] >= 8 and r['joggers'] >= 1, 'Forest Park: people out walking and jogging on its paths', r)

    err = ev("() => window.__phErr || null")
    check(err is None, 'no runtime errors', err)
    print('JS ERRORS', len(errors))
    for e in errors[:10]:
        print('  ', e)
    browser.close()
print('FAILS:', len(fails))
for f in fails:
    print('  ', f)
