"""The car stores (08dd_dealers.js, 08de_dealer_*.js) and the exotic cars (08bx_exotics.js): every store placed with
its door, bay and walls, the menu opening on foot and by driving in, buying a car into the garage and driving it out,
Modify's upgrades and paint, and the exotics' numbers, models and speed. Screenshots go to tests/out/store_*.png.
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
    page.wait_for_timeout(600)
    tick(5)
    on = lambda i: ev("() => document.getElementById('%s').classList.contains('on')" % i)

    # ---- the exotics: real numbers, models, prices ----
    st = ev("""() => { const T = __ph.CAR_TYPES, S = __ph.CAR_SHOP, ex = Object.keys(S).filter(t => S[t].exotic);
      return { n: ex.length, rs5: T.rs5 && T.rs5.name, mph: Math.round(T.chiron.vmax * 0.2237), sale: Object.keys(S).length,
        meshes: Object.keys(S).every(t => __ph.MESH.cars[t] && __ph.MESH.cars[t].count > 0), noCops: !S.police && !S.riot && !S.tank && !S.bus,
        rising: ex.every((t, i) => i === 0 || S[t].price >= S[ex[i - 1]].price), lambos: ex.filter(t => S[t].make === 'Lamborghini').length, porsches: ex.filter(t => S[t].make === 'Porsche').length }; }""")
    check(st['n'] >= 10 and st['rs5'] == 'RS5' and st['lambos'] >= 3 and st['porsches'] >= 3, 'ten or so exotics, one called RS5, Lamborghinis and Porsches', st)
    check(st['mph'] == 273 and st['meshes'] and st['noCops'] and st['rising'] and st['sale'] >= 24, 'every car on sale has a model, real numbers and a price', st)

    # ---- three stores on the map, each with its door and walls ----
    st = ev("""() => ({ n: __ph.DEALER.stores.length, ids: __ph.DEALER.stores.map(s => s.id), doors: __ph.DOORS.list.filter(d => d.label.startsWith('Enter ') && __ph.DEALER.stores.some(s => d.label.includes(s.name))).length,
      spread: Math.min(...__ph.DEALER.stores.map((a, i) => Math.min(...__ph.DEALER.stores.filter((b, j) => j !== i).map(b => Math.hypot(a.x - b.x, a.y - b.y))))),
      walls: __ph.world.walls.filter(w => w[7] === 'post').length, built: __ph.OWN.list.filter(e => e.b.dealer && e.shell3 && e.inside3).length })""")
    check(st['n'] == 3 and st['doors'] == 3 and st['built'] == 3, 'three car stores stand, each built inside and out with its door', st)
    check(st['spread'] > 5000, 'the stores are spread round the region', st)

    # ---- on foot: E at the door opens the menu ----
    ev("""() => { const st = __ph.DEALER.stores.find(s => s.id === 'midtown'), P = __ph.player; __ph.INT.leave(); P.x = st.door.x; P.y = st.door.y; P.z = 0; P.vx = P.vy = 0; __ph.clearPolice(); __ph.save.cash = 600000; }""")
    tick(3)
    check(ev("() => { const d = __ph.DOORS.near(); return !!d && d.label.includes('Automotive Row'); }"), 'at the store\'s door, E offers to go in')
    page.keyboard.press('e'); tick(4)
    st = ev("() => ({ state: __ph.game.state, on: document.getElementById('dealer').classList.contains('on'), rows: document.querySelectorAll('#dlist .drow').length, n: __ph.SHOP_ORDER.length, cam: !!__ph.cam3.fixed })")
    check(st['state'] == 'dealer' and st['on'] and st['rows'] == st['n'] and st['cam'], 'the menu opens with every car listed and the showroom camera', st)
    # (the turntable car is the one chosen, in the paint chosen)
    page.click('#dcar' + str(ev("() => __ph.SHOP_ORDER.indexOf('huracan')"))); tick(2)
    page.click('#dpaint4'); tick(4)
    st = ev("() => { const s = __ph.DEALER.stores.find(q => q.id === 'midtown'); return { type: s.car && s.car.type, color: s.car && s.car.color, want: __ph.SHOP_PAINTS[4] }; }")
    check(st['type'] == 'huracan' and st['color'] == st['want'], 'the turntable shows the chosen car in the chosen paint', st)
    # (drag to turn it)
    r0 = ev("() => __ph.DEALER.rot")
    page.mouse.move(800, 400); page.mouse.down(); page.mouse.move(900, 400, steps=5); page.mouse.up()
    check(abs(ev("() => __ph.DEALER.rot") - r0) > 0.5, 'dragging turns the car on its turntable')
    page.screenshot(path=OUT + 'store_menu.png')
    # ---- buy it: into the garage, then drive it out ----
    # (what badges have paid so far: buying the first car and an exotic earns two, which pay out at once)
    paid = "__ph.save.badges.reduce((a, i) => a + __ph.BADGES.LIST[i].pay, 0)"
    st0 = ev("() => ({ cash: __ph.save.cash, n: __ph.save.garage.length, paid: %s })" % paid)
    page.click('#dbuy'); tick(2)
    st = ev("() => ({ cash: __ph.save.cash, n: __ph.save.garage.length, last: __ph.save.garage[__ph.save.garage.length - 1], saved: JSON.parse(localStorage.getItem('port-halcyon-save-v1')).garage.length, paid: %s, badges: ['buycar', 'exotic'].every(b => __ph.BADGES.has(b)) })" % paid)
    check(st['n'] == st0['n'] + 1 and st0['cash'] - st['cash'] == 327838 - (st['paid'] - st0['paid']) and st['last']['t'] == 'huracan' and st['saved'] == st['n'], 'Buy takes the price and puts the car in the garage', [st0, st])
    check(st['badges'], 'buying an exotic earns the New Wheels and Exotic Taste badges', st)
    page.click('#ddrive'); tick(4)
    st = ev("() => { const c = __ph.player.car, s = __ph.DEALER.stores.find(q => q.id === 'midtown'); return { state: __ph.game.state, type: c && c.type, garage: c && c.garage, fixed: !!__ph.cam3.fixed, local: c ? __ph.OWN.toLocal(s.b, c.x, c.y).map(Math.round) : null }; }")
    check(st['state'] == 'play' and st['type'] == 'huracan' and st['garage'] is not None and not st['fixed'], 'Drive it out puts you at the wheel on the forecourt', st)
    page.screenshot(path=OUT + 'store_driveout.png')
    # ---- the exotic drives: flat out it goes far faster than the game's own sports car ----
    st = ev("""() => { const c = __ph.player.car, T = 32; for (let k = 0; k < 4; k++) { c.vx = c.vy = 0; }
      const t0 = new __ph.Car('sports', 0, 0, 0); return { hur: Math.round(c.spec.vmax * 0.2237), vireo: Math.round(t0.spec.vmax * 0.2237), accel: [c.spec.accel, t0.spec.accel] }; }""")
    check(st['hur'] == 193 and st['accel'][0] > st['accel'][1], 'the Huracan has its real top speed and quicker pick-up than the Vireo GT', st)

    # ---- driving into the bay opens the store; Modify's upgrades; Esc leaves ----
    ev("""() => { const st = __ph.DEALER.stores.find(s => s.id === 'midtown'), O = __ph.OWN, D = st.D, c = __ph.player.car;
      const p = O.toMap(st.b, D.bay.x, D.d / 2 + D.lot - 8); c.x = p[0]; c.y = p[1]; c.a = O.heading(st.b, -Math.PI / 2); c.vx = c.vy = c.w = 0; __ph.DEALER.armed = true; __ph.DEALER.armT = 0; }""")
    # (in at a sensible speed: on the gas across the forecourt, off it at the door, then the brake)
    page.keyboard.down('w')
    for _ in range(40):
        tick(3)
        if ev("() => __ph.player.car.speed > 80"): break
    page.keyboard.up('w')
    for _ in range(80):
        tick(2)
        if ev("() => { const st = __ph.DEALER.stores.find(s => s.id === 'midtown'), c = __ph.player.car; return __ph.OWN.toLocal(st.b, c.x, c.y)[1] < st.D.d / 2 - 30 || c.speed < 5; }"): break
    page.keyboard.down('s')
    for _ in range(60):
        tick(3)
        if ev("() => __ph.player.car.speed < 15 || __ph.game.state === 'dealer'"): break
    page.keyboard.up('s')
    for _ in range(40):
        tick(6)
        if ev("() => __ph.game.state === 'dealer'"): break
    st = ev("() => { const st = __ph.DEALER.stores.find(s => s.id === 'midtown'), c = __ph.player.car; return { state: __ph.game.state, local: __ph.OWN.toLocal(st.b, c.x, c.y).map(Math.round) }; }")
    check(st['state'] == 'dealer', 'driving into the bay and stopping opens the store', st)
    page.click('#dmodb'); tick(2)
    e0 = ev("() => __ph.save.eng")
    page.click('#dmod1'); tick(2)
    check(ev("() => __ph.save.eng") == e0 + 1, 'Modify sells the engine upgrade')
    page.click('#dpaint1'); tick(1); page.click('#dmod4'); tick(2)
    st = ev("() => ({ color: __ph.player.car.color, g: __ph.save.garage[__ph.player.car.garage].c, want: __ph.SHOP_PAINTS[1] })")
    check(st['color'] == st['want'] and st['g'] == st['want'], 'Modify resprays the car, and the garage remembers its paint', st)
    page.screenshot(path=OUT + 'store_modify.png')
    page.keyboard.press('Escape'); tick(3)
    check(ev("() => __ph.game.state === 'play' && !__ph.cam3.fixed && !document.getElementById('dealer').classList.contains('on')"), 'Esc leaves the store with the camera back')
    # ---- the walls hold: a car rammed into the back wall stays inside ----
    page.keyboard.down('w'); tick(120); page.keyboard.up('w')
    st = ev("() => { const st = __ph.DEALER.stores.find(s => s.id === 'midtown'), c = __ph.player.car; return { lz: Math.round(__ph.OWN.toLocal(st.b, c.x, c.y)[1]), back: -st.D.d / 2 }; }")
    check(st['lz'] > st['back'] + 15, 'the store\'s back wall stops a car', st)
    # (it is not reopened while you sit in the bay; leaving it and coming back does)
    check(ev("() => __ph.game.state") == 'play', 'the store stays closed until you drive out and back in')
    # ---- no need to stop: half a second in the bay at speed opens the store ----
    ev("""() => { const st = __ph.DEALER.stores.find(s => s.id === 'midtown'), O = __ph.OWN, D = st.D, c = __ph.player.car;
      const p = O.toMap(st.b, D.bay.x, D.d / 2 + D.lot - 8); c.x = p[0]; c.y = p[1]; c.a = O.heading(st.b, -Math.PI / 2); c.w = 0;
      c.vx = Math.cos(c.a) * 190; c.vy = Math.sin(c.a) * 190; __ph.DEALER.armed = true; __ph.DEALER.armT = 0; window.__bayV = 0; }""")
    for _ in range(90):
        tick(1)
        if ev("""() => { const st = __ph.DEALER.stores.find(s => s.id === 'midtown'), c = __ph.player.car; if (__ph.DEALER.inBay(st, c.x, c.y, 4)) window.__bayV = Math.max(window.__bayV, c.speed); return __ph.game.state === 'dealer'; }"""): break
    st = ev("() => ({ state: __ph.game.state, inBayAt: Math.round(window.__bayV) })")
    check(st['state'] == 'dealer' and st['inBayAt'] > 120, 'driven into the bay at speed, the store opens without stopping', st)
    page.keyboard.press('Escape'); tick(3)
    err = ev("() => window.__phErr || null")
    check(not err, 'no runtime errors', err)
    print('JS ERRORS', errors[:8])
    print('FAILS:', len(fails), fails)
    browser.close()
