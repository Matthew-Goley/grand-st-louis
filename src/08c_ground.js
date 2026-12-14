// ---------- the ground: the 2D city map, baked into textures for the 3D view ----------
// The old top-down art (beach, roads and their markings, sidewalks, lots, parks, pools, rooftops) is drawn
// with the 2D canvas into square tiles that become WebGL textures. Fine tiles (256 x 256, two texels a unit)
// cover the ground near the camera, coarse tiles (1024 x 1024, half a texel a unit) the rest of the view,
// and one texture of the whole island fills in while tiles are still being drawn. Rooftops are baked into
// the same textures: the 3D roofs sample them at their x, y, so the roof art lines up with the buildings.
// The alpha channel marks water (alpha 0.5) so the ground shader can make it ripple and shine.
const RIVER_C = '#2e6f86';
const rectVis = (x, y, w, h) => x < VB.x1 && x + w > VB.x0 && y < VB.y1 && y + h > VB.y0;
function circle(x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
function ell(x, y, rx, ry) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill(); }
const polyPath = (P, closed) => { const p = new Path2D(); P.forEach((q, i) => (i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1]))); if (closed) p.closePath(); return p; };
// the parts of an edge at ground level (raised parts are drawn as 3D decks), as point runs
function groundRuns(e) {
  if (!e.z) return [e.pts];
  const out = []; let run = [];
  e.pts.forEach((p, i) => { if (e.z[i] <= 3 && e.z[i] >= -0.5) run.push(p); else { if (run.length > 1) out.push(run); run = []; } });
  if (run.length > 1) out.push(run);
  return out;
}
const strokeRun = (P, w) => { ctx.lineWidth = w; ctx.beginPath(); P.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.stroke(); };
// map data that the baker draws, prepared once: paths and bounding boxes
const BK = { ready: false, land: [], edges: [] };
function bakePrep() {
  const W = world;
  BK.land = W.lands.map(L => ({ path: polyPath(L.poly, true), decor: L.decor }));
  BK.rivers = (W.rivers || []).map(r => polyPath(r.poly, true));
  // the open cuttings of sunken roads (not the roofed tunnel under a highway): cut out of the ground
  // texture so the road down in them shows through; the 3D kerbs along their edges hide the seam
  BK.holes = [];
  for (const e of W.edges) {
    if (!e.z || !e.z.some(z => z < -0.5)) continue;
    let run = null;
    for (let i = 0; i + 1 < e.pts.length; i++) {
      const open = (e.z[i] < -0.5 || e.z[i + 1] < -0.5) && (e.kind === 'carriage' ? !hwRoofAt((e.pts[i][0] + e.pts[i + 1][0]) / 2, (e.pts[i][1] + e.pts[i + 1][1]) / 2) : !underRoof((e.pts[i][0] + e.pts[i + 1][0]) / 2, (e.pts[i][1] + e.pts[i + 1][1]) / 2, ROOF_W + e.w / 2 + 30)); // not under any of the highway's lanes (a highway's own dip is open all along)
      if (open) { if (!run) { run = { pts: [e.pts[i]], w: e.w + 8 }; BK.holes.push(run); } run.pts.push(e.pts[i + 1]); } else run = null;
    }
  }
  // the median floor in a dip, too
  for (const m of W.medians || []) {
    let run = null;
    for (let i = 0; i + 1 < m.pts.length; i++) {
      if ((m.z[i] < -0.5 || m.z[i + 1] < -0.5) && !hwRoofAt((m.pts[i][0] + m.pts[i + 1][0]) / 2, (m.pts[i][1] + m.pts[i + 1][1]) / 2)) { if (!run) { run = { pts: [m.pts[i]], w: 2 * MED_HALF }; BK.holes.push(run); } run.pts.push(m.pts[i + 1]); } else run = null;
    }
  }
  // the downtown fill's open drainage channel (08z_fill.js)
  FILL.holes(BK.holes);
  // the medians' runs on the ground, painted as concrete under the carriageways
  BK.medians = (W.medians || []).map(m => {
    const runs = []; let run = null;
    for (let i = 0; i + 1 < m.pts.length; i++) {
      if (Math.abs(m.z[i]) <= 0.5 || Math.abs(m.z[i + 1]) <= 0.5) { if (!run) { run = [m.pts[i]]; runs.push(run); } run.push(m.pts[i + 1]); } else run = null;
    }
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const p of m.pts) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
    return { runs, x: x0 - 40, y: y0 - 40, w: x1 - x0 + 80, h: y1 - y0 + 80 };
  });
  // where a highway ends in ramps (one or more ramps carry on from its end, or come into its start, at one node):
  // the asphalt widens or narrows smoothly between the carriageway and the ramps until they part, instead of the
  // carriageway stopping in a round end and the ramps starting from a single narrow neck (BK.gores, polygons)
  BK.gores = [];
  const at = W.nodes.map(() => []);
  for (const e of W.edges) { at[e.a].push(e); if (e.b !== e.a) at[e.b].push(e); }
  at.forEach((L, ni) => {
    const C = L.filter(e => e.kind === 'carriage'), Rs = L.filter(e => e.kind === 'ramp');
    if (C.length !== 1 || Rs.length < 1) return;
    const N = W.nodes[ni], c = C[0], cp = c.b === ni ? c.pts : c.pts.slice().reverse(), m = cp.length;
    let ux = cp[m - 1][0] - cp[m - 2][0], uy = cp[m - 1][1] - cp[m - 2][1]; const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
    const nx = -uy, ny = ux;
    // each ramp as a path away from the node, sampled by distance
    const path = e => { const P = e.a === ni ? e.pts : e.pts.slice().reverse(), Z = e.z ? (e.a === ni ? e.z : e.z.slice().reverse()) : null, cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
      return { e, at: s => { let i = 0; while (i < cum.length - 2 && cum[i + 1] < s) i++; const t = clamp((s - cum[i]) / ((cum[i + 1] - cum[i]) || 1), 0, 1), dx = P[i + 1][0] - P[i][0], dy = P[i + 1][1] - P[i][1], l = Math.hypot(dx, dy) || 1; return [P[i][0] + dx * t, P[i][1] + dy * t, -dy / l, dx / l, Z ? Z[i] + (Z[i + 1] - Z[i]) * t : 0]; }, L: cum[cum.length - 1] }; };
    const ps = Rs.map(path).map(p => { const q = p.at(Math.min(200, p.L)); return Object.assign(p, { lat: (q[0] - N.x) * nx + (q[1] - N.y) * ny }); }).sort((a, b) => a.lat - b.lat);
    const lo = ps[0], hi = ps[ps.length - 1], cw = c.w / 2 + 4, rw = e => e.w / 2 + 4;
    // how far until the outermost two have parted (or one leaves the ground); a single ramp narrows over 260
    let Lg = 60;
    for (let sq = 20; sq < Math.min(lo === hi ? 260 : 700, lo.L, hi.L); sq += 10) { const a = lo.at(sq), b = hi.at(sq); Lg = sq; if ((lo !== hi && Math.hypot(a[0] - b[0], a[1] - b[1]) >= rw(lo.e) + rw(hi.e)) || a[4] > 3 || b[4] > 3) break; }
    const side = (p, sd) => { const out = []; for (let sq = 0; sq <= Lg + 0.1; sq += 10) { const q = p.at(sq), k = Math.sign(q[2] * nx + q[3] * ny) || 1, t = sq / Lg, w = t * t * (3 - 2 * t);
      const kx = q[0] + q[2] * k * sd * rw(p.e), ky = q[1] + q[3] * k * sd * rw(p.e), cx = N.x + ux * sq + nx * sd * cw, cy = N.y + uy * sq + ny * sd * cw;
      out.push([cx + (kx - cx) * w, cy + (ky - cy) * w]); } return out; };
    const A = side(hi, 1), B = side(lo, -1), qa = hi.at(Lg), qb = lo.at(Lg), ka = Math.sign(qa[2] * nx + qa[3] * ny) || 1, kb = Math.sign(qb[2] * nx + qb[3] * ny) || 1;
    const poly = [[N.x - ux * 20 + nx * cw, N.y - uy * 20 + ny * cw], ...A, [qa[0] - qa[2] * ka * rw(hi.e), qa[1] - qa[3] * ka * rw(hi.e)], [qb[0] + qb[2] * kb * rw(lo.e), qb[1] + qb[3] * kb * rw(lo.e)], ...B.reverse(), [N.x - ux * 20 - nx * cw, N.y - uy * 20 - ny * cw]];
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const q of poly) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }
    BK.gores.push({ poly, sides: [A, B], x: x0 - 20, y: y0 - 20, w: x1 - x0 + 40, h: y1 - y0 + 40 });
  });
  BK.edges = W.edges.map(e => {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const p of e.pts) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
    const m = e.w / 2 + (e.walk || 0) + 8;
    return { e, x: x0 - m, y: y0 - m, w: x1 - x0 + 2 * m, h: y1 - y0 + 2 * m, runs: groundRuns(e) };
  });
  BK.ready = true;
}
function drawSea() { ctx.fillStyle = RIVER_C; ctx.fillRect(VB.x0, VB.y0, VB.x1 - VB.x0, VB.y1 - VB.y0); }
const visEdges = () => BK.edges.filter(q => rectVis(q.x, q.y, q.w, q.h));
// line markings: offset copies of the road's middle line, solid or dashed
function markLine(runs, off, col, w, dash) {
  ctx.strokeStyle = col; ctx.setLineDash(dash || []);
  for (const P of runs) strokeRun(off ? offsetPoly(P, off) : P, w);
  ctx.setLineDash([]);
}
// a polyline with a stretch cut off each end
function trimRun(P, a, b) {
  const c = [0]; for (let i = 1; i < P.length; i++) c.push(c[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const L = c[c.length - 1]; if (L <= a + b + 20) return [];
  const at = s => { let i = 0; while (i < c.length - 2 && c[i + 1] < s) i++; const t = (s - c[i]) / ((c[i + 1] - c[i]) || 1); return [P[i][0] + (P[i + 1][0] - P[i][0]) * t, P[i][1] + (P[i + 1][1] - P[i][1]) * t]; };
  const out = [at(a)]; for (let i = 0; i < P.length; i++) if (c[i] > a && c[i] < L - b) out.push(P[i]); out.push(at(L - b));
  return out;
}
function drawGroundStatic() {
  const W = world, E = visEdges();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // riverbanks, then the land
  for (const L of BK.land) { ctx.strokeStyle = '#b9a477'; ctx.lineWidth = 90; ctx.stroke(L.path); }
  for (const L of BK.land) { ctx.fillStyle = PAT.grass; ctx.fill(L.path); }
  for (const L of BK.land) { ctx.strokeStyle = 'rgba(120,98,60,0.5)'; ctx.lineWidth = 6; ctx.stroke(L.path); }
  // the rivers: a sandy bank, then the water
  for (const P of BK.rivers) { ctx.strokeStyle = '#b9a477'; ctx.lineWidth = 90; ctx.stroke(P); }
  for (const P of BK.rivers) { ctx.fillStyle = RIVER_C; ctx.fill(P); ctx.strokeStyle = 'rgba(120,98,60,0.5)'; ctx.lineWidth = 6; ctx.stroke(P); }
  // paved city districts
  for (const pv of W.paved || []) if (rectVis(pv.x - pv.r, pv.y - pv.r, pv.r * 2, pv.r * 2)) {
    ctx.fillStyle = PAT.lot;
    if (pv.sq) ctx.fillRect(pv.x - pv.r, pv.y - pv.r, pv.r * 2, pv.r * 2); // (downtown's and Clayton's, square by the map's cells)
    else { ctx.beginPath(); ctx.arc(pv.x, pv.y, pv.r, 0, TAU); ctx.fill(); }
  }
  // Forest Park and the lakes
  for (const pk of W.parks) if (rectVis(pk.x - pk.rx * 1.1, pk.y - pk.ry * 1.1, pk.rx * 2.2, pk.ry * 2.2)) { ctx.fillStyle = PAT.park; ctx.beginPath(); ctx.ellipse(pk.x, pk.y, pk.rx * 1.08, pk.ry * 1.08, 0, 0, TAU); ctx.fill(); }
  for (const p of W.ponds) if (rectVis(p.x - p.rx - 20, p.y - p.rx - 20, p.rx * 2 + 40, p.rx * 2 + 40)) {
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a);
    ctx.fillStyle = '#c9bb92'; ctx.beginPath(); ctx.ellipse(0, 0, p.rx + 10, p.ry + 10, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#3f8aa0'; ctx.beginPath(); ctx.ellipse(0, 0, p.rx, p.ry, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  // the airport's runways, taxiways and apron
  for (const r of W.runways) {
    const rad = Math.hypot(r.w, r.h) / 2;
    if (!rectVis(r.x - rad, r.y - rad, rad * 2, rad * 2)) continue;
    ctx.save(); ctx.translate(r.x, r.y); ctx.rotate(r.a);
    ctx.fillStyle = r.run ? PAT.hwy : PAT.conc; ctx.fillRect(-r.w / 2, -r.h / 2, r.w, r.h);
    if (r.run) {
      ctx.fillStyle = 'rgba(245,245,240,0.9)';
      for (let x = -r.w / 2 + 160; x < r.w / 2 - 160; x += 110) ctx.fillRect(x, -3, 60, 6);
      for (const end of [-1, 1]) for (let k = -5; k <= 5; k++) ctx.fillRect(end * (r.w / 2 - 60) - 30, k * 14 - 4, 60, 8);
      ctx.fillRect(-r.w / 2, -r.h / 2 + 6, r.w, 3); ctx.fillRect(-r.w / 2, r.h / 2 - 9, r.w, 3);
    } else if (r.taxi) { ctx.fillStyle = '#e2b53a'; if (r.w >= r.h) ctx.fillRect(-r.w / 2, -1.5, r.w, 3); else ctx.fillRect(-1.5, -r.h / 2, 3, r.h); }
    else { ctx.strokeStyle = 'rgba(226,181,58,0.8)'; ctx.lineWidth = 3; for (let x = -r.w / 2 + 90; x < r.w / 2 - 60; x += 180) { ctx.beginPath(); ctx.moveTo(x, -r.h / 2 + 20); ctx.lineTo(x, r.h / 2 - 30); ctx.stroke(); } }
    ctx.restore();
  }
  // Lambert's airfield: runways with their markings, taxiways, aprons and car parks (08s_lambert.js)
  LAM.paint(ctx);
  // the downtown fill: the rail corridor, the channel's concrete apron and the small parks (08z_fill.js)
  FILL.paint(ctx);
  // lots in front of buildings: car parks with bays, driveways across lawns
  for (const L of W.lots) {
    if (L.type === 'none') continue;
    const rad = Math.hypot(L.hw, L.hd);
    if (!rectVis(L.x - rad, L.y - rad, rad * 2, rad * 2)) continue;
    ctx.save(); ctx.translate(L.x, L.y); ctx.rotate(L.a);
    if (L.type === 'fore') {
      // a gas station's forecourt: plain concrete slabs, no bays (08x_gas.js)
      ctx.fillStyle = '#a9a69e'; ctx.fillRect(-L.hw, -L.hd, L.hw * 2, L.hd * 2);
      ctx.strokeStyle = 'rgba(60,58,54,0.22)'; ctx.lineWidth = 1.2; ctx.beginPath();
      for (let x = -L.hw + 40; x < L.hw; x += 40) { ctx.moveTo(x, -L.hd); ctx.lineTo(x, L.hd); }
      for (let y = -L.hd + 40; y < L.hd; y += 40) { ctx.moveTo(-L.hw, y); ctx.lineTo(L.hw, y); }
      ctx.stroke();
    } else if (L.type === 'park') {
      ctx.fillStyle = PAT.asphalt; ctx.fillRect(-L.hw, -L.hd, L.hw * 2, L.hd * 2);
      ctx.strokeStyle = 'rgba(240,240,232,0.75)'; ctx.lineWidth = 2; ctx.beginPath();
      for (let x = -L.hw + 16; x < L.hw - 10; x += 32) { ctx.moveTo(x, -L.hd + 6); ctx.lineTo(x, -L.hd + Math.min(L.hd * 2 - 12, 46)); }
      ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(160,200,110,0.18)'; ctx.fillRect(-L.hw, -L.hd, L.hw * 2, L.hd * 2);
    }
    ctx.restore();
  }
  // the city's suburban houses: a concrete driveway from the garage to the curb (b.drive)
  ctx.strokeStyle = '#a39e95'; ctx.lineCap = 'butt';
  for (const b of W.buildings) if (b.drive) {
    const [x0, y0, x1, y1] = b.drive;
    if (!rectVis(Math.min(x0, x1) - 20, Math.min(y0, y1) - 20, Math.abs(x1 - x0) + 40, Math.abs(y1 - y0) + 40)) continue;
    ctx.lineWidth = 26; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  }
  for (const b of W.buildings) if (b.driveway && !b.drive && !b.proto && rectVis(b.x - 120, b.y - 120, 240, 240)) {
    const [dx, dy] = b.driveway, ang = b.a;
    ctx.save(); ctx.translate(dx, dy); ctx.rotate(Math.atan2(dy - b.y, dx - b.x) - Math.PI / 2 + Math.PI / 2);
    ctx.restore();
    ctx.strokeStyle = '#9a968e'; ctx.lineWidth = 26; ctx.lineCap = 'butt';
    const fx = dx - b.x, fy = dy - b.y, l = Math.hypot(fx, fy) || 1;
    ctx.beginPath(); ctx.moveTo(dx - fx / l * 10, dy - fy / l * 10); ctx.lineTo(dx + fx / l * 70, dy + fy / l * 70); ctx.stroke();
    ctx.lineCap = 'round'; void ang;
  }
  // Forest Park and the mansion's grounds are parkland (their GEO.plan.zones)
  ctx.fillStyle = PAT.park;
  for (const Z of (W.plan && W.plan.zones) || []) if (Z.name === 'The Mansion' && rectVis(Z.x0, Z.y0, Z.x1 - Z.x0, Z.y1 - Z.y0)) ctx.fillRect(Z.x0, Z.y0, Z.x1 - Z.x0, Z.y1 - Z.y0);
  // Forest Park's own ground: lawns, woods, golf courses, water, plazas and paths (08zp_forest.js)
  FP.paint(ctx);
  // sidewalks, then the roads on top
  ctx.strokeStyle = PAT.walk;
  for (const q of E) if (q.e.walk) for (const P of q.runs) strokeRun(P, q.e.w + q.e.walk * 2);
  // junctions: the sidewalk corners, so kerbs meet cleanly whatever the angle
  const JN = W.nodes.filter(N => N.poly && rectVis(N.x - N.r - 120, N.y - N.r - 120, N.r * 2 + 240, N.r * 2 + 240));
  ctx.fillStyle = PAT.walk;
  for (const N of JN) if (N.wpoly) { ctx.beginPath(); N.wpoly.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); ctx.fill(); }
  // a highway's park lid: the park carries on over it
  ctx.strokeStyle = PAT.park; ctx.lineCap = 'butt';
  for (const g of W.tunSegs || []) if (g[4] && rectVis(Math.min(g[0], g[2]) - 260, Math.min(g[1], g[3]) - 260, Math.abs(g[2] - g[0]) + 520, Math.abs(g[3] - g[1]) + 520)) { ctx.lineWidth = 2 * (HW_OFF + CARR_HALF) + 120; ctx.beginPath(); ctx.moveTo(g[0], g[1]); ctx.lineTo(g[2], g[3]); ctx.stroke(); }
  ctx.lineCap = 'round';
  // the highways' concrete medians, under the carriageways' edges
  ctx.strokeStyle = PAT.conc;
  for (const m of BK.medians) if (rectVis(m.x, m.y, m.w, m.h)) for (const P of m.runs) strokeRun(P, 2 * MED_HALF + 6);
  // (the shoulders along the sides of a fork where a highway ends in ramps: only its sides, none across the road)
  ctx.strokeStyle = 'rgba(150,150,140,0.55)'; for (const g of BK.gores) if (rectVis(g.x, g.y, g.w, g.h)) for (const S of g.sides) strokeRun(S, 16);
  for (const q of E) { if (q.e.kind === 'carriage' || q.e.kind === 'ramp') { ctx.strokeStyle = 'rgba(150,150,140,0.55)'; for (const P of q.runs) strokeRun(P, q.e.w + 16); } }
  for (const q of E) { ctx.strokeStyle = q.e.hwy || q.e.kind === 'ramp' ? PAT.hwy : PAT.asphalt; for (const P of q.runs) strokeRun(P, q.e.w); }
  // the forks where a highway ends in ramps: the asphalt (their shoulders went in with the others)
  for (const g of BK.gores) if (rectVis(g.x, g.y, g.w, g.h)) {
    ctx.beginPath(); g.poly.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.closePath();
    ctx.fillStyle = PAT.hwy; ctx.fill();
  }
  // markings
  ctx.lineCap = 'butt';
  if (!BK.coarse) for (const q of E) {
    const e = q.e;
    let R = q.runs;
    if (e.kind === 'carriage' || e.kind === 'ramp') {
      const half = e.lanes * e.laneW / 2;
      // a ramp's lines start once it has left the highway and stop before the junction
      R = e.kind === 'ramp' ? q.runs.map(P => trimRun(P, 220, 120)).filter(P => P.length > 1) : q.runs;
      markLine(R, -half, '#e2b53a', 2.5); markLine(R, half, 'rgba(240,240,232,0.85)', 2.5);
      for (let k = 1; k < e.lanes; k++) markLine(R, -half + k * e.laneW, 'rgba(240,240,232,0.8)', 2.5, [24, 30]);
    } else if (e.kind === 'rural') markLine(R, 0, '#e2b53a', 2, [18, 22]);
    else {
      const m = e.median / 2;
      if (e.kind === 'local') markLine(R, 0, 'rgba(226,181,58,0.85)', 2, [14, 18]);
      else { markLine(R, -m - 2.2, '#e2b53a', 2); markLine(R, m + 2.2, '#e2b53a', 2); }
      for (let k = 1; k < e.lanes; k++) for (const sd of [-1, 1]) markLine(R, sd * (m + k * e.laneW), 'rgba(238,236,226,0.8)', 2, [16, 18]);
    }
  }
  // junctions: clear the markings inside, then crosswalks and stop lines
  if (!BK.coarse) for (const N of W.nodes) {
    if (N.r <= 0 || !rectVis(N.x - N.r - 60, N.y - N.r - 60, N.r * 2 + 120, N.r * 2 + 120)) continue;
    // the junction itself: plain asphalt out to its kerb corners, so no lines run through it
    ctx.fillStyle = PAT.asphalt; ctx.beginPath();
    if (N.poly) { N.poly.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); }
    else ctx.arc(N.x, N.y, N.r - 2, 0, TAU);
    ctx.fill();
    if (!N.xw) continue;
    for (const x of N.xw) {
      ctx.save(); ctx.translate(x.x, x.y); ctx.rotate(x.ang);
      ctx.fillStyle = 'rgba(240,240,232,0.85)';
      if (N.sig === 1) for (let c = -x.len / 2 + 4; c < x.len / 2 - 4; c += 12) ctx.fillRect(-7, c, 14, 7);
      ctx.fillRect(13, -x.len / 2 + 4, 4, x.len / 2 - 6);
      ctx.restore();
    }
  }
  ctx.lineCap = 'round';
  // a soft shadow at the foot of every building
  ctx.fillStyle = 'rgba(30,30,26,0.22)';
  bakeBuildings(b => { if (b.kind === 'leg') return; ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a); ctx.fillRect(-b.hw - 5, -b.hd - 5, b.hw * 2 + 10, b.hd * 2 + 10); ctx.restore(); });
}
let bakeStamp = 0;
function bakeBuildings(fn) {
  const W = world, GN = W.GN, GC = W.GC;
  bakeStamp++;
  const cx0 = clamp(Math.floor(VB.x0 / GC), 0, GN - 1), cx1 = clamp(Math.floor(VB.x1 / GC), 0, GN - 1), cy0 = clamp(Math.floor(VB.y0 / GC), 0, GN - 1), cy1 = clamp(Math.floor(VB.y1 / GC), 0, GN - 1);
  for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) for (const b of W.bGrid[cy * GN + cx]) {
    if (b.bakeStamp === bakeStamp) continue;
    b.bakeStamp = bakeStamp; fn(b);
  }
}
function drawRoofs() { /* rooftops are 3D now */ }
// opaque wherever water shows on the finished map, clear wherever land or a bridge covers it
function drawWaterMask() {
  const W = world, m = ctx;
  m.globalCompositeOperation = 'source-over'; m.fillStyle = '#fff';
  m.fillRect(VB.x0 - 20, VB.y0 - 20, VB.x1 - VB.x0 + 40, VB.y1 - VB.y0 + 40);
  m.globalCompositeOperation = 'destination-out';
  for (const L of BK.land) m.fill(L.path);
  m.globalCompositeOperation = 'source-over';
  for (const P of BK.rivers) m.fill(P);
  FP.waterMask(m); // (Forest Park's lakes, lagoon and basin, 08zp_forest.js)
  for (const p of W.ponds) if (rectVis(p.x - p.rx, p.y - p.rx, p.rx * 2, p.rx * 2)) { m.save(); m.translate(p.x, p.y); m.rotate(p.a); m.beginPath(); m.ellipse(0, 0, p.rx - 2, p.ry - 2, 0, 0, TAU); m.fill(); m.restore(); }
  m.globalCompositeOperation = 'destination-out'; m.lineJoin = 'round'; m.strokeStyle = '#000';
  for (const q of visEdges()) for (const P of q.runs) { m.lineWidth = q.e.w + (q.e.walk || 8) * 2 + 4; m.beginPath(); P.forEach((p, i) => (i ? m.lineTo(p[0], p[1]) : m.moveTo(p[0], p[1]))); m.stroke(); }
  m.globalCompositeOperation = 'source-over';
}
// draws world area [x0, x0 + span] square into canvas g (res pixels across), limited to the pixel rect q
function bakeArea(g, mg, res, x0, y0, span, q) {
  const s = res / span, saved = ctx, keep = { x0: VB.x0, y0: VB.y0, x1: VB.x1, y1: VB.y1 };
  const qx = q ? q[0] : 0, qy = q ? q[1] : 0, qw = q ? q[2] : res, qh = q ? q[3] : res;
  VB.x0 = x0 + qx / s - 4; VB.y0 = y0 + qy / s - 4; VB.x1 = x0 + (qx + qw) / s + 4; VB.y1 = y0 + (qy + qh) / s + 4;
  ctx = g;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.beginPath(); g.rect(qx, qy, qw, qh); g.clip();
  g.setTransform(s, 0, 0, s, -x0 * s, -y0 * s);
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  g.fillStyle = '#17465f'; g.fillRect(VB.x0, VB.y0, VB.x1 - VB.x0, VB.y1 - VB.y0);
  if (!BK.ready) bakePrep();
  BK.coarse = s < 0.3; // the whole-island texture skips the fine markings
  drawSea(); drawGroundStatic();
  g.restore();
  // the water mask, at half resolution, then punched into the tile's alpha
  const ms = mg.width / res;
  ctx = mg;
  mg.save(); mg.setTransform(1, 0, 0, 1, 0, 0); mg.clearRect(qx * ms, qy * ms, qw * ms, qh * ms); mg.beginPath(); mg.rect(qx * ms, qy * ms, qw * ms, qh * ms); mg.clip();
  mg.setTransform(s * ms, 0, 0, s * ms, -x0 * s * ms, -y0 * s * ms);
  drawWaterMask();
  mg.restore();
  ctx = saved;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 0.5;
  g.drawImage(mg.canvas, qx * ms, qy * ms, qw * ms, qh * ms, qx, qy, qw, qh);
  g.restore();
  // fully clear over the open cuttings: the ground shader leaves those pixels out
  if (BK.holes.length) {
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.beginPath(); g.rect(qx, qy, qw, qh); g.clip();
    g.setTransform(s, 0, 0, s, -x0 * s, -y0 * s); g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 1;
    g.lineCap = 'butt'; g.lineJoin = 'round'; g.strokeStyle = '#000';
    for (const h of BK.holes) { g.lineWidth = h.w; g.beginPath(); h.pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); }
    g.restore();
  }
  VB.x0 = keep.x0; VB.y0 = keep.y0; VB.x1 = keep.x1; VB.y1 = keep.y1;
}

// ---------- the tile cache ----------
const GT = {
  lv: [{ size: C0, res: 512, max: 52, tiles: new Map(), pool: [] }, { size: CH, res: 512, max: 34, tiles: new Map(), pool: [] }],
  L2: null, L2rect: null, near: 560, stamp: 0, req: [], job: null, cv: null, g: null, mcv: null, mg: null, budget: 5,
};
function makeTileTex(res, levels) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texStorage2D(gl.TEXTURE_2D, levels, gl.RGBA8, res, res);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  if (GQ.aniso) gl.texParameterf(gl.TEXTURE_2D, GQ.aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, GQ.maxAniso));
  return t;
}
function groundSetup() {
  const touch = GQ.soft; // a lighter tile cache without a graphics card
  GT.lv[0].res = GQ.soft ? 256 : touch ? 384 : 512; GT.lv[0].max = touch ? 30 : 52; GT.lv[1].max = touch ? 22 : 34; GT.near = GQ.soft ? 0 : touch ? 460 : 560; GT.budget = GQ.soft ? 3 : 5;
  for (const L of GT.lv) { L.tiles.clear(); L.pool.length = 0; }
  GT.job = null; GT.req.length = 0;
  GT.cv = document.createElement('canvas'); GT.cv.width = GT.cv.height = 512; GT.g = GT.cv.getContext('2d', { willReadFrequently: true });
  GT.mcv = document.createElement('canvas'); GT.mcv.width = GT.mcv.height = 256; GT.mg = GT.mcv.getContext('2d', { willReadFrequently: true });
  // the whole island once, used far away and while finer tiles are still being drawn
  const res = touch ? 1024 : 2048, cv = document.createElement('canvas'), mcv = document.createElement('canvas');
  cv.width = cv.height = res; mcv.width = mcv.height = res / 2;
  bakeArea(cv.getContext('2d', { willReadFrequently: true }), mcv.getContext('2d', { willReadFrequently: true }), res, 0, 0, WORLD, null);
  GT.L2 = makeTileTex(res, Math.floor(Math.log2(res)) + 1);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, cv);
  gl.generateMipmap(gl.TEXTURE_2D);
  GT.L2rect = [0, 0, WORLD, WORLD];
  cv.width = cv.height = 1; mcv.width = mcv.height = 1;
}
// throws away the finer tiles so they get drawn again (after the web font arrives, for the rooftop lettering)
function groundFlush() { for (const L of GT.lv) { for (const t of L.tiles.values()) if (t.tex) L.pool.push(t.tex); L.tiles.clear(); } GT.job = null; }
function tileRect(lv, cx, cy) {
  const L = GT.lv[lv], pad = 4, span = L.size * L.res / (L.res - 2 * pad), o = (span - L.size) / 2;
  return [cx * L.size - o, cy * L.size - o, span, span];
}
// the tile at a level if it is ready; otherwise asks for it to be drawn (lower prio draws sooner).
// optional requests (tiles just out of view, fetched ahead) are dropped when the cache is nearly full.
function wantTile(lv, cx, cy, prio, optional) {
  const L = GT.lv[lv], key = cy * 64 + cx;
  let t = L.tiles.get(key);
  if (t && t.ready) { t.used = GT.stamp; return t; }
  if (optional && !t && L.tiles.size >= L.max - 3) return null;
  if (!t) { t = { lv, cx, cy, key, ready: false, tex: null, rect: tileRect(lv, cx, cy), used: GT.stamp, step: 0 }; L.tiles.set(key, t); }
  t.used = GT.stamp;
  if (t.reqStamp !== GT.stamp) { t.reqStamp = GT.stamp; t.prio = prio; GT.req.push(t); } else t.prio = Math.min(t.prio, prio);
  return null;
}
function evict(L) {
  if (L.tiles.size <= L.max) return;
  let worst = null;
  for (const t of L.tiles.values()) if (t.used < GT.stamp - 1 && (!worst || t.used < worst.used)) worst = t;
  if (!worst || worst === (GT.job && GT.job.t)) return;
  if (worst.tex) L.pool.push(worst.tex);
  L.tiles.delete(worst.key);
}
// one step of drawing a tile: fine tiles in one go, coarse tiles in four quarters over four frames
function bakeStep(t) {
  const L = GT.lv[t.lv], res = L.res, [x0, y0, span] = t.rect;
  if (GT.cv.width !== res) { GT.cv.width = GT.cv.height = res; GT.mcv.width = GT.mcv.height = res / 2; }
  const parts = t.lv === 0 ? 1 : 4, h = res / 2;
  const q = parts === 1 ? null : [(t.step % 2) * h, Math.floor(t.step / 2) * h, h, h];
  bakeArea(GT.g, GT.mg, res, x0, y0, span, q);
  t.step++;
  if (t.step < parts) return false;
  if (!t.tex) t.tex = L.pool.pop() || makeTileTex(res, Math.floor(Math.log2(res)) + 1);
  gl.bindTexture(gl.TEXTURE_2D, t.tex);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, GT.cv);
  gl.generateMipmap(gl.TEXTURE_2D);
  t.ready = true; t.step = 0;
  return true;
}
function pumpBakes(budget) {
  const t0 = performance.now();
  GT.req.sort((a, b) => a.prio - b.prio);
  let did = 0;
  while (performance.now() - t0 < budget || did === 0) {
    let t = GT.job && GT.job.t;
    if (t && (t.ready || !GT.lv[t.lv].tiles.has(t.key))) { GT.job = null; t = null; }
    if (!t) {
      // a coarse tile already half drawn finishes first, unless a fine one is wanted much more
      t = GT.req.find(r => !r.ready && GT.lv[r.lv].tiles.has(r.key)) || null;
      if (!t) break;
      GT.req.splice(GT.req.indexOf(t), 1);
      if (t.step > 0 && t !== (GT.job && GT.job.t)) t.step = 0;
      GT.job = { t };
    }
    if (bakeStep(t)) { GT.job = null; evict(GT.lv[t.lv]); }
    did++;
    if (did > 12) break;
  }
  GT.req.length = 0;
}
// bakes everything the camera wants right now, without a time limit (used at start-up)
function primeGround() {
  const t0 = performance.now();
  for (let n = 0; n < 6; n++) { renderGroundRequests(); if (!GT.req.length) break; pumpBakes(400); }
  if (GQ.boot) GQ.boot.prime = Math.round(performance.now() - t0);
}
