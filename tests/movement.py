"""Moving round freely, and what is solid: the chase camera on ramps, the rail bridges and River des Peres, roofs you
can land on, climbing fences and onto roofs, mouse aiming, and badges. Screenshots go to tests/out/move_*.png.
Ends with FAILS: 0 when everything passes."""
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
    page.wait_for_timeout(500)
    ev("() => { __ph.INT.exitToStreet(); __ph.CYCLE.run = false; __ph.game.clock = 13; }")
    tick(5)

    # ---- the chase camera never dips into the road: down a ramp that falls away from a deck ----
    worst = ev("""() => { const W = __ph.world, P = __ph.player, C = __ph.cam3;
      // a steep ramp down off a raised deck (its height falling along it)
      let e = null, s0 = 0;
      for (const q of W.edges) { if (!q.z || q.kind !== 'ramp' || q.oneway === false) continue; const k = q.z.findIndex((v, i) => i > 0 && q.z[i - 1] > 30 && v < q.z[i - 1] - 3); if (k > 0) { e = q; s0 = q.cum[k - 1]; break; } }
      if (!e) return { none: true };
      const t = [0, 0, 0, 0, 0]; __ph.edgeSample(e, s0, t);
      const c = new __ph.Car('sedan', t[0], t[1], Math.atan2(t[3], t[2])); c.z = t[4]; __ph.game.cars.push(c);
      P.x = c.x; P.y = c.y; P.z = c.z; __ph.toggleVehicle();
      let worst = 99, at = null;
      for (let k = 0; k < 90; k++) {
        const o = __ph.edgeSample(e, Math.min(e.len - 5, s0 + k * 6), t); c.x = o[0]; c.y = o[1]; c.z = __ph.groundAt(o[0], o[1], o[4] + 5); c.a = Math.atan2(o[3], o[2]); c.vx = o[2] * 300; c.vy = o[3] * 300;
        __ph.tick(1);
        const E = C.eye, px = c.x, py = c.y, ph = c.z + 9;
        for (const f of [0.3, 0.55, 0.8, 1]) { const x = px + (E[0] - px) * f, y = py + (E[2] - py) * f, ly = ph + (E[1] - ph) * f, g = __ph.groundAt(x, y, Math.min(ly, ph + 14) + 2), m = ly - g; if (m < worst) { worst = m; at = { k, f, ly: Math.round(ly), g: Math.round(g) }; } }
      }
      __ph.toggleVehicle(); return { worst, at }; }""")
    check(worst.get('none') or worst['worst'] > 1.5, 'down a ramp the camera stays above the road behind the car', worst)
    # (on the lower deck of the double-deck, under the upper one)
    st = ev("""() => { const W = __ph.world, P = __ph.player, C = __ph.cam3; let best = null;
      for (const e of W.edges) { if (e.kind !== 'carriage' || !e.z) continue; const k = e.z.findIndex(v => v > 36 && v < 44); if (k > 0 && k < e.pts.length - 1 && __ph.groundAt(e.pts[k][0], e.pts[k][1], 100) > 60) { best = { e, k }; break; } }
      if (!best) return { none: true };
      const t = __ph.edgeSample(best.e, best.e.cum[best.k], [0, 0, 0, 0, 0]), c = new __ph.Car('sedan', t[0], t[1], Math.atan2(t[3], t[2])); c.z = t[4]; __ph.game.cars.push(c);
      P.x = c.x; P.y = c.y; P.z = c.z; __ph.toggleVehicle(); __ph.tick(30);
      const up = __ph.groundAt(C.eye[0], C.eye[2], 200), out = { eye: Math.round(C.eye[1]), deck: Math.round(c.z), upper: Math.round(up) };
      __ph.toggleVehicle(); return out; }""")
    check(st.get('none') or st['deck'] + 4 < st['eye'] < st['upper'], 'on the lower deck the camera sits between the two decks', st)

    # ---- getting out at any speed: bailing out flings you along the way the car was going ----
    st = ev("""() => { const W = __ph.world, P = __ph.player, t = [0, 0, 0, 0, 0]; if (P.car) __ph.toggleVehicle();
      const e = W.edges.find(q => q.kind === 'carriage' && q.len > 2500 && (!q.z || q.z.every(v => Math.abs(v) < 1)));
      const o = __ph.edgeSample(e, e.len / 2, t), c = new __ph.Car('sedan', o[0], o[1], Math.atan2(o[3], o[2])); c.z = 0; __ph.game.cars.push(c);
      P.x = c.x; P.y = c.y; P.z = 0; P.down = 0; __ph.toggleVehicle(); if (P.car !== c) return { failed: 'not in the car' };
      c.vx = o[2] * 420; c.vy = o[3] * 420; __ph.tick(1); const hp = P.hp;
      __ph.toggleVehicle();
      const out = { out: !P.car, sp: Math.round(Math.hypot(P.vx, P.vy)), along: +((P.vx * o[2] + P.vy * o[3]) / (Math.hypot(P.vx, P.vy) || 1)).toFixed(2), down: P.down > 0, fling: !!P.fling, carGoes: Math.round(c.speed) };
      __ph.tick(240); out.after = { sp: Math.round(Math.hypot(P.vx, P.vy)), up: P.down <= 0, hp: P.hp - hp, ran: Math.round(Math.hypot(P.x - o[0], P.y - o[1])) };
      __ph.game.cars = __ph.game.cars.filter(q => q !== c); return out; }""")
    check(st.get('out') and st['sp'] > 250 and st['along'] > 0.9 and st['down'] and st['carGoes'] > 250, 'out of a car at speed: thrown along its way, tumbling, the car rolls on', st)
    check(st.get('after') and st['after']['sp'] < 60 and st['after']['up'] and st['after']['ran'] > 150, 'the tumble slows to a stop and you get up', st)
    # (thrown into something solid, it stops you and hurts)
    st = ev("""() => { const W = __ph.world, P = __ph.player, M = Math.round(Math.sqrt(W.tiles.length)), T = 32;
      // a building's edge with open ground in front of it
      for (let ty = 200; ty < M - 200; ty += 3) for (let tx = 200; tx < M - 200; tx += 3) {
        if (W.tiles[ty * M + tx] !== 6) continue; let ok = true; for (let k = 1; k <= 5; k++) if (W.tiles[ty * M + tx - k] === 6 || W.tiles[ty * M + tx - k] === 0) ok = false;
        if (!ok) continue;
        P.x = (tx - 3) * T; P.y = (ty + 0.5) * T; P.z = __ph.groundAt(P.x, P.y, 50); P.vz = 0; const hp = P.hp = 100;
        P.vx = 380; P.vy = 0; P.down = 1.5; P.fling = true; __ph.tick(60);
        return { hp: P.hp - hp, sp: Math.round(Math.hypot(P.vx, P.vy)), x: Math.round(P.x - tx * T) }; }
      return { none: true }; }""")
    check(st.get('none') or (st['hp'] < -5 and st['x'] < 2), 'thrown into a wall, you stop at it and are hurt', st)
    ev("() => { const P = __ph.player; P.hp = 100; P.down = 0; P.fling = false; P.vx = P.vy = 0; }")

    # ---- the rail line's bridges and River des Peres are solid ----
    st = ev("""() => { const F = __ph.FILL, M = F.main, L = M.line; let hi = null, eads = null;
      for (let s = 0; s < L.L; s += 10) { const z = M.zAt(s); if (!hi && z > 30 && !M.hid[Math.round(s / 10)]) hi = { s, z }; }
      const u = M.ups.find(q => q[3] === 'river'), A0 = u[0] + 62, A1 = u[1] - 62, zr = M.zAt((A0 + A1) / 2), zu = zr + 52, mid = L.at((A0 + A1) / 2), q = L.at(hi.s);
      const C = F.chan, CL = C.line, cq = CL.at(CL.L / 3), off = C.FLOOR + 22, sx = cq[0] - cq[3] * off, sy = cq[1] + cq[2] * off;
      return { viaduct: Math.round(__ph.groundAt(q[0], q[1], hi.z + 4)), vz: Math.round(hi.z), road: Math.round(__ph.groundAt(mid[0], mid[1], zu + 4)), zu: Math.round(zu),
        rail: Math.round(__ph.groundAt(mid[0], mid[1], zr + 4)), zr: Math.round(zr), slope: Math.round(__ph.groundAt(sx, sy, 2) * 10) / 10, floor: -C.DEPTH,
        piers: __ph.world.walls.filter(w => w[7] === 'pier' && Math.hypot(w[0] - mid[0], w[1] - mid[1]) < (A1 - A0)).length }; }""")
    check(abs(st['viaduct'] - st['vz']) < 2, 'the rail viaduct is a surface you can stand on', st)
    check(abs(st['road'] - st['zu']) < 2 and abs(st['rail'] - st['zr']) < 2 and st['piers'] >= 8, 'the Eads Bridge has its road and railway decks and solid piers and ribs', st)
    check(st['floor'] + 3 < st['slope'] < -1, 'the channel\'s sloped side is a surface (not its floor)', st)

    # ---- roofs: a person dropped over a building lands on its roof; planes see a building's real top ----
    st = ev("""() => { const W = __ph.world, P = __ph.player; let b = W.buildings.find(q => q.proto && q.roofZ > 50 && q.roofZ < 300 && q.hw > 40 && q.hd > 40);
      P.x = b.x; P.y = b.y; P.z = b.roofZ + 60; P.vz = 0; P.vx = P.vy = 0;
      for (let k = 0; k < 60; k++) __ph.tick(2);
      const T = 32, hg = W.hgt[Math.floor(b.y / T) * 1152 + Math.floor(b.x / T)];
      return { z: Math.round(P.z), roof: Math.round(b.roofZ), down: P.down, hgt: hg, top: Math.round(b.cTop), H: Math.round(b.H) }; }""")
    check(abs(st['z'] - st['roof']) < 3 and st['hgt'] >= st['top'] - 1, 'you land on a roof, and the height map has the building\'s real top', st)
    page.screenshot(path=OUT + 'move_roof.png')

    # ---- climbing: jump at a fence, jump again, and you are over it ----
    st = ev("""() => { const W = __ph.world, P = __ph.player, ok = (x, y) => [2, 3, 4, 5, 7].includes(__ph.tileAt(x, y)) && Math.abs(__ph.groundAt(x, y, 5)) < 1;
      for (const w of W.walls) {
        if (w[7] !== 'fence' || w[4] !== 0 || w[5] < 18 || w[5] > 24) continue;
        const L = Math.hypot(w[2] - w[0], w[3] - w[1]); if (L < 40) continue;
        const mx = (w[0] + w[2]) / 2, my = (w[1] + w[3]) / 2, nx = -(w[3] - w[1]) / L, ny = (w[2] - w[0]) / L;
        const a = [mx + nx * 16, my + ny * 16], b = [mx - nx * 30, my - ny * 30];
        const o = {}; if (!ok(...a) || !ok(...b) || __ph.world.walls.filter(q => Math.hypot(q[0] - mx, q[1] - my) < 60 && q !== w).length > 2) continue;
        P.x = a[0]; P.y = a[1]; P.z = 0; P.vz = 0; P.vx = P.vy = 0; P.dir = Math.atan2(-ny, -nx); P.down = 0;
        return { mx, my, nx, ny, top: w[4] + w[5] };
      }
      return null; }""")
    if st:
        # (Space down for a frame, eight frames in the air, Space again: in one step, so no frame slips in between)
        ev("() => { const K = __ph.keys; __ph.tick(3); K.Space = true; __ph.tick(1); K.Space = false; __ph.tick(8); K.Space = true; __ph.tick(1); K.Space = false; }")
        for _ in range(40): tick(3)
        r = ev("([mx, my, nx, ny]) => { const P = __ph.player; return { side: (P.x - mx) * nx + (P.y - my) * ny, z: P.z, climb: !!P.climb, climbs: __ph.save.stats.climbs || 0 }; }", [st['mx'], st['my'], st['nx'], st['ny']])
        check(r['side'] < -3 and r['z'] < 1 and not r['climb'] and r['climbs'] >= 1, 'jump at a fence and jump again: you climb over to the other side', r)
        page.screenshot(path=OUT + 'move_fence.png')
    else:
        check(False, 'found a fence to climb')
    # (and up onto a low roof from beside its wall)
    st = ev("""() => { const W = __ph.world, P = __ph.player;
      for (const b of W.buildings) {
        if (!(b.roofZ > 14 && b.roofZ < 34) || b.hw < 20 || b.hd < 20 || b.hollow) continue;
        const x = b.x + b.ca * (b.hw + 8), y = b.y + b.sa * (b.hw + 8); if (![2, 3, 4, 5, 7].includes(__ph.tileAt(x, y)) || __ph.circleVsTiles && 0) continue;
        P.x = x; P.y = y; P.z = 0; P.vz = 0; P.vx = P.vy = 0; P.dir = Math.atan2(-b.sa, -b.ca); P.down = 0; window.__b = b;
        return { roof: b.roofZ };
      }
      return null; }""")
    if st:
        ev("() => { const K = __ph.keys; __ph.tick(2); K.Space = true; __ph.tick(1); K.Space = false; __ph.tick(8); K.Space = true; __ph.tick(1); K.Space = false; }")
        for _ in range(40): tick(3)
        r = ev("() => { const P = __ph.player, b = __b, dx = P.x - b.x, dy = P.y - b.y; return { z: Math.round(P.z), roof: Math.round(b.roofZ), on: Math.abs(dx * b.ca + dy * b.sa) < b.hw && Math.abs(-dx * b.sa + dy * b.ca) < b.hd }; }")
        check(r['on'] and abs(r['z'] - r['roof']) < 3, 'at a low building\'s wall, jump and jump again: you pull yourself up onto its roof', r)
        tick(20)
        check(ev("() => __ph.BADGES.has('roof')"), 'standing on a roof earns the Rooftops badge')

    # ---- mouse aiming: the shot goes to what is under the crosshair ----
    st = ev("""() => { const P = __ph.player, z = __ph.world.places.plaza, g = __ph.game; __ph.SETTINGS.aim = 1; __ph.MOUSE.locked = true; __ph.cam3.mode = 'chase';
      P.x = z.x; P.y = z.y + 110; P.z = 0; P.vx = P.vy = 0; P.down = 0; P.weapon = 1; P.fireT = 0; __ph.clearPolice(); g.heat = 0;
      for (const q of g.peds) if (Math.hypot(q.x - P.x, q.y - P.y) < 400) q.x += 5000;
      __ph.cam3.yaw = 0; __ph.MOUSE.pitch = -0.02;
      const q = new __ph.Ped(Math.floor((P.x + 120) / 32), Math.floor(P.y / 32)); q.x = P.x + 120; q.y = P.y + 10; q.state = 'idle'; q.vx = q.vy = 0; q.t = 99; g.peds.push(q); window.__tq = q;
      for (let k = 0; k < 6; k++) __ph.tick(1);
      return { picked: __ph.lock.t === q, eyeD: Math.round(Math.hypot(__ph.cam3.eye[0] - P.x, __ph.cam3.eye[2] - P.y)) }; }""")
    check(st['picked'] and 10 < st['eyeD'] < 60, 'with mouse aiming the target under the crosshair is picked, the camera over your shoulder', st)
    st = ev("""() => { const P = __ph.player; __ph.MOUSE.fire = true; for (let k = 0; k < 20; k++) __ph.tick(1); __ph.MOUSE.fire = false; __ph.tick(2);
      return { state: __tq.state, dir: +P.dir.toFixed(2) }; }""")
    check(st['state'] in ('down', 'flee'), 'a left click shoots it', st)
    ev("() => { __ph.cam3.yaw = Math.PI / 2; __ph.tick(4); }")
    check(ev("() => __ph.lock.t === null"), 'turn the camera away and nothing is under the crosshair')
    page.screenshot(path=OUT + 'move_mouse.png')
    ev("() => { __ph.SETTINGS.aim = 0; __ph.MOUSE.locked = false; }")

    # ---- badges: each pays once, shows on the Badges page and is saved ----
    st = ev("() => { const s = __ph.save; window.__b0 = s.badges.length; window.__c0 = s.cash; s.cash = Math.max(s.cash, 1500); window.__c1 = s.cash; for (let k = 0; k < 3; k++) __ph.tick(30); return { has: __ph.BADGES.has('cash1k'), cash: s.cash - __c1 }; }")
    check(st['has'] and st['cash'] >= 100, 'having $1,000 earns Pocket Change and pays $100', st)
    st = ev("() => { const n = __ph.save.badges.length, c = __ph.save.cash; __ph.BADGES.award('cash1k'); return { again: __ph.save.badges.length - n, paid: __ph.save.cash - c }; }")
    check(st['again'] == 0 and st['paid'] == 0, 'a badge pays only once', st)
    # (flying a plane under the Arch)
    st = ev("""() => { const A = __ph.world.arch, P = __ph.player, pl = __ph.game.planes.find(p => p.type === 'cessna') || __ph.game.planes[0];
      __ph.enterPlane(pl); pl.air = true; pl.z = 200; pl.v = 300; pl.pitch = 0; pl.roll = 0;
      const ca = Math.cos(A.a), sa = Math.sin(A.a), nx = -sa, ny = ca;
      pl.x = A.x + nx * 300; pl.y = A.y + ny * 300; pl.a = Math.atan2(-ny, -nx);
      for (let k = 0; k < 40 && !__ph.BADGES.has('arch'); k++) { pl.z = 200; pl.x -= nx * 18; pl.y -= ny * 18; pl.vz = 0; __ph.tick(1); }
      const got = __ph.BADGES.has('arch'); __ph.player.plane = null; pl.pilot = false; P.x = A.x + 2000; P.y = A.y; P.z = 0; return { got }; }""")
    check(st['got'], 'flying a plane under the Arch earns its badge', st)
    ev("() => __ph.pauseGame()"); page.click('#badgeb'); page.wait_for_timeout(200)
    st = ev("() => ({ state: __ph.game.state, cards: document.querySelectorAll('#bgrid .badge').length, earned: document.querySelectorAll('#bgrid .badge:not(.off)').length, n: __ph.BADGES.LIST.filter(b => !b.gone).length, saved: JSON.parse(localStorage.getItem('port-halcyon-save-v1')).badges.length })")
    check(st['state'] == 'badges' and st['cards'] == st['n'] and st['n'] >= 25 and st['earned'] >= 2 and st['saved'] >= 2, 'the Badges page lists every badge, the earned ones lit, and they are saved', st)
    page.screenshot(path=OUT + 'move_badges.png')
    page.keyboard.press('Escape'); page.wait_for_timeout(150)
    check(ev("() => __ph.game.state") == 'paused', 'Esc goes back to the pause menu')
    ev("() => __ph.resumeGame()")
    err = ev("() => window.__phErr || null")
    check(not err, 'no runtime errors', err)
    print('JS ERRORS', errors[:8])
    print('FAILS:', len(fails), fails)
    browser.close()
