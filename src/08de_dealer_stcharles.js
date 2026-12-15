// ---------- car store: River City Speed, St. Charles ----------
// A tuner and performance shop out by the interstate that sells cars too: a pre-engineered steel building (a
// low-pitched gable roof on rigid steel frames, corrugated siding with its ribs modelled one by one), roll-up doors
// across the front (one bay open onto the dyno, the others shut), a small glazed showroom at the left end under a
// steel canopy, a racing stripe and a checkered band painted round the siding, a checkered-flag mural on the side,
// a rooftop frame sign and a tall pole sign by the road in orange neon, and a fenced yard at the side with the air
// compressor, the dumpster, a trailer, tyres and a project car under a tarp. Inside: the workshop (the chassis
// dyno in the open bay with its cooling fan, a four-post and a two-post lift with cars up on them, a race car on
// jack stands with its wheels off, the tyre machine and balancer, pegboard tool walls, tool chests, a welder, an
// engine on a stand, parts shelves, posters and banners, hanging shop lights, an oil-stained floor with drains)
// and the showroom (the turntable on a checkered floor behind the glass, the parts counter, the office, a lounge
// with a couch and a vending machine, a neon sign on the back wall).
//
// Everything is in the building's own frame (x across the front, y up, z toward the street; the front wall at
// z = 70) at people's scale, 10 units to a metre. The plan (RCS.X0 ... below, which the DEF's walls follow): the
// steel shed runs from x -135 to 89 and z -70 to 70, its eaves at 58 and its ridge (along x, at z 0) 11.7 higher;
// the showroom is its left end (x -135 to -67, behind the partition), the workshop the rest; the yard is the strip
// from x 89 to 135 beside it. Across the front: the storefront (x -131 to -71), door A (-63 to -27), door B (-21 to
// 13) and the open bay (19 to 85).
const RCS = {
  X0: -135, X1: 89, XP: -67, XE: 135, ZF: 70, ZB: -70, H: 58, RISE: 1 / 6, ST: 3,
  // the roof's height over a point (its top skin, ribs left out), from the eaves up to the ridge
  ry: z => RCS.H + (RCS.ZF - Math.abs(z)) * RCS.RISE,
  // the door openings across the front: [x0, x1, kind]
  DOORS: [[-63, -27, 'A'], [-21, 13, 'B'], [19, 85, 'open']],
  // the skylight strips in the roof, between ribs: [x0, x1]
  SKY: [[-120, -111], [-48, -39], [-3, 6], [48, 57]],
  C: {
    wall: [86, 91, 97], wain: [36, 38, 40], trim: [26, 27, 29], roof: [150, 154, 152], sky: [206, 218, 196],
    orange: [255, 122, 22], white: [236, 236, 230], black: [22, 22, 24], steel: [128, 132, 136], galv: [168, 172, 172],
    rust: [124, 58, 40], frame: [126, 56, 42], concrete: [170, 167, 160], door: [212, 214, 212], glassD: [40, 52, 64],
    liner: [228, 230, 228], insul: [236, 233, 222], tyre: [28, 28, 30], rim: [196, 198, 202], yellow: [240, 196, 24],
    red: [196, 30, 32], wood: [124, 98, 72], gravel: [128, 122, 112], neon: [255, 138, 31],
  },
  G: {
    '/': [[[0, 0], [4, 6]]], ':': [[[2, 1.2], [2, 1.3]], [[2, 4.7], [2, 4.8]]], '+': [[[2, 1], [2, 5]], [[0, 3], [4, 3]]],
  },
};

// ---- drawing helpers, all in the building's own frame (K.P turns a point when the street is behind it) ----
RCS.up = (K, y) => { if (y > K.top) K.top = y; };
RCS.norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
RCS.cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
RCS.add = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
RCS.sh = (c, k) => [Math.min(255, Math.round(c[0] * k)), Math.min(255, Math.round(c[1] * k)), Math.min(255, Math.round(c[2] * k))];
// two directions at right angles to an axis (and to each other)
RCS.basis = ax => { const s = Math.abs(ax[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], e1 = RCS.norm(RCS.cross(ax, s)); return [e1, RCS.cross(ax, e1)]; };
// a flat face: three or four corners [x, y, z], wound to face n and shaded with n (one normal for the face, or one
// per corner, which may lean away from its true slope: corrugation is shaded softer than it really is); mat the
// material; aux per corner [u, v, H, info] (the metal siding's place on its wall, for the shader's material 1);
// uv per corner [u, v] (the chain-link wire's place along and up its fence, material 19)
RCS.face = (K, p, n, col, mat, aux, uv) => {
  const L = K.L, F = K.F, c = K.c(col), m = mat || 0, cnt = p.length, per = Array.isArray(n[0]);
  const P = p.map(q => [F * q[0], q[1], F * q[2]]);
  const N = (per ? n : p.map(() => n)).map(v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [F * v[0] / l, v[1] / l, F * v[2] / l]; });
  const k0 = L.n;
  for (let i = 0; i < cnt; i++) { const q = P[i], v = N[i], a = aux && aux[i], t = uv && uv[i]; L.v(q[0], q[1], q[2], v[0], v[1], v[2], c, m, t ? t[0] : 0, t ? t[1] : 0, a ? a[0] : 0, a ? a[1] : 0, a ? a[2] : 0, a ? a[3] : 0); }
  // (which way round: the cross of its diagonals, or of a triangle's two edges, against the normal it should have)
  const A = P[0], B = P[1], Cc = P[2], D = cnt > 3 ? P[3] : null;
  const d1 = D ? [Cc[0] - A[0], Cc[1] - A[1], Cc[2] - A[2]] : [B[0] - A[0], B[1] - A[1], B[2] - A[2]];
  const d2 = D ? [D[0] - B[0], D[1] - B[1], D[2] - B[2]] : [Cc[0] - A[0], Cc[1] - A[1], Cc[2] - A[2]];
  const x = RCS.cross(d1, d2); let s = 0; for (const v of N) s += x[0] * v[0] + x[1] * v[1] + x[2] * v[2];
  if (D) { if (s >= 0) { L.i3(k0, k0 + 1, k0 + 2); L.i3(k0, k0 + 2, k0 + 3); } else { L.i3(k0, k0 + 2, k0 + 1); L.i3(k0, k0 + 3, k0 + 2); } }
  else if (s >= 0) L.i3(k0, k0 + 1, k0 + 2); else L.i3(k0, k0 + 2, k0 + 1);
  RCS.up(K, Math.max(p[0][1], p[1][1], p[2][1], D ? p[3][1] : -1e9));
};
// both sides of a thin sheet (a flag, a banner, a sign's face seen from behind)
RCS.face2 = (K, p, n, col, mat, col2) => { RCS.face(K, p, n, col, mat); RCS.face(K, p, [-n[0], -n[1], -n[2]], col2 || col, mat); };
// a flat convex outline, as a fan from its first corner
RCS.poly = (K, pts, n, col, mat) => { for (let i = 1; i + 1 < pts.length; i++) RCS.face(K, [pts[0], pts[i], pts[i + 1]], n, col, mat); };
// a box turned any way: its middle o, three axes U, V, W (unit, at right angles) and half sizes a, b, c
RCS.obox = (K, o, U, V, W, a, b, c, col, mat) => {
  const pt = (i, j, k) => [o[0] + U[0] * a * i + V[0] * b * j + W[0] * c * k, o[1] + U[1] * a * i + V[1] * b * j + W[1] * c * k, o[2] + U[2] * a * i + V[2] * b * j + W[2] * c * k];
  const ng = v => [-v[0], -v[1], -v[2]], f = (q, n) => RCS.face(K, q, n, col, mat);
  f([pt(1, -1, -1), pt(1, 1, -1), pt(1, 1, 1), pt(1, -1, 1)], U); f([pt(-1, -1, -1), pt(-1, -1, 1), pt(-1, 1, 1), pt(-1, 1, -1)], ng(U));
  f([pt(-1, 1, -1), pt(-1, 1, 1), pt(1, 1, 1), pt(1, 1, -1)], V); f([pt(-1, -1, -1), pt(1, -1, -1), pt(1, -1, 1), pt(-1, -1, 1)], ng(V));
  f([pt(-1, -1, 1), pt(1, -1, 1), pt(1, 1, 1), pt(-1, 1, 1)], W); f([pt(-1, -1, -1), pt(-1, 1, -1), pt(1, 1, -1), pt(1, -1, -1)], ng(W));
};
// a square bar from a to b, hw wide and hh deep (hh measured toward the hint `up`): beams, arms, braces, rails
RCS.bar = (K, a, b, hw, hh, col, mat, upv) => {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(d[0], d[1], d[2]) || 1, U = [d[0] / l, d[1] / l, d[2] / l];
  let up = upv || [0, 1, 0]; if (Math.abs(U[0] * up[0] + U[1] * up[1] + U[2] * up[2]) > 0.95) up = [1, 0, 0];
  const W = RCS.norm(RCS.cross(U, up)), V = RCS.cross(W, U);
  RCS.obox(K, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], U, V, W, l / 2, hh, hw, col, mat);
};
// something round, turned about an axis: c its middle, ax the axis (unit), prof [[r, t], ...] its outline from one
// end round to the other (r out from the axis, t along it), n sides; smooth round, sharp at each step of the outline
RCS.lathe = (K, c, ax, prof, n, col, mat) => {
  const [e1, e2] = RCS.basis(ax), cs = [];
  for (let k = 0; k <= n; k++) cs.push([Math.cos(k / n * TAU), Math.sin(k / n * TAU)]);
  const P = (r, t, q) => [c[0] + ax[0] * t + (e1[0] * q[0] + e2[0] * q[1]) * r, c[1] + ax[1] * t + (e1[1] * q[0] + e2[1] * q[1]) * r, c[2] + ax[2] * t + (e1[2] * q[0] + e2[2] * q[1]) * r];
  for (let i = 0; i + 1 < prof.length; i++) {
    const [r0, t0] = prof[i], [r1, t1] = prof[i + 1], dr = r1 - r0, dt = t1 - t0, l = Math.hypot(dr, dt);
    if (l < 1e-6 || (r0 < 1e-6 && r1 < 1e-6)) continue;
    const nr = dt / l, na = -dr / l, N = q => [(e1[0] * q[0] + e2[0] * q[1]) * nr + ax[0] * na, (e1[1] * q[0] + e2[1] * q[1]) * nr + ax[1] * na, (e1[2] * q[0] + e2[2] * q[1]) * nr + ax[2] * na];
    for (let k = 0; k < n; k++) { const qa = cs[k], qb = cs[k + 1]; RCS.face(K, [P(r0, t0, qa), P(r0, t0, qb), P(r1, t1, qb), P(r1, t1, qa)], [N(qa), N(qb), N(qb), N(qa)], col, mat); }
  }
};
// a round tube from a to b (radius r0 at a, r1 at b), capped at both ends unless open
RCS.tube = (K, a, b, r0, r1, col, n, mat, open) => {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(d[0], d[1], d[2]) || 1;
  RCS.lathe(K, a, [d[0] / l, d[1] / l, d[2] / l], open ? [[r0, 0], [r1, l]] : [[0, 0], [r0, 0], [r1, l], [0, l]], n || 8, col, mat);
};
// a flat convex outline pushed out along an axis: 'z' (the outline in x, y; from z t0 to t1), 'x' (in z, y) or
// 'y' (in x, z); the two ends in capCol if given
RCS.prism = (K, ax, pts, t0, t1, col, mat, capCol) => {
  const map = ax === 'z' ? (a, b, t) => [a, b, t] : ax === 'x' ? (a, b, t) => [t, b, a] : (a, b, t) => [a, t, b];
  let ca = 0, cb = 0; for (const p of pts) { ca += p[0]; cb += p[1]; } ca /= pts.length; cb /= pts.length;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length]; let na = q[1] - p[1], nb = -(q[0] - p[0]);
    if (na * ((p[0] + q[0]) / 2 - ca) + nb * ((p[1] + q[1]) / 2 - cb) < 0) { na = -na; nb = -nb; }
    RCS.face(K, [map(p[0], p[1], t0), map(q[0], q[1], t0), map(q[0], q[1], t1), map(p[0], p[1], t1)], map(na, nb, 0), col, mat);
  }
  const s = Math.sign(t1 - t0) || 1;
  RCS.poly(K, pts.map(p => map(p[0], p[1], t1)), map(0, 0, s), capCol || col, mat);
  RCS.poly(K, pts.map(p => map(p[0], p[1], t0)), map(0, 0, -s), capCol || col, mat);
};
// a small ball (the kit's icosahedron), for knobs, lamps, bags
RCS.ball = (K, c, r, col, mat, ry) => { const q = K.P(c[0], c[1], c[2]); K.L.ball(q[0], q[1], q[2], r, ry || r, r, K.c(col), mat || 0); RCS.up(K, c[1] + (ry || r)); };

// ---- lettering ----
// the faces of the building: the text's right and the way out of the face, each [x, z]
RCS.FACE = { front: [[1, 0], [0, 1]], back: [[-1, 0], [0, -1]], right: [[0, -1], [1, 0]], left: [[0, 1], [-1, 0]] };
RCS.glyph = ch => RCS.G[ch] || NEON3.G[ch.toUpperCase()];
RCS.width = (str, h) => Math.max(0, str.length * 5.6 - 1.6) * h / 6;
// painted lettering (sign-writing, vinyl, stencils): flat strokes of the neon letters' shapes, o = { x, y, z (its
// middle at the foot), h, face (or R and N, each [x, z]), col, wt (stroke width, in the letters' grid), slant
// (italic), off (how far out of the face), mat (11: plain paint), align ('l' from x) }; returns its width
RCS.paint = (K, str, o) => {
  const [R, N] = o.R ? [o.R, o.N] : RCS.FACE[o.face || 'front'], s = o.h / 6, hw = (o.wt || 0.95) * s / 2, sl = o.slant || 0, off = o.off == null ? 0.12 : o.off;
  const wd = RCS.width(str, o.h), x0 = o.align === 'l' ? 0 : -wd / 2, n = [N[0], 0, N[1]], mat = o.mat == null ? 11 : o.mat;
  const at = (u, v) => [o.x + R[0] * (u + v * sl) + N[0] * off, o.y + v, o.z + R[1] * (u + v * sl) + N[1] * off];
  for (let i = 0; i < str.length; i++) {
    const g = RCS.glyph(str[i]); if (!g) { if (str[i] === '*') { const cx = x0 + i * 5.6 * s + 2 * s; RCS.face(K, [at(cx - hw * 1.2, 3 * s - hw * 1.2), at(cx + hw * 1.2, 3 * s - hw * 1.2), at(cx + hw * 1.2, 3 * s + hw * 1.2), at(cx - hw * 1.2, 3 * s + hw * 1.2)], n, o.col, mat); } continue; }
    const ox = x0 + i * 5.6 * s;
    for (const line of g) for (let k = 0; k + 1 < line.length; k++) {
      const pu = ox + line[k][0] * s, pv = line[k][1] * s, qu = ox + line[k + 1][0] * s, qv = line[k + 1][1] * s;
      const du = qu - pu, dv = qv - pv, l = Math.hypot(du, dv) || 1, tu = du / l * hw, tv = dv / l * hw;
      RCS.face(K, [at(pu - tu - tv, pv - tv + tu), at(qu + tu - tv, qv + tv + tu), at(qu + tu + tv, qv + tv - tu), at(pu - tu + tv, pv - tv - tu)], n, o.col, mat);
    }
  }
  return wd;
};
// neon lettering at any slant: glowing tubes (NEON3.tube) along the same strokes; o as RCS.paint, r the tube
RCS.neon = (K, str, o) => {
  const [R, N] = o.R ? [o.R, o.N] : RCS.FACE[o.face || 'front'], s = o.h / 6, sl = o.slant || 0, off = o.off || 0, r = o.r || Math.max(0.35, o.h * 0.05);
  const col = typeof o.col === 'string' ? hex2rgb(o.col) : o.col, wd = RCS.width(str, o.h), x0 = -wd / 2;
  const at = (u, v) => [o.x + R[0] * (u + v * sl) + N[0] * off, o.y + v, o.z + R[1] * (u + v * sl) + N[1] * off];
  for (let i = 0; i < str.length; i++) {
    const g = RCS.glyph(str[i]); if (!g) continue;
    const ox = x0 + i * 5.6 * s;
    for (const line of g) for (let k = 0; k + 1 < line.length; k++) NEON3.tube(K, at(ox + line[k][0] * s, line[k][1] * s), at(ox + line[k + 1][0] * s, line[k + 1][1] * s), r, col);
  }
  return wd;
};
// a neon line through a list of points (a border, an arc, a needle)
RCS.neonLine = (K, pts, r, col, closed) => { const c = typeof col === 'string' ? hex2rgb(col) : col; for (let i = 0; i + 1 < pts.length + (closed ? 1 : 0); i++) NEON3.tube(K, pts[i], pts[(i + 1) % pts.length], r, c); };
// a grid of cells on a surface (a checkered flag waving, a mural, a banner): pt(s, t) its point for s, t from 0 to
// 1 across and up, nrm(s, t) its normal there, ni by nj cells coloured col(i, j); both sides if two
RCS.grid = (K, pt, nrm, ni, nj, col, mat, two) => {
  for (let i = 0; i < ni; i++) for (let j = 0; j < nj; j++) {
    const s0 = i / ni, s1 = (i + 1) / ni, t0 = j / nj, t1 = (j + 1) / nj, c = col(i, j), n = nrm((s0 + s1) / 2, (t0 + t1) / 2);
    const q = [pt(s0, t0), pt(s1, t0), pt(s1, t1), pt(s0, t1)];
    RCS.face(K, q, n, c, mat);
    if (two) RCS.face(K, q, [-n[0], -n[1], -n[2]], c, mat);
  }
};
RCS.checks = (a, b) => (i, j) => (i + j) % 2 ? a : b;

// ---- corrugated steel siding ----
// One face of the shed (or of the liner inside it), its ribs modelled: o = { f (face), p (its plane: z for the front
// and back, x for the sides), u0, u1 (its run, in the face's own across: to the right as you look at it), top (a
// height, or a function of u for a gable's sloping top), bands ([y0, y1, colour, kind]: 'm' bare metal (the
// shader's corrugated steel, material 1), 'p' painted (material 11), 'c' checks (colour and a second colour, two
// rows of square cells)), inside (true: the liner, facing in, plain), rib (rib depth) }. Ribs every RCS.ST on a
// grid shared by every piece, so they run straight on through a wall above and below its openings
RCS.corr = (K, o) => {
  const [R, N] = RCS.FACE[o.f], st = RCS.ST, sg = o.inside ? -1 : 1, rd = (o.rib || 0.5) * sg, base = o.f === 'front' || o.f === 'back' ? [0, o.p] : [o.p, 0];
  const top = typeof o.top === 'function' ? o.top : () => o.top, n3 = [N[0] * sg, 0, N[1] * sg];
  const pt = (u, y, d) => [base[0] + R[0] * u + N[0] * d, y, base[1] + R[1] * u + N[1] * d];
  const ribs = []; for (let u = Math.ceil((o.u0 + 1) / st) * st; u <= o.u1 - 1; u += st) ribs.push(u);
  const cuts = [o.u0, ...ribs, o.u1];
  const kindOf = b => o.inside ? [b[2], 0] : b[3] === 'm' ? [b[2], 1] : [b[2], 11];
  // (a band's piece from ua to ub, its top following the wall's top where that is lower)
  const span = (ua, ub, b, col, mat, d0, d1, n) => {
    const ta = Math.min(b[1], top(ua)), tb = Math.min(b[1], top(ub));
    if (ta <= b[0] + 0.01 && tb <= b[0] + 0.01) return;
    const y0 = b[0], ya = Math.max(ta, y0), yb = Math.max(tb, y0), info = 3.1;
    const aux = mat === 1 ? [[ua, y0, RCS.H, info], [ub, y0, RCS.H, info], [ub, yb, RCS.H, info], [ua, ya, RCS.H, info]] : null;
    RCS.face(K, [pt(ua, y0, d0), pt(ub, y0, d1), pt(ub, yb, d1), pt(ua, ya, d0)], n, col, mat, aux);
  };
  for (const b of o.bands) {
    const [col, mat] = kindOf(b), check = b[3] === 'c';
    for (let i = 0; i + 1 < cuts.length; i++) {
      const ua = cuts[i], ub = cuts[i + 1];
      if (check) { const rh = (b[1] - b[0]) / 2; for (let j = 0; j < 2; j++) span(ua, ub, [b[0] + rh * j, b[0] + rh * (j + 1)], (Math.round(ua / st) + j) % 2 ? b[2] : b[4], 11, 0, 0, n3); }
      else span(ua, ub, b, col, mat, 0, 0, n3);
    }
    // the ribs: a trapezoid standing out rd, shaded softer than its real slopes
    const nl = [N[0] * sg * 0.85 - R[0] * 0.5, 0, N[1] * sg * 0.85 - R[1] * 0.5], nr = [N[0] * sg * 0.85 + R[0] * 0.5, 0, N[1] * sg * 0.85 + R[1] * 0.5];
    for (const u of ribs) {
      const parts = check ? [[b[0], (b[0] + b[1]) / 2, 0], [(b[0] + b[1]) / 2, b[1], 1]] : [[b[0], b[1], 0]];
      for (const [y0, y1, j] of parts) {
        const c = check ? ((Math.round(u / st) + j) % 2 ? b[2] : b[4]) : col, m = check ? 11 : mat, bb = [y0, y1];
        span(u - 0.7, u - 0.3, bb, c, m, 0, rd, nl); span(u - 0.3, u + 0.3, bb, c, m, rd, rd, n3); span(u + 0.3, u + 0.7, bb, c, m, rd, 0, nr);
      }
    }
  }
};
// the siding's bands, bottom to top: the black wainscot, the wall, the orange racing stripe, a white pinstripe and a
// band of checks under the eaves
RCS.BANDS = () => { const C = RCS.C; return [[0, 10, C.wain, 'm'], [10, 39, C.wall, 'm'], [39, 45, C.orange, 'p'], [45, 46.2, C.wall, 'm'], [46.2, 47.4, C.white, 'p'], [47.4, 49.6, C.wall, 'm'], [49.6, 55.6, C.black, 'c', C.white], [55.6, 99, C.wall, 'm']]; };
RCS.gableTop = u => RCS.ry(u);

// ---- a car, built the way the game's own are: a lofted body and glasshouse, wheels, lamps and trim ----
// For the cars up on the lifts, the race car on its stands and the project car under its tarp. o = { x, y (the
// bottom of its tyres, sitting on them), z, a (its heading: the nose toward [cos a, sin a] in x and z), col (paint),
// col2 (stripes), kind ('coupe', 'hatch', 'race', 'tarp'), wheels (false: off, the hubs and brakes bare), hang (how
// far the wheels droop below the body when it is held up by its sills, on a lift or on stands), glass (material for
// its windows: 20 see-through, 3 dark) }
RCS.STATIONS = {
  // [u along it, bottom, top in the middle, shoulder height, half width at the shoulder, half width at the bottom]
  coupe: [[22, 3.0, 5.0, 4.6, 7.0, 6.0], [21, 2.2, 6.3, 5.8, 8.2, 7.2], [18.5, 1.8, 7.1, 6.7, 8.7, 7.9], [14, 1.7, 7.7, 7.3, 8.9, 8.1], [8, 1.7, 8.2, 7.8, 8.9, 8.1],
    [4.5, 1.7, 8.4, 8.1, 8.9, 8.1], [-4, 1.7, 8.5, 8.3, 9.0, 8.2], [-11, 1.7, 8.7, 8.4, 9.0, 8.2], [-16, 1.8, 8.9, 8.6, 8.9, 8.1], [-20, 2.2, 8.8, 8.3, 8.5, 7.6], [-21.6, 2.8, 8.3, 7.6, 7.8, 7.0], [-22, 3.4, 7.3, 6.6, 7.0, 6.2]],
  hatch: [[20, 3.0, 5.4, 5.0, 7.0, 6.2], [19, 2.2, 6.6, 6.2, 8.0, 7.2], [16.5, 1.9, 7.4, 7.0, 8.5, 7.8], [12, 1.8, 7.9, 7.5, 8.6, 7.9], [6, 1.8, 8.4, 8.0, 8.6, 7.9],
    [3, 1.8, 8.6, 8.3, 8.6, 7.9], [-6, 1.8, 8.8, 8.5, 8.6, 7.9], [-14, 1.9, 9.0, 8.7, 8.5, 7.8], [-18, 2.2, 9.0, 8.6, 8.2, 7.4], [-19.6, 2.8, 8.6, 8.0, 7.8, 7.0], [-20, 3.4, 7.8, 7.0, 7.2, 6.4]],
};
// the glasshouse: [u, roof height (the belt where it meets the body), half width at the roof]
RCS.GLASS = {
  coupe: [[5, 0, 7.4], [-0.5, 12.4, 6.4], [-7.5, 12.3, 6.4], [-13.5, 0, 7.4]],
  hatch: [[3.5, 0, 7.2], [-2, 13.2, 6.5], [-15.5, 13.0, 6.4], [-18.4, 0, 6.8]],
};
RCS.car = (K, o) => {
  const C = RCS.C, kind = o.kind || 'coupe', shape = kind === 'hatch' ? 'hatch' : 'coupe', ST = RCS.STATIONS[shape], GL = RCS.GLASS[shape];
  const ca = Math.cos(o.a), sa = Math.sin(o.a), tarp = kind === 'tarp', race = kind === 'race';
  const wy = 3.4 - (o.hang || 0); // (the wheels' middle, below where they sit when they hang)
  const P = (u, v, w) => [o.x + ca * u - sa * w, o.y + v, o.z + sa * u + ca * w];
  const Dn = (u, v, w) => [ca * u - sa * w, v, sa * u + ca * w];
  const paint = o.col || C.red, dark = [18, 18, 20], gm = o.glass === undefined ? 3 : o.glass, gcol = gm === 20 ? [150, 170, 185] : [34, 42, 52];
  const grow = tarp ? 0.7 : 0, jit = (i, k) => tarp ? (hash2(i * 3.1 + o.x * 0.01, k * 1.7 + o.z * 0.01) - 0.5) * 0.9 : 0;
  // the body: a ring of eight corners at each station, faces between them, outward from the car's middle line
  const ring = (s, i) => {
    const [u, b, t, shH, hw0, hb0] = s, hw = hw0 + grow, hb = hb0 + grow, bt = tarp ? Math.max(1.0, b - 1.4) : b;
    let tt = t; if (tarp) { let g = 0; for (let k = 0; k + 1 < GL.length; k++) { const [u0, r0] = GL[k], [u1, r1] = GL[k + 1]; if (u <= u0 && u >= u1) { const f = (u0 - u) / (u0 - u1); g = Math.max(g, r0 + (r1 - r0) * f); } } tt = Math.max(t, g ? shH + (g - shH) * 0.96 : t) + 0.6; }
    return [[u, bt, -hb], [u, bt + 1.6, -hw - jit(i, 1)], [u, shH + jit(i, 2), -hw - jit(i, 3)], [u, tt + jit(i, 4), -(hw - 1.4)], [u, tt + jit(i, 5), hw - 1.4], [u, shH + jit(i, 6), hw + jit(i, 7)], [u, bt + 1.6, hw + jit(i, 8)], [u, bt, hb]];
  };
  const rings = ST.map(ring), body = tarp ? (o.col || [44, 70, 128]) : paint;
  const outward = (q, cu) => { let mx = 0, my = 0, mz = 0; for (const p of q) { mx += p[0]; my += p[1]; mz += p[2]; } return [mx / 4 - cu, my / 4 - 6, mz / 4]; };
  // (the race car's cockpit is open under its glasshouse: no panel across at the belt, and the body's inside faces
  // show as its bare tub, the floor and the inner skins of the doors)
  const cabin = i => race && ST[i][0] <= GL[0][0] && ST[i + 1][0] >= GL[GL.length - 1][0];
  for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < 8; k++) {
    const a = rings[i][k], b = rings[i][(k + 1) % 8], c = rings[i + 1][(k + 1) % 8], d = rings[i + 1][k];
    const q = [a, b, c, d], mid = outward(q, (a[0] + c[0]) / 2 * 0.3);
    const col = k === 7 ? dark : (race && (k === 2 || k === 4) ? o.col2 || C.black : body);
    if (cabin(i) && k === 3) continue;
    RCS.face(K, q.map(p => P(...p)), Dn(...mid), col, 0);
    if (cabin(i)) RCS.face(K, q.map(p => P(p[0], k === 7 ? p[1] + 0.8 : p[1], p[2])), Dn(-mid[0], -mid[1], -mid[2]), [46, 46, 50], 0);
  }
  for (const [rr, s] of [[rings[0], 1], [rings[rings.length - 1], -1]]) RCS.poly(K, rr.map(p => P(...p)), Dn(s, 0, 0), tarp ? body : RCS.sh(paint, 0.9), 0);
  // the glasshouse over the belt: glass at the sides and ends, the roof in the body's colour
  const beltAt = u => { for (let i = 0; i + 1 < ST.length; i++) if (u <= ST[i][0] && u >= ST[i + 1][0]) { const f = (ST[i][0] - u) / (ST[i][0] - ST[i + 1][0]); return [ST[i][3] + (ST[i + 1][3] - ST[i][3]) * f, ST[i][4] + (ST[i + 1][4] - ST[i][4]) * f]; } return [ST[0][3], ST[0][4]]; };
  if (!tarp) {
    const gr = GL.map(([u, ry, rw]) => { const [bh, bw] = beltAt(u); const y = ry || bh; return { u, bh, bw: bw - 0.3, y, rw: ry ? rw : bw - 0.3 }; });
    for (let i = 0; i + 1 < gr.length; i++) {
      const A = gr[i], B = gr[i + 1];
      for (const sd of [-1, 1]) RCS.face(K, [P(A.u, A.bh, sd * A.bw), P(B.u, B.bh, sd * B.bw), P(B.u, B.y, sd * B.rw), P(A.u, A.y, sd * A.rw)], Dn(0, 0.35, sd), gcol, gm);
      const top = [P(A.u, A.y, -A.rw), P(B.u, B.y, -B.rw), P(B.u, B.y, B.rw), P(A.u, A.y, A.rw)];
      RCS.face(K, top, Dn(i === 0 ? 0.8 : i === gr.length - 2 ? -0.8 : 0, 1, 0), i === 1 ? paint : gcol, i === 1 ? 0 : gm);
      // (its inside: the headliner and the pillars' trim, so that it is closed seen from below or through the glass)
      RCS.face(K, top, Dn(i === 0 ? -0.8 : i === gr.length - 2 ? 0.8 : 0, -1, 0), [40, 40, 44], 0);
      for (const sd of [-1, 1]) RCS.face(K, [P(A.u, A.bh, sd * A.bw), P(B.u, B.bh, sd * B.bw), P(B.u, B.y, sd * B.rw), P(A.u, A.y, sd * A.rw)], Dn(0, -0.35, -sd), [40, 40, 44], 0);
    }
    if (race) {
      // the dash across the front of the cockpit, its gauges, the shift lever
      RCS.obox(K, P(3.6, 7.6, 0), Dn(1, 0, 0), [0, 1, 0], Dn(0, 0, 1), 1.2, 0.8, 7.6, [30, 30, 32], 0);
      for (const w of [2.4, 3.6, 4.6]) RCS.lathe(K, P(2.38, 7.9, w), Dn(-1, 0, 0), [[0, 0], [0.45, 0], [0.45, 0.1], [0, 0.1]], 8, [230, 230, 220], 16);
      RCS.tube(K, P(0.5, 3.4, 0.6), P(0.2, 6.6, 0.6), 0.15, 0.15, [190, 190, 190], 4); RCS.ball(K, P(0.2, 6.8, 0.6), 0.4, C.black);
    }
    // the pillars over the glass, in the body's colour: A at the windscreen, B in the middle, C at the back
    const pil = (u0, u1, y0, y1, sd, w0, w1) => RCS.face(K, [P(u0, y0, sd * w0), P(u0 + 1.1, y0, sd * w0), P(u1 + 1.1, y1, sd * w1), P(u1, y1, sd * w1)], Dn(0, 0.3, sd), paint, 0);
    for (const sd of [-1, 1]) {
      const g0 = gr[0], g1 = gr[1], g2 = gr[2], g3 = gr[3];
      pil(g0.u - 0.6, g1.u - 0.3, g0.bh + 0.05, g1.y - 0.05, sd, g0.bw + 0.06, g1.rw + 0.06);
      const bu = (g1.u + g2.u) / 2 - 1; pil(bu, bu, beltAt(bu)[0] + 0.05, g1.y - 0.05, sd, beltAt(bu)[1] - 0.24, g1.rw + 0.06);
      pil(g2.u - 0.4, g3.u + 1.2, g2.y - 0.05, g3.bh + 0.05, sd, g2.rw + 0.06, g3.bw + 0.06);
      // the door's shut lines and handle, the mirror
      RCS.face(K, [P(3.6, 2.2, sd * 9.02), P(3.9, 2.2, sd * 9.02), P(3.9, 8.0, sd * 9.02), P(3.6, 8.0, sd * 9.02)], Dn(0, 0, sd), dark, 0);
      RCS.face(K, [P(-9.6, 2.2, sd * 9.05), P(-9.3, 2.2, sd * 9.05), P(-9.3, 8.1, sd * 9.05), P(-9.6, 8.1, sd * 9.05)], Dn(0, 0, sd), dark, 0);
      RCS.obox(K, P(-6.8, 7.0, sd * 9.15), Dn(1, 0, 0), [0, 1, 0], Dn(0, 0, sd), 1.0, 0.22, 0.12, RCS.sh(paint, 0.8), 0);
      RCS.obox(K, P(3.4, 8.9, sd * 9.6), Dn(1, 0, 0), [0, 1, 0], Dn(0, 0, sd), 0.9, 0.7, 0.7, race ? C.black : paint, 0);
    }
  }
  // lamps, grille, plates, exhausts
  if (!tarp) {
    const nose = ST[1][0] + 0.35, tail = ST[ST.length - 2][0] - 0.35;
    for (const sd of [-1, 1]) {
      RCS.face(K, [P(nose, 5.0, sd * 4.4), P(nose, 5.0, sd * 7.4), P(nose - 1.2, 6.2, sd * 7.6), P(nose - 1.2, 6.2, sd * 4.6)], Dn(1, 0.5, 0), [240, 240, 236], 5);
      RCS.face(K, [P(tail, 6.6, sd * 4.0), P(tail, 6.6, sd * 7.4), P(tail, 7.8, sd * 7.2), P(tail, 7.8, sd * 4.2)], Dn(-1, 0, 0), [200, 30, 30], 6);
      RCS.lathe(K, P(ST[ST.length - 1][0] - 0.2, 3.0, sd * 4.5), Dn(-1, 0, 0), [[0.9, -0.5], [0.9, 0.8], [0.6, 0.8], [0.6, -0.4]], 8, [190, 192, 196], 0);
    }
    RCS.face(K, [P(ST[0][0] + 0.05, 3.3, -3.6), P(ST[0][0] + 0.05, 3.3, 3.6), P(ST[0][0] + 0.05, 4.8, 3.6), P(ST[0][0] + 0.05, 4.8, -3.6)], Dn(1, 0, 0), dark, 0);
    RCS.face(K, [P(ST[0][0] + 0.1, 3.4, -2.2), P(ST[0][0] + 0.1, 3.4, 2.2), P(ST[0][0] + 0.1, 4.6, 2.2), P(ST[0][0] + 0.1, 4.6, -2.2)], Dn(1, 0, 0), C.white, 0);
    const te = ST[ST.length - 1][0] - 0.05;
    RCS.face(K, [P(te, 4.4, -2.4), P(te, 4.4, 2.4), P(te, 5.8, 2.4), P(te, 5.8, -2.4)], Dn(-1, 0, 0), [232, 230, 210], 0);
    // a ducktail on the coupe, a big wing on its uprights on the race car
    if (kind === 'coupe') RCS.obox(K, P(-20.6, 9.2, 0), Dn(1, 0, 0), [0, 1, 0], Dn(0, 0, 1), 1.4, 0.3, 7.4, paint, 0);
    if (race) {
      RCS.obox(K, P(-20.2, 14.6, 0), RCS.norm(Dn(1, -0.12, 0)), [0, 1, 0], Dn(0, 0, 1), 2.6, 0.25, 8.6, C.black, 0);
      for (const sd of [-1, 1]) { RCS.obox(K, P(-20.2, 14.6, sd * 8.8), Dn(1, 0, 0), [0, 1, 0], Dn(0, 0, 1), 3.0, 1.8, 0.15, paint, 0); RCS.bar(K, P(-19.6, 9.0, sd * 4.5), P(-20.2, 14.4, sd * 4.5), 0.3, 0.9, C.black, 0, Dn(1, 0, 0)); }
      RCS.obox(K, P(22.4, 1.6, 0), Dn(1, 0, 0), [0, 1, 0], Dn(0, 0, 1), 1.4, 0.25, 8.4, C.black, 0); // (the splitter)
      // the roll cage, seen through the windows: hoops and bars of tube
      const cg = [190, 192, 196];
      for (const u of [1.5, -7]) { RCS.tube(K, P(u, 3, -6.4), P(u, 11.4, -5.6), 0.3, 0.3, cg, 6); RCS.tube(K, P(u, 3, 6.4), P(u, 11.4, 5.6), 0.3, 0.3, cg, 6); RCS.tube(K, P(u, 11.4, -5.6), P(u, 11.4, 5.6), 0.3, 0.3, cg, 6); }
      for (const sd of [-1, 1]) { RCS.tube(K, P(1.5, 11.4, sd * 5.6), P(-7, 11.4, sd * 5.6), 0.3, 0.3, cg, 6); RCS.tube(K, P(-7, 11.4, sd * 5.6), P(-14, 4, sd * 5.6), 0.3, 0.3, cg, 6); RCS.tube(K, P(1.5, 6.5, sd * 6.4), P(-7, 6.5, sd * 6.4), 0.3, 0.3, cg, 6); }
      RCS.tube(K, P(-7, 11.4, -5.6), P(1.5, 3, 5.8), 0.3, 0.3, cg, 6);
      // a bucket seat and the wheel
      RCS.obox(K, P(-2.5, 6.0, 3.2), Dn(1, 0, 0), [0, 1, 0], Dn(0, 0, 1), 2.2, 2.6, 2.0, [30, 30, 34], 0);
      RCS.lathe(K, P(1.8, 7.2, 3.2), RCS.norm(Dn(-1, 0.6, 0)), [[1.5, -0.15], [1.5, 0.15], [1.1, 0.15], [1.1, -0.15]], 10, [24, 24, 26], 0);
      // its numbers: a white roundel with 77 on each door, tow hooks
      for (const sd of [-1, 1]) {
        const ctr = [-2.5, 5.2];
        RCS.grid(K, (s, t) => { const a = s * TAU, r = t * 2.8; return P(ctr[0] + Math.cos(a) * r, ctr[1] + Math.sin(a) * r, sd * 9.08); }, () => Dn(0, 0, sd), 12, 1, () => C.white, 11);
        RCS.paint(K, '77', { R: [ca * sd, sa * sd], N: [-sa * sd, ca * sd], x: P(-2.5, 0, sd * 9.0)[0], y: P(0, 3.6, 0)[1], z: P(-2.5, 0, sd * 9.0)[2], h: 3.2, col: C.black, off: 0.2, wt: 1.2 });
      }
      RCS.obox(K, P(22.6, 3.2, 3.6), Dn(1, 0, 0), [0, 1, 0], Dn(0, 0, 1), 0.8, 0.3, 0.3, C.red, 0);
    }
  } else {
    // the tarp's bungee cords over it, and two bricks holding it down
    for (const u of [12, -2, -14]) { const s = ST.find(x => x[0] <= u) || ST[ST.length - 1]; RCS.tube(K, P(u, 2.6, -s[4] - 0.8), P(u, 12.9, -3), 0.18, 0.18, [20, 20, 20], 5, 0, true); RCS.tube(K, P(u, 12.9, -3), P(u, 12.9, 3), 0.18, 0.18, [20, 20, 20], 5, 0, true); RCS.tube(K, P(u, 12.9, 3), P(u, 2.6, s[4] + 0.8), 0.18, 0.18, [20, 20, 20], 5, 0, true); }
    RCS.obox(K, P(-3, 13.6, 1.5), Dn(1, 0, 0.2), [0, 1, 0], Dn(-0.2, 0, 1), 1.8, 0.6, 0.9, [150, 62, 44], 0);
    RCS.obox(K, P(9, 9.6, -2), Dn(1, 0, -0.3), [0, 1, 0], Dn(0.3, 0, 1), 1.8, 0.6, 0.9, [150, 62, 44], 0);
  }
  // the wheels: tyre, rim with five spokes, the brake disc and its calliper (orange); off, only the hub and brake
  for (const wu of [14, -14]) for (const sd of [-1, 1]) {
    const wc = P(wu, wy, sd * 7.6), ax = Dn(0, 0, sd);
    // (a dark arch over each wheel, the gap in the body)
    if (!tarp) RCS.grid(K, (s, t) => { const a = Math.PI * s, r = 3.9 + t * 0.9; return P(wu + Math.cos(a) * r, 3.4 + Math.sin(a) * r * 0.9, sd * 9.03); }, () => Dn(0, 0, sd), 8, 1, () => dark, 0);
    RCS.lathe(K, RCS.add(wc, ax, -0.6), ax, [[1.0, -0.3], [2.3, -0.3], [2.3, 0.3], [1.0, 0.3]], 12, [70, 70, 74], 0);
    RCS.obox(K, RCS.add(P(wu + (wu > 0 ? -1.6 : 1.6), wy + 1.4, sd * 6.9), ax, 0), Dn(1, 0, 0), [0, 1, 0], ax, 0.6, 1.0, 0.55, [236, 110, 20], 0);
    if (o.wheels === false) { RCS.lathe(K, wc, ax, [[0, -0.6], [1.0, -0.6], [1.0, 0.6], [0, 0.6]], 8, [80, 80, 84], 0); for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; RCS.tube(K, RCS.add(RCS.add(wc, Dn(Math.cos(a), Math.sin(a), 0), 0.75), ax, 0.4), RCS.add(RCS.add(wc, Dn(Math.cos(a), Math.sin(a), 0), 0.75), ax, 1.4), 0.12, 0.12, [200, 200, 190], 5); } continue; }
    RCS.wheel(K, RCS.add(wc, ax, 0.3), ax, tarp ? 3.2 : 3.4, tarp ? [120, 84, 60] : race ? [40, 40, 44] : C.rim, tarp);
  }
};
// a wheel and tyre about the axis ax (pointing out of its face), middle c: the tyre's tread and rounded shoulders,
// the rim's lip and dish, five spokes, a centre cap; old (rusty steel, and flat at the bottom) for the project car
RCS.wheel = (K, c, ax, r, rimC, old) => {
  const C = RCS.C, w = 1.45, ri = r * 0.66;
  RCS.lathe(K, c, ax, [[ri, -w], [r - 0.55, -w], [r, -w + 0.5], [r, w - 0.5], [r - 0.55, w], [ri, w], [ri - 0.05, w - 0.2]], 16, C.tyre, 0);
  RCS.lathe(K, c, ax, [[ri, w - 0.15], [ri - 0.3, w - 0.05], [ri - 0.45, w - 0.5], [0.8, w - 0.6], [0.8, w - 0.3], [0, w - 0.3]], 14, rimC, 0);
  if (!old) for (let k = 0; k < 5; k++) {
    const [e1, e2] = RCS.basis(ax), a = k / 5 * TAU, d = [e1[0] * Math.cos(a) + e2[0] * Math.sin(a), e1[1] * Math.cos(a) + e2[1] * Math.sin(a), e1[2] * Math.cos(a) + e2[2] * Math.sin(a)];
    RCS.bar(K, RCS.add(RCS.add(c, ax, w - 0.25), d, 0.8), RCS.add(RCS.add(c, ax, w - 0.25), d, ri - 0.35), 0.38, 0.18, rimC, 0, ax);
  }
  RCS.lathe(K, RCS.add(c, ax, w - 0.25), ax, [[0, 0], [0.7, 0], [0.5, 0.25], [0, 0.3]], 8, old ? [90, 70, 56] : [40, 40, 44], 0);
};
// a loose tyre (no rim) about the axis ax: for stacks, piles and the tyre machine
RCS.tyre = (K, c, ax, r, w, col) => RCS.lathe(K, c, ax, [[r * 0.64, -w], [r - 0.5, -w], [r, -w + 0.5], [r, w - 0.5], [r - 0.5, w], [r * 0.64, w], [r * 0.62, 0], [r * 0.64, -w]], 14, col || RCS.C.tyre, 0);

// =====================================================================================================
// ---- the outside (drawn with the city's materials, casting the sun's shadow) ----
// =====================================================================================================
RCS.shell = K => {
  RCS.walls(K); RCS.roof(K); RCS.front(K); RCS.gables(K); RCS.back(K); RCS.roofTop(K); RCS.roofSign(K);
  RCS.pole(K); RCS.lot(K); RCS.yard(K); RCS.backdrop(K);
};

// the steel shed's four walls, their ribs, the trims at the corners and along the foot, the concrete curb
RCS.walls = K => {
  const { X0, X1, ZF, ZB, H, C } = RCS, B = RCS.BANDS();
  // the front: above the storefront and the three doors, and the piers between them, full height
  const runs = [[X0, -131, 0], [-131, -71, 32], [-71, -63, 0], [-63, -27, 37.5], [-27, -21, 0], [-21, 13, 37.5], [13, 19, 0], [19, 85, 37.5], [85, X1, 0]];
  for (const [u0, u1, y0] of runs) RCS.corr(K, { f: 'front', p: ZF, u0, u1, top: H, bands: y0 ? B.filter(b => b[1] > y0).map(b => [Math.max(b[0], y0), ...b.slice(1)]) : B });
  RCS.corr(K, { f: 'back', p: ZB, u0: -X1, u1: -X0, top: H, bands: B });
  RCS.corr(K, { f: 'left', p: X0, u0: ZB, u1: ZF, top: RCS.gableTop, bands: B });
  RCS.corr(K, { f: 'right', p: X1, u0: -ZF, u1: -ZB, top: RCS.gableTop, bands: B });
  // corner trims (an angle of black flashing up each corner), a base trim along the foot and the concrete curb
  for (const [x, z, sx, sz] of [[X0, ZF, -1, 1], [X1, ZF, 1, 1], [X1, ZB, 1, -1], [X0, ZB, -1, -1]]) {
    const top = H;
    K.box(Math.min(x, x + sx * 1.0), 0, Math.min(z - sz * 2.6, z + sz * 0.8), Math.max(x, x + sx * 1.0), top, Math.max(z - sz * 2.6, z + sz * 0.8), C.trim, 11);
    K.box(Math.min(x - sx * 2.6, x + sx * 0.8), 0, Math.min(z, z + sz * 1.0), Math.max(x - sx * 2.6, x + sx * 0.8), top, Math.max(z, z + sz * 1.0), C.trim, 11);
  }
  K.box(X0 - 0.8, 0, ZF - 0.2, -131, 1.4, ZF + 1.2, C.concrete);
  for (const [a, b] of [[-71, -63], [-27, -21], [13, 19], [85, X1]]) K.box(a, 0, ZF - 0.2, b, 1.4, ZF + 1.2, C.concrete);
  K.box(X0 - 0.8, 0, ZB - 1.2, X1 + 0.8, 1.4, ZB + 0.2, C.concrete);
  K.box(X0 - 1.2, 0, ZB, X0 + 0.2, 1.4, ZF, C.concrete); K.box(X1 - 0.2, 0, ZB, X1 + 1.2, 1.4, ZF, C.concrete);
  K.box(X0, 1.4, ZB - 0.9, X1, 2.0, ZB - 0.2, C.trim, 11);
  for (const x of [X0 - 0.55, X1 + 0.55]) K.box(x - 0.35, 1.4, ZB, x + 0.35, 2.0, ZF, C.trim, 11);
};

// the roof: two corrugated slopes (ribs running down them), the skylight strips, the ridge cap, the eaves' fascia and
// gutters, the rakes' trim along each gable, the soffits under the overhangs
RCS.roof = K => {
  const { X0, X1, ZF, ZB, RISE, C, ST } = RCS, ry = RCS.ry, ox = 2.2, oz = 2.4, xa = X0 - ox, xb = X1 + ox, ze = ZF + oz;
  for (const s of [1, -1]) {
    const nrm = RCS.norm([0, 1, s * RISE]), at = (x, z, d) => [x, ry(z) + nrm[1] * d, z + nrm[2] * d];
    const cuts = [xa]; for (let x = Math.ceil((xa + 1) / ST) * ST; x <= xb - 1; x += ST) cuts.push(x); cuts.push(xb);
    const isSky = (x0, x1) => RCS.SKY.some(([a, b]) => x0 >= a - 0.01 && x1 <= b + 0.01);
    for (let i = 0; i + 1 < cuts.length; i++) {
      const x0 = cuts[i], x1 = cuts[i + 1], sky = isSky(x0, x1), zs = sky ? [0, 14, 56, ze] : [0, ze];
      for (let k = 0; k + 1 < zs.length; k++) {
        const za = s * zs[k], zb = s * zs[k + 1], col = sky && k === 1 ? C.sky : C.roof;
        RCS.face(K, [at(x0, za, 0), at(x1, za, 0), at(x1, zb, 0), at(x0, zb, 0)], nrm, col, 11);
      }
    }
    // the ribs, from eave to ridge, with their open ends closed at the eave
    for (let i = 1; i + 1 < cuts.length; i++) {
      const x = cuts[i], sky = (z0, z1) => isSky(x - 1, x + 1) && z0 >= 14 && z1 <= 56;
      const zs = isSky(x - 1, x + 1) ? [0, 14, 56, ze] : [0, ze];
      const nl = RCS.norm([-0.5, nrm[1] * 0.85, nrm[2] * 0.85]), nr = RCS.norm([0.5, nrm[1] * 0.85, nrm[2] * 0.85]);
      for (let k = 0; k + 1 < zs.length; k++) {
        const za = s * zs[k], zb = s * zs[k + 1], col = sky(zs[k], zs[k + 1]) ? C.sky : C.roof;
        RCS.face(K, [at(x - 0.75, za, 0), at(x - 0.3, za, 0.55), at(x - 0.3, zb, 0.55), at(x - 0.75, zb, 0)], nl, col, 11);
        RCS.face(K, [at(x - 0.3, za, 0.55), at(x + 0.3, za, 0.55), at(x + 0.3, zb, 0.55), at(x - 0.3, zb, 0.55)], nrm, col, 11);
        RCS.face(K, [at(x + 0.3, za, 0.55), at(x + 0.75, za, 0), at(x + 0.75, zb, 0), at(x + 0.3, zb, 0.55)], nr, col, 11);
      }
      RCS.face(K, [at(x - 0.75, s * ze, 0), at(x + 0.75, s * ze, 0), at(x + 0.3, s * ze, 0.55), at(x - 0.3, s * ze, 0.55)], [0, 0, s], C.roof, 11);
    }
    // the soffit under the eave's overhang, the fascia along its edge and the gutter (a K-style box with its bead)
    const ye = ry(ze);
    RCS.face(K, [[xa, ry(ZF) - 0.6, s * ZF], [xb, ry(ZF) - 0.6, s * ZF], [xb, ye - 0.6, s * ze], [xa, ye - 0.6, s * ze]], [0, -1, 0], C.trim, 11);
    K.box(xa, ye - 2.4, Math.min(s * ze, s * (ze + 0.4)), xb, ye + 0.7, Math.max(s * ze, s * (ze + 0.4)), C.trim, 11);
    const g0 = ze + 0.4, g1 = ze + 3.4, gy = ye - 3.4;
    K.box(xa - 0.4, gy, Math.min(s * g0, s * g1), xb + 0.4, gy + 0.35, Math.max(s * g0, s * g1), C.trim, 11);
    K.box(xa - 0.4, gy, Math.min(s * (g1 - 0.35), s * g1), xb + 0.4, ye - 0.2, Math.max(s * (g1 - 0.35), s * g1), C.trim, 11);
    K.box(xa - 0.4, ye - 0.9, Math.min(s * (g1 - 0.5), s * (g1 + 0.35)), xb + 0.4, ye - 0.1, Math.max(s * (g1 - 0.5), s * (g1 + 0.35)), C.trim, 11);
    for (const x of [xa - 0.4, xb + 0.4]) K.box(x - 0.2, gy, Math.min(s * g0, s * g1), x + 0.2, ye - 0.3, Math.max(s * g0, s * g1), C.trim, 11);
    for (let x = xa + 6; x < xb - 2; x += 12) K.box(x - 0.3, ye - 0.35, Math.min(s * ze, s * g1), x + 0.3, ye - 0.15, Math.max(s * ze, s * g1), C.galv, 11);
  }
  // the ridge cap, bent over the top of both slopes
  const rc = (s, d) => [0, RCS.ry(s * 3.2) + d, s * 3.2];
  for (const s of [1, -1]) RCS.face(K, [[xa, RCS.ry(0) + 0.85, 0], [xb, RCS.ry(0) + 0.85, 0], [xb, rc(s, 0.7)[1], s * 3.2], [xa, rc(s, 0.7)[1], s * 3.2]], RCS.norm([0, 1, s * 0.3]), RCS.sh(C.roof, 0.92), 11);
  // the rakes: a trim along each gable's sloping edge, and the soffit under the rake's overhang
  for (const [x, sx] of [[xa, -1], [xb, 1]]) for (const s of [1, -1]) {
    RCS.bar(K, [x, RCS.ry(s * ze) - 0.6, s * ze], [x, RCS.ry(0) + 0.3, 0], 0.4, 1.5, C.trim, 11, [0, 1, 0]);
    const xw = sx < 0 ? X0 : X1;
    RCS.face(K, [[x, RCS.ry(s * ze) - 0.6, s * ze], [xw, RCS.ry(s * ze) - 0.6, s * ze], [xw, RCS.ry(0) - 0.6, 0], [x, RCS.ry(0) - 0.6, 0]], [0, -1, 0], C.trim, 11);
  }
};

// a wall pack: a squat bronze lamp box with a sloping visor and its lens glowing at night, at (x, y) on a face
RCS.wallPack = (K, face, x, y, wallPos) => {
  const [R, N] = RCS.FACE[face], o = (u, v, d) => face === 'front' || face === 'back' ? [R[0] * u, v, wallPos + N[1] * d] : [wallPos + N[0] * d, v, R[1] * u];
  const U = [R[0], 0, R[1]], Nn = [N[0], 0, N[1]], c = o(x, y, 2.0);
  RCS.obox(K, c, U, [0, 1, 0], Nn, 2.0, 1.6, 1.4, [58, 50, 42], 11);
  RCS.face(K, [o(x - 1.8, y - 1.6, 3.4), o(x + 1.8, y - 1.6, 3.4), o(x + 1.8, y - 0.2, 3.55), o(x - 1.8, y - 0.2, 3.55)], RCS.norm([N[0], -0.5, N[1]]), [255, 236, 200], 2);
  RCS.face(K, [o(x - 2.1, y + 1.6, 0.6), o(x + 2.1, y + 1.6, 0.6), o(x + 2.1, y + 1.4, 3.7), o(x - 2.1, y + 1.4, 3.7)], [0, 1, 0], [52, 46, 40], 11);
};

// the front: the showroom's storefront and its canopy, the roll-up doors (shut ones from outside; the open bay's
// jambs and header), the bollards, wall packs, downspouts, the concrete apron, the window lettering
RCS.front = K => {
  const { ZF, C } = RCS, z = ZF, al = [30, 30, 32];
  // the storefront: black anodised frame, glass (see-through), the door with its push bar and closer
  K.box(-131, 0, z - 1.4, -71, 1.5, z + 0.6, al, 11);
  K.box(-131, 30.4, z - 1.4, -71, 32, z + 0.6, al, 11);
  for (const x of [-131, -127, -117, -106, -94, -82.5, -71]) K.box(x - 0.6, 1.5, z - 1.4, x + 0.6, 30.4, z + 0.6, al, 11);
  for (const [a, b] of [[-131, -127], [-117, -71]]) K.box(a, 23.2, z - 1.4, b, 24.4, z + 0.6, al, 11);
  K.box(-127, 23.2, z - 1.4, -117, 24.4, z + 0.6, al, 11);
  const glass = (x0, x1, y0, y1) => RCS.face(K, [[x0, y0, z - 0.4], [x1, y0, z - 0.4], [x1, y1, z - 0.4], [x0, y1, z - 0.4]], [0, 0, 1], [180, 196, 206], 20);
  for (const [a, b] of [[-130.4, -127.6], [-116.4, -106.6], [-105.4, -94.6], [-93.4, -83.1], [-81.9, -71.6]]) { glass(a, b, 1.5, 23.2); glass(a, b, 24.4, 30.4); }
  glass(-126.4, -117.6, 24.4, 30.4);
  // (the door: a frame of wide stiles, glass, a push bar across, a pull handle, a closer at the top)
  K.box(-126.4, 1.5, z - 0.9, -117.6, 2.8, z + 0.2, al, 11); K.box(-126.4, 21.8, z - 0.9, -117.6, 23.2, z + 0.2, al, 11);
  K.box(-126.4, 2.8, z - 0.9, -125.4, 21.8, z + 0.2, al, 11); K.box(-118.6, 2.8, z - 0.9, -117.6, 21.8, z + 0.2, al, 11);
  RCS.face(K, [[-125.4, 2.8, z - 0.4], [-118.6, 2.8, z - 0.4], [-118.6, 21.8, z - 0.4], [-125.4, 21.8, z - 0.4]], [0, 0, 1], [180, 196, 206], 20);
  K.box(-125.6, 10.4, z + 0.2, -118.4, 11.0, z + 1.2, [190, 192, 196], 11);
  K.box(-119.6, 7, z + 1.2, -119.0, 15, z + 1.8, [190, 192, 196], 11);
  K.box(-126, 22.2, z - 2.2, -121, 23.0, z - 1.0, [60, 60, 64], 11);
  // the window lettering: white vinyl on the glass
  RCS.paint(K, 'DYNO TUNING * PARTS * SALES', { x: -94, y: 26.0, z: z - 0.25, h: 2.4, col: C.white, off: 0.1, mat: 11 });
  RCS.paint(K, 'RCS', { x: -122, y: 15.5, z: z - 0.25, h: 3, col: C.orange, off: 0.1, mat: 11, slant: 0.2 });
  RCS.paint(K, 'OPEN 8 TO 6  MON TO SAT', { x: -122, y: 13.2, z: z - 0.25, h: 0.9, col: C.white, off: 0.1, mat: 11 });
  // the canopy over the storefront: a steel deck with a deep fascia (black, an orange band and lettering), hung from
  // the wall on tie rods, downlights in its soffit
  const c0 = -131.5, c1 = -66, cz = z + 22;
  K.box(c0, 32.6, z, c1, 33.8, cz - 0.6, [60, 62, 66], 11);
  K.box(c0, 31.4, cz - 0.6, c1, 36.4, cz + 0.4, C.black, 11);
  for (const x of [c0, c1]) K.box(x - 0.5, 31.4, z, x + 0.5, 36.4, cz, C.black, 11);
  K.box(c0, 33.0, cz + 0.4, c1, 34.6, cz + 0.6, C.orange, 11);
  K.box(c0 - 0.5, 33.0, z, c0 - 0.3, 34.6, cz, C.orange, 11); K.box(c1 + 0.3, 33.0, z, c1 + 0.5, 34.6, cz, C.orange, 11);
  K.box(c0, 33.8, z, c1, 34.4, z + 1.2, C.trim, 11);
  RCS.paint(K, 'SALES * PARTS * SERVICE', { x: (c0 + c1) / 2, y: 34.7, z: cz + 0.6, h: 1.5, col: C.white, off: 0.05 });
  RCS.paint(K, 'RIVER CITY SPEED', { x: (c0 + c1) / 2, y: 31.7, z: cz + 0.6, h: 1.2, col: C.white, off: 0.05 });
  RCS.face(K, [[c0 + 0.5, 32.5, z + 0.2], [c1 - 0.5, 32.5, z + 0.2], [c1 - 0.5, 32.5, cz - 0.7], [c0 + 0.5, 32.5, cz - 0.7]], [0, -1, 0], [196, 198, 200], 11);
  for (let x = c0 + 9; x < c1 - 4; x += 16.5) for (const zz of [z + 7, z + 15]) { RCS.lathe(K, [x, 32.45, zz], [0, -1, 0], [[0, 0], [1.4, 0], [1.4, 0.2], [0, 0.2]], 10, [255, 244, 214], 2); }
  for (const x of [c0 + 4, (c0 + c1) / 2, c1 - 4]) { RCS.tube(K, [x, 52, z + 0.6], [x, 36.2, cz - 1], 0.3, 0.3, C.trim, 6); K.box(x - 0.8, 51, z, x + 0.8, 53.2, z + 1.2, C.trim, 11); K.box(x - 0.6, 35.6, cz - 2, x + 0.6, 36.6, cz - 0.6, C.trim, 11); }
  // the concrete apron in front of the doors and the walk under the canopy
  K.box(-133, 0, z, -66, 0.28, cz + 2, [184, 181, 174]);
  K.box(-66, 0, z, RCS.X1, 0.24, z + 14, [176, 173, 166]);
  // the roll-up doors, shut: the curtain of slats, a row of vision panels, the bottom bar, the jambs' trim and
  // header; the open one only its jambs and header from outside (its coil is inside, RCS.inside)
  for (const [x0, x1, kind] of RCS.DOORS) {
    K.box(x0 - 1.4, 0, z - 0.2, x0 + 0.2, 37.6, z + 0.9, C.trim, 11); K.box(x1 - 0.2, 0, z - 0.2, x1 + 1.4, 37.6, z + 0.9, C.trim, 11);
    K.box(x0 - 1.4, 36, z - 0.2, x1 + 1.4, 37.6, z + 0.9, C.trim, 11);
    if (kind === 'open') continue;
    RCS.doorShut(K, x0, x1, z - 1.0, 1);
    // its number on a plate over it
    const xm = (x0 + x1) / 2; K.box(xm - 2.4, 30.4, z - 0.95, xm + 2.4, 34.4, z - 0.75, C.black, 11);
    RCS.paint(K, kind === 'A' ? '1' : '2', { x: xm, y: 31.2, z: z - 0.75, h: 2.4, col: C.white, off: 0.05 });
  }
  // the open bay: its number on a plate over it
  K.box(48, 37.7, z + 0.6, 56, 39.0, z + 1.0, C.black, 11);
  RCS.paint(K, '3', { x: 52, y: 37.85, z: z + 1.0, h: 1.0, col: C.white, off: 0.05 });
  // yellow bollards guarding each jamb (steel pipe filled with concrete, a domed cap)
  for (const x of [-65, -22.8, 16, 87]) { RCS.lathe(K, [x, 0, z + 2.6], [0, 1, 0], [[0, 0], [1.4, 0], [1.4, 11.2], [1.0, 12.0], [0, 12.2]], 10, C.yellow, 11); K.box(x - 1.42, 8.0, z + 1.18, x + 1.42, 8.8, z + 4.02, C.black, 11); }
  // wall packs over the doors, and the downspouts
  for (const x of [-22.6, 87]) RCS.wallPack(K, 'front', x, 41.5, z);
  // a blade sign standing out from the pier beside the open bay, DYNO in neon down both its faces, on two brackets
  const bx = 16, by0 = 39.6, by1 = 53.4, bz0 = z + 1.6, bz1 = z + 10.4;
  K.box(bx - 0.9, by0, bz0, bx + 0.9, by1, bz1, [20, 20, 24], 11);
  for (const [a, b, c, d] of [[by0 - 0.5, by0 + 0.2, bz0, bz1], [by1 - 0.2, by1 + 0.5, bz0, bz1], [by0, by1, bz1 - 0.2, bz1 + 0.5]]) K.box(bx - 1.1, a, c, bx + 1.1, b, d, C.orange, 11);
  for (const y of [by0 + 1.6, by1 - 1.6]) { RCS.bar(K, [bx, y, z + 0.4], [bx, y, bz0], 0.3, 0.5, C.trim, 11); K.box(bx - 1.2, y - 1.2, z, bx + 1.2, y + 1.2, z + 0.6, C.trim, 11); }
  for (const sx of [1, -1]) 'DYNO'.split('').forEach((ch, i) => RCS.neon(K, ch, { R: [0, -sx], N: [sx, 0], x: bx + sx * 0.9, y: by1 - 3.4 - i * 3.2, z: (bz0 + bz1) / 2, h: 2.4, col: C.neon, r: 0.24, off: 0.45 }));
  RCS.wallPack(K, 'front', -65, 41.5, z);
  for (const [x, foot] of [[-133.4, 'elbow'], [-25.8, 'boot'], [87.9, 'boot']]) RCS.downspout(K, x, z, 1, foot);
};
// a downspout from the gutter down a wall (front s = 1, back s = -1) at x: an offset at the top, straps down it, and
// at its foot an elbow onto a splash block or a boot into the storm drain
RCS.downspout = (K, x, z, s, foot) => {
  const C = RCS.C, ye = RCS.ry(z + s * 2.4) - 3.4, zo = z + s * 3.0, zw = z + s * 1.75, c = C.trim;
  K.box(x - 0.9, ye - 3.2, zo - 0.7, x + 0.9, ye, zo + 0.7, c, 11);
  RCS.bar(K, [x, ye - 3.0, zo], [x, ye - 6.0, zw], 0.9, 0.7, c, 11, [0, 0, s]);
  K.box(x - 0.9, foot === 'boot' ? 3 : 2.4, zw - 0.7, x + 0.9, ye - 5.6, zw + 0.7, c, 11);
  for (let y = 10; y < ye - 6; y += 14) K.box(x - 1.2, y, z, x + 1.2, y + 0.6, zw + s * 0.75, C.galv, 11);
  if (foot === 'boot') { K.box(x - 1.3, 0, zw - 1.0, x + 1.3, 3.2, zw + 1.0, [70, 72, 76], 11); return; }
  RCS.bar(K, [x, 3.2, zw], [x, 1.0, zw + s * 2.6], 0.9, 0.7, c, 11, [0, 0, s]);
  K.box(x - 2.0, 0, zw + s * 2, x + 2.0, 0.6, zw + s * 9, [180, 178, 170]);
};
// a rolling steel door, shut, across an opening from x0 to x1 (36 high), its curtain's face at z = zc, seen from
// side s (1 the outside, -1 the inside): slats, the vision panels, the bottom bar with its rubber, a lift handle
RCS.doorShut = (K, x0, x1, zc, s) => {
  const C = RCS.C, col = s > 0 ? C.door : RCS.sh(C.door, 0.92), n = [0, 0, s], f = (a, b, y0, y1, d, c, m) => RCS.face(K, [[a, y0, zc + s * d], [b, y0, zc + s * d], [b, y1, zc + s * d], [a, y1, zc + s * d]], n, c || col, m || 11);
  const vy0 = 22.4, vy1 = 24.6, nw = Math.max(3, Math.round((x1 - x0) / 7)), pw = 2.6;
  // the curtain, with holes for the panels
  f(x0, x1, 1.2, vy0, 0); f(x0, x1, vy1, 36, 0);
  let last = x0;
  for (let k = 0; k < nw; k++) { const xm = x0 + (x1 - x0) * (k + 0.5) / nw; f(last, xm - pw, vy0, vy1, 0); last = xm + pw;
    if (s > 0) RCS.face(K, [[xm - pw, vy0, zc], [xm + pw, vy0, zc], [xm + pw, vy1, zc], [xm - pw, vy1, zc]], n, [170, 186, 196], 20);
    f(xm - pw - 0.3, xm + pw + 0.3, vy0 - 0.3, vy0, 0.15, [40, 40, 44]); f(xm - pw - 0.3, xm + pw + 0.3, vy1, vy1 + 0.3, 0.15, [40, 40, 44]); }
  f(last, x1, vy0, vy1, 0);
  // the slats: a fold every 1.25, a bright top edge and a shadowed bottom
  for (let y = 2.4; y < 35.6; y += 1.25) { if (y > vy0 - 0.6 && y < vy1 + 0.4) continue; f(x0, x1, y, y + 0.22, 0.18, RCS.sh(col, 1.08)); f(x0, x1, y - 0.18, y, 0.1, RCS.sh(col, 0.78)); }
  // the bottom bar and its rubber, the lift handle, a slide bolt at one end
  K.box(x0, 0.35, Math.min(zc, zc + s * 0.7), x1, 1.3, Math.max(zc, zc + s * 0.7), RCS.sh(col, 0.85), 11);
  K.box(x0, 0, Math.min(zc - s * 0.2, zc + s * 0.4), x1, 0.35, Math.max(zc - s * 0.2, zc + s * 0.4), C.black, 11);
  const xm = (x0 + x1) / 2; K.box(xm - 1.6, 3.0, Math.min(zc, zc + s * 1.0), xm + 1.6, 3.5, Math.max(zc, zc + s * 1.0), [60, 60, 64], 11);
  for (const x of [xm - 1.4, xm + 1.4]) K.box(x - 0.2, 2.6, Math.min(zc, zc + s * 1.0), x + 0.2, 3.5, Math.max(zc, zc + s * 1.0), [60, 60, 64], 11);
  K.box(x1 - 4, 2.0, Math.min(zc, zc + s * 0.8), x1 - 1.5, 2.8, Math.max(zc, zc + s * 0.8), [150, 150, 150], 11);
};

// the gables: the checkered-flag mural and lettering on the left (the street sees it past the showroom), the
// lettering, man door and yard light on the right, over the yard
RCS.gables = K => {
  const { X0, X1, C } = RCS;
  // ---- the left gable (x = -135, its across u = z) ----
  const L0 = X0, off = 0.62, Lp = (u, y) => [L0 - off, y, u];
  // the flag waving on its pole: checks bent by a wave, darker in the folds
  RCS.bar(K, Lp(-46, 6), Lp(-46, 40), 0.5, 0.25, C.black, 11, [1, 0, 0]);
  RCS.lathe(K, Lp(-46, 40), [0, 1, 0], [[0, 0], [0.9, 0.1], [0.9, 0.9], [0, 1.4]], 8, [210, 180, 60], 11);
  const fw = 50, fh = 25, fy = 13;
  RCS.grid(K, (s, t) => { const w = Math.sin(s * 5.2 + 0.6) * 2.6 * s; return Lp(-45 + s * fw * (1 - 0.04 * Math.sin(s * 5.2)), fy + t * fh + w - s * 3); }, () => [-1, 0, 0], 10, 5,
    (i, j) => { const fold = 0.82 + 0.18 * Math.cos(((i + 0.5) / 10) * 5.2 + 0.6); return RCS.sh((i + j) % 2 ? C.black : C.white, fold); }, 11);
  // the orange swoosh sweeping out from under the flag
  const sw = []; for (let k = 0; k <= 16; k++) { const t = k / 16; sw.push([-38 + t * 104, 8.5 + 9 * t * t + 2.5 * Math.sin(t * Math.PI), 2.4 + 2.2 * Math.sin(t * Math.PI)]); }
  for (let k = 0; k + 1 < sw.length; k++) { const [u0, y0, h0] = sw[k], [u1, y1, h1] = sw[k + 1]; RCS.face(K, [Lp(u0, y0 - h0 / 2), Lp(u1, y1 - h1 / 2), Lp(u1, y1 + h1 / 2), Lp(u0, y0 + h0 / 2)], [-1, 0, 0], C.orange, 11); }
  // the name, italic, white with a black drop shadow
  const t1 = { x: L0, z: 38, face: 'left', off: off + 0.04, slant: 0.22 };
  RCS.paint(K, 'SPEED', Object.assign({}, t1, { z: 38 + 0.7, y: 16.3, h: 11, col: C.black, wt: 1.25 }));
  RCS.paint(K, 'SPEED', Object.assign({}, t1, { y: 17, h: 11, col: C.white, off: off + 0.08, wt: 1.25 }));
  RCS.paint(K, 'RIVER CITY', Object.assign({}, t1, { y: 30.5, h: 5.5, col: C.white, wt: 1.1 }));
  RCS.paint(K, 'PERFORMANCE * TUNING * DYNO', Object.assign({}, t1, { z: 40, y: 3.0, h: 1.8, col: C.orange, wt: 1.1, slant: 0 }));
  // the office's window at the back: a dark-framed window with a sill
  K.box(L0 - 1.0, 11.4, -66.6, L0 + 0.2, 25.6, -53.4, [30, 30, 32], 11);
  RCS.face(K, [[L0 - 1.1, 12.2, -65.8], [L0 - 1.1, 12.2, -54.2], [L0 - 1.1, 24.8, -54.2], [L0 - 1.1, 24.8, -65.8]], [-1, 0, 0], [170, 186, 196], 20);
  K.box(L0 - 2.0, 11.0, -67, L0 + 0.2, 11.6, -53, C.concrete);
  K.box(L0 - 1.2, 18.2, -65.8, L0 - 1.0, 18.8, -54.2, [30, 30, 32], 11);
  RCS.wallPack(K, 'left', 0, 41.5, L0);
  RCS.wallPack(K, 'left', -58, 41.5, L0);
  // ---- the right gable over the yard (x = 89, its across u = -z) ----
  const R0 = X1, Rp = (u, y) => [R0 + off, y, -u];
  RCS.paint(K, 'RIVER CITY SPEED', { x: R0, z: 0, face: 'right', off: off + 0.04, slant: 0.2, y: 28.5, h: 6.6, col: C.white, wt: 1.15 });
  for (const [u0, u1, y] of [[-50, 50, 36.8]]) RCS.face(K, [Rp(u0, y - 0.6), Rp(u1, y - 0.6), Rp(u1, y + 0.6), Rp(u0, y + 0.6)], [1, 0, 0], C.orange, 11);
  // the man door to the yard (z -12): steel, a small window, a lever handle, a little hood over it, a step
  const dz = -12;
  K.box(R0 - 0.2, 0, dz - 6.4, R0 + 0.9, 23.4, dz + 6.4, C.trim, 11);
  K.box(R0 + 0.9, 0.6, dz - 5.2, R0 + 1.2, 22.4, dz + 5.2, [168, 34, 30], 11);
  RCS.face(K, [[R0 + 1.25, 15, dz - 1.8], [R0 + 1.25, 15, dz + 1.8], [R0 + 1.25, 20, dz + 1.8], [R0 + 1.25, 20, dz - 1.8]], [1, 0, 0], [170, 186, 196], 20);
  K.box(R0 + 1.2, 10.2, dz + 3.2, R0 + 2.4, 10.8, dz + 4.6, [190, 192, 196], 11);
  K.box(R0 + 0.9, 23.4, dz - 7, R0 + 4.4, 24.0, dz + 7, C.trim, 11);
  K.box(R0, 0, dz - 7, R0 + 5, 1.2, dz + 7, C.concrete);
  RCS.wallPack(K, 'right', 12, 25.8, R0);
  RCS.wallPack(K, 'right', -40, 41.5, R0);
};

// the back: the man door, the dyno room's exhaust fan and the dyno's exhaust pipe up past the eaves, the electric
// meter and panel with their conduit, the gas meter, a hose bib, the downspouts
RCS.back = K => {
  const { ZB, C } = RCS, z = ZB;
  // the man door (x 0)
  K.box(-6.4, 0, z - 0.9, 6.4, 23.4, z + 0.2, C.trim, 11);
  K.box(-5.2, 0.6, z - 1.2, 5.2, 22.4, z - 0.9, [168, 34, 30], 11);
  K.box(-4.6, 10.2, z - 2.4, -3.2, 10.8, z - 1.2, [190, 192, 196], 11);
  K.box(-7, 23.4, z - 4.4, 7, 24.0, z - 0.9, C.trim, 11);
  K.box(-7, 0, z - 5, 7, 1.2, z, C.concrete);
  // the exhaust fan's louvred shutter (x 52) with a hood over it
  K.box(44, 25, z - 1.6, 60, 41, z + 0.1, [70, 72, 76], 11);
  for (let y = 26.5; y < 40; y += 1.6) RCS.face(K, [[45, y, z - 1.7], [59, y, z - 1.7], [59, y + 1.2, z - 2.6], [45, y + 1.2, z - 2.6]], RCS.norm([0, 0.6, -1]), [120, 124, 128], 11);
  K.box(43, 41, z - 4.0, 61, 41.8, z, C.trim, 11);
  // the dyno's exhaust pipe out through the wall and up past the eaves, with a rain flap
  RCS.tube(K, [72, 30, z], [72, 30, z - 4], 2.2, 2.2, [150, 152, 150], 12);
  RCS.tube(K, [72, 27.8, z - 4], [72, 66, z - 4], 2.2, 2.2, [150, 152, 150], 12, 0, true);
  RCS.lathe(K, [72, 66, z - 4], [0, 1, 0], [[2.4, 0], [2.4, 0.6], [2.2, 0.6]], 12, C.black, 11);
  RCS.obox(K, [72, 66.8, z - 4.6], RCS.norm([0, 0.4, -1]), RCS.norm([0, 1, 0.4]), [1, 0, 0], 0.15, 2.6, 2.6, [120, 120, 120], 11);
  for (const y of [40, 54]) K.box(70.6, y, z - 1.4, 73.4, y + 0.8, z, C.galv, 11);
  // the electric service: meter, disconnect, panel, conduit up the wall
  K.box(-44, 10, z - 1.6, -39, 18, z, [150, 152, 150], 11); RCS.lathe(K, [-41.5, 15.5, z - 1.6], [0, 0, -1], [[0, 0], [1.6, 0], [1.6, 1.0], [1.2, 1.6], [0, 1.7]], 12, [210, 222, 230], 20);
  K.box(-36, 8, z - 2.0, -30, 20, z, [140, 140, 136], 11); K.box(-29, 12, z - 1.2, -26, 15, z, [200, 160, 30], 11);
  for (const x of [-41.5, -33]) RCS.tube(K, [x, 18, z - 0.8], [x, 57, z - 0.8], 0.5, 0.5, C.galv, 6, 0, true);
  // the gas meter and its pipes
  K.box(-62, 0, z - 4, -55, 1, z, C.concrete);
  K.box(-61, 3, z - 3.4, -56, 9, z - 0.6, [180, 182, 176], 11); RCS.tube(K, [-58.5, 0, z - 2], [-58.5, 3, z - 2], 0.5, 0.5, [200, 180, 40], 6);
  RCS.tube(K, [-58.5, 9, z - 2], [-58.5, 11, z - 2], 0.5, 0.5, [200, 180, 40], 6); RCS.tube(K, [-58.5, 11, z - 2], [-58.5, 11, z], 0.5, 0.5, [200, 180, 40], 6);
  K.box(14, 6, z - 1.2, 15.5, 7.5, z, [190, 150, 60], 11);
  for (const x of [-20, 30]) RCS.wallPack(K, 'back', -x, 41.5, z);
  for (const [x, foot] of [[-133.4, 'boot'], [-24, 'boot'], [87.9, 'boot']]) RCS.downspout(K, x, z, -1, foot);
};

// on the roof: ridge ventilators, a roof exhaust fan, vent pipes, a satellite dish, and the checkered flag flying
// over the yard's end of the ridge
RCS.roofTop = K => {
  const { C, RISE } = RCS, ry = RCS.ry, top = ry(0);
  for (const [x0, x1] of [[-104, -88], [-34, -18], [24, 40]]) {
    // a gravity ridge ventilator: a curb over the ridge's slot, louvred sides, a peaked hood with end caps
    for (const s of [1, -1]) {
      RCS.face(K, [[x0, ry(s * 4.4) + 0.4, s * 4.4], [x1, ry(s * 4.4) + 0.4, s * 4.4], [x1, top + 3.6, s * 4.4], [x0, top + 3.6, s * 4.4]], [0, 0, s], [150, 154, 152], 11);
      for (let y = ry(s * 4.4) + 1.2; y < top + 3.2; y += 0.9) RCS.face(K, [[x0 + 0.3, y, s * 4.6], [x1 - 0.3, y, s * 4.6], [x1 - 0.3, y + 0.6, s * 5.4], [x0 + 0.3, y + 0.6, s * 5.4]], RCS.norm([0, 0.7, s]), [120, 124, 122], 11);
      RCS.face(K, [[x0 - 0.6, top + 3.4, s * 6.2], [x1 + 0.6, top + 3.4, s * 6.2], [x1 + 0.6, top + 5.6, 0], [x0 - 0.6, top + 5.6, 0]], RCS.norm([0, 1, s * 0.75]), [168, 172, 170], 11);
    }
    for (const x of [x0, x1]) RCS.prism(K, 'x', [[-4.4, ry(4.4) + 0.4], [4.4, ry(4.4) + 0.4], [4.4, top + 3.6], [0, top + 5.4], [-4.4, top + 3.6]], x - 0.3, x + 0.3, [150, 154, 152], 11);
  }
  // a mushroom exhaust fan on the back slope over the shop, vent pipes with their boots
  RCS.lathe(K, [30, ry(-30) - 0.2, -30], [0, 1, 0], [[0, 0], [4.2, 0], [4.2, 2.6], [3.0, 2.6], [3.0, 4.6], [5.6, 4.8], [5.2, 6.4], [0, 7.6]], 16, [160, 164, 162], 11);
  for (const [x, zz] of [[-88, -22], [-58, -40], [8, -48]]) { RCS.lathe(K, [x, ry(zz) - 0.3, zz], [0, 1, 0], [[0, 0], [1.8, 0], [0.8, 1.2], [0.6, 1.2], [0.6, 6], [0, 6]], 10, [210, 210, 204], 11); }
  // the satellite dish on the showroom's back slope
  const dc = [-128, ry(-36) + 5.6, -38], dir = RCS.norm([0.2, 0.62, 1]);
  RCS.bar(K, [-128, ry(-36), -36], [-128, ry(-36) + 4.6, -36], 0.4, 0.4, C.galv, 11);
  RCS.lathe(K, dc, dir, [[0, -0.6], [1.6, -0.5], [3.0, -0.1], [3.6, 0.3], [3.5, 0.38], [0, -0.45]], 16, [230, 230, 226], 11);
  RCS.bar(K, RCS.add(dc, [0, -2.6, 0], 1), RCS.add(dc, dir, 3.4), 0.2, 0.2, C.galv, 11);
  RCS.obox(K, RCS.add(dc, dir, 3.6), dir, [0, 1, 0], RCS.norm(RCS.cross(dir, [0, 1, 0])), 0.7, 0.5, 0.5, [40, 40, 44], 11);
  // the flagpole on the ridge over the yard's end, flying a big checkered flag
  const fx = 84, fb = top + 0.6;
  RCS.lathe(K, [fx, fb, 0], [0, 1, 0], [[0, 0], [1.6, 0], [1.6, 0.8], [0.55, 1.2], [0.35, 34], [0.6, 34.2], [0.6, 34.9], [0, 35.2]], 10, [214, 214, 210], 11);
  RCS.grid(K, (s, t) => { const w = Math.sin(s * 4.6 + 0.4) * 1.6 * s; return [fx + 0.4 + s * 20, fb + 21 + t * 12.5 - s * 1.2, w]; }, (s) => RCS.norm([-Math.cos(s * 4.6 + 0.4) * 0.35, 0, 1]), 8, 5,
    (i, j) => RCS.sh((i + j) % 2 ? C.black : C.white, 0.85 + 0.15 * Math.cos(((i + 0.5) / 8) * 4.6 + 0.4)), 11, true);
};

// the rooftop frame sign on the front slope: a black board with RIVER CITY SPEED in orange neon, a neon border and
// checkered strips, on a lattice of steel legs and back braces standing on sleepers, with a catwalk behind it and
// the neon's transformer boxes
RCS.roofSign = K => {
  const { C, RISE } = RCS, ry = RCS.ry, zb = 36, x0 = -110, x1 = 64, y0 = 72, y1 = 94, xm = (x0 + x1) / 2, st = [70, 72, 76];
  // the board: a box, orange trim round its edge, checkered strips along its top and bottom
  K.box(x0, y0, zb - 1.2, x1, y1, zb, [22, 22, 26], 11);
  for (const [a, b, c, d] of [[x0 - 0.6, y0 - 0.6, x1 + 0.6, y0 + 0.2], [x0 - 0.6, y1 - 0.2, x1 + 0.6, y1 + 0.6], [x0 - 0.6, y0, x0 + 0.2, y1], [x1 - 0.2, y0, x1 + 0.6, y1]]) K.box(a, b, zb - 1.4, c, d, zb + 0.3, C.orange, 11);
  const cs = 1.45, n = Math.floor((x1 - x0 - 2) / cs);
  for (const yy of [y0 + 1.0, y1 - 1.0 - 2 * cs]) RCS.grid(K, (s, t) => [x0 + 1 + s * n * cs, yy + t * 2 * cs, zb + 0.05], () => [0, 0, 1], n, 2, RCS.checks(C.white, C.black), 11);
  RCS.neon(K, 'RIVER CITY SPEED', { x: xm, y: 77.3, z: zb + 0.9, h: 11, col: C.neon, r: 0.6, slant: 0.08 });
  const bx = [[x0 + 2.4, y0 + 4.6, zb + 0.6], [x1 - 2.4, y0 + 4.6, zb + 0.6], [x1 - 2.4, y1 - 4.6, zb + 0.6], [x0 + 2.4, y1 - 4.6, zb + 0.6]];
  RCS.neonLine(K, bx, 0.4, C.neon, true);
  // (tube supports: little glass stand-offs behind the letters)
  for (let x = x0 + 8; x < x1 - 6; x += 9) for (const y of [79, 86]) K.box(x - 0.15, y, zb, x + 0.15, y + 0.3, zb + 0.9, [200, 200, 190], 11);
  // the back of the board: galvanised sheet with stiffeners, the transformer boxes
  for (let x = x0 + 6; x < x1; x += 12) K.box(x - 0.4, y0, zb - 1.8, x + 0.4, y1, zb - 1.2, C.galv, 11);
  for (const x of [-80, -30, 20]) K.box(x - 2, 80, zb - 4.2, x + 2, 85, zb - 1.8, [60, 64, 70], 11);
  // the legs (avoiding the skylights), back braces to sleepers further up the roof, two girts, X bracing
  const legs = [-105, -78, -54, -30, -6, 18, 39, 60];
  for (const x of legs) {
    const yr = ry(zb - 2.2), zr = 12, yr2 = ry(zr);
    K.box(x - 0.9, yr - 0.3, zb - 3.2, x + 0.9, y1 + 0.4, zb - 1.4, st, 11);
    K.box(x - 1.8, yr - 0.6, zb - 6, x + 1.8, yr + 0.4, zb + 1, [90, 80, 60], 11);
    RCS.bar(K, [x, y1 - 1, zb - 2.6], [x, yr2 + 0.6, zr], 0.6, 0.6, st, 11, [1, 0, 0]);
    K.box(x - 1.8, yr2 - 0.6, zr - 3, x + 1.8, yr2 + 0.6, zr + 3, [90, 80, 60], 11);
    RCS.bar(K, [x, 74, zb - 2.6], [x, (yr2 + y1) / 2 + 2, (zb + zr) / 2 + 3], 0.45, 0.45, st, 11, [1, 0, 0]);
  }
  for (const y of [y0 + 1.5, y1 - 1.5]) K.box(x0 + 1, y - 0.6, zb - 3.4, x1 - 1, y + 0.6, zb - 2.2, st, 11);
  for (let i = 0; i + 1 < legs.length; i += 2) { const a = legs[i], b = legs[i + 1]; RCS.bar(K, [a, y0 + 2, zb - 3.0], [b, y1 - 2, zb - 3.0], 0.3, 0.3, st, 11, [0, 0, 1]); RCS.bar(K, [b, y0 + 2, zb - 3.0], [a, y1 - 2, zb - 3.0], 0.3, 0.3, st, 11, [0, 0, 1]); }
  // the catwalk behind the board: grating on brackets, a handrail and posts
  const cy = 71.5;
  K.box(x0 + 2, cy - 0.4, zb - 9.2, x1 - 2, cy, zb - 3.4, [96, 98, 100], 11);
  for (const x of legs) { RCS.bar(K, [x, cy - 0.4, zb - 3.4], [x, cy - 0.4, zb - 9.2], 0.4, 0.5, st, 11); RCS.tube(K, [x, cy, zb - 9.0], [x, cy + 10, zb - 9.0], 0.35, 0.35, C.yellow, 6); }
  for (const y of [cy + 5, cy + 10]) RCS.tube(K, [x0 + 2, y, zb - 9.0], [x1 - 2, y, zb - 9.0], 0.3, 0.3, C.yellow, 6);
};

// the pole sign by the road: two steel posts on concrete bases, a reader board between them, the cabinet with RIVER
// CITY and SPEED in orange neon on both faces, a neon border, checkered strips, and a neon tachometer on top
RCS.pole = K => {
  const { C } = RCS, px = -96, pz = 154, y0 = 62, y1 = 100, w = 37, zf = pz + 3, zk = pz - 3, st = [34, 34, 38];
  for (const x of [px - 10, px + 10]) {
    RCS.lathe(K, [x, 0, pz], [0, 1, 0], [[0, 0], [4.4, 0], [4.4, 2.4], [3.8, 3.0], [0, 3.0]], 12, C.concrete);
    K.box(x - 2.4, 3, pz - 2.4, x + 2.4, y0, pz + 2.4, st, 11);
    K.box(x - 3.2, 3, pz - 3.2, x + 3.2, 3.6, pz + 3.2, st, 11);
    K.box(x - 2.5, 24, pz - 2.5, x + 2.5, 26, pz + 2.5, C.orange, 11);
  }
  // the reader board: white, lit from inside at night, black changeable letters on both faces
  K.box(px - 18, 41, pz - 2.4, px + 18, 57, pz + 2.4, [30, 30, 34], 11);
  for (const s of [1, -1]) {
    const zz = pz + s * 2.45; RCS.face(K, [[px - 17, 42, zz], [px + 17, 42, zz], [px + 17, 56, zz], [px - 17, 56, zz]], [0, 0, s], [238, 236, 226], 2);
    for (const [txt, y] of [['DYNO TUNING', 51.4], ['TIRES  WHEELS', 47.2], ['TURBO KITS', 43.0]]) RCS.paint(K, txt, { x: px, y, z: zz, h: 2.6, face: s > 0 ? 'front' : 'back', col: [20, 20, 24], wt: 0.8, off: 0.06, mat: 11 });
  }
  // the cabinet: black, orange trim round its edge, its two faces
  K.box(px - w, y0, zk, px + w, y1, zf, [20, 20, 24], 11);
  for (const [a, b, c, d] of [[px - w - 0.8, y0 - 0.8, px + w + 0.8, y0 + 0.4], [px - w - 0.8, y1 - 0.4, px + w + 0.8, y1 + 0.8], [px - w - 0.8, y0, px - w + 0.4, y1], [px + w - 0.4, y0, px + w + 0.8, y1]]) K.box(a, b, zk - 0.3, c, d, zf + 0.3, C.orange, 11);
  for (const s of [1, -1]) {
    const zz = s > 0 ? zf : zk, face = s > 0 ? 'front' : 'back', R = RCS.FACE[face][0];
    RCS.neon(K, 'RIVER CITY', { x: px, y: 90.5, z: zz, face, h: 6.4, col: C.neon, r: 0.42, slant: 0.18, off: 0.8 });
    RCS.neon(K, 'SPEED', { x: px, y: 70.8, z: zz, face, h: 15, col: C.neon, r: 0.7, slant: 0.18, off: 0.8 });
    const cs = 1.5, n = Math.floor((2 * w - 4) / cs);
    RCS.grid(K, (a, t) => [px + R[0] * (-w + 2 + a * n * cs), y0 + 1.6 + t * 2 * cs, zz + s * 0.06], () => [0, 0, s], n, 2, RCS.checks(C.white, C.black), 11);
    RCS.face(K, [[px - w + 2, 87.6, zz + s * 0.06], [px + w - 2, 87.6, zz + s * 0.06], [px + w - 2, 88.4, zz + s * 0.06], [px - w + 2, 88.4, zz + s * 0.06]], [0, 0, s], C.white, 11);
    const bz = zz + s * 0.7; RCS.neonLine(K, [[px - w + 1.6, y0 + 6.6, bz], [px + w - 1.6, y0 + 6.6, bz], [px + w - 1.6, y1 - 1.6, bz], [px - w + 1.6, y1 - 1.6, bz]], 0.32, C.neon, true);
  }
  // the tachometer on top: a black half disc with a neon arc, tick marks, a red zone and the needle near the redline
  const tc = [px, y1 + 1, pz], tr = 17;
  const arc = (r, a0, a1, n) => { const p = []; for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n; p.push([tc[0] + Math.cos(a) * r, tc[1] + Math.sin(a) * r]); } return p; };
  const hp = arc(tr + 1.5, Math.PI, 0, 18);
  RCS.prism(K, 'z', [[px - tr - 1.5, y1 + 0.5], ...hp.slice(1, -1), [px + tr + 1.5, y1 + 0.5]], zk + 0.5, zf - 0.5, [20, 20, 24], 11);
  for (const s of [1, -1]) {
    const zz = (s > 0 ? zf - 0.5 : zk + 0.5) + s * 0.7;
    RCS.neonLine(K, arc(tr, Math.PI, Math.PI * 0.25, 12).map(([x, y]) => [x, y, zz]), 0.45, C.neon);
    RCS.neonLine(K, arc(tr, Math.PI * 0.25, Math.PI * 0.04, 4).map(([x, y]) => [x, y, zz]), 0.45, [255, 40, 30]);
    for (let k = 0; k <= 8; k++) { const a = Math.PI - k / 8 * Math.PI * 0.96; NEON3.tube(K, [tc[0] + Math.cos(a) * (tr - 3), tc[1] + Math.sin(a) * (tr - 3), zz], [tc[0] + Math.cos(a) * (tr - 1.2), tc[1] + Math.sin(a) * (tr - 1.2), zz], 0.3, k > 6 ? [255, 40, 30] : hex2rgb('#ff8a1f')); }
    const na = Math.PI * 0.3; NEON3.tube(K, [tc[0], tc[1] + 0.5, zz + s * 0.3], [tc[0] + Math.cos(na) * (tr - 2), tc[1] + Math.sin(na) * (tr - 2), zz + s * 0.3], 0.4, [255, 236, 200]);
    RCS.lathe(K, [tc[0], tc[1] + 0.5, zz - s * 0.4], [0, 0, s], [[0, 0], [1.6, 0], [1.6, 0.8], [0, 1.0]], 10, C.orange, 11);
  }
  // service ladder up the back post, the cabinet's access door
  for (const y of [8, 12, 16, 20, 28, 32, 36, 40]) K.box(px + 8, y, zk - 3.6, px + 12, y + 0.4, zk - 3.2, st, 11);
  for (const x of [px + 8, px + 12]) K.box(x - 0.25, 6, zk - 3.7, x + 0.25, 41, zk - 3.1, st, 11);
};

// out on the forecourt: two lot lights, feather flags, strings of pennants from the pole sign to the lights and on to
// the yard fence, an A-frame board by the door, a tyre display under the canopy
RCS.lot = K => {
  const { C, ZF } = RCS;
  const lights = [[-40, 163], [112, 163]];
  for (const [x, z] of lights) {
    RCS.lathe(K, [x, 0, z], [0, 1, 0], [[0, 0], [2.4, 0], [2.4, 2.6], [0, 2.6]], 10, C.concrete);
    RCS.lathe(K, [x, 2.6, z], [0, 1, 0], [[0, 0], [1.2, 0], [0.75, 44], [0, 44]], 8, [62, 64, 68], 11);
    for (const s of [1, -1]) {
      K.box(x, 45, z - 0.4, x + s * 6, 45.8, z + 0.4, [62, 64, 68], 11);
      K.box(x + s * 6 - 3.6, 44.6, z - 2.4, x + s * 6 + 3.6, 46.4, z + 2.4, [56, 58, 62], 11);
      RCS.face(K, [[x + s * 6 - 3.2, 44.55, z - 2.1], [x + s * 6 + 3.2, 44.55, z - 2.1], [x + s * 6 + 3.2, 44.55, z + 2.1], [x + s * 6 - 3.2, 44.55, z + 2.1]], [0, -1, 0], [255, 246, 226], 2);
    }
  }
  // the pennant strings: a sagging line with little triangles in turn orange, black, white and red
  const string = (a, b, sag) => {
    const n = Math.max(6, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 3.2)), pts = [];
    for (let k = 0; k <= n; k++) { const t = k / n; pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]); }
    for (let k = 0; k + 1 < pts.length; k++) {
      const p = pts[k], q = pts[k + 1]; RCS.tube(K, p, q, 0.08, 0.08, [30, 30, 30], 3, 0, true);
      const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 2.6, (p[2] + q[2]) / 2], d = [q[0] - p[0], 0, q[2] - p[2]], nn = RCS.norm([-d[2], 0, d[0]]);
      RCS.face2(K, [RCS.add(p, d, 0.12), RCS.add(p, d, 0.88), m], nn, [C.orange, C.black, C.white, C.red][k % 4], 11);
    }
  };
  string([-86, 62, 154], [-40, 46.5, 163], 3); string([-40, 46.5, 163], [112, 46.5, 163], 5); string([112, 46.5, 163], [134.2, 40, ZF - 0.4], 3);
  string([-106, 62, 154], [-133, 52, ZF + 2.4], 3);
  // feather flags: a bent pole and a tall sail, printed both sides
  const feather = (x, z, cols, word) => {
    RCS.lathe(K, [x, 0, z], [0, 1, 0], [[0, 0], [2.2, 0], [2.2, 0.5], [0, 0.6]], 8, [40, 40, 44], 11);
    RCS.tube(K, [x, 0.5, z], [x, 34, z], 0.3, 0.25, [200, 200, 200], 6);
    const pt = (s, t) => { const h = 6 + t * 26, top = 1 - Math.pow(Math.max(0, t - 0.82) / 0.18, 2); return [x + 0.4 + s * 6.4 * (0.8 + 0.2 * top) + Math.sin(t * 3) * 0.6, h + (t > 0.82 ? -s * 2 * (t - 0.82) * 5 : 0), z + Math.sin(s * 3 + t * 2) * 0.7]; };
    RCS.grid(K, pt, () => [0, 0, 1], 3, 10, (i, j) => cols[(j >> 1) % cols.length], 11, true);
    for (let k = 0; k < word.length; k++) RCS.paint(K, word[k], { x: x + 3.6, y: 29 - k * 4.4, z: z + 1.1, h: 3.2, col: C.white, off: 0.2, wt: 1.2 });
  };
  feather(-62, 164, [C.orange, C.orange, C.black], 'SPEED'); feather(-18, 164, [C.black, C.orange], 'DYNO'); feather(98, 164, [C.orange, C.black], 'TIRES'); feather(126, 164, [C.black, C.black, C.orange], 'SALE');
  // the A-frame board by the door
  const ax = -112, az = ZF + 27;
  for (const s of [1, -1]) {
    RCS.face(K, [[ax - 3.6, 0, az + s * 2.6], [ax + 3.6, 0, az + s * 2.6], [ax + 3.6, 11, az + s * 0.3], [ax - 3.6, 11, az + s * 0.3]], RCS.norm([0, 0.24, s]), [24, 24, 26], 11);
    RCS.paint(K, 'DYNO', { R: s > 0 ? [1, 0] : [-1, 0], N: [0, s], x: ax, y: 7.2, z: az + s * 1.25, h: 2.0, col: C.orange, off: 0.1, wt: 1.1 });
    RCS.paint(K, 'DAY SAT', { R: s > 0 ? [1, 0] : [-1, 0], N: [0, s], x: ax, y: 3.8, z: az + s * 1.95, h: 1.6, col: C.white, off: 0.1, wt: 1.1 });
  }
  // a steel bench under the canopy for anyone waiting, a trash can by it, wheel stops for the cars on show
  for (const x of [-103, -95]) { K.box(x - 0.4, 0.3, 84.4, x + 0.4, 4.2, 87.4, [30, 30, 32]); K.box(x - 0.4, 4.2, 87.0, x + 0.4, 8.6, 87.6, [30, 30, 32]); }
  for (let k = 0; k < 4; k++) K.box(-104.4, 4.2, 84.6 + k * 0.75, -93.6, 4.6, 85.2 + k * 0.75, C.orange, 11);
  for (let k = 0; k < 3; k++) K.box(-104.4, 5.4 + k * 1.1, 87.2, -93.6, 6.0 + k * 1.1, 87.6, C.orange, 11);
  RCS.lathe(K, [-89, 0.3, 85.6], [0, 1, 0], [[0, 0], [1.6, 0], [1.8, 7.4], [1.9, 7.6], [1.9, 8.2], [0.8, 9.0], [0, 9.0]], 12, [40, 42, 46], 11);
  for (const x of [-92, -66, -40]) K.box(x - 3.6, 0, 91.6, x + 3.6, 0.9, 93.0, [190, 188, 180]);
  // a tyre display: four new tyres stacked with a price card
  for (let k = 0; k < 4; k++) RCS.tyre(K, [-111, 1.6 + k * 3.2, ZF + 6], [0, 1, 0], 3.8, 1.55, C.tyre);
  K.box(-113.5, 14.4, ZF + 3.6, -108.5, 17.6, ZF + 3.8, C.white, 11);
  RCS.paint(K, 'SALE', { x: -111, y: 15.2, z: ZF + 3.8, h: 1.6, col: C.red, off: 0.05, wt: 1.2 });
};

// the yard beside the shed: gravel, the fence's posts, rails, barbed wire and rolling gate (its chain-link fabric is
// drawn with the inside, which casts no shadow), the compressor under its lean-to, the condenser, the dumpster, the
// trailer, the project car under its tarp, tyres, drums, a checkered flag on the corner post
RCS.yard = K => {
  const { X1, XE, ZF, ZB, C } = RCS, fx = XE - 0.8, fzF = ZF - 0.4, fzB = ZB + 0.4, gal = C.galv;
  K.box(X1 + 0.8, 0, ZB + 0.4, XE - 0.4, 0.3, ZF - 0.4, C.gravel);
  // fence posts (heavier at the corners and the gate), the top rail, barbed-wire arms with three strands
  const posts = [];
  for (let z = fzB; z <= fzF + 0.1; z += (fzF - fzB) / 12) posts.push([fx, z]);
  for (let x = X1 + 0.8; x < fx - 1; x += (fx - X1 - 0.8) / 4) posts.push([x, fzB]);
  posts.push([X1 + 1.6, fzF]);
  for (const [x, z] of posts) {
    const big = Math.abs(z - fzB) < 0.5 || Math.abs(z - fzF) < 0.5;
    RCS.tube(K, [x, 0, z], [x, 24.2, z], big ? 1.0 : 0.75, big ? 1.0 : 0.75, gal, 8);
    const ox = x === fx ? 1 : 0, oz = z === fzB && x !== fx ? -1 : 0;
    RCS.bar(K, [x, 24, z], [x + ox * 3.6, 27.6, z + oz * 3.6], 0.2, 0.2, gal, 11);
  }
  const rail = (a, b) => { RCS.tube(K, a, b, 0.5, 0.5, gal, 6, 0, true); for (let k = 0; k < 3; k++) { const d = 1.2 + k * 1.2, h = 25 + k * 1.2; const o = [a[0] === b[0] ? (a[0] === fx ? d : 0) : 0, h - 24, a[2] === b[2] ? -d : 0]; RCS.tube(K, RCS.add(a, o, 1), RCS.add(b, o, 1), 0.08, 0.08, [110, 110, 110], 3, 0, true); } };
  rail([fx, 24, fzB], [fx, 24, fzF]); rail([X1 + 0.8, 24, fzB], [fx, 24, fzB]);
  for (const [a, b] of [[[fx, 0.6, fzB], [fx, 0.6, fzF]], [[X1 + 0.8, 0.6, fzB], [fx, 0.6, fzB]]]) RCS.tube(K, a, b, 0.12, 0.12, gal, 4, 0, true);
  // the rolling gate across the front: a frame of tube, a brace, two wheels, its latch, and a vinyl banner on it
  const gx0 = X1 + 2.6, gx1 = fx - 1.4, gz = fzF + 0.8;
  for (const [a, b] of [[[gx0, 1.6, gz], [gx1, 1.6, gz]], [[gx0, 23.6, gz], [gx1, 23.6, gz]], [[gx0, 1.6, gz], [gx0, 23.6, gz]], [[gx1, 1.6, gz], [gx1, 23.6, gz]], [[(gx0 + gx1) / 2, 1.6, gz], [(gx0 + gx1) / 2, 23.6, gz]], [[gx0, 1.6, gz], [(gx0 + gx1) / 2, 23.6, gz]]]) RCS.tube(K, a, b, 0.6, 0.6, gal, 6);
  for (const x of [gx0 + 3, gx1 - 3]) RCS.lathe(K, [x, 1.0, gz], [0, 0, 1], [[0, -0.5], [1.0, -0.5], [1.0, 0.5], [0, 0.5]], 10, [40, 40, 40], 11);
  K.box(gx1 - 1, 11, gz - 0.4, gx1 + 1.6, 13.6, gz + 0.9, [50, 50, 54], 11);
  const bw = 34, bx = (gx0 + gx1) / 2, by0 = 8, by1 = 19, bz = gz + 0.8;
  K.box(bx - bw / 2, by0, bz - 0.1, bx + bw / 2, by1, bz + 0.1, [22, 22, 24], 11);
  RCS.face(K, [[bx - bw / 2, by1 - 2.2, bz + 0.12], [bx + bw / 2, by1 - 2.2, bz + 0.12], [bx + bw / 2, by1, bz + 0.12], [bx - bw / 2, by1, bz + 0.12]], [0, 0, 1], C.orange, 11);
  RCS.paint(K, 'RIVER CITY SPEED', { x: bx, y: 12.4, z: bz + 0.1, h: 3.2, col: C.white, slant: 0.2, wt: 1.2, off: 0.05 });
  RCS.paint(K, 'DYNO * TUNE * TIRES', { x: bx, y: 9.0, z: bz + 0.1, h: 1.9, col: C.orange, wt: 1.1, off: 0.05 });
  RCS.paint(K, 'FAST CARS SINCE 1998', { x: bx, y: 17.3, z: bz + 0.1, h: 1.3, col: C.black, wt: 1.1, off: 0.06 });
  for (const [x, y] of [[bx - bw / 2 + 0.8, by0 + 0.8], [bx + bw / 2 - 0.8, by0 + 0.8], [bx - bw / 2 + 0.8, by1 - 0.8], [bx + bw / 2 - 0.8, by1 - 0.8]]) K.box(x - 0.3, y - 0.3, bz + 0.1, x + 0.3, y + 0.3, bz + 0.25, gal, 11);
  // a checkered flag on a tall pole at the front corner
  RCS.tube(K, [fx, 24, fzF], [fx, 42, fzF], 0.4, 0.3, gal, 6);
  RCS.grid(K, (s, t) => [fx - 0.3 - s * 11, 33.5 + t * 7.5 - s * 0.8, fzF + Math.sin(s * 4.4) * 1.0 * s], s => RCS.norm([0, 0, 1]), 6, 4, (i, j) => RCS.sh((i + j) % 2 ? C.black : C.white, 0.85 + 0.15 * Math.cos(i * 0.8)), 11, true);
  // ---- the air compressor against the shed's wall, under a lean-to ----
  const cz = -30;
  K.box(X1 + 0.8, 0, cz - 12, X1 + 13, 0.9, cz + 12, C.concrete);
  RCS.lathe(K, [X1 + 7, 7.2, cz], [0, 0, 1], [[0, -10.6], [2.6, -10.3], [3.8, -9.4], [4.2, -8.2], [4.2, 8.2], [3.8, 9.4], [2.6, 10.3], [0, 10.6]], 16, [196, 46, 36], 11);
  for (const z of [cz - 6, cz + 6]) for (const s of [-1, 1]) K.box(X1 + 7 + s * 3.2 - 0.6, 0.9, z - 1, X1 + 7 + s * 3.2 + 0.6, 4.0, z + 1, [40, 40, 44], 11);
  K.box(X1 + 3.4, 11.2, cz - 8, X1 + 10.6, 11.8, cz + 8, [40, 40, 44], 11);
  RCS.lathe(K, [X1 + 5.2, 14.2, cz - 2.5], [0, 0, 1], [[0, -4], [2.3, -4], [2.4, -3.6], [2.4, 3.2], [1.4, 3.8], [0, 3.8]], 12, [44, 70, 120], 11);
  for (let k = 0; k < 6; k++) K.box(X1 + 2.7, 12.4 + k * 0.7, cz - 5.6, X1 + 7.7, 12.7 + k * 0.7, cz + 0.8, [52, 80, 132], 11);
  K.box(X1 + 7.6, 11.8, cz + 0.5, X1 + 10.4, 16.5, cz + 6.5, [60, 60, 64], 11);
  for (const dz of [1.8, 4.6]) { RCS.lathe(K, [X1 + 9, 16.5, cz + dz], [0, 1, 0], [[2.0, 0], [2.0, 2.6], [0, 2.6]], 10, [70, 70, 74], 11); for (let k = 0; k < 4; k++) RCS.lathe(K, [X1 + 9, 17.0 + k * 0.55, cz + dz], [0, 1, 0], [[0, -0.12], [2.6, -0.12], [2.6, 0.12], [0, 0.12]], 10, [90, 90, 94], 11); }
  K.box(X1 + 3.2, 11.8, cz + 7.2, X1 + 11.2, 20.6, cz + 8.8, [230, 120, 20], 11);
  K.box(X1 + 10.6, 12, cz - 7, X1 + 12.6, 15, cz - 4.6, [40, 40, 44], 11);
  RCS.lathe(K, [X1 + 12.6, 13.4, cz - 2.4], [1, 0, 0], [[0, 0], [1.1, 0], [1.1, 0.4], [0, 0.5]], 10, [230, 230, 226], 11);
  RCS.tube(K, [X1 + 4.6, 14.2, cz + 4], [X1 + 4.6, 20.5, cz + 4], 0.4, 0.4, C.galv, 6); RCS.tube(K, [X1 + 4.6, 20.5, cz + 4], [X1 + 0.5, 20.5, cz + 4], 0.4, 0.4, C.galv, 6);
  K.box(X1 + 2, 19.6, cz + 3, X1 + 3, 21.4, cz + 5, C.red, 11);
  // (the lean-to: two posts and a corrugated sheet sloping away from the wall)
  const lx = X1 + 15;
  for (const z of [cz - 13, cz + 13]) RCS.tube(K, [lx, 0.9, z], [lx, 22.6, z], 0.6, 0.6, gal, 6);
  RCS.tube(K, [lx, 22.6, cz - 14], [lx, 22.6, cz + 14], 0.5, 0.5, gal, 6);
  for (let z = cz - 14; z < cz + 14; z += 1.5) { const rd = Math.round((z - cz + 14) / 1.5) % 2; RCS.face(K, [[X1 + 0.4, 25.6 + rd * 0.3, z], [lx + 1.2, 22.6 + rd * 0.3, z], [lx + 1.2, 22.6 + (1 - rd) * 0.3, z + 1.5], [X1 + 0.4, 25.6 + (1 - rd) * 0.3, z + 1.5]], [0.2, 1, 0], C.galv, 11); }
  RCS.face(K, [[X1 + 0.4, 25.3, cz - 14], [lx + 1.2, 22.3, cz - 14], [lx + 1.2, 22.3, cz + 14], [X1 + 0.4, 25.3, cz + 14]], [0, -1, 0], RCS.sh(C.galv, 0.7), 11);
  // the showroom's split-system condenser on its pad by the back fence, its line set up the wall
  K.box(X1 + 1.2, 0, -66.5, X1 + 11, 0.8, -56, C.concrete);
  K.box(X1 + 2, 0.8, -65.8, X1 + 10.4, 10.8, -56.8, [214, 212, 204], 11);
  RCS.lathe(K, [X1 + 6.2, 10.8, -61.3], [0, 1, 0], [[3.4, 0], [3.4, 0.3], [0, 0.3]], 14, [40, 40, 44], 11);
  for (let k = 0; k < 7; k++) K.box(X1 + 10.4, 1.8 + k * 1.3, -65.4, X1 + 10.6, 2.3 + k * 1.3, -57.2, [120, 120, 116], 11);
  RCS.tube(K, [X1 + 1.2, 4, -60], [X1 + 1.2, 44, -60], 0.6, 0.6, [210, 210, 200], 6);
  // ---- the dumpster (front-load): a sloping body, two black lids, fork pockets, bags and boxes ----
  const dx0 = 106, dx1 = 131, dzb = ZB + 1.6;
  RCS.prism(K, 'x', [[dzb, 1.0], [dzb, 13], [dzb + 13.5, 11.6], [dzb + 14.6, 4.6], [dzb + 12.8, 1.0]], dx0, dx1, [36, 86, 58], 11);
  for (const [a, b] of [[dx0 + 0.3, (dx0 + dx1) / 2 - 0.2], [(dx0 + dx1) / 2 + 0.2, dx1 - 0.3]]) RCS.prism(K, 'x', [[dzb - 0.4, 13.1], [dzb - 0.4, 13.7], [dzb + 14.2, 12.2], [dzb + 14.2, 11.6]], a, b, [26, 26, 28], 11);
  for (const x of [dx0 - 1.2, dx1]) K.box(x, 6.6, dzb + 1, x + 1.2, 9.4, dzb + 13, [30, 74, 48], 11);
  for (const x of [dx0 + 1, dx1 - 3]) K.box(x, 0, dzb + 1, x + 2, 1.0, dzb + 12, [30, 30, 30], 11);
  RCS.paint(K, 'NO HAZARDOUS WASTE', { x: (dx0 + dx1) / 2, y: 7, z: dzb + 14.4, h: 1.0, col: C.white, off: 0.15, wt: 1.1 });
  RCS.ball(K, [dx0 + 6, 13.6, dzb + 6], 2.2, [30, 30, 30], 0, 1.4); RCS.ball(K, [dx0 + 8.5, 13.8, dzb + 9], 1.8, [44, 60, 44], 0, 1.2);
  RCS.obox(K, [dx1 + 1.8, 6.5, dzb + 7], RCS.norm([0.2, 1, 0]), RCS.norm([-1, 0.2, 0]), [0, 0, 1], 6.2, 0.2, 5, [168, 132, 90], 11);
  // ---- the trailer: an open car hauler on tandem axles ----
  RCS.trailer(K, 121, -18);
  // ---- an engine hoist parked by the wall: legs on casters, the mast, the boom up on its ram, chain and hook ----
  const hx = 97, red = [190, 30, 28];
  for (const sx of [-3, 3]) { K.box(hx + sx - 0.7, 0.9, 4, hx + sx + 0.7, 2.1, 18.5, red); RCS.lathe(K, [hx + sx, 0.6, 17.6], [1, 0, 0], [[0, -0.4], [0.6, -0.4], [0.6, 0.4], [0, 0.4]], 8, C.black, 11); }
  K.box(hx - 3.7, 0.9, 3.2, hx + 3.7, 2.1, 5.2, red); for (const sx of [-3, 3]) RCS.lathe(K, [hx + sx, 0.6, 4.2], [1, 0, 0], [[0, -0.4], [0.6, -0.4], [0.6, 0.4], [0, 0.4]], 8, C.black, 11);
  K.box(hx - 0.8, 2.1, 3.6, hx + 0.8, 17, 5.2, red);
  RCS.bar(K, [hx, 15.6, 4.4], [hx, 20.4, 17.4], 0.7, 0.8, red, 11, [1, 0, 0]);
  RCS.tube(K, [hx, 4, 5.6], [hx, 14.4, 10.6], 0.6, 0.45, [200, 200, 200], 8); K.box(hx - 1.4, 3.4, 5.2, hx + 1.4, 5.6, 7.4, [40, 40, 44]);
  for (let k = 0; k < 7; k++) RCS.ball(K, [hx, 19.6 - k * 0.8, 17.6], 0.3, [150, 150, 150]);
  RCS.tube(K, [hx, 14, 17.6], [hx, 13, 18.4], 0.25, 0.25, [150, 150, 150], 5);
  // ---- the project car under its tarp, flat tyres on rusty wheels ----
  RCS.car(K, { x: 101, y: 0.3, z: 44, a: Math.PI / 2, kind: 'tarp', col: [52, 78, 130] });
  // ---- tyres: stacks along the fence, a few leaning, a heap by the dumpster; oil drums on a pallet ----
  const stacks = [[129.5, 34, 5], [129.5, 43, 6], [129.5, 52, 4], [129.5, 61, 3], [120, 64, 2]];
  for (const [x, z, n] of stacks) for (let k = 0; k < n; k++) RCS.tyre(K, [x + (k % 2) * 0.4, 0.3 + 1.55 + k * 3.1, z + (k % 3) * 0.3], [0, 1, 0], 3.9, 1.5, k % 4 === 3 ? [44, 42, 40] : C.tyre);
  for (const [x, z, lean] of [[132.4, 26, 0.32], [132.2, 20, 0.3]]) RCS.tyre(K, [x, 4.0, z], RCS.norm([1, lean, 0]), 3.9, 1.5, C.tyre);
  for (const [x, z, a] of [[100, -46, 0], [104, -44, 1.2], [102, -47, 2.2]]) RCS.tyre(K, [x, 1.8 + (a > 1 ? 3 : 0), z], RCS.norm([Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3]), 3.8, 1.5, C.tyre);
  K.box(102, 0.3, -8, 112, 1.6, 2, C.wood);
  for (const [x, z, c] of [[104.6, -5.4, [40, 70, 150]], [109.4, -5.4, [30, 30, 32]], [104.6, -0.6, [40, 70, 150]]]) {
    RCS.lathe(K, [x, 1.6, z], [0, 1, 0], [[0, 0], [2.3, 0], [2.3, 8.4], [2.1, 8.6], [0, 8.6]], 14, c, 11);
    for (const y of [4.4, 6.8]) RCS.lathe(K, [x, 1.6 + y, z], [0, 1, 0], [[2.34, -0.2], [2.34, 0.2]], 14, RCS.sh(c, 0.8), 11);
    RCS.lathe(K, [x + 1.1, 10.2, z], [0, 1, 0], [[0, 0], [0.5, 0], [0.5, 0.3], [0, 0.3]], 8, [200, 200, 200], 11);
  }
};
// the car hauler, its middle at (x, z), the deck along z (tongue toward +z): two rails and cross members, a plank
// deck with a dovetail, fenders over tandem wheels, ramps slid in under the tail, the A-frame tongue with its
// coupler, chains and jack, tail lights, stake pockets, a spare wheel
RCS.trailer = (K, x, z) => {
  const C = RCS.C, hw = 8.2, z0 = z - 24, z1 = z + 22, yd = 5.4, fr = [30, 30, 32];
  for (const s of [-1, 1]) { K.box(x + s * hw - 0.8, yd - 2.4, z0, x + s * hw + 0.8, yd, z1, fr, 11); for (let zz = z0 + 4; zz < z1; zz += 8) K.box(x + s * (hw + 0.8), yd - 1.6, zz - 0.7, x + s * (hw + 1.4), yd, zz + 0.7, fr, 11); }
  for (let zz = z0 + 1; zz < z1; zz += 6) K.box(x - hw, yd - 2.0, zz - 0.5, x + hw, yd - 0.4, zz + 0.5, fr, 11);
  for (let k = 0; k < 8; k++) { const a = x - hw + 0.2 + k * 2.0; K.box(a, yd - 0.4, z0 + 4, a + 1.85, yd, z1, RCS.sh(C.wood, 0.92 + 0.12 * ((k * 7) % 3) / 2), 11); RCS.prism(K, 'x', [[z0, yd - 1.8], [z0 + 4, yd - 0.4], [z0 + 4, yd], [z0, yd - 1.4]], a, a + 1.85, RCS.sh(C.wood, 0.9), 11); }
  for (const s of [-1, 1]) for (const zz of [z - 4, z + 4]) {
    RCS.wheel(K, [x + s * (hw + 2.6), 3.2, zz], [s, 0, 0], 3.2, [200, 200, 204]);
    RCS.bar(K, [x + s * (hw - 1), 2.8, zz], [x + s * (hw + 1.4), 2.8, zz], 0.4, 0.4, fr, 11);
  }
  for (const s of [-1, 1]) {
    const fx = x + s * (hw + 2.6), pts = [[z - 9.5, yd - 0.4], [z - 8, 7.4], [z + 8, 7.4], [z + 9.5, yd - 0.4]];
    RCS.prism(K, 'x', [[z - 9.5, yd - 0.8], ...pts, [z + 9.5, yd - 0.8]], fx - 1.7, fx + 1.7, [140, 142, 144], 11);
  }
  for (const s of [-1, 1]) { K.box(x + s * 4 - 1.8, yd - 2.2, z0 - 1.2, x + s * 4 + 1.8, yd - 1.6, z0 + 20, [170, 172, 174], 11); K.box(x + s * (hw - 0.6) - 1.4, yd - 1.8, z0 - 0.4, x + s * (hw - 0.6) + 1.4, yd - 0.8, z0 + 0.2, [190, 30, 30], 6); }
  // the tongue: an A-frame to the coupler, safety chains, the jack and its foot, a spare wheel on a bracket
  const tz = z1 + 14;
  for (const s of [-1, 1]) RCS.bar(K, [x + s * hw, yd - 1.2, z1], [x + s * 0.8, yd - 1.2, tz - 1.6], 0.7, 1.1, fr, 11);
  K.box(x - 1.0, yd - 2.4, tz - 2.4, x + 1.0, yd - 0.2, tz + 1.6, fr, 11); RCS.ball(K, [x, yd - 0.6, tz + 1.2], 1.0, fr);
  for (const s of [-1, 1]) for (let k = 0; k < 6; k++) RCS.ball(K, [x + s * (0.9 + k * 0.1), yd - 2.6 - Math.sin(k / 5 * Math.PI) * 1.6, tz - 1.6 + k * 0.6], 0.3, [150, 150, 150]);
  RCS.tube(K, [x + 1.6, 0.6, tz - 6], [x + 1.6, yd + 3.2, tz - 6], 0.6, 0.6, fr, 8); K.box(x + 0.4, 0, tz - 7.2, x + 2.8, 0.6, tz - 4.8, fr, 11);
  RCS.bar(K, [x + 1.6, yd + 3.2, tz - 6], [x + 3.8, yd + 3.2, tz - 6], 0.2, 0.2, fr, 11);
  RCS.wheel(K, [x - 3.4, yd + 1.4, z1 + 6], RCS.norm([0, 1, 0]), 3.0, [200, 200, 204]);
};

// dark linings on the inside of the shed's back and side walls and under the roof, so that from far off (where the
// rooms inside are not drawn) the open bay and the glass show a dark inside, not the sky through the building
RCS.backdrop = K => {
  const { X0, X1, ZF, ZB } = RCS, c = [34, 34, 36], ry = RCS.ry;
  RCS.face(K, [[X0, 0, ZB + 0.7], [X1, 0, ZB + 0.7], [X1, RCS.H, ZB + 0.7], [X0, RCS.H, ZB + 0.7]], [0, 0, 1], c, 11);
  for (const [x, s] of [[X0 + 0.7, 1], [X1 - 0.7, -1]]) { RCS.face(K, [[x, 0, ZB], [x, 0, ZF], [x, RCS.H, ZF], [x, RCS.H, ZB]], [s, 0, 0], c, 11); RCS.face(K, [[x, RCS.H, ZB], [x, RCS.H, ZF], [x, ry(0), 0]], [s, 0, 0], c, 11); }
  // (under the roof, open where the skylights are, so the sky shows through them from inside)
  const cuts = [X0]; for (const [a, b] of RCS.SKY) cuts.push(a, b); cuts.push(X1);
  for (const s of [1, -1]) for (let i = 0; i + 1 < cuts.length; i++) {
    const a = cuts[i], b = cuts[i + 1], sky = i % 2 === 1, zs = sky ? [[0, 14], [56, ZF]] : [[0, ZF]];
    for (const [z0, z1] of zs) RCS.face(K, [[a, ry(s * z1) - 0.7, s * z1], [b, ry(s * z1) - 0.7, s * z1], [b, ry(s * z0) - 0.7, s * z0], [a, ry(s * z0) - 0.7, s * z0]], [0, -1, 0], c, 11);
  }
};

// =====================================================================================================
// ---- the inside (lit by the room's own light; seen through the open bay, the glass and the doors' panels) ----
// =====================================================================================================
RCS.inside = K => {
  RCS.inShell(K); RCS.inFrame(K); RCS.inDoors(K); RCS.inFloor(K); RCS.inLights(K);
  RCS.dyno(K); RCS.fourPost(K); RCS.twoPost(K); RCS.raceCar(K); RCS.bench(K); RCS.machines(K); RCS.shelves(K); RCS.decor(K);
  RCS.showroom(K); RCS.office(K); RCS.lounge(K); RCS.fence(K);
};
// the inside's planes: the walls' inner faces, the ceiling under the roof (from the eaves up to the ridge)
RCS.IN = { zf: 68.6, zb: -68.6, xl: -133.6, xr: 87.6, xps: -68, xpw: -66 };
RCS.cy = z => RCS.ry(z) - 1.4;
// one inner wall of the workshop: the white steel liner, ribbed, up to 30 with a cap along its top, the insulation's
// white facing above it with its taped seams, a girt across at 44; o = { f, p, u0, u1, y0, top (a height, or a
// function of u), hole [u0, u1, y0, y1] (a window through it) }
RCS.inWall = (K, o) => {
  const C = RCS.C, [R, N] = RCS.FACE[o.f], base = o.f === 'front' || o.f === 'back' ? [0, o.p] : [o.p, 0];
  if (o.hole) {
    const [h0, h1, hy0, hy1] = o.hole, rest = Object.assign({}, o, { hole: null });
    RCS.inWall(K, Object.assign({}, rest, { u1: h0 })); RCS.inWall(K, Object.assign({}, rest, { u0: h1 }));
    RCS.inWall(K, Object.assign({}, rest, { u0: h0, u1: h1, top: hy0 })); RCS.inWall(K, Object.assign({}, rest, { u0: h0, u1: h1, y0: hy1 }));
    return;
  }
  const top = typeof o.top === 'function' ? o.top : () => o.top, n3 = [-N[0], 0, -N[1]], y0 = o.y0 || 0;
  const pt = (u, y, d) => [base[0] + R[0] * u - N[0] * d, y, base[1] + R[1] * u - N[1] * d];
  if (y0 < 30) {
    const lt = Math.min(30, Math.min(top(o.u0), top(o.u1)));
    RCS.corr(K, { f: o.f, p: o.p, u0: o.u0, u1: o.u1, top: u => Math.min(30, top(u)), bands: [[y0, 30, C.liner, 'm']], inside: true });
    if (lt >= 30) { RCS.face(K, [pt(o.u0, 30, 0), pt(o.u1, 30, 0), pt(o.u1, 30, 1.0), pt(o.u0, 30, 1.0)], [0, 1, 0], RCS.sh(C.liner, 0.9), 0); RCS.face(K, [pt(o.u0, 28.8, 1.0), pt(o.u1, 28.8, 1.0), pt(o.u1, 30, 1.0), pt(o.u0, 30, 1.0)], n3, RCS.sh(C.liner, 0.86), 0); }
  }
  const yb = Math.max(30, y0), cuts = [o.u0];
  for (let u = Math.ceil(o.u0 / 15) * 15; u < o.u1; u += 15) if (u > o.u0 + 0.5) cuts.push(u);
  if (o.u0 < 0 && o.u1 > 0 && typeof o.top === 'function' && !cuts.includes(0)) cuts.push(0);
  cuts.sort((a, b) => a - b); cuts.push(o.u1);
  for (let i = 0; i + 1 < cuts.length; i++) {
    const a = cuts[i], b = cuts[i + 1], ta = top(a), tb = top(b);
    if (ta <= yb + 0.05 && tb <= yb + 0.05) continue;
    RCS.face(K, [pt(a, yb, 0), pt(b, yb, 0), pt(b, Math.max(yb, tb), 0), pt(a, Math.max(yb, ta), 0)], n3, C.insul, 0);
    if (i > 0) RCS.face(K, [pt(a - 0.35, yb, 0.08), pt(a + 0.35, yb, 0.08), pt(a + 0.35, Math.max(yb, ta), 0.08), pt(a - 0.35, Math.max(yb, ta), 0.08)], n3, RCS.sh(C.insul, 0.88), 0);
  }
  // (a Z girt across the insulation at 44, where the wall reaches it)
  if (yb < 44 && Math.min(top(o.u0), top(o.u1)) > 45) { RCS.face(K, [pt(o.u0, 44.6, 2.2), pt(o.u1, 44.6, 2.2), pt(o.u1, 44.6, 0), pt(o.u0, 44.6, 0)], [0, 1, 0], RCS.sh(C.frame, 1.1), 0); RCS.face(K, [pt(o.u0, 42, 2.2), pt(o.u1, 42, 2.2), pt(o.u1, 44.6, 2.2), pt(o.u0, 44.6, 2.2)], n3, C.frame, 0); }
};
// a painted inner wall of the showroom in bands: a black base, dark grey, an orange stripe, near-black above
RCS.paintWall = (K, o) => {
  const [R, N] = RCS.FACE[o.f], base = o.f === 'front' || o.f === 'back' ? [0, o.p] : [o.p, 0];
  if (o.hole) {
    const [h0, h1, hy0, hy1] = o.hole, rest = Object.assign({}, o, { hole: null });
    RCS.paintWall(K, Object.assign({}, rest, { u1: h0 })); RCS.paintWall(K, Object.assign({}, rest, { u0: h1 }));
    RCS.paintWall(K, Object.assign({}, rest, { u0: h0, u1: h1, top: hy0 })); RCS.paintWall(K, Object.assign({}, rest, { u0: h0, u1: h1, y0: hy1 }));
    return;
  }
  const top = typeof o.top === 'function' ? o.top : () => o.top, n3 = [-N[0], 0, -N[1]], y0 = o.y0 || 0;
  const pt = (u, y) => [base[0] + R[0] * u, y, base[1] + R[1] * u];
  const cuts = [o.u0]; if (o.u0 < 0 && o.u1 > 0 && typeof o.top === 'function') cuts.push(0); cuts.push(o.u1);
  const bands = [[0, 3, [26, 26, 28]], [3, 30, [76, 78, 82]], [30, 32, RCS.C.orange], [32, 99, [36, 36, 39]]];
  for (let i = 0; i + 1 < cuts.length; i++) for (const [b0, b1, c] of bands) {
    const a = cuts[i], b = cuts[i + 1], lo = Math.max(b0, y0), ta = Math.min(b1, top(a)), tb = Math.min(b1, top(b));
    if (ta <= lo && tb <= lo) continue;
    RCS.face(K, [pt(a, lo), pt(b, lo), pt(b, Math.max(lo, tb)), pt(a, Math.max(lo, ta))], n3, c, 0);
  }
};
// the ceiling under one stretch of the roof (x0 to x1): insulation facing down, open with glass where a skylight is
RCS.inCeil = (K, x0, x1, col) => {
  const { zf } = RCS.IN, cy = RCS.cy, cuts = [x0];
  for (const [a, b] of RCS.SKY) { if (a > x0 && a < x1) cuts.push(a); if (b > x0 && b < x1) cuts.push(b); }
  cuts.sort((a, b) => a - b); cuts.push(x1);
  for (const s of [1, -1]) for (let i = 0; i + 1 < cuts.length; i++) {
    const a = cuts[i], b = cuts[i + 1], sky = RCS.SKY.some(([p, q]) => a >= p - 0.01 && b <= q + 0.01), zs = sky ? [0, 14, 56, zf] : [0, zf];
    for (let k = 0; k + 1 < zs.length; k++) {
      const za = s * zs[k], zb = s * zs[k + 1], q = [[a, cy(za), za], [b, cy(za), za], [b, cy(zb), zb], [a, cy(zb), zb]];
      if (sky && k === 1) {
        RCS.face(K, q.map(p => [p[0], p[1] + 1.3, p[2]]), [0, -1, 0], [190, 205, 215], 20);
        for (const x of [a, b]) RCS.face(K, [[x, cy(za), za], [x, cy(zb), zb], [x, cy(zb) + 1.3, zb], [x, cy(za) + 1.3, za]], [x === a ? 1 : -1, 0, 0], [220, 222, 218], 0);
        for (const z of [za, zb]) RCS.face(K, [[a, cy(z), z], [b, cy(z), z], [b, cy(z) + 1.3, z], [a, cy(z) + 1.3, z]], [0, 0, z === za ? -s : s], [220, 222, 218], 0);
      } else RCS.face(K, q, RCS.norm([0, -1, -s * RCS.RISE]), col, 0);
    }
    // (taped seams across the facing, down the slope)
    if (!sky) for (let x = Math.ceil(a / 12) * 12; x < b; x += 12) RCS.face(K, [[x - 0.3, cy(0) - 0.06, 0], [x + 0.3, cy(0) - 0.06, 0], [x + 0.3, cy(s * zf) - 0.06, s * zf], [x - 0.3, cy(s * zf) - 0.06, s * zf]], [0, -1, 0], RCS.sh(col, 0.9), 0);
  }
  // the purlins: Z sections along the building every 11.5 up each slope
  for (const z of [5, 16.5, 28, 39.5, 51, 62.5]) for (const s of [1, -1]) {
    const zz = s * z, y = cy(zz), pc = col[0] < 100 ? [30, 30, 32] : [150, 152, 150];
    K.box(x0, y - 2.6, zz - 0.15, x1, y, zz + 0.15, pc); K.box(x0, y - 2.6, zz - 0.15 - s * 0.9, x1, y - 2.3, zz + 0.15, pc);
  }
};
RCS.inShell = K => {
  const { X0, X1, C } = RCS, { zf, zb, xl, xr, xps, xpw } = RCS.IN, cy = RCS.cy;
  // ---- the workshop ----
  for (const [u0, u1, y0] of [[xpw, -63, 0], [-27, -21, 0], [13, 19, 0], [85, xr, 0], [-63, -27, 37.5], [-21, 13, 37.5], [19, 85, 37.5]]) RCS.inWall(K, { f: 'front', p: zf, u0, u1, y0, top: cy(zf) });
  RCS.inWall(K, { f: 'back', p: zb, u0: -xr, u1: -xpw, top: cy(zb), hole: [-5.2, 5.2, 0, 22.6] });
  RCS.inWall(K, { f: 'right', p: xr, u0: -zf, u1: -zb, top: u => cy(u), hole: [7, 17, 0, 22.6] });
  RCS.inWall(K, { f: 'left', p: xpw, u0: zb, u1: zf, top: u => cy(u), hole: [-34, -6, 14, 32] });
  RCS.inCeil(K, xpw, xr, C.insul);
  // ---- the showroom: painted walls, a black ceiling ----
  RCS.paintWall(K, { f: 'left', p: xl, u0: zb, u1: zf, top: u => cy(u), hole: [-66, -54, 12.2, 24.8] });
  RCS.paintWall(K, { f: 'back', p: zb, u0: -xps, u1: -xl, top: cy(zb) });
  RCS.paintWall(K, { f: 'right', p: xps, u0: -zf, u1: -zb, top: u => cy(u), hole: [6, 34, 14, 32] });
  RCS.paintWall(K, { f: 'front', p: zf, u0: xl, u1: -131, top: cy(zf) }); RCS.paintWall(K, { f: 'front', p: zf, u0: -71, u1: xps, top: cy(zf) });
  RCS.paintWall(K, { f: 'front', p: zf, u0: -131, u1: -71, y0: 32, top: cy(zf) });
  RCS.inCeil(K, xl, xps, [34, 34, 36]);
  // the partition's window between the lounge and the shop: its reveal, frame and glass
  const wz0 = -34, wz1 = -6, wy0 = 14, wy1 = 32;
  K.box(xps, wy0 - 0.5, wz0, xpw, wy0, wz1, [210, 210, 206]); K.box(xps, wy1, wz0, xpw, wy1 + 0.5, wz1, [210, 210, 206]);
  for (const z of [wz0, wz1]) K.box(xps, wy0, z - 0.5, xpw, wy1, z + 0.5, [210, 210, 206]);
  K.box(xps - 1.2, wy0 - 0.9, wz0 - 0.5, xps, wy0 - 0.3, wz1 + 0.5, [30, 30, 32]);
  for (const z of [wz0 + 0.4, (wz0 + wz1) / 2, wz1 - 0.4]) K.box(-67.4, wy0, z - 0.4, -66.6, wy1, z + 0.4, [30, 30, 32]);
  RCS.face(K, [[-67, wy0, wz0], [-67, wy0, wz1], [-67, wy1, wz1], [-67, wy1, wz0]], [-1, 0, 0], [180, 196, 206], 20);
  // the door through the partition, at the back of the shop
  K.box(xps - 0.3, 0, -62.4, xpw + 0.3, 23.6, -61.6, [30, 30, 32]); K.box(xps - 0.3, 0, -51.4, xpw + 0.3, 23.6, -50.6, [30, 30, 32]); K.box(xps - 0.3, 22.8, -62.4, xpw + 0.3, 23.6, -50.6, [30, 30, 32]);
  for (const x of [xps - 0.2, xpw + 0.2]) RCS.face(K, [[x, 0.3, -61.6], [x, 0.3, -51.4], [x, 22.8, -51.4], [x, 22.8, -61.6]], [x < -67 ? -1 : 1, 0, 0], [168, 34, 30], 0);
  for (const x of [xps - 0.6, xpw + 0.6]) K.box(x - 0.2, 10.4, -53.6, x + 0.2, 11, -52.2, [190, 192, 196]);
  // the back man door and the yard door, seen from inside: red steel doors in their frames, push bars
  RCS.face(K, [[-5.2, 0.3, zb + 0.4], [5.2, 0.3, zb + 0.4], [5.2, 22.4, zb + 0.4], [-5.2, 22.4, zb + 0.4]], [0, 0, 1], [168, 34, 30], 0);
  K.box(-5.4, 10, zb + 0.4, 5.4, 11, zb + 1.8, [190, 192, 196]); K.box(-6.2, 22.4, zb, 6.2, 23.4, zb + 0.6, [30, 30, 32]);
  for (const x of [-6, 6]) K.box(x - 0.8, 0, zb, x + 0.8, 23.4, zb + 0.6, [30, 30, 32]);
  RCS.face(K, [[xr - 0.4, 0.3, 17], [xr - 0.4, 0.3, 7], [xr - 0.4, 22.4, 7], [xr - 0.4, 22.4, 17]], [-1, 0, 0], [168, 34, 30], 0);
  K.box(xr - 1.8, 10, 7.6, xr - 0.4, 11, 16.4, [190, 192, 196]);
  RCS.face(K, [[xr - 0.5, 15, 10.2], [xr - 0.5, 15, 13.8], [xr - 0.5, 20, 13.8], [xr - 0.5, 20, 10.2]], [-1, 0, 0], [180, 196, 206], 20);
};
// the steel structure inside the workshop: two rigid frames (tapered columns and rafters of plate, primed red), the
// end wall's columns, bracing rods with turnbuckles, flange braces to the purlins
RCS.inFrame = K => {
  const { C } = RCS, ry = RCS.ry, col = C.frame, zi = 67.2, zk = 60.2;
  const T = z => RCS.cy(z) - 2.8, dep = z => { const a = Math.abs(z); return a > 30 ? 3.4 + 4.2 * Math.pow((a - 30) / (zi - 30), 1.6) : 3.4 + 1.0 * (1 - a / 30); }, Bt = z => T(z) - dep(z);
  for (const x of [-24, 16]) {
    for (const s of [1, -1]) {
      const web = q => { for (const sx of [1, -1]) RCS.face(K, q.map(([z, y]) => [x + sx * 0.15, y, s * z]), [sx, 0, 0], col, 0); };
      web([[zi, 0], [zi - 2.4, 0], [zk, Bt(zk)], [zi, T(zi)]]); web([[zi, T(zi)], [zk, Bt(zk)], [zk, T(zk)]]);
      const zs = [zk, 50, 40, 30, 20, 10, 0];
      for (let i = 0; i + 1 < zs.length; i++) { const a = zs[i], b = zs[i + 1]; web([[a, Bt(a)], [b, Bt(b)], [b, T(b)], [a, T(a)]]); }
      const fl = (a, b) => { const A = [x, a[1], s * a[0]], B = [x, b[1], s * b[0]], l = Math.hypot(B[1] - A[1], B[2] - A[2]) || 1, U = [0, (B[1] - A[1]) / l, (B[2] - A[2]) / l], W = [1, 0, 0], V = RCS.cross(W, U); RCS.obox(K, [x, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2], U, V, W, l / 2 + 0.15, 0.2, 1.0, col, 0); };
      fl([zi, 0], [zi, T(zi)]); fl([zi - 2.4, 0], [zk, Bt(zk)]);
      const zt = [zi, ...zs]; for (let i = 0; i + 1 < zt.length; i++) fl([zt[i], T(zt[i])], [zt[i + 1], T(zt[i + 1])]);
      for (let i = 0; i + 1 < zs.length; i++) fl([zs[i], Bt(zs[i])], [zs[i + 1], Bt(zs[i + 1])]);
      // the base plate with its anchor bolts, stiffeners at the knee, flange braces up to the purlins
      K.box(x - 1.6, 0, s * (zi + 0.4), x + 1.6, 0.6, s * (zi - 3.2), RCS.sh(col, 0.9));
      for (const bx of [-1, 1]) for (const bz of [0.6, 2.2]) RCS.lathe(K, [x + bx * 1.1, 0.6, s * (zi - bz)], [0, 1, 0], [[0, 0], [0.3, 0], [0.3, 0.8], [0, 0.9]], 6, [60, 60, 60], 0);
      for (const y of [Bt(zk) + 0.5, T(zi) - 1]) K.box(x - 1.0, y - 0.15, s * (zk - 0.2), x + 1.0, y + 0.15, s * (zi - 0.2), RCS.sh(col, 0.9));
      for (const z of [16.5, 39.5]) { const yb = Bt(z), yp = RCS.cy(z) - 2.4; for (const sx of [1, -1]) RCS.bar(K, [x, yb + 0.2, s * z], [x + sx * 6, yp, s * z], 0.15, 0.15, RCS.sh(col, 0.9), 0); }
      // an air hose reel on the column, orange hose, and a fire extinguisher
      if (s === -1) {
        const hz = -(zi - 4.4), hx = x + (x > 0 ? -1.2 : 1.2);
        K.box(hx - 0.8, 24, hz - 2, hx + 0.8, 30, hz + 2, [40, 40, 44]);
        RCS.lathe(K, [hx + (x > 0 ? -2.0 : 2.0), 27, hz], [1, 0, 0], [[0, -1.4], [4.0, -1.4], [4.0, -1.1], [2.6, -1.1], [2.6, 1.1], [4.0, 1.1], [4.0, 1.4], [0, 1.4]], 14, [240, 120, 20], 0);
        RCS.tube(K, [hx + (x > 0 ? -2.0 : 2.0), 23.2, hz + 2], [hx + (x > 0 ? -3.0 : 3.0), 9, hz + 6], 0.3, 0.3, [240, 120, 20], 5, 0, true);
      } else {
        RCS.lathe(K, [x, 4, zi - 7], [0, 1, 0], [[0, 0], [1.1, 0], [1.1, 4.4], [0.7, 5.0], [0.3, 5.4], [0, 5.4]], 10, [200, 24, 24], 0);
        K.box(x - 0.3, 9.4, zi - 6.2, x + 0.3, 10.4, zi - 5.4, [30, 30, 30]); K.box(x - 1.4, 3.4, zi - 6.0, x + 1.4, 4, zi - 5.8, [30, 30, 30]);
      }
    }
    K.box(x - 1.4, RCS.cy(0) - 2.9, -1.2, x + 1.4, RCS.cy(0) - 2.4, 1.2, RCS.sh(col, 0.9));
  }
  // the end wall's columns (a C section against the right wall, x 87.6) and its rafter under the gable
  for (const z of [-34, 0, 34]) { K.box(85.6, 0, z - 1.2, 87.6, RCS.cy(z) - 2.6, z - 0.9, col); K.box(85.6, 0, z + 0.9, 87.6, RCS.cy(z) - 2.6, z + 1.2, col); K.box(87.2, 0, z - 1.2, 87.6, RCS.cy(z) - 2.6, z + 1.2, col); }
  for (const s of [1, -1]) RCS.bar(K, [86.6, RCS.cy(s * 67.6) - 2.6, s * 67.6], [86.6, RCS.cy(0) - 2.6, 0], 1.0, 1.4, col, 0, [0, 1, 0]);
  // X bracing: rods in both roof slopes between the frames, and in the back wall, with turnbuckles
  for (const s of [1, -1]) for (const [za, zb] of [[12, 60], [60, 12]]) {
    const a = [-24, RCS.cy(s * za) - 2.7, s * za], b = [16, RCS.cy(s * zb) - 2.7, s * zb];
    RCS.tube(K, a, b, 0.22, 0.22, [90, 90, 92], 4, 0, true);
    const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]; K.box(m[0] - 1, m[1] - 0.3, m[2] - 0.3, m[0] + 1, m[1] + 0.3, m[2] + 0.3, [70, 70, 70]);
  }
  for (const [ya, yb] of [[31, 55], [55, 31]]) RCS.tube(K, [-24, ya, -67.2], [16, yb, -67.2], 0.22, 0.22, [90, 90, 92], 4, 0, true);
};
// the roll-up doors from inside: the shut ones' curtains, the guides each side, the coils over them in their
// brackets and hoods, the chain hoists; the open bay's coil, fat with the rolled-up curtain, its bottom bar showing
RCS.inDoors = K => {
  const { C } = RCS, zf = RCS.IN.zf, steel = [120, 122, 126], dark = [58, 60, 64];
  for (const [x0, x1, kind] of RCS.DOORS) {
    const open = kind === 'open', r = open ? 5.4 : 2.7, zc = zf - r - 0.3, yc = open ? 43.2 : 40.6;
    if (!open) RCS.doorShut(K, x0, x1, zf - 0.2, -1);
    // guides: a deep channel up each jamb, on a wall angle
    for (const [g0, g1] of [[x0 - 1.7, x0 - 0.1], [x1 + 0.1, x1 + 1.7]]) {
      K.box(g0, 0, zf - 2.6, g1, 38, zf - 2.2, steel); K.box(g0, 0, zf - 2.6, g0 + 0.3, 38, zf, steel); K.box(g1 - 0.3, 0, zf - 2.6, g1, 38, zf, steel);
      for (let y = 4; y < 36; y += 8) K.box(g0 - 0.2, y, zf - 0.6, g1 + 0.2, y + 0.6, zf, dark);
    }
    // the brackets, the coil (its slats in turn light and dark) on its barrel, the hood over it
    for (const x of [x0 - 1.0, x1 + 0.6]) K.box(x, yc - r - 1.6, zc - r - 1.0, x + 0.4, yc + r + 1.0, zf, dark);
    const n = 24, cr = [], col = open ? C.door : RCS.sh(C.door, 0.95);
    for (let k = 0; k <= n; k++) { const a = k / n * TAU; cr.push([Math.cos(a), Math.sin(a)]); }
    for (let k = 0; k < n; k++) { const [c0, s0] = cr[k], [c1, s1] = cr[k + 1]; RCS.face(K, [[x0, yc + s0 * r, zc + c0 * r], [x1, yc + s0 * r, zc + c0 * r], [x1, yc + s1 * r, zc + c1 * r], [x0, yc + s1 * r, zc + c1 * r]], [[0, s0, c0], [0, s0, c0], [0, s1, c1], [0, s1, c1]], k % 2 ? col : RCS.sh(col, 0.82), 0); }
    for (const [x, sx] of [[x0, -1], [x1, 1]]) { RCS.poly(K, cr.slice(0, n).map(([c, s]) => [x, yc + s * r, zc + c * r]), [sx, 0, 0], RCS.sh(col, 0.7), 0); for (let k = 1; k < 4; k++) RCS.lathe(K, [x + sx * 0.05, yc, zc], [sx, 0, 0], [[r * k / 4 + 0.1, 0], [r * k / 4 - 0.1, 0]], 16, [70, 70, 74], 0); }
    RCS.lathe(K, [x0 - 0.6, yc, zc], [1, 0, 0], [[0.9, 0], [0.9, x1 - x0 + 1.4]], 10, [70, 70, 74], 0);
    const hr = r + 1.0, hp = [];
    for (let k = 0; k <= 8; k++) { const a = Math.PI / 2 + k / 8 * Math.PI * 0.72; hp.push([zc + Math.cos(a) * hr, yc + Math.sin(a) * hr]); }
    RCS.face(K, [[x0 - 0.6, yc + hr, zf], [x1 + 1.0, yc + hr, zf], [x1 + 1.0, hp[0][1], hp[0][0]], [x0 - 0.6, hp[0][1], hp[0][0]]], [0, 1, 0], [96, 98, 102], 0);
    for (let k = 0; k + 1 < hp.length; k++) { const [za, ya] = hp[k], [zb, yb] = hp[k + 1], nn = RCS.norm([0, (ya + yb) / 2 - yc, (za + zb) / 2 - zc]); RCS.face2(K, [[x0 - 0.6, ya, za], [x1 + 1.0, ya, za], [x1 + 1.0, yb, zb], [x0 - 0.6, yb, zb]], nn, [96, 98, 102], 0, [70, 72, 76]); }
    // the chain hoist: a sprocket on the right bracket, its hand chain hanging in a loop to a keeper on the wall
    const hx = x1 + 1.6;
    RCS.lathe(K, [hx, yc, zc], [1, 0, 0], [[0, -0.4], [2.2, -0.4], [2.2, 0.4], [0, 0.4]], 14, [150, 40, 30], 0);
    for (const dz of [-2.0, 2.0]) RCS.tube(K, [hx + 0.4, yc, zc + dz], [hx + 0.4, 9, zc + dz * 0.6], 0.14, 0.14, [150, 150, 150], 4, 0, true);
    RCS.tube(K, [hx + 0.4, 9, zc - 1.2], [hx + 0.4, 8, zc], 0.14, 0.14, [150, 150, 150], 4, 0, true); RCS.tube(K, [hx + 0.4, 8, zc], [hx + 0.4, 9, zc + 1.2], 0.14, 0.14, [150, 150, 150], 4, 0, true);
    K.box(hx - 0.2, 16, zf - 0.8, hx + 1.0, 18, zf, dark);
    if (open) {
      // (the curtain's bottom bar, just clear of the opening, and its last slats up into the coil)
      K.box(x0, 36.2, zf - 1.8, x1, 37.4, zf - 0.6, RCS.sh(C.door, 0.85)); K.box(x0, 36.0, zf - 1.6, x1, 36.2, zf - 0.8, C.black);
      RCS.face(K, [[x0, 37.4, zf - 1.2], [x1, 37.4, zf - 1.2], [x1, yc, zc + r], [x0, yc, zc + r]], [0, 0, -1], C.door, 0);
    }
  }
};
// the floor: the workshop's concrete slab with its saw-cut joints, oil stains, drains and a trench drain inside the
// doors, yellow lines round the lifts; thresholds under the doors; the showroom's dark epoxy
RCS.DYNO = { x0: 24, x1: 80, z0: -36, z1: 34, axles: [-14, 13], wins: [[27, 45], [59, 77]] };
RCS.inFloor = K => {
  const { C } = RCS, { zf, zb, xl, xr, xps, xpw } = RCS.IN, D = RCS.DYNO, sf = [148, 146, 141], y = 0.3;
  const top = (x0, z0, x1, z1, col, yy) => RCS.face(K, [[x0, yy, z1], [x1, yy, z1], [x1, yy, z0], [x0, yy, z0]], [0, 1, 0], col, 0);
  top(xpw, zb, xr, D.z0, sf, y); top(xpw, D.z1, xr, zf, sf, y); top(xpw, D.z0, D.x0, D.z1, sf, y); top(D.x1, D.z0, xr, D.z1, sf, y);
  for (const [x0, x1] of RCS.DOORS) top(x0, zf, x1, RCS.ZF + 0.3, RCS.sh(sf, 0.95), y);
  top(xl, zb, xps, zf, [64, 66, 70], y); top(xps, zb, xpw, zf, [64, 66, 70], y);
  // saw-cut joints
  for (const z of [-34, 0, 34]) { top(xpw, z - 0.15, D.x0, z + 0.15, [110, 108, 104], 0.32); top(D.x1, z - 0.15, xr, z + 0.15, [110, 108, 104], 0.32); }
  for (const x of [-24, 16]) top(x - 0.15, zb, x + 0.15, zf, [110, 108, 104], 0.32);
  // oil stains: dark ragged patches where cars have stood and dripped
  const stains = [[-45, 30, 7], [-41, 2, 5], [-4, 20, 6], [-2, 8, 4], [52, 48, 7], [46, 56, 4], [60, 42, 3], [-32, -42, 6], [6, -44, 5], [-48, 54, 3], [22, -50, 4], [70, -46, 3], [-14, -16, 3]];
  stains.forEach(([x, z, r], i) => {
    const pts = []; for (let k = 0; k < 12; k++) { const a = k / 12 * TAU, rr = r * (0.7 + 0.5 * hash2(i * 7.1 + k, k * 3.3)); pts.push([x + Math.cos(a) * rr * 1.3, 0.33 + i * 0.002, z + Math.sin(a) * rr]); }
    RCS.poly(K, [[x, 0.33 + i * 0.002, z], ...pts, pts[0]].slice(0, 13), [0, 1, 0], [96 - (i % 3) * 8, 92 - (i % 3) * 8, 86 - (i % 3) * 8], 0);
    RCS.face(K, [[x, 0.33 + i * 0.002, z], pts[11], pts[0]], [0, 1, 0], [96 - (i % 3) * 8, 92 - (i % 3) * 8, 86 - (i % 3) * 8], 0);
  });
  // floor drains: a square cast grate with slots in each bay
  for (const [x, z] of [[-45, 22], [-4, 30], [52, 50]]) {
    top(x - 2.2, z - 2.2, x + 2.2, z + 2.2, [70, 70, 72], 0.34);
    for (let k = 0; k < 5; k++) top(x - 1.8, z - 1.8 + k * 0.85, x + 1.8, z - 1.4 + k * 0.85, [24, 24, 26], 0.36);
  }
  // the trench drain inside the doors: a long channel with a cast grate of short bars
  top(-63, 62.2, 85, 64.2, [40, 40, 42], 0.33);
  for (let x = -62.4; x < 85; x += 1.2) top(x, 62.4, x + 0.6, 64.0, [86, 86, 88], 0.36);
  // yellow lines: round the two lifts, the bay's lanes, a walkway along the back
  const line = (x0, z0, x1, z1) => top(Math.min(x0, x1) - 0.4, Math.min(z0, z1) - 0.4, Math.max(x0, x1) + 0.4, Math.max(z0, z1) + 0.4, C.yellow, 0.35);
  for (const [x0, z0, x1, z1] of [[-64, -16, -26, -16], [-64, 52, -26, 52], [-64, -16, -64, 52], [-26, -16, -26, 52], [-24, -10, 16, -10], [-24, 38, 16, 38], [-24, -10, -24, 38], [16, -10, 16, 38], [19, 60, 19, -50], [85, 60, 85, -50], [-58, -54, 18, -54]]) line(x0, z0, x1, z1);
};
// the shop's lights: long LED fixtures hung on chains in rows down each bay; over the showroom, pendant domes
RCS.inLights = K => {
  for (const x of [-45, -4, 36, 68]) for (const z of [-46, -16, 14, 44]) {
    const yb = 47.2;
    K.box(x - 1.5, yb, z - 12, x + 1.5, yb + 1.1, z + 12, [222, 224, 226]);
    RCS.face(K, [[x - 1.2, yb - 0.02, z - 11.6], [x + 1.2, yb - 0.02, z - 11.6], [x + 1.2, yb - 0.02, z + 11.6], [x - 1.2, yb - 0.02, z + 11.6]], [0, -1, 0], [255, 252, 240], 16);
    for (const dz of [-9, 9]) RCS.tube(K, [x, yb + 1.1, z + dz], [x, RCS.cy(z + dz) - 2.6, z + dz], 0.12, 0.12, [120, 120, 120], 4, 0, true);
  }
  // the showroom's pendants: spun steel domes on long cords, a bright lamp in each
  for (const [x, z] of [[-114, -8], [-88, -8], [-114, 20], [-88, 20], [-101, 46], [-101, -48], [-122, -40], [-80, -54]]) {
    const yb = 40;
    RCS.lathe(K, [x, yb, z], [0, 1, 0], [[3.4, 0], [3.0, 1.4], [1.8, 2.8], [0.6, 3.4], [0.4, 4.0], [0, 4.0]], 14, [24, 24, 26], 0);
    RCS.lathe(K, [x, yb, z], [0, -1, 0], [[0, -0.6], [3.2, -0.4], [3.2, -0.2], [0, 0.4]], 12, [255, 236, 196], 16);
    RCS.tube(K, [x, yb + 4, z], [x, RCS.cy(z) - 2.6, z], 0.1, 0.1, [20, 20, 20], 4, 0, true);
  }
};
// the chassis dyno in the open bay: a flush deck of diamond plate with two pairs of rollers showing through slots,
// hazard edging, tie-down rings and straps; behind it the big cooling fan on its stand, the operator's console,
// and the exhaust hose reel overhead
RCS.dyno = K => {
  const { C } = RCS, D = RCS.DYNO, plate = [150, 154, 158], y = 0.3;
  const top = (x0, z0, x1, z1, col, yy, mat) => RCS.face(K, [[x0, yy, z1], [x1, yy, z1], [x1, yy, z0], [x0, yy, z0]], [0, 1, 0], col, mat || 0);
  // the deck, round the roller slots, and its diamond plate pattern
  const zs = [D.z0]; for (const a of D.axles) zs.push(a - 3.6, a + 3.6); zs.push(D.z1);
  for (let i = 0; i + 1 < zs.length; i++) {
    if (i % 2 === 0) { top(D.x0, zs[i], D.x1, zs[i + 1], plate, y); continue; }
    const xs = [D.x0, D.wins[0][0], D.wins[0][1], D.wins[1][0], D.wins[1][1], D.x1];
    for (let k = 0; k + 1 < xs.length; k += 2) top(xs[k], zs[i], xs[k + 1], zs[i + 1], plate, y);
  }
  const inWin = (x, z) => D.axles.some(a => Math.abs(z - a) < 4.2) && D.wins.some(([a, b]) => x > a - 0.8 && x < b + 0.8);
  for (let z = D.z0 + 1.2, r = 0; z < D.z1 - 0.8; z += 1.6, r++) for (let x = D.x0 + 1.2 + (r % 2) * 1.6; x < D.x1 - 0.8; x += 3.2) {
    if (inWin(x, z)) continue;
    const d = r % 2 ? 1 : -1; RCS.face(K, [[x - 0.7, 0.36, z - d * 0.25], [x - 0.5, 0.36, z - d * 0.45], [x + 0.7, 0.36, z + d * 0.25], [x + 0.5, 0.36, z + d * 0.45]], [0, 1, 0], [178, 182, 186], 0);
  }
  // the slots: the pit's dark sides and floor, a roller in each (knurled, its top flush with the deck)
  for (const a of D.axles) for (const [x0, x1] of D.wins) {
    const z0 = a - 3.6, z1 = a + 3.6, pit = [30, 30, 32];
    RCS.face(K, [[x0, -6, z0], [x1, -6, z0], [x1, -6, z1], [x0, -6, z1]], [0, 1, 0], pit, 0);
    RCS.face(K, [[x0, -6, z0], [x1, -6, z0], [x1, y, z0], [x0, y, z0]], [0, 0, 1], pit, 0); RCS.face(K, [[x0, -6, z1], [x1, -6, z1], [x1, y, z1], [x0, y, z1]], [0, 0, -1], pit, 0);
    RCS.face(K, [[x0, -6, z0], [x0, -6, z1], [x0, y, z1], [x0, y, z0]], [1, 0, 0], pit, 0); RCS.face(K, [[x1, -6, z0], [x1, -6, z1], [x1, y, z1], [x1, y, z0]], [-1, 0, 0], pit, 0);
    const n = 20, r = 3.3, yc = y - r - 0.1;
    for (let k = 0; k < n; k++) { const a0 = k / n * TAU, a1 = (k + 1) / n * TAU; RCS.face(K, [[x0 + 0.2, yc + Math.sin(a0) * r, a + Math.cos(a0) * r], [x1 - 0.2, yc + Math.sin(a0) * r, a + Math.cos(a0) * r], [x1 - 0.2, yc + Math.sin(a1) * r, a + Math.cos(a1) * r], [x0 + 0.2, yc + Math.sin(a1) * r, a + Math.cos(a1) * r]], [[0, Math.sin(a0), Math.cos(a0)], [0, Math.sin(a0), Math.cos(a0)], [0, Math.sin(a1), Math.cos(a1)], [0, Math.sin(a1), Math.cos(a1)]], k % 2 ? [168, 170, 172] : [120, 122, 126], 0); }
    // (the deck's edge trim round the slot)
    for (const z of [z0, z1]) top(x0, z - 0.3, x1, z + 0.3, C.yellow, 0.34);
  }
  // hazard edging round the deck: yellow and black stripes, slanted
  for (const z of [D.z0, D.z1]) for (let x = D.x0, k = 0; x < D.x1 - 0.1; x += 2.4, k++) RCS.face(K, [[x, 0.37, z + 0.9], [Math.min(D.x1, x + 2.4), 0.37, z + 0.9], [Math.min(D.x1, x + 2.4) - 0.6, 0.37, z - 0.9], [x - 0.6, 0.37, z - 0.9]].map(p => [Math.max(D.x0, p[0]), p[1], p[2]]), [0, 1, 0], k % 2 ? C.black : C.yellow, 0);
  for (const x of [D.x0, D.x1]) top(x - 0.9, D.z0, x + 0.9, D.z1, C.yellow, 0.37);
  // tie-down rings (D rings on plates at the corners) and two yellow straps lying along the deck's side
  for (const x of [D.x0 + 3, D.x1 - 3]) for (const z of [D.z0 + 3, D.z1 - 3]) { top(x - 1.4, z - 1.4, x + 1.4, z + 1.4, [90, 92, 96], 0.4); RCS.lathe(K, [x, 0.9, z], [1, 0, 0], [[0.9, -0.2], [1.2, -0.2], [1.2, 0.2], [0.9, 0.2]], 10, [200, 200, 196], 0); }
  for (const x of [D.x0 + 2.4, D.x1 - 2.4]) { top(x - 0.8, -20, x + 0.8, 18, [236, 186, 20], 0.42); K.box(x - 1.0, 0.3, -2, x + 1.0, 1.4, 2, [60, 60, 64]); RCS.lathe(K, [x, 0.9, 0], [1, 0, 0], [[0, -1.2], [0.6, -1.2], [0.6, 1.2], [0, 1.2]], 8, [210, 40, 30], 0); }
  // the cooling fan: a big drum fan on a wheeled stand, aimed at the car's nose
  const fc = [52, 10.6, -58], fr = 7.2;
  RCS.lathe(K, fc, [0, 0, 1], [[fr, -2.4], [fr, 2.4], [fr - 0.5, 2.4], [fr - 0.5, -2.4], [fr, -2.4]], 24, [40, 42, 46], 0);
  for (const dz of [-2.2, 2.2]) {
    for (const rr of [2.2, 4.4, 6.6]) RCS.lathe(K, [fc[0], fc[1], fc[2] + dz], [0, 0, 1], [[rr - 0.12, 0], [rr + 0.12, 0], [rr + 0.12, 0.2], [rr - 0.12, 0.2]], 20, [170, 172, 176], 0);
    for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; RCS.bar(K, [fc[0] + Math.cos(a) * 1.2, fc[1] + Math.sin(a) * 1.2, fc[2] + dz], [fc[0] + Math.cos(a) * fr, fc[1] + Math.sin(a) * fr, fc[2] + dz], 0.1, 0.1, [170, 172, 176], 0, [0, 0, 1]); }
  }
  RCS.lathe(K, [fc[0], fc[1], fc[2] - 3.8], [0, 0, 1], [[0, 0], [2.4, 0], [2.4, 3.2], [1.2, 3.8], [0, 3.8]], 14, [50, 52, 56], 0);
  for (let k = 0; k < 5; k++) {
    const a = k / 5 * TAU, b = a + 0.9, h = [fc[0], fc[1], fc[2]];
    RCS.face2(K, [[h[0] + Math.cos(a) * 1.2, h[1] + Math.sin(a) * 1.2, h[2] - 0.6], [h[0] + Math.cos(a) * 6.4, h[1] + Math.sin(a) * 6.4, h[2] - 0.2], [h[0] + Math.cos(b) * 6.4, h[1] + Math.sin(b) * 6.4, h[2] + 0.6], [h[0] + Math.cos(b - 0.3) * 1.2, h[1] + Math.sin(b - 0.3) * 1.2, h[2] + 0.4]], [0, 0, 1], [70, 72, 76], 0);
  }
  RCS.lathe(K, fc, [0, 0, 1], [[0, -1.0], [1.3, -0.8], [1.3, 0.8], [0, 1.0]], 10, [230, 120, 20], 0);
  for (const sx of [-1, 1]) { RCS.bar(K, [fc[0] + sx * (fr + 0.9), 1.6, fc[2]], [fc[0] + sx * (fr + 0.9), fc[1], fc[2]], 0.6, 0.6, [40, 40, 44], 0); RCS.lathe(K, [fc[0] + sx * (fr + 0.4), fc[1], fc[2]], [sx, 0, 0], [[0, 0], [1.0, 0], [1.0, 1.0], [0, 1.2]], 10, C.black, 0); }
  K.box(fc[0] - fr - 1.6, 0.9, fc[2] - 3, fc[0] + fr + 1.6, 2.0, fc[2] + 3, [40, 40, 44]);
  for (const sx of [-1, 1]) RCS.lathe(K, [fc[0] + sx * (fr + 1), 0.9, fc[2] - 3.4], [1, 0, 0], [[0, -0.5], [0.9, -0.5], [0.9, 0.5], [0, 0.5]], 10, C.tyre, 0);
  RCS.tube(K, [fc[0] - 3, fc[1] + fr, fc[2] - 1], [fc[0] + 3, fc[1] + fr, fc[2] - 1], 0.35, 0.35, [40, 40, 44], 6);
  RCS.tube(K, [fc[0] + fr + 0.6, 4, fc[2] + 2], [fc[0] + fr + 6, 0.5, fc[2] + 8], 0.3, 0.3, C.black, 5, 0, true);
  // the operator's console: a cart with a monitor (a power graph on it), keyboard, PC and weather station
  const cx = 70, cz = -60;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) RCS.tube(K, [cx + sx * 3.4, 0.9, cz + sz * 2.8], [cx + sx * 3.4, 12.6, cz + sz * 2.8], 0.3, 0.3, [40, 40, 44], 6);
  for (const yy of [1.4, 7.4, 12.6]) K.box(cx - 3.8, yy - 0.4, cz - 3.2, cx + 3.8, yy, cz + 3.2, [52, 54, 58]);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) RCS.lathe(K, [cx + sx * 3.4, 0.5, cz + sz * 2.8], [1, 0, 0], [[0, -0.3], [0.5, -0.3], [0.5, 0.3], [0, 0.3]], 8, C.black, 0);
  K.box(cx - 4.2, 13.6, cz - 0.8, cx + 4.2, 19.2, cz - 0.2, [20, 20, 22]); K.box(cx - 0.6, 12.6, cz - 1, cx + 0.6, 13.8, cz, [30, 30, 32]);
  RCS.face(K, [[cx - 3.8, 14.0, cz - 0.15], [cx + 3.8, 14.0, cz - 0.15], [cx + 3.8, 18.8, cz - 0.15], [cx - 3.8, 18.8, cz - 0.15]], [0, 0, 1], [14, 22, 40], 16);
  const graph = (f, col) => { let last = null; for (let k = 0; k <= 16; k++) { const t = k / 16, p = [cx - 3.4 + t * 6.8, 14.4 + f(t) * 3.8, cz - 0.1]; if (last) RCS.face(K, [[last[0], last[1] - 0.09, last[2]], [p[0], p[1] - 0.09, p[2]], [p[0], p[1] + 0.09, p[2]], [last[0], last[1] + 0.09, last[2]]], [0, 0, 1], col, 16); last = p; } };
  graph(t => Math.min(1, 0.15 + 1.6 * t - 0.75 * t * t), [255, 140, 30]); graph(t => 0.25 + 0.9 * t * (1.1 - t) * 1.9 - 0.1 * t, [60, 200, 255]);
  for (let k = 1; k < 4; k++) RCS.face(K, [[cx - 3.6, 14.2 + k, cz - 0.12], [cx + 3.6, 14.2 + k, cz - 0.12], [cx + 3.6, 14.25 + k, cz - 0.12], [cx - 3.6, 14.25 + k, cz - 0.12]], [0, 0, 1], [40, 60, 90], 16);
  K.box(cx - 3, 12.6, cz + 0.6, cx + 3, 12.9, cz + 2.6, [30, 30, 32]);
  K.box(cx - 3.2, 1.4, cz - 2.6, cx - 0.6, 7.0, cz + 2.6, [30, 30, 32]); RCS.face(K, [[cx - 3.0, 5.6, cz + 2.65], [cx - 0.8, 5.6, cz + 2.65], [cx - 0.8, 5.9, cz + 2.65], [cx - 3.0, 5.9, cz + 2.65]], [0, 0, 1], [60, 160, 255], 16);
  K.box(cx + 0.6, 7.4, cz - 1.6, cx + 3.2, 10.2, cz + 1.6, [220, 220, 216]);
  // the exhaust extraction: a hose reel up under the roof, its hose looping down and back to a duct to the wall
  const rc = [56, 49, -36];
  RCS.lathe(K, rc, [1, 0, 0], [[0, -3.2], [3.6, -3.2], [3.6, -2.8], [2.0, -2.8], [2.0, 2.8], [3.6, 2.8], [3.6, 3.2], [0, 3.2]], 16, [230, 120, 20], 0);
  for (let k = 0; k < 6; k++) RCS.lathe(K, [rc[0] - 2.4 + k * 0.95, rc[1], rc[2]], [1, 0, 0], [[2.7, -0.45], [2.7, 0.45]], 14, [30, 30, 32], 0);
  for (const sx of [-1, 1]) RCS.bar(K, [rc[0] + sx * 3.4, rc[1], rc[2]], [rc[0] + sx * 3.4, RCS.cy(rc[2]) - 2.6, rc[2]], 0.3, 0.6, [40, 40, 44], 0);
  let hp = [rc[0], rc[1] - 2.7, rc[2]]; for (let k = 1; k <= 8; k++) { const t = k / 8, p = [rc[0] + Math.sin(t * Math.PI) * 4, rc[1] - 2.7 - Math.sin(t * Math.PI) * 5, rc[2] - t * 10]; RCS.tube(K, hp, p, 1.0, 1.0, [30, 30, 32], 8, 0, true); hp = p; }
  RCS.tube(K, hp, [72, 46, -66], 1.2, 1.2, [150, 152, 150], 10, 0, true); RCS.tube(K, [72, 46, -66], [72, 30, -68.4], 1.6, 1.6, [150, 152, 150], 10, 0, true);
};
// the four-post lift in bay A (red, its runways up at 22 with a blue coupe on them), a jack bridge and drip trays,
// the power unit and its hose; under it a creeper, a drain pan and a droplight
RCS.fourPost = K => {
  const { C } = RCS, red = [178, 30, 28], dark = [40, 40, 44], RUN = 22, x0 = -62, x1 = -28, z0 = -12, z1 = 48;
  for (const x of [x0, x1]) for (const z of [z0, z1]) {
    K.box(x - 2, 0, z - 2, x + 2, 29, z + 2, red); K.box(x - 3, 0, z - 3, x + 3, 0.6, z + 3, dark); K.box(x - 2.4, 29, z - 2.4, x + 2.4, 30, z + 2.4, dark);
    for (let y = 3; y < 28; y += 1.6) K.box(x - 0.8, y, z + (z === z0 ? 2.0 : -2.05), x + 0.8, y + 0.8, z + (z === z0 ? 2.05 : -2.0), [20, 20, 22]);
    RCS.lathe(K, [x, 28, z], [1, 0, 0], [[0, -0.5], [1.2, -0.5], [1.2, 0.5], [0, 0.5]], 10, dark, 0);
  }
  // the cross beams riding up the posts, the runways with their side lips, wheel stops and ramps tipped up
  for (const z of [z0, z1]) { K.box(x0 - 3, RUN - 4.5, z - 2.8, x1 + 3, RUN - 0.4, z + 2.8, red); K.box(x0 - 3.2, RUN - 4.6, z - 3.0, x0 + 3.2, RUN + 0.2, z + 3.0, red); K.box(x1 - 3.2, RUN - 4.6, z - 3.0, x1 + 3.2, RUN + 0.2, z + 3.0, red); }
  for (const [a, b] of [[-56, -49.6], [-40.4, -34]]) {
    K.box(a, RUN - 1.4, z0 + 2, b, RUN, z1 - 2, [60, 62, 66]);
    for (const x of [a, b]) K.box(x - 0.2, RUN - 1.4, z0 + 2, x + 0.2, RUN + 1.0, z1 - 2, red);
    for (let z = z0 + 4; z < z1 - 3; z += 3) K.box(a + 0.4, RUN, z - 0.2, b - 0.4, RUN + 0.06, z + 0.2, [90, 92, 96]);
    K.box(a, RUN, z0 + 2, b, RUN + 2.4, z0 + 2.8, red);
    RCS.obox(K, [(a + b) / 2, RUN + 2.6, z1 - 0.6], [1, 0, 0], RCS.norm([0, 0.8, 0.6]), RCS.norm([0, -0.6, 0.8]), (b - a) / 2, 0.3, 3.4, [140, 142, 146], 0);
  }
  // the jack bridge (a sliding jack between the runways), two drip trays on rails
  for (const x of [-49.6, -40.4]) K.box(x - 0.2, RUN - 2.6, z0 + 2, x + 0.2, RUN - 2.2, z1 - 2, dark);
  K.box(-49.4, RUN - 2.6, 6, -40.6, RUN - 0.8, 10, red); RCS.lathe(K, [-45, RUN - 0.8, 8], [0, 1, 0], [[0, 0], [1.0, 0], [1.0, 0.6], [0, 0.6]], 8, C.black, 0);
  for (const z of [-2, 24]) K.box(-49.2, RUN - 2.2, z - 7, -40.8, RUN - 1.6, z + 7, [26, 26, 28]);
  // the power unit on the front right post, its hose up to the cylinder under a runway
  K.box(x1 + 2, 8, z1 - 3, x1 + 5, 14, z1 + 1, [30, 30, 34]); RCS.lathe(K, [x1 + 3.5, 14, z1 - 1], [0, 1, 0], [[0, 0], [1.6, 0], [1.6, 4.2], [0, 4.4]], 10, [200, 200, 196], 0);
  RCS.tube(K, [x1 + 3, 10, z1], [x1, RUN - 3, z1 - 3], 0.25, 0.25, C.black, 4, 0, true);
  RCS.lathe(K, [-37.2, RUN - 2.6, 18], [0, 0, 1], [[0, -20], [1.3, -20], [1.3, 20], [0, 20]], 10, [190, 192, 196], 0);
  // the coupe up on it, nose into the shop
  RCS.car(K, { x: -45, y: RUN, z: 18, a: -Math.PI / 2, kind: 'coupe', col: [36, 86, 196], glass: 3 });
  // under it: a creeper, a drain pan, a droplight on its cord
  K.box(-52, 1.4, 26, -44, 2.0, 40, [200, 40, 30]); for (const [x, z] of [[-51, 27], [-45, 27], [-51, 39], [-45, 39]]) RCS.lathe(K, [x, 0.7, z], [1, 0, 0], [[0, -0.3], [0.7, -0.3], [0.7, 0.3], [0, 0.3]], 8, C.black, 0);
  RCS.lathe(K, [-38, 0.3, 4], [0, 1, 0], [[0, 0], [3.6, 0], [4.2, 1.6], [3.8, 1.6], [3.2, 0.4], [0, 0.4]], 14, [36, 36, 40], 0);
  RCS.lathe(K, [-44, 15, 14], [0, -1, 0], [[0, -1.6], [0.6, -1.6], [1.2, 0], [1.2, 0.4], [0, 0.4]], 10, [255, 236, 180], 16);
  RCS.tube(K, [-44, 16.6, 14], [-49.6, RUN - 1.4, 12], 0.12, 0.12, [240, 120, 20], 4, 0, true);
};
// the two-post lift in bay B: two columns with their carriages and swing arms (telescoping, pads under the sills),
// the overhead beam with the shut-off bar, cables and the hydraulic line, the power unit; a white hatch up on it
// with its wheels hanging; under it the oil drain and a floor jack
RCS.twoPost = K => {
  const { C } = RCS, red = [178, 30, 28], dark = [40, 40, 44], zc = 14, carY = 14, padY = carY + 1.8;
  for (const [x, sx] of [[-20, 1], [12, -1]]) {
    // the column: an open-backed box section on a base plate, the carriage sliding up it
    K.box(x - 2.3, 0, zc - 2.0, x + 2.3, 38, zc - 1.4, red); K.box(x - 2.3, 0, zc + 1.4, x + 2.3, 38, zc + 2.0, red); K.box(x - sx * 2.3, 0, zc - 2.0, x - sx * 1.7, 38, zc + 2.0, red);
    K.box(x - 3.2, 0, zc - 3.4, x + 3.2, 0.7, zc + 3.4, dark);
    K.box(x - 1.6, padY - 5, zc - 1.5, x + 2.3 * sx + sx * 0.8, padY - 0.6, zc + 1.5, [60, 60, 64]);
    for (let y = 2; y < 36; y += 2.2) K.box(x + sx * 2.3, y, zc - 0.8, x + sx * 2.34, y + 1.0, zc + 0.8, [20, 20, 22]);
    // the two arms from the carriage to pads under the car's sills, front and back
    for (const dz of [-9.4, 9.4]) {
      const piv = [x + sx * 2.6, padY - 1.8, zc + Math.sign(dz) * 1.4], pad = [-4 - sx * 6.6, padY - 1.2, zc + dz];
      const mid = [piv[0] + (pad[0] - piv[0]) * 0.55, piv[1], piv[2] + (pad[2] - piv[2]) * 0.55];
      RCS.bar(K, piv, mid, 0.9, 0.7, red, 0); RCS.bar(K, mid, [pad[0], piv[1], pad[2]], 0.7, 0.55, [200, 200, 196], 0);
      RCS.lathe(K, [pad[0], piv[1] + 0.5, pad[2]], [0, 1, 0], [[0, 0], [1.0, 0], [1.0, 0.9], [1.3, 0.9], [1.3, 1.5], [0, 1.5]], 10, [30, 30, 32], 0);
      RCS.lathe(K, piv, [0, 1, 0], [[0, -0.8], [0.9, -0.8], [0.9, 0.9], [0, 0.9]], 8, dark, 0);
    }
  }
  // the overhead beam and its shut-off bar, the cables along it, the power unit on the left column
  K.box(-22.3, 38, zc - 2.4, 14.3, 41, zc + 2.4, red); RCS.tube(K, [-17, 36.4, zc], [9, 36.4, zc], 0.4, 0.4, [220, 220, 216], 6);
  for (const x of [-17, 9]) RCS.tube(K, [x, 36.4, zc], [x, 38, zc], 0.2, 0.2, dark, 4, 0, true);
  for (const dz of [-1.0, 1.0]) RCS.tube(K, [-20, 40.2, zc + dz], [12, 40.2, zc + dz], 0.12, 0.12, [160, 160, 160], 4, 0, true);
  K.box(-25.6, 6, zc - 2, -22.3, 13, zc + 2.4, [30, 30, 34]); RCS.lathe(K, [-24, 13, zc], [0, 1, 0], [[0, 0], [1.6, 0], [1.6, 4.6], [0, 4.8]], 10, [200, 200, 196], 0);
  K.box(-25.8, 9, zc + 2.4, -25.2, 11.6, zc + 3.0, [200, 30, 30]);
  RCS.car(K, { x: -4, y: carY, z: zc, a: -Math.PI / 2, kind: 'hatch', col: [234, 234, 228], hang: 1.2, glass: 3 });
  // an oil drain on its stand (a big funnel over a tank on wheels) and a low racing floor jack
  RCS.lathe(K, [-4, 0, 22], [0, 1, 0], [[0, 0], [3.6, 0], [3.8, 0.6], [3.8, 6], [3.4, 6.4], [0.6, 6.4], [0.6, 9], [4.4, 11.6], [4.6, 12.0], [4.3, 12.0], [0.4, 9.4], [0, 9.4]], 16, [210, 190, 30], 0);
  for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + 0.4; RCS.lathe(K, [-4 + Math.cos(a) * 3.2, 0.7, 22 + Math.sin(a) * 3.2], [1, 0, 0], [[0, -0.3], [0.7, -0.3], [0.7, 0.3], [0, 0.3]], 8, C.black, 0); }
  RCS.obox(K, [8, 1.6, 40], [1, 0, 0], [0, 1, 0], [0, 0, 1], 2.8, 1.2, 7, [200, 30, 30], 0);
  RCS.bar(K, [8, 2, 46], [8, 10, 58], 0.4, 0.4, [200, 200, 196], 0);
  RCS.lathe(K, [8, 3.2, 33.6], [0, 1, 0], [[0, 0], [1.6, 0], [1.6, 0.6], [0, 0.6]], 10, C.black, 0);
  for (const [dx, dz] of [[-2.4, 34.4], [2.4, 34.4], [-2.4, 45], [2.4, 45]]) RCS.lathe(K, [8 + dx, 0.8, dz], [1, 0, 0], [[0, -0.5], [0.8, -0.5], [0.8, 0.5], [0, 0.5]], 8, [60, 60, 60], 0);
};
// the race car up on jack stands behind the lifts, its wheels off: two slicks stacked on the floor, two leaning on it
RCS.raceCar = K => {
  const { C } = RCS, x = -34, z = -41, y = 7.2;
  RCS.car(K, { x, y, z, a: Math.PI, kind: 'race', col: [255, 122, 22], col2: [22, 22, 24], wheels: false, hang: 1.0, glass: 20 });
  for (const u of [10, -10]) for (const w of [-6.6, 6.6]) {
    const p = [x - u, 0.3, z - w];
    RCS.lathe(K, p, [0, 1, 0], [[0, 0], [3.0, 0], [1.0, 5.2], [0.6, 5.2], [0.6, 0], [0, 0]], 3, [200, 34, 30], 0);
    RCS.lathe(K, [p[0], 4.6, p[2]], [0, 1, 0], [[0, 0], [0.45, 0], [0.45, y + 1.6 - 4.6], [0, y + 1.6 - 4.6]], 6, [190, 190, 186], 0);
    K.box(p[0] - 1.2, y + 1.1, p[2] - 0.7, p[0] + 1.2, y + 1.7, p[2] + 0.7, [200, 34, 30]);
    K.box(p[0] + 0.4, 3.6, p[2] - 0.2, p[0] + 2.4, 4.0, p[2] + 0.2, [190, 190, 186]);
  }
  for (let k = 0; k < 2; k++) RCS.wheel(K, [-8, 1.75 + k * 3.0, -26 + k * 0.4], [0, 1, 0], 3.6, [26, 26, 28]);
  for (const [wx, lean] of [[-46, 1], [-26, -1]]) RCS.wheel(K, [wx, 3.75, -28.4], RCS.norm([lean * 0.12, 0.28, 1]), 3.6, [26, 26, 28]);
  // its bodywork's bits on the floor: the bonnet propped against the wall, a box of tools
  RCS.obox(K, [-62.4, 7.2, -27], RCS.norm([0.25, 1, 0]), RCS.norm([-1, 0.25, 0]), [0, 0, 1], 7.0, 0.25, 7.2, [255, 122, 22], 0);
  K.box(-18, 0.3, -29, -11, 3.6, -25, [200, 34, 30]); K.box(-17.4, 3.6, -28.6, -11.6, 4.0, -25.4, [30, 30, 32]);
};
// the back wall's workbench: a butcher-block top on steel drawer cabinets, a vise and a bench grinder, a strip light
// under a black pegboard with its tools hung on painted outlines (a few gone, only their outlines left), a
// checkered flag over it all; the roll cabinets by the partition, a tool cart, the welder on its cart
RCS.bench = K => {
  const { C } = RCS, zb = RCS.IN.zb, x0 = -58, x1 = -8, zf = zb + 7.4, steel = [70, 72, 78];
  K.box(x0, 0.3, zb + 0.4, x1, 12, zf - 0.4, steel);
  K.box(x0 - 0.6, 12, zb + 0.2, x1 + 0.6, 13.2, zf, [168, 126, 80]);
  for (let x = x0; x < x1 - 0.1; x += 10) {
    K.box(x + 0.1, 0.3, zf - 0.42, x + 0.4, 12, zf - 0.38, [40, 40, 44]);
    for (let y = 2; y < 11.6; y += 2.4) { K.box(x + 0.5, y, zf - 0.44, x + 9.5, y + 0.12, zf - 0.38, [40, 40, 44]); K.box(x + 3.5, y + 1.0, zf - 0.4, x + 6.5, y + 1.4, zf + 0.1, [200, 202, 206]); }
  }
  // the vise and the grinder
  K.box(x0 + 2, 13.2, zf - 2.6, x0 + 6, 15.6, zf + 0.6, [44, 80, 140]); K.box(x0 + 2.4, 15.6, zf - 0.6, x0 + 5.6, 17.2, zf + 0.4, [44, 80, 140]);
  K.box(x0 + 2.4, 15.6, zf - 2.6, x0 + 5.6, 17.2, zf - 1.6, [44, 80, 140]); RCS.tube(K, [x0 + 4, 14.6, zf + 0.6], [x0 + 4, 14.6, zf + 3.4], 0.3, 0.3, [200, 202, 206], 6);
  RCS.tube(K, [x0 + 2.4, 14.6, zf + 3.4], [x0 + 5.6, 14.6, zf + 3.4], 0.25, 0.25, [200, 202, 206], 6);
  RCS.lathe(K, [x1 - 6, 15.8, zf - 3.2], [1, 0, 0], [[0, -2], [1.6, -2], [1.6, 2], [0, 2]], 12, [60, 110, 70], 0);
  for (const sx of [-1, 1]) { RCS.lathe(K, [x1 - 6 + sx * 3.2, 15.8, zf - 3.2], [1, 0, 0], [[0, -0.6], [2.0, -0.6], [2.0, 0.6], [0, 0.6]], 14, [150, 150, 146], 0); RCS.lathe(K, [x1 - 6 + sx * 3.3, 15.8, zf - 3.2], [sx, 0, 0], [[2.4, -0.9], [2.4, 0.8], [0, 0.8]], 12, [60, 110, 70], 0); }
  K.box(x1 - 8.4, 13.2, zf - 4.4, x1 - 3.6, 13.8, zf - 2.0, [60, 110, 70]);
  // odds and ends on the bench: a coffee can of bolts, a radio, a bottle of brake cleaner, a mug
  RCS.lathe(K, [x0 + 12, 13.2, zf - 3], [0, 1, 0], [[0, 0], [1.2, 0], [1.2, 2.2], [0, 2.2]], 10, [200, 40, 30], 0);
  K.box(x0 + 20, 13.2, zb + 1.2, x0 + 26, 16.4, zb + 3.6, [40, 40, 44]); RCS.lathe(K, [x0 + 21.6, 14.8, zb + 3.6], [0, 0, 1], [[0, 0], [1.1, 0], [1.1, 0.1], [0, 0.1]], 10, [120, 120, 120], 0);
  RCS.lathe(K, [x0 + 30, 13.2, zf - 2.4], [0, 1, 0], [[0, 0], [0.8, 0], [0.8, 3.4], [0.4, 4.2], [0, 4.4]], 8, [30, 90, 200], 0);
  RCS.lathe(K, [x0 + 34, 13.2, zf - 1.8], [0, 1, 0], [[0, 0], [0.7, 0], [0.7, 1.6], [0, 1.6]], 8, C.white, 0);
  // the pegboard: black, its holes in rows, outlines painted orange behind each tool
  const py0 = 15, py1 = 37, pz = zb + 0.5;
  RCS.face(K, [[x0, py0, pz], [x1, py0, pz], [x1, py1, pz], [x0, py1, pz]], [0, 0, 1], [30, 30, 32], 0);
  for (const [a, b, c, d] of [[x0 - 0.5, py0 - 0.5, x1 + 0.5, py0], [x0 - 0.5, py1, x1 + 0.5, py1 + 0.5], [x0 - 0.5, py0, x0, py1], [x1, py0, x1 + 0.5, py1]]) K.box(a, b, pz - 0.2, c, d, pz + 0.4, [200, 202, 206]);
  for (let y = py0 + 0.8; y < py1 - 0.5; y += 1.25) for (let x = x0 + 0.8; x < x1 - 0.5; x += 1.25) RCS.face(K, [[x - 0.16, y - 0.16, pz + 0.04], [x + 0.16, y - 0.16, pz + 0.04], [x + 0.16, y + 0.16, pz + 0.04], [x - 0.16, y + 0.16, pz + 0.04]], [0, 0, 1], [10, 10, 10], 0);
  const out = (x, y, w, h, a) => { const ca = Math.cos(a || 0), sa = Math.sin(a || 0), P = (u, v) => [x + u * ca - v * sa, y + u * sa + v * ca, pz + 0.08]; RCS.face(K, [P(-w / 2 - 0.35, -h / 2 - 0.35), P(w / 2 + 0.35, -h / 2 - 0.35), P(w / 2 + 0.35, h / 2 + 0.35), P(-w / 2 - 0.35, h / 2 + 0.35)], [0, 0, 1], C.orange, 0); RCS.face(K, [P(-w / 2, -h / 2), P(w / 2, -h / 2), P(w / 2, h / 2), P(-w / 2, h / 2)].map(p => [p[0], p[1], p[2] + 0.02]), [0, 0, 1], [30, 30, 32], 0); };
  const chrome = [196, 198, 204];
  // combination wrenches, small to large
  for (let k = 0; k < 10; k++) {
    const x = x0 + 2.5 + k * 1.4, L = 3.4 + k * 0.42, y = py1 - 1.5 - L / 2, gone = k === 6;
    out(x, y, 0.5, L);
    if (gone) continue;
    K.box(x - 0.22, y - L / 2 + 0.6, pz + 0.12, x + 0.22, y + L / 2 - 0.6, pz + 0.4, chrome);
    RCS.lathe(K, [x, y + L / 2 - 0.4, pz + 0.26], [0, 0, 1], [[0, -0.14], [0.5 + k * 0.03, -0.14], [0.5 + k * 0.03, 0.14], [0, 0.14]], 8, chrome, 0);
    K.box(x - 0.45 - k * 0.03, y - L / 2, pz + 0.12, x + 0.45 + k * 0.03, y - L / 2 + 0.7, pz + 0.4, chrome);
  }
  // screwdrivers: coloured handles, steel shafts
  for (let k = 0; k < 7; k++) {
    const x = x0 + 18 + k * 1.5, y = py1 - 5.5; out(x, y, 0.8, 7);
    if (k === 3) continue;
    RCS.lathe(K, [x, y + 0.2, pz + 0.6], [0, 1, 0], [[0, 0], [0.38, 0], [0.42, 2.8], [0.3, 3.3], [0, 3.3]], 6, [[200, 30, 30], [240, 190, 20], [30, 90, 200], [200, 30, 30], [20, 20, 20], [240, 120, 20], [30, 140, 60]][k], 0);
    RCS.tube(K, [x, y + 0.2, pz + 0.6], [x, y - 3.3, pz + 0.6], 0.1, 0.06, chrome, 4);
  }
  // hammers, pliers, ratchets and a breaker bar, a torque wrench, a hacksaw, a level, socket rails
  for (let k = 0; k < 3; k++) { const x = x0 + 30 + k * 3.4, y = py1 - 5; out(x, y, 0.7, 7.4); out(x, y + 3.2, 3.0, 1.0); RCS.bar(K, [x, y - 3.6, pz + 0.5], [x, y + 2.8, pz + 0.5], 0.3, 0.3, k === 1 ? [150, 110, 70] : [40, 40, 44], 0); K.box(x - 1.5 + k * 0.1, y + 2.7, pz + 0.2, x + 1.5, y + 3.7, pz + 1.0, k === 2 ? [180, 30, 30] : [120, 122, 126]); }
  for (let k = 0; k < 4; k++) { const x = x0 + 41 + k * 2, y = py1 - 4.6; out(x, y, 1.2, 5.6, 0.12 * (k - 1.5)); if (k === 2) continue; for (const s of [-1, 1]) RCS.bar(K, [x + s * 0.3, y - 2.6, pz + 0.4], [x + s * 0.1, y + 1.0, pz + 0.4], 0.22, 0.15, [200, 30, 30], 0); K.box(x - 0.4, y + 0.8, pz + 0.2, x + 0.4, y + 2.6, pz + 0.55, chrome); }
  for (let k = 0; k < 3; k++) { const y = py0 + 8.5 + k * 2.8, x = x0 + 9, L = 9 + k * 2; out(x, y, L, 0.6); if (k === 1) continue; K.box(x - L / 2 + 1.5, y - 0.22, pz + 0.2, x + L / 2, y + 0.22, pz + 0.5, chrome); RCS.lathe(K, [x - L / 2 + 0.8, y, pz + 0.35], [0, 0, 1], [[0, -0.3], [0.8, -0.3], [0.8, 0.3], [0, 0.3]], 8, chrome, 0); }
  out(x0 + 25, py0 + 4, 16, 0.8); K.box(x0 + 17.5, py0 + 3.7, pz + 0.2, x0 + 32.5, py0 + 4.3, pz + 0.5, [60, 60, 64]); K.box(x0 + 30, py0 + 3.3, pz + 0.2, x0 + 33, py0 + 4.7, pz + 0.7, [40, 40, 44]);
  out(x0 + 25, py0 + 8, 12, 2.8); K.box(x0 + 19.4, py0 + 9.1, pz + 0.2, x0 + 30.6, py0 + 9.4, pz + 0.5, [60, 60, 64]); K.box(x0 + 19.2, py0 + 6.6, pz + 0.2, x0 + 19.6, py0 + 9.4, pz + 0.5, [60, 60, 64]); K.box(x0 + 30.4, py0 + 6.6, pz + 0.2, x0 + 30.8, py0 + 9.4, pz + 0.5, [60, 60, 64]); K.box(x0 + 19.6, py0 + 6.6, pz + 0.2, x0 + 30.4, py0 + 7.0, pz + 0.3, chrome);
  out(x0 + 42, py0 + 4.6, 12, 1.4); K.box(x0 + 36.2, py0 + 4.0, pz + 0.2, x0 + 47.8, py0 + 5.2, pz + 0.8, [230, 190, 30]); RCS.face(K, [[x0 + 41.4, py0 + 4.2, pz + 0.85], [x0 + 42.6, py0 + 4.2, pz + 0.85], [x0 + 42.6, py0 + 5.0, pz + 0.85], [x0 + 41.4, py0 + 5.0, pz + 0.85]], [0, 0, 1], [120, 220, 120], 0);
  for (let r = 0; r < 2; r++) { const y = py0 + 9 + r * 3.4; K.box(x0 + 37, y - 0.3, pz + 0.2, x0 + 49, y + 0.3, pz + 0.6, [200, 30, 30]); for (let k = 0; k < 9; k++) RCS.lathe(K, [x0 + 37.8 + k * 1.3, y + 0.4, pz + 0.9], [0, 1, 0], [[0, 0], [0.35 + k * 0.03 + r * 0.1, 0], [0.35 + k * 0.03 + r * 0.1, 1.2 + r * 0.6], [0, 1.2 + r * 0.6]], 6, chrome, 0); }
  // a strip light under the shelf of the pegboard, a checkered flag hung above it
  K.box(x0, py1 + 0.5, zb + 0.4, x1, py1 + 1.4, zb + 2.4, [200, 202, 206]); RCS.face(K, [[x0 + 1, py1 + 0.48, zb + 0.6], [x1 - 1, py1 + 0.48, zb + 0.6], [x1 - 1, py1 + 0.48, zb + 2.2], [x0 + 1, py1 + 0.48, zb + 2.2]], [0, -1, 0], [255, 250, 236], 16);
  RCS.grid(K, (s, t) => [x0 + 8 + s * 34, 40 + t * 14 + Math.sin(s * 6) * 0.6, zb + 2.8 + Math.sin(s * 9 + t * 2) * 0.5], () => [0, 0, 1], 12, 5, RCS.checks(C.black, C.white), 0);
  for (const x of [x0 + 8, x0 + 42]) RCS.tube(K, [x, 54.2, zb + 2.8], [x, 54.2, zb + 0.2], 0.25, 0.25, [120, 120, 120], 4);
  // the roll cabinets: a big red one by the partition door, a black and orange one out by the lifts
  RCS.toolChest(K, -61.8, -43, 0, [190, 26, 28], 12, 1);
  RCS.toolChest(K, 6, -21, Math.PI / 2, [26, 26, 28], 11, 0, C.orange);
  // a rolling tool cart by the two-post lift: three trays on casters, a few tools in the top tray
  const tx = 16.4, tz = -6;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { RCS.tube(K, [tx + sx * 1.6, 1.0, tz + sz * 2.6], [tx + sx * 1.6, 11, tz + sz * 2.6], 0.22, 0.22, [230, 120, 20], 4); RCS.lathe(K, [tx + sx * 1.6, 0.6, tz + sz * 2.6], [1, 0, 0], [[0, -0.3], [0.6, -0.3], [0.6, 0.3], [0, 0.3]], 6, C.black, 0); }
  for (const y of [2, 6.4, 10.8]) { K.box(tx - 1.9, y - 0.3, tz - 2.9, tx + 1.9, y, tz + 2.9, [230, 120, 20]); K.box(tx - 1.9, y, tz - 2.9, tx + 1.9, y + 0.8, tz - 2.6, [230, 120, 20]); K.box(tx - 1.9, y, tz + 2.6, tx + 1.9, y + 0.8, tz + 2.9, [230, 120, 20]); }
  K.box(tx - 0.8, 10.8, tz - 2, tx + 0.6, 11.4, tz + 1.4, chrome); RCS.lathe(K, [tx + 1, 10.8, tz], [0, 1, 0], [[0, 0], [0.7, 0], [0.7, 1.6], [0, 1.6]], 6, [240, 190, 20], 0);
  // the MIG welder on its cart, its gas cylinder chained on behind, the torch on a hook, a helmet on top
  const wx = 14, wz = -61;
  K.box(wx - 3.2, 1.2, wz - 3, wx + 3.2, 1.6, wz + 3, [40, 40, 44]); for (const sx of [-1, 1]) RCS.lathe(K, [wx + sx * 3.2, 1.6, wz + 2.6], [1, 0, 0], [[0, -0.4], [1.6, -0.4], [1.6, 0.4], [0, 0.4]], 10, C.black, 0);
  K.box(wx - 2.8, 1.6, wz - 2.4, wx + 2.8, 10.2, wz + 2.6, [30, 80, 170]); K.box(wx - 2.4, 3, wz + 2.6, wx + 2.4, 9.4, wz + 2.7, [24, 24, 26]);
  for (const kx of [-1.2, 0.8]) RCS.lathe(K, [wx + kx, 7.4, wz + 2.7], [0, 0, 1], [[0, 0], [0.5, 0], [0.5, 0.5], [0, 0.6]], 8, [30, 30, 30], 0);
  RCS.face(K, [[wx - 2, 4.2, wz + 2.75], [wx + 0.4, 4.2, wz + 2.75], [wx + 0.4, 5.8, wz + 2.75], [wx - 2, 5.8, wz + 2.75]], [0, 0, 1], [80, 255, 120], 16);
  RCS.lathe(K, [wx, 1.6, wz - 4.4], [0, 1, 0], [[0, 0], [1.6, 0], [1.6, 13], [1.2, 14.4], [0.5, 15], [0.5, 16], [0, 16]], 12, [60, 110, 60], 0);
  K.box(wx - 0.5, 16, wz - 4.6, wx + 0.5, 17, wz - 3.4, [200, 180, 40]); RCS.lathe(K, [wx + 0.9, 16.5, wz - 4.4], [1, 0, 0], [[0, 0], [0.6, 0], [0.6, 0.3], [0, 0.3]], 8, [220, 220, 220], 0);
  RCS.tube(K, [wx - 1.8, 9, wz - 3.2], [wx + 1.8, 9, wz - 3.2], 0.12, 0.12, [150, 150, 150], 4, 0, true);
  let tp = [wx + 2.8, 6, wz + 1]; for (let k = 1; k <= 10; k++) { const a = k / 10 * TAU, p = [wx + 3.6 + Math.cos(a) * 0.4, 6 - Math.sin(a) * 2.4, wz + Math.cos(a) * 2.4]; RCS.tube(K, tp, p, 0.25, 0.25, [24, 24, 26], 5, 0, true); tp = p; }
  RCS.ball(K, [wx - 0.6, 11.6, wz], 1.6, [30, 30, 32], 0, 1.4); RCS.face(K, [[wx - 1.4, 11.2, wz + 1.55], [wx + 0.2, 11.2, wz + 1.55], [wx + 0.2, 12.2, wz + 1.55], [wx - 1.4, 12.2, wz + 1.55]], [0, 0, 1], [40, 80, 60], 0);
};
// a roll cabinet: a tall drawer cabinet on casters with a top chest on it, its drawers with their pulls, side
// handles; at x, z facing a (the way its drawers face), its colour and a stripe colour
RCS.toolChest = (K, x, z, a, col, wd, tall, stripe) => {
  const ca = Math.cos(a), sa = Math.sin(a), P = (u, v, w) => [x + ca * w - sa * u, v, z + sa * w + ca * u], Dn = (u, v, w) => [ca * w - sa * u, v, sa * w + ca * u];
  const box = (w0, v0, u0, w1, v1, u1, c) => RCS.obox(K, P((u0 + u1) / 2, (v0 + v1) / 2, (w0 + w1) / 2), Dn(0, 0, 1), [0, 1, 0], Dn(1, 0, 0), Math.abs(w1 - w0) / 2, Math.abs(v1 - v0) / 2, Math.abs(u1 - u0) / 2, c, 0);
  const hw = wd / 2, d = 3.6, h0 = 11 + (tall || 0) * 1.5, h1 = h0 + 6.4, chrome = [200, 202, 206];
  box(-d, 1.4, -hw, d, h0, hw, col);
  box(-d + 0.3, h0, -hw + 0.3, d - 0.3, h0 + 0.5, hw - 0.3, [30, 30, 32]);
  box(-d + 0.4, h0 + 0.5, -hw + 0.4, d - 0.4, h1, hw - 0.4, col);
  box(-d + 0.2, h1, -hw + 0.2, d - 0.2, h1 + 0.5, hw - 0.2, RCS.sh(col, 0.85));
  for (const [y0, y1, n] of [[1.8, h0 - 0.4, 6], [h0 + 0.9, h1 - 0.4, 4]]) {
    const step = (y1 - y0) / n;
    for (let k = 0; k < n; k++) { const yy = y0 + k * step; box(d, yy, -hw + 0.6, d + 0.05, yy + 0.1, hw - 0.6, [24, 24, 26]); box(d, yy + step * 0.55, -hw + 1.2, d + 0.45, yy + step * 0.75, hw - 1.2, chrome); }
  }
  if (stripe) box(d, h0 - 1.2, -hw, d + 0.06, h0 - 0.7, hw, stripe);
  for (const s of [-1, 1]) { box(-1.6, h0 - 2.4, s * (hw + 0.1), 1.6, h0 - 2.0, s * (hw + 0.9), chrome); for (const f of [-d + 1, d - 1]) RCS.lathe(K, P(s * (hw - 1), 0.7, f), Dn(0, 0, 1), [[0, -0.4], [0.7, -0.4], [0.7, 0.4], [0, 0.4]], 8, [30, 30, 32], 0); }
};
// the machines along the back: the tyre changer and the wheel balancer, each with a wheel on it; the engine on its
// stand, an inline six with a big turbo
RCS.machines = K => {
  const { C } = RCS, red = [190, 30, 28], dark = [40, 40, 44];
  // the tyre changer: a cabinet with pedals, the clamping table, the column with its swing arm and mount head,
  // the bead breaker's arm at its side, a wheel clamped on it
  const tx = 23, tz = -61;
  K.box(tx - 4, 0.3, tz - 4, tx + 4, 7, tz + 4, red); K.box(tx - 4.2, 7, tz - 4.2, tx + 4.2, 7.4, tz + 4.2, dark);
  for (let k = 0; k < 3; k++) K.box(tx - 2.4 + k * 2, 0.6, tz + 4, tx - 1.2 + k * 2, 1.4, tz + 5.6, dark);
  RCS.lathe(K, [tx, 7.4, tz], [0, 1, 0], [[0, 0], [3.8, 0], [3.8, 0.7], [0, 0.7]], 16, [70, 72, 76], 0);
  for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + 0.3; RCS.obox(K, [tx + Math.cos(a) * 2.6, 8.6, tz + Math.sin(a) * 2.6], [Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)], 0.9, 0.6, 0.5, [200, 202, 206], 0); }
  RCS.wheel(K, [tx, 10.6, tz], [0, 1, 0], 3.7, [180, 182, 186]);
  K.box(tx - 1.4, 7, tz - 5.6, tx + 1.4, 21, tz - 3.8, red); K.box(tx - 1.0, 19.4, tz - 4.6, tx + 1.0, 21, tz + 1.2, red);
  RCS.tube(K, [tx, 19.4, tz - 0.4], [tx, 13.6, tz - 0.4], 0.5, 0.5, [200, 202, 206], 6); K.box(tx - 0.6, 12.4, tz - 0.4, tx + 0.6, 13.6, tz + 1.2, [40, 40, 44]);
  RCS.bar(K, [tx + 4, 4, tz], [tx + 6.4, 9, tz], 0.4, 0.5, red, 0); RCS.bar(K, [tx + 6.4, 9, tz], [tx + 4.6, 5, tz + 1.4], 0.3, 0.3, [200, 202, 206], 0);
  K.box(tx + 4.2, 2.2, tz - 0.8, tx + 6.6, 3.2, tz + 0.8, [70, 72, 76]);
  RCS.lathe(K, [tx + 5, 0.3, tz + 4.5], [0, 1, 0], [[0, 0], [1.4, 0], [1.4, 2.2], [0, 2.2]], 10, [210, 210, 30], 0);
  // the wheel balancer: its cabinet and weights tray, the display, the shaft with a wheel on it, the hood up
  const bx = 35, bz = -61;
  K.box(bx - 3.4, 0.3, bz - 3, bx + 3.4, 9, bz + 3, [44, 46, 52]); K.box(bx - 3.6, 9, bz - 3.2, bx + 3.6, 9.6, bz + 3.2, [30, 30, 32]);
  for (let k = 0; k < 5; k++) K.box(bx - 3 + k * 1.3, 9.6, bz - 2.6, bx - 2.0 + k * 1.3, 9.9, bz + 2.6, [70, 70, 74]);
  RCS.obox(K, [bx, 12.4, bz - 2.4], [1, 0, 0], RCS.norm([0, 1, 0.35]), RCS.norm([0, -0.35, 1]), 3.0, 2.4, 0.4, [30, 30, 32], 0);
  RCS.face(K, [[bx - 2.6, 10.6, bz - 1.76], [bx + 2.6, 10.6, bz - 1.76], [bx + 2.6, 14.2, bz - 3.0], [bx - 2.6, 14.2, bz - 3.0]], RCS.norm([0, 0.35, 1]), [30, 90, 60], 16);
  RCS.tube(K, [bx + 3.4, 6.4, bz], [bx + 8.6, 6.4, bz], 0.5, 0.5, [200, 202, 206], 8);
  RCS.wheel(K, [bx + 6.0, 6.4, bz], [1, 0, 0], 3.6, [40, 40, 44]);
  RCS.lathe(K, [bx + 7.6, 6.4, bz], [1, 0, 0], [[0, 0], [1.2, 0], [0.5, 1.0], [0, 1.0]], 10, [200, 202, 206], 0);
  for (let k = 0; k < 6; k++) { const a = Math.PI * 0.5 + k / 5 * Math.PI * 0.9, b = Math.PI * 0.5 + (k + 1) / 5 * Math.PI * 0.9; if (k >= 5) break; RCS.face2(K, [[bx + 4.2, 6.4 + Math.sin(a) * 5, bz - 0.2 + Math.cos(a) * 5 - 3], [bx + 7.8, 6.4 + Math.sin(a) * 5, bz - 0.2 + Math.cos(a) * 5 - 3], [bx + 7.8, 6.4 + Math.sin(b) * 5, bz - 0.2 + Math.cos(b) * 5 - 3], [bx + 4.2, 6.4 + Math.sin(b) * 5, bz - 0.2 + Math.cos(b) * 5 - 3]], [0, 1, 0], [44, 46, 52], 0); }
  // the engine stand: a T base on casters, its upright and head, four arms bolted to the block
  const ex = 6, ez = -44, ey = 12.6;
  K.box(ex - 6, 0.9, ez - 0.8, ex + 6, 2.3, ez + 0.8, red); K.box(ex - 6, 0.9, ez - 6, ex - 4.6, 2.3, ez + 6, red);
  for (const [x, z] of [[ex + 5.4, ez], [ex - 5.3, ez - 5.4], [ex - 5.3, ez + 5.4]]) RCS.lathe(K, [x, 0.6, z], [1, 0, 0], [[0, -0.35], [0.6, -0.35], [0.6, 0.35], [0, 0.35]], 8, C.black, 0);
  K.box(ex - 5.8, 2.3, ez - 0.8, ex - 4.2, ey, ez + 0.8, red); RCS.lathe(K, [ex - 5, ey, ez], [1, 0, 0], [[0, 0], [1.0, 0], [1.0, 2.4], [0, 2.4]], 10, red, 0);
  RCS.lathe(K, [ex - 2.4, ey, ez], [1, 0, 0], [[0, 0], [2.0, 0], [2.0, 0.4], [0, 0.4]], 12, [60, 60, 64], 0);
  for (const [dy, dz] of [[2, 2.2], [2, -2.2], [-2, 2.2], [-2, -2.2]]) RCS.bar(K, [ex - 2.0, ey, ez], [ex - 1.0, ey + dy, ez + dz], 0.3, 0.3, [60, 60, 64], 0);
  // the engine: block, oil pan, head and cam cover, timing cover and pulley, six intake runners into a plenum
  // with its throttle body, six exhaust primaries into a collector, the turbo, its downpipe and the intercooler pipe
  const bl = [150, 152, 156], e0 = ex - 1, e1 = ex + 9;
  K.box(e0, ey - 2.4, ez - 2.3, e1, ey + 2.6, ez + 2.3, bl); K.box(e0 + 0.4, ey - 4.6, ez - 1.8, e1 - 0.6, ey - 2.4, ez + 1.8, [60, 60, 64]);
  K.box(e0 + 0.2, ey + 2.6, ez - 2.2, e1 - 0.2, ey + 4.4, ez + 2.2, bl); K.box(e0 + 0.5, ey + 4.4, ez - 1.8, e1 - 0.5, ey + 5.6, ez + 1.8, [190, 26, 26]);
  RCS.paint(K, 'RCS', { x: (e0 + e1) / 2, y: ey + 4.6, z: ez + 1.8, h: 0.8, col: C.white, off: 0.05 });
  K.box(e1, ey - 2.6, ez - 1.8, e1 + 0.8, ey + 3.6, ez + 1.8, [60, 60, 64]); RCS.lathe(K, [e1 + 0.8, ey - 1.6, ez], [1, 0, 0], [[0, 0], [1.6, 0], [1.6, 0.8], [0, 0.8]], 12, [70, 70, 74], 0);
  for (let k = 0; k < 6; k++) {
    const x = e0 + 0.9 + k * 1.5;
    RCS.bar(K, [x, ey + 3.4, ez + 2.2], [x, ey + 5.0, ez + 4.4], 0.45, 0.45, [190, 192, 196], 0);
    RCS.tube(K, [x, ey + 2.4, ez - 2.3], [x, ey + 0.6, ez - 4.2], 0.45, 0.45, [140, 100, 70], 6);
    RCS.tube(K, [x, ey + 0.6, ez - 4.2], [ex + 4, ey - 0.6, ez - 5.0], 0.45, 0.45, [140, 100, 70], 6);
  }
  K.box(e0 + 0.2, ey + 4.4, ez + 4.0, e1 - 0.2, ey + 6.4, ez + 5.6, [190, 192, 196]);
  RCS.lathe(K, [e0 - 0.4, ey + 5.4, ez + 4.8], [1, 0, 0], [[0, 0], [1.1, 0], [1.1, 1.0], [0, 1.0]], 10, [60, 60, 64], 0);
  // (the turbo: a compressor housing's snail and the turbine's, on the collector)
  const tc = [ex + 4, ey - 1.4, ez - 6.4];
  RCS.lathe(K, tc, [0, 0, 1], [[0, -1.0], [2.0, -1.0], [2.2, 0], [2.0, 1.0], [0, 1.0]], 14, [120, 90, 70], 0);
  RCS.lathe(K, [tc[0], tc[1], tc[2] - 2.0], [0, 0, 1], [[0, -1.2], [2.4, -1.2], [2.6, -0.2], [2.2, 0.8], [0, 0.8]], 14, [200, 202, 206], 0);
  RCS.tube(K, [tc[0], tc[1], tc[2] - 3.2], [tc[0], tc[1], tc[2] - 4.6], 1.2, 1.4, [200, 202, 206], 12, 0, true);
  RCS.tube(K, [tc[0] + 2.0, tc[1] - 0.4, tc[2]], [tc[0] + 3.6, tc[1] - 4.6, tc[2] + 0.6], 1.0, 1.0, [150, 120, 90], 10);
  RCS.tube(K, [tc[0] - 2.2, tc[1] + 0.6, tc[2] - 2.0], [tc[0] - 4.2, ey + 4.8, tc[2] - 1.0], 0.8, 0.8, [40, 80, 160], 8);
  K.box(ex - 3, 0.3, ez - 6, ex + 11, 0.6, ez + 6, [40, 40, 42]);
};
// steel shelving: four angle posts, shelves, and stock on them (boxes, oil jugs, filters, a tyre on the bottom)
RCS.rack = (K, x0, z0, x1, z1, h, n, seed) => {
  const post = [60, 64, 70];
  for (const x of [x0, x1]) for (const z of [z0, z1]) { K.box(x - 0.4, 0.3, z - 0.4, x + 0.4, h, z + 0.4, post); K.box(x - 0.5, 0.3, z - 0.5, x + 0.5, 0.5, z + 0.5, post); }
  const cols = [[220, 120, 30], [236, 236, 230], [150, 112, 72], [40, 90, 180], [200, 30, 30], [30, 30, 34], [240, 200, 40]];
  for (let k = 0; k < n; k++) {
    const y = 1.2 + k * (h - 2) / (n - 1);
    K.box(x0 - 0.3, y - 0.4, z0 - 0.3, x1 + 0.3, y, z1 + 0.3, [150, 152, 156]);
    if (k === n - 1) continue;
    const along = Math.abs(x1 - x0) > Math.abs(z1 - z0), L = along ? x1 - x0 : z1 - z0, D = along ? z1 - z0 : x1 - x0, room = (h - 2) / (n - 1) - 0.8;
    let p = 0.6;
    for (let i = 0; p < L - 1; i++) {
      const r = hash2(seed + k * 13 + i, i * 3.7 + k), w = 1.6 + r * 3.2, hh = Math.min(room, 1.6 + hash2(i + seed, k * 7.7) * 3.6), dd = D * (0.5 + 0.4 * r);
      if (p + w > L - 0.4) break;
      const kind = Math.floor(hash2(i * 1.9 + seed, k + 0.3) * 4);
      const cu = (along ? x0 : z0) + p + w / 2, cv = (along ? z0 : x0) + D / 2;
      const at = (u, v) => along ? [u, v] : [v, u];
      if (kind === 0 && hh > 2.4) { for (let j = 0; j < Math.floor(w / 1.3); j++) { const [xx, zz] = at(cu - w / 2 + 0.65 + j * 1.3, cv); RCS.lathe(K, [xx, y, zz], [0, 1, 0], [[0, 0], [0.55, 0], [0.55, 1.8], [0.3, 2.4], [0, 2.4]], 6, [[30, 90, 200], [240, 200, 40], [30, 30, 34]][j % 3], 0); } }
      else if (kind === 1) { for (let j = 0; j < Math.floor(w / 1.2); j++) { const [xx, zz] = at(cu - w / 2 + 0.6 + j * 1.2, cv); RCS.lathe(K, [xx, y, zz], [0, 1, 0], [[0, 0], [0.55, 0], [0.55, 1.4], [0, 1.4]], 8, [[220, 120, 30], [30, 60, 140], [236, 236, 230]][(j + k) % 3], 0); } }
      else { const [a0, b0] = at(cu - w / 2, cv - dd / 2), [a1, b1] = at(cu + w / 2, cv + dd / 2); K.box(a0, y, b0, a1, y + hh, b1, cols[Math.floor(r * cols.length) % cols.length]); }
      p += w + 0.4;
    }
  }
};
// the parts shelves in the back right corner and along the back wall, and the odds and ends round the shop
RCS.shelves = K => {
  RCS.rack(K, 81.4, -67.6, 86.8, -53, 30, 6, 3);
  RCS.rack(K, 61, -67.6, 79.4, -63.6, 26, 5, 11);
  // a flammables cabinet in yellow by the front of bay A, a shop vac and a trash drum by the bench
  K.box(-65.6, 0.3, 54, -60, 22, 64, [236, 196, 24]); K.box(-60, 1, 54.4, -59.9, 21, 63.6, [190, 150, 20]);
  RCS.paint(K, 'FLAMMABLE', { R: [0, -1], N: [1, 0], x: -59.85, y: 16, z: 59, h: 1.1, col: [200, 30, 30], off: 0.05 });
  RCS.lathe(K, [-4, 0.3, -64], [0, 1, 0], [[0, 0], [2.4, 0], [2.4, 7.6], [2.6, 7.8], [2.6, 8.4], [0, 8.6]], 14, [40, 90, 170], 0);
  RCS.lathe(K, [-55, 0.3, -57], [0, 1, 0], [[0, 0], [2.0, 0], [2.0, 5.4], [1.4, 6.6], [0, 6.6]], 12, [240, 190, 30], 0);
  // the shop fridge in the back corner: white, its door and handle, a few stickers on it
  K.box(-65.6, 0.3, -68.2, -59.4, 16, -63.4, [232, 232, 228]); K.box(-59.4, 1, -68.0, -59.3, 15.4, -63.6, [214, 214, 210]); K.box(-59.3, 9.6, -64.6, -58.8, 14, -64.2, [190, 192, 196]);
  for (const [y, z, c] of [[12, -66.6, RCS.C.orange], [7, -65.4, [30, 30, 32]], [4.6, -67, [200, 30, 30]]]) K.box(-59.32, y, z - 0.7, -59.25, y + 1.2, z + 0.7, c);
  // a stack of new tyres waiting by the tyre changer, a jump pack by the console
  for (let k = 0; k < 4; k++) RCS.tyre(K, [31, 0.3 + 1.55 + k * 3.1, -54.2], [0, 1, 0], 3.8, 1.5, RCS.C.tyre);
  K.box(76.4, 0.3, -57, 79, 5, -54.6, [240, 196, 24]); K.box(77, 5, -56.4, 78.4, 5.8, -55.2, [30, 30, 32]);
};
// what makes it a speed shop: racing posters on the walls, sponsor banners hanging from the roof, a big neon on
// the shop's end wall, a clock, a first aid box, a speaker
RCS.poster = (K, R, N, x, y, z, w, h, kind) => {
  const C = RCS.C, P = (u, v, d) => [x + R[0] * u + N[0] * d, y + v, z + R[1] * u + N[1] * d], n = [N[0], 0, N[1]];
  const q = (u0, v0, u1, v1, d, c, m) => RCS.face(K, [P(u0, v0, d), P(u1, v0, d), P(u1, v1, d), P(u0, v1, d)], n, c, m || 0);
  const bgs = [[20, 20, 24], [230, 120, 20], [30, 50, 110], [200, 30, 30], [240, 240, 236]];
  const bg = bgs[kind % bgs.length], fg = kind % bgs.length === 4 ? [20, 20, 24] : C.white;
  q(-w / 2 - 0.5, -0.5, w / 2 + 0.5, h + 0.5, 0.15, [20, 20, 20]); q(-w / 2, 0, w / 2, h, 0.25, bg);
  // a car in profile: its body and glasshouse as two slabs, two wheels
  const cw = w * 0.8, cb = h * 0.34, cc = kind % 2 ? C.orange : [30, 140, 220], cu = -cw / 2;
  RCS.face(K, [P(cu, cb, 0.3), P(cu + cw, cb, 0.3), P(cu + cw * 0.98, cb + h * 0.14, 0.3), P(cu + cw * 0.04, cb + h * 0.16, 0.3)], n, kind % bgs.length === 1 ? C.black : cc, 0);
  RCS.face(K, [P(cu + cw * 0.28, cb + h * 0.15, 0.32), P(cu + cw * 0.78, cb + h * 0.14, 0.32), P(cu + cw * 0.64, cb + h * 0.27, 0.32), P(cu + cw * 0.4, cb + h * 0.27, 0.32)], n, [24, 24, 28], 0);
  for (const f of [0.2, 0.8]) RCS.grid(K, (s, t) => { const a = s * TAU, r = t * h * 0.075; return P(cu + cw * f + Math.cos(a) * r, cb + Math.sin(a) * r, 0.34); }, () => n, 10, 1, () => [16, 16, 16], 0);
  const titles = ['DYNO DAYS', 'STREET CLASS', 'GATEWAY GP', 'TURBO NIGHTS', 'DRAG WEEKEND', 'RIVER CITY'];
  RCS.paint(K, titles[kind % titles.length], { R, N, x: x + R[0] * 0, y: y + h * 0.74, z, h: Math.min(h * 0.12, w / (titles[kind % titles.length].length * 0.95)), col: fg, off: 0.35, wt: 1.1, slant: 0.15 });
  RCS.paint(K, 'SAT JUNE 14', { R, N, x, y: y + h * 0.1, z, h: h * 0.06, col: fg, off: 0.35, wt: 1.0 });
  q(-w / 2, h * 0.62, w / 2, h * 0.64, 0.33, kind % 2 ? C.white : C.orange);
};
RCS.decor = K => {
  const { C } = RCS, { zb, xr, xpw } = RCS.IN;
  // the compressed-air line from the yard's compressor: black pipe along the right and back walls at 33, a drop every
  // so far down to a filter and a quick coupler, a coiled hose on a hook at some
  const air = [30, 30, 32], drop = (x, z, nx, nz) => {
    RCS.tube(K, [x, 33, z], [x + nx * 1.2, 33, z + nz * 1.2], 0.3, 0.3, air, 5); RCS.tube(K, [x + nx * 1.2, 33, z + nz * 1.2], [x + nx * 1.2, 15, z + nz * 1.2], 0.3, 0.3, air, 5);
    RCS.lathe(K, [x + nx * 1.2, 15, z + nz * 1.2], [0, -1, 0], [[0, 0], [0.7, 0], [0.7, 2.2], [0, 2.4]], 8, [190, 192, 196], 0);
    K.box(x + nx * 1.2 - 0.3, 11.6, z + nz * 1.2 - 0.3, x + nx * 1.2 + 0.3, 12.8, z + nz * 1.2 + 0.3, [200, 180, 60]);
  };
  RCS.tube(K, [xr - 0.8, 33, -58], [xr - 0.8, 33, -2], 0.35, 0.35, air, 6, 0, true);
  RCS.tube(K, [xr - 0.8, 33, -67.8], [-60, 33, -67.8], 0.35, 0.35, air, 6, 0, true); RCS.tube(K, [xr - 0.8, 33, -67.8], [xr - 0.8, 33, -58], 0.35, 0.35, air, 6, 0, true);
  for (const z of [-40, -20]) drop(xr - 0.8, z, -1, 0);
  for (const x of [56, 30, -2]) drop(x, -67.8, 0, 1);
  for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; RCS.tube(K, [30 + Math.cos(a) * 1.8, 20 + Math.sin(a) * 1.8, -65.6], [30 + Math.cos(a + TAU / 8) * 1.8, 20 + Math.sin(a + TAU / 8) * 1.8, -65.6], 0.25, 0.25, [240, 200, 30], 4, 0, true); }
  // posters: on the right wall in bay C, along the back wall over the shelves, on the partition by bay A
  RCS.poster(K, [0, 1], [-1, 0], xr - 0.2, 14, -42, 9, 13, 0);
  RCS.poster(K, [0, 1], [-1, 0], xr - 0.2, 14, -28, 9, 13, 1);
  RCS.poster(K, [0, 1], [-1, 0], xr - 0.2, 14, 46, 9, 13, 2);
  RCS.poster(K, [0, 1], [-1, 0], xr - 0.2, 14, 58, 9, 13, 3);
  RCS.poster(K, [1, 0], [0, 1], 30, 14, zb + 0.2, 9, 13, 4);
  RCS.poster(K, [1, 0], [0, 1], 22, 30, zb + 0.2, 7, 10, 5);
  RCS.poster(K, [0, -1], [1, 0], xpw + 0.2, 33, 22, 10, 14, 1);
  RCS.poster(K, [0, -1], [1, 0], xpw + 0.2, 33, 36, 10, 14, 3);
  // the big lit sign on the right wall over the yard door: RIVER CITY SPEED in orange neon on a black board
  K.box(xr - 2.8, 34, -31, xr - 2.0, 43, 31, [20, 20, 24]);
  RCS.neon(K, 'RIVER CITY SPEED', { R: [0, 1], N: [-1, 0], x: xr - 2.8, y: 36.5, z: 0, h: 3.9, col: C.neon, r: 0.3, slant: 0.15, off: 0.45 });
  RCS.neonLine(K, [[xr - 3.2, 34.8, -30.2], [xr - 3.2, 34.8, 30.2], [xr - 3.2, 42.2, 30.2], [xr - 3.2, 42.2, -30.2]], 0.2, C.neon, true);
  // sponsor banners hanging under the ridge: two faced, each with its words
  const banner = (x, z, words, bg, fg) => {
    const y0 = 44, y1 = 62, w = 8.4;
    for (const s of [1, -1]) RCS.face(K, [[x - w, y0, z + s * 0.1], [x + w, y0, z + s * 0.1], [x + w, y1, z + s * 0.1], [x - w, y1, z + s * 0.1]], [0, 0, s], bg, 0);
    RCS.tube(K, [x - w - 0.6, y1, z], [x + w + 0.6, y1, z], 0.25, 0.25, [60, 60, 60], 6); RCS.tube(K, [x - w - 0.6, y0, z], [x + w + 0.6, y0, z], 0.25, 0.25, [60, 60, 60], 6);
    for (const dx of [-w, w]) RCS.tube(K, [x + dx, y1, z], [x + dx, RCS.cy(z) - 2.6, z], 0.08, 0.08, [60, 60, 60], 3, 0, true);
    for (const s of [1, -1]) words.forEach((wd, i) => RCS.paint(K, wd, { R: [s, 0], N: [0, s], x, y: y1 - 4.4 - i * 4.6, z: z + s * 0.1, h: Math.min(3.2, 15 / (wd.length * 0.94)), col: i === 0 ? fg : C.white, off: 0.06, wt: 1.15, slant: 0.12 }));
    for (const s of [1, -1]) RCS.grid(K, (a, t) => [x - w + a * 2 * w, y0 + 0.4 + t * 1.6, z + s * 0.14], () => [0, 0, s], 12, 2, RCS.checks(C.black, C.white), 0);
  };
  banner(-45, 0, ['APEX', 'TIRES', 'GRIP IT'], [22, 22, 26], C.orange);
  banner(-4, 0, ['VOLT', 'IGNITION'], [200, 30, 30], C.white);
  banner(36, 0, ['RCS', 'DYNO', 'TUNED'], C.orange, C.black);
  banner(68, 0, ['BOOST', 'LAB'], [30, 50, 110], [255, 200, 40]);
  // a clock and a speaker high on the back wall, a first aid box, an exit sign over the back door
  RCS.lathe(K, [-20, 49, zb + 0.2], [0, 0, 1], [[0, 0], [2.4, 0], [2.4, 0.5], [0, 0.6]], 16, C.white, 0);
  RCS.bar(K, [-20, 49, zb + 0.9], [-20, 50.8, zb + 0.9], 0.15, 0.1, C.black, 0, [0, 0, 1]); RCS.bar(K, [-20, 49, zb + 0.9], [-18.8, 49.6, zb + 0.9], 0.15, 0.1, C.black, 0, [0, 0, 1]);
  K.box(40, 46, zb + 0.2, 44, 50, zb + 2.8, [30, 30, 32]);
  K.box(-3.2, 24.4, zb + 0.2, 3.2, 26.6, zb + 0.8, [200, 30, 30]); RCS.paint(K, 'EXIT', { x: 0, y: 24.9, z: zb + 0.8, h: 1.3, col: [255, 220, 220], off: 0.02, mat: 16 });
  K.box(xr - 1.0, 16, 4, xr - 0.2, 21, 9, C.white); K.box(xr - 1.1, 18, 5.8, xr - 1.0, 19, 7.2, C.red); K.box(xr - 1.1, 17.4, 6.2, xr - 1.0, 19.6, 6.8, C.red);
};
// the showroom: the turntable on a checkered floor (an orange border round it, an LED ring at its foot), alloy
// wheels on a slatwall, caps, shirts and helmets on shelves, the parts counter with its register and a glass case,
// neon in the shop window and RIVER CITY SPEED in neon over the office
RCS.showroom = K => {
  const { C } = RCS, { zf, zb, xl, xps } = RCS.IN, T0 = DEALER.DEF.stcharles.turn, top = (x0, z0, x1, z1, col, y, mat) => RCS.face(K, [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], [0, 1, 0], col, mat || 0);
  const cx = T0.x, cz = T0.z, half = 28, cs = 5.6;
  for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) top(cx - half + i * cs, cz - half + j * cs, cx - half + (i + 1) * cs, cz - half + (j + 1) * cs, (i + j) % 2 ? [232, 232, 228] : [24, 24, 26], 0.34);
  for (const [a, b, c, d] of [[cx - half - 1, cz - half - 1, cx + half + 1, cz - half], [cx - half - 1, cz + half, cx + half + 1, cz + half + 1], [cx - half - 1, cz - half, cx - half, cz + half], [cx + half, cz - half, cx + half + 1, cz + half]]) top(a, b, c, d, C.orange, 0.35);
  // the turntable: a low dark drum, a brushed top with rings, a glowing ring at its foot
  RCS.lathe(K, [cx, 0, cz], [0, 1, 0], [[0, 0.3], [T0.r + 0.6, 0.3], [T0.r + 0.6, 1.0], [T0.r, 1.5], [0, 1.5]], 48, [58, 60, 64], 0);
  for (const r of [7, 14, 21]) RCS.lathe(K, [cx, 1.52, cz], [0, 1, 0], [[r + 0.25, 0], [r - 0.25, 0]], 48, [120, 122, 126], 0);
  RCS.lathe(K, [cx, 0.3, cz], [0, 1, 0], [[T0.r + 0.62, 0.1], [T0.r + 0.62, 0.55]], 48, [255, 150, 50], 16);
  // the wheels on the slatwall (the left wall, by the turntable): six alloys in two rows, a price tag on each
  const wx = xl + 0.2;
  RCS.face(K, [[wx, 6, 2], [wx, 6, 44], [wx, 34, 44], [wx, 34, 2]], [1, 0, 0], [46, 46, 50], 0);
  for (let y = 7; y < 34; y += 1.6) RCS.face(K, [[wx + 0.05, y, 2], [wx + 0.05, y, 44], [wx + 0.05, y + 0.25, 44], [wx + 0.05, y + 0.25, 2]], [1, 0, 0], [30, 30, 32], 0);
  const rims = [[30, 30, 32], [178, 140, 70], [200, 202, 206], [80, 84, 92], [230, 120, 20], [236, 236, 236]];
  for (let r = 0; r < 2; r++) for (let k = 0; k < 3; k++) {
    const z = 9 + k * 13, y = 13 + r * 13, c = [wx + 1.6, y, z];
    RCS.lathe(K, c, [1, 0, 0], [[4.4, -1.3], [4.6, -1.0], [4.6, 1.0], [4.0, 1.4], [3.7, 1.0], [3.7, -0.9]], 20, rims[r * 3 + k], 0);
    for (let s = 0; s < 10; s++) { const a = s / 10 * TAU; RCS.bar(K, [c[0] + 0.9, y + Math.sin(a) * 0.9, z + Math.cos(a) * 0.9], [c[0] + 0.7, y + Math.sin(a) * 3.8, z + Math.cos(a) * 3.8], 0.28, 0.14, rims[r * 3 + k], 0, [1, 0, 0]); }
    RCS.lathe(K, [c[0] + 0.6, y, z], [1, 0, 0], [[0, 0], [1.0, 0], [0.8, 0.5], [0, 0.6]], 10, rims[r * 3 + k], 0);
    RCS.lathe(K, [c[0] - 0.4, y, z], [1, 0, 0], [[2.6, 0], [0.8, 0], [0.8, 0.3], [2.6, 0.3]], 14, [200, 60, 30], 0);
    K.box(wx + 0.2, y - 5.6, z - 1.2, wx + 0.4, y - 4.6, z + 1.2, C.white);
  }
  // merchandise: shelves of caps and folded shirts, helmets on stands, on the left wall behind the turntable
  for (const y of [8, 15, 22, 29]) K.box(xl, y - 0.4, -28, xl + 4, y, -4, [24, 24, 26]);
  for (let k = 0; k < 6; k++) { const z = -26 + k * 3.8; RCS.lathe(K, [xl + 2, 8, z], [0, 1, 0], [[0, 0], [1.5, 0], [1.5, 0.4], [1.3, 1.2], [0, 1.6]], 10, [C.orange, [22, 22, 24], C.white][k % 3], 0); RCS.obox(K, [xl + 3.6, 8.2, z], [1, 0, 0], [0, 1, 0], [0, 0, 1], 0.8, 0.12, 1.1, [C.orange, [22, 22, 24], C.white][k % 3], 0); }
  for (let k = 0; k < 5; k++) { const z = -26 + k * 4.6; for (let j = 0; j < 3; j++) K.box(xl + 0.6, 15 + j * 0.5, z - 1.6, xl + 3.4, 15.45 + j * 0.5, z + 1.6, [[22, 22, 24], C.orange, [70, 70, 74], C.white, [190, 30, 30]][(k + j) % 5]); }
  for (let k = 0; k < 3; k++) { const z = -24 + k * 8; RCS.ball(K, [xl + 2.2, 24.6, z], 2.1, [[236, 236, 232], [22, 22, 24], C.orange][k], 0, 2.2); RCS.face(K, [[xl + 4.25, 24.0, z - 1.4], [xl + 4.25, 24.0, z + 1.4], [xl + 3.8, 25.8, z + 1.4], [xl + 3.8, 25.8, z - 1.4]], [1, 0, 0], [30, 36, 50], 0); }
  RCS.paint(K, 'GEAR', { R: [0, -1], N: [1, 0], x: xl, y: 31, z: -16, h: 2.4, col: C.orange, off: 0.1, wt: 1.2, slant: 0.15 });
  RCS.paint(K, 'WHEELS', { R: [0, -1], N: [1, 0], x: xl, y: 36, z: 23, h: 2.6, col: C.orange, off: 0.1, wt: 1.2, slant: 0.15 });
  // the parts counter: a black body with an orange band and a checkered strip, a pale top, its return, the
  // register, a monitor, a catalog and a bell; a glass case at its end; two stools in front
  const k0 = -130, k1 = -100, kz0 = -40, kz1 = -35;
  K.box(k0, 0.3, kz0, k1, 10.4, kz1, [26, 26, 28]); K.box(k0 - 0.4, 10.4, kz0 - 0.4, k1 + 0.4, 11.2, kz1 + 0.6, [200, 198, 192]);
  K.box(k0, 6.4, kz1, k1, 8.4, kz1 + 0.1, C.orange);
  RCS.grid(K, (s, t) => [k0 + s * (k1 - k0), 3.6 + t * 2, kz1 + 0.12], () => [0, 0, 1], 15, 2, RCS.checks(C.white, C.black), 0);
  K.box(k0 - 0.4, 0.3, kz0 - 5, k0 + 4.6, 10.4, kz0, [26, 26, 28]); K.box(k0 - 0.8, 10.4, kz0 - 5.4, k0 + 5, 11.2, kz0, [200, 198, 192]);
  K.box(-116, 11.2, kz0 + 0.4, -111, 13.8, kz1 - 0.4, [40, 40, 44]); K.box(-115.6, 13.8, kz0 + 0.8, -111.4, 14.6, kz1 - 1.4, [60, 60, 64]);
  K.box(-124, 11.2, -38.6, -123.4, 15.6, -37.4, [30, 30, 32]); K.box(-127, 15.6, -38.0, -120.4, 19.8, -37.6, [20, 20, 22]); RCS.face(K, [[-126.6, 16.0, -37.55], [-120.8, 16.0, -37.55], [-120.8, 19.4, -37.55], [-126.6, 19.4, -37.55]], [0, 0, 1], [40, 90, 150], 16);
  K.box(-126, 11.2, -37.2, -121, 11.5, -35.6, [30, 30, 32]);
  K.box(-106, 11.2, -39.4, -102, 12.4, -36, [210, 40, 30]); RCS.ball(K, [-108.5, 11.6, -37], 0.7, [200, 180, 60], 0, 0.4);
  K.box(-99.6, 0.3, -40, -90, 7, -35, [26, 26, 28]); K.box(-99.6, 7, -40, -90, 7.3, -35, [180, 182, 186]);
  for (const [a, b, c, d] of [[-99.6, -40, -90, -40], [-99.6, -35, -90, -35]]) RCS.face(K, [[a, 7.3, b], [c, 7.3, d], [c, 13, d], [a, 13, b]], [0, 0, b < -37 ? -1 : 1], [190, 205, 215], 20);
  for (const x of [-99.6, -90]) RCS.face(K, [[x, 7.3, -40], [x, 7.3, -35], [x, 13, -35], [x, 13, -40]], [x < -95 ? -1 : 1, 0, 0], [190, 205, 215], 20);
  RCS.face(K, [[-99.6, 13, -40], [-90, 13, -40], [-90, 13, -35], [-99.6, 13, -35]], [0, 1, 0], [190, 205, 215], 20);
  RCS.lathe(K, [-97, 7.3, -37.5], [0, 0, 1], [[0, -1.0], [1.4, -1.0], [1.6, 0], [1.4, 1.0], [0, 1.0]], 12, [200, 202, 206], 0);
  for (const x of [-93.5, -91.8]) RCS.lathe(K, [x, 7.3, -37.5], [0, 1, 0], [[0, 0], [0.7, 0], [0.7, 1.4], [0, 1.4]], 10, [190, 192, 196], 0);
  K.box(-95, 7.3, -39, -94, 9.5, -36, [200, 30, 30]);
  for (const x of [-122, -110]) { RCS.lathe(K, [x, 0.3, -31], [0, 1, 0], [[0, 0], [1.8, 0], [1.8, 0.4], [0.4, 0.6], [0.4, 9.4], [1.8, 9.6], [1.8, 10.4], [0, 10.6]], 10, [40, 40, 44], 0); RCS.lathe(K, [x, 5, -31], [0, 1, 0], [[1.4, -0.1], [1.4, 0.1]], 10, [200, 202, 206], 0); }
  // neon: RIVER CITY SPEED over the office, OPEN and DYNO in the shop window facing the street
  K.box(-128, 34.4, zb + 0.2, -74, 43.6, zb + 1.0, [20, 20, 24]);
  RCS.neon(K, 'RIVER CITY SPEED', { R: [1, 0], N: [0, 1], x: -101, y: 36.8, z: zb + 1.0, h: 4.4, col: C.neon, r: 0.32, slant: 0.15, off: 0.4 });
  RCS.neonLine(K, [[-127, 35.4, zb + 1.5], [-75, 35.4, zb + 1.5], [-75, 42.6, zb + 1.5], [-127, 42.6, zb + 1.5]], 0.2, C.neon, true);
  for (const [x, txt, col] of [[-112, 'OPEN', [255, 50, 40]], [-86, 'DYNO', [70, 190, 255]]]) {
    const w = RCS.width(txt, 3.2);
    K.box(x - w / 2 - 1.2, 14.4, zf - 1.6, x + w / 2 + 1.2, 19.8, zf - 1.2, [16, 16, 18]);
    RCS.neon(K, txt, { x, y: 15.5, z: zf - 1.2, h: 3.2, col, r: 0.26, off: 0.4 });
    for (const dx of [-w / 2, w / 2]) RCS.tube(K, [x + dx, 19.8, zf - 1.4], [x + dx, 30.4, zf - 1.4], 0.06, 0.06, [160, 160, 160], 3, 0, true);
  }
  // a banner hanging in the showroom, and a big poster on the partition beside the turntable
  RCS.poster(K, [0, 1], [-1, 0], xps - 0.2, 10, 30, 16, 22, 2);
  RCS.poster(K, [0, 1], [-1, 0], xps - 0.2, 10, 52, 12, 16, 0);
  // a potted palm by the counter and a sandbag-heavy stand with a racing helmet signed by someone famous
  const px = -94, pz = -31;
  RCS.lathe(K, [px, 0.3, pz], [0, 1, 0], [[0, 0], [1.8, 0], [2.2, 4.4], [0, 4.4]], 10, [30, 30, 32], 0);
  for (let k = 0; k < 7; k++) { const a = k / 7 * TAU; RCS.face2(K, [[px, 4.4, pz], [px + Math.cos(a) * 1, 10, pz + Math.sin(a) * 1], [px + Math.cos(a) * 4.6, 9.6, pz + Math.sin(a) * 4.6], [px + Math.cos(a + 0.3) * 1.6, 7, pz + Math.sin(a + 0.3) * 1.6]], [0, 1, 0], [40, 110, 50], 0); }
};
// the office in the back left corner behind glass: a desk with a computer and a lamp, a chair, a filing cabinet,
// trophies on a shelf, a framed photo, a calendar
RCS.office = K => {
  const { C } = RCS, { zb, xl } = RCS.IN, gx = -110, gz = -46, al = [30, 30, 32], gl = [190, 205, 215];
  // the glass walls with their frames and a door, a soffit over them
  for (const z of [zb + 0.2, -60, -53, gz]) K.box(gx - 0.5, 0.3, z - 0.5, gx + 0.5, 26, z + 0.5, al);
  for (const x of [xl, -128, -122, -116, gx]) K.box(x - 0.5, 0.3, gz - 0.5, x + 0.5, 26, gz + 0.5, al);
  for (const y of [0.3, 26]) { K.box(gx - 0.5, y, zb, gx + 0.5, y + 0.6, gz, al); K.box(xl, y, gz - 0.5, gx, y + 0.6, gz + 0.5, al); }
  RCS.face(K, [[gx, 0.9, zb + 0.6], [gx, 0.9, gz - 0.5], [gx, 26, gz - 0.5], [gx, 26, zb + 0.6]], [1, 0, 0], gl, 20);
  RCS.face(K, [[xl + 0.5, 0.9, gz], [-122.5, 0.9, gz], [-122.5, 26, gz], [xl + 0.5, 26, gz]], [0, 0, 1], gl, 20);
  RCS.face(K, [[-115.5, 0.9, gz], [gx - 0.5, 0.9, gz], [gx - 0.5, 26, gz], [-115.5, 26, gz]], [0, 0, 1], gl, 20);
  RCS.face(K, [[-121.5, 0.9, gz], [-116.5, 0.9, gz], [-116.5, 22, gz], [-121.5, 22, gz]], [0, 0, 1], gl, 20);
  K.box(-121.8, 22, gz - 0.4, -116.2, 26, gz + 0.4, al); K.box(-117.8, 10.4, gz + 0.4, -117.4, 13.6, gz + 1.0, [200, 202, 206]);
  RCS.paint(K, 'OFFICE', { x: -119, y: 18.4, z: gz, h: 1.2, col: C.white, off: 0.06 });
  K.box(xl, 26.6, zb, gx + 0.5, 27.4, gz + 0.5, [60, 62, 66]); RCS.face(K, [[xl, 26.55, zb], [gx, 26.55, zb], [gx, 26.55, gz], [xl, 26.55, gz]], [0, -1, 0], [220, 220, 214], 0);
  RCS.face(K, [[-124, 26.5, -60], [-118, 26.5, -60], [-118, 26.5, -56], [-124, 26.5, -56]], [0, -1, 0], [255, 250, 236], 16);
  // the desk, its computer and lamp, the chair, a filing cabinet, a shelf of trophies, a photo, a calendar
  K.box(-132, 9.6, -66, -116, 10.4, -58, [92, 70, 52]); K.box(-132, 0.3, -66, -128, 9.6, -58, [70, 72, 76]); K.box(-119.6, 0.3, -66, -116.4, 9.6, -58.6, [70, 72, 76]);
  K.box(-127, 10.4, -65.4, -121, 14.6, -64.8, [20, 20, 22]); RCS.face(K, [[-126.6, 10.8, -64.75], [-121.4, 10.8, -64.75], [-121.4, 14.2, -64.75], [-126.6, 14.2, -64.75]], [0, 0, 1], [60, 120, 190], 16);
  K.box(-124.5, 10.4, -63, -121.5, 10.6, -61.4, [30, 30, 32]); K.box(-127, 10.4, -62, -126, 10.6, -61, [30, 30, 32]);
  RCS.tube(K, [-118, 10.4, -64], [-118, 15, -62], 0.2, 0.2, [30, 30, 32], 5); RCS.lathe(K, [-118, 15, -62], [0, -1, 0], [[0, -0.6], [1.2, 0], [1.2, 0.3], [0, 0.3]], 10, [200, 40, 30], 0);
  RCS.lathe(K, [-124, 0.3, -55.6], [0, 1, 0], [[0, 0], [2.0, 0], [2.0, 0.3], [0.3, 0.3], [0.3, 5.4], [0, 5.4]], 5, [30, 30, 32], 0);
  K.box(-126, 5.4, -57.6, -122, 6.4, -53.6, [26, 26, 28]); K.box(-126, 6.4, -54, -122, 12, -53.2, [26, 26, 28]);
  K.box(-115, 0.3, -52.6, -111, 12, -48, [130, 132, 136]); for (const y of [3, 6.6, 10]) K.box(-114.4, y, -48.05, -111.6, y + 0.2, -47.9, [40, 40, 44]);
  K.box(xl, 18, -66, xl + 2.4, 18.4, -54, [92, 70, 52]);
  for (let k = 0; k < 4; k++) { const z = -64 + k * 3; RCS.lathe(K, [xl + 1.2, 18.4, z], [0, 1, 0], [[0, 0], [0.8, 0], [0.8, 0.6], [0.3, 0.8], [0.3, 1.6], [0.9, 2.6], [0.9, 3.0 + k * 0.3], [0, 3.0 + k * 0.3]], 8, [214, 176, 70], 0); }
  K.box(-130, 13.6, zb + 0.2, -122, 19.4, zb + 0.6, [20, 20, 22]); RCS.face(K, [[-129.4, 14.2, zb + 0.65], [-122.6, 14.2, zb + 0.65], [-122.6, 18.8, zb + 0.65], [-129.4, 18.8, zb + 0.65]], [0, 0, 1], [90, 130, 160], 0);
  K.box(-116, 14, zb + 0.2, -112, 20, zb + 0.4, C.white); K.box(-116, 18, zb + 0.4, -112, 20, zb + 0.45, C.orange);
};
// the lounge in the back right corner: a black leather couch under a television showing a race, a coffee table
// made of a racing tyre with a glass top, the vending machine lit up, a water cooler, a rug
RCS.lounge = K => {
  const { C } = RCS, { zb, xps } = RCS.IN, lth = [30, 30, 32];
  // the rug, checkered in greys
  RCS.grid(K, (s, t) => [-97 + s * 22, 0.36, -58 + t * 14], () => [0, 1, 0], 8, 5, RCS.checks([70, 70, 74], [48, 48, 52]), 0);
  // the couch: base, three seat cushions, back cushions, arms, little feet
  const c0 = -96, c1 = -74, cz = zb + 0.6;
  K.box(c0, 1.6, cz, c1, 5.4, cz + 8, lth);
  for (let k = 0; k < 3; k++) { const a = c0 + 2.6 + k * (c1 - c0 - 5.2) / 3, b = a + (c1 - c0 - 5.2) / 3 - 0.3; K.box(a, 5.4, cz + 2.4, b, 7.0, cz + 8.2, [36, 36, 38]); K.box(a, 7.0, cz + 0.6, b, 13.4, cz + 3.2, [36, 36, 38]); }
  for (const x of [c0, c1 - 2.6]) K.box(x, 1.6, cz, x + 2.6, 9.4, cz + 8.4, lth);
  for (const x of [c0 + 1, c1 - 1]) for (const z of [cz + 1, cz + 7]) K.box(x - 0.5, 0.3, z - 0.5, x + 0.5, 1.6, z + 0.5, [150, 150, 150]);
  RCS.obox(K, [c0 + 6, 8.6, cz + 4.4], RCS.norm([1, 0.3, 0]), [0, 1, 0], [0, 0, 1], 1.6, 1.4, 0.6, C.orange, 0);
  // the TV on the wall over it, showing a race: track, grass, sky, two cars
  const tv = [-85, 25, zb + 0.4];
  K.box(tv[0] - 9, tv[1] - 5, tv[2] - 0.2, tv[0] + 9, tv[1] + 5, tv[2] + 0.6, [16, 16, 18]);
  const scr = (x0, y0, x1, y1, c) => RCS.face(K, [[tv[0] + x0, tv[1] + y0, tv[2] + 0.65], [tv[0] + x1, tv[1] + y0, tv[2] + 0.65], [tv[0] + x1, tv[1] + y1, tv[2] + 0.65], [tv[0] + x0, tv[1] + y1, tv[2] + 0.65]], [0, 0, 1], c, 16);
  scr(-8.5, 0.6, 8.5, 4.5, [80, 130, 190]); scr(-8.5, -1.2, 8.5, 0.6, [50, 120, 50]); scr(-8.5, -4.5, 8.5, -1.2, [70, 70, 74]);
  RCS.face(K, [[tv[0] - 1, tv[1] - 4.5, tv[2] + 0.68], [tv[0] + 1, tv[1] - 4.5, tv[2] + 0.68], [tv[0] + 0.2, tv[1] - 1.2, tv[2] + 0.68], [tv[0] - 0.2, tv[1] - 1.2, tv[2] + 0.68]], [0, 0, 1], [220, 220, 220], 16);
  scr(-5, -3.4, -1.6, -2.2, [220, 40, 30]); scr(2, -2.6, 4.6, -1.8, [255, 150, 30]);
  // the coffee table: a slick lying flat, a round glass top on it, magazines
  RCS.tyre(K, [-85, 2.0, -51], [0, 1, 0], 5.2, 1.7, C.tyre);
  RCS.lathe(K, [-85, 3.8, -51], [0, 1, 0], [[0, 0], [6.4, 0], [6.4, 0.4], [0, 0.4]], 20, [190, 205, 215], 20);
  for (let k = 0; k < 3; k++) RCS.obox(K, [-87 + k * 1.2, 4.3 + k * 0.08, -52 + k * 0.8], RCS.norm([1, 0, 0.3 * k - 0.2]), [0, 1, 0], RCS.norm([-(0.3 * k - 0.2), 0, 1]), 1.6, 0.05, 2.1, [[200, 40, 30], [30, 30, 32], [240, 200, 40]][k], 0);
  // the vending machine against the partition, its lit front, rows of cans and bottles behind the glass, the
  // buttons and the slot, its name across the top
  const vx = xps, v0 = -48, v1 = -40, vy = 19, vd = 7;
  K.box(vx - vd, 0.3, v0, vx, vy, v1, [190, 30, 30]);
  RCS.face(K, [[vx - vd - 0.05, 3, v0 + 0.8], [vx - vd - 0.05, 3, v1 - 2.6], [vx - vd - 0.05, 17, v1 - 2.6], [vx - vd - 0.05, 17, v0 + 0.8]], [-1, 0, 0], [240, 236, 220], 16);
  for (let r = 0; r < 5; r++) for (let k = 0; k < 4; k++) { const y = 4 + r * 2.7, z = v0 + 1.6 + k * 1.2; RCS.lathe(K, [vx - vd + 0.9, y, z], [0, 1, 0], [[0, 0], [0.45, 0], [0.45, 1.6], [0, 1.6]], 6, [[200, 30, 30], [30, 90, 200], [240, 200, 40], [30, 160, 70], [240, 120, 20]][(r + k) % 5], 0); }
  RCS.face(K, [[vx - vd - 0.3, 3, v0 + 0.8], [vx - vd - 0.3, 3, v1 - 2.6], [vx - vd - 0.3, 17, v1 - 2.6], [vx - vd - 0.3, 17, v0 + 0.8]], [-1, 0, 0], [190, 205, 215], 20);
  K.box(vx - vd - 0.4, 7, v1 - 2.2, vx - vd, 15, v1 - 0.6, [30, 30, 32]);
  for (let k = 0; k < 6; k++) K.box(vx - vd - 0.6, 13.6 - k * 1.1, v1 - 1.8, vx - vd - 0.4, 14.2 - k * 1.1, v1 - 1.0, [200, 200, 196]);
  K.box(vx - vd - 0.5, 1.2, v0 + 1.2, vx - vd, 2.6, v1 - 3, [20, 20, 22]);
  RCS.paint(K, 'FIZZ', { R: [0, 1], N: [-1, 0], x: vx - vd, y: 17.4, z: (v0 + v1) / 2, h: 1.3, col: C.white, off: 0.05, wt: 1.2, slant: 0.2 });
  // the water cooler and a coffee maker on a cabinet
  K.box(-103.8, 0.3, -66.6, -99.8, 9.4, -62.6, [230, 230, 226]); RCS.lathe(K, [-101.8, 9.4, -64.6], [0, 1, 0], [[0, 0], [1.8, 0], [1.9, 4.8], [1.2, 5.8], [0.5, 6.2], [0, 6.2]], 12, [120, 170, 220], 20);
  K.box(-108.8, 0.3, -66.6, -104.4, 10, -62, [26, 26, 28]); K.box(-108.2, 10, -66.2, -105, 14, -64, [30, 30, 32]); RCS.lathe(K, [-106.6, 10.2, -63], [0, 1, 0], [[0, 0], [0.8, 0], [0.9, 1.6], [0, 1.6]], 8, C.white, 0);
};
// the yard fence's chain-link wire, both sides of each run (see-through between the wires, material 19); drawn with
// the inside, which casts no shadow (a solid shadow would be wrong for a fence)
RCS.fence = K => {
  const { X1, XE, ZF, ZB } = RCS, fx = XE - 0.8, fzF = ZF - 0.4, fzB = ZB + 0.4, col = [178, 182, 180];
  const run = (a, b, y0, y1, u0) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / l, 0, (b[0] - a[0]) / l], q = [[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]], uv = [[u0, y0], [u0 + l, y0], [u0 + l, y1], [u0, y1]];
    RCS.face(K, q, n, col, 19, null, uv); RCS.face(K, q, [-n[0], 0, -n[2]], col, 19, null, uv);
  };
  run([fx, fzB], [fx, fzF], 0.6, 24, 0); run([X1 + 0.8, fzB], [fx, fzB], 0.6, 24, 0);
  run([X1 + 2.6, fzF + 0.8], [fx - 1.4, fzF + 0.8], 1.6, 23.6, 0);
};

DEALER.DEF.stcharles = {
  name: 'River City Speed', neon: 'RIVER CITY SPEED', tag: 'ST. CHARLES', col: '#ff8a1f', at: [0.17, 0.205], main: true, reach: 1800,
  w: 270, d: 140, lot: 96, H: 58, wall: '#565b61', roof: '#b0b3b1',
  bay: { x: 52, w: 66, d: 120, h: 36 }, door: { x: -122 }, turn: { x: -101, z: 0, r: 26, y: 1.5 }, cam: [-70.5, 27, 67], fov: 58,
  pylon: [-96, 154], feature: 'gt3rs',
  // what is solid: the shed's walls (the shut doors and the storefront too) with the open bay left open, the
  // partition between the workshop and the showroom, the yard's fence and gate, the lifts, machines and the race car
  walls: [
    [-135, 70, 16, 70, 58], [88, 70, 89, 70, 58], [89, 70, 89, -70, 58], [89, -70, -135, -70, 58], [-135, -70, -135, 70, 58],
    [-67, 70, -67, -70, 58],
    [89, 70, 135, 70, 26], [135, 70, 135, -70, 26], [135, -70, 89, -70, 26],
    [-55, -47, -13, -47, 12], [-55, -41, -13, -41, 12], [-55, -35, -13, -35, 12],
    [-58, -64, -8, -64, 14], [-62, -48, -62, -38, 20], [84, -66, 84, -54, 30], [70, -66, 79, -66, 26],
  ],
  posts: [
    [-106, 154, 3.5, 106], [-86, 154, 3.5, 106], [-40, 163, 2, 50], [112, 163, 2, 50],
    [-65, 72.6, 1.6, 12], [-22.8, 72.6, 1.6, 12], [16, 72.6, 1.6, 12], [87, 72.6, 1.6, 12],
    [-62, -12, 2.5, 30], [-28, -12, 2.5, 30], [-62, 48, 2.5, 30], [-28, 48, 2.5, 30], [-20, 14, 2.8, 40], [12, 14, 2.8, 40],
    [6, -44, 6, 14], [52, -58, 8, 18], [70, -60, 4, 14], [23, -61, 5, 14], [37, -61, 4, 12], [14, -60, 3, 14], [-63, 59, 3, 20], [6, -21, 4, 18], [16.4, -6, 3, 12],
  ],
  slots: [[-92, 116, Math.PI / 2, 'rally'], [-66, 116, Math.PI / 2, 'muscle'], [-40, 116, Math.PI / 2, 'sports']],
  room: [1.0, 0.98, 0.95, 0.45],
  lights: [[-101, 44, 0, 120, [1.15, 1.0, 0.85]], [-90, 40, -50, 90, [1.05, 0.92, 0.78]], [52, 46, 20, 130, [0.95, 1.0, 1.08]], [-24, 46, 24, 130, [0.95, 1.0, 1.08]],
    [-10, 46, -46, 120, [1.0, 0.98, 0.95]], [-101, 29, 84, 80, [1.1, 0.9, 0.7]], [112, 40, 0, 90, [1.1, 0.82, 0.55]], [52, 34, 86, 90, [1.0, 0.95, 0.9]]],
  shell: K => RCS.shell(K), inside: K => RCS.inside(K),
};
