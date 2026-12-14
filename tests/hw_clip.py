"""Looks for clipping anywhere on the map: things that pass through each other or stand where a car drives.
Categories (each listed with map positions, worst first; all written to tests/out/hw/clip.json):
  walls      a wall piece (barrier, parapet, trench wall, fill, column, pier) standing inside a road's surface at
             the road's height, so a car there would hit it
  roads      two road surfaces that overlap on the map with less than a vehicle's clearance (26) between them, or
             at the same height with no junction joining them
  holes      a road at ground level over the open cut of a sunken road, with no deck of its own under it
  kerbs      the kerb along an open cut, or a tunnel portal, passing through another road's surface
  props      a lamp, signal mast, exit-sign gantry or tree standing up through a deck above it, or standing down in
             a sunken road
  buildings  a building over a sunken road (or a tunnel), or standing on a road's surface
Usage: python tests/hw_clip.py"""
import json
import os
from playwright.sync_api import sync_playwright
from common import URL, OUT, launch, goto

JS = r"""() => {
  const W = __ph.world, E = W.edges, N = W.nodes, R = Math.round, out = { walls: [], roads: [], holes: [], kerbs: [], props: [], buildings: [] };
  // every road piece in a grid
  const G = 200, grid = new Map(), key = (gx, gy) => gx * 100000 + gy;
  for (const e of E) { const r = e.w / 2 + (e.walk || 0) + 12; for (let i = 0; i + 1 < e.pts.length; i++) { const a = e.pts[i], b = e.pts[i + 1];
    for (let gx = Math.floor((Math.min(a[0], b[0]) - r) / G); gx <= Math.floor((Math.max(a[0], b[0]) + r) / G); gx++) for (let gy = Math.floor((Math.min(a[1], b[1]) - r) / G); gy <= Math.floor((Math.max(a[1], b[1]) + r) / G); gy++) { const k = key(gx, gy); let L = grid.get(k); if (!L) grid.set(k, L = []); L.push([e, i]); } } }
  const segD = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l)); return [Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t), t]; };
  const zAt = (e, i, t) => e.z ? e.z[i] + (e.z[i + 1] - e.z[i]) * t : 0;
  // each road surface near x, y (its nearest piece within its half width + pad): fn(e, distance, height)
  const near = (x, y, pad, fn) => { const best = new Map(); for (const [e, i] of grid.get(key(Math.floor(x / G), Math.floor(y / G))) || []) { const [d, t] = segD(x, y, e.pts[i], e.pts[i + 1]); if (d > e.w / 2 + pad) continue; const o = best.get(e); if (!o || d < o[0]) best.set(e, [d, zAt(e, i, t)]); } for (const [e, [d, h]] of best) fn(e, d, h); };
  // roads joined at a node, or through one road between them, never count against each other near that node
  const adj = new Map(); for (const e of E) for (const v of [e.a, e.b]) (adj.get(v) || adj.set(v, []).get(v)).push(e);
  const linked = (a, b) => { if (a === b || (a.road !== undefined && a.road === b.road)) return true; for (const v of [a.a, a.b]) { if (v === b.a || v === b.b) return true; for (const f of adj.get(v) || []) if (f.a === b.a || f.a === b.b || f.b === b.a || f.b === b.b) return true; } return false; };
  const nearNode = (e, f, x, y, r) => [e.a, e.b, f.a, f.b].some(v => Math.hypot(N[v].x - x, N[v].y - y) < r);
  const seen = new Set(), once = k => { if (seen.has(k)) return false; seen.add(k); return true; };
  // walls standing in a road
  for (const w of W.walls) {
    const L = Math.hypot(w[2] - w[0], w[3] - w[1]), n = Math.max(1, Math.ceil(L / 10));
    for (let k = 0; k <= n; k++) { const x = w[0] + (w[2] - w[0]) * k / n, y = w[1] + (w[3] - w[1]) * k / n; let hit = null;
      near(x, y, -3 + w[6], (e, d, h) => { if (!hit && h >= w[4] - 6 && h <= w[4] + w[5]) hit = [e, d, h]; });
      if (hit) { const [e, d, h] = hit; if (once('w' + w[7] + R(x / 60) + ',' + R(y / 60))) out.walls.push({ kind: w[7], x: R(x), y: R(y), z: R(w[4]), h: R(w[5]), road: e.kind + ':' + e.name, rz: R(h), d: R(d) }); break; } } }
  // road surfaces through each other, and roads over an open cut
  for (const e of E) for (let i = 0; i + 1 < e.pts.length; i++) {
    const a = e.pts[i], b = e.pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / 20));
    for (let k = 0; k <= n; k++) { const t = k / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, z = zAt(e, i, t);
      near(x, y, e.w / 2 - 4, (f, d, h) => {
        if (f.id <= e.id || linked(e, f)) return;
        const dz = Math.abs(h - z); if (dz >= 26) return;
        if (nearNode(e, f, x, y, 160)) return;
        const kk = 'r' + e.id + ':' + f.id; if (once(kk)) out.roads.push({ a: e.kind + ':' + e.name, b: f.kind + ':' + f.name, x: R(x), y: R(y), za: R(z), zb: R(h), dz: R(dz) }); });
      if (Math.abs(z) < 0.6) near(x, y, -4, (f, d, h) => {
        if (f === e || h > -0.6) return;
        // the open cut of a sunken piece (not roofed: tunnels have the ground over them)
        const roofed = f.kind === 'carriage' ? __ph.hwRoofAt(x, y) : __ph.underRoof(x, y);
        if (roofed) return;
        if (nearNode(e, f, x, y, 160) && linked(e, f)) return;
        if (once('h' + e.id + ':' + f.id)) out.holes.push({ road: e.kind + ':' + e.name, over: f.kind + ':' + f.name, x: R(x), y: R(y), cut: R(h) }); }); } }
  // kerbs along open cuts (drawn at the road's edge + 4 to + 10, up to 6 above the ground) and tunnel portals
  for (const e of E) { if (!e.z || !e.z.some(z => z < -0.5)) continue;
    for (const sd of [1, -1]) { const O = __ph.offsetPoly(e.pts, sd * (e.w / 2 + 7));
      for (let i = 0; i + 1 < O.length; i++) { if (e.z[i] >= -0.5 && e.z[i + 1] >= -0.5) continue; if (e.trWall && !e.trWall[sd][i]) continue;
        if (e.trTop && e.trTop[sd][i] !== null && e.trTop[sd][i] !== undefined) continue; // (it stops under a road crossing over, with no kerb)
        const mx = (O[i][0] + O[i + 1][0]) / 2, my = (O[i][1] + O[i + 1][1]) / 2, cx = (e.pts[i][0] + e.pts[i + 1][0]) / 2, cy = (e.pts[i][1] + e.pts[i + 1][1]) / 2;
        const roofed = e.kind === 'carriage' ? __ph.hwRoofAt(cx, cy) : e.kind !== 'ramp' && __ph.underRoof(cx, cy); if (roofed) continue;
        near(mx, my, -2, (f, d, h) => { if (f === e || h < -1 || h > 8) return; if (once('k' + e.id + ':' + f.id + ':' + R(mx / 100))) out.kerbs.push({ cut: e.kind + ':' + e.name, road: f.kind + ':' + f.name, x: R(mx), y: R(my), rz: R(h) }); }); } } }
  // props through decks: what stands on the ground (lamps 60 high, trees, signal masts 80) under a deck lower than
  // its top, or over a sunken road; exit-sign gantries (116 over their road) under a deck
  // (only something standing on the ground can stand down in a sunken road; a tunnel's roof is the ground)
  const prop = (what, x, y, z0, top, r, foot) => near(x, y, r, (f, d, h) => { if (h > z0 + 2 && h - 8 < top) { if (once('p' + what + R(x) + R(y))) out.props.push({ what, x: R(x), y: R(y), road: f.kind + ':' + f.name, deck: R(h) }); } else if (foot !== false && h < z0 - 3 && d < f.w / 2 && !(f.kind === 'carriage' ? __ph.hwRoofAt(x, y) : __ph.underRoof(x, y))) { if (once('p' + what + R(x) + R(y))) out.props.push({ what, x: R(x), y: R(y), road: f.kind + ':' + f.name, sunk: R(h) }); } });
  for (const l of W.lamps) prop('lamp', l.x, l.y, 0, 64, 2);
  for (const t of W.trees) prop(t.kind || 'tree', t.x, t.y, 0, t.h || 40, (t.r || 10) * 0.6);
  for (const n of N) for (const m of n.masts || []) { prop('mast', m.x, m.y, 0, 82, 3); for (let k = 1; k <= 4; k++) prop('mastarm', m.x + (m.ax - m.x) * k / 4, m.y + (m.ay - m.y) * k / 4, 70, 82, 2, false); }
  for (const g of W.signs) { const ax = -g.dy, ay = g.dx, z0 = g.z || 0; for (let k = -1; k <= 1.01; k += 0.25) prop('sign', g.x + ax * (g.len / 2 + 16) * k, g.y + ay * (g.len / 2 + 16) * k, z0, z0 + 116, 3, k > 0.9); }
  // buildings over a sunken road or on a road
  // (points over the building's own turned footprint, so a long narrow building is not judged by a circle round it)
  for (const b of W.buildings) { const ca = b.ca === undefined ? Math.cos(b.a || 0) : b.ca, sa = b.sa === undefined ? Math.sin(b.a || 0) : b.sa, n1 = Math.max(1, Math.ceil(b.hw / 12)), n2 = Math.max(1, Math.ceil(b.hd / 12));
    for (let i = 0; i <= n1; i++) for (let j = 0; j <= n2; j++) { const lx = -b.hw + 2 * b.hw * i / n1, ly = -b.hd + 2 * b.hd * j / n2, x = b.x + lx * ca - ly * sa, y = b.y + lx * sa + ly * ca;
      near(x, y, 0, (f, d, h) => { if ((h < -3 && d < f.w / 2) || (Math.abs(h) < 6 && d < f.w / 2 - (f.walk || 0) - 2)) { const pen = R(f.w / 2 - (h < -3 ? 0 : f.walk || 0) - d); // (a corner on the sidewalk is allowed: buildings stand at the back of it)
        if (once('b' + R(b.x) + R(b.y))) out.buildings.push({ x: R(b.x), y: R(b.y), road: f.kind + ':' + f.name, rz: R(h), kind: b.kind || b.lm || b.design || '', pen }); else { const o = out.buildings.find(q => q.x === R(b.x) && q.y === R(b.y)); if (o && pen > o.pen) o.pen = pen; } } }); } }
  return out;
}"""

with sync_playwright() as p:
    b = launch(p)
    page = b.new_page()
    goto(page); page.wait_for_timeout(1500)
    r = page.evaluate(JS)
    os.makedirs(OUT + 'hw', exist_ok=True)
    json.dump(r, open(OUT + 'hw' + os.sep + 'clip.json', 'w'), indent=1)
    for k, v in r.items():
        print('%-9s %d' % (k, len(v)))
    for k, v in r.items():
        if not v: continue
        print('\n==', k)
        for x in v[:15]: print('  ', json.dumps(x))
    print('JS error:', page.evaluate("() => String(window.__phErr || '')") or 'none')
    b.close()
