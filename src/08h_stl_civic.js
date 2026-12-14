// ---------- St. Louis landmark buildings: downtown's civic buildings, halls and churches (modelled with the kit in 08e_stl_kit.js) ----------
STL_DEF.oldcourthouse = { name: 'Old Courthouse', at: [0.8292, 0.4318], w: 300, d: 300, H: 288, set: 30, wall: '#ece4d2', roof: '#4f7a66', exact: -Math.PI / 2 };
STL_DEF.unionstation = { name: 'Union Station', at: [0.766, 0.437], w: 560, d: 380, H: 345, set: 40, wall: '#a8a092', roof: '#6b3a2c', minFit: 0.5 };
STL_DEF.cityhall = { name: 'City Hall', at: [0.7837, 0.437], w: 420, d: 230, H: 150, set: 40, wall: '#a8563e', roof: '#5a5c60' };
STL_DEF.soldiers = { name: 'Soldiers Memorial', at: [0.7745, 0.437], w: 190, d: 190, H: 105, set: 50, wall: '#d8d0bc', roof: '#9a9890' };
STL_DEF.oldcathedral = { name: 'Old Cathedral', at: [0.8398, 0.4395], w: 126, d: 204, H: 165, set: 30, wall: '#cfcac0', roof: '#7a7c80', zone: true };
STL_DEF.enterprise = { name: 'Enterprise Center', at: [0.7745, 0.4565], w: 440, d: 380, H: 188, set: 50, wall: '#8a4a3a', roof: '#bfc4c8', minFit: 0.5 };
STL_DEF.gatewaytower = { name: 'Gateway Tower', at: [0.8305, 0.4182], w: 255, d: 105, H: 392, set: 24, wall: '#d4d0c6', roof: '#5c6064', tower: true };
STL_DEF.peabody = { name: 'Stifel Theatre', at: [0.7837, 0.4565], w: 330, d: 220, H: 150, set: 40, wall: '#d8cfba', roof: '#8a8a84' };

// Small drawing helpers shared by the buildings in this file (the only top-level name this file adds).
// Each takes the kit K first, so it draws in that building's own coordinates.
const STL_CV = {
  // a pitched roof over the rectangle x0..x1, z0..z1: eaves at y, the ridge h higher, running along 'x' or 'z'
  // (the ends are upright triangles, the gable ends)
  gable(K, x0, x1, z0, z1, y, h, c, along) {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, p0 = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]];
    const p1 = along === 'z' ? [[cx, z1], [cx, z1], [cx, z0], [cx, z0]] : [[x0, cz], [x1, cz], [x1, cz], [x0, cz]];
    K.loft(p0, y, p1, y + h, c);
  },
  // a hipped roof: every side slopes in. The ridge runs along the longer side (or the top is a point when
  // square); with flat > 0 it stops that far short of meeting and has a flat top instead (a pavilion roof)
  hip(K, x0, x1, z0, z1, y, h, c, flat) {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, hw = (x1 - x0) / 2, hd = (z1 - z0) / 2, f = flat || 0;
    const m = Math.min(hw, hd) - f, ix = hw - m, iz = hd - m;
    const p0 = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]], p1 = [[cx - ix, cz + iz], [cx + ix, cz + iz], [cx + ix, cz - iz], [cx - ix, cz - iz]];
    K.loft(p0, y, p1, y + h, c);
    if (f > 0) K.cap(p1, y + h, K.shade(c, 0.92));
  },
  // one triangle facing toward want (in the building's own frame, x y z)
  tri(K, a, b, c, want, col, mat) {
    const A = K.P(...a), B = K.P(...b), C = K.P(...c), w = [want[0] * K.F, want[1], want[2] * K.F];
    const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nx * w[0] + ny * w[1] + nz * w[2] >= 0) K.L.tri(A, B, C, K.c(col), mat || 0); else K.L.tri(A, C, B, K.c(col), mat || 0);
  },
  // a flat round disc standing on a wall (a clock face, a round window): face 'front' 'back' 'left' 'right'
  // as in K.panel, centre u across the wall, y up, wallPos where the wall is, standing proud by off
  disc(K, face, u, y, r, wallPos, col, mat, off) {
    const o = off == null ? 0.7 : off, n = 18;
    const to3 = (a, yy) => face === 'front' ? [a, yy, wallPos + o] : face === 'back' ? [-a, yy, wallPos - o] : face === 'right' ? [wallPos + o, yy, -a] : [wallPos - o, yy, a];
    const nrm = face === 'front' ? [0, 0, 1] : face === 'back' ? [0, 0, -1] : face === 'right' ? [1, 0, 0] : [-1, 0, 0];
    const C = to3(u, y);
    for (let k = 0; k < n; k++) {
      const a0 = k / n * TAU, a1 = (k + 1) / n * TAU;
      STL_CV.tri(K, C, to3(u + Math.cos(a0) * r, y + Math.sin(a0) * r), to3(u + Math.cos(a1) * r, y + Math.sin(a1) * r), nrm, col, mat);
    }
    if (y + r > K.top) K.top = y + r;
  },
  // a clock: a pale face in a dark ring, with two hands (at ten past ten, as clocks are shown)
  clock(K, face, u, y, r, wallPos) {
    STL_CV.disc(K, face, u, y, r + 1.6, wallPos, [70, 64, 56], 0, 0.7);
    STL_CV.disc(K, face, u, y, r, wallPos, [214, 206, 186], 0, 1.3);
    const hand = (ang, len, wd) => {
      const ca = Math.cos(ang), sa = Math.sin(ang), px = -sa * wd, py = ca * wd;
      const to3 = (a, yy) => face === 'front' ? [a, yy, wallPos + 1.9] : face === 'back' ? [-a, yy, wallPos - 1.9] : face === 'right' ? [wallPos + 1.9, yy, -a] : [wallPos - 1.9, yy, a];
      const nrm = face === 'front' ? [0, 0, 1] : face === 'back' ? [0, 0, -1] : face === 'right' ? [1, 0, 0] : [-1, 0, 0];
      const p = [to3(u + px, y + py), to3(u - px, y - py), to3(u + ca * len - px, y + sa * len - py), to3(u + ca * len + px, y + sa * len + py)];
      STL_CV.tri(K, p[0], p[1], p[2], nrm, [30, 30, 32]); STL_CV.tri(K, p[0], p[2], p[3], nrm, [30, 30, 32]);
    };
    hand(Math.PI * 0.5 + 0.52 * 2, r * 0.55, 0.9); hand(Math.PI * 0.5 - 0.52 * 2 * 0.95, r * 0.8, 0.6);
  },
  // a ribbed dome made of flat panels: n sides, rising h from y, radius r at its foot curving in to rTop at
  // its top (where a lantern stands); ribs stand out along every corner. pow > 1 makes the profile fuller
  // at the shoulder, like a Renaissance dome
  ribDome(K, cx, y, cz, r, h, rTop, n, rings, c, ribC, ribW) {
    const phMax = Math.acos(rTop / r), pts = [];
    for (let j = 0; j <= rings; j++) {
      const ph = phMax * j / rings, rr = r * Math.cos(ph), yy = y + h * Math.sin(ph) / Math.sin(phMax);
      pts.push([rr, yy]);
    }
    for (let j = 0; j < rings; j++) {
      const [r0, y0] = pts[j], [r1, y1] = pts[j + 1];
      // (each band a little darker toward the foot, as the curve turns away from the sky)
      K.loft(K.ngon(r0, n, cx, cz, Math.PI / n), y0, K.ngon(r1, n, cx, cz, Math.PI / n), y1, K.shade(c, 0.9 + 0.12 * j / rings));
    }
    K.cap(K.ngon(rTop, n, cx, cz, Math.PI / n), y + h, K.shade(c, 1.05));
    if (ribC) for (let i = 0; i < n; i++) {
      const a = Math.PI / n + i / n * TAU, ca = Math.cos(a), sa = Math.sin(a);
      for (let j = 0; j < rings; j++) {
        const [r0, y0] = pts[j], [r1, y1] = pts[j + 1];
        K.strut([cx + ca * (r0 + 0.6), y0, cz + sa * (r0 + 0.6)], [cx + ca * (r1 + 0.6), y1, cz + sa * (r1 + 0.6)], ribW || 1.2, ribC);
      }
    }
  },
  // a superellipse outline (a rectangle with well rounded corners): p 2 is an ellipse, higher is squarer
  squircle(rx, rz, p, n, cx, cz) {
    return Array.from({ length: n }, (_, k) => {
      const a = (k + 0.5) / n * TAU, c = Math.cos(a), s = Math.sin(a);
      return [(cx || 0) + Math.sign(c) * Math.pow(Math.abs(c), 2 / p) * rx, (cz || 0) + Math.sign(s) * Math.pow(Math.abs(s), 2 / p) * rz];
    });
  },
  // a gabled dormer window on a roof's front slope: x across, its face at z (toward +z), sill at y
  dormer(K, x, z, y, w, h, c, roofC, glass) {
    K.box(x - w / 2, y, z - 16, x + w / 2, y + h, z, c);
    K.panel('front', x, y + 2, w * 0.55, h * 0.7, z, glass || [48, 52, 58], 3, true);
    STL_CV.gable(K, x - w / 2 - 1.5, x + w / 2 + 1.5, z - 17, z + 1.5, y + h, w * 0.55, roofC, 'z');
    K.pediment(x, z + 1.6, w / 2 + 1.5, y + h, w * 0.55, 1.2, c);
  }
};

// ---------- Old Courthouse ----------
// A Greek cross of four pale wings, each ending in a pedimented portico of four tall Doric columns, and over the
// crossing the tall cast-iron dome on a drum ringed by columns, with a small lantern on top. Its front (+z)
// faces east down the axis of the Gateway Arch: the view of the dome framed in the Arch is the city's best known.
STL.oldcourthouse = K => {
  const s = Math.min(K.hw, K.hd), H = K.H, st = K.col, base = K.shade(st, 0.86), trim = K.shade(st, 1.03);
  const roofC = '#7d8784', domeC = '#6e8c80', ribC = '#93ada2', glass = [40, 46, 52];
  const a = s * 0.4, pd = s * 0.15, e = s - pd;           // each wing's half width; the portico's depth; where its walls end
  const yB = 11, yE = H * 0.27, rise = (a + 3) * 0.34;       // the raised basement; the eaves; the low pitch of the wing roofs
  // the outline of the cross
  const cross = [[-a, e], [a, e], [a, a], [e, a], [e, -a], [a, -a], [a, -e], [-a, -e], [-a, -a], [-e, -a], [-e, a], [-a, a]];
  // the basement course, a little wider and darker, then the walls with their tall windows and a plain frieze
  K.ring(K.grow(cross, 2), 0, yB, base, FACADE.plain); K.cap(K.grow(cross, 2), yB, K.shade(base, 1.05));
  K.ring(cross, yB, yE - 10, st, FACADE.classic);
  K.ring(cross, yE - 10, yE, trim, FACADE.plain);
  K.band(cross, yE - 2.5, 3, 3, trim);                     // the cornice
  K.band(cross, yE - 10.5, 1.5, 1, trim);                  // the line under the frieze
  // corner pilasters on every corner of the cross
  for (const [x, z] of cross) K.box(x - 3, yB, z - 3, x + 3, yE - 10, z + 3, trim);
  // low gabled roofs along each pair of wings; they cross over the middle
  STL_CV.gable(K, -a - 3, a + 3, -s + 1, s - 1, yE + 0.5, rise, roofC, 'z');
  STL_CV.gable(K, -s + 1, s - 1, -a - 3, a + 3, yE + 0.5, rise, roofC, 'x');
  // the four porticoes. R turns a point of the front portico round to wing k (0 front, 1 right, 2 back, 3 left)
  const R = (k, x, z) => k === 0 ? [x, z] : k === 1 ? [z, -x] : k === 2 ? [-x, -z] : [-z, x];
  const bx = (k, x0, y0, z0, x1, y1, z1, c) => { const A = R(k, x0, z0), B = R(k, x1, z1); K.box(A[0], y0, A[1], B[0], y1, B[1], c); };
  const cr = s * 0.032, ph = rise * (a + 5) / (a + 3);
  for (let k = 0; k < 4; k++) {
    bx(k, -a - 2, 0, e - 1, a + 2, yB, s, base);                                  // the portico floor
    for (let i = 0; i < 3; i++) bx(k, -a + 6 - i * 0.6, 0, s, a - 6 + i * 0.6, yB * (3 - i) / 3.6, s + 4.5 * (i + 1), K.shade(base, 1.02 + i * 0.02)); // steps
    bx(k, -a - 3, yE - 10, e - 1, a + 3, yE, s + 0.6, trim);                    // the entablature over the columns
    bx(k, -a - 3.5, yE - 2.5, e, a + 3.5, yE + 0.5, s + 1.6, K.shade(trim, 1.04)); // its cornice
    for (let i = 0; i < 4; i++) { const p = R(k, -a + 8 + i * (2 * a - 16) / 3, s - 6); K.column(p[0], p[1], cr, yB, yE - 10, trim, true); }
    // square antae where the portico meets the wall
    for (const sx of [-1, 1]) bx(k, sx * a - 4, yB, e - 1, sx * a + 4, yE - 10, e + 4, trim);
    // the tall central door with a dark transom, and the windows behind the columns
    const d = R(k, 0, e);
    if (k === 0) K.panel('front', 0, yB, 16, 30, e, [70, 52, 38]);
    if (k === 2) K.panel('back', 0, yB, 16, 30, -e, [70, 52, 38]);
    if (k === 1) K.panel('right', 0, yB, 16, 30, e, [70, 52, 38]);
    if (k === 3) K.panel('left', 0, yB, 16, 30, -e, [70, 52, 38]);
    void d;
  }
  // the pediments, a little proud of the roof ends
  K.pediment(0, s + 1.6, a + 5, yE + 0.5, ph, 5, trim);
  K.pediment(0, -s + 3.4, a + 5, yE + 0.5, ph, 5, trim);
  K.pedimentSide(s + 1.6, 0, a + 5, yE + 0.5, ph, 5, trim, 1);
  K.pedimentSide(-s - 1.6, 0, a + 5, yE + 0.5, ph, 5, trim, -1);
  // ---- the dome ----
  const yP = yE + rise + 10, rc = a * 0.93, rd = a * 0.76, yC = H * 0.545, yA = H * 0.61, rT = a * 0.16;
  // a square base with cut corners rising out of the roofs
  const ped = K.chamfer(a * 1.02, a * 1.02, a * 0.3);
  K.ring(ped, yE, yP, st, FACADE.plain); K.cap(ped, yP, K.shade(st, 0.95));
  K.band(ped, yP - 3, 3, 1.5, trim);
  // the drum, ringed by columns
  const nC = 24, drum = K.ngon(rd, nC, 0, 0, Math.PI / nC);
  K.ring(drum, yP, yC, st, FACADE.classic);
  K.cyl(0, yP, 0, rc + 4, 3, trim, nC);                              // the ring the columns stand on
  for (let i = 0; i < nC; i++) { const an = i / nC * TAU; K.column(Math.cos(an) * rc, Math.sin(an) * rc, 3, yP + 3, yC, trim); }
  const ent = K.ngon(rc + 4, nC, 0, 0, Math.PI / nC);
  K.ring(ent, yC, yC + 7, trim, FACADE.plain); K.cap(ent, yC + 7, K.shade(trim, 0.95)); K.cap(ent, yC, K.shade(trim, 0.7), false);
  K.band(ent, yC + 5, 2.5, 1.5, trim);
  // a balustrade round the top of the colonnade (a low rail on posts)
  for (let i = 0; i < nC; i++) {
    const a0 = (i + 0.5) / nC * TAU, a1 = (i + 1.5) / nC * TAU, r = rc + 2.5;
    K.seg(Math.cos(a0) * r, Math.sin(a0) * r, Math.cos(a1) * r, Math.sin(a1) * r, 0.9, yC + 7, yC + 11.5, trim);
  }
  // the attic over the colonnade, with pilasters and small windows
  const att = K.ngon(rd + 1, nC, 0, 0, Math.PI / nC);
  K.ring(att, yC + 7, yA, st, FACADE.plain); K.cap(att, yA, K.shade(st, 0.9));
  for (let i = 0; i < nC; i++) {
    const an = i / nC * TAU, x = Math.cos(an) * (rd + 1.6), z = Math.sin(an) * (rd + 1.6);
    if (i % 2) K.seg(x - Math.sin(an) * 2.4, z + Math.cos(an) * 2.4, x + Math.sin(an) * 2.4, z - Math.cos(an) * 2.4, 1.4, yC + 10, yA - 3, glass);
  }
  K.band(att, yA - 2.5, 2.5, 1.6, trim);
  // the ribbed dome: a tall Renaissance profile (Rumbold modelled it on St. Peter's)
  const yD = yA + 1, hD = H * 0.255;
  STL_CV.ribDome(K, 0, yD, 0, rd + 0.5, hD, rT, 16, 7, domeC, ribC, 1.3);
  // four small round-topped dormers (lucarnes) low on the dome, one over each wing
  for (let k = 0; k < 4; k++) {
    const an = k * Math.PI / 2 + Math.PI / 2, x = Math.cos(an) * (rd - 4), z = Math.sin(an) * (rd - 4);
    K.box(x - 4, yD + 2, z - 4, x + 4, yD + 13, z + 4, trim);
    K.cyl(x, yD + 13, z, 4.4, 2, trim, 8);
  }
  // the lantern: a ring of small columns, a cornice and a little dome with a ball and spike
  const yL = yD + hD;
  K.cyl(0, yL, 0, rT + 1.5, 3, trim, 12);
  K.cyl(0, yL + 3, 0, rT * 0.55, H * 0.05, glass, 10);
  for (let i = 0; i < 8; i++) { const an = i / 8 * TAU; K.cyl(Math.cos(an) * rT * 0.85, yL + 3, Math.sin(an) * rT * 0.85, 1.2, H * 0.05, trim, 6); }
  const yL2 = yL + 3 + H * 0.05;
  K.cyl(0, yL2, 0, rT + 1.2, 3, trim, 12);
  K.dome(0, yL2 + 3, 0, rT + 0.5, H * 0.03, domeC, 12, rT + 0.5, 4);
  const yS = yL2 + 3 + H * 0.03;
  K.cyl(0, yS - 1, 0, 1.6, 4, trim, 8);
  K.dome(0, yS + 3, 0, 2.2, 2.6, [200, 180, 120], 8, 2.2, 3);
  K.cyl(0, yS + 4, 0, 0.6, Math.max(2, H - yS - 4), [60, 64, 62], 6);
};

// ---------- Union Station ----------
// The grey stone Romanesque head house along the street, its steep red tile roofs, round corner turrets and
// gabled dormers (Link drew on the walled city of Carcassonne), the 230 ft clock tower near its east end with
// its steep roof and little corner turrets, and behind it the long low steel train shed.
STL.unionstation = K => {
  const u = K.hw, v = K.hd, H = K.H, st = K.col, stL = K.shade(st, 1.08), stD = K.shade(st, 0.82), tile = '#94483a', glass = [52, 56, 62];
  const zf = v - 6, zb = v - v * 0.62, yE = H * 0.24, rise = (zf - zb) * 0.55;  // the head house: front, back, eaves, roof
  // ---- the train shed: five low spans of grey roof on steel, ridges running back from the head house ----
  const sx0 = -u + 6, sx1 = u - 6, yS = H * 0.1, n = 5, sw = (sx1 - sx0) / n, shedC = '#7a7d80';
  K.ring(K.rect((sx1 - sx0) / 2, (zb - 2 - (-v)) / 2, 0, (zb - 2 - v) / 2), 0, yS, '#6a5048', FACADE.ind);
  for (let i = 0; i < n; i++) {
    const x0 = sx0 + i * sw, x1 = x0 + sw, cx = (x0 + x1) / 2, r = H * 0.075;
    STL_CV.gable(K, x0, x1, -v, zb - 1, yS, r, K.shade(shedC, 1 - (i % 2) * 0.05), 'z');
    // the raised strip of skylights along each ridge (a monitor)
    K.box(cx - sw * 0.1, yS + r - 4, -v + 8, cx + sw * 0.1, yS + r + 5, zb - 8, [74, 80, 86], 3);
    STL_CV.gable(K, cx - sw * 0.13, cx + sw * 0.13, -v + 7, zb - 7, yS + r + 5, sw * 0.06, shedC, 'z');
    // the shed's gable end facing away from the street, filled with glass
    STL_CV.tri(K, [x0, yS, -v - 0.4], [x1, yS, -v - 0.4], [cx, yS + r, -v - 0.4], [0, 0, -1], [70, 76, 82], 3);
  }
  // ---- the head house ----
  K.ring(K.rect(u, (zf - zb) / 2, 0, (zf + zb) / 2), 0, yE, st, FACADE.punched);
  K.band(K.rect(u, (zf - zb) / 2, 0, (zf + zb) / 2), 0, 10, 1.5, stD);         // a rough stone base
  K.band(K.rect(u, (zf - zb) / 2, 0, (zf + zb) / 2), yE - 4, 4, 2, stL);       // the eaves cornice
  STL_CV.hip(K, -u - 2, u + 2, zb - 2, zf + 2, yE, rise, tile);
  // a row of round-arched openings along the ground floor
  K.panels('front', -u + 40, u - 40, 15, 10, 14, 18, zf, [58, 52, 48], 3, true);
  // gabled wall dormers along the roof, their stone faces carrying on up from the wall
  for (const x of [-u * 0.82, -u * 0.25, u * 0.3, u * 0.47, u * 0.64, u * 0.81]) STL_CV.dormer(K, x, zf + 0.5, yE - 4, 22, 24, st, tile, glass);
  // the round corner turrets with tall conical roofs
  for (const sx of [-1, 1]) {
    const x = sx * (u - 16), z = zf - 14, r = 17;
    K.cyl(x, 0, z, r, yE + 26, st, 14); K.band(K.ngon(r, 14, x, z), yE + 22, 4, 1.5, stL);
    K.cone(x, yE + 26, z, r + 2.5, H * 0.17, tile, 14);
    K.cyl(x, yE + 26 + H * 0.17 - 2, z, 0.8, 12, [60, 60, 60], 4);
  }
  // the grand hall's front: a wide gable with the great arched window, three arched doors below
  const gx = u * 0.05, gw = u * 0.17, gy = yE + 16, gr = gw * 1.15;
  K.box(gx - gw, 0, zb + 10, gx + gw, gy, zf + 3, st);
  STL_CV.gable(K, gx - gw - 2, gx + gw + 2, zb + 8, zf + 4, gy, gr, tile, 'z');
  K.pediment(gx, zf + 4.6, gw + 2, gy, gr, 1.4, st);
  K.panel('front', gx, yE * 0.42, gw * 1.2, yE * 0.38, zf + 3, glass, 3, true);
  K.panels('front', gx - gw * 0.55, gx + gw * 0.55, 3, 0, 15, 22, zf + 3, [70, 52, 38], 0, true);
  STL_CV.disc(K, 'front', gx, gy + gr * 0.36, 9, zf + 4.6, glass, 3);
  for (const sx of [-1, 1]) { K.cyl(gx + sx * (gw + 2), 0, zf + 1, 6, gy + 14, st, 10); K.cone(gx + sx * (gw + 2), gy + 14, zf + 1, 7.5, 26, tile, 10); }
  // ---- the clock tower ----
  const tt = Math.min(H * 0.075, u * 0.12), tx = -u * 0.52, tz = zf - tt + 5, yT = H * 0.62;
  const tw = K.rect(tt, tt, tx, tz);
  K.ring(tw, 0, yT, st, FACADE.punched); K.cap(tw, yT, stD);
  K.band(tw, 0, 12, 2, stD);
  for (const y of [yE - 4, yT * 0.72]) K.band(tw, y, 3, 1.5, stL);
  // buttresses on the corners all the way up
  for (const [cx, cz] of tw) K.box(cx - 3.5, 0, cz - 3.5, cx + 3.5, yT - 6, cz + 3.5, stL);
  // the clocks, one on each face
  const yk = yT - 24, kr = tt * 0.32;
  STL_CV.clock(K, 'front', tx, yk, kr, tz + tt);
  STL_CV.clock(K, 'back', -tx, yk, kr, tz - tt);
  STL_CV.clock(K, 'right', -tz, yk, kr, tx + tt);
  STL_CV.clock(K, 'left', tz, yk, kr, tx - tt);
  // the corbelled cornice at the top of the shaft, the corner turrets and the tall steep roof
  K.band(tw, yT - 3, 5, 3, stL);
  for (const [cx, cz] of tw) {
    K.cyl(cx, yT - 26, cz, 6, 34, st, 10); K.cone(cx, yT + 8, cz, 7.5, H * 0.1, tile, 10);
  }
  K.pyramid(K.rect(tt + 1, tt + 1, tx, tz), yT + 2, H * 0.3, tile);
  // small dormers in the tower roof
  for (const [fx, fz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
    const x = tx + fx * (tt * 0.62), z = tz + fz * (tt * 0.62);
    K.box(x - 4 - Math.abs(fz) * 0, yT + 16, z - 4, x + 4, yT + 30, z + 4, st);
    K.pyramid(K.rect(5, 5, x, z), yT + 30, 9, tile);
  }
  K.cyl(tx, yT + 2 + H * 0.3 - 3, tz, 1, H - (yT + H * 0.3 - 1), [60, 60, 62], 6);
};

// ---------- City Hall ----------
// Modelled on the Paris Hotel de Ville: orange-red brick with pale stone trim, steep slate roofs, tall pavilion
// roofs on its four corner pavilions and the centre, and a central belfry tower with an open lantern.
STL.cityhall = K => {
  const u = K.hw, v = K.hd, H = K.H, br = K.shade('#a65c44', 0.96), sto = '#ddd4c2', slate = K.roof, glass = [46, 50, 56];
  const yE = H * 0.6, zf = v - 6, zb = -v + 6;          // the eaves; the main front and back walls
  const body = K.rect(u - 6, (zf - zb) / 2, 0, (zf + zb) / 2);
  K.ring(body, 10, yE, br, FACADE.punched);
  K.band(body, 0, 10, 2, sto);                           // the stone base
  for (const y of [H * 0.2, H * 0.4]) K.band(body, y, 2, 0.8, sto);   // string courses between floors
  K.band(body, yE - 5, 5, 2.4, sto);                     // the cornice
  STL_CV.hip(K, -u + 4, u - 4, zb - 2, zf + 2, yE, H * 0.3, slate);
  // pavilions: px is the middle, hw the half width, y the eaves, r its roof's height
  const pav = (px, pz, hw, hd, y, r, flat) => {
    const o = K.rect(hw, hd, px, pz);
    K.ring(o, 10, y, br, FACADE.punched); K.band(o, 0, 10, 2, sto);
    for (const yy of [H * 0.2, H * 0.4]) K.band(o, yy, 2, 0.8, sto);
    K.band(o, y - 5, 5, 2.4, sto);
    for (const [cx, cz] of o) K.box(cx - 3, 10, cz - 3, cx + 3, y - 5, cz + 3, sto);   // stone quoins on the corners
    STL_CV.hip(K, px - hw - 1, px + hw + 1, pz - hd - 1, pz + hd + 1, y, r, slate, flat);
    // a thin iron cresting rail round the edge of the flat top
    if (flat) {
      const t = K.rect(hw + 1 - (Math.min(hw, hd) + 1 - flat), hd + 1 - (Math.min(hw, hd) + 1 - flat), px, pz);
      for (let i = 0; i < 4; i++) { const p = t[i], q = t[(i + 1) % 4]; K.seg(p[0], p[1], q[0], q[1], 0.5, y + r, y + r + 3, [70, 72, 76]); }
    }
  };
  const cw = u * 0.15;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) pav(sx * (u - cw), sz * (v - v * 0.3), cw, v * 0.3, yE + 10, H * 0.42, cw * 0.32);
  // the centre pavilion on the front, a little taller
  pav(0, zf - v * 0.18, u * 0.13, v * 0.2, yE + 16, H * 0.34, u * 0.04);
  // its arched entrance with steps, and the pale stone frames of the windows on the pavilions
  K.panel('front', 0, 6, 18, 26, zf + v * 0.02, [70, 52, 38], 0, true);
  K.box(-24, 0, zf + v * 0.02, 24, 6, zf + v * 0.02 + 12, sto);
  // dormers along the long roofs, front and back
  for (const x of [-u * 0.56, -u * 0.4, -u * 0.24, u * 0.24, u * 0.4, u * 0.56]) {
    STL_CV.dormer(K, x, zf - 2, yE - 2, 12, 18, sto, slate, glass);
  }
  // the central tower: a square brick belfry, a clock, a steep roof and an open lantern with a spire
  const tt = u * 0.075, tz = -v * 0.12, yT = H * 1.18;
  const tw = K.rect(tt, tt, 0, tz);
  K.ring(tw, yE, yT, br, FACADE.punched); K.band(tw, yT - 5, 5, 2, sto);
  for (const [cx, cz] of tw) K.box(cx - 2.5, yE, cz - 2.5, cx + 2.5, yT - 5, cz + 2.5, sto);
  STL_CV.clock(K, 'front', 0, yT - 18, tt * 0.5, tz + tt);
  STL_CV.clock(K, 'back', 0, yT - 18, tt * 0.5, tz - tt);
  STL_CV.hip(K, -tt - 1, tt + 1, tz - tt - 1, tz + tt + 1, yT, H * 0.16, slate, tt * 0.45);
  const yL = yT + H * 0.16;
  for (const [cx, cz] of K.rect(tt * 0.42, tt * 0.42, 0, tz)) K.box(cx - 1.4, yL, cz - 1.4, cx + 1.4, yL + H * 0.1, cz + 1.4, sto);
  K.box(-tt * 0.5, yL + H * 0.1, tz - tt * 0.5, tt * 0.5, yL + H * 0.1 + 3, tz + tt * 0.5, sto);
  K.pyramid(K.rect(tt * 0.5, tt * 0.5, 0, tz), yL + H * 0.1 + 3, H * 0.14, slate);
  K.cyl(0, yL + H * 0.24, tz, 0.7, 10, [60, 60, 62], 4);
  // tall brick chimneys on the roof
  for (const sx of [-1, 1]) for (const x of [u * 0.33, u * 0.55]) K.box(sx * x - 4, yE + H * 0.1, -6, sx * x + 4, yE + H * 0.36, 2, br);
};

// ---------- Soldiers Memorial ----------
// A square limestone Art Deco temple on a terrace: two closed halls either side of a tall open passage straight
// through the middle, square columns in its mouths, a stepped attic, and four big sculpture groups on the corners
// of the terrace by the steps.
STL.soldiers = K => {
  const u = K.hw, v = K.hd, H = K.H, ls = K.col, lsD = K.shade(ls, 0.88), lsL = K.shade(ls, 1.04), dark = [52, 50, 48];
  const yT = 8, bx = u * 0.7, bz = v * 0.6, pw = u * 0.2, yM = H * 0.82, yP = H * 0.62;
  // the terrace and its steps front and back
  const ter = K.rect(u - 2, v - 12);
  K.ring(ter, 0, yT, lsD, FACADE.plain); K.cap(ter, yT, K.shade(ls, 0.95));
  for (const sz of [-1, 1]) for (let i = 0; i < 3; i++) {
    const z0 = sz * (v - 12), z1 = sz * (v - 12 + 3.5 * (i + 1)), w = pw + 8 + i * 0.6;
    K.box(-w, 0, Math.min(z0, z1), w, yT * (3 - i) / 3.5, Math.max(z0, z1), K.shade(ls, 0.96 + i * 0.02));
  }
  // the two halls either side of the passage
  for (const sx of [-1, 1]) {
    const o = K.rect((bx - pw) / 2, bz, sx * (bx + pw) / 2, 0);
    K.ring(o, yT, yM, ls, FACADE.plain); K.cap(o, yM, lsD);
    // tall narrow windows set in the side walls, and fluted pilasters between them
    K.panels(sx > 0 ? 'right' : 'left', -bz * 0.6, bz * 0.6, 3, yT + 14, 8, yM - yT - 34, sx * bx, dark, 3);
  }
  // the passage: the bridge over it (the attic and its inscription band), square columns in each mouth
  K.box(-pw - 0.5, yP, -bz, pw + 0.5, yM, bz, ls);
  K.box(-pw, yP - 2, -bz - 0.8, pw, yP, bz + 0.8, lsD);
  for (const sz of [-1, 1]) {
    for (const x of [-pw / 3, pw / 3]) K.box(x - 4, yT, sz * bz - 4, x + 4, yP - 2, sz * bz + 4, lsL);
    // the inscription band over the opening (darker lines of carved letters)
    for (let i = 0; i < 2; i++) K.box(-pw * 0.8, yP + 5 + i * 6, sz * (bz + 0.3) - 0.3, pw * 0.8, yP + 7.5 + i * 6, sz * (bz + 0.3) + 0.3, [150, 144, 130]);
  }
  K.cap(K.rect(pw, bz, 0, 0), yP - 2.2, lsD, false);   // the passage ceiling
  // the cornice round the whole block, then the stepped attic
  const all = K.rect(bx, bz);
  K.band(all, yM - 4, 4, 2, lsL);
  // three plain stone tiers, each a little smaller, every top the same pale limestone as the walls
  const tiers = [[0.9, 0.88, yM, yM + (H - yM) * 0.45], [0.74, 0.7, yM + (H - yM) * 0.45, yM + (H - yM) * 0.78], [0.55, 0.5, yM + (H - yM) * 0.78, H]];
  for (const [kx, kz, y0, y1] of tiers) {
    const o = K.rect(bx * kx, bz * kz);
    K.ring(o, y0, y1 - 1.5, ls, FACADE.plain);
    K.ring(K.grow(o, 0.8), y1 - 1.5, y1, lsL, FACADE.plain);   // a thin coping along the top edge
    K.cap(K.grow(o, 0.8), y1, K.shade(ls, 0.94));
  }
  // pilasters on the halls' front and back faces
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const x of [pw + 6, bx - 6]) K.box(sx * x - 3, yT, sz * bz - 1.5, sx * x + 3, yM - 4, sz * bz + 1.5, lsL);
  // the four sculpture groups on their plinths at the corners of the steps: a figure with a horse, or two
  // standing figures (carved in the same limestone)
  const fig = (x, z, h, f) => {
    K.box(x - 2.6, 22, z - 2, x + 2.6, 22 + h * 0.55, z + 2, lsL);         // the robe
    K.box(x - 3.2, 22 + h * 0.5, z - 2.2, x + 3.2, 22 + h * 0.78, z + 2.2, lsL);   // shoulders
    K.dome(x, 22 + h * 0.78, z, 2, h * 0.2, lsL, 8, 2, 3);                  // head
    if (f) K.strut([x + 3, 22 + h * 0.75, z], [x + 6, 22 + h * 1.05, z + 1], 0.9, lsL);   // a raised arm
  };
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * (pw + 22), z = sz * (v - 22);
    K.box(x - 13, yT, z - 9, x + 13, 22, z + 9, lsD); K.band(K.rect(13, 9, x, z), 20, 2, 1, lsL);
    if (sz > 0) {
      // a horse with a figure leading it
      const hx = x - sx * 3;
      K.box(hx - 9, 30, z - 3.2, hx + 9, 38, z + 3.2, lsL);
      for (const lx of [-7, 7]) for (const lz of [-2, 2]) K.box(hx + lx - 1.2, 22, z + lz - 1.2, hx + lx + 1.2, 31, z + lz + 1.2, lsL);
      K.strut([hx + sx * 8, 36, z], [hx + sx * 12, 46, z], 2.2, lsL); K.box(hx + sx * 12 - 3, 44, z - 2, hx + sx * 12 + 3, 48, z + 2, lsL);
      fig(x + sx * 9, z - 3, 22, true);
    } else { fig(x - 4, z, 24, true); fig(x + 5, z, 21, false); }
  }
};

// ---------- Old Cathedral ----------
// The Basilica of St. Louis, King of France: a small grey limestone Greek Revival church, a portico of four
// Doric columns under a pediment on its narrow front, and a square stone steeple in stages rising behind it.
STL.oldcathedral = K => {
  const u = K.hw, v = K.hd, H = K.H, ls = K.col, lsD = K.shade(ls, 0.86), lsL = K.shade(ls, 1.04), roofC = K.roof, glass = [50, 54, 60];
  const yB = 6, yE = H * 0.34, pd = v * 0.17, zf = v - pd, w = u * 0.92, rise = w * 0.36;
  // the nave: plain walls with tall round-arched windows down each side, a low gabled roof
  const nave = K.rect(w, (zf + v - 2) / 2 * 0 + (zf - (-v + 2)) / 2, 0, (zf + (-v + 2)) / 2);
  K.ring(K.grow(nave, 1.5), 0, yB, lsD, FACADE.plain);
  K.ring(nave, yB, yE, ls, FACADE.plain);
  K.band(nave, yE - 3, 3, 2, lsL);
  // (a panel on the right-hand wall counts along it the other way, so its range is turned round)
  const wz0 = -v * 0.62, wz1 = zf - 24, wst = (wz1 - wz0) / 4;
  K.panels('left', wz0, wz1, 5, yB + 10, 9, yE - yB - 26, -w, glass, 3, true);
  K.panels('right', -wz1, -wz0, 5, yB + 10, 9, yE - yB - 26, w, glass, 3, true);
  // flat pilasters between the windows
  for (const sx of [-1, 1]) for (let i = 0; i <= 5; i++) { const z = wz0 - wst / 2 + i * wst; K.box(sx * w - 2, yB, z - 2.5, sx * w + 2, yE - 3, z + 2.5, lsL); }
  STL_CV.gable(K, -w - 3, w + 3, -v + 1, v - 1, yE, rise, roofC, 'z');
  K.pediment(0, -v + 3.5, w + 3, yE, rise, 3, ls);
  // the portico: floor, steps, four Doric columns, entablature and pediment
  K.box(-w - 1, 0, zf - 2, w + 1, yB, v, lsD);
  for (let i = 0; i < 3; i++) K.box(-w * 0.8 - i * 0.6, 0, v, w * 0.8 + i * 0.6, yB * (3 - i) / 3.4, v + 3.5 * (i + 1), K.shade(ls, 0.94 + i * 0.03));
  const cr = u * 0.075;
  K.colonnade(-w + cr * 1.6, w - cr * 1.6, v - cr * 1.6 - 1, 4, cr, yB, yE - 9, lsL);
  K.box(-w - 2, yE - 9, zf - 1, w + 2, yE, v + 0.5, lsL);
  K.box(-w - 2.5, yE - 2.5, zf, w + 2.5, yE + 0.5, v + 1.5, K.shade(lsL, 1.03));
  K.pediment(0, v + 1.5, w + 4, yE + 0.5, rise * (w + 4) / (w + 3), 4, lsL);
  K.panel('front', 0, yB, 16, 30, zf, [76, 56, 40]);
  for (const x of [-w * 0.6, w * 0.6]) K.panel('front', x, yB + 6, 9, 22, zf, [76, 56, 40]);
  // the steeple, standing on the roof just behind the pediment
  const tt = w * 0.34, tz = zf - tt - 6, y1 = yE + rise + 4, y2 = y1 + H * 0.13, y3 = y2 + H * 0.13, y4 = y3 + H * 0.06;
  const t1 = K.rect(tt, tt, 0, tz);
  K.prism(t1, yE, y1, ls, FACADE.plain, lsD);
  K.prism(K.rect(tt * 0.96, tt * 0.96, 0, tz), y1, y2, ls, FACADE.plain, lsD);
  K.band(K.rect(tt * 0.96, tt * 0.96, 0, tz), y2 - 3, 3, 2, lsL);
  for (const [cx, cz] of K.rect(tt * 0.96, tt * 0.96, 0, tz)) K.box(cx - 2.5, y1, cz - 2.5, cx + 2.5, y2 - 3, cz + 2.5, lsL);
  // the belfry stage with an arched louvred opening on each face, and a clock above the front one
  const t2 = tt * 0.78;
  K.prism(K.rect(t2, t2, 0, tz), y2, y3, ls, FACADE.plain, lsD);
  K.band(K.rect(t2, t2, 0, tz), y3 - 2.5, 2.5, 1.6, lsL);
  K.panel('front', 0, y2 + 4, t2 * 0.8, (y3 - y2) * 0.45, tz + t2, [54, 50, 46], 0, true);
  K.panel('back', 0, y2 + 4, t2 * 0.8, (y3 - y2) * 0.45, tz - t2, [54, 50, 46], 0, true);
  K.panel('right', -tz, y2 + 4, t2 * 0.8, (y3 - y2) * 0.45, t2, [54, 50, 46], 0, true);
  K.panel('left', tz, y2 + 4, t2 * 0.8, (y3 - y2) * 0.45, -t2, [54, 50, 46], 0, true);
  K.panel('front', 0, y1 + (y2 - y1) * 0.3, tt * 0.5, (y2 - y1) * 0.4, tz + tt * 0.96, [54, 50, 46], 0, true);
  // a smaller square stage, an eight-sided cupola, and the cross
  const t3 = tt * 0.56;
  K.prism(K.rect(t3, t3, 0, tz), y3, y4, ls, FACADE.plain, lsD);
  K.band(K.rect(t3, t3, 0, tz), y4 - 2, 2, 1.2, lsL);
  const oct = K.ngon(t3 * 0.78, 8, 0, tz, Math.PI / 8), y5 = y4 + H * 0.05;
  K.prism(oct, y4, y5, ls, FACADE.plain, lsD);
  K.pyramid(oct, y5, Math.max(6, H - y5 - 14), roofC);
  K.box(-0.8, H - 15, tz - 0.8, 0.8, H, tz + 0.8, [190, 170, 110]);
  K.box(-4, H - 7, tz - 0.8, 4, H - 5.4, tz + 0.8, [190, 170, 110]);
};

// ---------- Enterprise Center ----------
// The hockey arena: a big rounded-rectangle bowl of red-brown brick with a band of glass near the top, a low
// curved silver roof, and the tall glass entrance hall on its front corner at 14th and Clark.
STL.enterprise = K => {
  const u = K.hw, v = K.hd, H = K.H, brk = K.col, brkL = K.shade(brk, 1.1), pre = '#d6cbb8', roofC = K.roof, glass = [70, 92, 104];
  const y1 = H * 0.4, y2 = H * 0.48, y3 = H * 0.74, y4 = H * 0.8, N = 48;
  // the outline: a rectangle with big rounded corners
  const o = STL_CV.squircle(u - 4, v - 4, 4.5, N);
  // the walls: a dark base, brick, a band of windows all round, more brick, and a pale precast cornice
  K.ring(o, 0, y1, brk, FACADE.plain);
  K.band(o, 0, 8, 1.2, K.shade(brk, 0.75));
  K.ring(K.grow(o, -1.5), y1, y2, glass, FACADE.curtain);
  K.ring(o, y2, y3, brk, FACADE.plain);
  K.ring(o, y3, y4, pre, FACADE.plain);
  for (const y of [y1 - 3, y2]) K.band(o, y, 3, 1.4, pre);
  K.band(o, y4 - 2, 2, 2, pre);
  // brick piers rising up the walls, stepping over the window band
  for (let i = 0; i < N; i += 2) {
    const [x, z] = o[i], [x2, z2] = o[(i + 1) % N], dx = x2 - x, dz = z2 - z, l = Math.hypot(dx, dz) || 1, nx = dz / l, nz = -dx / l;
    const sg = (x * nx + z * nz) > 0 ? 1 : -1;
    for (const [ya, yb] of [[8, y1 - 3], [y2 + 3, y3]]) K.seg(x, z, x + sg * nx * 2.5, z + sg * nz * 2.5, 3, ya, yb, brkL);
  }
  // the roof: a gentle curve from the cornice up to a broad flat crown
  let prev = K.grow(o, -2), py = y4;
  for (let j = 1; j <= 4; j++) {
    const t = j / 4, k = 1 - 0.42 * Math.sin(t * Math.PI / 2), ring = STL_CV.squircle((u - 6) * k, (v - 6) * k, 4.5 - t, N), yy = y4 + (H - y4) * Math.sin(t * Math.PI / 2);
    K.loft(prev, py, ring, yy, K.shade(roofC, 0.9 + t * 0.12)); prev = ring; py = yy;
  }
  K.cap(prev, py, K.shade(roofC, 1.03));
  // the main entrance on the front corner (14th and Clark): a tall glass hall, its curved glass face held by
  // white mullions, under a flat white roof slab that overhangs it
  const ex = -u * 0.66, ez = v * 0.62, er = Math.min(u, v) * 0.34, eH = H * 0.66, eo = K.ngon(er, 24, ex, ez);
  K.ring(eo, 0, eH, glass, FACADE.curtain); K.cap(eo, eH, pre);
  K.ribs(eo, 0, eH - 2, 9, 1.2, 1.4, [226, 228, 230]);
  K.band(eo, eH - 1, 4, 4, [232, 230, 226]);
  for (const y of [H * 0.2, H * 0.42]) K.band(eo, y, 1.5, 0.6, [226, 228, 230]);
  // a lit sign band round the top of the glass hall
  K.band(eo, eH - 8, 5, 0.8, [200, 40, 44]);
  // a second glass entrance in the middle of the front, with a canopy and a lit sign over it
  K.box(-u * 0.2, 0, v - 16, u * 0.2, H * 0.36, v - 1, glass, 3);
  for (let i = 0; i <= 8; i++) { const x = -u * 0.2 + i * u * 0.05; K.box(x - 0.8, 0, v - 1, x + 0.8, H * 0.36, v + 0.2, [226, 228, 230]); }
  K.box(-u * 0.2 - 2, H * 0.36, v - 17, u * 0.2 + 2, H * 0.36 + 4, v + 1, pre);
  K.box(-u * 0.2 - 4, 30, v - 1, u * 0.2 + 4, 33, v + 10, pre);
  K.glow(-u * 0.14, H * 0.4, v - 6, u * 0.14, H * 0.46, v - 3.5, [214, 50, 52], true);
};

// ---------- Gateway Tower ----------
// A plain 1960s office slab of 21 floors: long pale sides drawn in strong vertical piers, solid end walls, a
// glass lobby set back under the first floor, and a penthouse with the KMOV broadcast mast on the roof.
STL.gatewaytower = K => {
  const u = K.hw, v = K.hd, H = K.H, pale = K.col, paleL = K.shade(pale, 1.05), glass = [40, 46, 50], yL = 24;
  // the lobby, set back behind the piers
  const lob = K.rect(u - 8, v - 8);
  K.ring(lob, 0, yL, glass, FACADE.curtain);
  // the slab: long faces with tall glass strips between piers, end walls plain stone
  const tw = K.rect(u, v);
  K.wall(tw[0], tw[1], yL, H - 10, glass, FACADE.curtain); K.wall(tw[2], tw[3], yL, H - 10, glass, FACADE.curtain);
  K.wall(tw[1], tw[2], yL, H - 10, pale, FACADE.plain); K.wall(tw[3], tw[0], yL, H - 10, pale, FACADE.plain);
  K.cap(tw, yL, pale, false);
  // the piers down the long faces, from the ground to the parapet, and the floor lines faintly between
  const nP = Math.max(12, Math.round(2 * u / 9));
  for (const sz of [-1, 1]) for (let i = 0; i <= nP; i++) {
    const x = -u + 2 + i * (2 * u - 4) / nP;
    K.box(x - 1.8, 0, sz * v - (sz > 0 ? 0.5 : 4), x + 1.8, H - 8, sz * v + (sz > 0 ? 4 : 0.5), paleL);
  }
  // the end walls stand a touch proud as solid slabs
  for (const sx of [-1, 1]) K.box(sx * u - 2, 0, -v - 3, sx * u + 2, H - 8, v + 3, pale);
  // the parapet and roof
  const par = K.rect(u + 2, v + 3);
  K.ring(par, H - 10, H, pale, FACADE.plain); K.cap(par, H, K.roof);
  K.band(par, H - 1, 1.5, 0.8, paleL);
  // the penthouse, the KMOV mast and a dish
  K.prism(K.rect(u * 0.32, v * 0.55, -u * 0.1, 0), H, H + 22, pale, FACADE.plain, K.roof);
  K.cyl(u * 0.3, H, 0, 2, 44, [176, 60, 50], 6);
  K.cyl(u * 0.3, H + 44, 0, 0.8, 14, [200, 200, 204], 4);
  for (const y of [H + 18, H + 34]) K.box(u * 0.3 - 6, y, -1, u * 0.3 + 6, y + 2, 1, [200, 200, 204]);
  K.dome(u * 0.15, H + 8, v * 0.45, 7, 4, [222, 222, 222], 10, 7, 3);
  K.cyl(u * 0.15, H, v * 0.45, 1.4, 8, [150, 150, 150], 6);
  // entrance canopy
  K.box(-u * 0.25, yL - 4, v - 8, u * 0.25, yL - 1, v + 12, paleL);
};

// ---------- Stifel Theatre (Peabody Opera House) ----------
// The 1934 Kiel Opera House: a long pale limestone block facing Market Street, its raised centre a tall row of
// arched windows between square columns over the doors, carved bands above, and the stage house rising behind.
STL.peabody = K => {
  const u = K.hw, v = K.hd, H = K.H, ls = K.col, lsL = K.shade(ls, 1.05), lsD = K.shade(ls, 0.88), glass = [44, 50, 58];
  const zf = v - 10, yE = H * 0.78, cw = u * 0.56, yC = H * 0.92;
  // the main block: plain stone walls with small windows on the side parts
  const body = K.rect(u, (zf + v - 2) / 2 * 0 + (zf + v - 2) / 2, 0, (zf - v + 2) / 2);
  K.ring(body, 0, yE, ls, FACADE.classic);
  K.band(body, 0, 8, 1.5, lsD);
  K.band(body, yE - 4, 4, 2, lsL);
  K.cap(body, yE, K.roof);
  // the raised centre on the front, standing a little forward and taller
  const ctr = K.rect(cw, 12, 0, zf - 2);
  K.ring(ctr, 0, yC, ls, FACADE.plain); K.cap(ctr, yC, K.roof);
  K.band(ctr, yC - 4, 4, 2, lsL);
  K.box(-cw + 4, yE - 20, 0, cw - 4, yC, zf - 12, ls);
  // the tall arched windows and the square columns between them
  const n = 7, sp = (2 * cw - 30) / n;
  for (let i = 0; i < n; i++) {
    const x = -cw + 15 + sp * (i + 0.5);
    K.panel('front', x, H * 0.18, sp * 0.62, H * 0.44, zf + 10, glass, 3, true);
  }
  for (let i = 0; i <= n; i++) {
    const x = -cw + 15 + sp * i;
    K.box(x - 3.5, 8, zf + 10, x + 3.5, H * 0.72, zf + 14, lsL);
    K.box(x - 4.5, H * 0.72, zf + 10, x + 4.5, H * 0.74, zf + 14.5, lsL);
  }
  // the carved band over the windows (the names over the doors), as two rows of slightly darker lettering
  for (let i = 0; i < 2; i++) K.box(-cw * 0.7, H * 0.78 + i * 6, zf + 10, cw * 0.7, H * 0.78 + i * 6 + 2.5, zf + 10.8, [168, 160, 142]);
  // the doors at street level with a canopy over them
  K.panels('front', -cw * 0.6, cw * 0.6, 6, 8, 12, 18, zf + 10, [64, 50, 38]);
  K.box(-cw * 0.7, 30, zf + 10, cw * 0.7, 33, zf + 24, lsD);
  K.glow(-cw * 0.7, 30, zf + 23.6, cw * 0.7, 33, zf + 24.4, [250, 230, 180]);
  // terrace and steps along the front
  K.box(-cw - 4, 0, zf + 10, cw + 4, 4, v + 6, lsD);
  // the stage house, a tall plain box at the back
  K.prism(K.rect(u * 0.48, v * 0.32, 0, -v * 0.6), yE, H * 1.24, ls, FACADE.plain, K.roof);
  K.band(K.rect(u * 0.48, v * 0.32, 0, -v * 0.6), H * 1.24 - 3, 3, 1.5, lsL);
};
