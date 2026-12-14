"""Drives a car with the game's own physics along every highway-to-highway ramp and every diamond ramp, from
the carriageway before it to the road after it, steering itself along the road's middle line. Reports runs
that hit something (sudden loss of speed), leave the road surface (flying or dropping), or do not get through.
Usage: python tests/hw_drive.py [shots]   (with 'shots', saves a chase view half way along each ramp)"""
import json
import os
import sys
from playwright.sync_api import sync_playwright
from common import URL, OUT, launch, goto

SHOTS = 'shots' in sys.argv[1:]
HW = OUT + 'hw' + os.sep
os.makedirs(HW, exist_ok=True)

SETUP = r"""() => {
  const W = __ph.world, E = W.edges, out = [];
  const outs = new Map(), ins = new Map();
  for (const e of E) { (outs.get(e.a) || outs.set(e.a, []).get(e.a)).push(e); (ins.get(e.b) || ins.set(e.b, []).get(e.b)).push(e); }
  const head = (P, end) => { const n = P.length, a = end ? P[n - 2] : P[0], b = end ? P[n - 1] : P[1]; return Math.atan2(b[1] - a[1], b[0] - a[0]); };
  const dA = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return Math.abs(d); };
  for (const r of E) {
    if (r.kind !== 'ramp') continue;
    // the piece before: what arrives at the ramp's start most nearly in line with it; the piece after likewise
    const h0 = head(r.pts, false), h1 = head(r.pts, true);
    const prev = (ins.get(r.a) || []).filter(e => e !== r).sort((x, y) => dA(head(x.pts, true), h0) - dA(head(y.pts, true), h0))[0];
    const next = (outs.get(r.b) || []).filter(e => e !== r).sort((x, y) => dA(head(x.pts, false), h1) - dA(head(y.pts, false), h1))[0];
    out.push({ id: r.id, name: r.name, hw: / to /.test(r.name), prev: prev ? prev.id : -1, next: next ? next.id : -1 });
  }
  return out; }"""

DRIVE = r"""([rid, pid, nid, shot]) => {
  const W = __ph.world, E = W.edges, P = __ph.player, G = __ph.game;
  if (P.car) __ph.toggleVehicle(); if (P.plane) __ph.exitPlane(P.plane);
  __ph.clearPolice(); G.heat = 0; G.trafficTarget = 0;
  // the route: the last 400 units of the piece before, the ramp, the first 400 of the piece after
  const pts = [], zs = [];
  const add = (e, from, to) => { const c = e.cum, L = e.len, s0 = from === null ? 0 : Math.max(0, L - from), s1 = to === null ? L : Math.min(L, to), q = [0, 0, 0, 0];
    for (let s = s0; s <= s1; s += 10) { __ph.edgeSample(e, s, q); pts.push([q[0], q[1]]); let i = 0; while (i < c.length - 2 && c[i + 1] < s) i++; const t = (s - c[i]) / ((c[i + 1] - c[i]) || 1); zs.push(e.z ? e.z[i] + (e.z[i + 1] - e.z[i]) * Math.max(0, Math.min(1, t)) : 0); } };
  if (pid >= 0) add(E[pid], 400, null);
  const r0 = pts.length; add(E[rid], null, null); const r1 = pts.length;
  if (nid >= 0) add(E[nid], null, 400);
  const n = pts.length, cum = [0]; for (let i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  // curvature ahead sets the speed: the tightest bend in the next 150 units
  const rad = pts.map((p, i) => { if (i < 3 || i > n - 4) return 1e9; const a = Math.atan2(p[1] - pts[i - 3][1], p[0] - pts[i - 3][0]), b = Math.atan2(pts[i + 3][1] - p[1], pts[i + 3][0] - p[0]); let d = Math.abs(b - a); if (d > Math.PI) d = 2 * Math.PI - d; return 30 / Math.max(d, 1e-4); });
  const a0 = Math.atan2(pts[3][1] - pts[0][1], pts[3][0] - pts[0][0]);
  const car = new __ph.Car('sedan', pts[0][0], pts[0][1], a0, '#33ccff'); car.touched = true; car.parked = true; car.z = zs[0]; // parked and touched: the clean-up never takes it away
  const sp0 = E[rid].speed * 0.85; car.vx = Math.cos(a0) * Math.min(sp0, 200); car.vy = Math.sin(a0) * Math.min(sp0, 200);
  G.cars.push(car);
  P.x = pts[0][0] + 900; P.y = pts[0][1] + 900;
  let i = 0, minR = 9, maxOff = 0, maxDz = 0, t = 0, hits = 0, prevSp = car.speed, shotAt = null, worst = null, hitAt = null;
  for (let f = 0; f < 4000 && i < n - 8; f++) {
    // other cars stay out of the way
    for (let k = G.cars.length - 1; k >= 0; k--) if (G.cars[k] !== car) G.cars.splice(k, 1);
    while (i + 1 < n && Math.hypot(pts[i + 1][0] - car.x, pts[i + 1][1] - car.y) <= Math.hypot(pts[i][0] - car.x, pts[i][1] - car.y)) i++;
    for (let k = i + 1; k < Math.min(n, i + 30); k++) if (Math.hypot(pts[k][0] - car.x, pts[k][1] - car.y) < Math.hypot(pts[i][0] - car.x, pts[i][1] - car.y)) i = k;
    const sp = car.speed, la = Math.min(n - 1, i + Math.round(clampL(sp * 0.35, 30, 140) / 10)), tg = pts[la];
    let want = sp0; for (let k = i; k < Math.min(n, i + 60); k++) want = Math.min(want, Math.sqrt(0.5 * 260 * rad[k] + 2 * 250 * (cum[k] - cum[i])));
    const ha = Math.atan2(tg[1] - car.y, tg[0] - car.x); let err = ha - car.a; while (err > Math.PI) err -= 2 * Math.PI; while (err < -Math.PI) err += 2 * Math.PI;
    car.inSteer = Math.max(-1, Math.min(1, err * 2.2)); car.inThr = sp < want ? 1 : 0; car.inBrake = sp > want + 25 ? 0.6 : 0; car.inRev = 0; car.inHand = false; car.inBoost = false;
    __ph.tick(1);
    t += 1 / 60;
    // off the line, off the surface height, or a sudden loss of speed (a wall)
    const off = Math.hypot(pts[i][0] - car.x, pts[i][1] - car.y), dz = car.z - zs[i];
    if (i >= r0 - 10 && i <= r1 + 10) { if (off > maxOff) { maxOff = off; } if (Math.abs(dz) > Math.abs(maxDz)) { maxDz = dz; worst = [Math.round(car.x), Math.round(car.y)]; } }
    if (prevSp - car.speed > 45) { hits++; if (!hitAt) { hitAt = [Math.round(car.x), Math.round(car.y), Math.round(car.z), Math.round(zs[i]), Math.round(prevSp), Math.round(car.speed)];
      const sd = (x, y, w) => { const dx = w[2] - w[0], dy = w[3] - w[1], l = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - w[0]) * dx + (y - w[1]) * dy) / l)); return Math.hypot(x - w[0] - dx * t, y - w[1] - dy * t); };
      for (const f of [-0.5, 0, 0.5]) { const fx = car.x + Math.cos(car.a) * car.len * f, fy = car.y + Math.sin(car.a) * car.len * f; for (const w of W.walls) if (sd(fx, fy, w) < car.wid * 0.6 + 4 && car.z > w[4] - 6 && car.z < w[4] + w[5]) hitAt.push([w[7], w.slice(0, 4).map(Math.round), Math.round(w[4])]); } } }
    prevSp = car.speed;
    if (shot && !shotAt && i >= (r0 + r1) / 2) shotAt = { x: car.x, y: car.y, z: car.z, a: car.a };
  }
  const done = i >= n - 9, k = G.cars.indexOf(car); if (k >= 0) G.cars.splice(k, 1);
  return { hitAt, done, t: +t.toFixed(1), maxOff: Math.round(maxOff), maxDz: Math.round(maxDz), hits, worst, shotAt, len: Math.round(cum[n - 1]) };
  function clampL(v, a, b) { return Math.max(a, Math.min(b, v)); }
}"""

with sync_playwright() as p:
    b = launch(p, ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'])
    page = b.new_page(viewport={'width': 1280, 'height': 800})
    goto(page); page.wait_for_timeout(1500)
    page.click('#play'); page.wait_for_timeout(1000)
    ev = page.evaluate
    routes = ev(SETUP)
    print(len(routes), 'ramps')
    bad, results = [], []
    for r in routes:
        res = ev(DRIVE, [r['id'], r['prev'], r['next'], SHOTS])
        res.update(r); results.append(res)
        problem = (not res['done']) or res['hits'] or abs(res['maxDz']) > 6 or res['maxOff'] > 40
        if problem: bad.append(res)
        if SHOTS and res['shotAt'] and r['hw']:
            s = res['shotAt']
            import math
            eye = [s['x'] - math.cos(s['a']) * 130, s['z'] + 55, s['y'] - math.sin(s['a']) * 130]
            tgt = [s['x'] + math.cos(s['a']) * 60, s['z'] + 10, s['y'] + math.sin(s['a']) * 60]
            ev("([x, y]) => { __ph.player.x = x; __ph.player.y = y; }", [s['x'] + 300, s['y'] + 300])
            ev("([e, t]) => { __ph.cam3.fixed = { eye: e, tgt: t, fov: 62, fog: 2500 }; }", [eye, tgt])
            for _ in range(6): ev("() => __ph.tick(10)"); page.wait_for_timeout(60)
            page.screenshot(path=HW + 'drive_%d_%s.png' % (r['id'], r['name'].replace(' ', '')))
            ev("() => { __ph.cam3.fixed = null; }")
    json.dump(results, open(HW + 'drive.json', 'w'), indent=1)
    print('problems:', len(bad))
    for x in bad: print('  ', json.dumps({k: x[k] for k in ('id', 'name', 'done', 'hits', 'hitAt', 'maxDz', 'maxOff', 'worst', 't', 'len')}))
    print('JS error:', ev("() => String(window.__phErr || '')") or 'none')
    b.close()
