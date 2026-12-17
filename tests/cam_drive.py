"""The driving camera at speed where it used to jerk or clip: under an overpass, through a highway tunnel's mouth,
down a ramp off a deck, and along the lower deck of the double-deck, in each camera mode.

    python tests/cam_drive.py            the game as built (index.html)
    python tests/cam_drive.py old.html   another build, to compare (for example: git show HEAD:index.html > old.html)

A car is moved along the road frame by frame at SPEED (as the movement suite does on its ramp), and every frame
records how high the camera sits over the car and whether it is out of the road and under any roof. Printed per
place and mode: the biggest change in that height from one frame to the next (a jerk), the biggest change in that
change (how sudden), and the worst clearance under the road traced back from the car (below 0 it is in the road)
and under any roof over it (below 0 it is in the roof). Ends with FAILS: n like the suites; it fails a mode that
puts the camera in the road or a roof, or jumps more than JERK in a frame.
"""
import sys

from playwright.sync_api import sync_playwright

from common import URL, launch, goto
import common

SPEED = 520          # units a second (about 115 mph)
JERK = 2.5           # the most the close cameras' height over the car may change in one frame
JERK_FAR = 3.0       # the far chase camera's (it has much further to duck under a deck or into a tunnel)
url = URL
if len(sys.argv) > 1 and not sys.argv[1].startswith('--'):
    import pathlib
    url = pathlib.Path(sys.argv[1]).resolve().as_uri()
    common.URL = url

FAILS = []


def check(ok, what, info=''):
    print(('PASS ' if ok else 'FAIL ') + what, info)
    if not ok:
        FAILS.append(what)


with sync_playwright() as p:
    b = launch(p)
    page = b.new_page(viewport={'width': 960, 'height': 600})
    goto(page)
    page.click('#play')
    page.wait_for_timeout(500)
    ev = page.evaluate
    ev("() => { __ph.INT.exitToStreet && __ph.INT.exitToStreet(); __ph.CYCLE.run = false; __ph.game.clock = 13; }")
    modes = ['chase', 'close', 'low'] if ev("() => __ph.setCamMode.toString().includes('CAM_MODES')") else ['chase', 'close']
    # the places: each an edge and a stretch of it (s0 to s1) to drive
    places = ev("""() => { const W = __ph.world, t = [0, 0, 0, 0, 0], out = {};
      const at = (e, s) => __ph.edgeSample(e, s, t);
      // under an overpass: a highway on the ground with a road deck over it
      for (const e of W.edges) { if (out.overpass) break; if (e.kind !== 'carriage' || e.len < 1600) continue;
        for (let s = 700; s < e.len - 700; s += 40) { const o = at(e, s); if (Math.abs(o[4]) > 2) continue; const g = __ph.groundAt(o[0], o[1], 200); if (g > 30 && g < 70) { out.overpass = { e: W.edges.indexOf(e), s0: s - 600, s1: s + 600 }; break; } } }
      // a highway tunnel or park lid: through its mouth
      for (const e of W.edges) { if (out.tunnel) break; if (e.kind !== 'carriage' || !e.z || e.len < 1600) continue;
        for (let s = 700; s < e.len - 700; s += 40) { const o = at(e, s); if (o[4] < -30 && __ph.hwRoofAt(o[0], o[1])) { let s0 = s; while (s0 > 0 && __ph.hwRoofAt(...at(e, s0).slice(0, 2))) s0 -= 20; out.tunnel = { e: W.edges.indexOf(e), s0: Math.max(0, s0 - 600), s1: Math.min(e.len - 5, s0 + 700) }; break; } } }
      // down a ramp off a raised deck
      for (const q of W.edges) { if (out.ramp) break; if (!q.z || q.kind !== 'ramp' || q.oneway === false) continue; const k = q.z.findIndex((v, i) => i > 0 && q.z[i - 1] > 30 && v < q.z[i - 1] - 3); if (k > 0) out.ramp = { e: W.edges.indexOf(q), s0: Math.max(0, q.cum[k - 1] - 150), s1: q.len - 5 }; }
      // along the lower deck of the double-deck, under the upper one, and out from under it
      for (const e of W.edges) { if (out.lower) break; if (e.kind !== 'carriage' || !e.z) continue; const k = e.z.findIndex(v => v > 36 && v < 44); if (k > 0 && k < e.pts.length - 1 && __ph.groundAt(e.pts[k][0], e.pts[k][1], 100) > 60) out.lower = { e: W.edges.indexOf(e), s0: Math.max(0, e.cum[k] - 500), s1: Math.min(e.len - 5, e.cum[k] + 900) }; }
      return out; }""")
    print('places', {k: (v['e'], round(v['s0']), round(v['s1'])) for k, v in places.items()})
    for name, pl in places.items():
        for mode in modes:
            r = ev("""([pl, mode, speed]) => { const W = __ph.world, P = __ph.player, C = __ph.cam3, e = W.edges[pl.e], t = [0, 0, 0, 0, 0];
              if (P.car) { const o = P.car; o.vx = o.vy = 0; o.u = 0; __ph.toggleVehicle(); __ph.game.cars = __ph.game.cars.filter(q => q !== o); }
              P.down = 0; P.fling = false; P.vx = P.vy = 0;
              const o0 = __ph.edgeSample(e, pl.s0, t), c = new __ph.Car('sedan', o0[0], o0[1], Math.atan2(o0[3], o0[2])); c.z = o0[4]; __ph.game.cars.push(c);
              P.x = c.x; P.y = c.y; P.z = c.z; __ph.toggleVehicle(); if (P.car !== c) return { failed: 'not in the test car' }; __ph.setCamMode(mode); C.trans = 0; __ph.clearPolice(); __ph.game.heat = 0;
              const step = speed / 60, rows = [];
              const drive = s => { const o = __ph.edgeSample(e, s, t); c.x = o[0]; c.y = o[1]; c.z = __ph.groundAt(o[0], o[1], o[4] + 5); c.a = Math.atan2(o[3], o[2]); c.vx = o[2] * speed; c.vy = o[3] * speed; c.u = speed; };
              for (let k = 0; k < 120; k++) { drive(pl.s0); __ph.cam.shake = 0; __ph.tick(1); } // (settled before the run)
              for (let s = pl.s0; s < pl.s1; s += step) {
                drive(s); __ph.cam.shake = 0; __ph.tick(1); // (no shake from the car being moved through barriers)
                const sh = __ph.cam.shake > 0.05 ? __ph.cam.sy * 0.35 : 0, E = [C.eye[0], C.eye[1] - sh, C.eye[2]], ph = c.z + 9; // (less the shake from the car being moved through barriers)
                // the road traced back from the car to the camera, and how far the line to the camera clears it and
                // passes under any roof over it
                let sf = c.z, top = c.z, fl = 99, roof = 99; const n = 24;
                for (let i = 1; i <= n; i++) { const f = i / n, x = c.x + (E[0] - c.x) * f, y = c.y + (E[2] - c.y) * f, ly = ph + (E[1] - ph) * f;
                  sf = __ph.groundAt(x, y, sf + 3); top = Math.max(top, sf); fl = Math.min(fl, ly - sf);
                  // (a deck over the road traced so far: the line inside its slab, within 4 under its top, is in the roof)
                  const S = __ph.groundAt(x, y, ly - 10); if (S > ly && S > top + 14) { const r = -(4 - (S - ly)); if (r < roof) { roof = r; window.__roofAt = { f, x: Math.round(x), y: Math.round(y), ly: +ly.toFixed(1), S: +S.toFixed(1), top: +top.toFixed(1), sf: +sf.toFixed(1), hw: __ph.hwRoofAt(x, y), car: [Math.round(c.x), Math.round(c.y), +c.z.toFixed(1)], eye: E.map(v => +v.toFixed(1)) }; } }
                  else { const up = __ph.groundAt(x, y, ly + 300); if (up > ly + 4 && up > top + 14) roof = Math.min(roof, up - 4 - ly); } }
                rows.push([E[1] - ph, fl, roof, Math.hypot(E[0] - c.x, E[2] - c.y), C.fitK, C.offY, C.offV, s]);
              }
              c.vx = c.vy = 0; c.u = 0; __ph.toggleVehicle();
              let mx = 0, ma = 0, fl = 99, rf = 99;
              for (let i = 1; i < rows.length; i++) { const d = rows[i][0] - rows[i - 1][0]; mx = Math.max(mx, Math.abs(d)); if (i > 1) ma = Math.max(ma, Math.abs(d - (rows[i - 1][0] - rows[i - 2][0]))); }
              for (const r of rows) { fl = Math.min(fl, r[1]); rf = Math.min(rf, r[2]); }
              let at = 1; for (let i = 1; i < rows.length; i++) if (Math.abs(rows[i][0] - rows[i - 1][0]) > Math.abs(rows[at][0] - rows[at - 1][0])) at = i;
              const around = rows.slice(Math.max(0, at - 4), at + 3).map(r => [r[0], r[3], r[4], r[5], r[6], r[7]].map(v => v === undefined ? null : +(+v).toFixed(2)));
              return { around, frames: rows.length, step: +mx.toFixed(2), sudden: +ma.toFixed(2), road: +fl.toFixed(1), roof: +rf.toFixed(1), lo: +Math.min(...rows.map(r => r[0])).toFixed(1), hi: +Math.max(...rows.map(r => r[0])).toFixed(1) }; }""", [pl, mode, SPEED])
            if 'failed' in r:
                check(False, '%s, %s camera' % (name, mode), r); continue
            print('%-9s %-6s frames %4d  biggest step %5.2f  sudden %5.2f  road clearance %6.1f  roof clearance %6.1f  height over car %5.1f to %5.1f' % (name, mode, r['frames'], r['step'], r['sudden'], r['road'], r['roof'], r['lo'], r['hi']))
            if r['roof'] < 0 and '--why' in sys.argv: print('   in the roof at', ev('() => window.__roofAt'))
            if r['step'] > JERK and '--why' in sys.argv: print('   around the biggest step [height, distance back, fitK, offY, offV, s]:', r['around'])
            check(r['road'] > 0 and r['roof'] > 0 and r['step'] <= (JERK_FAR if mode == 'chase' else JERK), '%s, %s camera: out of the road and roofs, no jerk' % (name, mode), r)
    errs = ev('() => window.__phErr ? String(window.__phErr) : null')
    print('JS ERRORS', errs)
    print('FAILS:', len(FAILS), FAILS)
    b.close()
