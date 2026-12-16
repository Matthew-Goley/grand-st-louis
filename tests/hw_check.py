"""Numbers behind the highway system: tight bends, kinks, steep or lumpy slopes, joins that do not line up,
and road surfaces that pass through each other. Usage: python tests/hw_check.py
Prints a summary and the worst cases with their map position, and writes tests/out/hw/check.json."""
import json
import os
from playwright.sync_api import sync_playwright
from common import URL, OUT, launch, goto

JS = r"""() => {
  const W = __ph.world, E = W.edges, N = W.nodes, out = { kinks: [], tight: [], steep: [], bumps: [], joins: [], clips: [], zjump: [] };
  const isH = e => e.kind === 'carriage' || e.kind === 'ramp';
  const zA = (e, i) => e.z ? e.z[i] : 0;
  // (a carriageway over a river bridge has two lanes, and a flare on its tapers: e.fl at point i)
  const half = (e, i) => e.kind === 'carriage' ? e.lanes * e.laneW / 2 + 10 + (e.fl && i !== undefined ? e.fl[i] : 0) : e.kind === 'ramp' ? 30 : e.oneway ? e.lanes * e.laneW / 2 + 4 : e.lanes * e.laneW + (e.median || 0) / 2 + 4;
  const ang = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
  const dA = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
  const R = v => Math.round(v);
  for (const e of E) {
    if (!isH(e)) continue;
    const P = e.pts;
    // bends: turn per unit length over a window of about 60 units, and single-point kinks
    const c = [0]; for (let i = 1; i < P.length; i++) c.push(c[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    for (let i = 1; i + 1 < P.length; i++) {
      const l1 = c[i] - c[i - 1], l2 = c[i + 1] - c[i];
      if (l1 < 0.5 || l2 < 0.5) continue;
      const t = Math.abs(dA(ang(P[i - 1], P[i]), ang(P[i], P[i + 1])));
      const rad = ((l1 + l2) / 2) / Math.max(t, 1e-6);
      if (t > 0.26) out.kinks.push({ e: e.id, kind: e.kind, name: e.name, x: R(P[i][0]), y: R(P[i][1]), deg: R(t * 57.3), seg: [R(l1), R(l2)] });
      const lim = e.kind === 'carriage' ? 700 : 130;
      if (rad < lim && t > 0.02) out.tight.push({ e: e.id, kind: e.kind, name: e.name, x: R(P[i][0]), y: R(P[i][1]), r: R(rad) });
    }
    // slopes: grade per segment, and change of grade
    if (e.z) {
      let pg = null;
      for (let i = 0; i + 1 < P.length; i++) {
        const l = c[i + 1] - c[i]; if (l < 1) continue;
        const g = (e.z[i + 1] - e.z[i]) / l;
        if (Math.abs(g) > 0.13) out.steep.push({ e: e.id, kind: e.kind, name: e.name, x: R(P[i][0]), y: R(P[i][1]), g: +g.toFixed(3) });
        if (pg !== null && Math.abs(g - pg) / Math.max(l, 20) > 0.0025) out.bumps.push({ e: e.id, kind: e.kind, name: e.name, x: R(P[i][0]), y: R(P[i][1]), dg: +(g - pg).toFixed(3), l: R(l) });
        pg = g;
      }
    }
  }
  // joins: at each node, every highway or ramp edge arriving should carry on into one leaving at nearly the same
  // heading and height (one-way pieces run from a to b)
  const ins = N.map(() => []), outs = N.map(() => []);
  for (const e of E) { ins[e.b].push(e); outs[e.a].push(e); }
  const endDir = (e, atEnd) => { const P = e.pts, n = P.length; let i = atEnd ? n - 1 : 0, j = i; const L = 40; let d = 0; while (d < L && (atEnd ? j > 0 : j < n - 1)) { const k = atEnd ? j - 1 : j + 1; d += Math.hypot(P[k][0] - P[j][0], P[k][1] - P[j][1]); j = k; } return atEnd ? ang(P[j], P[i]) : ang(P[i], P[j]); };
  N.forEach((nd, k) => {
    const I = ins[k].filter(isH), O = outs[k].filter(isH);
    const allIn = ins[k], allOut = outs[k];
    // height continuity at the node, over every edge touching it
    const zs = []; for (const e of allIn) zs.push(zA(e, e.pts.length - 1)); for (const e of allOut) zs.push(zA(e, 0));
    if (zs.length > 1 && Math.max(...zs) - Math.min(...zs) > 1.5) out.zjump.push({ node: k, x: R(nd.x), y: R(nd.y), zs: zs.map(R), kinds: [...allIn, ...allOut].map(e => e.kind) });
    if (!I.length && !O.length) return;
    const onewayAll = [...allIn, ...allOut].every(e => e.oneway);
    if (!onewayAll) return; // a ramp meeting a main road: a junction with lights, not a merge
    for (const a of I) {
      const ha = endDir(a, true); let best = 9;
      for (const b of O) best = Math.min(best, Math.abs(dA(ha, endDir(b, false))));
      if (O.length && best > 0.2) out.joins.push({ node: k, x: R(nd.x), y: R(nd.y), deg: R(best * 57.3), from: a.kind + ':' + a.name, to: O.map(b => b.kind + ':' + b.name), dir: 'in' });
    }
    for (const b of O) {
      const hb = endDir(b, false); let best = 9;
      for (const a of I) best = Math.min(best, Math.abs(dA(endDir(a, true), hb)));
      if (I.length && best > 0.2) out.joins.push({ node: k, x: R(nd.x), y: R(nd.y), deg: R(best * 57.3), to: b.kind + ':' + b.name, from: I.map(a => a.kind + ':' + a.name), dir: 'out' });
    }
  });
  // clips: road surfaces that overlap on the map with too little height between them (one runs through
  // the other's deck), away from where they join
  const S = [], G = new Map(), CS = 200;
  for (const e of E) {
    const P = e.pts; let raised = !!(e.z && e.z.some(v => Math.abs(v) > 0.5));
    if (!isH(e) && !raised && e.kind !== 'avenue' && e.kind !== 'street') continue;
    for (let i = 0; i + 1 < P.length; i++) {
      const l = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]), n = Math.max(1, Math.ceil(l / 25));
      for (let k = 0; k < n; k++) {
        const t = k / n, x = P[i][0] + (P[i + 1][0] - P[i][0]) * t, y = P[i][1] + (P[i + 1][1] - P[i][1]) * t, z = e.z ? e.z[i] + (e.z[i + 1] - e.z[i]) * t : 0;
        const s = { e, x, y, z, h: half(e, t < 0.5 ? i : i + 1) }; const key = Math.floor(x / CS) + ',' + Math.floor(y / CS);
        if (!G.has(key)) G.set(key, []); G.get(key).push(s); S.push(s);
      }
    }
  }
  // edges joined through the graph within two steps never count as clipping each other
  const near = (a, b) => { if (a === b) return true; const na = [a.a, a.b], nb = [b.a, b.b]; if (na.some(v => nb.includes(v))) return true;
    for (const v of na) for (const f of [...ins[v], ...outs[v]]) if (f !== a && (nb.includes(f.a) || nb.includes(f.b))) return true; return false; };
  const seen = new Set();
  for (const s of S) {
    if (!isH(s.e) && !(s.e.z && s.e.z.some(v => Math.abs(v) > 0.5))) continue;
    const gx = Math.floor(s.x / CS), gy = Math.floor(s.y / CS);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) for (const o of G.get((gx + dx) + ',' + (gy + dy)) || []) {
      if (o.e.id <= s.e.id && isH(o.e)) continue;
      const d = Math.hypot(o.x - s.x, o.y - s.y); if (d > s.h + o.h - 4) continue;
      const dz = Math.abs(o.z - s.z); if (dz >= 26) continue;
      const pair = Math.min(s.e.id, o.e.id) + ':' + Math.max(s.e.id, o.e.id); if (seen.has(pair)) continue;
      // pieces joined at a node may overlap near it (that is how they join); away from it they must not
      if (near(s.e, o.e)) { const shared = [s.e.a, s.e.b, ...[s.e.a, s.e.b].flatMap(v => [...ins[v], ...outs[v]].flatMap(f => [f.a, f.b]))].filter(v => [o.e.a, o.e.b].includes(v) || [...ins[v], ...outs[v]].some(f => f.a === o.e.a || f.b === o.e.b || f.a === o.e.b || f.b === o.e.a)); if (dz < 3 || shared.some(v => Math.hypot(N[v].x - s.x, N[v].y - s.y) < 260)) continue; }
      // two pieces of one road (a carriageway split by ramps) side by side is fine
      if (s.e.road !== undefined && s.e.road === o.e.road) continue;
      seen.add(pair);
      out.clips.push({ a: s.e.kind + ':' + s.e.name, b: o.e.kind + ':' + o.e.name, x: R(s.x), y: R(s.y), dz: R(dz), za: R(s.z), zb: R(o.z), d: R(d) });
    }
  }
  // no building stands in a raised road's way (the tiles under a deck are not road, so nothing else stops one)
  out.buildings = [];
  for (const b of W.buildings) for (const e of E) { if (!e.z) continue; let hit = false;
    for (let i = 0; i + 1 < e.pts.length && !hit; i++) { if (e.z[i] < 3 && e.z[i + 1] < 3) continue; const a = e.pts[i], c = e.pts[i + 1]; if (Math.abs(a[0] - b.x) > 700 || Math.abs(a[1] - b.y) > 700) continue;
      for (const [lx, ly] of [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1], [0, 1], [0, -1], [1, 0], [-1, 0]]) { const x = b.x + lx * b.hw * b.ca - ly * b.hd * b.sa, y = b.y + lx * b.hw * b.sa + ly * b.hd * b.ca; const dx = c[0] - a[0], dy = c[1] - a[1], l = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l)); if (Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t) < e.w / 2 && b.H > e.z[i] - 4) { hit = true; break; } } }
    if (hit) out.buildings.push({ x: R(b.x), y: R(b.y), road: e.kind + ':' + e.name }); }
  // no column, beam or pier stands on or in the way of a road: a column against every road surface below its top
  // (sidewalks included), a beam against every road that passes under it within a vehicle's height
  out.pillars = [];
  const segD = (x, y, a, c) => { const dx = c[0] - a[0], dy = c[1] - a[1], l = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l)); return [Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t), t]; };
  const hitRoad = (x, y, r, test, own) => { for (const e of E) if (e.road !== own) for (let i = 0; i + 1 < e.pts.length; i++) { const a = e.pts[i], c = e.pts[i + 1]; if (Math.abs(a[0] - x) > 400 || Math.abs(a[1] - y) > 400) continue; const [d, t] = segD(x, y, a, c); if (d >= e.w / 2 + (e.walk || 0) + r) continue; const h = e.z ? e.z[i] + (e.z[i + 1] - e.z[i]) * t : 0; if (test(h)) return e; } return null; };
  for (const c of W.cols || []) { const e = hitRoad(c.x, c.y, c.r, h => h < c.z1 + 2, c.road); if (e) out.pillars.push({ what: 'column', x: R(c.x), y: R(c.y), road: e.kind + ':' + e.name }); }
  for (const p of W.piers || []) { const [ax, ay, bx, by, r, yb, yt] = p.beam; for (let k = 0; k <= 8; k++) { const x = ax + (bx - ax) * k / 8, y = ay + (by - ay) * k / 8, e = hitRoad(x, y, r, h => h > yb - 26 && h < yt + 2, p.road); if (e) { out.pillars.push({ what: 'beam', x: R(x), y: R(y), road: e.kind + ':' + e.name }); break; } } }
  // every highway-to-highway turn exists: where two cross, 4 ramps each way; where one ends on another, 2 each way
  const mv = {}; for (const e of E) if (e.kind === 'ramp' && / to /.test(e.name)) (mv[e.name] = mv[e.name] || new Set()).add(e.a + ':' + e.b);
  out.movements = Object.entries(mv).map(([k, v]) => k + ' x' + v.size);
  return out;
}"""

with sync_playwright() as p:
    b = launch(p)
    page = b.new_page()
    goto(page); page.wait_for_timeout(1500)
    r = page.evaluate(JS)
    os.makedirs(OUT + 'hw', exist_ok=True)
    json.dump(r, open(OUT + 'hw' + os.sep + 'check.json', 'w'), indent=1)
    for k, v in r.items():
        print('%-9s %d' % (k, len(v)))
    print('movements:', ', '.join(r['movements']))
    for k, v in r.items():
        if not v: continue
        print('\n==', k)
        for x in v[:12]: print('  ', json.dumps(x))
    b.close()
