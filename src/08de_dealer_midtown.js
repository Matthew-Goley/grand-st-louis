// ---------- car store: Automotive Row Motorcars, Locust Street, Midtown ----------
// On the real Automotive Row (Locust Street, west of downtown), where St. Louis bought its cars in the 1910s and
// 1920s: a restored two-storey showroom of red brick and cream terra cotta, built in 1924. The front, left to
// right: a rusticated terra cotta corner pier carrying a tall blade sign, three tall arched showroom windows
// between fluted pilasters (display glass, a transom of small panes and a fanlight of radiating steel muntins in
// each arch, striped awnings at the transom bar, the customer doors in the middle one), a terra cotta pier, the
// service bay's big opening under a riveted steel lintel (its roll-up door rolled up on its drum, SERVICE in neon
// over it) and a staff door. Upstairs, groups of steel windows; then a frieze, a cornice of dentils and brackets,
// a brick parapet with the store's name in raised bronze letters, a stepped centre with a cartouche and an urn,
// finials, and a winged wheel over the service bay. The roof is a bowstring (curved) roof behind the parapet,
// with glass skylights, as 1920s garages were built. On the forecourt: a paved walk with bollards and planters,
// a 1920s roadster on a granite podium, flags, cast iron lamp posts and a pylon with the name in pink neon.
// Inside, under the steel bowstring trusses and the timber roof deck: a checkerboard showroom with the turntable,
// a visible-glass gas pump, a lounge, a glazed office, the parts counter and its shelves, period posters and a
// pink neon on the back wall; through a glazed partition, the service garage with two lifts (a roadster being
// restored up on one), tyre racks, tool chests, a workbench and vise, an engine hoist, hose reels and the rest.
//
// Everything is in the building's own frame (x across its front, y up, z toward the street; the front wall's
// face at z = 80, the forecourt to z = 150), at people's scale (10 units to a metre). MTW holds the layout, the
// colours and the modelling helpers; MTW.shell and MTW.inside are the two models the store system draws
// (08dc_own.js): the shell with the city's building materials, the inside lit by its own lamps.
const MTW = (() => {
  const PI = Math.PI;
  // ---- colours ----
  // (outside, on the shell, plain [r, g, b] colours are painted by the building shader as brick (the reds), stone
  // (the creams, for the glazed terra cotta) and so on; material 11, which the shader leaves as a plain colour,
  // is used for everything that is not masonry: metal, canvas, signs, the cars)
  const C = {
    brick: [150, 72, 52], brickD: [128, 60, 44], tc: [230, 216, 186], tcS: [214, 198, 166], tcD: [196, 178, 146],
    granite: [170, 160, 150], granD: [128, 122, 116], bronze: [78, 60, 40], bronzeL: [150, 118, 70], steel: [56, 62, 64], iron: [32, 36, 36],
    glass: [150, 172, 178], awnA: [26, 84, 64], awnB: [236, 228, 204], board: [30, 24, 34], neon: [255, 63, 164], gold: [208, 168, 82],
    chrome: [206, 208, 208], white: [240, 238, 232], black: [24, 24, 26], cream: [236, 226, 200], roof: [96, 92, 88], roofL: [120, 116, 110],
    pave: [150, 94, 76], conc: [158, 156, 150], green: [44, 78, 60], leaf: [62, 110, 58], leafD: [44, 86, 46],
    brickIn: [156, 84, 62], dado: [40, 70, 58], rail: [96, 64, 40], deck: [158, 112, 72], deckD: [140, 98, 62], truss: [52, 58, 62],
    tileW: [232, 224, 204], tileB: [28, 28, 30], burg: [112, 30, 38], oak: [150, 102, 60], walnut: [96, 62, 38], leather: [104, 56, 34],
    floor: [150, 148, 142], lineY: [226, 184, 40], red: [180, 32, 34], blue: [40, 80, 150], paint: [226, 222, 210], lino: [62, 92, 74],
  };
  const PL = 11; // (a plain colour on the shell: no brick or stone painted on it)

  // ---- the layout ----
  const ZF = 80, ZI = 76.5, XO = 132, XI = 128.5, ZG = 78.4; // front face, inner face, side faces, the glass's plane
  // the showroom's three arched openings (the doors in the middle one), each a rectangle up to the spring line SPR
  // with a half circle on top: display glass from SILL, a transom bar TRB to TRT, a transom of small panes, then
  // the fanlight
  const ARCH = [[-120, -81.333], [-72.333, -33.667], [-24.667, 14]], AC = ARCH.map(a => (a[0] + a[1]) / 2);
  const SILL = 7, TRB = 27, TRT = 29, SPR = 34, DOORT = 25;
  const BAY0 = 34, BAY1 = 104, BAYH = 39, BAYX = 69; // the service bay's opening
  const UY0 = 61.5, UY1 = 73; // the upper windows: groups of n sashes centred on c
  const UPW = [[-100.667, 3], [-53, 3], [-5.333, 3], [51, 3], [87, 3], [118, 1]], upW = n => n === 1 ? 10 : 27.2;
  const TRUSS = [-76.833, -29.167, 24, 69, 108];
  // the bowstring roof: the trusses' curved top chord (from 72 at the walls to 94 in the middle), the deck's
  // underside on the purlins over it, and the roof's surface on the deck
  const yTC = z => 72 + 22 * (1 - (z / 76.5) ** 2), yD = z => yTC(z) + 2.5, yR = z => yD(z) + 2;
  const SKY = [[-114, -90], [-65, -41], [-15, 9], [35, 59], [78, 98]], SKZ = 16; // skylights between the trusses
  const XP0 = 15.5, XP1 = 18.5; // the partition between the showroom and the garage
  const TURN = { x: -58, z: -2, r: 30, y: 2 };
  // the side walls step up toward the middle, following the curved roof behind them
  const sideTop = z => z > 72 ? 95 : z < -72 ? 82 : Math.abs(z) > 64 ? 87 : Math.abs(z) > 48 ? 93.5 : Math.abs(z) > 32 ? 98.5 : Math.abs(z) > 16 ? 101 : 102.5;
  const SIDE_BR = [-72, -64, -48, -32, -16, 16, 32, 48, 64, 72];

  // the holes through the walls: [{ u0, u1, y0, y1, arch }] along each wall's face (u is x on the front and
  // back, z on the sides); arch true puts a half circle on top of y1
  const HF = [
    { u0: ARCH[0][0], u1: ARCH[0][1], y0: SILL, y1: SPR, arch: true },
    { u0: ARCH[1][0], u1: ARCH[1][1], y0: 0.6, y1: SPR, arch: true, door: 1 },
    { u0: ARCH[2][0], u1: ARCH[2][1], y0: SILL, y1: SPR, arch: true },
    { u0: BAY0, u1: BAY1, y0: 0, y1: BAYH, open: 1 },
    { u0: 110, u1: 124, y0: 0.6, y1: 30, sdoor: 1 },
    { u0: 111.5, u1: 122.5, y0: 36, y1: 44, arch: true },
    ...UPW.map(([c, n]) => ({ u0: c - upW(n) / 2, u1: c + upW(n) / 2, y0: UY0, y1: UY1, up: n, c })),
  ];
  const HR = [50, 8, -34].map(c => ({ u0: c - 12, u1: c + 12, y0: 38, y1: 60, fac: 1 }));
  const HL = [{ u0: -68, u1: -52, y0: 12, y1: 32, fac: 1 }];
  const HB = [{ u0: -110, u1: -94, y0: 38, y1: 58, fac: 1 }, { u0: -6, u1: 8, y0: 40, y1: 58, fac: 1 }, { u0: 37.5, u1: 55.5, y0: 34, y1: 56, fac: 1 },
    { u0: 80, u1: 97, y0: 34, y1: 56, fac: 1 }, { u0: 32, u1: 42, y0: 0.6, y1: 23, bdoor: 1 }];
  // the partition: a door into the garage, the parts window and the glazed screen
  const HP = [{ u0: -44, u1: -34, y0: 0.6, y1: 23, pdoor: 1 }, { u0: -62, u1: -52, y0: 10, y1: 28, pass: 1 }, { u0: -24, u1: 68, y0: 14, y1: 46, screen: 1 }];

  // ---- small maths ----
  const rnd = (i, k) => { const s = Math.sin(i * 127.1 + (k || 0) * 311.7 + 17.3) * 43758.5453; return s - Math.floor(s); };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const nrm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

  // ---- the modelling helpers ----
  // Points are in the building's frame; K.P turns them half round when the street is behind the building.
  const up = (K, y) => { if (y > K.top) K.top = y; };
  // a flat quad through four points, facing `want` (its normal from all four corners, so a corner that meets
  // another, making it a triangle, is fine)
  const q4 = (K, a, b, c, d, want, col, mat) => {
    const pts = [a, b, c, d]; let nx = 0, ny = 0, nz = 0;
    for (let i = 0; i < 4; i++) { const p = pts[i], q = pts[(i + 1) % 4]; nx += (p[1] - q[1]) * (p[2] + q[2]); ny += (p[2] - q[2]) * (p[0] + q[0]); nz += (p[0] - q[0]) * (p[1] + q[1]); }
    const l = Math.hypot(nx, ny, nz); if (l < 1e-9) return;
    nx /= l; ny /= l; nz /= l;
    const flip = nx * want[0] + ny * want[1] + nz * want[2] < 0; if (flip) { nx = -nx; ny = -ny; nz = -nz; }
    const L = K.L, cc = K.c(col), k = L.n;
    for (const p of pts) { const Q = K.P(p[0], p[1], p[2]); L.v(Q[0], Q[1], Q[2], K.F * nx, ny, K.F * nz, cc, mat || 0); }
    if (flip) { L.i3(k, k + 2, k + 1); L.i3(k, k + 3, k + 2); } else { L.i3(k, k + 1, k + 2); L.i3(k, k + 2, k + 3); }
    up(K, Math.max(a[1], b[1], c[1], d[1]));
  };
  const t3 = (K, a, b, c, want, col, mat) => q4(K, a, b, c, c, want, col, mat);
  // a frame turned by a about the upright through (x, y, z): its own x is (cos a, sin a) in the building's x, z
  const fr = (x, y, z, a) => ({ x, y, z, a: a || 0, c: Math.cos(a || 0), s: Math.sin(a || 0) });
  const at = (T, x, y, z) => T ? [T.x + x * T.c - z * T.s, T.y + y, T.z + x * T.s + z * T.c] : [x, y, z];
  const dr = (T, x, y, z) => T ? [x * T.c - z * T.s, y, x * T.s + z * T.c] : [x, y, z];
  // a box in a turned frame
  const tbox = (K, T, x0, y0, z0, x1, y1, z1, col, mat) => {
    if (x0 > x1) [x0, x1] = [x1, x0]; if (y0 > y1) [y0, y1] = [y1, y0]; if (z0 > z1) [z0, z1] = [z1, z0];
    const A = (x, y, z) => at(T, x, y, z);
    q4(K, A(x0, y1, z0), A(x1, y1, z0), A(x1, y1, z1), A(x0, y1, z1), dr(T, 0, 1, 0), col, mat);
    q4(K, A(x0, y0, z0), A(x1, y0, z0), A(x1, y0, z1), A(x0, y0, z1), dr(T, 0, -1, 0), col, mat);
    q4(K, A(x1, y0, z0), A(x1, y1, z0), A(x1, y1, z1), A(x1, y0, z1), dr(T, 1, 0, 0), col, mat);
    q4(K, A(x0, y0, z0), A(x0, y1, z0), A(x0, y1, z1), A(x0, y0, z1), dr(T, -1, 0, 0), col, mat);
    q4(K, A(x0, y0, z1), A(x1, y0, z1), A(x1, y1, z1), A(x0, y1, z1), dr(T, 0, 0, 1), col, mat);
    q4(K, A(x0, y0, z0), A(x1, y0, z0), A(x1, y1, z0), A(x0, y1, z0), dr(T, 0, 0, -1), col, mat);
  };
  // a plain box square to the building (the kit's own, faster)
  const box = (K, x0, y0, z0, x1, y1, z1, col, mat) => K.box(x0, y0, z0, x1, y1, z1, col, mat || 0);
  // a surface of revolution round the axis ax through o: prof [[r, t], ...], radius and distance along the axis.
  // Its front is to the left of the way the profile runs (outward for a profile running up the axis), smooth
  // round the axis, creased where the profile turns sharply
  const lathe = (K, o, ax, prof, n, col, mat, a0) => {
    const L = K.L, cc = K.c(col), A = nrm(ax), ref = Math.abs(A[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const u = nrm(cross(A, ref)), v = cross(A, u), sn = [];
    for (let j = 0; j + 1 < prof.length; j++) { const dR = prof[j + 1][0] - prof[j][0], dT = prof[j + 1][1] - prof[j][1], l = Math.hypot(dR, dT) || 1; sn.push([dT / l, -dR / l]); }
    const nAt = (j, s) => {
      const o2 = s === j ? j - 1 : j; if (o2 < 0 || o2 >= sn.length) return sn[s];
      const a = sn[s], b = sn[o2]; if (a[0] * b[0] + a[1] * b[1] < 0.75) return a;
      const x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y) || 1; return [x / l, y / l];
    };
    const cs = [], ss = []; for (let k = 0; k <= n; k++) { cs.push(Math.cos((a0 || 0) + k / n * 2 * PI)); ss.push(Math.sin((a0 || 0) + k / n * 2 * PI)); }
    let ym = -1e9;
    for (let j = 0; j < sn.length; j++) {
      const p0 = prof[j], p1 = prof[j + 1];
      if ((p0[0] < 1e-5 && p1[0] < 1e-5) || Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) < 1e-5) continue;
      const k0 = L.n;
      for (const [pt, nn] of [[p0, nAt(j, j)], [p1, nAt(j + 1, j)]]) for (let k = 0; k <= n; k++) {
        const rx = u[0] * cs[k] + v[0] * ss[k], ry = u[1] * cs[k] + v[1] * ss[k], rz = u[2] * cs[k] + v[2] * ss[k];
        const x = o[0] + A[0] * pt[1] + rx * pt[0], y = o[1] + A[1] * pt[1] + ry * pt[0], z = o[2] + A[2] * pt[1] + rz * pt[0];
        const Q = K.P(x, y, z); if (y > ym) ym = y;
        L.v(Q[0], Q[1], Q[2], K.F * (rx * nn[0] + A[0] * nn[1]), ry * nn[0] + A[1] * nn[1], K.F * (rz * nn[0] + A[2] * nn[1]), cc, mat || 0);
      }
      for (let k = 0; k < n; k++) { const a = k0 + k, b = a + 1, c2 = k0 + n + 2 + k, d = k0 + n + 1 + k; L.i3(a, b, c2); L.i3(a, c2, d); }
    }
    up(K, ym);
  };
  // an upright lathe at (x, y, z)
  const turn = (K, x, y, z, prof, n, col, mat) => lathe(K, [x, y, z], [0, 1, 0], prof, n, col, mat);
  // a round rod between two points (capped when caps)
  const rod = (K, a, b, r, n, col, mat, caps) => { const d = sub(b, a), l = Math.hypot(d[0], d[1], d[2]); if (l < 1e-5) return; lathe(K, a, d, caps ? [[0, 0], [r, 0], [r, l], [0, l]] : [[r, 0], [r, l]], n || 6, col, mat); };
  // a rod along a line of points
  const pipe = (K, pts, r, n, col, mat) => { for (let i = 0; i + 1 < pts.length; i++) rod(K, pts[i], pts[i + 1], r, n, col, mat); };
  // a ring (a torus) round the axis ax through o: R its radius, r the tube's
  const ring = (K, o, ax, R, r, n, col, mat, m) => { const p = []; m = m || 6; for (let k = 0; k <= m; k++) { const a = k / m * 2 * PI; p.push([R + r * Math.cos(a), r * Math.sin(a)]); } lathe(K, o, ax, p, n, col, mat); };
  // a small round blob (the mesh builder's icosahedron), at a point
  const ball = (K, p, rx, ry, rz, col, mat) => { const Q = K.P(p[0], p[1], p[2]); K.L.ball(Q[0], Q[1], Q[2], rx, ry, rz, K.c(col), mat || 0); up(K, p[1] + ry); };
  // a square strut between two points (the kit's), in any material
  const bar = (K, a, b, r, col, mat) => NEON3.tube(K, a, b, r, K.c(col), mat || 0);
  // a flat shape pts [[x, y], ...] in the frame T's x and y, made solid along T's z from z0 to z1; its faces are
  // fans from its middle (or from ctr), so keep it star-shaped
  const ext = (K, T, pts, z0, z1, col, mat, ctr) => {
    const n = pts.length; let ar = 0, cx = 0, cy = 0;
    for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; ar += p[0] * q[1] - q[0] * p[1]; cx += p[0]; cy += p[1]; }
    cx /= n; cy /= n; if (ctr) { cx = ctr[0]; cy = ctr[1]; }
    const s = ar > 0 ? 1 : -1, fz = dr(T, 0, 0, 1), bz = dr(T, 0, 0, -1);
    for (let i = 0; i < n; i++) {
      const p = pts[i], q = pts[(i + 1) % n];
      t3(K, at(T, cx, cy, z1), at(T, p[0], p[1], z1), at(T, q[0], q[1], z1), fz, col, mat);
      t3(K, at(T, cx, cy, z0), at(T, p[0], p[1], z0), at(T, q[0], q[1], z0), bz, col, mat);
      const dx = q[0] - p[0], dy = q[1] - p[1];
      q4(K, at(T, p[0], p[1], z0), at(T, q[0], q[1], z0), at(T, q[0], q[1], z1), at(T, p[0], p[1], z1), dr(T, s * dy, -s * dx, 0), col, mat);
    }
  };
  // a thin flat shape lying level at height y in T's x and z (a fan blade): both faces
  const flat = (K, T, pts, y, col, mat) => {
    let cx = 0, cz = 0; for (const p of pts) { cx += p[0]; cz += p[1]; } cx /= pts.length; cz /= pts.length;
    for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; for (const s of [1, -1]) t3(K, at(T, cx, y, cz), at(T, p[0], y, p[1]), at(T, q[0], y, q[1]), [0, s, 0], col, mat); }
  };
  // the same for a shape drawn in a car's (or any frame's) z and y, made solid along its x from x0 to x1
  const extX = (K, T, sec, x0, x1, col, mat) => { const T2 = fr(T ? T.x : 0, T ? T.y : 0, T ? T.z : 0, (T ? T.a : 0) - PI / 2); ext(K, T2, sec.map(([z, y]) => [-z, y]), x0, x1, col, mat); };
  // a curved sheet along pts [[x, y], ...] in T's x and y, th thick, from z0 to z1 along T's z (a fender, a roll
  // top); its outer face is on the right of the way the points run, seen from +z
  const ribbon = (K, T, pts, z0, z1, th, col, mat) => {
    const n = pts.length, N = [];
    for (let i = 0; i < n; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; N.push([dy / l, -dx / l]); }
    const I = pts.map((p, i) => [p[0] - N[i][0] * th, p[1] - N[i][1] * th]), A = (p, z) => at(T, p[0], p[1], z);
    for (let i = 0; i + 1 < n; i++) {
      const p = pts[i], q = pts[i + 1], pi = I[i], qi = I[i + 1], dx = q[0] - p[0], dy = q[1] - p[1];
      q4(K, A(p, z0), A(q, z0), A(q, z1), A(p, z1), dr(T, dy, -dx, 0), col, mat);
      q4(K, A(pi, z0), A(qi, z0), A(qi, z1), A(pi, z1), dr(T, -dy, dx, 0), col, mat);
      q4(K, A(p, z1), A(q, z1), A(qi, z1), A(pi, z1), dr(T, 0, 0, 1), col, mat);
      q4(K, A(p, z0), A(q, z0), A(qi, z0), A(pi, z0), dr(T, 0, 0, -1), col, mat);
    }
    for (const [i, j] of [[0, 1], [n - 1, n - 2]]) { const dx = pts[i][0] - pts[j][0], dy = pts[i][1] - pts[j][1]; q4(K, A(pts[i], z0), A(I[i], z0), A(I[i], z1), A(pts[i], z1), dr(T, dx, dy, 0), col, mat); }
  };

  // ---- walls in their own terms: u along the face, y up, d out of it ----
  const FACE = {
    front: { k: 'z', p: ZF, s: 1 }, frontIn: { k: 'z', p: ZI, s: -1 }, back: { k: 'z', p: -ZF, s: -1 }, backIn: { k: 'z', p: -ZI, s: 1 },
    right: { k: 'x', p: XO, s: 1 }, rightIn: { k: 'x', p: XI, s: -1 }, left: { k: 'x', p: -XO, s: -1 }, leftIn: { k: 'x', p: -XI, s: 1 },
    partS: { k: 'x', p: XP0, s: -1 }, partG: { k: 'x', p: XP1, s: 1 },
  };
  const fp = (f, u, y, d) => f.k === 'z' ? [u, y, f.p + f.s * (d || 0)] : [f.p + f.s * (d || 0), y, u];
  const fd = (f, du, dy, dd) => f.k === 'z' ? [du, dy, f.s * dd] : [f.s * dd, dy, du];
  // the way text runs along a face, read from in front of it
  const fR = f => f.k === 'z' ? [f.s, 0, 0] : [0, 0, -f.s];
  const fbox = (K, f, u0, u1, y0, y1, d0, d1, col, mat) => { const a = fp(f, u0, y0, d0), b = fp(f, u1, y1, d1); box(K, a[0], a[1], a[2], b[0], b[1], b[2], col, mat); };
  // the top of a hole at u along it
  const holeTop = (h, u) => {
    if (!h.arch) return h.y1;
    const c = (h.u0 + h.u1) / 2, r = (h.u1 - h.u0) / 2, du = u - c;
    if (h.arch === true || h.arch >= r) return h.y1 + Math.sqrt(Math.max(0, r * r - du * du));
    const s = h.arch, R = (r * r + s * s) / (2 * s);
    return h.y1 + s - R + Math.sqrt(Math.max(0, R * R - du * du));
  };
  // places along an arch, evenly round its curve
  const archUs = (h, N) => {
    const c = (h.u0 + h.u1) / 2, r = (h.u1 - h.u0) / 2, out = [];
    if (h.arch === true || h.arch >= r) for (let k = 0; k <= N; k++) out.push(c - r * Math.cos(PI * k / N));
    else { const s = h.arch, R = (r * r + s * s) / (2 * s), al = Math.asin(r / R); for (let k = 0; k <= N; k++) out.push(c + R * Math.sin(-al + 2 * al * k / N)); }
    return out;
  };
  // a flat wall on face f from u0 to u1, from yb up to yt (numbers or functions of u), with the holes cut out
  // of it; br: more places to break it at (where its top steps)
  const wallH = (K, f, u0, u1, yb, yt, holes, col, mat, br) => {
    if (u0 > u1) [u0, u1] = [u1, u0];
    const Y = (g, u) => typeof g === 'function' ? g(u) : g, cuts = [u0, u1].concat(br || []);
    const hs = (holes || []).filter(h => h.u1 > u0 && h.u0 < u1);
    for (const h of hs) { cuts.push(h.u0, h.u1); if (h.arch) cuts.push(...archUs(h, 16)); }
    if (typeof yb === 'function' || typeof yt === 'function') for (let u = u0; u < u1; u += 6) cuts.push(u);
    const us = [...new Set(cuts.filter(u => u >= u0 && u <= u1))].sort((a, b) => a - b), n = fd(f, 0, 0, 1);
    for (let i = 0; i + 1 < us.length; i++) {
      const a = us[i], b = us[i + 1]; if (b - a < 1e-3) continue;
      const m = (a + b) / 2, on = hs.filter(h => m > h.u0 && m < h.u1).sort((p, q) => p.y0 - q.y0);
      let la = Y(yb, a), lb = Y(yb, b);
      const ta = Y(yt, a), tb = Y(yt, b);
      const put = (ya0, yb0, ya1, yb1) => {
        ya1 = Math.min(ya1, ta); yb1 = Math.min(yb1, tb);
        if (ya1 <= ya0 + 1e-3 && yb1 <= yb0 + 1e-3) return;
        ya1 = Math.max(ya1, ya0); yb1 = Math.max(yb1, yb0);
        q4(K, fp(f, a, ya0, 0), fp(f, b, yb0, 0), fp(f, b, yb1, 0), fp(f, a, ya1, 0), n, col, mat);
      };
      for (const h of on) { put(la, lb, h.y0, h.y0); la = Math.max(la, holeTop(h, a)); lb = Math.max(lb, holeTop(h, b)); }
      put(la, lb, ta, tb);
    }
  };
  // the sides of a hole through a wall t thick (its jambs, sill and head, or its arch's underside)
  const reveal = (K, f, h, t, col, sill, mat) => {
    const jy = holeTop(h, h.u0);
    q4(K, fp(f, h.u0, h.y0, 0), fp(f, h.u0, h.y0, -t), fp(f, h.u0, jy, -t), fp(f, h.u0, jy, 0), fd(f, 1, 0, 0), col, mat);
    q4(K, fp(f, h.u1, h.y0, 0), fp(f, h.u1, h.y0, -t), fp(f, h.u1, jy, -t), fp(f, h.u1, jy, 0), fd(f, -1, 0, 0), col, mat);
    if (sill) q4(K, fp(f, h.u0, h.y0, 0), fp(f, h.u1, h.y0, 0), fp(f, h.u1, h.y0, -t), fp(f, h.u0, h.y0, -t), fd(f, 0, 1, 0), col, mat);
    if (!h.arch) { q4(K, fp(f, h.u0, h.y1, 0), fp(f, h.u1, h.y1, 0), fp(f, h.u1, h.y1, -t), fp(f, h.u0, h.y1, -t), fd(f, 0, -1, 0), col, mat); return; }
    const us = archUs(h, 16), c = (h.u0 + h.u1) / 2;
    for (let k = 0; k + 1 < us.length; k++) {
      const ua = us[k], ub = us[k + 1], ya = holeTop(h, ua), yb = holeTop(h, ub);
      q4(K, fp(f, ua, ya, 0), fp(f, ub, yb, 0), fp(f, ub, yb, -t), fp(f, ua, ya, -t), fd(f, c - (ua + ub) / 2, h.y1 - (ya + yb) / 2, 0), col, mat);
    }
  };
  // a sheet of glass filling a hole, d out of the face (material 20: see-through, drawn last)
  const pane = (K, f, h, d, col, y0) => {
    const e = 0.05, yb = (y0 === undefined ? h.y0 : y0) + e, pts = [[h.u0 + e, yb], [h.u1 - e, yb]];
    if (h.arch) for (const u of archUs(h, 16).slice().reverse()) pts.push([Math.min(h.u1 - e, Math.max(h.u0 + e, u)), holeTop(h, u) - e]);
    else pts.push([h.u1 - e, h.y1 - e], [h.u0 + e, h.y1 - e]);
    const cu = (h.u0 + h.u1) / 2, cy = (yb + holeTop(h, cu)) / 2, n = fd(f, 0, 0, 1);
    for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; t3(K, fp(f, cu, cy, d), fp(f, p[0], p[1], d), fp(f, q[0], q[1], d), n, col || C.glass, 20); }
  };
  // a ring of voussoirs round an arch on a face: w wide, standing dep proud, every other block a shade darker,
  // the keystone at the top bigger and prouder
  const archRing = (K, f, h, w, dep, col, col2, key) => {
    const c = (h.u0 + h.u1) / 2, r0 = (h.u1 - h.u0) / 2, N = 13, gap = 0.012;
    for (let k = 0; k < N; k++) {
      const a0 = PI * k / N + gap, a1 = PI * (k + 1) / N - gap, isKey = key && k === 6;
      const ro = isKey ? r0 + w + key : r0 + w, dd = isKey ? dep + 0.8 : dep, cl = isKey ? col : k % 2 ? col2 : col;
      const P = (a, r, d) => fp(f, c + Math.cos(a) * r, h.y1 + Math.sin(a) * r, d);
      for (let s = 0; s < 3; s++) {
        const b0 = a0 + (a1 - a0) * s / 3, b1 = a0 + (a1 - a0) * (s + 1) / 3, bm = (b0 + b1) / 2;
        if (isKey) { // (the keystone is square-topped: its outer face is flat)
          if (s === 0) { const ya = h.y1 + ro; q4(K, P(a0, r0, dd), P(a1, r0, dd), fp(f, c + Math.cos(a1) * r0 - 0.6, ya, dd), fp(f, c + Math.cos(a0) * r0 + 0.6, ya, dd), fd(f, 0, 0, 1), cl);
            q4(K, fp(f, c + Math.cos(a1) * r0 - 0.6, ya, 0), fp(f, c + Math.cos(a0) * r0 + 0.6, ya, 0), fp(f, c + Math.cos(a0) * r0 + 0.6, ya, dd), fp(f, c + Math.cos(a1) * r0 - 0.6, ya, dd), fd(f, 0, 1, 0), cl);
            q4(K, P(a0, r0, 0), fp(f, c + Math.cos(a0) * r0 + 0.6, ya, 0), fp(f, c + Math.cos(a0) * r0 + 0.6, ya, dd), P(a0, r0, dd), fd(f, 1, 0, 0), cl);
            q4(K, P(a1, r0, 0), fp(f, c + Math.cos(a1) * r0 - 0.6, ya, 0), fp(f, c + Math.cos(a1) * r0 - 0.6, ya, dd), P(a1, r0, dd), fd(f, -1, 0, 0), cl); }
          q4(K, P(b0, r0, 0), P(b1, r0, 0), P(b1, r0, dd), P(b0, r0, dd), fd(f, -Math.cos(bm), -Math.sin(bm), 0), cl);
          continue;
        }
        q4(K, P(b0, r0, dd), P(b1, r0, dd), P(b1, ro, dd), P(b0, ro, dd), fd(f, 0, 0, 1), cl);
        q4(K, P(b0, ro, 0), P(b1, ro, 0), P(b1, ro, dd), P(b0, ro, dd), fd(f, Math.cos(bm), Math.sin(bm), 0), cl);
        q4(K, P(b0, r0, 0), P(b1, r0, 0), P(b1, r0, dd), P(b0, r0, dd), fd(f, -Math.cos(bm), -Math.sin(bm), 0), cl);
      }
      if (isKey) continue;
      for (const [a, sg] of [[a0, -1], [a1, 1]]) q4(K, P(a, r0, 0), P(a, ro, 0), P(a, ro, dd), P(a, r0, dd), fd(f, -Math.sin(a) * sg, Math.cos(a) * sg, 0), cl);
    }
  };
  // raised letters (not lit) in NEON3's strokes, on a face: u is the text's middle, y its foot
  const letters = (K, f, str, u, y, d, h, r, col, mat) => {
    const s = h / 6, wd = NEON3.width(str, h), R = fR(f), o = fp(f, u, y, d + r), cc = K.c(col);
    const P3 = (a, v) => [o[0] + R[0] * a, o[1] + v, o[2] + R[2] * a];
    for (let i = 0; i < str.length; i++) {
      const g = NEON3.G[str[i].toUpperCase()]; if (!g) continue;
      const ox = -wd / 2 + i * 5.6 * s;
      for (const line of g) for (let k = 0; k + 1 < line.length; k++) NEON3.tube(K, P3(ox + line[k][0] * s, line[k][1] * s), P3(ox + line[k + 1][0] * s, line[k + 1][1] * s), r, cc, mat === undefined ? PL : mat);
    }
    return wd;
  };
  // painted letters: flat strokes w wide lying on a face (a faded sign painted on the brick)
  const painted = (K, f, str, u, y, h, w, col, d) => {
    const s = h / 6, wd = NEON3.width(str, h), R = fR(f), N = fd(f, 0, 0, 1), o = fp(f, u, y, d || 0.12);
    const P3 = (a, v) => [o[0] + R[0] * a, o[1] + v, o[2] + R[2] * a];
    for (let i = 0; i < str.length; i++) {
      const g = NEON3.G[str[i].toUpperCase()]; if (!g) continue;
      const ox = -wd / 2 + i * 5.6 * s;
      for (const line of g) for (let k = 0; k + 1 < line.length; k++) {
        let ax = ox + line[k][0] * s, ay = line[k][1] * s, bx = ox + line[k + 1][0] * s, by = line[k + 1][1] * s;
        const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1, ex = dx / l * w / 2, ey = dy / l * w / 2, px = -dy / l * w / 2, py = dx / l * w / 2;
        ax -= ex; ay -= ey; bx += ex; by += ey;
        q4(K, P3(ax + px, ay + py), P3(ax - px, ay - py), P3(bx - px, by - py), P3(bx + px, by + py), N, col, PL);
      }
    }
  };
  // a round rosette on a face: a boss, eight petals and a ring
  const rosette = (K, f, u, y, d, r, col, col2) => {
    const N = fd(f, 0, 0, 1);
    lathe(K, fp(f, u, y, d), N, [[r, 0], [r, 0.25 * r], [0.8 * r, 0.4 * r], [0, 0.4 * r]], 12, col2 || col, 0);
    for (let k = 0; k < 8; k++) { const a = k / 8 * 2 * PI; ball(K, fp(f, u + Math.cos(a) * 0.55 * r, y + Math.sin(a) * 0.55 * r, d + 0.4 * r), 0.28 * r, 0.28 * r, 0.28 * r, col); }
    lathe(K, fp(f, u, y, d + 0.4 * r), N, [[0.3 * r, 0], [0.24 * r, 0.25 * r], [0, 0.32 * r]], 8, col2 || col, 0);
  };

  // ---- the front ----
  // a fluted terra cotta pilaster from u0 to u1: a base, a shaft with two flutes, a capital with a rosette
  const pilaster = (K, u0, u1) => {
    const f = FACE.front, w = u1 - u0, m = (u0 + u1) / 2;
    fbox(K, f, u0 - 0.5, u1 + 0.5, 0, 2.5, 0, 2.6, C.granite);
    fbox(K, f, u0 - 0.2, u1 + 0.2, 2.5, 9, 0, 2.2, C.tc);
    fbox(K, f, u0 - 0.3, u1 + 0.3, 9, 9.8, 0, 2.4, C.tcS);
    fbox(K, f, u0 + 0.3, u1 - 0.3, 9.8, 50.5, 0, 1.0, C.tcS);
    for (const [a, b] of [[0.04, 0.2], [0.44, 0.56], [0.8, 0.96]]) fbox(K, f, u0 + w * a, u0 + w * b, 9.8, 50.5, 0, 1.6, C.tc);
    fbox(K, f, u0 - 0.1, u1 + 0.1, 50.5, 51.5, 0, 2.0, C.tc);
    fbox(K, f, u0 + 0.2, u1 - 0.2, 51.5, 56, 0, 1.7, C.tcS);
    rosette(K, f, m, 53.8, 1.7, 1.7, C.tc, C.tcD);
    fbox(K, f, u0 - 0.6, u1 + 0.6, 56, 58.5, 0, 2.5, C.tc);
  };
  // a rusticated terra cotta pier: courses of blocks with sunk joints, wrapping round the corner if side
  const rustic = (K, u0, u1, y0, y1, side) => {
    const f = FACE.front;
    fbox(K, f, u0, u1, y0, y1, 0, 0.8, C.tcS);
    for (let y = y0, k = 0; y < y1 - 0.5; y += 4.5, k++) {
      const yt = Math.min(y1, y + 4.1);
      if (side) { const zr = ZF - 8 - (k % 2) * 2; box(K, side < 0 ? -XO - 1.4 : u0, y, ZI, side < 0 ? u1 : XO + 1.4, yt, ZF + 1.4, C.tc); box(K, side < 0 ? -XO - 1.4 : XO, y, zr, side < 0 ? -XO : XO + 1.4, yt, ZI, C.tc); }
      else fbox(K, f, u0 + 0.2, u1 - 0.2, y, yt, 0, 1.4, C.tc);
    }
  };
  // the glazing in a showroom arch: bronze frames, a mullion in the display glass, the transom bar and its small
  // panes, the spring bar, the fanlight's radiating muntins and ring, the hub
  const archGlaze = (K, h) => {
    const f = FACE.front, c = (h.u0 + h.u1) / 2, r = (h.u1 - h.u0) / 2, g = -(ZF - ZG), B = C.bronze, w = h.u1 - h.u0;
    pane(K, f, h, g, null, h.door ? TRB : undefined);
    const fb = (a, b, y0, y1, t, col) => fbox(K, f, a, b, y0, y1, g - t, g + t, col || B, PL);
    // the frame round the edge
    fb(h.u0, h.u0 + 0.9, h.y0, SPR, 0.7); fb(h.u1 - 0.9, h.u1, h.y0, SPR, 0.7);
    if (!h.door) { fb(h.u0, h.u1, SILL, SILL + 0.9, 0.7); fb(c - 0.6, c + 0.6, SILL, TRB, 0.55); }
    fb(h.u0, h.u1, TRB, TRT, 1.1, C.bronzeL); fb(h.u0, h.u1, TRB + 0.6, TRT - 0.6, 1.3);
    for (let k = 1; k < 5; k++) fb(h.u0 + w * k / 5 - 0.3, h.u0 + w * k / 5 + 0.3, TRT, SPR, 0.45);
    fb(h.u0, h.u1, SPR - 0.45, SPR + 0.45, 0.55);
    const P = (a, rr) => fp(f, c + Math.cos(a) * rr, SPR + Math.sin(a) * rr, g);
    for (let k = 1; k < 6; k++) { const a = PI * k / 6; bar(K, P(a, 3.4), P(a, r - 0.2), 0.32, B, PL); }
    for (let k = 0; k < 12; k++) { bar(K, P(PI * k / 12, 11.5), P(PI * (k + 1) / 12, 11.5), 0.3, B, PL); bar(K, P(PI * k / 12, r - 0.4), P(PI * (k + 1) / 12, r - 0.4), 0.45, B, PL); }
    // the hub: a half disc with a rosette
    const hub = []; for (let k = 0; k <= 8; k++) hub.push([c + Math.cos(PI * k / 8) * 3.4, SPR + Math.sin(PI * k / 8) * 3.4]);
    ext(K, null, hub, ZG - 0.6, ZG + 0.6, B, PL, [c, SPR + 1]);
    rosette(K, f, c, SPR + 1.4, g + 0.6, 1.4, C.bronzeL);
  };
  // the customer doors in the middle arch: a pair of glazed bronze doors with push bars and kick plates,
  // sidelights over low panels, a head bar; the transom and fanlight are archGlaze's
  const doors = K => {
    const f = FACE.front, h = HF[1], c = AC[1], g = -(ZF - ZG), B = C.bronze;
    const fb = (a, b, y0, y1, t, col, mat) => fbox(K, f, a, b, y0, y1, g - t, g + t, col || B, mat === undefined ? PL : mat);
    fb(h.u0, h.u1, DOORT, TRB, 0.9);
    for (const s of [-1, 1]) {
      // the sidelight: a panel under glass
      const a = s < 0 ? h.u0 + 0.9 : c + 10, b = s < 0 ? c - 10 : h.u1 - 0.9;
      fb(a, b, 0.6, SILL, 1.2, C.tc, 0); fb(a, b, SILL, SILL + 0.8, 0.8);
      fb(s < 0 ? b - 0.9 : a, s < 0 ? b : a + 0.9, 0.6, DOORT, 0.8);
      // the door leaf: stiles and rails round its glass, a brass push bar and kick plate
      const d0 = s < 0 ? c - 10 : c, d1 = s < 0 ? c : c + 10;
      fb(d0, d0 + 1.2, 0.6, DOORT, 0.6); fb(d1 - 1.2, d1, 0.6, DOORT, 0.6);
      fb(d0, d1, 0.6, 4.4, 0.6); fb(d0, d1, DOORT - 1.6, DOORT, 0.6); fb(d0 + 1.2, d1 - 1.2, 0.9, 3.8, 0.75, C.bronzeL);
      const ph = { u0: d0 + 1.2, u1: d1 - 1.2, y0: 4.4, y1: DOORT - 1.6 }; pane(K, f, ph, g);
      rod(K, fp(f, d0 + 2.4, 11.5, g + 1.6), fp(f, d1 - 2.4, 11.5, g + 1.6), 0.32, 6, C.bronzeL, PL);
      for (const u of [d0 + 2.4, d1 - 2.4]) bar(K, fp(f, u, 11.5, g + 0.6), fp(f, u, 11.5, g + 1.6), 0.18, C.bronzeL, PL);
      rod(K, fp(f, d0 + 2.4, 11.5, g - 1.6), fp(f, d1 - 2.4, 11.5, g - 1.6), 0.32, 6, C.bronzeL, PL);
    }
    fb(c - 0.25, c + 0.25, 0.6, DOORT, 0.7, C.iron);
    // the sidelights' glass and a marble threshold
    pane(K, f, { u0: h.u0 + 0.9, u1: c - 10.9, y0: SILL + 0.8, y1: DOORT }, g); pane(K, f, { u0: c + 10.9, u1: h.u1 - 0.9, y0: SILL + 0.8, y1: DOORT }, g);
    fbox(K, f, h.u0, h.u1, 0, 0.6, -3.5, 1.5, [214, 210, 200]);
  };
  // a group of steel windows upstairs: n sashes between mullions, each three lights over one (a meeting rail
  // across its middle), a terra cotta sill and a lintel with a keystone
  const upperWindow = (K, h) => {
    const f = FACE.front, g = -(ZF - ZG), S = C.steel, n = h.up, sw = n === 1 ? 10 : 8, mid = (UY0 + UY1) / 2 - 0.6;
    pane(K, f, h, g);
    const fb = (a, b, y0, y1, t, col) => fbox(K, f, a, b, y0, y1, g - t, g + t, col || S, PL);
    for (let i = 0; i < n; i++) {
      const a = h.u0 + i * (sw + 1.6), b = a + sw;
      if (i > 0) fb(a - 1.6, a, UY0, UY1, 0.9, C.tcS);
      fb(a, a + 0.6, UY0, UY1, 0.45); fb(b - 0.6, b, UY0, UY1, 0.45); fb(a, b, UY0, UY0 + 0.7, 0.45); fb(a, b, UY1 - 0.7, UY1, 0.45);
      fb(a, b, mid - 0.4, mid + 0.4, 0.6);
      for (let k = 1; k < 3; k++) fb(a + sw * k / 3 - 0.2, a + sw * k / 3 + 0.2, mid, UY1, 0.3);
      // (now and then a lower sash pushed up open, its frame showing over the upper one)
      if (rnd(a, 3) > 0.72) { const o = 2.5 + rnd(a, 4) * 2.5; fb(a + 0.3, b - 0.3, UY0 + o, UY0 + o + 0.7, 0.75); fb(a + 0.3, b - 0.3, mid + o - 0.3, mid + o + 0.5, 0.75); fb(a + 0.3, a + 0.9, UY0 + o, mid + o, 0.75); fb(b - 0.9, b - 0.3, UY0 + o, mid + o, 0.75); }
    }
    fbox(K, f, h.u0 - 1.6, h.u1 + 1.6, UY0 - 1.2, UY0, 0, 2.0, C.tc); fbox(K, f, h.u0 - 1.2, h.u1 + 1.2, UY0 - 1.8, UY0 - 1.2, 0, 1.2, C.tcS);
    fbox(K, f, h.u0 - 1.4, h.u1 + 1.4, UY1, UY1 + 1.5, 0, 1.0, C.tc);
    fbox(K, f, h.c - 1.4, h.c + 1.4, UY1 - 0.4, UY1 + 2.2, 0, 1.6, C.tcS);
  };
  // the cornice right across the front and round both corners: frieze, dentils, brackets, the corona and its
  // moulding
  const cornice = K => {
    const x0 = -XO - 2.5, x1 = XO + 2.5;
    box(K, -XO, 74.5, ZI, XO, 78, ZF + 0.9, C.tc);
    for (const s of [-1, 1]) { box(K, s * XO, 74.5, ZF - 6, s * (XO + 0.9), 78, ZF + 0.9, C.tc); box(K, s * XO, 79.2, ZF - 6, s * (XO + 2.3), 80.2, ZF + 2.3, C.tc); box(K, s * XO, 82, ZF - 7, s * (XO + 2.5), 83.6, ZF + 5.2, C.tc); box(K, s * XO, 83.6, ZF - 7, s * (XO + 2.2), 84.4, ZF + 4.6, C.tcS); }
    for (let x = x0 + 1.8; x < x1 - 2.4; x += 2.4) box(K, x, 78, ZF, x + 1.2, 79.2, ZF + 1.9, C.tcS);
    for (const s of [-1, 1]) for (let z = ZF - 5; z < ZF; z += 2.4) box(K, s * (XO + 0.9), 78, z, s * (XO + 1.9) , 79.2, z + 1.2, C.tcS);
    box(K, -XO, 79.2, ZI, XO, 80.2, ZF + 2.3, C.tc);
    const mod = [[0, 82], [4.6, 82], [4.6, 81.2], [3.4, 80.6], [2, 80.9], [0.8, 80.2], [0, 80.2]];
    for (let x = x0 + 3; x < x1 - 2; x += 6) extX(K, null, mod.map(([z, y]) => [ZF + z, y]), x, x + 1.6, C.tcS, 0);
    for (const s of [-1, 1]) for (let z = ZF - 4; z > ZF - 7; z -= 6) ext(K, fr(s * XO, 0, z, s > 0 ? 0 : PI), mod.map(([d, y]) => [d, y]), -0.8, 0.8, C.tcS, 0);
    box(K, -XO, 82, ZI, XO, 83.6, ZF + 5.2, C.tc);
    box(K, -XO, 83.6, ZI, XO, 84.4, ZF + 4.6, C.tcS);
  };
  // a heraldic shield: a cream cartouche (oval with scrolls), the shield on it in burgundy with a gold chevron
  const shield = (K, u, y, d, s) => {
    const T = fr(0, 0, ZF + d, 0), ov = [];
    for (let k = 0; k < 20; k++) { const a = k / 20 * 2 * PI; ov.push([u + Math.cos(a) * 8 * s, y + Math.sin(a) * 7.4 * s]); }
    ext(K, T, ov, 0, 0.7, C.tc, 0);
    const sh = [[-5.4, 5.4], [5.4, 5.4], [5.4, 0.6], [4.2, -2.8], [0, -6.2], [-4.2, -2.8], [-5.4, 0.6]].map(([a, b]) => [u + a * s, y + b * s]);
    ext(K, T, sh, 0.7, 1.5, C.burg, PL, [u, y]);
    ext(K, T, [[-4.6, -0.4], [0, 3.2], [4.6, -0.4], [4.6, -2.2], [0, 1.4], [-4.6, -2.2]].map(([a, b]) => [u + a * s, y + b * s]), 1.5, 1.9, C.gold, PL, [u, y + 0.6 * s]);
    for (const sd of [-1, 1]) for (const v of [-1, 1]) {
      // (a scroll: a band curling in on itself, from the cartouche's edge round to its eye)
      const cx = u + sd * 8.2 * s, cy = y + v * 3.6 * s, pts = [];
      for (let k = 0; k <= 14; k++) { const a = (v > 0 ? -PI / 2 : PI / 2) * sd + sd * k * 0.5 * (v > 0 ? 1 : -1), r = (2.2 - k * 0.12) * s; pts.push([cx + Math.cos(a) * r * sd, cy + Math.sin(a) * r, ZF + d + 0.5]); }
      pipe(K, pts, 0.42 * s, 6, C.tc, 0); ball(K, pts[pts.length - 1], 0.6 * s, 0.6 * s, 0.5 * s, C.tcS);
    }
    ball(K, [u, y + 7.8 * s, ZF + d + 0.6], 1.2 * s, 1.2 * s, 0.8 * s, C.tc);
  };
  // an urn on a pedestal (a finial), at x, y, z, s its size
  const urn = (K, x, y, z, s) => {
    box(K, x - 2.2 * s, y, z - 2.2 * s, x + 2.2 * s, y + 1.4 * s, z + 2.2 * s, C.tc);
    turn(K, x, y + 1.4 * s, z, [[1.5, 0], [1.5, 0.5], [0.9, 1.0], [0.8, 1.8], [1.9, 3.0], [2.4, 4.2], [2.2, 5.2], [1.4, 5.9], [1.7, 6.3], [1.7, 6.7], [0.7, 7.0], [0.5, 7.6], [0.9, 8.1], [0, 8.8]].map(([r, t]) => [r * s, t * s]), 12, C.tc, 0);
  };
  // a ball finial on a square pedestal
  const ballFinial = (K, x, y, z, s) => { box(K, x - 2 * s, y, z - 2 * s, x + 2 * s, y + 2.4 * s, z + 2 * s, C.tc); box(K, x - 2.4 * s, y + 2.4 * s, z - 2.4 * s, x + 2.4 * s, y + 3 * s, z + 2.4 * s, C.tcS); turn(K, x, y + 3 * s, z, [[1, 0], [0.7, 0.6], [1.6, 1.4], [2.1, 2.6], [1.6, 3.8], [0.8, 4.4], [0, 4.6]].map(([r, t]) => [r * s, t * s]), 12, C.tc, 0); };
  // a winged wheel (the motorist's emblem) on the front: a spoked wheel with a feathered wing either side
  const wingedWheel = (K, u, y, d) => {
    const o = [u, y, ZF + d], ax = [0, 0, 1];
    ring(K, o, ax, 3.6, 0.7, 16, C.tc, 0, 6);
    lathe(K, o, ax, [[1.2, 0], [1.2, 0.8], [0, 1.2]], 10, C.tcS, 0);
    for (let k = 0; k < 8; k++) { const a = k / 8 * 2 * PI; bar(K, [u + Math.cos(a) * 1.1, y + Math.sin(a) * 1.1, ZF + d + 0.4], [u + Math.cos(a) * 3.1, y + Math.sin(a) * 3.1, ZF + d + 0.4], 0.3, C.tcS, 0); }
    for (const s of [-1, 1]) for (let k = 0; k < 5; k++) {
      const yy = y + 2.4 - k * 1.25, l = 11 - k * 1.7, x0 = u + s * 4.2;
      ext(K, fr(0, 0, ZF + d, 0), [[x0, yy + 0.7], [x0 + s * l, yy + 0.25 + k * 0.15], [x0 + s * (l + 1.4), yy - 0.5], [x0, yy - 0.5]], 0, 0.6 + 0.08 * k, k % 2 ? C.tcS : C.tc, 0);
    }
  };

  // ---- lamps ----
  // an enamel shade (RLM): dark outside, white inside, a lit bulb; o its neck, ax the way it faces, s its size
  const shade = (K, o, ax, s, outC, glowC) => {
    lathe(K, o, ax, [[0, -0.7 * s], [0.5 * s, -0.7 * s], [0.5 * s, 0], [2.6 * s, 1.6 * s], [2.9 * s, 1.75 * s]], 12, outC || C.green, PL);
    lathe(K, o, ax, [[2.85 * s, 1.72 * s], [0.5 * s, 0.1 * s], [0, 0.1 * s]], 12, [236, 234, 226], PL);
    const A = nrm(ax); ball(K, [o[0] + A[0] * 0.9 * s, o[1] + A[1] * 0.9 * s, o[2] + A[2] * 0.9 * s], 0.75 * s, 0.75 * s, 0.75 * s, glowC || [255, 236, 190], 16);
  };
  // a gooseneck lamp: an arm from its foot along pts (a curve), the shade at its end facing down the curve
  const gooseneck = (K, pts, s) => {
    pipe(K, pts, 0.32 * (s || 1), 6, C.green, PL);
    const a = pts[pts.length - 2], b = pts[pts.length - 1]; shade(K, b, sub(b, a), s || 1);
  };
  // a bronze wall lantern on a bracket: glowing panes between corner posts, a little pyramid roof and a finial
  const lantern = (K, x, y, z, s) => {
    const B = C.bronze;
    box(K, x - 0.6 * s, y + 4 * s, ZF, x + 0.6 * s, y + 5 * s, z, B, PL);
    box(K, x - 1.4 * s, y - 0.6 * s, z - 1.4 * s, x + 1.4 * s, y, z + 1.4 * s, B, PL);
    box(K, x - 1.1 * s, y, z - 1.1 * s, x + 1.1 * s, y + 5.4 * s, z + 1.1 * s, [255, 226, 160], 16);
    for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) box(K, x + a * 1.25 * s - 0.25 * s, y, z + b * 1.25 * s - 0.25 * s, x + a * 1.25 * s + 0.25 * s, y + 5.4 * s, z + b * 1.25 * s + 0.25 * s, B, PL);
    box(K, x - 1.5 * s, y + 5.4 * s, z - 1.5 * s, x + 1.5 * s, y + 5.9 * s, z + 1.5 * s, B, PL);
    K.pyramid(K.rect(1.5 * s, 1.5 * s, x, z), y + 5.9 * s, 2 * s, B);
    ball(K, [x, y + 8.2 * s, z], 0.4 * s, 0.4 * s, 0.4 * s, B, PL);
    turn(K, x, y - 1.8 * s, z, [[0, 0], [0.5 * s, 0.6 * s], [0.4 * s, 1.2 * s]], 8, B, PL);
  };

  // ---- the forecourt's furniture ----
  const bollard = (K, x, z) => turn(K, x, 0, z, [[1.9, 0], [1.9, 0.6], [1.4, 1.2], [1.15, 1.6], [1.0, 6.6], [1.45, 7.0], [1.45, 7.6], [1.1, 7.9], [1.15, 8.6], [0.6, 9.3], [0, 9.5]], 10, [32, 42, 36], PL);
  const lampPost = (K, x, z) => {
    turn(K, x, 0, z, [[2.6, 0], [2.6, 1.2], [2.0, 1.8], [1.6, 3.2], [1.4, 3.6], [1.0, 4.4], [0.85, 26], [1.3, 26.4], [1.3, 27.4], [0.9, 27.8], [1.6, 28.6], [1.6, 29.0], [0.9, 29.2]], 12, [30, 40, 34], PL);
    turn(K, x, 29.2, z, [[0.9, 0], [2.3, 1.6], [2.6, 3.6], [2.2, 5.6], [1.2, 6.8], [0.5, 7.2]], 14, [255, 242, 214], 16);
    turn(K, x, 36.2, z, [[0, 0], [1.4, 0.2], [0.7, 0.8], [0.3, 1.4], [0, 2.0]], 10, [30, 40, 34], PL);
  };
  // a square terra cotta planter with a clipped boxwood ball
  const planter = (K, x, z) => {
    box(K, x - 3.6, 0, z - 3.6, x + 3.6, 1.2, z + 3.6, C.granite); box(K, x - 3.1, 1.2, z - 3.1, x + 3.1, 5.6, z + 3.1, C.tcS);
    box(K, x - 3.6, 5.6, z - 3.6, x + 3.6, 6.4, z + 3.6, C.tc); box(K, x - 2.9, 6.4, z - 2.9, x + 2.9, 6.6, z + 2.9, [70, 52, 40], PL);
    ball(K, [x, 10.4, z], 4.0, 3.8, 4.0, C.leaf, PL); ball(K, [x + 1.2, 11.6, z - 0.8], 2.6, 2.4, 2.6, [74, 124, 64], PL);
  };
  // a flagpole with its flag flying toward -x, rippling
  const flagpole = (K, x, z, c1, c2) => {
    turn(K, x, 0, z, [[1.6, 0], [1.6, 0.8], [0.9, 1.4], [0.7, 2], [0.45, 62], [0, 62]], 8, [214, 216, 218], PL);
    ball(K, [x, 63, z], 1.1, 1.1, 1.1, C.gold, PL);
    const n = 8, L = 15, H = 9, y0 = 61 - H;
    for (let k = 0; k < n; k++) {
      const xa = x - 0.6 - L * k / n, xb = x - 0.6 - L * (k + 1) / n, za = z + Math.sin(k * 0.9) * 0.9 * k / n, zb = z + Math.sin((k + 1) * 0.9) * 0.9 * (k + 1) / n;
      for (const [ya, yb, c] of [[y0, y0 + H * 0.3, c2], [y0 + H * 0.3, y0 + H * 0.7, c1], [y0 + H * 0.7, y0 + H, c2]]) {
        q4(K, [xa, ya, za], [xb, ya, zb], [xb, yb, zb], [xa, yb, za], [0, 0, 1], c, PL); q4(K, [xa, ya, za], [xb, ya, zb], [xb, yb, zb], [xa, yb, za], [0, 0, -1], c, PL);
      }
    }
  };

  // ---- the roadster: a restored 1920s two-seater, nose along T's +x, its wheels on T's ground ----
  // o: { body, fender, seat, bare (on the lift: no hood sides, no wheels, the engine showing) }
  const wireWheel = (K, T, x, y, z, side, ww) => {
    const c = at(T, x, y, z), ax = dr(T, 0, 0, side), P = (r, a, t) => { const ca = Math.cos(a), sa = Math.sin(a); return at(T, x + ca * r, y + sa * r, z + side * t); };
    lathe(K, c, ax, [[2.55, -0.85], [3.2, -0.95], [3.55, -0.65], [3.62, 0], [3.55, 0.65], [3.2, 0.95], [2.55, 0.85]], 16, C.black, PL);
    if (ww) lathe(K, c, ax, [[3.2, 0.97], [2.65, 0.9]], 16, C.white, PL);
    lathe(K, c, ax, [[2.55, 0.62], [2.3, 0.62], [2.3, -0.62], [2.55, -0.62]], 16, C.chrome, PL);
    lathe(K, c, ax, [[0.75, -0.5], [0.75, 0.55], [0.55, 1.15], [0, 1.35]], 10, C.chrome, PL);
    for (let k = 0; k < 16; k++) { const a = k / 16 * 2 * PI; bar(K, P(0.6, a, k % 2 ? 0.45 : -0.35), P(2.28, a + 0.18, k % 2 ? -0.3 : 0.3), 0.07, [190, 192, 194], PL); }
  };
  const roadster = (K, T, o) => {
    const body = o.body, fen = o.fender || C.black, ch = C.chrome, dk = [30, 30, 32], seat = o.seat || [120, 40, 32];
    const B = (x0, y0, z0, x1, y1, z1, c, m) => tbox(K, T, x0, y0, z0, x1, y1, z1, c, m === undefined ? PL : m);
    const A = (x, y, z) => at(T, x, y, z);
    // the frame's rails, the axles, the springs
    for (const s of [-1, 1]) B(-19, 4.2, s * 3.4 - 0.5, 19.2, 5.6, s * 3.4 + 0.5, dk);
    for (const x of [-13, 13]) { rod(K, A(x, 3.6, -7.2), A(x, 3.6, 7.2), 0.45, 6, dk, PL); B(x - 3.5, 4.0, -3.9, x + 3.5, 4.6, -2.9, dk); B(x - 3.5, 4.0, 2.9, x + 3.5, 4.6, 3.9, dk); }
    // the radiator: its chrome shell, the honeycomb core, the cap and a winged mascot
    B(14.6, 5.8, -3.7, 16.2, 16.2, 3.7, ch);
    B(16.2, 6.6, -3.0, 16.4, 15.4, 3.0, [42, 42, 44]);
    for (let k = 0; k < 6; k++) B(16.3, 7 + k * 1.4, -3.0, 16.45, 7.15 + k * 1.4, 3.0, [70, 70, 72]);
    { const top = []; for (let k = 0; k <= 8; k++) top.push([-3.7 + 7.4 * k / 8, 16.2 + 0.9 * Math.sin(PI * k / 8)]); extX(K, T, top, 14.6, 16.2, ch, PL); }
    lathe(K, A(15.4, 16.95, 0), [0, 1, 0], [[0.8, 0], [0.8, 0.6], [0.4, 0.9], [0.2, 1.4], [0, 1.7]], 8, ch, PL);
    for (const s of [-1, 1]) for (const u of [1, -1]) t3(K, A(15.6, 18.2, 0), A(14.2, 18.9, s * 1.6), A(15.0, 17.9, s * 0.4), dr(T, 0, u, u * s), ch, PL);
    // the hood (a long pentagon), its louvres and hinge, then the cowl
    if (!o.bare) {
      extX(K, T, [[-3.6, 6], [3.6, 6], [3.6, 14.4], [0, 15.6], [-3.6, 14.4]], 3.2, 14.6, body, PL);
      for (const s of [-1, 1]) for (let k = 0; k < 9; k++) B(6 + k * 0.85, 9.2, s * 3.62, 6.3 + k * 0.85, 13.2, s * 3.72, dk);
      rod(K, A(3.2, 15.62, 0), A(14.6, 15.62, 0), 0.18, 6, ch, PL);
    } else {
      // (the engine, out in the open: the block, its head and valve cover, the carburettor, the manifold, the
      // generator, hoses to the radiator)
      B(4.4, 6.0, -2.3, 13.0, 11.2, 2.3, [64, 80, 76]); B(4.6, 11.2, -2.0, 12.8, 12.6, 2.0, [56, 70, 66]); B(5.2, 12.6, -1.2, 12.2, 13.4, 1.2, [150, 40, 34]);
      B(6.6, 7.4, 2.3, 8.6, 9.8, 3.6, [86, 86, 84]); rod(K, A(4.8, 9.2, -2.6), A(12.4, 9.2, -2.6), 0.5, 8, [74, 60, 52], PL);
      rod(K, A(10, 8.4, 2.6), A(13.4, 8.4, 2.6), 1.0, 10, [40, 40, 42], PL); rod(K, A(12.8, 12.4, 0), A(14.6, 13.2, 0), 0.5, 6, dk, PL);
      for (let k = 0; k < 4; k++) bar(K, A(6 + k * 1.8, 12.6, 0.8), A(6 + k * 1.8, 14, 1.8), 0.1, [200, 60, 40], PL);
      B(1.6, 6, -4.4, 3.2, 14.4, 4.4, body);
    }
    extX(K, T, [[-4.4, 6], [4.4, 6], [4.4, 14.2], [3.2, 15.4], [0, 15.6], [-3.2, 15.4], [-4.4, 14.2]], 0, 3.2, body, PL);
    // the tub: its sides with a rolled top edge, the floor, the firewall and dash with its gauges
    for (const s of [-1, 1]) { B(-14, 6, s * 5.2, 0, 13.4, s * 5.7, body); rod(K, A(-14, 13.5, s * 5.45), A(0, 13.5, s * 5.45), 0.42, 6, body, PL); B(-8, 6.4, s * 5.7, -7.9, 12.8, s * 5.78, dk); }
    B(-14, 5.6, -5.2, 0, 6.2, 5.2, dk);
    B(-0.5, 12, -4.6, 0, 14.6, 4.6, C.walnut);
    for (const zz of [-2.6, 0, 2.6]) lathe(K, A(-0.55, 13.3, zz), dr(T, -1, 0, 0), [[0.75, 0], [0.75, 0.15], [0, 0.2]], 10, zz ? [230, 226, 210] : ch, PL);
    // the turtle back behind the seat and the rumble lid's lines
    ext(K, T, [[-14, 13.6], [-16, 14.0], [-18, 13.2], [-19.4, 11.2], [-19.8, 8.6], [-19.4, 6.4], [-18.6, 5.8], [-14, 5.8]], -5.7, 5.7, body, PL);
    B(-17.4, 13.0, -4.8, -15.2, 14.1, -4.6, dk); B(-17.4, 13.0, 4.6, -15.2, 14.1, 4.8, dk);
    // the seat (cushion and tufted back) and the steering wheel on its column
    B(-11, 8.2, -4.7, -4.4, 10.4, 4.7, seat); B(-12.8, 9.0, -4.8, -11, 15.2, 4.8, seat);
    for (const zz of [-2.4, 0, 2.4]) B(-11.05, 9.6, zz - 0.15, -10.9, 14.6, zz + 0.15, shadeRGB(seat, 0.7));
    const sw = A(-2.8, 14.8, -2.4), sa = dr(T, -0.55, 0.83, 0);
    ring(K, sw, sa, 2.0, 0.24, 16, dk, PL, 5);
    for (let k = 0; k < 3; k++) { const a = k / 3 * 2 * PI, v = nrm(cross(sa, [0, 1, 0])), w2 = cross(sa, v); bar(K, sw, [sw[0] + (v[0] * Math.cos(a) + w2[0] * Math.sin(a)) * 1.9, sw[1] + (v[1] * Math.cos(a) + w2[1] * Math.sin(a)) * 1.9, sw[2] + (v[2] * Math.cos(a) + w2[2] * Math.sin(a)) * 1.9], 0.12, dk, PL); }
    rod(K, sw, A(1.8, 8.4, -2.4), 0.25, 6, dk, PL);
    // the windscreen: chrome posts and frame round its glass
    for (const s of [-1, 1]) rod(K, A(-0.2, 14.2, s * 4.4), A(-0.2, 21.4, s * 4.4), 0.28, 6, ch, PL);
    rod(K, A(-0.2, 21.4, -4.4), A(-0.2, 21.4, 4.4), 0.24, 6, ch, PL); rod(K, A(-0.2, 14.7, -4.4), A(-0.2, 14.7, 4.4), 0.2, 6, ch, PL);
    q4(K, A(-0.2, 14.8, -4.25), A(-0.2, 14.8, 4.25), A(-0.2, 21.3, 4.25), A(-0.2, 21.3, -4.25), dr(T, 1, 0, 0), [176, 198, 204], 20);
    // the folded top and its irons, the tail lamp, the spare wheel on the back
    if (!o.bare) { rod(K, A(-12.4, 15.6, -5.0), A(-12.4, 15.6, 5.0), 1.1, 8, [186, 164, 124], PL, true); for (const s of [-1, 1]) bar(K, A(-12.4, 15.4, s * 5.2), A(-9, 13.6, s * 5.6), 0.15, ch, PL); }
    B(-20.2, 7.4, -5.0, -19.6, 8.8, -3.9, [190, 30, 30]);
    // the fenders (front and back, each side), the running boards with their rubber strips, the bumpers
    const fpts = [[18.0, 4.0]]; for (let a = 15; a <= 145; a += 13) fpts.push([13 + 5.1 * Math.cos(a * PI / 180), 3.6 + 5.1 * Math.sin(a * PI / 180)]); fpts.push([7.6, 5.9], [6.0, 5.7]);
    const rpts = [[-7.0, 5.6], [-8.0, 6.2]]; for (let a = 40; a <= 175; a += 13.5) rpts.push([-13 + 5.1 * Math.cos(a * PI / 180), 3.6 + 5.1 * Math.sin(a * PI / 180)]);
    for (const s of [-1, 1]) {
      ribbon(K, T, fpts, s < 0 ? -9.5 : 5.5, s < 0 ? -5.5 : 9.5, 0.35, fen, PL);
      ribbon(K, T, rpts, s < 0 ? -9.5 : 5.5, s < 0 ? -5.5 : 9.5, 0.35, fen, PL);
      B(-7.2, 5.0, s * 5.6, 6.2, 5.6, s * 9.4, fen);
      for (let k = 0; k < 3; k++) B(-6.4, 5.6, s * (6.3 + k * 1.0), 5.4, 5.75, s * (6.7 + k * 1.0), dk);
      B(-7.2, 5.0, s * 9.4, 6.2, 5.6, s * 9.55, ch);
    }
    for (const y of [5.4, 6.8]) rod(K, A(19.8, y, -8.6), A(19.8, y, 8.6), 0.42, 8, ch, PL, true);
    for (const s of [-1, 1]) { B(19.0, 5.0, s * 3.0, 19.8, 7.2, s * 3.9, ch); rod(K, A(-21.4, 5.6, s * 3.0), A(-21.4, 5.6, s * 8.4), 0.42, 8, ch, PL, true); B(-21.4, 5.2, s * 3.0, -19.2, 6.0, s * 3.8, ch); }
    // the headlamps on their bar, the cowl lamps
    rod(K, A(16.8, 10.0, -4.8), A(16.8, 10.0, 4.8), 0.3, 6, ch, PL);
    for (const s of [-1, 1]) {
      const c = A(17.0, 12.3, s * 4.8), ax = dr(T, 1, 0, 0);
      bar(K, A(16.8, 10.0, s * 4.8), A(16.8, 11.2, s * 4.8), 0.22, ch, PL);
      lathe(K, c, ax, [[0, -1.7], [1.0, -1.6], [1.6, -1.0], [1.85, 0], [1.85, 0.18]], 12, ch, PL);
      lathe(K, c, ax, [[1.7, 0.18], [0.9, 0.36], [0, 0.4]], 12, [255, 244, 214], 16);
      lathe(K, A(1.4, 15.4, s * 4.7), ax, [[0, -0.8], [0.6, -0.6], [0.7, 0], [0, 0.1]], 8, ch, PL);
    }
    // the wheels: wire wheels with whitewalls, or on the lift only the brake drums; the spare on the back
    if (!o.bare) for (const x of [-13, 13]) for (const s of [-1, 1]) wireWheel(K, T, x, 3.62, s * 7.4, s, true);
    else for (const x of [-13, 13]) for (const s of [-1, 1]) lathe(K, A(x, 3.62, s * 6.6), dr(T, 0, 0, s), [[0, -0.6], [2.2, -0.6], [2.2, 0.6], [1.2, 0.9], [0, 0.9]], 12, [60, 58, 56], PL);
    if (!o.bare) { const sp = fr(...at(T, -21.0, 0, 0), T.a + PI / 2); wireWheel(K, sp, 0, 9.0, 0, 1, true); }
  };

  // ---- the blade sign on the corner and the pylon by the road ----
  const bladeSign = K => {
    const x = -126, x0 = x - 1.4, x1 = x + 1.4, z0 = ZF + 6.4, z1 = ZF + 22.4, y0 = 29, y1 = 108, nc = C.neon, zc = (z0 + z1) / 2;
    box(K, x0, y0, z0, x1, y1, z1, C.board, PL);
    // its cream trim round both faces
    for (const xx of [x0 - 0.3, x1]) { box(K, xx, y0, z0, xx + 0.3, y0 + 1, z1, C.cream, PL); box(K, xx, y1 - 1, z0, xx + 0.3, y1, z1, C.cream, PL); box(K, xx, y0, z0, xx + 0.3, y1, z0 + 1, C.cream, PL); box(K, xx, y0, z1 - 1, xx + 0.3, y1, z1, C.cream, PL); }
    // the letters, stacked, on both faces, and a neon border
    const word = 'MOTORCARS';
    for (let i = 0; i < word.length; i++) { const y = y1 - 10.6 - i * 8.35; NEON3.text(K, word[i], { x: x0 - 0.9, y, z: zc, h: 6.6, face: 'left', col: nc }); NEON3.text(K, word[i], { x: x1 + 0.9, y, z: zc, h: 6.6, face: 'right', col: nc }); }
    for (const [xx, fc] of [[x0 - 0.7, 'left'], [x1 + 0.7, 'right']]) NEON3.frame(K, { x: xx, y: y0 + 2.2, z: zc, w: z1 - z0 - 4.4, h: y1 - y0 - 4.4, face: fc, col: nc, r: 0.4 });
    // bulbs round both faces
    for (const xx of [x0 - 0.35, x1 + 0.35]) {
      const sg = xx < x ? -1 : 1, bulb = (y, z) => q4(K, [xx, y - 0.35, z - 0.35], [xx, y - 0.35, z + 0.35], [xx, y + 0.35, z + 0.35], [xx, y + 0.35, z - 0.35], [sg, 0, 0], [255, 232, 170], 16);
      for (let y = y0 + 3.5; y < y1 - 2; y += 3.6) { bulb(y, z0 + 1.0); bulb(y, z1 - 1.0); }
    }
    // the crest: a fan of cream sheet metal with a neon arc, a gold ball; a pointed foot below
    const fan = [[z0, y1], [z1, y1]]; for (let k = 1; k < 12; k++) { const a = PI * k / 12; fan.push([zc + Math.cos(a) * 8, y1 + Math.sin(a) * 9]); }
    extX(K, null, [[z1, y1], ...fan.slice(2), [z0, y1]], x0 + 0.2, x1 - 0.2, C.cream, PL);
    for (let k = 0; k < 12; k++) { const a = PI * k / 12, b = PI * (k + 1) / 12; for (const xx of [x0 - 0.2, x1 + 0.2]) NEON3.tube(K, [xx, y1 + Math.sin(a) * 7.6, zc + Math.cos(a) * 6.8], [xx, y1 + Math.sin(b) * 7.6, zc + Math.cos(b) * 6.8], 0.35, nc); }
    for (let k = 1; k < 6; k++) { const a = PI * k / 6; for (const xx of [x0 - 0.2, x1 + 0.2]) NEON3.tube(K, [xx, y1 + Math.sin(a) * 2, zc + Math.cos(a) * 1.8], [xx, y1 + Math.sin(a) * 5.6, zc + Math.cos(a) * 5], 0.3, nc); }
    ball(K, [x, y1 + 10.4, zc], 1.4, 1.4, 1.4, C.gold, PL);
    lathe(K, [x, y0, zc], [0, -1, 0], [[2.2, 0], [0, 6]], 4, C.board, PL);
    // the brackets that hold it off the pier: arms with scrolls and diagonal braces
    for (const y of [34, 70, 102]) {
      box(K, x - 0.5, y, ZF + 1.4, x + 0.5, y + 1.0, z0 + 0.5, C.iron, PL);
      bar(K, [x, y - 5, ZF + 1.4], [x, y, z0], 0.3, C.iron, PL);
      ring(K, [x, y - 1.6, ZF + 2.6], [1, 0, 0], 1.0, 0.18, 10, C.iron, PL, 4);
    }
  };
  const pylon = K => {
    const px = -104, pz = 141, nc = C.neon, y0 = 50, y1 = 77, x0 = px - 28, x1 = px + 28, z0 = pz - 2, z1 = pz + 2;
    // two brick piers with terra cotta caps and rosettes, iron posts up into the sign
    for (const sx of [-14, 14]) {
      const x = px + sx;
      box(K, x - 4, 0, pz - 4, x + 4, 2, pz + 4, C.granite); box(K, x - 3.5, 2, pz - 3.5, x + 3.5, 22, pz + 3.5, C.brick);
      box(K, x - 4.2, 22, pz - 4.2, x + 4.2, 23.4, pz + 4.2, C.tc); box(K, x - 3.6, 23.4, pz - 3.6, x + 3.6, 24.2, pz + 3.6, C.tcS);
      for (const s of [-1, 1]) rosette(K, { k: 'z', p: pz + s * 3.5, s }, x, 16, 0, 1.6, C.tc);
      turn(K, x, 24.2, pz, [[1.8, 0], [1.8, 1], [1.2, 1.6], [1.1, 25.8], [1.6, 26.2], [1.6, 26.8]], 10, C.iron, PL);
    }
    // the sign: a dark enamel cabinet with cream trim, three lines of neon on both faces inside a neon border,
    // bulbs along its top and bottom, and an Art Deco crown with a neon sunburst
    box(K, x0, y0, z0, x1, y1, z1, C.board, PL);
    for (const zz of [z0 - 0.4, z1]) { box(K, x0, y0, zz, x1, y0 + 1, zz + 0.4, C.cream, PL); box(K, x0, y1 - 1, zz, x1, y1, zz + 0.4, C.cream, PL); box(K, x0, y0, zz, x0 + 1, y1, zz + 0.4, C.cream, PL); box(K, x1 - 1, y0, zz, x1, y1, zz + 0.4, C.cream, PL); }
    for (const [zz, fc] of [[z1 + 0.8, 'front'], [z0 - 0.8, 'back']]) {
      NEON3.text(K, 'MOTORCARS', { x: px, y: 58.6, z: zz, h: 6.4, face: fc, col: nc });
      NEON3.text(K, 'AUTOMOTIVE ROW', { x: px, y: 68.4, z: zz, h: 3.6, face: fc, col: nc });
      NEON3.text(K, 'SALES & SERVICE', { x: px, y: 53.2, z: zz, h: 2.8, face: fc, col: [255, 220, 236] });
      NEON3.tube(K, [x0 + 10, 66.3, zz], [x1 - 10, 66.3, zz], 0.3, nc);
      NEON3.frame(K, { x: px, y: y0 + 1.8, z: zz, w: x1 - x0 - 3.6, h: y1 - y0 - 3.6, face: fc, col: nc, r: 0.4 });
      const sg = fc === 'front' ? 1 : -1, zb = zz - sg * 0.35;
      for (let x = x0 + 2.4; x < x1 - 1.5; x += 3) for (const y of [y0 + 0.5, y1 - 0.5]) q4(K, [x - 0.35, y - 0.35, zb], [x + 0.35, y - 0.35, zb], [x + 0.35, y + 0.35, zb], [x - 0.35, y + 0.35, zb], [0, 0, sg], [255, 232, 170], 16);
    }
    box(K, px - 18, y1, z0 - 0.2, px + 18, y1 + 3, z1 + 0.2, C.board, PL); box(K, px - 18, y1 + 3, z0 - 0.4, px + 18, y1 + 3.6, z1 + 0.4, C.cream, PL);
    box(K, px - 10, y1 + 3.6, z0 - 0.2, px + 10, y1 + 6.4, z1 + 0.2, C.board, PL); box(K, px - 10, y1 + 6.4, z0 - 0.4, px + 10, y1 + 7, z1 + 0.4, C.cream, PL);
    for (let k = 0; k <= 8; k++) { const a = PI * k / 8; NEON3.tube(K, [px + Math.cos(a) * 2.2, y1 + 7.6 + Math.sin(a) * 2.2, pz], [px + Math.cos(a) * 9.5, y1 + 7.6 + Math.sin(a) * 9.5 * 0.8, pz], 0.38, nc); }
    ball(K, [px, y1 + 8.6, pz], 1.6, 1.6, 1.6, C.gold, PL);
  };

  // ---- the outside walls ----
  const sideWall = (K, s) => {
    const f = s > 0 ? FACE.right : FACE.left, holes = s > 0 ? HR : HL, x = s * XO, xi = s * XI;
    wallH(K, f, -ZF, ZF, 0, sideTop, holes, C.brick, 0, SIDE_BR);
    for (const h of holes) { reveal(K, f, h, XO - XI, C.brick, true); factory(K, f, h); fbox(K, f, h.u0 - 1.2, h.u1 + 1.2, h.y0 - 1.2, h.y0, 0, 1.4, C.tc); }
    // the parapet's inner face over the roof and its coping, step by step
    const fi = { k: 'x', p: xi, s: -s };
    wallH(K, fi, -ZI, ZI, z => yR(z) - 1, sideTop, null, C.brickD, 0, SIDE_BR);
    const st = [-ZF, ...SIDE_BR, ZF];
    for (let i = 0; i + 1 < st.length; i++) { const za = st[i], zb = st[i + 1], y = sideTop((za + zb) / 2); box(K, Math.min(x + s * 1.2, xi - s * 0.6), y, za - 0.6, Math.max(x + s * 1.2, xi - s * 0.6), y + 1.4, zb + 0.6, C.tc); }
    // (the wall's end faces where its top steps up or down)
    for (const zb of SIDE_BR) { const lo = Math.min(sideTop(zb - 0.5), sideTop(zb + 0.5)), hi = Math.max(sideTop(zb - 0.5), sideTop(zb + 0.5)); box(K, Math.min(x, xi), lo, zb - 0.3, Math.max(x, xi), hi, zb + 0.3, C.brick); }
    // brick pilasters down the side, a granite base course
    for (const z of s > 0 ? [56, 24, -8, -40, -66] : [-46]) fbox(K, f, z - 3, z + 3, 0, sideTop(z) - 0.2, 0, 1.4, C.brickD);
    fbox(K, f, -ZF, ZF - 8, 0, 2.5, 0, 0.8, C.granite);
    // a downspout and its leader head near the back corner
    const dz = -ZF + 4;
    box(K, x + s * 0.2, 78, dz - 1.6, x + s * 3.2, 82, dz + 1.6, [70, 76, 74], PL);
    rod(K, [x + s * 1.6, 0, dz], [x + s * 1.6, 78, dz], 0.75, 8, [70, 76, 74], PL);
    for (let y = 8; y < 78; y += 14) box(K, x, y, dz - 0.3, x + s * 1.6, y + 0.6, dz + 0.3, C.iron, PL);
  };
  // a steel factory window in a hole: a grid of small panes, a block of four of them in the middle swung open on
  // its pivots (its top in, its bottom out)
  const factory = (K, f, h) => {
    const g = -1.6, S = [60, 70, 66], nx = Math.max(2, Math.round((h.u1 - h.u0) / 4)), ny = Math.max(2, Math.round((h.y1 - h.y0) / 4.4));
    const du = (h.u1 - h.u0) / nx, dy = (h.y1 - h.y0) / ny, i0 = Math.floor(nx / 2) - 1, j0 = Math.max(0, Math.floor(ny / 2) - 1);
    const ou0 = h.u0 + i0 * du, ou1 = ou0 + 2 * du, oy0 = h.y0 + j0 * dy, oy1 = oy0 + 2 * dy, ym = (oy0 + oy1) / 2, t = 1.4;
    // (the glass round the open block, then the block itself, tipped)
    for (const q of [{ u0: h.u0, u1: ou0, y0: h.y0, y1: h.y1 }, { u0: ou1, u1: h.u1, y0: h.y0, y1: h.y1 }, { u0: ou0, u1: ou1, y0: h.y0, y1: oy0 }, { u0: ou0, u1: ou1, y0: oy1, y1: h.y1 }]) if (q.u1 - q.u0 > 0.1 && q.y1 - q.y0 > 0.1) pane(K, f, q, g);
    const P = (u, y) => fp(f, u, y, g + (ym - y) / (oy1 - oy0) * 2 * t);
    q4(K, P(ou0, oy0), P(ou1, oy0), P(ou1, oy1), P(ou0, oy1), fd(f, 0, 0, 1), C.glass, 20);
    for (const [a, b, c, d] of [[[ou0, oy0], [ou1, oy0], [ou1, oy1], [ou0, oy1]]]) { bar(K, P(...a), P(...b), 0.22, S, PL); bar(K, P(...b), P(...c), 0.22, S, PL); bar(K, P(...c), P(...d), 0.22, S, PL); bar(K, P(...d), P(...a), 0.22, S, PL); }
    bar(K, P((ou0 + ou1) / 2, oy0), P((ou0 + ou1) / 2, oy1), 0.15, S, PL); bar(K, P(ou0, ym), P(ou1, ym), 0.15, S, PL);
    const fb = (a, b, y0, y1, tt) => fbox(K, f, a, b, y0, y1, g - tt, g + tt, S, PL);
    for (let i = 0; i <= nx; i++) { const u = h.u0 + du * i; if (i > i0 && i < i0 + 2) { fb(u - 0.18, u + 0.18, h.y0, oy0, 0.3); fb(u - 0.18, u + 0.18, oy1, h.y1, 0.3); } else fb(u - (i % nx ? 0.18 : 0.5), u + (i % nx ? 0.18 : 0.5), h.y0, h.y1, 0.3); }
    for (let j = 0; j <= ny; j++) { const y = h.y0 + dy * j; if (j > j0 && j < j0 + 2) { fb(h.u0, ou0, y - 0.18, y + 0.18, 0.3); fb(ou1, h.u1, y - 0.18, y + 0.18, 0.3); } else fb(h.u0, h.u1, y - (j % ny ? 0.18 : 0.5), y + (j % ny ? 0.18 : 0.5), 0.3); }
  };
  const backWall = K => {
    const f = FACE.back;
    wallH(K, f, -XO, XO, 0, 74.5, HB, C.brick);
    box(K, -XO, 74.5, -ZF, XO, 82, -ZI, C.brick);
    box(K, -XO - 0.6, 82, -ZF - 0.6, XO + 0.6, 83.4, -ZI + 0.6, C.tc);
    fbox(K, f, -XO, XO, 0, 2.5, 0, 0.8, C.granite);
    for (const h of HB) {
      reveal(K, f, h, ZF - ZI, C.brick, !h.bdoor);
      if (h.fac) { factory(K, f, h); fbox(K, f, h.u0 - 1.2, h.u1 + 1.2, h.y0 - 1.2, h.y0, 0, 1.4, C.tc); fbox(K, f, h.u0 - 0.6, h.u1 + 0.6, h.y1, h.y1 + 2, 0, 0.8, C.brickD); }
    }
    // the back door: a steel door with a small window, a hood over it, a caged lamp, the meters and a conduit
    const d = HB[4];
    fbox(K, f, d.u0, d.u1, d.y0, d.y1, -2.4, -1.6, [46, 74, 60], PL);
    pane(K, f, { u0: d.u0 + 3, u1: d.u1 - 3, y0: 14, y1: 20 }, -1.5);
    fbox(K, f, d.u0 + 1, d.u0 + 2.2, 10.5, 11.5, -1.6, -0.9, C.chrome, PL);
    fbox(K, f, d.u0 - 2, d.u1 + 2, 24, 25, 0, 4, [60, 66, 64], PL);
    for (const u of [d.u0 - 1.5, d.u1 + 1.5]) bar(K, fp(f, u, 25, 3.8), fp(f, u, 28.6, 0), 0.2, [60, 66, 64], PL);
    lathe(K, fp(f, (d.u0 + d.u1) / 2, 27.6, 0.4), [0, -1, 0], [[0, -0.6], [1.2, -0.6], [1.2, 0], [1.0, 1.6], [0, 1.8]], 8, [255, 236, 190], 16);
    fbox(K, f, 40, 46, 8, 16, 0, 2.2, [150, 152, 150], PL); fbox(K, f, 48, 52, 9, 14, 0, 1.6, [126, 128, 126], PL);
    rod(K, fp(f, 43, 16, 1), fp(f, 43, 70, 1), 0.35, 6, [120, 122, 120], PL);
    // downspouts and leader heads at the back's two inner corners
    for (const u of [-90, 64]) { fbox(K, f, u - 1.8, u + 1.8, 78, 82, 0.2, 3.2, [70, 76, 74], PL); rod(K, fp(f, u, 0, 1.6), fp(f, u, 78, 1.6), 0.75, 8, [70, 76, 74], PL); }
  };
  // the curved roof between the parapets, with its skylights (glazed ridges on curbs), turbine vents, a chimney
  const roof = K => {
    const N = 24;
    for (let i = 0; i < N; i++) {
      const za = -ZI + 2 * ZI * i / N, zb = -ZI + 2 * ZI * (i + 1) / N, inSky = Math.max(Math.abs(za), Math.abs(zb)) <= SKZ + 1e-6;
      const xs = inSky ? [-XI, ...SKY.flat(), XI] : [-XI, XI];
      for (let k = 0; k + 1 < xs.length; k += 2) q4(K, [xs[k], yR(za), za], [xs[k + 1], yR(za), za], [xs[k + 1], yR(zb), zb], [xs[k], yR(zb), zb], [0, 1, 0], i % 2 ? C.roof : C.roofL, 0);
    }
    for (const [x0, x1] of SKY) {
      // the curb, then the glass sloping up to a ridge along it, steel glazing bars
      const yA = yR(SKZ) + 3, yr = yR(0) + 8, xm = (x0 + x1) / 2;
      for (const z of [-SKZ, SKZ]) { const s = Math.sign(z); q4(K, [x0, yR(z) - 0.5, z], [x1, yR(z) - 0.5, z], [x1, yA, z], [x0, yA, z], [0, 0, s], C.tcS, 0); }
      for (const x of [x0, x1]) { const s = x === x0 ? -1 : 1; for (let k = 0; k < 4; k++) { const za = -SKZ + 2 * SKZ * k / 4, zb = -SKZ + 2 * SKZ * (k + 1) / 4; q4(K, [x, yR(za) - 0.5, za], [x, yR(zb) - 0.5, zb], [x, yA, zb], [x, yA, za], [s, 0, 0], C.tcS, 0); } }
      box(K, x0 - 0.6, yA, -SKZ - 0.6, x1 + 0.6, yA + 0.8, SKZ + 0.6, C.steel, PL);
      for (const s of [-1, 1]) q4(K, [x0, yA + 0.8, s * SKZ], [x1, yA + 0.8, s * SKZ], [x1, yr, 0], [x0, yr, 0], [0, 1, s * 0.5], C.glass, 20);
      for (const x of [x0, x1]) t3(K, [x, yA + 0.8, -SKZ], [x, yA + 0.8, SKZ], [x, yr, 0], [x === x0 ? -1 : 1, 0, 0], C.glass, 20);
      rod(K, [x0 - 0.4, yr + 0.2, 0], [x1 + 0.4, yr + 0.2, 0], 0.45, 6, C.steel, PL);
      for (let x = x0; x <= x1 + 1e-6; x += (x1 - x0) / 6) for (const s of [-1, 1]) bar(K, [x, yA + 0.9, s * SKZ], [x, yr, 0], 0.22, C.steel, PL);
    }
    // turbine ventilators over the garage: a round neck and a vaned head
    for (const [x, z] of [[46, -44], [90, -44], [70, 40]]) {
      const y = yR(z);
      turn(K, x, y - 0.5, z, [[2.6, 0], [2.6, 1], [1.6, 1.6], [1.6, 5]], 12, [150, 154, 152], PL);
      turn(K, x, y + 5, z, [[0, 0], [2.4, 0.2], [3.0, 1.6], [3.1, 3], [2.6, 4.4], [1.4, 5.2], [0, 5.5]], 16, [180, 184, 182], PL);
      for (let k = 0; k < 16; k++) { const a = k / 16 * 2 * PI; bar(K, [x + Math.cos(a) * 2.6, y + 5.3, z + Math.sin(a) * 2.6], [x + Math.cos(a + 0.5) * 3.05, y + 8.4, z + Math.sin(a + 0.5) * 3.05], 0.16, [120, 124, 122], PL); }
    }
    // the boiler chimney, near the back corner of the showroom, with a terra cotta cap
    box(K, -122, yR(-62) - 2, -66, -112, 104, -58, C.brick); box(K, -123, 104, -67, -111, 105.5, -57, C.tc);
    box(K, -121, 105.5, -65, -113, 106.5, -59, C.tcS); rod(K, [-117, 106.5, -62], [-117, 110, -62], 1.4, 10, [60, 60, 60], PL);
    // a roof hatch
    box(K, 100, yR(-60) - 0.5, -66, 112, yR(-60) + 3, -56, [110, 110, 104], PL);
    // two rooftop air handlers on curbs, their fan grilles, a duct between them and down through the roof
    for (const [x, z] of [[60, -58], [-60, -60]]) {
      const y = yR(z);
      box(K, x - 9, y - 0.5, z - 6, x + 9, y + 1.5, z + 6, [120, 120, 114], PL); box(K, x - 8, y + 1.5, z - 5, x + 8, y + 9, z + 5, [176, 178, 172], PL);
      for (let k = 0; k < 2; k++) { turn(K, x - 4 + k * 8, y + 9, z, [[3.2, 0], [3.2, 0.5], [0, 0.5]], 16, [80, 84, 84], PL); for (let j = 0; j < 4; j++) { const a = j / 4 * PI; bar(K, [x - 4 + k * 8 + Math.cos(a) * 3, y + 9.6, z + Math.sin(a) * 3], [x - 4 + k * 8 - Math.cos(a) * 3, y + 9.6, z - Math.sin(a) * 3], 0.12, [60, 62, 62], PL); } }
      for (let k = 0; k < 8; k++) box(K, x + 8, y + 2.5 + k * 0.8, z - 4.4, x + 8.15, y + 2.9 + k * 0.8, z + 4.4, [130, 132, 128], PL);
      box(K, x - 3, y + 1.5, z + 5, x + 3, y + 5, z + 12, [190, 192, 188], PL);
    }
  };

  // ---- the shell: the whole outside ----
  const shell = K => {
    const f = FACE.front, nc = C.neon;
    // the front wall's face, band by band: terra cotta under the showroom windows, brick by the staff door, the
    // brick of both floors round their openings, a cream frieze zone behind the cornice; the parapet above
    wallH(K, f, -XO, BAY0, 0, SILL, HF, C.tc);
    wallH(K, f, BAY1, XO, 0, SILL, HF, C.brick);
    wallH(K, f, -XO, XO, SILL, 58.5, HF, C.brick);
    wallH(K, f, -XO, XO, 58.5, 74.5, HF, C.brick);
    box(K, -XO, 74.5, ZI, XO, 95, ZF, C.brick);
    for (const h of HF) reveal(K, f, h, ZF - ZI, h.open || h.up ? C.brick : C.tcS, !h.open && !h.door && !h.sdoor);
    // the granite base course and the bulkheads' sunk panels under the display windows
    for (const [a, b] of [[-XO - 1.4, ARCH[1][0]], [ARCH[1][1], BAY0], [BAY1, 110], [124, XO + 1.4]]) box(K, a, 0, ZF - 0.2, b, 2.5, ZF + 1.2, C.granite);
    for (const i of [0, 2]) { const [a, b] = ARCH[i]; fbox(K, f, a + 2, b - 2, 2.9, 6.1, 0, 0.5, C.tcS); fbox(K, f, a + 2.8, b - 2.8, 3.5, 5.5, 0, 0.7, C.tc); }
    // the piers and pilasters
    rustic(K, -XO, -120, 2.5, 52, -1);
    fbox(K, f, -XO - 1.6, -119.4, 52, 58.5, 0, 2.4, C.tc); box(K, -XO - 1.6, 52, ZF - 9, -XO, 58.5, ZF, C.tc);
    pilaster(K, ARCH[0][1], ARCH[1][0]); pilaster(K, ARCH[1][1], ARCH[2][0]);
    rustic(K, 14, BAY0, 2.5, 52, 0);
    fbox(K, f, 13.4, BAY0 + 0.6, 52, 58.5, 0, 2.4, C.tc);
    shield(K, 24, 44.5, 1.4, 0.7);
    // quoins up the right corner, wrapping round it; a cornerstone with the date by the left corner
    for (let y = 2.5, k = 0; y < 57; y += 4.6, k++) { const wf = k % 2 ? 5 : 8.5, ws = k % 2 ? 8.5 : 5, yt = Math.min(58.5, y + 4.2); box(K, XO - wf, y, ZI, XO + 1.2, yt, ZF + 1.2, C.tc); box(K, XO, y, ZF - ws, XO + 1.2, yt, ZI, C.tc); }
    fbox(K, f, -XO + 0.8, -121, 8, 14.5, 1.4, 1.7, C.granite); letters(K, f, '1924', -126.4, 9.6, 1.7, 3.2, 0.22, C.granD, 0);
    // the arches: voussoirs and keystones round the showroom's three, a smaller ring round the staff window;
    // rosettes in the spandrels
    for (let i = 0; i < 3; i++) { archRing(K, f, HF[i], 2.4, 0.9, C.tc, C.tcS, 2.2); for (const s of [-1, 1]) rosette(K, f, AC[i] + s * 16.4, 53.2, 0, 2.1, C.tc, C.tcD); }
    archRing(K, f, HF[5], 1.6, 0.7, C.tc, C.tcS, 1.2);
    for (const i of [0, 2]) archGlaze(K, HF[i]);
    archGlaze(K, HF[1]); doors(K);
    // the small arched window over the staff door: a steel sash in two lights
    { const h = HF[5], g = -(ZF - ZG); pane(K, f, h, g); fbox(K, f, h.u0, h.u1, h.y0, h.y0 + 0.6, g - 0.4, g + 0.4, C.steel, PL); fbox(K, f, 116.7, 117.3, h.y0, 49.5, g - 0.3, g + 0.3, C.steel, PL); fbox(K, f, h.u0, h.u1, 43.7, 44.3, g - 0.3, g + 0.3, C.steel, PL); fbox(K, f, h.u0 - 1, h.u1 + 1, h.y0 - 1.2, h.y0, 0, 1.6, C.tc); }
    // the staff door: a green steel door with a little window and a push plate, a transom, a terra cotta
    // surround and hood, a lantern beside it
    { const h = HF[4], g = -(ZF - ZG);
      fbox(K, f, h.u0 + 0.2, h.u1 - 0.2, 0.6, 25, g - 0.7, g + 0.3, [46, 74, 60], PL);
      for (let k = 0; k < 2; k++) fbox(K, f, h.u0 + 1.5, h.u1 - 1.5, 3 + k * 6.5, 8 + k * 6.5, g + 0.3, g + 0.6, [52, 82, 66], PL);
      pane(K, f, { u0: h.u0 + 3, u1: h.u1 - 3, y0: 16.5, y1: 23 }, g + 0.35);
      fbox(K, f, h.u1 - 3.2, h.u1 - 2.2, 11, 13, g + 0.3, g + 1.3, C.bronzeL, PL);
      fbox(K, f, h.u0, h.u1, 25, 26, g - 0.5, g + 0.5, C.steel, PL); pane(K, f, { u0: h.u0, u1: h.u1, y0: 26, y1: 30 }, g);
      for (const u of [113.5, 117, 120.5]) fbox(K, f, u - 0.2, u + 0.2, 26, 30, g - 0.3, g + 0.3, C.steel, PL);
      fbox(K, f, h.u0 - 1.8, h.u0, 0.6, 30, 0, 0.9, C.tc); fbox(K, f, h.u1, h.u1 + 1.8, 0.6, 30, 0, 0.9, C.tc);
      fbox(K, f, h.u0 - 2.6, h.u1 + 2.6, 30, 31.4, 0, 1.6, C.tc); fbox(K, f, h.u0 - 3.2, h.u1 + 3.2, 31.4, 32.6, 0, 2.6, C.tcS);
      lantern(K, 106.6, 20, ZF + 3.2, 0.9); }
    // the service bay: a riveted steel lintel over it, cast iron wheel guards at its jambs, the roll-up door
    // rolled up on its drum inside the opening (its bottom rail just showing), its guide rails, a concrete sill
    box(K, BAY0 - 2.5, BAYH, ZF - 0.8, BAY1 + 2.5, BAYH + 4.4, ZF + 1.0, [44, 52, 48], PL);
    box(K, BAY0 - 2.5, BAYH - 0.3, ZF - 0.8, BAY1 + 2.5, BAYH + 0.3, ZF + 1.6, [40, 48, 44], PL); box(K, BAY0 - 2.5, BAYH + 4.1, ZF - 0.8, BAY1 + 2.5, BAYH + 4.7, ZF + 1.6, [40, 48, 44], PL);
    for (let x = BAY0; x <= BAY1 + 0.1; x += 3.5) for (const y of [BAYH + 1.0, BAYH + 3.4]) ball(K, [x, y, ZF + 1.05], 0.3, 0.3, 0.2, [36, 42, 40], PL);
    for (const [x0, x1] of [[BAY0 - 0.2, BAY0 + 1.6], [BAY1 - 1.6, BAY1 + 0.2]]) { box(K, x0, 0, ZF - 1.4, x1, 12, ZF + 1.4, [222, 180, 40], PL); for (const y of [3, 7.5]) box(K, x0 - 0.05, y, ZF - 1.45, x1 + 0.05, y + 1.6, ZF + 1.45, C.black, PL); }
    box(K, BAY0, 0, ZI, BAY1, 0.18, ZF + 0.6, C.conc);
    rod(K, [BAY0 - 1, BAYH + 4.2, ZI - 3.6], [BAY1 + 1, BAYH + 4.2, ZI - 3.6], 3.6, 16, [120, 126, 124], PL);
    for (const x of [BAY0 - 1.4, BAY1 + 1.4]) { box(K, x - 0.6, BAYH - 1, ZI - 8.6, x + 0.6, BAYH + 9.4, ZI - 0.2, [70, 78, 76], PL); lathe(K, [x, BAYH + 4.2, ZI - 3.6], [x < BAYX ? -1 : 1, 0, 0], [[0, 0], [2.4, 0], [2.4, 0.6], [0, 0.6]], 10, [70, 78, 76], PL); }
    for (let k = 0; k < 3; k++) box(K, BAY0 + 0.6, BAYH - 1.4 - k * 1.2, ZI - 1.6, BAY1 - 0.6, BAYH - 0.3 - k * 1.2, ZI - 0.6, k ? [150, 156, 154] : [70, 76, 74], PL);
    for (const x of [BAY0 + 0.4, BAY1 - 0.4]) box(K, x - 0.6, 0, ZI - 1.4, x + 0.6, BAYH, ZI - 0.2, [70, 78, 76], PL);
    // SERVICE in neon over the bay, on a dark board with a neon border, two gooseneck lamps over it
    box(K, BAYX - 21, 45, ZF, BAYX + 21, 55, ZF + 1.2, C.board, PL);
    NEON3.text(K, 'SERVICE', { x: BAYX, y: 47.4, z: ZF + 2.0, h: 5.2, col: nc });
    NEON3.frame(K, { x: BAYX, y: 45.9, z: ZF + 1.8, w: 40.2, h: 8.2, col: nc, r: 0.32 });
    for (const x of [BAYX - 15, BAYX + 15]) gooseneck(K, [[x, 57.6, ZF], [x, 58.4, ZF + 2.2], [x, 58.2, ZF + 4.6], [x, 57.2, ZF + 6.2]], 0.8);
    // the upper floor: windows, pilaster strips between them, rosettes on the frieze over the strips
    for (const h of HF) if (h.up) upperWindow(K, h);
    for (const u of [-125.5, -76.833, -29.167, 24, 69, 108, 128]) { fbox(K, f, u - 2.6, u + 2.6, 61, 74.5, 0, 1.0, C.tcS); fbox(K, f, u - 3, u + 3, 72.8, 74.5, 0, 1.4, C.tc); rosette(K, f, u, 76.3, 0.9, 1.3, C.tc, C.tcD); }
    // the string course between the floors, then the cornice
    box(K, -XO - 1.4, 58.5, ZI, XO + 1.4, 59.2, ZF + 1.8, C.tcS); box(K, -XO - 1.0, 59.2, ZI, XO + 1.0, 61, ZF + 1.4, C.tc);
    for (const s of [-1, 1]) { box(K, s * XO, 58.5, ZF - 8, s * (XO + 1.4), 59.2, ZI, C.tcS); box(K, s * XO, 59.2, ZF - 8, s * (XO + 1.0), 61, ZI, C.tc); }
    cornice(K);
    // the parapet: its coping, the name panel with raised bronze letters, panels over the piers and the bays,
    // the stepped centre with the cartouche and an urn, finials, the winged wheel over the service bay
    box(K, -XO - 1, 95, ZI - 1, XO + 1, 96.5, ZF + 1, C.tc);
    fbox(K, f, -118, 12, 85.4, 94, 0, 0.6, C.tc); for (const [a, b, y0, y1] of [[-118, 12, 85.4, 86.2], [-118, 12, 93.2, 94], [-118, -117.2, 85.4, 94], [11.2, 12, 85.4, 94]]) fbox(K, f, a, b, y0, y1, 0, 1.2, C.tcS);
    letters(K, f, 'AUTOMOTIVE ROW MOTORCARS', -53, 87.3, 0.6, 5, 0.42, [54, 66, 58]);
    for (const [u0, u1] of [[-XO + 1, -121], [15, 33], [106, 130]]) { fbox(K, f, u0, u1, 86, 93.4, 0, 0.6, C.tc); fbox(K, f, u0 + 0.8, u1 - 0.8, 86.8, 92.6, 0, 0.9, C.tcS); rosette(K, f, (u0 + u1) / 2, 89.7, 0.9, 2.0, C.tc, C.tcD); }
    fbox(K, f, 40, 98, 85.6, 94, 0, 0.5, C.tcS);
    for (let k = 0; k < 6; k++) { const u = 43 + k * 10.4; if (Math.abs(u - BAYX) < 14) continue; const y = 89.8; q4(K, fp(f, u, y - 3, 0.9), fp(f, u + 3, y, 0.9), fp(f, u, y + 3, 0.9), fp(f, u - 3, y, 0.9), fd(f, 0, 0, 1), C.tc, 0); }
    box(K, -82, 95, ZI, -24, 101, ZF + 0.6, C.brick); box(K, -83, 101, ZI - 0.8, -23, 102.5, ZF + 1.4, C.tc);
    box(K, -71, 102.5, ZI, -35, 108, ZF + 0.6, C.brick); box(K, -72, 108, ZI - 0.8, -34, 109.5, ZF + 1.4, C.tc);
    for (const u of [-80, -26]) { fbox(K, f, u - 1.4, u + 1.4, 95, 101, 0.6, 1.4, C.tc); }
    shield(K, -53, 100.8, 1.6, 1.0);
    urn(K, -53, 109.5, ZF - 2, 1.15);
    for (const [x0, x1] of [[-XO, -120], [14, BAY0], [124, XO]]) { box(K, x0 - 0.4, 95, ZI, x1 + 0.4, 100, ZF + 0.6, C.brick); box(K, x0 - 1, 100, ZI - 0.8, x1 + 1, 101.4, ZF + 1.4, C.tc); ballFinial(K, (x0 + x1) / 2, 101.4, ZF - 1.4, 1.1); }
    box(K, 50, 95, ZI, 88, 99.5, ZF + 0.6, C.brick); box(K, 49, 99.5, ZI - 0.8, 89, 101, ZF + 1.4, C.tc);
    wingedWheel(K, BAYX, 91.5, 0.9);
    // gooseneck lamps over the name panel, from the coping
    for (const x of [-106, -92, -14, 0]) gooseneck(K, [[x, 96.5, ZF - 0.6], [x, 99.4, ZF - 0.2], [x, 100.6, ZF + 2.4], [x, 99.8, ZF + 5.0], [x, 98.6, ZF + 6.2]], 0.85);
    // bronze lanterns either side of the doors
    for (const u of [ARCH[0][1] + 4.5, ARCH[1][1] + 4.5]) lantern(K, u, 19, ZF + 4.2, 1.0);
    // striped awnings at the transom bar of each showroom arch, on iron arms, their scalloped valances lettered
    ARCH.forEach(([u0, u1], i) => awning(K, u0 - 0.6, u1 + 0.6, ['SALES', 'MOTORCARS', 'SERVICE'][i]));
    // the "OPEN" neon in the right-hand showroom window
    NEON3.text(K, 'OPEN', { x: AC[2], y: 15.5, z: ZI - 0.6, h: 3.4, col: nc, board: [24, 20, 26] });
    bladeSign(K);
    clearance(K);
    // a porcelain enamel sign on an iron bracket by the staff door, lettered on both faces
    { const x = 107, z0 = ZF + 4, z1 = ZF + 15.6, y0 = 31.6, y1 = 38.4;
      bar(K, [x, 39.6, ZF], [x, 39.6, z1 + 0.6], 0.32, C.iron, PL); bar(K, [x, 35, ZF], [x, 39.4, ZF + 6], 0.22, C.iron, PL); ring(K, [x, 37.6, ZF + 2.2], [1, 0, 0], 1.0, 0.16, 10, C.iron, PL, 4);
      for (const z of [z0 + 0.6, z1 - 0.6]) bar(K, [x, 39.4, z], [x, y1, z], 0.1, C.iron, PL);
      box(K, x - 0.5, y0, z0, x + 0.5, y1, z1, [24, 70, 52], PL); box(K, x - 0.56, y0 + 0.6, z0 + 0.6, x + 0.56, y1 - 0.6, z1 - 0.6, [240, 234, 214], PL);
      for (const sd of [-1, 1]) { letters(K, { k: 'x', p: x + sd * 0.56, s: sd }, 'TIRES', (z0 + z1) / 2, y0 + 2.6, 0, 2.6, 0.13, [24, 70, 52]); box(K, x + sd * 0.56 - 0.03, y0 + 1.3, z0 + 1.6, x + sd * 0.56 + 0.03, y0 + 1.8, z1 - 1.6, [190, 30, 30], PL); } }
    // gold leaf on the glass: the store's name in the left window, its date in the right one, the street number
    // in the door's transom; a bronze plaque by the doors
    { const g = -(ZF - ZG) + 0.6;
      letters(K, f, 'MOTORCARS', AC[0], 22.4, g, 2.6, 0.13, C.gold);
      letters(K, f, 'AUTOMOTIVE ROW', AC[0], 19.4, g, 1.5, 0.09, C.gold);
      letters(K, f, 'SINCE 1924', AC[2], 22.4, g, 2.0, 0.11, C.gold);
      letters(K, f, '3221', AC[1], 30.4, g, 2.4, 0.12, C.gold);
      fbox(K, f, -79.6, -74, 11, 16.6, 1.6, 1.9, C.bronze, PL); fbox(K, f, -79.2, -74.4, 11.4, 16.2, 1.9, 2.0, C.bronzeL, PL);
      for (let k = 0; k < 4; k++) fbox(K, f, -78.6, -75 - (k % 2) * 1.2, 12.2 + k * 1.0, 12.6 + k * 1.0, 2.0, 2.1, C.bronze, PL); }
    sideWall(K, 1); sideWall(K, -1); backWall(K); roof(K);
    // a painted sign, faded, on the left side wall's brick
    { const fl = FACE.left;
      fbox(K, fl, -38, 62, 22, 66, 0, 0.06, [128, 66, 50], 0);
      painted(K, fl, 'MOTORCARS', 12, 42, 13, 1.7, [222, 206, 172], 0.2);
      painted(K, fl, 'SALES AND SERVICE', 12, 30, 5.6, 0.9, [222, 206, 172], 0.2);
      for (const [a, b, y0, y1] of [[-36, 60, 24, 24.8], [-36, 60, 63.2, 64], [-36, -35.2, 24, 64], [59.2, 60, 24, 64]]) fbox(K, fl, a, b, y0, y1, 0.06, 0.22, [214, 196, 160], PL); }
    forecourt(K);
  };
  // an awning from u0 to u1: canvas stripes sloping out from the wall, a scalloped valance, side cheeks, and
  // the iron arms under it
  const awning = (K, u0, u1, word) => {
    const yT = SPR - 0.6, yF = TRB + 0.2, zT = ZF + 0.7, zF = ZF + 13, yV = yF - 2.6, n = Math.round((u1 - u0) / 2.4);
    for (let k = 0; k < n; k++) {
      const a = u0 + (u1 - u0) * k / n, b = u0 + (u1 - u0) * (k + 1) / n, c = k % 2 ? C.awnB : C.awnA, cu = shadeRGB(c, 0.7);
      q4(K, [a, yT, zT], [b, yT, zT], [b, yF, zF], [a, yF, zF], [0, 1, 0.5], c, PL); q4(K, [a, yT, zT], [b, yT, zT], [b, yF, zF], [a, yF, zF], [0, -1, -0.5], cu, PL);
      q4(K, [a, yV, zF], [b, yV, zF], [b, yF, zF], [a, yF, zF], [0, 0, 1], C.awnA, PL); q4(K, [a, yV, zF], [b, yV, zF], [b, yF, zF], [a, yF, zF], [0, 0, -1], shadeRGB(C.awnA, 0.7), PL);
      t3(K, [a, yV, zF], [b, yV, zF], [(a + b) / 2, yV - 1.2, zF], [0, 0, 1], C.awnA, PL); t3(K, [a, yV, zF], [b, yV, zF], [(a + b) / 2, yV - 1.2, zF], [0, 0, -1], shadeRGB(C.awnA, 0.7), PL);
    }
    for (const u of [u0, u1]) for (const s of [-1, 1]) t3(K, [u, yT, zT], [u, yF, zF], [u, yF, zT], [s, 0, 0], C.awnA, PL);
    rod(K, [u0, yF, zF - 0.3], [u1, yF, zF - 0.3], 0.3, 6, C.iron, PL);
    q4(K, [u0, yF - 0.5, zF + 0.04], [u1, yF - 0.5, zF + 0.04], [u1, yF - 0.25, zF + 0.04], [u0, yF - 0.25, zF + 0.04], [0, 0, 1], C.awnB, PL);
    if (word) letters(K, { k: 'z', p: zF, s: 1 }, word, (u0 + u1) / 2, yV + 0.35, 0.02, 1.5, 0.11, C.awnB);
    for (const u of [u0 + 0.8, u1 - 0.8]) bar(K, [u, yF - 3.4, ZF], [u, yF - 0.2, zF - 0.5], 0.22, C.iron, PL);
  };
  // the forecourt: the paved walk along the front with its kerb, bollards and planters, granite bands, the
  // podium with the roadster, lamp posts, flags and the pylon
  const forecourt = K => {
    const zW = ZF + 10, zE = ZF + 70;
    for (const [x0, x1] of [[-XO, BAY0 - 2], [BAY1 + 2, XO]]) {
      // the walk: brick pavers in courses, a granite kerb
      box(K, x0, 0, ZF, x1, 0.45, zW, C.pave, PL);
      for (let z = ZF + 2; z < zW - 0.5; z += 2) box(K, x0, 0.45, z, x1, 0.5, z + 0.12, [124, 76, 62], PL);
      box(K, x0, 0, zW, x1, 0.7, zW + 1.4, C.granite, PL);
    }
    for (const x of [BAY0 - 2, BAY1 + 2]) box(K, x - 1.4 * (x < BAYX ? 0 : 1), 0, ZF, x + 1.4 * (x < BAYX ? 1 : 0), 0.7, zW + 1.4, C.granite, PL);
    // granite setts edging the drive into the bay, and a band along the front of the lot
    for (const x of [BAY0 - 2, BAY1 + 2]) box(K, x - 0.6, 0, zW + 1.4, x + 0.6, 0.14, zE, C.granite, PL);
    box(K, -XO, 0, zE - 1.2, BAY0 - 2.6, 0.14, zE, C.granite, PL); box(K, BAY1 + 2.6, 0, zE - 1.2, XO, 0.14, zE, C.granite, PL);
    for (const x of [-84, -36]) box(K, x - 0.6, 0, zW + 1.4, x + 0.6, 0.12, zE - 1.2, C.granite, PL);
    for (let x = -124; x < 28; x += 19) if (Math.abs(x - AC[1]) > 8) bollard(K, x, zW + 2.6);
    for (const u of [-76.833, -29.167]) planter(K, u, ZF + 5);
    planter(K, 116, ZF + 5); planter(K, BAY0 - 7, ZF + 5);
    // the podium: a granite drum with a bronze band, its plaque stand, and the roadster on it
    turn(K, -106, 0, 110, [[20.4, 0], [20.4, 0.6], [19.8, 0.9], [19.8, 1.9], [20.2, 2.1], [0, 2.1]], 32, C.granite, 0);
    turn(K, -106, 1.3, 110, [[20.0, 0], [20.0, 0.4]], 32, C.bronzeL, PL);
    { const T = fr(-90, 0, 127, -0.5); tbox(K, T, -0.6, 0, -0.6, 0.6, 7, 0.6, C.bronze, PL); tbox(K, T, -3, 7, -0.8, 3, 9.4, 0.8, C.bronzeL, PL); }
    roadster(K, fr(-106, 2.1, 110, 0.55), { body: [120, 24, 36], fender: C.black, seat: [150, 120, 84] });
    lampPost(K, -40, 146); lampPost(K, 26, 146);
    flagpole(K, 130, 98, [240, 70, 150], C.cream); flagpole(K, 130, 118, C.cream, [30, 86, 66]); flagpole(K, 130, 138, [30, 86, 66], C.cream);
    pylon(K);
    postClock(K, 6, 146);
    // a cast iron fire hydrant at the corner of the lot
    turn(K, -127, 0, 147, [[2.4, 0], [2.4, 0.8], [1.6, 1.2], [1.5, 7.4], [1.9, 7.8], [1.9, 8.4], [1.2, 9], [0.7, 10.6], [0, 11]], 12, [176, 30, 30], PL);
    for (const s2 of [-1, 1]) rod(K, [-127 + s2 * 1.4, 5.4, 147], [-127 + s2 * 2.6, 5.4, 147], 0.7, 8, [176, 30, 30], PL, true);
    rod(K, [-127, 5.4, 148.4], [-127, 5.4, 149.6], 0.9, 8, [176, 30, 30], PL, true);
    aFrame(K, -38, 85.4);
  };

  // ======== the inside ========
  // a pendant lamp hung from the deck: a cord, a ceiling rose, the shade and its bulb
  const pendant = (K, x, z, y, s, col) => { rod(K, [x, yD(z) - 0.1, z], [x, y + 0.6 * s, z], 0.12, 4, C.black, 0); turn(K, x, yD(z) - 0.8, z, [[0, 0], [1.0, 0], [1.0, 0.8]], 8, C.black, 0); shade(K, [x, y, z], [0, -1, 0], s, col || C.green); };
  // a framed poster on a face: a dark frame, a mat and a picture made of shapes (style 0 to 4)
  const poster = (K, f, u, y, w, h, style) => {
    // (each layer of the picture stands a little further off the wall than the one under it)
    const N = fd(f, 0, 0, 1), R = fR(f), P = (a, b, d) => { const o = fp(f, u, y, 0.6 + (d - 0.6) * 2.5); return [o[0] + R[0] * a, o[1] + b, o[2] + R[2] * a]; };
    const rect = (a0, b0, a1, b1, d, col, mat) => q4(K, P(a0, b0, d), P(a1, b0, d), P(a1, b1, d), P(a0, b1, d), N, col, mat || 0);
    fbox(K, f, u - w / 2 - 0.8, u + w / 2 + 0.8, y - 0.8, y + h + 0.8, 0, 0.6, [30, 24, 20]);
    rect(-w / 2, 0, w / 2, h, 0.62, [236, 230, 214]);
    const W = w - 1.6, H = h - 1.6, x0 = -W / 2, y0 = 0.8, bg = [[214, 96, 40], [30, 52, 96], [196, 36, 46], [236, 214, 150], [24, 70, 72]][style % 5];
    rect(x0, y0, x0 + W, y0 + H, 0.64, bg);
    if (style % 5 === 0) {
      // a sunburst behind a roadster, a title band
      for (let k = 0; k < 9; k++) { const a = PI * (k + 0.5) / 9, b = PI * (k + 1) / 9; q4(K, P(0, y0 + H * 0.45, 0.66), P(Math.cos(a - 0.08) * W * 0.6, y0 + H * 0.45 + Math.sin(a - 0.08) * H * 0.5, 0.66), P(Math.cos(b - 0.1) * W * 0.6, y0 + H * 0.45 + Math.sin(b - 0.1) * H * 0.5, 0.66), P(0, y0 + H * 0.45, 0.66), N, [240, 176, 70], 0); }
      rect(x0, y0, x0 + W, y0 + H * 0.2, 0.68, [40, 30, 26]); rect(x0 + W * 0.15, y0 + H * 0.06, x0 + W * 0.85, y0 + H * 0.13, 0.7, [240, 228, 200]);
      carShape(K, P, W * 0.75, y0 + H * 0.3, 0.7, [120, 24, 36]);
    } else if (style % 5 === 1) {
      // speed lines and a winged wheel
      for (let k = 0; k < 6; k++) rect(x0, y0 + H * (0.3 + k * 0.08), x0 + W * (0.4 + k * 0.1), y0 + H * (0.33 + k * 0.08), 0.66, [200, 214, 230]);
      for (let k = 0; k < 12; k++) { const a = k / 12 * 2 * PI, b = (k + 1) / 12 * 2 * PI, cx = W * 0.15, cy = y0 + H * 0.62, r = W * 0.22; q4(K, P(cx + Math.cos(a) * r * 0.75, cy + Math.sin(a) * r * 0.75, 0.68), P(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 0.68), P(cx + Math.cos(b) * r, cy + Math.sin(b) * r, 0.68), P(cx + Math.cos(b) * r * 0.75, cy + Math.sin(b) * r * 0.75, 0.68), N, [240, 200, 90], 0); }
      rect(x0 + W * 0.1, y0 + H * 0.08, x0 + W * 0.9, y0 + H * 0.16, 0.68, [255, 63, 164]);
    } else if (style % 5 === 2) {
      // an oil can and a big disc
      const cx = 0, cy = y0 + H * 0.58; for (let k = 0; k < 16; k++) { const a = k / 16 * 2 * PI, b = (k + 1) / 16 * 2 * PI; t3(K, P(cx, cy, 0.66), P(cx + Math.cos(a) * W * 0.4, cy + Math.sin(a) * W * 0.4, 0.66), P(cx + Math.cos(b) * W * 0.4, cy + Math.sin(b) * W * 0.4, 0.66), N, [246, 226, 120], 0); }
      rect(-W * 0.16, cy - H * 0.16, W * 0.16, cy + H * 0.12, 0.68, [40, 110, 60]); rect(-W * 0.05, cy + H * 0.12, W * 0.05, cy + H * 0.2, 0.68, [40, 110, 60]);
      rect(x0 + W * 0.1, y0 + H * 0.07, x0 + W * 0.9, y0 + H * 0.18, 0.68, [250, 240, 220]);
    } else if (style % 5 === 3) {
      // a motor show bill: a pink disc and a car, lines of type
      const cx = 0, cy = y0 + H * 0.62; for (let k = 0; k < 16; k++) { const a = k / 16 * 2 * PI, b = (k + 1) / 16 * 2 * PI; t3(K, P(cx, cy, 0.66), P(cx + Math.cos(a) * W * 0.36, cy + Math.sin(a) * W * 0.36, 0.66), P(cx + Math.cos(b) * W * 0.36, cy + Math.sin(b) * W * 0.36, 0.66), N, [232, 90, 150], 0); }
      carShape(K, P, W * 0.7, cy - H * 0.14, 0.7, [30, 44, 70]);
      for (let k = 0; k < 3; k++) rect(x0 + W * 0.12, y0 + H * (0.06 + k * 0.07), x0 + W * (0.88 - k * 0.15), y0 + H * (0.1 + k * 0.07), 0.68, [60, 40, 40]);
    } else {
      // a road through hills under a sun
      t3(K, P(x0, y0 + H * 0.3, 0.66), P(x0 + W, y0 + H * 0.3, 0.66), P(x0 + W * 0.3, y0 + H * 0.62, 0.66), N, [40, 110, 90], 0);
      t3(K, P(x0 + W * 0.3, y0 + H * 0.3, 0.67), P(x0 + W, y0 + H * 0.3, 0.67), P(x0 + W * 0.75, y0 + H * 0.55, 0.67), N, [60, 140, 100], 0);
      t3(K, P(-W * 0.05, y0 + H * 0.3, 0.69), P(W * 0.05, y0 + H * 0.3, 0.69), P(0, y0 + H * 0.5, 0.69), N, [210, 200, 180], 0);
      for (let k = 0; k < 12; k++) { const a = k / 12 * 2 * PI, b = (k + 1) / 12 * 2 * PI, cx = W * 0.22, cy = y0 + H * 0.78; t3(K, P(cx, cy, 0.66), P(cx + Math.cos(a) * W * 0.12, cy + Math.sin(a) * W * 0.12, 0.66), P(cx + Math.cos(b) * W * 0.12, cy + Math.sin(b) * W * 0.12, 0.66), N, [246, 200, 90], 0); }
      rect(x0, y0, x0 + W, y0 + H * 0.3, 0.665, [36, 54, 60]); rect(x0 + W * 0.12, y0 + H * 0.08, x0 + W * 0.88, y0 + H * 0.16, 0.68, [240, 220, 180]);
    }
  };
  // a car's side view in flat shapes (for the posters): body, cabin, two wheels
  const carShape = (K, P, w, y, d, col) => {
    const a = (u, v) => P(u * w / 2, y + v * w / 2, d);
    const n = sub(P(0, 0, d + 1), P(0, 0, d));
    q4(K, a(-1, 0.12), a(1, 0.12), a(0.96, 0.3), a(-0.9, 0.3), n, col, 0);
    q4(K, a(-0.55, 0.3), a(0.3, 0.3), a(0.15, 0.52), a(-0.42, 0.52), n, col, 0);
    for (const u of [-0.6, 0.6]) for (let k = 0; k < 10; k++) { const p = k / 10 * 2 * PI, q = (k + 1) / 10 * 2 * PI; t3(K, a(u, 0.12), a(u + Math.cos(p) * 0.17, 0.12 + Math.sin(p) * 0.17), a(u + Math.cos(q) * 0.17, 0.12 + Math.sin(q) * 0.17), n, [20, 20, 22], 0); }
  };
  // a wall clock: a black rim, a cream face, hour marks and hands
  const clock = (K, f, u, y, r) => {
    const N = fd(f, 0, 0, 1), o = fp(f, u, y, 0);
    lathe(K, o, N, [[r, 0], [r, 0.9], [r * 0.9, 1.15], [r * 0.84, 1.0]], 20, [30, 30, 32], 0);
    lathe(K, fp(f, u, y, 0.95), N, [[r * 0.86, 0], [0, 0.05]], 20, [242, 236, 220], 0);
    const R = fR(f), P = (a, rr, d) => { const c = fp(f, u, y, d); return [c[0] + R[0] * Math.cos(a) * rr, c[1] + Math.sin(a) * rr, c[2] + R[2] * Math.cos(a) * rr]; };
    for (let k = 0; k < 12; k++) { const a = k / 12 * 2 * PI; bar(K, P(a, r * 0.66, 1.1), P(a, r * 0.8, 1.1), k % 3 ? 0.1 * r / 3 : 0.18 * r / 3, [30, 30, 32], 0); }
    bar(K, P(1.2, 0, 1.2), P(1.2, r * 0.45, 1.2), 0.16 * r / 3, [20, 20, 22], 0); bar(K, P(2.9, 0, 1.25), P(2.9, r * 0.7, 1.25), 0.1 * r / 3, [20, 20, 22], 0);
  };
  // a fire extinguisher on its wall bracket under a red sign, on a face at u
  const extinguisher = (K, f, u) => {
    const o = fp(f, u, 6, 2.2);
    turn(K, o[0], 6, o[2], [[0, 0], [1.6, 0.1], [1.7, 0.6], [1.7, 9], [1.4, 10], [0.6, 10.6], [0.6, 11.4], [0, 11.6]], 12, C.red, 0);
    box(K, o[0] - 0.3, 17.2, o[2] - 0.3, o[0] + 0.3, 18.2, o[2] + 0.3, C.black, 0);
    pipe(K, [[o[0], 17.4, o[2]], lerp3(o, fp(f, u + 1.8, 16, 2.4), 1), fp(f, u + 2.0, 9, 2.6)], 0.25, 4, C.black, 0);
    fbox(K, f, u - 2.2, u + 2.2, 11, 13, 0, 0.6, [60, 62, 64]);
    fbox(K, f, u - 2.6, u + 2.6, 21, 25.4, 0, 0.3, C.red); letters(K, f, 'FIRE', u, 22.2, 0.3, 2.2, 0.15, [250, 246, 236], 0);
  };
  // a hose reel on a face at u, y: a drum with its coils, a bracket, the hose hanging to its coupler
  const hoseReel = (K, f, u, y, col) => {
    const ax = fd(f, 0, 0, 1);
    fbox(K, f, u - 3, u + 3, y - 3.6, y + 3.6, 0, 0.6, [60, 64, 66]);
    rod(K, fp(f, u, y, 0.6), fp(f, u, y, 6.6), 0.6, 8, [60, 64, 66], 0);
    for (const d of [1.2, 6.2]) lathe(K, fp(f, u, y, d), ax, [[4.2, 0], [4.2, 0.35], [0, 0.35]], 18, col || C.red, 0);
    for (let k = 0; k < 4; k++) ring(K, fp(f, u, y, 1.9 + k * 1.15), ax, 3.1, 0.55, 16, [30, 30, 32], 0, 5);
    pipe(K, [fp(f, u, y - 3.4, 4.4), fp(f, u + 0.8, y - 9, 5), fp(f, u + 0.6, y - 16, 4.6), fp(f, u - 0.6, y - 19, 4.2)], 0.5, 6, [30, 30, 32], 0);
    rod(K, fp(f, u - 0.6, y - 19, 4.2), fp(f, u - 0.8, y - 22, 4.2), 0.6, 6, C.chrome, 0);
  };
  // a tyre standing on its tread, its axis along ax
  const tyre = (K, o, ax, r) => { lathe(K, o, ax, [[r * 0.62, -0.95], [r * 0.86, -1.05], [r, -0.75], [r * 1.0, 0.75], [r * 0.86, 1.05], [r * 0.62, 0.95], [r * 0.62, -0.95]], 12, [30, 30, 32], 0); };
  // an oil drum: a blue, red or green barrel with rolling hoops and two bungs
  const drum = (K, x, z, col) => { turn(K, x, 0, z, [[0, 0], [2.9, 0], [2.9, 9.6], [2.5, 9.7], [0, 9.7]], 14, col, 0); for (const y of [3.0, 6.6]) ring(K, [x, y, z], [0, 1, 0], 2.95, 0.22, 14, shadeRGB(col, 0.8), 0, 4); for (const [a, b] of [[1.4, 0.6], [-1.2, -1.0]]) turn(K, x + a, 9.7, z + b, [[0.5, 0], [0.5, 0.3], [0, 0.3]], 6, [180, 180, 176], 0); };

  // the floors: the showroom's black and cream checkerboard in a burgundy border; the garage's concrete with
  // painted lines, the trench drain, round drains and old oil stains
  const floors = K => {
    box(K, -XI, -0.5, -ZI, XP0, 0.3, ZI, C.tileW);
    const tx0 = -122, tz0 = -69, S = 6;
    for (let i = 0; i < 22; i++) for (let j = 0; j < 23; j++) if ((i + j) % 2) q4(K, [tx0 + i * S, 0.38, tz0 + j * S], [tx0 + (i + 1) * S, 0.38, tz0 + j * S], [tx0 + (i + 1) * S, 0.38, tz0 + (j + 1) * S], [tx0 + i * S, 0.38, tz0 + (j + 1) * S], [0, 1, 0], C.tileB, 0);
    const bx0 = tx0 - 2.6, bx1 = tx0 + 22 * S + 2.6, bz0 = tz0 - 2.6, bz1 = tz0 + 23 * S + 2.6;
    for (const [a, b, c, d] of [[bx0, bz0, bx1, bz0 + 1.6], [bx0, bz1 - 1.6, bx1, bz1], [bx0, bz0, bx0 + 1.6, bz1], [bx1 - 1.6, bz0, bx1, bz1]]) q4(K, [a, 0.4, b], [c, 0.4, b], [c, 0.4, d], [a, 0.4, d], [0, 1, 0], C.burg, 0);
    box(K, XP1, -0.5, -ZI, XI, 0.3, ZI, C.floor);
    const flat = (a, b, c, d, y, col) => q4(K, [a, y, b], [c, y, b], [c, y, d], [a, y, d], [0, 1, 0], col, 0);
    for (const x of [BAY0, BAY1 - 1]) flat(x, -32, x + 1, ZI, 0.37, C.lineY);
    flat(BAY0, -33, BAY1, -32, 0.37, C.lineY);
    for (const [x0, x1] of [[26, 74], [76, 124]]) { flat(x0, -75, x1, -74, 0.37, C.lineY); flat(x0, -36, x1, -35, 0.37, C.lineY); flat(x0, -75, x0 + 1, -35, 0.37, C.lineY); flat(x1 - 1, -75, x1, -35, 0.37, C.lineY); for (let k = 0; k < 6; k++) { const z = -73 + k * 7; q4(K, [x0 + 1, 0.38, z], [x0 + 3, 0.38, z], [x0 + 3, 0.38, z + 2.6], [x0 + 1, 0.38, z + 2.6], [0, 1, 0], C.lineY, 0); q4(K, [x1 - 3, 0.38, z], [x1 - 1, 0.38, z], [x1 - 1, 0.38, z + 2.6], [x1 - 3, 0.38, z + 2.6], [0, 1, 0], C.lineY, 0); } }
    flat(BAYX - 2, -26, BAYX + 2, 62, 0.34, [44, 46, 48]);
    for (let z = -25; z < 62; z += 1.6) flat(BAYX - 2, z, BAYX + 2, z + 0.5, 0.38, [90, 92, 94]);
    for (const [x, z] of [[50, -54], [100, -54], [BAYX, 70]]) { turn(K, x, 0.3, z, [[1.8, 0], [1.8, 0.08], [0, 0.08]], 12, [56, 58, 60], 0); for (let k = -1; k <= 1; k++) flat(x - 1.4, z + k * 0.6 - 0.15, x + 1.4, z + k * 0.6 + 0.15, 0.42, [30, 30, 32]); }
    for (const [x, z, r] of [[66, 30, 3.4], [74, 6, 2.2], [52, -46, 4.2], [96, -60, 3.0], [62, 52, 2.6]]) { const pts = []; for (let k = 0; k < 10; k++) { const a = k / 10 * 2 * PI, rr = r * (0.7 + 0.5 * rnd(x + k, z)); pts.push([x + Math.cos(a) * rr, 0.33, z + Math.sin(a) * rr * 0.8]); } for (let k = 0; k < 10; k++) t3(K, [x, 0.33, z], pts[k], pts[(k + 1) % 10], [0, 1, 0], [118, 116, 110], 0); }
  };
  // the inside faces of the outside walls (exposed brick over a painted dado, with a wooden rail between), the
  // partition, inner piers under the trusses, chair rails
  const walls = K => {
    const fi = FACE.frontIn, bi = FACE.backIn;
    for (const [f, holes] of [[fi, HF], [bi, HB]]) {
      wallH(K, f, -XI, XP0, 0, 12, holes, C.dado); wallH(K, f, -XI, XP0, 12, yD(ZI), holes, C.brickIn);
      wallH(K, f, XP1, XI, 0, 14, holes, C.paint); wallH(K, f, XP1, XI, 14, yD(ZI), holes, C.brickIn);
    }
    wallH(K, FACE.leftIn, -ZI, ZI, 0, 12, HL, C.dado); wallH(K, FACE.leftIn, -ZI, ZI, 12, yD, HL, C.brickIn);
    wallH(K, FACE.rightIn, -ZI, ZI, 0, 14, HR, C.paint); wallH(K, FACE.rightIn, -ZI, ZI, 14, yD, HR, C.brickIn);
    // the chair rail round the showroom
    for (const [a, b] of [[-XI, ARCH[0][0]], [ARCH[0][1], ARCH[1][0]], [ARCH[1][1], ARCH[2][0]]]) box(K, a, 11.6, ZI - 0.8, b, 12.6, ZI, C.rail);
    box(K, -XI, 11.6, -ZI, XP0, 12.6, -ZI + 0.8, C.rail);
    for (const [a, b] of [[-ZI, HL[0].u0], [HL[0].u1, ZI]]) box(K, -XI, 11.6, a, -XI + 0.8, 12.6, b, C.rail);
    // the partition: brick on a dado in the showroom, painted in the garage; the door, parts window and screen
    // cut through it; its top
    wallH(K, FACE.partS, -ZI, ZI, 0, 12, HP, C.dado); wallH(K, FACE.partS, -ZI, ZI, 12, 72, HP, C.brickIn);
    wallH(K, FACE.partG, -ZI, ZI, 0, 14, HP, C.paint); wallH(K, FACE.partG, -ZI, ZI, 14, 72, HP, C.brickIn);
    box(K, XP0 - 0.4, 72, -ZI, XP1 + 0.4, 73.2, ZI, C.tcS);
    for (const h of HP) reveal(K, FACE.partG, h, XP1 - XP0, C.paint, !h.pdoor);
    // the inner piers under the trusses' ends, front and back, with their steel bearing plates
    for (const x of TRUSS) for (const s of [-1, 1]) {
      const z = s * ZI, overBay = (s > 0 && x > BAY0 && x < 125) || (s < 0 && x < XP0), y0 = overBay ? 62 : 0;
      box(K, x - 3.2, y0, z - s * 2.4, x + 3.2, 71, z, C.brickIn);
      if (overBay) box(K, x - 3.6, 60.5, z - s * 2.8, x + 3.6, 62, z, C.tcS);
      box(K, x - 2.4, 70.2, z - s * 3.4, x + 2.4, 71, z, C.truss);
    }
  };
  // the partition's openings: the glazed screen (a steel grid), the parts window (two sliding sashes over a little
  // shelf) and the door into the garage (oak, its upper half glazed, a sign over it)
  const partition = K => {
    const x = (XP0 + XP1) / 2, S = [56, 62, 64], sc = HP[2], ps = HP[1], dd = HP[0];
    pane(K, FACE.partG, sc, -1.5);
    const n = 8;
    for (let k = 0; k <= n; k++) { const z = sc.u0 + (sc.u1 - sc.u0) * k / n, w = k % n ? 0.45 : 0.8; box(K, x - 0.7, sc.y0, z - w, x + 0.7, sc.y1, z + w, S); }
    for (const y of [sc.y0 + 0.6, 30, sc.y1 - 0.6]) box(K, x - 0.8, y - 0.6, sc.u0, x + 0.8, y + 0.6, sc.u1, S);
    for (const [y0, y1] of [[sc.y0, 30], [30, sc.y1]]) for (let k = 0; k < n; k++) { const z = sc.u0 + (sc.u1 - sc.u0) * (k + 0.5) / n; box(K, x - 0.3, y0, z - 0.12, x + 0.3, y1, z + 0.12, S); }
    box(K, XP0 - 2.4, ps.y0 - 0.6, ps.u0 - 1, XP0, ps.y0, ps.u1 + 1, C.oak);
    for (const [z0, z1, xo] of [[ps.u0, ps.u0 + 6, -0.6], [ps.u1 - 6, ps.u1, 0.6]]) { pane(K, FACE.partG, { u0: z0 + 0.6, u1: z1 - 0.6, y0: ps.y0 + 0.6, y1: ps.y1 - 0.6 }, -1.5 + xo); box(K, x + xo - 0.3, ps.y0, z0, x + xo + 0.3, ps.y1, z0 + 0.6, C.oak); box(K, x + xo - 0.3, ps.y0, z1 - 0.6, x + xo + 0.3, ps.y1, z1, C.oak); box(K, x + xo - 0.3, ps.y0, z0, x + xo + 0.3, ps.y0 + 0.6, z1, C.oak); box(K, x + xo - 0.3, ps.y1 - 0.6, z0, x + xo + 0.3, ps.y1, z1, C.oak); }
    box(K, x - 0.5, dd.y0, dd.u0 + 0.3, x + 0.5, dd.y1 - 0.3, dd.u1 - 0.3, C.oak);
    pane(K, FACE.partG, { u0: dd.u0 + 1.6, u1: dd.u1 - 1.6, y0: 12, y1: 21 }, -1.5 + 0.6); pane(K, FACE.partG, { u0: dd.u0 + 1.6, u1: dd.u1 - 1.6, y0: 12, y1: 21 }, -1.5 - 0.6);
    for (const s2 of [-1, 1]) { box(K, x + s2 * 0.5, 2, dd.u0 + 1.4, x + s2 * 0.7, 10, dd.u1 - 1.4, [130, 88, 52]); ball(K, [x + s2 * 1.0, 10.5, dd.u1 - 1.6], 0.42, 0.42, 0.42, C.bronzeL); }
    box(K, XP0 - 0.4, 24.4, dd.u0 - 1, XP0, 27.6, dd.u1 + 1, [24, 40, 34]); letters(K, FACE.partS, 'SERVICE', (dd.u0 + dd.u1) / 2, 25.2, 0.4, 1.6, 0.12, C.gold, 0);
  };
  // the roof deck's underside (timber boards on the purlins, the skylights' wells left open) and the trusses
  const ceiling = K => {
    const N = 60;
    for (let i = 0; i < N; i++) {
      const za = -ZI + 2 * ZI * i / N, zb = -ZI + 2 * ZI * (i + 1) / N, inSky = Math.max(Math.abs(za), Math.abs(zb)) <= SKZ + 1e-6;
      const xs = inSky ? [-XI, ...SKY.flat(), XI] : [-XI, XI], col = i % 3 === 0 ? C.deckD : i % 3 === 1 ? C.deck : [150, 106, 66];
      for (let k = 0; k + 1 < xs.length; k += 2) q4(K, [xs[k], yD(za), za], [xs[k + 1], yD(za), za], [xs[k + 1], yD(zb), zb], [xs[k], yD(zb), zb], [0, -1, 0], col, 0);
    }
    for (const [x0, x1] of SKY) {
      // the skylight's well, painted white, up to its curb
      const yt = yR(SKZ) + 3;
      for (const z of [-SKZ, SKZ]) q4(K, [x0, yD(z), z], [x1, yD(z), z], [x1, yt, z], [x0, yt, z], [0, 0, -Math.sign(z)], [236, 234, 226], 0);
      for (const x of [x0, x1]) for (let k = 0; k < 4; k++) { const za = -SKZ + 2 * SKZ * k / 4, zb = -SKZ + 2 * SKZ * (k + 1) / 4; q4(K, [x, yD(za), za], [x, yD(zb), zb], [x, yt, zb], [x, yt, za], [x === x0 ? 1 : -1, 0, 0], [236, 234, 226], 0); }
    }
    // the purlins across the building, on the trusses' top chords
    const PN = 12;
    for (let k = 0; k <= PN; k++) { const z = -ZI + 2 * ZI * k / PN; box(K, -XI, yTC(z), z - 1, XI, yD(z) + 0.05, z + 1, C.walnut); }
    for (const x of TRUSS) truss(K, x, PN);
  };
  // one bowstring truss at x: the curved top chord, the straight bottom chord, posts and diagonals between them
  // at each panel point, gusset plates, a turnbuckle in the tie
  const truss = (K, x, PN) => {
    const zs = [], S = C.truss;
    for (let k = 0; k <= PN; k++) zs.push(-ZI + 2 * ZI * k / PN);
    const top = z => yTC(z) - 0.9, yb = 71.2;
    for (let k = 0; k < PN; k++) for (let j = 0; j < 3; j++) { const za = zs[k] + (zs[k + 1] - zs[k]) * j / 3, zb = zs[k] + (zs[k + 1] - zs[k]) * (j + 1) / 3; for (const s of [-1, 1]) bar(K, [x + s * 0.55, top(za), za], [x + s * 0.55, top(zb), zb], 0.45, S, 0); }
    for (const s of [-1, 1]) bar(K, [x + s * 0.55, yb, -ZI], [x + s * 0.55, yb, ZI], 0.45, S, 0);
    for (let k = 1; k < PN; k++) {
      const z = zs[k];
      bar(K, [x, yb, z], [x, top(z), z], 0.35, S, 0);
      const zn = k < PN / 2 ? zs[k + 1] : zs[k - 1];
      if (k !== PN / 2) bar(K, [x, yb, z], [x, top(zn), zn], 0.3, S, 0);
      box(K, x - 0.15, yb - 0.6, z - 1.2, x + 0.15, yb + 1.4, z + 1.2, [62, 68, 72], 0);
      box(K, x - 0.15, top(z) - 1.2, z - 1.2, x + 0.15, top(z) + 0.6, z + 1.2, [62, 68, 72], 0);
    }
    box(K, x - 0.5, yb - 0.6, -2.4, x + 0.5, yb + 0.6, 2.4, [70, 74, 76], 0);
  };

  // ---- the showroom's things ----
  const turntable = K => {
    const { x, z } = TURN;
    turn(K, x, 0, z, [[31.6, 0], [31.6, 0.9], [30.4, 0.9]], 40, [50, 52, 56], 0);
    turn(K, x, 0.9, z, [[30.0, 0], [30.0, 1.1], [0, 1.1]], 40, [86, 58, 40], 0);
    turn(K, x, 0.85, z, [[30.15, 0], [30.15, 1.0]], 40, [255, 130, 196], 16);
    for (let k = 0; k < 16; k++) { const a = k / 16 * 2 * PI; bar(K, [x + Math.cos(a) * 4.5, 2.02, z + Math.sin(a) * 4.5], [x + Math.cos(a) * 29.4, 2.02, z + Math.sin(a) * 29.4], 0.12, C.bronzeL, 0); }
    turn(K, x, 2, z, [[4.2, 0], [4.2, 0.1], [0, 0.12]], 20, C.bronzeL, 0);
    ring(K, [x, 2.0, z], [0, 1, 0], 29.6, 0.15, 40, C.bronzeL, 0, 4);
    // brass stanchions with velvet ropes round its back, away from the menu's camera
    const ca = Math.atan2(68 - z, -46 - x) + PI, posts = [];
    for (let k = -2; k <= 2; k++) { const a = ca + k * 0.62; posts.push([x + Math.cos(a) * 37, z + Math.sin(a) * 37]); }
    for (const [px, pz] of posts) { turn(K, px, 0.3, pz, [[2.0, 0], [2.0, 0.6], [0.5, 1.0], [0.45, 9.4], [0.9, 9.8], [0.9, 10.6], [0, 11.2]], 10, C.gold, 0); }
    for (let k = 0; k + 1 < posts.length; k++) { const a = posts[k], b = posts[k + 1], pts = []; for (let j = 0; j <= 6; j++) { const t = j / 6; pts.push([a[0] + (b[0] - a[0]) * t, 9.6 - Math.sin(t * PI) * 2.6, a[1] + (b[1] - a[1]) * t]); } pipe(K, pts, 0.42, 6, C.burg, 0); }
  };
  // a 1920s visible-glass gas pump: a cast base, a red fluted column, the glass cylinder with the fuel showing
  // and its gauge, a cap and a lit globe; the hose hung on its hook
  const gasPump = (K, x, z) => {
    box(K, x - 3.4, 0.3, z - 3.4, x + 3.4, 1.4, z + 3.4, [40, 40, 42]);
    K.loft(K.rect(3.0, 3.0, x, z), 1.4, K.rect(2.3, 2.3, x, z), 4.2, C.red);
    turn(K, x, 4.2, z, [[2.3, 0], [2.3, 0.6], [1.9, 1.0], [1.9, 13.4], [2.6, 14.0], [2.6, 14.6]], 16, C.red, 0);
    for (let k = 0; k < 12; k++) { const a = k / 12 * 2 * PI; bar(K, [x + Math.cos(a) * 1.95, 5.6, z + Math.sin(a) * 1.95], [x + Math.cos(a) * 1.95, 17, z + Math.sin(a) * 1.95], 0.12, [150, 26, 28], 0); }
    turn(K, x, 18.8, z, [[2.4, 0], [2.4, 7.6]], 16, [200, 220, 225], 20, 0);
    turn(K, x, 18.8, z, [[2.0, 0], [2.0, 5.4], [0, 5.4]], 14, [236, 118, 50], 0);
    for (let k = 0; k <= 8; k++) ring(K, [x, 19 + k * 0.9, z], [0, 1, 0], 2.42, 0.06, 16, C.gold, 0, 3);
    for (let k = 0; k < 4; k++) { const a = k / 4 * 2 * PI + 0.4; bar(K, [x + Math.cos(a) * 2.5, 18.8, z + Math.sin(a) * 2.5], [x + Math.cos(a) * 2.5, 26.4, z + Math.sin(a) * 2.5], 0.18, C.red, 0); }
    turn(K, x, 26.4, z, [[2.7, 0], [2.7, 0.8], [1.6, 1.6], [1.2, 2.4]], 16, C.red, 0);
    turn(K, x, 28.8, z, [[0, 0], [1.4, 0.2], [2.8, 1.6], [3.0, 3.0], [2.6, 4.4], [1.2, 5.6], [0, 5.9]], 16, [255, 246, 226], 16);
    ring(K, [x, 31.8, z], [0, 1, 0], 3.0, 0.3, 16, C.red, 0, 4);
    box(K, x + 2.3, 11, z - 0.6, x + 3.4, 12.2, z + 0.6, C.black);
    pipe(K, [[x + 2.0, 15, z + 1.2], [x + 3.4, 12, z + 2.2], [x + 3.8, 6, z + 2.6], [x + 3.4, 3, z + 2.0], [x + 3.2, 6.6, z + 0.8], [x + 3.2, 11.6, z]], 0.35, 6, C.black, 0);
    rod(K, [x + 3.2, 11.6, z], [x + 4.6, 13.2, z], 0.35, 6, C.chrome, 0);
    rod(K, [x - 2.0, 12, z], [x - 4.2, 14, z], 0.3, 6, C.chrome, 0); ball(K, [x - 4.4, 14.2, z], 0.6, 0.6, 0.6, C.black);
  };
  // a leather club chair facing a, at x, z
  const clubChair = (K, x, z, a) => {
    const T = fr(x, 0.3, z, a), L = C.leather, Ld = shadeRGB(C.leather, 0.8);
    tbox(K, T, -4.2, 1.2, -4.4, 4.2, 4.6, 4.4, L);
    for (const s of [-1, 1]) { tbox(K, T, -4.2, 1.2, s * 4.4 - s * 1.8, 4.2, 7.2, s * 4.4, Ld); rod(K, at(T, -4.2, 7.2, s * 3.5), at(T, 4.6, 7.2, s * 3.5), 1.0, 8, L, 0); }
    tbox(K, T, -4.2, 4.6, -2.6, -2.4, 11.4, 2.6, Ld); rod(K, at(T, -3.4, 11.4, -3.2), at(T, -3.4, 11.4, 3.2), 1.0, 8, L, 0);
    tbox(K, T, -2.4, 4.6, -2.6, 3.8, 5.8, 2.6, L);
    for (const [p, q] of [[-3.6, -3.8], [-3.6, 3.8], [3.6, -3.8], [3.6, 3.8]]) tbox(K, T, p - 0.5, 0, q - 0.5, p + 0.5, 1.2, q + 0.5, C.walnut);
  };
  // a potted palm: a brass pot and fronds arching out
  const palm = (K, x, z, s) => {
    turn(K, x, 0.3, z, [[0, 0], [2.4 * s, 0], [3.4 * s, 1.4 * s], [3.6 * s, 6 * s], [3.9 * s, 6.4 * s], [3.2 * s, 6.6 * s], [0, 6.6 * s]], 12, C.bronzeL, 0);
    rod(K, [x, 6.6 * s, z], [x, 12 * s, z], 0.5 * s, 6, [96, 76, 50], 0);
    for (let k = 0; k < 9; k++) {
      const a = k / 9 * 2 * PI + rnd(x, k) * 0.4, l = (7 + rnd(z, k) * 3) * s, rise = 0.6 + rnd(k, x) * 0.5, pts = [];
      for (let j = 0; j <= 4; j++) { const t = j / 4; pts.push([x + Math.cos(a) * l * t, 12 * s + rise * l * t - l * 0.9 * t * t, z + Math.sin(a) * l * t]); }
      for (let j = 0; j < 4; j++) { const p = pts[j], q = pts[j + 1], w = (1 - j / 4) * 1.6 * s + 0.3, px = -Math.sin(a) * w, pz = Math.cos(a) * w; q4(K, [p[0] - px, p[1], p[2] - pz], [p[0] + px, p[1], p[2] + pz], [q[0] + px * 0.7, q[1], q[2] + pz * 0.7], [q[0] - px * 0.7, q[1], q[2] - pz * 0.7], [0, 1, 0], k % 2 ? C.leaf : C.leafD, 0); q4(K, [p[0] - px, p[1], p[2] - pz], [p[0] + px, p[1], p[2] + pz], [q[0] + px * 0.7, q[1], q[2] + pz * 0.7], [q[0] - px * 0.7, q[1], q[2] - pz * 0.7], [0, -1, 0], C.leafD, 0); }
    }
  };
  // a desk: an oak top on two pedestals of drawers with brass pulls, facing +z of its frame
  const desk = (K, T, w, d) => {
    tbox(K, T, -w / 2, 10.4, -d / 2, w / 2, 11.2, d / 2, C.oak);
    for (const s of [-1, 1]) {
      tbox(K, T, s * w / 2 - (s > 0 ? 7 : -7), 0.3, -d / 2 + 0.4, s * w / 2, 10.4, d / 2 - 0.4, C.walnut);
      for (let k = 0; k < 3; k++) { const y = 1.4 + k * 3.0, x0 = s * w / 2 - (s > 0 ? 6.4 : -6.4), x1 = s * w / 2 - (s > 0 ? 0.6 : -0.6); tbox(K, T, x0, y, d / 2 - 0.4, x1, y + 2.6, d / 2 - 0.1, C.oak); tbox(K, T, (x0 + x1) / 2 - 0.8, y + 1.1, d / 2 - 0.1, (x0 + x1) / 2 + 0.8, y + 1.5, d / 2 + 0.25, C.bronzeL); }
    }
    tbox(K, T, -w / 2 + 7, 4, -d / 2 + 0.6, w / 2 - 7, 10.4, -d / 2 + 1.0, C.walnut);
  };
  // a wooden office chair facing a
  const chair = (K, x, z, a) => {
    const T = fr(x, 0.3, z, a);
    tbox(K, T, -2.4, 6.4, -2.4, 2.4, 7.2, 2.4, C.oak);
    for (const [p, q] of [[-2, -2], [-2, 2], [2, -2], [2, 2]]) tbox(K, T, p - 0.3, 0, q - 0.3, p + 0.3, 6.4, q + 0.3, C.walnut);
    tbox(K, T, -2.6, 7.2, -2.4, -2.1, 14, 2.4, C.oak); for (let k = 0; k < 4; k++) tbox(K, T, -2.6, 8 + k * 1.5, -2.2, -2.1, 8.6 + k * 1.5, 2.2, C.walnut);
  };
  // a candlestick telephone
  const phone = (K, x, y, z) => { turn(K, x, y, z, [[0, 0], [1.4, 0], [1.4, 0.4], [0.3, 0.8], [0.25, 5.4], [0.8, 5.8], [0.6, 6.4], [0, 6.4]], 10, C.black, 0); rod(K, [x + 0.3, y + 4.4, z], [x + 1.2, y + 4.4, z], 0.12, 4, C.black, 0); lathe(K, [x + 1.2, y + 3.4, z], [0, 1, 0], [[0, 0], [0.5, 0], [0.6, 1.8], [0, 2.0]], 8, C.black, 0); };
  // the office in the back corner of the showroom: a glazed partition (panelled base, glass in an oak frame,
  // its door lettered OFFICE), its roof with a railing round the storage on top, and what is in it
  const office = K => {
    const x1 = -86, z1 = -42, y1 = 30, O = C.oak, W = C.walnut;
    const wall = (u0, u1, f, doorAt) => {
      // f: the face, u along it; the base panel, then the glazing in bays of about 8, an oak frame
      fbox(K, f, u0, u1, 0.3, 10, -0.8, 0.8, W);
      for (let u = u0 + 1; u < u1 - 2; u += 6) fbox(K, f, u + 0.6, Math.min(u + 5.4, u1 - 1.6), 2, 8.4, 0.8, 1.1, O);
      fbox(K, f, u0, u1, 10, 11, -1, 1, O); fbox(K, f, u0, u1, y1 - 2, y1, -1, 1, O);
      const n = Math.max(1, Math.round((u1 - u0) / 8.5));
      for (let k = 0; k <= n; k++) { const u = u0 + (u1 - u0) * k / n; fbox(K, f, u - 0.6, u + 0.6, 10, y1 - 2, -0.7, 0.7, O); }
      for (let k = 0; k < n; k++) { const a = u0 + (u1 - u0) * k / n, b = u0 + (u1 - u0) * (k + 1) / n; fbox(K, f, a, b, 19.4, 20, -0.4, 0.4, O); if (doorAt === undefined || Math.abs((a + b) / 2 - doorAt) > 5) pane(K, f, { u0: a + 0.6, u1: b - 0.6, y0: 11, y1: y1 - 2 }, 0); }
    };
    const fz = { k: 'z', p: z1, s: 1 }, fx = { k: 'x', p: x1, s: 1 };
    wall(-XI, x1, fz, -95.5); wall(-ZI, z1, fx);
    // the door: a glazed oak door with OFFICE in gold on its glass and a brass knob
    fbox(K, fz, -100, -91, 0.3, 26, -0.6, 0.6, O); pane(K, fz, { u0: -99, u1: -92, y0: 12, y1: 24.6 }, 0.7);
    letters(K, fz, 'OFFICE', -95.5, 19.4, 0.75, 1.4, 0.1, C.gold, 0);
    ball(K, fp(fz, -92.4, 11.5, 1.2), 0.45, 0.45, 0.45, C.bronzeL);
    // the roof over it and the railing round the storage on top, boxes stored there
    box(K, -XI, y1, -ZI, x1 + 0.6, y1 + 1.2, z1 + 0.6, C.walnut);
    for (const [a, b] of [[[-XI, z1 + 0.3], [x1 + 0.3, z1 + 0.3]], [[x1 + 0.3, z1 + 0.3], [x1 + 0.3, -ZI]]]) {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(l / 6);
      for (let k = 0; k <= n; k++) { const t = k / n; bar(K, [a[0] + (b[0] - a[0]) * t, y1 + 1.2, a[1] + (b[1] - a[1]) * t], [a[0] + (b[0] - a[0]) * t, y1 + 9, a[1] + (b[1] - a[1]) * t], 0.25, C.iron, 0); }
      bar(K, [a[0], y1 + 9, a[1]], [b[0], y1 + 9, b[1]], 0.35, C.iron, 0); bar(K, [a[0], y1 + 5, a[1]], [b[0], y1 + 5, b[1]], 0.2, C.iron, 0);
    }
    for (let k = 0; k < 5; k++) box(K, -126 + k * 7, y1 + 1.2, -74 + rnd(k, 3) * 6, -121 + k * 7, y1 + 1.2 + 3 + rnd(k, 1) * 3, -68 + rnd(k, 3) * 6, [176, 150, 110]);
    // a roll-top desk against the side wall, a chair, a filing cabinet, a safe, a hat stand, a water cooler, a
    // lamp, a clock and a picture
    const T = fr(-123.5, 0, -62, -PI / 2);
    tbox(K, T, -8, 0.3, -4, 8, 10.6, 4, W); tbox(K, T, -8.4, 10.6, -4.4, 8.4, 11.2, 4.4, O);
    tbox(K, T, -8, 11.2, -4, 8, 18, -1.2, W);
    ribbon(K, fr(-123.5, 0, -62, -PI), [[1.2, 18], [0, 17.6], [-1.6, 16.4], [-2.6, 14.6], [-3, 13]], -8, 8, 0.4, O, 0);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) tbox(K, T, -7 + i * 2.9, 12 + j * 2.8, -1.25, -5 + i * 2.9, 14.2 + j * 2.8, -1.1, [40, 28, 20]);
    chair(K, -114, -62, PI);
    tbox(K, fr(-92, 0, -70, 0), -3, 0.3, -3, 3, 17, 3, O); for (let k = 0; k < 4; k++) { tbox(K, fr(-92, 0, -70, 0), -2.6, 1 + k * 4, 3, 2.6, 4.4 + k * 4, 3.3, [160, 112, 68]); tbox(K, fr(-92, 0, -70, 0), -0.8, 3 + k * 4, 3.3, 0.8, 3.5 + k * 4, 3.7, C.bronzeL); }
    box(K, -127.6, 0.3, -50, -121, 9, -44, [30, 30, 32]); box(K, -121.1, 1.4, -49, -121, 8, -45, [176, 140, 60]); lathe(K, [-121, 5, -47], [1, 0, 0], [[1.1, 0], [1.1, 0.4], [0, 0.6]], 12, C.chrome, 0);
    turn(K, -90, 0.3, -46, [[1.8, 0], [1.8, 0.4], [0.3, 0.8], [0.3, 21], [0.6, 21.4], [0, 22]], 8, W, 0);
    for (let k = 0; k < 4; k++) { const a = k / 4 * 2 * PI; bar(K, [-90, 19.4, -46], [-90 + Math.cos(a) * 2.4, 20.6, -46 + Math.sin(a) * 2.4], 0.15, W, 0); }
    box(K, -114, 0.3, -76, -108, 10, -71, [90, 92, 90]); turn(K, -111, 10, -73.5, [[0, 0], [2.2, 0.2], [2.4, 4], [1.6, 6], [0.6, 6.6], [0, 6.8]], 12, [170, 200, 210], 20);
    turn(K, -117, 11.2, -66, [[1.4, 0], [1.4, 0.4], [0.25, 0.7], [0.25, 4.4], [0, 4.4]], 8, C.bronzeL, 0);
    lathe(K, [-117, 15.4, -66], [0, -1, 0], [[0, -0.4], [2.2, 0.6], [2.4, 1.4]], 10, [30, 110, 70], 0); ball(K, [-117, 14.8, -66], 0.6, 0.4, 0.6, [255, 236, 190], 16);
    clock(K, FACE.backIn, -100, 22, 2.4);
    poster(K, FACE.leftIn, -56, 15, 10, 8, 4);
    pendant(K, -108, -60, 26, 0.9);
  };
  // the parts counter and the shelves behind it: steel shelving in bays filled with boxes, a rolling ladder on
  // its rail; on the counter a brass cash register, a bell, catalogues
  const parts = K => {
    const x0 = -40, x1 = XP0, zc = -49;
    box(K, x0, 0.3, zc - 3, x1, 11, zc + 3, C.walnut);
    for (let x = x0 + 1; x < x1 - 4; x += 6.6) fbox(K, { k: 'z', p: zc + 3, s: 1 }, x + 0.6, x + 5.8, 2, 9.4, 0, 0.4, C.oak);
    box(K, x0 - 0.4, 11, zc - 3.4, x1, 11.8, zc + 3.6, C.lino); box(K, x0 - 0.5, 11.2, zc + 3.6, x1, 11.8, zc + 3.8, C.bronzeL);
    box(K, x0 - 0.4, 0.3, zc - 3.4, x0 + 0.6, 11, zc + 3.4, C.walnut);
    // the cash register
    const T = fr(-24, 11.8, zc + 0.6, PI / 2);
    tbox(K, T, -3, 0, -4, 3, 4, 4, C.bronzeL); tbox(K, T, -2.6, 4, -3.6, 1.2, 7.2, 3.6, C.gold);
    tbox(K, T, -2.8, 7.2, -3, 0.4, 9.2, 3, [200, 160, 70]); tbox(K, T, 0.4, 7.2, -2.4, 0.6, 8.8, 2.4, [240, 236, 220]);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const p = at(T, 1.6 + j * 0.9, 4.2 + j * 0.35, -2.2 + i * 1.4); turn(K, p[0], p[1], p[2], [[0.32, 0], [0.32, 0.4], [0, 0.42]], 6, [240, 236, 226], 0); }
    tbox(K, T, 3, 0.2, -2.6, 4.6, 1.2, 2.6, C.bronzeL);
    turn(K, -8, 11.8, zc + 1, [[1.0, 0], [0.9, 0.9], [0.4, 1.3], [0.2, 1.7], [0, 1.8]], 10, C.gold, 0);
    for (let k = 0; k < 4; k++) box(K, -2 + k * 0.4, 11.8 + k * 0.9, zc - 1.5 + k * 0.2, 6 + k * 0.2, 12.6 + k * 0.9, zc + 2.5 - k * 0.3, [[150, 40, 34], [40, 60, 110], [200, 180, 120], [60, 90, 60]][k]);
    // the shelving: four bays of six shelves, steel uprights, boxes of every colour
    const zs0 = -ZI + 0.6, zs1 = -ZI + 7.4, nb = 4, bw = (x1 - x0) / nb;
    for (let b = 0; b <= nb; b++) { const x = x0 + b * bw; for (const z of [zs0, zs1]) box(K, x - 0.4, 0.3, z - 0.4, x + 0.4, 36, z + 0.4, [70, 78, 80]); }
    const cols = [[200, 120, 40], [40, 80, 150], [236, 230, 214], [170, 36, 40], [60, 110, 70], [210, 180, 60], [120, 96, 70]];
    for (let s = 0; s < 6; s++) {
      const y = 0.6 + s * 6;
      box(K, x0, y, zs0, x1, y + 0.4, zs1, [86, 94, 96]);
      if (s === 5) continue;
      for (let b = 0; b < nb; b++) for (let x = x0 + b * bw + 0.8, i = 0; x < x0 + (b + 1) * bw - 1.6; i++) {
        const w = 1.8 + rnd(b * 9 + s, i) * 2.4, h = 2 + rnd(i, b + s * 7) * 3, dd = 4 + rnd(s, i + b) * 2.2, c = cols[Math.floor(rnd(i + s, b * 3) * cols.length)];
        if (x + w > x0 + (b + 1) * bw - 0.6) break;
        box(K, x, y + 0.4, zs1 - dd, x + w, y + 0.4 + h, zs1 - 0.2, c);
        box(K, x + w * 0.2, y + 0.4 + h * 0.45, zs1 - 0.2, x + w * 0.8, y + 0.4 + h * 0.75, zs1 - 0.1, [244, 240, 228]);
        x += w + 0.3;
      }
    }
    rod(K, [x0, 33.6, zs1 + 1.2], [x1 - 1, 33.6, zs1 + 1.2], 0.3, 6, C.bronzeL, 0);
    for (const s of [-1, 1]) rod(K, [-21 + s * 2.4, 33.6, zs1 + 1.2], [-21 + s * 2.4, 0.3, zs1 + 9], 0.3, 6, C.oak, 0);
    for (let k = 1; k < 9; k++) { const t = k / 9; rod(K, [-23.4, 33.6 - 33.3 * t, zs1 + 1.2 + 7.8 * t], [-18.6, 33.6 - 33.3 * t, zs1 + 1.2 + 7.8 * t], 0.22, 6, C.oak, 0); }
    // a sign over the counter
    box(K, -22, 38.4, -ZI, 10, 43.4, -ZI + 0.6, [24, 40, 34]); letters(K, FACE.backIn, 'PARTS', -6, 39.6, 0.6, 2.6, 0.2, C.gold, 0);
  };
  // the salesman's desk with its telephone, ledger and lamp
  const salesDesk = K => {
    const T = fr(-10, 0.3, 26, PI / 2);
    desk(K, T, 22, 11);
    chair(K, -18, 26, 0); chair(K, -1, 22, PI * 0.95); chair(K, -1, 30, PI * 1.05);
    phone(K, -12, 11.5, 31); box(K, -10, 11.5, 20, -5, 12.1, 26, [120, 30, 30]); box(K, -9.6, 12.1, 20.4, -5.4, 12.3, 25.6, [236, 230, 214]);
    turn(K, -14, 11.5, 21, [[1.2, 0], [1.2, 0.3], [0.25, 0.6], [0.25, 4], [0, 4]], 8, C.bronzeL, 0);
    lathe(K, [-14, 15.6, 21], [0, -1, 0], [[0, -0.3], [2.0, 0.5], [2.2, 1.4]], 10, [30, 110, 70], 0); ball(K, [-14, 15, 21], 0.6, 0.4, 0.6, [255, 236, 190], 16);
  };
  // the customers' corner by the left window: two club chairs on a rug, a side table, a floor lamp, a cooler
  const lounge = K => {
    box(K, -124, 0.32, 38, -92, 0.42, 66, C.burg); box(K, -122, 0.42, 40, -94, 0.48, 64, [150, 110, 70]); box(K, -119, 0.48, 43, -97, 0.52, 61, [120, 40, 42]);
    clubChair(K, -114, 48, PI * 0.15); clubChair(K, -100, 58, -PI * 0.55);
    turn(K, -103, 0.3, 46, [[2.8, 0], [2.8, 0.4], [0.5, 0.8], [0.5, 7.6], [3.4, 7.8], [3.4, 8.4], [0, 8.4]], 14, C.walnut, 0);
    box(K, -104.5, 8.4, 45, -101, 8.9, 47.5, [200, 60, 50]);
    turn(K, -122, 0.3, 62, [[2.2, 0], [2.2, 0.5], [0.3, 1], [0.3, 21], [0, 21]], 8, C.bronzeL, 0);
    turn(K, -122, 20, 62, [[1.6, 0], [3.6, 3.6], [3.6, 4.0], [1.4, 4.6], [0, 4.6]], 12, [250, 230, 190], 16);
    // a red soda cooler with its lid
    box(K, -126.4, 0.3, 14, -116.4, 9.6, 24, C.red); box(K, -126.8, 9.6, 13.6, -116, 10.6, 24.4, [200, 40, 40]); box(K, -119.6, 7.4, 24.4, -117.6, 8.4, 24.9, C.chrome);
    for (const x of [-124.4, -118.4]) box(K, x, 0, 14.4, x + 1.2, 0.3, 23.6, [60, 60, 62]);
  };
  // a stand of whitewall tyres for sale
  const tyreStand = (K, x, z) => {
    box(K, x - 7, 0.3, z - 2, x + 7, 1, z + 2, [60, 62, 64]);
    for (let k = 0; k < 3; k++) { const o = [x - 4.6 + k * 4.6, 4.3, z]; tyre(K, o, [0, 0, 1], 3.6); lathe(K, o, [0, 0, 1], [[3.1, 1.02], [2.4, 0.95]], 12, C.white, 0); lathe(K, o, [0, 0, 1], [[2.2, 0.6], [2.2, -0.6]], 12, C.chrome, 0); }
    box(K, x - 7, 1, z - 0.3, x - 6.4, 8.5, z + 0.3, [60, 62, 64]); box(K, x + 6.4, 1, z - 0.3, x + 7, 8.5, z + 0.3, [60, 62, 64]);
  };
  // a cast iron radiator against a face at u, its sections standing out
  const radiator = (K, f, u, w) => { for (let k = 0; k < Math.round(w / 1.2); k++) { const a = u - w / 2 + k * 1.2; fbox(K, f, a, a + 0.8, 1.4, 9.4, 0.8, 3.0, [214, 206, 188]); } fbox(K, f, u - w / 2, u + w / 2, 0.3, 1.4, 1.0, 2.8, [190, 182, 166]); fbox(K, f, u - w / 2, u + w / 2, 8.4, 9.0, 1.2, 2.6, [190, 182, 166]); };
  // a brass wall sconce with a frosted glow
  const sconce = (K, f, u, y) => { fbox(K, f, u - 0.9, u + 0.9, y - 1.6, y + 1.6, 0, 0.4, C.bronzeL); bar(K, fp(f, u, y, 0.4), fp(f, u, y + 0.6, 2.6), 0.18, C.bronzeL, 0); lathe(K, fp(f, u, y + 0.6, 2.6), [0, 1, 0], [[0.5, 0], [1.5, 1.4], [1.5, 2.6], [0.8, 3.0]], 10, [255, 236, 200], 16); };

  // ---- the garage's things ----
  // a two-post lift: red posts on base plates, their top beam, carriages and arms (swung under the car when
  // raised, parked when down), pads, the power unit and its hoses
  const lift = (K, x, raised) => {
    const R = [192, 38, 36], Rd = [150, 28, 26], zA = -37.5, zB = -70.5, cy = raised ? 18.6 : 1.2;
    for (const z of [zA, zB]) {
      box(K, x - 3.2, 0.3, z - 3.2, x + 3.2, 0.8, z + 3.2, [60, 62, 64]);
      box(K, x - 1.6, 0.8, z - 1.6, x + 1.6, 40, z + 1.6, R);
      box(K, x - 0.8, 0.8, z + (z === zA ? -1.62 : 1.6), x + 0.8, 40, z + (z === zA ? -1.9 : 1.9), Rd);
      box(K, x - 1.9, 40, z - 1.9, x + 1.9, 41, z + 1.9, Rd);
      const s = z === zA ? -1 : 1;
      box(K, x - 2, cy, z + s * 1.6, x + 2, cy + 6, z + s * 3.6, R);
      const pads = raised ? [[x - 10, z + s * 13], [x + 10, z + s * 13]] : [[x - 9, z + s * 7], [x + 9, z + s * 7.5]];
      for (const [px, pz] of pads) {
        const a = [x + Math.sign(px - x) * 1.6, cy + 1.2, z + s * 2.6], m = lerp3(a, [px, cy + 1.2, pz], 0.55);
        bar(K, a, m, 0.95, Rd, 0); bar(K, m, [px, cy + 1.2, pz], 0.65, [210, 60, 50], 0);
        turn(K, px, cy + 1.8, pz, [[1.5, 0], [1.5, 0.9], [0, 0.9]], 12, [40, 40, 42], 0); rod(K, [px, cy + 1.2, pz], [px, cy + 1.8, pz], 0.5, 6, [80, 80, 80], 0);
      }
    }
    box(K, x - 1, 39, zB, x + 1, 41, zA, Rd); box(K, x - 0.4, 36, zB + 2, x + 0.4, 36.6, zA - 2, [230, 200, 40]);
    // the power unit on the front post, the hose up and across
    box(K, x + 1.6, 14, zA - 1.4, x + 4.4, 22, zA + 1.4, [50, 54, 56]); rod(K, [x + 3, 22, zA], [x + 3, 26.4, zA], 1.2, 10, [60, 64, 66], 0, true);
    box(K, x + 1.6, 26, zA - 0.6, x + 2.4, 28, zA + 0.6, [40, 40, 40]); box(K, x + 2.4, 26.6, zA - 0.3, x + 2.7, 27.4, zA + 0.3, [40, 180, 60]);
    pipe(K, [[x + 1.6, 18, zA + 1.6], [x + 1.6, 39, zA + 1.6], [x + 1.6, 39.6, zA + 0.5], [x + 1.6, 39.6, zB - 0.5]], 0.25, 4, C.black, 0);
  };
  // a steel tyre rack along the wall at x (its open side toward the garage, -side), from z0 to z1, levels high
  const tyreRack = (K, x, z0, z1, levels, side) => {
    const S = [60, 90, 150], xi = x - side * 8.4;
    for (const z of [z0, z0 + (z1 - z0) / 2, z1]) for (const xx of [x, xi]) box(K, xx - 0.4, 0.3, z - 0.4, xx + 0.4, levels * 7.6 + 0.6, z + 0.4, S);
    for (let l = 0; l < levels; l++) {
      const y = 0.6 + l * 7.6;
      for (const xx of [x - side * 1.5, xi + side * 1.5]) box(K, xx - 0.3, y, z0, xx + 0.3, y + 0.6, z1, S);
      for (let z = z0 + 1.4; z < z1 - 1; z += 2.3) tyre(K, [x - side * 4.2, y + 3.6, z], [0, 0, 1], 3.3);
    }
  };
  // the workbench along the right wall: a thick top on legs, a shelf, the pegboard with tools, a vise, a
  // grinder, a lamp, a radio
  const workbench = K => {
    const x1 = XI, x0 = XI - 8.4, z0 = -2, z1 = 34, O = [140, 104, 70];
    box(K, x0, 10.6, z0, x1, 12, z1, O);
    for (const z of [z0 + 1, z1 - 1.6]) for (const x of [x0 + 0.4, x1 - 1.6]) box(K, x, 0.3, z, x + 1.2, 10.6, z + 0.6, [96, 70, 46]);
    box(K, x0 + 0.4, 3, z0 + 1, x1 - 0.4, 3.6, z1 - 1, [110, 80, 52]);
    for (let k = 0; k < 4; k++) box(K, x0 + 1 + k * 1.4, 3.6, z0 + 3 + k * 7, x0 + 7, 6.4, z0 + 7 + k * 7, [[180, 40, 34], [60, 70, 80], [200, 160, 60], [40, 80, 130]][k]);
    const f = FACE.rightIn;
    fbox(K, f, z0, z1, 14, 34, 0, 0.5, [176, 140, 96]);
    for (let u = z0 + 1.5; u < z1 - 1; u += 2.2) for (let y = 15; y < 33.5; y += 2.2) fbox(K, f, u - 0.18, u + 0.18, y - 0.18, y + 0.18, 0.5, 0.52, [90, 70, 50]);
    for (let k = 0; k < 7; k++) { const u = z0 + 4 + k * 2.4, l = 3 + k * 0.6; fbox(K, f, u - 0.25, u + 0.25, 30 - l, 30, 0.5, 0.9, [170, 172, 174]); lathe(K, fp(f, u, 30.4, 0.7), fd(f, 0, 0, 1), [[0.7, 0], [0.7, 0.3], [0, 0.35]], 8, [170, 172, 174], 0); }
    for (let k = 0; k < 5; k++) { const u = z0 + 22 + k * 1.8; fbox(K, f, u - 0.35, u + 0.35, 22, 25.5, 0.5, 1.2, [[200, 40, 40], [240, 200, 40], [40, 90, 160], [200, 40, 40], [40, 140, 70]][k]); fbox(K, f, u - 0.1, u + 0.1, 18.6, 22, 0.5, 1.0, [190, 192, 194]); }
    fbox(K, f, z1 - 9, z1 - 8.4, 16, 27, 0.5, 1.6, [120, 80, 50]); fbox(K, f, z1 - 10.6, z1 - 6.8, 26, 28, 0.5, 1.8, [70, 72, 74]);
    fbox(K, f, z0 + 3, z0 + 13, 17, 19.5, 0.5, 0.8, [190, 192, 194]); fbox(K, f, z0 + 3, z0 + 3.6, 16, 20.5, 0.5, 1.2, [120, 80, 50]);
    // the vise at the front edge: its body, jaws and screw handle
    const vz = 6, vx = x0 - 0.4;
    box(K, vx - 1, 12, vz - 2, vx + 3, 13, vz + 2, [40, 80, 130]); box(K, vx - 1.4, 13, vz - 1.6, vx + 2.4, 16, vz + 1.6, [40, 80, 130]);
    box(K, vx - 1.6, 15.4, vz - 2.2, vx - 1.0, 17, vz + 2.2, [150, 152, 154]); box(K, vx - 0.6, 15.4, vz - 2.2, vx, 17, vz + 2.2, [150, 152, 154]);
    box(K, vx - 4.6, 13.4, vz - 1.4, vx - 1.6, 16.2, vz + 1.4, [40, 80, 130]); rod(K, [vx - 4.6, 14.6, vz], [vx - 6.4, 14.6, vz], 0.5, 8, [160, 162, 164], 0);
    rod(K, [vx - 6.4, 14.6, vz - 3], [vx - 6.4, 14.6, vz + 3], 0.25, 6, [160, 162, 164], 0); for (const s of [-1, 1]) ball(K, [vx - 6.4, 14.6, vz + s * 3], 0.5, 0.5, 0.5, [160, 162, 164]);
    // the bench grinder: a motor with a wheel and guard each side
    const gz = 26;
    rod(K, [x1 - 4.5, 13.8, gz - 2.4], [x1 - 4.5, 13.8, gz + 2.4], 1.8, 12, [90, 110, 100], 0, true); box(K, x1 - 6, 12, gz - 1.6, x1 - 3, 12.6, gz + 1.6, [60, 70, 66]);
    for (const s of [-1, 1]) { lathe(K, [x1 - 4.5, 13.8, gz + s * 3.0], [0, 0, s], [[0, -0.5], [2.2, -0.5], [2.2, 0.5], [0, 0.5]], 14, [150, 146, 140], 0); lathe(K, [x1 - 4.5, 13.8, gz + s * 3.0], [0, 0, s], [[2.6, -0.8], [2.6, 0.9]], 14, [70, 80, 76], 0); }
    // a gooseneck work lamp and a radio
    turn(K, x1 - 2, 12, z1 - 4, [[1.4, 0], [1.4, 0.4], [0, 0.5]], 8, C.black, 0); pipe(K, [[x1 - 2, 12.4, z1 - 4], [x1 - 2.4, 18, z1 - 4], [x1 - 4.6, 20, z1 - 4.4], [x1 - 6, 18.6, z1 - 4.6]], 0.2, 4, C.black, 0); shade(K, [x1 - 6, 18.6, z1 - 4.6], [-0.6, -1, -0.1], 0.6);
    box(K, x1 - 6.8, 12, 14, x1 - 1.4, 16.2, 19, [120, 80, 50]); fbox(K, FACE.rightIn, 14.6, 18.4, 12.6, 15.6, 7.3, 7.4, [200, 180, 120]);
  };
  // a rolling tool chest: a roll cabinet on castors with a top chest, drawers with chrome pulls
  const toolChest = (K, x, z, a, col) => {
    const T = fr(x, 0, z, a), c = col || [180, 28, 30];
    tbox(K, T, -5.6, 1.4, -3, 5.6, 14, 3, c);
    for (let k = 0; k < 4; k++) for (const s of [-1, 1]) turn(K, ...at(T, s * 4.6, 0, k < 2 ? -2 : 2), [[0, 0], [0.7, 0], [0.7, 1.4], [0, 1.4]], 8, C.black, 0);
    const dr0 = [[2, 4.4], [4.6, 6.6], [6.8, 8.6], [8.8, 10.4], [10.6, 12.2], [12.4, 13.6]];
    for (const [y0, y1] of dr0) { tbox(K, T, -5.3, y0, 3, 5.3, y1, 3.25, shadeRGB(c, 0.92)); tbox(K, T, -4.4, y1 - 0.6, 3.25, 4.4, y1 - 0.3, 3.6, C.chrome); }
    tbox(K, T, -5.6, 14, -3, 5.6, 14.6, 3, [40, 40, 42]);
    tbox(K, T, -5.2, 14.6, -2.6, 5.2, 21, 2.6, c); tbox(K, T, -5.4, 21, -2.8, 5.4, 22.4, 2.8, shadeRGB(c, 0.85));
    for (let k = 0; k < 4; k++) { tbox(K, T, -4.9, 15 + k * 1.5, 2.6, 4.9, 16.2 + k * 1.5, 2.85, shadeRGB(c, 0.92)); tbox(K, T, -3.4, 15.7 + k * 1.5, 2.85, 3.4, 15.95 + k * 1.5, 3.1, C.chrome); }
    rod(K, at(T, -6.6, 12, -2), at(T, -6.6, 12, 2), 0.3, 6, C.chrome, 0); for (const s of [-1, 1]) bar(K, at(T, -5.6, 12, s * 2), at(T, -6.6, 12, s * 2), 0.2, C.chrome, 0);
  };
  // the engine hoist: an A-frame on castors, the mast, the boom with its ram, a chain and hook
  const hoist = (K, x, z, a) => {
    const T = fr(x, 0, z, a), R = [196, 44, 36];
    for (const s of [-1, 1]) { bar(K, at(T, 0, 1.6, s * 2), at(T, 16, 1.6, s * 6), 0.8, R, 0); for (const t of [0.15, 1]) turn(K, ...at(T, 16 * t, 0, s * (2 + 4 * t)), [[0, 0], [0.9, 0], [0.9, 0.9], [0, 0.9]], 8, C.black, 0); }
    bar(K, at(T, 0, 1.6, -2.4), at(T, 0, 1.6, 2.4), 0.8, R, 0);
    bar(K, at(T, 0, 1.6, 0), at(T, 0, 24, 0), 1.0, R, 0);
    bar(K, at(T, -2, 20, 0), at(T, 17, 27, 0), 0.8, R, 0);
    bar(K, at(T, 0.6, 8, 0), at(T, 7, 22.6, 0), 0.55, [60, 60, 62], 0); rod(K, at(T, 0.6, 8, 0), at(T, 3, 13.5, 0), 0.9, 8, [200, 170, 40], 0);
    for (let k = 0; k < 7; k++) ring(K, at(T, 17, 26 - k * 1.1, 0), dr(T, k % 2 ? 1 : 0, 0, k % 2 ? 0 : 1), 0.5, 0.12, 6, [150, 152, 154], 0, 3);
    pipe(K, [at(T, 17, 18.2, 0), at(T, 17.8, 17.2, 0), at(T, 17.6, 16.2, 0), at(T, 16.8, 16.4, 0)], 0.3, 4, [150, 152, 154], 0);
    bar(K, at(T, -0.6, 6, 0), at(T, -5, 10, 0), 0.3, [60, 60, 62], 0);
  };
  // an air compressor standing in a corner: a vertical tank, the motor and pump on a shelf on it, a gauge
  const compressor = (K, x, z) => {
    turn(K, x, 0.3, z, [[0, 0], [3, 0.4], [3, 20], [2.2, 21.4], [0, 21.8]], 14, [200, 60, 40], 0);
    box(K, x - 3.4, 21.6, z - 3, x + 3.4, 22.2, z + 3, [60, 62, 64]); rod(K, [x - 2, 24, z - 2.6], [x - 2, 24, z + 2.6], 1.6, 10, [60, 70, 66], 0, true);
    box(K, x + 0.4, 22.2, z - 2, x + 3, 27, z + 2, [70, 72, 74]); box(K, x - 0.4, 22.2, z - 3, x + 0.4, 26.6, z + 3, [190, 160, 40]);
    lathe(K, [x - 3.1, 14, z], [-1, 0, 0], [[1.0, 0], [1.0, 0.4], [0, 0.45]], 10, [230, 230, 224], 0);
    pipe(K, [[x, 10, z - 3], [x, 10, z - 6], [x, 34, z - 6]], 0.3, 4, [150, 120, 60], 0);
  };
  // a floor jack, a creeper and jack stands, by the partition
  const jacks = K => {
    const T = fr(26, 0.3, -21, PI / 2);
    tbox(K, T, -2, 0.8, -1.6, 6, 3, 1.6, C.red); for (const [p, q] of [[-1.4, -1.8], [-1.4, 1.8], [5.4, -1.8], [5.4, 1.8]]) turn(K, ...at(T, p, 0, q), [[0, 0], [0.8, 0], [0.8, 1.4], [0, 1.4]], 8, C.black, 0);
    rod(K, at(T, 5, 3.4, 0), at(T, 8, 4, 0), 0.9, 10, [60, 60, 62], 0, true); rod(K, at(T, -2, 2.4, 0), at(T, -12, 9, 0), 0.4, 6, C.red, 0);
    const T2 = fr(24, 0.3, 16, PI / 2);
    tbox(K, T2, -9, 1.4, -2.6, 9, 2.2, 2.6, [150, 40, 34]); tbox(K, T2, 6, 2.2, -2.4, 9, 3.2, 2.4, [40, 40, 42]);
    for (const [p, q] of [[-8, -2], [-8, 2], [0, -2], [0, 2], [8, -2], [8, 2]]) turn(K, ...at(T2, p, 0.3, q), [[0, 0], [0.55, 0], [0.55, 1.1], [0, 1.1]], 6, C.black, 0);
    for (const [x, z] of [[31, 10], [31, 15]]) { for (let k = 0; k < 3; k++) { const a = k / 3 * 2 * PI; bar(K, [x + Math.cos(a) * 2.4, 0.3, z + Math.sin(a) * 2.4], [x, 7, z], 0.25, C.red, 0); } rod(K, [x, 6, z], [x, 9.6, z], 0.55, 8, [90, 90, 92], 0); box(K, x - 1, 9.6, z - 0.5, x + 1, 10.2, z + 0.5, [90, 90, 92]); }
  };
  // a parts washer: a tub on legs with its lid up and a tap
  const washer = (K, x, z) => {
    box(K, x - 4, 9, z - 6, x + 4, 13, z + 6, [180, 40, 34]); for (const [a, b] of [[-3.4, -5.4], [-3.4, 5.4], [3.4, -5.4], [3.4, 5.4]]) box(K, x + a - 0.4, 0.3, z + b - 0.4, x + a + 0.4, 9, z + b + 0.4, [60, 62, 64]);
    box(K, x - 3.6, 12.4, z - 5.6, x + 3.6, 12.6, z + 5.6, [60, 70, 66]);
    tbox(K, fr(x - 4, 13, z, 0), -0.3, 0, -6, 0.3, 8, 6, [190, 46, 40]);
    pipe(K, [[x - 3, 13, z + 3], [x - 3, 17, z + 3], [x - 1, 17, z + 3], [x - 1, 14.6, z + 3]], 0.3, 4, [150, 152, 154], 0);
  };
  // a cardboard box
  const carton = (K, x, z, w, h, d) => { box(K, x - w / 2, 0.3, z - d / 2, x + w / 2, 0.3 + h, z + d / 2, [176, 140, 96]); box(K, x - w / 2 - 0.02, h * 0.45, z - 0.6, x + w / 2 + 0.02, h * 0.55, z + 0.6, [200, 180, 140]); };

  // a ceiling fan hung from the deck: its down-rod, the motor's bronze housing, four walnut blades on irons and a
  // frosted light under it
  const fan = (K, x, z, y, a0) => {
    rod(K, [x, yD(z), z], [x, y + 2.6, z], 0.3, 6, C.bronzeL, 0);
    turn(K, x, yD(z) - 1.4, z, [[0, 0], [1.4, 0.2], [1.4, 1.4]], 10, C.bronzeL, 0);
    turn(K, x, y, z, [[0, -1.2], [1.6, -1.0], [2.0, 0], [1.8, 1.4], [0.6, 2.4], [0.3, 2.6]], 14, C.bronzeL, 0);
    turn(K, x, y - 3.4, z, [[0, 0], [1.2, 0.4], [1.5, 1.4], [1.4, 2.2]], 12, [250, 236, 206], 16);
    for (let k = 0; k < 4; k++) {
      const a = a0 + k / 4 * 2 * PI, T = fr(x, y, z, a);
      tbox(K, T, 1.6, -0.25, -0.35, 4.2, 0.15, 0.35, C.bronzeL, 0);
      flat(K, T, [[3.6, -1.3], [12.4, -1.7], [13.2, -0.9], [13.2, 0.9], [12.4, 1.7], [3.6, 1.3]], 0.1, C.walnut);
    }
  };
  // a glass display case (a vitrine): an oak cabinet, glass on oak corner posts, and on show inside: hood mascots
  // on little stands, a model of a roadster, a silver cup
  const vitrine = (K, x0, z0, x1, z1) => {
    box(K, x0, 0.3, z0, x1, 10, z1, C.walnut); box(K, x0 - 0.3, 10, z0 - 0.3, x1 + 0.3, 10.6, z1 + 0.3, C.oak);
    for (const [a, b] of [[x0, z0], [x0, z1], [x1, z0], [x1, z1]]) box(K, a - 0.4, 10.6, b - 0.4, a + 0.4, 21.4, b + 0.4, C.oak);
    box(K, x0 - 0.3, 21.4, z0 - 0.3, x1 + 0.3, 22, z1 + 0.3, C.oak);
    for (const [a, b, c, d, w] of [[x0, z0, x1, z0, [0, 0, -1]], [x0, z1, x1, z1, [0, 0, 1]], [x0, z0, x0, z1, [-1, 0, 0]], [x1, z0, x1, z1, [1, 0, 0]]]) q4(K, [a, 10.6, b], [c, 10.6, d], [c, 21.4, d], [a, 21.4, b], w, [190, 214, 220], 20);
    q4(K, [x0, 21.38, z0], [x1, 21.38, z0], [x1, 21.38, z1], [x0, 21.38, z1], [0, 1, 0], [190, 214, 220], 20);
    box(K, x0 + 0.4, 10.6, z0 + 0.4, x1 - 0.4, 10.8, z1 - 0.4, C.burg);
    const xm = (x0 + x1) / 2, n = 3;
    for (let k = 0; k < n; k++) {
      const z = z0 + (z1 - z0) * (k + 0.5) / n;
      box(K, xm - 1, 10.8, z - 1, xm + 1, 12.4, z + 1, [30, 30, 32]);
      // a winged figure leaning into the wind, a chrome bird, a running greyhound: blobs and blades of chrome
      ball(K, [xm, 13.6, z], 0.5, 1.2, 0.5, C.chrome); ball(K, [xm + 0.4, 15, z], 0.45, 0.45, 0.45, C.chrome);
      for (const s of [-1, 1]) t3(K, [xm - 0.2, 14.4, z], [xm - 2.4, 16.4, z + s * 0.9], [xm - 1.6, 13.4, z + s * 0.4], [0, 0.4, s], k === 1 ? C.gold : C.chrome, 0);
    }
    toyCar(K, fr(xm - 2.2, 10.8, z1 - 3.2, PI / 2), [30, 60, 120]);
    turn(K, xm + 2.4, 10.8, z1 - 2.2, [[0.5, 0], [0.5, 0.2], [0.15, 0.4], [0.15, 1], [0.8, 1.5], [0.9, 2.4], [0, 2.4]], 12, [214, 214, 220], 0);
    for (const s2 of [-1, 1]) ring(K, [xm + 2.4 + s2 * 0.9, 12.4, z1 - 2.2], [0, 0, 1], 0.35, 0.08, 8, [214, 214, 220], 0, 3);
  };
  // a little scale model of a roadster (for the vitrine): a body, a hood, a cabin, fenders, wheels
  const toyCar = (K, T, col) => {
    tbox(K, T, -2.4, 0.5, -0.8, 2.4, 1.3, 0.8, col); tbox(K, T, 0.6, 1.3, -0.6, 2.2, 1.7, 0.6, col); tbox(K, T, -1.4, 1.3, -0.75, 0.2, 2.1, 0.75, [24, 24, 26]);
    tbox(K, T, 2.2, 0.6, -0.65, 2.4, 1.8, 0.65, C.chrome);
    for (const s of [-1, 1]) { tbox(K, T, -2.2, 0.9, s * 0.8, 2.2, 1.0, s * 1.05, [24, 24, 26]); for (const x of [-1.5, 1.5]) lathe(K, at(T, x, 0.5, s * 0.85), dr(T, 0, 0, s), [[0, -0.2], [0.5, -0.2], [0.5, 0.2], [0, 0.2]], 8, [24, 24, 26], 0); }
  };
  // the street clock by the drive: a fluted iron column and a round two-faced clock head
  const postClock = (K, x, z) => {
    turn(K, x, 0, z, [[3.0, 0], [3.0, 1.2], [2.2, 2.0], [1.8, 4.2], [1.3, 5], [1.0, 24], [1.6, 24.6], [1.6, 25.4], [0.9, 26]], 12, [30, 40, 34], PL);
    lathe(K, [x, 30, z - 1.6], [0, 0, 1], [[0, 0], [4.6, 0], [4.6, 3.2], [0, 3.2]], 20, [30, 40, 34], PL);
    for (const s of [-1, 1]) {
      const f = { k: 'z', p: z + (s > 0 ? 1.6 : -1.6), s };
      lathe(K, fp(f, x, 30, 0), [0, 0, s], [[4.0, 0], [0, 0.05]], 20, [242, 236, 220], 16);
      ring(K, fp(f, x, 30, 0.2), [0, 0, s], 4.2, 0.35, 20, C.gold, PL, 4);
      const R = fR(f), P = (a, r, d) => { const c = fp(f, x, 30, d); return [c[0] + R[0] * Math.cos(a) * r, c[1] + Math.sin(a) * r, c[2]]; };
      for (let k = 0; k < 12; k++) { const a = k / 12 * 2 * PI; bar(K, P(a, 3.0, 0.15), P(a, 3.6, 0.15), k % 3 ? 0.1 : 0.18, [30, 30, 32], PL); }
      bar(K, P(1.0, 0, 0.3), P(1.0, 1.8, 0.3), 0.16, [20, 20, 22], PL); bar(K, P(2.6, 0, 0.35), P(2.6, 2.8, 0.35), 0.1, [20, 20, 22], PL);
    }
    turn(K, x, 34.6, z, [[1.2, 0], [0.6, 1.0], [1.0, 1.8], [0, 3.0]], 10, C.gold, PL);
  };
  // a sandwich board on the walk: two boards leaning together, OPEN on both faces
  const aFrame = (K, x, z) => {
    for (const s of [-1, 1]) {
      const zb = z + s * 3.2, zt = z + s * 0.4, w = [0, 0.3, s];
      q4(K, [x - 3, 0, zb], [x + 3, 0, zb], [x + 3, 11, zt], [x - 3, 11, zt], w, [40, 46, 42], PL);
      q4(K, [x - 3, 0, zb], [x + 3, 0, zb], [x + 3, 11, zt], [x - 3, 11, zt], [0, 0.3, -s], [120, 84, 52], PL);
      letters(K, { k: 'z', p: z + s * 1.95, s }, 'OPEN', x, 5.2, 0, 2.4, 0.14, [240, 236, 220]);
    }
  };
  // a clearance bar hung across the bay's mouth on chains: yellow and black, CLEARANCE 12 FT on it
  const clearance = K => {
    const y = BAYH - 2.6, z = ZF + 1.2;
    for (let k = 0; k < 13; k++) { const a = BAY0 + 4 + k * 4.8, b = a + 4.8; rod(K, [a, y, z], [b, y, z], 0.8, 8, [0, 2, 10, 12].includes(k) ? C.black : [230, 190, 40], PL); }
    for (const x of [BAY0 + 6, BAY1 - 6]) for (let k = 0; k < 3; k++) ring(K, [x, BAYH - 0.3 - k * 0.7, z], k % 2 ? [1, 0, 0] : [0, 0, 1], 0.4, 0.1, 6, C.steel, PL, 3);
    letters(K, FACE.front, 'CLEARANCE 12 FT', BAYX, y - 0.55, 2.0, 1.1, 0.09, C.black);
  };
  // a drill press on its stand, a welding cart with its two bottles, an oil drain on wheels under a lift, a
  // tyre changer, a waste bin and a broom
  const shopGear = K => {
    turn(K, 125, 0.3, -26, [[3, 0], [3, 0.8], [0.7, 1.2], [0.7, 30], [0, 30]], 10, [70, 86, 80], 0);
    box(K, 121.4, 12, -28, 126, 12.8, -24, [70, 86, 80]); box(K, 121, 22, -28.4, 127, 28, -23.6, [80, 98, 90]);
    rod(K, [122, 22, -26], [122, 16.4, -26], 0.4, 6, C.chrome, 0); for (let k = 0; k < 3; k++) { const a = k / 3 * 2 * PI; bar(K, [126.6, 24, -26], [126.6, 24 + Math.cos(a) * 3, -26 + Math.sin(a) * 3], 0.15, C.chrome, 0); }
    const W = fr(30.5, 0.3, -28, 0);
    tbox(K, W, -2.4, 1.2, -2.4, 2.4, 2, 2.4, [60, 70, 80]); tbox(K, W, -2.2, 2, -1.8, 1, 9, 1.8, [70, 80, 90]);
    for (const s of [-1, 1]) { turn(K, ...at(W, 1.4, 2, s * 1.2), [[1.1, 0], [1.1, 15], [0.6, 16], [0.3, 17]], 10, s > 0 ? [40, 90, 60] : [200, 200, 196], 0); }
    for (const s of [-1, 1]) turn(K, ...at(W, -1.6, 0, s * 2.6), [[0, 0], [1.2, 0], [1.2, 0.6], [0, 0.6]], 8, C.black, 0);
    pipe(K, [at(W, -2, 8, 0), at(W, -4, 6, 1), at(W, -4.4, 2, 1.6), at(W, -3, 1.4, 3)], 0.3, 4, [200, 40, 34], 0);
    turn(K, 58, 0.3, -48, [[0, 0], [3.4, 0], [3.4, 4], [0, 4]], 12, [228, 186, 40], 0);
    turn(K, 58, 4, -48, [[0.4, 0], [0.4, 8], [2.8, 11], [3.0, 11.4]], 12, [228, 186, 40], 0);
    turn(K, 58, 15, -48, [[3.0, 0], [0.5, -3.2]], 12, [60, 60, 62], 0);
    box(K, 108, 0.3, 46, 116, 8, 54, [180, 34, 30]); turn(K, 112, 8, 50, [[4.2, 0], [4.2, 0.8], [0, 0.8]], 16, [60, 62, 64], 0);
    rod(K, [115.4, 8, 50], [115.4, 20, 50], 0.7, 8, [190, 192, 194], 0); bar(K, [115.4, 20, 50], [112, 20, 50], 0.5, [190, 192, 194], 0); bar(K, [112, 20, 50], [112, 10, 50], 0.4, [190, 192, 194], 0);
    turn(K, 27, 0.3, 46, [[0, 0], [2.4, 0], [2.6, 8], [2.8, 8.4], [0, 8.4]], 12, [70, 90, 80], 0);
    bar(K, [20, 0.4, 24], [19.4, 15, 24.6], 0.22, [150, 110, 70], 0); box(K, 19.6, 0.3, 22.6, 22.4, 2.4, 25.4, [150, 30, 30]);
  };
  // a trouble light on a cord reel hung from a truss: the reel, the cord, the caged lamp
  const troubleLight = (K, x, z, y) => {
    lathe(K, [x - 1, 70.4, z], [1, 0, 0], [[0, 0], [2, 0], [2, 2], [0, 2]], 12, [230, 190, 40], 0);
    rod(K, [x, 71.2, z], [x, 72.2, z], 0.3, 4, C.black, 0);
    pipe(K, [[x, 68.4, z], [x + 0.6, 50, z + 0.4], [x, y + 3, z]], 0.18, 4, [230, 190, 40], 0);
    turn(K, x, y, z, [[0.6, 0], [0.9, 0.8], [0.9, 2.4], [0.5, 3]], 8, [255, 236, 190], 16);
    for (let k = 0; k < 6; k++) { const a = k / 6 * 2 * PI; bar(K, [x + Math.cos(a) * 1.0, y, z + Math.sin(a) * 1.0], [x + Math.cos(a) * 1.0, y + 2.6, z + Math.sin(a) * 1.0], 0.08, C.black, 0); }
    rod(K, [x, y + 3, z], [x, y + 4.6, z], 0.5, 6, C.black, 0);
  };
  // a typewriter on a little stand
  const typewriter = (K, x, z) => {
    box(K, x - 3, 0.3, z - 2.4, x + 3, 8.6, z + 2.4, C.oak); for (const [a, b] of [[-2.6, -2], [-2.6, 2], [2.6, -2], [2.6, 2]]) box(K, x + a - 0.3, 0.3, z + b - 0.3, x + a + 0.3, 8.6, z + b + 0.3, C.walnut);
    box(K, x - 2.4, 8.6, z - 1.6, x + 2.4, 10.2, z + 1.8, [24, 24, 26]); rod(K, [x - 2.8, 11, z - 0.8], [x + 2.8, 11, z - 0.8], 0.7, 10, [24, 24, 26], 0, true);
    box(K, x - 1.6, 10.2, z - 1.4, x + 1.6, 13, z - 1.2, [240, 236, 226]);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 9; j++) ball(K, [x - 2 + j * 0.5, 10.3 + i * 0.25, z + 1.4 - i * 0.6], 0.18, 0.1, 0.18, [230, 226, 214]);
  };

  const inside = K => {
    floors(K); walls(K); partition(K); ceiling(K);
    // the showroom: the turntable, the pump, the lounge, palms, the sales desk, the office, the parts counter,
    // posters and the neon on the back wall, the clock, a stand of tyres, radiators, sconces, lights
    turntable(K);
    gasPump(K, -104, -28);
    lounge(K);
    palm(K, -76, 68, 1.1); palm(K, -30, 68, 1.1); palm(K, -84, -36, 0.9);
    salesDesk(K);
    office(K);
    parts(K);
    tyreStand(K, -4, 62);
    vitrine(K, -124, -6, -116, 8);
    for (const [x, z, a] of [[-69, 30, 0.3], [-17, 30, 0.9], [-69, -6, 0.5], [-17, -6, 0.1]]) fan(K, x, z, 54, a);
    typewriter(K, -100, -70);
    // a medallion set in the floor inside the doors: a brass ring round a black and cream star
    turn(K, AC[1], 0.3, 62, [[7.2, 0], [7.2, 0.1], [0, 0.1]], 32, C.tileW, 0); ring(K, [AC[1], 0.42, 62], [0, 1, 0], 6.6, 0.18, 32, C.bronzeL, 0, 4);
    for (let k = 0; k < 8; k++) { const a = k / 8 * 2 * PI, b = a + PI / 8, c2 = a - PI / 8; t3(K, [AC[1], 0.44, 62], [AC[1] + Math.cos(b) * 1.6, 0.44, 62 + Math.sin(b) * 1.6], [AC[1] + Math.cos(a) * 6, 0.44, 62 + Math.sin(a) * 6], [0, 1, 0], k % 2 ? C.tileB : C.burg, 0); t3(K, [AC[1], 0.44, 62], [AC[1] + Math.cos(a) * 6, 0.44, 62 + Math.sin(a) * 6], [AC[1] + Math.cos(c2) * 1.6, 0.44, 62 + Math.sin(c2) * 1.6], [0, 1, 0], k % 2 ? [60, 60, 64] : C.tileB, 0); }
    // a rack of brochures by the sales desk, and a key cabinet by the garage door
    { const T = fr(-28, 0.3, 40, -PI / 2); tbox(K, T, -3, 0, -1, 3, 1, 1, C.bronzeL); for (const s2 of [-1, 1]) tbox(K, T, s2 * 2.8 - 0.25, 1, -0.25, s2 * 2.8 + 0.25, 16, 0.25, C.bronzeL);
      for (let r = 0; r < 4; r++) { tbox(K, T, -2.8, 4 + r * 3, -0.9, 2.8, 4.3 + r * 3, 0.9, C.bronzeL); for (let k = 0; k < 3; k++) tbox(K, T, -2.5 + k * 1.75, 4.3 + r * 3, -0.2, -1.0 + k * 1.75, 6.6 + r * 3, 0.5, [[220, 60, 60], [40, 80, 150], [240, 200, 80], [30, 120, 90], [250, 240, 220]][(r + k) % 5]); } }
    { const f = FACE.partS; fbox(K, f, -33.4, -27.6, 14, 24, 0, 1.6, C.oak); fbox(K, f, -33, -28, 14.4, 23.6, 1.6, 1.7, [40, 30, 22]);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const u = -32.2 + i * 1.3, y = 21.8 - j * 3; bar(K, fp(f, u, y, 1.7), fp(f, u, y, 2.3), 0.07, C.bronzeL, 0); fbox(K, f, u - 0.3, u + 0.3, y - 1.6, y - 0.3, 2.0, 2.1, [[220, 60, 60], [240, 200, 80], [250, 240, 220]][(i + j) % 3]); } }
    const bi = FACE.backIn, li = FACE.leftIn;
    NEON3.text(K, 'MOTORCARS', { x: -57, y: 40.4, z: -ZI + 2.2, h: 7, col: C.neon, board: [26, 20, 28] });
    clock(K, bi, -57, 57.5, 4.6);
    poster(K, bi, -75, 12, 12, 18, 0); poster(K, bi, -51, 12, 12, 18, 3);
    poster(K, li, 30, 24, 13, 19, 1); poster(K, li, 4, 24, 13, 19, 2); poster(K, li, -22, 24, 13, 19, 4);
    poster(K, FACE.partS, 52, 50, 12, 16, 3); poster(K, FACE.partS, -10, 50, 12, 16, 0);
    radiator(K, li, 44, 12); radiator(K, li, 30, 12);
    for (const z of [62, 16, -32]) sconce(K, li, z, 34);
    extinguisher(K, FACE.frontIn, -88);
    for (const x of [-108, -82, -56, -30, -4]) for (const z of [-26, 12, 48]) pendant(K, x, z, 44, 1.5, [40, 60, 52]);
    // spotlights on the trusses' ties, aimed at the turntable
    for (const x of [-76.833, -29.167]) for (const z of [-24, 20]) { const o = [x, 70.2, z], aim = nrm(sub([TURN.x, 6, TURN.z], o)); rod(K, [x, 71.2, z], o, 0.2, 4, C.black, 0); lathe(K, o, aim, [[0, -2.4], [1.1, -2.4], [1.3, 0], [1.3, 0.4]], 10, C.black, 0); lathe(K, o, aim, [[1.15, 0.38], [0, 0.42]], 10, [255, 240, 210], 16); }
    // the garage: lifts (a roadster being restored up on one), its wheels against the wall, tyre racks, the
    // workbench, tool chests, the hoist, the compressor, drums, hose reels, extinguishers, jacks, a washer, a
    // clock and posters, the high-bay lamps
    lift(K, 50, true); lift(K, 100, false);
    roadster(K, fr(50, 17.1, -54, 0), { body: [136, 140, 136], fender: [126, 130, 126], seat: [90, 60, 40], bare: true });
    for (let k = 0; k < 4; k++) wireWheel(K, fr(58 + k * 2.6, 0.3, -73, PI / 2 + 0.1), 0, 3.62, 0, 1, true);
    tyreRack(K, XI - 0.6, 40, 64, 3, 1); tyreRack(K, XP1 + 0.6, 30, 56, 2, -1);
    workbench(K);
    toolChest(K, XI - 4, -11, PI / 2); toolChest(K, XP1 + 4.4, -70, -PI / 2, [40, 80, 140]);
    hoist(K, 112, -22, -PI / 2);
    compressor(K, 124.4, -72);
    drum(K, 23, 70, C.blue); drum(K, 29.4, 71, C.red); drum(K, 23.6, 63.6, [60, 90, 70]);
    hoseReel(K, FACE.partG, 66, 30, C.red); hoseReel(K, FACE.rightIn, 70, 30, [230, 180, 40]);
    extinguisher(K, FACE.partG, -30); extinguisher(K, FACE.rightIn, 37); extinguisher(K, FACE.backIn, 74);
    jacks(K); washer(K, 24, -2); shopGear(K);
    // an old oil company's sign, painted long ago on the garage's brick, faded
    { const f = FACE.rightIn; fbox(K, f, -36, 36, 63, 73.6, 0, 0.06, [134, 76, 58]); painted(K, f, 'MOUND CITY OIL', 0, 66.6, 5, 0.85, [216, 200, 168], 0.18); painted(K, f, 'MOTOR OIL  GREASE  TIRES', 0, 63.8, 2, 0.4, [216, 200, 168], 0.18); }
    // the shop's air line along the partition, with a drop, a regulator and a coupler every so far
    { const f = FACE.partG, y = 33; rod(K, fp(f, -76, y, 1.4), fp(f, 74, y, 1.4), 0.45, 6, [60, 110, 70], 0);
      for (const u of [-70, -20, 26, 58]) { rod(K, fp(f, u, y, 1.4), fp(f, u, 16, 1.4), 0.35, 6, [60, 110, 70], 0); lathe(K, fp(f, u, 18, 1.4), [0, 1, 0], [[0, 0], [0.9, 0.2], [0.9, 2], [0, 2.2]], 8, [200, 200, 196], 0); rod(K, fp(f, u, 16, 1.4), fp(f, u, 14, 2.4), 0.3, 6, C.chrome, 0); }
      for (let u = -70; u < 74; u += 12) fbox(K, f, u - 0.3, u + 0.3, y - 1, y + 0.8, 0, 1.6, [60, 64, 66]); }
    // the breaker panel and its conduits on the garage's back wall
    { const f = FACE.backIn; fbox(K, f, 116, 124, 20, 32, 0, 2, [130, 134, 132]); fbox(K, f, 116.4, 123.6, 20.4, 31.6, 2, 2.1, [120, 124, 122]); fbox(K, f, 122.4, 123, 25, 27, 2.1, 2.5, C.chrome);
      for (const u of [117.5, 120, 122.5]) rod(K, fp(f, u, 32, 1), fp(f, u, 70, 1), 0.3, 6, [150, 152, 150], 0); }
    troubleLight(K, 69, -46, 26); troubleLight(K, 24, -58, 30);
    for (let k = 0; k < 3; k++) carton(K, 120 - k * 6, 72 - rnd(k, 5) * 3, 5, 4 + k, 5);
    clock(K, FACE.backIn, 112, 53, 3.4);
    poster(K, FACE.rightIn, 31, 38, 10, 14, 2); poster(K, FACE.backIn, 112, 30, 11, 16, 1);
    { const f = FACE.backIn; fbox(K, f, 30, 54, 60, 65, 0, 0.4, [190, 30, 30]); letters(K, f, 'SAFETY FIRST', 42, 61.3, 0.4, 2.6, 0.18, [250, 246, 236], 0); }
    for (const x of [44, 94]) for (const z of [-54, -10, 36]) pendant(K, x, z, 50, 2.0, [60, 70, 66]);
    for (const z of [-10, 36]) pendant(K, BAYX, z, 50, 2.0, [60, 70, 66]);
  };

  return { shell, inside, TURN, C, HF };
})();

// the store's numbers (see the long comment at the top of 08dd_dealers.js)
DEALER.DEF.midtown = {
  name: 'Automotive Row Motorcars', neon: 'MOTORCARS', tag: 'MIDTOWN', col: '#ff3fa4', at: [0.765, 0.382], main: false, reach: 1400,
  w: 264, d: 160, lot: 70, H: 80, wall: '#964834', roof: '#5c5854',
  bay: { x: 69, w: 70, d: 112, h: 36 }, door: { x: -53 }, turn: { x: -58, z: -2, r: 30, y: 2 }, cam: [-46, 25, 68], fov: 48,
  pylon: [-104, 141], feature: 'classic',
  // what is solid: the outside walls with the bay left open, the partition between the garage and the showroom,
  // the tyre rack and the workbench along the garage's walls
  walls: [[-132, 80, 34, 80, 96], [104, 80, 132, 80, 96], [132, 80, 132, -80, 96], [132, -80, -132, -80, 84], [-132, -80, -132, 80, 96],
    [17, 76.5, 17, -76.5, 72], [124, 40, 124, 64, 24], [124, -2, 124, 34, 12]],
  // the pylon's piers, the podium, the lamp posts, flagpoles, planters and bollards, the lifts' posts, the hoist and
  // the tool chests
  posts: [[-118, 141, 4.5, 24], [-90, 141, 4.5, 24], [-106, 110, 20.5, 14], [-40, 146, 2.6, 37], [26, 146, 2.6, 37], [130, 98, 1.6, 62], [130, 118, 1.6, 62], [130, 138, 1.6, 62],
    [-76.833, 85, 4, 12], [-29.167, 85, 4, 12], [116, 85, 4, 12], [27, 85, 4, 12],
    [6, 146, 3, 35], [-127, 147, 2.4, 11], [-124, 92.6, 1.9, 9], [-105, 92.6, 1.9, 9], [-86, 92.6, 1.9, 9], [-67, 92.6, 1.9, 9], [-29, 92.6, 1.9, 9], [-10, 92.6, 1.9, 9], [9, 92.6, 1.9, 9],
    [50, -37.5, 3, 42], [50, -70.5, 3, 42], [100, -37.5, 3, 42], [100, -70.5, 3, 42], [112, -22, 6, 26], [124.5, -11, 6, 22]],
  slots: [[-59, 117, 0.87, 'sports'], [-11, 117, 0.87, 'muscle'], [117, 117, Math.PI / 2, 'luxury']],
  room: [1.0, 0.93, 0.82, 0.42],
  lights: [[-58, 56, -2, 150, [1.15, 1.02, 0.86]], [-90, 44, 50, 120, [1.1, 0.96, 0.8]], [-20, 40, -50, 100, [1.1, 0.98, 0.84]], [-107, 26, -60, 60, [1.1, 0.92, 0.7]],
    [69, 56, 30, 140, [0.96, 1.0, 1.06]], [74, 54, -54, 130, [0.96, 1.0, 1.06]], [118, 30, 16, 70, [1.0, 0.98, 0.94]], [-63, 46, -70, 60, [1.2, 0.5, 0.8]]],
  shell: K => MTW.shell(K), inside: K => MTW.inside(K),
};
