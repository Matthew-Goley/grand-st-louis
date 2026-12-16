"""Drives a car with the game's own physics the whole length of every interstate, each direction, in each of the
three lanes (over a river bridge narrowed to two, the outer lane merging into the next one), at highway speed, steering itself along the lane. Reports any run that hits something, rides up onto
or drops off a surface it should not (its height leaves the road's by more than 4), or does not get to the end.
Usage: python tests/hw_lanes.py"""
import json
import os
from playwright.sync_api import sync_playwright
from common import URL, OUT, launch, goto

HW = OUT + 'hw' + os.sep
os.makedirs(HW, exist_ok=True)

CHAINS = r"""() => {
  const W = __ph.world, E = W.edges, out = [];
  const outs = new Map(); for (const e of E) if (e.kind === 'carriage') (outs.get(e.a) || outs.set(e.a, []).get(e.a)).push(e);
  const hasIn = new Set(E.filter(e => e.kind === 'carriage').map(e => e.b));
  // a chain starts at a carriageway piece nothing of its own highway leads into going the same way (at an open
  // end the other direction's piece ends at the same point, heading back)
  const hd = (e, end) => { const P = e.pts, n = P.length, a = end ? P[n - 2] : P[0], b = end ? P[n - 1] : P[1]; return Math.atan2(b[1] - a[1], b[0] - a[0]); };
  const same = (a, b) => { let d = Math.abs(a - b); if (d > Math.PI) d = 2 * Math.PI - d; return d < 1; };
  for (const e of E) {
    if (e.kind !== 'carriage') continue;
    const prev = E.some(f => f.kind === 'carriage' && f.name === e.name && f.b === e.a && same(hd(f, true), hd(e, false)));
    if (prev) continue;
    const ids = [e.id]; let cur = e;
    for (let g = 0; g < 400; g++) { const nx = (outs.get(cur.b) || []).find(f => f.name === cur.name && same(hd(cur, true), hd(f, false))); if (!nx || ids.includes(nx.id)) break; ids.push(nx.id); cur = nx; }
    out.push({ name: e.name, ids });
  }
  return out; }"""

DRIVE = r"""([ids, lane]) => {
  const W = __ph.world, E = W.edges, P = __ph.player, G = __ph.game;
  if (P.car) __ph.toggleVehicle();
  __ph.clearPolice(); G.heat = 0; G.trafficTarget = 0;
  const pts = [], zs = [], q = [0, 0, 0, 0];
  for (const id of ids) { const e = E[id], c = e.cum;
    for (let s = 0; s <= e.len; s += 12) { __ph.edgeSample(e, s, q); let i = 0; while (i < c.length - 2 && c[i + 1] < s) i++; const t = (s - c[i]) / ((c[i + 1] - c[i]) || 1); let o = lane; if (e.tpS && e.lanes === 2) { const fl = e.fl ? e.fl[i] + (e.fl[i + 1] - e.fl[i]) * Math.max(0, Math.min(1, t)) : 0, nb = 1 - fl / 19; o = lane + e.tpS * 19 * nb; if (lane * e.tpS > 30) o -= 38 * e.tpS * nb; } pts.push([q[0] - q[3] * o, q[1] + q[2] * o]); zs.push(e.z ? e.z[i] + (e.z[i + 1] - e.z[i]) * Math.max(0, Math.min(1, t)) : 0); } }
  const n = pts.length, cum = [0]; for (let i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const rad = pts.map((p, i) => { if (i < 3 || i > n - 4) return 1e9; const a = Math.atan2(p[1] - pts[i - 3][1], p[0] - pts[i - 3][0]), b = Math.atan2(pts[i + 3][1] - p[1], pts[i + 3][0] - p[0]); let d = Math.abs(b - a); if (d > Math.PI) d = 2 * Math.PI - d; return 36 / Math.max(d, 1e-4); });
  // start 300 in (the open ends taper) and stop 300 short
  let i = Math.min(n - 1, 25); const a0 = Math.atan2(pts[i + 3][1] - pts[i][1], pts[i + 3][0] - pts[i][0]);
  const car = new __ph.Car('sedan', pts[i][0], pts[i][1], a0, '#33ccff'); car.touched = true; car.parked = true; car.z = zs[i];
  car.vx = Math.cos(a0) * 250; car.vy = Math.sin(a0) * 250; G.cars.push(car);
  let maxDz = 0, worst = null, hits = 0, hitAt = null, prevSp = car.speed, maxOff = 0, offAt = null;
  const end = n - 26;
  for (let f = 0; f < 30000 && i < end; f++) {
    for (let k = G.cars.length - 1; k >= 0; k--) if (G.cars[k] !== car) G.cars.splice(k, 1);
    for (let k = i + 1; k < Math.min(n, i + 40); k++) if (Math.hypot(pts[k][0] - car.x, pts[k][1] - car.y) < Math.hypot(pts[i][0] - car.x, pts[i][1] - car.y)) i = k;
    const sp = car.speed, la = Math.min(n - 1, i + Math.round(Math.max(40, Math.min(160, sp * 0.35)) / 12)), tg = pts[la];
    let want = 300; for (let k = i; k < Math.min(n, i + 60); k++) want = Math.min(want, Math.sqrt(0.5 * 260 * rad[k] + 2 * 250 * (cum[k] - cum[i])));
    const ha = Math.atan2(tg[1] - car.y, tg[0] - car.x); let err = ha - car.a; while (err > Math.PI) err -= 2 * Math.PI; while (err < -Math.PI) err += 2 * Math.PI;
    car.inSteer = Math.max(-1, Math.min(1, err * 2.2)); car.inThr = sp < want ? 1 : 0; car.inBrake = sp > want + 25 ? 0.6 : 0; car.inRev = 0; car.inHand = false; car.inBoost = false;
    P.x = car.x + 600; P.y = car.y + 600;
    __ph.tick(1);
    const dz = car.z - zs[i], off = Math.hypot(pts[i][0] - car.x, pts[i][1] - car.y);
    if (Math.abs(dz) > Math.abs(maxDz)) { maxDz = dz; worst = [Math.round(car.x), Math.round(car.y), Math.round(car.z), Math.round(zs[i])]; }
    if (off > maxOff) { maxOff = off; offAt = [Math.round(car.x), Math.round(car.y)]; }
    if (prevSp - car.speed > 45) { hits++; if (!hitAt) { hitAt = [Math.round(car.x), Math.round(car.y), Math.round(car.z), Math.round(prevSp), Math.round(car.speed)];
      const sd = (x, y, w) => { const dx = w[2] - w[0], dy = w[3] - w[1], l = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - w[0]) * dx + (y - w[1]) * dy) / l)); return Math.hypot(x - w[0] - dx * t, y - w[1] - dy * t); };
      for (const w of W.walls) if (sd(car.x, car.y, w) < car.len * 0.7 + 4 && car.z > w[4] - 6 && car.z < w[4] + w[5]) hitAt.push([w[7], w.slice(0, 4).map(Math.round), Math.round(w[4])]);
      for (const o of G.cars) if (o !== car && Math.hypot(o.x - car.x, o.y - car.y) < 80) hitAt.push(['car', o.type, Math.round(o.z), !!o.parked, o.ai ? o.ai.constructor.name : null]);
      for (const o of G.peds || []) if (Math.hypot(o.x - car.x, o.y - car.y) < 60) hitAt.push(['ped']);
      for (const b of W.buildings) if (Math.hypot(b.x - car.x, b.y - car.y) < 90) hitAt.push(['bld', Math.round(b.H)]);
      for (const t of W.trees) if (Math.hypot(t.x - car.x, t.y - car.y) < 45) hitAt.push(['tree']);
      hitAt.push(['vz', Math.round(car.vz || 0), 'heat', G.heat]); } }
    prevSp = car.speed;
  }
  const done = i >= end, k = G.cars.indexOf(car); if (k >= 0) G.cars.splice(k, 1);
  return { done, hits, hitAt, maxDz: Math.round(maxDz), worst, maxOff: Math.round(maxOff), offAt, len: Math.round(cum[n - 1]) };
}"""

with sync_playwright() as p:
    b = launch(p, ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'])
    page = b.new_page(viewport={'width': 640, 'height': 400})
    goto(page); page.wait_for_timeout(1500)
    page.click('#play'); page.wait_for_timeout(1000)
    ev = page.evaluate
    chains = ev(CHAINS)
    print(len(chains), 'carriageways')
    bad, results = [], []
    import sys
    only = sys.argv[1] if len(sys.argv) > 1 else ''
    for c in [c for c in chains if only in c['name']]:
        for lane in (-38, 0, 38):
            r = ev(DRIVE, [c['ids'], lane]); r.update(name=c['name'], lane=lane, first=c['ids'][0]); results.append(r)
            if (not r['done']) or r['hits'] or abs(r['maxDz']) > 4 or r['maxOff'] > 40: bad.append(r)
            print('  %-6s lane %+d  %6d long  done %s  hits %d  maxDz %d  maxOff %d' % (c['name'], lane, r['len'], r['done'], r['hits'], r['maxDz'], r['maxOff']), flush=True)
    json.dump(results, open(HW + 'lanes.json', 'w'), indent=1)
    print('problems:', len(bad))
    for x in bad: print('  ', json.dumps(x))
    print('JS error:', ev("() => String(window.__phErr || '')") or 'none')
    b.close()
