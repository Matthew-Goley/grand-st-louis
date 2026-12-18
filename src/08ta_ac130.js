// ---------- the AC-130J Ghostrider gunship's model (STL_AC130) ----------
// What this file gives the rest of the game (06e_gunship.js and 08ua_gunship_render.js rely on these names):
//   buildGunshipMesh(gear)  the aircraft, uploaded. Nose along +x, y up, z to the right (starboard), at the F/A-18's
//                           scale (2.55 units to a foot): about 249 long and 338 across the wingtips. With gear true
//                           the tyres rest on y = 0; with gear false they are folded up into the sponsons and the
//                           nose gear doors are shut (same origin). Material 4 (uPaint) is the Gunship Gray of the
//                           whole airframe (STL_AC130.paint, 0..1 floats; paintHex). The four propellers are part
//                           kind 4, each turning about its own hub (uRotor).
//   buildGunshipStores()    { sdb, griffin, shell }: a GBU-39 Small Diameter Bomb (origin at its lugs on top, hanging
//                           down -y, nose along +x, as the F/A-18's stores), an AGM-176 Griffin and a 105 mm shell
//                           (both with the origin at their middle, nose along +x).
//   GUNSHIP_STATIONS        [{ type: 'sdb' | 'griffin', x, y, z }]: the eight GBU-39s on the two BRU-61/A carriages
//                           under the wings (four abreast on each), and the ten Griffins in the launch tubes of the
//                           ramp door (the openings drawn on it).
//   GUNSHIP_GUNS            { gun30: { m }, how105: { m } }: the muzzles of the 30 mm GAU-23/A (forward, behind the
//                           crew door) and the 105 mm M102 howitzer (aft of the left sponson), both out of the left
//                           side, as on the real gunship.
//   GUNSHIP_SENSORS         [[x, y, z], ...]: the two sensor balls on the left side: [0] under the flight deck (the
//                           gunner's camera), [1] at the front of the left sponson.
//   GUNSHIP_PROPS           the four propeller hubs, left outer to right outer.
// Inside STL_AC130 the aircraft is modelled in metres, s back from the nose, y up from the ground (wheels down) and z
// to the right, from the real AC-130J's numbers (on the MC-130J, the short C-130J): 29.79 m long, 40.41 m span,
// 11.84 m to the top of the fin, a 16.05 m tailplane, the Dowty R391 six-bladed propellers 4.11 m across on the
// Rolls-Royce AE 2100D3s. Shapes after photographs of the real aircraft; what is guessed: the exact heights of the
// fuselage line (from side views), the nacelles' sections, the gunship mods' positions (the 30 mm behind the crew
// door, the 105 mm aft of the left sponson, the sensors under the flight deck and on the left sponson's front, the
// ten Griffin tubes in the ramp door). Lettering is left off; the insignia is the low-visibility grey one.
// finish() scales metres to game units at the end.
const STL_AC130 = (() => {
  const K = 2.55 / 0.3048;   // game units to a metre
  const XC = 14.0;           // how far back from the nose the model's origin is, in metres (about the wing's middle)
  const D2R = Math.PI / 180;
  const P = (s, y, z) => [XC - s, y, z];
  const C = {
    grey: [86, 92, 98],      // FS 36118 Gunship Gray, a shade lighter (material 4 carries it; this is the showroom's colour)
    dark: [50, 54, 58], line: [56, 60, 64], radome: [70, 75, 80], glass: [30, 36, 42], frame: [60, 64, 68],
    tyre: [26, 26, 28], metal: [110, 114, 118], steel: [140, 144, 148], black: [22, 23, 25], prop: [42, 44, 47],
    gun: [46, 48, 46], soot: [40, 38, 36], hole: [14, 14, 16], ins: [62, 67, 72], ball: [92, 96, 100],
    sensor: [24, 30, 34], red: [190, 30, 26], green: [40, 170, 60], white: [230, 230, 226], olive: [92, 96, 70],
    brass: [176, 140, 70], copper: [160, 92, 56], yellow: [210, 180, 40],
  };
  let flat = false; // (true for the photo tool: the paint drawn in its real colour)

  // ---------- small maths ----------
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const len = a => Math.hypot(a[0], a[1], a[2]);
  const norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  // a smooth curve through table points that never overshoots them (monotone cubic)
  const pchip = (X, Y) => {
    const n = X.length, h = [], d = [], m = new Array(n);
    for (let k = 0; k < n - 1; k++) { h[k] = X[k + 1] - X[k]; d[k] = (Y[k + 1] - Y[k]) / h[k]; }
    m[0] = d[0]; m[n - 1] = d[n - 2];
    for (let k = 1; k < n - 1; k++) {
      if (d[k - 1] * d[k] <= 0) m[k] = 0;
      else { const w1 = 2 * h[k] + h[k - 1], w2 = h[k] + 2 * h[k - 1]; m[k] = (w1 + w2) / (w1 / d[k - 1] + w2 / d[k]); }
    }
    return x => {
      if (x <= X[0]) return Y[0];
      if (x >= X[n - 1]) return Y[n - 1];
      let k = 0;
      while (k < n - 2 && X[k + 1] < x) k++;
      const t = (x - X[k]) / h[k], t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * Y[k] + (t3 - 2 * t2 + t) * h[k] * m[k] + (-2 * t3 + 3 * t2) * Y[k + 1] + (t3 - t2) * h[k] * m[k + 1];
    };
  };
  const tab = rows => pchip(rows.map(r => r[0]), rows.map(r => r[1]));

  // ---------- writing geometry (the F/A-18's kit, the same conventions) ----------
  const V = (mb, p, n, col, mat) => {
    if (flat && mat === 4) { col = C.grey; mat = 0; }
    return mb.v(p[0], p[1], p[2], n[0], n[1], n[2], col, mat || 0);
  };
  // a grid of points G[row][col] drawn as one smooth patch (paint(j0, j1, i0, i1) gives [colour, material] per block
  // between the row breaks rb and column breaks cb); mirror: the first and last columns lie on the middle plane
  const grid = (mb, G, o) => {
    const nr = G.length, nc = G[0].length, mir = p => [p[0], p[1], -p[2]];
    const dCol = (j, i) => {
      const r = G[j];
      if (i === 0) return o.mirror ? sub(r[1], mir(r[1])) : sub(r[1], r[0]);
      if (i === nc - 1) return o.mirror ? sub(mir(r[nc - 2]), r[nc - 2]) : sub(r[nc - 1], r[nc - 2]);
      return sub(r[i + 1], r[i - 1]);
    };
    const dRow = (j, i) => j === 0 ? sub(G[1][i], G[0][i]) : j === nr - 1 ? sub(G[nr - 1][i], G[nr - 2][i]) : sub(G[j + 1][i], G[j - 1][i]);
    const nrm = (j, i) => {
      let n = cross(dRow(j, i), dCol(j, i));
      if (len(n) < 1e-10) for (const jj of [j + 1, j - 1, j + 2, j - 2]) if (jj >= 0 && jj < nr) { n = cross(dRow(jj, i), dCol(jj, i)); if (len(n) > 1e-10) break; }
      if (len(n) < 1e-10) n = o.fallback || [1, 0, 0];
      n = norm(n);
      return o.flip ? mul(n, -1) : n;
    };
    const rb = o.rb || [0, nr - 1], cb = o.cb || [0, nc - 1];
    for (let a = 0; a + 1 < rb.length; a++) for (let b = 0; b + 1 < cb.length; b++) {
      const j0 = rb[a], j1 = rb[a + 1], i0 = cb[b], i1 = cb[b + 1];
      if (j1 <= j0 || i1 <= i0) continue;
      const pc = o.paint ? o.paint(j0, j1, i0, i1) : [C.grey, 4];
      if (!pc) continue;
      const k0 = mb.n, w = i1 - i0 + 1;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) V(mb, G[j][i], nrm(j, i), pc[0], pc[1]);
      for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
        const A = k0 + (j - j0) * w + (i - i0), B = A + 1, D = A + w, Cc = D + 1;
        if (o.flip) { mb.i3(A, Cc, D); mb.i3(A, B, Cc); } else { mb.i3(A, D, Cc); mb.i3(A, Cc, B); }
      }
    }
  };
  const earClip = Q => {
    const n = Q.length;
    let area = 0;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; area += Q[i][0] * Q[j][1] - Q[j][0] * Q[i][1]; }
    const idx = [...Array(n).keys()];
    if (area < 0) idx.reverse();
    const tris = [], inTri = (p, a, b, c) => {
      const s1 = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]), s2 = (c[0] - b[0]) * (p[1] - b[1]) - (c[1] - b[1]) * (p[0] - b[0]), s3 = (a[0] - c[0]) * (p[1] - c[1]) - (a[1] - c[1]) * (p[0] - c[0]);
      return s1 > 1e-12 && s2 > 1e-12 && s3 > 1e-12;
    };
    let guard = 0;
    while (idx.length > 3 && guard++ < 5000) {
      let done = false;
      for (let k = 0; k < idx.length; k++) {
        const a = idx[(k + idx.length - 1) % idx.length], b = idx[k], c = idx[(k + 1) % idx.length];
        const A = Q[a], B = Q[b], Cc = Q[c];
        if ((B[0] - A[0]) * (Cc[1] - A[1]) - (B[1] - A[1]) * (Cc[0] - A[0]) <= 1e-12) continue;
        let bad = false;
        for (const q of idx) if (q !== a && q !== b && q !== c && inTri(Q[q], A, B, Cc)) { bad = true; break; }
        if (bad) continue;
        tris.push([a, b, c]); idx.splice(k, 1); done = true; break;
      }
      if (!done) break;
    }
    if (idx.length === 3) tris.push(idx.slice());
    return tris;
  };
  // a flat polygon, facing toward `want`
  const poly = (mb, pts, want, col, mat) => {
    const Q = [];
    for (const p of pts) if (!Q.length || len(sub(p, Q[Q.length - 1])) > 1e-7) Q.push(p);
    if (Q.length > 2 && len(sub(Q[0], Q[Q.length - 1])) < 1e-7) Q.pop();
    if (Q.length < 3) return;
    const ax = Math.abs(want[0]) > Math.abs(want[1]) ? (Math.abs(want[0]) > Math.abs(want[2]) ? 0 : 2) : (Math.abs(want[1]) > Math.abs(want[2]) ? 1 : 2);
    const u = (ax + 1) % 3, v = (ax + 2) % 3;
    const tris = earClip(Q.map(p => [p[u], p[v]]));
    const n = norm(want), k0 = mb.n;
    for (const p of Q) V(mb, p, n, col, mat);
    for (const t of tris) {
      const nn = cross(sub(Q[t[1]], Q[t[0]]), sub(Q[t[2]], Q[t[0]]));
      if (dot(nn, want) >= 0) mb.i3(k0 + t[0], k0 + t[1], k0 + t[2]); else mb.i3(k0 + t[0], k0 + t[2], k0 + t[1]);
    }
  };
  const q4 = (mb, a, b, c, d, want, col, mat) => {
    const n = norm(want), nn = cross(sub(b, a), sub(c, a)), k0 = mb.n;
    for (const p of [a, b, c, d]) V(mb, p, n, col, mat);
    if (dot(nn, want) >= 0) { mb.i3(k0, k0 + 1, k0 + 2); mb.i3(k0, k0 + 2, k0 + 3); } else { mb.i3(k0, k0 + 2, k0 + 1); mb.i3(k0, k0 + 3, k0 + 2); }
  };
  // a tube through rings of points (each closed round), smooth normals out from each ring's middle
  const tube = (mb, rings, col, mat, inward, cols) => {
    const nr = rings.length, nc = rings[0].length, k0 = mb.n;
    for (let j = 0; j < nr; j++) {
      const r = rings[j], c = mul(r.reduce((a, p) => add(a, p), [0, 0, 0]), 1 / nc);
      const along = sub(rings[Math.min(nr - 1, j + 1)][0], rings[Math.max(0, j - 1)][0]);
      for (let i = 0; i < nc; i++) {
        const t = sub(r[(i + 1) % nc], r[(i + nc - 1) % nc]);
        let n = norm(cross(t, along));
        if (dot(n, sub(r[i], c)) < 0) n = mul(n, -1);
        if (len(along) < 1e-9 || len(t) < 1e-9) n = norm(sub(r[i], c));
        if (inward) n = mul(n, -1);
        V(mb, r[i], n, cols ? cols(j, i) : col, mat);
      }
    }
    for (let j = 0; j < nr - 1; j++) for (let i = 0; i < nc; i++) {
      const a = k0 + j * nc + i, b = k0 + j * nc + (i + 1) % nc, c = b + nc, d = a + nc;
      const pa = rings[j][i], pb = rings[j][(i + 1) % nc], pd = rings[j + 1][i];
      const fn = cross(sub(pb, pa), sub(pd, pa)), mid = rings[j].reduce((s, p) => add(s, p), [0, 0, 0]);
      const out = dot(fn, sub(pa, mul(mid, 1 / nc))) > 0;
      if (out !== !!inward) { mb.i3(a, b, c); mb.i3(a, c, d); } else { mb.i3(a, c, b); mb.i3(a, d, c); }
    }
  };
  // a body of revolution along an axis: profile [[t, r], ...] from `from`, n sides
  const lathe = (mb, from, axis, up, prof, n, col, mat, cols) => {
    const ax = norm(axis), side = norm(cross(ax, up)), u2 = cross(side, ax), rings = [];
    for (const [t, r, ry] of prof) {
      const c = add(from, mul(ax, t)), ring = [], r2 = ry === undefined || Array.isArray(ry) ? r : ry;
      for (let k = 0; k < n; k++) { const a = k / n * TAU; ring.push(add(c, add(mul(u2, Math.cos(a) * r2), mul(side, Math.sin(a) * r)))); }
      rings.push(ring);
    }
    tube(mb, rings, col, mat, false, cols);
    return rings;
  };
  const strut = (mb, a, b, r, col, mat, n) => {
    const ax = sub(b, a), up = Math.abs(norm(ax)[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const rings = lathe(mb, a, ax, up, [[0, r], [len(ax), r]], n || 8, col, mat);
    poly(mb, rings[0], mul(ax, -1), col, mat); poly(mb, rings[1], ax, col, mat);
  };
  // a box turned to any angle: centre c and three half-size vectors
  const obox = (mb, c, U, Vv, Wv, col, mat) => {
    const k = (a, b, d) => add(c, add(mul(U, a), add(mul(Vv, b), mul(Wv, d))));
    q4(mb, k(1, -1, -1), k(1, 1, -1), k(1, 1, 1), k(1, -1, 1), U, col, mat);
    q4(mb, k(-1, -1, -1), k(-1, -1, 1), k(-1, 1, 1), k(-1, 1, -1), mul(U, -1), col, mat);
    q4(mb, k(-1, 1, -1), k(-1, 1, 1), k(1, 1, 1), k(1, 1, -1), Vv, col, mat);
    q4(mb, k(-1, -1, -1), k(1, -1, -1), k(1, -1, 1), k(-1, -1, 1), mul(Vv, -1), col, mat);
    q4(mb, k(-1, -1, 1), k(1, -1, 1), k(1, 1, 1), k(-1, 1, 1), Wv, col, mat);
    q4(mb, k(-1, -1, -1), k(-1, 1, -1), k(1, 1, -1), k(1, -1, -1), mul(Wv, -1), col, mat);
  };
  // a box between two corners given as (s, y, z)
  const bx = (mb, s0, y0, z0, s1, y1, z1, col, mat) => {
    const a = P(Math.max(s0, s1), Math.min(y0, y1), Math.min(z0, z1)), b = P(Math.min(s0, s1), Math.max(y0, y1), Math.max(z0, z1));
    mb.box(a[0], a[1], a[2], b[0], b[1], b[2], col, mat || 0);
  };
  // mirrors everything written since vertex k0 and index i0 to the left side (z to -z)
  const mirror = (mb, k0, i0) => {
    const n0 = mb.n, ni0 = mb.ni;
    for (let k = k0; k < n0; k++) {
      if (mb.n >= mb.cap) mb.alloc(mb.cap * 2);
      const src = k * 44, dst = mb.n * 44;
      new Uint8Array(mb.buf, dst, 44).set(new Uint8Array(mb.buf, src, 44));
      const o = mb.n * 11;
      mb.f[o + 2] = -mb.f[o + 2]; mb.b[dst + 14] = -mb.b[dst + 14];
      mb.n++;
    }
    const off = n0 - k0;
    for (let t = i0; t < ni0; t += 3) mb.i3(mb.idx[t] + off, mb.idx[t + 2] + off, mb.idx[t + 1] + off);
  };

  // ---------- the fuselage ----------
  // Each section is a superellipse in two halves: half width HW, its widest at YC, the top TOP and the bottom BOT, the
  // top half's exponent PT and the bottom's PB (2 a circle, higher squarer). The nose is the C-130's: a round radome
  // under the windscreen, which rises steeply to the flight deck's roof; the hold is nearly round with a flatter
  // floor; over the wing the top is squared out into the wing box's fairing; the tail sweeps up over the cargo ramp
  // to a short tail cone.
  const TOP = tab([[0, 2.55], [0.3, 3.04], [0.8, 3.38], [1.5, 3.66], [2.2, 3.87], [2.65, 3.98], [2.9, 4.18], [3.2, 4.52], [3.5, 4.82],
    [3.85, 5.02], [4.4, 5.12], [5.5, 5.15], [9.6, 5.15], [10.5, 5.4], [11.2, 5.47], [15.2, 5.47], [16.1, 5.38], [17.2, 5.17],
    [20, 5.2], [22.5, 5.3], [24.5, 5.36], [26.6, 5.33], [28.3, 5.18], [29.3, 5.0], [29.8, 4.86]]);
  const BOT = tab([[0, 2.55], [0.3, 2.14], [0.8, 1.84], [1.5, 1.55], [2.2, 1.31], [3.0, 1.07], [4.0, 0.94], [5.0, 0.89], [19.5, 0.89],
    [20.4, 1.02], [21.4, 1.4], [23, 2.1], [25, 2.96], [27, 3.76], [28.4, 4.27], [29.3, 4.56], [29.8, 4.7]]);
  const HW = tab([[0, 0], [0.12, 0.38], [0.45, 0.8], [1.0, 1.17], [1.6, 1.47], [2.3, 1.72], [3.0, 1.9], [3.8, 2.03], [5.0, 2.13],
    [6.0, 2.16], [20.2, 2.16], [21.5, 2.12], [23, 2.0], [25, 1.72], [27, 1.27], [28.5, 0.82], [29.3, 0.5], [29.8, 0.24]]);
  const YF = tab([[0, 0.5], [2.2, 0.47], [4, 0.43], [20, 0.43], [24, 0.46], [29.8, 0.5]]);
  const PT = tab([[0, 2.0], [2.4, 2.0], [3.4, 2.35], [5.0, 2.15], [9.6, 2.15], [10.6, 4.0], [15.4, 4.0], [17.0, 2.15], [29.8, 2.1]]);
  const PB = tab([[0, 2.0], [2.4, 2.1], [5.0, 2.75], [19.5, 2.75], [23, 2.4], [29.8, 2.1]]);
  const sec = s => { const t = TOP(s), b = BOT(s); return { t, b, hw: HW(s), yc: b + (t - b) * YF(s), pt: PT(s), pb: PB(s) }; };
  // the right half of a section at angle th from the top (0) round to the keel (pi)
  const ringPt = (S, th) => {
    const c = Math.cos(th), sn = Math.abs(Math.sin(th));
    if (th <= Math.PI / 2) return [S.hw * Math.pow(sn, 2 / S.pt), S.yc + (S.t - S.yc) * Math.pow(Math.abs(c), 2 / S.pt)];
    return [S.hw * Math.pow(sn, 2 / S.pb), S.yc - (S.yc - S.b) * Math.pow(Math.abs(c), 2 / S.pb)];
  };
  // the skin's z at height y (the right side), and its height at z on top or underneath
  const sideZ = (s, y) => {
    const S = sec(s);
    if (y >= S.yc) { const f = clamp((y - S.yc) / Math.max(1e-6, S.t - S.yc), 0, 1); return S.hw * Math.pow(Math.max(0, 1 - Math.pow(f, S.pt)), 1 / S.pt); }
    const f = clamp((S.yc - y) / Math.max(1e-6, S.yc - S.b), 0, 1);
    return S.hw * Math.pow(Math.max(0, 1 - Math.pow(f, S.pb)), 1 / S.pb);
  };
  const topY = (s, z) => { const S = sec(s), f = clamp(Math.abs(z) / Math.max(1e-6, S.hw), 0, 1); return S.yc + (S.t - S.yc) * Math.pow(Math.max(0, 1 - Math.pow(f, S.pt)), 1 / S.pt); };
  const lowY = (s, z) => { const S = sec(s), f = clamp(Math.abs(z) / Math.max(1e-6, S.hw), 0, 1); return S.yc - (S.yc - S.b) * Math.pow(Math.max(0, 1 - Math.pow(f, S.pb)), 1 / S.pb); };
  const S_ROWS = [0, 0.04, 0.12, 0.25, 0.42, 0.62, 0.85, 1.1, 1.4, 1.7, 2.0, 2.2, 2.45, 2.65, 2.8, 2.95, 3.1, 3.25, 3.4, 3.55, 3.7, 3.85, 4.05, 4.3,
    4.6, 5.0, 5.5, 6.2, 7, 8, 9, 9.6, 10.0, 10.3, 10.6, 11.0, 11.5, 12.5, 13.5, 14.5, 15.2, 15.6, 16.0, 16.4, 16.8, 17.2, 17.8, 18.5, 19.2,
    19.8, 20.4, 21.0, 21.6, 22.3, 23, 23.8, 24.6, 25.4, 26.2, 27, 27.7, 28.3, 28.8, 29.2, 29.5, 29.7, 29.8];
  const NTH = 30;
  const fuselage = mb => {
    const G = S_ROWS.map(s => { const S = sec(s), r = []; for (let i = 0; i <= NTH; i++) { const q = ringPt(S, i / NTH * Math.PI); r.push(P(s, q[1], q[0])); } return r; });
    const jR = S_ROWS.indexOf(2.2); // (the radome's joint)
    grid(mb, G, { mirror: true, rb: [0, jR, S_ROWS.length - 1], paint: j0 => j0 < jR ? [C.radome, 0] : [C.grey, 4] });
  };
  // the tail cone's end: a small flat bumper (both halves)
  const tailEnd = mb => {
    const S = sec(29.8), last = []; for (let i = 0; i <= NTH; i++) { const q = ringPt(S, i / NTH * Math.PI); last.push(P(29.8, q[1], q[0])); }
    poly(mb, [...last, ...last.slice(1, -1).reverse().map(p => [p[0], p[1], -p[2]])], [-1, 0, 0], C.dark, 0);
  };
  // a point on the skin of the right side at station s and height y, lifted d off it
  const onSide = (s, y, d) => { const z = sideZ(s, y), n = sideN(s, y); return add(P(s, y, z), mul(n, d || 0)); };
  const sideN = (s, y) => {
    const a = P(s - 0.02, y, sideZ(s - 0.02, y)), b = P(s + 0.02, y, sideZ(s + 0.02, y)), c = P(s, y + 0.02, sideZ(s, y + 0.02)), d = P(s, y - 0.02, sideZ(s, y - 0.02));
    let n = norm(cross(sub(c, d), sub(a, b)));
    if (n[2] < 0) n = mul(n, -1);
    return n;
  };
  const onTop = (s, z, d) => { const y = topY(s, z), a = P(s - 0.02, topY(s - 0.02, z), z), b = P(s + 0.02, topY(s + 0.02, z), z), c = P(s, topY(s, z + 0.02), z + 0.02), e = P(s, topY(s, z - 0.02), z - 0.02); let n = norm(cross(sub(c, e), sub(a, b))); if (n[1] < 0) n = mul(n, -1); return add(P(s, y, z), mul(n, d || 0)); };
  const onLow = (s, z, d) => { const y = lowY(s, z), a = P(s - 0.02, lowY(s - 0.02, z), z), b = P(s + 0.02, lowY(s + 0.02, z), z), c = P(s, lowY(s, z + 0.02), z + 0.02), e = P(s, lowY(s, z - 0.02), z - 0.02); let n = norm(cross(sub(c, e), sub(a, b))); if (n[1] > 0) n = mul(n, -1); return add(P(s, y, z), mul(n, d || 0)); };
  // a patch laid on the skin: f(u, v) gives a point on it (u, v from 0 to 1), divided nu by nv, its normal pointing
  // away from `out` (a point inside the body)
  const patch = (mb, f, nu, nv, inside, col, mat) => {
    const G = [];
    for (let j = 0; j <= nv; j++) { const r = []; for (let i = 0; i <= nu; i++) r.push(f(i / nu, j / nv)); G.push(r); }
    const k0 = mb.n;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const a = G[j][Math.min(nu, i + 1)], b = G[j][Math.max(0, i - 1)], c = G[Math.min(nv, j + 1)][i], d = G[Math.max(0, j - 1)][i];
      let n = norm(cross(sub(a, b), sub(c, d)));
      if (dot(n, sub(G[j][i], inside(G[j][i]))) < 0) n = mul(n, -1);
      V(mb, G[j][i], n, col, mat);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const A = k0 + j * (nu + 1) + i, B = A + 1, D = A + nu + 1, Cc = D + 1;
      const pa = G[j][i], pb = G[j][i + 1], pd = G[j + 1][i], fn = cross(sub(pb, pa), sub(pd, pa));
      if (dot(fn, sub(pa, inside(pa))) > 0) { mb.i3(A, B, Cc); mb.i3(A, Cc, D); } else { mb.i3(A, Cc, B); mb.i3(A, D, Cc); }
    }
  };
  const axisIn = p => [p[0], sec(XC - p[0]).yc, 0];
  // a line painted on the side along (s, y) points, w wide
  const sideLine = (mb, pts, w, col, sd) => {
    for (let k = 0; k + 1 < pts.length; k++) {
      const [s0, y0] = pts[k], [s1, y1] = pts[k + 1], L = Math.hypot(s1 - s0, y1 - y0) || 1, ns = -(y1 - y0) / L * w / 2, ny = (s1 - s0) / L * w / 2;
      const f = (u, v) => { const s = s0 + (s1 - s0) * u + ns * (v * 2 - 1), y = y0 + (y1 - y0) * u + ny * (v * 2 - 1), q = onSide(s, y, 0.008); return sd < 0 ? [q[0], q[1], -q[2]] : q; };
      patch(mb, f, Math.max(1, Math.ceil(L / 0.4)), 1, axisIn, col, 0);
    }
  };
  // a rectangle outline painted on the side (a door's shut line), with rounded corners
  const sideRect = (mb, s0, s1, y0, y1, w, col, sd, r) => {
    r = r === undefined ? 0.12 : r;
    const pts = [];
    const corner = (cs, cy, a0) => { for (let k = 0; k <= 3; k++) { const a = a0 + k / 3 * Math.PI / 2; pts.push([cs + Math.cos(a) * r, cy + Math.sin(a) * r]); } };
    corner(s1 - r, y1 - r, 0); corner(s0 + r, y1 - r, Math.PI / 2); corner(s0 + r, y0 + r, Math.PI); corner(s1 - r, y0 + r, Math.PI * 1.5);
    pts.push(pts[0]);
    sideLine(mb, pts, w, col, sd);
  };
  // a window on the side: a pane laid on the skin from (s0, y0) to (s1, y1), its corners cut by `cut`
  const sideWin = (mb, s0, s1, y0, y1, sd, cut, lean) => {
    lean = lean || 0;
    const f = (u, v) => { const y = y0 + (y1 - y0) * v, s = s0 + (s1 - s0) * u + lean * v, q = onSide(s, y, 0.014); return sd < 0 ? [q[0], q[1], -q[2]] : q; };
    patch(mb, f, 3, 3, axisIn, C.glass, 3);
    const g = (u, v) => { const y = y0 - 0.06 + (y1 - y0 + 0.12) * v, s = s0 - 0.06 + (s1 - s0 + 0.12) * u + lean * v, q = onSide(s, y, 0.007); return sd < 0 ? [q[0], q[1], -q[2]] : q; };
    patch(mb, g, 3, 3, axisIn, C.frame, 0);
  };

  // ---------- the flight deck's windows ----------
  // the windscreen: five panes across the steep slope between the radome and the roof, divided by posts; the
  // "eyebrow" windows over them on the roof; two side windows each side; the lower "chin" windows by the nose
  const windows = mb => {
    const s0 = 2.72, s1 = 3.62;
    const pane = (z0, z1, lift, col, mat) => {
      const f = (u, v) => { const z = z0 + (z1 - z0) * u, s = s0 + (s1 - s0) * v; return onTop(s, z, lift); };
      patch(mb, f, 3, 4, axisIn, col, mat);
    };
    pane(-1.62, 1.62, 0.007, C.frame, 0);
    for (const [a, b] of [[-1.55, -0.86], [-0.78, -0.04], [0.04, 0.78], [0.86, 1.55]]) pane(a, b, 0.014, C.glass, 3);
    // (the eyebrow windows: small panes on the roof above the outer windscreen panes)
    for (const sd of [-1, 1]) {
      const f = (u, v) => onTop(3.78 + v * 0.42, sd * (0.42 + u * 0.62), 0.014);
      patch(mb, f, 2, 2, axisIn, C.glass, 3);
    }
    for (const sd of [-1, 1]) {
      sideWin(mb, 3.66, 4.3, 3.96, 4.64, sd, 0, -0.08);
      sideWin(mb, 4.42, 5.02, 4.0, 4.6, sd, 0, 0);
      sideWin(mb, 2.42, 2.98, 2.74, 3.34, sd, 0, 0.1);
    }
    // the wiper arms on the two middle panes
    for (const z of [-0.42, 0.42]) { const a = onTop(2.8, z, 0.03), b = onTop(3.36, z + 0.08, 0.03); strut(mb, a, b, 0.012, C.black, 0, 4); }
  };

  // ---------- the wing ----------
  // 40.41 m across, 4.88 m chord at the root tapering to 2.7 at the tip, nearly all the taper on the trailing edge;
  // 18 per cent thick at the root thinning to 12 at the tip; flat over the fuselage and out to the inner engines,
  // then 2.5 degrees of dihedral. It sits on the fuselage's top through the wing box fairing.
  const WG = { span: 20.2, inner: 2.2, s0: 10.75, c0: 4.88, ct: 2.7, y0: 5.03, dih: Math.tan(2.5 * D2R), lead: 0.045 };
  const wLE = z => WG.s0 + Math.max(0, Math.abs(z) - WG.inner) * WG.lead;
  const wChord = z => WG.c0 - (WG.c0 - WG.ct) * clamp((Math.abs(z) - WG.inner) / (WG.span - WG.inner), 0, 1);
  const wY = z => WG.y0 + Math.max(0, Math.abs(z) - 4.2) * WG.dih;
  const wT = z => 0.18 - 0.06 * clamp((Math.abs(z) - WG.inner) / (WG.span - WG.inner), 0, 1);
  const foil = f => { f = clamp(f, 0, 1); return 5 * (0.2969 * Math.sqrt(f) - 0.126 * f - 0.3516 * f * f + 0.2843 * f * f * f - 0.1015 * f * f * f * f); };
  const camber = f => { f = clamp(f, 0, 1); const m = 0.022, p = 0.4; return f < p ? m / (p * p) * (2 * p * f - f * f) : m / ((1 - p) * (1 - p)) * (1 - 2 * p + 2 * p * f - f * f); };
  // the height of the wing's surface at chord fraction f, upper or lower
  const wingY = (z, f, up) => { const c = wChord(z); return wY(z) + (camber(f) + (up ? 1 : -1) * foil(f) * wT(z)) * c - (f - 0.3) * c * 0.02; };
  const wingPt = (z, f, up, lift) => { const c = wChord(z), s = wLE(z) + f * c; return [XC - s, wingY(z, f, up) + (up ? 1 : -1) * (lift || 0), z]; };
  const WF = [1, 0.97, 0.9, 0.82, 0.74, 0.66, 0.56, 0.46, 0.36, 0.27, 0.19, 0.12, 0.07, 0.035, 0.012, 0.002, 0];
  const WZ = [0, 1.0, 2.2, 3.0, 3.8, 4.4, 5.0, 5.6, 6.4, 7.65, 8.8, 9.7, 10.3, 10.9, 11.8, 13, 14.5, 16, 17.5, 18.7, 19.5, 19.9, 20.1, 20.2];
  const wing = mb => {
    // one ring per spanwise station: the upper surface from the trailing edge forward and the lower back
    const fr = [...WF, ...WF.slice(0, -1).reverse()], G = [];
    for (const z of WZ) {
      // (the tip rounds off: thinner and a little shorter over the last half metre)
      const tip = clamp((z - 19.6) / 0.6, 0, 1), sq = 1 - tip * tip * 0.85;
      const r = fr.map((f, i) => {
        const up = i < WF.length, c = wChord(z), s = wLE(z) + f * c * (1 - tip * 0.08) + tip * 0.08 * c * 0.4;
        const ym = wY(z) + camber(f) * c, h = (wingY(z, f, up) - ym) * sq;
        return [XC - s, ym + h, z];
      });
      G.push(r);
    }
    grid(mb, G, { paint: () => [C.grey, 4], fallback: [0, 0, 1] });
    poly(mb, G[G.length - 1], [0, 0, 1], C.grey, 4);
  };
  // lines across the wing's surface: control surfaces and the panel joints
  const wingLine = (mb, z0, z1, f0, f1, w, up, col) => {
    const n = Math.max(1, Math.ceil(Math.abs(z1 - z0) / 0.5));
    const f = (u, v) => { const z = z0 + (z1 - z0) * u, ff = f0 + (f1 - f0) * u, c = wChord(z), df = w / c * (v - 0.5); return wingPt(z, ff + df, up, 0.006); };
    patch(mb, f, n, 1, p => [p[0], wY(p[2]) + wChord(p[2]) * camber(0.4), p[2]], col || C.line, 0);
  };
  const wingChordLine = (mb, z, fa, fb, w, up, col) => {
    const f = (u, v) => wingPt(z + w * (v - 0.5), fa + (fb - fa) * u, up, 0.006);
    patch(mb, f, 4, 1, p => [p[0], wY(p[2]) + wChord(p[2]) * camber(0.4), p[2]], col || C.line, 0);
  };
  const wingDetails = mb => {
    for (const up of [true, false]) {
      // the flaps (inboard, between the nacelles, outboard), the ailerons with their tabs
      wingLine(mb, 2.3, 14.4, 0.71, 0.73, 0.025, up);
      wingLine(mb, 14.5, 19.5, 0.74, 0.75, 0.025, up);
      for (const z of [2.3, 4.25, 5.8, 9.55, 11.05, 14.45, 19.5]) wingChordLine(mb, z, 0.715, 1, 0.025, up);
      wingChordLine(mb, 17.3, 0.745, 1, 0.02, up);
      // (the joint between the centre wing and the outer wing, and the leading edge's panels)
      wingChordLine(mb, 7.9, 0.02, 0.715, 0.02, up, C.line);
      wingLine(mb, 2.3, 19.6, 0.12, 0.12, 0.018, up, C.line);
    }
    // the fuel vents and the soot streaked over the top behind each engine's exhaust
    for (const z of [5.0, 10.3]) {
      const f = (u, v) => wingPt(z + 0.25 + (v - 0.5) * (0.36 + u * 0.5), 0.62 + u * 0.38, true, 0.009);
      patch(mb, f, 3, 1, p => [p[0], wY(p[2]) - 1, p[2]], C.soot, 0);
    }
  };

  // ---------- the engines ----------
  // four Rolls-Royce AE 2100D3s under the wing in long nacelles: the spinner, the chin intake under it, the body
  // hung from the wing and running back past the trailing edge, the exhaust on top at the back over the wing
  const ENG = [5.0, 10.3];
  const engHub = z => { const s = wLE(z) - 2.45, y = wY(z) - 0.92; return [s, y]; };
  const nacelle = (mb, z) => {
    const [sh, yh] = engHub(z), te = wLE(z) + wChord(z);
    // sections: [s back from the hub, half width, top above the hub, bottom below it]
    const prof = [[0.42, 0.44, 0.44, 0.44], [0.55, 0.52, 0.52, 0.56], [0.9, 0.58, 0.62, 0.86], [1.5, 0.62, 0.8, 0.96], [2.3, 0.62, 1.05, 0.95],
      [3.2, 0.6, 1.25, 0.86], [4.4, 0.56, 1.3, 0.72], [5.4, 0.5, 1.25, 0.54], [6.2, 0.4, 1.2, 0.36], [te - sh - 0.2, 0.25, 1.15, 0.12], [te - sh + 0.5, 0.06, 1.1, -0.35]];
    const N = 20, rings = prof.map(([ds, w, tp, bt]) => {
      const s = sh + ds, r = [];
      for (let k = 0; k < N; k++) {
        const a = k / N * TAU, ca = Math.cos(a), sa = Math.sin(a);
        // (the top flares into the wing: up to the wing's chord line, which hides it)
        const top = Math.min(tp, wY(z) - yh + 0.15), h = ca > 0 ? top : bt, cy = (ca > 0 ? 0 : 0), q = Math.pow(Math.abs(sa), 0.8) * Math.sign(sa);
        r.push(P(s, yh + cy + h * Math.sign(ca) * Math.pow(Math.abs(ca), 0.85), z + w * q));
      }
      return r;
    });
    tube(mb, rings, C.grey, 4);
    poly(mb, rings[rings.length - 1], [-1, 0, 0], C.grey, 4);
    // the front face behind the spinner (the propeller's back plate)
    poly(mb, rings[0], [1, 0, 0], C.dark, 0);
    // the chin intake: an oval mouth under the spinner, dark inside
    const ip = P(sh + 0.62, yh - 0.66, z), ir = lathe(mb, ip, [-1, 0, 0], [0, 1, 0], [[0, 0.36, 0.22], [0.08, 0.4, 0.26], [0.6, 0.42, 0.28], [1.2, 0.3, 0.2]], 14, C.grey, 4);
    poly(mb, ir[0].map(p => add(p, [-0.05, 0, 0])), [1, 0, 0], C.hole, 0);
    // the exhaust: an oval pipe on the nacelle's top at the back, over the wing, sooty inside
    const ep = P(te - 0.65, wingY(z, (te - 0.65 - wLE(z)) / wChord(z), true) + 0.12, z + 0.32);
    const er = lathe(mb, ep, [-1, 0.12, 0.1], [0, 1, 0], [[-0.4, 0.12, 0.1], [0, 0.24, 0.17], [0.3, 0.24, 0.17]], 12, C.dark, 0);
    poly(mb, er[2].map(p => add(p, [0.04, 0, 0])), [-1, 0.1, 0.1], C.soot, 0);
    // panel lines round the nacelle: the cowlings' joints
    for (const ds of [1.25, 2.9, 4.3]) {
      const s = sh + ds, j = prof.findIndex(q => q[0] >= ds), a = prof[Math.max(0, j - 1)], b = prof[j] || a, t = b[0] === a[0] ? 0 : (ds - a[0]) / (b[0] - a[0]);
      const w = a[1] + (b[1] - a[1]) * t, bt = a[3] + (b[3] - a[3]) * t, r = [];
      for (let k = 0; k <= 12; k++) { const an = Math.PI / 2 + k / 12 * Math.PI, ca = Math.cos(an), sa = Math.sin(an); r.push(P(s, yh + bt * Math.sign(ca) * Math.pow(Math.abs(ca), 0.85) * 1.01 - 0.005, z + w * 1.01 * Math.pow(Math.abs(sa), 0.8) * Math.sign(sa))); }
      for (let k = 0; k < r.length - 1; k++) { const out = norm(sub(r[k], P(s, yh, z))); q4(mb, r[k], r[k + 1], add(r[k + 1], [-0.025, 0, 0]), add(r[k], [-0.025, 0, 0]), out, C.line, 0); }
    }
  };
  // the propeller: a spinner and six scimitar blades of the Dowty R391 (4.11 m across), turning about the hub
  // (part kind 4, its pivot in aux). Every propeller turns the same way, so it is never mirrored.
  const PROP_R = 2.055;
  const propeller = (mb, z) => {
    const [sh, yh] = engHub(z), hub = P(sh, yh, z), A = [hub[0], hub[1], hub[2], 0];
    const k0spin = mb.n;
    // the spinner: a lathe in the plane's own frame, every vertex tagged kind 4 about the hub
    const prof = [[-0.78, 0.0], [-0.7, 0.1], [-0.55, 0.2], [-0.35, 0.3], [-0.12, 0.38], [0.15, 0.42], [0.42, 0.43]];
    const N = 18, rings = prof.map(([t, r]) => { const ring = []; for (let k = 0; k < N; k++) { const a = k / N * TAU; ring.push(P(sh + t, yh + Math.cos(a) * r, z + Math.sin(a) * r)); } return ring; });
    tube(mb, rings, C.dark, 0);
    for (let k = k0spin; k < mb.n; k++) { const o = k * 11; mb.f[o + 7] = A[0]; mb.f[o + 8] = A[1]; mb.f[o + 9] = A[2]; mb.b[k * 44 + 15] = 4; }
    // the blades: rings along the radius, each a thin airfoil section turned to the blade's pitch at that radius
    for (let b = 0; b < 6; b++) {
      const ang = b / 6 * TAU + 0.26, ur = [0, Math.cos(ang), Math.sin(ang)], ut = [0, -Math.sin(ang), Math.cos(ang)];
      const RS = [0.34, 0.45, 0.6, 0.8, 1.0, 1.2, 1.4, 1.58, 1.74, 1.87, 1.97, 2.03, PROP_R];
      const brings = RS.map(r => {
        const f = r / PROP_R, chord = r < 0.45 ? 0.16 : 0.34 + 0.08 * Math.sin(Math.min(1, (f - 0.2) / 0.6) * Math.PI) - Math.max(0, f - 0.85) * 1.2, th = 0.06 * (1 - f) + 0.012;
        const pitch = (58 - 40 * f) * D2R, sweep = -0.32 * Math.pow(Math.max(0, f - 0.3) / 0.7, 2.2); // (the scimitar's sweep against the turn)
        const cen = add(add(P(sh - 0.08, yh, z), mul(ur, r)), mul(ut, sweep));
        // the chord lies along the turning direction tipped back by the pitch
        const cd = add(mul(ut, Math.cos(pitch)), [Math.sin(pitch), 0, 0]), td = add(mul(ut, -Math.sin(pitch)), [Math.cos(pitch), 0, 0]);
        const c2 = Math.max(0.06, chord) / 2;
        return [add(cen, mul(cd, c2)), add(cen, mul(td, th)), add(cen, mul(cd, -c2)), add(cen, mul(td, -th * 0.7))];
      });
      const k0 = mb.n;
      tube(mb, brings, C.prop, 0);
      poly(mb, brings[brings.length - 1], ur, C.prop, 0);
      for (let k = k0; k < mb.n; k++) { const o = k * 11; mb.f[o + 7] = A[0]; mb.f[o + 8] = A[1]; mb.f[o + 9] = A[2]; mb.b[k * 44 + 15] = 4; }
    }
  };

  // ---------- the tail ----------
  // the fin: 11.84 m tall over the ground, a long dorsal fillet blending into its swept leading edge, the rudder;
  // the tailplane 16.05 m across on the fuselage's top under the fin, with its elevators
  const FIN = [[5.05, 19.4, 29.1, 0.02], [5.35, 20.6, 29.05, 0.06], [5.8, 21.7, 29.0, 0.1], [6.4, 22.5, 28.95, 0.12], [7.5, 23.35, 28.85, 0.12],
    [9.0, 24.4, 28.75, 0.12], [10.5, 25.4, 28.65, 0.12], [11.4, 26.05, 28.6, 0.12], [11.75, 26.4, 28.6, 0.08], [11.84, 26.8, 28.55, 0.04]];
  const finSurf = (y, f, sd) => {
    let k = 0;
    while (k < FIN.length - 2 && FIN[k + 1][0] < y) k++;
    const a = FIN[k], b = FIN[k + 1], t = clamp((y - a[0]) / (b[0] - a[0]), 0, 1);
    const le = a[1] + (b[1] - a[1]) * t, te = a[2] + (b[2] - a[2]) * t, tk = a[3] + (b[3] - a[3]) * t, c = te - le;
    return P(le + f * c, y, sd * foil(f) * tk * c * 0.55);
  };
  const fin = mb => {
    const fr = [...WF, ...WF.slice(0, -1).reverse()];
    const G = FIN.map(([y]) => fr.map((f, i) => finSurf(y, f, i < WF.length ? 1 : -1)));
    grid(mb, G, { paint: () => [C.grey, 4], fallback: [0, 1, 0], flip: true });
    poly(mb, G[G.length - 1], [0, 1, 0], C.grey, 4);
    // the rudder's hinge line and its trim tab, both sides
    for (const sd of [-1, 1]) {
      for (let k = 0; k + 1 < 8; k++) {
        const y0 = 5.6 + k * 0.78, y1 = y0 + 0.78, f = (u, v) => { const y = y0 + (y1 - y0) * u, q = finSurf(y, 0.7 + v * 0.015, sd); return add(q, [0, 0, sd * 0.006]); };
        patch(mb, f, 1, 1, p => [p[0], p[1], 0], C.line, 0);
      }
      for (const y of [5.62, 7.6]) { const f = (u, v) => add(finSurf(y + v * 0.025, 0.7 + u * 0.3, sd), [0, 0, sd * 0.006]); patch(mb, f, 2, 1, p => [p[0], p[1], 0], C.line, 0); }
    }
    // the red light on top of the fin and the white one at its back
    bx(mb, 26.85, 11.84, -0.06, 27.15, 11.95, 0.06, C.red, 6);
    bx(mb, 28.98, 9.6, -0.05, 29.12, 9.75, 0.05, C.white, 5);
  };
  const HT = { y: 5.42, s0: 25.15, c0: 3.8, span: 8.03, ct: 1.85, sweep: Math.tan(9 * D2R) };
  const htLE = z => HT.s0 + Math.abs(z) * HT.sweep;
  const htC = z => HT.c0 - (HT.c0 - HT.ct) * Math.abs(z) / HT.span;
  const tailplane = mb => {
    const ZS = [0, 0.8, 1.6, 2.6, 3.6, 4.6, 5.6, 6.5, 7.3, 7.8, 8.0, 8.03];
    const fr = [...WF, ...WF.slice(0, -1).reverse()];
    const G = ZS.map(z => { const tip = clamp((z - 7.6) / 0.43, 0, 1), sq = 1 - tip * tip * 0.8; return fr.map((f, i) => { const c = htC(z); return P(htLE(z) + f * c, HT.y + (i < WF.length ? 1 : -1) * foil(f) * 0.11 * c * sq, z); }); });
    grid(mb, G, { paint: () => [C.grey, 4], fallback: [0, 0, 1] });
    poly(mb, G[G.length - 1], [0, 0, 1], C.grey, 4);
    for (const up of [1, -1]) {
      const f = (u, v) => { const z = 0.6 + u * 7.2, c = htC(z), fr2 = 0.68 + v * 0.012; return P(htLE(z) + fr2 * c, HT.y + up * (foil(fr2) * 0.11 * c + 0.006), z); };
      patch(mb, f, 6, 1, p => [p[0], HT.y, p[2]], C.line, 0);
    }
  };

  // ---------- the sponsons and the landing gear ----------
  // the main gear's fairings low on each side from just ahead of the wing to behind it, the four main wheels in two
  // tandem pairs inside them; the nose gear's two wheels under the flight deck
  const SP = { s0: 9.0, s1: 10.6, s2: 16.9, s3: 18.7, y0: 0.95, y1: 2.95, out: 0.62, zo: 2.8 };
  const spOut = s => s < SP.s1 ? Math.sin(clamp((s - SP.s0) / (SP.s1 - SP.s0), 0, 1) * Math.PI / 2) : s > SP.s2 ? Math.pow(1 - clamp((s - SP.s2) / (SP.s3 - SP.s2), 0, 1), 1.4) : 1;
  const spPt = (s, y) => {
    // (a flat side out at zo and a flat bottom, their corners rounded; it grows out of the fuselage at each end)
    const m = (SP.y0 + SP.y1) / 2, h = (SP.y1 - SP.y0) / 2, f = clamp(Math.abs(y - m) / h, 0, 1), z0 = sideZ(s, y);
    const zo = SP.zo * Math.pow(1 - Math.pow(f, y < m ? 6 : 3), y < m ? 1 / 6 : 1 / 3);
    return P(s, y, z0 + Math.max(0, zo - z0) * spOut(s));
  };
  const sponson = mb => {
    const SS = [9.0, 9.2, 9.45, 9.75, 10.1, 10.6, 11.5, 12.5, 13.5, 14.5, 15.5, 16.4, 16.9, 17.3, 17.7, 18.1, 18.45, 18.7];
    const YS = []; for (let k = 0; k <= 16; k++) YS.push(SP.y1 - (SP.y1 - SP.y0) * (0.5 - 0.5 * Math.cos(k / 16 * Math.PI)));
    const G = SS.map(s => YS.map(y => spPt(s, y)));
    grid(mb, G, { paint: () => [C.grey, 4] });
    // the shut lines of the gear doors (the bottom and the panels over the wheels)
    for (const [a, b] of [[11.9, 15.1]]) {
      const f = (u, v) => add(spPt(a + (b - a) * u, SP.y0 + 0.3 + v * 0.02), [0, 0, 0.01]);
      patch(mb, f, 6, 1, p => [p[0], p[1], 0], C.line, 0);
      for (const s of [a, b, 13.5]) { const g = (u, v) => add(spPt(s + v * 0.02, SP.y0 + 0.3 + u * 1.25), [0, 0, 0.01]); patch(mb, g, 3, 1, p => [p[0], p[1], 0], C.line, 0); }
    }
  };
  const WHEEL = { r: 0.6, w: 0.42, z: 2.22, s: [12.85, 14.15] };
  const wheel = (mb, c, r, w, col) => {
    // a tyre (round in section) with its hub
    const N = 20, rings = [];
    for (const [dz, rr] of [[-w / 2, r * 0.66], [-w / 2 * 0.98, r * 0.86], [-w / 2 * 0.8, r * 0.97], [0, r], [w / 2 * 0.8, r * 0.97], [w / 2 * 0.98, r * 0.86], [w / 2, r * 0.66]]) {
      const ring = []; for (let k = 0; k < N; k++) { const a = k / N * TAU; ring.push([c[0] + Math.cos(a) * rr, c[1] + Math.sin(a) * rr, c[2] + dz]); } rings.push(ring);
    }
    tube(mb, rings, col || C.tyre, 0);
    for (const sd of [-1, 1]) {
      const ring = []; for (let k = 0; k < N; k++) { const a = k / N * TAU; ring.push([c[0] + Math.cos(a) * r * 0.66, c[1] + Math.sin(a) * r * 0.66, c[2] + sd * w / 2]); }
      poly(mb, ring, [0, 0, sd], C.metal, 0);
      mb.cyl(c[0], c[1], c[2] + sd * w / 2 - (sd < 0 ? 0.04 : 0), r * 0.28, 0.04, 'z', 10, C.steel, 0, true);
    }
  };
  const gearMain = mb => {
    for (const s of WHEEL.s) {
      wheel(mb, P(s, WHEEL.r, WHEEL.z), WHEEL.r, WHEEL.w);
      strut(mb, P(s, WHEEL.r, WHEEL.z - 0.3), P(s, SP.y0 + 0.4, WHEEL.z - 0.3), 0.09, C.steel, 0, 8);
    }
    // the open well: dark under the sponson round the wheels
    const f = (u, v) => P(12.15 + u * 2.7, SP.y0 - 0.005, 1.65 + v * 1.0);
    patch(mb, f, 4, 2, p => [p[0], p[1] + 1, p[2]], C.hole, 0);
  };
  const gearNose = mb => {
    const s = 3.72, r = 0.44;
    for (const z of [-0.3, 0.3]) wheel(mb, P(s, r, z), r, 0.27);
    strut(mb, P(s, r, 0), P(s - 0.1, 1.0, 0), 0.08, C.steel, 0, 8);
    strut(mb, P(s - 0.1, 0.8, 0), P(s - 0.65, 1.0, 0), 0.04, C.steel, 0, 6);
    // the well's two doors standing open
    for (const sd of [-1, 1]) obox(mb, P(3.9, 0.66, sd * 0.56), [0.7, 0, 0], [0, 0.28, 0], [0, 0, 0.02], C.grey, 4);
    const f = (u, v) => P(3.2 + u * 1.4, BOT(3.2 + u * 1.4) + 0.01, (v - 0.5) * 1.0);
    patch(mb, f, 3, 1, p => [p[0], p[1] + 1, p[2]], C.hole, 0);
  };
  const gearShut = mb => {
    // the nose gear's doors shut: two lines along the belly
    for (const z of [-0.5, 0.5]) { const f = (u, v) => onLow(3.2 + u * 1.4, z + (v - 0.5) * 0.025, 0.008); patch(mb, f, 3, 1, axisIn, C.line, 0); }
  };

  // ---------- doors, panels, the cargo ramp ----------
  const doors = mb => {
    // the crew entrance door (left, forward), with its window; the paratroop doors (both sides, aft of the sponsons)
    sideRect(mb, 5.45, 6.45, 0.98, 2.85, 0.03, C.line, -1);
    sideWin(mb, 5.78, 6.12, 2.2, 2.55, -1);
    for (const sd of [-1, 1]) {
      if (sd > 0) { sideRect(mb, 19.55, 20.6, 1.25, 3.2, 0.03, C.line, sd); sideWin(mb, 19.85, 20.3, 2.35, 2.75, sd); }
      // the hold's small round windows along the side
      for (const s of [8.2, 10.0, 16.4]) { if (sd < 0 && s === 8.2) continue; sideWin(mb, s - 0.17, s + 0.17, 3.25, 3.6, sd, 0, 0); }
      // the emergency hatch over the wing and the long panel joints along the side
      sideLine(mb, [[5.5, 3.95], [19.3, 3.95]], 0.025, C.line, sd);
      sideLine(mb, [[6.6, 1.3], [9.1, 1.3]], 0.025, C.line, sd);
      for (const s of [7.0, 9.0, 11.5, 16.8, 18.6, 21.4, 24.0]) sideLine(mb, [[s, 1.25], [s, 4.6]], 0.02, C.line, sd);
    }
    // the cargo ramp and the door over it, underneath the upswept tail
    const ramp = (s0, s1, z) => { const f = (u, v) => onLow(s0 + (s1 - s0) * u, z + (v - 0.5) * 0.03, 0.009); patch(mb, f, 8, 1, axisIn, C.line, 0); };
    for (const z of [-1.55, 1.55]) { ramp(20.45, 24.9, z); ramp(24.9, 28.4, z * 0.62); }
    for (const s of [20.45, 24.9, 28.4]) { const zz = Math.min(1.55, HW(s) * 0.9); const f = (u, v) => onLow(s + (v - 0.5) * 0.03, -zz + 2 * zz * u, 0.009); patch(mb, f, 6, 1, axisIn, C.line, 0); }
    // the wing box fairing's joint with the fuselage, and the top's panels
    for (const z of [-1.2, 1.2]) { const f = (u, v) => onTop(6 + u * 14, z + (v - 0.5) * 0.025, 0.008); patch(mb, f, 14, 1, axisIn, C.line, 0); }
    // the radome's joint
    { const S = sec(2.2), f = (u, v) => { const q = ringPt(S, u * Math.PI), s = 2.2 + (v - 0.5) * 0.03; return [XC - s, q[1], q[0] + 0.006]; }; patch(mb, f, 14, 1, axisIn, C.line, 0); const g = (u, v) => { const q = ringPt(S, u * Math.PI), s = 2.2 + (v - 0.5) * 0.03; return [XC - s, q[1], -q[0] - 0.006]; }; patch(mb, g, 14, 1, axisIn, C.line, 0); }
  };
  // the low-visibility star and bar, in a darker grey, on the side of the tail and on the left wing's top
  const STAR = (() => { const o = []; for (let k = 0; k < 10; k++) { const a = Math.PI / 2 + k / 10 * TAU, r = k % 2 ? 0.38 : 1; o.push([Math.cos(a) * r, Math.sin(a) * r]); } return o; })();
  const insignia = mb => {
    for (const sd of [-1, 1]) {
      const cs = 22.7, cy = 3.35, R = 0.62;
      const ring = []; for (let k = 0; k < 24; k++) { const a = k / 24 * TAU; ring.push([Math.cos(a) * R, Math.sin(a) * R]); }
      const map = (q, d) => { const p = onSide(cs - q[0] * sd, cy + q[1], d); return sd < 0 ? [p[0], p[1], -p[2]] : p; };
      const out = [0, 0, sd];
      // the outline circle, the star in it and the bars either side (outlines only, in the grey of the low-vis marks)
      for (let k = 0; k < 24; k++) { const a = ring[k], b = ring[(k + 1) % 24], ai = mul2(a, 0.9), bi = mul2(b, 0.9); q4(mb, map(a, 0.012), map(b, 0.012), map(bi, 0.012), map(ai, 0.012), out, C.ins, 0); }
      for (let k = 0; k < 10; k++) { const a = mul2(STAR[k], R * 0.85), b = mul2(STAR[(k + 1) % 10], R * 0.85), ai = mul2(a, 0.82), bi = mul2(b, 0.82); q4(mb, map(a, 0.013), map(b, 0.013), map(bi, 0.013), map(ai, 0.013), out, C.ins, 0); }
      for (const dir of [-1, 1]) {
        const x0 = dir * R * 0.98, x1 = dir * R * 2.05, y0 = -0.26, y1 = 0.26, pts = [[x0, y1], [x1, y1], [x1, y0], [x0, y0]];
        for (let k = 0; k < 4; k++) { const a = pts[k], b = pts[(k + 1) % 4], d = [b[0] - a[0], b[1] - a[1]], L = Math.hypot(d[0], d[1]), nn = [-d[1] / L * 0.05, d[0] / L * 0.05]; q4(mb, map(a, 0.012), map(b, 0.012), map([b[0] + nn[0] * dir, b[1] + nn[1] * dir], 0.012), map([a[0] + nn[0] * dir, a[1] + nn[1] * dir], 0.012), out, C.ins, 0); }
      }
    }
  };
  const mul2 = (a, k) => [a[0] * k, a[1] * k];

  // ---------- the gunship's own fit ----------
  // the 30 mm GAU-23/A: its barrel out of a blister on the left side behind the crew door; the 105 mm M102: its long
  // barrel and muzzle brake out of a square opening aft of the left sponson; the two sensor balls; the missile
  // warning and infrared countermeasure turrets; the satcom dome and the antennas; the flare dispensers
  const GUN30 = { s: 7.75, y: 2.3, out: 1.05, r: 0.05 };
  const HOW = { s: 19.45, y: 2.25, out: 1.75, r: 0.075 };
  const SENS = [{ s: 4.55, y: 1.12, r: 0.36 }, { s: 9.35, y: 1.55, r: 0.33 }];
  const sensZ = q => -((q.s > SP.s0 && q.s < SP.s3 ? spPt(q.s + 0.3, q.y)[2] : sideZ(q.s, q.y)) + q.r * 0.55);
  const gunFit = mb => {
    // the 30 mm: a fairing round the opening, the barrel with its muzzle brake, aimed out and a little down
    const zs = sideZ(GUN30.s, GUN30.y), base = P(GUN30.s, GUN30.y, -zs);
    lathe(mb, add(base, [0, 0, 0.05]), [0, 0, -1], [0, 1, 0], [[0, 0.42, 0.36], [0.12, 0.38, 0.32], [0.18, 0.26, 0.22], [0.2, 0.12, 0.12]], 16, C.grey, 4);
    poly(mb, (() => { const r = []; for (let k = 0; k < 16; k++) { const a = k / 16 * TAU; r.push(add(base, [Math.sin(a) * 0.24, Math.cos(a) * 0.2, -0.21])); } return r; })(), [0, 0, -1], C.hole, 0);
    const dir = norm([0, -0.12, -1]), tip = add(base, mul(dir, GUN30.out));
    strut(mb, add(base, [0, 0, -0.15]), tip, GUN30.r, C.gun, 0, 10);
    strut(mb, add(base, mul(dir, 0.2)), add(base, mul(dir, 0.5)), GUN30.r * 2.2, C.gun, 0, 10);
    strut(mb, add(tip, mul(dir, -0.18)), add(tip, mul(dir, 0.02)), GUN30.r * 1.6, C.black, 0, 10);
    // the 105: a square opening with a bulged fairing ahead of it, the barrel, its sleeve and the muzzle brake
    const zh = sideZ(HOW.s, HOW.y), hb = P(HOW.s, HOW.y, -zh), hd = norm([0, -0.1, -1]), ht = add(hb, mul(hd, HOW.out));
    q4(mb, add(hb, [0.55, -0.48, -0.03]), add(hb, [-0.55, -0.48, -0.03]), add(hb, [-0.55, 0.52, -0.03]), add(hb, [0.55, 0.52, -0.03]), [0, 0, -1], C.hole, 0);
    for (const [a, b, c, d, n] of [[[0.6, 0.56], [-0.6, 0.56], [-0.6, 0.62], [0.6, 0.62], [0, 1, 0]], [[0.6, -0.54], [-0.6, -0.54], [-0.6, -0.48], [0.6, -0.48], [0, -1, 0]]]) {
      q4(mb, add(hb, [a[0], a[1], 0.02]), add(hb, [b[0], b[1], 0.02]), add(hb, [c[0], c[1], -0.12]), add(hb, [d[0], d[1], -0.12]), n, C.grey, 4);
    }
    // (the fairing ahead of the opening: a wedge that turns the airflow past it)
    obox(mb, add(hb, [0.95, 0.02, -0.08]), [0.32, 0, 0.08], [0, 0.56, 0], [0, 0, 0.1], C.grey, 4);
    strut(mb, add(hb, [0, 0, 0.1]), add(hb, mul(hd, 0.5)), HOW.r * 2.6, C.gun, 0, 12);
    strut(mb, add(hb, mul(hd, 0.4)), ht, HOW.r, C.gun, 0, 12);
    strut(mb, add(ht, mul(hd, -0.34)), add(ht, mul(hd, 0.02)), HOW.r * 1.75, C.gun, 0, 12);
    // (the muzzle brake's slots)
    obox(mb, add(ht, mul(hd, -0.16)), [0.03, 0, 0], [0, HOW.r * 1.95, 0], [0, 0, 0.05], C.black, 0);
    // the sensor balls: a mount, the ball and its dark windows looking out and down to the left
    for (const q of SENS) {
      const z = sensZ(q), c = P(q.s, q.y, z);
      const root = P(q.s, q.y + q.r * 0.7, -sideZ(q.s, q.y + q.r * 0.7) + 0.1);
      strut(mb, add(c, [0, q.r * 0.35, 0]), root, q.r * 0.6, C.grey, 4, 14);
      mb.ball(c[0], c[1], c[2], q.r, q.r, q.r, C.ball, 0);
      // (its two windows: the big one for the TV and infrared, a smaller one for the laser)
      const w = norm([0.15, -0.55, -1]), up = norm(cross(cross(w, [0, 1, 0]), w)), rt = norm(cross(w, up));
      for (const [o, r] of [[[0, 0.06], 0.17], [[0.0, -0.17], 0.07]]) {
        const ctr = add(add(c, mul(w, q.r * 0.96)), add(mul(rt, o[0]), mul(up, o[1]))), ring = [];
        for (let k = 0; k < 14; k++) { const a = k / 14 * TAU; ring.push(add(ctr, add(mul(rt, Math.cos(a) * r), mul(up, Math.sin(a) * r)))); }
        poly(mb, ring.map(p => add(p, mul(w, 0.02))), w, C.sensor, 3);
      }
    }
    // the missile warning sensors (small domes) and the infrared countermeasure turrets (LAIRCM), both sides
    for (const sd of [-1, 1]) {
      for (const [s, y] of [[5.4, 3.55], [24.0, 3.55], [2.3, 2.2]]) { const p = onSide(s, y, 0); mb.ball(p[0], p[1], sd * p[2], 0.11, 0.11, 0.08, C.dark, 0); }
      const lp = onSide(23.2, 1.85, 0.1); mb.ball(lp[0], lp[1], sd * lp[2], 0.24, 0.24, 0.2, C.ball, 0);
      obox(mb, add([lp[0], lp[1] + 0.25, sd * (lp[2] - 0.02)], [0, 0, 0]), [0.2, 0, 0], [0, 0.04, 0], [0, 0, 0.12], C.grey, 4);
      // the flare and chaff dispensers at the back of the sponson
      for (let k = 0; k < 3; k++) { const p = spPt(17.6 + k * 0.22, 1.25); q4(mb, add(p, [0.08, -0.12, sd < 0 ? 0 : 0.01]), add(p, [-0.08, -0.12, 0.01]), add(p, [-0.08, 0.12, 0.01]), add(p, [0.08, 0.12, 0.01]), [0, 0, 1], C.black, 0); }
    }
    // the satcom dome behind the wing and the blade antennas on top and underneath
    { const p = onTop(17.8, 0, 0); mb.ball(p[0], p[1] + 0.05, 0, 0.75, 0.24, 0.55, C.ball, 0); }
    for (const [s, up] of [[6.4, 1], [8.6, 1], [19.5, 1], [7.4, -1], [16.0, -1]]) {
      const b = up > 0 ? onTop(s, 0, 0) : onLow(s, 0, 0);
      const pts = [add(b, [0.18, 0, 0]), add(b, [-0.2, 0, 0]), add(b, [-0.24, up * 0.42, 0]), add(b, [-0.08, up * 0.42, 0])];
      for (const sd of [-1, 1]) poly(mb, pts.map(p => add(p, [0, 0, sd * 0.015])), [0, 0, sd], C.dark, 0);
    }
    // the red beacons on top and underneath
    { const p = onTop(15.6, 0, 0); mb.ball(p[0], p[1] + 0.06, 0, 0.12, 0.1, 0.12, C.red, 6); const q = onLow(9.8, 0, 0); mb.ball(q[0], q[1] - 0.06, 0, 0.12, 0.1, 0.12, C.red, 6); }
    // the landing lights under the wing and the navigation lights at the tips (red left, green right)
    for (const sd of [-1, 1]) {
      const t = wingPt(20.15, 0.25, false); bx(mb, XC - t[0] - 0.2, t[1] - 0.04, sd * 20.05, XC - t[0] + 0.2, t[1] + 0.1, sd * 20.28, sd < 0 ? C.red : C.green, 5);
      const l = wingPt(7.0, 0.08, false, 0.02); mb.ball(l[0], l[1], sd * l[2], 0.16, 0.08, 0.16, C.white, 5);
    }
  };

  // ---------- the GBU-39 carriages and the Griffin tubes ----------
  const PYL = { z: 7.65 };
  const SDB = { len: 1.8, r: 0.095 };
  const pylonTop = () => { const z = PYL.z, s = wLE(z) + 0.9; return [s, wingY(z, 0.3, false)]; };
  const sdbStations = () => {
    const [s, y] = pylonTop(), out = [], yb = y - 0.95;
    for (const sd of [-1, 1]) for (const dz of [-0.33, -0.11, 0.11, 0.33]) out.push(['sdb', s + 0.35, yb, sd * PYL.z + dz]);
    return out;
  };
  const pylons = mb => {
    const [s, y] = pylonTop();
    for (const sd of [-1, 1]) {
      const z = sd * PYL.z;
      // the pylon: a thin streamlined plate down from the wing
      const prof = [[0, 0], [0.4, 0.06], [1.2, 0.07], [2.2, 0.05], [2.6, 0]], pts = [];
      for (const [ds, w] of prof) pts.push([s - 0.4 + ds, w]);
      const R = [y + 0.15, y - 0.52];
      const G = R.map(yy => [...pts.map(([ss, w]) => P(ss, yy, z + w)), ...pts.slice(1, -1).reverse().map(([ss, w]) => P(ss, yy, z - w))]);
      tube(mb, G, C.grey, 4);
      // the BRU-61/A: a long box with an ogive nose, four bombs abreast under it
      const yb = y - 0.52;
      obox(mb, P(s + 0.35, yb - 0.14, z), [1.25, 0, 0], [0, 0.14, 0], [0, 0, 0.44], C.dark, 0);
      lathe(mb, P(s + 0.35 - 1.25, yb - 0.14, z), [1, 0, 0], [0, 1, 0], [[0, 0.44, 0.14], [0.25, 0.32, 0.1], [0.45, 0.02, 0.01]], 12, C.dark, 0);
      lathe(mb, P(s + 0.35 + 1.25, yb - 0.14, z), [-1, 0, 0], [0, 1, 0], [[0, 0.44, 0.14], [0.3, 0.24, 0.07], [0.4, 0.02, 0.01]], 12, C.dark, 0);
    }
  };
  const ramPorts = () => {
    // the Griffin tubes' ten openings in the ramp door: two rows of five across its lower surface
    const out = [];
    for (const s of [25.7, 26.5]) for (let k = 0; k < 5; k++) { const z = (k - 2) * 0.42; out.push(['griffin', s, lowY(s, z), z]); }
    return out;
  };
  const griffinPorts = mb => {
    for (const [, s, , z] of ramPorts()) {
      const ctr = onLow(s, z, 0.012), ring = [], ring2 = [];
      for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; ring.push(onLow(s + Math.cos(a) * 0.1, z + Math.sin(a) * 0.1, 0.012)); ring2.push(onLow(s + Math.cos(a) * 0.14, z + Math.sin(a) * 0.14, 0.008)); }
      poly(mb, ring2, [0, -1, -0.5], C.dark, 0);
      poly(mb, ring, [0, -1, -0.5], C.hole, 0);
      void ctr;
    }
  };

  // ---------- the stores on their own ----------
  const STORE = {
    // the GBU-39: a slim square-ish body with an ogive nose, the diamond-back wings folded on top, four tail fins
    sdb: (mb, o) => {
      const L = SDB.len, r = SDB.r, c = add(o, [0, -r - 0.03, 0]);
      lathe(mb, add(c, [-L / 2, 0, 0]), [1, 0, 0], [0, 1, 0], [[0, 0.06], [0.05, r * 0.95], [0.4, r], [1.25, r], [1.5, r * 0.85], [1.68, r * 0.5], [1.78, r * 0.15], [1.8, 0.0]], 10, C.olive, 0);
      // (the folded wings: a thin flat diamond on the back)
      const w = [[0.8, 0], [0.1, 0.11], [-0.6, 0.11], [-0.75, 0]];
      for (const sd of [-1, 1]) poly(mb, w.map(([x, z]) => add(c, [x, r + 0.012, sd * z])), [0, 1, 0], C.olive, 0);
      for (let k = 0; k < 4; k++) {
        const a = Math.PI / 4 + k * Math.PI / 2, d = [0, Math.cos(a), Math.sin(a)];
        poly(mb, [add(c, add([-0.62, 0, 0], mul(d, r))), add(c, add([-0.88, 0, 0], mul(d, r))), add(c, add([-0.9, 0, 0], mul(d, r + 0.11))), add(c, add([-0.72, 0, 0], mul(d, r + 0.11)))], cross(d, [1, 0, 0]), C.olive, 0);
        poly(mb, [add(c, add([-0.62, 0, 0], mul(d, r))), add(c, add([-0.72, 0, 0], mul(d, r + 0.11))), add(c, add([-0.9, 0, 0], mul(d, r + 0.11))), add(c, add([-0.88, 0, 0], mul(d, r)))], cross([1, 0, 0], d), C.olive, 0);
      }
      // the yellow band of a live bomb near the nose, the lugs on top
      lathe(mb, add(c, [0.55, 0, 0]), [1, 0, 0], [0, 1, 0], [[0, r + 0.003], [0.05, r + 0.003]], 10, C.yellow, 0);
      for (const x of [-0.25, 0.25]) bx(mb, XC - (o[0] + x) - 0.03, o[1] - 0.04, o[2] - 0.02, XC - (o[0] + x) + 0.03, o[1], o[2] + 0.02, C.steel, 0);
    },
    // the AGM-176 Griffin: a slim white missile with four canards at the nose and four fins at the tail
    griffin: (mb, o) => {
      const L = 1.09, r = 0.07;
      lathe(mb, add(o, [-L / 2, 0, 0]), [1, 0, 0], [0, 1, 0], [[0, 0.04], [0.04, r], [0.86, r], [0.98, r * 0.85], [1.05, r * 0.45], [1.09, 0]], 10, [214, 214, 208], 0);
      for (let k = 0; k < 4; k++) {
        const a = Math.PI / 4 + k * Math.PI / 2, d = [0, Math.cos(a), Math.sin(a)], n = cross(d, [1, 0, 0]);
        for (const [x0, x1, h] of [[0.32, 0.22, 0.07], [-0.5, -0.32, 0.09]]) {
          const pts = [add(o, add([x0, 0, 0], mul(d, r))), add(o, add([x1, 0, 0], mul(d, r))), add(o, add([x1 - 0.02, 0, 0], mul(d, r + h))), add(o, add([x0 - 0.06, 0, 0], mul(d, r + h)))];
          poly(mb, pts, n, [196, 196, 190], 0); poly(mb, pts.slice().reverse(), mul(n, -1), [196, 196, 190], 0);
        }
      }
      lathe(mb, add(o, [0.4, 0, 0]), [1, 0, 0], [0, 1, 0], [[0, r + 0.003], [0.04, r + 0.003]], 10, C.yellow, 0);
    },
    // a 105 mm shell: olive drab, an ogive nose with its fuze, the copper driving band at the back
    shell: (mb, o) => {
      lathe(mb, add(o, [-0.24, 0, 0]), [1, 0, 0], [0, 1, 0], [[0, 0.03], [0.01, 0.05], [0.05, 0.0525, C.copper], [0.08, 0.0525, C.copper], [0.09, 0.0525], [0.27, 0.0525], [0.36, 0.045], [0.42, 0.03, C.yellow], [0.47, 0.016, C.metal], [0.49, 0.0]], 12, C.olive, 0,
        j => [null, null, C.copper, C.copper, null, null, null, C.yellow, C.metal, C.metal][j] || C.olive);
    },
  };

  // ---------- the whole aircraft ----------
  const airframe = (mb, gear) => {
    // everything mirrored first: built on the right and copied to the left
    const k0 = mb.n, i0 = mb.ni;
    wing(mb, false);
    wingDetails(mb);
    for (const z of ENG) nacelle(mb, z);
    tailplane(mb);
    sponson(mb);
    fuselage(mb);
    mirror(mb, k0, i0);
    tailEnd(mb);
    fin(mb);
    windows(mb);
    doors(mb);
    insignia(mb);
    pylons(mb);
    griffinPorts(mb);
    gunFit(mb);
    if (gear) { gearNose(mb); const k1 = mb.n, i1 = mb.ni; gearMain(mb); mirror(mb, k1, i1); } else gearShut(mb);
    for (const z of ENG) { propeller(mb, z); propeller(mb, -z); }
  };
  const finish = mb => {
    for (let k = 0; k < mb.n; k++) { const o = k * 11; mb.f[o] *= K; mb.f[o + 1] *= K; mb.f[o + 2] *= K; mb.f[o + 7] *= K; mb.f[o + 8] *= K; mb.f[o + 9] *= K; }
    const m = mb.upload(); m.verts = mb.n; return m;
  };
  const toUnits = p => [p[0] * K, p[1] * K, p[2] * K];
  // the photo tool's flag: the paint in its real colour (material 0)
  const setFlat = v => { flat = !!v; };
  // a store on its own with its origin lifted y metres (the photo tool stands it on the runway)
  const storeAt = (t, y) => { const mb = new MeshB(3000); STORE[t](mb, [0, y || 0, 0]); return finish(mb); };
  return {
    K, XC, C, P, toUnits, finish, airframe, STORE, setFlat, storeAt, sec, sideZ, topY, lowY, wLE, wChord, wY, wingY, engHub, SP, WHEEL,
    stations: () => [...sdbStations(), ...ramPorts()].map(([type, s, y, z]) => { const u = toUnits(P(s, y, z)); return { type, x: u[0], y: u[1], z: u[2] }; }),
    guns: () => {
      const g = toUnits(add(P(GUN30.s, GUN30.y, -sideZ(GUN30.s, GUN30.y)), mul(norm([0, -0.12, -1]), GUN30.out)));
      const h = toUnits(add(P(HOW.s, HOW.y, -sideZ(HOW.s, HOW.y)), mul(norm([0, -0.1, -1]), HOW.out)));
      return { gun30: { m: g }, how105: { m: h } };
    },
    sensors: () => SENS.map(q => toUnits(P(q.s, q.y - q.r * 0.15, sensZ(q) - q.r * 0.3))),
    props: () => [[-ENG[1]], [-ENG[0]], [ENG[0]], [ENG[1]]].map(([z]) => { const [s, y] = engHub(z); return toUnits(P(s, y, z)); }),
    paint: C.grey.map(v => v / 255), paintHex: '#' + C.grey.map(v => v.toString(16).padStart(2, '0')).join(''),
  };
})();

function buildGunshipMesh(gear) {
  const mb = new MeshB(90000);
  STL_AC130.airframe(mb, gear);
  return STL_AC130.finish(mb);
}
// the stores, each its own mesh round its own origin (the GBU-39 at its lugs, the Griffin and the shell at their middle)
function buildGunshipStores() {
  const out = {};
  for (const t of ['sdb', 'griffin', 'shell']) { const mb = new MeshB(3000); STL_AC130.STORE[t](mb, STL_AC130.P(STL_AC130.XC, 0, 0)); out[t] = STL_AC130.finish(mb); }
  return out;
}
const GUNSHIP_STATIONS = STL_AC130.stations();
const GUNSHIP_GUNS = STL_AC130.guns();
const GUNSHIP_SENSORS = STL_AC130.sensors();
const GUNSHIP_PROPS = STL_AC130.props();
