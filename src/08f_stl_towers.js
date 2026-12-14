// ---------- St. Louis landmark buildings: downtown's tallest towers (modelled with the kit in 08e_stl_kit.js) ----------
STL_DEF.metsquare = { name: 'One Metropolitan Square', at: [0.8292, 0.4405], w: 250, d: 250, H: 890, set: 20, wall: '#b08c68', roof: '#4f7466', tower: true };
STL_DEF.attc = { name: 'AT&T Center', at: [0.8182, 0.4325], w: 250, d: 250, H: 882, set: 24, wall: '#b8968a', roof: '#6d6a6a', tower: true };
STL_DEF.eagleton = { name: 'Eagleton Courthouse', at: [0.8182, 0.441], w: 300, d: 220, H: 836, set: 30, wall: '#d6d0c4', roof: '#9aa0a0', tower: true };
STL_DEF.usbank = { name: 'US Bank Plaza', at: [0.8305, 0.4097], w: 345, d: 160, H: 726, set: 30, wall: '#4a3e36', roof: '#2f2f30', tower: true };
STL_DEF.bofa = { name: 'Bank of America Plaza', at: [0.8115, 0.4097], w: 270, d: 210, H: 576, set: 24, wall: '#8c6650', roof: '#4a4440', tower: true };
STL_DEF.laclede = { name: 'Laclede Gas Building', at: [0.8215, 0.4097], w: 270, d: 140, H: 602, set: 30, wall: '#c9c7c0', roof: '#6a6e72', tower: true };

// Helpers shared by the six towers (one object, so this file adds only one name to the shared scope)
const STL_T1 = {
  // A floor plan: a rectangle w by d either side of the middle whose four corners are cut away in n square
  // steps of s each, like a staircase seen from above. One step is a notched corner; many small steps make a
  // "sawtooth" chamfer (a 45 degree corner built out of little right angles).
  steps(w, d, n, s) {
    const q = [];
    for (let k = 0; k < n; k++) q.push([w - (n - k) * s, d - k * s], [w - (n - k) * s, d - (k + 1) * s]);
    q.push([w, d - n * s]);
    // the corner at front right (+x, +z), then the same corner mirrored round the other three
    const out = [...q];
    for (let i = q.length - 1; i >= 0; i--) out.push([q[i][0], -q[i][1]]);
    for (const p of q) out.push([-p[0], -p[1]]);
    for (let i = q.length - 1; i >= 0; i--) out.push([-q[i][0], q[i][1]]);
    return out;
  },
  // walls round an outline where each side can have its own colour and window pattern:
  // pick(i, len) returns [colour, facade] for side i (from point i to the next) of length len
  ringBy(K, pts, y0, y1, pick) {
    const s = K.area(pts) > 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length], [c, win] = pick(i, Math.hypot(q[0] - p[0], q[1] - p[1]));
      if (s) K.wall(q, p, y0, y1, c, win); else K.wall(p, q, y0, y1, c, win);
    }
  },
  // vertical ribs (piers, fins) standing out d from the sides of an outline that are longer than minLen,
  // every step along them, w wide, from y0 to y1; ends: also put one at each end of the side
  ribsOn(K, pts, y0, y1, step, w, d, c, minLen, ends) {
    const s = K.area(pts) > 0 ? 1 : -1;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length], dx = q[0] - p[0], dz = q[1] - p[1], len = Math.hypot(dx, dz);
      if (len < minLen) continue;
      const nx = s * dz / len, nz = -s * dx / len, m = Math.max(1, Math.round(len / step));
      for (let k = ends ? 0 : 1; k <= (ends ? m : m - 1); k++) {
        // keep end ribs just inside the corner so they do not stick out past the next wall
        const t = Math.min(1 - w / 2 / len, Math.max(w / 2 / len, k / m)), x = p[0] + dx * t, z = p[1] + dz * t;
        K.seg(x, z, x + nx * d, z + nz * d, w / 2, y0, y1, c);
      }
    }
  },
  // a triangle seen from both sides (points in the building's own x, y, z)
  tri2(K, a, b, c, col, mat) {
    const A = K.P(...a), B = K.P(...b), C = K.P(...c);
    col = K.c(col); K.L.tri(A, B, C, col, mat || 0); K.L.tri(A, C, B, col, mat || 0);
  },
  // the glass lobby at street level: a dark glass wall set in by inset round an outline, up to y, with
  // the floor above closed underneath (a soffit), so the tower seems to stand on its piers
  lobby(K, pts, y, inset, glass, soffit) {
    const g = K.grow(pts, -inset);
    K.ring(g, 0, y, glass, FACADE.curtain);
    K.cap(pts, y + 0.5, soffit, false);
  },
  // a pair of glass doors with a dark frame on the front wall at z, centred on x (sized for people)
  doors(K, x, z, w) {
    K.box(x - w / 2 - 2, 0, z, x + w / 2 + 2, 28, z + 1.5, [52, 50, 48]);
    K.box(x - w / 2, 0, z + 1.5, x + w / 2, 24, z + 2.2, [40, 52, 58], 3);
    K.box(x - 0.6, 0, z + 2.2, x + 0.6, 24, z + 2.8, [70, 66, 60]);
  },
};

// One Metropolitan Square (1989, HOK): the tallest building in St. Louis, the "pencil" of the skyline. A
// square granite shaft with notched corners on a seven storey granite base, its walls striped with granite piers
// and glass, ending in a steep copper-green pyramid with a gable on each face and little stepped turrets in the
// notches, topped by a slender finial.
STL.metsquare = K => {
  const H = K.H, G = K.col, Gd = K.shade(G, 0.84), Gl = K.shade(G, 1.1), glass = [92, 82, 66], cu = K.roof, cuL = K.shade(cu, 1.16), cuD = K.shade(cu, 0.8);
  const brown = [96, 76, 66], brownL = [118, 96, 84], hw = K.hw, hd = K.hd, m = Math.min(hw, hd);
  // the base: seven storeys of dark Baltic Brown granite (parking behind it), covering the whole lot
  const PB = Math.round(H * 0.125), base = K.notch(hw, hd, m * 0.08);
  K.ring(base, 30, PB, brown, FACADE.punched);
  K.band(base, PB, 6, 2.5, brownL); K.cap(base, PB + 6, K.shade(brown, 0.8));
  // ground floor: a stone plinth with lobby glass along the front and a tall arched entrance in the middle
  K.ring(base, 0, 30, K.shade(brown, 0.9), FACADE.plain);
  K.box(-hw * 0.7, 4, hd, hw * 0.7, 26, hd + 0.8, [46, 58, 62], 3);
  K.box(-24, 0, hd + 0.8, 24, 46, hd + 6, brownL);
  K.panel('front', 0, 0, 32, 28, hd + 6, [44, 58, 64], 3, true);
  STL_T1.doors(K, 0, hd + 6.5, 16);
  // the shaft: square with notched corners, golden granite piers striping the faces with bronze glass,
  // and all glass in the notches
  const e = m * 0.74, c = e * 0.2, S = H * 0.7, shaft = K.notch(e, e, c);
  STL_T1.ringBy(K, shaft, PB + 6, S, (i, len) => len > c * 1.5 ? [G, FACADE.piers] : [glass, FACADE.curtain]);
  STL_T1.ribsOn(K, shaft, PB + 6, S, (e - c) / 4, 4.5, 2.5, Gl, c * 1.5, true);
  // a wide central pier up each face, the spine that the gable above sits on
  STL_T1.ribsOn(K, shaft, PB + 6, S, 2 * (e - c), 12, 4, Gl, c * 1.5, false);
  // the top of the shaft: a projecting granite band
  const B1 = S + 8;
  K.band(shaft, S, 8, 2, Gl);
  // the lower crown: granite walls set in a little and fluted with close ribs
  const e2 = e - 3, c2 = c, crown = K.notch(e2, e2, c2), F1 = B1 + H * 0.04;
  K.ring(crown, B1, F1, G, FACADE.plain);
  STL_T1.ribsOn(K, crown, B1, F1, 8, 3, 2.5, Gl, c2 * 1.5, true);
  K.band(crown, F1, 3, 2, Gl);
  // in each notch a small square turret of granite with a pointed copper cap
  const Tt = F1 + 22;
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) {
    const x0 = sx * (e2 - c2 + 1), x1 = sx * (e2 - 2), z0 = sz * (e2 - c2 + 1), z1 = sz * (e2 - 2);
    K.box(Math.min(x0, x1), B1, Math.min(z0, z1), Math.max(x0, x1), Tt, Math.max(z0, z1), Gd);
    const tx = (x0 + x1) / 2, tz = (z0 + z1) / 2, tr = Math.abs(x1 - x0) / 2;
    K.pyramid(K.rect(tr + 1.5, tr + 1.5, tx, tz), Tt, tr * 3.2, cu);
  }
  // the steep copper pyramid, its hips running down to the notched corners, and a tall gable on each face
  const Ypy = F1 + 3, apex = H * 0.985, pe = e2 - 1, pyr = K.notch(pe, pe, c2 * 0.85);
  K.pyramid(pyr, Ypy, apex - Ypy, cu);
  const gw = pe - c2 * 0.85, gh = gw * 1.7, gd = pe * gh / (apex - Ypy) + 8;
  K.pediment(0, pe + 1, gw, Ypy, gh, gd, cuL);
  K.pediment(0, -pe - 1 + gd, gw, Ypy, gh, gd, cuL);
  K.pedimentSide(pe + 1, 0, gw, Ypy, gh, gd, cuL, 1);
  K.pedimentSide(-pe - 1, 0, gw, Ypy, gh, gd, cuL, -1);
  // a big triangular window in each gable, lit at night, split by a copper mullion
  const sg = gw * 0.46, sh = gh * 0.58;
  for (const [ax, az, bx2, bz2] of [[1, 0, 0, 1], [-1, 0, 0, -1], [0, -1, 1, 0], [0, 1, -1, 0]]) {
    // (ax, az) runs across the face, (bx2, bz2) points out of it
    const pt = (u, y, o) => [ax * u + bx2 * (pe + (o || 1.6)), y, az * u + bz2 * (pe + (o || 1.6))];
    // the gable's face is golden granite, the piers of the shaft carried up into the crown
    STL_T1.tri2(K, pt(-gw + 3, Ypy), pt(gw - 3, Ypy), pt(0, Ypy + gh - 4), Gl, 0);
    STL_T1.tri2(K, pt(-sg, Ypy + 8, 2.2), pt(sg, Ypy + 8, 2.2), pt(0, Ypy + 8 + sh, 2.2), [38, 50, 54], 2);
    STL_T1.tri2(K, pt(-2, Ypy + 8, 2.8), pt(2, Ypy + 8, 2.8), pt(0, Ypy + 8 + sh, 2.8), Gl);
  }
  // the finial: a slim needle on a small base
  K.cyl(0, apex - 6, 0, 3.5, 10, cuD, 8);
  K.cyl(0, apex + 4, 0, 1.4, H - apex + 22, [196, 186, 150], 6);
};

// One AT&T Center (1986, HOK; built as One Bell Center): pinkish granite, a square plan whose corners are
// notched in steps, strong vertical piers all the way up, and a top that steps in again and again like a
// wedding cake to a small stepped pyramid with a mast, echoing the 1926 Southwestern Bell building next door.
STL.attc = K => {
  const H = K.H, G = K.col, Gl = K.shade(G, 1.1), Gd = K.shade(G, 0.84), glass = [58, 64, 72], m = Math.min(K.hw, K.hd);
  // a low base of shops and lobby, the full lot
  const base = STL_T1.steps(K.hw, K.hd, 1, m * 0.1), Yb = 44;
  K.ring(base, 0, Yb, Gd, FACADE.plain);
  K.box(-K.hw * 0.62, 4, K.hd, K.hw * 0.62, 34, K.hd + 0.8, [46, 54, 62], 3);
  K.box(-22, 0, K.hd + 0.8, 22, 40, K.hd + 5, Gl);
  STL_T1.doors(K, 0, K.hd + 5.5, 18);
  K.band(base, Yb, 4, 2, Gl); K.cap(base, Yb + 4, Gd);
  // the tiers: [half width, top height, steps at each corner]; the shaft first, then the setbacks that make the
  // stepped top. Each is a square with staircase corners, granite piers between dark windows
  const e0 = m * 0.86;
  const tiers = [[1, 0.64], [0.9, 0.7], [0.8, 0.755], [0.7, 0.805], [0.59, 0.85], [0.48, 0.89], [0.37, 0.925]];
  let y = Yb + 4;
  tiers.forEach(([f, top], k) => {
    const e = e0 * f, s = e * 0.075, pts = STL_T1.steps(e, e, 3, s), y1 = H * top;
    STL_T1.ringBy(K, pts, y, y1, (i, len) => len > s * 2 ? [G, FACADE.piers] : [K.shade(G, 0.96), FACADE.piers]);
    // the piers: closely spaced granite fins on the main faces, standing proud
    STL_T1.ribsOn(K, pts, y, y1 - 3, Math.max(14, e / 7), 4, 2.5, Gl, s * 2, true);
    // a plain granite parapet on top of each tier, and its roof
    K.ring(K.grow(pts, 1), y1 - 3, y1 + 3, Gl, FACADE.plain);
    K.cap(K.grow(pts, 1), y1 + 3, Gd);
    y = y1 + 3;
  });
  // the stepped pyramid that finishes it, three shrinking blocks, then the mast
  const et = e0 * 0.37;
  let yy = y;
  [[0.74, 14], [0.5, 12], [0.28, 10]].forEach(([f, h]) => { const pts = STL_T1.steps(et * f, et * f, 2, et * f * 0.1); K.prism(pts, yy, yy + h, G, FACADE.plain, Gd); yy += h; });
  K.box(-et * 0.12, yy, -et * 0.12, et * 0.12, yy + 6, et * 0.12, [70, 70, 72]);
  K.cyl(0, yy + 6, 0, 1.8, Math.max(20, H - yy - 4), [170, 170, 172], 6);
  K.glow(-1.6, K.top - 3, -1.6, 1.6, K.top, 1.6, [255, 70, 60], true);
};

// Thomas F. Eagleton U.S. Courthouse (2000, HOK): pale stone, a broad base, a tower that steps back in tiers,
// and a crown of a round drum ringed by columns under a shallow dome with a small lantern, lit at night.
STL.eagleton = K => {
  const H = K.H, G = K.col, Gl = K.shade(G, 1.06), Gd = K.shade(G, 0.86), glass = [118, 142, 140], hw = K.hw, hd = K.hd;
  // the base: four tall storeys of stone filling the lot, with a grand glass entrance on the front
  const Yb = Math.round(H * 0.1);
  const base = K.rect(hw, hd);
  K.ring(base, 0, Yb, G, FACADE.classic);
  K.band(base, Yb, 5, 2.5, Gl); K.cap(base, Yb + 5, Gd);
  K.box(-hw * 0.18, 0, hd, hw * 0.18, Yb * 0.8, hd + 1, glass, 3);
  K.box(-hw * 0.2, Yb * 0.8, hd, hw * 0.2, Yb * 0.8 + 6, hd + 8, Gl);
  K.colonnade(-hw * 0.16, hw * 0.16, hd + 5, 6, 3.2, 0, Yb * 0.8, Gl);
  STL_T1.doors(K, 0, hd + 1.2, 20);
  // the tiers: rectangles with a darker glass bay up the middle of each long face
  const tiers = [[0.96, 0.92, 0.52], [0.86, 0.84, 0.73], [0.72, 0.76, 0.87]];
  let y = Yb + 5;
  for (const [fx, fz, top] of tiers) {
    const w = hw * fx, d = hd * fz, y1 = H * top, pts = K.notch(w, d, Math.min(w, d) * 0.1);
    STL_T1.ringBy(K, pts, y, y1, () => [G, FACADE.office]);
    // a glass bay up the middle of each face, framed by stone fins
    for (const [ax, az, n] of [[1, 0, d], [-1, 0, -d], [0, 1, w], [0, -1, -w]]) {
      const half = (ax ? w : d) * 0.28;
      if (ax) { K.box(-half, y + 4, n, half, y1 - 8, n + Math.sign(n) * 1, glass, 3); K.box(-half - 4, y, n, -half, y1 - 4, n + Math.sign(n) * 3, Gl); K.box(half, y, n, half + 4, y1 - 4, n + Math.sign(n) * 3, Gl); }
      else { K.box(n, y + 4, -half, n + Math.sign(n) * 1, y1 - 8, half, glass, 3); K.box(n, y, -half - 4, n + Math.sign(n) * 3, y1 - 4, -half, Gl); K.box(n, y, half, n + Math.sign(n) * 3, y1 - 4, half + 4, Gl); }
    }
    K.band(pts, y1, 6, 2, Gl); K.cap(pts, y1 + 6, Gd);
    y = y1 + 6;
  }
  // the crown: a round drum with a ring of columns, a cornice, then the shallow dome and its lantern
  const R = Math.min(hw * 0.72, hd * 0.76) * 0.66, Yd = y, Yc = H * 0.93;
  K.cyl(0, Yd, 0, R + 10, 8, Gl, 24);
  K.cyl(0, Yd + 8, 0, R, Yc - Yd - 8, [150, 168, 166], 24, 2);
  for (let k = 0; k < 16; k++) { const a = k / 16 * TAU; K.column(Math.cos(a) * (R + 5), Math.sin(a) * (R + 5), 2.6, Yd + 8, Yc, Gl); }
  K.cyl(0, Yc, 0, R + 9, 6, Gl, 24);
  K.cyl(0, Yc + 6, 0, R + 2, 6, G, 24);
  const domeH = H - (Yc + 12) - 22;
  K.dome(0, Yc + 12, 0, R + 1, domeH, K.roof, 24);
  const yl = Yc + 12 + domeH;
  K.cyl(0, yl - 2, 0, R * 0.16, 12, Gl, 12);
  K.glow(-R * 0.12, yl + 2, -R * 0.12, R * 0.12, yl + 8, R * 0.12, [255, 236, 190]);
  K.dome(0, yl + 10, 0, R * 0.17, 6, K.roof, 12);
  K.cyl(0, yl + 16, 0, 0.8, 6, [200, 196, 180], 6);
};

// One US Bank Plaza (1976; built as Mercantile Tower): a long dark bronze slab, 230 by 106 feet, its four
// corners cut off at 45 degrees in a sawtooth of small steps, with the steel wind bracing shown outside on the
// narrow ends as stacked giant X's, and a tall lattice antenna on the roof.
STL.usbank = K => {
  const H = K.H, B = K.col, Bd = K.shade(B, 0.8), mull = [84, 68, 56], steel = [178, 146, 108], hw = K.hw, hd = K.hd;
  const n = 3, s = hd * 0.065, pts = STL_T1.steps(hw, hd, n, s), Yl = 34, Yr = H - 18;
  // street level: a tall recessed glass lobby under the slab
  STL_T1.lobby(K, pts, Yl, 8, [40, 48, 54], Bd);
  STL_T1.doors(K, 0, hd - 8, 18);
  // the slab: dark bronze glass in tall continuous strips on the broad faces, plain glass on the ends and the
  // little steps of the corners
  STL_T1.ringBy(K, pts, Yl, Yr, (i, len) => [B, len > hw ? FACADE.piers : FACADE.curtain]);
  // tight vertical bronze mullions up the broad faces, unbroken from the lobby to the parapet
  STL_T1.ribsOn(K, pts, Yl, Yr, 11, 2.4, 2.5, mull, hw, false);
  // the parapet that hides the roof
  K.ring(pts, Yr, H, Bd, FACADE.plain); K.cap(pts, H, K.roof);
  // the exterior columns: the slab stands on them where the lobby is set back
  STL_T1.ribsOn(K, pts, 0, Yl, hw / 4, 5, 6, Bd, hw, true);
  // the sawtooth corners: a slim bronze fin up every outside corner of the steps, so each step reads
  const sg = K.area(pts) > 0 ? 1 : -1;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[(i + pts.length - 1) % pts.length], p = pts[i], q = pts[(i + 1) % pts.length];
    const turn = (p[0] - a[0]) * (q[1] - p[1]) - (p[1] - a[1]) * (q[0] - p[0]);
    if (turn * sg > 0) K.box(p[0] - 1.6, Yl, p[1] - 1.6, p[0] + 1.6, Yr, p[1] + 1.6, mull);
  }
  // the wind bracing shown on each narrow end: a column at each edge of the flat end, a beam at every module
  // and a giant X in each module spanning several floors, light weathered steel standing proud of the dark glass
  const ze = hd - n * s - 1, nm = 5, mh = (Yr - Yl) / nm, r = 4.5;
  for (const sx of [1, -1]) {
    const x = sx * (hw + 1 + r);
    for (const z of [ze - r, -ze + r]) K.box(x - r, Yl - 6, z - r, x + r, Yr + 4, z + r, steel);
    for (let k = 0; k <= nm; k++) { const y = Yl + k * mh; K.box(x - r + 0.5, y - r, -ze + r, x + r - 0.5, y + r, ze - r, steel); }
    for (let k = 0; k < nm; k++) {
      const y0 = Yl + k * mh + r, y1 = Yl + (k + 1) * mh - r, z = ze - 2 * r;
      K.strut([x, y0, -z], [x, y1, z], r * 0.9, steel); K.strut([x, y0, z], [x, y1, -z], r * 0.9, steel);
    }
  }
  // on the roof: a small penthouse and the antenna, a tapering steel lattice with a red light at the tip
  K.box(-hw * 0.2, H, -hd * 0.4, hw * 0.2, H + 16, hd * 0.4, [70, 66, 62]);
  const A0 = H + 16, A1 = H * 1.22, r0 = 7, r1 = 2, lv = 9;
  const at = t => [r0 + (r1 - r0) * t, A0 + (A1 - A0) * t];
  for (let k = 0; k < lv; k++) {
    const [ra, ya] = at(k / lv), [rb, yb] = at((k + 1) / lv), cs = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
    for (let j = 0; j < 4; j++) {
      const [a1, a2] = cs[j], [b1, b2] = cs[(j + 1) % 4];
      K.strut([a1 * ra, ya, a2 * ra], [a1 * rb, yb, a2 * rb], 0.7, [190, 190, 192]);
      K.strut([a1 * ra, ya, a2 * ra], [b1 * rb, yb, b2 * rb], 0.4, [190, 190, 192]);
    }
  }
  K.cyl(0, A1, 0, 0.7, 26, [200, 200, 200], 6);
  K.glow(-1.5, A1 + 24, -1.5, 1.5, A1 + 28, 1.5, [255, 60, 50], true);
};

// Bank of America Plaza (1982; built as Boatmen's Plaza): a brown granite office tower banded with bronze
// glass, its corners notched and glazed, set on a two storey lobby of glass and granite piers, with a dark
// mechanical band at the top.
STL.bofa = K => {
  const H = K.H, G = K.col, Gl = K.shade(G, 1.12), Gd = K.shade(G, 0.82), glass = [74, 58, 46], hw = K.hw, hd = K.hd;
  const c = Math.min(hw, hd) * 0.12, pts = K.notch(hw, hd, c), Yl = 40, Ym = H - 30;
  // street level: granite piers standing in front of a recessed glass lobby
  STL_T1.lobby(K, pts, Yl, 7, [46, 50, 52], Gd);
  STL_T1.ribsOn(K, pts, 0, Yl, 36, 7, 7, G, c * 1.5, true);
  STL_T1.doors(K, 0, hd - 7, 18);
  // the shaft: granite piers with tall strips of bronze glass between them; all glass in the notched corners
  STL_T1.ringBy(K, pts, Yl, Ym, (i, len) => len > c * 1.5 ? [G, FACADE.piers] : [glass, FACADE.curtain]);
  STL_T1.ribsOn(K, pts, Yl, Ym, 18, 5, 2.5, Gl, c * 1.5, true);
  K.band(pts, Yl, 4, 1.5, Gl);
  // the top: the piers carry on past the last floor as a granite screen round the plant, stepped in at the
  // corners, with a thin cornice
  const tp = K.notch(hw - 2, hd - 2, c + 6);
  K.ring(pts, Ym, Ym + 8, Gl, FACADE.plain); K.cap(pts, Ym + 8, Gd);
  K.ring(tp, Ym + 8, H, G, FACADE.plain);
  STL_T1.ribsOn(K, tp, Ym + 8, H - 3, 18, 5, 2.5, Gl, c * 1.5, true);
  K.band(tp, H - 3, 3, 1.5, Gl); K.cap(K.grow(tp, 1.5), H, K.roof);
  K.box(-hw * 0.3, H, -hd * 0.35, hw * 0.3, H + 12, hd * 0.25, Gd);
};

// Laclede Gas Building (1969, Emery Roth & Sons): a plain, elegant International Style slab about twice as
// long as deep. Light vertical piers run unbroken from the street to the roof with dark glass between, so the
// whole tower reads as fine white pinstripes; at the bottom the piers stand free in front of a recessed lobby.
STL.laclede = K => {
  const H = K.H, P = K.col, Pd = K.shade(P, 0.86), dark = [44, 50, 56], hw = K.hw, hd = K.hd, pts = K.rect(hw, hd), Yl = 32;
  STL_T1.lobby(K, pts, Yl, 9, [40, 46, 50], Pd);
  STL_T1.doors(K, 0, hd - 9, 18);
  // the dark glass skin, then the piers over it
  K.ring(pts, Yl, H - 6, dark, FACADE.curtain);
  STL_T1.ribsOn(K, pts, 0, H - 6, 12, 4, 4, P, 10, true);
  // a plain light band across the top, the roof and a set-back penthouse
  K.ring(K.grow(pts, 3), H - 6, H, P, FACADE.plain); K.cap(K.grow(pts, 3), H, K.roof);
  K.prism(K.rect(hw * 0.4, hd * 0.5), H, H + 18, Pd, FACADE.plain, K.roof);
};
