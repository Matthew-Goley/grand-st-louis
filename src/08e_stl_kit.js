// ---------- St. Louis landmark buildings: the modelling kit ----------
// Each real building is a function in STL (keyed by its LANDMARK type, filled in by 08f to 08h) that draws it
// with the kit below. addLandmark (08b_models.js) calls it with K = stlKit(L, b) and uses what it returns as
// the top of the building. Coordinates are the building's own: x across its front, y up, z toward the street
// it faces (its front). The footprint is b.hw by b.hd either side of the middle (LANDMARK's w and d halved),
// and K.top should end up as the highest point. When the street is on the far side the whole model is turned
// half round (not mirrored, so a building that is not symmetrical keeps its true shape).
//
// Facades (the window pattern the shader paints on a wall, FACADE.*): plain 0, office 1, house 2, industrial 3,
// curtain 4 (all glass; the wall colour is the glass), piers 5 (tall glass strips between masonry piers), ribbon
// 6 (horizontal bands of windows), punched 7 (windows in masonry), classic 8 (tall old windows in stone),
// grid 9 (a fine grid of office windows). Floors are 20 units (30 for classic); a wall's windows stop 1 below
// its top, so give a tower's parapet, cornice or crown a wall of its own with FACADE.plain.
// Scale: about 1.5 units to a real foot, so a real height in feet times 1.5 is its height here.
const STL = {};
// where each one stands and its size, filled in beside its model: STL_DEF[type] = { name, at: [u, v] (map
// fractions), w, d (footprint across its front and from front to back), H (main roof height), set (how far back
// from the street, default 30), wall, roof (colours; K.col and K.roof), exact (optional: a heading in radians,
// to turn it that way instead of square to the nearest street), zone (it may stand in a marked-off zone),
// tower (keeps its real height when its footprint is shrunk to fit a block), minFit (how far it may shrink,
// default 0.6), reach (how far from `at` it may move to fit, default 300) }
const STL_DEF = {};
const FACADE = { plain: 0, office: 1, house: 2, ind: 3, curtain: 4, piers: 5, ribbon: 6, punched: 7, classic: 8, grid: 9 };
// colours: '#rrggbb' strings or [r, g, b]
const stlC = c => typeof c === 'string' ? hex2rgb(c) : c;
const STL_TAG = { wall: 5, trim: 6, roof: 7 }, STL_TAG_RE = /^(wall|trim|roof)(?::([\d.]+))?$/;
function stlKit(L, b) {
  const fz = b.front ? b.front[0] * -b.sa + b.front[1] * b.ca : 1, F = fz >= 0 ? 1 : -1;
  const K = { L, b, F, hw: b.hw, hd: b.hd, H: b.H, col: b.wallRGB, roof: b.roofRGB, seed: b.seed, top: b.H };
  // every colour goes through C: a '#rrggbb' string or [r, g, b], or a tag naming a colour each copy of one of
  // the city's buildings chooses for itself ('wall', 'trim', 'roof', with an optional shade, 'wall:0.85').
  // A tag sets the mesh's part kind (5, 6, 7) for what is drawn next, and the colour becomes a grey the shader
  // multiplies by that copy's colour (220 is the colour itself, so a shade can go a little lighter too)
  const C = c => {
    const m = typeof c === 'string' && STL_TAG_RE.exec(c);
    if (m) { L.tag = STL_TAG[m[1]]; const v = Math.min(255, 220 * (m[2] ? +m[2] : 1)); return [v, v, v]; }
    L.tag = 0; return stlC(c);
  };
  const T = (x, z) => [F * x, F * z];
  const P = (x, y, z) => [F * x, y, F * z];
  const lift = y => { if (y > K.top) K.top = y; };
  K.c = C; K.P = P;
  // a shade of a colour: for a tagged colour ('wall', 'trim', 'roof') a darker or lighter shade of whatever colour
  // each copy of the building gets ('wall:0.8')
  K.shade = (c, k) => { const m = typeof c === 'string' && STL_TAG_RE.exec(c); return m ? m[1] + ':' + ((m[2] ? +m[2] : 1) * k).toFixed(3) : shadeRGB(C(c), k); };
  // ---- outlines (lists of [x, z] round a floor plan, either way round) ----
  K.rect = (w, d, cx, cz) => { cx = cx || 0; cz = cz || 0; return [[cx - w, cz + d], [cx + w, cz + d], [cx + w, cz - d], [cx - w, cz - d]]; };
  // a rectangle with its corners cut off by c
  K.chamfer = (w, d, c, cx, cz) => { cx = cx || 0; cz = cz || 0; return [[cx - w + c, cz + d], [cx + w - c, cz + d], [cx + w, cz + d - c], [cx + w, cz - d + c], [cx + w - c, cz - d], [cx - w + c, cz - d], [cx - w, cz - d + c], [cx - w, cz + d - c]]; };
  // a rectangle with each corner stepped in (a notched or "re-entrant" corner), c by c
  K.notch = (w, d, c, cx, cz) => { cx = cx || 0; cz = cz || 0; return [[cx - w + c, cz + d], [cx + w - c, cz + d], [cx + w - c, cz + d - c], [cx + w, cz + d - c], [cx + w, cz - d + c], [cx + w - c, cz - d + c], [cx + w - c, cz - d], [cx - w + c, cz - d], [cx - w + c, cz - d + c], [cx - w, cz - d + c], [cx - w, cz + d - c], [cx - w + c, cz + d - c]]; };
  // a regular n-sided outline of radius r (to its corners), turned by rot
  K.ngon = (r, n, cx, cz, rot) => Array.from({ length: n }, (_, k) => { const a = (rot || 0) + k / n * TAU; return [(cx || 0) + Math.cos(a) * r, (cz || 0) + Math.sin(a) * r]; });
  K.ellipse = (rx, rz, n, cx, cz) => Array.from({ length: n }, (_, k) => { const a = k / n * TAU; return [(cx || 0) + Math.cos(a) * rx, (cz || 0) + Math.sin(a) * rz]; });
  // a convex outline grown outward by d (d < 0 shrinks it)
  K.grow = (pts, d) => {
    const n = pts.length, s = area(pts) > 0 ? 1 : -1, out = [];
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i + n - 1) % n], p1 = pts[i], p2 = pts[(i + 1) % n];
      const n1 = norm2(p1[0] - p0[0], p1[1] - p0[1], s), n2 = norm2(p2[0] - p1[0], p2[1] - p1[1], s);
      const bx = n1[0] + n2[0], bz = n1[1] + n2[1], k = 1 + n1[0] * n2[0] + n1[1] * n2[1];
      out.push(k > 0.05 ? [p1[0] + bx * d / k, p1[1] + bz * d / k] : [p1[0] + n2[0] * d, p1[1] + n2[1] * d]);
    }
    return out;
  };
  const area = pts => { let a = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
  // the outward normal of an edge going (dx, dz) in an outline whose area has sign s
  const norm2 = (dx, dz, s) => { const l = Math.hypot(dx, dz) || 1; return [s * dz / l, -s * dx / l]; };
  K.area = area;
  // ---- walls ----
  // one wall from a to b (each [x, z]); out says which side is outside: +1 the left of a to b seen from above
  // with z toward you, or give the outline's own sign. Windows of facade win from y0 up to 1 below y1.
  K.wall = (a, bb, y0, y1, c, win, Hwin) => {
    const A = T(a[0], a[1]), B = T(bb[0], bb[1]);
    wallQuad(L, A[0], A[1], B[0], B[1], y0, y1, C(c), Hwin == null ? y1 : Hwin, (win || 0) + K.seed * 0.98); lift(y1);
  };
  // the walls round an outline, facing out whichever way the outline runs
  K.ring = (pts, y0, y1, c, win, Hwin) => {
    const s = area(pts) > 0;
    for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; if (s) K.wall(q, p, y0, y1, c, win, Hwin); else K.wall(p, q, y0, y1, c, win, Hwin); }
  };
  // a flat top (or bottom, up false) over an outline that can be seen whole from its middle
  K.cap = (pts, y, c, up) => {
    c = C(c); let cx = 0, cz = 0; for (const p of pts) { cx += p[0]; cz += p[1]; } cx /= pts.length; cz /= pts.length;
    const k0 = L.n, ny = up === false ? -1 : 1, Cm = T(cx, cz);
    L.v(Cm[0], y, Cm[1], 0, ny, 0, c, 0);
    for (const p of pts) { const Q = T(p[0], p[1]); L.v(Q[0], y, Q[1], 0, ny, 0, c, 0); }
    const n = pts.length, s = (area(pts) > 0) === (up !== false) ? 1 : 0;
    for (let i = 0; i < n; i++) { const a = k0 + 1 + i, e = k0 + 1 + (i + 1) % n; if (s) L.i3(k0, e, a); else L.i3(k0, a, e); }
    lift(y);
  };
  // walls round an outline with a flat roof
  K.prism = (pts, y0, y1, c, win, roofC) => { K.ring(pts, y0, y1, c, win); K.cap(pts, y1, roofC || K.shade(c, 0.8)); };
  // sloping sides from one outline at y0 to another (the same number of corners) at y1: a tapering shaft,
  // a mansard, a stepped crown. Plain, or with a facade's windows (their rows follow the height)
  K.loft = (p0, y0, p1, y1, c, mat, capTop) => {
    c = C(c); const n = p0.length, s = area(p0) > 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, a0 = T(...p0[i]), b0 = T(...p0[j]), a1 = T(...p1[i]), b1 = T(...p1[j]);
      const q = [[a0[0], y0, a0[1]], [b0[0], y0, b0[1]], [b1[0], y1, b1[1]], [a1[0], y1, a1[1]]];
      if (s) L.quad(q[1], q[0], q[3], q[2], c, mat || 0); else L.quad(q[0], q[1], q[2], q[3], c, mat || 0);
    }
    if (capTop) K.cap(p1, y1, capTop);
    lift(Math.max(y0, y1));
  };
  // a pyramid from an outline at y up h to a point (over the outline's middle, or at apex [x, z])
  K.pyramid = (pts, y, h, c, apex) => {
    c = C(c); let cx = 0, cz = 0; for (const p of pts) { cx += p[0]; cz += p[1]; } cx /= pts.length; cz /= pts.length;
    if (apex) { cx = apex[0]; cz = apex[1]; }
    const A = P(cx, y + h, cz), s = area(pts) > 0;
    for (let i = 0; i < pts.length; i++) { const a = T(...pts[i]), e = T(...pts[(i + 1) % pts.length]); if (s) L.tri([e[0], y, e[1]], [a[0], y, a[1]], A, c, 0); else L.tri([a[0], y, a[1]], [e[0], y, e[1]], A, c, 0); }
    lift(y + h);
  };
  // a smooth dome: an ellipsoid's upper part, rx by rz across, rising h from y; ribs n round it
  // (from = 0 a full half dome; from > 0 starts higher up the curve, a saucer). Smooth shading
  K.dome = (cx, y, cz, rx, h, c, n, rz, rings, from) => {
    c = C(c); n = n || 20; rz = rz || rx; rings = rings || 7; from = from || 0;
    const k0 = L.n, s0 = Math.sin(from * Math.PI / 2), c0 = Math.cos(from * Math.PI / 2);
    for (let j = 0; j <= rings; j++) {
      const ph = (from + (1 - from) * j / rings) * Math.PI / 2, ry = Math.cos(ph) / c0, up = (Math.sin(ph) - s0) / (1 - s0);
      for (let i = 0; i <= n; i++) {
        const a = i / n * TAU, x = Math.cos(a) * ry, z = Math.sin(a) * ry, Q = P(cx + x * rx, y + up * h, cz + z * rz);
        // (the normal of the curved surface, steeper where the dome is squashed)
        const nx = x / rx, ny = Math.sin(ph) * c0 / h, nz = z / rz, l = Math.hypot(nx, ny, nz) || 1;
        L.v(Q[0], Q[1], Q[2], F * nx / l, ny / l, F * nz / l, c, 0);
      }
    }
    for (let j = 0; j < rings; j++) for (let i = 0; i < n; i++) { const a = k0 + j * (n + 1) + i, e = a + n + 1; L.i3(a, e + 1, a + 1); L.i3(a, e, e + 1); }
    lift(y + h);
  };
  // an upright cylinder (sides 16 by default), its top capped
  K.cyl = (cx, y, cz, r, h, c, sides, mat, caps) => { const Q = P(cx, y, cz); L.cyl(Q[0], y, Q[2], r, h, 'y', sides || 16, C(c), mat || 0, caps === undefined ? true : caps); lift(y + h); };
  K.cone = (cx, y, cz, r, h, c, sides) => K.pyramid(K.ngon(r, sides || 12, cx, cz), y, h, c);
  // a box between two corners, with z toward the front; mat 3 is glass, 2 and 16 glow
  K.box = (x0, y0, z0, x1, y1, z1, c, mat, skip) => {
    const A = T(x0, z0), B = T(x1, z1);
    if (skip && F < 0) skip = skip.replace(/[nsew]/g, ch => ({ n: 's', s: 'n', e: 'w', w: 'e' })[ch]);
    L.box(Math.min(A[0], B[0]), Math.min(y0, y1), Math.min(A[1], B[1]), Math.max(A[0], B[0]), Math.max(y0, y1), Math.max(A[1], B[1]), C(c), mat || 0, skip); lift(Math.max(y0, y1));
  };
  // a box along a line from (ax, az) to (bx, bz), half thickness r, from yb to yt (a beam, a rib, a fin)
  K.seg = (ax, az, bx, bz, r, yb, yt, c) => { const A = T(ax, az), B = T(bx, bz); segBox(L, A[0], A[1], B[0], B[1], r, yb, yt, C(c)); lift(yt); };
  // a strut between two points in 3D, square, half thickness r (bracing, cables, ribs of a frame)
  K.strut = (a, e, r, c) => {
    c = C(c); const A = P(a[0], a[1], a[2]), B = P(e[0], e[1], e[2]);
    const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, u = [d[0] / l, d[1] / l, d[2] / l];
    let s = Math.abs(u[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    let v1 = [u[1] * s[2] - u[2] * s[1], u[2] * s[0] - u[0] * s[2], u[0] * s[1] - u[1] * s[0]]; const l1 = Math.hypot(...v1); v1 = v1.map(q => q / l1 * r);
    const v2 = [u[1] * v1[2] - u[2] * v1[1], u[2] * v1[0] - u[0] * v1[2], u[0] * v1[1] - u[1] * v1[0]];
    const Co = (p, s1, s2) => [p[0] + v1[0] * s1 + v2[0] * s2, p[1] + v1[1] * s1 + v2[1] * s2, p[2] + v1[2] * s1 + v2[2] * s2];
    const corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
    for (let k = 0; k < 4; k++) { const [a1, a2] = corners[k], [b1, b2] = corners[(k + 1) % 4]; quadFacing(L, Co(A, a1, a2), Co(A, b1, b2), Co(B, b1, b2), Co(B, a1, a2), [v1[0] * (a1 + b1) + v2[0] * (a2 + b2), v1[1] * (a1 + b1) + v2[1] * (a2 + b2), v1[2] * (a1 + b1) + v2[2] * (a2 + b2)], c, 0); }
    lift(Math.max(a[1], e[1]));
  };
  // a projecting band round an outline: out beyond the wall, h tall, from y (a cornice, a string course, a
  // ledge, a parapet's cap); flat top and underside
  K.band = (pts, y, h, out, c) => { const g = K.grow(pts, out); K.ring(g, y, y + h, c, 0); K.cap(g, y + h, K.shade(c, 1.06)); K.cap(g, y, K.shade(c, 0.7), false); };
  // a classical column: base, shaft (round, 12 sides), capital; with a square plinth if plinth
  K.column = (x, z, r, y0, y1, c, plinth) => {
    c = C(c); const cb = K.shade(c, 0.94);
    if (plinth) K.box(x - r * 1.5, y0, z - r * 1.5, x + r * 1.5, y0 + r * 1.2, z + r * 1.5, cb);
    const yb = y0 + (plinth ? r * 1.2 : 0);
    K.cyl(x, yb, z, r * 1.25, r * 0.5, cb, 12); K.cyl(x, yb + r * 0.5, z, r, y1 - yb - r * 1.3, c, 12);
    K.box(x - r * 1.4, y1 - r * 0.8, z - r * 1.4, x + r * 1.4, y1, z + r * 1.4, cb);
  };
  // n columns in a row from x0 to x1 at z, or along z from z0 to z1 at x (colonnadeZ)
  K.colonnade = (x0, x1, z, n, r, y0, y1, c, plinth) => { for (let k = 0; k < n; k++) K.column(x0 + (x1 - x0) * (n > 1 ? k / (n - 1) : 0.5), z, r, y0, y1, c, plinth); };
  K.colonnadeZ = (z0, z1, x, n, r, y0, y1, c, plinth) => { for (let k = 0; k < n; k++) K.column(x, z0 + (z1 - z0) * (n > 1 ? k / (n - 1) : 0.5), r, y0, y1, c, plinth); };
  // a triangular pediment over a portico facing the front: w either side of x, from y up h, at z, depth deep
  K.pediment = (x, z, w, y, h, depth, c) => {
    c = C(c); const c2 = K.shade(c, 0.86), z0 = z - depth, z1 = z;
    const f = (xx, yy, zz) => P(xx, yy, zz);
    quadFacing(L, f(x - w, y, z1), f(x - w, y, z0), f(x, y + h, z0), f(x, y + h, z1), [-F * h, w, 0], c2, 0);
    quadFacing(L, f(x + w, y, z0), f(x + w, y, z1), f(x, y + h, z1), f(x, y + h, z0), [F * h, w, 0], c2, 0);
    L.tri(f(x - w, y, z1), f(x + w, y, z1), f(x, y + h, z1), c, 0); L.tri(f(x + w, y, z1), f(x - w, y, z1), f(x, y + h, z1), c, 0);
    L.tri(f(x + w, y, z0), f(x - w, y, z0), f(x, y + h, z0), c, 0);
    lift(y + h);
  };
  // the same pediment turned to face the side (+x when side > 0): w either side of z, at x
  K.pedimentSide = (x, z, w, y, h, depth, c, side) => {
    c = C(c); const c2 = K.shade(c, 0.86), sd = side || 1, x0 = x - sd * depth, x1 = x;
    quadFacing(L, P(x1, y, z - w), P(x0, y, z - w), P(x0, y + h, z), P(x1, y + h, z), [0, w, -F * h], c2, 0);
    quadFacing(L, P(x0, y, z + w), P(x1, y, z + w), P(x1, y + h, z), P(x0, y + h, z), [0, w, F * h], c2, 0);
    L.tri(P(x1, y, z - w), P(x1, y, z + w), P(x1, y + h, z), c, 0); L.tri(P(x1, y, z + w), P(x1, y, z - w), P(x1, y + h, z), c, 0);
    lift(y + h);
  };
  // a flat panel on a wall facing the front (or the side, along x = const): a dark window, a door, a clock, a
  // round-topped arch (archTop: the top is a half circle), standing proud by 0.6. face: 'front' 'back' 'left' 'right'
  K.panel = (face, u, y, w, h, wallPos, c, mat, archTop) => {
    c = C(c); const o = 0.6, pts = [];
    const n = archTop ? 8 : 0;
    pts.push([u - w / 2, y], [u + w / 2, y], [u + w / 2, y + h]);
    for (let k = 1; k < n; k++) { const a = k / n * Math.PI; pts.push([u + Math.cos(a) * w / 2, y + h + Math.sin(a) * w / 2]); }
    pts.push([u - w / 2, y + h]);
    const to3 = ([a, yy]) => face === 'front' ? P(a, yy, wallPos + o) : face === 'back' ? P(-a, yy, wallPos - o) : face === 'right' ? P(wallPos + o, yy, -a) : P(wallPos - o, yy, a);
    const nrm = face === 'front' ? [0, 0, F] : face === 'back' ? [0, 0, -F] : face === 'right' ? [F, 0, 0] : [-F, 0, 0];
    const k0 = L.n; for (const p of pts) { const q = to3(p); L.v(q[0], q[1], q[2], nrm[0], nrm[1], nrm[2], c, mat || 0); }
    for (let i = 1; i + 1 < pts.length; i++) { const c0 = k0, c1 = k0 + i, c2 = k0 + i + 1; const a = L.f, i0 = c0 * 11, i1 = c1 * 11, i2 = c2 * 11;
      const ax = a[i1] - a[i0], ay = a[i1 + 1] - a[i0 + 1], az = a[i1 + 2] - a[i0 + 2], bx2 = a[i2] - a[i0], by2 = a[i2 + 1] - a[i0 + 1], bz2 = a[i2 + 2] - a[i0 + 2];
      const nx = ay * bz2 - az * by2, ny = az * bx2 - ax * bz2, nz = ax * by2 - ay * bx2;
      if (nx * nrm[0] + ny * nrm[1] + nz * nrm[2] >= 0) L.i3(c0, c1, c2); else L.i3(c0, c2, c1); }
    lift(y + h + (archTop ? w / 2 : 0));
  };
  // a row of panels across a face: n of them, evenly spaced from u0 to u1
  K.panels = (face, u0, u1, n, y, w, h, wallPos, c, mat, archTop) => { for (let k = 0; k < n; k++) K.panel(face, u0 + (u1 - u0) * (n > 1 ? k / (n - 1) : 0.5), y, w, h, wallPos, c, mat, archTop); };
  // vertical ribs standing out d from every face of an outline, each w wide, every step along it, y0 to y1
  // (pilasters, mullion fins, piers)
  K.ribs = (pts, y0, y1, step, w, d, c, skipEnds) => {
    const s = area(pts) > 0 ? 1 : -1;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length], dx = q[0] - p[0], dz = q[1] - p[1], len = Math.hypot(dx, dz), n = norm2(dx, dz, s), m = Math.max(1, Math.round(len / step));
      for (let k = skipEnds ? 1 : 0; k <= (skipEnds ? m - 1 : m); k++) { const t = k / m, x = p[0] + dx * t + n[0] * d / 2, z = p[1] + dz * t + n[1] * d / 2; K.seg(x - n[0] * d / 2, z - n[1] * d / 2, x + n[0] * d / 2, z + n[1] * d / 2, w / 2, y0, y1, c); }
    }
  };
  // a lit strip or block that glows at night (mat 16 glows always a little, mat 2 mostly at night)
  K.glow = (x0, y0, z0, x1, y1, z1, c, always) => K.box(x0, y0, z0, x1, y1, z1, c, always ? 16 : 2);
  // a flagpole with a flag, at x, z standing from y
  K.flag = (x, z, y, h, flagC) => { K.cyl(x, y, z, 1, h, [210, 212, 214], 6); K.box(x + 1, y + h - 14, z - 0.6, x + 24, y + h - 1, z + 0.6, flagC || [190, 40, 50]); };
  return K;
}
