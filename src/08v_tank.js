// ---------- the cheat tank: a General Dynamics M1A2 Abrams (SEP), in desert tan ----------
// What this file gives the rest of the game:
//   buildTankMesh()   the tank, uploaded (car type 'tank', MESH.cars.tank). Nose along +x, y up, z to the right; the
//                     tracks rest on y = 0. About 66 units long over the hull, 82 with the gun forward, 31 wide.
//                     Material 4 (the paint, uPaint) is the CARC tan; everything else is plain colours. Its parts
//                     move in the shader (VS_MESH in 08_gl.js): the turret is part kind 2 (turned by uRotor about
//                     the turret ring), the gun and its mantlet kind 10 (tipped up by uGun.x about the trunnions,
//                     slid back by uGun.y in recoil, and turned with the turret), every wheel on the tracks kind 11
//                     (rolled by uTrk as far as its own track has run), and the track shoes are material 18 (their
//                     pattern slides along with uTrk too, so the tracks look as if they move).
//   STL_M1            the measurements other files need, in game units (STL_M1.U): where the turret ring and the
//                     trunnions are, how long the gun is, the tracks' spacing and the wheels' radius; muzzle(c) gives
//                     the muzzle's point in the world for a tank car c; anim(c, dt) works out its turret, gun and
//                     track uniforms each frame (drawCars sets them); show() is the photo tool's helper.
// Inside STL_M1 the tank is modelled in metres at its real size (hull 7.92 m long and 3.66 m wide over the skirts,
// 2.44 m to the turret roof, 9.83 m long with the gun forward), x forward from the middle of the hull, y up from
// the ground, z to the right. finish() scales it to game units at the end (K, the same scale as the F/A-18 and the
// airliners). Solids are faceted (flat faces, like the real armour); round things (wheels, the gun) are smooth.
const STL_M1 = (() => {
  const K = 2.55 / 0.3048;   // game units to a metre
  const D2R = Math.PI / 180;
  // ---------- the measurements (metres) ----------
  const HX = 3.96;           // half the hull's length
  const DECK = 1.62;         // the deck's height
  const SPB = 1.14;          // the bottom of the upper hull, over the tracks
  const BELLY = 0.50;        // the belly between the tracks (ground clearance)
  const HWU = 1.74;          // half the upper hull's width
  const HWL = 1.06;          // half the lower hull's width (between the tracks)
  const TZ = 1.42, TW = 0.635, TT = 0.08;   // the tracks: middle of each, width, thickness
  const XT = 0.05;           // the turret ring's middle along the hull
  const TB = 1.68;           // the turret's underside
  const ROOF = 2.36;         // the turret roof
  const TRN = [1.20, 2.02];  // the gun's trunnions (x along the hull, height): the gun tips up about this
  const MUZ = 5.87;          // the muzzle, with the gun straight ahead (x along the hull)
  const RW = 0.315;          // road wheel radius
  const PITCH = 1.62 / K;    // one track shoe's length (the pattern in FS_MESH, material 18, repeats every 1.62 units)
  const WX = [2.30, 1.53, 0.76, -0.01, -0.78, -1.55, -2.32];   // the seven road wheels on each side
  const WY = RW + TT;        // their axles' height
  const IDL = { x: 3.20, y: 0.64, r: 0.31 };   // the idler at the front
  const SPR = { x: -3.38, y: 0.68, r: 0.34 };  // the drive sprocket at the back (radius to the track's inside)
  const ROL = [{ x: 1.15, y: 0.90, r: 0.11 }, { x: -1.40, y: 0.90, r: 0.11 }];   // the return rollers
  const GLX = 2.30, GLY = (x) => DECK - (x - GLX) * (0.32 / 1.65);   // the glacis: from the deck at x 2.30 down to the nose
  // ---------- the colours ----------
  const C = {
    paint: [194, 171, 128], tanD: [158, 140, 104], tanDD: [128, 113, 84], dust: [168, 152, 118],
    rubber: [36, 35, 34], shoe: [74, 71, 66], steel: [86, 84, 80], dark: [30, 30, 30], black: [24, 24, 23], grille: [44, 42, 38],
    glass: [26, 34, 40], olive: [92, 90, 62], khaki: [150, 138, 100], green: [70, 78, 56], orange: [226, 112, 44],
    white: [214, 210, 196], gun: [40, 40, 41], red: [160, 30, 24], amber: [210, 140, 40],
  };
  const P4 = [255, 255, 255]; // (the paint: the shader uses uPaint for material 4, whatever this says)
  let flat = false; // (in the photo tool's showroom: the paint is drawn in its real colour)

  // ---------- small maths ----------
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const centroid = pts => { const c = [0, 0, 0]; for (const p of pts) { c[0] += p[0]; c[1] += p[1]; c[2] += p[2]; } return mul(c, 1 / pts.length); };
  // a polygon's normal (Newell's method: right for any flat or nearly flat polygon, whichever way it winds)
  const newell = pts => {
    let x = 0, y = 0, z = 0;
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; x += (a[1] - b[1]) * (a[2] + b[2]); y += (a[2] - b[2]) * (a[0] + b[0]); z += (a[0] - b[0]) * (a[1] + b[1]); }
    return norm([x, y, z]);
  };
  const mirZ = p => [p[0], p[1], -p[2]];

  // ---------- writing geometry ----------
  // Everything written goes into mb with the current part (part kind rk and its aux numbers: a pivot, a radius)
  let mb = null, PK = 0, PA = [0, 0, 0, 0];
  const part = (rk, aux) => { PK = rk || 0; PA = aux || [0, 0, 0, 0]; };
  const V = (p, n, col, mat, u, v) => {
    if (flat && mat === 4) { col = C.paint; mat = 0; }
    return mb.v(p[0], p[1], p[2], n[0], n[1], n[2], col, mat || 0, u || 0, v || 0, PA[0], PA[1], PA[2], PA[3], PK);
  };
  // a flat polygon, its points in order round it, fanned from its middle (so a star shape works too); it faces
  // the way its points wind (counter-clockwise seen from the front), or along dir if dir is given
  const poly = (pts, col, mat, dir) => {
    let n = newell(pts);
    if (dir && dot(n, dir) < 0) { pts = pts.slice().reverse(); n = mul(n, -1); }
    const k0 = mb.n;
    if (pts.length <= 4) {
      for (const p of pts) V(p, n, col, mat);
      mb.i3(k0, k0 + 1, k0 + 2); if (pts.length === 4) mb.i3(k0, k0 + 2, k0 + 3);
      return;
    }
    V(centroid(pts), n, col, mat);
    for (const p of pts) V(p, n, col, mat);
    const m = pts.length;
    for (let i = 0; i < m; i++) mb.i3(k0, k0 + 1 + i, k0 + 1 + (i + 1) % m);
  };
  // a quad that faces dir (both windings worked out for you)
  const quad = (a, b, c, d, col, mat, dir) => poly([a, b, c, d], col, mat, dir);
  // a solid from a stack of rings: every ring has the same number of points, going round the same way; neighbouring
  // rings are joined by flat faces and the first and last rings are capped. col(j, i) can colour each side face
  // ([colour, material]); skip(j, i) leaves a face out (one hidden against another solid); o.cap0 / o.cap1 false
  // leave a cap off. The faces are turned outward from how the first ring winds relative to the second.
  const solid = (rings, col, mat, o) => {
    o = o || {};
    const nj = rings.length, ni = rings[0].length;
    const c0 = centroid(rings[0]), c1 = centroid(rings[1]), out0 = dot(newell(rings[0]), sub(c1, c0)) > 0;
    const look = typeof col === 'function' ? col : () => [col, mat];
    for (let j = 0; j < nj - 1; j++) for (let i = 0; i < ni; i++) {
      if (o.skip && o.skip(j, i)) continue;
      const i1 = (i + 1) % ni, a = rings[j][i], b = rings[j][i1], c = rings[j + 1][i1], d = rings[j + 1][i], L = look(j, i);
      if (!L) continue;
      if (out0) poly([a, b, c, d], L[0], L[1]); else poly([d, c, b, a], L[0], L[1]);
    }
    const capL = o.capCol ? o.capCol : look(-1, -1) || [col, mat];
    if (o.cap0 !== false) poly(rings[0], capL[0], capL[1], sub(c0, c1));
    if (o.cap1 !== false) { const cl = centroid(rings[nj - 1]), cp = centroid(rings[nj - 2]); poly(rings[nj - 1], capL[0], capL[1], sub(cl, cp)); }
  };
  // a box between two corners, and one with its edges cut off by ch (chamfered, like armour plate)
  const box = (x0, y0, z0, x1, y1, z1, col, mat, o) => {
    const R = y => [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]];
    solid([R(y0), R(y1)], col, mat, o);
  };
  const cbox = (x0, y0, z0, x1, y1, z1, ch, col, mat) => {
    ch = Math.min(ch, (x1 - x0) / 2.2, (y1 - y0) / 2.2, (z1 - z0) / 2.2);
    const R = (y, c) => [[x0 + c, y, z0], [x1 - c, y, z0], [x1, y, z0 + c], [x1, y, z1 - c], [x1 - c, y, z1], [x0 + c, y, z1], [x0, y, z1 - c], [x0, y, z0 + c]];
    const Ri = (y, c) => [[x0 + c + ch, y, z0 + ch], [x1 - c - ch, y, z0 + ch], [x1 - ch, y, z0 + c + ch], [x1 - ch, y, z1 - c - ch], [x1 - c - ch, y, z1 - ch], [x0 + c + ch, y, z1 - ch], [x0 + ch, y, z1 - c - ch], [x0 + ch, y, z0 + c + ch]];
    solid([Ri(y0, 0), R(y0 + ch, ch), R(y1 - ch, ch), Ri(y1, 0)], col, mat);
  };
  // a prism: a flat outline (x, y points) pushed out across z from z0 to z1
  const extrudeZ = (pr, z0, z1, col, mat, o) => solid([pr.map(p => [p[0], p[1], z0]), pr.map(p => [p[0], p[1], z1])], col, mat, o);
  // a frame round an axis: two directions square to it
  const frame = ax => { const T = norm(ax), up = Math.abs(T[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], U = norm(cross(T, up)), W = cross(U, T); return [T, U, W]; };
  // a lathe: something round about the axis from o along ax, its outline given as [distance along, radius] pairs
  // from one end to the other. Each piece of the outline is its own band, so the outline's corners stay crisp while
  // it is smooth all the way round. col(k) colours piece k ([colour, material]); n points round; ph turns it.
  const lathe = (o, ax, prof, n, col, ph) => {
    const [T, U, W] = frame(ax), look = typeof col === 'function' ? col : () => col;
    for (let k = 0; k + 1 < prof.length; k++) {
      const [t0, r0] = prof[k], [t1, r1] = prof[k + 1];
      if (r0 < 1e-5 && r1 < 1e-5) continue;
      const L = look(k); if (!L) continue;
      // (the outline's normal in the plane of the axis: out from the axis along a side, along the axis on a face)
      const dt = t1 - t0, dr = r1 - r0, l = Math.hypot(dt, dr) || 1, nt = -dr / l, nr = dt / l;
      const k0 = mb.n;
      for (let i = 0; i <= n; i++) {
        const a = (ph || 0) + i / n * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), R = add(mul(U, ca), mul(W, sa));
        const nn = norm(add(mul(T, nt), mul(R, nr)));
        V(add(o, add(mul(T, t0), mul(R, r0))), nn, L[0], L[1]);
        V(add(o, add(mul(T, t1), mul(R, r1))), nn, L[0], L[1]);
      }
      // (wound so the side the normal points to is the front)
      for (let i = 0; i < n; i++) { const a = k0 + i * 2; if (r0 > 1e-5) mb.i3(a, a + 1, a + 2); if (r1 > 1e-5) mb.i3(a + 1, a + 3, a + 2); }
    }
  };
  // a round bar from a to b (radius r, n sides), with flat ends
  const rod = (a, b, r, col, mat, n, r1) => {
    const ax = sub(b, a), L = Math.hypot(ax[0], ax[1], ax[2]);
    lathe(a, ax, [[0, 0], [0, r], [L, r1 === undefined ? r : r1], [L, 0]], n || 8, [col, mat || 0]);
  };
  // a bent bar through points (rails, handles)
  const bar = (pts, r, col, mat, n) => { for (let k = 0; k + 1 < pts.length; k++) rod(pts[k], pts[k + 1], r, col, mat, n || 6); };
  // a flat box lying on a plane: origin o, along u, across v, out of it n (unit vectors), sizes a, b, h
  const plate = (o, u, v, n, a0, a1, b0, b1, h0, h1, col, mat) => {
    const P = (a, b, h) => add(o, add(mul(u, a), add(mul(v, b), mul(n, h))));
    solid([[P(a0, b0, h0), P(a1, b0, h0), P(a1, b1, h0), P(a0, b1, h0)], [P(a0, b0, h1), P(a1, b0, h1), P(a1, b1, h1), P(a0, b1, h1)]], col, mat);
  };
  // a decal: a flat patch a hair off a surface (o, u, v as in plate), facing n
  const decal = (o, u, v, n, a0, a1, b0, b1, col, mat, off) => {
    const P = (a, b) => add(o, add(mul(u, a), add(mul(v, b), mul(n, off || 0.006))));
    quad(P(a0, b0), P(a1, b0), P(a1, b1), P(a0, b1), col, mat, n);
  };
  // stencilled lettering, in a little 3 by 5 font: the cells of each letter are separate blocks, like a stencil
  const FONT = {
    0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001',
    5: '111100111001111', 6: '111100111101111', 7: '111001001001001', 8: '111101111101111', 9: '111101111001111',
    A: '010101111101101', B: '110101110101110', C: '011100100100011', '-': '000000111000000',
  };
  const stencil = (txt, o, u, v, n, h, col) => {
    const cell = h / 5;
    let x = 0;
    for (const ch of txt) {
      const g = FONT[ch];
      if (g) for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) if (g[r * 3 + c] === '1') decal(o, u, v, n, x + c * cell + cell * 0.08, x + (c + 1) * cell - cell * 0.08, h - (r + 1) * cell + cell * 0.08, h - r * cell - cell * 0.08, col, 0);
      x += cell * 4;
    }
  };

  // ---------- the hull ----------
  const hull = () => {
    part(0);
    // the upper hull over the tracks, full width: its sides, the long shallow glacis, the deck and the rear plate
    const UP = [[-HX, SPB], [3.90, SPB], [3.95, 1.30], [GLX, DECK], [-3.86, DECK], [-HX, 1.54]];
    extrudeZ(UP, -HWU, HWU, P4, 4);
    // the lower hull between the tracks: the steep lower front plate, the belly and the rear (its top is hidden)
    const LO = [[-3.80, SPB], [-3.80, 0.74], [-3.55, BELLY], [3.05, BELLY], [3.88, SPB]];
    extrudeZ(LO, -HWL, HWL, P4, 4, { skip: (j, i) => i === 4 });
    // the glacis's frame: along it toward the nose, across, and out of it
    const gu = norm([1.65, -0.32, 0]), gv = [0, 0, 1], gn = norm([0.32, 1.65, 0]), G = x => [x, GLY(x), 0];
    // the driver's hatch on the glacis with its three periscopes looking forward over the nose
    const ho = G(2.66);
    plate(ho, gu, gv, gn, -0.27, 0.25, -0.36, 0.36, -0.03, 0.035, P4, 4);
    plate(ho, gu, gv, gn, -0.18, 0.16, -0.26, 0.26, 0.03, 0.05, P4, 4);
    plate(G(2.97), gu, gv, gn, -0.05, 0.07, -0.33, 0.33, -0.03, 0.085, C.tanD, 0);
    for (let k = -1; k <= 1; k++) decal(G(3.04), norm(add(mul(gn, 1), mul(gu, -0.15))), gv, gu, 0.025, 0.075, k * 0.21 - 0.08, k * 0.21 + 0.08, C.glass, 3, 0.004);
    // headlight clusters on the front corners, each in a sheet-steel guard
    for (const sd of [-1, 1]) {
      const o = G(3.52); o[2] = sd * 1.42;
      plate(o, gu, gv, gn, -0.10, 0.10, -0.12, 0.12, -0.02, 0.15, C.tanD, 0);
      decal(add(o, mul(gu, 0.10)), gn, gv, gu, 0.02, 0.12, -0.10, -0.01, C.white, 5, 0.004);
      decal(add(o, mul(gu, 0.10)), gn, gv, gu, 0.02, 0.12, 0.01, 0.10, C.amber, 5, 0.004);
      for (const s2 of [-1, 1]) plate(o, gu, gv, gn, -0.12, 0.16, s2 * 0.155 - 0.015, s2 * 0.155 + 0.015, -0.02, 0.19, P4, 4);
      plate(o, gu, gv, gn, 0.12, 0.16, -0.17, 0.17, 0.15, 0.19, P4, 4);
    }
    // two lifting eyes on the glacis and the tow eyes on the lower front plate
    for (const sd of [-1, 1]) {
      const o = G(2.42); o[2] = sd * 1.25;
      bar([add(o, [0.06, -0.02, 0]), add(o, [0.06, 0.05, 0]), add(o, [-0.06, 0.05, 0]), add(o, [-0.06, -0.02, 0])], 0.018, C.tanD, 0, 6);
      const pu = norm([0.83, 0.64, 0]), fo = [3.05 + 0.83 * 0.8, BELLY + 0.64 * 0.8, sd * 0.72], fn = norm([0.64, -0.83, 0]);
      plate(fo, pu, [0, 0, 1], fn, -0.07, 0.07, -0.09, 0.09, -0.02, 0.05, C.tanD, 0);
      bar([add(fo, add(mul(fn, 0.04), [0, 0, -0.07])), add(fo, add(mul(fn, 0.14), [0, 0, -0.06])), add(fo, add(mul(fn, 0.14), [0, 0, 0.06])), add(fo, add(mul(fn, 0.04), [0, 0, 0.07]))], 0.025, C.steel, 0, 6);
    }
    // the deck behind the turret: two fuel caps, then the engine grilles: dark louvres between slim bars, in frames
    for (const sd of [-1, 1]) {
      rod([-1.05, DECK - 0.02, sd * 1.32], [-1.05, DECK + 0.035, sd * 1.32], 0.10, C.tanD, 0, 12);
      for (const [x0, x1] of [[-1.25, -2.45], [-2.55, -3.74]]) {
        const z0 = sd * 0.16, z1 = sd * 1.36, zl = Math.min(z0, z1), zh = Math.max(z0, z1);
        quad([x0, DECK + 0.003, zl], [x1, DECK + 0.003, zl], [x1, DECK + 0.003, zh], [x0, DECK + 0.003, zh], C.grille, 0, [0, 1, 0]);
        for (let x = x0 - 0.06; x > x1 + 0.03; x -= 0.075) box(x - 0.022, DECK, zl + 0.03, x, DECK + 0.016, zh - 0.03, C.tanD, 0);
        box(x1, DECK, zl, x0, DECK + 0.022, zl + 0.04, P4, 4); box(x1, DECK, zh - 0.04, x0, DECK + 0.022, zh, P4, 4);
        box(x0 - 0.04, DECK, zl, x0, DECK + 0.022, zh, P4, 4); box(x1, DECK, zl, x1 + 0.04, DECK + 0.022, zh, P4, 4);
      }
    }
    // the rear plate: the big exhaust grille for the turbine with its louvres, the tail lights either side,
    // the infantry phone box, and the tow pintle and eyes low down
    const rx = -HX;
    quad([rx - 0.003, 1.20, -0.92], [rx - 0.003, 1.20, 0.92], [rx - 0.003, 1.50, 0.92], [rx - 0.003, 1.50, -0.92], C.black, 0, [-1, 0, 0]);
    for (let k = 0; k < 6; k++) { const y = 1.48 - k * 0.05; solid([[[rx, y, -0.90], [rx, y, 0.90], [rx, y - 0.012, 0.90], [rx, y - 0.012, -0.90]], [[rx - 0.045, y - 0.03, -0.90], [rx - 0.045, y - 0.03, 0.90], [rx - 0.045, y - 0.042, 0.90], [rx - 0.045, y - 0.042, -0.90]]], C.grille, 0); }
    box(rx - 0.05, 1.17, -0.96, rx + 0.01, 1.20, 0.96, P4, 4); box(rx - 0.05, 1.50, -0.96, rx + 0.01, 1.53, 0.96, P4, 4);
    box(rx - 0.05, 1.17, -0.96, rx + 0.01, 1.53, -0.92, P4, 4); box(rx - 0.05, 1.17, 0.92, rx + 0.01, 1.53, 0.96, P4, 4);
    box(rx - 0.05, 1.17, -0.02, rx + 0.01, 1.53, 0.02, P4, 4);
    for (const sd of [-1, 1]) {
      const zc = sd * 1.42;
      box(rx - 0.08, 1.30, zc - 0.13, rx + 0.01, 1.48, zc + 0.13, C.tanD, 0);
      decal([rx - 0.08, 1.33, zc], [0, 0, 1], [0, 1, 0], [-1, 0, 0], -0.10, -0.01, 0, 0.12, C.red, 6, 0.003);
      decal([rx - 0.08, 1.33, zc], [0, 0, 1], [0, 1, 0], [-1, 0, 0], 0.01, 0.10, 0, 0.12, C.red, 6, 0.003);
      bar([[rx + 0.01, 1.27, zc - 0.17], [rx - 0.12, 1.27, zc - 0.17], [rx - 0.12, 1.27, zc + 0.17], [rx + 0.01, 1.27, zc + 0.17]], 0.018, C.tanD, 0, 6);
      box(-3.80 - 0.06, 0.86, sd * 0.72 - 0.09, -3.80 + 0.01, 1.00, sd * 0.72 + 0.09, C.tanD, 0);
      bar([[-3.86, 0.88, sd * 0.72 - 0.06], [-3.95, 0.90, sd * 0.72 - 0.06], [-3.95, 0.90, sd * 0.72 + 0.06], [-3.86, 0.88, sd * 0.72 + 0.06]], 0.025, C.steel, 0, 6);
    }
    box(rx - 0.10, 1.22, 1.08, rx + 0.01, 1.42, 1.22, C.olive, 0);
    box(-3.80 - 0.10, 0.82, -0.12, -3.80 + 0.01, 1.02, 0.12, C.steel, 0);
    bar([[-3.90, 0.92, 0], [-4.02, 0.92, 0], [-4.02, 0.84, 0]], 0.03, C.steel, 0, 6);
  };

  // ---------- the skirts and fenders ----------
  // Heavy armoured panels over the front wheels (thicker, lower), lighter ones behind, and a short panel at the
  // back that leaves the sprocket showing. Each panel is its own slab with a thin gap to the next, which reads as
  // the panel line; the lowest strip of each is dustier. The fender runs along the top over all of them.
  const skirts = sd => {
    part(0);
    const zi = 1.755, P = [
      [3.84, 2.84, 0.60, 1.88, 3.42], [2.82, 1.86, 0.60, 1.88], [1.84, 0.90, 0.60, 1.88],
      [0.88, -0.10, 0.66, 1.82], [-0.12, -1.10, 0.66, 1.82], [-1.12, -2.10, 0.66, 1.82], [-2.12, -3.04, 0.66, 1.82], [-3.06, -3.90, 0.98, 1.82, null, -3.62],
    ];
    const top = 1.578;
    for (const [xf, xb, yb, zo, xfb, xbb] of P) {
      // the outline from the side: front edge raked back at the front panel, the rear one's corner cut away
      const fb = xfb || xf, bb = xbb || xb, dy = 0.10;
      const pr = [[bb, yb], [fb, yb], [xf, top], [xb, top]];
      const Z = z => pr.map(p => [p[0], p[1], sd * z]);
      solid([Z(zi), Z(zo)], (j, i) => i === 0 ? [C.dust, 0] : [P4, 4]);
      // the dusty strip along the bottom
      const yd = yb + dy, fd = lerp(fb, xf, dy / (top - yb)), bd = lerp(bb, xb, dy / (top - yb));
      quad([bb, yb, sd * (zo + 0.003)], [fb, yb, sd * (zo + 0.003)], [fd, yd, sd * (zo + 0.003)], [bd, yd, sd * (zo + 0.003)], C.dust, 0, [0, 0, sd]);
      // heavy panels: a seam across the middle and a row of bolts top and bottom
      if (zo > 1.85) {
        const so = [0, 0, sd * zo], u = [1, 0, 0], v = [0, 1, 0], n = [0, 0, sd];
        decal(so, u, v, n, xb + 0.02, lerp(fb, xf, 0.55) - 0.02, 1.13, 1.145, C.tanDD, 0);
        for (let k = 0; k < 4; k++) { const x = lerp(xb + 0.12, Math.min(xf, fb) - 0.12, k / 3); for (const y of [1.50, 0.74]) plate([x, y, sd * zo], u, v, n, -0.022, 0.022, -0.022, 0.022, -0.01, 0.014, C.tanD, 0); }
      }
    }
    // the fender: a plate along the top, then following the glacis down at the front (two pieces, each convex)
    extrudeZ([[-3.92, 1.575], [GLX, 1.575], [GLX, DECK - 0.005], [-3.92, DECK - 0.005]], sd * 1.70, sd * 1.905, P4, 4);
    extrudeZ([[GLX - 0.02, 1.575], [3.90, GLY(3.90) - 0.045], [3.90, GLY(3.90) - 0.005], [GLX - 0.02, DECK - 0.005]], sd * 1.70, sd * 1.905, P4, 4);
  };

  // ---------- the running gear: road wheels, idler, sprocket, return rollers, and the track ----------
  // (every wheel is part kind 11 with its axle point and radius, so the shader rolls it as its track runs)
  const roadWheel = (x, y, zc, sd, r, n) => {
    const ax = [0, 0, sd];
    part(11, [x, y, zc, r]);
    const w = 0.20, g = 0.07;   // each wheel's width, and half the gap between the pair (for the guide horns)
    // the inner wheel of the pair: a rubber tyre round a plain disc
    lathe([x, y, zc - sd * (g + w)], ax, [[0, 0], [0, r * 0.82], [0.016, r], [w - 0.016, r], [w, r * 0.82], [w, 0]], n, k => k < 1 || k > 3 ? [C.tanD, 0] : [C.rubber, 0]);
    // the outer wheel: the tyre, the rim's lip, a shallow dished face, the raised hub and its cap
    const o = [x, y, zc + sd * g];
    lathe(o, ax, [[0, r * 0.82], [0.016, r], [w - 0.016, r], [w, r * 0.83], [w - 0.012, r * 0.80], [w - 0.022, r * 0.42], [w + 0.01, r * 0.33], [w + 0.03, r * 0.27], [w + 0.03, 0]],
      n, k => k < 3 ? [C.rubber, 0] : k < 5 ? [P4, 4] : [C.tanD, 0]);
    // six lightening holes in the dish and six nuts on the hub: they show the wheel turning
    const u = [1, 0, 0], v = [0, 1, 0];
    for (let k = 0; k < 6; k++) {
      const a = k / 6 * Math.PI * 2 + 0.3, cx = x + Math.cos(a) * r * 0.62, cy = y + Math.sin(a) * r * 0.62, h = r * 0.085;
      const zf = zc + sd * (g + w - 0.0155);
      quad([cx - h, cy - h, zf + sd * 0.004], [cx + h, cy - h, zf + sd * 0.004], [cx + h, cy + h, zf + sd * 0.004], [cx - h, cy + h, zf + sd * 0.004], C.dark, 0, [0, 0, sd]);
      const b = a + 0.5, bx = x + Math.cos(b) * r * 0.19, by = y + Math.sin(b) * r * 0.19;
      plate([bx, by, zc + sd * (g + w + 0.03)], u, v, [0, 0, sd], -0.014, 0.014, -0.014, 0.014, -0.004, 0.016, C.steel, 0);
    }
  };
  const sprocket = (zc, sd) => {
    const { x, y, r } = SPR, ax = [0, 0, sd];
    part(11, [x, y, zc, r]);
    // the hub drum between the two toothed rings, and its cap
    lathe([x, y, zc - sd * 0.30], ax, [[0, 0], [0, 0.25], [0.56, 0.25], [0.56, 0.16], [0.60, 0.12], [0.60, 0]], 18, k => k === 2 || k === 3 ? [C.tanD, 0] : [P4, 4]);
    // two rings of eleven teeth, the teeth reaching out past the track's inside so they mesh with it
    const N = 11;
    for (const t of [-0.20, 0.17]) {
      const ring = [];
      for (let k = 0; k < N; k++) {
        const a0 = k / N * Math.PI * 2, s = Math.PI * 2 / N;
        for (const [f, rr] of [[0.0, r - 0.025], [0.25, r + 0.005], [0.40, r + 0.065], [0.60, r + 0.065], [0.75, r + 0.005]]) ring.push([x + Math.cos(a0 + f * s) * rr, y + Math.sin(a0 + f * s) * rr]);
      }
      const z0 = zc + sd * t, z1 = zc + sd * (t + 0.05);
      solid([ring.map(p => [p[0], p[1], z0]), ring.map(p => [p[0], p[1], z1])], C.tanD, 0);
    }
    // bolts round the hub
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2, bx = x + Math.cos(a) * 0.20, by = y + Math.sin(a) * 0.20; plate([bx, by, zc + sd * 0.26], [1, 0, 0], [0, 1, 0], [0, 0, sd], -0.018, 0.018, -0.018, 0.018, -0.01, 0.02, C.steel, 0); }
  };
  const roller = (x, y, r, zc, sd) => {
    part(11, [x, y, zc, r]);
    lathe([x, y, zc - sd * 0.12], [0, 0, sd], [[0, 0], [0, r * 0.9], [0.01, r], [0.23, r], [0.24, r * 0.9], [0.24, r * 0.45], [0.27, r * 0.35], [0.27, 0]], 14, k => k < 1 || k > 3 ? [C.tanD, 0] : [C.rubber, 0]);
  };
  // the track's path round the wheels: the outline that wraps the idler, the road wheels' bottoms, the sprocket and
  // the return rollers (a convex hull of them all), going round counter-clockwise seen from the right: forward
  // along the bottom, up round the idler, back along the top, and down round the sprocket
  const trackPath = () => {
    const circles = [IDL, SPR, ...ROL, ...WX.map(x => ({ x, y: WY, r: RW }))], pts = [];
    for (const c of circles) for (let k = 0; k < 96; k++) { const a = k / 96 * Math.PI * 2; pts.push([c.x + Math.cos(a) * c.r, c.y + Math.sin(a) * c.r]); }
    pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], hi = [];
    for (const p of pts) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 1e-9) lo.pop(); lo.push(p); }
    for (let k = pts.length - 1; k >= 0; k--) { const p = pts[k]; while (hi.length >= 2 && cr(hi[hi.length - 2], hi[hi.length - 1], p) <= 1e-9) hi.pop(); hi.push(p); }
    lo.pop(); hi.pop();
    return lo.concat(hi);
  };
  const track = sd => {
    const H = trackPath(), n = H.length, zc = sd * TZ, z0 = zc - TW / 2, z1 = zc + TW / 2;
    part(0, [0, 0, sd, 0]);   // (aux z says which side's track this is, for the shoes' pattern)
    // each point's outward direction and the distance along the track (s, for the shoes' pattern)
    const N = H.map((p, i) => {
      const a = H[(i + n - 1) % n], b = H[(i + 1) % n];
      const e1 = norm([p[0] - a[0], p[1] - a[1], 0]), e2 = norm([b[0] - p[0], b[1] - p[1], 0]);
      const n1 = [e1[1], -e1[0]], n2 = [e2[1], -e2[0]], m = norm([n1[0] + n2[0], n1[1] + n2[1], 0]), c = Math.max(0.5, m[0] * n1[0] + m[1] * n1[1]);
      return [m[0] / c, m[1] / c];
    });
    const S = [0]; for (let i = 1; i <= n; i++) { const a = H[i - 1], b = H[i % n]; S.push(S[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    // (stretched a hair so a whole number of shoes goes round, and the pattern meets itself where the loop closes)
    const shoes = Math.round(S[n] / PITCH), st = shoes * PITCH / S[n];
    for (let i = 0; i <= n; i++) S[i] *= st;
    const outP = i => [H[i % n][0] + N[i % n][0] * TT, H[i % n][1] + N[i % n][1] * TT];
    // the outer face (the shoes' pads and end connectors), the inner face, and the two edges
    const ring = (i, z, out) => { const p = out ? outP(i) : H[i % n]; return [p[0], p[1], z]; };
    const band = (fa, fb, nrm, va, vb, col, flip) => {
      const k0 = mb.n;
      for (let i = 0; i <= n; i++) { const nn = nrm(i % n); V(fa(i), nn, col, 18, S[i], va); V(fb(i), nn, col, 18, S[i], vb); }
      for (let i = 0; i < n; i++) { const a = k0 + i * 2; if (flip) { mb.i3(a, a + 1, a + 2); mb.i3(a + 1, a + 3, a + 2); } else { mb.i3(a, a + 2, a + 1); mb.i3(a + 1, a + 2, a + 3); } }
    };
    const zs = sd > 0 ? [z0, z1] : [z1, z0];   // (inner edge first, then outer edge: v runs 0 to 1 from the hull outward)
    band(i => ring(i, zs[0], true), i => ring(i, zs[1], true), i => [N[i][0], N[i][1], 0], 0, 1, C.shoe, sd < 0);
    band(i => ring(i, zs[0], false), i => ring(i, zs[1], false), i => [-N[i][0], -N[i][1], 0], 0, 1, C.shoe, sd > 0);
    band(i => ring(i, zs[1], false), i => ring(i, zs[1], true), () => [0, 0, sd], 0.985, 0.985, C.shoe, sd > 0);
    band(i => ring(i, zs[0], false), i => ring(i, zs[0], true), () => [0, 0, -sd], 0.015, 0.015, C.shoe, sd < 0);
    return S[n];
  };
  const runningGear = sd => {
    const zc = sd * TZ;
    for (const x of WX) roadWheel(x, WY, zc, sd, RW, 16);
    roadWheel(IDL.x, IDL.y, zc, sd, IDL.r, 18);
    sprocket(zc, sd);
    for (const R of ROL) roller(R.x, R.y, R.r, zc, sd);
    // the axles and arms that hold them to the hull (they do not turn)
    part(0);
    const zh = sd * HWL - sd * 0.02, zw = sd * (TZ - 0.27);
    for (const x of WX) { rod([x + 0.16, WY + 0.10, zh], [x + 0.16, WY + 0.10, zw - sd * 0.06], 0.06, C.tanD, 0, 8); rod([x + 0.16, WY + 0.10, zw - sd * 0.06], [x, WY, zw + sd * 0.01], 0.05, C.tanD, 0, 8); }
    rod([IDL.x - 0.26, IDL.y + 0.12, zh], [IDL.x - 0.26, IDL.y + 0.12, zw - sd * 0.06], 0.07, C.tanD, 0, 8); rod([IDL.x - 0.26, IDL.y + 0.12, zw - sd * 0.06], [IDL.x, IDL.y, zw + sd * 0.01], 0.06, C.tanD, 0, 8);
    rod([SPR.x, SPR.y, zh], [SPR.x, SPR.y, sd * (TZ - 0.30) + sd * 0.01], 0.20, C.tanD, 0, 14);
    for (const R of ROL) rod([R.x, R.y, zh], [R.x, R.y, sd * (TZ - 0.12) + sd * 0.01], 0.045, C.tanD, 0, 8);
    return track(sd);
  };

  // ---------- the turret ----------
  // Its outline (x along the hull from the turret ring's middle, z across) at three heights: the underside (TB),
  // the shoulder where the walls lean in (2.20) and the roof (ROOF). The body runs from the gun's slot back to
  // the bustle; the two cheeks are the big armour blocks either side of the slot, their front faces raked back
  // in plan and leaning back, then a sloping plate up to the roof: the Abrams's wedge-shaped front.
  const TBODY = [
    [[1.70, 0.55], [1.50, 1.75], [-1.35, 1.77], [-2.45, 1.65], [-3.22, 1.48], [-3.25, 0.5]],
    [[1.62, 0.55], [1.42, 1.67], [-1.35, 1.69], [-2.42, 1.57], [-3.16, 1.41], [-3.19, 0.5]],
    [[1.25, 0.55], [1.10, 1.60], [-1.35, 1.61], [-2.40, 1.49], [-3.10, 1.34], [-3.13, 0.5]],
  ];
  const TCHEEK = [
    [[1.70, 0.55], [2.20, 0.55], [1.80, 1.76], [1.50, 1.75]],
    [[1.62, 0.55], [2.10, 0.55], [1.71, 1.68], [1.42, 1.67]],
    [[1.25, 0.55], [1.55, 0.55], [1.25, 1.60], [1.10, 1.60]],
  ];
  const TH = [TB, 2.20, ROOF];
  const tp = (x, y, z) => [XT + x, y, z];
  // the turret's wall at x (turret's own x) and height y on side sd: how far out it is (for things fixed to it)
  const wallZ = (x, y) => {
    const f = (y - TB) / (TH[1] - TB), at = R => { for (let k = 0; k + 1 < 5; k++) { const a = R[k], b = R[k + 1]; if (x <= a[0] && x >= b[0]) return lerp(a[1], b[1], (a[0] - x) / (a[0] - b[0])); } return R[4][1]; };
    return lerp(at(TBODY[0]), at(TBODY[1]), clamp(f, 0, 1));
  };
  const turret = () => {
    part(2, [XT, 0, 0, 0]);
    // the body: the right half's points, then the left half's mirrored back the other way round
    const bodyRing = (R, y) => { const r = R.map(p => tp(p[0], y, p[1])), l = R.slice().reverse().map(p => tp(p[0], y, -p[1])); return r.concat(l); };
    const rings = TBODY.map((R, j) => bodyRing(R, TH[j]));
    // (the faces from the slot's corner out to each side lie against the cheeks: left out)
    const nb = rings[0].length;
    solid(rings, P4, 4, { skip: (j, i) => i === 0 || i === nb - 2 });
    for (const sd of [-1, 1]) {
      const cr = TCHEEK.map((R, j) => R.map(p => tp(p[0], TH[j], sd * p[1])));
      solid(cr, P4, 4, { skip: (j, i) => i === 3 });
    }
    // the turret ring's guard showing under the turret (it does not turn, but it is round, so it looks the same)
    part(0);
    lathe([XT, DECK - 0.02, 0], [0, 1, 0], [[0, 0], [0, 1.16], [0.09, 1.16], [0.09, 0]], 40, [C.tanDD, 0]);
    part(2, [XT, 0, 0, 0]);
    // lifting eyes on the roof's corners and grab handles along the sides
    for (const sd of [-1, 1]) {
      for (const x of [0.85, -2.75]) { const z = sd * (x > 0 ? 1.38 : 1.18); bar([tp(x - 0.07, ROOF - 0.01, z), tp(x - 0.07, ROOF + 0.07, z), tp(x + 0.07, ROOF + 0.07, z), tp(x + 0.07, ROOF - 0.01, z)], 0.02, C.tanD, 0, 6); }
      const zw = sd * (wallZ(-0.3, 2.10) + 0.09);
      bar([tp(0.55, 2.10, sd * (wallZ(0.55, 2.10) - 0.01)), tp(0.50, 2.10, zw), tp(-1.15, 2.10, zw), tp(-1.20, 2.10, sd * (wallZ(-1.2, 2.10) - 0.01))], 0.02, C.tanD, 0, 6);
    }
    // the bustle's stowage bins along the sides, with their lids and latches
    for (const sd of [-1, 1]) {
      const x0 = -3.06, x1 = -1.42, zi = sd * 1.42, zo = sd * 1.86, y0 = 1.74, y1 = 2.29;
      const prof = [[x0, y0], [x1, y0], [x1 + 0.03, y1 - 0.03], [x1, y1], [x0, y1]].map(p => [XT + p[0], p[1]]);
      solid([prof.map(p => [p[0], p[1], zi]), prof.map(p => [p[0] - 0.0, p[1], zo - sd * 0.04]), prof.map(p => [p[0] + (p[0] > XT - 2 ? -0.04 : 0.04), p[1] + (p[1] > 2 ? -0.04 : 0.04), zo])], P4, 4);
      const so = [0, 0, zo], u = [-sd, 0, 0], v = [0, 1, 0], n = [0, 0, sd];
      decal(so, [1, 0, 0], v, n, XT + x0 + 0.06, XT + x1 - 0.06, 2.16, 2.172, C.tanDD, 0);
      for (const x of [-1.75, -2.70]) plate(tp(x, 2.11, zo), [1, 0, 0], v, n, -0.04, 0.04, -0.05, 0.03, -0.01, 0.022, C.steel, 0);
      // the tank's number on the bins, B12, stencilled in white
      const tx = sd > 0 ? XT - 2.62 : XT - 1.86;
      stencil('B12', [tx, 1.86, zo], u.map(q => -q), v, n, 0.22, C.white);
    }
    // the smoke grenade launchers: a block of six tubes either side of the front, angled out and up
    for (const sd of [-1, 1]) {
      const zw = wallZ(1.20, 2.08);
      plate(tp(1.20, 2.08, sd * zw), [1, 0, 0], [0, 1, 0], [0, 0, sd], -0.22, 0.22, -0.13, 0.13, -0.08, 0.06, C.tanD, 0);
      const d = norm([Math.cos(25 * D2R) * Math.cos(32 * D2R), Math.sin(25 * D2R), sd * Math.cos(25 * D2R) * Math.sin(32 * D2R)]);
      for (const dy of [-0.065, 0.065]) for (const dx of [-0.14, 0, 0.14]) {
        const o = tp(1.20 + dx, 2.08 + dy, sd * (zw + 0.04));
        lathe(o, d, [[0, 0], [0, 0.042], [0.20, 0.042], [0.20, 0.032], [0.18, 0.030], [0.18, 0]], 10, k => k === 4 ? [C.black, 0] : [C.olive, 0]);
      }
    }
    // the gunner's primary sight: the armoured "doghouse" on the right front of the roof, its doors on its face
    {
      const pr = [[0.55, ROOF - 0.03], [1.20, ROOF - 0.03], [1.20, 2.42], [1.08, 2.70], [0.55, 2.74]].map(p => [XT + p[0], p[1]]);
      extrudeZ(pr, 0.36, 0.94, P4, 4);
      const fo = tp(1.20, 2.42, 0), fu = norm([-0.12, 0.28, 0]), fv = [0, 0, 1], fn = norm([0.28, 0.12, 0]);
      for (const [b0, b1] of [[0.40, 0.64], [0.66, 0.90]]) plate(fo, fu, fv, fn, 0.03, 0.27, b0, b1, -0.01, 0.03, P4, 4);
      plate(fo, fu, fv, fn, 0.27, 0.30, 0.40, 0.90, -0.01, 0.05, C.tanD, 0);
      box(XT + 0.60, 2.74, 0.42, XT + 0.95, 2.78, 0.88, C.tanD, 0);
    }
    // the commander's independent thermal viewer: a sensor head on a round pedestal, left front of the roof
    {
      const cx = XT + 0.52, cz = -0.52;
      rod([cx, ROOF - 0.03, cz], [cx, 2.62, cz], 0.17, P4, 4, 16);
      cbox(cx - 0.24, 2.60, cz - 0.21, cx + 0.24, 2.90, cz + 0.21, 0.04, P4, 4);
      decal([cx + 0.24, 2.64, cz], [0, 0, 1], [0, 1, 0], [1, 0, 0], -0.15, 0.15, 0.02, 0.21, C.glass, 3, 0.004);
      for (const s2 of [-1, 1]) plate([cx + 0.16, 2.75, cz + s2 * 0.19], [1, 0, 0], [0, 1, 0], [0, 0, s2], -0.04, 0.14, -0.16, 0.16, 0, 0.025, C.tanD, 0);
      box(cx - 0.16, 2.90, cz - 0.10, cx + 0.06, 2.94, cz + 0.10, C.tanD, 0);
    }
    // hatches: the commander's (right) in its ring of vision blocks, and the loader's (left)
    const hatch = (x, z, r, blocks) => {
      lathe(tp(x, ROOF - 0.03, z), [0, 1, 0], [[0, 0], [0, r + 0.05], [0.11, r + 0.05], [0.11, r], [0.13, r - 0.02], [0.13, 0]], 26, k => k === 1 ? [P4, 4] : [C.tanD, 0]);
      lathe(tp(x, ROOF + 0.10, z), [0, 1, 0], [[0, 0], [0, r - 0.03], [0.05, r - 0.05], [0.05, r * 0.45], [0.09, r * 0.38], [0.09, 0]], 26, k => k === 3 ? [C.tanD, 0] : [P4, 4]);
      // (the lid's grab handle and its locking lever)
      bar([tp(x + 0.10, ROOF + 0.145, z - 0.12), tp(x + 0.10, ROOF + 0.24, z - 0.10), tp(x + 0.10, ROOF + 0.24, z + 0.10), tp(x + 0.10, ROOF + 0.145, z + 0.12)], 0.014, C.tanD, 0, 6);
      box(XT + x - 0.20, ROOF + 0.15, z - 0.025, XT + x - 0.02, ROOF + 0.19, z + 0.025, C.tanD, 0);
      box(XT + x - r - 0.06, ROOF + 0.06, z - 0.12, XT + x - r + 0.08, ROOF + 0.17, z + 0.12, C.tanD, 0);
      if (blocks) for (let k = 0; k < 6; k++) {
        const a = -0.6 + k * 0.42, ux = Math.cos(a), uz = Math.sin(a) * (z > 0 ? 1 : -1), o = tp(x + ux * (r + 0.05), ROOF + 0.02, z + uz * (r + 0.05)), n = [ux, 0, uz], v = [0, 1, 0], u = norm(cross(v, n));
        plate(o, u, v, n, -0.07, 0.07, 0, 0.09, -0.04, 0.025, C.tanD, 0);
        decal(o, u, v, n, -0.05, 0.05, 0.02, 0.07, C.glass, 3, 0.03);
      }
    };
    hatch(-0.62, 0.76, 0.40, true);
    hatch(-0.62, -0.80, 0.38, false);
    // the remote weapon station (CROWS) in front of the commander's hatch: a base, a post, a turning cradle
    // holding the .50 calibre machine gun with its ammunition can on one side and the sensor box on the other
    {
      const x = XT + 0.12, z = 0.95, gy = 3.04;
      cbox(x - 0.20, ROOF - 0.03, z - 0.20, x + 0.20, ROOF + 0.10, z + 0.20, 0.03, P4, 4);
      rod([x, ROOF + 0.10, z], [x, 2.78, z], 0.075, C.tanD, 0, 12);
      cbox(x - 0.17, 2.78, z - 0.17, x + 0.17, 2.86, z + 0.17, 0.02, P4, 4);
      for (const s2 of [-1, 1]) box(x - 0.13, 2.86, z + s2 * 0.15 - 0.015, x + 0.13, 3.12, z + s2 * 0.15 + 0.015, P4, 4);
      rod([x, gy, z - 0.15], [x, gy, z + 0.15], 0.028, C.tanD, 0, 8);
      // the M2: receiver, the perforated barrel jacket, the barrel and its flash hider, the carrying handle
      box(x - 0.42, gy - 0.07, z - 0.065, x + 0.22, gy + 0.08, z + 0.065, C.gun, 0);
      rod([x + 0.22, gy, z], [x + 0.48, gy, z], 0.038, C.gun, 0, 10);
      rod([x + 0.48, gy, z], [x + 1.24, gy, z], 0.022, C.gun, 0, 8);
      rod([x + 1.20, gy, z], [x + 1.30, gy, z], 0.03, C.gun, 0, 8);
      bar([[x + 0.30, gy + 0.03, z], [x + 0.30, gy + 0.10, z], [x + 0.42, gy + 0.10, z], [x + 0.42, gy + 0.03, z]], 0.012, C.gun, 0, 5);
      cbox(x - 0.24, gy - 0.10, z - 0.39, x + 0.10, gy + 0.14, z - 0.165, 0.015, C.olive, 0);
      cbox(x - 0.12, gy - 0.10, z + 0.165, x + 0.24, gy + 0.15, z + 0.42, 0.02, P4, 4);
      decal([x + 0.24, gy, z + 0.29], [0, 0, 1], [0, 1, 0], [1, 0, 0], -0.10, -0.01, -0.06, 0.06, C.glass, 3, 0.004);
      decal([x + 0.24, gy, z + 0.29], [0, 0, 1], [0, 1, 0], [1, 0, 0], 0.02, 0.10, -0.05, 0.05, C.glass, 3, 0.004);
    }
    // the loader's M240 on its pintle in front of his hatch
    {
      const x = XT - 0.10, z = -0.86, gy = 2.70;
      rod([x, ROOF - 0.02, z], [x, gy - 0.05, z], 0.03, C.gun, 0, 8);
      box(x - 0.06, gy - 0.07, z - 0.05, x + 0.06, gy - 0.04, z + 0.05, C.gun, 0);
      box(x - 0.28, gy - 0.04, z - 0.04, x + 0.16, gy + 0.06, z + 0.04, C.gun, 0);
      rod([x + 0.16, gy + 0.01, z], [x + 0.70, gy + 0.01, z], 0.016, C.gun, 0, 8);
      rod([x + 0.66, gy + 0.01, z], [x + 0.74, gy + 0.01, z], 0.022, C.gun, 0, 8);
      solid([[[x - 0.28, gy - 0.03, z - 0.03], [x - 0.28, gy + 0.05, z - 0.03], [x - 0.28, gy + 0.05, z + 0.03], [x - 0.28, gy - 0.03, z + 0.03]],
        [[x - 0.50, gy - 0.07, z - 0.025], [x - 0.50, gy + 0.03, z - 0.025], [x - 0.50, gy + 0.03, z + 0.025], [x - 0.50, gy - 0.07, z + 0.025]]], C.gun, 0);
      cbox(x - 0.14, gy - 0.10, z - 0.15, x + 0.06, gy + 0.03, z - 0.04, 0.01, C.green, 0);
    }
    // the wind sensor on its mast at the back of the roof, and the radio antennas at the back corners
    rod(tp(-2.55, ROOF - 0.02, 0), tp(-2.55, 2.90, 0), 0.022, C.tanD, 0, 6);
    rod(tp(-2.55, 2.90, -0.12), tp(-2.55, 2.90, 0.12), 0.015, C.tanD, 0, 6);
    rod(tp(-2.55, 2.86, 0), tp(-2.55, 2.98, 0), 0.04, C.tanD, 0, 10);
    for (const sd of [-1, 1]) {
      rod(tp(-2.85, ROOF - 0.02, sd * 1.10), tp(-2.85, ROOF + 0.10, sd * 1.10), 0.055, C.tanD, 0, 10);
      rod(tp(-2.85, ROOF + 0.10, sd * 1.10), tp(-2.85, ROOF + 0.24, sd * 1.10), 0.03, C.dark, 0, 8);
      rod(tp(-2.85, ROOF + 0.24, sd * 1.10), tp(-2.85, ROOF + 1.70, sd * 1.10), 0.012, C.dark, 0, 5, 0.006);
    }
    // the bustle rack: a basket of rails behind the turret holding the crew's kit: bags, a cooler, ammunition cans,
    // a bedroll, and the orange air recognition panel folded on top
    {
      const x0 = XT - 3.12, x1 = XT - 3.88, z = 1.38, y0 = 1.80, y1 = 2.34, r = 0.022;
      box(x1 + 0.02, y0 - 0.015, -z + 0.02, x0, y0 + 0.005, z - 0.02, C.dark, 0);
      for (const y of [y0, (y0 + y1) / 2, y1]) bar([[x0, y, z], [x1, y, z], [x1, y, -z], [x0, y, -z]], r, P4, 4, 6);
      for (const zz of [-z, -0.46, 0.46, z]) rod([x1, y0, zz], [x1, y1, zz], r, P4, 4, 6);
      for (const xx of [x1, (x0 + x1) / 2]) for (const sd of [-1, 1]) rod([xx, y0, sd * z], [xx, y1, sd * z], r, P4, 4, 6);
      for (const zz of [-0.9, -0.3, 0.3, 0.9]) rod([x0, y0 + 0.005, zz], [x1, y0 + 0.005, zz], 0.018, P4, 4, 5);
      cbox(x1 + 0.06, y0 + 0.02, -1.30, x0 - 0.02, 2.18, -0.58, 0.07, C.olive, 0);
      cbox(x1 + 0.04, y0 + 0.02, -0.52, x0 - 0.04, 2.27, 0.30, 0.09, C.khaki, 0);
      cbox(x1 + 0.05, y0 + 0.02, 0.36, x0 - 0.10, 2.10, 0.92, 0.03, [176, 170, 150], 0);
      for (const zz of [0.42, 0.66]) cbox(x0 - 0.30, 2.10, zz, x0 - 0.06, 2.26, zz + 0.20, 0.01, C.green, 0);
      rod([x1 + 0.17, 2.02, 0.97], [x1 + 0.17, 2.02, 1.32], 0.15, C.green, 0, 12);
      cbox(x1 + 0.10, 2.265, -0.45, x0 - 0.12, 2.29, 0.22, 0.008, C.orange, 0);
    }
  };

  // ---------- the gun ----------
  // The M256 120 mm smoothbore: the mantlet (the gun shield in the turret's slot), the tube in its segmented thermal
  // sleeve with clamp bands, the bore evacuator (the fat section a third of the way along), and the muzzle with
  // the muzzle reference sensor's box on top. All part kind 10: it tips up about the trunnions and turns with
  // the turret.
  const gun = () => {
    part(10, [TRN[0], TRN[1], XT, 0]);
    const gy = TRN[1], x = XT;
    // the mantlet: a heavy block with bevelled front edges, the coaxial machine gun's port and the sensor window
    const M0 = [[x + 1.60, 1.79, -0.50], [x + 1.60, 1.79, 0.50], [x + 1.60, 2.25, 0.50], [x + 1.60, 2.25, -0.50]];
    const M1 = [[x + 1.80, 1.79, -0.50], [x + 1.80, 1.79, 0.50], [x + 1.80, 2.25, 0.50], [x + 1.80, 2.25, -0.50]];
    const M2 = [[x + 1.84, 1.83, -0.46], [x + 1.84, 1.83, 0.46], [x + 1.84, 2.21, 0.46], [x + 1.84, 2.21, -0.46]];
    solid([M0, M1, M2], P4, 4);
    rod([x + 1.84, 2.12, 0.30], [x + 1.86, 2.12, 0.30], 0.045, C.tanD, 0, 10);
    rod([x + 1.855, 2.12, 0.30], [x + 1.862, 2.12, 0.30], 0.025, C.black, 0, 8);
    decal([x + 1.84, 2.05, -0.30], [0, 0, 1], [0, 1, 0], [1, 0, 0], -0.06, 0.06, -0.04, 0.04, C.glass, 3, 0.003);
    // the tube from the mantlet to the muzzle: [distance from the mantlet's face, radius]
    // (each point says what colours the piece from it to the next: p the paint, b a clamp band, m the muzzle, k the bore)
    const L = MUZ - (x + 1.84);
    const prof = [[0, 0, 'p'], [0, 0.215, 'p'], [0.24, 0.215, 'p'], [0.26, 0.162, 'p'],
      [0.62, 0.162, 'b'], [0.62, 0.172, 'b'], [0.68, 0.172, 'b'], [0.68, 0.162, 'p'],
      [1.16, 0.160, 'p'], [1.26, 0.205, 'p'], [1.84, 0.205, 'p'], [1.94, 0.156, 'p'],   // the bore evacuator
      [2.55, 0.154, 'b'], [2.55, 0.165, 'b'], [2.61, 0.165, 'b'], [2.61, 0.154, 'p'],
      [3.20, 0.150, 'b'], [3.20, 0.161, 'b'], [3.26, 0.161, 'b'], [3.26, 0.150, 'p'],
      [L - 0.16, 0.146, 'm'], [L - 0.15, 0.152, 'm'], [L - 0.004, 0.152, 'm'], [L, 0.142, 'm'], [L, 0.068, 'k'], [L - 0.30, 0.060, 'k'], [L - 0.30, 0, 'k']];
    const GC = { p: [P4, 4], b: [C.tanD, 0], m: [C.tanD, 0], k: [C.black, 0] };
    lathe([x + 1.84, gy, 0], [1, 0, 0], prof, 22, k => GC[prof[k][2]]);
    // the sleeve's seams between its segments: thin dark rings a hair proud of it
    const rAt = t => { for (let k = 0; k + 1 < prof.length; k++) { const a = prof[k], b = prof[k + 1]; if (t >= a[0] && t <= b[0] && b[0] > a[0]) return lerp(a[1], b[1], (t - a[0]) / (b[0] - a[0])); } return 0.15; };
    for (const t of [0.95, 2.25, 2.95]) { const r = rAt(t) + 0.0025; lathe([x + 1.84 + t, gy, 0], [1, 0, 0], [[0, r], [0.012, r]], 22, [C.tanDD, 0]); }
    // the muzzle reference sensor on top of the muzzle, and its cable run back along the top of the tube
    const mx = MUZ - 0.26;
    cbox(mx - 0.06, gy + 0.135, -0.055, mx + 0.13, gy + 0.235, 0.055, 0.015, P4, 4);
    box(mx + 0.10, gy + 0.15, -0.035, mx + 0.135, gy + 0.21, 0.035, C.glass, 3);
    box(x + 1.86, gy + 0.20, -0.06, x + 2.06, gy + 0.27, 0.06, P4, 4);
  };

  // ---------- markings ----------
  // Bumper numbers stencilled on the nose and the back, and the black inverted V on the skirts
  const markings = () => {
    part(0);
    // the nose plate leans back a little: along it upward, out of it
    const nv = norm([0.05, 0.16, 0]), nn = norm([0.16, -0.05, 0]);
    stencil('3-69', [3.905, 1.165, 1.30], [0, 0, -1], nv, nn, 0.11, C.white);
    stencil('B-12', [3.905, 1.165, -0.36], [0, 0, -1], nv, nn, 0.11, C.white);
    stencil('3-69', [-3.80, 0.96, -0.58], [0, 0, 1], [0, 1, 0], [-1, 0, 0], 0.12, C.white);
    stencil('B-12', [-3.80, 0.96, 0.22], [0, 0, 1], [0, 1, 0], [-1, 0, 0], 0.12, C.white);
    for (const sd of [-1, 1]) {
      const z = sd * 1.88, n = [0, 0, sd], cx = 2.34, cy = 1.06, h = 0.42, w = 0.24, t = 0.075;
      const Pt = (x, y) => [x, y, z + sd * 0.010];
      quad(Pt(cx - w - t, cy - h / 2), Pt(cx - w + t, cy - h / 2), Pt(cx + t * 0.4, cy + h / 2), Pt(cx - t * 1.6, cy + h / 2), C.black, 0, n);
      quad(Pt(cx + w - t, cy - h / 2), Pt(cx + w + t, cy - h / 2), Pt(cx + t * 1.6, cy + h / 2), Pt(cx - t * 0.4, cy + h / 2), C.black, 0, n);
    }
  };

  // ---------- the whole tank ----------
  let trackLen = 0;
  const build = target => {
    mb = target;
    hull();
    for (const sd of [-1, 1]) { skirts(sd); trackLen = runningGear(sd); }
    markings();
    turret();
    gun();
    part(0);
    mb = null;
  };
  // scales from metres to game units (the positions, the distance along the track, and the pivots in aux)
  const finish = m => {
    for (let k = 0; k < m.n; k++) {
      const o = k * 11;
      m.f[o] *= K; m.f[o + 1] *= K; m.f[o + 2] *= K; m.f[o + 5] *= K;
      m.f[o + 7] *= K; m.f[o + 8] *= K; m.f[o + 9] *= K; m.f[o + 10] *= K;
    }
    const up = m.upload(); up.verts = m.n; return up;
  };

  // ---------- in game units, for the rest of the game ----------
  const U = {
    K, len: 2 * HX * K, wid: 2 * 1.905 * K, xt: XT * K, trn: [TRN[0] * K, TRN[1] * K], muz: MUZ * K, deck: DECK * K, roof: ROOF * K,
    tz: TZ * K, rw: RW * K, pitch: 0.1935 * K,
    // the gun's limits: up 20 degrees; down 9 over the front, but only 2 over the sides and back (the deck is there)
    elevMax: 20 * D2R, elevMin: -9 * D2R, elevMinSide: -2 * D2R,
    traverse: 42 * D2R,   // the turret's top speed (radians a second): the real one's is about 40 degrees a second
  };
  // the muzzle's point in the world for tank car c (its turret angle c.turret, the gun's elevation c.elev), and
  // the gun's direction there
  const muzzle = c => {
    const rel = (c.turret === undefined ? c.a : c.turret) - c.a, el = c.elev || 0, L = U.muz - U.trn[0];
    // (in the tank's own frame: out along the gun from the trunnions, then turned with the turret)
    const gx = U.trn[0] - U.xt + Math.cos(el) * L, gy = U.trn[1] + Math.sin(el) * L;
    const lx = U.xt + Math.cos(rel) * gx, lz = Math.sin(rel) * gx;
    const ca = Math.cos(c.a), sa = Math.sin(c.a), ang = c.a + rel;
    return { x: c.x + ca * lx - sa * lz, y: c.y + sa * lx + ca * lz, z: (c.z || 0) + gy, ang, el };
  };
  // each frame, for drawing: the turret's angle on the hull, the gun's elevation (kept level against the hull's
  // rocking, as the real gun is stabilised) and recoil, and how far each track has run. The tracks' pattern and the
  // wheels are moved at most VIS units a second (past that they would strobe); beyond it they blur instead.
  const VIS = 46;
  const anim = (c, dt, pitch) => {
    const A = c._ta || (c._ta = { L: 0, R: 0, bl: 0, br: 0 });
    if (dt > 0 && !c.dead) {
      const hw = U.tz, vL = c.u + c.w * hw, vR = c.u - c.w * hw;
      const step = v => Math.sign(v) * Math.min(Math.abs(v), VIS) * dt;
      A.L = (A.L + step(vL)) % 40000; A.R = (A.R + step(vR)) % 40000;
      A.bl = clamp((Math.abs(vL) - 30) / 160, 0, 0.8); A.br = clamp((Math.abs(vR) - 30) / 160, 0, 0.8);
    }
    const rel = -angNorm((c.turret === undefined ? c.a : c.turret) - c.a);
    // (the gun keeps its own elevation in the world: take off the hull's pitch along the gun's direction)
    const el = (c.elev || 0) - (pitch || 0) * Math.cos(rel);
    const rc = c.recoil || 0, back = rc > 0.92 ? (1 - rc) / 0.08 : rc / 0.92;
    return { rot: rel, elev: el, recoil: 0.42 * K * back, trk: [A.L, A.R, A.bl, A.br] };
  };
  // the photo tool's helper (tests/tank_photo.py): the vertex and triangle count of a fresh build
  const count = () => { const m = new MeshB(30000); build(m); return { verts: m.n, tris: m.ni / 3 }; };
  return { K, U, C, build, finish, muzzle, anim, count, trackLen: () => trackLen * K, setFlat: v => { flat = v; } };
})();

function buildTankMesh() {
  const mb = new MeshB(30000);
  STL_M1.build(mb);
  return STL_M1.finish(mb);
}
// the tank's heights for the siren glow and markers (deck, turret roof, clearance, wheel radius), and where its
// headlights and tail lights are for their glow at night
C3.tank = [STL_M1.U.deck, STL_M1.U.roof, 4, STL_M1.U.rw];
CAR_LAMP.tank = [3.70 * STL_M1.K, 1.42 * STL_M1.K, 1.42 * STL_M1.K, -3.97 * STL_M1.K, 1.40 * STL_M1.K, 1.42 * STL_M1.K];
// (its boost flame comes out of the turbine's exhaust grille in the rear plate, across its width: CAR_PIPES, 08b_models.js)
CAR_PIPES.tank = [-0.6, 0, 0.6].map(z => [-3.97 * STL_M1.K, 1.36 * STL_M1.K, z * STL_M1.K, 0.12 * STL_M1.K]);
// the tank's hull rocking on its suspension (called from carMatrix in 08d_render.js): its pitch and roll follow
// where the road and the driving would tilt it (tp, tr) like a heavy spring that is a little under-damped, so the
// hull nods when it brakes hard and rocks back when the gun fires (c._kp and c._kr are kicks added by tankFire)
function tankBody(c, dt, tp, tr) {
  if (!(dt > 0)) return;
  const kS = 70, kD = 9;
  c._pv = (c._pv || 0) + ((tp - (c._pp || 0)) * kS - (c._pv || 0) * kD) * dt + (c._kp || 0);
  c._rv = (c._rv || 0) + ((tr - (c._pr || 0)) * kS - (c._rv || 0) * kD) * dt + (c._kr || 0);
  c._kp = 0; c._kr = 0;
  c._pp = clamp((c._pp || 0) + c._pv * dt, -0.25, 0.25); c._pr = clamp((c._pr || 0) + c._rv * dt, -0.25, 0.25);
}
// sets the shader's tank uniforms for car c (its turret, gun and tracks, worked out in carMatrix), or puts them
// back to rest with c null so nothing else drawn afterwards is moved by them
function tankUniforms(u, c) {
  const T = c && c._tk;
  if (u.uRotor) gl.uniform1f(u.uRotor, T ? T.rot : 0);
  if (u.uMatte) gl.uniform1f(u.uMatte, c ? 0.85 : 0);
  if (u.uGun) gl.uniform2f(u.uGun, T ? T.elev : 0, T ? T.recoil : 0);
  if (u.uTrk) { if (T) gl.uniform4f(u.uTrk, T.trk[0], T.trk[1], T.trk[2], T.trk[3]); else gl.uniform4f(u.uTrk, 0, 0, 0, 0); }
}
