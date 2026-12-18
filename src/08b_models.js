// ---------- 3D models: vehicles, people, the helicopter and the static city ----------
// ---------- cars ----------
// Every car is modelled from its description in CAR_DEF (further down), drawn the way a car designer would: a
// side profile (the line along the top of the body: nose, hood, beltline, trunk; and the line along the
// bottom), a plan (how wide the body is along its length; its corners are rounded off), and the glasshouse
// (windscreen, roof, rear window). buildCarMesh turns that into smooth lofted surfaces: rings of points across
// the car at stations along its length, joined into a skin. The body's bottom edge rises round each wheel,
// which makes the wheel arches. Windows, lights, the grille and trim are decals: thin patches laid onto the
// finished surface by shooting rays at it (carDecal), so they follow its curves exactly.
// Units: one unit is one map pixel, about 11 cm. x runs forward, y up, z across; the wheels stand on y = 0.
const GLASS = [26, 36, 48], TRIM = [34, 34, 38], TIRE = [18, 18, 20], HUB = [66, 68, 72], POLE = [47, 50, 55];
const MESH = { cars: {}, ped: null, player: [], heli: null, crate: null, beam: null, quad: null, sky: null };
// colours used on every car: black plastic trim, chrome, the glass, a darker glass surround, number plates
const CK = { blk: [30, 31, 34], blk2: [44, 45, 48], chr: [200, 204, 210], gls: [30, 40, 52], dlo: [16, 17, 20], plate: [236, 236, 228], amb: [236, 150, 40], rev: [232, 232, 226], grey: [120, 124, 130] };
// where each car's headlights and tail lights are (local x, y, z of the + side), for the glow drawn at night
// (filled in by buildCarMesh)
const CAR_LAMP = {};
// where each car's tailpipes end: [[x, y, z, r], ...] in the car's own units, the open end of each pipe (its middle)
// and its radius, filled in as the model is built (K.exhaust, K.tip, K.hexTip; a car whose model has none is given
// one). The boost flames and the backfires come out of exactly these (carPlumes, 08d_render.js)
const CAR_PIPES = {};
// a smooth curve through key points [[x, y], ...] with x rising. It is a monotone cubic, so it never
// overshoots a key: a flat stretch stays flat, a slope never wobbles.
function carCurve(keys) {
  const n = keys.length, X = keys.map(k => k[0]), Y = keys.map(k => k[1]);
  if (n < 2) return () => Y[0];
  const d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((Y[i + 1] - Y[i]) / (X[i + 1] - X[i]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2);
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
    if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
  }
  return x => {
    if (x <= X[0]) return Y[0];
    if (x >= X[n - 1]) return Y[n - 1];
    let i = 0; while (X[i + 1] < x) i++;
    const h = X[i + 1] - X[i], t = (x - X[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * Y[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * Y[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}
// a lofted skin: rings[j] is a list of points, every ring the same length, and each ring is joined to the next by
// quads. look(j, i) says what the quad from ring j to j + 1, point i to i + 1 is: [colour, material, group], or
// null to leave it out. Quads of the same colour, material and group share their corner points, with the normals
// averaged, so they shade smoothly; where any of those changes there is a crisp edge (o.hard[j] also makes one
// across the whole ring j). The quads face outward when the rings run along +x and each ring goes round from
// the bottom, up the +z side, over the top and down the -z side (o.flip turns them the other way). o.closed
// joins each ring's last point back to its first; o.capA and o.capB ([colour, material]) close the first and
// last ring with a flat fan. o.rk and o.piv make it a moving part (the front wheels steer). If o.tris is given,
// the triangles are added to it with their normals, so decals can be laid on them later.
function carLoft(mb, rings, look, o) {
  o = o || {};
  const nj = rings.length, ni = rings[0].length, segs = o.closed ? ni : ni - 1, sg = o.flip ? -1 : 1;
  const A = o.piv ? [o.piv[0], o.piv[1], o.piv[2], 0] : [0, 0, 0, 0], rk = o.rk || 0, tris = o.tris;
  const row = []; let g = 0;
  for (let j = 0; j < nj - 1; j++) { if (j > 0 && o.hard && o.hard[j]) g++; row.push(g); }
  const acc = new Map(), quads = [];
  for (let j = 0; j < nj - 1; j++) for (let i = 0; i < segs; i++) {
    const L = look(j, i); if (!L) continue;
    const i1 = (i + 1) % ni, a = rings[j][i], b = rings[j + 1][i], c = rings[j + 1][i1], d = rings[j][i1];
    // the quad's normal from its diagonals (its length is twice the area, so tiny quads count for little)
    const ex = c[0] - a[0], ey = c[1] - a[1], ez = c[2] - a[2], fx = d[0] - b[0], fy = d[1] - b[1], fz = d[2] - b[2];
    const n = [(ey * fz - ez * fy) * sg, (ez * fx - ex * fz) * sg, (ex * fy - ey * fx) * sg];
    if (Math.abs(n[0]) + Math.abs(n[1]) + Math.abs(n[2]) < 1e-9) continue;
    const tag = '|' + L[0][0] + ',' + L[0][1] + ',' + L[0][2] + ',' + L[1] + ',' + (L[2] || 0) + ',' + row[j];
    const ks = [j + ',' + i + tag, (j + 1) + ',' + i + tag, (j + 1) + ',' + i1 + tag, j + ',' + i1 + tag];
    for (const k of ks) { const s = acc.get(k); if (s) { s[0] += n[0]; s[1] += n[1]; s[2] += n[2]; } else acc.set(k, n.slice()); }
    quads.push([a, b, c, d, ks, L]);
  }
  const ix = new Map(), nrm = k => { const n = acc.get(k), l = Math.hypot(n[0], n[1], n[2]) || 1; return [n[0] / l, n[1] / l, n[2] / l]; };
  const V = (p, k, L) => {
    let v = ix.get(k);
    if (v === undefined) { const n = nrm(k); v = mb.v(p[0], p[1], p[2], n[0], n[1], n[2], L[0], L[1], 0, 0, A[0], A[1], A[2], A[3], rk); ix.set(k, v); }
    return v;
  };
  for (const [a, b, c, d, ks, L] of quads) {
    const va = V(a, ks[0], L), vb = V(b, ks[1], L), vc = V(c, ks[2], L), vd = V(d, ks[3], L);
    if (sg > 0) { mb.i3(va, vb, vc); mb.i3(va, vc, vd); } else { mb.i3(va, vc, vb); mb.i3(va, vd, vc); }
    if (tris) { const na = nrm(ks[0]), nb = nrm(ks[1]), nc = nrm(ks[2]), nd = nrm(ks[3]); tris.push([a, b, c, na, nb, nc], [a, c, d, na, nc, nd]); }
  }
  // the end caps: a fan from the middle of the ring, facing away from the neighbouring ring
  for (const [j, cap] of [[0, o.capA], [nj - 1, o.capB]]) {
    if (!cap) continue;
    const r = rings[j], q = rings[j === 0 ? 1 : nj - 2], ctr = [0, 0, 0], c2 = [0, 0, 0];
    for (const p of r) for (let k = 0; k < 3; k++) ctr[k] += p[k] / ni;
    for (const p of q) for (let k = 0; k < 3; k++) c2[k] += p[k] / ni;
    let n = [0, 0, 0];
    for (let i = 0; i < ni; i++) { const p = r[i], p2 = r[(i + 1) % ni]; n[0] += (p[1] - p2[1]) * (p[2] + p2[2]); n[1] += (p[2] - p2[2]) * (p[0] + p2[0]); n[2] += (p[0] - p2[0]) * (p[1] + p2[1]); }
    const want = [ctr[0] - c2[0], ctr[1] - c2[1], ctr[2] - c2[2]];
    if (n[0] * want[0] + n[1] * want[1] + n[2] * want[2] < 0) n = n.map(v => -v);
    const l = Math.hypot(n[0], n[1], n[2]) || 1; n = n.map(v => v / l);
    const k0 = mb.v(ctr[0], ctr[1], ctr[2], n[0], n[1], n[2], cap[0], cap[1], 0, 0, A[0], A[1], A[2], A[3], rk);
    for (const p of r) mb.v(p[0], p[1], p[2], n[0], n[1], n[2], cap[0], cap[1], 0, 0, A[0], A[1], A[2], A[3], rk);
    for (let i = 0; i < ni; i++) {
      const p = r[i], p2 = r[(i + 1) % ni], ux = p[0] - ctr[0], uy = p[1] - ctr[1], uz = p[2] - ctr[2], vx = p2[0] - ctr[0], vy = p2[1] - ctr[1], vz = p2[2] - ctr[2];
      const f = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2];
      if (Math.abs(f) < 1e-9) continue;
      if (f > 0) mb.i3(k0, k0 + 1 + i, k0 + 1 + (i + 1) % ni); else mb.i3(k0, k0 + 1 + (i + 1) % ni, k0 + 1 + i);
      if (tris) tris.push([ctr, p, p2, n, n, n]);
    }
  }
  return tris;
}
// where a ray from o along d (a unit vector) first meets the triangles: [point, smooth normal] or null
function carHit(tris, o, d) {
  let best = 1e9, bt = null, bu = 0, bv = 0;
  for (const T of tris) {
    const a = T[0], b = T[1], c = T[2];
    const e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2], e2x = c[0] - a[0], e2y = c[1] - a[1], e2z = c[2] - a[2];
    const px = d[1] * e2z - d[2] * e2y, py = d[2] * e2x - d[0] * e2z, pz = d[0] * e2y - d[1] * e2x;
    const det = e1x * px + e1y * py + e1z * pz; if (Math.abs(det) < 1e-12) continue;
    const inv = 1 / det, tx = o[0] - a[0], ty = o[1] - a[1], tz = o[2] - a[2];
    const u = (tx * px + ty * py + tz * pz) * inv; if (u < -1e-5 || u > 1 + 1e-5) continue;
    const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
    const v = (d[0] * qx + d[1] * qy + d[2] * qz) * inv; if (v < -1e-5 || u + v > 1 + 1e-5) continue;
    const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
    if (t > 0 && t < best) { best = t; bt = T; bu = u; bv = v; }
  }
  if (!bt) return null;
  const w = 1 - bu - bv, n = [0, 1, 2].map(k => bt[3][k] * w + bt[4][k] * bu + bt[5][k] * bv), l = Math.hypot(n[0], n[1], n[2]) || 1;
  return [[o[0] + d[0] * best, o[1] + d[1] * best, o[2] + d[2] * best], [n[0] / l, n[1] / l, n[2] / l]];
}
// writes the triangle a, b, c (vertex numbers), turned so it faces the way the normal n points
function carTri(mb, P, a, b, c, n) {
  const A = P[a], B = P[b], C = P[c], ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
  const f = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2];
  if (f >= 0) mb.i3(a, b, c); else mb.i3(a, c, b);
}
// a decal: a thin patch laid on the surface `tris` by casting rays along dir. bot and top are two lines of
// points (the same number of each); the patch fills the space between them in nv rows. Each point is moved
// onto the surface where its ray meets it, then off units out along the surface's normal, so the patch sits
// just proud of the paint. Points whose ray misses are left out, with the quads that use them.
function carDecal(mb, tris, bot, top, dir, nv, col, mat, off) {
  const l = Math.hypot(dir[0], dir[1], dir[2]), D = [dir[0] / l, dir[1] / l, dir[2] / l], nu = bot.length - 1, G = [], P = {}, N = {};
  off = off === undefined ? 0.07 : off;
  for (let i = 0; i <= nu; i++) for (let r = 0; r <= nv; r++) {
    const t = r / nv, p = [0, 1, 2].map(k => bot[i][k] + (top[i][k] - bot[i][k]) * t);
    const h = carHit(tris, [p[0] - D[0] * 60, p[1] - D[1] * 60, p[2] - D[2] * 60], D);
    if (!h) { G.push(-1); continue; }
    const q = [h[0][0] + h[1][0] * off, h[0][1] + h[1][1] * off, h[0][2] + h[1][2] * off], k = mb.v(q[0], q[1], q[2], h[1][0], h[1][1], h[1][2], col, mat);
    G.push(k); P[k] = q; N[k] = h[1];
  }
  for (let i = 0; i < nu; i++) for (let r = 0; r < nv; r++) {
    const a = G[i * (nv + 1) + r], b = G[(i + 1) * (nv + 1) + r], c = G[(i + 1) * (nv + 1) + r + 1], d = G[i * (nv + 1) + r + 1];
    if (a < 0 || b < 0 || c < 0 || d < 0) continue;
    const n = [0, 1, 2].map(k => N[a][k] + N[b][k] + N[c][k] + N[d][k]);
    carTri(mb, P, a, b, c, n); carTri(mb, P, a, c, d, n);
  }
}
// a decal shaped by an outline (a list of points going round a convex shape). The outline is first divided
// so no edge is longer than half a unit, then filled as rings shrinking toward the middle, so the patch bends
// with the surface under it, even round a corner.
function carFan(mb, tris, pts, dir, col, mat, off) {
  const l = Math.hypot(dir[0], dir[1], dir[2]), D = [dir[0] / l, dir[1] / l, dir[2] / l], P = {}, N = {};
  off = off === undefined ? 0.07 : off;
  // (a big outline, usually on a flat face, is divided less finely and filled with fewer rings)
  let per = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; per += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); }
  const step = Math.max(0.5, per / 20), o = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / step));
    for (let k = 0; k < n; k++) o.push([0, 1, 2].map(c => a[c] + (b[c] - a[c]) * k / n));
  }
  const n = o.length, ctr = [0, 1, 2].map(k => o.reduce((s, p) => s + p[k], 0) / n);
  const cast = p => {
    const h = carHit(tris, [p[0] - D[0] * 60, p[1] - D[1] * 60, p[2] - D[2] * 60], D); if (!h) return -1;
    const q = [h[0][0] + h[1][0] * off, h[0][1] + h[1][1] * off, h[0][2] + h[1][2] * off], k = mb.v(q[0], q[1], q[2], h[1][0], h[1][1], h[1][2], col, mat);
    P[k] = q; N[k] = h[1]; return k;
  };
  const c = cast(ctr); if (c < 0) return;
  const rings = (per > 10 ? [0.55, 1] : [0.4, 0.75, 1]).map(f => o.map(p => cast([0, 1, 2].map(k => ctr[k] + (p[k] - ctr[k]) * f))));
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, r0 = rings[0];
    if (r0[i] >= 0 && r0[j] >= 0) carTri(mb, P, c, r0[i], r0[j], N[c]);
    for (let r = 0; r + 1 < rings.length; r++) {
      const A = rings[r], B = rings[r + 1];
      if (A[i] < 0 || A[j] < 0 || B[i] < 0 || B[j] < 0) continue;
      carTri(mb, P, A[i], B[i], B[j], N[A[i]]); carTri(mb, P, A[i], B[j], A[j], N[A[i]]);
    }
  }
}
// points round a rounded rectangle (or, with r at half the smaller side, a pill or circle) in a plane: centre
// (a, b) in the plane's own two coordinates, size w by h, corner radius r; put(a, b) gives the point in 3D
function carRound(put, a, b, w, h, r, n) {
  const pts = [], q = n || 3; r = Math.min(r, w / 2, h / 2);
  for (const [cx, cy, a0] of [[a + w / 2 - r, b + h / 2 - r, 0], [a - w / 2 + r, b + h / 2 - r, 0.5], [a - w / 2 + r, b - h / 2 + r, 1], [a + w / 2 - r, b - h / 2 + r, 1.5]])
    for (let k = 0; k <= q; k++) { const an = (a0 + k / q * 0.5) * Math.PI; pts.push(put(cx + Math.cos(an) * r, cy + Math.sin(an) * r)); }
  return pts;
}
// a quad that turns to face `want`, as part of a moving part (rk, pivot A)
function carQuad(mb, p0, p1, p2, p3, want, c, mat, A, rk) {
  const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2], bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
  const f = (ay * bz - az * by) * want[0] + (az * bx - ax * bz) * want[1] + (ax * by - ay * bx) * want[2];
  if (f >= 0) mb.quad(p0, p1, p2, p3, c, mat, A, null, rk); else mb.quad(p3, p2, p1, p0, c, mat, A, null, rk);
}
// a flat disc or cone as a fan from a middle point to a ring of points, all facing `want`, sharing its vertices
function carDisc(mb, ctr, ring, want, c, mat, A, rk) {
  const k0 = mb.v(ctr[0], ctr[1], ctr[2], want[0], want[1], want[2], c, mat, 0, 0, A[0], A[1], A[2], A[3], rk), P = [ctr];
  for (const p of ring) { mb.v(p[0], p[1], p[2], want[0], want[1], want[2], c, mat, 0, 0, A[0], A[1], A[2], A[3], rk); P.push(p); }
  const Q = [], n = ring.length; for (let i = 0; i <= n; i++) Q.push(P[i]);
  for (let i = 0; i < n; i++) { const a = 1 + i, b = 1 + (i + 1) % n; carTri({ i3: (x, y, z) => mb.i3(k0 + x, k0 + y, k0 + z) }, P, 0, a, b, want); }
}
// a wheel standing on the ground at x, with its middle zc across the car and its outer face toward side (+1 or
// -1): a tyre with rounded shoulders, the rim's lip, and a rim face of the given style. Front wheels steer.
// rim: { k: rim size as a share of the wheel, col, n: spokes, style: 'spoke' | 'steel' | 'cap' (a chrome
// hubcap), ww: a white wall on the tyre, cal: a brake caliper colour seen through the spokes }
function carWheel(mb, x, zc, r, w, side, steer, rim) {
  // (every wheel turns about its centre: the shader rolls it, kind 8, and the front ones also steer, kind 1)
  const N = 14, rr = r * rim.k, A = [x, r, zc, 0], rk = steer ? 1 : 8, Z = a => zc + side * a, out = [0, 0, side];
  const prof = [[rr * 0.95, -w / 2 + 0.25], [r * 0.9, -w / 2], [r, -w / 2 + 0.45], [r, w / 2 - 0.45], [r * 0.92, w / 2], [lerp(r * 0.92, rr, 0.35), w / 2 - 0.03], [rr + 0.2, w / 2 - 0.08], [rr, w / 2 - 0.02], [rr * 0.92, w / 2 - 0.6]];
  const rings = prof.map(([R, a]) => { const ring = []; for (let i = 0; i < N; i++) { const an = -side * i / N * TAU; ring.push([x + Math.cos(an) * R, r + Math.sin(an) * R, Z(a)]); } return ring; });
  const wall = rim.ww ? [236, 234, 226] : TIRE;
  carLoft(mb, rings, j => j === 5 && rim.ww ? [wall, 0, 2] : j < 6 ? [TIRE, 0, 0] : j === 6 ? [rim.col, 0, 1] : [CK.dlo, 0, 3], { closed: true, rk, piv: A });
  // the rim's face: a dark disc deep inside, then the spokes or the steel disc, and the hub in the middle
  const P = (R, an, a) => [x + Math.cos(an) * R, r + Math.sin(an) * R, Z(a)];
  const ringAt = (R, a, n) => { const q = []; for (let i = 0; i < (n || N); i++) q.push(P(R, i / (n || N) * TAU, a)); return q; };
  carDisc(mb, P(0, 0, w / 2 - 1.1), ringAt(rr * 0.92, w / 2 - 0.6), out, CK.dlo, 0, A, rk);
  // (the brake calliper stays put while the wheel turns round it: it only steers, kind 9)
  if (rim.cal) { const an = side > 0 ? 2.3 : 0.84; carQuad(mb, P(rr * 0.45, an - 0.35, w / 2 - 0.8), P(rr * 0.88, an - 0.3, w / 2 - 0.8), P(rr * 0.88, an + 0.3, w / 2 - 0.8), P(rr * 0.45, an + 0.35, w / 2 - 0.8), out, rim.cal, 0, A, steer ? 9 : 0); }
  const face = w / 2 - 0.25, hub = rr * 0.24;
  if (rim.style === 'steel' || rim.style === 'cap') {
    // a pressed steel disc with round vent holes, or a domed chrome hubcap over it
    carDisc(mb, P(0, 0, face), ringAt(rr * 0.9, face - 0.2), out, rim.style === 'cap' ? [92, 94, 98] : rim.col, 0, A, rk);
    if (rim.style === 'steel') for (let k = 0; k < 6; k++) { const an = k / 6 * TAU + 0.3, c = P(rr * 0.6, an, face - 0.05), h = rr * 0.12; carQuad(mb, [c[0] - h, c[1] - h, c[2] + side * 0.04], [c[0] + h, c[1] - h, c[2] + side * 0.04], [c[0] + h, c[1] + h, c[2] + side * 0.04], [c[0] - h, c[1] + h, c[2] + side * 0.04], out, CK.dlo, 0, A, rk); }
    const cr = rim.style === 'cap' ? rr * 0.56 : hub * 1.3, dome = rim.style === 'cap' ? 0.55 : 0.25;
    carDisc(mb, P(0, 0, face + dome), ringAt(cr, face, 10), out, rim.style === 'cap' ? CK.chr : rim.col, rim.style === 'cap' ? 3 : 0, A, rk);
    return;
  }
  // spokes: each a tapering bar from the hub out to the lip, a little proud of the dark disc (pairs: each a twin
  // spoke splitting toward the lip; dish: the hub sunk that much deeper than the lip, a concave wheel)
  const n = rim.n || 5, dish = rim.dish || 0;
  for (let k = 0; k < n; k++) {
    const an = k / n * TAU + 0.2, wi = rim.thin ? 0.12 : 0.24, wo = rim.thin ? 0.07 : 0.15;
    for (const sp of rim.pairs ? [-rim.pairs, rim.pairs] : [0]) {
      const ao = an + sp, ai = an + sp * 0.25;
      carQuad(mb, P(hub, ai - wi * (rim.pairs ? 0.8 : 1.6), face - dish), P(rr * 0.94, ao - wo, face - 0.3), P(rr * 0.94, ao + wo, face - 0.3), P(hub, ai + wi * (rim.pairs ? 0.8 : 1.6), face - dish), out, rim.col, 0, A, rk);
    }
  }
  // (the hub: a plain cap, or a centre-lock nut in its own colour)
  if (rim.lock) carDisc(mb, P(0, 0, face - dish + 0.35), ringAt(hub * 1.1, face - dish, 6), out, rim.lock, 0, A, rk);
  else carDisc(mb, P(0, 0, face + 0.15 - dish), ringAt(hub * 1.25, face - dish, 8), out, rim.col, 0, A, rk);
}
// a box with its edges chamfered by ch (smooth: rounded instead of faceted)
function carBox(mb, x0, y0, z0, x1, y1, z1, ch, col, mat, smooth) {
  const R = (x, ya, yb, za, zb, c) => [[x, ya, zb - c], [x, ya + c, zb], [x, yb - c, zb], [x, yb, zb - c], [x, yb, za + c], [x, yb - c, za], [x, ya + c, za], [x, ya, za + c]];
  const c = Math.min(ch, (x1 - x0) / 2.01, (y1 - y0) / 2.01, (z1 - z0) / 2.01);
  const rings = c > 0.01 ? [R(x0, y0 + c, y1 - c, z0 + c, z1 - c, c * 0.4), R(x0 + c, y0, y1, z0, z1, c), R(x1 - c, y0, y1, z0, z1, c), R(x1, y0 + c, y1 - c, z0 + c, z1 - c, c * 0.4)] : [R(x0, y0, y1, z0, z1, 0), R(x1, y0, y1, z0, z1, 0)];
  carLoft(mb, rings, (j, i) => [col, mat, smooth ? 0 : j * 8 + i], { closed: true, capA: [col, mat], capB: [col, mat] });
}
// a round tube along a line of points (bars, rails, exhaust pipes)
function carTube(mb, pts, r, col, mat, n) {
  n = n || 6; const rings = [];
  for (let k = 0; k < pts.length; k++) {
    const p = pts[k], a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)];
    let T = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const l = Math.hypot(...T) || 1; T = T.map(v => v / l);
    const up = Math.abs(T[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    let U = [T[1] * up[2] - T[2] * up[1], T[2] * up[0] - T[0] * up[2], T[0] * up[1] - T[1] * up[0]]; const lu = Math.hypot(...U); U = U.map(v => v / lu);
    const V = [T[1] * U[2] - T[2] * U[1], T[2] * U[0] - T[0] * U[2], T[0] * U[1] - T[1] * U[0]];
    const ring = []; for (let i = 0; i < n; i++) { const an = i / n * TAU, c = Math.cos(an) * r, s = Math.sin(an) * r; ring.push([p[0] + U[0] * c + V[0] * s, p[1] + U[1] * c + V[1] * s, p[2] + U[2] * c + V[2] * s]); }
    rings.push(ring);
  }
  // (each ring goes round the other way from the loft's rule, so the quads are flipped to face out)
  carLoft(mb, rings, () => [col, mat, 0], { closed: true, flip: true, capA: [col, mat], capB: [col, mat] });
}
// ---- the car types. Each is a side profile, a plan and a glasshouse (see buildCarMesh), in units along the car
// from its middle (x, + forward) and up from the ground (y):
//   ax: the front and rear axles; wr, tw: wheel radius and tyre width; rim: the wheels' look (carWheel)
//   top, bot: key points along the top of the body (nose, hood, beltline, trunk or tail) and along its bottom
//     (bumpers and sill); plan: the body's half width along its length; rcF, rcR: how round its corners are
//   sill: the sill's height; sh: how far below the top the shoulder crease is; crown: how much the hood rises
//     in the middle; bulge: how far the doors bulge out; flare: fenders swelling over the wheels; clad: black
//     plastic along the bottom edge; crease: a crisp shoulder line
//   cab: the glasshouse. ws: the windscreen's foot and top; rr: the rear window's top and foot; roof, roofR: its
//     height at the front and back; tum: how much narrower the roof is than the shoulders; inset: how far in
//     from the body's side the glasshouse starts; end 'cap' closes it with a near-upright back (hatchbacks,
//     wagons, vans) whose top is capY, with the rear glass's foot at rwY
//   xF, xR: where the body ends, if not at the car's ends (a pickup's body stops at its cab)
//   more(K): the rest: windows, lights, grille, trim, and anything only this car has (K is buildCarMesh's kit)
const carSX = (keys, k, ky) => keys.map(([x, y]) => [x * k, y * (ky || 1)]);
const CK2 = { wht: [238, 238, 234], gold: [214, 168, 60], red: [190, 30, 30], blu: [30, 60, 170], bed: [52, 52, 56], cream: [238, 228, 200] };
// the Meridian: a mid-size four-door saloon. Its cab and the Patrol are built on it
const CAR_SEDAN = {
  ax: [13.4, -12.8], wr: 3.05, tw: 2.5, rim: { k: 0.7, col: [176, 180, 186], n: 5 },
  bot: [[-22, 3.4], [-19.5, 2.3], [-16, 1.7], [16.5, 1.7], [19.5, 2.4], [22, 3.1]],
  top: [[-22, 8.1], [-21.5, 8.8], [-19, 9.05], [-13, 9.0], [-6, 8.65], [2, 8.35], [7.4, 8.15], [13, 7.75], [17.5, 7.25], [20.6, 6.45], [22, 5.5]],
  plan: [[-22, 8.9], [-17, 9.25], [-4, 9.35], [10, 9.3], [18, 9.1], [22, 8.6]],
  rcF: 3.6, rcR: 2.8, crown: 0.5, sh: 0.85, bulge: 0.12, sill: 1.7, crease: true,
  cab: { ws: [7.4, -0.6], rr: [-8.4, -14.4], roof: 13.5, roofR: 13.3, arc: 0.15, tum: 1.7, cr: 0.45 },
  more(K) { carSedanMore(K, 1, 1); },
};
// the trim of the Meridian family: k stretches positions along the car, kz across it
function carSedanMore(K, k, kz, o) {
  o = o || {};
  const T = K.top, X = v => v * k, Z = v => v * kz;
  K.glass({ spans: [[X(7.4), X(-2.0)], [X(-2.9), X(-14.4)]], pw: 1.0, cw: 2.4, chrome: !o.plain });
  K.bumpers();
  K.lamp('front', [[Z(4.2), 5.3], [Z(8.4), 5.75], [Z(8.8), 6.3], [Z(4.8), 6.35], [Z(4.0), 5.9]], 5, null, 0.6);
  K.front(K.rr(0, 4.75, Z(7.4), 1.25, 0.45), CK.blk, 0, 0.08, 0, 1);
  if (!o.plain) K.front(K.grow(K.rr(0, 4.75, Z(7.4), 1.25, 0.45), 0.25), CK.chr, 3, 0.05, 0, 1);
  K.front(K.rr(0, 3.55, Z(10), 0.9, 0.4), CK.blk, 0, 0.08, 0, 1);
  K.plateF(3.6);
  K.lamp('rear', [[Z(4.9), 7.3], [Z(8.9), 7.4], [Z(9.0), 8.45], [Z(4.7), 8.45]], 6, null, 0.5);
  K.rear(K.rr(0, 7.95, Z(9.6), 0.3, 0.15), o.plain ? CK.blk : CK.chr, o.plain ? 0 : 3, 0.08, 0, 1);
  K.plateR(6.0);
  K.doors([X(7.8), X(-2.45), X(-10.2)]);
  K.handles([X(0.4), X(-8.6)], q => T(q) - 1.3);
  K.mirror(X(6.2), K.base(X(6.2)) + 0.35);
  K.exhaust(Z(-6), 1.8, 0.45);
}
// stripes along the top of the car (hood, roof, trunk), seen from above; mat 12 takes the stripe colour
function carStripes(K, z, w, parts) {
  const { mb, bt, ct } = K;
  for (const [x0, x1, tris] of parts) for (const c of [z, -z]) {
    const bo = [], tp = [], n = Math.max(1, Math.ceil((x1 - x0) / 1.2));
    for (let k = 0; k <= n; k++) { const x = lerp(x0, x1, k / n); bo.push([x, 0, c - w]); tp.push([x, 0, c + w]); }
    carDecal(mb, tris === 'c' ? ct : bt, bo, tp, [0, -1, 0], 1, [0, 0, 0], 12, 0.06);
  }
}
const CAR_DEF = {
  sedan: CAR_SEDAN,
  // the Meridian as a taxi: yellow, a lit sign on the roof and a chequered band along its doors
  taxi: {
    ...CAR_SEDAN,
    rim: { k: 0.7, col: [150, 154, 160], style: 'steel' },
    roofTop: 16.4,
    more(K) {
      carSedanMore(K, 1, 1, { plain: true });
      const { mb } = K, rx = -4.4, y0 = K.roofTop(rx) - 0.1;
      carBox(mb, rx - 2.4, y0, -4.4, rx + 2.4, y0 + 0.4, 4.4, 0.15, CK.blk, 0);
      carBox(mb, rx - 2.0, y0 + 0.35, -4.0, rx + 2.0, y0 + 2.0, 4.0, 0.5, [255, 226, 140], 16, true);
      // the chequered band: dark squares in two rows along the doors
      K.both(sd => {
        const y = q => K.top(q) - 2.2;
        for (let x = -10, n = 0; x < 7.4; x += 0.9, n++) for (const r of [0, 1]) if ((n + r) % 2 === 0)
          carDecal(mb, K.bt, [[x, y(x) + r * 0.45, 0], [x + 0.9, y(x) + r * 0.45, 0]], [[x, y(x) + r * 0.45 + 0.45, 0], [x + 0.9, y(x) + r * 0.45 + 0.45, 0]], [0, 0, -sd], 1, CK.dlo, 0, 0.07);
      });
    },
  },
  // the Patrol: a longer, heavier police saloon in black and white, with a light bar, a push bar and steel wheels
  police: {
    ...CAR_SEDAN,
    ax: [14.0, -13.4], wr: 3.15, rim: { k: 0.68, col: [36, 36, 40], style: 'steel' },
    bot: carSX(CAR_SEDAN.bot, 23 / 22), top: carSX(CAR_SEDAN.top, 23 / 22), plan: carSX(CAR_SEDAN.plan, 23 / 22, 22 / 21),
    cab: { ...CAR_SEDAN.cab, ws: [7.7, -0.6], rr: [-8.8, -15.0], roof: 13.7, roofR: 13.5, roofCol: [236, 236, 232] },
    roofTop: 15.6,
    more(K) {
      const k = 23 / 22, kz = 22 / 21, X = v => v * k, { mb, xF } = K;
      carSedanMore(K, k, kz, { plain: true });
      // white doors with a gold star on the front ones
      K.both(sd => {
        K.side(X(-10.2), X(7.8), q => K.YB(q) + 0.35, q => K.top(q) - 1.0, CK2.wht, 0, 0.04, sd);
        K.sided(carRound((u, v) => [u, v], X(3.4), K.top(X(3.4)) - 2.4, 1.3, 1.3, 0.65, 2), CK2.gold, 0, 0.09, sd);
      });
      // the light bar across the roof: red one side, blue the other (mats 7 and 8 flash with the siren)
      const rx = X(-4.2), y0 = K.roofTop(rx) - 0.1;
      carBox(mb, rx - 1.3, y0, -6.4, rx + 1.3, y0 + 0.5, 6.4, 0.2, CK.blk, 0);
      carBox(mb, rx - 1.1, y0 + 0.45, -6.2, rx + 1.1, y0 + 1.5, -0.5, 0.35, CK2.red, 7, true);
      carBox(mb, rx - 1.1, y0 + 0.45, 0.5, rx + 1.1, y0 + 1.5, 6.2, 0.35, CK2.blu, 8, true);
      carBox(mb, rx - 0.9, y0 + 0.45, -0.5, rx + 0.9, y0 + 1.2, 0.5, 0.2, [220, 220, 220], 0, true);
      // the push bar on the nose
      for (const z of [-3.6, 3.6]) carTube(mb, [[xF - 1.2, 3.0, z], [xF + 1.2, 3.2, z], [xF + 1.4, 5.8, z], [xF - 0.6, 6.4, z * 0.9]], 0.26, CK.blk, 0, 6);
      for (const y of [4.0, 5.4]) carTube(mb, [[xF + 1.3, y, -4.2], [xF + 1.3, y, 4.2]], 0.24, CK.blk, 0, 6);
      // a spotlight at the driver's A pillar and an aerial on the trunk
      carTube(mb, [[X(6.0), K.base(X(6.0)) + 1.3, -K.zb(X(6.0)) - 0.6], [X(6.9), K.base(X(6.0)) + 1.4, -K.zb(X(6.0)) - 0.6]], 0.45, CK.chr, 3, 8);
      carTube(mb, [[X(-17), K.top(X(-17)) + 0.4, 3], [X(-17.6), K.top(X(-17)) + 7, 3]], 0.07, CK.blk, 0, 4);
    },
  },
  // the Pip: a small, tall city hatchback with short overhangs
  compact: {
    ax: [12.0, -12.5], wr: 2.8, tw: 2.2, rim: { k: 0.68, col: [190, 194, 200], n: 6, thin: true },
    bot: [[-19, 3.0], [-17, 2.0], [-14.5, 1.7], [14.5, 1.7], [17, 2.2], [19, 2.8]],
    top: [[-19, 8.2], [-18.5, 9.0], [-16, 9.25], [-10, 9.05], [0, 8.7], [8.8, 8.25], [13, 7.6], [16.5, 6.9], [18.3, 6.1], [19, 5.3]],
    plan: [[-19, 8.0], [-15, 8.5], [8, 8.6], [16, 8.35], [19, 7.6]],
    rcF: 3.4, rcR: 2.4, crown: 0.45, sh: 0.8, bulge: 0.18, sill: 1.7,
    cab: { ws: [8.8, 1.2], rr: [-15.4, -18.7], roof: 13.8, roofR: 13.4, arc: 0.12, tum: 1.4, cr: 0.4, end: 'cap', capY: 10.7, rwY: 10.9, wsb: 0.35, rwb: 0.1 },
    more(K) {
      const T = K.top;
      K.glass({ spans: [[8.8, 0.1], [-0.8, -9.6], [-10.4, -14.8]], pw: 0.9, cw: 2.0, cz: 1.0 });
      K.bumpers();
      K.lamp('front', [[4.6, 5.4], [7.6, 5.6], [8.2, 6.55], [6.6, 6.9], [4.8, 6.4]], 5, null, 0.7);
      K.front(K.rr(0, 4.9, 6.4, 0.9, 0.45), CK.blk, 0, 0.08, 0, 1);
      K.front(K.rr(0, 3.5, 8.6, 1.2, 0.6), CK.blk, 0, 0.08, 0, 1);
      K.plateF(3.6, 4.2);
      // tall tail lights up the corners of the hatch
      K.lamp('rear', [[5.6, 7.0], [7.6, 7.0], [7.7, 8.9], [5.8, 8.9]], 6, null, 0.45);
      K.plateR(6.3, 4.2);
      K.rear(K.rr(0, 4.0, 10.4, 1.2, 0.4), CK.blk, 0, 0.07, 0, 1);
      K.doors([9.2, -0.4, -9.9]);
      K.handles([2.0, -7.6], q => T(q) - 1.2);
      K.mirror(7.6, K.base(7.6) + 0.35);
      K.exhaust(-5, 1.9, 0.38);
    },
  },
  // the Kestrel RS: a rally-bred hot hatch with flared arches, a roof wing, a hood scoop and fog lamps
  rally: {
    ax: [12.8, -12.6], wr: 3.05, tw: 2.6, rim: { k: 0.74, col: [222, 222, 226], n: 6, cal: [210, 40, 30] },
    bot: [[-20.5, 3.4], [-18, 2.4], [-15.5, 2.1], [15.5, 2.1], [18, 2.7], [20.5, 3.3]],
    top: [[-20.5, 8.2], [-20, 9.0], [-17, 9.3], [-10, 9.1], [0, 8.75], [8.6, 8.35], [13.5, 7.8], [17.5, 7.1], [19.8, 6.3], [20.5, 5.6]],
    plan: [[-20.5, 8.4], [-16, 8.8], [8, 8.85], [16, 8.7], [20.5, 8.0]],
    rcF: 3.2, rcR: 2.4, crown: 0.4, sh: 0.8, bulge: 0.12, sill: 2.1, flare: 0.55, clad: true, gap: 0.5,
    cab: { ws: [8.6, 0.6], rr: [-16.2, -19.9], roof: 13.7, roofR: 13.4, arc: 0.1, tum: 1.5, cr: 0.4, end: 'cap', capY: 10.9, rwY: 11.1, wsb: 0.3, rwb: 0.1 },
    more(K) {
      const T = K.top, { mb } = K;
      K.glass({ spans: [[8.6, -0.4], [-1.3, -10.4], [-11.2, -15.6]], pw: 0.9, cw: 2.0, cz: 1.0 });
      K.sill(q => K.YB(q) + 0.75);
      K.lamp('front', [[4.4, 5.9], [8.0, 6.0], [8.4, 6.8], [4.8, 7.0]], 5, null, 0.6);
      K.front(K.rr(0, 5.3, 6.6, 1.0, 0.4), CK.blk, 0, 0.08, 0, 1);
      K.front(K.rr(0, 3.9, 11.0, 1.4, 0.5), CK.blk, 0, 0.08, 0, 1);
      // round fog lamps in the bumper and a splitter under it
      K.both(sd => K.front(carRound((u, v) => [u, v], 6.3, 3.9, 1.2, 1.2, 0.6, 2), [255, 250, 220], 5, 0.12, 0.3, sd));
      carBox(mb, K.xF - 1.6, 2.2, -8.2, K.xF + 0.5, 2.5, 8.2, 0.1, CK.blk, 0);
      K.plateF(3.9, 4.2);
      K.lamp('rear', [[5.4, 7.3], [7.9, 7.4], [7.9, 8.9], [5.6, 8.9]], 6, null, 0.45);
      K.plateR(6.3, 4.2);
      K.rear(K.rr(0, 3.9, 10.8, 1.1, 0.4), CK.blk, 0, 0.07, 0, 1);
      K.doors([9.0, -0.9, -10.2]);
      K.handles([2.0, -7.8], q => T(q) - 1.2);
      K.mirror(7.4, K.base(7.4) + 0.35);
      // the hood scoop
      carBox(mb, 10.0, T(11) - 0.35, -2.6, 14.5, T(11) + 0.75, 2.6, 0.35, K.P, 4, true);
      mb.quad([14.52, T(11) - 0.05, -2.0], [14.52, T(11) - 0.05, 2.0], [14.52, T(11) + 0.55, 2.0], [14.52, T(11) + 0.55, -2.0], CK.dlo, 0);
      // the wing on the roof's back edge, on two stands
      const wx = -16.8, wy = K.roofTop(-15) + 0.6;
      for (const z of [-4.5, 4.5]) carBox(mb, wx - 0.4, wy - 1.4, z - 0.25, wx + 0.8, wy, z + 0.25, 0.1, CK.blk, 0);
      carBox(mb, wx - 2.6, wy, -8.3, wx + 1.0, wy + 0.45, 8.3, 0.2, K.P, 4);
      for (const z of [-8.4, 8.2]) mb.box(wx - 2.8, wy - 0.6, z, wx + 1.1, wy + 1.0, z + 0.2, CK.blk, 0);
      // mud flaps behind the wheels, a big exhaust
      for (const ax of [12.8, -12.6]) for (const sd of [-1, 1]) mb.box(ax - 3.9, 1.0, sd > 0 ? 6.0 : -8.6, ax - 3.7, 3.8, sd > 0 ? 8.6 : -6.0, [40, 40, 44], 0);
      K.exhaust(-5.5, 2.2, 0.6);
    },
  },
  // the Vireo GT: a low grand tourer with a long hood, a fastback and wide rear haunches
  sports: {
    ax: [13.2, -13.6], wr: 3.2, tw: 2.9, rim: { k: 0.76, col: [60, 62, 66], n: 10, thin: true, cal: [230, 180, 30] },
    bot: [[-22, 2.6], [-19, 1.6], [-16, 1.3], [17, 1.3], [20, 1.6], [22, 2.2]],
    top: [[-22, 7.7], [-21.4, 8.3], [-17, 8.25], [-12, 7.8], [-5, 7.2], [2.4, 6.65], [8, 6.75], [13.2, 7.0], [16.6, 6.5], [19, 5.5], [21.2, 4.6], [22, 3.9]],
    plan: [[-22, 9.0], [-17, 9.6], [-8, 9.4], [4, 9.3], [14, 9.4], [22, 8.6]],
    rcF: 4.2, rcR: 3.0, crown: [[-22, 0.6], [2, 0.6], [6, 0.2], [10, -0.4], [14, -0.6], [18, -0.3], [22, 0.2]], sh: 0.7, lip: true, bulge: 0.08, sill: 1.3, flare: 0.45, crease: true, gap: 0.45,
    cab: { ws: [2.6, -5.0], rr: [-8.4, -17.6], roof: 11.0, roofR: 10.8, arc: 0.08, tum: 2.4, cr: 0.4, wsb: 0.25, rwb: 0.05 },
    more(K) {
      const T = K.top, { mb } = K;
      K.glass({ spans: [[2.6, -11.2]], pw: 0.8, cw: 4.0, lift: 0.3 });
      K.lamp('front', [[5.2, 4.25], [8.6, 4.6], [8.4, 5.0], [5.6, 4.85]], 5, null, 0.85, 0.18);
      K.front(K.rr(0, 2.9, 10.6, 1.6, 0.6), CK.blk, 0, 0.08, 0, 1);
      K.both(sd => K.front(K.rr(7.2, 3.0, 2.6, 1.3, 0.5), CK.blk, 0, 0.09, 0.4, sd));
      carBox(mb, K.xF - 1.4, 1.35, -8.4, K.xF + 0.4, 1.6, 8.4, 0.08, CK.blk, 0);
      K.plateF(3.1, 4.0, 1.0);
      // a slim light bar right across the tail, a diffuser and four pipes
      K.lamp('rear', [[1.0, 7.0], [8.6, 7.0], [8.8, 7.5], [1.0, 7.45]], 6, null, 0.5, 0.15);
      K.rear(K.rr(0, 2.8, 12, 1.5, 0.3), CK.blk, 0, 0.07, 0, 1);
      K.plateR(5.3, 4.0, 1.1);
      K.exhaust(-5.6, 2.6, 0.5, 2); K.exhaust(4.4, 2.6, 0.5, 2);
      // the side intakes behind the doors and the door line
      K.both(sd => K.sided([[-7.6, 3.2], [-4.6, 3.4], [-4.6, 5.0], [-7.2, 5.4]], CK.dlo, 0, 0.07, sd));
      K.doors([4.2, -7.2], null, q => T(q) - 0.25);
      K.handles([-5.6], q => T(q) - 1.0);
      K.mirror(1.6, K.base(1.6) + 0.3);
      // a lip spoiler on the tail
      carBox(mb, -22.1, T(-21.6) - 0.1, -7.6, -20.4, T(-21.6) + 0.5, 7.6, 0.2, K.P, 4);
    },
  },
  // the Thunderhead: a muscle car with an upright full-width grille, quad lamps, a power bulge and stripes
  muscle: {
    ax: [14.4, -14.0], wr: 3.35, tw: 2.9, rim: { k: 0.72, col: [60, 60, 64], n: 5, cal: [200, 30, 30] },
    bot: [[-23.5, 3.0], [-21, 2.2], [-17.5, 1.8], [18, 1.8], [21.5, 2.4], [23.5, 2.6]],
    top: [[-23.5, 8.5], [-23, 9.05], [-20, 9.0], [-14, 8.75], [-6, 8.55], [5, 8.25], [12, 8.05], [20, 7.85], [22.8, 7.7], [23.5, 7.3]],
    plan: [[-23.5, 9.4], [-19, 9.9], [-6, 9.8], [12, 9.85], [23.5, 9.5]],
    rcF: 1.8, rcR: 1.8, crown: 0.25, sh: 0.7, bulge: 0.1, sill: 1.8, crease: true,
    cab: { ws: [5.2, -1.6], rr: [-8.2, -15.6], roof: 12.7, roofR: 12.5, arc: 0.05, tum: 2.0, cr: 0.3, wsb: 0.2, rwb: 0.1 },
    more(K) {
      const T = K.top, { mb } = K;
      K.glass({ spans: [[5.2, -12.4]], pw: 0.8, cw: 3.2, lift: 0.3 });
      // the grille right across the face, with two round lamps each side set in it
      K.front(K.rr(0, 6.0, 17.2, 2.4, 0.5), CK.dlo, 0, 0.07, 0, 1);
      K.front(K.rr(0, 6.0, 5.0, 1.2, 0.2), [50, 50, 54], 0, 0.1, 0, 1);
      K.both(sd => { for (const z of [4.6, 7.2]) { K.front(carRound((u, v) => [u, v], z, 6.05, 1.7, 1.7, 0.85, 3), CK.chr, 3, 0.1, 0.15, sd); K.front(carRound((u, v) => [u, v], z, 6.05, 1.25, 1.25, 0.62, 3), [255, 245, 220], 5, 0.14, 0.15, sd); } });
      K.lamps.front = [5.9, 6.05];
      K.front(K.rr(0, 3.4, 12, 0.9, 0.4), CK.blk, 0, 0.08, 0, 1);
      K.plateF(3.4, 4.0);
      // a full-width tail lamp band with a black panel round it
      K.rear(K.rr(0, 7.6, 18.2, 1.7, 0.3), CK.dlo, 0, 0.06, 0, 1);
      K.lamp('rear', [[0.6, 7.1], [8.7, 7.1], [8.7, 8.1], [0.6, 8.1]], 6, null, 0, 0.0);
      K.plateR(5.6, 4.2);
      K.exhaust(-7.0, 2.1, 0.55); K.exhaust(7.0, 2.1, 0.55);
      K.doors([5.4, -9.2], null, q => T(q) - 0.25);
      K.handles([-5.8], q => T(q) - 1.0);
      K.mirror(4.4, K.base(4.4) + 0.3);
      // the power bulge on the hood with its scoop, and the stripes over hood, roof and trunk
      carBox(mb, 7.0, T(12) - 0.3, -3.4, 19.0, T(12) + 0.6, 3.4, 0.4, K.P, 4, true);
      mb.quad([19.02, T(12) - 0.0, -2.6], [19.02, T(12) - 0.0, 2.6], [19.02, T(12) + 0.4, 2.6], [19.02, T(12) + 0.4, -2.6], CK.dlo, 0);
      carStripes(K, 1.4, 0.75, [[5.6, 23.4, 'b'], [-8.0, -1.7, 'c'], [-23.4, -15.8, 'b']]);
      // the ducktail spoiler
      carBox(mb, -23.6, T(-23) - 0.2, -8.6, -22.0, T(-23) + 0.45, 8.6, 0.2, K.P, 4);
    },
  },
  // the Prairie: a full-size crew-cab pickup with a tall square nose, a big grille and a separate bed
  pickup: {
    ax: [16.0, -15.2], wr: 3.9, tw: 3.0, rim: { k: 0.66, col: [196, 200, 206], n: 6 },
    bot: [[-25, 4.4], [-22, 3.4], [-19, 3.2], [19.5, 3.2], [22.5, 3.6], [25, 4.2]],
    top: [[-4.5, 12.3], [0, 12.2], [10, 11.95], [17, 11.75], [23.5, 11.45], [24.6, 11.0], [25, 10.2]],
    plan: [[-4.5, 10.2], [10, 10.3], [22, 10.3], [25, 9.8]],
    xR: -4.5, rcF: 1.6, rcR: 0.8, crown: 0.4, sh: 0.9, bulge: 0.15, sill: 3.2, crease: true, flare: 0.3,
    cab: { ws: [10.2, 4.8], rr: [-3.2, -4.4], roof: 18.4, roofR: 18.3, arc: 0.05, tum: 1.1, cr: 0.35, end: 'cap', capY: 18.1, rwY: 13.6, wsb: 0.3, rwb: 0 },
    xT: -25,
    more(K) {
      const T = K.top, { mb, xF } = K;
      K.glass({ spans: [[10.2, 3.0], [2.0, -3.4]], pw: 1.0, cw: 0.8, cz: 1.4 });
      // the big grille with a chrome frame and a crossbar, square headlamps either side
      K.front(K.rr(0, 8.7, 11.6, 3.4, 0.3), CK.chr, 3, 0.06, 0, 1);
      K.front(K.rr(0, 8.7, 10.6, 2.6, 0.2), CK.dlo, 0, 0.09, 0, 1);
      K.front(K.rr(0, 8.7, 10.8, 0.5, 0.1), CK.chr, 3, 0.12, 0, 1);
      K.lamp('front', [[6.2, 7.8], [9.4, 7.8], [9.4, 10.1], [6.2, 10.1]], 5, null, 0.35);
      // the chrome bumper and the step bumper at the back
      carBox(mb, xF - 1.8, 4.2, -9.9, xF + 0.8, 6.8, 9.9, 0.4, CK.chr, 3);
      K.plateF(5.5, 4.2);
      K.doors([10.4, 2.5, -4.0]);
      K.handles([5.2, -1.6], q => T(q) - 1.4);
      K.mirror(9.0, K.base(9.0) + 0.6);
      K.sill(q => K.YB(q) + 0.6, -3.8, 10);
      // the bed: walls with a rail on top, a lined floor, a tailgate and the step bumper
      carBed(K, -25, -4.9, 12.2, 9.0, 0.5);
      carBox(mb, -25.9, 3.8, -9.6, -24.4, 5.6, 9.6, 0.3, CK.chr, 3);
      K.exhaust(-7, 3.6, 0.5);
      K.lamps.rear = [9.6, 10.8];
    },
  },
  // the Boxcar: a high-roof panel van, one box with a short nose
  van: {
    ax: [17.0, -16.2], wr: 3.4, tw: 2.7, rim: { k: 0.64, col: [150, 154, 160], style: 'steel' },
    bot: [[-27, 3.4], [-24, 2.5], [-21, 2.3], [21, 2.3], [24, 3.0], [27, 3.6]],
    top: [[-27, 11.8], [-20, 12.0], [0, 12.0], [15, 11.8], [19.6, 11.2], [23.5, 9.8], [26.2, 8.6], [27, 7.6]],
    plan: [[-27, 10.6], [-20, 10.9], [10, 10.9], [22, 10.6], [27, 9.8]],
    rcF: 2.8, rcR: 1.0, crown: 0.4, sh: 0.9, bulge: 0.1, sill: 2.3, crease: true, gap: 0.6,
    cab: { ws: [19.6, 13.6], rr: [-26.0, -26.9], roof: 22.0, roofR: 22.0, arc: 0.0, tum: 0.9, inset: -0.9, cr: 0.35, end: 'cap', capY: 21.8, rwY: 15.4, wsb: 0.4, rwb: 0 },
    more(K) {
      const T = K.top, { mb } = K;
      K.glass({ spans: [[19.6, 11.2]], pw: 1.0, cw: 0.9, rear: false });
      // the rear doors' two windows and the line between the doors
      K.both(sd => { K.rear([[0.5, 15.6], [4.8, 15.6], [4.8, 19.6], [0.5, 19.6]], CK.dlo, 0, 0.05, 0, sd, K.ct); K.rear([[0.7, 15.8], [4.6, 15.8], [4.6, 19.4], [0.7, 19.4]], CK.gls, 3, 0.09, 0, sd, K.ct); });
      K.rear([[-0.08, 3.6], [0.08, 3.6], [0.08, 21.2], [-0.08, 21.2]], [40, 40, 44], 0, 0.08, 0, 1, K.ct);
      K.rear([[-0.08, 3.6], [0.08, 3.6], [0.08, 11.6], [-0.08, 11.6]], [40, 40, 44], 0, 0.08, 0, 1);
      K.lamp('front', [[6.2, 8.4], [9.0, 8.7], [9.0, 10.2], [6.4, 10.0]], 5, null, 0.4);
      K.front(K.rr(0, 7.2, 9.4, 2.2, 0.4), CK.blk, 0, 0.08, 0, 1);
      carBox(mb, K.xF - 1.8, 2.6, -10.2, K.xF + 0.5, 5.0, 10.2, 0.4, CK.blk, 0);
      carBox(mb, K.xR - 0.5, 2.8, -10.4, K.xR + 1.2, 4.6, 10.4, 0.3, CK.blk, 0);
      K.plateF(5.3, 4.2);
      // tall tail lamps in the rear corners
      K.lamp('rear', [[8.6, 6.0], [9.8, 6.0], [9.8, 10.6], [8.6, 10.6]], 6, null, 0.4, 0.15);
      K.plateR(5.6, 4.2);
      // the sliding side door, the cab door, and a rubbing strip along the sides
      K.doors([19.4, 11.0]);
      K.both(sd => {
        K.side(-2.4, 10.6, 18.6, 18.75, [40, 40, 44], 0, 0.06, sd, K.ct);
        K.side(-2.45, -2.3, q => K.YB(q) + 0.5, 18.75, [40, 40, 44], 0, 0.06, sd, K.ct);
        K.side(-2.45, -2.3, q => K.YB(q) + 0.5, q => T(q), [40, 40, 44], 0, 0.06, sd);
        K.side(-24, 21, 5.2, 6.2, CK.blk, 0, 0.05, sd);
      });
      K.handles([13.8, 7.6], 10.6);
      K.mirror(18.4, K.base(18.4) + 0.8, CK.blk, 0);
      K.exhaust(-8, 2.6, 0.5);
    },
  },
  // the riot truck: an armoured police truck, all flat plates and hard edges, with small thick windows
  riot: {
    ax: [18.0, -16.5], wr: 4.6, tw: 3.4, rim: { k: 0.6, col: [44, 46, 50], style: 'steel' },
    bot: [[-29, 5.0], [-25, 4.0], [-21, 3.8], [22, 3.8], [25.5, 4.6], [29, 6.0]],
    top: [[-29, 15.6], [0, 15.6], [16.6, 15.2], [22, 13.8], [27.6, 11.8], [29, 11.0]],
    plan: [[-29, 12.0], [22, 12.0], [29, 11.0]],
    rcF: 1.2, rcR: 1.0, crown: 0.1, sh: 2.4, bulge: 0.0, sill: 3.8, facet: true, gap: 0.7,
    cab: { ws: [16.8, 13.4], rr: [-28.2, -28.9], roof: 25.0, roofR: 25.0, arc: 0, tum: 1.4, inset: -0.4, cr: 0.0, end: 'cap', capY: 24.6, rwY: 19.0, wsb: 0, rwb: 0 },
    more(K) {
      const T = K.top, { mb, xF, xR } = K;
      // small armoured windows
      K.glass({ spans: [[16.4, 10.4], [9.0, 4.0]], pw: 1.6, cw: 0.8, lift: 1.4, drop: 1.3, cz: 2.2, rear: false });
      K.both(sd => K.rear([[1.6, 19.2], [4.6, 19.2], [4.6, 21.0], [1.6, 21.0]], CK.gls, 3, 0.09, 0, sd, K.ct));
      K.rear([[-0.08, 4.8], [0.08, 4.8], [0.08, 23.4], [-0.08, 23.4]], [20, 20, 22], 0, 0.08, 0, 1, K.ct);
      // a white band with blue edges along each side
      K.both(sd => { K.side(-27, 21, q => T(q) - 3.6, q => T(q) - 1.6, [226, 228, 232], 0, 0.05, sd, null, 2.5, 2); K.side(-27, 21, q => T(q) - 3.95, q => T(q) - 3.6, CK2.blu, 0, 0.06, sd, null, 2.5, 1); });
      K.lamp('front', [[7.6, 9.4], [10.0, 9.4], [10.0, 10.8], [7.6, 10.8]], 5, null, 0.3);
      K.front(K.rr(0, 8.4, 11, 3.2, 0.2), CK.dlo, 0, 0.08, 0, 1);
      // the ram: a heavy steel bar across the front on two posts
      carBox(mb, xF - 0.6, 4.4, -11.2, xF + 2.2, 7.2, 11.2, 0.4, [30, 30, 34], 0);
      for (const z of [-6, 6]) carBox(mb, xF - 2, 4.8, z - 0.8, xF + 0.4, 6.8, z + 0.8, 0.2, [30, 30, 34], 0);
      carBox(mb, xR - 0.8, 4.4, -11.6, xR + 1.0, 6.4, 11.6, 0.3, [30, 30, 34], 0);
      K.lamp('rear', [[9.0, 8.0], [11.0, 8.0], [11.0, 11.0], [9.0, 11.0]], 6, null, 0.2, 0.2);
      K.doors([16.6, 9.8, 3.4], q => K.YB(q) + 0.5, q => T(q) - 0.4);
      // the light bar, a roof hatch, the side steps and the gun ports
      const y0 = K.roofTop(14) - 0.05;
      carBox(mb, 13.0, y0, -8.4, 15.4, y0 + 0.5, 8.4, 0.2, CK.blk, 0);
      carBox(mb, 13.2, y0 + 0.45, -8.2, 15.2, y0 + 1.6, -0.6, 0.4, CK2.red, 7, true);
      carBox(mb, 13.2, y0 + 0.45, 0.6, 15.2, y0 + 1.6, 8.2, 0.4, CK2.blu, 8, true);
      carBox(mb, -8.0, y0, -4.0, -1.0, y0 + 0.9, 4.0, 0.3, [30, 30, 34], 0);
      for (const sd of [-1, 1]) {
        mb.box(4.0, 3.6, sd > 0 ? 11.6 : -13.4, 12.0, 4.2, sd > 0 ? 13.4 : -11.6, [40, 40, 44], 0);
        for (const x of [-6, -16]) K.sided(carRound((u, v) => [u, v], x, 18.4, 1.0, 1.0, 0.5, 2), CK.dlo, 0, 0.08, sd, K.ct);
      }
      K.mirror(16.0, K.base(16.0) + 1.0, CK.blk, 0);
    },
  },
  // the Ozark: a mid-size SUV, tall, with black cladding, roof rails and an upright tailgate
  suv: {
    ax: [14.6, -14.0], wr: 3.8, tw: 2.9, rim: { k: 0.7, col: [170, 174, 180], n: 5 },
    bot: [[-23.5, 4.8], [-20.5, 3.4], [-17.5, 3.0], [18, 3.0], [21, 3.6], [23.5, 4.6]],
    top: [[-23.5, 11.4], [-23, 12.2], [-18, 12.3], [-8, 12.0], [2, 11.75], [10, 11.5], [15, 11.1], [20.5, 10.5], [22.8, 9.8], [23.5, 9.0]],
    plan: [[-23.5, 9.5], [-19, 9.9], [0, 10.0], [14, 9.95], [23.5, 9.3]],
    rcF: 3.0, rcR: 2.2, crown: 0.45, sh: 0.9, bulge: 0.12, sill: 3.0, clad: true, flare: 0.35, crease: true,
    cab: { ws: [10.2, 3.6], rr: [-20.6, -23.1], roof: 18.8, roofR: 18.6, arc: 0.05, tum: 1.3, cr: 0.35, end: 'cap', capY: 14.4, rwY: 14.6, wsb: 0.3, rwb: 0.1 },
    roofTop: 20.2,
    more(K) {
      const T = K.top, { mb } = K;
      K.glass({ spans: [[10.2, 2.0], [1.1, -8.6], [-9.6, -19.6]], pw: 1.0, cw: 1.4, cz: 1.1 });
      K.sill(q => K.YB(q) + 1.1);
      K.lamp('front', [[5.6, 9.2], [8.9, 9.4], [9.1, 10.3], [5.8, 10.3]], 5, null, 0.5);
      K.front(K.rr(0, 8.4, 10.0, 2.4, 0.5), CK.dlo, 0, 0.08, 0, 1);
      K.front(K.grow(K.rr(0, 8.4, 10.0, 2.4, 0.5), 0.3), CK.chr, 3, 0.05, 0, 1);
      carBox(mb, K.xF - 1.4, 4.4, -8.6, K.xF + 0.4, 6.0, 8.6, 0.4, CK.blk, 0);
      K.front(K.rr(0, 5.2, 6.0, 0.6, 0.3), [150, 154, 160], 0, 0.1, 0, 1);
      K.plateF(6.6, 4.2);
      K.lamp('rear', [[6.2, 10.8], [8.8, 10.8], [8.8, 12.0], [6.4, 12.0]], 6, null, 0.45);
      carBox(mb, K.xR - 0.4, 4.4, -8.8, K.xR + 1.4, 6.2, 8.8, 0.4, CK.blk, 0);
      K.plateR(8.8, 4.2);
      K.doors([10.4, 1.6, -9.2]);
      K.handles([4.0, -6.0], q => T(q) - 1.4);
      K.mirror(9.0, K.base(9.0) + 0.45);
      // roof rails on short feet
      for (const z of [-5.6, 5.6]) { carTube(mb, [[-19.4, K.roofTop(-19) + 0.9, z], [2.0, K.roofTop(2) + 0.9, z]], 0.28, [40, 40, 44], 0, 6); for (const x of [-18.6, 1.2]) mb.box(x - 0.6, K.roofTop(x) - 0.1, z - 0.3, x + 0.6, K.roofTop(x) + 0.8, z + 0.3, [40, 40, 44], 0); }
      K.exhaust(-6, 3.4, 0.5);
    },
  },
  // the Lakeshore: an estate car, the saloon's front with a long roof down to an upright tailgate
  wagon: {
    ax: [14.0, -13.6], wr: 3.05, tw: 2.5, rim: { k: 0.7, col: [190, 194, 200], n: 6, thin: true },
    bot: [[-23, 3.3], [-20.5, 2.2], [-17, 1.7], [17, 1.7], [20, 2.4], [23, 3.0]],
    top: [[-23, 8.4], [-22.6, 9.1], [-19, 9.15], [-10, 8.9], [0, 8.55], [8, 8.2], [14, 7.7], [18.5, 7.1], [21.4, 6.3], [23, 5.4]],
    plan: [[-23, 8.9], [-18, 9.3], [0, 9.35], [12, 9.3], [23, 8.6]],
    rcF: 3.6, rcR: 2.2, crown: 0.5, sh: 0.85, bulge: 0.12, sill: 1.7, crease: true,
    cab: { ws: [8.0, 0.0], rr: [-20.4, -22.8], roof: 13.6, roofR: 13.4, arc: 0.1, tum: 1.6, cr: 0.4, end: 'cap', capY: 10.4, rwY: 10.6, wsb: 0.3, rwb: 0.1 },
    roofTop: 14.8,
    more(K) {
      const T = K.top, { mb } = K;
      K.glass({ spans: [[8.0, -1.4], [-2.3, -11.6], [-12.5, -20.2]], pw: 1.0, cw: 1.4, cz: 1.0, chrome: true });
      K.bumpers();
      K.lamp('front', [[4.4, 5.3], [8.4, 5.7], [8.8, 6.3], [4.8, 6.3], [4.2, 5.9]], 5, null, 0.6);
      K.front(K.rr(0, 4.7, 7.6, 1.2, 0.45), CK.blk, 0, 0.08, 0, 1);
      K.front(K.grow(K.rr(0, 4.7, 7.6, 1.2, 0.45), 0.25), CK.chr, 3, 0.05, 0, 1);
      K.front(K.rr(0, 3.5, 10, 0.9, 0.4), CK.blk, 0, 0.08, 0, 1);
      K.plateF(3.6);
      // tail lamps on the body's corners and up the tailgate's sides
      K.lamp('rear', [[5.6, 7.4], [8.0, 7.4], [8.0, 9.0], [5.8, 9.0]], 6, null, 0.45);
      K.plateR(6.4);
      K.doors([8.4, -1.85, -11.0]);
      K.handles([1.4, -8.0], q => T(q) - 1.3);
      K.mirror(6.8, K.base(6.8) + 0.35);
      for (const z of [-5.4, 5.4]) { carTube(mb, [[-20, K.roofTop(-19.6) + 0.6, z], [-1.0, K.roofTop(-1) + 0.6, z]], 0.22, [180, 184, 190], 0, 6); for (const x of [-19.4, -1.6]) mb.box(x - 0.5, K.roofTop(x) - 0.1, z - 0.25, x + 0.5, K.roofTop(x) + 0.55, z + 0.25, [40, 40, 44], 0); }
      K.exhaust(-6, 1.8, 0.45);
    },
  },
  // the Regalia: a long luxury saloon with a long hood, chrome everywhere and LED light strips
  luxury: {
    ax: [15.6, -14.4], wr: 3.3, tw: 2.7, rim: { k: 0.76, col: [205, 208, 214], n: 10, thin: true },
    bot: [[-24.5, 3.4], [-22, 2.3], [-18.5, 1.8], [19, 1.8], [22, 2.4], [24.5, 3.1]],
    top: [[-24.5, 8.6], [-24, 9.35], [-21, 9.6], [-15, 9.5], [-6, 9.15], [2, 8.85], [8.4, 8.6], [15, 8.15], [20.5, 7.6], [23.4, 6.8], [24.5, 6.0]],
    plan: [[-24.5, 9.2], [-19, 9.7], [0, 9.8], [14, 9.75], [24.5, 9.1]],
    rcF: 3.4, rcR: 3.0, crown: 0.55, sh: 0.85, bulge: 0.12, sill: 1.8, crease: true,
    cab: { ws: [8.4, 0.2], rr: [-10.0, -16.6], roof: 14.1, roofR: 13.9, arc: 0.2, tum: 1.8, cr: 0.5 },
    chromeHandles: true,
    more(K) {
      const T = K.top;
      K.glass({ spans: [[8.4, -1.6], [-2.5, -13.2], [-14.0, -16.4]], pw: 1.0, cw: 2.2, chrome: true });
      K.bumpers();
      // a tall chrome grille with fine bars, slim lamps with a light strip under each
      K.front(K.rr(0, 5.0, 6.4, 2.4, 0.4), CK.chr, 3, 0.05, 0, 1);
      K.front(K.rr(0, 5.0, 5.6, 1.8, 0.3), CK.dlo, 0, 0.08, 0, 1);
      for (let z = -2.4; z <= 2.41; z += 0.8) K.front([[z - 0.08, 4.2], [z + 0.08, 4.2], [z + 0.08, 5.8], [z - 0.08, 5.8]], CK.chr, 3, 0.11, 0, 1);
      K.lamp('front', [[4.6, 5.8], [8.8, 6.0], [9.0, 6.55], [4.8, 6.6]], 5, null, 0.65, 0.18);
      K.both(sd => K.front([[4.8, 5.45], [8.8, 5.7], [8.8, 5.85], [4.8, 5.6]], [255, 250, 240], 16, 0.12, 0.65, sd));
      K.front(K.rr(0, 3.5, 12.0, 0.7, 0.3), CK.blk, 0, 0.08, 0, 1);
      K.plateF(3.6);
      // a light strip right across the trunk joining the tail lamps, chrome under it
      K.lamp('rear', [[5.4, 7.8], [9.0, 7.9], [9.1, 8.7], [5.2, 8.7]], 6, null, 0.5, 0.15);
      K.rear(K.rr(0, 8.25, 10.4, 0.3, 0.15), [255, 255, 255], 6, 0.1, 0, 1);
      K.rear(K.rr(0, 6.9, 9.4, 0.25, 0.12), CK.chr, 3, 0.08, 0, 1);
      K.plateR(6.0);
      K.doors([8.8, -2.05, -11.6]);
      K.handles([1.0, -9.8], q => T(q) - 1.3);
      K.both(sd => K.side(-10.1, 11.4, q => K.YB(q) + 0.6, q => K.YB(q) + 0.85, CK.chr, 3, 0.06, sd, null, 2, 1));
      K.mirror(7.2, K.base(7.2) + 0.35);
      K.exhaust(-6.4, 1.9, 0.45); K.exhaust(6.4, 1.9, 0.45);
    },
  },
  // the Homestead: a minivan with a short sloping nose, a long glasshouse and a sliding rear door
  minivan: {
    ax: [16.4, -14.8], wr: 3.3, tw: 2.6, rim: { k: 0.68, col: [180, 184, 190], n: 5 },
    bot: [[-25, 3.8], [-22, 2.5], [-19, 2.0], [19.5, 2.0], [22.5, 2.8], [25, 3.6]],
    top: [[-25, 10.3], [-24.4, 11.0], [-20, 11.15], [-8, 10.9], [4, 10.55], [12, 10.2], [16, 9.6], [20.5, 8.5], [23.6, 7.4], [25, 6.4]],
    plan: [[-25, 9.4], [-20, 9.9], [0, 10.0], [16, 9.9], [25, 9.0]],
    rcF: 3.6, rcR: 2.2, crown: 0.45, sh: 0.85, bulge: 0.12, sill: 2.0, crease: true,
    cab: { ws: [15.6, 5.2], rr: [-22.0, -24.6], roof: 17.6, roofR: 17.3, arc: 0.15, tum: 1.3, cr: 0.4, end: 'cap', capY: 12.4, rwY: 12.6, wsb: 0.5, rwb: 0.1 },
    roofTop: 18.8,
    more(K) {
      const T = K.top, { mb } = K;
      K.glass({ spans: [[15.6, 4.4], [3.4, -7.6], [-8.6, -21.6]], pw: 1.0, cw: 1.4, cz: 1.1 });
      K.bumpers();
      K.lamp('front', [[5.0, 7.5], [8.4, 7.8], [8.6, 8.6], [5.2, 8.5]], 5, null, 0.45);
      K.front(K.rr(0, 6.4, 8.4, 1.2, 0.5), CK.blk, 0, 0.08, 0, 1);
      K.front(K.grow(K.rr(0, 6.4, 8.4, 1.2, 0.5), 0.25), CK.chr, 3, 0.05, 0, 1);
      K.front(K.rr(0, 4.0, 11, 1.2, 0.5), CK.blk, 0, 0.08, 0, 1);
      K.plateF(4.2);
      K.lamp('rear', [[6.2, 9.2], [8.2, 9.2], [8.2, 11.6], [6.4, 11.6]], 6, null, 0.45);
      K.plateR(7.4);
      // the sliding door: its shut lines, and the track along the body under the back window
      K.doors([15.8, 4.0, -7.9]);
      K.both(sd => K.side(-21, -7.9, q => K.base(q) + 0.05, q => K.base(q) + 0.3, [40, 40, 44], 0, 0.08, sd, K.ct));
      K.handles([9.6, -6.4], q => T(q) - 1.4);
      K.mirror(14.0, K.base(14.0) + 0.5);
      for (const z of [-5.6, 5.6]) carTube(mb, [[-20, K.roofTop(-20) + 0.5, z], [2, K.roofTop(2) + 0.5, z]], 0.22, [40, 40, 44], 0, 6);
      K.exhaust(-6, 2.3, 0.45);
    },
  },
  // the Hauler: a box truck: a short-nosed cab, a tall cargo box and twin rear wheels
  truck: {
    ax: [22.0, -18.0], wr: 3.9, tw: 2.5, rim: { k: 0.62, col: [200, 204, 210], style: 'steel' }, dual: true,
    bot: [[15, 3.8], [17.5, 3.6], [26, 3.6], [29.5, 4.0], [33, 4.6]],
    top: [[15, 14.2], [20, 14.1], [24.6, 13.8], [28.5, 13.0], [31.8, 11.9], [33, 10.8]],
    plan: [[15, 11.0], [26, 11.0], [33, 10.2]],
    xR: 15, rcF: 2.2, rcR: 0.8, crown: 0.4, sh: 1.0, bulge: 0.1, sill: 3.6, crease: true, gap: 0.6,
    cab: { ws: [24.6, 21.2], rr: [16.4, 15.4], roof: 23.6, roofR: 23.6, arc: 0, tum: 1.0, inset: -0.6, cr: 0.4, end: 'cap', capY: 23.4, rwY: 18.0, wsb: 0.3, rwb: 0 },
    roofTop: 28.2, xT: -33,
    more(K) {
      const T = K.top, { mb, P, xF } = K;
      K.glass({ spans: [[24.6, 17.0]], pw: 1.0, cw: 1.0, rear: false });
      K.lamp('front', [[6.6, 9.4], [9.4, 9.4], [9.4, 11.0], [6.6, 11.0]], 5, null, 0.4);
      K.front(K.rr(0, 9.6, 10.4, 2.6, 0.3), CK.dlo, 0, 0.08, 0, 1);
      for (let y = 8.6; y < 10.8; y += 0.7) K.front(K.rr(0, y, 10.0, 0.18, 0.05), CK.chr, 3, 0.11, 0, 1);
      carBox(mb, xF - 1.6, 4.2, -10.6, xF + 0.6, 6.8, 10.6, 0.4, [60, 62, 66], 0);
      K.plateF(5.4, 4.2);
      K.doors([24.8, 15.6]);
      K.handles([17.6], q => T(q) - 1.6);
      K.mirror(23.4, K.base(23.4) + 1.6, CK.blk, 0);
      // the chassis rails under the box, the cargo box (white) with its roll-up door, and the mud guards
      for (const z of [-4.2, 4.2]) mb.box(-31, 3.6, z - 0.6, 16, 5.4, z + 0.6, [40, 40, 44], 0);
      carBox(mb, -33, 9.0, -12.4, 14.2, 28.2, 12.4, 0.5, [236, 236, 232], 0);
      mb.box(-32.6, 5.4, -11.6, 13.4, 9.05, 11.6, [50, 50, 54], 0);
      // the roll-up door's slats and frame, seen from behind
      mb.quad([-33.06, 9.6, -11.2], [-33.06, 9.6, 11.2], [-33.06, 27.6, 11.2], [-33.06, 27.6, -11.2], [96, 98, 102], 0);
      mb.quad([-33.1, 10.0, 10.8], [-33.1, 10.0, -10.8], [-33.1, 27.2, -10.8], [-33.1, 27.2, 10.8], [214, 216, 218], 0);
      for (let y = 11.6; y < 27; y += 1.6) mb.quad([-33.13, y, 10.8], [-33.13, y, -10.8], [-33.13, y + 0.12, -10.8], [-33.13, y + 0.12, 10.8], [150, 152, 156], 0);
      for (const sd of [-1, 1]) {
        // mud guards over the twin wheels, the tail lamps low on the frame, and a band in the cab's colour
        mb.box(-23.2, 8.6, sd > 0 ? 8.0 : -12.4, -12.8, 9.0, sd > 0 ? 12.4 : -8.0, [30, 30, 34], 0);
        carBox(mb, -33.4, 6.2, sd > 0 ? 7.6 : -10.6, -32.4, 8.0, sd > 0 ? 10.6 : -7.6, 0.15, [200, 30, 30], 6);
        carQuad(mb, [-30, 24.2, sd * 12.45], [12, 24.2, sd * 12.45], [12, 26.6, sd * 12.45], [-30, 26.6, sd * 12.45], [0, 0, sd], P, 4, null, 0);
      }
      carBox(mb, -33.6, 4.6, -11.8, -32.0, 6.2, 11.8, 0.2, [40, 40, 44], 0);
      // a fuel tank under the cab
      carTube(mb, [[3, 6.4, 8.6], [12, 6.4, 8.6]], 1.6, [170, 174, 180], 0, 10);
      K.lamps.rear = [9.1, 7.1];
    },
  },
  // the Duchess: a 1950s cruiser, long and low, with tail fins, round chrome-ringed lamps, chrome bumpers,
  // a two-tone roof and white-wall tyres
  classic: {
    ax: [15.4, -14.6], wr: 3.2, tw: 2.5, rim: { k: 0.62, col: [210, 212, 216], style: 'cap', ww: true },
    bot: [[-26, 3.6], [-23, 2.4], [-19, 2.0], [19.5, 2.0], [23, 2.6], [26, 3.6]],
    top: [[-26, 8.6], [-25.2, 9.6], [-21, 9.45], [-14, 8.95], [-6, 8.6], [4, 8.3], [7.4, 8.25], [14, 8.1], [21, 7.9], [24.8, 7.6], [26, 6.8]],
    plan: [[-26, 9.2], [-20, 9.7], [0, 9.8], [16, 9.7], [26, 9.3]],
    rcF: 2.8, rcR: 2.4, crown: 0.4, sh: 0.6, bulge: 0.2, sill: 2.0, crease: true, gap: 0.45,
    cab: { ws: [7.4, 1.2], rr: [-7.6, -12.8], roof: 12.9, roofR: 12.8, arc: 0.05, tum: 1.9, cr: 0.45, wsb: 0.45, rwb: 0.3, roofCol: [238, 228, 200] },
    more(K) {
      const T = K.top, { mb, xF, xR } = K;
      K.glass({ spans: [[7.4, 0.4], [-0.4, -12.4]], pw: 0.8, cw: 1.6, noDlo: true, chrome: true });
      // big round headlamps in chrome rings, a wide chrome grille and a chrome bumper with bullets
      K.both(sd => { K.front(carRound((u, v) => [u, v], 7.0, 6.4, 2.4, 2.4, 1.2, 3), CK.chr, 3, 0.07, 0.35, sd); K.front(carRound((u, v) => [u, v], 7.0, 6.4, 1.8, 1.8, 0.9, 3), [255, 245, 225], 5, 0.12, 0.35, sd); });
      K.lamps.front = [7.0, 6.4];
      K.front(K.rr(0, 5.2, 9.6, 1.6, 0.6), CK.chr, 3, 0.07, 0, 1);
      K.front(K.rr(0, 5.2, 8.8, 1.0, 0.4), CK.dlo, 0, 0.1, 0, 1);
      for (let z = -3.6; z <= 3.61; z += 1.2) K.front([[z - 0.12, 4.75], [z + 0.12, 4.75], [z + 0.12, 5.65], [z - 0.12, 5.65]], CK.chr, 3, 0.13, 0, 1);
      carTube(mb, [[xF - 2.4, 3.8, 9.4], [xF - 0.2, 3.8, 8.8], [xF + 0.6, 3.8, 5], [xF + 0.6, 3.8, -5], [xF - 0.2, 3.8, -8.8], [xF - 2.4, 3.8, -9.4]], 0.9, CK.chr, 3, 8);
      for (const z of [-3.6, 3.6]) mb.ball(xF + 0.9, 4.0, z, 0.9, 0.9, 0.9, CK.chr, 3);
      carTube(mb, [[xR + 2.4, 3.9, 9.4], [xR + 0.2, 3.9, 8.8], [xR - 0.6, 3.9, 5], [xR - 0.6, 3.9, -5], [xR + 0.2, 3.9, -8.8], [xR + 2.4, 3.9, -9.4]], 0.9, CK.chr, 3, 8);
      K.plateF(3.0, 4.0);
      // the tail fins: blades along the top of each rear fender rising to a point, with a round lamp at the end
      for (const sd of [-1, 1]) {
        const z = sd * 8.2, fin = [[-25.6, 9.4], [-24.8, 12.0], [-22.8, 11.8], [-12, 9.3], [-10, 8.9]];
        carLoft(mb, fin.slice().reverse().map(([x, y]) => [[x, K.top(x) - 0.4, z + 0.6], [x, y, z + 0.18], [x, y + 0.05, z], [x, y, z - 0.18], [x, K.top(x) - 0.4, z - 0.6]]), () => [K.P, 4, 0], { capA: [K.P, 4], capB: [K.P, 4] });
        carDisc(mb, [-25.7, 10.2, z], [0, 1, 2, 3, 4, 5, 6, 7].map(k => [-25.7, 10.2 + Math.sin(k / 8 * TAU) * 0.65, z + Math.cos(k / 8 * TAU) * 0.65]), [-1, 0, 0], CK2.red, 6, [0, 0, 0, 0], 0);
      }
      K.lamps.rear = [8.2, 10.2];
      K.lamp('rear', [[6.4, 7.4], [8.4, 7.4], [8.4, 8.2], [6.4, 8.2]], 6, null, 0.4);
      K.plateR(6.0, 4.0);
      // the chrome spear along each side, filled with the roof colour
      K.both(sd => { K.side(-21, 19, q => T(q) - 2.6, q => T(q) - 2.35, CK.chr, 3, 0.07, sd); K.side(-21, -4, q => T(q) - 2.35, q => T(q) - 1.4 - (q + 21) * 0.02, CK2.cream, 0, 0.06, sd); });
      K.doors([7.8, -4.4]);
      K.handles([-2.6], q => T(q) - 1.0);
      K.mirror(6.4, K.base(6.4) + 0.4, CK.chr, 3);
      // a hood ornament
      carTube(mb, [[22.6, T(22.6) + 0.2, 0], [21.2, T(21.2) + 0.9, 0]], 0.2, CK.chr, 3, 4);
      K.exhaust(-6, 2.2, 0.45);
    },
  },
};
// the police's two newer vehicles (06p_police.js): the Interceptor, a Patrol in near-black with no white doors, a
// low light bar and black wheels; the SWAT van, a Boxcar in dark grey with a light bar, a push bar and side steps
CAR_DEF.interceptor = {
  ...CAR_DEF.police,
  rim: { k: 0.68, col: [26, 26, 30], n: 5 },
  cab: { ...CAR_DEF.police.cab, roofCol: undefined },
  more(K) {
    const k = 23 / 22, X = v => v * k, { mb, xF } = K;
    carSedanMore(K, k, 22 / 21, { plain: true });
    // a slim light bar, lower than the Patrol's, and lights hidden in the grille
    const rx = X(-3.6), y0 = K.roofTop(rx) - 0.1;
    carBox(mb, rx - 1.0, y0, -5.6, rx + 1.0, y0 + 0.4, 5.6, 0.2, CK.blk, 0);
    carBox(mb, rx - 0.85, y0 + 0.35, -5.4, rx + 0.85, y0 + 0.95, -0.4, 0.3, CK2.red, 7, true);
    carBox(mb, rx - 0.85, y0 + 0.35, 0.4, rx + 0.85, y0 + 0.95, 5.4, 0.3, CK2.blu, 8, true);
    carBox(mb, xF - 0.6, 5.0, -5.0, xF + 0.25, 5.8, -2.6, 0.15, CK2.red, 7, true);
    carBox(mb, xF - 0.6, 5.0, 2.6, xF + 0.25, 5.8, 5.0, 0.15, CK2.blu, 8, true);
    for (const z of [-3.6, 3.6]) carTube(mb, [[xF - 1.2, 3.0, z], [xF + 1.2, 3.2, z], [xF + 1.4, 5.8, z], [xF - 0.6, 6.4, z * 0.9]], 0.26, CK.blk, 0, 6);
    for (const y of [4.0, 5.4]) carTube(mb, [[xF + 1.3, y, -4.2], [xF + 1.3, y, 4.2]], 0.24, CK.blk, 0, 6);
    carTube(mb, [[X(-17), K.top(X(-17)) + 0.4, 3], [X(-17.6), K.top(X(-17)) + 7, 3]], 0.07, CK.blk, 0, 4);
  },
};
CAR_DEF.swat = {
  ...CAR_DEF.van,
  rim: { k: 0.64, col: [30, 30, 34], style: 'steel' },
  roofTop: 23.6,
  more(K) {
    CAR_DEF.van.more(K);
    const { mb, xF } = K, y0 = K.roofTop(12) - 0.05;
    // the light bar over the cab, a roof rack, the push bar and a step along each side
    carBox(mb, 11.0, y0, -8.6, 13.6, y0 + 0.5, 8.6, 0.2, CK.blk, 0);
    carBox(mb, 11.2, y0 + 0.45, -8.4, 13.4, y0 + 1.5, -0.6, 0.4, CK2.red, 7, true);
    carBox(mb, 11.2, y0 + 0.45, 0.6, 13.4, y0 + 1.5, 8.4, 0.4, CK2.blu, 8, true);
    for (const z of [-8.6, 8.6]) carTube(mb, [[-20, y0 + 0.9, z], [6, y0 + 0.9, z]], 0.2, CK.blk, 0, 5);
    for (const x of [-18, -8, 2]) carTube(mb, [[x, y0 + 0.9, -8.6], [x, y0 + 0.9, 8.6]], 0.18, CK.blk, 0, 5);
    for (const z of [-5, 5]) carTube(mb, [[xF - 1.0, 3.2, z], [xF + 1.6, 3.4, z], [xF + 1.8, 7.0, z], [xF - 0.4, 7.6, z * 0.9]], 0.32, CK.blk, 0, 6);
    for (const y of [4.4, 6.2]) carTube(mb, [[xF + 1.7, y, -5.6], [xF + 1.7, y, 5.6]], 0.3, CK.blk, 0, 6);
    for (const sd of [-1, 1]) mb.box(-18, 3.4, sd > 0 ? 11.0 : -12.4, 14, 4.0, sd > 0 ? 12.4 : -11.0, [36, 36, 40], 0);
  },
};
// a pickup's bed, from its tail (x0) to the cab (x1): walls with a rail on top, the lined floor (y floor) and
// the tailgate. It is a loft like the body, its bottom edge rising round the rear wheel.
function carBed(K, x0, x1, yTop, yFloor, th) {
  const { mb, D, P, R } = K, bot = carCurve(D.bot), w = K.W(x1 + 1) + 0.05, ax = D.ax[1];
  const archY = x => { const d = Math.abs(x - ax); return d <= R + 1e-6 ? D.wr - 0.3 + Math.sqrt(Math.max(0, R * R - d * d)) : -1e9; };
  const xs = [x0, x0 + 0.7, x1 - 0.5, x1];
  for (let k = 0; k <= 6; k++) xs.push(ax + R * Math.cos(k / 6 * Math.PI));
  xs.push(ax + R + 0.06, ax - R - 0.06);
  for (let x = x0 + 2; x < x1; x += 2.4) if (!xs.some(q => Math.abs(q - x) < 1)) xs.push(x);
  const X = [...new Set(xs.map(x => Math.round(x * 1000) / 1000))].sort((a, b) => a - b);
  const ring = x => {
    const yb = Math.min(Math.max(bot(x), archY(x)), yFloor - 0.5);
    const S = [[w - 0.6, yb], [w, yb + 0.4], [w + 0.1, yTop - 1.0], [w, yTop - 0.3], [w - 0.35, yTop], [w - th, yTop], [w - th, yFloor]];
    return [...S.map(([z, y]) => [x, y, z]), ...S.slice().reverse().map(([z, y]) => [x, y, -z])];
  };
  carLoft(mb, X.map(ring), (j, i) => { const m = i < 7 ? i : 13 - i; return m === 6 ? [CK2.bed, 0, 3] : m === 5 ? [CK2.bed, 0, 2] : i === 13 ? [CK.dlo, 0, 4] : [P, 4, m < 4 ? 0 : 1]; }, { closed: true });
  // the tailgate, the bed's front wall, and the tail lamps in the rear posts
  carBox(mb, x0 - 0.1, 5.2, -(w - th - 0.02), x0 + 0.6, yTop - 0.1, w - th - 0.02, 0.15, P, 4);
  mb.quad([x0 - 0.13, yTop - 1.4, -2.0], [x0 - 0.13, yTop - 1.4, 2.0], [x0 - 0.13, yTop - 0.9, 2.0], [x0 - 0.13, yTop - 0.9, -2.0], CK.chr, 3);
  mb.box(x1 - 0.6, yFloor, -(w - th), x1, yTop, w - th, CK2.bed, 0, 'b');
  for (const sd of [-1, 1]) carBox(mb, x0 - 0.2, yTop - 4.2, sd > 0 ? w - th - 0.1 : -w + 0.15, x0 + 0.5, yTop - 0.6, sd > 0 ? w - 0.15 : -w + th + 0.1, 0.12, CK2.red, 6);
}
// each car's heights, for the siren's glow and the marker over a car: [beltline, roof top, clearance, wheel radius]
const C3 = { tank: [14, 20, 4, 2.6] }; // (the tank's are set from its model in 08v_tank.js)
for (const t of Object.keys(CAR_DEF)) { const D = CAR_DEF[t], c = D.cab; C3[t] = [carCurve(D.top)(0), D.roofTop || c.roof + (c.cr === undefined ? 0.4 : c.cr), 1.6, D.wr]; }
// builds one car type's model from CAR_DEF. The body and the glasshouse are lofts; everything else is decals and
// small parts added by the helpers in the kit K, which each type's own `more` function also uses for the details
// that make it that car (a light bar, a pickup bed, a rear wing...).
// (raw: hand back the mesh builder itself instead of uploading it, for a model that copies a car into itself:
// the cars standing in the car stores, 08de_dealer_*.js)
function buildCarMesh(type, raw) {
  const s = CAR_TYPES[type], D = CAR_DEF[type], hx = s.len / 2, mb = new MeshB(3200), P = [128, 128, 128];
  const top = carCurve(D.top), bot = carCurve(D.bot), plan = carCurve(D.plan), wr = D.wr, R = wr + (D.gap || 0.6);
  // (wrR: a rear wheel bigger than the front, as on most of the exotics; each axle's arch fits its own wheel)
  const wrA = ax => ax === D.ax[0] || !D.wrR ? wr : D.wrR, RA = ax => wrA(ax) + (D.gap || 0.6);
  // the body's cross-section: each of these is a number, or (the exotics, whose bodies change shape along their
  // length) a curve along the car [[x, value], ...]: sh the shoulder's drop below the top edge, crown how much the
  // top rises in the middle (below 0, a hood or engine cover lower than the fender crests either side), bulge how
  // far the side swells out at ym, edge how far in from the widest point the top edge is (how round the shoulder),
  // under how far the floor's edge tucks in, scoop how deep the side is sucked in between the sill and the
  // shoulder (the side intakes of a mid-engined car)
  const cv = (v, d) => Array.isArray(v) ? carCurve(v) : () => v || d;
  const shF = cv(D.sh, 1), crF = cv(D.crown, 0.4), bulgeF = cv(D.bulge, 0.15), edgeF = cv(D.edge, 1.4), underF = cv(D.under, 1.1), scoopF = D.scoop ? carCurve(D.scoop) : () => 0;
  const ymF = Array.isArray(D.ym) ? carCurve(D.ym) : null;
  // the body runs from xR to xF (the whole car, except a pickup's, whose body stops at the cab)
  const xF = D.xF === undefined ? hx : D.xF, xR = D.xR === undefined ? -hx : D.xR, rcF = D.rcF, rcR = D.rcR;
  // the plan's rounded corners: how far in from the side the body is near each end
  const endOff = x => {
    let o = 0;
    if (x > xF - rcF) { const t = Math.min(1, (x - xF + rcF) / rcF); o = rcF * (1 - Math.sqrt(1 - t * t)); }
    if (x < xR + rcR) { const t = Math.min(1, (xR + rcR - x) / rcR); o = Math.max(o, rcR * (1 - Math.sqrt(1 - t * t))); }
    return o;
  };
  // fenders flare out over the wheels (flare), smoothly
  const bump = x => { let f = 0; for (const ax of D.ax) { const d = Math.abs(x - ax), R = RA(ax); f = Math.max(f, d < R ? 1 : d < R + 3 ? 0.5 + 0.5 * Math.cos((d - R) / 3 * Math.PI) : 0); } return f; };
  const W = x => plan(x) - endOff(x) + (D.flare || 0) * bump(x);
  // the bottom edge: the sill and bumpers, rising round each wheel in an arch a little bigger than the tyre
  const archY = x => { let y = -1e9; for (const ax of D.ax) { const d = Math.abs(x - ax), R = RA(ax); if (d <= R + 1e-6) y = Math.max(y, wrA(ax) - 0.3 + Math.sqrt(Math.max(0, R * R - d * d))); } return y; };
  // (lip: the fenders sit close over the wheels, as on the exotics and the Vireo GT: their arches may rise to just
  // under the top edge, the body there thinning to a lip, instead of stopping below the shoulder, where the tyre
  // would show through the fender)
  const lip = D.follow || D.lip;
  const YB = x => Math.min(Math.max(bot(x), archY(x)), lip ? top(x) - 0.4 : top(x) - shF(x) - 0.5);
  // stations: closer together round the corners and the arches, every 2 units elsewhere
  const xs = [];
  for (let k = 0; k <= 4; k++) { const ph = k / 4 * Math.PI / 2; xs.push(xF - rcF + rcF * Math.sin(ph), xR + rcR - rcR * Math.sin(ph)); }
  for (const ax of D.ax) { const R = RA(ax); for (let k = 0; k <= 6; k++) xs.push(ax + R * Math.cos(k / 6 * Math.PI)); xs.push(ax + R + 0.06, ax - R - 0.06); }
  for (const x of D.xk || []) xs.push(x);
  for (const x of D.hard || []) xs.push(x);
  for (let x = xR + rcR + 1; x < xF - rcF - 0.5; x += 2.4) if (!xs.some(q => Math.abs(q - x) < 1)) xs.push(x);
  const X = [...new Set(xs.filter(x => x >= xR - 1e-6 && x <= xF + 1e-6).map(x => Math.round(x * 1000) / 1000))].sort((a, b) => a - b);
  // each ring goes round the body: the floor, up the side (rocker, the door's bulge, the shoulder), the rounded
  // top edge and the crowned top (hood, roof of the body under the glasshouse, trunk lid), and down the far side
  const bodyRing = x => {
    const w = W(x), yt = top(x), yb = YB(x), y5 = lip ? Math.max(yt - shF(x), Math.min(yt - 0.2, yb + 0.4)) : yt - shF(x), cr = crF(x), ed = edgeF(x), sc = scoopF(x);
    const y2 = Math.min(yb + 0.35, y5 - 0.3), y3 = Math.min(yb + 0.9, y5 - 0.2), ym = Math.min(Math.max(ymF ? ymF(x) : D.ym || (y5 + D.sill) / 2, y3 + 0.1), y5 - 0.1);
    const S = [[w - underF(x), yb], [w - 0.3, y2], [w - 0.1 - sc * 0.55, y3], [w + bulgeF(x) - sc, ym], [w + 0.08 - sc * 0.15, y5], [w - 0.5 * ed / 1.4, yt - 0.32], [w - ed, yt], [(w - ed) * 0.5, yt + cr * 0.75]];
    return [[x, yb, 0], ...S.map(([z, y]) => [x, y, z]), [x, yt + cr, 0], ...S.slice().reverse().map(([z, y]) => [x, y, -z])];
  };
  // the height of the body's top surface at x and z across (the same straight pieces the rings are made of)
  const topY = (x, z) => {
    const w = W(x), yt = top(x), cr = crF(x), ed = edgeF(x), a = Math.abs(z), zE = Math.max(0.01, w - ed), zO = w - 0.5 * ed / 1.4;
    if (a <= zE * 0.5) return lerp(yt + cr, yt + cr * 0.75, a / (zE * 0.5));
    if (a <= zE) return lerp(yt + cr * 0.75, yt, (a - zE * 0.5) / (zE * 0.5));
    if (a <= zO) return lerp(yt, yt - 0.32, (a - zE) / Math.max(0.01, zO - zE));
    return yt - 0.32;
  };
  // (hard: stations where the shading breaks into a crisp edge right round the body)
  const hard = {}; for (const h of D.hard || []) { const j = X.findIndex(q => Math.abs(q - h) < 0.002); if (j > 0) hard[j] = true; }
  const bt = [], segM = i => i <= 8 ? i : 17 - i;
  carLoft(mb, X.map(bodyRing), (j, i) => {
    const m = segM(i);
    if (m === 0) return [CK.dlo, 0, 9];
    if (m <= 2 && D.clad) return [CK.blk, 0, 8];
    return [P, 4, D.facet ? 10 + m : D.crease && m >= 5 ? 1 : 0];
  }, { closed: true, capA: [P, 4], capB: [P, 4], tris: bt, hard });
  // the wheel wells: dark boxes behind the tyres, so nothing shows through the arches
  // (track: where the tyres stand, from the middle to their middle; one number, or [front, rear])
  const tw = D.tw, trk = Array.isArray(D.track) ? D.track : [D.track, D.track];
  const twA = ax => ax === D.ax[0] || !D.twR ? tw : D.twR, zWA = ax => ((ax === D.ax[0] ? trk[0] : trk[1]) || W(D.ax[0]) - 0.35) - twA(ax) / 2;
  for (const ax of D.ax) { const zW = zWA(ax), t2 = twA(ax) / 2, R = RA(ax); mb.box(ax - R + 0.2, 0.9, -(zW - t2 - 0.15), ax + R - 0.2, (lip ? YB(ax) : Math.min(archY(ax), top(ax) - shF(ax) - 0.5)) + 0.05, zW - t2 - 0.15, CK.dlo, 0, 'b'); }
  // the glasshouse: windscreen, roof, rear window, and the sides the side windows are laid on
  // (follow: the exotics' glasshouse stands on the body's top surface wherever it is, its foot following a hood that
  // dips between the fenders, its sides set in from the top edge by inset, which may be a curve along the car)
  const C = D.cab, insF = cv(C.inset, 0);
  const zb = D.follow ? x => W(x) - edgeF(x) + 0.1 - insF(x) : x => W(x) - 1.3 - (C.inset || 0), zr = x => zb(x) - C.tum;
  const base = D.follow ? x => topY(x, zb(x)) - 0.2 : x => top(x) - 0.2;
  const [w0, w1] = C.ws, [r0, r1] = C.rr, yF = C.roof, yR = C.roofR === undefined ? yF : C.roofR;
  const roofY = x => { const t = clamp((x - r0) / (w1 - r0), 0, 1); return lerp(yR, yF, t) + (C.arc || 0) * 4 * t * (1 - t); };
  const st = [{ x: w0, y: base(w0), k: 0 }];
  for (const t of [0.3, 0.6, 0.86]) st.push({ x: lerp(w0, w1, t) + (C.wsb === undefined ? 0.3 : C.wsb) * Math.sin(t * Math.PI), y: lerp(base(w0), yF - 0.2, t), k: t });
  st.push({ x: w1 + 0.3, y: yF - 0.1, k: 1 });
  const nr = Math.max(1, Math.round((w1 - r0) / 3));
  for (let k = 0; k <= nr; k++) { const x = lerp(w1 - 0.3, r0 + 0.3, k / nr); st.push({ x, y: roofY(x), k: 1 }); }
  st.push({ x: r0 - 0.3, y: yR - 0.12, k: 1 });
  const capped = C.end === 'cap', yEnd = capped ? C.capY : base(r1);
  for (const t of capped ? [0.4, 0.75, 1] : [0.3, 0.6, 1]) st.push({ x: lerp(r0, r1, t) - (C.rwb === undefined ? 0.2 : C.rwb) * Math.sin(t * Math.PI), y: lerp(yR - 0.25, yEnd, t), k: capped ? 1 : t === 1 ? 0 : 1 - t * 0.85 });
  st.sort((a, b) => a.x - b.x);
  // (railDrop: how far below the roof's edge line the glasshouse's sides end and the roof's curve begins)
  const crn = C.cr === undefined ? 0.4 : C.cr, rDrop = C.railDrop === undefined ? 0.6 : C.railDrop;
  const cabRing = ({ x, y, k }) => {
    const b = base(x), zB = zb(x), zR = zr(x), h = Math.max(0, y - b), q = Math.min(1, h / 2), c2 = crn * k;
    const full = [[zB, b], [zB - C.tum * 0.32, b + h * 0.45], [zR + 0.3, y - rDrop * q], [zR - 0.2, y - 0.08 * q], [zR * 0.55, y + c2 * 0.8], [0, y + c2]];
    const flat = [[zB, b], [zB - 0.05, b], [zB - 0.15, b], [zB - 0.45, b], [zB * 0.55, b], [0, b]];
    const S = full.map((p, i) => { const z = lerp(flat[i][0], p[0], k); return [z, D.follow ? p[1] + (1 - k) * (topY(x, z) - 0.2 - b) : p[1]]; });
    return [...S.map(([z, yy]) => [x, yy, z]), ...S.slice(0, 5).reverse().map(([z, yy]) => [x, yy, -z])];
  };
  const ct = [], roofCol = C.roofCol;
  carLoft(mb, st.map(cabRing), (j, i) => {
    const m = i < 5 ? i : 9 - i;
    if (roofCol && m >= 3) return [roofCol, 0, 2];
    return [P, 4, D.facet ? 10 + m : m < 2 ? 0 : 1];
  }, { capA: capped ? [P, 4] : null, tris: ct });
  // the height of the top of the glasshouse's sides (where the side windows stop) along the car
  const rail = st.map(q => [q.x, q.y - rDrop * Math.min(1, Math.max(0, q.y - base(q.x)) / 2)]);
  const railAt = x => { if (x <= rail[0][0]) return rail[0][1]; for (let i = 1; i < rail.length; i++) if (x <= rail[i][0]) return lerp(rail[i - 1][1], rail[i][1], (x - rail[i - 1][0]) / (rail[i][0] - rail[i - 1][0])); return rail[rail.length - 1][1]; };
  // ---- the kit: helpers for laying decals and adding parts, used below and by each type's `more` ----
  const pipes = []; // (each tailpipe's open end, CAR_PIPES)
  const K = {
    mb, D, hx, P, W, top, YB, base, archGap: () => D.ax.map(ax => { const r = wrA(ax); let g = 1e9; for (let k = -10; k <= 10; k++) { const d = k / 10 * r * 0.98; g = Math.min(g, YB(ax + d) - (r + Math.sqrt(r * r - d * d))); } return Math.round(g * 100) / 100; }), zb, zr, bt, ct, xF, xR, railAt, roofY, R, s, lamps: {}, ytop: topY, zW: zWA, archY, RA, wrA,
    roofTop: x => roofY(x) + crn,
    both: f => { f(1); f(-1); },
    // a strip decal along a side, between the heights y0(x) and y1(x), from x0 to x1
    // (it has a row for every 0.8 units of height, so it bends with the side's curve)
    side(x0, x1, y0, y1, col, mat, off, sd, tris, step, rows) {
      const bo = [], tp = [], n = Math.max(1, Math.ceil(Math.abs(x1 - x0) / (step || 1)));
      let h = 0;
      for (let k = 0; k <= n; k++) { const x = lerp(x0, x1, k / n); const a = typeof y0 === 'function' ? y0(x) : y0, b = typeof y1 === 'function' ? y1(x) : y1; bo.push([x, a, 0]); tp.push([x, Math.max(a, b), 0]); h = Math.max(h, b - a); }
      carDecal(mb, tris || bt, bo, tp, [0, 0, -sd], rows || clamp(Math.ceil(h / 0.8), 1, 6), col, mat, off);
    },
    // a decal outline [[z, y], ...] on the front (or the back) of the car, the + side's; wrap tilts the rays
    // outward so a lamp wraps round the corner
    front(pts, col, mat, off, wrap, sd, tris) { carFan(mb, tris || bt, pts.map(([z, y]) => [xF, y, sd * z]), [-1, 0, -sd * (wrap || 0)], col, mat, off); },
    rear(pts, col, mat, off, wrap, sd, tris) { carFan(mb, tris || bt, pts.map(([z, y]) => [xR, y, sd * z]), [1, 0, -sd * (wrap || 0)], col, mat, off); },
    // an outline [[x, z], ...] seen from above, laid on the top
    topd(pts, col, mat, off, tris) { carFan(mb, tris || bt, pts.map(([x, z]) => [x, 0, z]), [0, -1, 0], col, mat, off); },
    // an outline [[x, y], ...] on a side
    sided(pts, col, mat, off, sd, tris) { carFan(mb, tris || bt, pts.map(([x, y]) => [x, y, 0]), [0, 0, -sd], col, mat, off); },
    // grows an outline about its middle (for a bezel or a frame round a lamp)
    grow(pts, d) { const c = [0, 1].map(k => pts.reduce((a, p) => a + p[k], 0) / pts.length); return pts.map(p => { const dx = p[0] - c[0], dy = p[1] - c[1], l = Math.hypot(dx, dy) || 1; return [p[0] + dx / l * d, p[1] + dy / l * d]; }); },
    rr: (a, b, w, h, r, n) => carRound((u, v) => [u, v], a, b, w, h, r, n),
    // a lamp: a dark bezel, the lens (lit by mat) and an optional chrome or coloured inner part
    lamp(where, pts, mat, col, wrap, bez) {
      if ((mat === 5 && where === 'front') || (mat === 6 && where === 'rear')) K.lamps[where] = K.lamps[where] || [0, 1].map(k => pts.reduce((a, p) => a + p[k], 0) / pts.length);
      K.both(sd => { K[where](K.grow(pts, bez === undefined ? 0.22 : bez), CK.dlo, 0, 0.05, wrap, sd); K[where](pts, col || [255, 240, 210], mat, 0.1, wrap, sd); }); },
    // door shut lines (thin dark lines down the body side from the sill to the belt), and handles
    doors(xsList, y0, y1) { for (const x of xsList) K.both(sd => K.side(x - 0.07, x + 0.07, y0 || (q => YB(q) + 0.45), y1 || (q => top(q) - 0.3), [40, 40, 44], 0, 0.05, sd)); },
    handles(xsList, y) { for (const x of xsList) K.both(sd => K.sided(carRound((u, v) => [u, v], x, typeof y === 'function' ? y(x) : y, 1.3, 0.38, 0.18, 2), D.chromeHandles ? CK.chr : [52, 52, 56], D.chromeHandles ? 3 : 0, 0.08, sd)); },
    // a side mirror on a short arm from the foot of the A pillar
    mirror(x, y, col, mat) {
      const z0 = zb(x) - 0.3, z1 = W(x) + 1.2;
      K.both(sd => {
        const lo = sd > 0 ? z1 - 2.0 : -z1, hi = sd > 0 ? z1 : -z1 + 2.0;
        carBox(mb, x - 1.25, y, lo, x + 0.25, y + 1.0, hi, 0.32, col || P, mat === undefined ? 4 : mat, true);
        mb.box(x - 0.7, y + 0.2, sd > 0 ? z0 : -z1 + 1.6, x + 0.1, y + 0.5, sd > 0 ? z1 - 1.6 : -z0, CK.blk, 0);
        carQuad(mb, [x - 1.27, y + 0.16, lo + 0.18], [x - 1.27, y + 0.16, hi - 0.18], [x - 1.27, y + 0.84, hi - 0.18], [x - 1.27, y + 0.84, lo + 0.18], [-1, 0, 0], [70, 84, 98], 3);
      });
    },
    // the joins between the bumpers and the fenders, just outside the arches
    bumpers(y0, y1) { const R2 = R + 1.1; K.doors([D.ax[0] + R2, D.ax[1] - R2], q => YB(q) + 0.3, y1 || (q => top(q) - 1.3)); },
    plateF(y, w, h) { K.front(carRound((u, v) => [u, v], 0, y, w || 4.6, h || 1.2, 0.15, 1), CK.plate, 0, 0.12, 0, 1); },
    plateR(y, w, h) { K.rear(carRound((u, v) => [u, v], 0, y, w || 4.6, h || 1.3, 0.15, 1), CK.plate, 0, 0.12, 0, 1); },
    exhaust(z, y, r, n) { for (let k = 0; k < (n || 1); k++) { carTube(mb, [[xR - 0.25, y, z + k * r * 2.4], [xR + 1.8, y, z + k * r * 2.4]], r, [70, 70, 74], 0, 8); pipes.push([xR - 0.25, y, z + k * r * 2.4, r]); } },
    // the windows: the side glass between the pillars (spans of x along the car, each from its front to its
    // rear), the windscreen and the rear window, each on a darker surround (the black edge round real glass)
    glass(o) {
      o = o || {};
      const pw = o.pw || 1, cw = o.cw || 2, lift = o.lift || 0.35, top0 = x => { let m = 1e9; for (let t = -cw; t <= pw; t += 0.15) m = Math.min(m, railAt(x + t)); return m - (o.drop || 0.3); };
      const sp = o.spans, front = sp[0][0], back = sp[sp.length - 1][1];
      K.both(sd => {
        if (!o.noDlo) K.side(back - 0.2, front + 0.2, x => base(x) + lift - 0.18, x => top0(x) + 0.2, CK.dlo, 0, 0.05, sd, ct, 1.2, 2);
        for (const [a, b] of sp) K.side(b, a, x => base(x) + lift, top0, CK.gls, 3, 0.1, sd, ct, 1.2, 2);
        if (o.chrome) K.side(back, front, x => base(x) + 0.03, x => base(x) + lift - 0.17, CK.chr, 3, 0.07, sd, ct, 1.5, 1);
      });
      // the windscreen and the rear window, seen from the front and the back
      const wz = (y, z) => [0, y, z], pz = o.pz || 0.85, yb0 = base(w0) + 0.35, yt0 = yF - 0.45;
      const za = zb(w0) - 0.15 - pz, zt = zr(w1) + 0.3 - pz * 0.9, n = 6;
      const ybz = z => D.follow ? topY(w0 + 0.4, z) + 0.15 : yb0;
      const ws = (d, col, off) => { const bo = [], tp = []; for (let k = 0; k <= n; k++) { const f = -1 + 2 * k / n, z = f * (za + d); bo.push(wz(ybz(z) - d, z)); tp.push(wz(yt0 + d, f * (zt + d))); } carDecal(mb, ct, bo, tp, [-1, 0, 0], 4, col, col === CK.gls ? 3 : 0, off); };
      ws(0.22, CK.dlo, 0.05); ws(0, CK.gls, 0.1);
      if (o.rear !== false) {
        const yb1 = capped ? C.rwY : base(r1) + 0.35, yt1 = yR - 0.45, cz = o.cz || 0.9;
        const zb1 = (capped ? zr(r1) + 0.3 : zb(r1) - 0.15) - cz, zt1 = zr(r0) + 0.3 - cz * 0.9;
        const rw = (d, col, off) => { const bo = [], tp = []; for (let k = 0; k <= n; k++) { const f = -1 + 2 * k / n; bo.push(wz(yb1 - d, f * (zb1 + d))); tp.push(wz(yt1 + d, f * (zt1 + d))); } carDecal(mb, ct, bo, tp, [1, 0, 0], 4, col, col === CK.gls ? 3 : 0, off); };
        rw(0.22, CK.dlo, 0.05); rw(0, CK.gls, 0.1);
      }
    },
    // a black strip low along each side (the sill) and round the arches, for cars with plastic cladding
    sill(y1, x0, x1) { K.both(sd => K.side(x0 === undefined ? xR + 2 : x0, x1 === undefined ? xF - 2 : x1, q => YB(q) + 0.2, y1, CK.blk, 0, 0.04, sd, null, 1.2, 2)); },
    // ---- parts for the exotics ----
    // an outline laid on one face of the car as a grid of rows and columns, so it bends with the surface however
    // big it is and keeps crisp corners (a column at every corner). where: 'front' or 'rear' (pts [z, y], the +
    // side's, mirrored by sd), 'side' ([x, y] on side sd) or 'top' ([x, z] seen from above). The outline must
    // cross each upright line (each u) only once: any convex shape, or one bent along u like a swoosh.
    // o: { wrap (tilts the rays outward round the corner), tilt (down onto a sloping nose or tail, the outline then
    // drawn as seen from in front and above), step (column spacing), tris }
    poly(where, pts, col, mat, off, sd, o) {
      o = o || {}; sd = sd || 1;
      const us = pts.map(p => p[0]), u0 = Math.min(...us), u1 = Math.max(...us), st = o.step || 0.3;
      const span = u => {
        let lo = 1e9, hi = -1e9;
        for (let i = 0; i < pts.length; i++) {
          const a = pts[i], b = pts[(i + 1) % pts.length];
          if ((u - a[0]) * (u - b[0]) > 1e-9) continue;
          if (Math.abs(b[0] - a[0]) < 1e-9) { lo = Math.min(lo, a[1], b[1]); hi = Math.max(hi, a[1], b[1]); continue; }
          const v = a[1] + (b[1] - a[1]) * (u - a[0]) / (b[0] - a[0]); lo = Math.min(lo, v); hi = Math.max(hi, v);
        }
        if (lo > hi) return null;
        // (o.loF, o.hiF: limits that cut the outline off along a curve, a window's at the belt and the rail)
        if (o.loF) lo = Math.max(lo, o.loF(u));
        if (o.hiF) hi = Math.min(hi, o.hiF(u));
        return [lo, Math.max(lo, hi)];
      };
      const cu = us.slice(); for (let u = u0 + st; u < u1 - st * 0.4; u += st) cu.push(u);
      const U = [...new Set(cu.map(u => Math.round(u * 1e4) / 1e4))].sort((a, b) => a - b).map(u => clamp(u, u0 + 1e-4, u1 - 1e-4));
      let h = 0; const S = U.map(u => { const s = span(u) || [0, 0]; h = Math.max(h, s[1] - s[0]); return s; });
      const w = o.wrap || 0, put = {
        front: (u, v) => [xF, v, sd * u], rear: (u, v) => [xR, v, sd * u], side: (u, v) => [u, v, 0], top: (u, v) => [u, 0, v],
      }[where], tl = o.tilt || 0, dir = { front: [-1, -tl, -sd * w], rear: [1, -tl, -sd * w], side: [0, 0, -sd], top: [0, -1, 0] }[where];
      carDecal(mb, o.tris || (where === 'top' && o.cab ? ct : bt), U.map((u, i) => put(u, S[i][0])), U.map((u, i) => put(u, S[i][1])), dir, clamp(Math.ceil(h / (o.rowStep || 0.3)), 1, 24), col, mat, off === undefined ? 0.07 : off);
    },
    // (a tip is a tube 1.8 long into the tail: it must end inside the body, or its far end would show)
    tipCheck(y, z) { const h = carHit(bt, [xR - 5, y, z], [1, 0, 0]); if (!h || h[0][0] > xR + 1.4) console.warn('car ' + type + ': exhaust at y ' + y + ', z ' + z + ' is not inside the tail'); },
    // an exhaust tip shaped as a hexagon w across and h tall (or with sq, a rounded square), its middle at y and z
    hexTip(y, z, w, h, col, sq) {
      K.tipCheck(y, z); pipes.push([xR - 0.3, y, z, Math.min(w, h) * 0.42]);
      const S = sq ? [[0.42, -0.5], [0.5, -0.4], [0.5, 0.4], [0.42, 0.5], [-0.42, 0.5], [-0.5, 0.4], [-0.5, -0.4], [-0.42, -0.5]] : [[0.3, -0.5], [0.5, 0], [0.3, 0.5], [-0.3, 0.5], [-0.5, 0], [-0.3, -0.5]];
      const ring = (dx, s) => S.map(([a, b]) => [xR - 0.3 + dx, y + b * h * s, z + a * w * s]);
      carLoft(mb, [ring(1.8, 1), ring(0, 1), ring(-0.02, 0.84), ring(1.0, 0.8)], j => j === 0 ? [col || [150, 150, 156], 3, 0] : j === 1 ? [col || [150, 150, 156], 3, 1] : [CK.dlo, 0, 2], { closed: true, flip: true, capB: [CK.dlo, 0] });
    },
    // a band of width w (a number, or a function of how far along it is, 0 to 1) along a line of points [[x, y], ...]
    // on side sd (the Chiron's C), laid as one decal so it bends round the body
    ribbon(pts, w, col, mat, off, sd) {
      const n = pts.length, bo = [], tp = [];
      for (let i = 0; i < n; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1;
        const h = (typeof w === 'function' ? w(i / (n - 1)) : w) / 2, nx = -ty / l * h, ny = tx / l * h;
        bo.push([pts[i][0] - nx, pts[i][1] - ny, 0]); tp.push([pts[i][0] + nx, pts[i][1] + ny, 0]);
      }
      carDecal(mb, bt, bo, tp, [0, 0, -sd], 2, col, mat, off === undefined ? 0.08 : off);
    },
    // the height of the car's top (the body or the glasshouse, whichever is higher) at x and z, for standing parts on it
    yAt(x, z) { let y = -1e9; for (const T of [bt, ct]) { const h = carHit(T, [x, 60, z || 0], [0, -1, 0]); if (h) y = Math.max(y, h[0][1]); } return y > -1e8 ? y : top(x); },
    // a part lofted along the car: stations [[x, bottom, top, half width, half width at the top], ...] in order
    // along +x, centred z across; its corners chamfered by r (a share of its smaller size); o.smooth shades it round
    pod(st, z, col, mat, r, o) {
      o = o || {}; r = r === undefined ? 0.3 : r;
      const ring = ([x, y0, y1, hw, ht]) => {
        ht = ht === undefined ? hw : ht; const c = Math.min(hw, ht, (y1 - y0) / 2) * r;
        return [[x, y0, z + hw - c], [x, y0 + c, z + hw], [x, y1 - c, z + ht], [x, y1, z + ht - c], [x, y1, z - ht + c], [x, y1 - c, z - ht], [x, y0 + c, z - hw], [x, y0, z - hw + c]];
      };
      carLoft(mb, st.map(ring), (j, i) => [col, mat === undefined ? 4 : mat, o.smooth ? 0 : i], { closed: true, capA: [col, mat === undefined ? 4 : mat], capB: [col, mat === undefined ? 4 : mat], tris: o.tris });
    },
    // a slim side mirror: a housing l long, h tall and w across, its outer edge at zo, its glass facing back, on a
    // stalk from the point stalk [x, y, z] (the + side's)
    mirrorX(o) {
      const { x, y, l, h, w } = o, col = o.col || P, mat = o.mat === undefined ? 4 : o.mat;
      K.both(sd => {
        const zc = sd * (o.zo - w / 2);
        K.pod([[x - l, y + h * 0.08, y + h * 0.96, w * 0.5], [x - l * 0.55, y, y + h, w * 0.5], [x, y + h * 0.3, y + h * 0.72, w * 0.32]], zc, col, mat, 0.5, { smooth: true });
        carQuad(mb, [x - l - 0.02, y + h * 0.18, zc - w * 0.42], [x - l - 0.02, y + h * 0.18, zc + w * 0.42], [x - l - 0.02, y + h * 0.88, zc + w * 0.42], [x - l - 0.02, y + h * 0.88, zc - w * 0.42], [-1, 0, 0], [70, 84, 98], 3);
        const [sx, sy, sz] = o.stalk; carTube(mb, [[sx, sy, sd * sz], [x - l * 0.45, y + h * 0.4, zc - sd * w * 0.25]], o.sr || 0.2, o.stalkCol || col, o.stalkCol ? 0 : mat, 6);
      });
    },
    // a side window: an outline [[x, y], ...] whose front and back edges are the pillars' slants, laid on the
    // glasshouse's sides on a dark surround, cut off just under the glasshouse's rail (o.gap) and just over the belt
    // (o.lift), so its top and bottom follow the roof's and the body's own lines; o.col, o.mat and o.off for a band
    // under the glass (blacked-out pillars), o.frame 0 for no surround
    win(pts, o) {
      o = o || {};
      const gap = o.gap === undefined ? 0.15 : o.gap, lift = o.lift === undefined ? 0.22 : o.lift, fr = o.frame === undefined ? 0.16 : o.frame;
      const hiF = x => railAt(x) - gap, loF = x => base(x) + lift;
      K.both(sd => {
        // (a coarser grid than a lamp's: the glasshouse's sides are nearly flat)
        if (fr > 0) K.poly('side', K.grow(pts, fr), o.frameCol || CK.dlo, 0, 0.05, sd, { tris: ct, hiF: x => hiF(x) + fr * 0.8, loF: x => loF(x) - fr * 0.8, step: 0.6, rowStep: 0.55 });
        K.poly('side', pts, o.col || CK.gls, o.mat === undefined ? 3 : o.mat, o.off || 0.1, sd, { tris: ct, hiF, loF, step: 0.6, rowStep: 0.55 });
      });
    },
    // a lamp laid with poly: a dark bezel bez wider all round, then the lens (lit by mat), on both sides
    lampP(where, pts, mat, col, o) {
      o = o || {};
      if ((mat === 5 && where === 'front') || (mat === 6 && where === 'rear')) K.lamps[where] = K.lamps[where] || (where === 'top' ? null : [0, 1].map(k => pts.reduce((a, p) => a + p[k], 0) / pts.length));
      K.both(sd => { if (o.bez !== 0) K.poly(where, K.grow(pts, o.bez || 0.2), o.bezCol || CK.dlo, 0, 0.05, sd, o); K.poly(where, pts, col || [255, 240, 210], mat, 0.1, sd, o); });
    },
    // a wing: an airfoil c long (its leading edge at x, its underside at y), t thick, across z from -span to span,
    // tilted nose-down by aoa; end plates (plate: [height below, height above, length]); stands up from the body's
    // surface at each z in o.posts (swan: they hang it from its top, as on the GT3 RS); col and mat its paint
    wing(o) {
      const { x, y, c, span } = o, t = o.t || c * 0.12, aoa = o.aoa === undefined ? 0.1 : o.aoa, col = o.col || P, mat = o.mat === undefined ? 4 : o.mat;
      const ca = Math.cos(aoa), sa = Math.sin(aoa);
      // (the section, u back along the chord from the leading edge, v up through its thickness: a flat-bottomed
      // airfoil, round at the front and thin at the back, its trailing edge raised by aoa)
      const sec = [[0, 0.5], [0.04, 0.95], [0.18, 1.0], [0.5, 0.78], [0.86, 0.32], [1, 0.08], [1, 0], [0.86, 0], [0.5, 0], [0.18, 0], [0.04, 0.08]];
      const pt = (u, v, z) => [x - u * c * ca, y + v * t + u * c * sa, z], N = sec.length, mid = z => pt(0.5, 0.45, z);
      const rings = [-span, span].map(z => sec.map(([u, v]) => pt(u, v, z)));
      for (let i = 0; i < N; i++) {
        const a = rings[0][i], b2 = rings[0][(i + 1) % N], c2 = rings[1][(i + 1) % N], d = rings[1][i], m = mid(0);
        carQuad(mb, a, b2, c2, d, [(a[0] + b2[0]) / 2 - m[0], (a[1] + b2[1]) / 2 - m[1], 0], col, mat, [0, 0, 0, 0], 0);
      }
      rings.forEach((r, k) => carDisc(mb, mid(k ? span : -span), r, [0, 0, k ? 1 : -1], col, mat, [0, 0, 0, 0], 0));
      if (o.plate) { const [lo, hi, len] = o.plate; for (const sd of [-1, 1]) carBox(mb, x - c * ca - 0.25, y - lo, sd * span - 0.12, x - c * ca + len, y + t + hi, sd * span + 0.12, 0.08, o.plateCol || CK.blk, o.plateMat || 0); }
      for (const z of o.posts || []) {
        const px = x - c * (o.postAt || 0.45), yb = topY(px, z) - 0.3, yw = o.swan ? y + t + c * sa + 0.8 : y + 0.2, pw = o.postW || 0.35, pl = (o.postL || 1.4) / 2;
        carBox(mb, px - pl, yb, z - pw, px + pl, yw, z + pw, 0.1, o.postCol || CK.blk, o.postMat || 0);
      }
    },
    // a diffuser under the tail: a dark floor from x0 back past the tail by out, w each side but never wider than
    // the body above it (its rounded corners), with fins standing in it, and a dark band across the tail's foot
    diffuser(o) {
      const x0 = o.x0, out = o.out === undefined ? 0.4 : o.out, y0 = o.y0 || 0.9, y1 = Math.min(o.y1 || 2.4, YB(xR + 0.5) - 0.05), col = o.col || CK.blk;
      const hw = x => Math.min(o.w, W(clamp(x, xR + 0.02, xF)) - 0.25), xs = [xR - out];
      for (let x = xR + 0.25; x < x0; x += 0.6) xs.push(x);
      xs.push(x0);
      K.pod(xs.map(x => [x, y0, y0 + 0.3, hw(x)]), 0, col, 0, 0.2);
      const wb = hw(xR + 0.5);
      for (const z of o.fins || []) if (Math.abs(z) < wb - 0.35) mb.box(xR - out, y0 + 0.3, z - 0.12, x0 - 1, y1, z + 0.12, col, 0);
      K.rear(carRound((u, v) => [u, v], 0, (y0 + 0.3 + y1) / 2 + 0.15, wb * 2, Math.max(0.5, y1 - y0 - 0.2), 0.2, 1), CK.dlo, 0, 0.06, 0, 1);
    },
    // a splitter under the nose: a thin dark blade from x0 forward past the bumper by out, as wide as the body above
    // it (never wider than w) and following the nose's rounded corners
    splitter(o) {
      const out = o.out === undefined ? 0.6 : o.out, y = o.y || 1.0, t = o.t || 0.28, xs = [];
      for (let x = o.x0; x < xF - 0.3; x += 0.6) xs.push(x);
      xs.push(xF - 0.3, xF, xF + out * 0.6, xF + out);
      const hw = x => x <= xF ? Math.min(o.w, W(Math.min(x, xF - 0.02)) + out * 0.4) : Math.min(o.w, W(xF - 0.02) + out * 0.4) * (1 - 0.25 * (x - xF) / Math.max(0.01, out));
      K.pod(xs.map(x => [x, y, y + t, hw(x)]), 0, o.col || CK.blk, o.mat || 0, 0.25);
    },
    // a side skirt: a dark strip low along each side, standing out a little
    skirt(o) { K.both(sd => K.side(o.x0, o.x1, q => YB(q) + 0.05, q => YB(q) + (o.h || 0.8), o.col || CK.blk, o.mat || 0, o.out || 0.12, sd, null, 1.2, 2)); },
    // louvres across the top between x0 and x1 (n slots, z from -z1 to z1, or z0 to z1 each side)
    louvres(x0, x1, z0, z1, n, col, tris) {
      for (let k = 0; k < n; k++) {
        const xa = lerp(x0, x1, (k + 0.18) / n), xb = lerp(x0, x1, (k + 0.62) / n);
        if (z0 <= 0) K.topd([[xa, -z1], [xb, -z1], [xb, z1], [xa, z1]], col || CK.dlo, 0, 0.06, tris);
        else for (const sd of [-1, 1]) K.topd([[xa, sd * z0], [xb, sd * z0], [xb, sd * z1], [xa, sd * z1]], col || CK.dlo, 0, 0.06, tris);
      }
    },
    // a pipe's open end for the boost flame and backfires alone, drawing nothing: at x, y, z with bore r, pointing
    // along d ([x, y, z] in the car's own frame, any length; the plume follows it, so a pipe may point up or out)
    pipe(x, y, z, r, d) { const l = Math.hypot(d[0], d[1], d[2]) || 1; pipes.push([x, y, z, r, d[0] / l, d[1] / l, d[2] / l]); },
    // an exhaust tip through the tail at height y, z across, radius r (oval: wider than tall by k). dx: its mouth
    // that far forward of where it would be, in a housing of the car's own (the Chiron's stacked pairs; then it is
    // not checked against the body, which may not reach back there)
    tip(y, z, r, k, col, dx) {
      const x0 = xR - 0.3 + (dx || 0);
      if (dx === undefined) K.tipCheck(y, z);
      pipes.push([x0, y, z, r * 0.82]);
      const pts = []; for (let i = 0; i < 12; i++) { const an = i / 12 * TAU; pts.push([x0, y + Math.sin(an) * r, z + Math.cos(an) * r * (k || 1)]); }
      const ring = (dx, s) => pts.map(p => [p[0] + dx, y + (p[1] - y) * s, z + (p[2] - z) * s]);
      carLoft(mb, [ring(1.8, 1), ring(0, 1), ring(-0.02, 0.82), ring(1.0, 0.8)], j => j === 0 ? [col || [150, 150, 156], 3, 0] : j === 1 ? [col || [150, 150, 156], 3, 1] : [CK.dlo, 0, 2], { closed: true, flip: true, capB: [CK.dlo, 0] });
    },
  };
  // the wheels: front ones steer
  const rim = D.rim;
  for (const ax of D.ax) for (const sd of [1, -1]) {
    const front = ax === D.ax[0], zW = zWA(ax), rimA = front || !D.rimR ? rim : D.rimR;
    carWheel(mb, ax, sd * zW, wrA(ax), twA(ax), sd, front, rimA);
    if (!front && D.dual) carWheel(mb, ax, sd * (zW - tw - 0.15), wr, tw, sd, false, { ...rim, style: 'steel' });
  }
  if (D.more) D.more(K);
  // (a car whose model has no tailpipe gets one, low on the left under the back, so its flames have a pipe to leave)
  if (!pipes.length) { const x = xR + 1.5; K.exhaust(-Math.max(2, W(x + 2) * 0.55), Math.max(1.4, YB(x) - 0.2), 0.45); }
  CAR_PIPES[type] = pipes;
  if (raw) mb.archGap = K.archGap();
  const lf = K.lamps.front || [W(xF - 2) - 3, top(xF - 2) - 1.2], lr = K.lamps.rear || [W(xR + 2) - 2.5, top(xR + 2) - 1.2];
  CAR_LAMP[type] = D.lamps || [xF - 0.3, lf[1], lf[0], (D.xT === undefined ? xR : D.xT) + 0.3, lr[1], lr[0]];
  if (raw) return mb;
  const m = mb.upload(); m.verts = mb.n;
  return m;
}
// (people: buildPedMesh is in 08y_people.js)
// the Cessna 172: high wing on struts, a cabin with windows, a tapering tail, fixed gear and a two-blade
// propeller (part 4, spun by uRotor). Nose along +x, wheels on the ground at y 0. The stripes take the
// plane's paint (material 4).
// (the cheat tank, an M1A2 Abrams: buildTankMesh is in 08v_tank.js)
// a ring for planes to fly through: a torus standing up, facing along local x (RING_R across the middle)
function buildRingMesh() {
  const mb = new MeshB(1000), N = 28, M = 6, r = 5.5, C = [255, 184, 72], pt = (i, j) => {
    const f = i / N * TAU, s = j / M * TAU, uy = Math.cos(f), uz = Math.sin(f), R = RING_R + r * Math.cos(s);
    return [r * Math.sin(s), uy * R, uz * R];
  };
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) mb.quad(pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1), C, 0);
  return mb.upload();
}
function buildCessnaMesh() {
  const mb = new MeshB(1600), W = [240, 240, 236], G = [205, 208, 212], D = [44, 46, 50], RED = [220, 60, 50], WIN = [60, 80, 100];
  const strut = (a, b, r) => mb.hull([[a[0] - r, a[1], a[2] - r], [a[0] + r, a[1], a[2] - r], [a[0] + r, a[1], a[2] + r], [a[0] - r, a[1], a[2] + r]], [[b[0] - r, b[1], b[2] - r], [b[0] + r, b[1], b[2] - r], [b[0] + r, b[1], b[2] + r], [b[0] - r, b[1], b[2] + r]], [G, G, G, G, G], [0, 0, 0, 0, 0]);
  // fuselage: engine cowl, cabin and the tail boom narrowing back to the fin
  mb.box(16, 8, -4.5, 26, 18, 4.5, W, 0);
  mb.box(-2, 6, -5.6, 16, 22, 5.6, W, 0);
  mb.hull([[-2, 7, 5.4], [-42, 14, 1.4], [-42, 14, -1.4], [-2, 7, -5.4]], [[-2, 21, 5.4], [-42, 19, 1.4], [-42, 19, -1.4], [-2, 21, -5.4]], [W, W, W, W, W], [0, 0, 0, 0, 0]);
  mb.quad([-2, 7, -5.4], [-42, 14, -1.4], [-42, 14, 1.4], [-2, 7, 5.4], G, 0);
  // windows, windscreen and a paint stripe down each side
  for (const z of [-1, 1]) { mb.box(1, 13, z * 5.6 - 0.4, 14, 20, z * 5.6 + 0.4, WIN, 3); mb.box(-2, 10.5, z * 5.6 - 0.4, 24, 12.5, z * 5.6 + 0.4, RED, 4); }
  mb.hull([[14, 18, -4.6], [17, 17, -4.4], [17, 17, 4.4], [14, 18, 4.6]], [[13.5, 22, -4.8], [14, 21.5, -4.6], [14, 21.5, 4.6], [13.5, 22, 4.8]], [WIN, WIN, WIN, WIN, WIN], [3, 3, 3, 3, 3]);
  // the high wing across the top of the cabin, with painted tips, and its struts
  mb.box(1, 22, -56, 13, 23.6, 56, W, 0);
  for (const z of [-1, 1]) { mb.box(1, 22.2, z > 0 ? 48 : -56, 13, 23.8, z > 0 ? 56 : -48, RED, 4); strut([7, 8, z * 5.5], [7, 22, z * 30], 0.7); }
  // tail: fin with a painted top and the tailplane
  mb.hull([[-42, 18, 0.7], [-30, 18, 0.7], [-30, 18, -0.7], [-42, 18, -0.7]], [[-44, 36, 0.7], [-38, 36, 0.7], [-38, 36, -0.7], [-44, 36, -0.7]], [W, W, W, W, W], [0, 0, 0, 0, 0]);
  mb.box(-44, 31, -0.8, -38, 36, 0.8, RED, 4);
  mb.box(-44, 16, -17, -34, 17.2, 17, W, 0);
  // fixed landing gear: two main wheels on spring legs and the nose wheel
  for (const z of [-1, 1]) { strut([4, 7, z * 4], [4, 5, z * 12], 0.6); mb.cyl(4, 5, z * 12 - 1.5, 5, 3, 'z', 8, D, 0, true); }
  strut([20, 8, 0], [20, 5, 0], 0.6); mb.cyl(20, 4.5, -1.2, 4.5, 2.4, 'z', 8, D, 0, true);
  // spinner and the propeller blades, which turn about the nose
  mb.ball(27, 13, 0, 3, 3, 3, [200, 200, 204], 0);
  mb.box(27.4, 13 - 16, -1.4, 28.4, 13 + 16, 1.4, [30, 30, 32], 0, '', 4, [27.9, 13, 0]);
  return mb.upload();
}
// an airliner at Lambert: a narrow-body twinjet in the proportions of the real ones (fuselage 280 long and 32
// wide, wings 280 across swept back 25 degrees with winglets, two turbofans under them, a swept tail), white
// with a grey belly, its airline's colour (the paint, mat 4) on the tail, engines and winglets and a darker
// cheatline (the stripe colour, mat 12). The nose points along +x. The fans spin (part kind 4, each about its
// own engine's axis). gear: with the wheels down (on the ground) or without them (folded away in flight).
function buildJetMesh(gear) {
  const mb = new MeshB(24000), WH = [238, 240, 242], GRY = [196, 200, 206], MET = [176, 180, 186], DK = [40, 42, 46], WIN = [34, 44, 56];
  // the fuselage's outline from the tail to the nose: [x, height of its middle, half height, half width]
  const FS = [[-140, 44, 1.2, 1.2], [-134, 43, 4, 3.6], [-122, 41, 8, 7.4], [-106, 38.5, 12, 11.4], [-86, 36, 15.4, 15], [-66, 34.5, 16.6, 16],
    [96, 34, 16.6, 16], [108, 33.6, 15.8, 15.2], [118, 33, 14, 13.4], [126, 32.4, 11.6, 11], [132, 31.8, 8.6, 8.2], [136, 31.3, 5.6, 5.4], [139, 31, 2.6, 2.6], [140.5, 31, 0.6, 0.6]];
  const fus = x => { let i = 0; while (i < FS.length - 2 && FS[i + 1][0] < x) i++; const a = FS[i], b = FS[i + 1], t = clamp((x - a[0]) / (b[0] - a[0]), 0, 1); return [lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t)]; };
  // a smooth surface round the fuselage (or anything lofted like it) between x0 and x1 and angles th0 to th1
  // (0 is the side, pi/2 the top), off units proud of it; outward normals, so it is lit smoothly
  const skin = (shape, cz, x0, x1, nx, th0, th1, nt, off, colAt, mat) => {
    const k0 = mb.n;
    for (let j = 0; j <= nx; j++) {
      const x = lerp(x0, x1, j / nx), [yc, ry, rz] = shape(x), [, ry2, rz2] = shape(x + 1), slope = ((ry2 - ry) + (rz2 - rz)) / 2;
      for (let i = 0; i <= nt; i++) {
        const th = lerp(th0, th1, i / nt), c = Math.cos(th), sn = Math.sin(th), Y = ry + off, Z = rz + off;
        let nX = -slope, nY = sn / Math.max(Y, 0.5), nZ = c / Math.max(Z, 0.5); const l = Math.hypot(nX * 0.06, nY, nZ) || 1; nX = nX * 0.06 / l; nY /= l; nZ /= l;
        mb.v(x, yc + Y * sn, cz + Z * c, nX, nY, nZ, colAt(th, x), mat || 0);
      }
    }
    for (let j = 0; j < nx; j++) for (let i = 0; i < nt; i++) { const a = k0 + j * (nt + 1) + i, d = a + nt + 1; mb.i3(a, d + 1, a + 1); mb.i3(a, d, d + 1); }
  };
  const fusCol = th => Math.sin(th) < -0.42 ? GRY : WH;
  for (let k = 0; k + 1 < FS.length; k++) skin(fus, 0, FS[k][0], FS[k + 1][0], Math.max(1, Math.round((FS[k + 1][0] - FS[k][0]) / 14)), -Math.PI, Math.PI, 28, 0, fusCol, 0);
  // the cheatline down each side, the cabin windows above it, the doors, and the cockpit glass
  for (const sd of [1, -1]) {
    const th = a => sd > 0 ? a : Math.PI - a;
    skin(fus, 0, -112, 124, 24, Math.min(th(-0.2), th(-0.1)), Math.max(th(-0.2), th(-0.1)), 1, 0.25, () => [0, 0, 0], 12);
    for (let x = -94; x <= 102; x += 6.2) { if (Math.abs(x + 8) < 7 || Math.abs(x - 101) < 6) continue; skin(fus, 0, x, x + 2.6, 1, Math.min(th(0.2), th(0.38)), Math.max(th(0.2), th(0.38)), 1, 0.3, () => WIN, 3); }
    for (const dx of [104, -118]) skin(fus, 0, dx, dx + 5.4, 1, Math.min(th(-0.25), th(0.62)), Math.max(th(-0.25), th(0.62)), 2, 0.12, () => [214, 218, 222], 0);
    skin(fus, 0, 121, 127.5, 2, Math.min(th(0.42), th(0.9)), Math.max(th(0.42), th(0.9)), 2, 0.3, () => WIN, 3);
  }
  skin(fus, 0, 123.5, 129, 2, 0.98, Math.PI - 0.98, 3, 0.3, () => WIN, 3);
  // a lifting surface (wing, tailplane, fin): from root to tip, each given by its leading edge point, its chord
  // (back along -x) and thickness; n is the side its upper face looks toward. The section is a simple airfoil:
  // thick and round at the front, thin at the back
  const SEC = [[0, 0.42, 0.42], [0.07, 0.82, 0.6], [0.3, 1, 0.62], [0.62, 0.72, 0.36], [1, 0.1, 0.06]];
  const surface = (r, t, n, col, colTip, mat) => {
    mat = mat || 0;
    // r and t: [le x, le y, le z, chord, thickness]
    const P = (q, k, up) => { const [f, a, b] = SEC[k], h = (up ? a : -b) * q[4]; return [q[0] - f * q[3] + n[0] * h, q[1] + n[1] * h, q[2] + n[2] * h]; };
    const tw = [n[0], n[1], n[2]], bw = [-n[0], -n[1], -n[2]];
    for (let k = 0; k + 1 < SEC.length; k++) {
      quadFacing(mb, P(r, k, 1), P(r, k + 1, 1), P(t, k + 1, 1), P(t, k, 1), tw, col, mat);
      quadFacing(mb, P(r, k, 0), P(r, k + 1, 0), P(t, k + 1, 0), P(t, k, 0), bw, shadeRGB(col, 0.86), mat);
    }
    quadFacing(mb, P(r, 0, 1), P(t, 0, 1), P(t, 0, 0), P(r, 0, 0), [1, 0, 0], col, mat);
    quadFacing(mb, P(r, 4, 1), P(t, 4, 1), P(t, 4, 0), P(r, 4, 0), [-1, 0, 0], shadeRGB(col, 0.8), mat);
    // the tip, closed
    const out = [t[0] - r[0], t[1] - r[1], t[2] - r[2]];
    for (let k = 0; k + 1 < SEC.length; k++) quadFacing(mb, P(t, k, 1), P(t, k + 1, 1), P(t, k + 1, 0), P(t, k, 0), out, colTip || col, mat);
  };
  // the wings: low on the fuselage, 25 degrees of sweep, 6 of dihedral, with a fairing over the root, a
  // blended winglet at each tip and the flap-track fairings under the trailing edge
  const sw = Math.tan(25 * Math.PI / 180), dh = Math.tan(6 * Math.PI / 180), wy = 22;
  mb.box(-34, 17, -14, 30, 24, 14, GRY, 0);
  for (const sd of [1, -1]) {
    const R0 = [34, wy, sd * 10, 64, 4.2], K1 = [34 - 48 * sw, wy + 48 * dh, sd * 58, 40, 3.2], T1 = [34 - 140 * sw, wy + 140 * dh, sd * 140, 15, 1.4];
    surface(R0, K1, [0, 1, 0], [214, 218, 222]); surface(K1, T1, [0, 1, 0], [214, 218, 222]);
    const W1 = [T1[0] - 1, T1[1] + 1, sd * 141, 13, 1.1], W2 = [T1[0] - 13, T1[1] + 22, sd * 145, 7, 0.8];
    surface(W1, W2, [0, 0, sd], [0, 0, 0], [0, 0, 0], 4); // (the winglet in the airline's colour)
    // the flap-track fairings under the trailing edge
    for (let x = 0; x < 3; x++) { const zz = sd * (78 + x * 22), le = 34 - Math.abs(zz) * sw, yy = wy + Math.abs(zz) * dh - 2.4, ch = lerp(40, 15, (Math.abs(zz) - 58) / 82); mb.box(le - ch - 8, yy - 4, zz - 1.6, le - ch * 0.55, yy, zz + 1.6, GRY, 0); }
  }
  // the engines: a nacelle under each wing on a pylon, the fan behind the intake (it spins), a spinner in front
  // of it and the exhaust cone out the back
  const NS = [[-31, 0, 0.6, 0.6], [-26, 0, 3.4, 3.4], [-18, 0, 7.6, 7.6], [-8, 0, 10, 10], [6, 0, 11.6, 11.6], [20, 0, 12, 12], [27, 0, 11.4, 11.4], [28.5, 0, 10.2, 10.2]];
  for (const sd of [1, -1]) {
    const cz = sd * 52, cy = wy + 52 * dh - 12.5;
    const ns = x => { let i = 0; while (i < NS.length - 2 && NS[i + 1][0] < x) i++; const a = NS[i], b = NS[i + 1], t = clamp((x - a[0]) / (b[0] - a[0]), 0, 1); return [cy, lerp(a[2], b[2], t), lerp(a[3], b[3], t)]; };
    for (let k = 2; k + 1 < NS.length; k++) skin(ns, cz, NS[k][0], NS[k + 1][0], 2, -Math.PI, Math.PI, 18, 0, () => (k >= 3 && k <= 4 ? [0, 0, 0] : MET), k >= 3 && k <= 4 ? 4 : 0);
    skin(ns, cz, -31, -18, 2, -Math.PI, Math.PI, 14, 0, () => [70, 72, 76], 0); // (the exhaust and its cone)
    // the intake: a dark lining inside the lip down to the fan; the fan face, its blades and the spinner turn
    // about the engine's axis (part kind 4, the pivot in the aux data). triR writes a triangle facing `want`
    const fx = 26, piv = [fx, cy, cz, 0];
    const triR = (a, e, c, col, want) => {
      const ux = e[0] - a[0], uy = e[1] - a[1], uz = e[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      const flip = nx * want[0] + ny * want[1] + nz * want[2] < 0, P3 = flip ? [a, c, e] : [a, e, c], k0 = mb.n;
      for (const q of P3) mb.v(q[0], q[1], q[2], flip ? -nx : nx, flip ? -ny : ny, flip ? -nz : nz, col, 0, 0, 0, piv[0], piv[1], piv[2], 0, 4);
      mb.i3(k0, k0 + 1, k0 + 2);
    };
    const ring = (x, r, a) => [x, cy + Math.sin(a) * r, cz + Math.cos(a) * r];
    for (let k = 0; k < 18; k++) { const a0 = k / 18 * TAU, a1 = (k + 1) / 18 * TAU, am = (a0 + a1) / 2; quadFacing(mb, ring(28.4, 10.1, a0), ring(28.4, 10.1, a1), ring(fx, 9.4, a1), ring(fx, 9.4, a0), [0.5, -Math.sin(am), -Math.cos(am)], [30, 32, 36], 0); }
    for (let k = 0; k < 18; k++) { const a0 = k / 18 * TAU, a1 = (k + 1) / 18 * TAU; triR([fx, cy, cz], ring(fx, 9.4, a0), ring(fx, 9.4, a1), [46, 48, 52], [1, 0, 0]); }
    for (let k = 0; k < 14; k++) { const a = k / 14 * TAU, a2 = a + 0.14; triR(ring(fx + 0.4, 2.4, a), ring(fx + 0.4, 9.2, a), ring(fx + 0.4, 9.2, a2), [110, 114, 120], [1, 0, 0]); triR(ring(fx + 0.4, 2.4, a), ring(fx + 0.4, 9.2, a2), ring(fx + 0.4, 2.4, a2), [110, 114, 120], [1, 0, 0]); }
    for (let k = 0; k < 10; k++) { const a0 = k / 10 * TAU, a1 = (k + 1) / 10 * TAU, am = (a0 + a1) / 2; triR(ring(fx + 0.6, 2.8, a0), ring(fx + 0.6, 2.8, a1), [fx + 5, cy, cz], [214, 216, 220], [0.6, Math.sin(am), Math.cos(am)]); }
    // the pylon up to the wing
    mb.hull([[-14, cy + 9, cz - 2], [12, cy + 9, cz - 2], [12, cy + 9, cz + 2], [-14, cy + 9, cz + 2]], [[-22, cy + 18.5, cz - 2], [6, cy + 18.5, cz - 2], [6, cy + 18.5, cz + 2], [-22, cy + 18.5, cz + 2]], [GRY, GRY, GRY, GRY, GRY], [0, 0, 0, 0, 0]);
  }
  // the tail: the tailplane low on the cone, and the fin in the airline's colour with a dorsal fillet
  for (const sd of [1, -1]) surface([-104, 41, sd * 6, 30, 2.2], [-104 - 50 * Math.tan(32 * Math.PI / 180), 41 + 50 * Math.tan(7 * Math.PI / 180), sd * 56, 11, 0.9], [0, 1, 0], [214, 218, 222]);
  surface([-86, 49, 0, 44, 2.8], [-86 - 64 * Math.tan(36 * Math.PI / 180), 112, 0, 18, 1.4], [0, 0, 1], [0, 0, 0], [0, 0, 0], 4);
  mb.hull([[-62, 48, -1.6], [-90, 48, -1.6], [-90, 48, 1.6], [-62, 48, 1.6]], [[-86, 58, -1.2], [-92, 58, -1.2], [-92, 58, 1.2], [-86, 58, 1.2]], [WH, WH, WH, WH, WH], [0, 0, 0, 0, 0]);
  // the landing gear: a twin-wheel nose leg and two main legs under the wing roots, each with two wheels
  if (gear) {
    const leg = (x, z, y0, y1, r) => mb.box(x - r, y0, z - r, x + r, y1, z + r, [150, 154, 160], 0);
    leg(106, 0, 6, 20, 1.4); for (const sd of [1, -1]) mb.cyl(106, 5, sd * 2.2 - (sd < 0 ? 2.8 : 0), 5, 2.8, 'z', 12, DK, 0, [120, 124, 130]);
    for (const sd of [1, -1]) {
      leg(-6, sd * 18, 7, 22, 1.8); mb.box(-12, 6, sd * 18 - 1, 0, 8, sd * 18 + 1, [150, 154, 160], 0);
      for (const dz of [-3.6, 3.6]) mb.cyl(-6, 7, sd * 18 + dz - 1.6, 7, 3.2, 'z', 14, DK, 0, [120, 124, 130]);
    }
  }
  return mb.upload();
}
function buildHeliMesh() {
  const mb = new MeshB(1200), S = 1.25, body = rgb3('#26365c'), dark = rgb3('#1e2a46'), tail = rgb3('#16203a'), blade = [26, 26, 30];
  const bx = (a, b, c, d, e, f, col, mat, skip, rk, piv) => mb.box(a * S, b * S, c * S, d * S, e * S, f * S, col, mat, skip, rk, piv && piv.map(v => v * S));
  mb.ball(0, 0, 0, 16 * S, 9.5 * S, 9.5 * S, body, 0);
  mb.ball(8 * S, 1.6 * S, 0, 8.5 * S, 6.5 * S, 7.2 * S, rgb3('#a7c8e2'), 3);
  bx(-38, -1.5, -1.8, -10, 2.5, 1.8, dark, 0);
  bx(-39.5, 1.5, -0.7, -33, 13, 0.7, tail, 0);
  bx(-6, -8.2, -9.7, 4, -6.2, 9.7, [242, 242, 236], 0);
  for (const z of [-1, 1]) {
    bx(-12, -13.5, z * 10.5 - 0.8, 15, -12.3, z * 10.5 + 0.8, [20, 20, 22], 0);
    bx(-5.5, -12.5, z * 9 - 0.5, -4.3, -6, z * 9 + 0.5, [20, 20, 22], 0);
    bx(6.5, -12.5, z * 9 - 0.5, 7.7, -6, z * 9 + 0.5, [20, 20, 22], 0);
  }
  mb.cyl(0, 8.5 * S, 0, 1.6 * S, 3 * S, 'y', 6, [30, 30, 34], 0, true);
  bx(-44, 11.2, -1.7, 44, 11.8, 1.7, blade, 0, '', 2, [0, 11.5, 0]);
  bx(-1.7, 11.2, -44, 1.7, 11.8, 44, blade, 0, '', 2, [0, 11.5, 0]);
  bx(-37.8, 0.5, 1.0, -36.2, 13.5, 1.6, blade, 0, '', 3, [-37, 7, 1.3]);
  bx(-43.5, 6.2, 1.0, -30.5, 7.8, 1.6, blade, 0, '', 3, [-37, 7, 1.3]);
  return mb.upload();
}
function buildMiscMeshes() {
  const bm = new MeshB(64);
  for (let k = 0; k < 20; k++) {
    const a0 = k / 20 * TAU, a1 = (k + 1) / 20 * TAU;
    bm.quad([Math.cos(a1), 0, Math.sin(a1)], [Math.cos(a0), 0, Math.sin(a0)], [Math.cos(a0), 1, Math.sin(a0)], [Math.cos(a1), 1, Math.sin(a1)], [255, 255, 255], 0);
  }
  MESH.beam = bm.upload();
  MESH.sky = { vao: gl.createVertexArray(), vbo: gl.createBuffer() };
  gl.bindVertexArray(MESH.sky.vao); gl.bindBuffer(gl.ARRAY_BUFFER, MESH.sky.vbo);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);
}

// ---------- the static city, in chunks of 1024 x 1024 that are drawn only when in view ----------
const CH = 1024, NCH = Math.ceil(WORLD / CH), C0 = 256, N0 = Math.ceil(WORLD / C0);
const W3 = { chunks: [], terr: null, r0: null, r1: null, y0: null, y1: null, sea: null, sigHeads: [], built: false };
// leaf colours: four greens, then autumn orange, red and gold, then the dark green of pines
const TREE_COLS = [['#2d6532', '#3d8442', '#5fa95c'], ['#2a5a38', '#3a784a', '#5c9f6a'], ['#46682a', '#5c8836', '#80ae4e'], ['#285846', '#346e55', '#4f9474'],
  ['#8a4a1c', '#b8642a', '#d88a3c'], ['#7a2a1e', '#a23c28', '#c45a3a'], ['#8a6a1a', '#b89030', '#d8b448'], ['#1e4630', '#2a5a3c', '#3c7450']].map(s => s.map(rgb3));
// adds a quad, flipping its corner order if needed so that it faces toward `want`
function quadFacing(mb, p0, p1, p2, p3, want, c, mat, aux, uvs) {
  const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2], bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
  const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
  if (nx * want[0] + ny * want[1] + nz * want[2] >= 0) mb.quad(p0, p1, p2, p3, c, mat, aux, uvs);
  else mb.quad(p3, p2, p1, p0, c, mat, aux, uvs ? [uvs[6], uvs[7], uvs[4], uvs[5], uvs[2], uvs[3], uvs[0], uvs[1]] : null);
}
// one building wall from a to b (outside is to the left walking a to b), with window data for the shader
function wallQuad(mb, ax, az, bx, bz, y0, y1, col, H, info) {
  const len = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / len, nz = (bx - ax) / len;
  const k = mb.v(ax, y0, az, nx, 0, nz, col, 1, 0, 0, 0, y0, H, info);
  mb.v(bx, y0, bz, nx, 0, nz, col, 1, 0, 0, len, y0, H, info);
  mb.v(bx, y1, bz, nx, 0, nz, col, 1, 0, 0, len, y1, H, info);
  mb.v(ax, y1, az, nx, 0, nz, col, 1, 0, 0, 0, y1, H, info);
  mb.i3(k, k + 1, k + 2); mb.i3(k, k + 2, k + 3);
}
const WIN_KIND = { tower: 1, mid: 1, row: 1, shop: 1, hosp: 1, police: 1, union: 1, dome: 1, house: 2, farm: 2, ind: 3, stadium: 3, column: 0, terminal: 1 };
// copies a mesh built at the origin into dst, turned by ang (map heading) and moved to x, z
// a box along a line on the ground from (ax, az) to (bx, bz), r either side, from yb up to yt
function segBox(mb, ax, az, bx, bz, r, yb, yt, col) {
  const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1, nx = -dz / l * r, nz = dx / l * r;
  const b4 = [[ax + nx, az + nz], [bx + nx, bz + nz], [bx - nx, bz - nz], [ax - nx, az - nz]];
  mb.hull(b4.map(p => [p[0], yb, p[1]]), b4.map(p => [p[0], yt, p[1]]), [col, col, col, col, shadeRGB(col, 1.08)], [0, 0, 0, 0, 0]);
}
function appendX(dst, src, x, z, ang) {
  glassUV(src); // (each pane of glass its own coordinates, for the room drawn behind it: 08a_surf.js)
  const ca = Math.cos(ang), sa = Math.sin(ang), base = dst.n, f = src.f, bb = src.b, u = src.u, col = [0, 0, 0];
  for (let i = 0; i < src.n; i++) {
    const o = i * 11, ob = o * 4, lx = f[o], ly = f[o + 1], lz = f[o + 2], nx = bb[ob + 12] / 127, ny = bb[ob + 13] / 127, nz = bb[ob + 14] / 127;
    col[0] = u[ob + 16]; col[1] = u[ob + 17]; col[2] = u[ob + 18];
    dst.v(x + lx * ca - lz * sa, ly, z + lx * sa + lz * ca, nx * ca - nz * sa, ny, nx * sa + nz * ca, col, u[ob + 19], f[o + 5], f[o + 6], f[o + 7], f[o + 8], f[o + 9], f[o + 10], bb[ob + 15]);
  }
  for (let k = 0; k < src.ni; k += 3) dst.i3(base + src.idx[k], base + src.idx[k + 1], base + src.idx[k + 2]);
  src.n = 0; src.ni = 0;
}
const SCR = { mb: null };
// four walls with windows from y0 to y1 around a box of half sizes hw, hd, plus its flat roof
function prism(mb, hw, hd, y0, y1, col, info, roof, H) {
  const x0 = -hw, x1 = hw, z0 = -hd, z1 = hd;
  wallQuad(mb, x0, z1, x1, z1, y0, y1, col, H, info); wallQuad(mb, x1, z1, x1, z0, y0, y1, col, H, info);
  wallQuad(mb, x1, z0, x0, z0, y0, y1, col, H, info); wallQuad(mb, x0, z0, x0, z1, y0, y1, col, H, info);
  if (roof) mb.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], roof, 0);
}
// ---------- landmarks: each type has its own look. Built at the origin with its front toward +z (F flips
// it when the street is on the other side), then turned and moved into place like any building ----------
const WHITE = [242, 240, 232], DARK = [48, 44, 42], WOOD = [128, 92, 60], NEON = [255, 90, 140];
// (the sign texture is 4 slots across and 32 down: exit signs 0 to 31, landmarks 32 to 63, the civic buildings,
// gas stations and bus stops 64 to 127, CIVIC.signs in 08w_civic.js)
function slotUV(slot) { const u0 = (slot % 4) / 4 + 0.002, v0 = Math.floor(slot / 4) / 32 + 0.0005; return [u0, u0 + 0.246, v0, v0 + 0.0302]; }
function addLandmark(mb, b) {
  const L = SCR.mb || (SCR.mb = new MeshB(512));
  const hw = b.hw, hd = b.hd, H = b.H, col = b.wallRGB, roof = b.roofRGB, seed = b.seed;
  const fz = b.front ? b.front[0] * -b.sa + b.front[1] * b.ca : 1, F = fz >= 0 ? 1 : -1;
  // a box given with z measured toward the front
  const bx = (x0, y0, z0, x1, y1, z1, c, mat, skip) => L.box(Math.min(x0, x1), y0, Math.min(F * z0, F * z1), Math.max(x0, x1), y1, Math.max(F * z0, F * z1), c, mat || 0, skip);
  // four walls (with the window pattern of kind) round a w by d box centred at x0 and z0
  const walls = (w, d, y0, y1, c, kind, z0, x0) => { const o = F * (z0 || 0), a = (x0 || 0) - w, e = (x0 || 0) + w, k = (kind || 0) + seed * 0.98; wallQuad(L, a, o + d, e, o + d, y0, y1, c, y1, k); wallQuad(L, e, o + d, e, o - d, y0, y1, c, y1, k); wallQuad(L, e, o - d, a, o - d, y0, y1, c, y1, k); wallQuad(L, a, o - d, a, o + d, y0, y1, c, y1, k); };
  const flat = (w, d, y, c, lip) => { L.quad([-w, y, d], [w, y, d], [w, y, -d], [-w, y, -d], c, 0); if (lip) for (const [a, e, g, h] of [[-w, -d, w, -d + 2], [-w, d - 2, w, d], [-w, -d, -w + 2, d], [w - 2, -d, w, d]]) L.box(a, y, e, g, y + lip, h, shadeRGB(c, 0.9), 0, 'b'); };
  // a pitched roof: ridge along x (slopes face front and back) or along z (a gable end faces the street)
  const gable = (w, d, y, r, c, wc, alongZ, ox, oz) => {
    ox = ox || 0; oz = F * (oz || 0); const e = 4, c2 = shadeRGB(c, 0.85);
    if (!alongZ) {
      quadFacing(L, [ox - w - e, y - 2, oz + d + e], [ox + w + e, y - 2, oz + d + e], [ox + w + e, y + r, oz], [ox - w - e, y + r, oz], [0, 1, 1], c, 0);
      quadFacing(L, [ox + w + e, y - 2, oz - d - e], [ox - w - e, y - 2, oz - d - e], [ox - w - e, y + r, oz], [ox + w + e, y + r, oz], [0, 1, -1], c2, 0);
      L.tri([ox - w, y, oz - d], [ox - w, y, oz + d], [ox - w, y + r, oz], wc, 0); L.tri([ox + w, y, oz + d], [ox + w, y, oz - d], [ox + w, y + r, oz], wc, 0);
      L.tri([ox - w, y, oz + d], [ox - w, y, oz - d], [ox - w, y + r, oz], wc, 0); L.tri([ox + w, y, oz - d], [ox + w, y, oz + d], [ox + w, y + r, oz], wc, 0);
    } else {
      quadFacing(L, [ox + w + e, y - 2, oz + d + e], [ox + w + e, y - 2, oz - d - e], [ox, y + r, oz - d - e], [ox, y + r, oz + d + e], [1, 1, 0], c, 0);
      quadFacing(L, [ox - w - e, y - 2, oz - d - e], [ox - w - e, y - 2, oz + d + e], [ox, y + r, oz + d + e], [ox, y + r, oz - d - e], [-1, 1, 0], c2, 0);
      for (const sd of [-1, 1]) { L.tri([ox + w, y, oz + d * sd], [ox - w, y, oz + d * sd], [ox, y + r, oz + d * sd], wc, 0); L.tri([ox - w, y, oz + d * sd], [ox + w, y, oz + d * sd], [ox, y + r, oz + d * sd], wc, 0); }
    }
  };
  // a pyramid or hip roof over a w by d rectangle, rising h, with its ridge along the longer side
  const hip = (w, d, y, h, c, ox, oz) => {
    ox = ox || 0; oz = F * (oz || 0); const r = Math.max(0, w - d) , q = Math.max(0, d - w), c2 = shadeRGB(c, 0.86);
    const A = [ox - w, y, oz - d], B = [ox + w, y, oz - d], C = [ox + w, y, oz + d], D = [ox - w, y, oz + d], R1 = [ox - r, y + h, oz - q], R2 = [ox + r, y + h, oz + q];
    quadFacing(L, D, C, R2, [ox - r, y + h, oz + q], [0, 1, 1], c, 0); quadFacing(L, B, A, R1, [ox + r, y + h, oz - q], [0, 1, -1], c2, 0);
    quadFacing(L, C, B, [ox + r, y + h, oz - q], R2, [1, 1, 0], c2, 0); quadFacing(L, A, D, [ox - r, y + h, oz + q], R1, [-1, 1, 0], c, 0);
  };
  const cone = (x, y, z, r, h, c, n) => { n = n || 8; z = F * z; for (let k = 0; k < n; k++) { const a0 = k / n * TAU, a1 = (k + 1) / n * TAU, p0 = [x + Math.cos(a0) * r, y, z + Math.sin(a0) * r], p1 = [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r], t = [x, y + h, z]; quadFacing(L, p0, p1, t, t, [Math.cos((a0 + a1) / 2), 0.4, Math.sin((a0 + a1) / 2)], c, 0); } };
  const post = (x, z, r, y0, y1, c, mat) => L.cyl(x, y0, F * z, r, y1 - y0, 'y', 8, c, mat || 0, true);
  // a lettered name board: centre, the way it faces (local x and z, z toward the front), size
  const board = (cx, cy, cz, nx, nz, w, h, frame) => {
    if (!b.slot) return;
    nz *= F; cz *= F;
    const rx = nz, rz = -nx, [u0, u1, v0, v1] = slotUV(b.slot), P = (a, e) => [cx + rx * a + nx * 1.8, cy + e, cz + rz * a + nz * 1.8];
    quadFacing(L, P(-w / 2, -h / 2), P(w / 2, -h / 2), P(w / 2, h / 2), P(-w / 2, h / 2), [nx, 0, nz], [255, 255, 255], 15, null, [u0, v1, u1, v1, u1, v0, u0, v0]);
    if (frame) { const fc = frame; const ax = Math.abs(rx) > 0.5; L.box(cx - (ax ? w / 2 + 1.5 : 1.5), cy - h / 2 - 1.5, cz - (ax ? 1.5 : w / 2 + 1.5), cx + (ax ? w / 2 + 1.5 : 1.5), cy + h / 2 + 1.5, cz + (ax ? 1.5 : w / 2 + 1.5), fc, 0); }
  };
  const fBoard = (y, w, h, z) => board(0, y, (z || hd) + 1.6, 0, 1, w, h, DARK);
  // a sign on a tall pole near the street, lettered on both faces so traffic either way can read it
  const poleSign = (x, z, h, w, bh) => {
    post(x, z, 2.2, 0, h - bh / 2, [90, 94, 100]);
    bx(x - 2, h - bh / 2 - 2, z - w / 2 - 2, x + 2, h + bh / 2 + 2, z + w / 2 + 2, DARK, 0);
    board(x + 2.2, h, z, 1, 0, w, bh); board(x - 2.2, h, z, -1, 0, w, bh);
  };
  const awning = (x0, x1, y, depth, c1, c2) => { const n = Math.max(2, Math.round((x1 - x0) / 8)); for (let k = 0; k < n; k++) { const a = x0 + (x1 - x0) * k / n, e = x0 + (x1 - x0) * (k + 1) / n, c = k % 2 ? c2 : c1; quadFacing(L, [a, y, F * hd], [e, y, F * hd], [e, y - 9, F * (hd + depth)], [a, y - 9, F * (hd + depth)], [0, 1, F], c, 0); } };
  const door = (x, w, h, c) => bx(x - w / 2, 0, hd, x + w / 2, h, hd + 1.2, c || [92, 60, 40], 0);
  // the real St. Louis buildings (STL, 08e to 08h) are modelled with their own kit
  if (STL[b.lm]) {
    // (a model that fails is logged and drawn as a plain block, so one mistake never stops the city loading)
    const n0 = L.n, i0 = L.ni;
    try { const K = stlKit(L, b); STL[b.lm](K); L.tag = 0; appendX(mb, L, b.x, b.y, b.a); b.top3 = K.top; return K.top; }
    catch (err) { console.error('landmark model failed:', b.lm, err); L.n = n0; L.ni = i0; L.tag = 0; }
  }
  let top = H;
  switch (b.lm) {
    case 'home': {
      // your house: two storeys with a porch on columns, an attached garage, dormers, a chimney and flower boxes
      // the garage goes on the driveway's side
      const G = b.driveway ? Math.sign((b.driveway[0] - b.x) * b.ca + (b.driveway[1] - b.y) * b.sa) || 1 : 1;
      const gw = hw * 0.32, mw = hw - gw, mx = -gw * G, gx = (hw - gw) * G, pd = Math.min(20, hd * 0.3), md = hd - pd / 2, mz = -pd / 2, gc = shadeRGB(col, 0.95);
      walls(mw, md, 0, H + 18, col, 2, mz, mx);
      gable(mw + 2, md + 2, H + 18, 26, roof, col, false, mx, mz);
      walls(gw, md * 0.85, 0, H - 6, gc, 0, mz - md * 0.15, gx);
      gable(gw, md * 0.85, H - 6, 14, roof, gc, false, gx, mz - md * 0.15);
      const gf = mz + md * 0.7;
      bx(gx - gw + 6, 0, gf, gx + gw - 6, 26, gf + 1.2, [232, 232, 226], 0);
      for (let k = 1; k < 4; k++) bx(gx - gw + 6, 26 * k / 4 - 0.5, gf + 1.2, gx + gw - 6, 26 * k / 4 + 0.5, gf + 1.8, [200, 200, 194], 0);
      // porch: deck, posts, roof, steps, front door, flower boxes under the upstairs windows
      const pf = md + mz;
      bx(mx - mw + 4, 0, pf, mx + mw - 4, 4, pf + pd, [196, 188, 172], 0);
      for (let k = 0; k <= 3; k++) post(mx - mw + 8 + (mw * 2 - 16) * k / 3, pf + pd - 3, 1.8, 4, 30, WHITE);
      quadFacing(L, [mx - mw + 2, 32, F * pf], [mx + mw - 2, 32, F * pf], [mx + mw - 2, 28, F * (pf + pd + 2)], [mx - mw + 2, 28, F * (pf + pd + 2)], [0, 1, F], shadeRGB(roof, 1.1), 0);
      bx(mx - mw + 2, 27, pf + pd - 1, mx + mw - 2, 29, pf + pd + 2, WHITE, 0);
      bx(mx - 10, 0, pf + pd, mx + 10, 2, pf + pd + 8, [176, 170, 160], 0);
      bx(mx - 7, 4, pf, mx + 7, 26, pf + 1.2, [150, 40, 40], 0);
      bx(mx - 5, 18, pf + 1.2, mx + 5, 24, pf + 1.6, [170, 210, 230], 3);
      for (const sx of [-1, 1]) { const x = mx + sx * mw * 0.55; bx(x - 10, H + 4, pf, x + 10, H + 6, pf + 4, [120, 80, 50], 0); bx(x - 9, H + 6, pf + 1, x + 9, H + 9, pf + 4, [214, 80, 110], 0); }
      // two dormers on the front slope and a brick chimney
      for (const sx of [-1, 1]) { const dx = mx + sx * mw * 0.45, y = H + 18, dz = md * 0.25 + mz; bx(dx - 9, y, dz, dx + 9, y + 15, dz + 14, col, 0, 'b'); bx(dx - 6, y + 3, dz + 14, dx + 6, y + 12, dz + 15, [60, 80, 100], 3); gable(10, 8, y + 15, 7, roof, col, true, dx, dz + 7); }
      bx(mx - G * (mw - 4), H, mz - 6, mx - G * (mw - 14), H + 52, mz + 6, [150, 70, 54], 0, 'b');
      top = H + 52;
      break;
    }
    case 'univ': {
      // a red-brick college hall: long wings, a white portico with columns and a pediment, a clock cupola
      walls(hw, hd, 0, H, col, 1);
      hip(hw + 3, hd + 3, H, 26, roof);
      bx(-60, 0, hd - 4, 60, H + 14, hd + 26, col, 0, 'b');
      flat(60, 0, H + 14, col);
      for (let k = 0; k < 6; k++) post(-50 + k * 20, hd + 22, 4, 6, H - 6, WHITE);
      bx(-60, H - 6, hd + 18, 60, H + 2, hd + 28, WHITE, 0);
      L.tri([-62, H + 2, F * (hd + 28)], [62, H + 2, F * (hd + 28)], [0, H + 26, F * (hd + 28)], WHITE, 0); L.tri([62, H + 2, F * (hd + 28)], [-62, H + 2, F * (hd + 28)], [0, H + 26, F * (hd + 28)], WHITE, 0);
      gable(62, 12, H + 2, 24, roof, WHITE, false, 0, hd + 16);
      for (let k = 0; k < 4; k++) bx(-48 + k * 0, k * 2, hd + 26 + k * 4, 48, k * 2 + 2, hd + 30 + k * 4, [210, 206, 196], 0);
      bx(-18, H + 26, -18, 18, H + 66, 18, WHITE, 0, 'b');
      for (const s2 of [1, -1]) { L.cyl(0, H + 52, F * 18.5 * s2, 10, 1.2, 'z', 14, [250, 248, 238], 16, [250, 248, 238]); }
      L.cyl(0, H + 66, 0, 14, 18, 'y', 8, WHITE, 0, true);
      cone(0, H + 84, 0, 15, 30, [70, 110, 90], 8);
      // the name on a low brick wall out on the lawn
      bx(-62, 0, hd + 70, 62, 26, hd + 78, col, 0, 'b'); bx(-64, 26, hd + 69, 64, 29, hd + 79, WHITE, 0);
      board(0, 14, hd + 78, 0, 1, 110, 20);
      top = H + 114;
      break;
    }
    case 'mansion': {
      // The Mansion: a white Georgian house, a tall main block under a hipped roof with a columned portico over
      // the front door, a lower wing either side, chimneys, a fountain on the front lawn and gate piers by the street
      const mw = hw * 0.5, ww = hw * 0.25, wx = hw * 0.75, wh = H * 0.62;
      walls(mw, hd, 0, H, col, 1); hip(mw + 5, hd + 5, H, 30, roof);
      for (const s2 of [-1, 1]) { walls(ww, hd * 0.75, 0, wh, col, 1, 0, s2 * wx); hip(ww + 4, hd * 0.75 + 4, wh, 18, roof, s2 * wx, 0); bx(s2 * mw * 0.7 - 6, H, -7, s2 * mw * 0.7 + 6, H + 42, 7, [176, 166, 154], 0, 'b'); }
      for (let k = 0; k < 6; k++) post(-mw * 0.62 + k * mw * 0.248, hd + 26, 4.2, 0, H * 0.8, WHITE);
      bx(-mw * 0.7, H * 0.8, hd, mw * 0.7, H * 0.8 + 8, hd + 32, WHITE, 0);
      gable(mw * 0.7, 16, H * 0.8 + 8, 16, roof, WHITE, true, 0, hd + 16);
      door(0, 18, 34, [58, 42, 32]);
      bx(-mw * 0.7, 0, hd, mw * 0.7, 3, hd + 40, [214, 208, 196], 0); // the front steps and terrace
      L.cyl(0, 0, F * (hd + 130), 28, 5, 'y', 18, [206, 200, 188], 0, true); L.cyl(0, 5, F * (hd + 130), 22, 0.6, 'y', 18, [70, 150, 190], 0, true); L.cyl(0, 5, F * (hd + 130), 5, 16, 'y', 8, [226, 222, 212], 0, true);
      for (const s2 of [-1, 1]) bx(s2 * 60 - 7, 0, hd + 200, s2 * 60 + 7, 30, hd + 214, [190, 182, 170], 0);
      top = H + 42;
      break;
    }
    case 'capitol': {
      // three joined brick federal buildings, each with its own roof, green shutters and a flag
      for (let k = -1; k <= 1; k++) {
        const x = k * hw * 0.66, w = hw * 0.33;
        bx(x - w, 0, -hd, x + w, H, hd, col, 0, 'b');
        gable(w, hd, H, 22, roof, col, false, x, 0);
        for (let j = -1; j <= 1; j++) { bx(x + j * w * 0.6 - 9, 18, hd, x + j * w * 0.6 + 9, 40, hd + 1, [40, 50, 60], 3); for (const s3 of [-1, 1]) bx(x + j * w * 0.6 + s3 * 12 - 2.5, 18, hd, x + j * w * 0.6 + s3 * 12 + 2.5, 40, hd + 1.5, [40, 90, 60], 0); }
        door(x, 12, 26, [50, 70, 50]);
      }
      post(hw + 14, hd + 10, 1.4, 0, 110, [200, 200, 200]);
      bx(hw + 15, 90, hd + 9, hw + 47, 108, hd + 11, [190, 40, 50], 16);
      bx(hw + 15, 99, hd + 9, hw + 30, 108, hd + 11.2, [30, 60, 140], 0);
      fBoard(H - 14, 140, 16);
      top = H + 22;
      break;
    }
    case 'depot': {
      // the old railway depot: yellow clapboard, deep eaves on brackets, a platform out front
      bx(-hw, 0, -hd, hw, H, hd, col, 0, 'b');
      for (let y = 4; y < H; y += 6) bx(-hw - 0.4, y, hd, hw + 0.4, y + 0.8, hd + 0.6, shadeRGB(col, 0.85), 0);
      gable(hw + 16, hd + 16, H, 24, roof, col, false);
      for (let k = -3; k <= 3; k++) bx(k * hw / 3.5 - 1.5, H - 14, hd, k * hw / 3.5 + 1.5, H, hd + 14, [70, 80, 60], 0);
      bx(-hw - 20, 0, hd, hw + 20, 3, hd + 30, [168, 160, 150], 0);
      for (let k = -1; k <= 1; k += 2) door(k * 28, 12, 24, [60, 80, 60]);
      fBoard(H - 6, 100, 14);
      top = H + 24;
      break;
    }
    case 'arena': {
      // the Family Arena: a round drum with a shallow dome, glass entrance and a big sign
      const r = Math.min(hw, hd) * 0.92;
      L.cyl(0, 0, 0, r, H, 'y', 24, col, 0, false);
      for (let y = 14; y < H; y += 16) L.cyl(0, y, 0, r + 0.6, 3, 'y', 24, shadeRGB(col, 0.8), 0, false);
      L.ball(0, H, 0, r, 34, r, roof, 0);
      bx(-60, 0, r - 10, 60, 40, r + 22, GLASS, 3, 'b'); bx(-66, 40, r - 10, 66, 46, r + 26, [220, 220, 224], 0);
      board(0, 60, r + 14, 0, 1, 140, 22, DARK);
      top = H + 34;
      break;
    }
    case 'convention': {
      // glass and white panels under a wide floating roof, with a round glass atrium at the door
      walls(hw, hd, 0, H, col, 1);
      bx(-hw - 16, H, -hd - 16, hw + 16, H + 5, hd + 26, [236, 238, 240], 0);
      L.cyl(-hw * 0.3, 0, F * hd, 34, H - 6, 'y', 16, GLASS, 3, true);
      for (let k = 0; k < 5; k++) post(-hw + 20 + k * (hw * 2 - 40) / 4, hd + 20, 2, 0, H, [200, 204, 210]);
      fBoard(H - 14, 150, 18, hd + 0.5);
      top = H + 5;
      break;
    }
    case 'boathouse': {
      // a timber boathouse on posts with a wrap-around deck
      for (const [x, z] of [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd], [0, -hd], [0, hd]]) post(x * 1.1, z * 1.15, 2, 0, 8, WOOD);
      bx(-hw - 12, 6, -hd - 12, hw + 12, 9, hd + 12, [150, 110, 74], 0);
      bx(-hw, 9, -hd, hw, H + 9, hd, col, 0, 'b');
      for (let y = 12; y < H + 9; y += 5) bx(-hw - 0.4, y, hd, hw + 0.4, y + 0.8, hd + 0.6, shadeRGB(col, 0.8), 0);
      gable(hw + 4, hd + 4, H + 9, 26, roof, col, true);
      bx(-16, 9, hd, 16, H + 2, hd + 1.2, [60, 50, 40], 0);
      fBoard(H + 2, 90, 14);
      top = H + 35;
      break;
    }
    case 'restaurant': case 'bakery': {
      // a brick shopfront: big windows, an awning and a sign; the bakery has a pink awning and a chimney
      const bake = b.lm === 'bakery';
      walls(hw, hd, 0, H, col, 1);
      if (bake) flat(hw, hd, H, roof, 4); else gable(hw, hd, H, 20, roof, col, false);
      bx(-hw + 6, 4, hd, hw - 6, 22, hd + 1, [70, 90, 110], 3);
      awning(-hw + 2, hw - 2, 30, 14, bake ? [235, 120, 160] : [40, 110, 60], bake ? [255, 240, 245] : [240, 236, 220]);
      door(0, 12, 24, [70, 50, 40]);
      if (bake) bx(hw - 16, H, -8, hw - 6, H + 20, 2, [150, 70, 54], 0, 'b');
      fBoard(H - 10, hw * 1.6, 14);
      top = H + 20;
      break;
    }
    case 'diner': {
      // a stainless steel diner with rounded ends, a red stripe, big windows and a neon pole sign
      const r = hd;
      bx(-hw + r, 0, -hd, hw - r, H, hd, col, 0, 'b');
      for (const sx of [-1, 1]) L.cyl(sx * (hw - r), 0, 0, r, H, 'y', 12, col, 0, true);
      flat(hw - r, hd, H + 0.2, roof);
      bx(-hw + r, 10, hd, hw - r, 26, hd + 0.8, [70, 100, 120], 3);
      bx(-hw + r, 27, hd, hw - r, 31, hd + 1, [200, 30, 40], 16);
      bx(-hw + r, 6, hd, hw - r, 9, hd + 1, [200, 30, 40], 0);
      door(0, 12, 26, [190, 196, 200]);
      poleSign(hw + 6, hd + 60, 90, 80, 26);
      top = 104;
      break;
    }
    case 'fastfood': {
      // a burger place: red mansard band, a drive-through window and a tall pole sign
      walls(hw, hd, 0, H, col, 1);
      quadFacing(L, [-hw - 6, H - 10, F * (hd + 6)], [hw + 6, H - 10, F * (hd + 6)], [hw, H + 8, F * hd], [-hw, H + 8, F * hd], [0, 1, F], roof, 0);
      quadFacing(L, [hw + 6, H - 10, -F * (hd + 6)], [-hw - 6, H - 10, -F * (hd + 6)], [-hw, H + 8, -F * hd], [hw, H + 8, -F * hd], [0, 1, -F], roof, 0);
      for (const sx of [-1, 1]) quadFacing(L, [sx * (hw + 6), H - 10, -F * (hd + 6)], [sx * (hw + 6), H - 10, F * (hd + 6)], [sx * hw, H + 8, F * hd], [sx * hw, H + 8, -F * hd], [sx, 1, 0], shadeRGB(roof, 0.9), 0);
      flat(hw, hd, H + 8, [190, 190, 186]);
      bx(-hw + 8, 4, hd, hw - 8, 22, hd + 1, [70, 90, 110], 3);
      bx(hw, 10, -10, hw + 1, 22, 6, [70, 90, 110], 3);
      door(-hw * 0.5, 12, 24, [190, 196, 200]);
      poleSign(-hw - 10, hd + 70, 120, 70, 34);
      top = 137;
      break;
    }
    case 'pizza': case 'taco': {
      // small restaurants: a striped awning and a pizza oven chimney, or tiled hip roof and string lights
      const taco = b.lm === 'taco';
      walls(hw, hd, 0, H, col, 1);
      if (taco) hip(hw + 6, hd + 6, H, 18, roof); else flat(hw, hd, H, roof, 4);
      bx(-hw + 6, 4, hd, hw - 6, 22, hd + 1, [70, 90, 110], 3);
      awning(-hw + 2, hw - 2, 30, 12, taco ? [0, 140, 90] : [190, 40, 40], taco ? [250, 220, 90] : [245, 240, 232]);
      door(0, 12, 24);
      if (!taco) bx(hw - 18, H, -hd + 8, hw - 6, H + 24, -hd + 20, [150, 70, 54], 0, 'b');
      else for (let k = 0; k < 9; k++) bx(-hw + k * hw / 4 - 1, 32, hd + 16, -hw + k * hw / 4 + 1, 34, hd + 18, [[255, 80, 80], [255, 220, 80], [80, 200, 255]][k % 3], 16);
      if (!taco) poleSign(hw + 8, hd + 40, 60, 60, 20); else fBoard(H + 12, hw * 1.4, 14, hd + 6);
      top = H + 24;
      break;
    }
    case 'cafe': {
      // a narrow two-storey coffee house with a teal awning and tables with umbrellas out front
      walls(hw, hd, 0, H, col, 1); flat(hw, hd, H, roof, 4);
      bx(-hw + 5, 4, hd, hw - 5, 22, hd + 1, [70, 90, 110], 3);
      awning(-hw + 2, hw - 2, 30, 14, [20, 120, 120], [240, 236, 220]);
      door(-hw * 0.5, 11, 24);
      for (const sx of [-1, 1]) { const x = sx * hw * 0.5, z = hd + 30; post(x, z, 3, 0, 10, [90, 80, 70]); post(x, z, 0.6, 10, 22, [90, 80, 70]); cone(x, 20, z, 12, 6, [20, 120, 120], 8); }
      fBoard(H - 8, hw * 1.5, 12);
      top = H + 4;
      break;
    }
    case 'pancake': {
      // a pancake house under a tall blue A-frame roof
      walls(hw, hd, 0, H, col, 1);
      gable(hw, hd + 4, H, 46, roof, col, true);
      bx(-hw + 8, 4, hd, hw - 8, 20, hd + 1, [70, 90, 110], 3);
      door(0, 14, 22, [40, 80, 160]);
      poleSign(hw + 10, hd + 70, 80, 80, 24);
      top = H + 46;
      break;
    }
    case 'drivein': {
      // the drive-in: a huge white screen on legs, with a small snack bar in front
      bx(-hw, 20, -6, hw, 20 + 120, 6, [226, 226, 222], 0);
      for (let k = -2; k <= 2; k++) post(k * hw / 2.5, 0, 3, 0, 20, [80, 80, 86]);
      bx(-30, 0, hd - 2, 30, H, hd + 34, col, 0, 'b'); flat(30, 18, H, roof, 3);
      poleSign(hw + 10, hd + 40, 70, 100, 30);
      top = 140;
      break;
    }
    case 'bowling': {
      // a bowling alley: a big box with a giant pin on the roof
      walls(hw, hd, 0, H, col, 3); flat(hw, hd, H, roof, 4);
      bx(-30, 0, hd, 30, 24, hd + 1.2, GLASS, 3);
      L.cyl(hw * 0.4, H, 0, 10, 30, 'y', 10, WHITE, 0, false); L.ball(hw * 0.4, H + 34, 0, 12, 14, 12, WHITE, 0); L.ball(hw * 0.4, H + 52, 0, 7, 8, 7, WHITE, 0);
      L.cyl(hw * 0.4, H + 40, 0, 7.4, 3, 'y', 10, [200, 30, 40], 0, false);
      fBoard(H - 12, 160, 20);
      top = H + 60;
      break;
    }
    case 'icecream': {
      // an ice cream stand with a giant cone and scoop on top and a striped awning
      walls(hw, hd, 0, H, col, 1); flat(hw, hd, H, roof, 3);
      awning(-hw + 2, hw - 2, 26, 12, [232, 93, 156], [255, 255, 255]);
      bx(-hw + 8, 8, hd, hw - 8, 20, hd + 1, [70, 90, 110], 3);
      for (let k = 0; k < 6; k++) L.cyl(0, H + k * 5, 0, 3 + k * 1.6, 5, 'y', 10, [210, 160, 90], 0, false);
      L.ball(0, H + 36, 0, 14, 12, 14, [250, 190, 215], 0); L.ball(0, H + 46, 0, 9, 8, 9, [120, 70, 50], 0);
      fBoard(H - 4, hw * 1.6, 10);
      top = H + 56;
      break;
    }
    case 'brewpub': {
      // a brick brewery with copper tanks outside and a gabled roof with skylights
      walls(hw, hd, 0, H, col, 3);
      gable(hw, hd, H, 24, roof, col, false);
      for (let k = 0; k < 3; k++) { L.cyl(hw + 18, 0, F * (-hd + 20 + k * 30), 12, 56, 'y', 10, [190, 120, 70], 0, false); L.ball(hw + 18, 56, F * (-hd + 20 + k * 30), 12, 6, 12, [190, 120, 70], 0); }
      bx(-hw * 0.6, H + 6, -2, -hw * 0.2, H + 12, hd * 0.8, [80, 110, 130], 3);
      door(0, 22, 26, [70, 50, 40]);
      fBoard(H - 10, 130, 16);
      top = H + 24;
      break;
    }
    case 'fire': {
      // a red-brick fire station: three big red doors and a hose tower
      walls(hw, hd, 0, H, col, 3); flat(hw, hd, H, roof, 4);
      for (let k = -1; k <= 1; k++) { bx(k * hw * 0.6 - 20, 0, hd, k * hw * 0.6 + 20, 34, hd + 1, [190, 30, 30], 0); for (let j = 1; j < 4; j++) bx(k * hw * 0.6 - 18, j * 8, hd + 1, k * hw * 0.6 + 18, j * 8 + 1, hd + 1.5, [140, 20, 20], 0); }
      bx(hw - 30, 0, -hd, hw, H + 50, -hd + 30, col, 0, 'b'); flat(15, 15, H + 50, roof, 3);
      fBoard(H - 8, 140, 14);
      top = H + 54;
      break;
    }
    case 'school': {
      // a one-storey brick school round a courtyard, with a canopy over the doors and a flagpole
      walls(hw, hd * 0.45, 0, H, col, 1, hd * 0.55); flat(hw, hd * 0.45, H, roof, 3);
      bx(-hw, 0, -hd, -hw + 60, H, hd * 0.1, col, 0, 'b');
      bx(-hw, H, -hd, -hw + 60, H + 0.5, hd * 0.1, roof, 0);
      bx(-30, 26, hd, 30, 30, hd + 24, [220, 220, 216], 0);
      for (const sx of [-1, 1]) post(sx * 28, hd + 22, 1.5, 0, 26, [200, 200, 200]);
      post(hw * 0.6, hd + 40, 1.2, 0, 100, [210, 210, 210]);
      bx(hw * 0.6 + 1, 82, hd + 39, hw * 0.6 + 30, 98, hd + 41, [190, 40, 50], 16);
      fBoard(H - 9, 150, 13);
      top = H + 4;
      break;
    }
    case 'church': {
      // a white church: a steep nave roof along the lot and a tall steeple over the front door
      walls(hw, hd, 0, H, col, 2);
      gable(hw + 2, hd, H, 40, roof, col, true);
      bx(-18, 0, hd - 4, 18, H + 50, hd + 30, col, 0, 'b');
      bx(-14, H + 50, hd, 14, H + 74, hd + 26, col, 0, 'b');
      for (const [a, c2] of [[[-14, H + 74, F * hd], [-14, H + 74, F * (hd + 26)]], [[14, H + 74, F * (hd + 26)], [14, H + 74, F * hd]], [[-14, H + 74, F * (hd + 26)], [14, H + 74, F * (hd + 26)]], [[14, H + 74, F * hd], [-14, H + 74, F * hd]]]) quadFacing(L, a, c2, [0, H + 140, F * (hd + 13)], [0, H + 140, F * (hd + 13)], [a[0] + c2[0], 0.5, a[2] + c2[2] - 2 * F * (hd + 13)], roof, 0);
      bx(-1, H + 140, hd + 12, 1, H + 158, hd + 14, [220, 200, 120], 0); bx(-6, H + 150, hd + 12, 6, H + 152, hd + 14, [220, 200, 120], 0);
      bx(-8, 0, hd + 30, 8, 26, hd + 31, [110, 60, 40], 0);
      L.cyl(0, H + 30, F * (hd + 30.5), 8, 1, 'z', 12, [90, 130, 200], 16, [200, 80, 80]);
      board(-40, 14, hd + 56, 0, 1, 60, 14, DARK); post(-60, hd + 56, 1, 0, 8, DARK); post(-20, hd + 56, 1, 0, 8, DARK);
      top = H + 158;
      break;
    }
    case 'gas': {
      // a filling station: a little shop at the back and a canopy over the pumps out front
      walls(hw * 0.7, hd * 0.6, 0, H, col, 1, -hd * 0.4); flat(hw * 0.7, hd * 0.6, H, roof, 3);
      bx(-hw * 0.7, H - 8, -hd * 0.4 + hd * 0.6, hw * 0.7, H, -hd * 0.4 + hd * 0.6 + 1, roof, 16);
      const cz = hd + 60;
      bx(-hw - 10, 40, cz - 40, hw + 10, 48, cz + 40, [240, 240, 236], 0);
      bx(-hw - 10, 44, cz + 40, hw + 10, 48, cz + 41, roof, 16);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) post(sx * hw * 0.7, cz + sz * 25, 2.5, 0, 40, [220, 220, 220]);
      for (const sx of [-1, 0, 1]) bx(sx * hw * 0.5 - 4, 0, cz - 6, sx * hw * 0.5 + 4, 16, cz + 6, [200, 40, 40], 0);
      poleSign(hw + 20, cz + 50, 70, 50, 34);
      top = 104;
      break;
    }
    case 'motel': {
      // a two-storey motel with outside walkways, coloured doors and a neon sign
      walls(hw, hd, 0, H, col, 2); hip(hw + 4, hd + 4, H, 14, roof);
      bx(-hw, H / 2 - 2, hd, hw, H / 2, hd + 16, [200, 196, 188], 0);
      bx(-hw, H / 2, hd + 15, hw, H / 2 + 9, hd + 16, [120, 120, 124], 0);
      for (let k = 0; k < 10; k++) { const x = -hw + 14 + k * (hw * 2 - 28) / 9, c = [[60, 140, 160], [200, 90, 60], [220, 180, 60]][k % 3]; bx(x - 5, 0, hd, x + 5, 18, hd + 0.8, c, 0); bx(x - 5, H / 2, hd, x + 5, H / 2 + 18, hd + 0.8, c, 0); }
      for (let k = 0; k < 6; k++) post(-hw + 4 + k * (hw * 2 - 8) / 5, hd + 15, 1.2, 0, H / 2, [140, 140, 144]);
      poleSign(hw + 16, hd + 60, 80, 70, 30);
      bx(hw + 14, 60, hd + 95, hw + 18, 64, hd + 99, NEON, 16);
      top = 95;
      break;
    }
    case 'carwash': {
      // a car wash: two open bays with blue frames
      bx(-hw, 0, -hd, hw, H, -hd + 6, col, 0, 'b');
      for (const sx of [-1, 0, 1]) bx(sx * hw - 5, 0, -hd, sx * hw + 5, H, hd, col, 0, 'b');
      bx(-hw - 5, H, -hd, hw + 5, H + 4, hd, roof, 0);
      for (const sx of [-1, 1]) { bx(sx * hw * 0.5 - 30, H - 8, hd - 2, sx * hw * 0.5 + 30, H, hd + 1, [30, 120, 220], 16); L.cyl(sx * hw * 0.5, 4, F * 0, 6, 20, 'y', 8, [60, 140, 230], 0, true); }
      fBoard(H + 10, 120, 16, hd - 4);
      top = H + 22;
      break;
    }
    case 'hardware': {
      // a hardware store: a big shed with a red front band and garden racks outside
      walls(hw, hd, 0, H, col, 3); gable(hw, hd, H, 14, roof, col, false);
      bx(-hw, H - 14, hd, hw, H, hd + 1.4, [180, 30, 40], 0);
      bx(-24, 0, hd, 24, 26, hd + 1, GLASS, 3);
      for (let k = 0; k < 4; k++) bx(hw * 0.4 + k * 14 - 5, 0, hd + 10, hw * 0.4 + k * 14 + 5, 10, hd + 30, [60, 140, 60], 0);
      fBoard(H - 7, 160, 12, hd + 1.4);
      top = H + 14;
      break;
    }
    case 'chinese': {
      // a red restaurant with a two-tier green pagoda roof with gold trim
      walls(hw, hd, 0, H, col, 1);
      hip(hw + 10, hd + 10, H, 12, roof); bx(-hw + 10, H + 12, -hd + 10, hw - 10, H + 18, hd - 10, col, 0, 'b'); hip(hw - 4, hd - 4, H + 18, 14, roof);
      bx(-hw - 10, H - 1, hd + 9, hw + 10, H + 1, hd + 11, [230, 190, 60], 0);
      for (const sx of [-1, 1]) L.cyl(sx * 26, 0, F * (hd + 4), 3, H, 'y', 8, [200, 40, 40], 0, true);
      door(0, 16, 24, [120, 30, 30]);
      fBoard(H - 6, hw * 1.4, 13, hd + 1);
      top = H + 32;
      break;
    }
    case 'golf': {
      // a golf clubhouse: low with a wide hip roof, a terrace and a flag on a little green beside it
      walls(hw, hd, 0, H, col, 2); hip(hw + 10, hd + 10, H, 20, roof);
      bx(-hw - 10, 0, hd, hw + 10, 3, hd + 24, [190, 180, 160], 0);
      L.cyl(hw + 50, 0, 0, 30, 1, 'y', 14, [90, 170, 80], 0, true);
      post(hw + 56, 4, 0.8, 1, 40, WHITE); bx(hw + 56, 30, -0.5, hw + 72, 40, 0.5, [220, 30, 40], 16);
      fBoard(H - 8, 130, 14, hd + 0.5);
      top = H + 20;
      break;
    }
    case 'library': {
      // a stone library: a columned portico with a pediment and a small green dome
      walls(hw, hd, 0, H, col, 1); flat(hw, hd, H, roof, 5);
      for (let k = 0; k < 6; k++) post(-50 + k * 20, hd + 18, 4, 4, H - 4, WHITE);
      bx(-60, 0, hd, 60, 4, hd + 30, [214, 210, 200], 0);
      bx(-60, H - 6, hd, 60, H + 2, hd + 24, WHITE, 0);
      L.tri([-62, H + 2, F * (hd + 24)], [62, H + 2, F * (hd + 24)], [0, H + 22, F * (hd + 24)], WHITE, 0); L.tri([62, H + 2, F * (hd + 24)], [-62, H + 2, F * (hd + 24)], [0, H + 22, F * (hd + 24)], WHITE, 0);
      gable(62, 12, H + 2, 20, roof, WHITE, false, 0, hd + 12);
      L.cyl(0, H, 0, 28, 10, 'y', 14, WHITE, 0, false); L.ball(0, H + 10, 0, 28, 22, 28, [90, 140, 120], 0);
      fBoard(H - 1, 100, 10, hd + 24.5);
      top = H + 32;
      break;
    }
    case 'bait': {
      // a bait shop: a tin-roofed wooden shack on stilts, with a big fish on the roof
      for (const [x, z] of [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd]]) post(x, z, 1.6, 0, 8, WOOD);
      bx(-hw, 8, -hd, hw, H + 8, hd, col, 0, 'b');
      gable(hw + 4, hd + 4, H + 8, 14, roof, col, false);
      bx(-10, 0, hd, 10, 8, hd + 16, [150, 110, 74], 0);
      L.ball(0, H + 26, 0, 24, 8, 4, [60, 140, 170], 16); L.tri([22, H + 26, 0], [34, H + 34, 0], [34, H + 18, 0], [60, 140, 170], 16); L.tri([34, H + 34, 0], [22, H + 26, 0], [34, H + 18, 0], [60, 140, 170], 16);
      fBoard(H + 2, hw * 1.6, 12);
      top = H + 36;
      break;
    }
    case 'hangar': {
      // an aircraft hangar: low side walls under a curved roof, with a wide door on the apron side, half open
      const Hw = H * 0.45, n = 10, prof = k => { const t = -1 + 2 * k / n; return [t * hw, Hw + (H - Hw) * Math.sqrt(Math.max(0, 1 - t * t))]; };
      walls(hw, hd, 0, Hw, col, 3);
      for (let k = 0; k < n; k++) {
        const [x0, y0] = prof(k), [x1, y1] = prof(k + 1);
        quadFacing(L, [x0, y0, -hd], [x1, y1, -hd], [x1, y1, hd], [x0, y0, hd], [(x0 + x1) / 2, 0.6 * hw, 0], k % 2 ? roof : shadeRGB(roof, 0.95), 0);
        for (const zs of [-1, 1]) quadFacing(L, [x0, Hw, zs * hd], [x1, Hw, zs * hd], [x1, y1, zs * hd], [x0, y0, zs * hd], [0, 0, zs], col, 0);
      }
      bx(-hw * 0.82, 0, hd, -hw * 0.05, Hw + 10, hd + 1.4, [214, 218, 222], 0);
      bx(-hw * 0.05, 0, hd - 0.5, hw * 0.82, Hw + 10, hd + 0.6, [40, 44, 50], 0);
      top = H;
      break;
    }
    case 'fbo': {
      // the airport office: glass along the front, a flat roof and a small control cab on top
      walls(hw, hd, 0, H, col, 1); flat(hw, hd, H, roof, 3);
      bx(-hw + 6, 6, hd, hw - 6, 22, hd + 1, [70, 100, 130], 3);
      bx(hw * 0.3, H, -18, hw * 0.3 + 36, H + 22, 18, GLASS, 3, 'b'); bx(hw * 0.3 - 3, H + 22, -21, hw * 0.3 + 39, H + 26, 21, roof, 0);
      post(-hw * 0.6, 0, 1, H, H + 30, [200, 200, 200]);
      fBoard(H - 6, hw * 1.5, 11);
      top = H + 30;
      break;
    }
    default: walls(hw, hd, 0, H, col, 1); flat(hw, hd, H, roof, 3); fBoard(H - 8, hw * 1.4, 14);
  }
  appendX(mb, L, b.x, b.y, b.a);
  return top;
}
function addBuilding(mb, b) {
  if (b.own) return b.H; // (drawn by its own code, with its rooms: OWN in 08dc_own.js)
  if (b.proto) return b.H * 1.4; // (the city's designed buildings are drawn as copies: 08k_bld_kit.js)
  if (b.lm) return addLandmark(mb, b);
  if (b.kind === 'leg') return 0;
  if (b.kind === 'fountain') { addFountain(mb, b); return 20; }
  const L = SCR.mb || (SCR.mb = new MeshB(512));
  const hw = b.hw, hd = b.hd, H = b.H, col = b.wallRGB, roof = b.roofRGB, info = (WIN_KIND[b.kind] || 0) + b.seed * 0.98;
  let top = H;
  if (b.kind === 'column') {
    // the Grand water tower, or the airport control tower with its glass cab
    L.cyl(0, 0, 0, hw * 0.55, H, 'y', 10, col, 0, true);
    if (b.tower) { L.cyl(0, H, 0, hw * 1.25, 22, 'y', 10, GLASS, 3, roof); L.cyl(0, H + 22, 0, hw * 1.3, 5, 'y', 10, roof, 0, true); top = H + 27; }
    else { L.cyl(0, H, 0, hw * 0.8, 8, 'y', 10, col, 0, true); L.box(-2, H + 8, -2, 2, H + 30, 2, [90, 90, 90], 0); top = H + 30; }
  } else if (b.kind === 'stadium') {
    // Busch Stadium: an open bowl of red seats round a green field
    const ih = hw - 80, id = hd - 70;
    prism(L, hw, hd, 0, H, col, info, null, H);
    const ring = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]], inn = [[-ih, -id], [ih, -id], [ih, id], [-ih, id]];
    for (let k = 0; k < 4; k++) { const a = ring[k], c = ring[(k + 1) % 4], ia = inn[k], ic = inn[(k + 1) % 4]; quadFacing(L, [a[0], H, a[1]], [c[0], H, c[1]], [ic[0], 14, ic[1]], [ia[0], 14, ia[1]], [0, 1, 0], [176, 44, 40], 0); }
    for (let k = 0; k < 4; k++) { const ia = inn[k], ic = inn[(k + 1) % 4]; quadFacing(L, [ia[0], 0, ia[1]], [ic[0], 0, ic[1]], [ic[0], 14, ic[1]], [ia[0], 14, ia[1]], [-(ia[0] + ic[0]), 0, -(ia[1] + ic[1])], [120, 122, 126], 0); }
    L.quad([-ih, 1, id], [ih, 1, id], [ih, 1, -id], [-ih, 1, -id], [86, 150, 70], 0);
    L.box(-ih * 0.35, 1.2, -id * 0.35, ih * 0.35, 1.6, id * 0.35, [196, 160, 110], 0, 'b');
    for (const sx of [-1, 1]) L.box(sx * hw * 0.8 - 6, H, -hd - 2, sx * hw * 0.8 + 6, H + 60, -hd + 10, [210, 210, 214], 0);
  } else if (b.ridge > 0) {
    // a house, farmhouse or barn: walls and a pitched roof along its longer side
    const r = b.ridge, rc = roof, rc2 = shadeRGB(roof, 0.85), gc = shadeRGB(col, 0.92), e = 5;
    prism(L, hw, hd, 0, H, col, info, null, H);
    if (hw >= hd) {
      quadFacing(L, [-hw - e, H - 3, hd + e], [hw + e, H - 3, hd + e], [hw + e, H + r, 0], [-hw - e, H + r, 0], [0, 1, 1], rc, 0);
      quadFacing(L, [hw + e, H - 3, -hd - e], [-hw - e, H - 3, -hd - e], [-hw - e, H + r, 0], [hw + e, H + r, 0], [0, 1, -1], rc2, 0);
      L.tri([-hw, H, -hd], [-hw, H, hd], [-hw, H + r, 0], gc, 1, [0, 0, 0, b.seed]); L.tri([hw, H, hd], [hw, H, -hd], [hw, H + r, 0], gc, 1, [0, 0, 0, b.seed]);
    } else {
      quadFacing(L, [hw + e, H - 3, hd + e], [hw + e, H - 3, -hd - e], [0, H + r, -hd - e], [0, H + r, hd + e], [1, 1, 0], rc, 0);
      quadFacing(L, [-hw - e, H - 3, -hd - e], [-hw - e, H - 3, hd + e], [0, H + r, hd + e], [0, H + r, -hd - e], [-1, 1, 0], rc2, 0);
      L.tri([hw, H, hd], [-hw, H, hd], [0, H + r, hd], gc, 1, [0, 0, 0, b.seed]); L.tri([-hw, H, -hd], [hw, H, -hd], [0, H + r, -hd], gc, 1, [0, 0, 0, b.seed]);
    }
    if (!b.barn) L.box(hw * 0.4 - 4, H, -4, hw * 0.4 + 4, H + r + 6, 4, [120, 96, 84], 0, 'b'); // chimney
    top = H + r;
  } else {
    // flat roofs: towers step back as they rise; most roofs get a parapet and some plant on top
    let y0 = 0, w = hw, d = hd;
    const tiers = b.tiers || 0;
    for (let t = 0; t <= tiers; t++) {
      const y1 = t === tiers ? H : y0 + (H - y0) * (t === 0 ? 0.55 : 0.6);
      prism(L, w, d, y0, y1, col, info, roof, H);
      if (t < tiers) { L.box(-w - 2, y1 - 3, -d - 2, w + 2, y1 + 0.4, d + 2, shadeRGB(col, 0.8), 0, 'b'); // (its top a hair over the roof, not in its plane)
        w *= 0.78; d *= 0.78; }
      y0 = y1;
    }
    if (b.kind !== 'terminal') for (const [x0, z0, x1, z1] of [[-w, -d, w, -d + 2], [-w, d - 2, w, d], [-w, -d, -w + 2, d], [w - 2, -d, w, d]]) L.box(x0, H, z0, x1, H + 3.5, z1, shadeRGB(col, 0.86), 0, 'b');
    for (const [lx, ly, sx, sy, h, c] of b.det) if (Math.abs(lx) + sx < w && Math.abs(ly) + sy < d) L.box(lx - sx / 2, H, ly - sy / 2, lx + sx / 2, H + h, ly + sy / 2, hex2rgb(c), 0, 'b');
    if (b.spire) { L.box(-6, H, -6, 6, H + 14, 6, [90, 96, 100], 0, 'b'); L.box(-1.5, H + 14, -1.5, 1.5, H + b.spire, 1.5, [210, 214, 218], 0, 'b'); top = H + b.spire; }
    if (b.kind === 'dome') { L.cyl(0, H, 0, Math.min(w, d) * 0.55, 18, 'y', 14, col, 0, false); L.ball(0, H + 18, 0, Math.min(w, d) * 0.55, Math.min(w, d) * 0.45, Math.min(w, d) * 0.55, roof, 0); top = H + 18 + Math.min(w, d) * 0.45; }
    if (b.kind === 'union') { L.box(-w + 8, H, -22, -w + 52, H + 110, 22, col, 0, 'b'); L.box(-w + 4, H + 110, -26, -w + 56, H + 116, 26, roof, 0); top = H + 116; }
    if (b.kind === 'hosp') { const c = [244, 244, 238]; L.box(-14, H + 0.6, -3, 14, H + 1.2, 3, [61, 143, 106], 0, 'b'); L.box(-14, H + 1.2, -16, -8, H + 1.8, 16, c, 0, 'b'); L.box(8, H + 1.2, -16, 14, H + 1.8, 16, c, 0, 'b'); L.box(-8, H + 1.2, -3, 8, H + 1.8, 3, c, 0, 'b'); }
    if (b.kind === 'police') L.box(-w + 6, H - 14, d, w - 6, H - 4, d + 1.5, [46, 59, 87], 0);
    if (b.tune) { L.box(-w + 6, H - 18, d, w - 6, H - 4, d + 2, [255, 122, 31], 16); L.box(-w + 6, H - 18, -d - 2, w - 6, H - 4, -d, [255, 122, 31], 16); }
    if (b.brewery) { L.cyl(w * 0.6, H, d * 0.3, 14, 70, 'y', 8, [150, 60, 44], 0, true); }
  }
  appendX(mb, L, b.x, b.y, b.a);
  return top;
}
// the Gateway Arch: a stainless steel catenary, triangular in section, thinner toward the top
function addArch(mb, A) {
  // the real curve (a weighted catenary, the centre line of the legs, in feet: y = 693.8597 - 68.7672 cosh(0.0100333 x)
  // across 598 ft, 625 ft at its top) scaled to A.span by A.h; each leg an equilateral triangle in section, 54 ft
  // a side at the ground narrowing to 17 ft at the top, its flat face outward and a corner pointing in
  const L = SCR.mb || (SCR.mb = new MeshB(512)), n = 96, steel = [218, 222, 226], steel2 = [184, 190, 196], k = A.h / 625.09;
  const pt = t => [t * A.span / 2, A.h * (693.8597 - 68.7672 * Math.cosh(3.00225 * t)) / 625.09];
  const sec = y => (17 + 37 * Math.max(0, 1 - y / A.h)) / 2 * k * 1.08;
  // the section at every point along the curve: its inward corner points toward the inside of the curve (picked
  // against a point far below the middle, so both legs agree and the section turns smoothly over the top)
  const ring = t => {
    const [x, y] = pt(t), a = pt(t - 0.002), e = pt(t + 0.002), dx = e[0] - a[0], dy = e[1] - a[1], l = Math.hypot(dx, dy) || 1;
    let nx = -dy / l, ny = dx / l; if (nx * -x + ny * (-A.h - y) < 0) { nx = -nx; ny = -ny; }
    const s = sec(y);
    return [[x - nx * s * 0.58, y - ny * s * 0.58, -s], [x - nx * s * 0.58, y - ny * s * 0.58, s], [x + nx * s * 1.15, y + ny * s * 1.15, 0]];
  };
  let R0 = ring(-1);
  for (let j = 1; j <= n; j++) {
    const R1 = ring(-1 + 2 * j / n);
    for (let f = 0; f < 3; f++) { const g = (f + 1) % 3; L.quad(R0[f], R0[g], R1[g], R1[f], f === 0 ? steel2 : steel, 17); L.quad(R0[g], R0[f], R1[f], R1[g], f === 0 ? steel2 : steel, 17); } // (mat 17: floodlit at night)
    R0 = R1;
  }
  appendX(mb, L, A.x, A.y, A.a);
}
// a steel through-arch bridge: two arched ribs either side of the highway, rising from the deck at each
// end to a high crown, cables hanging from them to the deck edge, cross bracing up top and piers at the ends
// ---------- the river bridges, each modelled after the real one ----------
// world.arches lists every interstate's river crossing (genWorld): pts the highway's middle line from just before one
// bank to just past the other, z its deck height there, half how far out the structure stands (the deck's outer
// edge plus a margin: 125 where the carriageways narrow to two lanes, A.narrow, 163 at three), off and cHalf each
// carriageway's offset from the middle line and its half width, dd the double-deck's per-point offsets and heights
// (Poplar Street), id which real bridge it is. BRIDGE[id] is that bridge's own model, in its own file (08bz_br_*.js):
//   build(mbs, cid, top, A)  draws it into the city's chunks (mbs[cid(x, y)] is the chunk at x, y; top[k] how high
//                            a chunk reaches, for culling: raise it for towers)
//   solids(W, A)             its solid parts, once the rivers' beds are known (bedAt): world.walls entries
//                            [ax, ay, bx, by, z0, h, r, 'pier'] for towers, piers and portals, and world.hgt raised over
//                            anything tall, so a plane flying into it crashes
// brAt(A) gives a sampler along the bridge: at(s) = [x, y, nx, ny, z, tx, ty] (a point on the middle line s along
// it, the normal to its right, the deck's height there, the way along), and L its length.
const BRIDGE = {};
function brAt(A) {
  const P = A.pts, c = cumLen(P), L = c[c.length - 1];
  const at = s => { let i = 0; while (i < c.length - 2 && c[i + 1] < s) i++; const t = clamp((s - c[i]) / ((c[i + 1] - c[i]) || 1), 0, 1), dx = P[i + 1][0] - P[i][0], dy = P[i + 1][1] - P[i][1], l = Math.hypot(dx, dy) || 1; return [P[i][0] + dx * t, P[i][1] + dy * t, -dy / l, dx / l, A.z[i] + (A.z[i + 1] - A.z[i]) * t, dx / l, dy / l]; };
  return { L, at, c };
}
function addArchBridge(mbs, cid, top, A) {
  const P = A.pts, c = cumLen(P), L = c[c.length - 1], rise = Math.min(240, L * 0.2), steel = [232, 234, 236], cable = [200, 204, 210];
  const N = Math.max(16, Math.round(L / 40)), at = s => { let i = 0; while (i < c.length - 2 && c[i + 1] < s) i++; const t = (s - c[i]) / ((c[i + 1] - c[i]) || 1), dx = P[i + 1][0] - P[i][0], dy = P[i + 1][1] - P[i][1], l = Math.hypot(dx, dy) || 1; return [P[i][0] + dx * t, P[i][1] + dy * t, -dy / l, dx / l, A.z[i] + (A.z[i + 1] - A.z[i]) * t]; };
  const rib = (k, sd) => { const q = at(L * k / N), u = k / N; return [q[0] + q[2] * A.half * sd, q[4] + 4 + rise * 4 * u * (1 - u), q[1] + q[3] * A.half * sd, q]; };
  for (const sd of [-1, 1]) for (let k = 0; k < N; k++) {
    const [x0, y0, z0, q0] = rib(k, sd), [x1, y1, z1] = rib(k + 1, sd), mb = mbs[cid(x0, z0)], w = 5, hh = 6;
    const nx = q0[2] * w, nz = q0[3] * w;
    // (corners in the same order as the walls' boxes, so the faces point outward)
    mb.hull([[x0 + nx, y0 - hh, z0 + nz], [x1 + nx, y1 - hh, z1 + nz], [x1 - nx, y1 - hh, z1 - nz], [x0 - nx, y0 - hh, z0 - nz]],
      [[x0 + nx, y0 + hh, z0 + nz], [x1 + nx, y1 + hh, z1 + nz], [x1 - nx, y1 + hh, z1 - nz], [x0 - nx, y0 + hh, z0 - nz]], [steel, steel, steel, steel, steel], [0, 0, 0, 0, 0]);
    // and its underside, seen from the deck
    quadFacing(mb, [x0 + nx, y0 - hh, z0 + nz], [x1 + nx, y1 - hh, z1 + nz], [x1 - nx, y1 - hh, z1 - nz], [x0 - nx, y0 - hh, z0 - nz], [0, -1, 0], shadeRGB(steel, 0.8), 0);
    // a hanger cable from the rib down to the deck
    if (k > 0 && y0 - q0[4] > 24) mb.box(x0 - 0.9, q0[4], z0 - 0.9, x0 + 0.9, y0 - hh, z0 + 0.9, cable, 0, 'tb');
    const k2 = cid(x0, z0); top[k2] = Math.max(top[k2], y0 + 10);
  }
  // cross bracing between the ribs, high enough above the traffic
  for (let k = 2; k < N - 1; k += 2) {
    const [xa, ya, za] = rib(k, -1), [xb, , zb] = rib(k, 1);
    if (ya - rib(k, -1)[3][4] < 120) continue;
    segBox(mbs[cid(xa, za)], xa, za, xb, zb, 2.5, ya - 3, ya + 3, steel);
  }
  // piers where the arch meets the deck at each end
  for (const k of [0, N]) for (const sd of [-1, 1]) { const [x, y, z, q] = rib(k, sd); mbs[cid(x, z)].box(x - 9, -10, z - 9, x + 9, q[4] + 8, z + 9, [196, 194, 188], 0, 'b'); }
}
// a cable-stayed bridge (A.style 'cable2': two H-shaped towers, a leg outside each side of the deck, the stays
// fanning down to the deck edges; 'cable1': one mast down the median, the stays in one plane down the middle)
function addCableBridge(mbs, cid, top, A) {
  const P = A.pts, c = cumLen(P), L = c[c.length - 1], CON = [206, 204, 198], STAY = [236, 238, 240];
  const at = s => { let i = 0; while (i < c.length - 2 && c[i + 1] < s) i++; const t = clamp((s - c[i]) / ((c[i + 1] - c[i]) || 1), 0, 1), dx = P[i + 1][0] - P[i][0], dy = P[i + 1][1] - P[i][1], l = Math.hypot(dx, dy) || 1; return [P[i][0] + dx * t, P[i][1] + dy * t, -dy / l, dx / l, A.z[i] + (A.z[i + 1] - A.z[i]) * t]; };
  // a stay: a thin square tube from a to b (x, height, y)
  const stay = (a, b) => { const r = 0.8, ring = p => [[p[0] - r, p[1] - r, p[2] - r], [p[0] + r, p[1] - r, p[2] - r], [p[0] + r, p[1] + r, p[2] + r], [p[0] - r, p[1] + r, p[2] + r]]; mbs[cid(a[0], a[2])].hull(ring(a), ring(b), [STAY, STAY, STAY, STAY, STAY], [0, 0, 0, 0, 0]); };
  const two = A.style === 'cable2', towers = two ? [0.27, 0.73] : [0.5], H = two ? 210 : 240, side = two ? L * 0.27 : L * 0.45, NS = two ? 9 : 12;
  for (const u of towers) {
    const s0 = L * u, q = at(s0), zd = q[4], k = cid(q[0], q[1]);
    top[k] = Math.max(top[k], zd + H + 20);
    const legs = two ? [-(A.half + 6), A.half + 6] : [0];
    for (const o of legs) {
      const x = q[0] + q[2] * o, y = q[1] + q[3] * o;
      // a leg, tapering a little as it rises
      mbs[k].hull([[x - 9, -14, y - 9], [x + 9, -14, y - 9], [x + 9, -14, y + 9], [x - 9, -14, y + 9]], [[x - 6, zd + H, y - 6], [x + 6, zd + H, y - 6], [x + 6, zd + H, y + 6], [x - 6, zd + H, y + 6]], [CON, CON, CON, CON, shadeRGB(CON, 1.08)], [0, 0, 0, 0, 0]);
      // the stays, from high on the leg down to the deck either way along it
      for (const dir of [-1, 1]) for (let j = 1; j <= NS; j++) {
        const d = at(clamp(s0 + dir * side * j / NS, 0, L)), lat = two ? o - Math.sign(o) * 12 : 0;
        stay([x, zd + H - 8 - j * (two ? 9 : 10), y], [d[0] + d[2] * lat, d[4] + 2, d[1] + d[3] * lat]);
      }
    }
    if (two) {
      // the cross beams: one under the deck, one at the top
      const a = [q[0] - q[2] * (A.half + 6), q[1] - q[3] * (A.half + 6)], b = [q[0] + q[2] * (A.half + 6), q[1] + q[3] * (A.half + 6)];
      segBox(mbs[k], a[0], a[1], b[0], b[1], 7, zd - 18, zd - 8, CON);
      segBox(mbs[k], a[0], a[1], b[0], b[1], 6, zd + H - 14, zd + H, CON);
    }
  }
}
// a sunken road: the road down in its cutting with a centre line, concrete walls up each side to a kerb just
// above the ground, and where it runs under a highway, the tunnel: walls up to a roof slab, with a headwall
// over each mouth (underRoof decides which pieces are roofed)
function addTrench(mbAt, e) {
  const P = e.pts, z = e.z, half = e.w / 2 + 4, Lft = offsetPoly(P, -half), Rgt = offsetPoly(P, half), Lo = offsetPoly(P, -half - 6), Ro = offsetPoly(P, half + 6);
  const ROAD = [58, 62, 68], CON = [150, 148, 140], KERB = [178, 176, 168], ROOF = [92, 92, 90], RT = e.kind === 'carriage' ? HW_RT : -12;
  // a highway in its dip under a main road is open all along, and has walls only where e.trWall says (none on
  // its median side, none where a ramp still runs beside it)
  const roofed = i => { const x = (P[i][0] + P[i + 1][0]) / 2, y = (P[i][1] + P[i + 1][1]) / 2; return e.kind === 'carriage' ? (z[i] < -20 || z[i + 1] < -20) && hwRoofAt(x, y) : e.kind !== 'ramp' && underRoof(x, y); };
  const wallOn = (side, i) => !e.trWall || e.trWall[side][i];
  for (let i = 0; i + 1 < P.length; i++) {
    if (z[i] >= -0.5 && z[i + 1] >= -0.5) continue;
    const mb = mbAt(P[i][0], P[i][1]), a = z[i], c = z[i + 1], roof = roofed(i), top0 = roof ? RT : 6, topOf = sd => roof || !e.trTop || e.trTop[sd][i] === null ? top0 : e.trTop[sd][i], inL = [P[i][0] - Lft[i][0], 0, P[i][1] - Lft[i][1]], inR = [P[i][0] - Rgt[i][0], 0, P[i][1] - Rgt[i][1]];
    // the road surface and its middle line
    quadFacing(mb, [Lft[i][0], a, Lft[i][1]], [Rgt[i][0], a, Rgt[i][1]], [Rgt[i + 1][0], c, Rgt[i + 1][1]], [Lft[i + 1][0], c, Lft[i + 1][1]], [0, 1, 0], ROAD, 0);
    // the walls, facing the road
    if (wallOn(-1, i)) quadFacing(mb, [Lft[i][0], a, Lft[i][1]], [Lft[i + 1][0], c, Lft[i + 1][1]], [Lft[i + 1][0], topOf(-1), Lft[i + 1][1]], [Lft[i][0], topOf(-1), Lft[i][1]], inL, CON, 0);
    if (wallOn(1, i)) quadFacing(mb, [Rgt[i][0], a, Rgt[i][1]], [Rgt[i + 1][0], c, Rgt[i + 1][1]], [Rgt[i + 1][0], topOf(1), Rgt[i + 1][1]], [Rgt[i][0], topOf(1), Rgt[i][1]], inR, CON, 0);
    if (roof) {
      // the tunnel roof, seen from inside
      quadFacing(mb, [Lft[i][0], RT, Lft[i][1]], [Rgt[i][0], RT, Rgt[i][1]], [Rgt[i + 1][0], RT, Rgt[i + 1][1]], [Lft[i + 1][0], RT, Lft[i + 1][1]], [0, -1, 0], ROOF, 0);
      // a highway tunnel is lit: a lamp on the roof over the middle of the lanes every so often
      if (e.kind === 'carriage' && i % 2 === 0) { const x = (P[i][0] + P[i + 1][0]) / 2, y = (P[i][1] + P[i + 1][1]) / 2; mb.box(x - 3, RT - 1.2, y - 3, x + 3, RT, y + 3, [255, 236, 190], 2); }
      // a headwall over a mouth: from the roof's underside up to the ground, facing out of the tunnel
      for (const [j, k, dir] of [[i, i - 1, -1], [i + 1, i + 1, 1]]) {
        if (k < 0 || k + 1 >= P.length || roofed(k)) continue;
        const out = [(P[i + 1][0] - P[i][0]) * dir, 0, (P[i + 1][1] - P[i][1]) * dir];
        const hw = e.kind === 'carriage' ? 5 : 0.5; // a highway's portal stands a little proud of the ground
        quadFacing(mb, [Lft[j][0], RT, Lft[j][1]], [Rgt[j][0], RT, Rgt[j][1]], [Rgt[j][0], hw, Rgt[j][1]], [Lft[j][0], hw, Lft[j][1]], out, KERB, 0);
      }
    } else {
      // kerbs along the top of an open cutting: their top and outer face, covering the edge of the hole in the ground
      for (const [I, O, sd] of [[Lft, Lo, -1], [Rgt, Ro, 1]]) {
        if (!wallOn(sd, i) || topOf(sd) !== 6) continue; // (no kerb under a road crossing over)
        quadFacing(mb, [I[i][0], 6, I[i][1]], [O[i][0], 6, O[i][1]], [O[i + 1][0], 6, O[i + 1][1]], [I[i + 1][0], 6, I[i + 1][1]], [0, 1, 0], KERB, 0);
        quadFacing(mb, [O[i][0], 0, O[i][1]], [O[i + 1][0], 0, O[i + 1][1]], [O[i + 1][0], 6, O[i + 1][1]], [O[i][0], 6, O[i][1]], [O[i][0] - I[i][0], 0, O[i][1] - I[i][1]], KERB, 0);
      }
    }
  }
  addRoadMarks(mbAt, e, i => z[i] < -0.5 || z[i + 1] < -0.5);
}
// the lines painted on a road, just as drawGroundStatic paints them on the ground (08c_ground.js): offset
// from the middle, colour, width, dashes [on, off] if dashed, and for a ramp the bare stretch at each end
function roadMarks(e) {
  const W = [236, 236, 228], Y = [226, 181, 58], out = [];
  if (e.kind === 'carriage' && e.tpS && e.fl) {
    // narrowing to two lanes over a river bridge (02b_city.js): the edge line on the middle's side runs straight on,
    // the lane lines too, and the outer edge line slides in over the lane that ends (offs: per point)
    const half = e.lanes * e.laneW / 2, S = e.tpS, F = e.fl;
    out.push({ offs: F.map(f => -(half + f)), c: Y, w: 2.5 }, { offs: F.map(f => half + f), c: W, w: 2.5 });
    for (let k = 1; k <= e.lanes; k++) out.push({ offs: F.map(f => -S * (half + f) + S * k * e.laneW), c: W, w: 2.5, dash: [24, 30], when: k === e.lanes ? i => F[i] > 0.5 || F[i + 1] > 0.5 : null });
  } else if (e.kind === 'carriage' || e.kind === 'ramp') {
    const half = e.lanes * e.laneW / 2, trim = e.kind === 'ramp' ? [220, 120] : null;
    out.push({ off: -half, c: Y, w: 2.5, trim }, { off: half, c: W, w: 2.5, trim });
    for (let k = 1; k < e.lanes; k++) out.push({ off: -half + k * e.laneW, c: W, w: 2.5, dash: [24, 30], trim });
  } else if (e.kind === 'rural') out.push({ off: 0, c: Y, w: 2, dash: [18, 22] });
  else if (e.kind === 'local') out.push({ off: 0, c: Y, w: 2, dash: [14, 18] });
  else {
    const m = e.median / 2;
    out.push({ off: -m - 2.2, c: Y, w: 2 }, { off: m + 2.2, c: Y, w: 2 });
    for (let k = 1; k < e.lanes; k++) for (const sd of [-1, 1]) out.push({ off: sd * (m + k * e.laneW), c: W, w: 2, dash: [16, 18] });
  }
  return out;
}
// paints those lines on the pieces of a road that want(i) picks (its raised or sunken pieces): thin strips
// just above the surface, the dashes measured along the whole road so they line up with the ground's
function addRoadMarks(mbAt, e, want) {
  const P = e.pts, Z = e.z, n = P.length, cum = [0];
  for (let i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const L = cum[n - 1];
  for (const m of roadMarks(e)) {
    const O = m.offs ? offsetPolyV(P, m.offs) : offsetPoly(P, m.off), a0 = m.trim ? m.trim[0] : 0, a1 = m.trim ? L - m.trim[1] : L;
    for (let i = 0; i + 1 < n; i++) {
      if (!want(i) || (m.when && !m.when(i))) continue;
      const s0 = Math.max(cum[i], a0), s1 = Math.min(cum[i + 1], a1);
      if (s1 <= s0) continue;
      const seg = (cum[i + 1] - cum[i]) || 1, dx = O[i + 1][0] - O[i][0], dy = O[i + 1][1] - O[i][1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * m.w / 2, ny = dx / l * m.w / 2;
      const put = (sa, sb) => {
        const ta = (sa - cum[i]) / seg, tb = (sb - cum[i]) / seg, ax = O[i][0] + dx * ta, ay = O[i][1] + dy * ta, bx = O[i][0] + dx * tb, by = O[i][1] + dy * tb;
        const za = Z[i] + (Z[i + 1] - Z[i]) * ta + 0.25, zb = Z[i] + (Z[i + 1] - Z[i]) * tb + 0.25;
        quadFacing(mbAt(ax, ay), [ax - nx, za, ay - ny], [bx - nx, zb, by - ny], [bx + nx, zb, by + ny], [ax + nx, za, ay + ny], [0, 1, 0], m.c, 0);
      };
      if (!m.dash) put(s0, s1);
      else { const per = m.dash[0] + m.dash[1]; for (let st = Math.floor(s0 / per) * per; st < s1; st += per) { const a = Math.max(st, s0), b = Math.min(st + m.dash[0], s1); if (b > a) put(a, b); } }
    }
  }
}
// raised roads: the deck itself, its edges and underside, and the painted lines
function addDeck(mbAt, e) {
  const P = e.pts, z = e.z, half = P.map((p, i) => e.w / 2 + 4 + (e.fl ? e.fl[i] : 0)), RD = e.hwy || e.kind === 'ramp' ? [51, 55, 61] : [58, 62, 68];
  const Lft = offsetPolyV(P, half.map(h => -h)), Rgt = offsetPolyV(P, half);
  for (let i = 0; i + 1 < P.length; i++) {
    if (z[i] <= 0.5 && z[i + 1] <= 0.5) continue;
    if (e.ovl && e.ovl[i]) continue; // lying on the carriageway's deck: that surface carries through (genWorld)
    const mb = mbAt(P[i][0], P[i][1]), a = z[i], c = z[i + 1];
    quadFacing(mb, [Lft[i][0], a, Lft[i][1]], [Rgt[i][0], a, Rgt[i][1]], [Rgt[i + 1][0], c, Rgt[i + 1][1]], [Lft[i + 1][0], c, Lft[i + 1][1]], [0, 1, 0], RD, 0);
    quadFacing(mb, [Lft[i][0], a, Lft[i][1]], [Lft[i + 1][0], c, Lft[i + 1][1]], [Lft[i + 1][0], c - 8, Lft[i + 1][1]], [Lft[i][0], a - 8, Lft[i][1]], [Lft[i][0] - P[i][0], 0, Lft[i][1] - P[i][1]], [150, 150, 144], 0);
    quadFacing(mb, [Rgt[i][0], a, Rgt[i][1]], [Rgt[i + 1][0], c, Rgt[i + 1][1]], [Rgt[i + 1][0], c - 8, Rgt[i + 1][1]], [Rgt[i][0], a - 8, Rgt[i][1]], [Rgt[i][0] - P[i][0], 0, Rgt[i][1] - P[i][1]], [150, 150, 144], 0);
    quadFacing(mb, [Lft[i][0], a - 8, Lft[i][1]], [Rgt[i][0], a - 8, Rgt[i][1]], [Rgt[i + 1][0], c - 8, Rgt[i + 1][1]], [Lft[i + 1][0], c - 8, Lft[i + 1][1]], [0, -1, 0], [120, 120, 116], 0);
  }
  addRoadMarks(mbAt, e, i => (z[i] > 0.5 || z[i + 1] > 0.5) && !(e.ovl && e.ovl[i]));
  if (e.fill) addFill(mbAt, e, Lft, Rgt);
}
// what a low deck stands on (e.fill, worked out in genWorld): 1 a grassy embankment sloping out to its toe
// (e.fillW further out each side), 2 concrete walls straight down from the deck's edge; and where a run of fill
// stops short of the ground, a concrete abutment wall across its end
const FILL_COL = { grass: [78, 116, 58], toe: [72, 108, 54], wall: [178, 174, 164], abut: [168, 164, 154] };
// a real bridge's steel is painted (part kind 14): the buildings' materials (08a_surf.js) would otherwise guess
// concrete or stone from its grey. Every plain part a bridge's model added is steel unless it is concrete's warm
// grey (red at least 8 over blue, as every bridge file's concrete is); n0 each chunk's vertex count before it
function bridgePaint(mbs, n0) {
  mbs.forEach((mb, k) => {
    for (let v = n0[k]; v < mb.n; v++) { const ob = v * 44; if (mb.b[ob + 15] || mb.u[ob + 19] > 1) continue; if (mb.u[ob + 16] - mb.u[ob + 18] < 8) mb.b[ob + 15] = 14; }
  });
}
function addFill(mbAt, e, Lft, Rgt) {
  const P = e.pts, z = e.z, n = P.length, F = e.fill, Wd = e.fillW;
  const nrm = i => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
  const toe = (E, i, sd) => { const m = nrm(i); return [E[i][0] + m[0] * sd * Wd[i], E[i][1] + m[1] * sd * Wd[i]]; };
  const foot = q => Math.min(-1, bedAt(q[0], q[1]) - 1); // (down a river's bank, the fill goes down with it, 02c_river.js)
  for (let i = 0; i + 1 < n; i++) {
    if (!F[i] || !F[i + 1]) continue;
    const mb = mbAt(P[i][0], P[i][1]), a = z[i], c = z[i + 1];
    for (const [E, sd] of [[Lft, -1], [Rgt, 1]]) {
      const m = nrm(i);
      if (F[i] === 2) quadFacing(mb, [E[i][0], a - 8, E[i][1]], [E[i + 1][0], c - 8, E[i + 1][1]], [E[i + 1][0], foot(E[i + 1]), E[i + 1][1]], [E[i][0], foot(E[i]), E[i][1]], [m[0] * sd, 0, m[1] * sd], FILL_COL.wall, 0);
      else {
        const t0 = toe(E, i, sd), t1 = toe(E, i + 1, sd);
        quadFacing(mb, [E[i][0], a - 2, E[i][1]], [E[i + 1][0], c - 2, E[i + 1][1]], [t1[0], foot(t1), t1[1]], [t0[0], foot(t0), t0[1]], [m[0] * sd, 0.7, m[1] * sd], (i >> 1) % 2 ? FILL_COL.grass : FILL_COL.toe, 0);
      }
    }
  }
  for (let i = 0; i < n; i++) {
    if (!F[i] || z[i] < 4) continue;
    for (const [j, dir] of [[i - 1, -1], [i + 1, 1]]) {
      if (j < 0 || j >= n || F[j]) continue;
      const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], out = [(b[0] - a[0]) * dir, 0, (b[1] - a[1]) * dir];
      const L0 = toe(Lft, i, -1), R0 = toe(Rgt, i, 1), top = z[i] - (F[i] === 2 ? 8 : 2);
      quadFacing(mbAt(P[i][0], P[i][1]), [L0[0], foot(L0), L0[1]], [R0[0], foot(R0), R0[1]], [Rgt[i][0], top, Rgt[i][1]], [Lft[i][0], top, Lft[i][1]], out, FILL_COL.abut, 0);
    }
  }
}
// Trees and street lamps are drawn as instances: one model each, placed thousands of times by the GPU.
// Models are built at a reference size at the origin; each instance has a position, a turn, a size and a leaf colour.
const PROPS = { kinds: ['treeA', 'treeB', 'palm', 'lamp', 'oak', 'pine', 'bush', 'rock'], all: {}, vis: null };
function buildTreeMesh(variant, inst) {
  const mb = new MeshB(200); mb.inst = inst;
  const cy = 48, R = 15.6, A = [0, 0, 1.1, 0];
  mb.cyl(0, 0, 0, 2.3, cy - R * 0.4, 'y', 5, [107, 79, 42], 0);
  const mid = [205, 205, 205], lt = [255, 255, 255], dk = [168, 168, 168];
  if (variant === 0) {
    mb.ball(0, cy, 0, R, R * 0.86, R, mid, 14, A, 0.25);
    mb.ball(-R * 0.3, cy + R * 0.32, -R * 0.2, R * 0.66, R * 0.6, R * 0.66, lt, 14, A, 0.2);
    mb.ball(R * 0.38, cy - R * 0.2, R * 0.28, R * 0.62, R * 0.55, R * 0.62, dk, 14, A, 0.2);
  } else {
    mb.ball(0, cy - R * 0.1, 0, R * 1.05, R * 0.72, R * 1.05, dk, 14, A, 0.3);
    mb.ball(R * 0.15, cy + R * 0.35, -R * 0.1, R * 0.75, R * 0.7, R * 0.75, mid, 14, A, 0.25);
    mb.ball(-R * 0.25, cy + R * 0.7, R * 0.15, R * 0.45, R * 0.42, R * 0.45, lt, 14, A, 0.2);
  }
  return mb.upload();
}
// a big spreading broadleaf for woods and parks: a thick trunk and a wide crown of overlapping lobes
// (reference crown radius 34, height about 80)
function buildOakMesh(inst) {
  const mb = new MeshB(300); mb.inst = inst;
  const A = [0, 0, 0.8, 0], mid = [205, 205, 205], lt = [255, 255, 255], dk = [160, 160, 160];
  mb.cyl(0, 0, 0, 4.2, 46, 'y', 6, [96, 70, 40], 0);
  for (const [a, h] of [[0.4, 34], [2.5, 38], [4.4, 32]]) mb.box(Math.cos(a) * 6 - 1.6, h, Math.sin(a) * 6 - 1.6, Math.cos(a) * 6 + 1.6, h + 12, Math.sin(a) * 6 + 1.6, [96, 70, 40], 0);
  mb.ball(0, 58, 0, 28, 20, 28, dk, 14, A, 0.3);
  for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + 0.3, r = 20 + (k % 2) * 5; mb.ball(Math.cos(a) * r, 52 + (k % 3) * 6, Math.sin(a) * r, 16 + (k % 2) * 3, 13, 16 + (k % 2) * 3, k % 2 ? mid : dk, 14, A, 0.3); }
  mb.ball(-4, 72, 3, 20, 13, 20, lt, 14, A, 0.25); mb.ball(8, 66, -8, 14, 10, 14, mid, 14, A, 0.25);
  return mb.upload();
}
// a tall pine: a slim trunk under stacked cones of needles (reference radius 24, height 112)
function buildPineMesh(inst) {
  const mb = new MeshB(300); mb.inst = inst;
  const A = [0, 0, 0.6, 0];
  mb.cyl(0, 0, 0, 2.6, 34, 'y', 5, [88, 62, 38], 0);
  const cone = (y0, y1, r, c) => {
    for (let k = 0; k < 8; k++) {
      const a0 = k / 8 * TAU, a1 = (k + 1) / 8 * TAU, p0 = [Math.cos(a0) * r, y0, Math.sin(a0) * r], p1 = [Math.cos(a1) * r, y0, Math.sin(a1) * r], t = [0, y1, 0];
      const am = (a0 + a1) / 2, out = [Math.cos(am), 0.5, Math.sin(am)];
      const nx = (p1[1] - p0[1]) * (t[2] - p0[2]) - (p1[2] - p0[2]) * (t[1] - p0[1]), ny = (p1[2] - p0[2]) * (t[0] - p0[0]) - (p1[0] - p0[0]) * (t[2] - p0[2]), nz = (p1[0] - p0[0]) * (t[1] - p0[1]) - (p1[1] - p0[1]) * (t[0] - p0[0]);
      if (nx * out[0] + ny * out[1] + nz * out[2] >= 0) mb.tri(p0, p1, t, k % 2 ? c : shadeRGB(c, 0.9), 14, A); else mb.tri(p0, t, p1, k % 2 ? c : shadeRGB(c, 0.9), 14, A);
      // the underside of each tier, so it is not see-through from below
      mb.tri(p1, p0, [0, y0 + 2, 0], shadeRGB(c, 0.6), 14, A); mb.tri(p0, p1, [0, y0 + 2, 0], shadeRGB(c, 0.6), 14, A);
    }
  };
  cone(18, 62, 24, [170, 170, 170]); cone(40, 82, 19, [205, 205, 205]); cone(60, 100, 14, [225, 225, 225]); cone(80, 114, 8, [255, 255, 255]);
  return mb.upload();
}
function buildPalmMesh(inst) {
  const mb = new MeshB(200); mb.inst = inst;
  const cy = 74, R = 19.5, lean = 3.5, segs = 4;
  for (let k = 0; k < segs; k++) {
    // a slim leaning trunk in rings
    const f0 = k / segs, f1 = (k + 1) / segs, o0 = lean * f0 * f0, o1 = lean * f1 * f1, c = k % 2 ? [139, 111, 71] : [120, 95, 60];
    mb.hull([[-1.9 + o0, cy * f0, 1.9], [1.9 + o0, cy * f0, 1.9], [1.9 + o0, cy * f0, -1.9], [-1.9 + o0, cy * f0, -1.9]],
      [[-1.7 + o1, cy * f1, 1.7], [1.7 + o1, cy * f1, 1.7], [1.7 + o1, cy * f1, -1.7], [-1.7 + o1, cy * f1, -1.7]], [c, c, c, c, c], [0, 0, 0, 0, 0]);
  }
  const A = [0, 0, 1.2, 0];
  for (let k = 0; k < 9; k++) {
    // each frond is a thin diamond drooping from the crown to its tip, with both sides drawn
    const a = k / 9 * TAU, ca = Math.cos(a), sa = Math.sin(a), px = -sa * 3.4, pz = ca * 3.4;
    const top = [lean, cy + 1, 0], tip = [lean + ca * R * 1.9, cy - 9, sa * R * 1.9];
    const lf = [lean + ca * 14 + px, cy + 4, sa * 14 + pz], rt = [lean + ca * 14 - px, cy + 4, sa * 14 - pz];
    const col = k % 2 ? [255, 255, 255] : [204, 230, 230];
    mb.tri(top, lf, tip, col, 14, A); mb.tri(top, tip, rt, col, 14, A);
    mb.tri(top, tip, lf, col, 14, A); mb.tri(top, rt, tip, col, 14, A);
  }
  return mb.upload();
}
function buildLampMesh(inst) {
  const mb = new MeshB(80); mb.inst = inst;
  mb.box(-1, 0, -1, 1, 60, 1, POLE, 0, 'tb');
  mb.box(-4.2, 60, -4.2, 4.2, 63, 4.2, POLE, 0);
  mb.box(-3.4, 58, -3.4, 3.4, 60, 3.4, [239, 230, 196], 2, 't', 5); // (the lamp's glass takes its colour, iC: sodium, white, or out)
  return mb.upload();
}
// fills the instance lists: x, height, y, turn | width scale, height scale, 0, 0 | leaf colour, and a radius for culling
// a street lamp's light: orange sodium in the older city and the Metro East, LED white downtown, in Clayton, on the
// commercial strips and in the newer suburbs, warm white between; many out in north city and East St. Louis, a few
// failing ones flickering there (l.c colour, l.off out, l.fl flickers)
const LAMP_LOOK = { downtown: ['led', 0.01, 0], clayton: ['led', 0.01, 0], strip: ['led', 0.03, 0], westcounty: ['led', 0.02, 0], wildwood: ['warm', 0.05, 0],
  midtown: ['warm', 0.04, 0.01], innerring: ['warm', 0.03, 0], southcounty: ['warm', 0.03, 0], northcounty: ['sodium', 0.08, 0.02], southcity: ['sodium', 0.05, 0.01],
  hill: ['sodium', 0.03, 0], northcity: ['sodium', 0.38, 0.07], metroeast: ['sodium', 0.3, 0.05], industrial: ['sodium', 0.15, 0.03] };
const LAMP_COL = { sodium: [1.0, 0.6, 0.26], led: [0.92, 0.94, 1.0], warm: [1.0, 0.82, 0.58] };
function lampLook(l) {
  if (l.c) return;
  const ar = world.areaAt ? world.areaAt(l.x, l.y) : null, L = LAMP_LOOK[ar] || ['sodium', 0.02, 0], h = hash2(l.x * 0.13, l.y * 0.17), h2 = hash2(l.y * 0.11, l.x * 0.19);
  l.c = LAMP_COL[L[0]]; l.off = h < L[1]; l.fl = !l.off && h2 < L[2];
}
function buildProps() {
  const lists = { treeA: [], treeB: [], palm: [], lamp: [], oak: [], pine: [], bush: [], rock: [] };
  // the brush and rocks of the open grass (fillGrass, 08zr_scatter.js): leaves tinted per bush like the trees'
  for (const s of world.scatter || []) {
    if (s.k === 'bush') lists.bush.push([s.x, 0, s.y, s.a, s.s, s.s * (0.85 + 0.3 * hash2(s.x, s.y)), 0, 0, s.c[0] / 255, s.c[1] / 255, s.c[2] / 255, 24]);
    else lists.rock.push([s.x, 0, s.y, s.a, s.s, s.s * (0.8 + 0.4 * hash2(s.y, s.x)), 0, 0, 1, 1, 1, 16]);
  }
  for (const t of world.trees) {
    const turn = hash2(t.x * 0.7, t.y * 1.3) * TAU;
    if (t.palm) { lists.palm.push([t.x, 0, t.y, turn, t.r / 15, 1, 0, 0, 0.31, 0.6, 0.25, 95]); continue; }
    if (t.kind === 'oak' || t.kind === 'pine') {
      const C = TREE_COLS[t.v] || TREE_COLS[0], k = 0.9 + hash2(t.x, t.y) * 0.18, pine = t.kind === 'pine';
      lists[t.kind].push([t.x, 0, t.y, turn, t.r / (pine ? 24 : 34), t.h / (pine ? 112 : 80), 0, 0, C[2][0] / 255 * k, C[2][1] / 255 * k, C[2][2] / 255 * k, t.r + t.h * 0.6]);
      continue;
    }
    const C = TREE_COLS[t.v] || TREE_COLS[0], v = hash2(t.y, t.x) < 0.5 ? 'treeA' : 'treeB', k = 0.92 + hash2(t.x, t.y) * 0.16;
    lists[v].push([t.x, 0, t.y, turn, t.r / 12, t.h / 31, 0, 0, C[2][0] / 255 * k, C[2][1] / 255 * k, C[2][2] / 255 * k, t.r * 2 + 50]);
  }
  // each street lamp's light by the area it stands in (lampLook): the colour of its glass, or dark when out
  for (const l of world.lamps) { lampLook(l); const c = l.off ? [0.16, 0.16, 0.16] : l.c; lists.lamp.push([l.x, 0, l.y, 0, 1, 1, 0, 0, c[0], c[1], c[2], 66]); }
  let most = 0;
  const cid = r => clamp(Math.floor(r[2] / CH), 0, NCH - 1) * NCH + clamp(Math.floor(r[0] / CH), 0, NCH - 1);
  for (const k of PROPS.kinds) {
    // sorted by chunk, with each chunk's first index and count, so drawing only scans nearby chunks
    const L = lists[k].sort((a, b) => cid(a) - cid(b)), data = new Float32Array(L.length * 12), ranges = new Int32Array(NCH * NCH * 2);
    L.forEach((r, n) => { data.set(r, n * 12); const c = cid(r); if (!ranges[c * 2 + 1]) ranges[c * 2] = n; ranges[c * 2 + 1]++; });
    PROPS.ranges = PROPS.ranges || {}; PROPS.ranges[k] = ranges;
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, Math.max(44, L.length * 44), gl.DYNAMIC_DRAW);
    PROPS.all[k] = { data, n: L.length, buf, mesh: null };
    most = Math.max(most, L.length);
  }
  PROPS.vis = new Float32Array(most * 11);
  PROPS.all.treeA.mesh = buildTreeMesh(0, PROPS.all.treeA.buf); PROPS.all.treeB.mesh = buildTreeMesh(1, PROPS.all.treeB.buf);
  PROPS.all.palm.mesh = buildPalmMesh(PROPS.all.palm.buf); PROPS.all.lamp.mesh = buildLampMesh(PROPS.all.lamp.buf);
  PROPS.all.oak.mesh = buildOakMesh(PROPS.all.oak.buf); PROPS.all.pine.mesh = buildPineMesh(PROPS.all.pine.buf);
  PROPS.all.bush.mesh = buildBushMesh(PROPS.all.bush.buf); PROPS.all.rock.mesh = buildRockMesh(PROPS.all.rock.buf);
}
// a green exit sign on a gantry over the highway, its face lettered from the sign texture.
// g: x, y the middle of the carriageway, dx, dy the way traffic goes, len the span
function addSign(mb, g, slot) {
  // like the traffic signal masts: one pole on the right-hand shoulder, an arm reaching out over the lanes
  // and the green board hanging from the arm on two brackets, facing the traffic that comes toward it
  const ax = [-g.dy, g.dx], nx = -g.dx, nz = -g.dy, G = [31, 107, 69], PC = [58, 62, 68], z0 = g.z || 0, th = 1.2;
  const bw = Math.min(g.len * 0.82, 120), half = bw / 2, y0b = z0 + 74, y1b = z0 + 104, armY = z0 + 112;
  const po = g.inCut ? g.len / 2 + 2 : g.len / 2 + 16, px = g.x + ax[0] * po, pz = g.y + ax[1] * po; // (in a cut, just inside its wall)
  mb.cyl(px, z0, pz, 2.6, armY + 4 - z0, 'y', 8, PC, 0, true);
  const ex = g.x - ax[0] * (half + 8), ez = g.y - ax[1] * (half + 8);
  segBox(mb, px, pz, ex, ez, 1.7, armY, armY + 4, PC);
  for (const s2 of [-0.7, 0.7]) { const bx = g.x + ax[0] * half * s2, bz = g.y + ax[1] * half * s2; mb.box(bx - 0.8, y1b, bz - 0.8, bx + 0.8, armY, bz + 0.8, PC, 0, 'tb'); }
  const L = [g.x - ax[0] * half, g.y - ax[1] * half], Rr = [g.x + ax[0] * half, g.y + ax[1] * half];
  const lft = (-nz) * ax[0] + nx * ax[1] > 0 ? Rr : L, rgt = lft === Rr ? L : Rr, fx = nx * th, fz = nz * th;
  const u0 = (slot % 4) / 4 + 0.002, u1 = (slot % 4 + 1) / 4 - 0.002, v0 = Math.floor(slot / 4) / 32 + 0.0005, v1 = (Math.floor(slot / 4) + 1) / 32 - 0.0005;
  const P = (p, y, o) => [p[0] + fx * o, y, p[1] + fz * o];
  quadFacing(mb, P(lft, y0b, 1), P(rgt, y0b, 1), P(rgt, y1b, 1), P(lft, y1b, 1), [nx, 0, nz], [255, 255, 255], slot < 32 ? 15 : 0, null, [u0, v1, u1, v1, u1, v0, u0, v0]);
  quadFacing(mb, P(rgt, y0b, -1), P(lft, y0b, -1), P(lft, y1b, -1), P(rgt, y1b, -1), [-nx, 0, -nz], G, 0);
  quadFacing(mb, P(lft, y1b, 1), P(rgt, y1b, 1), P(rgt, y1b, -1), P(lft, y1b, -1), [0, 1, 0], G, 0);
  quadFacing(mb, P(lft, y0b, -1), P(rgt, y0b, -1), P(rgt, y0b, 1), P(lft, y0b, 1), [0, -1, 0], G, 0);
  for (const e of [lft, rgt]) quadFacing(mb, P(e, y0b, 1), P(e, y0b, -1), P(e, y1b, -1), P(e, y1b, 1), [e[0] - g.x, 0, e[1] - g.y], G, 0);
}
function addFountain(mb, b) {
  const cx = b.cx, cz = b.cy, stone = [195, 186, 168], rim = [215, 207, 190];
  mb.cyl(cx, 0, cz, 31, 9, 'y', 22, stone, 0);
  for (let k = 0; k < 22; k++) {
    const a0 = k / 22 * TAU, a1 = (k + 1) / 22 * TAU, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
    quadFacing(mb, [cx + c0 * 25, 9, cz + s0 * 25], [cx + c1 * 25, 9, cz + s1 * 25], [cx + c1 * 31, 9, cz + s1 * 31], [cx + c0 * 31, 9, cz + s0 * 31], [0, 1, 0], rim, 0);
    quadFacing(mb, [cx + c0 * 25, 9, cz + s0 * 25], [cx + c1 * 25, 9, cz + s1 * 25], [cx + c1 * 25, 6, cz + s1 * 25], [cx + c0 * 25, 6, cz + s0 * 25], [-c0, 0, -s0], stone, 0);
    quadFacing(mb, [cx, 6.2, cz], [cx + c0 * 25, 6.2, cz + s0 * 25], [cx + c1 * 25, 6.2, cz + s1 * 25], [cx, 6.2, cz], [0, 1, 0], [74, 168, 196], 13, [cx, cz, 0, 0]);
  }
  mb.cyl(cx, 6, cz, 4, 14, 'y', 10, rim, 0);
  mb.ball(cx, 21, cz, 7, 2.5, 7, rim, 0);
  mb.ball(cx, 24, cz, 2.6, 3.4, 2.6, [232, 246, 250], 13, [cx, cz, 0, 0]);
}
const WALL_COL = { jersey: [207, 204, 194], rail: [169, 175, 180], parapet: [196, 193, 184], bridge: [214, 211, 202] };
function buildCity() {
  const Wd = world, N = NCH * NCH;
  const mbs = Array.from({ length: N }, () => new MeshB(2048));
  const top = new Float32Array(N).fill(40);
  const cid = (x, y) => clamp(Math.floor(y / CH), 0, NCH - 1) * NCH + clamp(Math.floor(x / CH), 0, NCH - 1);
  for (const b of Wd.buildings) {
    const k = cid(b.x, b.y), mb = mbs[k], n0 = mb.n;
    top[k] = Math.max(top[k], addBuilding(mb, b) || 0);
    // (a building's parts are part kind 12, so a nuke's shockwave knows what to bring down: GLSL_NK in 08_gl.js;
    // its turning parts keep their own kinds)
    for (let i = n0; i < mb.n; i++) { const o = i * 44 + 15, rk = mb.b[o]; if (rk === 0 || (rk >= 5 && rk <= 7)) mb.b[o] = 12; }
  }
  if (Wd.arch) { const k = cid(Wd.arch.x, Wd.arch.y); addArch(mbs[k], Wd.arch); top[k] = Math.max(top[k], Wd.arch.h + 20); }
  civicCity(mbs, cid, top); // bus stop shelters (08y_transit.js)
  // barriers, parapets and railings: each run is one smooth strip. Its two faces follow the line with
  // mitred corners and its top slopes with the road, so curves and ramps have no steps.
  for (const run of Wd.wallRuns) {
    const { pts, z, h, r, kind } = run, col = WALL_COL[kind] || WALL_COL.rail, topC = shadeRGB(col, 1.08), sideC = shadeRGB(col, 0.94);
    const L = offsetPoly(pts, -r), Rr = offsetPoly(pts, r), n = pts.length;
    const V = (q, i, top) => [q[i][0], z[i] + (top ? h : 0), q[i][1]];
    for (let i = 0; i + 1 < n; i++) {
      const mb = mbs[cid((pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2)];
      const dx = pts[i + 1][0] - pts[i][0], dz = pts[i + 1][1] - pts[i][1], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l;
      quadFacing(mb, V(L, i, 1), V(L, i + 1, 1), V(Rr, i + 1, 1), V(Rr, i, 1), [0, 1, 0], topC, 0);
      quadFacing(mb, V(Rr, i, 0), V(Rr, i + 1, 0), V(Rr, i + 1, 1), V(Rr, i, 1), [nx, 0, nz], col, 0);
      quadFacing(mb, V(L, i, 0), V(L, i + 1, 0), V(L, i + 1, 1), V(L, i, 1), [-nx, 0, -nz], sideC, 0);
    }
    for (const [i, j] of [[0, 1], [n - 1, n - 2]]) {
      const mb = mbs[cid(pts[i][0], pts[i][1])], dx = pts[i][0] - pts[j][0], dz = pts[i][1] - pts[j][1];
      quadFacing(mb, V(L, i, 0), V(Rr, i, 0), V(Rr, i, 1), V(L, i, 1), [dx, 0, dz], sideC, 0);
    }
  }
  // (a bridge with its own model draws itself, BRIDGE; the rest are the plain arch or cable-stayed ones)
  for (const A of Wd.arches || []) {
    const B = A.id && BRIDGE[A.id];
    if (B && B.build) {
      const n0 = mbs.map(mb => mb.n);
      try { B.build(mbs, cid, top, A); } catch (err) { console.error('bridge model failed:', A.id, err); addArchBridge(mbs, cid, top, A); continue; }
      bridgePaint(mbs, n0);
    } else (A.style && A.style !== 'arch' ? addCableBridge : addArchBridge)(mbs, cid, top, A);
  }
  // each piece of a deck or a sunken road goes in the chunk it is in, so long ones are not culled with a far chunk
  const mbAt = (x, y) => { const k = cid(x, y); top[k] = Math.max(top[k], 60); return mbs[k]; };
  for (const e of Wd.edges) if (e.z) { addDeck(mbAt, e); if (e.z.some(v => v < -0.5)) addTrench(mbAt, e); }
  // the median's concrete floor where the highway is raised or sunken (on the ground it is in the ground texture)
  const MED = [166, 162, 152];
  for (const m of Wd.medians || []) {
    const P = m.pts, z = m.z, L = offsetPoly(P, -MED_HALF), Rr = offsetPoly(P, MED_HALF);
    for (let i = 0; i + 1 < P.length; i++) {
      const a = z[i], c = z[i + 1];
      if (Math.abs(a) <= 0.5 && Math.abs(c) <= 0.5) continue;
      const mb = mbAt(P[i][0], P[i][1]);
      // in a highway tunnel, the roof over the median too, and a headwall across it at each mouth
      const rf = k => k >= 0 && k + 1 < P.length && (z[k] < -20 || z[k + 1] < -20) && hwRoofAt((P[k][0] + P[k + 1][0]) / 2, (P[k][1] + P[k + 1][1]) / 2);
      if (rf(i)) {
        quadFacing(mb, [L[i][0], HW_RT, L[i][1]], [Rr[i][0], HW_RT, Rr[i][1]], [Rr[i + 1][0], HW_RT, Rr[i + 1][1]], [L[i + 1][0], HW_RT, L[i + 1][1]], [0, -1, 0], [92, 92, 90], 0);
        for (const [j, k, dir] of [[i, i - 1, -1], [i + 1, i + 1, 1]]) { if (k < 0 || k + 1 >= P.length || rf(k)) continue; quadFacing(mb, [L[j][0], HW_RT, L[j][1]], [Rr[j][0], HW_RT, Rr[j][1]], [Rr[j][0], 5, Rr[j][1]], [L[j][0], 5, L[j][1]], [(P[i + 1][0] - P[i][0]) * dir, 0, (P[i + 1][1] - P[i][1]) * dir], [178, 176, 168], 0); }
      }
      quadFacing(mb, [L[i][0], a - 0.1, L[i][1]], [Rr[i][0], a - 0.1, Rr[i][1]], [Rr[i + 1][0], c - 0.1, Rr[i + 1][1]], [L[i + 1][0], c - 0.1, L[i + 1][1]], [0, 1, 0], MED, 0);
      if (a > 0.5 || c > 0.5) quadFacing(mb, [L[i][0], a - 8, L[i][1]], [Rr[i][0], a - 8, Rr[i][1]], [Rr[i + 1][0], c - 8, Rr[i + 1][1]], [L[i + 1][0], c - 8, L[i + 1][1]], [0, -1, 0], [120, 120, 116], 0);
    }
  }
  // columns and their beams, and the piers in the median under overpasses
  const COL = [184, 180, 170];
  for (const c of Wd.cols || []) { const z0 = c.z0 > -0.5 ? Math.min(c.z0, bedAt(c.x, c.y) - 1) : c.z0; mbAt(c.x, c.y).cyl(c.x, z0, c.y, c.r, c.z1 - z0, 'y', 10, COL, 0, false); } // (in a river: from its bed)
  for (const p of Wd.piers || []) { const [ax, ay, bx, by, r, yb, yt] = p.beam; segBox(mbAt((ax + bx) / 2, (ay + by) / 2), ax, ay, bx, by, r, yb, yt, COL); }
  // traffic lights hang from masts on the kerb corners, over the lanes they control; stop signs stand on
  // the kerb at the right of the stop line, facing the traffic that must stop
  W3.sigHeads = [];
  const POLE = [58, 62, 68], HEAD = [30, 33, 37];
  Wd.nodes.forEach((n, ni) => {
    for (const m of n.masts) {
      const mb = mbs[cid(m.x, m.y)];
      mb.cyl(m.x, 0, m.y, 1.8, 82, 'y', 8, POLE, 0, true);
      segBox(mb, m.x, m.y, m.ax, m.ay, 1.2, 76, 79, POLE);
      for (const h of m.heads) {
        mb.box(h[0] - 3, 60, h[1] - 3, h[0] + 3, 76, h[1] + 3, HEAD, 0);
        W3.sigHeads.push({ x: h[0], y: h[1], z: 60, n: ni, grp: m.grp });
      }
    }
    for (const st of n.stops) {
      const mb = mbs[cid(st.x, st.y)], sm = SCR.mb || (SCR.mb = new MeshB(256));
      sm.box(-0.8, 0, -0.8, 0.8, 24, 0.8, [150, 152, 156], 0, 'tb');
      sm.cyl(0, 21, 0.6, 5, 1.2, 'z', 8, [200, 30, 30], 16, [235, 235, 235]);
      appendX(mb, sm, st.x, st.y, Math.atan2(-st.fx, st.fy));
    }
  });
  Wd.signs.forEach((g, k) => addSign(mbs[cid(g.x, g.y)], g, k));
  // the airport windsock: a pole with a striped sock streaming off it
  if (Wd.windsock) {
    const w = Wd.windsock, mb = mbs[cid(w.x, w.y)], dx = Math.cos(w.a), dz = Math.sin(w.a);
    mb.cyl(w.x, 0, w.y, 1.2, 46, 'y', 6, [200, 200, 200], 0, true);
    for (let k = 0; k < 4; k++) { const r = 4.5 - k * 0.8; segBox(mb, w.x + dx * k * 9, w.y + dz * k * 9, w.x + dx * (k + 1) * 9, w.y + dz * (k + 1) * 9, r, 42 - r - k * 1.5, 42 + r - k * 1.5, k % 2 ? [245, 245, 240] : [240, 110, 30]); }
  }
  FP.build3d(mbs, cid, top); // (Forest Park's lamps, benches, bridges, fountains, statues, boats, zoo and the rest, 08zp_forest.js)
  FILL.build3d(mbs, cid, top); // (the downtown fill's tracks, wires, channel, bridges, parked trains and parks, 08z_fill.js)
  LAM.build3d(mbs, cid, top); // (Lambert's runway and taxiway lights, signs, windsocks, floodlights and apron vehicles)
  W3.chunks = [];
  for (let k = 0; k < N; k++) {
    if (!mbs[k].ni) continue;
    const cx = k % NCH, cy = Math.floor(k / NCH);
    // (its bounds are what it really holds: the Arch or a long landmark reaches well past its own square)
    let x0 = cx * CH - 120, z0 = cy * CH - 120, x1 = (cx + 1) * CH + 120, z1 = (cy + 1) * CH + 120;
    { const M = mbs[k], f = M.f; for (let i = 0; i < M.n; i++) { const o = i * 11, x = f[o], z = f[o + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; } }
    W3.chunks.push({ k, mesh: mbs[k].upload(), sx: null, x0, z0, x1, z1, y1: top[k] + 10 });
  }
}
// the ground: one flat patch per 256 x 256 cell, grouped so the 16 cells of each 1024 chunk are side by side
function buildTerrain() {
  // A patch with water in it (or beside it) is cut into its tiles, each corner at the height of the bank or the
  // bed under the water (RIVER.hc, 02c_river.js), each tile two triangles from its top-left to its bottom-right
  // corner as bedAt reckons; every other patch is one flat square. W3.lo0 and lo1 are how low each patch and each
  // chunk reaches, W3.wet0 and wet1 whether it holds water (drawWater only visits those).
  const TP = C0 / T, M = MAP + 1, HC = RIVER.hc;
  const cut = new Uint8Array(N0 * N0);
  let nCut = 0;
  if (HC) for (let gy = 0; gy < N0; gy++) for (let gx = 0; gx < N0; gx++) {
    let any = false;
    for (let y = gy * TP; y < Math.min(MAP, (gy + 1) * TP) && !any; y++) for (let x = gx * TP; x < Math.min(MAP, (gx + 1) * TP); x++) if (RIVER.near[y * MAP + x]) { any = true; break; }
    if (any) { cut[gy * N0 + gx] = 1; nCut++; }
  }
  const nv = (N0 * N0 - nCut) * 4 + nCut * (TP + 1) * (TP + 1), buf = new ArrayBuffer(nv * 16), f = new Float32Array(buf), bb = new Int8Array(buf);
  const idx = new Uint32Array((N0 * N0 - nCut) * 6 + nCut * TP * TP * 6);
  const r0 = new Int32Array(N0 * N0 * 2), r1 = new Int32Array(NCH * NCH * 2);
  const lo0 = new Float32Array(N0 * N0), lo1 = new Float32Array(NCH * NCH), wet0 = new Uint8Array(N0 * N0), wet1 = new Uint8Array(NCH * NCH);
  const hAt = (x, y) => HC[clamp(y, 0, MAP) * M + clamp(x, 0, MAP)];
  let v = 0, ni = 0;
  for (let cj = 0; cj < NCH; cj++) for (let ci = 0; ci < NCH; ci++) {
    const s1 = ni, kc = cj * NCH + ci;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      const gx = ci * 4 + c, gy = cj * 4 + r;
      if (gx >= N0 || gy >= N0) continue;
      const k = gy * N0 + gx, X0 = gx * C0, Z0 = gy * C0, X1 = X0 + C0, Z1 = Z0 + C0, s0 = ni;
      if (!cut[k]) {
        for (const [x, z] of [[X0, Z1], [X1, Z1], [X1, Z0], [X0, Z0]]) { const o = v * 4; f[o] = x; f[o + 1] = 0; f[o + 2] = z; bb[o * 4 + 13] = 127; v++; }
        idx.set([v - 4, v - 3, v - 2, v - 4, v - 2, v - 1], ni); ni += 6;
      } else {
        const v0 = v, tx0 = gx * TP, ty0 = gy * TP;
        let lo = 0;
        for (let j = 0; j <= TP; j++) for (let i = 0; i <= TP; i++) {
          const tx = tx0 + i, ty = ty0 + j, h = hAt(tx, ty), o = v * 4;
          // (the slope from the corners round it)
          const gxh = (hAt(tx + 1, ty) - hAt(tx - 1, ty)) / (2 * T), gyh = (hAt(tx, ty + 1) - hAt(tx, ty - 1)) / (2 * T), l = Math.hypot(gxh, 1, gyh);
          f[o] = tx * T; f[o + 1] = h; f[o + 2] = ty * T;
          bb[o * 4 + 12] = Math.round(-gxh / l * 127); bb[o * 4 + 13] = Math.round(127 / l); bb[o * 4 + 14] = Math.round(-gyh / l * 127);
          lo = Math.min(lo, h); v++;
        }
        for (let j = 0; j < TP; j++) for (let i = 0; i < TP; i++) {
          const a = v0 + j * (TP + 1) + i, b = a + 1, d = a + TP + 1, e = d + 1;
          idx.set([a, b, e, a, e, d], ni); ni += 6;
          if (RIVER.wet[(ty0 + j) * MAP + tx0 + i]) wet0[k] = 1;
        }
        lo0[k] = lo - 2; lo1[kc] = Math.min(lo1[kc], lo - 2); if (wet0[k]) wet1[kc] = 1;
      }
      r0[k * 2] = s0; r0[k * 2 + 1] = ni - s0;
    }
    r1[kc * 2] = s1; r1[kc * 2 + 1] = ni - s1;
  }
  const vao = gl.createVertexArray(), vbo = gl.createBuffer(), ibo = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(buf, 0, v * 16), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 16, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, true, 16, 12);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx.subarray(0, ni), gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  W3.terr = { vao, vbo, ibo }; W3.r0 = r0; W3.r1 = r1; W3.y0 = new Float32Array(N0 * N0); W3.y1 = new Float32Array(NCH * NCH);
  W3.lo0 = lo0; W3.lo1 = lo1; W3.wet0 = wet0; W3.wet1 = wet1;
  const E = 80000, Wm = WORLD, sea = [[-E, -E, Wm + E, 0], [-E, Wm, Wm + E, Wm + E], [-E, 0, 0, Wm], [Wm, 0, Wm + E, Wm]];
  const sb = new ArrayBuffer(16 * 16), sf = new Float32Array(sb), sbb = new Int8Array(sb), si = new Uint32Array(24);
  sea.forEach(([x0, z0, x1, z1], q) => { [[x0, z1], [x1, z1], [x1, z0], [x0, z0]].forEach(([x, z], k) => { const o = (q * 4 + k) * 4; sf[o] = x; sf[o + 2] = z; sbb[o * 4 + 13] = 127; }); si.set([q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3], q * 6); });
  const svao = gl.createVertexArray(), svbo = gl.createBuffer(), sibo = gl.createBuffer();
  gl.bindVertexArray(svao);
  gl.bindBuffer(gl.ARRAY_BUFFER, svbo); gl.bufferData(gl.ARRAY_BUFFER, sb, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 16, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, true, 16, 12);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, sibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, si, gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  W3.sea = { vao: svao, count: 24 };
}

// ---------- sprite and sign textures, drawn with the 2D canvas ----------
const ATLAS_N = 8, ATLAS_CELL = 128;
const AT = { blob: 0, disc: 1, ring: 2, dash: 3, puff: 4, fire: 5, line: 6, square: 7, cone: 8, beam: 9, grenade: 10, flare: 11, chev: 12, chevGlow: 13, job: 16, shop: 20, pick: 24 };
const atlasUV = (cell, flip) => {
  const cx = cell % ATLAS_N, cy = Math.floor(cell / ATLAS_N), e = 1.5 / (ATLAS_N * ATLAS_CELL);
  const u0 = cx / ATLAS_N + e, u1 = (cx + 1) / ATLAS_N - e, v0 = cy / ATLAS_N + e, v1 = (cy + 1) / ATLAS_N - e;
  return flip ? [u0, v1, u1, v0] : [u0, v0, u1, v1];
};
function drawAtlas() {
  const cv = document.createElement('canvas'), S = ATLAS_CELL;
  cv.width = cv.height = ATLAS_N * S;
  const g = cv.getContext('2d', { willReadFrequently: true });
  const cell = (k, fn) => { g.save(); g.translate((k % ATLAS_N) * S, Math.floor(k / ATLAS_N) * S); g.beginPath(); g.rect(0, 0, S, S); g.clip(); fn(g); g.restore(); };
  const radial = (stops) => g2 => { const gr = g2.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2); for (const [o, c] of stops) gr.addColorStop(o, c); g2.fillStyle = gr; g2.fillRect(0, 0, S, S); };
  cell(AT.blob, radial([[0, 'rgba(255,255,255,1)'], [0.45, 'rgba(255,255,255,0.6)'], [1, 'rgba(255,255,255,0)']]));
  cell(AT.disc, g2 => { g2.fillStyle = '#fff'; g2.beginPath(); g2.arc(S / 2, S / 2, S / 2 - 4, 0, TAU); g2.fill(); });
  cell(AT.ring, g2 => { g2.strokeStyle = '#fff'; g2.lineWidth = 9; g2.beginPath(); g2.arc(S / 2, S / 2, S / 2 - 7, 0, TAU); g2.stroke(); });
  cell(AT.dash, g2 => { g2.strokeStyle = '#fff'; g2.lineWidth = 8; g2.setLineDash([22, 14]); g2.beginPath(); g2.arc(S / 2, S / 2, S / 2 - 7, 0, TAU); g2.stroke(); });
  cell(AT.puff, g2 => {
    radial([[0, 'rgba(255,255,255,0.85)'], [0.55, 'rgba(255,255,255,0.45)'], [1, 'rgba(255,255,255,0)']])(g2);
    for (let k = 0; k < 7; k++) { const a = k / 7 * TAU, r = S * 0.17; const gr = g2.createRadialGradient(S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r, 0, S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r, S * 0.22); gr.addColorStop(0, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g2.fillStyle = gr; g2.fillRect(0, 0, S, S); }
  });
  cell(AT.fire, radial([[0, 'rgba(255,240,180,1)'], [0.3, 'rgba(255,150,40,0.7)'], [1, 'rgba(255,60,0,0)']]));
  cell(AT.line, g2 => { const gr = g2.createLinearGradient(0, 0, 0, S); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g2.fillStyle = gr; g2.fillRect(0, 0, S, S); });
  cell(AT.square, g2 => { g2.fillStyle = '#fff'; g2.fillRect(2, 2, S - 4, S - 4); });
  cell(AT.cone, g2 => {
    g2.beginPath(); g2.moveTo(0, S * 0.42); g2.lineTo(S, 0); g2.lineTo(S, S); g2.lineTo(0, S * 0.58); g2.closePath(); g2.clip();
    const gr = g2.createRadialGradient(0, S / 2, 0, 0, S / 2, S); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g2.fillStyle = gr; g2.fillRect(0, 0, S, S);
  });
  cell(AT.beam, g2 => {
    const gr = g2.createLinearGradient(0, 0, 0, S); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g2.fillStyle = gr; g2.fillRect(0, 0, S, S);
    g2.globalCompositeOperation = 'destination-in';
    const g3 = g2.createLinearGradient(0, 0, S, 0); g3.addColorStop(0, 'rgba(0,0,0,0.9)'); g3.addColorStop(1, 'rgba(0,0,0,0.15)'); g2.fillStyle = g3; g2.fillRect(0, 0, S, S);
  });
  cell(AT.grenade, g2 => { g2.fillStyle = '#4f5a2e'; g2.beginPath(); g2.arc(S / 2, S / 2, S * 0.4, 0, TAU); g2.fill(); g2.fillStyle = '#ffd23f'; g2.fillRect(S * 0.1, S * 0.45, S * 0.8, S * 0.1); });
  cell(AT.flare, g2 => {
    radial([[0, 'rgba(255,255,255,1)'], [0.12, 'rgba(255,255,255,0.8)'], [0.35, 'rgba(255,255,255,0.18)'], [1, 'rgba(255,255,255,0)']])(g2);
    g2.globalCompositeOperation = 'lighter';
    const gr = g2.createLinearGradient(0, 0, S, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g2.fillStyle = gr; g2.fillRect(0, S / 2 - 2, S, 4);
  });
  // the route's arrows (09c_nav.js): a chevron pointing along +x (the way a flat sprite faces), and a soft glow of it
  const chev = (g2, w) => { g2.lineCap = 'round'; g2.lineJoin = 'round'; g2.lineWidth = w; g2.beginPath(); g2.moveTo(S * 0.3, S * 0.18); g2.lineTo(S * 0.7, S * 0.5); g2.lineTo(S * 0.3, S * 0.82); g2.stroke(); };
  cell(AT.chev, g2 => { g2.strokeStyle = '#fff'; chev(g2, S * 0.17); });
  cell(AT.chevGlow, g2 => { g2.filter = 'blur(9px)'; g2.strokeStyle = 'rgba(255,255,255,0.9)'; chev(g2, S * 0.24); g2.filter = 'none'; });
  const icon = (k, col, letter) => cell(k, g2 => {
    g2.fillStyle = 'rgba(0,0,0,0.3)'; g2.beginPath(); g2.arc(S / 2 + 4, S / 2 + 6, S * 0.4, 0, TAU); g2.fill();
    g2.fillStyle = col; g2.beginPath(); g2.arc(S / 2, S / 2, S * 0.4, 0, TAU); g2.fill();
    g2.lineWidth = 9; g2.strokeStyle = '#101612'; g2.stroke();
    g2.fillStyle = '#101612'; g2.font = '900 ' + Math.round(S * 0.5) + 'px Overpass, system-ui, sans-serif'; g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.fillText(letter, S / 2, S / 2 + 4);
  });
  icon(AT.shop, '#ff7a1f', 'T');
  return cv;
}
function drawSignAtlas() {
  const cv = document.createElement('canvas'), SW = 512, SH = 128;
  cv.width = SW * 4; cv.height = SH * 32;
  const g = cv.getContext('2d', { willReadFrequently: true });
  world.signs.forEach((s, k) => {
    if (k >= 32) return;
    const x = (k % 4) * SW, y = Math.floor(k / 4) * SH;
    g.fillStyle = '#1f6b45'; g.fillRect(x, y, SW, SH);
    g.strokeStyle = '#eef3ee'; g.lineWidth = 6; rrect(g, x + 10, y + 10, SW - 20, SH - 20, 12); g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '900 30px Overpass, system-ui, sans-serif'; g.fillStyle = '#ffd23f'; g.fillText(s.exit, x + SW / 2, y + 36);
    g.font = '900 46px Overpass, system-ui, sans-serif'; g.fillStyle = '#ffffff'; g.fillText(s.text, x + SW / 2, y + 82, SW - 50);
  });
  // the landmarks' name boards, in their own colours (slots 32 and up)
  for (const m of world.landmarks || []) {
    const k = m.b && m.b.slot; if (!k || k >= 64) continue; // (the Arch and the airport have no name board)
    const T0 = LANDMARK[m.type], x = (k % 4) * SW, y = Math.floor(k / 4) * SH;
    g.fillStyle = T0[4]; g.fillRect(x, y, SW, SH);
    g.strokeStyle = T0[5]; g.lineWidth = 5; rrect(g, x + 8, y + 8, SW - 16, SH - 16, 10); g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = T0[5];
    let fs = 64; g.font = '900 ' + fs + 'px Overpass, system-ui, sans-serif';
    while (fs > 28 && g.measureText(m.name).width > SW - 44) { fs -= 4; g.font = '900 ' + fs + 'px Overpass, system-ui, sans-serif'; }
    g.fillText(m.name, x + SW / 2, y + SH / 2 + 3);
  }
  // the civic buildings', gas stations' and bus stops' own signs (slots 64 and up, 08w_civic.js)
  for (const s of CIVIC.signs) { g.save(); s.draw(g, (s.slot % 4) * SW, Math.floor(s.slot / 4) * SH, SW, SH); g.restore(); }
  return cv;
}
