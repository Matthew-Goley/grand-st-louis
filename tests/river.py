"""The rivers: lower than the land, and water you can go into. Walking in and wading, swimming, swimming back out up
the bank, a car driving in (dragged, then drowned once the roof goes under, and you swim free), a car falling in from
a bridge (a splash, then sinking slowly), the camera kept above the surface, a plane ditching gently (you swim) and
hard (knocked out), the bridges narrowed to two lanes each way, and the big churches kept rare. Screenshots go to
tests/out/river/. Ends with FAILS: 0 when everything passes."""
import json
import os

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

from common import OUT, launch, goto

D = OUT + 'river' + os.sep
os.makedirs(D, exist_ok=True)
VW, VH = 960, 600
fails, errors = [], []


def check(cond, msg, info=None):
    print(('PASS ' if cond else 'FAIL ') + msg + ('' if info is None else ' ' + json.dumps(info)))
    if not cond:
        fails.append(msg)


with sync_playwright() as p:
    browser = launch(p)
    page = browser.new_page(viewport={'width': VW, 'height': VH})
    page.on('console', lambda m: errors.append(m.type + ': ' + m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
    page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
    goto(page)
    ev = lambda c, a=None: page.evaluate(c, a) if a is not None else page.evaluate(c)
    page.click('#play')
    page.wait_for_timeout(600)
    ev("() => { window.requestAnimationFrame = () => 0; __ph.CYCLE.run = false; __ph.INT.exitToStreet(); __ph.game.clock = 13; }")
    shots = []

    def shot(label):
        ev("() => __ph.tick(3, 16)")
        page.screenshot(path=D + '_t.png')
        im = Image.open(D + '_t.png').convert('RGB').resize((VW // 2, VH // 2))
        ImageDraw.Draw(im).text((8, 6), label, fill=(255, 255, 0))
        shots.append(im)

    # ---- the river is below the land ----
    r = ev("""() => { const R = __ph.RIVER; let wet = 0, deep = 0, n = 0;
      for (let i = 0; i < 4000; i++) { const x = 32 * (100 + (i * 7919) % 950), y = 32 * (100 + (i * 104729) % 950); if (__ph.tileAt(x, y) !== 0) continue; n++; const b = __ph.bedAt(x, y); if (b < R.WL) wet++; if (b <= R.BED + 1) deep++; }
      return { built: R.built, WL: R.WL, n, wet, deep }; }""")
    check(r['built'] and r['WL'] < -5, 'the water surface is below the land', r)
    check(r['n'] > 50 and r['wet'] == r['n'] and r['deep'] > r['n'] * 0.4, 'every water tile has a bed under the surface, most of it deep', r)

    # ---- walking in off the bank by the Arch: wading, then swimming ----
    sx, sy = ev("() => { const A = __ph.world.arch; let x = A.x, y = A.y; for (let k = 0; k < 400 && __ph.bedAt(x, y) > -0.5; k++) x += 8; return [x, y]; }")
    r = ev("""([x, y]) => { const P = __ph.player; P.x = x - 60; P.y = y; P.z = 0; P.vz = 0; P.dir = 0; __ph.cam3.yaw = 0; __ph.tick(10, 50);
      let maxWade = 0, swamAt = null; __ph.keys.KeyW = true;
      for (let k = 0; k < 70; k++) { __ph.tick(3, 50); maxWade = Math.max(maxWade, P.wade || 0); if (P.swim && swamAt === null) swamAt = Math.round(P.x - x); }
      __ph.keys.KeyW = false; __ph.tick(10, 50);
      return { swim: !!P.swim, z: +P.z.toFixed(1), bed: +__ph.bedAt(P.x, P.y).toFixed(1), maxWade: +maxWade.toFixed(2), swamAt, out: Math.round(P.x - x), hp: P.hp, fade: !!__ph.game.fade }; }""", [sx, sy])
    check(r['maxWade'] > 0.5, 'walking in, the water gets deeper round you (wading)', r)
    check(r['swim'] and r['out'] > 120 and r['bed'] < -40, 'out of your depth you swim, and can swim out over deep water', r)
    check(abs(r['z'] - (-24)) < 1.5 and not r['fade'] and r['hp'] == 100, 'you float at the surface, unhurt', r)
    shot('swimming off the Arch grounds')
    # swimming back: the bank comes up and you walk out
    r = ev("""([x, y]) => { const P = __ph.player; __ph.cam3.yaw = Math.PI; P.dir = Math.PI; __ph.keys.KeyW = true; __ph.keys.ShiftLeft = true;
      for (let k = 0; k < 140 && P.x > x - 60; k++) __ph.tick(3, 50);
      __ph.keys.KeyW = false; __ph.keys.ShiftLeft = false; __ph.tick(10, 50);
      return { swim: !!P.swim, z: +P.z.toFixed(1), back: Math.round(P.x - x), wade: +(P.wade || 0).toFixed(2) }; }""", [sx, sy])
    check(not r['swim'] and r['back'] < 0 and r['z'] > -3, 'swimming back you climb out up the bank', r)

    # ---- driving in: dragged, then drowned when the roof goes under; you swim free ----
    r = ev("""([x, y]) => { const P = __ph.player; P.x = x - 300; P.y = y + 200; P.z = 0; __ph.tick(4, 50);
      const c = new __ph.Car('sedan', x - 220, y + 200, 0); __ph.game.cars.push(c); P.x = c.x; P.y = c.y - 20; __ph.toggleVehicle();
      const inCar = P.car === c; let topSp = 0, wetSp = null; __ph.keys.KeyW = true;
      for (let k = 0; k < 90 && !c.drowned; k++) { __ph.tick(3, 50); const sp = Math.hypot(c.vx, c.vy); if (c.z > -1) topSp = Math.max(topSp, sp); else if (wetSp === null && c.z < __ph.RIVER.WL - 5) wetSp = Math.round(sp); }
      __ph.keys.KeyW = false; __ph.tick(20, 50);
      return { inCar, topSp: Math.round(topSp), wetSp, drowned: !!c.drowned, dead: !!c.dead, z: +c.z.toFixed(1), inCarAfter: !!P.car, swim: !!P.swim, wade: +(P.wade || 0).toFixed(2), pz: +P.z.toFixed(1), fade: !!__ph.game.fade }; }""", [sx, sy])
    check(r['inCar'] and r['wetSp'] is not None and r['wetSp'] < r['topSp'], 'a car driven into the river is slowed by the water', r)
    check(r['drowned'] and r['dead'] and r['z'] < -20, 'once the water is over its roof the car drowns', r)
    check(not r['inCarAfter'] and (r['swim'] or r['wade'] > 0.7) and not r['fade'], 'you get out of a drowned car into the water', r)
    shot('the car drowned, swimming free')

    # ---- off a bridge: a splash, the water breaks the fall, a car sinks slowly ----
    spot = ev("""() => { const A = __ph.world.arches.find(a => a.id === 'musial'); let best = null;
      for (let i = 1; i < A.pts.length && !best; i++) { const [x0, y0] = A.pts[i - 1], [x1, y1] = A.pts[i], L = Math.hypot(x1 - x0, y1 - y0); if (!L || i < A.pts.length / 2) continue;
        const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, nx = -(y1 - y0) / L, ny = (x1 - x0) / L;
        for (const off of [220, 260, 320]) { const x = mx + nx * off, y = my + ny * off; if (__ph.bedAt(x, y) < -70 && __ph.groundAt(x, y, 200) < -20) { best = [x, y, Math.atan2(y1 - y0, x1 - x0)]; break; } } }
      return best; }""")
    check(spot is not None, 'a spot over deep water beside the Stan Musial bridge', spot)
    if spot:
        x, y, a = spot
        r = ev("""([x, y, a]) => { const P = __ph.player; if (P.car) __ph.toggleVehicle(); P.swim = false; P.x = x; P.y = y; P.z = 60; P.vz = 0; __ph.game.fade = null; __ph.cam3.yaw = a + Math.PI / 2;
          for (let k = 0; k < 60; k++) __ph.tick(2, 33);
          return { swim: !!P.swim, z: +P.z.toFixed(1), hp: P.hp, fade: __ph.game.fade && __ph.game.fade.title }; }""", [x, y, a])
        check(r['swim'] and not r['fade'] and r['hp'] == 100, 'jumping off a bridge into the river: you swim, unhurt', r)
        cam = ev("() => { let lo = 1e9; for (let k = 0; k < 30; k++) { __ph.tick(1, 33); lo = Math.min(lo, __ph.cam3.eye[1]); } return { lo: +lo.toFixed(1), WL: __ph.RIVER.WL }; }")
        check(cam['lo'] > cam['WL'] + 2, 'the camera stays above the water while you swim', cam)
        shot('jumped off the Stan Musial bridge')
        r = ev("""([x, y, a]) => { const P = __ph.player; P.x = x + 400; P.y = y; P.z = -24;
          const c = new __ph.Car('sedan', x, y, a); c.z = 55; c.vz = 0; __ph.game.cars.push(c); let vIn = null, vDeep = 0;
          for (let k = 0; k < 160; k++) { __ph.tick(1, 33); if (vIn === null && c.z < __ph.RIVER.WL) vIn = Math.round(c.vz); if (c.z < __ph.RIVER.WL - 25 && c.z > __ph.bedAt(c.x, c.y) + 3) vDeep = Math.min(vDeep, Math.round(c.vz)); }
          return { vIn, vDeep, drowned: !!c.drowned, z: +c.z.toFixed(1), bed: +__ph.bedAt(c.x, c.y).toFixed(1), splash: __ph.parts.length }; }""", [x, y, a])
        check(r['vIn'] is not None and r['vIn'] > -160, 'a car falling into the river loses most of its speed in the splash', r)
        check(r['vDeep'] > -60 and r['drowned'] and abs(r['z'] - r['bed']) < 2, 'it sinks slowly, drowned, to the bed', r)

        # ---- ditching a Cessna: gently you swim away, hard you are knocked out ----
        r = ev("""([x, y]) => { const pl = __ph.game.planes.find(q => q.type === 'cessna'), P = __ph.player; P.swim = false; P.z = 0; P.x = pl.x; P.y = pl.y; __ph.tick(2, 33); __ph.toggleVehicle();
          const inPlane = P.plane === pl; let yy = y; for (const d of [-1200, -800, 800, 1200]) if (__ph.bedAt(x, y + d) < -60 && __ph.world.hgt[Math.floor((y + d) / 32) * 1152 + Math.floor(x / 32)] === 0) { yy = y + d; break; }
          pl.x = x; pl.y = yy; pl.z = 30; pl.a = 0; pl.v = 160; pl.pitch = -0.05; pl.air = true; pl.vz = -8;
          for (let k = 0; k < 200 && !pl.dead; k++) __ph.tick(1, 33);
          __ph.tick(10, 33);
          return { inPlane, dead: !!pl.dead, wz: +pl.z.toFixed(1), inPlaneAfter: !!P.plane, swim: !!P.swim, fade: !!__ph.game.fade, at: [x, yy] }; }""", [x, y])
        check(r['inPlane'] and r['dead'] and r['wz'] < -12 and not r['inPlaneAfter'], 'a Cessna touching down on the river ditches, the wreck low in the water', r)
        check(r['swim'] and not r['fade'], 'a gentle ditching leaves you swimming, not knocked out', r)
        shot('ditched the Cessna')
        at = r['at']
        r = ev("""([x, y]) => { const pl = __ph.game.planes.find(q => q.type === 'cessna' && !q.dead) || __ph.game.planes.find(q => q.type === 'cessna'), P = __ph.player;
          pl.dead = false; pl.v = 0; pl.z = 0; pl.air = false; P.swim = false; P.x = pl.x; P.y = pl.y; P.z = pl.z; __ph.toggleVehicle(); const inPlane = P.plane === pl;
          pl.x = x + 600; pl.y = y; pl.z = 60; pl.a = 0; pl.v = 200; pl.pitch = -0.5; pl.air = true; pl.vz = -200;
          for (let k = 0; k < 120 && !pl.dead; k++) __ph.tick(1, 33);
          return { inPlane, dead: !!pl.dead, fade: __ph.game.fade && __ph.game.fade.title }; }""", at)
        check(r['inPlane'] and r['dead'] and r['fade'], 'diving a plane hard into the river still knocks you out', r)
        ev("() => { for (let k = 0; k < 400 && __ph.game.fade; k++) __ph.tick(1, 33); }")

    # ---- a highway's cut as low as the water is dry: no drag on a car, no swimming (I-70's north county cut) ----
    r = ev("""() => { const W = __ph.world, G = __ph.game, P = __ph.player; if (P.car) __ph.toggleVehicle(); P.swim = false;
      // the lowest point of a carriageway in a cut, away from any river
      let cut = null; for (const e of W.edges) { if (e.kind !== 'carriage' || !e.z) continue; e.z.forEach((z, i) => { const [x, y] = e.pts[i]; if (z < __ph.RIVER.WL - 8 && z > -34 && i > 4 && __ph.bedAt(x, y) === 0 && !__ph.hwRoofAt(x, y) && (!cut || z < cut.z)) cut = { e, i, z }; }); }
      if (!cut) return { none: true };
      const e = cut.e, s1 = e.cum[cut.i], s0 = Math.max(0, s1 - 400), q = [0, 0, 0, 0, 0]; __ph.edgeSample(e, s0, q);
      const c = new __ph.Car('sedan', q[0], q[1], Math.atan2(q[3], q[2]), '#33ccff'); c.touched = true; c.parked = true; c.z = __ph.groundAt(q[0], q[1], (q[4] || 0) + 5); c.vx = q[2] * 250; c.vy = q[3] * 250; G.cars.push(c);
      let low = 1e9, slow = 1e9; for (let f = 0; f < 150; f++) { c.inThr = 1; c.inSteer = 0; c.inBrake = 0; P.x = c.x + 600; P.y = c.y + 600; __ph.tick(1); if (c.z < low) { low = c.z; } if (c.z < __ph.RIVER.WL - 2) slow = Math.min(slow, c.speed); }
      G.cars.splice(G.cars.indexOf(c), 1);
      P.x = e.pts[cut.i][0]; P.y = e.pts[cut.i][1]; P.z = cut.z; P.vz = 0; __ph.tick(20, 33);
      const at = e.pts[cut.i].map(Math.round);
      return { at, z: Math.round(cut.z), low: +low.toFixed(1), slow: Math.round(slow), swim: !!P.swim, wade: P.wade || 0, pz: +P.z.toFixed(1) }; }""")
    check(not r.get('none') and r['low'] < -14 and r['slow'] > 150, 'a car down in a highway cut as low as the water keeps its speed (no river there)', r)
    check(not r.get('none') and not r['swim'] and r['wade'] == 0, 'on foot in that cut you walk, not swim', r)

    # ---- the bridges narrow to two lanes each way ----
    r = ev("""() => { const W = __ph.world, out = {};
      for (const A of W.arches) if (A.id) out[A.id] = { narrow: !!A.narrow, half: A.half };
      const two = W.edges.filter(e => e.kind === 'carriage' && e.lanes === 2 && e.z && Math.max(...e.z) > 20).length;
      return { arches: out, two, skip: (W.narrow || []).filter(n => n.skip).length }; }""")
    narrowed = [k for k, v in r['arches'].items() if v['narrow']]
    check(len(narrowed) >= 4 and r['two'] >= 8, 'the river bridges carry two lanes each way (Poplar St keeps its width for the I-55 ramps)', r)

    # ---- the big churches are rare ----
    r = ev("""() => { const n = {}; for (const b of __ph.world.buildings) if (b.proto && /church|parish/.test(b.proto) && !/storefront/.test(b.proto)) n[b.proto] = (n[b.proto] || 0) + 1; return n; }""")
    check(r.get('sc_church', 0) <= 5 and sum(r.values()) <= 40, 'the big churches with spires stand only now and then', r)

    sheet = Image.new('RGB', (VW, VH * ((len(shots) + 1) // 2) // 2))
    for i, im in enumerate(shots):
        sheet.paste(im, ((i % 2) * VW // 2, (i // 2) * VH // 2))
    sheet.save(D + 'river.png')
    os.remove(D + '_t.png')
    err = ev("() => window.__phErr ? String(window.__phErr) : null")
    if err:
        errors.append('__phErr: ' + err)
    browser.close()

print('JS ERRORS', errors[:5])
print('FAILS:', len(fails))
for f in fails:
    print('  ' + f)
