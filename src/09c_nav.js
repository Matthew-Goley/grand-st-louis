// ---------- navigation: click a spot on the city map, follow the blue arrows there ----------
// Everything about routes is in the one object NAV:
//  - NAV.set(x, y) sets a destination (a click on the city map calls it, through NAV.mapClick), NAV.end()
//    clears it (the End route button, the N key, or clicking the pin again)
//  - the route is found on the road graph (world.nodes, world.edges) with A* (a best-first search that also
//    guesses the distance still to go, so it looks toward the goal first). In a car it takes roads and highways,
//    one-way carriageways and ramps only the right way, and prefers fast roads; on foot it keeps off the
//    highways, walks either way down any street, and close by just goes straight there. The search is spread
//    over frames (NAV.BUDGET nodes a frame), so a long route never makes a frame stutter
//  - NAV.frame runs every frame: it carries the search on, follows how far along the route you are, finds a new
//    route when you leave it (or get in or out of a car) and notices when you arrive
//  - NAV.sprites lays glowing blue chevrons on the road ahead (08d_render.js calls it with the sprite lists),
//    NAV.drawMap and NAV.drawRadar draw the route as a blue line on the city map and the minimap, and NAV.drawHUD
//    the next turn and its distance under the HUD buttons
// A route is a list of points along the lanes (NAV.pts: x, y and the road's height there), their running
// lengths (NAV.cum) and the turns along it (NAV.turns).
const NAV = {
  BUDGET: 6000,      // nodes the search may look at in one frame
  ARRIVE: 60,        // this close to the destination and you have arrived
  AHEAD: 600,        // how far ahead the arrows reach
  STEP: 70,          // the gap between arrows
  on: false, dest: null, goal: null, pts: null, cum: null, turns: [], mode: '', arrived: false,
  search: null, prog: 0, offT: 0, lastRoute: 0, fail: false,
  BLUE: [0.24, 0.62, 1.0],
};
// ---- the road graph's links, built once: for each node, [edge id, the node at its other end, forward?] ----
NAV.links = () => {
  if (NAV._links && NAV._linksFor === world) return NAV._links;
  const L = world.nodes.map(() => []);
  for (const e of world.edges) { if (e.a === e.b) continue; L[e.a].push(e.id, e.b, 1); L[e.b].push(e.id, e.a, 0); }
  NAV._linksFor = world;
  return (NAV._links = L);
};
// can this mode use this edge, and in this direction?
NAV.usable = (e, fwd, mode) => mode === 'car' ? (!e.oneway || fwd) : e.kind !== 'carriage' && e.kind !== 'ramp';
// the height of an edge at s along it
NAV.zAt = (e, s) => { if (!e.z) return 0; const c = e.cum; let i = 0; while (i < c.length - 2 && c[i + 1] < s) i++; return lerp(e.z[i], e.z[i + 1], clamp((s - c[i]) / ((c[i + 1] - c[i]) || 1), 0, 1)); };
// the nearest point of an edge this mode may use, to (x, y) (at height z when given: a deck over a street
// counts only for something up on it), searching outward until one is found. A list of the best few, nearest
// first, so a destination on a road cut off from the rest can fall back to the next one
NAV.nearest = (x, y, z, mode, n) => {
  const W = world, out = [], seen = new Set();
  for (let ring = 1; ring <= 40 && out.length < (n || 1); ring++) {
    const gx = Math.floor(x / W.EG), gy = Math.floor(y / W.EG);
    for (let cy = gy - ring; cy <= gy + ring; cy++) for (let cx = gx - ring; cx <= gx + ring; cx++) {
      if (cx < 0 || cy < 0 || cx >= W.EGN || cy >= W.EGN) continue;
      if (Math.max(Math.abs(cx - gx), Math.abs(cy - gy)) < ring - 1) continue; // (the inner cells were looked at already)
      for (const id of W.eGrid[cy * W.EGN + cx]) {
        if (seen.has(id)) continue; seen.add(id);
        const e = W.edges[id];
        if (mode === 'car' ? false : !NAV.usable(e, true, mode)) continue;
        const P = e.pts; let bd = 1e18, bs = 0;
        for (let i = 0; i + 1 < P.length; i++) { const [d, t] = segDist(x, y, P[i][0], P[i][1], P[i + 1][0], P[i + 1][1]); if (d < bd) { bd = d; bs = e.cum[i] + (e.cum[i + 1] - e.cum[i]) * t; } }
        const dz = z == null ? 0 : Math.abs(NAV.zAt(e, bs) - z);
        out.push({ e, s: bs, d: bd + (dz > 12 ? dz * 6 : 0) });
      }
    }
    if (out.length) { out.sort((a, b) => a.d - b.d); if (out[0].d < (ring + 0.5) * W.EG) break; }
  }
  out.sort((a, b) => a.d - b.d);
  return out.slice(0, n || 1);
};
// who is travelling: 'car', 'foot' or 'air'
NAV.who = () => player.plane ? 'air' : player.car ? 'car' : 'foot';

// ---- setting and clearing ----
NAV.set = (x, y) => {
  NAV.on = true; NAV.dest = { x, y }; NAV.arrived = false; NAV.fail = false; NAV.pts = null; NAV.turns = [];
  NAV.route();
  sfxPickup();
};
NAV.end = () => {
  if (!NAV.on) return;
  NAV.on = false; NAV.dest = null; NAV.goal = null; NAV.pts = null; NAV.cum = null; NAV.turns = []; NAV.search = null; NAV.arrived = false;
  toast('Route ended', 2);
};
// a click on the city map (HUD units): on the pin it clears the route, anywhere else on the map it sets one
NAV.mapClick = (sx, sy) => {
  const R = mapRect();
  if (sx < R.x || sx > R.x + R.w || sy < R.y || sy > R.y + R.h) return false;
  const s = mapScale(R), wx = MAPV.cx + (sx - R.x - R.w / 2) / s, wy = MAPV.cy + (sy - R.y - R.h / 2) / s;
  // (in the gunship a click picks the place to circle instead, and the map closes: 06e_gunship.js)
  if (gsIn()) { gsSetTarget(wx, wy); game.state = 'play'; return true; }
  if (NAV.on && NAV.dest) {
    const px = R.x + R.w / 2 + (NAV.dest.x - MAPV.cx) * s, py = R.y + R.h / 2 + (NAV.dest.y - MAPV.cy) * s;
    if (Math.hypot(sx - px, sy - (py - 12)) < 16) { NAV.end(); return true; }
  }
  NAV.set(clamp(wx, 0, WORLD), clamp(wy, 0, WORLD));
  return true;
};

// ---- the search ----
// start a new search from where you are to the destination (it runs over the next frames in NAV.step)
NAV.route = () => {
  const mode = NAV.who(), D = NAV.dest;
  NAV.mode = mode; NAV.lastRoute = game.time; NAV.offT = 0;
  const px = PP.x, py = PP.y, pz = player.car ? player.car.z : player.plane ? null : player.z || 0;
  // flying, or on foot close by: a straight line
  if (mode === 'air' || (mode === 'foot' && Math.hypot(D.x - px, D.y - py) < 500)) {
    NAV.search = null; NAV.goal = { x: D.x, y: D.y };
    NAV.setPath([[px, py, pz || 0], [D.x, D.y, 0]], []);
    return;
  }
  const st = NAV.nearest(px, py, pz, mode, 1)[0], goals = NAV.nearest(D.x, D.y, null, mode, 3);
  if (!st || !goals.length) { NAV.fail = true; return; }
  NAV.search = { mode, st, goals, gi: 0 };
  NAV.begin();
};
// set up A* for the current goal candidate
NAV.begin = () => {
  const S = NAV.search, W = world, n = W.nodes.length, mode = S.mode, g = S.goals[S.gi];
  if (!S.g || S.g.length !== n) { S.g = new Float64Array(n); S.pe = new Int32Array(n); S.pn = new Int32Array(n); S.done = new Uint8Array(n); }
  S.g.fill(Infinity); S.pe.fill(-1); S.pn.fill(-1); S.done.fill(0);
  S.heap = []; S.goal = g; S.best = Infinity; S.bestEnd = -1;
  S.speedMax = mode === 'car' ? 330 : 1;
  S.cost = e => mode === 'car' ? e.len / e.speed * (e.kind === 'local' || e.kind === 'rural' ? 1.18 : 1) + 0.35 : e.len;
  const gx = W.nodes, gp = edgeSample(g.e, g.s, [0, 0, 0, 0, 0]); S.gx = gp[0]; S.gy = gp[1];
  S.h = k => Math.hypot(gx[k].x - S.gx, gx[k].y - S.gy) / S.speedMax;
  // the start: you are part way along an edge, so both its ends (or, one way, only the end ahead) are first
  const e = S.st.e, s = S.st.s, per = mode === 'car' ? 1 / e.speed : 1;
  const push = (k, c, how) => { if (c < S.g[k]) { S.g[k] = c; S.pe[k] = how; S.pn[k] = -2; NAV.hpush(S.heap, c + S.h(k), k); } };
  if (NAV.usable(e, true, mode)) push(e.b, (e.len - s) * per, -10);
  if (NAV.usable(e, false, mode)) push(e.a, s * per, -11);
  // the same edge as the goal: straight along it, when the direction allows
  if (g.e === e) { const fwd = g.s >= s; if (NAV.usable(e, fwd, mode)) { S.best = Math.abs(g.s - s) * per; S.bestEnd = -3; } }
};
// a binary heap of [priority, node], smallest first
NAV.hpush = (H, f, k) => { H.push(f, k); let i = H.length / 2 - 1; while (i > 0) { const p = (i - 1) >> 1; if (H[p * 2] <= H[i * 2]) break; const a = H[p * 2], b = H[p * 2 + 1]; H[p * 2] = H[i * 2]; H[p * 2 + 1] = H[i * 2 + 1]; H[i * 2] = a; H[i * 2 + 1] = b; i = p; } };
NAV.hpop = H => {
  const k = H[1], n = H.length / 2 - 1;
  H[0] = H[n * 2]; H[1] = H[n * 2 + 1]; H.length = n * 2;
  let i = 0;
  for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < n && H[l * 2] < H[m * 2]) m = l; if (r < n && H[r * 2] < H[m * 2]) m = r; if (m === i) break; const a = H[m * 2], b = H[m * 2 + 1]; H[m * 2] = H[i * 2]; H[m * 2 + 1] = H[i * 2 + 1]; H[i * 2] = a; H[i * 2 + 1] = b; i = m; }
  return k;
};
// carry the search on for up to NAV.BUDGET nodes; true when it has finished (found a route or given up)
NAV.step = () => {
  const S = NAV.search, W = world, links = NAV.links(), mode = S.mode, g = S.goal;
  const per = e => mode === 'car' ? 1 / e.speed : 1;
  for (let it = 0; it < NAV.BUDGET; it++) {
    if (!S.heap.length || S.heap[0] >= S.best) { NAV.finish(); return true; }
    const k = NAV.hpop(S.heap);
    if (S.done[k]) continue;
    S.done[k] = 1;
    // reaching the goal's edge from this node
    // (bestFrom: whether the last stretch starts from the goal edge's a end, 0, or its b end)
    if (g.e.a === k && NAV.usable(g.e, true, mode)) { const c = S.g[k] + g.s * per(g.e); if (c < S.best) { S.best = c; S.bestEnd = k; S.bestFrom = 0; } }
    if (g.e.b === k && NAV.usable(g.e, false, mode)) { const c = S.g[k] + (g.e.len - g.s) * per(g.e); if (c < S.best) { S.best = c; S.bestEnd = k; S.bestFrom = g.e.len; } }
    const L = links[k];
    for (let j = 0; j < L.length; j += 3) {
      const e = W.edges[L[j]], to = L[j + 1], fwd = L[j + 2] === 1;
      if (S.done[to] || !NAV.usable(e, fwd, mode)) continue;
      const c = S.g[k] + S.cost(e);
      if (c < S.g[to]) { S.g[to] = c; S.pe[to] = L[j]; S.pn[to] = k; NAV.hpush(S.heap, c + S.h(to), to); }
    }
  }
  return false;
};
// the search is over: turn the chain of edges into the route's points, or try the next nearest goal road
NAV.finish = () => {
  const S = NAV.search, W = world, g = S.goal;
  if (S.bestEnd === -1) {
    if (++S.gi < S.goals.length) { NAV.begin(); return; }
    NAV.search = null; NAV.fail = true; toast('No route by road from here', 3); return;
  }
  // the pieces in travel order: [edge, from s, to s]
  const pieces = [];
  if (S.bestEnd === -3) pieces.push([g.e, S.st.s, g.s]);
  else {
    const end = S.bestEnd;
    pieces.push([g.e, S.bestFrom, g.s]);
    let k = end;
    while (S.pn[k] !== -2 && S.pn[k] !== -1) { const e = W.edges[S.pe[k]], from = S.pn[k]; pieces.push([e, e.a === from ? 0 : e.len, e.a === from ? e.len : 0]); k = from; }
    pieces.push([S.st.e, S.st.s, S.pe[k] === -10 ? S.st.e.len : 0]);
    pieces.reverse();
  }
  // their points, in the lane you drive in (on foot along the middle), with the road's height and name
  const pts = [], names = [], tmp = [0, 0, 0, 0, 0], car = S.mode === 'car';
  for (const [e, s0, s1] of pieces) {
    const dir = s1 >= s0 ? 1 : -1, off = car && !e.oneway ? e.median / 2 + e.laneW * 0.5 : 0, P = e.pts, c = e.cum;
    const at = s => { edgeSample(e, s, tmp); const dx = tmp[2] * dir, dy = tmp[3] * dir; return [tmp[0] - dy * off, tmp[1] + dx * off, tmp[4]]; };
    const add = q => { const l = pts[pts.length - 1]; if (!l || Math.hypot(q[0] - l[0], q[1] - l[1]) > 2) { pts.push(q); names.push(e.name || ''); } };
    add(at(s0));
    if (dir > 0) { for (let i = 0; i < P.length; i++) if (c[i] > s0 + 1 && c[i] < s1 - 1) add(at(c[i])); }
    else { for (let i = P.length - 1; i >= 0; i--) if (c[i] < s0 - 1 && c[i] > s1 + 1) add(at(c[i])); }
    add(at(s1));
  }
  NAV.search = null;
  if (pts.length < 2) { const p = pts[0] || [PP.x, PP.y, 0]; pts.push([p[0] + 1, p[1], p[2]]); names.push(''); }
  NAV.goal = { x: pts[pts.length - 1][0], y: pts[pts.length - 1][1] };
  NAV.setPath(pts, names);
};
// keep a route's points: their running lengths and the turns along it (where the way bends by more than about
// 35 degrees over a short stretch, or changes road onto a ramp)
NAV.setPath = (pts, names) => {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  NAV.pts = pts; NAV.cum = cum; NAV.names = names; NAV.prog = 0;
  // (the way in, over the 60 before a point, against the way out, over the 60 after it)
  const turns = [], L = cum[cum.length - 1], way = (s0, s1) => { const a = NAV.at(clamp(s0, 0, L)), b = NAV.at(clamp(s1, 0, L)); return Math.atan2(b[1] - a[1], b[0] - a[0]); };
  for (let i = 1; i + 1 < pts.length; i++) {
    const s = cum[i]; if (s < 40 || s > L - 30) continue;
    const t = angNorm(way(s, s + 60) - way(s - 60, s)), big = Math.abs(t) > 0.6;
    const nameTurn = names[i] !== names[i - 1] && names[i] && Math.abs(t) > 0.35;
    if ((big || nameTurn) && (!turns.length || s - turns[turns.length - 1].s > 90)) turns.push({ s, t, name: names[i + 1] || names[i] });
  }
  NAV.turns = turns;
};
// a point at s along the route: [x, y, height, direction]
NAV.at = s => {
  const P = NAV.pts, c = NAV.cum; let lo = 0, hi = c.length - 1;
  if (s <= 0) return [P[0][0], P[0][1], P[0][2], Math.atan2(P[1][1] - P[0][1], P[1][0] - P[0][0])];
  if (s >= c[hi]) { const a = P[hi - 1], b = P[hi]; return [b[0], b[1], b[2], Math.atan2(b[1] - a[1], b[0] - a[0])]; }
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (c[m] <= s) lo = m; else hi = m; }
  const a = P[lo], b = P[hi], t = (s - c[lo]) / ((c[hi] - c[lo]) || 1);
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t), Math.atan2(b[1] - a[1], b[0] - a[0])];
};

// ---- every frame ----
NAV.frame = dt => {
  if (!NAV.on) return;
  if (NAV.search) { NAV.step(); if (NAV.search) return; }
  if (game.state !== 'play' || !NAV.pts || NAV.arrived) return;
  const P = NAV.pts, c = NAV.cum, x = PP.x, y = PP.y;
  // how far along: the nearest point of the route a little behind to well ahead of where you were
  let bd = 1e18, bs = NAV.prog;
  for (let i = 0; i + 1 < P.length; i++) {
    if (c[i + 1] < NAV.prog - 150) continue;
    if (c[i] > NAV.prog + 900) break;
    const [d, t] = segDist(x, y, P[i][0], P[i][1], P[i + 1][0], P[i + 1][1]);
    if (d < bd) { bd = d; bs = c[i] + (c[i + 1] - c[i]) * t; }
  }
  NAV.prog = bs; NAV.off = bd;
  // there?
  const G = NAV.goal || NAV.dest;
  if (Math.hypot(x - G.x, y - G.y) < NAV.ARRIVE || (NAV.mode !== 'air' && c[c.length - 1] - bs < 30 && bd < NAV.ARRIVE)) {
    NAV.arrived = true; NAV.search = null;
    toast('You have arrived', 3); sfxPickup();
    return;
  }
  // off the route for more than a moment, or in or out of a car: a new route from here
  const dtF = dt || 1 / 60, lim = NAV.mode === 'car' ? 90 : NAV.mode === 'foot' ? 70 : 1e9;
  NAV.offT = bd > lim ? NAV.offT + dtF : 0;
  if ((NAV.offT > 0.5 || NAV.who() !== NAV.mode) && game.time - NAV.lastRoute > 1) NAV.route();
  // flying: the line goes from where you are now
  if (NAV.mode === 'air' && game.time - NAV.lastRoute > 0.5) NAV.route();
};
// the distance still to go, in map units
NAV.left = () => NAV.cum ? Math.max(0, NAV.cum[NAV.cum.length - 1] - NAV.prog) + (NAV.off || 0) : 0;

// ---- drawing: arrows on the road ----
// G the ground-hugging sprite list, D the glowing one (added light), B the light columns (08d_render.js)
NAV.sprites = (G, D, B) => {
  if (!NAV.on || !NAV.pts || NAV.search) return;
  const t = game.time, k = 0.6 + 0.4 * LT.night, [r, g, b] = NAV.BLUE, G0 = NAV.goal || NAV.dest;
  // the destination: a blue disc, a pulsing ring and a column of light, seen from far off
  {
    const z = groundAt(G0.x, G0.y, (NAV.pts[NAV.pts.length - 1][2] || 0) + 4), p = (t * 1.2) % 1;
    G.add(1, G0.x, z + 0.5, G0.y, 0, 0, 0, 0, 34, 34, r, g, b, 0.35, UV.disc);
    G.add(1, G0.x, z + 0.55, G0.y, 0, 0, 0, 0, 14 + p * 34, 14 + p * 34, r, g, b, 1 - p, UV.ring);
    if (B) B.push([G0.x, G0.y, 28, 140, [r, g, b], NAV.arrived ? 0.25 : 0.45]);
  }
  const sz = NAV.mode === 'car' ? 1 : 0.6;
  for (const { x, y, z, a, fade } of NAV.arrows()) {
    if (!onScreen(x, y, 40)) continue;
    G.add(1, x, z + 0.7, y, 0, 0, 0, a, 17 * sz, 16 * sz, r * 0.55, g * 0.78, b, 0.95 * fade, UV.chev);
    D.add(1, x, z + 0.9, y, 0, 0, 0, a, 24 * sz, 22 * sz, r * k, g * k, b * k, 0.55 * fade, UV.chevGlow);
  }
};
// where the arrows go: on fixed marks along the route (so they stay put on the road as you drive over them),
// from just ahead of you to NAV.AHEAD further, each on the road's surface there (groundAt, from the route's own
// height, so on a deck it is the deck and down in a cut the cut), fading in ahead and out at the end
NAV.arrows = () => {
  const out = [];
  if (!NAV.on || !NAV.pts || NAV.search || NAV.arrived || NAV.mode === 'air') return out;
  const L = NAV.cum[NAV.cum.length - 1], s0 = NAV.prog;
  for (let s = Math.ceil((s0 + 45) / NAV.STEP) * NAV.STEP; s < Math.min(L - 20, s0 + NAV.AHEAD); s += NAV.STEP) {
    const [x, y, zr, a] = NAV.at(s);
    out.push({ x, y, z: groundAt(x, y, zr + 6), a, s, fade: clamp((s0 + NAV.AHEAD - s) / 160, 0, 1) * clamp((s - s0 - 30) / 40, 0, 1) });
  }
  return out;
};
// ---- drawing: the route on the city map (P turns a map point into the screen, s is pixels per map unit) ----
NAV.drawMap = (ctx, P, s) => {
  if (!NAV.on) return;
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (NAV.pts && !NAV.arrived) {
    const from = NAV.search ? 0 : Math.max(0, NAV.prog);
    const line = () => { ctx.beginPath(); const [x0, y0] = NAV.at(from); let q = P(x0, y0); ctx.moveTo(q[0], q[1]); for (let i = 0; i < NAV.pts.length; i++) { if (NAV.cum[i] <= from) continue; q = P(NAV.pts[i][0], NAV.pts[i][1]); ctx.lineTo(q[0], q[1]); } ctx.stroke(); };
    ctx.strokeStyle = 'rgba(8,24,52,0.85)'; ctx.lineWidth = Math.max(5, 60 * s); line();
    ctx.strokeStyle = '#3d9bff'; ctx.lineWidth = Math.max(3, 40 * s); line();
  }
  const D = NAV.dest, [px, py] = P(D.x, D.y);
  // (from the end of the road route to the pin when it was set off the roads: dashed)
  if (NAV.pts && NAV.goal && Math.hypot(NAV.goal.x - D.x, NAV.goal.y - D.y) > 30) {
    const [gx, gy] = P(NAV.goal.x, NAV.goal.y); ctx.strokeStyle = '#3d9bff'; ctx.lineWidth = 2.5; ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(px, py); ctx.stroke(); ctx.setLineDash([]);
  }
  // the pin: a blue drop with a white dot, its point on the spot
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(px, py, 6, 2.5, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#3d9bff'; ctx.strokeStyle = '#0a1830'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(px, py); ctx.bezierCurveTo(px - 5, py - 9, px - 11, py - 13, px - 11, py - 20); ctx.arc(px, py - 20, 11, Math.PI, 0); ctx.bezierCurveTo(px + 11, py - 13, px + 5, py - 9, px, py); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffffff'; circle(px, py - 20, 4.2);
  ctx.restore();
};
// ---- drawing: the route on the minimap, in its turned frame (k map units to radar pixels) ----
NAV.drawRadar = (ctx, k, R) => {
  if (!NAV.on || !NAV.pts || NAV.arrived || NAV.search) return;
  const reach = (R + 20) / k, from = NAV.prog;
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const line = () => {
    ctx.beginPath(); let pen = false;
    const [x0, y0] = NAV.at(from); ctx.moveTo((x0 - PP.x) * k, (y0 - PP.y) * k); pen = true;
    for (let i = 0; i < NAV.pts.length; i++) {
      if (NAV.cum[i] <= from) continue;
      const q = NAV.pts[i], far = Math.abs(q[0] - PP.x) > reach * 2 || Math.abs(q[1] - PP.y) > reach * 2;
      if (far) { if (pen) { ctx.lineTo((q[0] - PP.x) * k, (q[1] - PP.y) * k); pen = false; } continue; }
      if (pen) ctx.lineTo((q[0] - PP.x) * k, (q[1] - PP.y) * k); else { ctx.moveTo((q[0] - PP.x) * k, (q[1] - PP.y) * k); pen = true; }
    }
    ctx.stroke();
  };
  ctx.strokeStyle = 'rgba(8,24,52,0.8)'; ctx.lineWidth = 5.5; line();
  ctx.strokeStyle = '#3d9bff'; ctx.lineWidth = 3.2; line();
  ctx.restore();
  // the destination: a blue dot, kept on the rim when it is off the minimap
  let dx = (NAV.dest.x - PP.x) * k, dy = (NAV.dest.y - PP.y) * k; const d = Math.hypot(dx, dy);
  if (d > R - 7) { dx *= (R - 7) / d; dy *= (R - 7) / d; }
  ctx.fillStyle = '#3d9bff'; circle(dx, dy, 5); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6; ctx.stroke();
};
// ---- drawing: the next turn on the HUD, under the HUD buttons (box from hudLayout: L.navCue) ----
NAV.drawHUD = L => {
  if (!NAV.on || game.state === 'map') return;
  const B = L.navCue, x = B.x, y = B.y, w = B.w, h = B.h;
  uiPanel(x, y, w, h);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  let head, sub, turn = 0, dist = 0;
  if (NAV.arrived) { head = 'Arrived'; sub = 'Press N to end the route'; turn = null; }
  else if (NAV.search || !NAV.pts) { head = 'Finding route'; sub = 'Working it out'; turn = null; }
  else {
    const nx = NAV.turns.find(q => q.s > NAV.prog + 5);
    if (nx && NAV.mode !== 'air') { turn = nx.t; dist = nx.s - NAV.prog; const nm = nx.name && nx.name !== 'STREET' ? nx.name : ''; sub = (Math.abs(nx.t) > 2.4 ? 'U-turn' : nx.t > 0 ? 'Turn right' : 'Turn left') + (nm ? ' onto ' + nm : ''); }
    else { turn = 0; dist = NAV.left(); sub = NAV.mode === 'air' ? 'Fly to the blue pin' : 'Destination ahead'; }
    head = Math.round(dist / 10) + ' m';
  }
  // the arrow: straight, bending left or right as the turn does
  const ax = x + 30, ay = y + h / 2;
  ctx.save(); ctx.translate(ax, ay);
  ctx.strokeStyle = '#3d9bff'; ctx.fillStyle = '#3d9bff'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (turn === null) { ctx.beginPath(); ctx.arc(0, 0, 9, 0, TAU); ctx.stroke(); ctx.fillStyle = '#ffffff'; circle(0, 0, 3); }
  else {
    // (a stem up from below, then the way the road goes: straight on, bending left or right by the turn's
    // angle, or round and back for a U-turn; the arrowhead at its tip)
    const head = (hx, hy, dir) => { ctx.save(); ctx.translate(hx, hy); ctx.rotate(dir); ctx.beginPath(); ctx.moveTo(7, 0); ctx.lineTo(-5, -7); ctx.lineTo(-5, 7); ctx.closePath(); ctx.fill(); ctx.restore(); };
    ctx.beginPath();
    if (Math.abs(turn) > 2.4) { const sd = turn > 0 ? 1 : -1; ctx.moveTo(-5 * sd, 15); ctx.lineTo(-5 * sd, -2); ctx.arc(0, -2, 5, Math.PI, 0, sd < 0); ctx.lineTo(5 * sd, 6); ctx.stroke(); head(5 * sd, 8, Math.PI / 2); }
    else if (Math.abs(turn) < 0.25) { ctx.moveTo(0, 15); ctx.lineTo(0, -6); ctx.stroke(); head(0, -8, -Math.PI / 2); }
    else { const a = clamp(turn, -2, 2), ex = Math.sin(a) * 11, ey = 1 - Math.cos(a) * 11; ctx.moveTo(0, 15); ctx.lineTo(0, 1); ctx.lineTo(ex, ey); ctx.stroke(); head(ex + Math.sin(a) * 2, ey - Math.cos(a) * 2, a - Math.PI / 2); }
  }
  ctx.restore();
  ctx.font = hudFont(900, 20); ctx.fillStyle = UI.text; ctx.fillText(head, x + 58, y + 26);
  ctx.font = hudFont(700, 12); ctx.fillStyle = UI.dim; ctx.fillText(fitText(sub, w - 70), x + 58, y + 44);
};
// ---- the End route button: shown while a route is set, under the Garage button ----
NAV.btnKey = '';
NAV.syncButton = () => {
  const btn = $('navbtn'); if (!btn) return;
  const on = NAV.on && game.state === 'play' && !game.fade, L = hudLayout(), B = L.navBtn;
  const key = on ? L.hs.toFixed(3) + ',' + B.y + (NAV.arrived ? 'a' : '') : 'off';
  if (key === NAV.btnKey) return;
  NAV.btnKey = key;
  btn.classList.toggle('on', on); btn.classList.toggle('arrived', on && NAV.arrived);
  if (on) btn.style.transform = 'translate(' + (B.x * L.hs).toFixed(1) + 'px,' + (B.y * L.hs).toFixed(1) + 'px) scale(' + L.hs.toFixed(3) + ')';
};
