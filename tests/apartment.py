"""Your apartment at One Cardinal Way (08df_apartment.js): starting at home, interior view, the things in the rooms
(targeting them, shooting them apart, using them with fists or E), the computer, the elevator, the lobby and the
street, Go home and sleeping. Screenshots go to tests/out/apt_*.png. Ends with FAILS: 0 when everything passes."""
import json

from playwright.sync_api import sync_playwright

from common import OUT, launch, goto

fails, errors = [], []


def check(cond, msg, info=None):
    print(('PASS ' if cond else 'FAIL ') + msg + ('' if info is None else ' ' + json.dumps(info)))
    if not cond:
        fails.append(msg)


with sync_playwright() as p:
    browser = launch(p, args=['--autoplay-policy=no-user-gesture-required', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 1100, 'height': 700})
    page.on('console', lambda m: errors.append(m.type + ': ' + m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
    page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
    goto(page)
    ev = lambda c, a=None: page.evaluate(c, a) if a is not None else page.evaluate(c)
    tick = lambda n=1: ev("(n) => __ph.tick(n)", n)
    page.click('#play')
    page.wait_for_timeout(600)
    tick(10)

    # ---- you start at home, up in the apartment ----
    st = ev("""() => { const I = __ph.INT, A = __ph.APT, b = A.b, P = __ph.player, l = __ph.OWN.toLocal(b, P.x, P.y);
      return { on: I.on, room: I.room, z: P.z, floor: A.AF, objs: A.objs.length, local: l.map(Math.round), top: Math.round(b.top3 || 0),
        tower: __ph.world.buildings.includes(b), lm: __ph.world.landmarks.some(m => m.name === 'Your Apartment'),
        car: (() => { const s = __ph.world.places.startCar, c = __ph.game.startCar; return c ? Math.round(Math.hypot(c.x - s.x, c.y - s.y)) : -1; })(),
        bayFromTower: Math.round(Math.hypot(__ph.world.places.startCar.x - b.x, __ph.world.places.startCar.y - b.y)) }; }""")
    check(st['on'] and st['room'] == 'apt' and st['z'] == st['floor'], 'the game starts inside the apartment, on its floor', st)
    check(st['objs'] >= 50 and st['tower'] and st['lm'] and st['top'] > 550, 'the tower stands with its rooms full of things', st)
    check(st['car'] == 0 and st['bayFromTower'] < 260, 'your car waits in its bay beside the tower', st)
    page.screenshot(path=OUT + 'apt_start.png')

    # ---- walking indoors: you move, stay on the floor, and the glass stops you ----
    page.keyboard.down('w'); tick(60); page.keyboard.up('w')
    st = ev("() => { const P = __ph.player, l = __ph.OWN.toLocal(__ph.APT.b, P.x, P.y); return { lz: l[1], z: P.z, on: __ph.INT.on }; }")
    check(st['on'] and st['z'] == 404 and st['lz'] <= 67.5, 'walking into the window stops at the glass, on the floor', st)
    # (the camera stays in the room, close behind you)
    st = ev("() => { const E = __ph.cam3.eye, l = __ph.OWN.toLocal(__ph.APT.b, E[0], E[2]), P = __ph.player; return { lx: l[0], lz: l[1], y: E[1], d: Math.hypot(E[0] - P.x, E[2] - P.y) }; }")
    check(abs(st['lx']) < 97 and 4 < st['lz'] < 72 and 404 < st['y'] < 436 and st['d'] < 26, 'the camera sits close behind you inside the room', st)

    # ---- the red dot is on the room's things ----
    ev("() => __ph.cycleTarget(1)"); tick(2)
    st = ev("() => { const t = __ph.lock.t; return { iobj: !!(t && t.iobj), name: t && t.name, list: __ph.lock.list.length, people: __ph.lock.list.some(o => !o.iobj) }; }")
    check(st['iobj'] and st['list'] >= 5 and not st['people'], 'K picks one of the room\'s things, and only those', st)
    st = ev("() => { const A = __ph.APT; return A.objs.filter(o => !(o.z >= o.fl && o.z < o.fl + 30)).map(o => o.id + ':' + Math.round(o.z)); }")
    check(st == [], 'every thing\'s red dot sits at its height in its room', st)

    # ---- a gun breaks things; nobody calls the police ----
    st = ev("""() => { const P = __ph.player, A = __ph.APT, O = __ph.OWN, tv = A.objs.find(o => o.id === 'tv'), p = O.toMap(A.b, -2, 43);
      P.x = p[0]; P.y = p[1]; P.vx = P.vy = 0; __ph.game.heat = 0; P.weapon = 1; P.fireT = 0;
      __ph.lock.t = tv; __ph.lock.manual = true;
      for (let k = 0; k < 12 && !tv.broken; k++) { __ph.keys.KeyJ = true; __ph.tick(1); __ph.keys.KeyJ = false; __ph.tick(25); __ph.lock.t = tv; __ph.lock.manual = true; }
      return { broken: tv.broken, heat: __ph.game.heat, lockGone: !__ph.lockPos }; }""")
    check(st['broken'] and st['heat'] == 0, 'shooting the TV breaks it, and the police never hear', st)
    tick(5)
    check(ev("() => __ph.lock.t === null || !__ph.lock.t.broken"), 'a broken thing loses the red dot')

    # ---- fists use things: the floor lamp switches ----
    st = ev("""() => { const P = __ph.player, A = __ph.APT, O = __ph.OWN, o = A.objs.find(q => q.id === 'floorlamp'), p = O.toMap(A.b, -7, 51);
      P.x = p[0]; P.y = p[1]; P.dir = Math.atan2(o.y - P.y, o.x - P.x); P.weapon = 0; P.fireT = 0; __ph.lock.t = null; const s0 = o.state;
      __ph.keys.KeyJ = true; __ph.tick(1); __ph.keys.KeyJ = false; __ph.tick(3); return { s0, s1: o.state, broken: o.broken }; }""")
    check(st['s1'] != st['s0'] and not st['broken'], 'a punch switches the lamp instead of breaking it', st)

    # ---- E uses things: coffee puts you back on your feet ----
    st = ev("""() => { const P = __ph.player, A = __ph.APT, O = __ph.OWN, o = A.objs.find(q => q.id === 'coffee'), p = O.toMap(A.b, -48.6, 17);
      P.x = p[0]; P.y = p[1]; P.dir = Math.atan2(o.y - P.y, o.x - P.x); P.hp = 50; __ph.lock.t = null; return { hint: (__ph.INT.hint() || {}).label }; }""")
    page.keyboard.press('e'); tick(3)
    st2 = ev("() => __ph.player.hp")
    check(st['hint'] == 'Make a coffee' and st2 >= 74, 'E at the coffee maker makes a cup (+25 health)', [st, st2])
    page.screenshot(path=OUT + 'apt_kitchen.png')

    # ---- the computer ----
    ev("""() => { const P = __ph.player, A = __ph.APT, O = __ph.OWN, o = A.objs.find(q => q.id === 'computer'), p = O.toMap(A.b, 13, 17);
      P.x = p[0]; P.y = p[1]; P.dir = Math.atan2(o.y - P.y, o.x - P.x); __ph.lock.t = null; }""")
    page.keyboard.press('e'); tick(3)
    st = ev("() => ({ state: __ph.game.state, on: document.getElementById('pc').classList.contains('on') })")
    check(st['state'] == 'pc' and st['on'], 'E at the computer opens it', st)
    page.click('#pc .dt[data-pg="cars"]'); page.wait_for_timeout(150)
    n = ev("() => document.querySelectorAll('#pcpage .item').length")
    check(n == 3, 'the car finder lists the three car stores (%d)' % n)
    page.screenshot(path=OUT + 'apt_computer.png')
    page.click('#pcpage .item .btn'); tick(3)
    st = ev("() => ({ state: __ph.game.state, nav: __ph.NAV.on })")
    check(st['state'] == 'play' and st['nav'], 'Set route closes the computer with a route to the store', st)
    ev("() => __ph.NAV.end()")

    # ---- out of the door, down in the elevator, through the lobby to the street ----
    ev("""() => { const P = __ph.player, A = __ph.APT, O = __ph.OWN, p = O.toMap(A.b, A.aptDoor[0], 12); P.x = p[0]; P.y = p[1]; __ph.lock.t = null; }""")
    tick(2)
    check(ev("() => { const d = __ph.DOORS.near(); return !!d && d.label.includes('lobby'); }"), 'at the front door, E offers the elevator down')
    page.keyboard.press('e')
    for _ in range(40):
        tick(4)
        if ev("() => !__ph.game.fade"): break
    st = ev("() => ({ on: __ph.INT.on, room: __ph.INT.room, z: __ph.player.z })")
    check(st['on'] and st['room'] == 'lobby' and st['z'] == 0, 'the elevator takes you down to the lobby', st)
    page.screenshot(path=OUT + 'apt_lobby.png')
    # (walk out through the doors)
    ev("""() => { const P = __ph.player, A = __ph.APT, O = __ph.OWN, p = O.toMap(A.b, 0, 62); P.x = p[0]; P.y = p[1]; __ph.cam3.yaw = O.heading(A.b, Math.PI / 2); }""")
    page.keyboard.down('w')
    for _ in range(30):
        tick(4)
        if not ev("() => __ph.INT.on"): break
    page.keyboard.up('w')
    st = ev("() => { const P = __ph.player; return { on: __ph.INT.on, z: P.z, tile: __ph.tileAt(P.x, P.y) }; }")
    check(not st['on'] and st['z'] < 1 and st['tile'] != 6, 'walking through the lobby doors takes you out onto the street', st)
    tick(5)
    page.screenshot(path=OUT + 'apt_street.png')
    # (and back in by the door)
    ev("() => { const s = __ph.world.places.spawn, P = __ph.player; P.x = s.x; P.y = s.y; }"); tick(2)
    page.keyboard.press('e'); tick(3)
    check(ev("() => __ph.INT.on && __ph.INT.room === 'lobby'"), 'E at the tower\'s door takes you into the lobby')
    ev("""() => { const P = __ph.player, A = __ph.APT, O = __ph.OWN, p = O.toMap(A.b, 0, 12); P.x = p[0]; P.y = p[1]; }"""); tick(2)
    page.keyboard.press('e')
    for _ in range(40):
        tick(4)
        if ev("() => !__ph.game.fade"): break
    st = ev("() => ({ on: __ph.INT.on, room: __ph.INT.room, tv: __ph.APT.objs.find(o => o.id === 'tv').broken })")
    check(st['room'] == 'apt' and not st['tv'], 'the elevator takes you back up, and home is tidy again', st)

    # ---- explosives indoors, then sleep: the bed puts the clock to morning and the room back ----
    st = ev("""() => { const P = __ph.player, A = __ph.APT, O = __ph.OWN, sofa = A.objs.find(o => o.id === 'sofa'), p = O.toMap(A.b, -50, 43);
      P.x = p[0]; P.y = p[1]; __ph.save.guns |= 1 << 7; __ph.save.ammo[7] = 8; P.weapon = 7; P.fireT = 0; P.hp = 100;
      __ph.lock.t = sofa; __ph.lock.manual = true; __ph.keys.KeyJ = true; __ph.tick(1); __ph.keys.KeyJ = false; __ph.tick(20);
      return { broken: A.objs.filter(o => o.broken).length, hp: P.hp }; }""")
    check(st['broken'] >= 3, 'a grenade indoors breaks everything round it', st)
    ev("""() => { const P = __ph.player, A = __ph.APT, O = __ph.OWN, o = A.objs.find(q => q.id === 'bed'), p = O.toMap(A.b, 61, 31); P.x = p[0]; P.y = p[1]; P.dir = Math.atan2(o.y - P.y, o.x - P.x); P.weapon = 0; __ph.lock.t = null; __ph.game.clock = 23; }""")
    page.keyboard.press('e')
    for _ in range(60):
        tick(4)
        if ev("() => !__ph.game.fade"): break
    st = ev("() => ({ clock: __ph.game.clock, hp: __ph.player.hp, broken: __ph.APT.objs.filter(o => o.broken).length, room: __ph.INT.room })")
    check(6.9 < st['clock'] < 8 and st['hp'] == 100 and st['broken'] == 0 and st['room'] == 'apt', 'sleeping wakes you at seven, rested, the room put right', st)

    # ---- Go home from across the map ----
    ev("() => { const P = __ph.player; __ph.INT.leave(); P.x = __ph.world.places.houseSpawn.x; P.y = __ph.world.places.houseSpawn.y; P.z = 0; __ph.goHome(); }")
    for _ in range(60):
        tick(4)
        if ev("() => !__ph.game.fade"): break
    st = ev("() => ({ on: __ph.INT.on, room: __ph.INT.room })")
    check(st['on'] and st['room'] == 'apt', 'Go home takes you back to the apartment', st)
    # ---- a teleport takes you out ----
    ev("() => __ph.teleport(__ph.TELEPORTS.findIndex(t => t[0] === 'Downtown'))"); tick(3)
    st = ev("() => ({ on: __ph.INT.on, z: Math.round(__ph.player.z) })")
    check(not st['on'] and st['z'] < 20, 'a teleport takes you out of the apartment', st)
    err = ev("() => window.__phErr || null")
    check(not err, 'no runtime errors', err)
    print('JS ERRORS', errors[:8])
    print('FAILS:', len(fails), fails)
    browser.close()
