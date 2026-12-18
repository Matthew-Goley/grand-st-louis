"""Online play, with two players in one browser (two separate profiles): Ann hosts, Bob joins.

By default it runs against tests/net_mock.py, a small stand-in for Firebase started here. With --emu it runs against the
real Firebase emulator instead (start it first from the repo's folder: firebase emulators:start --only auth,database
--project demo-gsl; ONLINE_SETUP.md, Testing), which also enforces database.rules.json.
Checks: the Online card when online play is not set up, a wrong code, making a lobby and joining it by its code,
both player lists, Start, Bob getting the city (the loading screen until it comes), the same traffic and people in
the same places on both screens, each player seeing the other, the clock and trains kept together, getting into a
parked car of the host's city (it becomes Bob's) and driving it while Ann watches, shooting another player's car (its
owner's game does the damage), taking over a traffic car by shooting it, aiming at someone (they become yours), a
blast hurting the other player, shots at another player, an explosion seen by both, crates taken for both, the
host's city going on behind the pause menu, Tab's list of players, Bob leaving (Ann sees him go), Bob dropping back in
to the game, and the host closing the lobby (Bob is sent back to the title). Screenshots go to tests/out/online_*.png.
Ends with FAILS: 0 when everything passes."""
import json, sys, time

from playwright.sync_api import sync_playwright

from common import OUT, launch, goto
import net_mock

EMU = '--emu' in sys.argv
if EMU:
    CFG = {'apiKey': 'test', 'databaseURL': 'http://127.0.0.1:9000', 'ns': 'demo-gsl-default-rtdb',
           'authURL': 'http://127.0.0.1:9099/identitytoolkit.googleapis.com', 'tokenURL': 'http://127.0.0.1:9099/securetoken.googleapis.com'}
    stop = None
else:
    url, stop = net_mock.serve()
    CFG = {'apiKey': 'test', 'databaseURL': url, 'authURL': url + '/identitytoolkit.googleapis.com', 'tokenURL': url + '/securetoken.googleapis.com'}
print('backend:', 'Firebase emulator' if EMU else 'tests/net_mock.py ' + CFG['databaseURL'])

fails, errors = [], []


def check(cond, msg, info=None):
    print(('PASS ' if cond else 'FAIL ') + msg + ('' if info is None else ' ' + json.dumps(info)))
    if not cond:
        fails.append(msg)


def wait(pg, js, secs=20, arg=None):
    """Poll js in the page until it gives something truthy (returned), or secs pass (the last answer)."""
    end, v = time.time() + secs, None
    while time.time() < end:
        v = pg.evaluate(js, arg) if arg is not None else pg.evaluate(js)
        if v:
            return v
        time.sleep(0.25)
    return v


SAVE = {'cash': 5000, 'mapV': 18, 'garage': [{'t': 'rally', 'c': '#ff6a1f', 'h': 1}], 'homeCar': 0, 'guns': 1023, 'ammo': [0, 0, 400, 60, 80, 80, 400, 20, 20], 'fists': 1, 'tips': 99}


def player_page(browser, name, cfg=True):
    ctx = browser.new_context(viewport={'width': 1100, 'height': 680})
    pg = ctx.new_page()
    pg.on('pageerror', lambda e, n=name: errors.append(n + ' pageerror: ' + str(e)))
    # (cfg False: as if src/01c_online.js were still empty, whatever is in it)
    pg.add_init_script('window.__phNet = %s;' % json.dumps(CFG if cfg else {'apiKey': '', 'databaseURL': ''}))
    pg.add_init_script("if (!sessionStorage.getItem('seeded')) { localStorage.setItem('port-halcyon-save-v1', %s); localStorage.setItem('port-halcyon-save-v1-name', %s); sessionStorage.setItem('seeded', '1'); }" % (json.dumps(json.dumps(SAVE)), json.dumps(name)))
    goto(pg, quick=False)
    return pg


def open_online(pg):
    pg.click('#play'); pg.wait_for_timeout(400); pg.click('#monline'); pg.wait_for_timeout(300)


STATE = "() => { const S = __ph.SYNC, N = __ph.NET, G = __ph.game; return { on: N.on, host: N.host, synced: N.synced, cars: G.cars.length, peds: G.peds.length, mc: S.carArr.length, mp: S.pedArr.length, rps: S.rps.size, state: G.state, err: window.__phErr ? String(window.__phErr).slice(0, 300) : null }; }"

with sync_playwright() as p:
    browser = launch(p)

    # ---- not set up: the Online card says so ----
    pg0 = player_page(browser, 'Nobody', cfg=False)
    open_online(pg0)
    r = pg0.evaluate("() => ({ off: !document.getElementById('onoff').hidden, form: !document.getElementById('onform').hidden, text: document.getElementById('onoff').textContent })")
    check(r['off'] and not r['form'] and 'ONLINE_SETUP.md' in r['text'], 'without a Firebase project the Online card says online play is not set up, and where to read how', r)
    pg0.screenshot(path=OUT + 'online_notsetup.png')
    pg0.keyboard.press('Escape'); pg0.wait_for_timeout(300)
    check(pg0.evaluate("() => !document.getElementById('modes').hidden && document.getElementById('online').hidden"), 'Esc goes back from the Online panel to the cards')
    pg0.context.close()

    A = player_page(browser, 'Ann')
    B = player_page(browser, 'Bob')

    # ---- a wrong code ----
    open_online(B)
    B.fill('#ocode', 'zzzzz')
    check(B.input_value('#ocode') == 'ZZZZZ', 'a code typed in small letters comes out in capitals')
    B.click('#ojoin')
    msg = wait(B, "() => { const m = document.getElementById('omsg'); return !m.hidden && m.textContent; }", 20)
    check(bool(msg) and 'no lobby' in msg, 'joining with a code nobody uses says there is no such lobby', msg)

    # ---- Ann makes a lobby, Bob joins it with its code ----
    open_online(A)
    check(A.input_value('#oname') == 'Ann', 'your name is remembered', A.input_value('#oname'))
    A.screenshot(path=OUT + 'online_panel.png')
    A.click('#ocreate')
    A.wait_for_selector('#lobby:not([hidden])', timeout=30000)
    code = A.inner_text('#lcode').strip()
    check(len(code) == 5 and code.isalnum() and code == code.upper(), 'Create lobby makes a five letter code', code)
    B.fill('#ocode', code); B.click('#ojoin')
    B.wait_for_selector('#lobby:not([hidden])', timeout=30000)
    la = wait(A, "() => { const t = document.getElementById('lplayers').innerText; return t.includes('Bob') && t; }", 15)
    lb = wait(B, "() => { const t = document.getElementById('lplayers').innerText; return t.includes('Ann') && t; }", 15) or B.inner_text('#lplayers')
    check(bool(la) and 'Ann' in la and 'Host' in la.title(), "the host's lobby lists both players, the host marked", la)
    check('Ann' in lb and 'Bob (you)' in lb, "the joiner's lobby lists both players", lb)
    r = B.evaluate("() => ({ start: document.getElementById('lstart').hidden, msg: document.getElementById('lmsg').textContent })")
    check(r['start'] and 'host' in r['msg'], 'only the host has Start; the others wait for it', r)
    A.screenshot(path=OUT + 'online_lobby.png')

    # ---- Start ----
    A.click('#lstart')
    ok = wait(A, "() => __ph.NET.on && __ph.game.state === 'play' && __ph.game.mode === 'online'", 20) and wait(B, "() => __ph.NET.on && __ph.game.mode === 'online'", 20)
    check(bool(ok), 'Start begins the online game for both')
    sy = wait(B, "() => __ph.NET.synced && document.getElementById('netload').hidden", 30)
    # (a direction to shoot at a point from, d away, with nothing solid on the way)
    A.evaluate("""() => { window.__clearAng = (x, y, d) => { for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8 + 0.2;
      if (__ph.lineOfSight(x - Math.cos(a) * d, y - Math.sin(a) * d, x, y, false) && __ph.tileAt(x - Math.cos(a) * d, y - Math.sin(a) * d) !== 6) return a; } return 0.2; }; }""")
    check(bool(sy), 'the joiner gets the city from the host, then the loading screen goes')
    time.sleep(5)
    sa, sb = A.evaluate(STATE), B.evaluate(STATE)
    check(sa['host'] and not sb['host'], 'Ann hosts, Bob does not', [sa, sb])
    check(sb['cars'] <= 2 and sb['peds'] == 0 and sb['mc'] >= 10 and sb['mp'] >= 10, "Bob's game makes no city of its own: its traffic and people are the host's", sb)
    check(sa['rps'] == 1 and sb['rps'] == 1, 'each sees the other player', [sa['rps'], sb['rps']])
    # (no Golden Gun online, even on a save that owns it, and typing g u n does not give it)
    r = B.evaluate("""() => { const G = __ph.WEAPONS.findIndex(w => w.cheat), had = __ph.save.guns; __ph.save.guns |= 1 << G;
      const owned = __ph.hasGun(G); __ph.selectWeapon(G); const picked = __ph.player.weapon === G;
      __ph.save.guns &= ~(1 << G); for (const k of ['KeyG', 'KeyU', 'KeyN']) { dispatchEvent(new KeyboardEvent('keydown', { code: k })); dispatchEvent(new KeyboardEvent('keyup', { code: k })); }
      const cheat = !!(__ph.save.guns & (1 << G)); __ph.save.guns = had; return { owned, picked, cheat }; }""")
    check(not r['owned'] and not r['picked'] and not r['cheat'], 'online the Golden Gun cannot be had or picked, and g u n does not give it', r)

    # ---- the same things in the same places ----
    def compare():
        a = A.evaluate("() => { const o = {}; for (const c of __ph.game.cars) if (c.nid) o[c.nid] = [c.x, c.y, c.speed]; const q = {}; for (const p of __ph.game.peds) if (p.nid) q[p.nid] = [p.x, p.y]; return { c: o, p: q, me: [__ph.player.x, __ph.player.y], clock: __ph.game.clock, tr: __ph.FILL.trains.map(t => t.s0) }; }")
        b = B.evaluate("() => { const o = {}; for (const c of __ph.SYNC.carArr) o[c.nid] = [c.x, c.y, c.type]; const q = {}; for (const p of __ph.SYNC.pedArr) q[p.nid] = [p.x, p.y]; const r = [...__ph.SYNC.rps.values()][0]; return { c: o, p: q, ann: r ? [r.x, r.y] : null, me: [__ph.player.x, __ph.player.y], clock: __ph.game.clock, tr: __ph.FILL.trains.map(t => t.s0) }; }")
        return a, b
    a, b = compare()
    errs = []
    for nid, (x, y, t) in b['c'].items():
        if nid in a['c']:
            ax, ay, sp = a['c'][nid]
            errs.append(((x - ax) ** 2 + (y - ay) ** 2) ** 0.5 / (sp * 0.7 + 30))
    good = sum(1 for e in errs if e < 1)
    check(len(errs) >= 8 and good >= 0.8 * len(errs), "the host's cars are where the host has them on the joiner's screen (within a fraction of a second's driving)", {'matched': len(errs), 'close': good})
    perrs = [((x - a['p'][n][0]) ** 2 + (y - a['p'][n][1]) ** 2) ** 0.5 for n, (x, y) in b['p'].items() if n in a['p']]
    check(len(perrs) >= 8 and sum(1 for e in perrs if e < 40) >= 0.8 * len(perrs), "the host's people are where the host has them", {'matched': len(perrs), 'close': sum(1 for e in perrs if e < 40)})
    check(b['ann'] and ((b['ann'][0] - a['me'][0]) ** 2 + (b['ann'][1] - a['me'][1]) ** 2) ** 0.5 < 30, 'Bob sees Ann where she is', [b['ann'], a['me']])
    ab = A.evaluate("() => { const r = [...__ph.SYNC.rps.values()][0]; return r ? [r.x, r.y, r.name] : null; }")
    check(ab and ab[2] == 'Bob' and ((ab[0] - b['me'][0]) ** 2 + (ab[1] - b['me'][1]) ** 2) ** 0.5 < 30, 'Ann sees Bob, by name, where he is', [ab, b['me']])
    check(abs(a['clock'] - b['clock']) < 0.01, "the joiner's clock keeps to the host's", [a['clock'], b['clock']])
    check(len(a['tr']) and all(abs(x - y) < 80 for x, y in zip(a['tr'], b['tr'])), "the trains run on the host's timetable on both screens", [a['tr'], b['tr']])
    A.screenshot(path=OUT + 'online_ann.png'); B.screenshot(path=OUT + 'online_bob.png')
    # (how much the host sends: Firebase's free plan counts the bytes the others receive, which is about this each)
    k0 = A.evaluate("() => [__ph.NET.bytes, performance.now()]"); time.sleep(5); k1 = A.evaluate("() => [__ph.NET.bytes, performance.now()]")
    print('INFO host sends %.1f KB a second' % ((k1[0] - k0[0]) / 1024 / ((k1[1] - k0[1]) / 1000)))

    # ---- Bob gets into a parked car of the host's city: it becomes his, and Ann's copy follows him ----
    # (one of Ann's traffic cars near Bob pulls over and parks, so there is one standing still to get into)
    A.evaluate("""() => { const o = [...__ph.SYNC.rps.values()][0]; let best = null, bd = 1e9;
      for (const c of __ph.game.cars) if (c.ai instanceof __ph.TrafficAI && !c.bus && !c.dead) { const d = Math.hypot(c.x - o.x, c.y - o.y); if (d < bd) { bd = d; best = c; } }
      if (best) { best.ai = null; best.parked = true; best.vx = best.vy = best.w = 0; best.inBrake = 1; best.inThr = 0; } }""")
    time.sleep(1.5)
    got = B.evaluate("""() => { const P = __ph.player, S = __ph.SYNC;
      let best = null, bd = 1e9;
      // (a parked car of the host's city, or else a traffic car waiting at a light or going slowly)
      for (const c of S.carArr) if ((c.net.f & 64) && !(c.net.f & 2048) && !c.dead && c.speed < (c.net.f & 256 ? 2 : 50)) { const d = Math.hypot(c.x - P.x, c.y - P.y) - (c.net.f & 256 ? 5000 : 0); if (d < bd) { bd = d; best = c; } }
      if (!best) return null;
      P.x = best.x + Math.sin(best.a) * (best.wid / 2 + 6); P.y = best.y - Math.cos(best.a) * (best.wid / 2 + 6); P.z = best.z;
      __ph.toggleVehicle();
      return { nid: best.nid, mine: P.car === best, inList: __ph.game.cars.includes(best), ep: best.ep, mirror: !!best.net }; }""")
    check(got and got['mine'] and got['inList'] and not got['mirror'] and got['ep'] >= 2, 'Bob gets into a car of the host\'s city: it is his to drive now', got)
    if got:
        r = wait(A, "nid => { const m = __ph.SYNC.cars.get(nid); return m && !__ph.game.cars.some(c => c.nid === nid) && { owner: m.net.o === [...__ph.SYNC.rps.keys()][0], driven: !!(m.net.f & 128) }; }", 8, got['nid'])
        check(r and r['owner'] and r['driven'], "Ann's game lets it go: her copy follows Bob, who is driving it", r)
        x0 = A.evaluate("nid => { const m = __ph.SYNC.cars.get(nid); return m ? [m.x, m.y] : null; }", got['nid'])
        B.evaluate("() => { __ph.keys.KeyW = true; }"); time.sleep(2.5); B.evaluate("() => { __ph.keys.KeyW = false; __ph.keys.KeyS = true; }"); time.sleep(1.2); B.evaluate("() => { __ph.keys.KeyS = false; }")
        time.sleep(0.8)
        x1 = A.evaluate("nid => { const m = __ph.SYNC.cars.get(nid); return m ? [m.x, m.y] : null; }", got['nid'])
        bc = B.evaluate("() => { const c = __ph.player.car; return c ? [c.x, c.y] : null; }")
        moved = x0 and x1 and ((x1[0] - x0[0]) ** 2 + (x1[1] - x0[1]) ** 2) ** 0.5
        check(bool(moved) and moved > 12 and bc and ((x1[0] - bc[0]) ** 2 + (x1[1] - bc[1]) ** 2) ** 0.5 < 40, 'Bob drives it and Ann sees it move, to where it is', {'moved': moved, 'ann': x1, 'bob': bc})
        A.screenshot(path=OUT + 'online_ann_sees_bob_drive.png')

        # ---- Ann shoots Bob's car: Bob's game does the damage ----
        h0 = B.evaluate("() => __ph.player.car ? __ph.player.car.health : null")
        # (from just beside its door, so nothing else can be in the way)
        A.evaluate("""nid => { const m = __ph.SYNC.cars.get(nid); if (!m) return; const d = m.wid / 2 + 12;
          let a = m.a + Math.PI / 2; if (__ph.tileAt(m.x - Math.cos(a) * d, m.y - Math.sin(a) * d) === 6) a += Math.PI;
          const rail = __ph.WEAPONS.find(w => w.pierce && !w.cheat); // (a rail gun's shot goes through a car alongside too)
          for (let k = 0; k < 4; k++) __ph.shoot(m.x - Math.cos(a) * d, m.y - Math.sin(a) * d, a, 40, 300, false, null, false, rail); }""", got['nid'])
        h1 = wait(B, "h0 => { const c = __ph.player.car; return c && c.health < h0 - 1 && c.health; }", 8, h0)
        check(bool(h1), "Ann's shots at Bob's car damage it, on Bob's game", [h0, h1])
        tr = wait(B, "() => __ph.tracers.length > 0 || null", 3)
        B.evaluate("() => { const P = __ph.player; if (P.car) { P.car.vx = P.car.vy = 0; __ph.toggleVehicle(); } }")

    # ---- Bob shoots one of the host's traffic cars: it becomes his ----
    r = B.evaluate("""() => { const P = __ph.player, S = __ph.SYNC; let best = null, bd = 1e9;
      for (const c of S.carArr) if ((c.net.f & 4096) && !c.dead) { const d = Math.hypot(c.x - P.x, c.y - P.y); if (d < bd) { bd = d; best = c; } }
      if (!best) return null; const info = { can: S.canClaim(best, 'hit'), f: best.net.f, tk: Math.round(__ph.NET.now() - best.net.tk), d: Math.round(bd), h0: best.health };
      // (from just beside it, with a gun whose shot goes through anything else in the way)
      const dd = best.wid / 2 + 12; let a = best.a + Math.PI / 2; if (__ph.tileAt(best.x - Math.cos(a) * dd, best.y - Math.sin(a) * dd) === 6) a += Math.PI;
      __ph.shoot(best.x - Math.cos(a) * dd, best.y - Math.sin(a) * dd, a, 9, 200, false, null, false, __ph.WEAPONS.find(w => w.pierce && !w.cheat));
      return Object.assign(info, { nid: best.nid, mine: __ph.game.cars.includes(best), ai: !!best.ai, hurt: best.health < best.maxHp }); }""")
    check(r and r['mine'] and r['hurt'], "Bob's shot at a traffic car takes it over: his game runs it now and does the damage", r)
    if r:
        check(r['ai'], 'its driver carries on, in a lane found again on Bob\'s game', r)
        y = wait(A, "nid => !__ph.game.cars.some(c => c.nid === nid) && __ph.SYNC.cars.has(nid)", 8, r['nid'])
        check(bool(y), "Ann's game hands it over", r)

    # ---- Bob aims at someone: they become his, so they answer him at once ----
    r = B.evaluate("""() => { const P = __ph.player, S = __ph.SYNC; let best = null, bd = 1e9;
      for (const p of S.pedArr) if (!p.cop && p.state !== 'down') { const d = Math.hypot(p.x - P.x, p.y - P.y); if (d < bd) { bd = d; best = p; } }
      if (!best) return null;
      P.x = best.x + 60; P.y = best.y; P.weapon = 1; __ph.lock.t = best; __ph.lock.manual = true; __ph.lock.lookT = 1; __ph.PEO.pointT = __ph.game.time;
      return { nid: best.nid }; }""")
    if r:
        mine = wait(B, "nid => __ph.game.peds.some(p => p.nid === nid)", 5, r['nid'])
        check(bool(mine), 'someone Bob points a gun at is taken over by his game', r)
        y = wait(A, "nid => !__ph.game.peds.some(p => p.nid === nid)", 8, r['nid'])
        check(bool(y), "Ann's game hands them over", r)
        B.evaluate("() => { __ph.lock.t = null; __ph.lock.manual = false; }")
    else:
        check(False, 'someone for Bob to point at')

    # ---- a blast by Ann hurts Bob; Ann's shots at Bob hurt him ----
    B.evaluate("() => { const P = __ph.player; P.hp = 100; P.down = 0; }")
    time.sleep(1)
    bp = B.evaluate("() => [__ph.player.x, __ph.player.y]")
    decals0 = B.evaluate("() => __ph.game.decals.length")
    A.evaluate("p => { __ph.blast(p[0] + 25, p[1], 95, 130); }", bp)
    r = wait(B, "() => (__ph.player.hp < 100 || __ph.player.down > 0) && { hp: __ph.player.hp, down: __ph.player.down }", 8)
    check(bool(r), "Ann's blast beside Bob knocks him down and hurts him", r)
    # (its scorch mark, which lasts: the fireball may have burned out by now on a slow machine)
    fx = B.evaluate("() => __ph.game.decals.slice(-3).map(d => Math.round(d.x) + ',' + Math.round(d.y))")
    check(B.evaluate("() => __ph.game.decals.length") > decals0 or any(abs(int(q.split(',')[0]) - (bp[0] + 25)) < 3 for q in fx), "and Bob sees it go off", fx)
    time.sleep(3)
    B.evaluate("() => { const P = __ph.player; P.hp = 100; P.down = 0; }")
    time.sleep(1.2)
    shoot_bob = """() => { const o = [...__ph.SYNC.rps.values()][0]; if (!o) return null; const a = window.__clearAng(o.x, o.y, 22), n0 = __ph.SYNC.evSeq;
      for (let k = 0; k < 3; k++) __ph.shoot(o.x - Math.cos(a) * 22, o.y - Math.sin(a) * 22, a, 20, 200, false, null, false, __ph.WEAPONS.find(w => w.pierce && !w.cheat));
      return { sent: __ph.SYNC.ev.filter(x => x.e[0] > n0).map(x => x.e[1]).join(' '), f: o.f, st: o.state, remote: __ph.SYNC.remote }; }"""
    sent = [A.evaluate(shoot_bob)]
    r = wait(B, "() => __ph.player.hp < 100 && __ph.player.hp", 6)
    if not r:  # (once more, in case the first went astray)
        sent.append(A.evaluate(shoot_bob)); r = wait(B, "() => __ph.player.hp < 100 && __ph.player.hp", 6)
    check(bool(r), "Ann's shots at Bob hurt him", [r, sent, B.evaluate("() => ({ hp: __ph.player.hp, down: __ph.player.down, fade: !!__ph.game.fade, car: !!__ph.player.car })")])

    # ---- a crate taken by Ann is gone for Bob too ----
    i = A.evaluate("() => { const P = __ph.game.pickups; let k = P.findIndex(p => p.t <= 0 && p.type === 'health'); if (k < 0) return -1; __ph.collectPickup(P[k]); return k; }")
    if i >= 0:
        r = wait(B, "i => __ph.game.pickups[i].t > 0", 6, i)
        check(bool(r), 'a crate Ann picks up is gone for Bob too', i)

    # ---- the host's pause menu does not stop the city ----
    A.evaluate("() => __ph.pauseGame()")
    t0 = A.evaluate("() => __ph.game.time")
    time.sleep(2.5)
    r = A.evaluate("t0 => ({ t: __ph.game.time - t0, state: __ph.game.state, label: document.getElementById('menub').textContent, note: document.getElementById('plobby').textContent })", t0)
    check(r['state'] == 'paused' and r['t'] > 1, "behind the host's pause menu the city goes on", r)
    check('Close the lobby' in r['label'] and code in r['note'], 'the pause menu offers to close the lobby and shows its code', r)
    A.evaluate("() => __ph.resumeGame()")

    # ---- Tab shows who is in the lobby ----
    B.evaluate("() => { __ph.keys.Tab = true; }"); time.sleep(0.8)
    r = B.evaluate("() => { const h = document.getElementById('onlinehud'); return { shown: !h.hidden, text: h.innerText }; }")
    B.evaluate("() => { __ph.keys.Tab = false; }")
    check(r['shown'] and 'Ann' in r['text'] and 'Bob' in r['text'] and code in r['text'], 'holding Tab lists the players and the lobby code', r)
    B.screenshot(path=OUT + 'online_bob_tab.png')

    # ---- Bob leaves: Ann sees him go, and everything of his with him ----
    B.evaluate("() => __ph.pauseGame()")
    check('Leave the lobby' in B.inner_text('#menub'), "a player's pause menu offers to leave the lobby", B.inner_text('#menub'))
    B.click('#menub')
    B.wait_for_function('window.__phReady === true && window.__ph && !__ph.NET.on', timeout=180000)
    r = wait(A, "() => __ph.SYNC.rps.size === 0 && !__ph.SYNC.carArr.length", 15)
    check(bool(r), 'when Bob leaves, Ann no longer sees him or his car', A.evaluate(STATE))
    names = A.evaluate("() => Object.values(__ph.NET.info.pl).map(p => p.n)")
    check(names == ['Ann'], "and he is off the lobby's list", names)

    # ---- Bob drops back in to the game that is on ----
    open_online(B)
    B.fill('#ocode', code); B.click('#ojoin')
    r = wait(B, "() => __ph.NET.on && __ph.NET.synced && __ph.game.state === 'play' && __ph.SYNC.carArr.length > 5", 40)
    check(bool(r), 'joining a game already on starts at once and gets the city', B.evaluate(STATE))
    r = wait(A, "() => __ph.SYNC.rps.size === 1", 10)
    check(bool(r), 'Ann sees him back')

    # ---- Ann closes the lobby: Bob is sent back to the title ----
    A.evaluate("() => __ph.pauseGame()")
    A.click('#menub')
    r = wait(B, "() => !document.getElementById('netload').hidden && document.getElementById('nltxt').textContent", 15)
    check(bool(r) and 'closed' in r, "when the host closes the lobby, Bob is told", r)
    B.wait_for_function("window.__phReady === true && window.__ph && __ph.game.state === 'title' && !__ph.NET.on", timeout=180000)
    check(True, 'and is back at the title')
    for pg, n in ((A, 'Ann'), (B, 'Bob')):
        try:
            e = pg.evaluate("() => window.__phErr ? String(window.__phErr).slice(0, 400) : null")
            if e:
                errors.append(n + ': ' + e)
        except Exception:
            pass
    browser.close()

if stop:
    stop()
print('JS ERRORS:', errors)
print('FAILS:', len(fails))
for f in fails:
    print('  -', f)
