// ---------- car store: Manchester Auto Gallery, Manchester Road, West County ----------
// The county's car strip: a contemporary luxury and exotic car gallery. A glass box of a showroom with floor to
// ceiling glazing between very thin dark mullions, held in a white composite metal frame with crisp reveals; a
// white service wing beside it with the drive-through service reception lane; a thin white canopy cantilevered out
// over the entrance and the lane, cyan LED along its edge and downlights in its soffit; a tall white monolith by
// the road and a big facade sign, both in cyan neon (AUTO GALLERY). Inside: polished white floors, the turntable
// with its LED ring, a feature wall of backlit panels, sales desks, a lounge with a coffee bar under a mezzanine
// lounge behind glass, the glass-walled service write-up office, and through the lane the workshop: four-post and
// two-post lifts, an alignment rack, a wall of tool cabinets, tyre racks, hose reels, diagnostic carts and a
// parts window.
//
// The plan, in the building's own frame (x across the front, z toward the street, 10 units to a metre):
//   footprint x -130 to 130, z -75 to 75 (the front wall at z = 75), the forecourt from z = 75 to 161
//   showroom (glass box, 66 tall) x -130 to 18; its hall x -128 to -22, with the mezzanine along the left glass
//     (x -128 to -96, z -73 to 52, its floor at 26) and the entrance lobby x -22 to 16, z 24 to 73
//   service wing (white, 58 tall) x 18 to 130: the lane (the bay) x 18 to 84, z 75 to -58; the write-up office
//     x 86 to 130, z 24 to 75 (a glass corner); the workshop behind: the alignment rack and four-post lift
//     x -20 to 16, the two-post lift and tool cabinets x 86 to 128, the parts room behind them, tyre racks at the
//     end of the lane
//   the canopy x -38 to 130, out to z = 123, its soffit 41.5 to 43.5 up; the blade fin at x = 18
// Everything here is drawn from WCG's parts; the store's numbers are DEALER.DEF.westco at the end.
const WCG = {
  // colours: whites and near-blacks stay smooth paint under the city's materials (08a_surf.js guesses by colour)
  white: [236, 238, 239], white2: [226, 229, 231], steel: [224, 227, 230], dark: [34, 36, 40], dark2: [22, 24, 27],
  glass: [196, 214, 220], cyan: [47, 230, 255], ledW: [255, 250, 238], floor: [234, 236, 238], wood: [168, 128, 92],
  // ---- geometry: everything in the building's frame, turned into the kit's own (K.P) here ----
  // a direction in the building's frame, as K.P turns a point
  dir: (K, d) => [K.F * d[0], d[1], K.F * d[2]],
  // a flat quad facing n
  q(K, a, b, c, d, n, col, mat) { quadFacing(K.L, K.P(...a), K.P(...b), K.P(...c), K.P(...d), WCG.dir(K, n), K.c(col), mat || 0); K.top = Math.max(K.top, a[1], b[1], c[1], d[1]); },
  tri(K, a, b, c, n, col, mat) {
    const A = K.P(...a), B = K.P(...b), C = K.P(...c), N = WCG.dir(K, n);
    const g = [(B[1] - A[1]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[1] - A[1]), (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]), (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0])];
    if (g[0] * N[0] + g[1] * N[1] + g[2] * N[2] >= 0) K.L.tri(A, B, C, K.c(col), mat || 0); else K.L.tri(A, C, B, K.c(col), mat || 0);
  },
  // a box turned by a (radians; its own x toward (cos a, sin a)): middle cx, cz, half sizes hx, hz, from y0 to y1
  ob(K, cx, y0, cz, hx, y1, hz, a, col, mat, skip) {
    if (!a) { K.box(cx - hx, y0, cz - hz, cx + hx, y1, cz + hz, col, mat, skip); return; }
    const ca = Math.cos(a), sa = Math.sin(a), ex = [ca, 0, sa], ez = [-sa, 0, ca];
    const C = (sx, y, sz) => [cx + sx * hx * ca - sz * hz * sa, y, cz + sx * hx * sa + sz * hz * ca];
    const s = skip || '';
    if (!s.includes('t')) WCG.q(K, C(-1, y1, -1), C(1, y1, -1), C(1, y1, 1), C(-1, y1, 1), [0, 1, 0], col, mat);
    if (!s.includes('b')) WCG.q(K, C(-1, y0, -1), C(1, y0, -1), C(1, y0, 1), C(-1, y0, 1), [0, -1, 0], col, mat);
    WCG.q(K, C(1, y0, -1), C(1, y0, 1), C(1, y1, 1), C(1, y1, -1), ex, col, mat);
    WCG.q(K, C(-1, y0, -1), C(-1, y0, 1), C(-1, y1, 1), C(-1, y1, -1), [-ex[0], 0, -ex[2]], col, mat);
    WCG.q(K, C(-1, y0, 1), C(1, y0, 1), C(1, y1, 1), C(-1, y1, 1), ez, col, mat);
    WCG.q(K, C(-1, y0, -1), C(1, y0, -1), C(1, y1, -1), C(-1, y1, -1), [-ez[0], 0, -ez[2]], col, mat);
  },
  // a round tube from point A to B (building frame), radius r (or r0 at A and r1 at B), n sides, smooth; caps
  // closes its ends
  tube(K, A, B, r, col, n, mat, caps, r1) {
    const L = K.L, a = K.P(...A), b = K.P(...B), c = K.c(col);
    n = n || 10; const r0 = r, rb = r1 === undefined ? r : r1;
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, w = [d[0] / l, d[1] / l, d[2] / l];
    const s = Math.abs(w[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    let v1 = [w[1] * s[2] - w[2] * s[1], w[2] * s[0] - w[0] * s[2], w[0] * s[1] - w[1] * s[0]]; const l1 = Math.hypot(...v1); v1 = v1.map(q => q / l1);
    const v2 = [w[1] * v1[2] - w[2] * v1[1], w[2] * v1[0] - w[0] * v1[2], w[0] * v1[1] - w[1] * v1[0]];
    const k0 = L.n;
    for (let k = 0; k <= n; k++) {
      const an = k / n * TAU, o = [v1[0] * Math.cos(an) + v2[0] * Math.sin(an), v1[1] * Math.cos(an) + v2[1] * Math.sin(an), v1[2] * Math.cos(an) + v2[2] * Math.sin(an)];
      L.v(a[0] + o[0] * r0, a[1] + o[1] * r0, a[2] + o[2] * r0, o[0], o[1], o[2], c, mat || 0);
      L.v(b[0] + o[0] * rb, b[1] + o[1] * rb, b[2] + o[2] * rb, o[0], o[1], o[2], c, mat || 0);
    }
    // (which way round the quads go, from the first one's own normal against the outward direction)
    const f = L.f, p = i => [f[i * 11], f[i * 11 + 1], f[i * 11 + 2]], P0 = p(k0), P1 = p(k0 + 2), P2 = p(k0 + 3);
    const e1 = [P1[0] - P0[0], P1[1] - P0[1], P1[2] - P0[2]], e2 = [P2[0] - P0[0], P2[1] - P0[1], P2[2] - P0[2]];
    const g = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], cm = Math.cos(Math.PI / n), sm = Math.sin(Math.PI / n);
    const out = g[0] * (v1[0] * cm + v2[0] * sm) + g[1] * (v1[1] * cm + v2[1] * sm) + g[2] * (v1[2] * cm + v2[2] * sm) >= 0;
    for (let k = 0; k < n; k++) { const i = k0 + k * 2; if (out) { L.i3(i, i + 2, i + 3); L.i3(i, i + 3, i + 1); } else { L.i3(i, i + 3, i + 2); L.i3(i, i + 1, i + 3); } }
    if (caps) for (const [P, R, sg] of [[a, r0, -1], [b, rb, 1]]) {
      const kc = L.n; L.v(P[0], P[1], P[2], w[0] * sg, w[1] * sg, w[2] * sg, c, mat || 0);
      for (let k = 0; k <= n; k++) { const an = k / n * TAU, o = [v1[0] * Math.cos(an) + v2[0] * Math.sin(an), v1[1] * Math.cos(an) + v2[1] * Math.sin(an), v1[2] * Math.cos(an) + v2[2] * Math.sin(an)]; L.v(P[0] + o[0] * R, P[1] + o[1] * R, P[2] + o[2] * R, w[0] * sg, w[1] * sg, w[2] * sg, c, mat || 0); }
      for (let k = 0; k < n; k++) {
        const A0 = p(kc), A1 = p(kc + 1 + k), A2 = p(kc + 2 + k), h = (A1[1] - A0[1]) * (A2[2] - A0[2]) - (A1[2] - A0[2]) * (A2[1] - A0[1]), hy = (A1[2] - A0[2]) * (A2[0] - A0[0]) - (A1[0] - A0[0]) * (A2[2] - A0[2]), hz = (A1[0] - A0[0]) * (A2[1] - A0[1]) - (A1[1] - A0[1]) * (A2[0] - A0[0]);
        if (h * w[0] * sg + hy * w[1] * sg + hz * w[2] * sg >= 0) L.i3(kc, kc + 1 + k, kc + 2 + k); else L.i3(kc, kc + 2 + k, kc + 1 + k);
      }
    }
    K.top = Math.max(K.top, A[1], B[1]);
  },
  // a square-cut bar from A to B: hw across (toward side s, a direction) and ht the other way (a mullion, a
  // stroke of painted lettering, a handrail, a hose)
  bar(K, A, B, s, hw, ht, col, mat) {
    const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, w = d.map(q => q / l);
    const sd = s[0] * w[0] + s[1] * w[1] + s[2] * w[2]; let e1 = [s[0] - w[0] * sd, s[1] - w[1] * sd, s[2] - w[2] * sd]; const l1 = Math.hypot(...e1) || 1; e1 = e1.map(q => q / l1);
    const e2 = [w[1] * e1[2] - w[2] * e1[1], w[2] * e1[0] - w[0] * e1[2], w[0] * e1[1] - w[1] * e1[0]];
    const C = (P, a, b) => [P[0] + e1[0] * a * hw + e2[0] * b * ht, P[1] + e1[1] * a * hw + e2[1] * b * ht, P[2] + e1[2] * a * hw + e2[2] * b * ht];
    for (const [a1, b1, a2, b2, n] of [[1, 1, 1, -1, e1], [-1, 1, -1, -1, e1.map(q => -q)], [1, 1, -1, 1, e2], [1, -1, -1, -1, e2.map(q => -q)]]) WCG.q(K, C(A, a1, b1), C(A, a2, b2), C(B, a2, b2), C(B, a1, b1), n, col, mat);
    WCG.q(K, C(A, 1, 1), C(A, -1, 1), C(A, -1, -1), C(A, 1, -1), w.map(q => -q), col, mat);
    WCG.q(K, C(B, 1, 1), C(B, -1, 1), C(B, -1, -1), C(B, 1, -1), w, col, mat);
  },
  // a flat ring (inner radius r0, outer r1; r0 0 a disc) at height y, facing up (or down)
  disc(K, cx, y, cz, r0, r1, n, col, mat, down) {
    const P = (r, k) => [cx + Math.cos(k / n * TAU) * r, y, cz + Math.sin(k / n * TAU) * r], N = [0, down ? -1 : 1, 0];
    for (let k = 0; k < n; k++) {
      if (r0 > 0) WCG.q(K, P(r0, k), P(r1, k), P(r1, k + 1), P(r0, k + 1), N, col, mat);
      else WCG.tri(K, [cx, y, cz], P(r1, k), P(r1, k + 1), N, col, mat);
    }
  },
  // the side of a round step: a band round a circle from y0 to y1 (facing out, or in)
  band(K, cx, cz, r, y0, y1, n, col, mat, inward) {
    for (let k = 0; k < n; k++) {
      const a0 = k / n * TAU, a1 = (k + 1) / n * TAU, am = (a0 + a1) / 2, sg = inward ? -1 : 1;
      WCG.q(K, [cx + Math.cos(a0) * r, y0, cz + Math.sin(a0) * r], [cx + Math.cos(a1) * r, y0, cz + Math.sin(a1) * r], [cx + Math.cos(a1) * r, y1, cz + Math.sin(a1) * r], [cx + Math.cos(a0) * r, y1, cz + Math.sin(a0) * r], [Math.cos(am) * sg, 0, Math.sin(am) * sg], col, mat);
    }
  },
  // a local frame at (ox, oz) turned by a, for modelling furniture and machines in their own coordinates (x across
  // the thing, z toward its front): box, cyl (upright), tube, bar and ball, all in the local frame
  at(K, ox, oz, a) {
    const ca = Math.cos(a || 0), sa = Math.sin(a || 0), X = (x, z) => [ox + x * ca - z * sa, oz + x * sa + z * ca];
    const p = (x, y, z) => { const q = X(x, z); return [q[0], y, q[1]]; }, d = (x, y, z) => [x * ca - z * sa, y, x * sa + z * ca];
    return {
      p, d,
      box: (x0, y0, z0, x1, y1, z1, c, m, sk) => { const q = X((x0 + x1) / 2, (z0 + z1) / 2); WCG.ob(K, q[0], Math.min(y0, y1), q[1], Math.abs(x1 - x0) / 2, Math.max(y0, y1), Math.abs(z1 - z0) / 2, a || 0, c, m, sk); },
      cyl: (x, y, z, r, h, c, n, m) => { const q = X(x, z); K.cyl(q[0], y, q[1], r, h, c, n || 12, m); },
      tube: (A, B, r, c, n, m, caps, r1) => WCG.tube(K, p(...A), p(...B), r, c, n, m, caps, r1),
      bar: (A, B, s, hw, ht, c, m) => WCG.bar(K, p(...A), p(...B), d(...s), hw, ht, c, m),
      ball: (x, y, z, rx, ry, rz, c, m) => { const q = X(x, z); K.L.ball(...K.P(q[0], y, q[1]), rx, ry, rz, K.c(c), m || 0); K.top = Math.max(K.top, y + ry); },
      q: (A, B, C, D, n, c, m) => WCG.q(K, p(...A), p(...B), p(...C), p(...D), d(...n), c, m),
      disc: (x, y, z, r0, r1, n, c, m, down) => { const q = X(x, z); WCG.disc(K, q[0], y, q[1], r0, r1, n, c, m, down); },
    };
  },
  // ---- lettering: the neon glyphs (NEON3.G) along any direction ----
  // str centred on (x, y, z) (its foot at y), h tall, its right along R and its up along U (unit vectors in the
  // building's frame); stack puts the letters one under another, top to bottom, `gap` between them. Each stroke
  // goes to draw(a, b)
  glyphs(str, o, draw) {
    const h = o.h, s = h / 6, R = o.R || [1, 0, 0], U = o.U || [0, 1, 0];
    const at = (u, v) => [o.x + R[0] * u + U[0] * v, o.y + R[1] * u + U[1] * v, o.z + R[2] * u + U[2] * v];
    if (o.stack) {
      const pitch = h + (o.gap === undefined ? h * 0.3 : o.gap);
      for (let i = 0; i < str.length; i++) {
        const g = NEON3.G[str[i].toUpperCase()]; if (!g) continue;
        const ox = -2 * s, oy = -(i + 1) * pitch + (o.gap === undefined ? h * 0.3 : o.gap);
        for (const line of g) for (let k = 0; k + 1 < line.length; k++) draw(at(ox + line[k][0] * s, oy + line[k][1] * s), at(ox + line[k + 1][0] * s, oy + line[k + 1][1] * s));
      }
      return;
    }
    const wd = NEON3.width(str, h), x0 = -wd / 2;
    for (let i = 0; i < str.length; i++) {
      const g = NEON3.G[str[i].toUpperCase()]; if (!g) continue;
      const ox = x0 + i * 5.6 * s;
      for (const line of g) for (let k = 0; k + 1 < line.length; k++) draw(at(ox + line[k][0] * s, line[k][1] * s), at(ox + line[k + 1][0] * s, line[k + 1][1] * s));
    }
  },
  // neon tubes along the glyphs (material 21)
  neon(K, str, o) { const r = o.r || Math.max(0.3, o.h * 0.05), c = o.col || WCG.cyan; WCG.glyphs(str, o, (a, b) => NEON3.tube(K, a, b, r, c)); },
  // flat lettering (paint, a vinyl, steel letters): each stroke a thin bar lying on the face whose normal is N
  paint(K, str, o) {
    const w = o.w || o.h * 0.07, t = o.t || 0.08, N = o.N || [0, 0, 1], c = o.col || WCG.dark;
    WCG.glyphs(str, o, (a, b) => WCG.bar(K, a, b, N, t, w, c, o.mat || 0));
  },
  // ---- cars on show: the game's own models, standing still ----
  // A car type's model, built the way the game builds it (buildBlockyCar for an exotic, else buildCarMesh) but
  // handed back unuploaded (their raw option), kept per type while the inside is built (cars)
  cars: null,
  model(type) {
    WCG.cars = WCG.cars || {};
    if (WCG.cars[type]) return WCG.cars[type];
    return (WCG.cars[type] = EXO[type] ? buildBlockyCar(type, true) : buildCarMesh(type, true));
  },
  // copies a car into the model at (x, y, z), its nose toward a (0 along +x), in paint col (stripe its second
  // colour). Its wheels stand still (no part kinds), the paint is glossy (material 3, which the inside draws as a
  // shiny colour catching the sky), its lamps are plain lenses so they never light up
  car(K, type, x, y, z, a, col, stripe) {
    const src = WCG.model(type); if (!src) return;
    const L = K.L, f = src.f, bb = src.b, u = src.u, ca = Math.cos(a), sa = Math.sin(a), base = L.n;
    const paint = K.c(col), str = K.c(stripe || [236, 236, 232]), c = [0, 0, 0];
    for (let i = 0; i < src.n; i++) {
      const o = i * 11, ob = o * 4, lx = f[o], ly = f[o + 1], lz = f[o + 2], nx = bb[ob + 12] / 127, ny = bb[ob + 13] / 127, nz = bb[ob + 14] / 127;
      let m = u[ob + 19]; c[0] = u[ob + 16]; c[1] = u[ob + 17]; c[2] = u[ob + 18];
      let cc = c;
      if (m === 4) { m = 3; cc = paint; } else if (m === 12) { m = 3; cc = str; }
      else if (m === 5) { m = 3; cc = [228, 232, 236]; } else if (m === 6) { m = 3; cc = [130, 14, 16]; }
      else if (m === 7 || m === 8 || m === 16 || m === 2) m = 0;
      const P = K.P(x + lx * ca - lz * sa, y + ly, z + lx * sa + lz * ca), N = WCG.dir(K, [nx * ca - nz * sa, ny, nx * sa + nz * ca]);
      L.v(P[0], P[1], P[2], N[0], N[1], N[2], cc, m);
    }
    for (let k = 0; k < src.ni; k++) { if (L.ni + 1 > L.idx.length) { const g = new Uint32Array(L.idx.length * 2); g.set(L.idx); L.idx = g; } L.idx[L.ni++] = base + src.idx[k]; }
    K.top = Math.max(K.top, y + 14);
  },
  // ---- the outside: walls ----
  // a glass curtain wall in the plane z = at (axis 'z', running along x) or x = at (axis 'x', running along z),
  // facing n (+1 or -1): glass panes (material 20, see-through) between thin dark mullions at us (positions along
  // it) and transoms at ys (heights), a dark sill under it. open: [[u0, u1, top], ...] left without glass (doors)
  curtain(K, axis, at, n, us, ys, open) {
    const P = axis === 'z' ? (u, y, o) => [u, y, at + n * o] : (u, y, o) => [at + n * o, y, u], N = axis === 'z' ? [0, 0, n] : [n, 0, 0];
    const y0 = ys[0], y1 = ys[ys.length - 1], u0 = us[0], u1 = us[us.length - 1];
    for (let i = 0; i + 1 < us.length; i++) for (let j = 0; j + 1 < ys.length; j++) {
      const um = (us[i] + us[i + 1]) / 2;
      if (open && open.some(r => um > r[0] && um < r[1] && ys[j] < r[2])) continue;
      WCG.q(K, P(us[i], ys[j], 0), P(us[i + 1], ys[j], 0), P(us[i + 1], ys[j + 1], 0), P(us[i], ys[j + 1], 0), N, WCG.glass, 20);
    }
    // the mullions: a slim dark cap on the outside, a deeper fin behind the glass; the transoms the same way across
    for (const u of us) { WCG.bar(K, P(u, y0, 0.3), P(u, y1, 0.3), N, 0.3, 0.32, WCG.dark); WCG.bar(K, P(u, y0, -1.3), P(u, y1, -1.3), N, 1.2, 0.42, WCG.dark2); }
    for (const y of ys.slice(1, -1)) { WCG.bar(K, P(u0, y, 0.3), P(u1, y, 0.3), N, 0.3, 0.32, WCG.dark); WCG.bar(K, P(u0, y, -1.1), P(u1, y, -1.1), N, 1.0, 0.4, WCG.dark2); }
    // the sill: a dark channel the glass stands in, and the head where it meets the frame
    WCG.bar(K, P(u0, y0 + 0.6, 0), P(u1, y0 + 0.6, 0), N, 1.4, 0.6, WCG.dark2);
    WCG.bar(K, P(u0, y1 - 0.4, -0.3), P(u1, y1 - 0.4, -0.3), N, 1.1, 0.4, WCG.dark2);
  },
  // white composite metal cladding on a plane (as curtain's axis, at, n), from u0 to u1 and y0 to y1: nu by nv
  // panels standing 0.7 proud of a dark backing, with 0.5 wide reveals between them
  clad(K, axis, at, n, u0, u1, y0, y1, nu, nv, col) {
    const P = axis === 'z' ? (u, y, o) => [u, y, at + n * o] : (u, y, o) => [at + n * o, y, u], N = axis === 'z' ? [0, 0, n] : [n, 0, 0];
    WCG.q(K, P(u0, y0, 0), P(u1, y0, 0), P(u1, y1, 0), P(u0, y1, 0), N, [44, 46, 50], 0);
    const g = 0.25, du = (u1 - u0) / nu, dv = (y1 - y0) / nv, c = col || WCG.white;
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const a = P(u0 + i * du + (i ? g : 0), y0 + j * dv + (j ? g : 0), 0), b = P(u0 + (i + 1) * du - (i < nu - 1 ? g : 0), y0 + (j + 1) * dv - (j < nv - 1 ? g : 0), 0.7);
      K.box(Math.min(a[0], b[0]), a[1], Math.min(a[2], b[2]), Math.max(a[0], b[0]), b[1], Math.max(a[2], b[2]), (i * 7 + j * 3) % 5 ? c : shadeRGB(c, 0.985));
    }
  },
  // the showroom's white frame: a deep fascia band round its top (front, left and back), 4 out from the glass, its
  // front and left faces holding the black glass sign bands with the neon; copings on top; downlights in its soffit
  frame(K) {
    const W = WCG.white, x0 = -134, x1 = 16.5, zf = 79, zb = -79;
    // front: bottom and top rails, the ends, the black band set back between them
    K.box(x0, 46, 71, x1, 49.5, zf, W); K.box(x0, 62.5, 71, x1, 66, zf, W);
    K.box(x0, 49.5, 71, -126, 62.5, zf, W); K.box(8, 49.5, 71, x1, 62.5, zf, W);
    K.box(-126, 49.5, 71, 8, 62.5, zf - 1.2, WCG.dark2, 0, 'b');
    // left side, wrapping the corner, its own sign band
    K.box(x0, 46, zb, -126, 49.5, 71, W); K.box(x0, 62.5, zb, -126, 66, 71, W);
    K.box(x0, 49.5, zb, -126, 62.5, -66, W);
    K.box(x0 + 1.2, 49.5, -66, -126, 62.5, 71, WCG.dark2, 0, 'b');
    // back, and the showroom's side over the service wing's roof
    K.box(-126, 46, zb, x1, 66, -71, W); K.box(10, 56, -71, x1, 66, 71, W);
    // copings: a hair wider, a shade greyer
    for (const [a, b, c, d] of [[x0 - 0.4, 71, x1 + 0.2, zf + 0.4], [x0 - 0.4, zb - 0.4, -126, 71], [-126, zb - 0.4, x1 + 0.2, -71], [10, -71, x1 + 0.2, 71]]) K.box(a, 66, b, c, 66.7, d, WCG.white2);
    // reveals: dark joints between the fascia's panels
    for (let x = -110; x < 8; x += 24) { K.box(x - 0.25, 46, zf - 0.05, x + 0.25, 49.5, zf + 0.06, WCG.dark); K.box(x - 0.25, 62.5, zf - 0.05, x + 0.25, 66, zf + 0.06, WCG.dark); }
    for (let z = -60; z < 71; z += 24) { K.box(x0 - 0.06, 46, z - 0.25, x0 + 0.05, 49.5, z + 0.25, WCG.dark); K.box(x0 - 0.06, 62.5, z - 0.25, x0 + 0.05, 66, z + 0.25, WCG.dark); }
    // the soffit under the frame: white, and a line of small downlights washing the glass
    for (let x = -128; x < 12; x += 9.25) WCG.disc(K, x, 45.95, 77, 0, 0.9, 8, WCG.ledW, 16, true);
    for (let z = -72; z < 72; z += 9) WCG.disc(K, -132, 45.95, z, 0, 0.9, 8, WCG.ledW, 16, true);
    // the roof inside the frame
    K.cap(K.rect((x1 + 126) / 2, 71, (x1 - 126) / 2, 0), 64, [188, 190, 192]);
  },
  // the walls: the showroom's glass, the service wing's white panels, its bay and the write-up office's glass corner
  walls(K) {
    // the showroom: twelve bays across the front, twelve down the left side, a transom at the mezzanine's floor
    const fu = Array.from({ length: 13 }, (_, k) => -130 + k * 148 / 12), su = Array.from({ length: 13 }, (_, k) => -75 + k * 150 / 12);
    WCG.curtain(K, 'z', 75, 1, fu, [0.3, 26, 46], [[-6.7, 5.7, 26]]);
    WCG.curtain(K, 'x', -130, -1, su, [0.3, 26, 46]);
    // (the corner: one slim dark post where the two glass walls meet)
    K.box(-130.6, 0, 74.4, -129.4, 46, 75.6, WCG.dark);
    // the showroom's back: panels
    WCG.clad(K, 'z', -75, -1, -130, 18, 0.3, 46, 11, 4);
    // the blade fin between the volumes, through the canopy, a cyan line of LED up its edge
    K.box(16.5, 0, 66, 19.5, 74, 82, WCG.white);
    K.box(17.4, 4, 82, 18.6, 70, 82.5, WCG.dark2); NEON3.tube(K, [18, 5, 82.55], [18, 69, 82.55], 0.32, WCG.cyan);
    K.box(16.2, 74, 65.7, 19.8, 74.6, 82.3, WCG.white2);
    // the service wing: its front over the bay and the office, the bay's jambs and head, the glass corner office
    WCG.clad(K, 'z', 75, 1, 19.5, 84, 38, 58, 5, 2);
    WCG.clad(K, 'z', 75, 1, 84, 130, 40, 58, 4, 2);
    K.box(84, 0, 71, 86, 38.6, 75.8, WCG.white); K.box(19.5, 37.2, 71, 86, 38.6, 75.8, WCG.white2);
    K.box(19.5, 36.6, 74.6, 84, 37.2, 75.4, WCG.dark2);
    const ou = [86, 97, 108, 119, 130], ru = [24, 36.75, 49.5, 62.25, 75];
    WCG.curtain(K, 'z', 75, 1, ou, [0.3, 40]); WCG.curtain(K, 'x', 130, 1, ru, [0.3, 40]);
    K.box(129.4, 0, 74.4, 130.6, 40, 75.6, WCG.dark);
    K.box(84, 39.4, 74, 130.6, 40.6, 76, WCG.dark2); K.box(129, 39.4, 24, 131, 40.6, 76, WCG.dark2);
    WCG.clad(K, 'x', 130, 1, 24, 75, 40, 58, 4, 2);
    // the workshop's side: panels round a ribbon of clerestory glass, a steel door with its own little canopy
    WCG.clad(K, 'x', 130, 1, -75, 24, 0.3, 30, 7, 3); WCG.clad(K, 'x', 130, 1, -75, 24, 42, 58, 7, 2);
    WCG.curtain(K, 'x', 130, 1, [-75, -61, -47, -33, -19, -5, 9, 24], [30, 42]);
    K.box(130.4, 0, 2, 131, 22, 14, WCG.dark); K.box(131, 11, 3, 131.3, 12, 4.5, WCG.steel);
    K.box(130, 23, 0, 135, 24, 16, WCG.white2); K.box(134.6, 22.4, 0, 135, 23, 16, WCG.dark);
    // the service wing's back (its doors and fittings are WCG.back's)
    WCG.clad(K, 'z', -75, -1, 16.5, 130, 0.3, 58, 8, 5);
    // its parapet and roof
    K.box(19.5, 56, 71, 130.6, 58.6, 75.8, WCG.white); K.box(128.5, 56, -75.8, 130.6, 58.6, 75.8, WCG.white);
    K.box(16.5, 56, -75.8, 130.6, 58.6, -73.5, WCG.white);
    for (const [a, b, c, d] of [[19.5, 75.8, 130.6, 76.2], [130.6, -75.8, 131, 76.2], [16.5, -76.2, 131, -75.8]]) K.box(a, 58.6, b, c, 59, d, WCG.white2);
    K.cap(K.rect(56, 73, 72.5, 0), 56, [184, 186, 188]);
  },
  // ---- the canopy: a thin white wedge cantilevered 48 out from the front over the entrance and the lane ----
  // its soffit rises from 41.5 at the wall to 43.5 at the tip, its top falls from 48.5 to 45.2: a knife edge
  cy0: z => 41.5 + (z - 75) / 48 * 2, cy1: z => 48.5 - (z - 75) / 48 * 3.3,
  canopy(K) {
    const x0 = -38, x1 = 130, z0 = 75, z1 = 123, W = WCG.white, a = WCG.cy0, b = WCG.cy1;
    WCG.q(K, [x0, b(z0), z0], [x1, b(z0), z0], [x1, b(z1), z1], [x0, b(z1), z1], [0, 1, 0.07], [214, 217, 219]);
    WCG.q(K, [x0, a(z0), z0], [x1, a(z0), z0], [x1, a(z1), z1], [x0, a(z1), z1], [0, -1, 0.04], W);
    WCG.q(K, [x0, a(z1), z1], [x1, a(z1), z1], [x1, b(z1), z1], [x0, b(z1), z1], [0, 0, 1], W);
    for (const [x, n] of [[x0, -1], [x1, 1]]) WCG.q(K, [x, a(z0), z0], [x, a(z1), z1], [x, b(z1), z1], [x, b(z0), z0], [n, 0, 0], W);
    // a shadow gap where it meets the wall, and the soffit's panel joints
    K.box(x0, a(z0) - 0.1, z0, x1, b(z0), z0 + 0.6, WCG.dark2);
    for (let x = x0 + 21; x < x1 - 4; x += 21) WCG.q(K, [x - 0.2, a(z0) - 0.04, z0], [x + 0.2, a(z0) - 0.04, z0], [x + 0.2, a(z1) - 0.04, z1], [x - 0.2, a(z1) - 0.04, z1], [0, -1, 0], [150, 154, 158]);
    // recessed downlights in the soffit: a dark trim ring round a lit lens
    for (let x = x0 + 10.5; x < x1 - 4; x += 10.5) for (let z = 82; z < z1 - 3; z += 11) {
      const y = a(z) - 0.12; WCG.disc(K, x, y, z, 1.15, 1.7, 10, [70, 74, 80], 0, true); WCG.disc(K, x, y + 0.05, z, 0, 1.15, 10, WCG.ledW, 16, true);
    }
    // the LED strip along its edges (cyan), and a white strip set into the soffit just behind the tip
    const ym = (a(z1) + b(z1)) / 2;
    NEON3.tube(K, [x0, ym, z1 + 0.25], [x1, ym, z1 + 0.25], 0.3, WCG.cyan);
    for (const x of [x0 - 0.25, x1 + 0.25]) NEON3.tube(K, [x, (a(z0) + b(z0)) / 2, z0 + 0.6], [x, ym, z1], 0.3, WCG.cyan);
    WCG.q(K, [x0 + 2, a(z1 - 3) - 0.05, z1 - 3.4], [x1 - 2, a(z1 - 3) - 0.05, z1 - 3.4], [x1 - 2, a(z1 - 3) - 0.05, z1 - 2.6], [x0 + 2, a(z1 - 3) - 0.05, z1 - 2.6], [0, -1, 0], WCG.ledW, 16);
    // a slim scupper at its back corner and the downpipe hidden in the fin's edge
    K.box(126, b(z0) - 0.3, 75, 129.5, b(z0) + 0.4, 77, WCG.dark2);
  },
  // ---- signs ----
  signs(K) {
    // the facade's AUTO GALLERY: big cyan neon on the black glass bands, on the front and round the left side
    WCG.neon(K, 'AUTO GALLERY', { x: -59, y: 51.2, z: 78.35, h: 9.6, r: 0.5 });
    WCG.neon(K, 'AUTO GALLERY', { x: -133.35, y: 51.2, z: 2.5, h: 9.6, r: 0.5, R: [0, 0, 1] });
    // (thin white lines of light above and under each band)
    for (const y of [49.9, 62.1]) { NEON3.tube(K, [-124, y, 78.1], [6, y, 78.1], 0.16, [230, 246, 255]); NEON3.tube(K, [-133.1, y, -64], [-133.1, y, 69], 0.16, [230, 246, 255]); }
    // SERVICE over the lane, on a dark band above the canopy
    K.box(26, 49.6, 75.6, 76, 56.6, 76.6, WCG.dark2);
    WCG.neon(K, 'SERVICE', { x: 51, y: 50.6, z: 76.95, h: 5.4, r: 0.34 });
    // steel lettering on the office's panels (SERVICE RECEPTION) and the street number on the fin
    WCG.paint(K, 'SERVICE RECEPTION', { x: 107, y: 46.2, z: 75.85, h: 2.6, col: WCG.dark, t: 0.1 });
    WCG.paint(K, 'CLEARANCE 12 FT', { x: 51, y: 39.3, z: 75.85, h: 1.3, col: WCG.dark, t: 0.06 });
    WCG.paint(K, '14450', { x: 16.45, y: 30, z: 74, h: 3, R: [0, 0, 1], N: [-1, 0, 0], col: WCG.dark2, t: 0.08 });
    // the monolith by the road
    WCG.pylon(K, -118, 148);
  },
  // a tall white monolith: a dark granite base, black glass panels front and back with AUTO GALLERY stacked down
  // them in cyan neon, framed by lines of light, a lit groove up each side, uplights in the base
  pylon(K, px, pz) {
    const x0 = px - 10.5, x1 = px + 10.5, z0 = pz - 3.5, z1 = pz + 3.5, top = 118;
    K.box(x0 - 1.5, 0, z0 - 2.5, x1 + 1.5, 3, z1 + 2.5, [38, 38, 42]);
    K.box(x0 - 1.8, 3, z0 - 2.8, x1 + 1.8, 3.4, z1 + 2.8, [52, 52, 56]);
    K.box(x0, 3.4, z0, x1, top, z1, WCG.white);
    K.box(x0 - 0.3, top, z0 - 0.3, x1 + 0.3, top + 0.8, z1 + 0.3, WCG.white2);
    for (const [zf, n] of [[z1, 1], [z0, -1]]) {
      const zp = zf + n * 0.15, zn = zf + n * 0.6;
      K.box(px - 7.5, 8, Math.min(zf, zp), px + 7.5, 113, Math.max(zf, zp), WCG.dark2);
      const R = [n, 0, 0];
      WCG.neon(K, 'AUTO', { x: px, y: 111.5, z: zn, h: 7.2, r: 0.42, R, stack: true, gap: 1.5 });
      WCG.neon(K, 'GALLERY', { x: px, y: 73.4, z: zn, h: 7.2, r: 0.42, R, stack: true, gap: 1.5 });
      for (const x of [px - 6.6, px + 6.6]) NEON3.tube(K, [x, 9, zp + n * 0.2], [x, 112, zp + n * 0.2], 0.2, WCG.cyan);
      NEON3.tube(K, [px - 6.6, 76.4, zp + n * 0.2], [px + 6.6, 76.4, zp + n * 0.2], 0.2, WCG.cyan);
      // uplights in the base, washing the face
      for (const x of [px - 5, px + 5]) { K.box(x - 1.2, 3, zf + n * 1.2 - 0.6, x + 1.2, 3.8, zf + n * 1.2 + 0.6, [30, 30, 34]); K.box(x - 0.8, 3.8, zf + n * 1.2 - 0.3, x + 0.8, 3.9, zf + n * 1.2 + 0.3, WCG.ledW, 16); }
      WCG.paint(K, '14450', { x: px, y: 0.9, z: zf + n * 2.56, h: 1.4, R, N: [0, 0, n], col: [210, 212, 214], t: 0.06 });
    }
    for (const x of [x0, x1]) { const s = x < px ? -1 : 1; K.box(x + s * -0.6, 6, pz - 0.6, x + s * 0.05, 114, pz + 0.6, WCG.dark2); NEON3.tube(K, [x + s * 0.1, 7, pz], [x + s * 0.1, 113, pz], 0.22, WCG.cyan); }
  },
  // ---- the entrance: frameless sliding doors in a steel portal under the canopy ----
  entry(K) {
    const x0 = -6.7, x1 = 5.7, z = 75, S = WCG.steel;
    // the portal: a steel frame standing 2.4 proud of the glass, a lit strip in its head
    K.box(x0 - 1.6, 0, z - 0.5, x0, 28.5, z + 2.4, S); K.box(x1, 0, z - 0.5, x1 + 1.6, 28.5, z + 2.4, S);
    K.box(x0 - 1.6, 26, z - 0.5, x1 + 1.6, 28.5, z + 2.4, S);
    K.box(x0, 25.9, z + 0.6, x1, 26, z + 2, WCG.ledW, 16);
    // the operator's housing and the motion sensor
    K.box(x0, 23, z - 1.6, x1, 26, z - 0.1, WCG.dark); K.box(-1.2, 22.4, z - 0.9, 0.2, 23, z - 0.3, [20, 20, 22]);
    // two glass leaves in slim dark frames, long steel pulls, the threshold and a mat
    const xm = (x0 + x1) / 2;
    for (const [a, b] of [[x0, xm - 0.15], [xm + 0.15, x1]]) {
      WCG.q(K, [a, 0.4, z - 0.4], [b, 0.4, z - 0.4], [b, 23, z - 0.4], [a, 23, z - 0.4], [0, 0, 1], WCG.glass, 20);
      for (const x of [a, b]) K.box(x - 0.25, 0.4, z - 0.6, x + 0.25, 23, z - 0.2, WCG.dark);
      K.box(a, 0.4, z - 0.6, b, 1.4, z - 0.2, WCG.dark); K.box(a, 22.3, z - 0.6, b, 23, z - 0.2, WCG.dark);
      const xp = a < xm ? b - 1.2 : a + 1.2;
      WCG.tube(K, [xp, 7, z + 0.6], [xp, 17, z + 0.6], 0.32, S, 8, 0, true);
      for (const y of [7.5, 16.5]) WCG.tube(K, [xp, y, z - 0.2], [xp, y, z + 0.6], 0.15, S, 6);
    }
    K.box(x0, 0, z - 1, x1, 0.45, z + 1.2, [180, 184, 188]);
    // the store's hours in small white letters on the glass beside the door
    WCG.paint(K, 'OPEN', { x: x1 + 4.6, y: 13, z: z + 0.05, h: 1.4, col: [240, 242, 244], t: 0.03 });
    WCG.paint(K, 'MON SAT', { x: x1 + 4.6, y: 11, z: z + 0.05, h: 0.9, col: [240, 242, 244], t: 0.03 });
    WCG.paint(K, '9 8', { x: x1 + 4.6, y: 9.6, z: z + 0.05, h: 0.9, col: [240, 242, 244], t: 0.03 });
  },
  // ---- the forecourt: paving, the lane in, markings ----
  court(K) {
    const y0 = 0.25, J = [196, 198, 200];
    // large concrete pavers over the whole forecourt, a paler band along the showroom's glass
    K.box(-130, 0, 75, 130, y0, 160.5, [204, 206, 207]);
    K.box(-130, y0, 75.6, 18, y0 + 0.02, 90, [222, 223, 224]);
    for (let x = -118; x < 130; x += 12) if (x < 16 || x > 88) K.box(x - 0.15, y0, 75.6, x + 0.15, y0 + 0.04, 160.4, J);
    for (let z = 90; z < 160; z += 12) { K.box(-130, y0, z - 0.15, 16, y0 + 0.04, z + 0.15, J); K.box(88, y0, z - 0.15, 130, y0 + 0.04, z + 0.15, J); }
    // the service lane: dark asphalt from the street to the bay, white edge lines, cyan bands outside them, arrows
    K.box(17, y0, 75, 87, 0.32, 160.5, [70, 72, 76]);
    for (const x of [20, 82]) K.box(x - 0.6, 0.32, 76, x + 0.6, 0.36, 160, [236, 236, 232]);
    for (const x of [18.2, 83.8]) K.box(x - 0.9, 0.32, 76, x + 0.9, 0.35, 160, WCG.cyan);
    for (const z of [146, 108]) {
      K.box(49.5, 0.32, z - 4, 52.5, 0.36, z + 10, [236, 236, 232]);
      WCG.q(K, [44, 0.36, z - 4], [58, 0.36, z - 4], [51, 0.36, z - 12], [51, 0.36, z - 12], [0, 1, 0], [236, 236, 232]);
    }
    WCG.paint(K, 'SERVICE', { x: 51, y: 0.33, z: 132, h: 7, R: [1, 0, 0], U: [0, 0, -1], N: [0, 1, 0], col: [236, 236, 232], t: 0.03, w: 0.55 });
    // a zebra crossing in front of the bay, from the showroom's walk to the office, and a trench drain at the street
    for (let x = 22; x < 82; x += 5) K.box(x, 0.32, 80, x + 2.6, 0.37, 90, [236, 236, 232]);
    K.box(17, 0.32, 152, 87, 0.38, 154, [40, 42, 44]); for (let x = 18; x < 87; x += 1.4) K.box(x, 0.38, 152, x + 0.5, 0.42, 154, [90, 92, 96]);
    // stalls: two for cars on show beside the lane, two EV bays (green, with their wheel stops) by the office
    for (const x of [-47, -21, 5]) K.box(x - 0.4, y0, 94, x + 0.4, y0 + 0.06, 138, [236, 236, 232]);
    for (const [x0, x1] of [[86.5, 107.5], [108.5, 129.5]]) {
      K.box(x0, y0, 94, x1, y0 + 0.05, 140, [52, 150, 104]);
      WCG.paint(K, 'EV', { x: (x0 + x1) / 2, y: y0 + 0.06, z: 112, h: 6, R: [1, 0, 0], U: [0, 0, -1], N: [0, 1, 0], col: [236, 240, 236], t: 0.03, w: 0.5 });
      K.box((x0 + x1) / 2 - 6, y0, 96, (x0 + x1) / 2 + 6, 1.6, 98.4, [176, 178, 176]);
    }
    for (const x of [86, 108, 130]) K.box(x - 0.4, y0, 94, x + 0.4, y0 + 0.07, 140, [236, 236, 232]);
  },
  // ---- the plinth: a car on show on a raised white disc with a ring of cyan light ----
  plinth(K, x, z) {
    K.cyl(x, 0, z, 25, 1.3, [40, 42, 46], 40); WCG.band(K, x, z, 24.2, 1.3, 1.6, 40, WCG.cyan, 21);
    K.cyl(x, 1.6, z, 23.8, 1.4, WCG.white, 40);
    WCG.disc(K, x, 3.02, z, 21.5, 22.2, 40, [150, 156, 162], 0);
    // a little steel lectern with the car's card, and uplights round the foot
    const T = WCG.at(K, x + 18, z + 22, -0.7);
    T.box(-1.2, 0, -0.6, 1.2, 0.4, 0.6, [40, 42, 46]); T.tube([0, 0.4, 0], [0, 9, 0], 0.35, WCG.steel, 8);
    T.box(-3, 9, -0.5, 3, 12.5, 0.5, WCG.dark2); T.box(-2.6, 9.4, 0.5, 2.6, 12.1, 0.56, WCG.white, 16);
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + 0.3, px = x + Math.cos(a) * 27.5, pz = z + Math.sin(a) * 27.5; K.box(px - 1, 0, pz - 1, px + 1, 1.1, pz + 1, [30, 30, 34]); K.box(px - 0.6, 1.1, pz - 0.6, px + 0.6, 1.15, pz + 0.6, WCG.ledW, 16); }
  },
  // ---- landscaping ----
  // a random number from a seed, the same on every load
  rnd: k => { const v = Math.sin(k * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); },
  // a clump of ornamental grass: blades fanning up and out from a crown, tan to green, some with seed heads
  grass(K, x, y, z, h, k) {
    const n = 9, R = WCG.rnd;
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + R(k + i) * 0.7, lean = 0.25 + R(k * 3 + i) * 0.45, hh = h * (0.75 + R(k * 7 + i) * 0.4);
      const tx = x + Math.cos(a) * lean * hh * 0.6, tz = z + Math.sin(a) * lean * hh * 0.6, w = 0.45, px = -Math.sin(a) * w, pz = Math.cos(a) * w;
      const c = R(k * 5 + i) > 0.5 ? [150, 156, 96] : [116, 140, 82], ct = R(k + i * 2) > 0.6 ? [214, 196, 150] : shadeRGB(c, 1.15);
      WCG.tri(K, [x + px, y, z + pz], [x - px, y, z - pz], [tx, y + hh, tz], [Math.cos(a), 0.4, Math.sin(a)], c);
      WCG.tri(K, [x - px, y, z - pz], [x + px, y, z + pz], [tx, y + hh, tz], [-Math.cos(a), 0.4, -Math.sin(a)], shadeRGB(c, 0.85));
      if (i % 3 === 0) WCG.tube(K, [tx, y + hh - 0.5, tz], [tx + Math.cos(a) * 0.6, y + hh + 1.6, tz + Math.sin(a) * 0.6], 0.32, ct, 5, 0, true, 0.12);
    }
  },
  // a small ornamental tree (a Japanese maple, a serviceberry): a forked trunk and layered crowns
  tree(K, x, z, h, col, k) {
    const R = WCG.rnd, tr = [96, 78, 64];
    WCG.tube(K, [x, 0, z], [x + 0.6, h * 0.45, z - 0.4], 0.9, tr, 7, 0, false, 0.6);
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + R(k) * 2; WCG.tube(K, [x + 0.6, h * 0.42, z - 0.4], [x + Math.cos(a) * 4, h * 0.7, z + Math.sin(a) * 4], 0.5, tr, 6, 0, false, 0.3); }
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU + R(k + i) * 0.8, rr = 3 + R(k * 2 + i) * 3, cy = h * (0.66 + R(k * 4 + i) * 0.22);
      K.L.ball(...K.P(x + Math.cos(a) * rr, cy, z + Math.sin(a) * rr), 5 + R(k + i * 3) * 2, 3.4, 5 + R(k + i * 5) * 2, K.c(shadeRGB(col, 0.85 + R(k * 9 + i) * 0.3)), 0, null, 0.2);
    }
    K.L.ball(...K.P(x, h * 0.88, z), 5.5, 3.6, 5.5, K.c(col), 0, null, 0.2); K.top = Math.max(K.top, h + 2);
  },
  // a planting bed: a low white concrete kerb round dark mulch, river stones, grasses in drifts
  bed(K, x0, z0, x1, z1, k, stoneEdge, avoid) {
    const c = [214, 214, 210];
    if (!stoneEdge) { K.box(x0, 0, z0, x1, 2.6, z0 + 1, c); K.box(x0, 0, z1 - 1, x1, 2.6, z1, c); }
    K.box(x0, 0, z0, x0 + 1, 2.6, z1, c); K.box(x1 - 1, 0, z0, x1, 2.6, z1, c);
    K.box(x0 + 1, 0, z0 + 1, x1 - 1, 1.9, z1 - 1, [70, 54, 42]);
    const R = WCG.rnd;
    for (let i = 0, n = Math.floor((x1 - x0) * (z1 - z0) / 30); i < n; i++) {
      const gx = x0 + 3 + R(k + i * 1.7) * (x1 - x0 - 6), gz = z0 + 3 + R(k * 2 + i * 2.3) * (z1 - z0 - 6);
      if (avoid && avoid.some(r => gx > r[0] && gx < r[2] && gz > r[1] && gz < r[3])) continue;
      if (R(k + i * 0.9) < 0.18) K.L.ball(...K.P(gx, 2, gz), 1.4, 0.8, 1.1, K.c([150, 148, 140]), 0, null, 0.3);
      else WCG.grass(K, gx, 1.9, gz, 6 + R(k + i) * 4, k * 31 + i * 7);
    }
  },
  // a dry-laid limestone wall: courses of blocks, each a little different, a flat cap on top
  stoneWall(K, x0, z0, x1, z1, h, k) {
    const along = Math.abs(x1 - x0) > Math.abs(z1 - z0), L = Math.hypot(x1 - x0, z1 - z0), R = WCG.rnd, rows = Math.round(h / 2.6);
    for (let r = 0; r < rows; r++) {
      let u = r % 2 ? -2.5 : 0;
      while (u < L) {
        const bl = 5 + R(k + r * 13 + u) * 4, ua = Math.max(0, u), ub = Math.min(L, u + bl); u += bl + 0.25;
        if (ub - ua < 0.5) continue;
        const t = R(k + r * 7 + ua), col = [206 + t * 18, 192 + t * 14, 162 + t * 10], y0 = r * 2.6, y1 = y0 + 2.45, o = (R(ua + r) - 0.5) * 0.3;
        if (along) K.box(x0 + Math.sign(x1 - x0) * ua, y0, z0 - 1.6 + o, x0 + Math.sign(x1 - x0) * ub, y1, z0 + 1.6 + o, col);
        else K.box(x0 - 1.6 + o, y0, z0 + Math.sign(z1 - z0) * ua, x0 + 1.6 + o, y1, z0 + Math.sign(z1 - z0) * ub, col);
      }
    }
    if (along) K.box(Math.min(x0, x1) - 0.3, rows * 2.6, z0 - 2, Math.max(x0, x1) + 0.3, rows * 2.6 + 0.9, z0 + 2, [222, 212, 188]);
    else K.box(x0 - 2, rows * 2.6, Math.min(z0, z1) - 0.3, x0 + 2, rows * 2.6 + 0.9, Math.max(z0, z1) + 0.3, [222, 212, 188]);
  },
  // a flag on a pole, flying back toward the building and waving: stripes of colour (cols, top to bottom) in
  // waving strips, with a blue canton and stars for a US flag, or a seal in its middle (Missouri's)
  flag(K, x, z, h, cols, us, seal) {
    K.cyl(x, 0, z, 2.2, 1, [190, 192, 194], 10); WCG.tube(K, [x, 1, z], [x, h, z], 0.75, WCG.steel, 10, 0, false, 0.45);
    K.L.ball(...K.P(x, h + 0.8, z), 1, 1, 1, K.c([214, 190, 96]), 0);
    const fw = 22, fh = 13, n = 8, y1 = h - 2, wave = u => Math.sin(u * 0.32) * 1.4 * (u / fw), ns = cols.length, at = (u, y, o) => [x + wave(u) + (o || 0), y, z - 0.6 - u];
    for (let i = 0; i < n; i++) {
      const u0 = i / n * fw, u1 = (i + 1) / n * fw;
      for (let j = 0; j < ns; j++) {
        const ya = y1 - j / ns * fh, yb = y1 - (j + 1) / ns * fh;
        const c = us && u1 <= fw * 0.42 + 0.01 && j < 7 ? [40, 52, 110] : cols[j];
        for (const sd of [1, -1]) WCG.q(K, at(u0, yb), at(u1, yb), at(u1, ya), at(u0, ya), [sd, 0, 0], c);
      }
    }
    if (seal) for (const [hw, c, o] of [[2.4, [36, 64, 150], 0.06], [1.7, [236, 236, 230], 0.1], [1.1, [214, 176, 80], 0.14]]) {
      const u0 = fw / 2 - hw, u1 = fw / 2 + hw, ym = y1 - fh / 2;
      for (const sd of [1, -1]) WCG.q(K, at(u0, ym - hw, sd * o), at(u1, ym - hw, sd * o), at(u1, ym + hw, sd * o), at(u0, ym + hw, sd * o), [sd, 0, 0], c);
    }
    if (us) for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const u = 1.4 + i * 2.2, y = y1 - 1 - j * 1.7;
      for (const sd of [1, -1]) WCG.q(K, at(u, y - 0.4, sd * 0.05), at(u + 0.7, y - 0.4, sd * 0.05), at(u + 0.7, y + 0.3, sd * 0.05), at(u, y + 0.3, sd * 0.05), [sd, 0, 0], [244, 244, 244]);
    }
  },
  // a stainless bollard with a lit ring under its cap
  bollard(K, x, z) { K.cyl(x, 0, z, 1.2, 8.4, WCG.steel, 12); WCG.band(K, x, z, 1.22, 8.4, 9.0, 12, WCG.cyan, 16); K.cyl(x, 9, z, 1.25, 0.8, WCG.steel, 12); },
  // an EV charger: a white pedestal, its screen, a status strip, the connector in its holster and a coiled cable
  charger(K, x, z, a) {
    const T = WCG.at(K, x, z, a);
    T.box(-3.2, 0, -2.2, 3.2, 1, 2.2, [70, 72, 76]);
    T.box(-2.6, 1, -1.6, 2.6, 16, 1.6, WCG.white); T.box(-2.7, 16, -1.7, 2.7, 16.8, 1.7, WCG.dark2);
    T.box(-1.8, 9.5, 1.6, 1.8, 14, 1.75, [16, 18, 20]); T.box(-1.5, 9.8, 1.75, 1.5, 13.7, 1.8, [70, 190, 220], 16);
    T.box(-2.65, 2, 1.0, -2.6, 15, 1.4, WCG.cyan, 16); T.box(2.6, 2, 1.0, 2.65, 15, 1.4, WCG.cyan, 16);
    T.box(-1.2, 5, 1.6, 1.2, 8.4, 2.8, WCG.dark); T.tube([0, 7, 2.6], [0, 4.6, 3.6], 0.6, WCG.dark2, 8, 0, true);
    for (let k = 0; k < 10; k++) { const a0 = k / 10 * TAU, a1 = (k + 1) / 10 * TAU, r = 2.2; T.tube([2.6 + 0.6, 7 + Math.sin(a0) * r, Math.cos(a0) * r * 0.6], [2.6 + 0.6, 7 + Math.sin(a1) * r, Math.cos(a1) * r * 0.6], 0.35, [24, 24, 26], 5); }
    T.tube([2.6, 3.5, 0], [3.2, 4.8, 0], 0.35, [24, 24, 26], 5);
  },
  // a slim forecourt light: a dark pole, an arm, a flat LED head
  pole(K, x, z, a) {
    const T = WCG.at(K, x, z, a);
    T.cyl(0, 0, 0, 2.4, 2, [190, 192, 194], 10); T.tube([0, 2, 0], [0, 58, 0], 0.9, WCG.dark, 10, 0, false, 0.6);
    T.box(-0.4, 56, -0.4, 10, 57.2, 0.4, WCG.dark); T.box(6, 55.6, -2.4, 16, 57.4, 2.4, WCG.dark); T.box(6.4, 55.5, -2, 15.6, 55.6, 2, WCG.ledW, 16);
  },
  // a bench on the walk: a slab of timber on two steel legs; a stainless litter bin
  bench(K, x, z, a) { const T = WCG.at(K, x, z, a); for (const s of [-7, 7]) T.box(s - 0.6, 0, -2, s + 0.6, 4.2, 2, WCG.dark); T.box(-10, 4.2, -2.4, 10, 5.2, 2.4, WCG.wood); },
  bin(K, x, z) { K.cyl(x, 0, z, 2, 9, WCG.steel, 12); K.cyl(x, 9, z, 2.2, 0.8, WCG.dark, 12); K.cyl(x, 9.8, z, 1.2, 0.4, [20, 20, 22], 10); },
  garden(K) {
    // beds along the street with the monolith and flags in them, a limestone wall down the left edge
    WCG.bed(K, -130, 146, -56, 160.5, 11, false, [[-134, 138, -102, 158], [-76, 150, -64, 160]]); WCG.bed(K, -50, 150, 8, 160.5, 23, false, [[-46, 151, -34, 161], [-26, 151, -14, 161], [-11, 150, 9, 158]]);
    WCG.bed(K, 94, 150, 130, 160.5, 37, false, [[97, 152, 103, 158], [109, 152, 115, 158], [121, 152, 127, 158]]);
    WCG.bed(K, -130, 92, -126, 146, 51, true);
    WCG.stoneWall(K, -128, 92, -128, 146, 5.2, 3); WCG.stoneWall(K, -126, 160, -56, 160, 2.6, 5);
    WCG.tree(K, -70, 155, 26, [176, 52, 40], 1); WCG.tree(K, -40, 156, 24, [110, 150, 72], 2); WCG.tree(K, -20, 155, 22, [176, 52, 40], 3);
    WCG.flag(K, 100, 155, 72, [[178, 34, 52], [244, 244, 244], [178, 34, 52], [244, 244, 244], [178, 34, 52], [244, 244, 244], [178, 34, 52], [244, 244, 244], [178, 34, 52], [244, 244, 244], [178, 34, 52], [244, 244, 244], [178, 34, 52]], true);
    WCG.flag(K, 112, 155, 80, [[200, 40, 46], [240, 240, 240], [36, 64, 150]], false, true);
    WCG.flag(K, 124, 155, 72, [[24, 26, 30], [24, 26, 30], WCG.cyan, [24, 26, 30], [24, 26, 30]]);
    // bollards guarding the glass, the fin and the office's corner
    for (let x = -124; x < -8; x += 14) WCG.bollard(K, x, 92.5);
    for (const [x, z] of [[11, 92.5], [11, 82], [90, 82], [90, 92.5]]) WCG.bollard(K, x, z);
    WCG.charger(K, 97, 89.5, 0); WCG.charger(K, 119, 89.5, 0);
    WCG.pole(K, 11, 156, 0); WCG.pole(K, 92, 156, Math.PI);
    // a low monument sign at the lane's mouth pointing the way to SERVICE, and security cameras on the corners
    K.box(-9, 1.9, 152.5, 7, 11, 155.5, WCG.white); K.box(-8, 3, 155.5, 6, 10, 155.7, WCG.dark2);
    WCG.neon(K, 'SERVICE', { x: -2.6, y: 5.6, z: 155.9, h: 2.4, r: 0.17 });
    for (const [a, b] of [[[2.6, 6.8, 155.9], [5, 6.8, 155.9]], [[4.2, 7.8, 155.9], [5, 6.8, 155.9]], [[4.2, 5.8, 155.9], [5, 6.8, 155.9]]]) NEON3.tube(K, a, b, 0.17, WCG.cyan);
    for (const [x, z, dx, dz] of [[-133, 78, 1, 1], [16, 78.5, -1, 1], [130.5, 75.5, 1, 1], [130.5, -75.5, 1, -1], [-133, -78, -1, -1]]) {
      K.box(x - 0.5, 43.2, z - 0.5, x + 0.5, 45.8, z + 0.5, WCG.white2);
      WCG.tube(K, [x, 43.6, z], [x + dx * 1.4, 42.4, z + dz * 1.4], 0.55, WCG.white, 8, 0, true);
      WCG.tube(K, [x + dx * 1.4, 42.4, z + dz * 1.4], [x + dx * 1.6, 42.3, z + dz * 1.6], 0.35, [20, 20, 22], 8, 0, true);
    }
    WCG.bench(K, -96, 84, 0); WCG.bench(K, -40, 84, 0); WCG.bin(K, -68, 84); WCG.bin(K, -14, 84);
  },
  // ---- the roofs: packaged air units on the showroom, solar panels and fans on the service wing ----
  // a rooftop air unit on its curb: louvred sides, two fans on top, a duct down through the roof
  rtu(K, x, y, z, a) {
    const T = WCG.at(K, x, z, a);
    T.box(-16, y, -9, 16, y + 1.6, 9, [120, 122, 124]);
    T.box(-15, y + 1.6, -8, 15, y + 11, 8, WCG.white2);
    for (let u = -13; u < 14; u += 1.6) { T.box(u - 0.3, y + 3, 8, u + 0.3, y + 9.5, 8.15, [70, 74, 78]); T.box(u - 0.3, y + 3, -8.15, u + 0.3, y + 9.5, -8, [70, 74, 78]); }
    for (const fx of [-7, 7]) {
      T.cyl(fx, y + 11, 0, 5.4, 1.2, [60, 62, 66], 16);
      T.disc(fx, y + 12.25, 0, 0, 5, 16, [30, 32, 36], 0);
      for (let k = 0; k < 4; k++) { const an = k / 4 * TAU + 0.4; T.bar([fx, y + 12.4, 0], [fx + Math.cos(an) * 4.4, y + 12.4, Math.sin(an) * 4.4], [0, 1, 0], 0.08, 1, [150, 154, 158]); }
      for (let r = 1.8; r < 5.2; r += 1.1) T.disc(fx, y + 12.6, 0, r, r + 0.18, 16, [190, 192, 194], 0);
    }
    T.box(-15, y + 1.6, -10.5, -9, y + 7, -8, [150, 152, 154]);
  },
  // a row of solar panels tilted toward the front on their racks
  solar(K, x0, x1, z, y) {
    for (let x = x0; x + 13 <= x1; x += 14.2) {
      const p = (u, v) => [x + u, y + 2 + v * 0.18, z + v];
      WCG.q(K, p(0, -9), p(13, -9), p(13, 9), p(0, 9), [0, 1, 0.18], [24, 34, 64], 0);
      for (let u = 3.25; u < 13; u += 3.25) WCG.q(K, [x + u - 0.06, y + 2.02 - 9 * 0.18, z - 9], [x + u + 0.06, y + 2.02 - 9 * 0.18, z - 9], [x + u + 0.06, y + 2.02 + 9 * 0.18, z + 9], [x + u - 0.06, y + 2.02 + 9 * 0.18, z + 9], [0, 1, 0.18], [120, 130, 150]);
      K.box(x - 0.1, y, z - 9.2, x + 13.1, y + 2 - 9 * 0.18, z - 8.6, [150, 154, 158]);
      for (const u of [1, 12]) { K.box(x + u - 0.3, y, z + 7.5, x + u + 0.3, y + 2 + 9 * 0.18, z + 8.1, [150, 154, 158]); K.box(x + u - 0.3, y, z - 8.8, x + u + 0.3, y + 0.4, z + 8.8, [150, 154, 158]); }
    }
  },
  roof(K) {
    WCG.rtu(K, -92, 64, -30, 0); WCG.rtu(K, -40, 64, 28, Math.PI / 2);
    // a roof hatch with its guard rails, vent stacks, a lightning conductor at each corner of the showroom
    K.box(-20, 64, -50, -10, 66.5, -40, WCG.white2); K.box(-19.5, 66.5, -49.5, -10.5, 67, -40.5, [150, 152, 154]);
    for (const [x, z] of [[-60, -55], [-70, 50], [-110, 10]]) { K.cyl(x, 64, z, 0.9, 4, [60, 62, 66], 8); K.cyl(x, 68, z, 1.3, 0.6, [60, 62, 66], 8); }
    for (const [x, z] of [[-132, 77], [-132, -77], [14, 77], [14, -77]]) WCG.tube(K, [x, 66.7, z], [x, 72, z], 0.2, [180, 150, 90], 5);
    // the service wing: three rows of solar panels, the workshop's exhaust fans, conduit runs
    for (const z of [-50, -20, 10, 40]) WCG.solar(K, 26, 118, z, 56);
    for (const [x, z] of [[40, -66], [100, -66]]) { K.box(x - 4, 56, z - 4, x + 4, 58, z + 4, [120, 122, 124]); K.cyl(x, 58, z, 3.8, 2, [200, 202, 204], 12); K.dome(x, 60, z, 4.4, 2.4, [200, 202, 204], 12); }
    K.box(22, 56, -70, 124, 56.8, -69, [110, 112, 116]);
  },
  // ---- the back: a roll-up door into the workshop, steel doors, wall packs, downpipes, the meters ----
  back(K) {
    const z = -75.7, D = WCG.dark, S = WCG.steel;
    // the roll-up door: its slats, guides, the coil's housing over it, and a dark apron of concrete
    K.box(-16, 0.3, z - 0.3, 10, 30, z, [200, 204, 208]);
    for (let y = 1.5; y < 30; y += 1.5) K.box(-16, y - 0.15, z - 0.4, 10, y + 0.15, z - 0.3, [170, 174, 178]);
    for (const x of [-17, 11]) K.box(x - 1, 0, z - 1.2, x + 1, 31, z, D);
    K.box(-18, 30, z - 3.4, 12, 35, z, [214, 216, 218]);
    K.box(-18, 0, z - 14, 12, 0.3, z, [150, 152, 154]);
    // steel doors (the showroom's fire exit, the workshop's), each with a light over it
    for (const x of [-76, 62]) {
      K.box(x - 5.5, 0, z - 0.5, x + 5.5, 22, z, D); K.box(x - 5, 0.3, z - 0.7, x + 5, 21.5, z - 0.5, [60, 64, 70]);
      WCG.tube(K, [x + 3.5, 10.5, z - 0.7], [x + 3.5, 10.5, z - 2], 0.3, S, 6, 0, true); K.box(x + 2.6, 9.6, z - 2.4, x + 4.4, 11.4, z - 1.9, S);
      K.box(x - 2.5, 25, z - 2.4, x + 2.5, 28, z, D); K.box(x - 2, 24.9, z - 2.2, x + 2, 25, z - 0.4, WCG.ledW, 16);
    }
    // wall packs along the top, downpipes from the parapets, the electric meters and panels, a gas meter
    for (const x of [-110, -40, 36, 100]) { K.box(x - 2.5, 38, z - 2.6, x + 2.5, 41, z, D); K.box(x - 2, 37.9, z - 2.4, x + 2, 38, z - 0.4, WCG.ledW, 16); }
    for (const x of [-127, 14, 127]) { WCG.tube(K, [x, 0.5, z - 1.3], [x, x < 0 ? 64 : 56, z - 1.3], 0.9, [214, 216, 218], 8); K.box(x - 1.6, 0, z - 3, x + 1.6, 0.5, z, [150, 152, 154]); }
    K.box(28, 8, z - 2.4, 36, 22, z, [150, 152, 156]); K.box(38, 10, z - 1.6, 44, 18, z, [150, 152, 156]);
    for (const x of [39.5, 42.5]) { K.cyl(x, 14, z - 2, 1.2, 0.3, [200, 220, 230], 10); }
    WCG.tube(K, [32, 0.3, z - 1.2], [32, 8, z - 1.2], 0.7, [90, 92, 96], 8); WCG.tube(K, [36, 22, z - 1.2], [36, 54, z - 1.2], 0.6, [90, 92, 96], 8);
    K.box(80, 2, z - 3, 86, 8, z, [210, 190, 60]); WCG.tube(K, [83, 0.3, z - 1.5], [83, 2, z - 1.5], 0.5, [210, 190, 60], 8);
  },
  // the whole outside
  shell(K) {
    WCG.walls(K); WCG.frame(K); WCG.canopy(K); WCG.entry(K); WCG.signs(K); WCG.court(K); WCG.plinth(K, -84, 118);
    WCG.garden(K); WCG.roof(K); WCG.back(K);
  },
  // a soft dark patch on the floor under a car (the cars inside cast no shadows of their own): an ellipse rx by rz
  // turned by a, darker in the middle, in two rings
  shadow(K, x, y, z, rx, rz, a, col) {
    const n = 24, ca = Math.cos(a), sa = Math.sin(a), P = (k, s) => { const u = Math.cos(k / n * TAU) * rx * s, v = Math.sin(k / n * TAU) * rz * s; return [x + u * ca - v * sa, y, z + u * sa + v * ca]; };
    for (let k = 0; k < n; k++) { WCG.tri(K, [x, y + 0.01, z], P(k, 0.8), P(k + 1, 0.8), [0, 1, 0], col); WCG.q(K, P(k, 0.8), P(k, 1), P(k + 1, 1), P(k + 1, 0.8), [0, 1, 0], shadeRGB(col, 1.12)); }
  },
  // ======== furniture and fittings (each in its own frame: x across it, z toward its front, made by WCG.at) ========
  // the turn for a thing whose front faces (dx, dz)
  face: (dx, dz) => Math.atan2(-dx, dz),
  // an office chair: five-star base on castors, gas column, seat, a mesh back, arms
  ochair(K, x, z, a, y0, col, back) {
    const T = WCG.at(K, x, z, a), y = y0 || 0.3, c = col || [44, 46, 50], m = [70, 72, 76], bk = back || [30, 32, 36];
    for (let k = 0; k < 5; k++) { const an = k / 5 * TAU + 0.3, ex = Math.cos(an) * 3.3, ez = Math.sin(an) * 3.3; T.bar([0, y + 1.3, 0], [ex, y + 0.9, ez], [0, 1, 0], 0.35, 0.3, m); T.ball(ex, y + 0.45, ez, 0.45, 0.45, 0.45, [24, 24, 26]); }
    T.tube([0, y + 1.2, 0], [0, y + 6.2, 0], 0.4, [180, 184, 188], 8);
    T.box(-2.7, y + 6.2, -2.4, 2.7, y + 7.5, 2.8, c);
    T.bar([0, y + 7.8, -2.9], [0, y + 15, -3.7], [1, 0, 0], 2.5, 0.45, bk);
    T.bar([0, y + 8.6, -3.2], [0, y + 14.4, -3.95], [1, 0, 0], 2.1, 0.1, c);
    for (const s of [-1, 1]) { T.box(s * 2.7 - 0.3, y + 7.5, -1, s * 2.7 + 0.3, y + 10, -0.4, m); T.box(s * 2.7 - 0.5, y + 10, -1.6, s * 2.7 + 0.5, y + 10.6, 1.6, [30, 32, 36]); }
  },
  // a client's chair: a moulded white shell on a steel sled base
  cchair(K, x, z, a, y0, col) {
    const T = WCG.at(K, x, z, a), y = y0 || 0.3, c = col || WCG.white, st = [190, 194, 198];
    for (const s of [-2.2, 2.2]) { T.tube([s, y + 0.2, -2.2], [s, y + 0.2, 2.2], 0.22, st, 6); T.tube([s, y + 0.2, 2.2], [s, y + 4.8, 1.8], 0.22, st, 6); T.tube([s, y + 0.2, -2.2], [s, y + 4.8, -2], 0.22, st, 6); }
    T.box(-2.6, y + 4.8, -2.4, 2.6, y + 5.6, 2.6, c);
    T.bar([0, y + 5.6, -2.5], [0, y + 12, -3.2], [1, 0, 0], 2.6, 0.35, c);
    T.box(-2.3, y + 5.6, -2, 2.3, y + 6, 2.3, col ? shadeRGB(col, 0.85) : [150, 150, 154]);
  },
  // a sofa w long: legs, a base, seat and back cushions in a row, arms
  sofa(K, x, z, a, w, col, y0) {
    const T = WCG.at(K, x, z, a), y = y0 || 0.3, hw = w / 2, c = col, c2 = shadeRGB(col, 0.88), n = Math.max(2, Math.round(w / 9));
    for (const sx of [-hw + 1, hw - 1]) for (const sz of [-3.2, 3.2]) T.box(sx - 0.4, y, sz - 0.4, sx + 0.4, y + 1.2, sz + 0.4, [40, 34, 30]);
    T.box(-hw, y + 1.2, -4.2, hw, y + 4, 4.2, c2);
    for (let k = 0; k < n; k++) { const u0 = -hw + 2 + k * (w - 4) / n + 0.15, u1 = -hw + 2 + (k + 1) * (w - 4) / n - 0.15; T.box(u0, y + 4, -1.6, u1, y + 5.6, 4.2, c); T.bar([(u0 + u1) / 2, y + 4.6, -2.8], [(u0 + u1) / 2, y + 10.2, -3.4], [1, 0, 0], (u1 - u0) / 2, 1.1, c); }
    T.box(-hw, y + 4, -4.2, hw, y + 10.4, -3.2, c2);
    for (const s of [-1, 1]) T.box(s * hw - (s > 0 ? 2 : 0), y + 4, -4.2, s * hw + (s < 0 ? 2 : 0), y + 7.4, 4.2, c);
  },
  // a lounge armchair: a deep seat, a rounded back, low arms, slim legs
  lchair(K, x, z, a, col, y0) {
    const T = WCG.at(K, x, z, a), y = y0 || 0.3, c = col;
    for (const sx of [-3.2, 3.2]) for (const sz of [-3, 3]) T.tube([sx, y, sz], [sx * 0.95, y + 2, sz * 0.95], 0.25, [40, 34, 30], 6);
    T.box(-4, y + 2, -4, 4, y + 4.6, 4, shadeRGB(c, 0.9)); T.box(-2.8, y + 4.6, -2.6, 2.8, y + 5.8, 4, c);
    T.bar([0, y + 4.4, -3.4], [0, y + 10.4, -4.2], [1, 0, 0], 4, 0.8, c);
    for (const s of [-1, 1]) T.box(s * 4 - (s > 0 ? 1.2 : 0), y + 4.6, -3.6, s * 4 + (s < 0 ? 1.2 : 0), y + 7, 4, c);
  },
  // a coffee table: a round white top on a dark pedestal, or (long) a low oak slab; a few books on it
  ctable(K, x, z, r, y0, long) {
    const y = y0 || 0.3;
    if (long) { const T = WCG.at(K, x, z, 0); T.box(-long, y, -r, long, y + 3.4, r, [56, 52, 48]); T.box(-long - 0.3, y + 3.4, -r - 0.3, long + 0.3, y + 4.2, r + 0.3, WCG.wood); T.box(-2, y + 4.2, -1.4, 2.4, y + 4.7, 1.6, [40, 60, 90]); T.box(-1.6, y + 4.7, -1.2, 2, y + 5, 1.4, [230, 226, 214]); return; }
    K.cyl(x, y, z, r * 0.4, 0.4, [30, 30, 32], 16); K.cyl(x, y + 0.4, z, 0.7, 3.2, [30, 30, 32], 10); K.cyl(x, y + 3.6, z, r, 0.6, WCG.white, 24);
    K.box(x - 1.8, y + 4.2, z - 1.2, x + 1.8, y + 4.6, z + 1.2, [190, 40, 40]); K.box(x - 1.4, y + 4.6, z - 1, x + 1.6, y + 4.9, z + 1.1, [240, 238, 230]);
  },
  // a desk monitor on its stand: the screen lit, facing the stand's front
  monitor(K, x, y, z, a, w, glow) {
    const T = WCG.at(K, x, z, a), hw = (w || 9) / 2, hh = hw * 0.6;
    T.box(-1.6, y, -1.4, 1.6, y + 0.25, 0.6, [40, 42, 46]); T.bar([0, y + 0.25, -0.6], [0, y + 3.2, -0.5], [1, 0, 0], 0.5, 0.25, [60, 62, 66]);
    T.box(-hw, y + 2.4, -0.6, hw, y + 2.4 + hh * 2, -0.15, [20, 21, 24]);
    T.box(-hw + 0.25, y + 2.65, -0.15, hw - 0.25, y + 2.15 + hh * 2, -0.1, glow || [96, 170, 214], 16);
  },
  // a waterfall desk (its front, +z, toward the client): a white top running down to the floor at both ends, a
  // modesty panel, a cyan line of light under the top, and its things
  desk(K, x, z, a, w, d, y0) {
    const T = WCG.at(K, x, z, a), y = y0 || 0.3, hw = w / 2, hd = d / 2, Wd = [244, 245, 246];
    T.box(-hw, y + 7, -hd, hw, y + 7.8, hd, Wd);
    for (const s of [-1, 1]) T.box(s * hw - (s > 0 ? 0.8 : 0), y, -hd, s * hw + (s < 0 ? 0.8 : 0), y + 7, hd, Wd);
    T.box(-hw + 0.8, y + 2, hd - 1.2, hw - 0.8, y + 7, hd - 0.6, [220, 222, 224]);
    T.box(-hw + 0.8, y + 2, hd - 0.6, hw - 0.8, y + 2.3, hd - 0.5, WCG.cyan, 16);
    // (the screen near the client's side, turned to the one sitting behind the desk; the keyboard in front of them)
    const mp = T.p(0, 0, hd - 2.4); WCG.monitor(K, mp[0], y + 7.8, mp[2], a + Math.PI, 9);
    T.box(-3, y + 7.8, -2.6, 3, y + 8.1, -0.8, [36, 38, 42]); T.box(4, y + 7.8, -2.6, 5, y + 8.1, -1.2, [36, 38, 42]);
    T.box(-hw + 2, y + 7.8, -1, -hw + 5.4, y + 8.4, 1.6, [250, 250, 248]); T.cyl(hw - 2.6, y + 7.8, -1, 0.7, 1.8, [40, 42, 46], 8);
  },
  // a potted plant: a pot (white or dark), stems and clumps of leaves; tall ones are fiddle-leaf figs
  plant(K, x, z, h, pot, y0, k) {
    const y = y0 || 0.3, R = WCG.rnd, pr = h > 14 ? 3 : 2.2;
    K.cyl(x, y, z, pr, h > 14 ? 6 : 4.5, pot || WCG.white, 14); K.cyl(x, y + (h > 14 ? 5.6 : 4.1), z, pr - 0.3, 0.3, [60, 46, 36], 12);
    const top = y + h, n = h > 14 ? 9 : 6;
    if (h > 14) WCG.tube(K, [x, y + 5, z], [x + 0.6, top - 4, z + 0.3], 0.45, [110, 90, 70], 6, 0, false, 0.3);
    for (let i = 0; i < n; i++) {
      const an = i / n * TAU + R(k + i) * 1.3, rr = (h > 14 ? 2.6 : 1.6) + R(k * 3 + i) * 1.6, yy = y + (h > 14 ? h * 0.5 : 4) + R(k * 5 + i) * (h - (h > 14 ? h * 0.5 : 4));
      if (h <= 14) WCG.tube(K, [x, y + 4.2, z], [x + Math.cos(an) * rr, yy, z + Math.sin(an) * rr], 0.18, [70, 100, 60], 4);
      K.L.ball(...K.P(x + Math.cos(an) * rr, yy, z + Math.sin(an) * rr), 2 + R(k + i * 7), 1.6, 2 + R(k + i * 9), K.c(R(k + i * 2) > 0.5 ? [52, 112, 58] : [70, 132, 66]), 0, null, 0.25);
    }
    K.top = Math.max(K.top, top);
  },
  // a wheel standing at c with its axle along n: a tyre, a silver rim with five twin spokes, a hub, a calliper
  wheel(K, c, n, r, w, rim, cal) {
    const h = w / 2, P = (t, v) => [c[0] + n[0] * t + v[0], c[1] + n[1] * t + v[1], c[2] + n[2] * t + v[2]];
    WCG.tube(K, P(-h, [0, 0, 0]), P(h, [0, 0, 0]), r, [26, 26, 28], 16, 0, true);
    WCG.tube(K, P(h - 0.4, [0, 0, 0]), P(h + 0.06, [0, 0, 0]), r * 0.72, rim || [196, 200, 206], 16, 0, true);
    WCG.tube(K, P(h + 0.06, [0, 0, 0]), P(h + 0.1, [0, 0, 0]), r * 0.62, [40, 42, 46], 16, 0, true);
    const s = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], u = [n[1] * s[2] - n[2] * s[1], n[2] * s[0] - n[0] * s[2], n[0] * s[1] - n[1] * s[0]], ul = Math.hypot(...u), U = u.map(q => q / ul);
    const V = [n[1] * U[2] - n[2] * U[1], n[2] * U[0] - n[0] * U[2], n[0] * U[1] - n[1] * U[0]];
    for (let k = 0; k < 10; k++) { const an = (k + (k % 2) * 0.25) / 10 * TAU, d = [U[0] * Math.cos(an) + V[0] * Math.sin(an), U[1] * Math.cos(an) + V[1] * Math.sin(an), U[2] * Math.cos(an) + V[2] * Math.sin(an)]; WCG.bar(K, P(h + 0.1, d.map(q => q * r * 0.12)), P(h - 0.1, d.map(q => q * r * 0.64)), n, 0.2, 0.28, rim || [196, 200, 206]); }
    WCG.tube(K, P(h - 0.2, [0, 0, 0]), P(h + 0.35, [0, 0, 0]), r * 0.15, rim || [196, 200, 206], 10, 0, true);
    if (cal) WCG.bar(K, P(h - 0.9, U.map(q => q * r * 0.42)), P(h - 0.9, U.map(q => q * r * 0.42).map((q, i) => q + V[i] * r * 0.3)), n, 0.4, r * 0.1, cal);
  },
  // ======== the inside ========
  // a glass partition inside along x = at (axis 'x') or z = at (axis 'z'): panes between slim dark mullions every
  // step, a white base; open: a gap [u0, u1] left for a door
  screen(K, axis, at, u0, u1, y1, step, open) {
    const n = Math.max(1, Math.round((u1 - u0) / step)), us = [];
    for (let k = 0; k <= n; k++) us.push(u0 + (u1 - u0) * k / n);
    const P = axis === 'z' ? (u, y) => [u, y, at] : (u, y) => [at, y, u], N = axis === 'z' ? [0, 0, 1] : [1, 0, 0];
    for (let k = 0; k < n; k++) {
      const um = (us[k] + us[k + 1]) / 2; if (open && um > open[0] && um < open[1]) continue;
      WCG.q(K, P(us[k], 2.4), P(us[k + 1], 2.4), P(us[k + 1], y1), P(us[k], y1), N, WCG.glass, 20);
    }
    for (const u of us) { const a = P(u, 0), b = P(u, y1); WCG.bar(K, a, b, N, 0.5, 0.35, WCG.dark); }
    const a = P(u0, 1.2), b = P(u1, 1.2); WCG.bar(K, a, b, [0, 1, 0], 1.2, 0.7, WCG.white);
    const c = P(u0, y1 - 0.4), d = P(u1, y1 - 0.4); WCG.bar(K, c, d, [0, 1, 0], 0.4, 0.6, WCG.dark);
  },
  // the rooms: floors, the walls' inner faces, partitions, ceilings and their lights, the mezzanine and its stair
  rooms(K) {
    const Wi = [242, 243, 244];
    // floors: polished white in the showroom (glossy, material 3), epoxy in the lane and workshop, oak in the office
    K.box(-128, 0, -73, -22, 0.3, 73, WCG.floor, 3, 'b'); K.box(-22, 0, 24, 16, 0.3, 73, WCG.floor, 3, 'b');
    K.box(-22, 0, -73, 16, 0.3, 24, [212, 216, 218], 0, 'b'); K.box(16, 0, -73, 86, 0.3, 75, [206, 210, 212], 0, 'b');
    K.box(86, 0, -73, 128, 0.3, 24, [212, 216, 218], 0, 'b'); K.box(86, 0, 24, 128, 0.3, 73, [170, 134, 98], 0, 'b');
    for (let z = 26; z < 73; z += 2.6) K.box(86, 0.3, z - 0.06, 128, 0.33, z + 0.06, [138, 106, 78]);
    for (let k = 0; k < 18; k++) { const z = 25 + (k % 18) * 2.6, x = 86 + ((k * 37) % 42); K.box(x - 0.06, 0.3, z, x + 0.06, 0.33, z + 2.6, [138, 106, 78]); }
    // the outside walls' inner faces (the glass walls are the shell's, seen from both sides)
    K.box(-128, 0, -75, 128, 46, -73, Wi); K.box(16, 46, -75, 128, 52, -73, Wi);
    K.box(128, 0, -73, 130, 30, 22, Wi); K.box(128, 42, -73, 130, 52, 22, Wi);
    K.box(16, 38.6, 73, 86, 52, 75, Wi); K.box(86, 40, 22, 130, 52, 75, Wi);
    // the lobby's back wall (the workshop behind it), the glass into the workshop, the glass onto the lane with a
    // door, the office's glass onto the lane with its door
    K.box(-22, 0, 22, 16, 46, 24, Wi);
    WCG.screen(K, 'x', -22, -73, 22, 46, 11.9);
    WCG.screen(K, 'x', 16, 24, 73, 38.6, 12.25, [48.5, 61]);
    WCG.screen(K, 'x', 86, 24, 73, 40, 12.25, [24, 36.25]);
    K.box(86, 0, 22, 128, 40, 24, Wi);
    // the showroom's ceiling (46), the workshop's deck (52) with white steel beams, the office's ceiling (40)
    K.cap(K.rect(72, 73, -56, 0), 46, [238, 239, 240], false);
    K.cap(K.rect(21, 73, 107, 0).map(p => p), 52, [228, 230, 232], false); K.cap(K.rect(35, 73, 51, 0), 52, [228, 230, 232], false);
    K.cap(K.rect(21, 24.5, 107, 48.5), 40, [236, 237, 238], false);
    for (let z = -64; z < 72; z += 17) { K.box(16, 48.5, z - 0.8, 128, 52, z + 0.8, [230, 232, 234]); K.box(16, 48.5, z - 2, 128, 49.2, z + 2, [230, 232, 234]); }
    for (const x of [40, 64, 104]) K.box(x - 0.5, 50, -73, x + 0.5, 52, 73, [230, 232, 234]);
    // the mezzanine along the left glass: its slab, a white edge with a cyan line under it, an oak floor, slim
    // columns, a glass balustrade with a steel rail (open where the stair arrives)
    const mx = -96, mz = 52;
    K.box(-128, 23, -73, mx, 26, mz, WCG.white); K.box(-128, 26, -73, mx, 26.3, mz, WCG.wood);
    NEON3.tube(K, [mx + 0.2, 23.3, -72], [mx + 0.2, 23.3, mz], 0.18, WCG.cyan); NEON3.tube(K, [-127, 23.3, mz + 0.2], [mx, 23.3, mz + 0.2], 0.18, WCG.cyan);
    for (const z of [-40, -4, 32]) K.cyl(mx - 3, 0.3, z, 1.1, 22.7, WCG.white, 12);
    for (const [a, b] of [[-73, 26.5], [34, mz]]) {
      WCG.q(K, [mx + 0.6, 26.3, a], [mx + 0.6, 26.3, b], [mx + 0.6, 36, b], [mx + 0.6, 36, a], [1, 0, 0], WCG.glass, 20);
      WCG.tube(K, [mx + 0.6, 36.6, a], [mx + 0.6, 36.6, b], 0.45, WCG.steel, 8);
      for (let z = a; z <= b; z += (b - a) / Math.max(1, Math.round((b - a) / 12))) K.box(mx + 0.2, 26.3, z - 0.4, mx + 1, 27.2, z + 0.4, WCG.dark);
    }
    WCG.q(K, [-128, 26.3, mz + 0.6], [mx, 26.3, mz + 0.6], [mx, 36, mz + 0.6], [-128, 36, mz + 0.6], [0, 0, 1], WCG.glass, 20);
    WCG.tube(K, [-128, 36.6, mz + 0.6], [mx + 0.6, 36.6, mz + 0.6], 0.45, WCG.steel, 8);
    WCG.stair(K);
    WCG.lightsIn(K);
  },
  // the floating stair up to the mezzanine: white treads cantilevered off one dark steel stringer, a glass side
  // with a steel rail, a landing at the top
  stair(K) {
    const x0 = -95, x1 = -86, n = 14, rise = 26 / n, run = 2.85, zt = 31;
    for (let k = 0; k < n; k++) { const y = (k + 1) * rise, z = zt + (n - 1 - k) * run; K.box(x0, y - 0.7, z, x1, y, z + run + 0.2, WCG.white); }
    K.box(x0 - 1, 25.4, 26.5, x1, 26.3, zt + 0.2, WCG.white);
    WCG.bar(K, [-90.5, 0.3, zt + n * run], [-90.5, 25, zt], [1, 0, 0], 0.9, 1.1, WCG.dark);
    const g = (z, y) => [x1 + 0.3, y, z];
    WCG.q(K, g(zt + n * run, 1), g(zt, 26.3), g(zt, 36), g(zt + n * run, 10.7), [1, 0, 0], WCG.glass, 20);
    WCG.tube(K, g(zt + n * run + 0.4, 11.4), g(zt - 0.4, 36.6), 0.42, WCG.steel, 8);
    WCG.tube(K, [x0 + 0.3, 11.2, zt + n * run], [x0 + 0.3, 36.4, zt], 0.3, WCG.steel, 6);
  },
  // the lights in the ceilings: linear LED slots over the showroom, a ring of spots round the turntable, downlights
  // under the mezzanine, LED panels in the workshop and the office
  lightsIn(K) {
    const L = WCG.ledW;
    for (let x = -88; x < -24; x += 12) K.box(x - 0.45, 45.7, -66, x + 0.45, 46, 70, L, 16, 't');
    for (let x = -18; x < 14; x += 12) K.box(x - 0.45, 45.7, 28, x + 0.45, 46, 70, L, 16, 't');
    for (let z = -64; z < 50; z += 14) for (const x of [-120, -104]) { WCG.disc(K, x, 22.95, z, 0.8, 1.3, 10, [180, 182, 184], 0, true); WCG.disc(K, x, 22.9, z, 0, 0.8, 10, L, 16, true); }
    for (let z = -64; z < 70; z += 16) for (const x of [-120, -104]) if (z > -60) { WCG.disc(K, x, 45.9, z, 0, 1, 10, L, 16, true); }
    // linear air diffusers along the glass, sprinkler heads, smoke detectors and speakers in the showroom's ceiling
    K.box(-94, 45.6, 68, 14, 46, 69.4, [60, 62, 66]); K.box(-126, 45.6, -60, -124.6, 46, 68, [60, 62, 66]);
    for (let x = -90; x < 14; x += 15) for (let z = -60; z < 70; z += 18) { WCG.disc(K, x + 7, 45.95, z + 9, 0, 0.45, 8, [200, 200, 200], 0, true); WCG.tube(K, [x + 7, 46, z + 9], [x + 7, 45.4, z + 9], 0.12, [200, 160, 60], 5, 0, true); }
    for (const [x, z] of [[-60, 40], [-40, -50], [-10, 50], [-80, -30]]) { K.cyl(x, 45.2, z, 1, 0.8, WCG.white, 12); WCG.disc(K, x, 45.15, z, 0, 0.5, 8, [200, 60, 50], 16, true); }
    for (const [x, z] of [[-70, 60], [-30, 30], [-90, 0], [-5, 60]]) { WCG.disc(K, x, 45.92, z, 0, 1.4, 12, [214, 216, 218], 0, true); for (let r = 0.4; r < 1.4; r += 0.35) WCG.disc(K, x, 45.9, z, r, r + 0.1, 12, [150, 152, 156], 0, true); }
    const T = DEALER.DEF.westco.turn;
    for (let k = 0; k < 10; k++) {
      const a = k / 10 * TAU, x = T.x + Math.cos(a) * 30, z = T.z + Math.sin(a) * 30;
      WCG.tube(K, [x, 46, z], [x, 43.5, z], 0.15, WCG.dark, 5);
      const dx = T.x - x, dz = T.z - z, l = Math.hypot(dx, dz);
      WCG.tube(K, [x, 43.5, z], [x + dx / l * 1.6, 41.6, z + dz / l * 1.6], 1.1, WCG.dark, 10, 0, true, 0.9);
      WCG.disc(K, x + dx / l * 1.65, 41.55, z + dz / l * 1.65, 0, 0.7, 8, L, 16, true);
    }
    for (let z = -60; z < 70; z += 17) for (const x of [28, 51, 74, 99, 117]) if (!(x > 86 && z > 22)) { K.box(x - 6, 47.6, z + 6, x + 6, 48.4, z + 10, [200, 202, 204]); K.box(x - 5.6, 47.5, z + 6.4, x + 5.6, 47.6, z + 9.6, L, 16); for (const s of [-5, 5]) WCG.tube(K, [x + s, 48.4, z + 8], [x + s, 52, z + 8], 0.08, WCG.dark, 4); }
    for (let z = -64; z < 18; z += 14) for (const x of [-12, 8]) { K.box(x - 5, 45.4, z - 2.5, x + 5, 46, z + 2.5, [200, 202, 204]); K.box(x - 4.6, 45.3, z - 2.1, x + 4.6, 45.4, z + 2.1, L, 16); }
    for (const z of [34, 50, 66]) for (const x of [97, 117]) { K.box(x - 5.5, 39.6, z - 5.5, x + 5.5, 40, z + 5.5, [210, 212, 214]); K.box(x - 5.1, 39.5, z - 5.1, x + 5.1, 39.6, z + 5.1, L, 16); }
  },
  // ---- the showroom ----
  show(K) {
    const T = DEALER.DEF.westco.turn, D = WCG.dark, F = WCG.face;
    // the turntable: set in a dark ring in the floor, a brushed steel drum, a graphite top with fine rings, a ring
    // of cyan light round its rim
    WCG.disc(K, T.x, 0.32, T.z, T.r, T.r + 0.8, 48, [24, 24, 26], 0);
    WCG.band(K, T.x, T.z, T.r - 0.2, 0.3, 1.05, 48, [176, 180, 186]); WCG.band(K, T.x, T.z, T.r - 0.2, 1.05, 1.35, 48, WCG.cyan, 16);
    WCG.disc(K, T.x, 1.35, T.z, T.r - 1.2, T.r - 0.2, 48, [150, 154, 160], 0); WCG.band(K, T.x, T.z, T.r - 1.2, 1.35, T.y - 0.02, 48, [150, 154, 160]);
    WCG.disc(K, T.x, T.y - 0.02, T.z, 0, T.r - 1.2, 48, [50, 52, 58], 3);
    for (let r = 4; r < T.r - 2; r += 3.2) WCG.disc(K, T.x, T.y - 0.005, T.z, r, r + 0.18, 48, [80, 84, 92], 0);
    WCG.disc(K, T.x, T.y, T.z, 0, 15, 32, [36, 38, 42], 0); WCG.disc(K, T.x, T.y, T.z, 15, 20, 32, [44, 46, 52], 0);
    // the feature wall behind it: six backlit panels in a white frame, dark slots between them, AUTO GALLERY in
    // neon on a dark band over them, three wheels on show, a long white bench along its foot
    const zw = -72.9;
    K.box(-96, 0.3, zw, -22, 46, zw + 0.8, [246, 246, 246]);
    for (let k = 0; k < 6; k++) {
      const x0 = -92.5 + k * 11.2, x1 = x0 + 9.2;
      K.box(x0 - 0.4, 5, zw + 0.8, x1 + 0.4, 39, zw + 1.3, D); K.box(x0, 5.4, zw + 1.3, x1, 38.6, zw + 1.4, [222, 234, 246], 16);
    }
    K.box(-94, 40, zw + 0.8, -24, 45, zw + 1.6, WCG.dark2);
    WCG.neon(K, 'AUTO GALLERY', { x: -59, y: 41.2, z: zw + 1.9, h: 2.6, r: 0.2 });
    for (const x of [-81.6, -59, -36.4]) {
      WCG.tube(K, [x, 21, zw + 1.4], [x, 21, zw + 3], 0.5, WCG.steel, 8);
      WCG.wheel(K, [x, 21, zw + 4.5], [0, 0, 1], 6.6, 3, x === -59 ? [40, 42, 46] : [200, 204, 210], [200, 30, 30]);
    }
    K.box(-84, 0.3, zw + 2, -34, 4.4, zw + 9, WCG.white); K.box(-84, 4.4, zw + 2, -34, 4.8, zw + 9, [226, 228, 230]);
    // (on the bench: a helmet, a folded jacket, a scale model under glass)
    K.L.ball(...K.P(-74, 7.6, zw + 5.5), 2.9, 2.8, 3.2, K.c(WCG.white), 0); K.box(-76.6, 6.4, zw + 7.4, -71.4, 8.2, zw + 8.2, [30, 32, 36], 3);
    K.box(-62, 4.8, zw + 3.5, -54, 6.2, zw + 7.5, [28, 30, 34]);
    K.box(-46, 4.8, zw + 3.4, -38, 9.6, zw + 7.6, WCG.glass, 20); K.box(-45, 4.8, zw + 4.6, -39, 6, zw + 6.4, [200, 30, 30]);
    // a car on show by the front glass, angled toward the street
    WCG.shadow(K, -60, 0.32, 50, 25, 11.5, 0.25, [186, 188, 192]); WCG.car(K, 'mclaren', -60, 0.3, 50, 0.25, [255, 112, 18], [30, 30, 32]);
    // two sales desks between it and the turntable: the salesman's chair on the turntable's side, two client
    // chairs, a pendant over each
    for (const x of [-86, -56]) {
      WCG.desk(K, x, 22, 0, 16, 7.4);
      WCG.ochair(K, x, 15.5, 0, 0.3, [226, 226, 224], [200, 202, 204]);
      for (const s of [-4.2, 4.2]) WCG.cchair(K, x + s, 30.5, Math.PI, 0.3);
      K.cyl(x, 30, 22, 1.6, 2.4, WCG.dark, 12); WCG.tube(K, [x, 46, 22], [x, 32.4, 22], 0.06, WCG.dark, 4);
      WCG.disc(K, x, 29.95, 22, 0, 1.3, 10, WCG.ledW, 16, true);
    }
    WCG.plant(K, -84, 69, 20, WCG.dark, 0.3, 4); WCG.plant(K, -26, 69, 18, WCG.white, 0.3, 5);
    // the reception desk facing the door, the video wall behind it, steel letters, a halo of light over it
    const rz = 40;
    K.box(-15, 0.3, rz - 2.6, 9, 10.4, rz + 2.6, WCG.white); K.box(-15.6, 10.4, rz + 0.6, 9.6, 11.2, rz + 3.6, WCG.wood);
    K.box(-15, 0.3, rz + 2.6, 9, 0.9, rz + 2.8, WCG.cyan, 16); K.box(-14, 7, rz - 6, 8, 7.6, rz - 2.6, [244, 245, 246]);
    for (const [x0, x1] of [[-15, -13.6], [6.6, 8]]) K.box(x0, 0.3, rz - 6, x1, 7, rz - 2.6, [244, 245, 246]);
    WCG.monitor(K, -6, 7.6, rz - 3.6, Math.PI, 8); WCG.ochair(K, -6, rz - 9, 0, 0.3); WCG.ochair(K, 3, rz - 9, 0.4, 0.3);
    K.box(-14, 12, 24, 8, 34, 24.6, D); K.box(-13, 13, 24.6, 7, 33, 25, [20, 22, 26]);
    for (let k = 0; k < 10; k++) { const c = [30 + k * 4, 80 + k * 14, 150 + k * 9]; K.box(-12.4 + k * 1.84, 13.6, 25, -12.4 + (k + 1) * 1.84, 32.4, 25.1, c, 16); }
    WCG.paint(K, 'AUTO GALLERY', { x: -3, y: 37.4, z: 24.2, h: 3, col: [210, 214, 220], t: 0.35, w: 0.3 });
    WCG.paint(K, 'MANCHESTER ROAD', { x: -3, y: 9.6, z: 24.2, h: 1.2, col: [150, 154, 160], t: 0.1 });
    for (let k = 0; k < 24; k++) { const a0 = k / 24 * TAU, a1 = (k + 1) / 24 * TAU; WCG.tube(K, [-3 + Math.cos(a0) * 8, 36, rz + Math.sin(a0) * 8], [-3 + Math.cos(a1) * 8, 36, rz + Math.sin(a1) * 8], 0.35, WCG.ledW, 5, 16); }
    for (let k = 0; k < 3; k++) { const a = k / 3 * TAU; WCG.tube(K, [-3 + Math.cos(a) * 8, 36, rz + Math.sin(a) * 8], [-3 + Math.cos(a) * 8, 46, rz + Math.sin(a) * 8], 0.05, WCG.dark, 3); }
    K.box(-6.5, 0.3, 66, 5.5, 0.42, 73, [70, 72, 76]);
    WCG.plant(K, -13, 69, 16, WCG.dark, 0.3, 6); WCG.plant(K, 11, 69, 16, WCG.dark, 0.3, 7);
    // the brand corner by the workshop's glass: display cubes with a helmet, a model and a key in a case, and a
    // configurator screen on a stand
    for (const [z, h] of [[-10, 8], [-3, 11], [4, 6.5]]) {
      K.box(-31, 0.3, z - 3, -25, 0.3 + h, z + 3, WCG.white);
      if (h === 8) { K.L.ball(...K.P(-28, h + 3, z), 2.6, 2.5, 2.8, K.c([200, 30, 30]), 0); K.box(-30, h + 1.8, z - 2, -29.6, h + 3.8, z + 2, [24, 24, 28], 3); }
      if (h === 11) { K.box(-30.4, h + 0.3, z - 2.4, -25.6, h + 4.6, z + 2.4, WCG.glass, 20); K.box(-29, h + 0.3, z - 0.8, -27, h + 1.4, z + 0.8, [20, 20, 22]); K.box(-28.4, h + 1.4, z - 0.3, -27.6, h + 1.8, z + 0.3, [200, 160, 60]); }
      if (h === 6.5) { K.box(-30, h + 0.3, z - 2.2, -26, h + 1.4, z + 2.2, [255, 112, 18]); K.box(-29.4, h + 1.4, z - 1, -26.6, h + 2.2, z + 1, [30, 32, 36], 3); }
    }
    // the configurator: a tall touch screen on a stand in the lobby, turned to the room
    const kT = WCG.at(K, 11, 31, WCG.face(-1, 1));
    kT.box(-2.5, 0.3, -2, 2.5, 1, 2, [200, 202, 204]); kT.box(-0.6, 1, -0.6, 0.6, 9, 0.6, WCG.white);
    kT.box(-4.5, 9, -1, 4.5, 24, 1, [20, 22, 26]); kT.box(-3.9, 9.6, 1, 3.9, 23.4, 1.1, [70, 150, 210], 16);
    WCG.paint(K, 'BUILD YOURS', { x: kT.p(0, 0, 0)[0], y: 20.6, z: kT.p(0, 0, 0)[2], h: 0.9, R: kT.d(1, 0, 0), N: kT.d(0, 0, 1), col: [236, 246, 255], t: 0.03 });
    WCG.lounge(K); WCG.cafe(K); WCG.mezz(K);
  },
  // ---- under the mezzanine: the customers' lounge ----
  lounge(K) {
    const F = WCG.face, grey = [168, 170, 174], cog = [146, 88, 54], cream = [226, 220, 206];
    for (const [z, sc, cc] of [[-26, grey, cog], [18, cog, cream]]) {
      K.box(-126, 0.3, z - 15, -100, 0.45, z + 15, [118, 122, 128]);
      WCG.sofa(K, -121, z, F(1, 0), 24, sc);
      for (const dz of [-9, 9]) WCG.lchair(K, -103, z + dz, F(-1, 0), cc);
      if (z < 0) WCG.ctable(K, -111, z, 4.2); else WCG.ctable(K, -111, z, 3.6, 0.3, 4);
      WCG.tube(K, [-125.5, 0.3, z + 13], [-125.5, 15, z + 13], 0.3, WCG.dark, 6); WCG.tube(K, [-125.5, 15, z + 13], [-123.6, 16.6, z + 13], 0.3, WCG.dark, 6);
      K.cyl(-123.6, 14.2, z + 13, 1.8, 2.4, [236, 226, 206], 12); K.cyl(-125.5, 0.3, z + 13, 1.6, 0.4, WCG.dark, 10);
      K.cyl(-125, 0.3, z - 13, 2, 5, WCG.wood, 12);
    }
    WCG.plant(K, -124, 46, 16, WCG.white, 0.3, 8); WCG.plant(K, -100, 44, 10, WCG.dark, 0.3, 9); WCG.plant(K, -124, -44, 16, WCG.white, 0.3, 10);
  },
  // ---- the coffee bar at the back of the lounge ----
  cafe(K) {
    const wal = [104, 72, 50], top = [242, 240, 236], st = WCG.steel;
    // the back counter (walnut, a white top), a tall glass-fronted fridge of drinks, floating shelves of cups
    K.box(-127, 0.3, -73, -105, 9.3, -67.5, wal); K.box(-127, 9.3, -73, -105, 10, -67.2, top);
    for (let x = -126; x < -105; x += 5.4) K.box(x, 1, -67.55, x + 5, 8.8, -67.45, shadeRGB(wal, 0.9));
    K.box(-104, 0.3, -73, -97.5, 18, -67, [40, 42, 46]); WCG.q(K, [-103.4, 1.5, -66.9], [-98.1, 1.5, -66.9], [-98.1, 17.2, -66.9], [-103.4, 17.2, -66.9], [0, 0, 1], WCG.glass, 20);
    for (let y = 2; y < 17; y += 3.7) { K.box(-103.4, y, -72.6, -98.1, y + 0.2, -67.4, [200, 204, 208]); for (let x = -102.8; x < -98.4; x += 1.1) K.cyl(x, y + 0.2, -69, 0.42, 2.6, [[60, 140, 60], [200, 60, 40], [60, 90, 180], [230, 180, 50]][(Math.floor((x - y) * 3) % 4 + 4) % 4], 6); }
    K.box(-103.6, 1.5, -67, -103.2, 17.2, -66.6, WCG.white, 16);
    for (const y of [13.5, 17.5]) { K.box(-126, y, -73, -116, y + 0.6, -70.4, WCG.wood); for (let x = -125; x < -116.5; x += 1.6) K.cyl(x, y + 0.6, -71.6, 0.55, 1.1, WCG.white, 8); }
    // the espresso machine: a steel body, two group heads with their handles, cups warming on top; the grinder
    const ex = -114; K.box(ex - 4, 10, -72.6, ex + 4, 15.6, -68.4, st); K.box(ex - 4.2, 15.6, -72.8, ex + 4.2, 16, -68.2, [60, 62, 66]);
    for (const s of [-2, 2]) { K.cyl(ex + s, 11.8, -67.9, 0.9, 1.2, [30, 30, 32], 10); WCG.tube(K, [ex + s, 12, -67.6], [ex + s, 12, -64.6], 0.25, [30, 30, 32], 6, 0, true); K.cyl(ex + s, 10, -67.6, 0.6, 1, WCG.white, 8); }
    K.box(ex - 3.6, 10, -68.4, ex + 3.6, 10.5, -66.6, [40, 42, 46]);
    for (let k = 0; k < 4; k++) K.cyl(ex - 3 + k * 2, 16, -70.5, 0.6, 1, WCG.white, 8);
    K.box(-108, 10, -72, -105.6, 12, -69.6, [30, 30, 32]); K.cyl(-106.8, 12, -70.8, 1, 3, [40, 42, 46], 10); K.cone(-106.8, 15, -70.8, 1.4, 2.6, [120, 90, 60], 10);
    // a menu board on the wall
    K.box(-115, 11.6, -73, -105.5, 20.6, -72.6, [26, 28, 30]);
    WCG.paint(K, 'COFFEE', { x: -110.2, y: 18, z: -72.5, h: 1.5, col: [236, 236, 230], t: 0.05 });
    for (let k = 0; k < 4; k++) K.box(-114, 16.4 - k * 1.3, -72.55, -107 + (k % 2) * 1.2, 16.6 - k * 1.3, -72.5, [200, 200, 196]);
    // the front bar: fluted walnut, a white top, three stools
    K.box(-126, 0.3, -57, -106, 10, -53, WCG.white); K.box(-126.6, 10, -57, -105.4, 10.8, -51.6, top);
    for (let x = -125.6; x < -106; x += 1.2) K.box(x, 0.8, -53.1, x + 0.7, 9.6, -52.8, wal);
    for (const x of [-121, -115.5, -110]) {
      K.cyl(x, 0.3, -48.6, 2, 0.4, WCG.dark, 12); K.cyl(x, 0.7, -48.6, 0.4, 7.6, st, 8);
      WCG.disc(K, x, 4.2, -48.6, 1.4, 1.7, 12, st, 0); WCG.disc(K, x, 4.2, -48.6, 1.4, 1.7, 12, st, 0, true);
      K.cyl(x, 8.3, -48.6, 2.1, 0.9, [40, 42, 46], 14); K.box(x - 1.8, 9.2, -47.2, x + 1.8, 12, -46.8, [40, 42, 46]);
    }
    WCG.paint(K, 'CAFE', { x: -116, y: 5, z: -52.75, h: 1.6, col: [236, 230, 210], t: 0.05 });
  },
  // ---- the mezzanine lounge, behind its glass ----
  mezz(K) {
    const y = 26.3, F = WCG.face, grey = [190, 192, 196], navy = [40, 52, 80];
    // a television on the back wall over a low console, a sofa and two chairs round a table, a rug
    K.box(-124, y, -73, -100, y + 4, -69, WCG.wood); K.box(-122, y + 8, -72.9, -102, y + 19.4, -72.3, [16, 16, 18]); K.box(-121.6, y + 8.4, -72.3, -102.4, y + 19, -72.2, [40, 90, 150], 16);
    K.box(-126, y, -66, -100, y + 0.15, -40, [96, 100, 108]);
    WCG.sofa(K, -112, -46, F(0, -1), 24, navy, y); WCG.lchair(K, -123, -58, F(1, 0), grey, y); WCG.lchair(K, -101, -58, F(-1, 0), grey, y);
    WCG.ctable(K, -112, -58, 3.4, y, 5);
    // the delivery table: round, white, six chairs, a pendant over it
    for (const z of [-20, 8]) {
      K.cyl(-112, y, z, 3, 0.4, WCG.dark, 16); K.cyl(-112, y + 0.4, z, 0.8, 7.2, WCG.dark, 10); K.cyl(-112, y + 7.6, z, 7, 0.5, WCG.white, 28);
      for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + 0.3; WCG.cchair(K, -112 + Math.cos(a) * 9.5, z + Math.sin(a) * 9.5, F(-Math.cos(a), -Math.sin(a)), y, k % 2 ? [60, 62, 66] : null); }
      WCG.tube(K, [-112, 46, z], [-112, 40, z], 0.06, WCG.dark, 4); K.cone(-112, 37.6, z, 3.6, 2.4, [30, 32, 36], 16); WCG.disc(K, -112, 37.55, z, 0, 3, 16, WCG.ledW, 16, true);
    }
    // by the front glass: two chairs looking out over the forecourt, a bar cabinet, plants
    for (const x of [-122, -108]) WCG.lchair(K, x, 44, F(0, 1), [226, 220, 206], y);
    K.cyl(-115, y, 44, 2, 4.4, WCG.wood, 14);
    K.box(-127.5, y, 24, -122, y + 9, 36, WCG.wood); for (let k = 0; k < 6; k++) K.cyl(-124.8, y + 9, 25.5 + k * 1.8, 0.5, 3, [80, 30, 40], 6);
    WCG.plant(K, -102, 48, 16, WCG.white, y, 11); WCG.plant(K, -126, -32, 12, WCG.dark, y, 12); WCG.plant(K, -100, -32, 12, WCG.dark, y, 13);
    WCG.paint(K, 'LOUNGE', { x: -96.05, y: y + 3.2, z: -10, h: 1.6, R: [0, 0, -1], N: [1, 0, 0], col: [236, 238, 240], t: 0.04 });
  },
  // ---- the service lane ----
  laneIn(K) {
    const Y = [236, 190, 40], D = WCG.dark;
    // floor paint: grey bands along the edges with a cyan line, a stop line and arrows, a trench drain at the door
    for (const x of [20.5, 81.5]) { K.box(x - 1.6, 0.3, -56, x + 1.6, 0.33, 72, [150, 154, 160]); K.box(x - 0.3, 0.33, -56, x + 0.3, 0.35, 72, WCG.cyan); }
    K.box(24, 0.3, -44, 78, 0.34, -42.6, [236, 236, 232]);
    WCG.paint(K, 'STOP', { x: 51, y: 0.32, z: -36, h: 5, R: [1, 0, 0], U: [0, 0, -1], N: [0, 1, 0], col: [236, 236, 232], t: 0.03, w: 0.5 });
    for (const z of [40, 4]) { K.box(50, 0.3, z - 6, 52, 0.34, z + 6, [236, 236, 232]); WCG.q(K, [46, 0.34, z - 6], [56, 0.34, z - 6], [51, 0.34, z - 12], [51, 0.34, z - 12], [0, 1, 0], [236, 236, 232]); }
    K.box(18, 0.3, 66, 84, 0.36, 68, [40, 42, 44]); for (let x = 19; x < 84; x += 1.3) K.box(x, 0.36, 66.1, x + 0.5, 0.4, 67.9, [120, 124, 128]);
    // the glass sectional door, rolled up: its sections lying under the ceiling on their tracks, the tracks down
    // the jambs, the opener's rail and motor; an air curtain over the opening
    for (let k = 0; k < 5; k++) {
      const z0 = 71 - k * 7.7, z1 = z0 - 7.5;
      K.box(19.5, 47, z1, 82.5, 47.6, z0, [210, 214, 218]);
      WCG.q(K, [20.5, 46.9, z1 + 0.8], [81.5, 46.9, z1 + 0.8], [81.5, 46.9, z0 - 0.8], [20.5, 46.9, z0 - 0.8], [0, -1, 0], WCG.glass, 20);
      K.box(20.5, 46.6, z0 - 0.8, 81.5, 47, z0 - 0.2, [190, 194, 198]);
    }
    for (const x of [18.4, 83.6]) { K.box(x - 0.5, 0.3, 72, x + 0.5, 42, 73, D); K.box(x - 0.5, 46.6, 32, x + 0.5, 47.4, 73, D); WCG.bar(K, [x, 42, 72.5], [x, 47, 69], [1, 0, 0], 0.5, 0.4, D); }
    K.box(50.4, 48, 20, 51.6, 48.6, 72, [60, 62, 66]); K.box(47, 46, 14, 55, 50.5, 22, [214, 216, 218]); K.box(48, 45.6, 15, 54, 46, 21, [60, 62, 66]);
    WCG.tube(K, [51, 50.5, 18], [51, 52, 18], 0.4, D, 6);
    K.box(20, 39, 70.4, 82, 42.6, 73, [236, 238, 240]); K.box(20.5, 38.8, 70.9, 81.5, 39, 72.6, [60, 64, 70]);
    // SERVICE RECEPTION hanging over the lane in cyan neon, facing the cars coming in
    for (const x of [28, 74]) WCG.tube(K, [x, 46.6, 48], [x, 52, 48], 0.08, D, 4);
    K.box(25, 41.2, 47.4, 77, 46.6, 48.6, WCG.dark2);
    WCG.neon(K, 'SERVICE RECEPTION', { x: 51, y: 42.4, z: 48.9, h: 2.9, r: 0.2 });
    NEON3.tube(K, [25.6, 41.6, 48.75], [76.4, 41.6, 48.75], 0.12, [230, 246, 255]);
    // the store's name on the workshop's back wall, over the tyre racks, for the street to see through the bay
    K.box(28, 33.5, -72.9, 74, 40.5, -72.4, WCG.dark2);
    WCG.neon(K, 'AUTO GALLERY SERVICE', { x: 51, y: 35, z: -72.1, h: 3.8, r: 0.24 });
    // the safety kerbs along the lane's sides through the workshop (yellow and black), with yellow bollards
    for (const x of [17, 85]) {
      K.box(x - 1, 0.3, -58, x + 1, 1.8, 22, D);
      for (let z = -57; z < 22; z += 4) K.box(x - 1.02, 0.3, z, x + 1.02, 1.82, z + 2, Y);
      for (let z = -52; z < 22; z += 14.6) { K.cyl(x, 0.3, z, 1.1, 9, Y, 10); K.cyl(x, 9.3, z, 1.15, 0.6, D, 10); }
    }
    // a key drop box by the office's door and a service advisor's tablet stand at the lane's edge
    K.box(86.5, 0.3, 38.5, 89.5, 12, 41.5, [60, 62, 66]); K.box(86.4, 9, 39.2, 86.5, 10, 40.8, [20, 20, 22]);
    WCG.paint(K, 'KEYS', { x: 86.38, y: 6.5, z: 40, h: 1, R: [0, 0, 1], N: [-1, 0, 0], col: [236, 238, 240], t: 0.03 });
  },
  // ---- the workshop's machines ----
  // a tyre standing at c with its axle along n (no wheel in it: its hole shows)
  tyre(K, c, n, r, w) {
    const h = w / 2, P = t => [c[0] + n[0] * t, c[1] + n[1] * t, c[2] + n[2] * t];
    WCG.tube(K, P(-h), P(h), r, [30, 30, 32], 10, 0, true); WCG.tube(K, P(-h - 0.04), P(h + 0.04), r * 0.58, [12, 12, 14], 10, 0, true);
  },
  // a four-post lift (or, align set, the alignment rack): posts at the corners, cross beams carrying two runways at
  // height ry, flip-up ramps, turnplates and slip plates on the alignment rack
  lift4(K, cx, z0, z1, ry, align) {
    const D = WCG.dark, P = [70, 74, 80], hx = 13, Y = [236, 190, 40];
    for (const x of [cx - hx - 2, cx + hx + 2]) for (const z of [z0 - 1.5, z1 + 1.5]) {
      K.box(x - 1.6, 0.3, z - 1.6, x + 1.6, 30, z + 1.6, P); K.box(x - 2.4, 0.3, z - 2.4, x + 2.4, 1, z + 2.4, D); K.box(x - 1.8, 30, z - 1.8, x + 1.8, 31, z + 1.8, D);
      for (let y = 4; y < 29; y += 3) K.box(x - 1.65, y, z - 0.3, x + 1.65, y + 0.4, z + 0.3, [40, 42, 46]);
      for (let k = 0; k < 4; k++) K.box(x - 2.8 + k * 1.4, 0.3, z - 3.2, x - 2.2 + k * 1.4, 0.34, z - 2.6, Y);
    }
    for (const z of [z0 - 1.5, z1 + 1.5]) K.box(cx - hx - 3.6, ry - 2.6, z - 1.4, cx + hx + 3.6, ry - 0.4, z + 1.4, P);
    for (const sx of [-1, 1]) {
      const x = cx + sx * 8;
      K.box(x - 3.2, ry - 1, z0, x + 3.2, ry, z1, [150, 154, 160]); K.box(x - 3.4, ry - 1.6, z0, x - 3.2, ry, z1, Y); K.box(x + 3.2, ry - 1.6, z0, x + 3.4, ry, z1, Y);
      for (let z = z0 + 1; z < z1; z += 1.6) K.box(x - 3, ry, z, x + 3, ry + 0.08, z + 0.4, [120, 124, 130]);
      if (align) { K.cyl(x, ry, z1 - 6, 2.8, 0.3, [190, 194, 198], 16); WCG.disc(K, x, ry + 0.31, z1 - 6, 0, 2.2, 16, [150, 154, 160], 0); K.box(x - 2.8, ry, z0 + 4, x + 2.8, ry + 0.25, z0 + 10, [200, 204, 208]); }
      // (the ramps at the far end: down to the floor on the alignment rack, folded up on the raised lift)
      if (align) WCG.q(K, [x - 3.2, ry, z0], [x + 3.2, ry, z0], [x + 3.2, 0.3, z0 - 9], [x - 3.2, 0.3, z0 - 9], [0, 1, -0.7], [150, 154, 160]);
      else K.box(x - 3.2, ry, z0 - 0.6, x + 3.2, ry + 6, z0, [150, 154, 160]);
    }
    // the power unit on a post, its hoses, a rolling jack between the runways
    K.box(cx + hx + 4, 6, z1 - 1, cx + hx + 7, 14, z1 + 3, [200, 40, 40]); WCG.tube(K, [cx + hx + 5.5, 6, z1 + 1], [cx + hx + 3.6, ry - 2, z1 + 1.5], 0.3, D, 5);
    K.box(cx - 5, ry - 0.6, (z0 + z1) / 2 - 2, cx + 5, ry + 1.2, (z0 + z1) / 2 + 2, [200, 40, 40]);
  },
  // a clear-floor two-post lift at (cx, cz) across x: two posts, the overhead beam, the carriages at height ry with
  // their swing arms and pads under the car, the hydraulic cylinder, the safety bar
  lift2(K, cx, cz, ry) {
    const P = [70, 74, 80], D = WCG.dark, Y = [236, 190, 40];
    for (const s of [-1, 1]) {
      const x = cx + s * 15;
      K.box(x - 2, 0.3, cz - 2.4, x + 2, 44, cz + 2.4, P); K.box(x - 3, 0.3, cz - 3.4, x + 3, 1.2, cz + 3.4, D);
      K.box(x - s * 2 - 0.8, 2, cz - 1.6, x - s * 2, 43, cz + 1.6, [40, 42, 46]);
      WCG.tube(K, [x, 1.2, cz + 2.6], [x, 30, cz + 2.6], 0.9, [190, 194, 198], 10, 0, true);
      K.box(x - s * 2 - 2.6, ry - 3, cz - 2.2, x - s * 2, ry + 2, cz + 2.2, [200, 40, 40]);
      for (const dz of [-1, 1]) {
        const ex = cx + s * 6, ez = cz + dz * 11;
        WCG.bar(K, [x - s * 3, ry - 1, cz + dz * 1.4], [ex, ry - 1, ez], [0, 1, 0], 0.9, 0.9, [200, 40, 40]);
        K.cyl(ex, ry - 1, ez, 1.4, 1.6, [30, 30, 32], 10);
      }
      for (let k = 0; k < 5; k++) K.box(x - 3.4 + k * 1.4, 0.3, cz + 3.6, x - 2.8 + k * 1.4, 0.34, cz + 4.4, Y);
      K.box(x - 1, 33, cz - 2.6, x + 1, 36, cz - 2.4, [200, 30, 30]);
    }
    K.box(cx - 17, 44, cz - 1.6, cx + 17, 47, cz + 1.6, P);
    WCG.tube(K, [cx - 15, 45.5, cz - 1.8], [cx + 15, 45.5, cz - 1.8], 0.3, Y, 6);
  },
  // a row of tool cabinets along x = at (their fronts facing -x), from z0 to z1: roll cabs with drawers and
  // handles, top chests, a stainless worktop across them, a pegboard of tools and a light over it
  cabinets(K, at, z0, z1) {
    const G = [56, 58, 64], R = [200, 40, 40], St = WCG.steel, n = Math.round((z1 - z0) / 9.4), w = (z1 - z0) / n;
    for (let k = 0; k < n; k++) {
      const za = z0 + k * w + 0.2, zb = za + w - 0.4, red = k % 3 === 1;
      K.box(at, 1.4, za, at + 5.6, 11, zb, red ? R : G);
      for (const z of [za + 0.8, zb - 0.8]) for (const x of [at + 0.8, at + 4.8]) K.cyl(x, 0.3, z, 0.55, 1.1, [24, 24, 26], 8);
      for (let d = 0; d < 6; d++) { const y = 2 + d * 1.5; K.box(at - 0.1, y, za + 0.3, at, y + 1.3, zb - 0.3, red ? shadeRGB(R, 0.92) : shadeRGB(G, 1.1)); K.box(at - 0.4, y + 0.9, za + 1.4, at - 0.1, y + 1.15, zb - 1.4, St); }
      K.box(at + 0.4, 11, za, at + 5.6, 11.6, zb, St);
      K.box(at + 0.8, 11.6, za + 0.2, at + 5.4, 18, zb - 0.2, red ? R : G);
      for (let d = 0; d < 4; d++) { const y = 12.2 + d * 1.4; K.box(at + 0.7, y, za + 0.5, at + 0.8, y + 1.2, zb - 0.5, red ? shadeRGB(R, 0.92) : shadeRGB(G, 1.1)); K.box(at + 0.4, y + 0.8, za + 1.6, at + 0.7, y + 1.05, zb - 1.6, St); }
      K.box(at + 0.6, 18, za, at + 5.6, 18.5, zb, St);
    }
    // the pegboard and its tools: spanners in a row, screwdrivers, a hammer, pliers
    K.box(at + 5, 20, z0, at + 5.6, 34, z1, [214, 216, 218]);
    for (let z = z0 + 2; z < z1 - 2; z += 1.4) { const L = 2.4 + ((z * 7) % 3); K.box(at + 4.8, 30 - L, z - 0.18, at + 5, 30, z + 0.18, [176, 180, 186]); }
    for (let z = z0 + 4; z < z1 - 4; z += 3.2) { WCG.tube(K, [at + 4.6, 22, z], [at + 4.6, 25.5, z], 0.35, [(z * 13) % 2 > 1 ? 200 : 40, 40, (z * 13) % 2 > 1 ? 40 : 160], 6); WCG.tube(K, [at + 4.6, 25.5, z], [at + 4.6, 27.5, z], 0.1, St, 4); }
    K.box(at, 34.5, z0, at + 5.6, 35.5, z1, [200, 202, 204]); K.box(at + 0.2, 34.4, z0 + 1, at + 2, 34.5, z1 - 1, WCG.ledW, 16);
  },
  // a hose reel on the ceiling: its bracket, a drum along x with the hose wound on it, the hose hanging down to a
  // coupling at height y1
  reel(K, x, y, z, col, y1) {
    K.box(x - 2.4, y + 3, z - 1, x + 2.4, y + 3.6, z + 1, WCG.dark);
    for (const s of [-1.8, 1.8]) K.box(x + s - 0.2, y - 0.5, z - 0.6, x + s + 0.2, y + 3, z + 0.6, WCG.dark);
    WCG.tube(K, [x - 1.6, y, z], [x + 1.6, y, z], 2.6, [60, 62, 66], 12, 0, true); WCG.tube(K, [x - 1.3, y, z], [x + 1.3, y, z], 2.75, col, 12, 0, false);
    WCG.tube(K, [x, y - 2.7, z], [x + 0.3, y1, z + 0.4], 0.32, col, 6); WCG.tube(K, [x + 0.3, y1, z + 0.4], [x + 0.3, y1 - 2, z + 0.4], 0.5, [190, 194, 198], 6, 0, true);
  },
  // a diagnostic cart: a frame on castors, shelves, a scan tool and laptop on top, cables coiled on hooks
  cart(K, x, z, a) {
    const T = WCG.at(K, x, z, a), G = [56, 58, 64];
    for (const sx of [-3.4, 3.4]) for (const sz of [-2.2, 2.2]) { T.cyl(sx, 0.3, sz, 0.6, 1.2, [24, 24, 26], 8); T.box(sx - 0.4, 1.5, sz - 0.4, sx + 0.4, 15, sz + 0.4, G); }
    for (const y of [1.5, 8, 14.4]) T.box(-3.8, y, -2.6, 3.8, y + 0.6, 2.6, y > 14 ? WCG.white : G);
    T.box(-3, 15, -1.8, 3, 15.4, 1.8, [36, 38, 42]); T.bar([0, 15.4, -1.8], [0, 19.6, -2.6], [1, 0, 0], 3, 0.15, [36, 38, 42]); T.bar([0, 15.6, -1.75], [0, 19.4, -2.48], [1, 0, 0], 2.7, 0.04, [80, 150, 210], 16);
    T.box(-3, 8.6, -1.6, 0, 10.4, 1.4, [230, 120, 30]); T.box(0.6, 8.6, -1.4, 3, 12.4, 1.4, [40, 42, 46]);
    for (let k = 0; k < 8; k++) { const an = k / 8 * TAU; T.tube([3.9, 11 + Math.sin(an) * 2, Math.cos(an) * 2], [3.9, 11 + Math.sin(an + TAU / 8) * 2, Math.cos(an + TAU / 8) * 2], 0.22, [24, 24, 26], 4); }
  },
  // a tyre changer: its cabinet, the clamping table with four jaws, the tower and arm with the mounting head, pedals
  changer(K, x, z, a) {
    const T = WCG.at(K, x, z, a), R = [200, 40, 40], G = [56, 58, 64];
    T.box(-4.5, 0.3, -4, 4.5, 8, 4, G); T.box(-4.6, 8, -4.1, 4.6, 8.6, 4.1, R);
    T.cyl(0, 8.6, 0, 4.4, 0.8, [190, 194, 198], 16);
    for (let k = 0; k < 4; k++) { const an = k / 4 * TAU + 0.4; T.box(Math.cos(an) * 3.4 - 0.6, 9.4, Math.sin(an) * 3.4 - 0.6, Math.cos(an) * 3.4 + 0.6, 10.6, Math.sin(an) * 3.4 + 0.6, [40, 42, 46]); }
    T.box(-1.2, 0.3, -6.4, 1.2, 22, -4, R); T.box(-1, 20, -6, 1, 21.6, 1, G); T.box(-0.5, 12, 0.2, 0.5, 21, 1, [190, 194, 198]); T.box(-0.9, 11, 0, 0.9, 12.4, 1.4, [40, 42, 46]);
    for (const sx of [-2.4, 0, 2.4]) T.box(sx - 0.7, 0.3, 4, sx + 0.7, 1, 6, [40, 42, 46]);
    T.box(4.5, 4, -2, 6, 9, 2, R);
  },
  // a wheel balancer: its body, a display on a mast, the shaft with a wheel on it, the hood raised behind it
  balancer(K, x, z, a) {
    const T = WCG.at(K, x, z, a), G = [56, 58, 64];
    T.box(-4, 0.3, -3, 4, 9, 3, G); T.box(-4.2, 9, -3.2, 4.2, 9.6, 3.2, [200, 40, 40]);
    T.box(-0.6, 9.6, -3, 0.6, 18, -2, G); T.box(-3.4, 18, -3, 3.4, 22.4, -2.2, [20, 22, 26]); T.box(-3, 18.4, -2.2, 3, 22, -2.1, [80, 200, 120], 16);
    T.tube([4, 8, 0], [8, 8, 0], 0.4, [190, 194, 198], 8, 0, true);
    WCG.wheel(K, T.p(9, 8, 0), T.d(1, 0, 0), 6, 2.6, [200, 204, 210]);
    T.bar([6, 9.6, -3], [9, 17, -4], [1, 0, 0], 3.6, 0.3, [190, 40, 40]);
  },
  // the tyre racks at the end of the lane: orange uprights, blue beams, three tiers of tyres two deep
  tyreRack(K, x0, x1, z0, z1) {
    const O = [230, 120, 30], B = [30, 80, 160];
    for (const x of [x0, (x0 + x1) / 2, x1]) for (const z of [z0, z1]) K.box(x - 0.6, 0.3, z - 0.6, x + 0.6, 34, z + 0.6, O);
    for (const y of [11, 22.5, 34]) for (const z of [z0, z1]) K.box(x0, y - 1.4, z - 0.5, x1, y, z + 0.5, B);
    for (const yb of [0.3, 11, 22.5]) for (const z of [z0 + 3.2, z1 - 3.2]) for (let x = x0 + 2.2; x < x1 - 1.4; x += 2.75) WCG.tyre(K, [x, yb + 3.4, z], [1, 0, 0], 3.3, 2.3);
    for (const y of [11, 22.5]) K.box(x0, y - 0.2, z0, x1, y, z1, [150, 154, 160]);
  },
  // ---- the workshop ----
  shop(K) {
    const D = WCG.dark, Y = [236, 190, 40], G = [150, 154, 160];
    // floor paint: each bay outlined in grey
    for (const [x0, z0, x1, z1] of [[-19, -72, 14, -26], [-19, -24, 14, 21], [88, -36, 121, 20]]) {
      K.box(x0, 0.3, z0, x1, 0.34, z0 + 0.8, G); K.box(x0, 0.3, z1 - 0.8, x1, 0.34, z1, G); K.box(x0, 0.3, z0, x0 + 0.8, 0.34, z1, G); K.box(x1 - 0.8, 0.3, z0, x1, 0.34, z1, G);
    }
    // the alignment rack with a grey RS5 on it, its targets clamped to the wheels, the camera beam in front, the
    // aligner's console beside it
    WCG.lift4(K, -2, -14, 14, 8.6, true);
    WCG.car(K, 'rs5', -2, 8.6, 0, Math.PI / 2, [120, 124, 130], [30, 30, 32]);
    for (const z of [0 + 14.4, 0 - 13.6]) for (const s of [-1, 1]) {
      const x = -2 + s * 11.6;
      K.box(x - 0.6, 10.6, z - 0.3, x + 0.6, 13.4, z + 0.3, [40, 42, 46]);
      K.box(x + s * 0.6, 9.8, z - 2.6, x + s * 1.1, 15, z + 2.6, [20, 22, 24]); K.box(x + s * 1.1, 10.4, z - 2, x + s * 1.15, 14.4, z + 2, [236, 236, 232]);
      for (let k = 0; k < 4; k++) K.box(x + s * 1.15, 10.8 + k * 0.9, z - 1.6 + (k % 2) * 1.2, x + s * 1.2, 11.4 + k * 0.9, z - 0.8 + (k % 2) * 1.2, [20, 22, 24]);
    }
    K.box(-3, 0.3, 18.6, -1, 24, 20.6, [70, 74, 80]); K.box(-18, 22, 18.8, 14, 24.4, 20.4, [70, 74, 80]);
    for (const x of [-17, 13]) { K.box(x - 1.6, 20, 17.6, x + 1.6, 24, 20, [30, 32, 36]); WCG.tube(K, [x, 22, 17.6], [x, 22, 16.8], 0.9, [20, 22, 24], 10, 0, true); }
    WCG.cart(K, 12, -2, -Math.PI / 2);
    // the four-post lift at the back with a silver 911 raised on it, an oil drain under it
    WCG.lift4(K, -2, -69, -29, 20);
    WCG.shadow(K, -2, 0.33, -49, 24, 12, Math.PI / 2, [186, 190, 192]); WCG.car(K, 'turbos', -2, 20, -49, Math.PI / 2, [178, 182, 188], [30, 30, 32]);
    K.cyl(8, 0.3, -40, 2.6, 6, Y, 12); K.cone(8, 6.3, -40, 3.6, 2.2, Y, 12); WCG.tube(K, [8, 8.5, -40], [8, 16, -40], 0.4, [60, 62, 66], 6);
    // the two-post lift with a yellow Urus up on it, the wall of tool cabinets behind, carts and a drum of oil
    WCG.lift2(K, 105, -8, 13);
    WCG.shadow(K, 105, 0.33, -8, 26, 13, Math.PI / 2, [184, 188, 190]); WCG.car(K, 'urus', 105, 14.5, -8, -Math.PI / 2, [255, 200, 40], [30, 30, 32]);
    WCG.cabinets(K, 122.4, -36, 20);
    WCG.cart(K, 93, 15, Math.PI); WCG.cart(K, 12, -34, -Math.PI / 2);
    K.cyl(118, 0.3, 16, 2.4, 8, [30, 80, 160], 14); K.cyl(118, 8.3, 16, 2.5, 0.3, [20, 60, 130], 14);
    K.box(96, 0.3, -32, 101, 3.6, -26, [200, 40, 40]); WCG.tube(K, [98.5, 2.4, -26], [98.5, 9, -20], 0.3, [40, 42, 46], 5);
    // a mechanic's creeper and jack stands under the raised 911, wheel chocks, a parts washer and an air compressor
    const cr = WCG.at(K, -8, -44, 0.3); cr.box(-2.6, 1.2, -8, 2.6, 1.8, 8, [200, 40, 40]); cr.box(-2.2, 1.8, 5, 2.2, 2.4, 8, [30, 30, 32]);
    for (const [sx, sz] of [[-2, -7], [2, -7], [-2, 7], [2, 7]]) cr.cyl(sx, 0.3, sz, 0.5, 0.9, [24, 24, 26], 8);
    for (const [x, z] of [[-14, -36], [10, -36], [-14, -62], [10, -62]]) { K.cone(x, 0.3, z, 2.4, 6, [200, 40, 40], 4); WCG.tube(K, [x, 5, z], [x, 11, z], 0.4, [190, 194, 198], 6, 0, true); }
    for (const z of [-70, -28]) WCG.q(K, [-12, 0.3, z - 1.5], [-12, 0.3, z + 1.5], [-12, 2.4, z], [-12, 2.4, z], [-1, 0, 0], [236, 190, 40]);
    K.box(100, 0.3, 15, 108, 9, 21, [30, 90, 60]); K.box(99.6, 9, 14.6, 108.4, 10, 21.4, [40, 110, 76]); WCG.bar(K, [100, 10, 15], [102, 16, 15], [0, 0, 1], 0.4, 4, [40, 110, 76]);
    K.cyl(115, 0.3, -35.5, 3, 10, [200, 40, 40], 14); K.box(112, 10.3, -38.5, 118, 14, -32.5, [56, 58, 64]); K.cyl(115, 14, -35.5, 1.4, 1.6, [30, 30, 32], 10);
    // hose reels on the ceiling over each bay: air (yellow), oil (black), coolant (red), and the exhaust hoses
    for (const [x, z] of [[-2, -6], [-2, -40], [105, -22]]) {
      WCG.reel(K, x - 7, 47, z, Y, 30); WCG.reel(K, x, 47, z, [30, 30, 32], 32); WCG.reel(K, x + 7, 47, z, [190, 40, 40], 31);
    }
    for (const [x, z] of [[-14, -48], [118, 4]]) { WCG.tube(K, [x, 46, z], [x, 18, z], 1.6, [24, 24, 26], 10, 0, true); WCG.tube(K, [x, 18, z], [x, 15, z + 1], 1.2, [190, 40, 40], 10, 0, true); K.box(x - 3, 45, z - 3, x + 3, 46, z + 3, D); }
    // the end of the lane: tyre racks between the tyre changer and the balancer
    WCG.tyreRack(K, 34, 68, -72.5, -60);
    WCG.changer(K, 25, -65, 0); WCG.balancer(K, 77, -65, 0);
    // the parts room behind the two-post lift: its walls, the counter and sliding window onto the lane, PARTS over
    // it, racks of boxed parts inside
    K.box(86, 0.3, -73, 88, 30, -62, [242, 243, 244]); K.box(86, 0.3, -48, 88, 30, -40, [242, 243, 244]);
    K.box(86, 0.3, -62, 88, 10, -48, [242, 243, 244]); K.box(86, 22, -62, 88, 30, -48, [242, 243, 244]);
    K.box(84.6, 10, -62.5, 88.4, 11, -47.5, WCG.steel);
    WCG.q(K, [87, 11, -62], [87, 11, -55.4], [87, 22, -55.4], [87, 22, -62], [1, 0, 0], WCG.glass, 20);
    K.box(86.6, 11, -55.6, 87.4, 22, -55, D); K.box(86.6, 21.4, -62, 87.4, 22, -48, D);
    K.box(85.4, 23.4, -63, 86, 28.6, -47, WCG.dark2);
    WCG.neon(K, 'PARTS', { x: 85.2, y: 24.4, z: -55, h: 3.4, r: 0.22, R: [0, 0, 1] });
    K.box(88, 0.3, -42, 128, 30, -40, [242, 243, 244]); K.box(88, 30, -73, 128, 30.4, -40, [226, 228, 230]);
    for (const z of [-68, -58, -49]) {
      K.box(96, 0.3, z - 2, 126, 0.8, z + 2, G);
      for (const x of [96, 126]) for (const zz of [z - 2, z + 2]) K.box(x - 0.3, 0.3, zz - 0.3, x + 0.3, 24, zz + 0.3, [80, 84, 90]);
      for (const y of [6, 12, 18, 24]) {
        K.box(96, y - 0.4, z - 2, 126, y, z + 2, G);
        for (let x = 97; x < 125; x += 3.6) K.box(x, y, z - 1.6, x + 3 - ((x * 3) % 1.2), y + 2.6 + ((x * 7) % 1.6), z + 1.6, (x * 5) % 3 > 1.5 ? [196, 170, 120] : [60, 90, 160]);
      }
    }
    K.box(88, 0.3, -46, 94, 9, -42, [60, 62, 66]); K.box(88, 9, -46, 94, 9.4, -42, WCG.steel); WCG.monitor(K, 91, 9.4, -45, Math.PI / 2, 6);
    // safety: fire extinguishers on the walls, a first aid cabinet, an eyewash station, a clock
    for (const [x, z, n] of [[-19.4, 21, 1], [127.4, 21, -1], [15, -72.4, 0]]) {
      const p = n === 0 ? [x, z + 1.4] : [x + n * 1.4, z]; K.cyl(p[0], 6, p[1], 1, 6, [200, 30, 30], 10); K.cyl(p[0], 12, p[1], 0.5, 1.2, [30, 30, 30], 8);
    }
    K.box(127, 14, 18, 128, 21, 22, WCG.white); K.box(126.9, 17, 19.4, 127, 19.6, 20.6, [200, 30, 30]); K.box(126.9, 17.8, 18.8, 127, 18.8, 21.2, [200, 30, 30]);
    K.cyl(70, 38, -72.9, 3, 0.4, WCG.white, 20); WCG.tube(K, [70, 38, -72.4], [70, 38, -72.2], 3.1, [40, 42, 46], 20, 0, false);
    WCG.bar(K, [70, 38, -72.3], [70, 40.4, -72.3], [0, 0, 1], 0.08, 0.15, D); WCG.bar(K, [70, 38, -72.3], [71.7, 38.6, -72.3], [0, 0, 1], 0.08, 0.15, D);
  },
  // ---- the service write-up office: a glass corner on the lane ----
  office(K) {
    const F = WCG.face, y = 0.3;
    // three advisors' desks facing the lane, each with its chair and a client's chair, monitors
    for (const z of [34, 48.5, 63]) { WCG.desk(K, 100, z, F(-1, 0), 14, 7); WCG.ochair(K, 106.5, z, F(-1, 0), y); WCG.cchair(K, 92.5, z, F(1, 0), y); }
    // the back wall: a screen with the day's queue, the key cabinet, a printer, a water cooler, SERVICE lettering
    K.box(98, 18, 24, 122, 32, 24.4, [20, 22, 26]);
    for (let k = 0; k < 6; k++) { K.box(99, 29.6 - k * 1.9, 24.4, 112 + (k % 3) * 2, 30.6 - k * 1.9, 24.5, k === 0 ? WCG.cyan : [200, 210, 220], 16); K.box(116, 29.6 - k * 1.9, 24.4, 121, 30.6 - k * 1.9, 24.5, k % 2 ? [90, 210, 120] : [236, 190, 40], 16); }
    K.box(88.5, 8, 24, 96, 22, 26, [60, 62, 66]); for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) K.box(89.2 + c * 1.1, 9 + r * 3.2, 26, 89.6 + c * 1.1, 10.4 + r * 3.2, 26.15, [200, 180, 60]);
    K.box(122, y, 25, 128, 8, 31, [214, 216, 218]); K.box(122.4, 8, 25.6, 127.6, 11, 30.4, [60, 62, 66]);
    K.box(123.5, y, 60, 127.5, 12, 64, WCG.white); K.cyl(125.5, 12, 62, 1.7, 5, [150, 190, 230], 12, 3);
    WCG.paint(K, 'SERVICE', { x: 110, y: 34.5, z: 24.45, h: 2.6, col: [60, 64, 70], t: 0.2, w: 0.3 });
    WCG.plant(K, 125, 70, 16, WCG.white, y, 14); WCG.plant(K, 125, 44, 10, WCG.dark, y, 15);
  },
  inside(K) {
    WCG.rooms(K); WCG.show(K); WCG.laneIn(K); WCG.shop(K); WCG.office(K);
    // the car on the plinth outside: in the inside's model so its paint is the cars' own, not the city's materials
    WCG.shadow(K, -84, 3.06, 118, 25, 11.5, 0.9, [176, 178, 180]); WCG.car(K, 'sf90', -84, 3.05, 118, 0.9, [196, 18, 26], [24, 24, 26]);
    WCG.cars = null; // (the caught car models are copied in: let them go)
  },
};

DEALER.DEF.westco = {
  name: 'Manchester Auto Gallery', neon: 'AUTO GALLERY', tag: 'WEST COUNTY', col: '#2fe6ff', at: [0.42, 0.6166], main: true, reach: 1800,
  w: 260, d: 150, lot: 86, H: 66, wall: '#eceeef', roof: '#bcc0c2',
  bay: { x: 51, w: 66, d: 130, h: 38 }, door: { x: -0.5 }, turn: { x: -59, z: -20, r: 28, y: 1.6 }, cam: [-20, 23, 44], fov: 50,
  pylon: [-118, 148], feature: 'svj',
  // what is solid on the forecourt: the monolith, the plinth, the fin, bollards, chargers, flagpoles, light poles,
  // trees, bins, the benches' legs
  posts: [[-125, 148, 4, 120], [-118, 148, 4, 120], [-111, 148, 4, 120], [-84, 118, 25, 3], [18, 78, 2.2, 74],
    ...[-124, -110, -96, -82, -68, -54, -40, -26, -12].map(x => [x, 92.5, 1.3, 9.8]), [11, 92.5, 1.3, 9.8], [11, 82, 1.3, 9.8], [90, 82, 1.3, 9.8], [90, 92.5, 1.3, 9.8],
    [97, 89.5, 3, 17], [119, 89.5, 3, 17], [100, 155, 1, 72], [112, 155, 1, 80], [124, 155, 1, 72], [11, 156, 1.5, 58], [92, 156, 1.5, 58],
    [-70, 155, 1, 20], [-40, 156, 1, 20], [-20, 155, 1, 20], [-1, 154, 8, 11], [-68, 84, 2, 9], [-14, 84, 2, 9], [-103, 84, 1.5, 5], [-89, 84, 1.5, 5], [-47, 84, 1.5, 5], [-33, 84, 1.5, 5]],
  // the walls: the outside (the lane's opening left open), the glass round the lobby and the office, the
  // workshop's glass, the kerbs along the lane through the workshop, the tyre racks across its end, the beds' kerbs
  walls: [[-130, 75, 18, 75, 66], [84, 75, 130, 75, 58], [130, 75, 130, -75, 58], [130, -75, -130, -75, 66], [-130, -75, -130, 75, 66],
    [16, 75, 16, 24, 46], [16, 24, -22, 24, 46], [-22, 24, -22, -75, 46], [16, 24, 16, -58, 8], [86, 75, 86, 24, 40], [86, 24, 86, -58, 8], [16, -58, 86, -58, 30],
    [-130, 146, -56, 146, 3], [-56, 146, -56, 160, 3], [-50, 150, 8, 150, 3], [-50, 150, -50, 160, 3], [8, 150, 8, 160, 3], [94, 150, 130, 150, 3], [94, 150, 94, 160, 3], [-128, 92, -128, 146, 6]],
  slots: [[-34, 116, Math.PI / 2, 'sports'], [-8, 116, Math.PI / 2, 'luxury'], [97, 117, -Math.PI / 2, 'compact'], [119, 117, -Math.PI / 2, 'sedan']],
  room: [0.96, 0.99, 1.05, 0.45],
  lights: [[-59, 40, -20, 120, [1.1, 1.1, 1.15]], [-110, 18, -10, 90, [1.1, 0.96, 0.82]], [-110, 40, -10, 90, [1.05, 1.0, 0.95]], [0, 40, 48, 90, [1.0, 1.02, 1.05]],
    [107, 34, 48, 80, [1.0, 1.0, 1.05]], [51, 46, 30, 120, [1.0, 1.02, 1.08]], [51, 46, -30, 120, [1.0, 1.02, 1.08]], [-3, 42, -25, 80, [1.0, 1.0, 1.05]], [107, 46, -25, 80, [1.0, 1.0, 1.05]]],
  shell: K => WCG.shell(K), inside: K => WCG.inside(K),
};
