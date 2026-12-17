// ---------- the downtown fill: Mill Creek Valley's railway, the River des Peres channel and small parks ----------
// The land round I-64's downtown double-deck (from Kingshighway east to Broadway) and round the I-44 and I-55
// junctions used to be left as plain grass. It is laid out by hand here, the way the real city uses such land:
//
//  - the Mill Creek Valley rail corridor. In the real city a wide rail cut runs beside I-64 from Union Station
//    west past Grand and Vandeventer, carrying MetroLink, Amtrak and the freight lines, with yards where the
//    Mill Creek neighbourhood stood until 1959. Here: the MetroLink track nearest the highway (with its overhead
//    wires and a station at Grand, the real Grand MetroLink stop), the freight main north of it, and a freight
//    yard of five sidings east of Grand. A MetroLink train and a freight train run slowly back and forth. Grand
//    Blvd crosses at a level crossing with gates and flashing lights; everywhere else the corridor is fenced.
//  - a concrete drainage channel like the River des Peres (St. Louis's famous concrete-lined river channel) in
//    the wedge between the south-side street grid and I-55: sloped concrete sides, a thin stream down the
//    middle, chain-link along the top, a culvert at each end and a maintenance ramp down into it. A park road
//    crosses it on two small bridges.
//  - small parks and yards in the odd leftover pieces (FILL.PARKS).
//
// Everything is placed in map units (the map is WORLD = 36864 across; 0.01 of the map is about 369 units).
// genWorld calls FILL.layout (before the road graph: lays the geometry out and adds the park road), checks
// FILL.taken in canPlace (so no building, landmark or lot lands on any of it), FILL.tiles (what the tiles under
// it are) and FILL.after (just before the lookup grids: clears trees, lamps, jumps and spots off it, then adds
// its own trees, lamps, fences, walls, the channel's floor as a sunken surface, and finds the level crossings).
// buildCity calls FILL.build3d, the ground baker FILL.paint and FILL.holes, the city map FILL.map, and the
// main loop FILL.update and FILL.draw (the trains and the crossing gates).
const FILL = {
  // the MetroLink track, west to east: from buffer stops just east of Kingshighway along the north side of the
  // double-deck, across Grand Blvd, to buffer stops short of Broadway. 150 north of the deck's middle line, so a
  // train clears the deck's edge by 60
  ML: [[26040, 17592], [26500, 17592], [26800, 17640], [27050, 17760], [27300, 17935], [27550, 18165], [27850, 18410], [28150, 18632],
    [28450, 18818], [28750, 18975], [29050, 19094], [29350, 19160], [29650, 19185], [30250, 19193], [30560, 19182], [30760, 19172]],
  TRACK_SP: 45,   // from one track's middle to the next (4.5 m)
  GAUGE: 14.4,    // between the rails (standard gauge, 1435 mm)
  // the freight yard: five sidings north of the freight main, each branching off the one before it at x (an
  // S-bend 260 long), all ending at buffer stops at YARD_END. YARD_TOP: no siding or fence north of this line
  // (the kerb of the street along the yard's north side)
  YARD_FROM: [29000, 29260, 29520, 29780, 30040], YARD_END: 30650, YARD_TOP: 18852,
  // MetroLink stations: the platform along the south side of the MetroLink track, from x0 to x1
  STATIONS: [{ name: 'GRAND', x0: 27180, x1: 27720 }, { name: 'UNION STATION', x0: 30120, x1: 30700 }],
  // the drainage channel, north to south (the water runs south): its middle line, the half width across the
  // top (TOP), of the floor (FLOOR) and how deep it is (DEPTH). RAMP: a maintenance ramp down into it on the
  // east bank, from s0 along the channel (at the top) to s1 (on the floor)
  CHAN: { pts: [[29665, 21300], [29640, 21500], [29600, 21760], [29555, 22020], [29505, 22280], [29455, 22520], [29430, 22630]],
    TOP: 66, FLOOR: 26, DEPTH: 22, RAMP: [880, 1080] },
  // the park road: a loop off the street on the grid's east edge, over the channel twice and back
  LOOP: { name: 'DES PERES PARK DR', pts: [[29262, 21537], [29480, 21540], [29700, 21548], [29815, 21600], [29845, 21745], [29815, 21890], [29700, 21950], [29480, 21948], [29249, 21947]] },
  PARKS: [],
  // things the build steps fill in
  W: null, tracks: [], fences: [], xings: [], chan: null, bridges: [], trains: [], parked: [], meshes: null,
};
// a polyline as dense points with their distance along it, and a sampler: at(s) -> [x, y, dirx, diry]
function fillLine(P) {
  const pts = P, cum = cumLen(P), L = cum[cum.length - 1];
  const at = (s, out) => {
    out = out || [0, 0, 0, 0]; s = clamp(s, 0, L);
    let lo = 0, hi = cum.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
    const a = pts[lo], b = pts[hi], l = (cum[hi] - cum[lo]) || 1, t = (s - cum[lo]) / l;
    out[0] = a[0] + (b[0] - a[0]) * t; out[1] = a[1] + (b[1] - a[1]) * t; out[2] = (b[0] - a[0]) / l; out[3] = (b[1] - a[1]) / l;
    return out;
  };
  // the distance along it nearest to (x, y), and how far off it that is (positive to the right of travel)
  const near = (x, y) => {
    let bd = 1e18, bs = 0, side = 0;
    for (let i = 0; i + 1 < pts.length; i++) {
      const [d, t] = segDist(x, y, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
      if (d < bd) { bd = d; bs = cum[i] + (cum[i + 1] - cum[i]) * t; const dx = pts[i + 1][0] - pts[i][0], dy = pts[i + 1][1] - pts[i][1]; side = dx * (y - pts[i][1]) - dy * (x - pts[i][0]) >= 0 ? 1 : -1; }
    }
    return [bs, bd * side];
  };
  return { pts, cum, L, at, near };
}
// the part of a line between distances s0 and s1 along it
function fillCut(F, s0, s1) {
  const out = [F.at(s0).slice(0, 2)];
  for (let i = 0; i < F.pts.length; i++) if (F.cum[i] > s0 + 2 && F.cum[i] < s1 - 2) out.push(F.pts[i]);
  out.push(F.at(s1).slice(0, 2));
  return out;
}
// the distance along line F where it reaches x (it runs west to east)
function fillSAtX(F, x) { for (let i = 0; i + 1 < F.pts.length; i++) if (F.pts[i + 1][0] >= x) { const a = F.pts[i], b = F.pts[i + 1]; return F.cum[i] + (F.cum[i + 1] - F.cum[i]) * clamp((x - a[0]) / ((b[0] - a[0]) || 1), 0, 1); } return F.L; }
const fillSmooth = t => t * t * (3 - 2 * t);

// ----- the layout, run by genWorld before the road graph is built (polys: the roads to be built) -----
FILL.layout = function (W, polys) {
  const F = FILL;
  F.W = W; F.tracks = []; F.fences = []; F.xings = []; F.bridges = []; F.parked = []; F.areas = [];
  F.SIGNS = []; F.signMB = null;
  for (const S of F.STATIONS) S.slot = F.signSlot(S.name, 'MetroLink', '#1f4a9a');
  // (the parks' name boards: St. Louis parks brown with white letters; the memorial's plaque in bronze)
  for (const P of F.PARKS) { if (P.sign) P.slot = F.signSlot(P.name.toUpperCase(), P.subtitle, '#5a3e2a'); for (const it of P.items || []) if (it.text) it.slot = F.signSlot(it.text, it.sub, '#6e5a34', '#f1e2b0'); }
  // the tracks: MetroLink (ml), the freight main (fr) north of it, then the yard's sidings
  const ML = fillLine(resample(catmull(F.ML, 20), 10));
  const FRp = offsetPoly(ML.pts, -F.TRACK_SP), FR = fillLine(FRp);
  F.tracks.push({ id: 0, kind: 'ml', line: ML, ends: [true, true] }, { id: 1, kind: 'fr', line: FR, ends: [true, true] });
  // (a siding: the freight main's line moved north by k tracks, easing over from the one before it in an S-bend)
  const sEnd = fillSAtX(FR, F.YARD_END);
  F.YARD_FROM.forEach((x0, i) => {
    const k = i + 1, s0 = fillSAtX(FR, x0), s1 = s0 + 260, pts = [], ds = [];
    for (let s = s0; s <= sEnd; s += 10) { const q = FR.at(s); pts.push([q[0], q[1]]); ds.push(-F.TRACK_SP * (k - 1 + fillSmooth(clamp((s - s0) / (s1 - s0), 0, 1)))); }
    F.tracks.push({ id: F.tracks.length, kind: 'yard', k, line: fillLine(offsetPolyV(pts, ds)), ends: [false, true], from: s0 });
  });
  // the main line across the whole map takes the freight main's place (track 1): FILL.layoutMain
  F.layoutMain(W, polys, FR);
  // the fences along the corridor: on the south side 30 from the MetroLink track (40 along a platform); on the
  // north side 34 past the northernmost track there, never north of YARD_TOP (the yard street's kerb)
  const south = [], north = [], tmp = [0, 0, 0, 0];
  const plat = x => F.STATIONS.some(S => x > S.x0 - 30 && x < S.x1 + 30);
  for (let s = 0; s <= ML.L; s += 20) {
    const q = ML.at(s, tmp), x = q[0], y = q[1], nx = -q[3], ny = q[2]; // (n points right of travel: south)
    const so = plat(x) ? 44 : 30;
    south.push([x + nx * so, y + ny * so]);
    // (how many sidings lie north of the freight main here, easing up as each one branches off)
    let k = 0;
    if (x < F.YARD_END + 40) F.YARD_FROM.forEach((x0, i) => { if (x > x0 - 60) k = Math.max(k, i + fillSmooth(clamp((x - x0 + 60) / 320, 0, 1))); });
    const no = F.TRACK_SP * (1 + k) + 34;
    north.push([x - nx * no, x > 28500 ? Math.max(F.YARD_TOP, y - ny * no) : y - ny * no]);
  }
  F.corridor = { south, north, ML, FR };
  // the corridor's outline (south fence out, north fence back), closed across both ends
  F.areas.unshift({ kind: 'rail', poly: south.concat(north.slice().reverse()) });
  // ----- the drainage channel -----
  const C = F.CHAN, CL = fillLine(resample(catmull(C.pts, 20), 10));
  F.chan = { line: CL, TOP: C.TOP, FLOOR: C.FLOOR, DEPTH: C.DEPTH, RAMP: C.RAMP };
  {
    const a = offsetPoly(CL.pts, -(C.TOP + 24)), b = offsetPoly(CL.pts, C.TOP + 24);
    F.areas.push({ kind: 'chan', poly: a.concat(b.reverse()) });
  }
  // ----- the park road: built as an ordinary local street (joined to the grid at both ends) -----
  const LP = resample(catmull(F.LOOP.pts, 20), 40);
  polys.push({ pts: LP, z: null, kind: 'local', name: F.LOOP.name, cuts: [] });
  F.loopLine = fillLine(LP);
  // where the road crosses the channel: a bridge (its deck carries the road over the open channel)
  for (let i = 0; i + 1 < LP.length; i++) for (let j = 0; j + 1 < CL.pts.length; j++) {
    const x = segX(LP[i], LP[i + 1], CL.pts[j], CL.pts[j + 1]);
    if (!x) continue;
    const px = lerp(LP[i][0], LP[i + 1][0], x[0]), py = lerp(LP[i][1], LP[i + 1][1], x[0]);
    const sc = CL.cum[j] + (CL.cum[j + 1] - CL.cum[j]) * x[1], dx = LP[i + 1][0] - LP[i][0], dy = LP[i + 1][1] - LP[i][1], l = Math.hypot(dx, dy) || 1;
    // (half: out to the sidewalks' outer edge; cs: how far along the channel that reaches, for the crossing angle)
    const cq = CL.at(sc), sn = Math.max(0.5, Math.abs(dx / l * cq[3] - dy / l * cq[2]));
    F.bridges.push({ x: px, y: py, sc, dx: dx / l, dy: dy / l, half: 36 + 28 + 4, cs: (36 + 28 + 4) / sn });
  }
  // ----- the parks: hand-drawn outlines -----
  for (const P of F.PARKS) F.areas.push({ kind: 'park', poly: P.poly, park: P });
  // what is taken, tile by tile (the area's number + 1), for canPlace and the clean-up
  F.grid = new Uint8Array(MAP * MAP);
  F.areas.forEach((A, n) => fillRaster(A.poly, k => { if (!F.grid[k]) F.grid[k] = n + 1; }));
};
// ----- the main line: from off the map in the west to off the map in the east -----
// West to east: a low truss bridge comes in over the Missouri from beyond the map's west edge, the line runs east
// through the open county south of the river loop, climbs over I-64 (on its way to St. Charles) and later over
// I-270, runs along the north side of I-64 past Olive, Lindbergh and Warson, and dives into the Forest Park tunnel
// short of Skinker (the real MetroLink also runs under the Central West End). It comes up in the Mill Creek
// Valley corridor east of Kingshighway as the freight main, climbs over Broadway onto the Eads Bridge, crosses
// the Mississippi into East St. Louis and runs off the map's east edge on a low trestle over the water.
// MAINW: the west part's points (map fractions), up to the Forest Park tunnel's west portal; MAINE: the east
// part's points (map units) after the corridor. The tunnel is hidden: the train is not drawn in it.
FILL.MAINW = [[-0.035, 0.466], [0.02, 0.466], [0.06, 0.467], [0.12, 0.47], [0.16, 0.475], [0.19, 0.478], [0.205, 0.478], [0.222, 0.468], [0.238, 0.452], [0.255, 0.44], [0.275, 0.433],
  [0.30, 0.431], [0.34, 0.432], [0.37, 0.436], [0.393, 0.448], [0.408, 0.464], [0.422, 0.4728], [0.44, 0.4762], [0.50, 0.477], [0.545, 0.477], [0.575, 0.477]];
FILL.MAINE = [[31000, 19112], [31250, 19055], [31800, 18905], [32300, 18772], [32700, 18688], [33500, 18500], [34500, 18300], [35500, 18080], [36300, 17930], [37900, 17640]];
FILL.TUNNEL = { west: 20200, east: 27350, depth: 46 };   // the cuts start going down at these x; the portals are 46 down
FILL.RAIL_GRADE = 0.04;                                  // the steepest the main line climbs (4 in 100)
FILL.layoutMain = function (W, polys, FR) {
  const F = FILL;
  const west = catmull(F.MAINW.map(p => [p[0] * WORLD, p[1] * WORLD]), 20);
  const n = FR.pts.length, eastC = catmull([FR.pts[n - 25], FR.pts[n - 1]].concat(F.MAINE), 20), e0 = eastC.findIndex(p => p[0] > FR.pts[n - 1][0] + 5);
  const all = west.concat(FR.pts.slice(), eastC.slice(e0));
  const L = fillLine(resample(all, 10)), N = L.pts.length;
  // ----- its height along it -----
  const z = new Float32Array(N), ups = [], downs = [], G = F.RAIL_GRADE;
  // water: what lies in a river, or off the land altogether
  const wet = (x, y) => (W.rivers || []).some(r => pointInPoly(x, y, r.poly)) || !(W.lands || []).some(l => pointInPoly(x, y, l.poly));
  const wetAt = L.pts.map(p => wet(p[0], p[1]));
  for (let i = 0; i < N;) { if (!wetAt[i]) { i++; continue; } let j = i; while (j + 1 < N && wetAt[j + 1]) j++; const big = L.pts[i][0] > 30000 && L.pts[j][0] < 34000; ups.push([L.cum[i] - 70, L.cum[j] + 70, big ? 50 : 16, big ? 'river' : 'trestle']); i = j + 1; }
  // the Forest Park tunnel: down from both cuts' tops to 46 under
  const sW = fillSAtX(L, F.TUNNEL.west), sE = fillSAtX(L, F.TUNNEL.east), D = F.TUNNEL.depth;
  downs.push([sW + D / 0.045, sE - D / 0.045, -D]);
  F.tunnel = { s0: sW, s1: sE, p0: sW + D / 0.045, p1: sE - D / 0.045 };
  // the roads it meets: over a highway it goes on a bridge (a highway high enough over it, it passes under)
  const cross = [];
  for (const q of polys) {
    const P = q.pts; if (!P || P.length < 2) continue;
    let bx0 = 1e9, bx1 = -1e9; for (const p of P) { bx0 = Math.min(bx0, p[0]); bx1 = Math.max(bx1, p[0]); }
    const qc = cumLen(P);
    for (let i = 0; i + 1 < N; i++) {
      const a = L.pts[i], b = L.pts[i + 1]; if (Math.max(a[0], b[0]) < bx0 - 5 || Math.min(a[0], b[0]) > bx1 + 5) continue;
      for (let j = 0; j + 1 < P.length; j++) {
        const x = segX(a, b, P[j], P[j + 1]); if (!x) continue;
        const rz = q.z ? lerp(q.z[j], q.z[j + 1], x[1]) : 0, dx = P[j + 1][0] - P[j][0], dy = P[j + 1][1] - P[j][1], l = Math.hypot(dx, dy) || 1;
        const sn = Math.max(0.35, Math.abs((b[0] - a[0]) / 10 * dy / l - (b[1] - a[1]) / 10 * dx / l));
        const hw = q.kind === 'carriage' ? 80 : q.kind === 'ramp' ? 44 : (q.kind === 'avenue' ? 77 + 32 : 36 + 28);
        cross.push({ s: L.cum[i] + 10 * x[0], q, rz, sn, hw, hwy: q.kind === 'carriage' || q.kind === 'ramp', sq: qc[j] + (qc[j + 1] - qc[j]) * x[1] });
      }
    }
  }
  for (const c of cross) if (c.hwy && c.rz < 52 && !(c.s > F.tunnel.p0 && c.s < F.tunnel.p1)) ups.push([c.s - (c.hw + 24) / c.sn, c.s + (c.hw + 24) / c.sn, c.rz + 40, 'over']);
  const build = () => {
    for (let i = 0; i < N; i++) {
      const s = L.cum[i]; let h = 0;
      for (const [a, b, t] of ups) { const d = s < a ? a - s : s > b ? s - b : 0; h = Math.max(h, t - d * G); }
      for (const [a, b, t] of downs) { const d = s < a ? a - s : s > b ? s - b : 0, v = t + d * 0.045; if (v < 0) h = Math.min(h, v); }
      z[i] = h;
    }
  };
  build();
  // a road on the ground where the line is part way up a slope: the line goes over it on a bridge instead
  const zAt = s => { const i = clamp(Math.floor(s / 10), 0, N - 2); return lerp(z[i], z[i + 1], clamp((s - L.cum[i]) / 10, 0, 1)); };
  for (let it = 0; it < 3; it++) { let more = false; for (const c of cross) { const h = zAt(c.s); if (!c.hwy && Math.abs(c.rz) < 3 && h > 2 && h < 32 && !c.over) { c.over = true; more = true; ups.push([c.s - c.hw / c.sn - 10, c.s + c.hw / c.sn + 10, 34, 'over']); } } if (!more) break; build(); }
  // (a smoothing pass so the slopes ease in and out)
  for (let pass = 0; pass < 3; pass++) for (let i = 1; i + 1 < N; i++) if (z[i] > 0.5 || z[i] < -0.5) z[i] = (z[i - 1] + z[i] * 2 + z[i + 1]) / 4;
  F.cross = cross;
  for (const c of cross) if (!c.hwy && c.rz > 2 && Math.abs(zAt(c.s) - c.rz) < 44 && !(c.s > F.tunnel.p0 && c.s < F.tunnel.p1)) console.warn('main line: under a raised road', c.q.name, Math.round(c.rz), Math.round(zAt(c.s)));
  for (const c of cross) { c.z = zAt(c.s); if (!c.hwy && ((c.z > 2 && c.z < 30) || (c.z < -2 && c.s > F.tunnel.s0 && c.s < F.tunnel.p0) || (c.z < -2 && c.s > F.tunnel.p1 && c.s < F.tunnel.s1)) && Math.abs(c.rz) < 3) console.warn('main line: road crossing part way up a slope', c.q.name, Math.round(c.z)); }
  // hidden: in the tunnel past the portals, and off the map
  const hid = new Uint8Array(N);
  for (let i = 0; i < N; i++) { const p = L.pts[i], s = L.cum[i]; if ((s > F.tunnel.p0 + 30 && s < F.tunnel.p1 - 30) || p[0] < 0 || p[0] > WORLD) hid[i] = 1; }
  F.main = { line: L, z, hid, ups, wet: wetAt, zAt };
  F.tracks[1] = { id: 1, kind: 'main', line: L, z, hid, ends: [false, false] };
  // the land it takes (not over the water, not in the tunnel): nothing else is built there
  let run = null; const runs = [];
  for (let i = 0; i < N; i++) { const ok = !hid[i] && !wetAt[i]; if (ok) { if (!run) runs.push(run = []); run.push(L.pts[i]); } else run = null; }
  for (const R of runs) if (R.length > 2) F.areas.push({ kind: 'main', poly: offsetPoly(R, -44).concat(offsetPoly(R, 44).reverse()) });
};
// every tile whose middle is inside the outline
function fillRaster(poly, fn) {
  let y0 = 1e9, y1 = -1e9;
  for (const p of poly) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  const n = poly.length, xs = [];
  for (let ty = Math.max(0, Math.floor(y0 / T)); ty <= Math.min(MAP - 1, Math.floor(y1 / T)); ty++) {
    const y = (ty + 0.5) * T; xs.length = 0;
    for (let i = 0, j = n - 1; i < n; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > y) !== (b[1] > y)) xs.push(a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) for (let tx = Math.max(0, Math.ceil(xs[k] / T - 0.5)); tx <= Math.min(MAP - 1, Math.floor(xs[k + 1] / T - 0.5)); tx++) fn(ty * MAP + tx);
  }
}
// is (x, y) on any of it? (no building, landmark, lot or jump goes there)
FILL.taken = function (x, y) {
  const g = FILL.grid; if (!g) return false;
  const tx = Math.floor(x / T), ty = Math.floor(y / T);
  return tx >= 0 && ty >= 0 && tx < MAP && ty < MAP && g[ty * MAP + tx] > 0;
};
FILL.areaAt = function (x, y) { const g = FILL.grid; if (!g) return null; const tx = Math.floor(x / T), ty = Math.floor(y / T); const v = tx >= 0 && ty >= 0 && tx < MAP && ty < MAP ? g[ty * MAP + tx] : 0; return v ? FILL.areas[v - 1] : null; };
// the tiles under it, before the roads are drawn over them: the rail corridor and the channel are gravel and
// concrete (PAVE), the parks park
FILL.tiles = function (tiles) {
  const g = FILL.grid; if (!g) return;
  for (let k = 0; k < MAP * MAP; k++) {
    const v = g[k]; if (!v || tiles[k] === WATER) continue;
    const A = FILL.areas[v - 1];
    tiles[k] = A.kind === 'park' ? (A.park.paved ? PAVE : PARK) : PAVE;
  }
};

// the main line in the world: the piers under its viaducts and their retaining walls (solid), the tunnel cuttings'
// sunken floor (groundAt's hole: anything that drops in lands on it) and the walls along their tops
// The main line's bridges, made solid to match what is drawn (FILL.build3dMain): wherever the line is up, its deck
// is a surface you can stand and drive on (world.decks) with its parapets along the edges; the plate girders over
// the highways, the through-trusses over the water at both ends and their piers, and the Eads Bridge (its granite
// piers, with the railway's opening through them left clear; its arch ribs, which a plane can fly into; its posts
// along the railway deck; its road deck on top, a surface with its balustrade) are walls at their own heights
FILL.bridgeSolids = function (W) {
  const F = FILL, M = F.main; if (!M) return;
  const L = M.line, Z = M.zAt, N = L.pts.length, hid = i => M.hid[clamp(i, 0, N - 1)] === 1;
  const kindAt = s => { for (const u of M.ups) if (s >= u[0] && s <= u[1]) return u; return null; };
  const P = (s, o) => { const q = L.at(s); return [q[0] - q[3] * o, q[1] + q[2] * o]; };
  const wall = (s0, s1, o, z0, h, r, kind) => { const a = P(s0, o), b = P(s1, o); W.walls.push([a[0], a[1], b[0], b[1], z0, h, r, kind || 'pier']); };
  // the deck, every 10 along it where it is up (not where it runs on an embankment's fill: that is the ground's own
  // height there already, nor where it is hidden in the Forest Park tunnel)
  for (let s = 0; s + 10 <= L.L; s += 10) {
    const i = Math.round(s / 10), z0 = Z(s), z1 = Z(s + 10), u = kindAt(s + 5);
    if (hid(i) || Math.min(z0, z1) <= 1) continue;
    const a = L.at(s), b = L.at(s + 10);
    W.decks.push([a[0], a[1], b[0], b[1], z0, z1, u && u[3] === 'river' ? 27 : 24, -1, -960, 0]);
    // (its parapet or its girders along each edge: the plate girders over a highway stand 7 over the deck, the
    // low parapet elsewhere 5; the trusses and the Eads Bridge have their own below)
    if (!u || (u[3] !== 'river' && u[3] !== 'trestle')) for (const sd of [-1, 1]) wall(s, s + 10, sd * 25, Math.min(z0, z1) - (u && u[3] === 'over' ? 9 : 1), u && u[3] === 'over' ? 16 : 6, 1.6, 'parapet');
  }
  for (const u of M.ups) {
    if (u[3] === 'trestle') {
      // a through-truss: its sides 34 tall along both edges, and a concrete pier at the start of every span
      const s0 = u[0] + 40, s1 = u[1] - 40, n = Math.max(1, Math.round((s1 - s0) / 160)), sp = (s1 - s0) / n;
      for (let s = s0; s + 10 <= s1; s += 10) for (const sd of [-1, 1]) wall(s, s + 10, sd * 23, Z(s) - 1, 36, 1.8);
      for (let k = 0; k <= n; k++) { const s = s0 + k * sp, zb = Math.min(-14, bedAt(...P(s, 0)) - 2), h = Z(s) - 2 - zb; wall(s, s, -28, zb, h, 7); wall(s, s, 28, zb, h, 7); const a = P(s, -28), b = P(s, 28); W.walls.push([a[0], a[1], b[0], b[1], zb, h, 7, 'pier']); } // (from the river's bed)
    }
    if (u[3] === 'river') {
      // the Eads Bridge (the same numbers as FILL.build3dEads draws it with)
      const A0 = u[0] + 62, A1 = u[1] - 62, sp = (A1 - A0) / 3, zr = Z((A0 + A1) / 2), zu = zr + 52;
      for (let k = 0; k <= 3; k++) {
        const s = A0 + k * sp, w = k === 0 || k === 3 ? 42 : 36;
        // (its piers: solid either side of the railway's arched opening, and above and below it)
        // (walls are rounded capsules: each piece runs along the line, as wide across as the part of the pier it is)
        const along = (o, r, z0, h) => { const e = Math.max(0, w / 2 - r); wall(s - e, s + e, o, z0, h, r); };
        const zb = Math.min(-14, bedAt(...P(s, 0)) - 2); // (from the river's bed, 02c_river.js)
        for (const sd of [-1, 1]) along(sd * 29, 9, zb, zu + 9 - zb);
        along(0, 20, zb, zr - 2 - zb); along(0, 20, zr + 48, zu - zr - 39);
      }
      // the arch ribs: each side's pair, in eight pieces a span, from the lower rib's height to the upper's
      const arc = (t, h0, h1) => h0 + (h1 - h0) * (1 - (2 * t - 1) * (2 * t - 1));
      for (let k = 0; k < 3; k++) {
        const a = A0 + k * sp + 20, b = A0 + (k + 1) * sp - 20;
        for (let j = 0; j < 8; j++) {
          const t0 = j / 8, t1 = (j + 1) / 8, lo = Math.min(arc(t0, 4, zr - 11), arc(t1, 4, zr - 11)), hi = Math.max(arc(t0, 12, zr - 4), arc(t1, 12, zr - 4));
          for (const sd of [-1, 1]) wall(a + (b - a) * t0, a + (b - a) * t1, sd * 22, lo - 1, hi - lo + 2, 3.8);
        }
      }
      // the posts between the railway deck and the road deck, along both edges; the road deck and its balustrade
      for (let s = A0; s + 10 <= A1; s += 10) for (const sd of [-1, 1]) wall(s, s + 10, sd * 26.5, Z(s), zu - 3 - Z(s), 1.5);
      for (let s = A0 - 10; s + 10 <= A1 + 10; s += 10) {
        const a = L.at(s), b = L.at(s + 10);
        W.decks.push([a[0], a[1], b[0], b[1], zu, zu, 29, -1, -961, 0]);
        for (const sd of [-1, 1]) wall(s, s + 10, sd * 29.3, zu - 3, 10, 1.2, 'parapet');
      }
    }
  }
};
FILL.mainAfter = function (W) {
  const F = FILL, M = F.main; if (!M) return;
  const L = M.line, Z = M.zAt, N = L.pts.length, hid = i => M.hid[clamp(i, 0, N - 1)] === 1;
  const kindAt = s => { for (const u of M.ups) if (s >= u[0] && s <= u[1]) return u[3]; return null; };
  const under = s => F.cross.some(c => !c.hwy ? Math.abs(s - c.s) < (c.hw + 14) / c.sn && c.z > 2 : Math.abs(s - c.s) < (c.hw + 30) / c.sn);
  // (which stretches have a road beside or under them: no pier or retaining wall stands there)
  const EG = 512, eg = new Map();
  for (const e of W.edges) for (let j = 0; j + 1 < e.pts.length; j++) { const k = Math.floor(e.pts[j][1] / EG) * 4096 + Math.floor(e.pts[j][0] / EG); let a = eg.get(k); if (!a) eg.set(k, a = []); a.push([e, j]); }
  M.road = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    const p = L.pts[i], gx = Math.floor(p[0] / EG), gy = Math.floor(p[1] / EG);
    for (let dy = -1; dy <= 1 && !M.road[i]; dy++) for (let dx = -1; dx <= 1; dx++) for (const [e, j] of eg.get((gy + dy) * 4096 + gx + dx) || []) { const A = e.pts[j], B = e.pts[j + 1]; if (segDist(p[0], p[1], A[0], A[1], B[0], B[1])[0] < e.w / 2 + (e.walk || 0) + 30) { M.road[i] = 1; break; } }
  }
  M.piers = [];
  for (let s = 0; s < L.L; s += 10) {
    const z = Z(s), i = Math.round(s / 10), k = kindAt(s);
    if (hid(i)) continue;
    const q = L.at(s), wet = M.wet[clamp(i, 0, N - 1)];
    // (a viaduct pier every 90 where it is high, away from the roads under it; over a road the girders span it)
    if (z > 13 && k !== 'river' && k !== 'trestle' && Math.round(s) % 90 < 10 && !under(s) && !M.road[clamp(i, 0, N - 1)]) { M.piers.push({ x: q[0], y: q[1], a: Math.atan2(q[3], q[2]), z, wet }); W.walls.push([q[0] - q[2] * 6, q[1] - q[3] * 6, q[0] + q[2] * 6, q[1] + q[3] * 6, wet ? -12 : -1, z - 4, 20, 'pier']); }
    // (an embankment: its retaining walls are solid from the ground up)
    if (z > 1 && z <= 13 && !wet && k !== 'river' && !M.road[clamp(i, 0, N - 1)]) for (const sd of [-1, 1]) { const q2 = L.at(s + 10), nx = -q[3], ny = q[2]; W.walls.push([q[0] + nx * sd * 24, q[1] + ny * sd * 24, q2[0] + nx * sd * 24, q2[1] + ny * sd * 24, -1, z + 5, 2, 'fill']); }
    // (a cutting: its floor is a sunken surface, walls along the foot of each side and along the top)
    if (z < -1) {
      const q2 = L.at(s + 10), nx = -q[3], ny = q[2], z2 = Z(s + 10);
      W.decks.push([q[0], q[1], q2[0], q2[1], z, z2, 30, -1, -950, 0]);
      for (const sd of [-1, 1]) { W.walls.push([q[0] + nx * sd * 26, q[1] + ny * sd * 26, q2[0] + nx * sd * 26, q2[1] + ny * sd * 26, z, -z + 1, 2, 'trench']); W.walls.push([q[0] + nx * sd * 31, q[1] + ny * sd * 31, q2[0] + nx * sd * 31, q2[1] + ny * sd * 31, 0, 12, 2, 'fence']); }
    }
  }
  // the tunnel portals are solid across the cutting
  for (const s of [F.tunnel.p0 + 20, F.tunnel.p1 - 20]) { const q = L.at(s), nx = -q[3], ny = q[2]; W.walls.push([q[0] - nx * 34, q[1] - ny * 34, q[0] + nx * 34, q[1] + ny * 34, -50, 60, 6, 'trench']); }
};
// ----- after everything else is placed (genWorld, just before the lookup grids) -----
FILL.after = function (W, tiles) {
  const F = FILL;
  if (!F.grid) return;
  const on = (x, y) => F.taken(x, y);
  // whatever the generator scattered over it goes: trees, street lamps, stunt jumps, job and crate spots, lots
  for (let k = W.trees.length - 1; k >= 0; k--) {
    const t = W.trees[k]; if (!on(t.x, t.y)) continue;
    W.trees.splice(k, 1);
    const key = Math.floor(t.y / T) * MAP + Math.floor(t.x / T), a = W.tGrid.get(key);
    if (a) { a.splice(a.indexOf(t), 1); if (!a.length) W.tGrid.delete(key); }
  }
  W.lamps = W.lamps.filter(l => !on(l.x, l.y));
  W.ramps = W.ramps.filter(r => !on(r.x, r.y)); W.ramps.forEach((r, i) => { r.id = i; });
  W.spots = W.spots.filter(s => !on(s[0], s[1])); W.pickupSpots = W.pickupSpots.filter(s => !on(s[0], s[1]));
  W.lots = W.lots.filter(L => !on(L.x, L.y)); W.parkSlots = W.parkSlots.filter(s => !on(s.x, s.y));
  // ----- the level crossings: wherever a track crosses a road on the ground (the track and the road both at
  // ground level there). The tracks' pieces go in a grid first, so each road piece only looks at those near it -----
  const sites = [], TG = 512, tg = new Map();
  for (const tr of F.tracks) { const P = tr.line.pts; for (let i = 0; i + 1 < P.length; i++) { if (tr.hid && tr.hid[i]) continue; const k = Math.floor(P[i][1] / TG) * 4096 + Math.floor(P[i][0] / TG); let a = tg.get(k); if (!a) tg.set(k, a = []); a.push([tr, i]); } }
  for (const e of W.edges) {
    if (e.kind === 'carriage' || e.kind === 'ramp') continue;
    for (let j = 0; j + 1 < e.pts.length; j++) {
      const A = e.pts[j], B = e.pts[j + 1], seen = new Set();
      for (let gy = Math.floor((Math.min(A[1], B[1]) - 20) / TG); gy <= Math.floor((Math.max(A[1], B[1]) + 20) / TG); gy++) for (let gx = Math.floor((Math.min(A[0], B[0]) - 20) / TG); gx <= Math.floor((Math.max(A[0], B[0]) + 20) / TG); gx++) for (const [tr, i] of tg.get(gy * 4096 + gx) || []) {
        const key = tr.id * 1e6 + i; if (seen.has(key)) continue; seen.add(key);
        const P = tr.line.pts, x = segX(P[i], P[i + 1], A, B); if (!x) continue;
        if (e.z && Math.abs(lerp(e.z[j], e.z[j + 1], x[1])) > 2) continue; // (a road over or under the tracks)
        if (tr.z && Math.abs(lerp(tr.z[i], tr.z[i + 1], x[0])) > 2) continue; // (the tracks on a bridge or in a cut)
        const px = lerp(P[i][0], P[i + 1][0], x[0]), py = lerp(P[i][1], P[i + 1][1], x[0]);
        let S = sites.find(q => q.e === e && Math.hypot(q.x - px, q.y - py) < 200);
        if (!S) { const dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy) || 1; S = { e, x: px, y: py, rx: dx / l, ry: dy / l, half: e.w / 2, walk: e.walk || 0, tracks: [], arm: 0, down: false, downT: 0 }; sites.push(S); }
        S.tracks.push({ tr, s: tr.line.cum[i] + (tr.line.cum[i + 1] - tr.line.cum[i]) * x[0], x: px, y: py });
      }
    }
  }
  for (const S of sites) { S.x = S.tracks.reduce((a, q) => a + q.x, 0) / S.tracks.length; S.y = S.tracks.reduce((a, q) => a + q.y, 0) / S.tracks.length; }
  F.xings = sites;
  // each crossing's two gates, one on the right-hand kerb of each way in, past the tracks' reach along the road;
  // its arm swings down across that way's lanes, and two lamps on its mast face the traffic coming
  for (const S of sites) {
    let span = 0;
    for (const q of S.tracks) { const d = q.tr.line.at(q.s), sn = Math.max(0.35, Math.abs(S.rx * d[3] - S.ry * d[2])); span = Math.max(span, Math.abs((q.x - S.x) * S.rx + (q.y - S.y) * S.ry) + 30 / sn); }
    S.span = span;
    const nx = -S.ry, ny = S.rx;
    S.gates = [1, -1].map(k => {
      const x = S.x - S.rx * k * (span + 16) + nx * k * (S.half + 9), y = S.y - S.ry * k * (span + 16) + ny * k * (S.half + 9);
      const mx = x + nx * k * 5, my = y + ny * k * 5;
      return { x, y, a: Math.atan2(-ny * k, -nx * k), face: Math.atan2(-S.ry * k, -S.rx * k), mx, my, rx: S.rx * k, ry: S.ry * k, lamps: [[mx - nx * k * 5.5, my - ny * k * 5.5], [mx + nx * k * 5.5, my + ny * k * 5.5]] };
    });
  }
  // (how far a point is from a crossing road's middle line, for leaving the fences open there)
  const inXing = (x, y, pad) => sites.some(S => { const e = S.e; for (let j = 0; j + 1 < e.pts.length; j++) if (segDist(x, y, e.pts[j][0], e.pts[j][1], e.pts[j + 1][0], e.pts[j + 1][1])[0] < S.half + S.walk + pad) return true; return false; });
  // ----- fences: chain-link along both sides of the corridor and across its ends, open at the crossings -----
  F.fences = [];
  const fence = (pts, h, kind) => {
    let run = null;
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1];
      if (inXing((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 6) || Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.5) { run = null; continue; }
      if (!run) { run = { pts: [a], h, kind }; F.fences.push(run); }
      run.pts.push(b);
      W.walls.push([a[0], a[1], b[0], b[1], 0, h, 2, 'fence']);
    }
  };
  const Cr = F.corridor;
  fence(Cr.south, 20, 'chain'); fence(Cr.north, 20, 'chain');
  // (across the west end; the east end is left open, where the main line runs on over Broadway)
  fence([Cr.south[0], Cr.north[0]], 20, 'chain');
  // ----- the channel -----
  const C = F.chan, CL = C.line, br = s => F.bridges.some(b => Math.abs(s - b.sc) < b.cs + 4);
  {
    const D = C.DEPTH, P = CL.pts, ramp = C.RAMP;
    // its floor, a sunken surface (the ground is open over it: groundAt's hole), solid ground over it at the bridges
    for (let i = 0; i + 1 < P.length; i++) {
      const s = (CL.cum[i] + CL.cum[i + 1]) / 2;
      W.decks.push([P[i][0], P[i][1], P[i + 1][0], P[i + 1][1], -D, -D, C.FLOOR + 2, -1, -900, br(s) ? 1 : 0]);
    }
    // the sloped sides: surfaces of their own in five steps up each side (each a few units, which a car or a person
    // climbs as it would a kerb), so anything that drives or falls in stands on the concrete instead of sinking
    // through it, and can climb back out; on the east bank the maintenance ramp takes their place
    const NS = 5, sw = (C.TOP - C.FLOOR) / NS;
    for (const sd of [1, -1]) for (let k = 0; k < NS; k++) {
      const Ps = offsetPoly(P, sd * (C.FLOOR + sw * (k + 0.5))), z = -D + D * (k + 0.5) / NS;
      for (let i = 0; i + 1 < P.length; i++) {
        const s = (CL.cum[i] + CL.cum[i + 1]) / 2;
        if (sd < 0 && s > ramp[0] - 12 && s < ramp[1] + 12) continue;
        // (a little wider than its step, overlapping the next: the ground over it counts as open only a few units
        // in from a surface's edge, groundAt)
        W.decks.push([Ps[i][0], Ps[i][1], Ps[i + 1][0], Ps[i + 1][1], z, z, sw / 2 + 4.6, -1, -910 - k * 2 - (sd > 0 ? 0 : 1), br(s) ? 1 : 0]);
      }
    }
    // the maintenance ramp on the east bank: from the top down to the floor along the channel
    const eo = -(C.FLOOR + C.TOP) / 2, Pe = offsetPoly(P, eo);
    for (let i = 0; i + 1 < P.length; i++) {
      const s0 = CL.cum[i], s1 = CL.cum[i + 1]; if (s1 < ramp[0] - 10 || s0 > ramp[1] + 10) continue;
      const z = s => -D * clamp((s - ramp[0]) / (ramp[1] - ramp[0]), 0, 1);
      W.decks.push([Pe[i][0], Pe[i][1], Pe[i + 1][0], Pe[i + 1][1], z(s0), z(s1), (C.TOP - C.FLOOR) / 2 + 2, -1, -901, 0]);
    }
    // the fence along the top of each side, open at the bridges and at the ramp's gate
    for (const sd of [1, -1]) {
      const Lf = offsetPoly(P, sd * (C.TOP + 6)), east = sd < 0;
      let run = null;
      for (let i = 0; i + 1 < P.length; i++) {
        const s = (CL.cum[i] + CL.cum[i + 1]) / 2;
        if (br(s) || (east && Math.abs(s - ramp[0]) < 26)) { run = null; continue; }
        if (!run) { run = { pts: [Lf[i]], h: 20, kind: 'chain' }; F.fences.push(run); }
        run.pts.push(Lf[i + 1]);
        W.walls.push([Lf[i][0], Lf[i][1], Lf[i + 1][0], Lf[i + 1][1], 0, 20, 2, 'fence']);
      }
    }
    // the culverts' headwalls across each end, from the floor up past the ground
    for (const s of [2, CL.L - 2]) {
      const q = CL.at(s), nx = -q[3], ny = q[2], w = C.TOP + 6;
      W.walls.push([q[0] - nx * w, q[1] - ny * w, q[0] + nx * w, q[1] + ny * w, -D, D + 8, 5, 'trench']);
    }
    // people on foot keep out of it (world.bank)
    for (let i = 0; i < P.length; i += 2) { const tx = Math.floor(P[i][0] / T), ty = Math.floor(P[i][1] / T); for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const x = (tx + dx + 0.5) * T, y = (ty + dy + 0.5) * T; if (Math.abs(CL.near(x, y)[1]) < C.TOP && !br(CL.near(x, y)[0])) W.bank[(ty + dy) * MAP + tx + dx] = 1; } }
    // the bridges' parapets, along both edges of the road where it is over the channel
    for (const b of F.bridges) {
      const q = CL.at(b.sc), span = (C.TOP + 14) / Math.max(0.5, Math.abs(b.dx * q[3] - b.dy * q[2]));
      b.span = span;
      for (const sd of [1, -1]) {
        const ox = -b.dy * sd * b.half, oy = b.dx * sd * b.half;
        W.walls.push([b.x + ox - b.dx * span, b.y + oy - b.dy * span, b.x + ox + b.dx * span, b.y + oy + b.dy * span, 0, 10, 2, 'parapet']);
      }
    }
  }
  // ----- the main line's solid parts (FILL.mainAfter), its bridges' (FILL.bridgeSolids) -----
  F.mainAfter(W);
  F.bridgeSolids(W);
  // ----- the parked freight cars and locomotives in the yard (each a solid box) -----
  F.parkCars(W);
  // ----- the parks -----
  // (world.benches: every park bench, { x, y, a, face }: a its turn as built, face the map heading a person
  // sitting on it looks along, for people who sit down later)
  W.benches = W.benches || [];
  for (const P of F.PARKS) F.parkPlace(P, W);
  // the old cars in the salvage yard are solid
  for (const P of F.PARKS) for (const w of P.wrecks || []) W.walls.push([w[0] - Math.cos(w[2]) * 18, w[1] - Math.sin(w[2]) * 18, w[0] + Math.cos(w[2]) * 18, w[1] + Math.sin(w[2]) * 18, 0, 16, 10, 'pier']);
  // the yard's floodlight towers along its north side, their light on the tracks at night
  F.towers = [[29380, 18905, Math.PI / 2], [29960, 18900, Math.PI / 2], [30480, 18900, Math.PI / 2]];
  for (const q of F.towers) { W.walls.push([q[0], q[1], q[0] + 0.01, q[1], 0, 128, 4, 'pier']); W.spills.push({ x: q[0], y: q[1] + 150, r: 260, c: [1.0, 0.9, 0.7], a: 0.6 }); }
  // a row of street trees between the yard street's sidewalk and the yard fence
  for (let x = 28780; x < 30700; x += 58) { const y = 18834, key = Math.floor(y / T) * MAP + Math.floor(x / T); if (W.tGrid.has(key)) continue; const t = { x, y, r: 11, h: 32, v: Math.floor(hash2(x, y) * 4), palm: false }; W.trees.push(t); W.tGrid.set(key, [t]); }
  // the highway land: the grass left inside the ramps' loops and beside them is planted the way the highway
  // department does it, oaks in straight staggered rows, kept clear of every road, deck and building
  {
    const roads = W.edges.filter(e => e.pts.some(p => p[0] > 26000 && p[0] < 31500 && p[1] > 18000 && p[1] < 22000));
    const clearOf = (x, y) => {
      for (const e of roads) for (let i = 0; i + 1 < e.pts.length; i++) { const a = e.pts[i], b = e.pts[i + 1]; if (Math.abs(a[0] - x) > 400 && Math.abs(b[0] - x) > 400) continue; if (segDist(x, y, a[0], a[1], b[0], b[1])[0] < e.w / 2 + (e.walk || 0) + 34) return false; }
      for (const d of W.decks) if (d[4] > 3 && Math.abs(d[0] - x) < 500 && Math.abs(d[1] - y) < 500 && segDist(x, y, d[0], d[1], d[2], d[3])[0] < d[6] + 34) return false;
      return true;
    };
    for (const [x0, y0, x1, y1] of F.VERGES) for (let y = y0, row = 0; y <= y1; y += 64, row++) for (let x = x0 + (row % 2) * 38; x <= x1; x += 76) {
      const tx = Math.floor(x / T), ty = Math.floor(y / T); let ok = true;
      for (let dy = -1; dy <= 1 && ok; dy++) for (let dx = -1; dx <= 1; dx++) { const t = tile(tx + dx, ty + dy); if (t !== GRASS && t !== PARK) { ok = false; break; } if (W.tGrid.has((ty + dy) * MAP + tx + dx)) { ok = false; break; } }
      if (!ok || F.taken(x, y) || !clearOf(x, y)) continue;
      const t = { x, y, r: 22, h: 52, v: Math.floor(hash2(x, y) * 4), kind: 'oak', tr: 8 }; W.trees.push(t); W.tGrid.set(ty * MAP + tx, [t]);
    }
  }
  // the rail shed and the yard office: the city's own industrial designs (08r_bld_work.js), placed by hand
  F.addDesign(W, tiles, 'in_office', 30745, 18972, Math.PI / 2, 0.78);
};
// one of the city's designed buildings (BLD) at x, y, turned to a, scaled by k: solid, with its tiles marked
FILL.addDesign = function (W, tiles, id, x, y, a, k) {
  const D = BLD[id]; if (!D) return null;
  k = k || 1;
  const A = BLD_AREA[D.area] || {}, P = D.palette || A.palette, pick = L => L[Math.floor(hash2(x, y) * L.length)];
  const hw = D.w / 2 * k, hd = D.d / 2 * k, b = { x, y, w: hw * 2, d: hd * 2, hw, hd, a, ca: Math.cos(a), sa: Math.sin(a), H: Math.round(D.h * k), ridge: 0, kind: 'ind', proto: id, area: D.area, wall: pick(P.wall), roof: pick(P.roof), seed: hash2(y, x), det: [] };
  b.wallRGB = hex2rgb(b.wall); b.roofRGB = hex2rgb(b.roof); b.trimRGB = hex2rgb(pick(P.trim));
  W.buildings.push(b);
  for (let ty = Math.floor((y - hw - hd) / T); ty <= Math.floor((y + hw + hd) / T); ty++) for (let tx = Math.floor((x - hw - hd) / T); tx <= Math.floor((x + hw + hd) / T); tx++) {
    const dx = (tx + 0.5) * T - x, dy = (ty + 0.5) * T - y, lx = dx * b.ca + dy * b.sa, ly = -dx * b.sa + dy * b.ca;
    if (Math.abs(lx) <= hw - 4 && Math.abs(ly) <= hd - 4 && tx >= 0 && ty >= 0 && tx < MAP && ty < MAP) { tiles[ty * MAP + tx] = SOLID; W.hgt[ty * MAP + tx] = Math.max(W.hgt[ty * MAP + tx], b.H); }
  }
  return b;
};
// the rolling stock: each kind's length, and what stands on each siding (west to east, coupled 4 apart, the
// last one against the buffer stops)
// the highway land planted with rows of oaks (FILL.after): rough boxes, [x0, y0, x1, y1]
FILL.VERGES = [[27880, 19150, 28800, 20500], [29950, 19350, 30560, 21100], [28450, 19250, 29350, 19500], [29350, 19330, 29950, 19750], [27380, 18450, 27760, 19720]];
FILL.CARS = { loco: 196, box: 168, hopper: 172, tank: 170, gondola: 158, lrv: 266 };
FILL.YARD_CARS = [
  ['hopper', 'hopper', 'hopper', 'hopper', 'hopper', 'hopper'],
  ['loco', 'box', 'box', 'box', 'box'],
  ['tank', 'tank', 'tank', 'tank', 'tank', 'tank'],
  ['loco', 'loco'],
  ['box', 'gondola', 'gondola', 'box'],
];
FILL.parkCars = function (W) {
  const F = FILL; F.parked = [];
  F.tracks.filter(t => t.kind === 'yard').forEach(t => {
    const list = F.YARD_CARS[t.k - 1] || []; let s = t.line.L - 18;
    for (let i = list.length - 1; i >= 0; i--) {
      const type = list[i], len = F.CARS[type]; s -= len / 2;
      if (s - len / 2 < 290) break; // (only on the straight, clear of the S-bend where the siding branches off)
      const c = { type, track: t, s, len, seed: (t.k * 7 + i * 13) % 17, flip: type === 'loco' && i > 0 };
      F.parked.push(c); F.placeCar(c);
      const [x0, y0] = t.line.at(c.s - len / 2 + 8), [x1, y1] = t.line.at(c.s + len / 2 - 8);
      W.walls.push([x0, y0, x1, y1, 0, 44, 15, 'pier']);
      s -= len / 2 + 4;
    }
  });
};
// a car's place on its track: its middle, and its heading from its rear truck to its front truck
FILL.placeCar = function (c) {
  const L = c.track.line, a = L.at(c.s - c.len * 0.35), b = L.at(c.s + c.len * 0.35);
  c.x = (a[0] + b[0]) / 2; c.y = (a[1] + b[1]) / 2; c.a = Math.atan2(b[1] - a[1], b[0] - a[0]) + (c.flip ? Math.PI : 0);
  // (on the main line: its height, tilted with the slope, and hidden in the tunnel or off the map)
  if (c.track.z) {
    const Z = FILL.main.zAt, za = Z(c.s - c.len * 0.35), zb = Z(c.s + c.len * 0.35), H = c.track.hid;
    c.z = (za + zb) / 2; c.pitch = Math.atan2(zb - za, c.len * 0.7) * (c.flip ? -1 : 1);
    c.hid = c.s < 0 || c.s > L.L || H[clamp(Math.round(c.s / 10), 0, H.length - 1)] === 1;
  } else { c.z = 0; c.pitch = 0; c.hid = false; }
};

// ----- the ground under it, drawn by the ground baker (drawGroundStatic, before the roads go on top) -----
FILL.paint = function (g) {
  const F = FILL; if (!F.grid || !F.corridor) return;
  const run = (P, w, col, dash) => { g.strokeStyle = col; g.lineWidth = w; if (dash) g.setLineDash(dash); g.beginPath(); P.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.stroke(); if (dash) g.setLineDash([]); };
  const poly = (P, col) => { g.fillStyle = col; g.beginPath(); P.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.closePath(); g.fill(); };
  g.lineCap = 'round'; g.lineJoin = 'round';
  // the rail corridor: cinders and weeds between the fences, the ballast bed under each track, rust-brown
  // where the rails have dripped onto it
  const Cr = F.corridor, bb = F.bbox || (F.bbox = (() => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const A of F.areas) for (const p of A.poly) { a = Math.min(a, p[0]); b = Math.min(b, p[1]); c = Math.max(c, p[0]); d = Math.max(d, p[1]); } return [a - 100, b - 100, c + 100, d + 100]; })());
  if (!rectVis(bb[0], bb[1], bb[2] - bb[0], bb[3] - bb[1])) return;
  poly(F.areas[0].poly, '#6f6b5c');
  for (const A of F.areas) if (A.kind === 'main') poly(A.poly, '#76725f');
  if (!BK.coarse) for (let k = 0; k < 140; k++) { const t = F.tracks[0].line.at(k / 140 * F.tracks[0].line.L), o = ((k * 37) % 23) - 40; g.fillStyle = k % 3 ? 'rgba(88,104,60,0.55)' : 'rgba(120,112,90,0.5)'; g.beginPath(); g.ellipse(t[0] - t[3] * o, t[1] + t[2] * o, 26 + (k % 5) * 6, 10 + (k % 4) * 4, Math.atan2(t[3], t[2]), 0, TAU); g.fill(); }
  // (the main line's ballast only where it is on the ground: not on its bridges, in its cuttings or tunnel)
  for (const t of F.tracks) for (const R of F.groundRuns(t)) run(R, 46, '#8b867b');
  for (const t of F.tracks) for (const R of F.groundRuns(t)) run(R, 34, '#99948a');
  if (!BK.coarse) for (const t of F.tracks) for (const R of F.groundRuns(t)) run(R, 12, 'rgba(96,70,50,0.35)');
  // the station platforms: concrete with a yellow warning strip along the edge
  for (const S of F.STATIONS) {
    const L = Cr.ML, s0 = fillSAtX(L, S.x0), s1 = fillSAtX(L, S.x1), P = fillCut(L, s0, s1);
    run(offsetPoly(P, 31), 26, '#b9b5ab');
    if (!BK.coarse) run(offsetPoly(P, 19.5), 2.5, '#e2c23a');
  }
  // the channel: a concrete apron along the top of each side (the channel itself is cut out of the ground)
  const C = F.chan;
  if (C) { run(C.line.pts, 2 * (C.TOP + 16), '#a9a59b'); run(C.line.pts, 2 * (C.TOP + 4), '#bdb9ae'); }
  // the parks: their own paint (each park draws itself)
  for (const P of F.PARKS) FILL.parkPaint(P, g, run, poly);
};
// a track's runs of points on the ground (all of it, except the main line where it is raised, sunken or hidden)
FILL.groundRuns = function (t) {
  if (!t.z) return [t.line.pts];
  if (t._gr) return t._gr;
  const out = []; let r = null; const P = t.line.pts;
  for (let i = 0; i < P.length; i++) { const ok = !t.hid[i] && Math.abs(t.z[i]) < 1.2 && !FILL.main.wet[i]; if (ok) { if (!r) out.push(r = []); r.push(P[i]); } else r = null; }
  return (t._gr = out.filter(R => R.length > 1));
};
// the open channel, cut out of the ground texture (the ground shader leaves those pixels out) except where a
// bridge carries the road over it
FILL.holes = function (list) {
  const F = FILL, C = F.chan; if (!C) return;
  // (the tunnel's open cuttings)
  if (F.main) { let r = null; const L = F.main.line; for (let i = 0; i + 1 < L.pts.length; i++) { const s = L.cum[i] + 5; if (F.main.zAt(s) < -1 && !F.main.hid[i]) { if (!r) list.push(r = { pts: [L.pts[i]], w: 54 }); r.pts.push(L.pts[i + 1]); } else r = null; } }
  const br = s => F.bridges.some(b => Math.abs(s - b.sc) < b.cs);
  let run = null;
  for (let i = 0; i + 1 < C.line.pts.length; i++) {
    const s = (C.line.cum[i] + C.line.cum[i + 1]) / 2;
    if (br(s)) { run = null; continue; }
    if (!run) { run = { pts: [C.line.pts[i]], w: 2 * C.TOP }; list.push(run); }
    run.pts.push(C.line.pts[i + 1]);
  }
};
// on the city map: the corridor's tracks, the channel and the parks
FILL.map = function (g, P, s) {
  const F = FILL; if (!F.corridor) return;
  const line = (pts, w, col, dash) => { g.strokeStyle = col; g.lineWidth = w; g.setLineDash(dash || []); g.beginPath(); pts.forEach((q, i) => { const [x, y] = P(q[0], q[1]); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke(); g.setLineDash([]); };
  const area = (pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach((q, i) => { const [x, y] = P(q[0], q[1]); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.closePath(); g.fill(); };
  g.save(); g.lineCap = 'butt'; g.lineJoin = 'round';
  for (const Pk of F.PARKS) area(Pk.poly, Pk.paved ? '#8a8478' : '#4f8f4c');
  area(F.areas[0].poly, '#5b5850');
  // tracks: a dark line with white ties, the railway map sign
  for (const t of F.tracks) {
    if (t.kind === 'main') {
      // the main line across the map: its tunnel dashed, the rest like the other tracks
      const P = t.line.pts, runs = [[[P[0]], !!t.hid[0]]];
      for (let i = 1; i < P.length; i++) { const h = !!t.hid[i] && P[i][0] > 0 && P[i][0] < WORLD; const R = runs[runs.length - 1]; if (h !== R[1]) runs.push([[P[i - 1]], h]); runs[runs.length - 1][0].push(P[i]); }
      for (const [R, h] of runs) if (h) line(R, Math.max(1.4, 8 * s), 'rgba(43,42,40,0.8)', [6, 5]); else { line(R, Math.max(2.2, 18 * s), '#2b2a28'); line(R, Math.max(1.2, 10 * s), '#d9d4c8', [Math.max(1, 9 * s), Math.max(2, 36 * s)]); }
      continue;
    }
    line(t.line.pts, Math.max(1.6, 14 * s), '#2b2a28'); if (s > 0.05) line(t.line.pts, Math.max(1.2, 10 * s), '#d9d4c8', [Math.max(1, 3 * s * 3), Math.max(2, 12 * s * 3)]);
  }
  const C = F.chan;
  if (C) { line(C.line.pts, Math.max(2, 2 * (C.TOP + 6) * s), '#9da4a6'); line(C.line.pts, Math.max(1, 2 * C.FLOOR * s), '#5fa8c8'); }
  // the names, once zoomed in a little
  if (s > 0.05) {
    g.font = '800 ' + Math.round(clamp(150 * s, 9, 14)) + 'px Overpass, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const lab = (x, y, txt) => { const [px, py] = P(x, y); g.lineWidth = 3; g.strokeStyle = 'rgba(16,20,24,0.85)'; g.strokeText(txt, px, py); g.fillStyle = '#f2efe6'; g.fillText(txt, px, py); };
    lab(29800, 18990, 'Mill Creek Yard'); lab(26420, 17680, 'MetroLink');
    for (const S of F.STATIONS) { const q = F.corridor.ML.at(fillSAtX(F.corridor.ML, (S.x0 + S.x1) / 2)); lab(q[0] + 80, q[1] + 90, S.name); }
    if (C) { const q = C.line.at(C.line.L * 0.3); lab(q[0] - 210, q[1], 'River des Peres'); }
    for (const Pk of F.PARKS) if (Pk.label) lab(Pk.label[0], Pk.label[1], Pk.name);
  }
  // where the freight on the main line is now: a small train that turns with it
  const T0 = F.mainTrain;
  if (T0) { const c = T0.cars[0], [px, py] = P(clamp(c.x, 0, WORLD), clamp(c.y, 0, WORLD)); fillTrainIcon(g, px, py, c.a + (c.flip ? 0 : Math.PI), 1); }
  g.restore();
};
// the train marker: a locomotive and two cars seen from above, pointing along a (map heading), k its size
function fillTrainIcon(g, x, y, a, k) {
  g.save(); g.translate(x, y); g.rotate(a); g.scale(k, k);
  g.fillStyle = 'rgba(10,14,18,0.85)'; rrect(g, -21, -6.5, 34, 13, 4); g.fill();
  g.fillStyle = '#f0b52a'; rrect(g, 1, -4.5, 11, 9, 3); g.fill();
  g.fillStyle = '#d9d4c8'; rrect(g, -9, -4, 9, 8, 1.5); g.fill(); rrect(g, -19, -4, 9, 8, 1.5); g.fill();
  g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(16, 0); g.lineTo(12, -3); g.lineTo(12, 3); g.closePath(); g.fill();
  g.restore();
}
// the main line on the minimap picture (one pixel a tile), drawn by genWorld once the picture is made
FILL.mini = function (mg) {
  const t = FILL.tracks[1]; if (!t || !t.z) return;
  mg.save(); mg.strokeStyle = 'rgb(58,54,50)'; mg.lineWidth = 1.6; mg.lineCap = 'round';
  for (const R of t.line.pts.reduce((o, p, i) => { const vis = !t.hid[i]; if (vis) { if (!o.cur) o.runs.push(o.cur = []); o.cur.push(p); } else o.cur = null; return o; }, { runs: [], cur: null }).runs) { mg.beginPath(); R.forEach((p, i) => (i ? mg.lineTo(p[0] / T, p[1] / T) : mg.moveTo(p[0] / T, p[1] / T))); mg.stroke(); }
  mg.restore();
};
// on the radar (09_hud.js, drawn in the radar's own turned frame, k its scale, R its radius): the train, on the
// rim when it is beyond it
FILL.radar = function (g, k, R) {
  const T0 = FILL.mainTrain; if (!T0) return;
  const c = T0.cars[0]; let dx = (c.x - PP.x) * k, dy = (c.y - PP.y) * k; const d = Math.hypot(dx, dy);
  if (d > R - 10) { dx *= (R - 10) / d; dy *= (R - 10) / d; }
  fillTrainIcon(g, dx, dy, c.a + (c.flip ? 0 : Math.PI), 0.62);
};

// ---------- the 3D: tracks, wires, platforms, the channel and its bridges, the parked trains (buildCity) ----------
// Colours, in 0..255
const FC = {
  ballast: [142, 137, 126], ballastSide: [118, 113, 104], tie: [86, 72, 60], tieC: [150, 148, 140], railTop: [196, 192, 186], railSide: [104, 76, 58],
  pole: [86, 92, 90], wire: [40, 42, 44], conc: [182, 178, 168], concD: [150, 146, 138], concStain: [120, 118, 108], plat: [176, 172, 162], yellow: [226, 194, 58],
  steel: [120, 126, 130], fence: [176, 182, 186], post: [140, 146, 150], dark: [26, 28, 30], red: [190, 40, 36], white: [236, 236, 230],
};
// a strip along a line P from offset o1 at height h1 to offset o2 at height h2 (offsets positive to the right of
// travel), facing up (or, if it is upright, toward the side `side` says: +1 right, -1 left), piece by piece into
// the chunk each piece is in; skip(s) leaves pieces out, col may be a function of the piece's index
function fillStrip(mbAt, F, o1, h1, o2, h2, col, mat, side, skip, i0, i1) {
  const P = F.pts, A = offsetPoly(P, o1), B = offsetPoly(P, o2);
  for (let i = i0 || 0; i + 1 < (i1 === undefined ? P.length : i1 + 1); i++) {
    if (skip && skip((F.cum[i] + F.cum[i + 1]) / 2)) continue;
    const dx = P[i + 1][0] - P[i][0], dz = P[i + 1][1] - P[i][1], l = Math.hypot(dx, dz) || 1, rx = -dz / l, rz = dx / l;
    const H1 = typeof h1 === 'function' ? [h1(F.cum[i]), h1(F.cum[i + 1])] : [h1, h1], H2 = typeof h2 === 'function' ? [h2(F.cum[i]), h2(F.cum[i + 1])] : [h2, h2];
    const want = side ? [rx * side, 0.2, rz * side] : [0, 1, 0], c = typeof col === 'function' ? col(i) : col;
    quadFacing(mbAt(P[i][0], P[i][1]), [A[i][0], H1[0], A[i][1]], [A[i + 1][0], H1[1], A[i + 1][1]], [B[i + 1][0], H2[1], B[i + 1][1]], [B[i][0], H2[0], B[i][1]], want, c, mat || 0);
  }
}
// a box turned to heading a, from local (x0, z0) to (x1, z1) and y0 to y1, about (cx, cy) on the map
function fillBox(mb, cx, cy, a, x0, z0, x1, z1, y0, y1, col, mat) {
  const ca = Math.cos(a), sa = Math.sin(a), P = (x, z) => [cx + x * ca - z * sa, cy + x * sa + z * ca];
  const b4 = [P(x0, z0), P(x1, z0), P(x1, z1), P(x0, z1)];
  fillHull(mb, b4.map(p => [p[0], y0, p[1]]), b4.map(p => [p[0], y1, p[1]]), [col, shadeRGB(col, 0.9), col, shadeRGB(col, 0.9), shadeRGB(col, 1.08)], [mat || 0, mat || 0, mat || 0, mat || 0, mat || 0]);
}
FILL.build3d = function (mbs, cid, top) {
  const F = FILL; if (!F.corridor) return;
  const mbAt = (x, y) => { const k = cid(x, y); top[k] = Math.max(top[k], 70); return mbs[k]; };
  // (the road a crossing carries, and whether s along a track is on it)
  const onRoad = (tr, s, pad) => F.xings.some(S => S.tracks.some(q => q.tr === tr && Math.abs(q.s - s) < (S.half + S.walk) / Math.max(0.4, Math.abs(S.rx * tr.line.at(q.s)[3] - S.ry * tr.line.at(q.s)[2])) + (pad || 0)));
  // ----- the tracks: ballast, ties every 6.5, two rails; on a crossing only the rails, set in concrete panels -----
  const g = F.GAUGE / 2;
  for (const tr of F.tracks) {
    // (the main line has a height along it, and a hidden stretch in the tunnel and off the map)
    const L = tr.line, road = s => onRoad(tr, s, 0), conc = tr.kind === 'ml', Z = tr.z ? F.main.zAt : () => 0;
    const hid = tr.hid ? s => tr.hid[clamp(Math.round(s / 10), 0, tr.hid.length - 1)] === 1 : () => false, skip = s => road(s) || hid(s);
    const at = k => s => k + Z(s);
    fillStrip(mbAt, L, -17, at(2.2), 17, at(2.2), FC.ballast, 0, 0, skip);
    fillStrip(mbAt, L, -24, at(0.15), -17, at(2.2), FC.ballastSide, 0, -1, skip);
    fillStrip(mbAt, L, 17, at(2.2), 24, at(0.15), FC.ballastSide, 0, 1, skip);
    for (let s = 3; s < L.L - 3; s += tr.kind === 'main' ? 7.5 : 6.5) {
      if (skip(s)) continue;
      const q = L.at(s), a = Math.atan2(q[3], q[2]), mb = mbAt(q[0], q[1]), c = conc ? FC.tieC : shadeRGB(FC.tie, 0.85 + 0.3 * hash2(s, tr.id)), z = Z(s);
      fillBox(mb, q[0], q[1], a, -1.3, -13, 1.3, 13, 2.2 + z, 3.6 + z, c, 0);
    }
    for (const sd of [-1, 1]) {
      const h = s => (road(s) ? 1.3 : 5.0) + Z(s), base = s => (road(s) ? 0.4 : 3.6) + Z(s);
      fillStrip(mbAt, L, sd * g - 0.8, h, sd * g + 0.8, h, FC.railTop, 0, 0, hid);
      fillStrip(mbAt, L, sd * g - 0.8, base, sd * g - 0.8, h, FC.railSide, 0, -1, hid);
      fillStrip(mbAt, L, sd * g + 0.8, base, sd * g + 0.8, h, FC.railSide, 0, 1, hid);
    }
    // the buffer stops at its ends: a steel frame with a red and white beam across
    [0, 1].forEach(end => {
      if (!tr.ends[end]) return;
      const s = end ? L.L - 6 : 6, q = L.at(s), a = Math.atan2(q[3], q[2]) + (end ? 0 : Math.PI), mb = mbAt(q[0], q[1]);
      fillBox(mb, q[0], q[1], a, -6, -12, 4, 12, 3.6, 8, FC.steel);
      fillBox(mb, q[0], q[1], a, -2, -11, 2, -7, 8, 15, FC.steel); fillBox(mb, q[0], q[1], a, -2, 7, 2, 11, 8, 15, FC.steel);
      fillBox(mb, q[0], q[1], a, -4, -14, -1, 14, 11, 16, FC.red);
      for (const z of [-9, -1, 7]) fillBox(mb, q[0], q[1], a, -4.2, z, -0.8, z + 3, 11.2, 15.8, FC.white);
      fillBox(mb, q[0], q[1], a, -14, -6, -6, 6, 3.6, 12, FC.steel);
    });
  }
  // the crossings: concrete panels across the road between and beside the rails
  for (const S of F.xings) for (const q of S.tracks) {
    const L = q.tr.line, span = (S.half + S.walk) / Math.max(0.4, Math.abs(S.rx * L.at(q.s)[3] - S.ry * L.at(q.s)[2]));
    const i0 = L.cum.findIndex(c => c > q.s - span) - 1, i1 = L.cum.findIndex(c => c > q.s + span);
    fillStrip(mbAt, L, -13, 0.9, 13, 0.9, FC.concD, 0, 0, null, Math.max(0, i0), i1 < 0 ? L.pts.length - 1 : i1);
  }
  // the crossing gates' masts: the mechanism box at the foot, the white crossbuck, the lamps' black backboard
  for (const S of F.xings) for (const G of S.gates) {
    const mb = mbAt(G.x, G.y), fa = Math.atan2(G.ry, G.rx);
    mb.cyl(G.mx, 0, G.my, 1.8, 46, 'y', 8, [230, 230, 226], 0, true);
    fillBox(mb, G.x, G.y, G.a, -6, -4, 6, 4, 0, 15, [70, 72, 74]);
    fillBox(mb, G.mx, G.my, fa, -1.2, -9.5, -0.4, 9.5, 27, 33, FC.dark);
    for (const L of G.lamps) { fillBox(mb, L[0], L[1], fa, -3.6, -3, -1.2, 3, 27, 33, FC.dark); mb.cyl(L[0] - G.rx * 1.2, 30, L[1] - G.ry * 1.2, 3.6, 0.6, 'y', 8, FC.dark, 0, true); }
    for (const sg of [-1, 1]) { const ca = Math.cos(fa), sa = Math.sin(fa); for (let k = -6; k <= 6; k++) { const t = k / 6 * 13, x = G.mx - G.rx * 1.6 - sa * t, y = G.my - G.ry * 1.6 + ca * t, h = 40 + t * sg * 0.55; fillBox(mb, x, y, fa, -0.5, -1.3, 0.5, 1.3, h - 2.2, h + 2.2, Math.abs(k) === 6 ? FC.dark : FC.white); } }
  }
  F.build3dMain(mbAt);
  F.build3dWires(mbAt); F.build3dChannel(mbAt); F.build3dParked(mbAt); F.build3dParks(mbAt);
  // the fences go in meshes of their own, drawn without shadows (their wire is see-through, FILL.draw)
  F.build3dFences(mbAt);
};
// a bar in 3D between two points (map x, height, map y), r across: arch ribs, truss members, braces
function fillBar(mb, p0, p1, r, col) {
  const d = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], l = Math.hypot(d[0], d[1], d[2]) || 1, u = [d[0] / l, d[1] / l, d[2] / l];
  const up = Math.abs(u[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  let a = [u[1] * up[2] - u[2] * up[1], u[2] * up[0] - u[0] * up[2], u[0] * up[1] - u[1] * up[0]]; const la = Math.hypot(a[0], a[1], a[2]); a = a.map(v => v / la * r);
  const b = [u[1] * a[2] - u[2] * a[1], u[2] * a[0] - u[0] * a[2], u[0] * a[1] - u[1] * a[0]].map(v => v);
  const C = (p, i, j) => [p[0] + a[0] * i + b[0] * j, p[1] + a[1] * i + b[1] * j, p[2] + a[2] * i + b[2] * j];
  const ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let k = 0; k < 4; k++) { const [i0, j0] = ring[k], [i1, j1] = ring[(k + 1) % 4], m = [(i0 + i1) / 2, (j0 + j1) / 2]; quadFacing(mb, C(p0, i0, j0), C(p0, i1, j1), C(p1, i1, j1), C(p1, i0, j0), [a[0] * m[0] + b[0] * m[1], a[1] * m[0] + b[1] * m[1], a[2] * m[0] + b[2] * m[1]], k % 2 ? col : shadeRGB(col, 0.88), 0); }
}
// the main line's structures: its viaducts and embankments, the girder bridges over the highways, the Forest Park
// tunnel's cuttings and portals, the trusses over the water at both ends and the Eads Bridge over the Mississippi
FILL.build3dMain = function (mbAt) {
  const F = FILL, M = F.main; if (!M) return;
  const L = M.line, Z = M.zAt, P = L.pts, N = P.length, hid = i => M.hid[i] === 1;
  const kindAt = s => { for (const u of M.ups) if (s >= u[0] && s <= u[1]) return u[3]; return null; };
  // the deck under the tracks wherever they are up: concrete sides, an underside, a low parapet; on an embankment
  // (low down, away from the water) retaining walls down to the ground instead
  const deckSkip = s => hid(Math.round(s / 10)) || Z(s) < 1 || kindAt(s) === 'river' || kindAt(s) === 'trestle';
  const at = k => s => Z(s) + k;
  fillStrip(mbAt, L, -24, at(-4.5), -24, at(0.2), FC.concD, 0, -1, deckSkip);
  fillStrip(mbAt, L, 24, at(-4.5), 24, at(0.2), FC.concD, 0, 1, deckSkip);
  fillStrip(mbAt, L, -24, at(-4.5), 24, at(-4.5), [110, 108, 102], 0, 0, deckSkip);
  for (const sd of [-1, 1]) { fillStrip(mbAt, L, sd * 24, at(0.2), sd * 24, at(5), FC.conc, 0, sd, deckSkip); fillStrip(mbAt, L, sd * 22.5, at(0.2), sd * 22.5, at(5), FC.conc, 0, -sd, deckSkip); fillStrip(mbAt, L, sd * 22.5, at(5), sd * 24, at(5), FC.conc, 0, 0, deckSkip); }
  const fillSkip = s => deckSkip(s) || Z(s) > 13 || M.wet[clamp(Math.round(s / 10), 0, N - 1)] || (M.road && M.road[clamp(Math.round(s / 10), 0, N - 1)]);
  fillStrip(mbAt, L, -24, () => 0, -24, at(-4.5), [150, 146, 138], 0, -1, fillSkip);
  fillStrip(mbAt, L, 24, () => 0, 24, at(-4.5), [150, 146, 138], 0, 1, fillSkip);
  // the piers under the viaducts
  for (const q of M.piers) { const mb = mbAt(q.x, q.y); fillBox(mb, q.x, q.y, q.a, -5, -20, 5, 20, Math.min(q.wet ? -12 : 0, bedAt(q.x, q.y) - 2), q.z - 4.5, [176, 172, 162]); fillBox(mb, q.x, q.y, q.a, -6, -25, 6, 25, q.z - 9, q.z - 4.5, [160, 156, 148]); }
  // steel plate girders along the spans over the highways and the roads under the line
  for (const u of M.ups) if (u[3] === 'over') {
    const i0 = clamp(Math.floor((u[0] - 30) / 10), 0, N - 1), i1 = clamp(Math.ceil((u[1] + 30) / 10), 0, N - 1);
    for (const sd of [-1, 1]) { fillStrip(mbAt, L, sd * 26, at(-9), sd * 26, at(7), [74, 92, 104], 0, sd, null, i0, i1); fillStrip(mbAt, L, sd * 24.2, at(-9), sd * 24.2, at(7), [64, 80, 92], 0, -sd, null, i0, i1); fillStrip(mbAt, L, sd * 24.2, at(7), sd * 26, at(7), [84, 102, 114], 0, 0, null, i0, i1); }
    for (let i = i0; i <= i1; i += 1) { const q = L.at(L.cum[i]), z = Z(L.cum[i]), nx = -q[3], ny = q[2]; for (const sd of [-1, 1]) mbAt(q[0], q[1]).box(q[0] + nx * sd * 26.4 - 0.7, z - 9, q[1] + ny * sd * 26.4 - 0.7, q[0] + nx * sd * 26.4 + 0.7, z + 7, q[1] + ny * sd * 26.4 + 0.7, [60, 76, 88], 0, 'tb'); }
  }
  // the tunnel's cuttings: concrete walls down each side, a coping along the top, and the portal at the deep end
  const cutSkip = s => hid(Math.round(s / 10)) || Z(s) > -1;
  for (const sd of [-1, 1]) { fillStrip(mbAt, L, sd * 27, at(0), sd * 27, () => 1, [168, 160, 146], 0, -sd, cutSkip); fillStrip(mbAt, L, sd * 27, () => 1, sd * 33, () => 1, FC.conc, 0, 0, cutSkip); fillStrip(mbAt, L, sd * 33, () => 0, sd * 33, () => 1, FC.concD, 0, sd, cutSkip); }
  fillStrip(mbAt, L, -27, at(0), -24, at(0), [96, 92, 86], 0, 0, cutSkip); fillStrip(mbAt, L, 24, at(0), 27, at(0), [96, 92, 86], 0, 0, cutSkip);
  for (const [s, dir] of [[F.tunnel.p0 + 20, 1], [F.tunnel.p1 - 20, -1]]) {
    // (a stone portal: the face across the cutting, a dark arched mouth, a cornice with the year on it)
    const q = L.at(s), a = Math.atan2(q[3], q[2]), z = Z(s), mb = mbAt(q[0], q[1]), stone = [158, 140, 118];
    fillBox(mb, q[0], q[1], a, dir * 2, -34, dir * 10, 34, z, 6, stone);
    fillBox(mb, q[0], q[1], a, dir * 1.4, -19, dir * 2.2, 19, z, z + 40, FC.dark);
    for (let k = 0; k < 8; k++) { const t0 = k / 8 * Math.PI, t1 = (k + 1) / 8 * Math.PI; fillBox(mb, q[0], q[1], a, dir * 1.2, -Math.cos(t0) * 21 - 2, dir * 2.4, -Math.cos(t0) * 21 + 2, z + 40 + Math.sin(t0) * 10, z + 44 + Math.sin(t0) * 10, [176, 160, 136]); void t1; }
    fillBox(mb, q[0], q[1], a, dir * 0.6, -36, dir * 11, 36, 3, 8, [176, 160, 136]);
  }
  // the trusses over the water at the ends: steel through-trusses on concrete piers, 160 a span
  for (const u of M.ups) if (u[3] === 'trestle') F.build3dTruss(mbAt, u[0] + 40, u[1] - 40);
  for (const u of M.ups) if (u[3] === 'river') F.build3dEads(mbAt, u[0], u[1]);
};
// a run of Pratt through-trusses from s0 to s1 along the main line (hidden stretches left out)
FILL.build3dTruss = function (mbAt, s0, s1) {
  const M = FILL.main, L = M.line, Z = M.zAt, col = [70, 86, 84], span = 160, n = Math.max(1, Math.round((s1 - s0) / span)), sp = (s1 - s0) / n;
  for (let k = 0; k < n; k++) {
    const a = s0 + k * sp, b = a + sp;
    const pt = (s, o, h) => { const q = L.at(s), nx = -q[3], ny = q[2]; return [q[0] + nx * o, Z(s) + h, q[1] + ny * o]; };
    if (L.at(a)[0] < 0 || L.at(b)[0] > WORLD || L.at(b)[0] < 0 || L.at(a)[0] > WORLD) continue;
    const mb = mbAt(...[L.at(a + sp / 2)[0], L.at(a + sp / 2)[1]]), panels = 5, ps = sp / panels;
    for (const sd of [-1, 1]) {
      const o = sd * 23;
      fillBar(mb, pt(a, o, 0), pt(b, o, 0), 1.6, col);
      fillBar(mb, pt(a + ps, o, 34), pt(b - ps, o, 34), 1.8, col);
      fillBar(mb, pt(a, o, 0), pt(a + ps, o, 34), 1.6, col); fillBar(mb, pt(b, o, 0), pt(b - ps, o, 34), 1.6, col);
      for (let j = 1; j < panels; j++) { const s = a + j * ps; fillBar(mb, pt(s, o, 0), pt(s, o, 34), 1.1, col); fillBar(mb, pt(s, o, 34), pt(j < panels / 2 ? s + ps : s - ps, o, 0), 0.9, col); }
    }
    for (let j = 1; j < panels; j++) { const s = a + j * ps; fillBar(mb, pt(s, -23, 34), pt(s, 23, 34), 0.9, col); fillBar(mb, pt(s, -23, -1), pt(s, 23, -1), 1.2, col); }
    fillBar(mb, pt(a + ps, -23, 30), pt(a + ps, 23, 30), 1.4, col); fillBar(mb, pt(b - ps, -23, 30), pt(b - ps, 23, 30), 1.4, col);
    fillStrip(mbAt, L, -23, s => Z(s) - 1.5, 23, s => Z(s) - 1.5, [70, 72, 70], 0, 0, null, clamp(Math.floor(a / 10), 0, L.pts.length - 1), clamp(Math.ceil(b / 10), 0, L.pts.length - 1));
    const q = L.at(a), ang = Math.atan2(q[3], q[2]); fillBox(mbAt(q[0], q[1]), q[0], q[1], ang, -7, -28, 7, 28, Math.min(-14, bedAt(q[0], q[1]) - 2), Z(a) - 2, [170, 166, 156]); // (down to the river's bed, 02c_river.js)
  }
};
// the Eads Bridge (1874, the first steel arch bridge in the world): three ribbed steel arches on granite piers,
// the railway on the lower deck inside the arches, the road on top. s0 to s1: the stretch of the main line over
// the river (with its approaches)
FILL.build3dEads = function (mbAt, s0, s1) {
  const M = FILL.main, L = M.line, Z = M.zAt, A0 = s0 + 62, A1 = s1 - 62, sp = (A1 - A0) / 3, zr = Z((A0 + A1) / 2), zu = zr + 52;
  const pt = (s, o, h) => { const q = L.at(s), nx = -q[3], ny = q[2]; return [q[0] + nx * o, h, q[1] + ny * o]; };
  const steel = [66, 78, 86], granite = [176, 164, 150], base = [138, 130, 120];
  // the piers and abutments: granite, wider at the waterline, rising past the road deck with a cornice
  for (let k = 0; k <= 3; k++) {
    const s = A0 + k * sp, q = L.at(s), a = Math.atan2(q[3], q[2]), mb = mbAt(q[0], q[1]), end = k === 0 || k === 3, w = end ? 42 : 36;
    fillBox(mb, q[0], q[1], a, -w * 0.7, -44, w * 0.7, 44, Math.min(-14, bedAt(q[0], q[1]) - 2), 4, base); // (on the river's bed)
    fillBox(mb, q[0], q[1], a, -w / 2, -38, w / 2, 38, 4, zu + 6, granite);
    fillBox(mb, q[0], q[1], a, -w / 2 - 2, -40, w / 2 + 2, 40, zu + 6, zu + 9, [190, 180, 166]);
    for (const sd of [-1, 1]) fillBox(mb, q[0], q[1], a, -w / 2 + 3, sd * 38 - 0.6, w / 2 - 3, sd * 38 + 0.6, 10, zu, [160, 150, 138]); // (the ashlar's courses, a shallow band)
    // (the arched openings through the pier for the railway: dark)
    fillBox(mb, q[0], q[1], a, -w / 2 - 0.3, -20, w / 2 + 0.3, 20, zr - 2, zr + 48, [40, 38, 36]);
  }
  // each span: four ribs (two each side), each an upper and a lower tube braced by a lattice, rising from the
  // piers to just under the railway deck; spandrel posts up from the ribs to the deck
  for (let k = 0; k < 3; k++) {
    const a = A0 + k * sp + 20, b = A0 + (k + 1) * sp - 20, mb = mbAt(...[L.at((a + b) / 2)[0], L.at((a + b) / 2)[1]]), n = 18;
    const arc = (t, h0, h1) => h0 + (h1 - h0) * (1 - (2 * t - 1) * (2 * t - 1));
    for (const o of [-25, -19, 19, 25]) {
      let pu = null, pl = null;
      for (let j = 0; j <= n; j++) {
        const t = j / n, s = a + (b - a) * t, u = pt(s, o, arc(t, 12, zr - 4)), l = pt(s, o, arc(t, 4, zr - 11));
        if (pu) { fillBar(mb, pu, u, 1.5, steel); fillBar(mb, pl, l, 1.5, steel); fillBar(mb, j % 2 ? pu : pl, j % 2 ? l : u, 0.6, steel); }
        fillBar(mb, u, l, 0.6, steel);
        if (j % 2 === 0 && j > 0 && j < n && zr - u[1] > 3) fillBar(mb, u, [u[0], zr - 1, u[2]], 0.8, steel);
        pu = u; pl = l;
      }
    }
    for (let j = 2; j < n; j += 3) { const t = j / n, s = a + (b - a) * t, h = arc(t, 8, zr - 7); fillBar(mb, pt(s, -25, h), pt(s, 25, h), 0.8, steel); }
  }
  // the railway deck: steel floor beams under the ballast, and the road deck above on iron posts with a
  // balustrade, old lamp posts, asphalt between
  const i0 = clamp(Math.floor((A0 - 10) / 10), 0, L.pts.length - 1), i1 = clamp(Math.ceil((A1 + 10) / 10), 0, L.pts.length - 1);
  fillStrip(mbAt, L, -27, s => Z(s) - 2, 27, s => Z(s) - 2, [70, 74, 76], 0, 0, null, i0, i1);
  for (const sd of [-1, 1]) fillStrip(mbAt, L, sd * 27, s => Z(s) - 6, sd * 27, s => Z(s) - 0.5, steel, 0, sd, null, i0, i1);
  fillStrip(mbAt, L, -30, () => zu, 30, () => zu, [74, 76, 80], 0, 0, null, i0, i1);
  fillStrip(mbAt, L, -30, () => zu - 3, 30, () => zu - 3, [100, 96, 90], 0, 0, null, i0, i1);
  for (const sd of [-1, 1]) {
    fillStrip(mbAt, L, sd * 30, () => zu - 3, sd * 30, () => zu + 7, [150, 140, 126], 0, sd, null, i0, i1);
    fillStrip(mbAt, L, sd * 28.5, () => zu, sd * 28.5, () => zu + 7, [150, 140, 126], 0, -sd, null, i0, i1);
    fillStrip(mbAt, L, sd * 28.5, () => zu + 7, sd * 30, () => zu + 7, [168, 158, 144], 0, 0, null, i0, i1);
    fillStrip(mbAt, L, sd * 6, () => zu + 0.1, sd * 6.8, () => zu + 0.1, [220, 190, 60], 0, 0, null, i0, i1);
  }
  for (let s = A0 + 4; s <= A1 - 4; s += 22) for (const sd of [-1, 1]) { const p = pt(s, sd * 26, 0); mbAt(p[0], p[2]).box(p[0] - 0.9, Z(s), p[2] - 0.9, p[0] + 0.9, zu - 3, p[2] + 0.9, steel, 0, 'tb'); }
  for (let s = A0 + 20; s <= A1 - 20; s += 66) for (const sd of [-1, 1]) {
    const p = pt(s, sd * 29.2, 0), mb = mbAt(p[0], p[2]);
    mb.cyl(p[0], zu + 7, p[2], 0.8, 18, 'y', 6, [30, 32, 30], 0, false); mb.ball(p[0], zu + 27, p[2], 2.4, 2.4, 2.4, [255, 240, 200], 5);
  }
};
// MetroLink's overhead wires on poles along the south side of its track, the stations, the signals
FILL.build3dWires = function (mbAt) {
  const F = FILL, ML = F.corridor.ML, tr0 = F.tracks[0];
  const xingAt = s => F.xings.some(S => S.tracks.some(q => q.tr === tr0 && Math.abs(q.s - s) < S.half + S.walk + 30));
  const poles = [];
  for (let s = 20; s < ML.L - 10; s += 62) { if (xingAt(s)) continue; poles.push(s); }
  let prev = null;
  for (const s of poles) {
    const q = ML.at(s), a = Math.atan2(q[3], q[2]), nx = -q[3], ny = q[2], px = q[0] + nx * 25, py = q[1] + ny * 25, mb = mbAt(px, py);
    mb.cyl(px, 0, py, 1.6, 64, 'y', 6, FC.pole, 0, true);
    // (the cantilever: a tube out over the track, a stay from the pole's top, and the wire's holder)
    segBox(mb, px, py, q[0] - nx * 2, q[1] - ny * 2, 0.6, 56, 57.4, FC.pole);
    segBox(mb, px, py, q[0] + nx * 2, q[1] + ny * 2, 0.5, 62, 63, FC.pole);
    mb.box(q[0] - 0.8, 49.5, q[1] - 0.8, q[0] + 0.8, 57, q[1] + 0.8, FC.pole, 0);
    if (prev) {
      segBox(mbAt(prev[0], prev[1]), prev[0], prev[1], q[0], q[1], 0.35, 49.2, 50, FC.wire);
      segBox(mbAt(prev[0], prev[1]), prev[0], prev[1], q[0], q[1], 0.35, 56.2, 57, FC.wire);
    }
    prev = [q[0], q[1]]; void a;
  }
  // the station platforms: a concrete deck along the track's south side with a canopy and a name board
  for (const S of F.STATIONS) {
    const s0 = fillSAtX(ML, S.x0), s1 = fillSAtX(ML, S.x1), i0 = ML.cum.findIndex(c => c >= s0), i1 = ML.cum.findIndex(c => c >= s1);
    fillStrip(mbAt, ML, 18.5, 9, 44, 9, FC.plat, 0, 0, null, i0, i1);
    fillStrip(mbAt, ML, 18.5, 9, 21, 9.05, FC.yellow, 0, 0, null, i0, i1);
    fillStrip(mbAt, ML, 18.5, 0, 18.5, 9, FC.concD, 0, -1, null, i0, i1);
    fillStrip(mbAt, ML, 44, 0, 44, 9, FC.concD, 0, 1, null, i0, i1);
    for (let s = s0 + 30; s < s1 - 20; s += 70) {
      const q = ML.at(s), nx = -q[3], ny = q[2], a = Math.atan2(q[3], q[2]), mb = mbAt(q[0], q[1]);
      for (const o of [30]) mb.cyl(q[0] + nx * o, 9, q[1] + ny * o, 1.4, 25, 'y', 6, FC.steel, 0, false);
      fillBox(mb, q[0] + nx * 32, q[1] + ny * 32, a, -36, -12, 36, 12, 34, 36.5, [70, 92, 128]);
      // (a bench under every other bay)
      if (Math.round((s - s0) / 70) % 2) { fillBox(mb, q[0] + nx * 38, q[1] + ny * 38, a, -10, -2.5, 10, 2.5, 13, 14.2, [150, 70, 40]); fillBox(mb, q[0] + nx * 40, q[1] + ny * 40, a, -10, -0.6, 10, 0.6, 14, 19, [150, 70, 40]); fillBox(mb, q[0] + nx * 38, q[1] + ny * 38, a, -9, -2, -8, 2, 9, 13, FC.steel); fillBox(mb, q[0] + nx * 38, q[1] + ny * 38, a, 8, -2, 9, 2, 9, 13, FC.steel); }
    }
    // the name boards (MetroLink red and blue) at each end of the canopy
    for (const s of [s0 + 60, s1 - 60]) {
      const q = ML.at(s), nx = -q[3], ny = q[2], a = Math.atan2(q[3], q[2]), mb = mbAt(q[0], q[1]);
      mb.cyl(q[0] + nx * 40, 9, q[1] + ny * 40, 1, 20, 'y', 6, FC.steel, 0, false);
      fillBox(mb, q[0] + nx * 40, q[1] + ny * 40, a, -16, -0.8, 16, 0.8, 24, 31, [32, 70, 150]);
      fillBox(mb, q[0] + nx * 40, q[1] + ny * 40, a, -16.2, -1, 16.2, 1, 29, 31.3, [200, 40, 46]);
      if (S.slot !== undefined) F.signFace(mb, q[0] + nx * 40, q[1] + ny * 40, a, 15, 24.6, 28.6, S.slot);
    }
  }
  // signals: a mast with a three-light head beside the freight main at each end of the yard and by Grand
  const FR = F.corridor.FR;
  for (const x of [27500, 28700, 30600]) {
    const s = fillSAtX(FR, x), q = FR.at(s), nx = -q[3], ny = q[2], px = q[0] - nx * 26, py = q[1] - ny * 26, mb = mbAt(px, py), a = Math.atan2(q[3], q[2]);
    mb.cyl(px, 0, py, 1.3, 40, 'y', 6, FC.dark, 0, true);
    fillBox(mb, px, py, a, -2.4, -3, 2.4, 3, 30, 46, FC.dark);
    fillBox(mb, px, py, a, -3.2, -4.5, -2.4, 4.5, 29, 47, FC.dark);
    [[44, [60, 230, 90]], [39, [255, 200, 40]], [34, [255, 40, 30]]].forEach(([y, c], k) => { const on = k === (x === 28700 ? 2 : 0); fillBox(mb, px, py, a, -3.6, -1.6, -3.2, 1.6, y - 1.6, y + 1.6, on ? c : shadeRGB(c, 0.25), on ? 2 : 0); });
  }
};
// the drainage channel: concrete floor with a thin stream down the middle, sloped concrete sides stained dark
// where the water reaches, a kerb along the top, the culvert headwalls at both ends, the maintenance ramp, and
// the two bridges of the park road
FILL.build3dChannel = function (mbAt) {
  const F = FILL, C = F.chan; if (!C) return;
  const L = C.line, D = C.DEPTH, r = C.RAMP, onRamp = s => s > r[0] && s < r[1];
  const panel = (a, b) => i => (Math.floor(i / 4) % 2 ? a : b);
  fillStrip(mbAt, L, -C.FLOOR, -D, C.FLOOR, -D, panel(FC.concD, shadeRGB(FC.concD, 0.96)), 0, 0);
  fillStrip(mbAt, L, -5, -D + 0.5, 5, -D + 0.5, [58, 74, 68], 3, 0);
  fillStrip(mbAt, L, -9, -D + 0.25, 9, -D + 0.25, [96, 102, 84], 0, 0); // (the green-brown slime either side of the stream)
  for (const sd of [1, -1]) {
    const east = sd < 0, skip = east ? onRamp : null;
    // (the slope in two bands: stained low down, clean concrete above; joints every 40)
    const lo = -D + 7, oLo = sd * (C.FLOOR + (C.TOP - C.FLOOR) * 7 / D);
    fillStrip(mbAt, L, sd * C.FLOOR, -D, oLo, lo, panel(FC.concStain, shadeRGB(FC.concStain, 0.95)), 0, -sd, skip);
    fillStrip(mbAt, L, oLo, lo, sd * C.TOP, 0, panel(FC.conc, shadeRGB(FC.conc, 0.95)), 0, -sd, skip);
    // the kerb along the top
    fillStrip(mbAt, L, sd * C.TOP, 1.4, sd * (C.TOP + 6), 1.4, FC.conc, 0, 0);
    fillStrip(mbAt, L, sd * C.TOP, -1, sd * C.TOP, 1.4, FC.concD, 0, -sd);
    fillStrip(mbAt, L, sd * (C.TOP + 6), 0, sd * (C.TOP + 6), 1.4, FC.concD, 0, sd);
  }
  // the maintenance ramp: a sloping concrete lane down the east side, with a wall where it cuts into the bank
  const rz = s => -D * clamp((s - r[0]) / (r[1] - r[0]), 0, 1), i0 = L.cum.findIndex(c => c >= r[0]) - 1, i1 = L.cum.findIndex(c => c >= r[1]);
  fillStrip(mbAt, L, -C.FLOOR, rz, -C.TOP, rz, [160, 156, 148], 0, 0, null, i0, i1);
  fillStrip(mbAt, L, -C.FLOOR, -D, -C.FLOOR, rz, FC.concD, 0, 1, null, i0, i1);
  fillStrip(mbAt, L, -C.TOP, rz, -C.TOP, 0, FC.concD, 0, 1, null, i0, i1);
  // the headwalls: a concrete face across each end with two dark box culverts at the bottom and wing walls,
  // a pipe railing along the top
  [[2, 1], [L.L - 2, -1]].forEach(([s, dir]) => {
    const q = L.at(s), a = Math.atan2(q[3], q[2]), mb = mbAt(q[0], q[1]), w = C.TOP + 14;
    fillBox(mb, q[0], q[1], a, -10 * dir - 5, -w, -10 * dir + 5, w, -D, 4, FC.conc);
    for (const z of [-15, 15]) fillBox(mb, q[0], q[1], a, -10 * dir + 5.2 * dir - 0.3, z - 12, -10 * dir + 5.2 * dir + 0.3, z + 12, -D, -D + 15, FC.dark);
    for (const sd of [1, -1]) fillBox(mb, q[0] + Math.cos(a) * 8 * dir - Math.sin(a) * sd * (C.TOP - 6), q[1] + Math.sin(a) * 8 * dir + Math.cos(a) * sd * (C.TOP - 6), a + sd * dir * 0.5, -14, -3, 14, 3, -D * 0.6, 3, FC.conc);
    fillBox(mb, q[0], q[1], a, -10 * dir - 1, -w, -10 * dir + 1, w, 13, 14.5, FC.steel);
    for (let z = -w; z <= w; z += 16) fillBox(mb, q[0], q[1], a, -10 * dir - 0.8, z - 0.8, -10 * dir + 0.8, z + 0.8, 4, 14, FC.steel);
  });
  // the bridges: concrete beams along both edges of the road, a deck underside, parapets with a rail
  for (const b of F.bridges) {
    const ex = b.x + b.dx * b.span, ey = b.y + b.dy * b.span, sx = b.x - b.dx * b.span, sy = b.y - b.dy * b.span, mb = mbAt(b.x, b.y);
    for (const sd of [1, -1]) {
      const ox = -b.dy * sd * b.half, oy = b.dx * sd * b.half;
      segBox(mb, sx + ox, sy + oy, ex + ox, ey + oy, 3.5, -8, 1, FC.concD);
      segBox(mb, sx + ox * 0.96, sy + oy * 0.96, ex + ox * 0.96, ey + oy * 0.96, 2.5, 1, 8, FC.conc);
      segBox(mb, sx + ox * 0.96, sy + oy * 0.96, ex + ox * 0.96, ey + oy * 0.96, 1.2, 8, 12, [64, 84, 70]);
      for (let k = -1; k <= 1; k += 2) segBox(mb, b.x + ox * 0.96 + b.dx * (b.span + 4) * k, b.y + oy * 0.96 + b.dy * (b.span + 4) * k, b.x + ox * 0.96 + b.dx * (b.span - 6) * k, b.y + oy * 0.96 + b.dy * (b.span - 6) * k, 4, 0, 14, FC.conc);
    }
    const n = [-b.dy * b.half, b.dx * b.half];
    quadFacing(mb, [sx + n[0], -7.5, sy + n[1]], [ex + n[0], -7.5, ey + n[1]], [ex - n[0], -7.5, ey - n[1]], [sx - n[0], -7.5, sy - n[1]], [0, -1, 0], [120, 118, 110], 0);
  }
};
// a rail car's model, at the origin: X forward, Y up (the rail top is at 5), Z to the right. kind: one of
// FILL.CARS; paint picks its colours
function fillCarModel(mb, kind, seed) {
  const len = FILL.CARS[kind], h = len / 2, B = (x0, y0, z0, x1, y1, z1, c, m) => mb.box(x0, y0, z0, x1, y1, z1, c, m || 0);
  const wheelR = 4.6, truck = (x) => {
    // a two-axle truck: side frames, springs, wheels on their axles
    for (const sd of [-1, 1]) { B(x - 13, 6.5, sd * 9 - 1.4, x + 13, 11, sd * 9 + 1.4, [40, 40, 40]); B(x - 3, 8, sd * 9 - 1.8, x + 3, 13, sd * 9 + 1.8, [54, 54, 52]); }
    for (const ax of [-8.5, 8.5]) { mb.cyl(x + ax, 5 + wheelR - 0.2, -8.6, wheelR, 3, 'z', 10, [52, 48, 46], 0, true); mb.cyl(x + ax, 5 + wheelR - 0.2, 5.6, wheelR, 3, 'z', 10, [52, 48, 46], 0, true); B(x + ax - 1, 8.6, -7, x + ax + 1, 10.4, 7, [40, 40, 40]); }
    B(x - 4, 11, -9, x + 4, 14, 9, [44, 44, 44]);
  };
  const coupler = sx => { B(sx * h - (sx > 0 ? 0 : -0), 11, -1.6, sx * (h + 4), 14, 1.6, [46, 46, 46]); B(sx * (h + 3), 10, -2.6, sx * (h + 5.5), 15, 2.6, [56, 56, 56]); };
  if (kind === 'lrv') {
    // MetroLink's light rail car (Siemens SD-460): white with the red and blue stripes, a sloped cab at each end,
    // one pantograph on the roof
    const W = 13.2, Wt = [238, 238, 234], red = [196, 36, 42], blue = [30, 60, 140];
    B(-h + 10, 9, -W, h - 10, 22, W, Wt); B(-h + 10, 22, -W, h - 10, 24.5, W, blue); B(-h + 10, 24.5, -W, h - 10, 26, W, red);
    B(-h + 10, 26, -W + 0.2, h - 10, 40, W - 0.2, [60, 70, 80], 3); // (the window band)
    for (let x = -h + 22; x < h - 20; x += 23) B(x - 1.2, 26, -W, x + 1.2, 40, W, Wt);
    B(-h + 10, 40, -W, h - 10, 46, W, Wt); B(-h + 14, 46, -W + 2, h - 14, 47.5, W - 2, [205, 205, 200]);
    for (const sd of [-1, 1]) {
      // the ends: a sloping windscreen over a nose, lamps, the destination sign over the glass
      const x0 = sd * (h - 10), x1 = sd * h;
      fillHull(mb, [[x0, 9, W], [x0, 9, -W], [x1 - sd * 1, 9, -W + 2], [x1 - sd * 1, 9, W - 2]].map(p => sd > 0 ? p : [p[0], p[1], -p[2]]), [[x0, 26, W], [x0, 26, -W], [x1, 26, -W + 2], [x1, 26, W - 2]].map(p => sd > 0 ? p : [p[0], p[1], -p[2]]), [Wt, Wt, Wt, Wt, Wt], [0, 0, 0, 0, 0]);
      fillHull(mb, [[x0, 26, W], [x0, 26, -W], [x1, 26, -W + 2], [x1, 26, W - 2]].map(p => sd > 0 ? p : [p[0], p[1], -p[2]]), [[x0, 44, W], [x0, 44, -W], [x1 - sd * 5, 44, -W + 2], [x1 - sd * 5, 44, W - 2]].map(p => sd > 0 ? p : [p[0], p[1], -p[2]]), [[50, 60, 70], [50, 60, 70], [50, 60, 70], [50, 60, 70], Wt], [3, 3, 3, 3, 0]);
      B(Math.min(x1 - sd * 5.5, x1 - sd * 4) - 0.6, 41, -7, Math.max(x1 - sd * 5.5, x1 - sd * 4) + 0.6, 43.5, 7, [255, 170, 40], 16);
      B(x1 - sd * 1.6 - 0.8, 14, -10, x1 - sd * 1.6 + 0.8, 17, -6, [255, 255, 240], sd > 0 ? 5 : 6); B(x1 - sd * 1.6 - 0.8, 14, 6, x1 - sd * 1.6 + 0.8, 17, 10, [255, 255, 240], sd > 0 ? 5 : 6);
      B(x1 - sd * 2 - 0.5, 22, -W + 1, x1 - sd * 2 + 0.5, 26, W - 1, sd > 0 ? blue : red);
    }
    // the interior's light at night through the glass, and the doors (two pairs a side)
    B(-h + 12, 27, -W + 1.5, h - 12, 39, W - 1.5, [150, 140, 110], 2);
    for (const x of [-h * 0.5, h * 0.5]) for (const sd of [-1, 1]) B(x - 9, 10, sd * W - 0.4, x + 9, 39, sd * W + 0.4, [215, 215, 210]);
    // the pantograph (folded diamond arms up to the wire), roof boxes
    B(-30, 46, -6, -10, 50, 6, [150, 150, 150]); B(14, 46, -8, 40, 49, 8, [150, 150, 150]);
    for (const sd of [-1, 1]) { segBoxY(mb, -6, 47.5, sd * 4, 2, 53, sd * 4, 0.5, [60, 60, 60]); segBoxY(mb, 2, 53, sd * 4, -4, 58, sd * 4, 0.5, [60, 60, 60]); }
    B(-9, 57.6, -9, 1, 58.6, 9, [80, 80, 80]);
    for (const x of [-h * 0.62, 0, h * 0.62]) truck(x);
    B(-h + 12, 7, -W + 1, h - 12, 9, W - 1, [60, 60, 62]);
    return;
  }
  truck(-h * 0.7); truck(h * 0.7); coupler(1); coupler(-1);
  // the underframe: a centre sill and side sills
  B(-h, 14, -2.5, h, 17, 2.5, [42, 40, 38]);
  const pal = [[[128, 52, 38], [104, 42, 32]], [[60, 78, 112], [48, 62, 90]], [[176, 150, 80], [150, 128, 70]], [[94, 96, 92], [76, 78, 74]], [[150, 64, 40], [120, 52, 34]]][seed % 5];
  if (kind === 'loco') {
    // a four-axle road switcher (EMD GP38-2) in Union Pacific's colours: yellow body, grey hood top, red stripe
    const yel = [238, 186, 40], gry = [150, 152, 150], red = [180, 40, 34], frame = [36, 36, 36];
    B(-h, 15, -15.4, h, 19, 15.4, frame);
    B(-h + 6, 19, -10.4, h * 0.34, 41, 10.4, yel); B(-h + 6, 41, -9.4, h * 0.34, 44, 9.4, gry);
    B(-h + 6, 19.5, -10.6, h * 0.34, 21, 10.6, red);
    // (radiator grilles and fans at the rear of the hood, louvred doors along it)
    for (const sd of [-1, 1]) for (let x = -h + 14; x < h * 0.3; x += 13) B(x, 23, sd * 10.4 - 0.3, x + 10, 37, sd * 10.4 + 0.3, shadeRGB(yel, 0.84));
    for (const x of [-h + 18, -h + 36, -h + 54]) mb.cyl(x, 44, 0, 6.5, 1.5, 'y', 10, [60, 60, 60], 0, true);
    B(-h + 10, 44, -4, -h + 22, 47, 4, [70, 70, 70]);
    // the cab: tall and full width, windows all round, then the short hood with the headlight
    const cx0 = h * 0.34, cx1 = h * 0.64;
    B(cx0, 19, -15, cx1, 52, 15, yel); B(cx0 - 1, 52, -15.6, cx1 + 1, 54, 15.6, gry);
    B(cx0 + 2, 38, -15.2, cx1 - 3, 48, 15.2, [40, 48, 56], 3); B(cx1 - 0.2, 38, -12, cx1 + 0.3, 48, 12, [40, 48, 56], 3); B(cx0 - 0.3, 41, -12, cx0 + 0.2, 48, 12, [40, 48, 56], 3);
    B(cx0, 19.5, -15.2, cx1, 21, 15.2, red);
    B(cx1, 19, -10.4, h - 6, 38, 10.4, yel); B(cx1, 38, -9.4, h - 6, 40, 9.4, gry);
    B(h - 6.4, 31, -3, h - 5.8, 35, 3, [255, 250, 230], 5); B(-h + 5.6, 36, -3, -h + 6.2, 40, 3, [255, 250, 230], 5);
    B(h - 6.6, 22, -8, h - 6, 25, -5, [255, 60, 40], 6); B(h - 6.6, 22, 5, h - 6, 25, 8, [255, 60, 40], 6);
    // the fuel tank between the trucks, the pilots and steps at the ends, handrails along the walkways
    B(-h * 0.42, 7, -11, h * 0.3, 15, 11, [42, 42, 42]);
    for (const sd of [-1, 1]) { B(sd * h - (sd > 0 ? 2 : -2) * 0, 9, -15, sd * (h - 2), 15, 15, frame); B(sd * (h - 1), 7, -13, sd * (h + 1.5), 12, 13, yel); }
    for (const sd of [-1, 1]) { B(-h + 2, 28, sd * 14.6 - 0.4, cx0, 29, sd * 14.6 + 0.4, yel); for (let x = -h + 4; x < cx0; x += 30) B(x - 0.5, 19, sd * 14.6 - 0.4, x + 0.5, 28, sd * 14.6 + 0.4, yel); }
    return;
  }
  if (kind === 'box') {
    // a 50-foot boxcar: ribbed steel sides, a sliding door in the middle, a gently peaked roof
    const [c, d] = pal;
    B(-h, 17, -15.5, h, 46, 15.5, c);
    for (const sd of [-1, 1]) {
      for (let x = -h + 6; x < h - 4; x += 11) if (Math.abs(x) > 24) B(x - 1, 17, sd * 15.5 - 0.6, x + 1, 46, sd * 15.5 + 0.6, d);
      B(-20, 18, sd * 15.5 - 0.8, 20, 45, sd * 15.5 + 0.8, d); B(-21, 45, sd * 15.5 - 1.4, 21, 46.5, sd * 15.5 + 1.4, [60, 60, 60]); B(-21, 16.5, sd * 15.5 - 1.4, 21, 18, sd * 15.5 + 1.4, [60, 60, 60]);
      B(-1.5, 24, sd * 16.3 - 0.4, 1.5, 38, sd * 16.3 + 0.4, [60, 60, 60]);
      B(-h + 14, 30, sd * 16.2 - 0.1, -h + 40, 36, sd * 16.2 + 0.1, [235, 235, 225]); // (its reporting marks, a pale patch)
    }
    fillHull(mb, [[-h, 46, -15.5], [h, 46, -15.5], [h, 46, 0], [-h, 46, 0]], [[-h, 46, -15.5], [h, 46, -15.5], [h, 49, 0], [-h, 49, 0]], [d, d, d, d, d], [0, 0, 0, 0, 0]);
    fillHull(mb, [[-h, 46, 0], [h, 46, 0], [h, 46, 15.5], [-h, 46, 15.5]], [[-h, 49, 0], [h, 49, 0], [h, 46, 15.5], [-h, 46, 15.5]], [d, d, d, d, d], [0, 0, 0, 0, 0]);
    for (const sd of [-1, 1]) for (let y = 20; y < 46; y += 6) B(sd * h - 0.6, y, -13, sd * h + 0.6, y + 1.2, 13, d);
    return;
  }
  if (kind === 'hopper') {
    // a covered hopper (grain): a tall body over three hopper bays that slope down between the trucks
    const c = seed % 2 ? [196, 190, 176] : [150, 160, 166], d = shadeRGB(c, 0.82);
    B(-h + 8, 24, -15, h - 8, 46, 15, c);
    for (const sd of [-1, 1]) for (let x = -h + 12; x < h - 8; x += 9) B(x - 0.7, 24, sd * 15 - 0.6, x + 0.7, 46, sd * 15 + 0.6, d);
    for (const x of [-h * 0.42, 0, h * 0.42]) fillHull(mb, [[x - 22, 24, -14], [x + 22, 24, -14], [x + 22, 24, 14], [x - 22, 24, 14]], [[x - 22, 24, -14], [x + 22, 24, -14], [x + 22, 24, 14], [x - 22, 24, 14]].map(p => [p[0] * 0.5 + x * 0.5, 8, p[2] * 0.8]), [d, d, d, d, d], [0, 0, 0, 0, 0]);
    for (const sd of [-1, 1]) fillHull(mb, [[sd * (h - 8), 24, -15], [sd * h, 18, -15], [sd * h, 18, 15], [sd * (h - 8), 24, 15]], [[sd * (h - 8), 46, -15], [sd * (h - 2), 46, -15], [sd * (h - 2), 46, 15], [sd * (h - 8), 46, 15]], [d, d, d, d, c], [0, 0, 0, 0, 0]);
    B(-h + 8, 46, -4, h - 8, 48, 4, d); B(-h + 4, 46, -15, h - 4, 46.6, 15, shadeRGB(c, 0.92));
    return;
  }
  if (kind === 'tank') {
    // a tank car: a long cylinder on its sills with a walkway and dome on top
    const c = seed % 3 ? [30, 30, 32] : [214, 214, 208], d = shadeRGB(c, 0.8), R = 14, y = 32;
    for (let k = 0; k < 16; k++) {
      const a0 = k / 16 * TAU, a1 = (k + 1) / 16 * TAU, p = (a, x) => [x, y + Math.sin(a) * R, Math.cos(a) * R];
      quadFacing(mb, p(a0, -h + 8), p(a1, -h + 8), p(a1, h - 8), p(a0, h - 8), [0, Math.sin((a0 + a1) / 2), Math.cos((a0 + a1) / 2)], k % 2 ? c : shadeRGB(c, 0.96), 0);
      for (const sd of [-1, 1]) { const q = (a, f, x) => [x, y + Math.sin(a) * R * f, Math.cos(a) * R * f]; quadFacing(mb, q(a0, 1, sd * (h - 8)), q(a1, 1, sd * (h - 8)), q(a1, 0.6, sd * (h - 3)), q(a0, 0.6, sd * (h - 3)), [sd, 0, 0], d, 0); mb.tri(q(a0, 0.6, sd * (h - 3)), q(a1, 0.6, sd * (h - 3)), [sd * (h - 1), y, 0], d, 0); mb.tri(q(a1, 0.6, sd * (h - 3)), q(a0, 0.6, sd * (h - 3)), [sd * (h - 1), y, 0], d, 0); }
    }
    B(-h + 4, 16, -12, h - 4, 19, 12, [40, 40, 40]);
    mb.cyl(0, y + R - 1, 0, 6, 5, 'y', 10, d, 0, true);
    B(-14, y + R + 1, -8, 14, y + R + 1.6, 8, [70, 70, 70]);
    for (const sd of [-1, 1]) B(-h + 10, y - 2, sd * (R + 0.2) - 0.4, h - 10, y - 1, sd * (R + 0.2) + 0.4, [235, 120, 40]);
    return;
  }
  if (kind === 'gondola') {
    // an open-topped gondola loaded with scrap steel
    const c = pal[0], d = pal[1];
    B(-h, 17, -15.5, h, 32, -13.5, c); B(-h, 17, 13.5, h, 32, 15.5, c); B(-h, 17, -15.5, -h + 2, 32, 15.5, c); B(h - 2, 17, -15.5, h, 32, 15.5, c);
    B(-h + 2, 17, -13.5, h - 2, 19, 13.5, d);
    for (const sd of [-1, 1]) for (let x = -h + 6; x < h; x += 10) B(x - 0.8, 17, sd * 15.8 - 0.5, x + 0.8, 32, sd * 15.8 + 0.5, d);
    for (let k = 0; k < 18; k++) { const x = -h + 10 + (k * 37 % (len - 20)), z = ((k * 13) % 20) - 10, s = 4 + k % 5; mb.box(x - s, 19, z - s * 0.7, x + s, 27 + (k % 4) * 2, z + s * 0.7, k % 3 ? [92, 66, 50] : [70, 60, 56], 0); }
  }
}
// an eight-corner solid (b: bottom corners, t: top corners, in order round it), each face turned to face out
// from its middle, whichever way round the corners were given
function fillHull(mb, b, t, cols, mats) {
  const c = [0, 0, 0]; for (const p of b.concat(t)) { c[0] += p[0] / 8; c[1] += p[1] / 8; c[2] += p[2] / 8; }
  const out = (...P) => { const m = [0, 0, 0]; for (const p of P) { m[0] += p[0] / P.length; m[1] += p[1] / P.length; m[2] += p[2] / P.length; } return [m[0] - c[0], m[1] - c[1], m[2] - c[2]]; };
  for (let k = 0; k < 4; k++) { const k1 = (k + 1) % 4; quadFacing(mb, b[k], b[k1], t[k1], t[k], out(b[k], b[k1], t[k1], t[k]), cols[k], mats[k]); }
  quadFacing(mb, t[0], t[1], t[2], t[3], out(t[0], t[1], t[2], t[3]), cols[4], mats[4]);
  quadFacing(mb, b[0], b[1], b[2], b[3], out(b[0], b[1], b[2], b[3]), shadeRGB(cols[4], 0.7), mats[4]);
}
// a thin box between two points in the model's own frame (x, y, z), r across
function segBoxY(mb, ax, ay, az, bx, by, bz, r, col) {
  const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1, nx = -dy / l * r, ny = dx / l * r;
  const b4 = [[ax + nx, ay + ny, az - r], [bx + nx, by + ny, bz - r], [bx - nx, by - ny, bz - r], [ax - nx, ay - ny, az - r]];
  fillHull(mb, b4, b4.map(p => [p[0], p[1], p[2] + 2 * r]), [col, col, col, col, col], [0, 0, 0, 0, 0]);
}
// the parked cars, copied into the city's chunks
FILL.build3dParked = function (mbAt) {
  for (const c of FILL.parked) { const m = SCR.fill || (SCR.fill = new MeshB(4096)); fillCarModel(m, c.type, c.seed); appendX(mbAt(c.x, c.y), m, c.x, c.y, c.a); }
};
// the parks build their own furniture (FILL.PARKS, each park's build)
FILL.build3dParks = function (mbAt) {
  for (const P of FILL.PARKS) {
    for (const b of P.benches || []) fillBench(mbAt(b[0], b[1]), b[0], b[1], b[2]);
    for (const it of P.items || []) fillItem(mbAt, it);
    if (P.sign) { const [x, y, a] = P.sign, mb = mbAt(x, y); for (const sd of [-1, 1]) mb.box(x + Math.cos(a) * sd * 20 - 1.2, 0, y + Math.sin(a) * sd * 20 - 1.2, x + Math.cos(a) * sd * 20 + 1.2, 22, y + Math.sin(a) * sd * 20 + 1.2, [70, 52, 36], 0, 'b'); fillBox(mb, x, y, a, -24, -1, 24, 1, 8, 21, [92, 62, 40]); FILL.signFace(mb, x, y, a, 22.5, 9, 20, P.slot); }
  }
  // the yard's floodlight towers: a tall steel mast with a bank of lamps at the top, lighting the tracks
  for (const q of FILL.towers || []) { const mb = mbAt(q[0], q[1]); mb.cyl(q[0], 0, q[1], 3.4, 118, 'y', 8, [110, 114, 116], 0, true); mb.cyl(q[0], 0, q[1], 6, 6, 'y', 8, [150, 148, 140], 0, true); fillBox(mb, q[0], q[1], q[2], -3, -16, 3, 16, 116, 132, [70, 72, 74]); for (const z of [-11, 0, 11]) for (const yy of [120, 128]) fillBox(mb, q[0], q[1], q[2], 3, z - 4.5, 4, z + 4.5, yy - 3.5, yy + 3.5, [255, 246, 220], 5); fillBox(mb, q[0], q[1], q[2], -6, -2, -3, 2, 6, 112, [90, 94, 96]); }
};
// a park bench: cast-iron ends, wooden slats for the seat and back. It faces (sin a, -cos a) on the map:
// a = 0 faces north, PI/2 east, PI south
function fillBench(mb, x, y, a) {
  for (const sd of [-1, 1]) fillBox(mb, x + Math.cos(a) * sd * 9, y + Math.sin(a) * sd * 9, a, -0.6, -3, 0.6, 3, 0, 8, [36, 38, 36]);
  fillBox(mb, x, y, a, -10, -3, 10, 2.2, 4.6, 5.6, [150, 104, 64]);
  fillBox(mb, x, y, a, -10, 2.2, 10, 3.1, 5.6, 10.5, [150, 104, 64]);
}
// the parks' furniture and features, by type
function fillItem(mbAt, it) {
  const mb = mbAt(it.x || it.pts[0][0], it.y || it.pts[0][1]), x = it.x, y = it.y, a = it.a || 0, ca = Math.cos(a), sa = Math.sin(a);
  const at = (lx, lz) => [x + lx * ca - lz * sa, y + lx * sa + lz * ca];
  const B = (x0, z0, x1, z1, y0, y1, c, m) => fillBox(mb, x, y, a, x0, z0, x1, z1, y0, y1, c, m);
  if (it.type === 'obelisk') {
    // a granite obelisk on a stepped base (the Mill Creek Valley memorial)
    const g = [176, 170, 160], h = it.h || 70;
    B(-14, -14, 14, 14, 0, 3, [150, 146, 138]); B(-10, -10, 10, 10, 3, 9, g);
    fillHull(mb, fillRect(x, y, a, 6, 6).map(p => [p[0], 9, p[1]]), fillRect(x, y, a, 3.6, 3.6).map(p => [p[0], h, p[1]]), [g, shadeRGB(g, 0.92), g, shadeRGB(g, 0.92), g], [0, 0, 0, 0, 0]);
    const tip = [x, h + 6, y], q = fillRect(x, y, a, 3.6, 3.6);
    for (let k = 0; k < 4; k++) { const p0 = [q[k][0], h, q[k][1]], p1 = [q[(k + 1) % 4][0], h, q[(k + 1) % 4][1]]; mb.tri(p0, p1, tip, g, 0); mb.tri(p1, p0, tip, g, 0); }
    if (it.slot !== undefined) FILL.signFace(mb, at(0, 10.6)[0], at(0, 10.6)[1], a, 8.5, 4, 8.6, it.slot, 0.2);
  } else if (it.type === 'playground') {
    // a play structure: two decks on posts under a pointed roof, a slide, a climbing wall, and a swing set
    const R = [200, 50, 44], Y = [240, 196, 40], Bl = [40, 110, 190], G = [60, 140, 70];
    for (const [px, pz] of [[-16, -16], [16, -16], [-16, 16], [16, 16], [40, -16], [40, 16]]) B(px - 1.2, pz - 1.2, px + 1.2, pz + 1.2, 0, px > 20 ? 30 : 44, G);
    B(-17, -17, 17, 17, 14, 16, Y); B(16, -17, 41, 17, 9, 11, Bl);
    fillHull(mb, fillRect(at(0, 0)[0], at(0, 0)[1], a, 18, 18).map(p => [p[0], 44, p[1]]), fillRect(at(0, 0)[0], at(0, 0)[1], a, 1, 1).map(p => [p[0], 58, p[1]]), [R, shadeRGB(R, 0.9), R, shadeRGB(R, 0.9), R], [0, 0, 0, 0, 0]);
    for (const sd of [-1, 1]) B(-17, sd * 16.5 - 0.5, 17, sd * 16.5 + 0.5, 16, 24, Bl);
    // (the slide: a yellow chute down off the high deck)
    const s0 = at(-17, 0), s1 = at(-48, 0); for (const sd of [-1, 1]) segBoxY0(mb, s0, s1, sd * 6, 15, 2, a, [220, 170, 30]);
    fillHull(mb, [[...at(-17, -5)], [...at(-17, 5)], [...at(-48, 5)], [...at(-48, -5)]].map(p => [p[0], 0.5, p[1]]), [[...at(-17, -5)], [...at(-17, 5)], [...at(-48, 5)], [...at(-48, -5)]].map((p, k) => [p[0], k < 2 ? 15 : 2, p[1]]), [Y, Y, Y, Y, Y], [0, 0, 0, 0, 0]);
    B(16, 17, 41, 19, 0, 10, R); // (a climbing wall under the low deck)
    // the swing set: two A-frames and a top bar, two seats hanging on chains
    const sx = 0, sz = -60;
    for (const ex of [-26, 26]) for (const dz of [-10, 10]) segBoxY0(mb, at(sx + ex, sz + dz), at(sx + ex, sz), 0, 0, 1, a, [60, 70, 80], 34);
    B(sx - 27, sz - 1, sx + 27, sz + 1, 33, 35, [60, 70, 80]);
    for (const ex of [-12, 12]) { B(sx + ex - 6, sz - 0.3, sx + ex - 5.4, sz + 0.3, 9, 33, [40, 40, 40]); B(sx + ex + 5.4, sz - 0.3, sx + ex + 6, sz + 0.3, 9, 33, [40, 40, 40]); B(sx + ex - 6.5, sz - 3, sx + ex + 6.5, sz + 3, 8, 9.5, [30, 30, 30]); }
  } else if (it.type === 'court') {
    // basketball hoops at both ends: a pole, a white backboard, an orange rim
    for (const sd of [-1, 1]) { const px = sd * (it.w / 2 + 6); B(px - 1.5, -1.5, px + 1.5, 1.5, 0, 36, [40, 80, 130]); B(px - sd * 6 - 1, -1, px + 1, 1, 34, 36, [40, 80, 130]); B(px - sd * 6 - 0.6, -9, px - sd * 6 + 0.6, 9, 32, 44, [240, 240, 236]); B(px - sd * 11 - 3, -3, px - sd * 8 + 3, 3, 31, 31.8, [230, 100, 30]); }
  } else if (it.type === 'tennis') {
    for (const sd of [-1, 1]) B(-1, sd * (it.d / 2 + 4) - 1, 1, sd * (it.d / 2 + 4) + 1, 0, 11, [40, 40, 40]);
    B(-0.4, -it.d / 2 - 4, 0.4, it.d / 2 + 4, 0, 10, [30, 34, 36]); B(-0.6, -it.d / 2 - 4, 0.6, it.d / 2 + 4, 10, 11, [240, 240, 236]);
  } else if (it.type === 'shelter') {
    // an open picnic pavilion: posts, a hipped green roof, picnic tables under it
    const hw = it.w / 2, hd = it.d / 2, C = it.col || [70, 110, 80];
    for (const [px, pz] of [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd], [0, -hd], [0, hd]]) B(px - 1.8, pz - 1.8, px + 1.8, pz + 1.8, 0, 28, [120, 84, 54]);
    B(-hw - 2, -hd - 2, hw + 2, hd + 2, 28, 30, [120, 84, 54]);
    fillHull(mb, fillRect(x, y, a, hw + 8, hd + 8).map(p => [p[0], 30, p[1]]), fillRect(x, y, a, hw * 0.35, 1).map(p => [p[0], 44, p[1]]), [C, shadeRGB(C, 0.88), C, shadeRGB(C, 0.88), C], [0, 0, 0, 0, 0]);
    B(-hw + 4, -3, hw - 4, 3, 0, 3, [168, 164, 156]); B(-hw - 4, -hd - 4, hw + 4, hd + 4, 0, 1.2, [176, 172, 164]);
    for (let k = -1; k <= 1; k += 2) fillTable(mb, at(k * hw * 0.5, 0)[0], at(k * hw * 0.5, 0)[1], a + Math.PI / 2);
  } else if (it.type === 'table') fillTable(mb, x, y, a);
  else if (it.type === 'beds') {
    // raised garden beds in rows: wooden boxes of dark soil, rows of vegetables and flowers
    const n = it.n || 4, hw = it.w / 2, sp = it.d / n;
    for (let k = 0; k < n; k++) {
      const z = -it.d / 2 + sp * (k + 0.5);
      B(-hw, z - sp * 0.3, hw, z + sp * 0.3, 0, 5, [122, 88, 56]); B(-hw + 1, z - sp * 0.3 + 1, hw - 1, z + sp * 0.3 - 1, 5, 5.4, [70, 52, 38]);
      for (let px = -hw + 5; px < hw - 3; px += 7) { const h = hash2(px + k * 13, x), c = h > 0.75 ? [210, 80, 60] : h > 0.55 ? [230, 200, 60] : [70, 140, 60]; const p = at(px, z); mb.ball(p[0], 7.5, p[1], 3, 2.6 + h * 1.5, 3, c, 0, null, 0.2); }
    }
  } else if (it.type === 'shed') {
    const C = it.col || [150, 60, 44], hw = it.w / 2, hd = it.d / 2, H = it.h || 24;
    B(-hw, -hd, hw, hd, 0, H, C);
    fillHull(mb, fillRect(x, y, a, hw + 3, hd + 3).map(p => [p[0], H, p[1]]), fillRect(x, y, a, hw + 3, 0.5).map(p => [p[0], H + hd * 0.6, p[1]]), [it.roof || [70, 70, 74], it.roof || [70, 70, 74], it.roof || [70, 70, 74], it.roof || [70, 70, 74], it.roof || [70, 70, 74]], [0, 0, 0, 0, 0]);
    B(-8, hd - 0.4, 8, hd + 0.6, 0, H - 4, it.door || [90, 92, 94]);
    if (it.ribs) for (let px = -hw; px <= hw; px += 6) B(px - 0.5, -hd - 0.6, px + 0.5, hd + 0.6, 0, H, shadeRGB(C, 0.85));
  } else if (it.type === 'floodwall') {
    // the riverfront floodwall: plain concrete on the river side, painted with murals on the land side (the
    // real wall south of the Arch is St. Louis's 'Mural Mile'): each panel its own scene in bright colours
    const P = it.pts, h = it.h, MUR = [[[40, 110, 190], [240, 200, 60], [230, 90, 60]], [[200, 60, 90], [250, 230, 210], [60, 160, 120]], [[30, 40, 90], [250, 170, 40], [240, 240, 230]], [[70, 160, 200], [40, 90, 60], [250, 250, 245]], [[240, 140, 40], [110, 50, 140], [250, 220, 90]], [[180, 40, 40], [240, 240, 230], [30, 60, 140]]];
    let u = 0;
    for (let i = 0; i + 1 < P.length; i++) {
      const p0 = P[i], p1 = P[i + 1], l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), dx = (p1[0] - p0[0]) / l, dy = (p1[1] - p0[1]) / l, nx = -dy, ny = dx, m = mbAt(p0[0], p0[1]);
      segBox(m, p0[0], p0[1], p1[0], p1[1], 5, 0, h, [184, 180, 170]);
      segBox(m, p0[0], p0[1], p1[0], p1[1], 6.5, h, h + 2, [196, 192, 184]);
      // (the murals, a little proud of the west face: a sky, a ground and a shape in each 60-long panel)
      const side = it.side || -1;
      for (let t = 4; t + 56 <= l; t += 62, u++) {
        const C = MUR[(u * 7 + i) % MUR.length], q0 = [p0[0] + dx * t + nx * side * 5.3, p0[1] + dy * t + ny * side * 5.3], q1 = [q0[0] + dx * 56, q0[1] + dy * 56], want = [nx * side, 0, ny * side];
        const Q = (s0, s1, y0, y1, c) => quadFacing(m, [lerp(q0[0], q1[0], s0), y0, lerp(q0[1], q1[1], s0)], [lerp(q0[0], q1[0], s1), y0, lerp(q0[1], q1[1], s1)], [lerp(q0[0], q1[0], s1), y1, lerp(q0[1], q1[1], s1)], [lerp(q0[0], q1[0], s0), y1, lerp(q0[1], q1[1], s0)], want, c, 0);
        Q(0, 1, 2, h - 2, C[0]); Q(0, 1, 2, h * 0.35, C[1]);
        const k = u % 3;
        if (k === 0) Q(0.35, 0.65, h * 0.45, h * 0.75, C[2]); // (a sun)
        else if (k === 1) for (let j = 0; j < 4; j++) Q(j * 0.25 + 0.04, j * 0.25 + 0.16, h * 0.35, h * (0.5 + 0.1 * (j % 2)), C[2]); // (a skyline)
        else { Q(0.1, 0.9, h * 0.5, h * 0.56, C[2]); Q(0.2, 0.8, h * 0.62, h * 0.67, C[2]); } // (the river's waves)
      }
    }
  } else if (it.type === 'wall') {
    // a highway sound wall: tall concrete panels between steel posts
    for (let i = 0; i + 1 < it.pts.length; i++) {
      const p0 = it.pts[i], p1 = it.pts[i + 1], l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), m = mbAt(p0[0], p0[1]);
      segBox(m, p0[0], p0[1], p1[0], p1[1], 2.5, 0, it.h, [170, 164, 150]);
      for (let t = 0; t <= l; t += 36) { const x = lerp(p0[0], p1[0], t / l), y = lerp(p0[1], p1[1], t / l); m.box(x - 2.5, 0, y - 2.5, x + 2.5, it.h + 2, y + 2.5, [96, 100, 104], 0, 'b'); }
    }
  } else if (it.type === 'fountain') {
    const r = it.r || 30, W0 = [176, 170, 160];
    for (let k = 0; k < 16; k++) { const a0 = k / 16 * TAU, a1 = (k + 1) / 16 * TAU; segBox(mb, x + Math.cos(a0) * r, y + Math.sin(a0) * r, x + Math.cos(a1) * r, y + Math.sin(a1) * r, 2.5, 0, 5, W0); }
    const disc = fillCircle(x, y, r - 2, 16); for (let k = 0; k < 16; k++) mb.tri([x, 3.5, y], [disc[(k + 1) % 16][0], 3.5, disc[(k + 1) % 16][1]], [disc[k][0], 3.5, disc[k][1]], [60, 96, 110], 3);
    mb.cyl(x, 0, y, 4, 16, 'y', 8, W0, 0, true); mb.cyl(x, 16, y, r * 0.4, 2, 'y', 12, W0, 0, true); mb.cyl(x, 18, y, 2.5, 8, 'y', 8, W0, 0, true);
    mb.ball(x, 28, y, 3, 6, 3, [220, 236, 240], 3);
  } else if (it.type === 'tower') {
    mb.cyl(x, 0, y, 2.6, 118, 'y', 8, [110, 114, 116], 0, true); B(-2, -11, 2, 11, 118, 128, [70, 72, 74]); B(2, -10, 2.8, 10, 119, 127, [255, 246, 220], 5);
  }
}
// a thin slanted bar from a to b (map points), sd across, from height y0 to y1 (or y0 to `top` at b), r thick
function segBoxY0(mb, a, b, sd, y0, r, ang, col, top) {
  const ox = -Math.sin(ang) * sd, oy = Math.cos(ang) * sd, A = [a[0] + ox, a[1] + oy], Bp = [b[0] + ox, b[1] + oy];
  const yA = y0, yB = top === undefined ? 1 : top, lo = [[A[0] - r, yA, A[1] - r], [A[0] + r, yA, A[1] + r], [Bp[0] + r, yB, Bp[1] + r], [Bp[0] - r, yB, Bp[1] - r]];
  fillHull(mb, lo, lo.map(p => [p[0], p[1] + r * 2, p[2]]), [col, col, col, col, col], [0, 0, 0, 0, 0]);
}
// a picnic table with its benches
function fillTable(mb, x, y, a) {
  fillBox(mb, x, y, a, -12, -5, 12, 5, 7, 8.4, [140, 98, 60]);
  for (const sd of [-1, 1]) { fillBox(mb, x, y, a, -12, sd * 9 - 2, 12, sd * 9 + 2, 4.2, 5.2, [140, 98, 60]); fillBox(mb, x, y, a, -9, sd * 4 - 0.6, -8, sd * 4 + 0.6, 0, 7, [90, 64, 40]); fillBox(mb, x, y, a, 8, sd * 4 - 0.6, 9, sd * 4 + 0.6, 0, 7, [90, 64, 40]); }
}
// the fences: posts and a top rail in the city's chunks; the wire itself (see-through, material 19) and the
// name boards' faces (lettered from FILL's own sign texture) in meshes of their own
FILL.build3dFences = function (mbAt) {
  const F = FILL, fm = new MeshB(4096);
  for (const f of F.fences) {
    const P = f.pts, c = cumLen(P), h = f.h, iron = f.kind === 'iron';
    for (let i = 0; i + 1 < P.length; i++) {
      const a = P[i], b = P[i + 1], u0 = c[i], u1 = c[i + 1];
      if (!iron) {
        const q = [[a[0], 0.5, a[1]], [b[0], 0.5, b[1]], [b[0], h - 0.5, b[1]], [a[0], h - 0.5, a[1]]], uv = [u0, 0.5, u1, 0.5, u1, h - 0.5, u0, h - 0.5];
        fm.quad(q[0], q[1], q[2], q[3], FC.fence, 19, null, uv); fm.quad(q[3], q[2], q[1], q[0], FC.fence, 19, null, [u0, h - 0.5, u1, h - 0.5, u1, 0.5, u0, 0.5]);
        segBox(mbAt(a[0], a[1]), a[0], a[1], b[0], b[1], 0.7, h - 0.8, h + 0.6, FC.post);
      } else {
        // a wrought-iron fence: black bars with spear tops between two rails, on a low brick plinth
        const mb = mbAt(a[0], a[1]), l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        segBox(mb, a[0], a[1], b[0], b[1], 2.6, 0, 3.5, [150, 70, 52]);
        segBox(mb, a[0], a[1], b[0], b[1], 0.5, 6, 7, [26, 26, 28]); segBox(mb, a[0], a[1], b[0], b[1], 0.5, h - 3, h - 2, [26, 26, 28]);
        for (let t = 0; t < l; t += 5) { const x = a[0] + (b[0] - a[0]) * t / l, y = a[1] + (b[1] - a[1]) * t / l; mb.box(x - 0.4, 3.5, y - 0.4, x + 0.4, h, y + 0.4, [26, 26, 28], 0, 'b'); mb.box(x - 0.8, h, y - 0.8, x + 0.8, h + 1.4, y + 0.8, [26, 26, 28], 0, 'b'); }
      }
    }
    const step = iron ? 40 : 30, L = c[c.length - 1];
    for (let s = 0; s <= L + 0.1; s += Math.min(step, L / Math.max(1, Math.round(L / step)) || step)) {
      let i = 0; while (i < c.length - 2 && c[i + 1] < s) i++;
      const t = clamp((s - c[i]) / ((c[i + 1] - c[i]) || 1), 0, 1), x = lerp(P[i][0], P[i + 1][0], t), y = lerp(P[i][1], P[i + 1][1], t);
      if (iron) mbAt(x, y).box(x - 2.5, 0, y - 2.5, x + 2.5, h + 4, y + 2.5, [150, 70, 52], 0, 'b');
      else mbAt(x, y).cyl(x, 0, y, 1.0, h + 0.6, 'y', 6, FC.post, 0, true);
      if (L < 1) break;
    }
  }
  F.meshes = { fence: fm.ni ? fm.upload() : null, sign: F.signMB && F.signMB.ni ? F.signMB.upload() : null, signTex: F.signTex() };
  F.buildDynamic();
};
// a name board's face: slot k of FILL's sign texture on both sides of a board (x, y the board's middle on the map,
// a its heading, hw half its width, y0 to y1 its height)
FILL.SIGNS = [];
FILL.signSlot = function (text, sub, bg, fg) { FILL.SIGNS.push({ text, sub, bg: bg || '#204696', fg: fg || '#ffffff' }); return FILL.SIGNS.length - 1; };
FILL.signFace = function (mb, x, y, a, hw, y0, y1, slot, depth) {
  const F = FILL, m = F.signMB || (F.signMB = new MeshB(256)), ca = Math.cos(a), sa = Math.sin(a), d = depth || 1.05;
  const u0 = (slot % 2) / 2 + 0.004, u1 = u0 + 0.492, v0 = Math.floor(slot / 2) / 8 + 0.004, v1 = v0 + 0.117;
  for (const sd of [1, -1]) {
    const nx = -sa * sd * d, ny = ca * sd * d, P = (k, yy) => [x + ca * k * hw + nx, yy, y + sa * k * hw + ny];
    // (from the front the text reads left to right: from the +z side the board's left end is at -x)
    const L = sd > 0 ? -1 : 1;
    quadFacing(m, P(L, y0), P(-L, y0), P(-L, y1), P(L, y1), [nx, 0, ny], [255, 255, 255], 15, null, [u0, v1, u1, v1, u1, v0, u0, v0]);
  }
};
FILL.signTex = function () {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 1024;
  const g = cv.getContext('2d');
  FILL.SIGNS.forEach((S, k) => {
    const x = (k % 2) * 512, y = Math.floor(k / 2) * 128;
    g.fillStyle = S.bg; g.fillRect(x, y, 512, 128);
    g.strokeStyle = S.fg; g.lineWidth = 5; rrect(g, x + 8, y + 8, 496, 112, 10); g.stroke();
    g.fillStyle = S.fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = S.sub ? 52 : 62; g.font = '900 ' + fs + 'px Overpass, system-ui, sans-serif';
    while (fs > 24 && g.measureText(S.text).width > 470) { fs -= 4; g.font = '900 ' + fs + 'px Overpass, system-ui, sans-serif'; }
    g.fillText(S.text, x + 256, y + (S.sub ? 50 : 66));
    if (S.sub) { g.font = '700 26px Overpass, system-ui, sans-serif'; g.fillText(S.sub, x + 256, y + 96, 470); }
  });
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
  gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  return t;
};

// ---------- the trains and the crossing gates ----------
// Each train runs back and forth on its own track between the buffer stops, stopping a while at each end (and
// the MetroLink train at each station). It slows for anything standing on the track ahead (a car, a person, you)
// and waits until it has gone, and it never runs onto a crossing until the gates have been down a moment.
FILL.TRAINS = [
  { track: 0, cars: ['lrv', 'lrv'], vmax: 95, acc: 16, dwell: 12, stops: true },
];
// the freight on the main line: three locomotives leading, a long mixed train, one more pushing at the back. It runs
// east to west, never stops for anything on the track (whatever is there is hit), and when it has run off the
// map's west edge it starts again off the east edge. MAIN_SPEED: its top speed by where its front is (x up to);
// MAIN_STOPS: places it may stop a while (a signal, the yard), each with the chance it stops there this run
FILL.MAIN_CARS = ['loco', 'loco', 'loco', 'box', 'box', 'hopper', 'hopper', 'hopper', 'tank', 'tank', 'tank', 'gondola', 'box', 'hopper', 'gondola', 'gondola', 'box', 'tank', 'hopper', 'hopper', 'box', 'box', 'loco'];
FILL.MAIN_SPEED = [[1200, 120], [20500, 190], [27500, 110], [31200, 70], [34900, 85], [99999, 120]];
FILL.MAIN_STOPS = [{ x: 15800, p: 0.3, why: 'signal at Lindbergh' }, { x: 29200, p: 0.45, why: 'Mill Creek Yard' }, { x: 34200, p: 0.3, why: 'signal at East St. Louis' }];
FILL.buildDynamic = function () {
  const F = FILL, M = {};
  for (const k of Object.keys(F.CARS)) { const mb = new MeshB(4096); fillCarModel(mb, k, k === 'tank' ? 1 : 3); M[k] = mb.upload(); }
  // a gate arm: from its pivot along +x, red and white stripes, two red lamps on it, a counterweight behind
  const lamp = new MeshB(64); lamp.box(-0.8, -2.2, -2.2, 0.8, 2.2, 2.2, [255, 40, 30], 7); M.lamp = lamp.upload();
  for (const S of F.xings) {
    const mb = new MeshB(512), L = S.half - 6;
    mb.box(-14, -3, -3, -2, 3, 3, [60, 60, 60], 0);
    for (let x = 0; x < L; x += 12) mb.box(x, -1.4, -1.1, Math.min(L, x + 12), 1.4, 1.1, (x / 12) % 2 ? [236, 236, 230] : [200, 36, 32], 0);
    for (const x of [L * 0.45, L - 3]) mb.box(x - 1.4, 1.4, -1.4, x + 1.4, 4.2, 1.4, [255, 40, 30], 7);
    S.armMesh = mb.upload();
  }
  F.M = M;
  // the trains, laid out at their starting places (the freight at the west end, MetroLink at Grand)
  F.trains = F.TRAINS.map((T0, n) => {
    const tr = F.tracks[T0.track], cars = T0.cars.map((type, i) => ({ type, len: F.CARS[type], seed: i * 5 + n, flip: type === 'loco' && i === T0.cars.length - 1 }));
    const total = cars.reduce((a, c) => a + c.len + 4, -4);
    const t = { T0, tr, cars, total, s0: n === 0 ? fillSAtX(tr.line, 27450) - total / 2 : 40, dir: 1, v: 0, wait: n ? 6 : 3, blockT: 0, hornT: 0 };
    return t;
  });
  for (const t of F.trains) FILL.placeTrain(t);
  // the main line's freight, starting somewhere in the county heading west
  if (F.main) {
    const tr = F.tracks[1], cars = F.MAIN_CARS.map((type, i) => ({ type, len: F.CARS[type], seed: i * 7 + 3, flip: type === 'loco' && i < 3 }));
    const total = cars.reduce((a, c) => a + c.len + 4, -4);
    F.mainTrain = { T0: { acc: 14 }, tr, cars, total, s0: fillSAtX(tr.line, 0.33 * WORLD), dir: -1, v: 120, wait: 0, hornT: 0, main: true, stop: null };
    F.mainStops(F.mainTrain);
    F.trains.push(F.mainTrain); FILL.placeTrain(F.mainTrain);
  }
};
// which of the stopping places the main line's train will stop at this run (by chance, each time it starts)
FILL.mainStops = function (t) { t.stops = FILL.MAIN_STOPS.filter(S => Math.random() < S.p).map(S => fillSAtX(t.tr.line, S.x)); };
// the main train's run: its top speed by place, its stops, hitting whatever is on the track, and starting again
// off the east edge once it has gone off the west edge
FILL.updateMain = function (t, dt) {
  const F = FILL, L = t.tr.line, front = t.s0;
  if (t.wait > 0) { t.wait -= dt; t.v = 0; if (t.wait > 0) return; F.horn(L.at(front)[0], L.at(front)[1]); }
  const x = L.at(front)[0], vmax = (F.MAIN_SPEED.find(q => x < q[0]) || [0, 120])[1];
  // (it slows for the next stop it is making, and for a lower limit just ahead)
  let room = 1e9; for (const s of t.stops) { const d = front - s; if (d > -1 && d < room) room = d; }
  const xa = L.at(front - 600)[0], vAhead = (F.MAIN_SPEED.find(q => xa < q[0]) || [0, 120])[1];
  const vT = Math.min(vmax, Math.sqrt(vAhead * vAhead + 2 * t.T0.acc * 1.2 * 600), Math.sqrt(2 * t.T0.acc * 1.4 * Math.max(0, room - 2)));
  t.v = vT > t.v ? Math.min(vT, t.v + t.T0.acc * dt) : Math.max(vT, t.v - t.T0.acc * 2 * dt);
  t.s0 -= t.v * dt;
  if (room < 4 && t.v < 1) { t.wait = rr(12, 26); t.stops = t.stops.filter(s => Math.abs(s - front) > 20); }
  // the horn, coming up to a level crossing
  for (const S of F.xings) for (const q of S.tracks) if (q.tr === t.tr) { const d = front - q.s; if (d > 0 && d < 380 && S.horned !== t.runN) { S.horned = t.runN; F.horn(q.x, q.y); } }
  // gone off the west edge: start again off the east edge, its stops picked again
  if (t.s0 + t.total < 0) { t.s0 = L.L - 30; t.v = 110; t.runN = (t.runN || 0) + 1; F.mainStops(t); }
  F.placeTrain(t);
  if (t.v > 4) F.trainHits(t);
};
// anything standing in the way of the main train is hit: a car is wrecked and thrown aside (you in it are
// knocked out), you on foot are knocked out, a person in the street is knocked down. Cartoon style, as with any crash
FILL.trainHits = function (t) {
  const c0 = t.cars[0], q0 = t.tr.line.at(t.s0 + t.total / 2), R = t.total / 2 + 60;
  const inTrain = (x, y, z, r) => {
    if (Math.abs(x - q0[0]) > R || Math.abs(y - q0[1]) > R) return null;
    for (const c of t.cars) {
      if (c.hid) continue;
      const ca = Math.cos(c.a), sa = Math.sin(c.a), dx = x - c.x, dy = y - c.y, lx = dx * ca + dy * sa, ly = -dx * sa + dy * ca;
      if (Math.abs(lx) < c.len / 2 + r && Math.abs(ly) < 15 + r && z > c.z - 12 && z < c.z + 48) return { c, ly, nx: -sa, ny: ca };
    }
    return null;
  };
  void c0;
  const vx = -Math.cos(t.cars[0].a + Math.PI) * 0, sp = t.v;
  for (const car of game.cars) {
    if (car.dead) continue;
    const h = inTrain(car.x, car.y, car.z || 0, car.wid * 0.5);
    if (!h) continue;
    const side = h.ly >= 0 ? 1 : -1, fx = Math.cos(h.c.a + Math.PI), fy = Math.sin(h.c.a + Math.PI); // (the train heads west: its front is at a + PI for the cars that face east)
    car.sleep = false; car.vx += h.nx * side * (260 + sp) + fx * sp * 0.7; car.vy += h.ny * side * (260 + sp) + fy * sp * 0.7; car.w += rr(-4, 4);
    explode(car);
  }
  if (!player.car && !player.plane && !game.fade && game.state === 'play' && inTrain(player.x, player.y, player.z || 0, 8)) { sfxThud(1, player.x, player.y); knockOut(); }
  for (const p of game.peds) if (p.state !== 'down' && inTrain(p.x, p.y, 0, 6)) p.knock(null, 320);
  void vx;
};
// each car's place along the track, from the train's rear (s0)
FILL.placeTrain = function (t) {
  let s = t.s0;
  for (const c of t.cars) { c.track = t.tr; c.s = s + c.len / 2; FILL.placeCar(c); s += c.len + 4; }
};
FILL.update = function (dt) {
  const F = FILL; if (!F.trains.length || !F.M) return;
  // the crossings first: is a train near enough that the gates must come down?
  for (const S of F.xings) {
    let want = false;
    for (const t of F.trains) for (const q of S.tracks) {
      if (q.tr !== t.tr) continue;
      const lo = t.s0, hi = t.s0 + t.total, ahead = t.dir > 0 ? q.s - hi : lo - q.s;
      if ((lo < q.s + 70 && hi > q.s - 70) || (ahead > -70 && ahead < 300 + t.v * 7 && (t.v > 2 || t.wait < 4))) want = true;
    }
    S.down = want; S.downT = want ? S.downT + dt : 0;
    S.arm = clamp(S.arm + (want ? dt / 4 : -dt / 3), 0, 1);
    // (the bell, while the lights flash, if you are near)
    if (want && audio.ready && (S.bellT = (S.bellT || 0) - dt) <= 0) { S.bellT = 0.42; const v = vol3d(S.x, S.y) * 0.08; if (v > 0.004) tone(audio.ctx.currentTime, 1250, 1240, 0.12, v, 'triangle'); }
  }
  const tmp = [0, 0, 0, 0];
  // (online, everyone else's trains keep to the host's: where each is and how fast, 09h_sync.js)
  if (NET.on && !NET.host) { SYNC.trainsHere(dt); return; }
  for (const t of F.trains) {
    if (t.main) { F.updateMain(t, dt); continue; }
    const L = t.tr.line, front = t.dir > 0 ? t.s0 + t.total : t.s0;
    if (t.wait > 0) { t.wait -= dt; t.v = 0; if (t.wait > 0) continue; }
    // how far it may go: to the buffer stops, a station, a crossing whose gates are not yet down, something on
    // the track
    let room = t.dir > 0 ? L.L - 14 - front : front - 14, why = 'end';
    if (t.T0.stops) for (const St of F.STATIONS) {
      const sm = fillSAtX(L, (St.x0 + St.x1) / 2), mid = t.s0 + t.total / 2, d = (sm - mid) * t.dir;
      if (d > 1 && d < room && t.lastStop !== St) { room = d; why = St; }
    }
    for (const S of F.xings) for (const q of S.tracks) {
      if (q.tr !== t.tr || (S.arm >= 1 && S.downT > 5.5)) continue;
      const d = (q.s - front) * t.dir - (S.half + S.walk) - 26;
      if (d > -5 && d < room) { room = Math.max(0, d); why = 'gate'; }
    }
    const blk = F.blockAhead(t, front, Math.min(room, 600));
    if (blk < room) { room = blk; why = 'block'; }
    // the speed to aim for: as fast as it can still stop in the room left
    const vT = Math.min(t.T0.vmax, Math.sqrt(2 * t.T0.acc * 1.4 * Math.max(0, room - 3)));
    t.v = vT > t.v ? Math.min(vT, t.v + t.T0.acc * dt) : Math.max(vT, t.v - t.T0.acc * 2.5 * dt);
    if (why === 'block' && room < 260 && t.v < 30 && (t.hornT -= dt) <= 0) { t.hornT = 4; const q = L.at(front, tmp); F.horn(q[0], q[1]); }
    t.s0 += t.dir * t.v * dt;
    if (t.v < 0.5 && room < 8) {
      if (why === 'end') { t.dir = -t.dir; t.wait = t.T0.dwell; t.lastStop = null; }
      else if (why !== 'block' && why !== 'gate') { t.wait = t.T0.dwell; t.lastStop = why; }
    }
    F.placeTrain(t);
  }
};
// a train's horn: two low chords, like a diesel's air horn
FILL.horn = function (x, y) {
  if (!audio.ready) return;
  const v = vol3d(x, y) * 0.09, t = audio.ctx.currentTime; if (v < 0.004) return;
  for (const f of [277, 330, 415]) tone(t, f, f * 0.995, 1.1, v, 'sawtooth');
};
// the distance from a train's front to the nearest thing standing on its track ahead within `far`
FILL.blockAhead = function (t, front, far) {
  const L = t.tr.line, q = L.at(front), fx = q[0], fy = q[1];
  let best = 1e9;
  const test = (x, y, r) => {
    if (Math.abs(x - fx) > far + 80 || Math.abs(y - fy) > far + 80) return;
    const [s, off] = L.near(x, y), d = (s - front) * t.dir;
    if (d > -10 && d < far && Math.abs(off) < 17 + r) best = Math.min(best, Math.max(0, d - r - 6));
  };
  for (const c of carsAll()) test(c.x, c.y, c.len * 0.5);
  if (!player.car && !player.plane && player.z < 20) test(player.x, player.y, 8);
  for (const p of pedsAll()) test(p.x, p.y, 6);
  if (NET.on) for (const o of SYNC.figures()) test(o.x, o.y, 8); // (online: the other players on the track too)
  // (and the other train, should their tracks ever touch)
  return best;
};
// for circleVsTiles: the trains are solid, like a long box each car
function fillTrainPen(px, py, r, z) {
  if (z > 130) return;
  for (const t of FILL.trains) {
    if (t.main && t.v > 4) continue; // (the main line's train on the move is not pushed against: it hits, FILL.trainHits)
    const c0 = t.cars[0], c1 = t.cars[t.cars.length - 1];
    if (Math.min(Math.abs(px - c0.x), Math.abs(px - c1.x)) > t.total + r && Math.abs(px - (c0.x + c1.x) / 2) > t.total) continue;
    for (const c of t.cars) {
      if (c.hid || Math.abs(z - (c.z || 0)) > 40 || Math.abs(px - c.x) > c.len / 2 + r + 20 || Math.abs(py - c.y) > c.len / 2 + r + 20) continue;
      const ca = Math.cos(c.a), sa = Math.sin(c.a), dx = px - c.x, dy = py - c.y, lx = dx * ca + dy * sa, ly = -dx * sa + dy * ca;
      const before = _cb;
      rectPen(lx, ly, r, -c.len / 2, -15, c.len / 2, 15);
      if (_cb > before) { const nx = _cnx, ny = _cny; _cnx = nx * ca - ny * sa; _cny = nx * sa + ny * ca; }
    }
  }
}
// for the traffic: how far ahead of car c a crossing with its gates down is (1e9 if none). A car already on the
// crossing carries on over it
function fillRailGap(c) {
  let best = 1e9;
  for (const S of FILL.xings) {
    if (!S.down && S.arm < 0.05) continue;
    const ca = Math.cos(c.a), sa = Math.sin(c.a), dx = S.x - c.x, dy = S.y - c.y, f = dx * ca + dy * sa, lat = -dx * sa + dy * ca;
    if (Math.abs(lat) > S.half + 30 || f < 0 || f > 600) continue;
    const span = (S.span + 26) / Math.max(0.35, Math.abs(ca * S.rx + sa * S.ry)), g = f - span - c.len * 0.5;
    if (g < -8) continue;
    best = Math.min(best, Math.max(0, g));
  }
  return best;
}
// drawing, after the cars: the fence wire and the signs (no shadows), the trains, the gate arms and their lamps
FILL.draw = function (M) {
  const F = FILL; if (!F.meshes) return;
  const u = M.u;
  gl.uniformMatrix4fv(u.uModel, false, IDENT);
  if (F.meshes.fence) { gl.bindVertexArray(F.meshes.fence.vao); gl.drawElements(gl.TRIANGLES, F.meshes.fence.count, gl.UNSIGNED_INT, 0); }
  if (F.meshes.sign) { gl.bindTexture(gl.TEXTURE_2D, F.meshes.signTex); gl.bindVertexArray(F.meshes.sign.vao); gl.drawElements(gl.TRIANGLES, F.meshes.sign.count, gl.UNSIGNED_INT, 0); gl.bindTexture(gl.TEXTURE_2D, R3.signs); }
  F.drawTrains(u, false);
  // the salvage yard's old cars: the game's own car models, faded and rusty
  for (const P of F.PARKS) for (const w of P.wrecks || []) {
    if (!onScreen(w[0], w[1], 40) || !MESH.cars[w[3]]) continue;
    M4.model(R3.m, w[0], 0, w[1], w[2], 0, 0.02); gl.uniformMatrix4fv(u.uModel, false, R3.m);
    gl.uniform3fv(u.uPaint, w._c || (w._c = colOf(w[4]))); gl.uniform3f(u.uStripe, 0.5, 0.48, 0.45); gl.uniform1f(u.uDmg, 0.42);
    const m = MESH.cars[w[3]]; gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0);
  }
  gl.uniform1f(u.uDmg, 0);
  // the gates: each arm about its pivot, and the lamps flashing in turn while they are down
  const on = Math.floor(game.time * 1.7) % 2;
  for (const S of F.xings) {
    if (!onScreen(S.x, S.y, 300)) continue;
    for (const G of S.gates) {
      M4.model(R3.m, G.x, 12, G.y, G.a, (1 - S.arm) * 1.45, 0); gl.uniformMatrix4fv(u.uModel, false, R3.m);
      gl.uniform1f(u.uSiren, S.down ? 1 : 0);
      gl.bindVertexArray(S.armMesh.vao); gl.drawElements(gl.TRIANGLES, S.armMesh.count, gl.UNSIGNED_INT, 0);
      for (const [k, L] of G.lamps.entries()) {
        M4.model(R3.m, L[0], 30, L[1], G.face, 0, 0); gl.uniformMatrix4fv(u.uModel, false, R3.m);
        gl.uniform1f(u.uSiren, S.down && (k % 2) === on ? 1 : 0);
        gl.bindVertexArray(F.M.lamp.vao); gl.drawElements(gl.TRIANGLES, F.M.lamp.count, gl.UNSIGNED_INT, 0);
      }
    }
  }
  gl.uniform1f(u.uSiren, 0); gl.uniformMatrix4fv(u.uModel, false, IDENT);
};
FILL.drawTrains = function (u, shadow) {
  const F = FILL, E = cam3.eye, far = cam3.fogE + 300;
  for (const t of F.trains) for (const c of t.cars) {
    const dx = c.x - E[0], dz = c.y - E[2];
    if (c.hid || (!shadow && (dx * dx + dz * dz > far * far || !onScreen(c.x, c.y, c.len)))) continue;
    M4.model(R3.m, c.x, c.z || 0, c.y, c.a, c.pitch || 0, 0); gl.uniformMatrix4fv(u.uModel, false, R3.m);
    if (!shadow) gl.uniform1f(u.uBrake, t.v < 1 ? 1 : 0);
    const m = F.M[c.type]; gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0);
  }
  if (!shadow) gl.uniform1f(u.uBrake, 0);
};

// ---------- the small parks and yards ----------
// Each entry of FILL.PARKS is laid out by hand, in map units:
//   name, poly (its outline: nothing else is built inside), label (where the city map names it), sign (a name
//   board: [x, y, heading]), mow (paint mowing stripes on its grass at this angle), ground ([outline, colour,
//   pattern] patches: 'brick', 'chips', 'dirt', 'gravel', 'court', 'prairie', 'beds'), paths ([points, width,
//   colour]), trees ([x, y, kind, size]; rows: [from, to, every, kind, size]), lamps ([x, y]; lampRows like
//   rows), benches ([x, y, heading]), fences ({ pts, kind: 'chain' or 'iron', h }), items ({ type, ... }: see
//   fillItem), slots (parking spots for the parked-car spawner: [x, y, heading]), wrecks (old cars standing
//   in a salvage yard: [x, y, heading, car type, colour, height])
const FILL_GROUND = { brick: '#9d5a44', chips: '#8a6a48', dirt: '#97866a', gravel: '#9b968b', court: '#4f7a5f', prairie: '#7f9450', beds: '#6b5440', conc: '#c3beb2', asph: '#55585c', lawn: '#5e9b4c' };
function fillRect(cx, cy, a, hw, hd) { const ca = Math.cos(a), sa = Math.sin(a); return [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([x, y]) => [cx + x * ca - y * sa, cy + x * sa + y * ca]); }
function fillCircle(cx, cy, r, n) { return Array.from({ length: n || 24 }, (_, k) => [cx + Math.cos(k / (n || 24) * TAU) * r, cy + Math.sin(k / (n || 24) * TAU) * r]); }
// points every `step` along a line from a to b (a row of trees, lamps or posts)
function fillRow(a, b, step) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / step)), out = []; for (let k = 0; k <= n; k++) out.push([lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)]); return out; }
FILL.parkPaint = function (P, g, run, poly) {
  // the grass mown in stripes, so it reads as looked after
  g.save(); g.beginPath(); P.poly.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.closePath(); g.clip();
  if (!P.paved) { g.fillStyle = FILL_GROUND.lawn; g.fill(); }
  if (P.mow !== undefined && !BK.coarse) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const q of P.poly) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, R = Math.hypot(x1 - x0, y1 - y0) / 2 + 40;
    g.translate(cx, cy); g.rotate(P.mow); g.fillStyle = 'rgba(255,255,240,0.07)';
    for (let x = -R; x < R; x += 56) g.fillRect(x, -R, 28, 2 * R);
    g.rotate(-P.mow); g.translate(-cx, -cy);
  }
  for (const [pts, col, pat] of P.ground || []) {
    poly(pts, FILL_GROUND[col] || col);
    if (BK.coarse) continue;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const q of pts) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }
    g.save(); g.beginPath(); pts.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.closePath(); g.clip();
    if (pat === 'brick') { g.strokeStyle = 'rgba(70,36,26,0.45)'; g.lineWidth = 0.8; for (let y = y0; y < y1; y += 4) { g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); for (let x = x0 + ((y - y0) / 4 % 2) * 4; x < x1; x += 8) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 4); g.stroke(); } } }
    else if (pat === 'speckle' || pat === 'prairie') { for (let k = 0; k < (x1 - x0) * (y1 - y0) / 60; k++) { const h = hash2(k * 0.37 + x0, y0), h2 = hash2(y0, k * 0.71); g.fillStyle = pat === 'prairie' ? (h > 0.6 ? 'rgba(196,170,90,0.6)' : 'rgba(60,90,40,0.5)') : (h > 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.12)'); g.fillRect(x0 + h * (x1 - x0), y0 + h2 * (y1 - y0), 2.2, 2.2); } }
    g.restore();
  }
  for (const [pts, w, col] of P.paths || []) { run(pts, w + 3, 'rgba(60,60,50,0.25)'); run(pts, w, FILL_GROUND[col] || col || FILL_GROUND.conc); }
  // the courts' lines
  for (const it of P.items || []) if ((it.type === 'court' || it.type === 'tennis') && !BK.coarse) {
    g.save(); g.translate(it.x, it.y); g.rotate(it.a); g.strokeStyle = 'rgba(245,245,235,0.9)'; g.lineWidth = 2;
    const hw = it.w / 2, hd = it.d / 2; g.strokeRect(-hw, -hd, it.w, it.d);
    if (it.type === 'court') { g.beginPath(); g.moveTo(0, -hd); g.lineTo(0, hd); g.stroke(); g.beginPath(); g.arc(0, 0, 18, 0, TAU); g.stroke(); for (const sd of [-1, 1]) { g.strokeRect(sd > 0 ? hw - 58 : -hw, -24, 58, 48); g.beginPath(); g.arc(sd * (hw - 16), 0, 68, sd > 0 ? Math.PI / 2 : -Math.PI / 2, sd > 0 ? Math.PI * 1.5 : Math.PI / 2); g.stroke(); } }
    else { g.beginPath(); g.moveTo(0, -hd); g.lineTo(0, hd); g.stroke(); g.strokeRect(-hw, -hd + 14, it.w, it.d - 28); g.beginPath(); g.moveTo(-hw * 0.54, 0); g.lineTo(hw * 0.54, 0); g.moveTo(-hw * 0.54, -hd + 14); g.lineTo(-hw * 0.54, hd - 14); g.moveTo(hw * 0.54, -hd + 14); g.lineTo(hw * 0.54, hd - 14); g.stroke(); }
    g.restore();
  }
  g.restore();
};
// lays a park's trees, lamps, fences, solid things and parking spots into the world (FILL.after)
FILL.parkPlace = function (P, W) {
  const F = FILL, deckOver = (x, y, r) => W.decks.some(d => d[4] > 3 && Math.abs(d[0] - x) < 600 && Math.abs(d[1] - y) < 600 && segDist(x, y, d[0], d[1], d[2], d[3])[0] < d[6] + r);
  const addTree = (x, y, kind, size) => {
    if (deckOver(x, y, 30)) return;
    const big = kind === 'oak' || kind === 'pine', r = big ? (size || 26) : (size || 12);
    const t = big ? { x, y, r, h: kind === 'pine' ? r * 5 : r * 2.3, v: kind === 'pine' ? 7 : Math.floor(hash2(x, y) * 4), kind, tr: kind === 'pine' ? 6 : 8 } : { x, y, r, h: r * 2.9, v: Math.floor(hash2(y, x) * 4), palm: false };
    W.trees.push(t);
    const key = Math.floor(y / T) * MAP + Math.floor(x / T); let a = W.tGrid.get(key); if (!a) W.tGrid.set(key, a = []); a.push(t);
  };
  for (const t of P.trees || []) addTree(t[0], t[1], t[2], t[3]);
  for (const [a, b, step, kind, size] of P.rows || []) for (const q of fillRow(a, b, step)) addTree(q[0] + (hash2(q[0], q[1]) - 0.5) * 6, q[1] + (hash2(q[1], q[0]) - 0.5) * 6, kind, size);
  // (no lamp under a deck: it would stand up through it)
  for (const l of P.lamps || []) if (!deckOver(l[0], l[1], 10)) W.lamps.push({ x: l[0], y: l[1] });
  for (const [a, b, step] of P.lampRows || []) for (const q of fillRow(a, b, step)) if (!deckOver(q[0], q[1], 10)) W.lamps.push({ x: q[0], y: q[1] });
  for (const f of P.fences || []) {
    // (gate: the number of the piece with a gate in its middle, gw wide)
    const pts = f.closed ? f.pts.concat([f.pts[0]]) : f.pts, h = f.h || 20, kind = f.kind || 'chain';
    let cur = null;
    const seg = (a, b) => { if (!cur) { cur = { pts: [a], h, kind }; F.fences.push(cur); } cur.pts.push(b); W.walls.push([a[0], a[1], b[0], b[1], 0, h, 2, 'fence']); };
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1];
      if (f.gate === i) { const w = (f.gw || 24) / 2 / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1); seg(a, [lerp(a[0], b[0], 0.5 - w), lerp(a[1], b[1], 0.5 - w)]); cur = null; seg([lerp(a[0], b[0], 0.5 + w), lerp(a[1], b[1], 0.5 + w)], b); }
      else seg(a, b);
    }
  }
  for (const b of P.benches || []) W.benches.push({ x: b[0], y: b[1], a: b[2], face: Math.atan2(-Math.cos(b[2]), Math.sin(b[2])) });
  for (const s of P.slots || []) W.parkSlots.push({ x: s[0], y: s[1], a: s[2] });
  for (const it of P.items || []) {
    if (it.solid) W.walls.push([it.x - Math.cos(it.a || 0) * it.solid[0], it.y - Math.sin(it.a || 0) * it.solid[0], it.x + Math.cos(it.a || 0) * it.solid[0], it.y + Math.sin(it.a || 0) * it.solid[0], 0, it.solid[2] || 30, it.solid[1], 'pier']);
    if (it.type === 'floodwall' || it.type === 'wall') for (let i = 0; i + 1 < it.pts.length; i++) W.walls.push([it.pts[i][0], it.pts[i][1], it.pts[i + 1][0], it.pts[i + 1][1], 0, it.h, 6, 'pier']);
    if (it.type === 'shed' || it.type === 'shelter') { const q = fillRect(it.x, it.y, it.a, it.w / 2, it.d / 2); if (it.type === 'shed') for (let k = 0; k < 4; k++) W.walls.push([q[k][0], q[k][1], q[(k + 1) % 4][0], q[(k + 1) % 4][1], 0, 30, 2, 'pier']); else for (const c of q) W.walls.push([c[0], c[1], c[0] + 0.01, c[1], 0, 30, 3, 'pier']); }
  }
  for (const d of P.designs || []) FILL.addDesign(W, W.tiles, d[0], d[1], d[2], d[3], d[4]);
  if (P.spill) for (const s of P.spill) W.spills.push({ x: s[0], y: s[1], r: s[2], c: [1.0, 0.86, 0.62], a: 0.5 });
};

// ----- the parks, each laid out by hand (see the list of fields above FILL_GROUND) -----
FILL.PARKS = [
  // the Mill Creek Valley Greenway: a strip of park along the north side of the rail corridor from Kingshighway
  // toward Grand. At its west end a brick plaza round a granite obelisk remembering Mill Creek Valley, the
  // neighbourhood of 20,000 people cleared for the railyards and the highway in 1959; a path the length of
  // it under oaks; a fenced community garden
  { name: 'Mill Creek Valley Greenway', label: [26700, 17410], mow: 0.25, sign: [26060, 17350, 0], subtitle: 'City of St. Louis Parks',
    poly: [[26020, 17336], [27420, 17336], [27420, 17852], [27300, 17822], [27050, 17652], [26800, 17546], [26500, 17498], [26020, 17498]],
    ground: [[fillCircle(26150, 17420, 58, 28), 'brick', 'brick']],
    paths: [[[[26208, 17428], [26600, 17442], [26900, 17474], [27150, 17566], [27390, 17716]], 12, 'conc'], [[[26600, 17442], [26600, 17338]], 10, 'conc'], [[[27280, 17644], [27320, 17338]], 10, 'conc']],
    rows: [[[26240, 17358], [27390, 17358], 64, 'small', 11], [[26300, 17478], [26760, 17512], 80, 'oak', 22], [[26860, 17530], [27200, 17662], 80, 'oak', 22], [[27360, 17760], [27400, 17800], 60, 'oak', 20]],
    lampRows: [[[26300, 17418], [26900, 17460], 150], [[27000, 17500], [27350, 17680], 150]],
    benches: [[26400, 17416, 3.18], [26760, 17440, 3.22], [27060, 17512, 3.5], [26192, 17378, -2.36], [26108, 17378, 2.36], [26108, 17462, 0.79], [26192, 17462, -0.79]],
    items: [{ type: 'obelisk', x: 26150, y: 17420, a: Math.PI / 2, h: 64, solid: [7, 7, 64], text: 'MILL CREEK VALLEY', sub: 'A neighbourhood remembered' },
      { type: 'beds', x: 26625, y: 17386, a: 0, w: 96, d: 66, n: 4 }, { type: 'shed', x: 26690, y: 17372, a: 0, w: 18, d: 16, col: [60, 96, 70], h: 18 }],
    fences: [{ pts: [[26570, 17346], [26712, 17346], [26712, 17428], [26570, 17428]], closed: true, kind: 'iron', h: 14, gate: 2 }] },
  // Adams Park, under the I-64 climb onto the double-deck (the real one is in Forest Park Southeast, just south of
  // here): a fenced basketball court, a playground, a sound wall along the highway where it is still low
  { name: 'Adams Park', label: [26450, 18200], mow: 0, sign: [26300, 18372, 0], subtitle: 'City of St. Louis Parks',
    poly: [[25920, 18110], [26150, 18060], [26400, 18030], [26700, 18060], [26860, 18110], [26990, 18200], [26990, 18382], [25920, 18382]],
    ground: [[fillRect(26150, 18240, 0, 121, 68), 'court'], [fillCircle(26530, 18250, 82, 24), 'chips', 'speckle']],
    paths: [[[[26530, 18384], [26530, 18334]], 10, 'conc'], [[[26300, 18350], [26760, 18350]], 9, 'conc']],
    rows: [[[25960, 18370], [26260, 18370], 70, 'small', 11], [[26640, 18372], [26960, 18372], 70, 'small', 11], [[26700, 18160], [26900, 18250], 90, 'oak', 26], [[26700, 18290], [26880, 18300], 90, 'oak', 24]],
    trees: [[25960, 18200, 'oak', 26], [26380, 18140, 'oak', 24]],
    lamps: [[26380, 18310], [26680, 18310], [26030, 18340]],
    benches: [[26440, 18338, 0], [26620, 18338, 0], [26300, 18318, 0]],
    items: [{ type: 'court', x: 26150, y: 18240, a: 0, w: 230, d: 124 }, { type: 'playground', x: 26530, y: 18250, a: 0 },
      { type: 'wall', pts: [[25925, 18116], [26150, 18068], [26400, 18040]], h: 30 }],
    fences: [{ pts: [[26021, 18164], [26279, 18164], [26279, 18316], [26021, 18316]], closed: true, h: 30, gate: 2 }, { pts: [[26400, 18040], [26700, 18068], [26860, 18118], [26985, 18205]], h: 20 }] },
  // the Gate District dog park and community garden, in the strip between the street grid and the I-44 ramp
  { name: 'Gate District Dog Park', label: [27230, 19000], mow: 1.4, sign: [27060, 18560, Math.PI / 2], subtitle: 'Dogs off leash inside the fence',
    poly: [[27070, 18520], [27340, 18520], [27380, 18900], [27420, 19400], [27420, 19620], [27070, 19620]],
    ground: [[[[27090, 18545], [27325, 18545], [27352, 18895], [27090, 18895]], 'dirt', 'speckle'], [[[27092, 19005], [27300, 19005], [27300, 19015], [27092, 19015]], 'gravel'], [[[27092, 19155], [27300, 19155], [27300, 19165], [27092, 19165]], 'gravel'], [[[27092, 19305], [27300, 19305], [27300, 19315], [27092, 19315]], 'gravel'], [[[27092, 19445], [27300, 19445], [27300, 19455], [27092, 19455]], 'gravel']],
    trees: [[27150, 18620, 'oak', 24], [27270, 18720, 'oak', 22], [27170, 18830, 'oak', 26]],
    rows: [[[27365, 18990], [27395, 19560], 75, 'oak', 20]],
    lamps: [[27090, 18930], [27090, 19300]],
    benches: [[27104, 18700, Math.PI / 2], [27104, 18780, Math.PI / 2], [27250, 19530, 0]],
    items: [{ type: 'beds', x: 27200, y: 19070, a: 0, w: 160, d: 90, n: 4 }, { type: 'beds', x: 27200, y: 19220, a: 0, w: 160, d: 90, n: 4 }, { type: 'beds', x: 27200, y: 19370, a: 0, w: 160, d: 90, n: 4 },
      { type: 'shed', x: 27340, y: 19090, a: Math.PI / 2, w: 26, d: 20, col: [64, 96, 64], h: 20 }, { type: 'table', x: 27330, y: 19480, a: 0 }, { type: 'table', x: 27150, y: 19500, a: 0.3 }],
    fences: [{ pts: [[27085, 18538], [27332, 18538], [27360, 18902], [27085, 18902]], closed: true, h: 18, gate: 3 },
      { pts: [[27085, 18960], [27388, 18960], [27406, 19590], [27085, 19590]], closed: true, kind: 'iron', h: 14, gate: 3 }] },
  // Des Peres Park, round the drainage channel: a playground and a picnic pavilion at the north end, oaks along
  // the banks, native prairie at the south end where the channel goes back underground, pines along I-55
  { name: 'Des Peres Park', label: [29790, 22180], mow: -0.15, sign: [29330, 21480, Math.PI / 2], subtitle: 'City of St. Louis Parks',
    poly: [[29343, 21228], [29990, 21240], [30020, 21640], [29970, 21827], [29912, 21982], [29828, 22139], [29740, 22296], [29652, 22453], [29565, 22610], [29470, 22700], [29290, 22700]],
    ground: [[fillCircle(29445, 21335, 80, 24), 'chips', 'speckle'], [[[29300, 22010], [29460, 22010], [29420, 22660], [29296, 22690]], 'prairie', 'prairie'], [[[29650, 22010], [29880, 22040], [29700, 22360], [29590, 22520]], 'prairie', 'prairie']],
    paths: [[[[29445, 21416], [29445, 21470]], 9, 'conc'], [[[29760, 21470], [29860, 21380]], 9, 'conc']],
    rows: [[[29380, 21620], [29365, 21890], 70, 'oak', 24], [[29470, 21640], [29445, 21880], 80, 'oak', 20], [[29960, 21660], [29735, 22250], 70, 'pine', 18], [[29930, 21280], [29975, 21600], 80, 'oak', 22]],
    lamps: [[29380, 21420], [29780, 21290], [29920, 21440]],
    benches: [[29370, 21440, 0], [29520, 21440, 0], [29470, 21990, 1.6]],
    items: [{ type: 'playground', x: 29445, y: 21335, a: 0 }, { type: 'shelter', x: 29860, y: 21350, a: 0, w: 70, d: 44 }, { type: 'table', x: 29790, y: 21430, a: 0 }, { type: 'table', x: 29935, y: 21432, a: 0 }] },
  // the Mississippi riverfront trail along the floodwall south of the Arch: the wall's land side painted with
  // murals (the real one is St. Louis's 'Mural Mile'), a bike trail, lamps and benches facing the paintings
  { name: 'Riverfront Trail', label: [31150, 19560], mow: 1.45, sign: [31070, 18760, Math.PI / 2], subtitle: 'Mural Mile on the floodwall',
    poly: [[31046, 18720], [31152, 18720], [31215, 19400], [31270, 19900], [31322, 20440], [31152, 20440], [31100, 19700], [31060, 19100]],
    paths: [[[[31092, 18722], [31150, 19400], [31195, 19900], [31236, 20438]], 16, 'asph']],
    rows: [[[31062, 18800], [31102, 19650], 80, 'small', 12], [[31112, 19720], [31160, 20420], 80, 'small', 12]],
    lampRows: [[[31078, 18760], [31133, 19400], 140], [[31140, 19470], [31222, 20420], 140]],
    benches: [[31118, 19010, 1.66], [31156, 19560, 1.66], [31192, 20000, 1.68], [31222, 20300, 1.7]],
    items: [{ type: 'floodwall', pts: [[31142, 18724], [31200, 19400], [31252, 19900], [31306, 20436]], h: 24, side: 1 }] },
  // McRee Town Commons, below the I-44 ramp west of Grand: a brick plaza round a fountain inside a wrought-iron
  // fence, the way St. Louis's private places and old squares are done, with a ring of oaks
  { name: 'McRee Town Commons', label: [27400, 20000], mow: 0.6, sign: [27080, 19990, Math.PI / 2], subtitle: 'City of St. Louis Parks',
    poly: [[27060, 19865], [27480, 19865], [27620, 19850], [27640, 19862], [27640, 20130], [27060, 20130]],
    ground: [[fillCircle(27400, 19995, 74, 32), 'brick', 'brick']],
    paths: [[[[27080, 19995], [27326, 19995]], 12, 'brick'], [[[27474, 19995], [27612, 19995]], 12, 'brick'], [[[27400, 20069], [27400, 20128]], 12, 'brick']],
    rows: [[[27120, 19900], [27580, 19900], 92, 'oak', 24], [[27120, 20095], [27580, 20095], 92, 'oak', 22]],
    lamps: [[27330, 19930], [27470, 19930], [27330, 20060], [27470, 20060]],
    benches: [[27400, 19939, Math.PI], [27400, 20051, 0], [27344, 19995, Math.PI / 2], [27456, 19995, -Math.PI / 2]],
    items: [{ type: 'fountain', x: 27400, y: 19995, r: 32 }],
    fences: [{ pts: [[27075, 19878], [27622, 19878], [27622, 20118], [27075, 20118]], closed: true, kind: 'iron', h: 16, gate: 3 }] },
  // the Mill Creek freight house: a brick rail shed beside the tracks east of Grand (the city's own industrial
  // design, 08r_bld_work.js) with a paved lot where trucks load
  { name: 'Mill Creek Freight House', label: [28120, 18250], paved: true,
    poly: [[27915, 18075], [28385, 18075], [28385, 18560], [28290, 18600], [27915, 18380]],
    ground: [[[[27915, 18075], [28385, 18075], [28385, 18560], [28290, 18600], [27915, 18380]], 'asph', 'speckle']],
    designs: [['in_railshed', 28196, 18402, 0.637 + Math.PI, 0.75]],
    rows: [[[27960, 18100], [28360, 18100], 64, 'small', 11]],
    lamps: [[27960, 18200], [28340, 18200]],
    slots: [[27990, 18160, 0], [28050, 18160, 0], [28110, 18160, 0], [28250, 18180, 1.57], [28320, 18190, 1.57]] },
  // a salvage yard on Broadway, between the I-55 ramps and the street: chain-link and old cars
  { name: 'Broadway Auto Salvage', label: [30720, 20250], paved: true, sign: [30886, 20250, Math.PI / 2], subtitle: 'We buy junk cars',
    poly: [[30575, 20060], [30866, 20060], [30876, 20450], [30565, 20450]],
    ground: [[[[30575, 20060], [30866, 20060], [30876, 20450], [30565, 20450]], 'gravel', 'speckle'], [[[30866, 20225], [30910, 20225], [30910, 20285], [30866, 20285]], 'gravel']],
    fences: [{ pts: [[30582, 20068], [30860, 20068], [30870, 20444], [30572, 20444]], closed: true, h: 26, gate: 1, gw: 56 }],
    items: [{ type: 'shed', x: 30640, y: 20400, a: 0, w: 70, d: 44, col: [150, 152, 148], h: 30, ribs: true, roof: [120, 124, 126] }],
    wrecks: [[30620, 20140, 1.57, 'sedan', '#7a6a58'], [30668, 20140, 1.52, 'classic', '#5c7a8a'], [30716, 20140, 1.6, 'pickup', '#8a4a3a'], [30764, 20140, 1.57, 'wagon', '#6e7a60'], [30812, 20142, 1.5, 'compact', '#a08a60'],
      [30620, 20280, -1.57, 'van', '#8a8a82'], [30668, 20282, -1.6, 'sedan', '#4a5a7a'], [30716, 20280, -1.55, 'muscle', '#6a2e2a'], [30764, 20280, -1.57, 'suv', '#5a6050'], [30812, 20282, -1.62, 'luxury', '#3a3a3e'], [30740, 20380, 0.1, 'taxi', '#b89a3a']] },
];
