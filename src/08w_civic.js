// ---------- the city's real hospitals, schools and police stations ----------
// Each building here is a real St. Louis one, modelled on its own (STL[type], with the kit in 08e_stl_kit.js)
// and described in CIVIC.DEF[type]: where it really stands (at, map fractions), its footprint (w across its
// front, d from front to back), its main roof height H, how deep a lot it keeps in front (lot: a drop-off, a
// lawn or a police car park), its role ('hospital', 'school', 'police'), its colours and how far it may move
// (reach) or shrink (minFit) to find room. They are placed by CIVIC.place (08y_transit.js) facing a street, like
// the generic buildings, instead of at an exact spot like the downtown towers: a hospital needs its drive and a
// station its car park in front. Scale is the landmarks' own, about 1.5 units to a real foot, floors 20 to 24.
// The research behind each one is in tools/stl_landmarks.md (the civic section at its end).
const CIVIC = {
  DEF: {},
  // the lettered signs these buildings, the gas stations and the bus stops carry, drawn into the sign texture
  // (slots 64 to 127, after the exit signs and the landmarks' name boards): { slot, draw(g, x, y, w, h) }
  signs: [],
  SL: {}, // (the slots of the signs, by name)
};
// a new sign: draw(g, x, y, w, h) paints it into its 512 by 128 cell of the texture; returns its slot
CIVIC.sign = draw => { const slot = 64 + CIVIC.signs.length; if (slot > 127) return 0; CIVIC.signs.push({ slot, draw }); return slot; };
// a sign of plain lettering: one line, or two split by '\n', fitted to the board; o: { bg, fg, border, font,
// weight, italic, stripe (a band of colour down the left), sub (a smaller second line) }
CIVIC.textSign = (text, o) => CIVIC.sign((g, x, y, W, H) => {
  o = o || {};
  g.fillStyle = o.bg || '#1d2a44'; g.fillRect(x, y, W, H);
  let x0 = x + 18;
  if (o.stripe) { g.fillStyle = o.stripe; g.fillRect(x, y, 38, H); x0 = x + 52; }
  if (o.border) { g.strokeStyle = o.border; g.lineWidth = 6; rrect(g, x + 7, y + 7, W - 14, H - 14, 8); g.stroke(); }
  const lines = text.split('\n'), face = o.font || 'Overpass, system-ui, sans-serif', wt = o.weight || 900, room = x + W - 18 - x0;
  g.fillStyle = o.fg || '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const fit = (t, fs) => { g.font = (o.italic ? 'italic ' : '') + wt + ' ' + fs + 'px ' + face; while (fs > 14 && g.measureText(t).width > room) { fs -= 2; g.font = (o.italic ? 'italic ' : '') + wt + ' ' + fs + 'px ' + face; } return fs; };
  const cx = (x0 + x + W - 18) / 2;
  if (lines.length === 1) { fit(lines[0], o.size || 62); g.fillText(lines[0], cx, y + H / 2 + 3); }
  else { fit(lines[0], o.size || 46); g.fillText(lines[0], cx, y + H * 0.32 + 2); fit(lines[1], (o.size || 46) * 0.78); g.fillText(lines[1], cx, y + H * 0.72); }
});

// Drawing helpers shared by the models in this file and the gas stations (the only other top-level name these
// add). Each takes the kit K first and draws in that building's own frame: x across its front, y up, z toward
// the street.
const CIV = {
  up(K, y) { if (y > K.top) K.top = y; },
  dir(K, w) { return [K.F * w[0], w[1], K.F * w[2]]; },
  tri(K, a, b, c, col, want, mat) {
    const A = K.P(a[0], a[1], a[2]), B = K.P(b[0], b[1], b[2]), C = K.P(c[0], c[1], c[2]), w = CIV.dir(K, want);
    const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nx * w[0] + ny * w[1] + nz * w[2] >= 0) K.L.tri(A, B, C, K.c(col), mat || 0); else K.L.tri(A, C, B, K.c(col), mat || 0);
    CIV.up(K, Math.max(a[1], b[1], c[1]));
  },
  quad(K, a, b, c, d, col, want, mat) {
    quadFacing(K.L, K.P(a[0], a[1], a[2]), K.P(b[0], b[1], b[2]), K.P(c[0], c[1], c[2]), K.P(d[0], d[1], d[2]), CIV.dir(K, want), K.c(col), mat || 0);
    CIV.up(K, Math.max(a[1], b[1], c[1], d[1]));
  },
  // a lettered board from the sign texture (slot), on a face: 'front' (at z = p, facing +z), 'back', 'right'
  // (at x = p, facing +x) or 'left'; u is its middle across that face, y its middle height, w by h its size.
  // It glows a little at night (the shader's material 15).
  sign(K, slot, face, p, u, y, w, h, off) {
    if (!slot) return;
    const [u0, u1, v0, v1] = slotUV(slot), o = off == null ? 0.7 : off, w2 = w / 2, h2 = h / 2;
    let q, n;
    if (face === 'front') { q = [[u - w2, y - h2, p + o], [u + w2, y - h2, p + o], [u + w2, y + h2, p + o], [u - w2, y + h2, p + o]]; n = [0, 0, 1]; }
    else if (face === 'back') { q = [[u + w2, y - h2, p - o], [u - w2, y - h2, p - o], [u - w2, y + h2, p - o], [u + w2, y + h2, p - o]]; n = [0, 0, -1]; }
    else if (face === 'right') { q = [[p + o, y - h2, u + w2], [p + o, y - h2, u - w2], [p + o, y + h2, u - w2], [p + o, y + h2, u + w2]]; n = [1, 0, 0]; }
    else { q = [[p - o, y - h2, u - w2], [p - o, y - h2, u + w2], [p - o, y + h2, u + w2], [p - o, y + h2, u - w2]]; n = [-1, 0, 0]; }
    // (the corners are given bottom left, bottom right, top right, top left as seen from in front)
    K.L.quad(K.P(...q[0]), K.P(...q[1]), K.P(...q[2]), K.P(...q[3]), [255, 255, 255], 15, null, [u0, v1, u1, v1, u1, v0, u0, v0]);
    CIV.up(K, y + h2);
  },
  // a free-standing sign on two legs or a low plinth (a monument sign on a lawn), lettered on both faces, at x, z
  // turned to face the front (or the side with side set), w by h, its bottom at y0
  monument(K, slot, x, z, w, h, y0, base, frame, side) {
    const b0 = y0 || 0, th = 3;
    if (side) {
      K.box(x - th, 0, z - w / 2 - 3, x + th, b0 + 0.1, z + w / 2 + 3, base || [150, 146, 138]);
      K.box(x - th + 0.5, b0, z - w / 2 - 1.5, x + th - 0.5, b0 + h + 3, z + w / 2 + 1.5, frame || [60, 62, 66]);
      CIV.sign(K, slot, 'right', x + th - 0.5, z, b0 + h / 2 + 1.5, w, h, 0.4); CIV.sign(K, slot, 'left', x - th + 0.5, z, b0 + h / 2 + 1.5, w, h, 0.4);
    } else {
      K.box(x - w / 2 - 3, 0, z - th, x + w / 2 + 3, b0 + 0.1, z + th, base || [150, 146, 138]);
      K.box(x - w / 2 - 1.5, b0, z - th + 0.5, x + w / 2 + 1.5, b0 + h + 3, z + th - 0.5, frame || [60, 62, 66]);
      CIV.sign(K, slot, 'front', z + th - 0.5, x, b0 + h / 2 + 1.5, w, h, 0.4); CIV.sign(K, slot, 'back', z - th + 0.5, x, b0 + h / 2 + 1.5, w, h, 0.4);
    }
  },
  // the American flag on a pole (stripes, the blue corner), and optionally a second flag under it (Missouri's
  // colours, the city's)
  flag(K, x, z, h, lower) {
    K.cyl(x, 0, z, 0.9, h, [214, 216, 220], 8);
    K.cyl(x, h, z, 1.4, 1.4, [212, 178, 80], 8);
    const fw = 22, fh = 13, y1 = h - 1.5;
    for (let k = 0; k < 7; k++) K.box(x + 1, y1 - fh + k * fh / 7, z - 0.35, x + 1 + fw, y1 - fh + (k + 1) * fh / 7, z + 0.35, k % 2 ? [236, 234, 228] : [178, 34, 52]);
    K.box(x + 1, y1 - fh * 0.54, z - 0.45, x + 1 + fw * 0.42, y1, z + 0.45, [40, 52, 110]);
    if (lower) for (let k = 0; k < lower.length; k++) K.box(x + 1, y1 - fh * 1.3 - 12 + k * 12 / lower.length, z - 0.35, x + 19, y1 - fh * 1.3 - 12 + (k + 1) * 12 / lower.length, z + 0.35, lower[k]);
  },
  // a row of upright windows across a face (glass panes, mat 3), with an optional dark surround
  windows(K, face, u0, u1, n, y, w, h, p, col, frame, arch) {
    for (let k = 0; k < n; k++) {
      const u = u0 + (u1 - u0) * (n > 1 ? k / (n - 1) : 0.5);
      if (frame) K.panel(face, u, y - 1, w + 2, h + 2, p, frame, 0, arch);
      K.panel(face, u, y, w, h, p + (frame ? 0.25 : 0), col || [62, 78, 92], 3, arch);
    }
  },
  // the blue hospital sign on a post: a white H on blue (the road sign every hospital in America has)
  hSign(K, x, z, h) {
    K.cyl(x, 0, z, 1.2, h - 10, [160, 164, 170], 8);
    K.box(x - 8, h - 16, z - 0.8, x + 8, h, z + 0.8, [28, 74, 160], 16);
    for (const s of [-1, 1]) { K.box(x + s * 4.6 - 1.3, h - 13, z + 0.8, x + s * 4.6 + 1.3, h - 3, z + 1.2, [245, 245, 245], 16); K.box(x + s * 4.6 - 1.3, h - 13, z - 1.2, x + s * 4.6 + 1.3, h - 3, z - 0.8, [245, 245, 245], 16); }
    K.box(x - 4.6, h - 9, z - 1.2, x + 4.6, h - 7, z + 1.2, [245, 245, 245], 16);
  },
  // a helipad on a roof: a dark square, a white ring and a white H
  helipad(K, cx, cz, y, r) {
    K.box(cx - r, y, cz - r, cx + r, y + 0.8, cz + r, [70, 74, 78]);
    for (let k = 0; k < 20; k++) { const a = k / 20 * TAU, a1 = (k + 0.6) / 20 * TAU; K.seg(cx + Math.cos(a) * r * 0.8, cz + Math.sin(a) * r * 0.8, cx + Math.cos(a1) * r * 0.8, cz + Math.sin(a1) * r * 0.8, 0.8, y + 0.8, y + 1.0, [236, 236, 230]); }
    for (const s of [-1, 1]) K.box(cx + s * r * 0.22 - 1.4, y + 0.8, cz - r * 0.35, cx + s * r * 0.22 + 1.4, y + 1.0, cz + r * 0.35, [236, 236, 230]);
    K.box(cx - r * 0.22, y + 0.8, cz - 1.4, cx + r * 0.22, y + 1.0, cz + 1.4, [236, 236, 230]);
    for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) K.glow(cx + i * r - 1.2, y + 0.8, cz + j * r - 1.2, cx + i * r + 1.2, y + 2.2, cz + j * r + 1.2, [120, 220, 120]);
  },
  // horizontal bands round an outline every step from y0 to y1 (floor slabs, balconies, spandrels)
  bands(K, pts, y0, y1, step, h, out, col) { for (let y = y0; y <= y1 + 0.01; y += step) K.band(pts, y, h, out, col); },
  // a flat canopy on posts (a drop-off, an ambulance bay): x0..x1, z0..z1 at height y, the posts at its outer
  // corners (or along its front with n posts), a lit edge (mat 2) under its front
  canopy(K, x0, x1, z0, z1, y, th, col, n, postC) {
    K.box(x0, y, z0, x1, y + th, z1, col);
    K.box(x0 + 1, y - 0.4, z0 + 1, x1 - 1, y, z1 - 1, [244, 240, 226], 2);
    const m = n || 2;
    for (let k = 0; k < m; k++) { const x = x0 + 3 + (x1 - x0 - 6) * (m > 1 ? k / (m - 1) : 0.5); K.cyl(x, 0, z1 - 3, 1.6, y, postC || [200, 202, 206], 8); }
  },
  // green globe lamps on posts either side of an old police station's door (the old St. Louis station lamp)
  globe(K, x, z, y) {
    K.cyl(x, 0, z, 0.9, y - 3, [40, 44, 40], 8);
    K.box(x - 1.6, y - 4, z - 1.6, x + 1.6, y - 2.5, z + 1.6, [40, 44, 40]);
    K.L.ball(...K.P(x, y + 0.6, z), 3.2, 3.2, 3.2, [110, 230, 130], 16);
    CIV.up(K, y + 4);
  },
  // a glass entrance: a box of glass (curtain wall) with doors in its front
  lobby(K, x0, x1, z0, z1, h, glass, frame) {
    K.prism(K.rect((x1 - x0) / 2, (z1 - z0) / 2, (x0 + x1) / 2, (z0 + z1) / 2), 0, h, glass || [96, 130, 146], FACADE.curtain, frame || [70, 74, 80]);
    for (const s of [-1, 1]) K.panel('front', (x0 + x1) / 2 + s * 5.5, 0, 10, 16, z1, [40, 46, 52], 3);
  },
};

// ---------------------------------------------------------------- hospitals ----------------------------------------------------------------
CIVIC.DEF.bjh = { name: 'Barnes-Jewish Hospital', at: [0.7085, 0.4465], w: 500, d: 210, H: 330, lot: 50, role: 'hospital', wall: '#c9b89c', roof: '#7c7b76', reach: 1300, minFit: 0.6, main: true };
CIVIC.DEF.childrens = { name: "St. Louis Children's Hospital", at: [0.7085, 0.4305], w: 270, d: 200, H: 240, lot: 80, wall: '#e6e2d8', roof: '#8e8f8c', reach: 900, minFit: 0.7, main: true };
CIVIC.DEF.sluh = { name: 'SSM Health Saint Louis University Hospital', at: [0.7605, 0.4715], w: 380, d: 250, H: 200, lot: 90, role: 'hospital', wall: '#d8d4cc', roof: '#86888a', reach: 900, minFit: 0.7, main: true };
CIVIC.DEF.stmarys = { name: "SSM Health St. Mary's Hospital", at: [0.632, 0.536], w: 300, d: 230, H: 160, lot: 90, role: 'hospital', wall: '#cdb48a', roof: '#6e6a64', reach: 900, minFit: 0.7, main: true };
CIVIC.DEF.mercysouth = { name: 'Mercy Hospital South', at: [0.66, 0.76], w: 320, d: 230, H: 140, lot: 100, role: 'hospital', wall: '#9a5b48', roof: '#77736c', reach: 1400, minFit: 0.7, main: true };

// Barnes-Jewish Hospital, at Kingshighway across from Forest Park: the 1914 Rand-Johnson building with its green
// copper dome in front, the 1965 Queeny Tower behind it with a white balcony band round every floor, the new
// glass tower on the south side with its helipad, all joined by a brick podium; the emergency bay on the right
CIVIC.SL.bjh = CIVIC.textSign('BARNES-JEWISH HOSPITAL', { bg: '#f4f2ec', fg: '#1d3c78', size: 58 });
CIVIC.SL.er = CIVIC.textSign('EMERGENCY', { bg: '#c8102e', fg: '#ffffff', size: 70 });
STL.bjh = K => {
  const { hw, hd } = K, brick = K.col, lime = [222, 214, 196], dark = [58, 60, 64], white = [238, 236, 230];
  const sx = hw / 220, sz = hd / 150; // (the plan is drawn for a 440 by 300 footprint and scaled to the one it got)
  const X = v => v * sx, Z = v => v * sz;
  // the podium: three floors of tan brick joining everything, with a stone base course
  const pod = K.rect(X(218), Z(70), 0, Z(-35));
  K.prism(pod, 0, 54, brick, FACADE.punched, [120, 118, 112]);
  K.band(pod, 0, 5, 0.8, lime); K.band(pod, 52, 3, 1.4, lime);
  // Queeny Tower (left rear): a slab with its ends rounded, a white balcony slab round every floor and dark glass
  // set back behind them
  const qc = [X(-130), Z(-95)], qo = K.chamfer(X(70), Z(42), Z(20), qc[0], qc[1]);
  K.prism(K.grow(qo, -4), 54, 318, [66, 82, 92], FACADE.ribbon, [110, 112, 114]);
  CIV.bands(K, qo, 70, 302, 16, 2.4, 0, white);
  K.prism(K.rect(X(36), Z(20), qc[0], qc[1]), 318, 338, [200, 198, 190], 0, [140, 140, 136]);
  // the new tower (right rear): blue-green glass, its front corner rounded off, a helipad on top
  const tc = [X(118), Z(-82)], to = K.chamfer(X(88), Z(60), Z(32), tc[0], tc[1]);
  K.prism(to, 54, 300, [104, 146, 158], FACADE.curtain, [150, 152, 150]);
  K.ribs(to, 54, 300, 26, 1.6, 1.8, [214, 218, 220]);
  K.band(to, 298, 4, 1.2, [214, 218, 220]);
  CIV.helipad(K, tc[0], tc[1], 302, Math.min(X(40), Z(36)));
  // the Rand-Johnson building: limestone, three tall floors, a portico of four columns and a drum and dome
  const rz0 = Z(30), rz1 = hd, rx = X(78);
  K.prism(K.rect(rx, (rz1 - rz0) / 2, 0, (rz0 + rz1) / 2), 0, 78, lime, FACADE.classic, [150, 150, 146]);
  K.band(K.rect(rx, (rz1 - rz0) / 2, 0, (rz0 + rz1) / 2), 70, 5, 2.2, [236, 230, 216]);
  K.box(-X(28), 0, rz1, X(28), 8, rz1 + 10, [200, 194, 180]);
  K.colonnade(-X(22), X(22), rz1 + 6, 4, 2.6, 8, 62, [240, 236, 226], true);
  K.pediment(0, rz1 + 10, X(28), 62, 14, 12, [236, 230, 216]);
  K.panel('front', 0, 8, 12, 22, rz1, [70, 54, 40], 0, true);
  const dz = (rz0 + rz1) / 2;
  K.cyl(0, 78, dz, 24, 18, lime, 20);
  for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; K.box(Math.cos(a) * 24 - 1.5, 78, dz + Math.sin(a) * 24 - 1.5, Math.cos(a) * 24 + 1.5, 96, dz + Math.sin(a) * 24 + 1.5, [240, 236, 226]); }
  K.dome(0, 96, dz, 25, 26, [92, 150, 126], 20);
  K.cyl(0, 121, dz, 4, 10, [92, 150, 126], 8); K.cone(0, 131, dz, 5, 8, [92, 150, 126], 8);
  // the emergency bay: a canopy on posts with the red EMERGENCY sign along its front, lit
  const ex0 = X(110), ex1 = X(210), ez = Z(35);
  CIV.canopy(K, ex0, ex1, ez, ez + 40, 30, 6, [196, 40, 50], 3);
  CIV.sign(K, CIVIC.SL.er, 'front', ez + 40, (ex0 + ex1) / 2, 33, (ex1 - ex0) * 0.8, 5.5, 0.3);
  K.panel('front', (ex0 + ex1) / 2, 0, 26, 20, ez, [60, 70, 80], 3);
  // the main entrance and its name across the podium's front, left of the old building
  CIV.sign(K, CIVIC.SL.bjh, 'front', Z(35), X(-150), 44, X(110), X(110) / 4, 0.8);
  CIV.lobby(K, X(-190), X(-110), Z(25), Z(42), 22);
  CIV.canopy(K, X(-200), X(-100), Z(42), Z(70), 24, 3, [220, 222, 224], 3);
  CIV.hSign(K, X(-60), hd + 30, 28);
};

// St. Louis Children's Hospital, just north on Kingshighway: a white tower with its front striped by tall
// coloured fins, a curved glass atrium at its foot, a glass bridge across to Barnes-Jewish and a helipad
CIVIC.SL.slch = CIVIC.textSign("ST. LOUIS CHILDREN'S HOSPITAL", { bg: '#ffffff', fg: '#0d6fb8', size: 54 });
STL.childrens = K => {
  const { hw, hd, H } = K, white = K.col, glass = [118, 166, 190];
  const tz0 = -hd + 6, tz1 = hd * 0.3, to = K.notch(hw - 8, (tz1 - tz0) / 2, 18, 0, (tz0 + tz1) / 2);
  K.prism(to, 0, H, white, FACADE.punched, [150, 152, 150]);
  K.band(to, H - 3, 3, 1.5, [210, 212, 210]);
  // the coloured fins down the front of the tower (each a different colour, as the real one is)
  const fins = [[240, 120, 40], [130, 196, 60], [70, 160, 220], [250, 200, 40], [200, 80, 160], [40, 180, 170], [240, 120, 40]];
  fins.forEach((c, k) => { const x = -hw * 0.72 + k * hw * 1.44 / (fins.length - 1); K.box(x - 3, 60, tz1, x + 3, H - 8, tz1 + 5, c); });
  // the atrium: a curved glass front two floors high
  const az0 = tz1 - 4, ao = [];
  for (let k = 0; k <= 10; k++) { const a = Math.PI * k / 10; ao.push([-Math.cos(a) * hw * 0.62, az0 + Math.sin(a) * (hd - az0 - 4)]); }
  K.prism(ao, 0, 56, glass, FACADE.curtain, [190, 196, 200]);
  K.band(ao, 54, 3, 2, [236, 236, 232]);
  // (the name on a board standing on the atrium's roof, in front of the fins)
  K.box(-hw * 0.5, 56, tz1 + 14, hw * 0.5, 56 + hw * 0.25 + 2, tz1 + 17, [236, 236, 232]);
  CIV.sign(K, CIVIC.SL.slch, 'front', tz1 + 17, 0, 57 + hw * 0.125, hw * 0.96, hw * 0.24, 0.2);
  // the drop-off canopy in front, and the glass bridge out of the side toward Barnes-Jewish
  CIV.canopy(K, -hw * 0.45, hw * 0.45, hd - 4, hd + 26, 24, 3, [236, 236, 232], 3);
  K.box(hw - 10, 70, -10, hw + 70, 92, 10, glass, 3);
  K.box(hw - 10, 68, -11, hw + 70, 70, 11, [200, 202, 204]); K.box(hw - 10, 92, -11, hw + 70, 94, 11, [200, 202, 204]);
  K.box(hw + 60, 0, -6, hw + 72, 68, 6, [200, 202, 204]);
  CIV.helipad(K, -hw * 0.4, (tz0 + tz1) / 2, H, Math.min(30, hw * 0.25));
  K.prism(K.rect(hw * 0.25, 20, hw * 0.35, (tz0 + tz1) / 2), H, H + 16, [180, 182, 180], 0);
  CIV.hSign(K, hw * 0.75, hd + 26, 26);
};

// SSM Health Saint Louis University Hospital (opened 2020), Grand at Chouteau: a long bed tower whose front bows
// out in blue glass, white bands across every floor, standing on a stone podium, its emergency bay to one side
CIVIC.SL.sluh = CIVIC.textSign('SSM HEALTH\nSAINT LOUIS UNIVERSITY HOSPITAL', { bg: '#ffffff', fg: '#00539b', size: 50 });
STL.sluh = K => {
  const { hw, hd, H } = K, stone = K.col, blue = [70, 120, 176], white = [240, 240, 236];
  const pod = K.rect(hw, hd * 0.82, 0, -hd * 0.18);
  K.prism(pod, 0, 50, stone, FACADE.ribbon, [130, 132, 132]);
  K.band(pod, 48, 3, 1.5, white);
  // the tower's plan: a straight back and a front bowed out in an arc
  const tz0 = -hd + 10, tz1 = hd * 0.28, tow = [[hw - 20, tz0], [-hw + 20, tz0]];
  for (let k = 0; k <= 14; k++) { const t = k / 14, x = -hw + 20 + t * (2 * hw - 40); tow.push([x, tz1 + Math.sin(t * Math.PI) * hd * 0.22]); }
  K.prism(tow, 50, H, blue, FACADE.curtain, [150, 154, 156]);
  CIV.bands(K, tow, 70, H - 10, 20, 2.2, 0.8, white);
  K.band(tow, H - 4, 4, 1, white);
  K.prism(K.rect(hw * 0.3, 22, 0, tz0 + 30), H, H + 18, [190, 192, 190], 0);
  CIV.sign(K, CIVIC.SL.sluh, 'front', hd * 0.64 - 0.2, -hw * 0.3, 32, hw * 0.75, hw * 0.75 / 4, 0.8);
  // a wavy entrance canopy and the main doors
  CIV.lobby(K, -hw * 0.2, hw * 0.2, hd * 0.55, hd * 0.66, 26);
  for (let k = 0; k < 8; k++) { const x0 = -hw * 0.28 + k * hw * 0.07, y0 = 28 + Math.sin(k * 0.9) * 2.5; K.box(x0, y0, hd * 0.64, x0 + hw * 0.07 + 0.2, y0 + 2.5, hd + 18, white); }
  for (const s of [-1, 1]) K.cyl(s * hw * 0.24, 0, hd + 15, 1.5, 28, [190, 192, 196], 8);
  // the emergency bay on the right end
  CIV.canopy(K, hw * 0.55, hw - 4, hd * 0.64, hd + 12, 28, 5, [40, 84, 150], 3);
  CIV.sign(K, CIVIC.SL.er, 'front', hd + 12, hw * 0.55 + (hw * 0.45 - 4) / 2, 30.5, hw * 0.36, 5, 0.3);
  CIV.hSign(K, -hw * 0.8, hd + 24, 26);
};

// SSM Health St. Mary's Hospital in Richmond Heights, just south of Clayton: the 1924 Catholic hospital in buff
// brick, an H of wings round a taller middle with a stone crucifix tower whose cross is lit at night, and its
// chapel in front with a rose window
CIVIC.SL.stmarys = CIVIC.textSign("SSM HEALTH\nST. MARY'S HOSPITAL", { bg: '#f6f1e4', fg: '#00539b', size: 50 });
STL.stmarys = K => {
  const { hw, hd, H } = K, brick = K.col, stone = [226, 216, 196], roofC = K.roof;
  const wx = hw * 0.26;
  for (const s of [-1, 1]) {
    const w = K.rect(wx, hd - 6, s * (hw - wx), -6);
    K.prism(w, 0, H - 14, brick, FACADE.punched, roofC);
    K.band(w, 0, 6, 0.8, stone); K.band(w, H - 18, 4, 1.4, stone);
  }
  const mid = K.rect(hw - 2 * wx + 2, hd * 0.32, 0, -hd * 0.1);
  K.prism(mid, 0, H, brick, FACADE.punched, roofC);
  K.band(mid, H - 4, 4, 1.5, stone);
  // the crucifix tower over the middle, with a cross that glows at night
  const tz = hd * 0.22 - hd * 0.1;
  K.prism(K.rect(16, 10, 0, tz), H, H + 34, stone, FACADE.plain, [170, 164, 150]);
  K.pyramid(K.rect(16, 10, 0, tz), H + 34, 10, [120, 112, 100]);
  K.box(-1.6, H + 44, tz - 1.6, 1.6, H + 72, tz + 1.6, [250, 248, 236], 16);
  K.box(-9, H + 60, tz - 1.6, 9, H + 63.5, tz + 1.6, [250, 248, 236], 16);
  // the chapel in front: a steep gable with a rose window and a little bell gable
  const cz0 = hd * 0.3, cz1 = hd - 2, cw = hw * 0.2;
  K.prism(K.rect(cw, (cz1 - cz0) / 2, 0, (cz0 + cz1) / 2), 0, 46, stone, FACADE.plain, roofC);
  STL_CV.gable(K, -cw - 2, cw + 2, cz0, cz1 + 2, 46, 26, [110, 76, 60], 'z');
  STL_CV.tri(K, [-cw, 46, cz1 + 0.2], [cw, 46, cz1 + 0.2], [0, 72, cz1 + 0.2], [0, 0, 1], stone);
  STL_CV.disc(K, 'front', 0, 50, 8, cz1, [80, 70, 110], 3, 0.6);
  K.panel('front', 0, 0, 10, 20, cz1, [92, 60, 40], 0, true);
  K.box(-3, 72, cz1 - 3, 3, 84, cz1 + 1, stone); K.pyramid(K.rect(3, 2, 0, cz1 - 1), 84, 4, [110, 76, 60]);
  CIV.sign(K, CIVIC.SL.stmarys, 'front', hd * 0.22 - 0.3, -hw * 0.38, 34, hw * 0.4, hw * 0.1, 0.5);
  CIV.canopy(K, hw * 0.32, hw * 0.72, hd - 4, hd + 18, 24, 3, [236, 232, 220], 2);
  CIV.hSign(K, -hw * 0.85, hd + 22, 26);
};

// Mercy Hospital South (the old St. Anthony's) in south county: a red-brick bed tower with long window bands
// and a curved glass entrance pavilion in front of it
CIVIC.SL.mercy = CIVIC.textSign('MERCY HOSPITAL SOUTH', { bg: '#ffffff', fg: '#1a5d38', size: 60 });
STL.mercysouth = K => {
  const { hw, hd, H } = K, brick = K.col, white = [236, 234, 228], glass = [96, 140, 150];
  const t = K.rect(hw * 0.62, hd * 0.42, -hw * 0.3, -hd * 0.45);
  K.prism(t, 0, H, brick, FACADE.ribbon, [110, 108, 104]);
  CIV.bands(K, t, 30, H - 10, 20, 1.6, 0.6, white);
  K.band(t, H - 4, 4, 1, white);
  const w2 = K.rect(hw * 0.4, hd * 0.5, hw * 0.55, -hd * 0.2);
  K.prism(w2, 0, 70, brick, FACADE.punched, [110, 108, 104]);
  // the curved glass pavilion
  const pv = [];
  for (let k = 0; k <= 12; k++) { const a = Math.PI * k / 12; pv.push([-Math.cos(a) * hw * 0.48, hd * 0.05 + Math.sin(a) * hd * 0.85]); }
  K.prism(pv, 0, 48, glass, FACADE.curtain, [214, 214, 210]);
  K.band(pv, 46, 4, 3, white);
  CIV.sign(K, CIVIC.SL.mercy, 'front', -hd * 0.03, -hw * 0.3, H - 18, hw * 0.7, hw * 0.7 / 4.5, 0.6);
  K.cyl(hw * 0.55, 70, -hd * 0.2, 14, 22, [200, 202, 204], 12);
  CIV.canopy(K, hw * 0.25, hw * 0.85, hd * 0.3, hd + 10, 24, 4, [26, 93, 56], 3);
  CIV.sign(K, CIVIC.SL.er, 'front', hd + 10, hw * 0.55, 26.5, hw * 0.4, 4.6, 0.3);
  CIV.hSign(K, -hw * 0.9, hd + 20, 26);
};

// ---------------------------------------------------------------- schools ----------------------------------------------------------------
// The city's old high schools are William B. Ittner's: long brick buildings of three tall floors with stone trim
// and a grand central entrance, each in its own style. Floors are 24 here (16 ft school storeys).
CIVIC.DEF.soldan = { name: 'Soldan International Studies High School', at: [0.6545, 0.396], w: 420, d: 170, H: 74, lot: 80, role: 'school', wall: '#9a5742', roof: '#5a5650', reach: 1100, minFit: 0.65 };
CIVIC.DEF.centralvpa = { name: 'Central Visual and Performing Arts High School', at: [0.7035, 0.6], w: 400, d: 190, H: 76, lot: 80, role: 'school', wall: '#b89a72', roof: '#6a6660', reach: 1100, minFit: 0.65 };
CIVIC.DEF.roosevelt = { name: 'Roosevelt High School', at: [0.746, 0.612], w: 420, d: 180, H: 76, lot: 80, role: 'school', wall: '#8e4632', roof: '#56524c', reach: 1100, minFit: 0.65 };
CIVIC.DEF.vashon = { name: 'Vashon High School', at: [0.776, 0.36], w: 380, d: 220, H: 64, lot: 80, role: 'school', wall: '#a0503a', roof: '#66625c', reach: 1100, minFit: 0.65 };
CIVIC.DEF.mckinley = { name: 'McKinley Classical Leadership Academy', at: [0.792, 0.552], w: 360, d: 170, H: 78, lot: 70, role: 'school', wall: '#94503a', roof: '#5a5650', reach: 1100, minFit: 0.65 };
CIVIC.DEF.dubourg = { name: 'DuBourg Hall, Saint Louis University', at: [0.7525, 0.4285], w: 300, d: 130, H: 78, lot: 70, role: 'school', wall: '#aaa69c', roof: '#4c4f55', reach: 900, minFit: 0.65 };
CIVIC.DEF.brookings = { name: 'Brookings Hall, Washington University', at: [0.5815, 0.441], w: 400, d: 140, H: 76, lot: 90, role: 'school', wall: '#a2604f', roof: '#4e5054', reach: 1200, minFit: 0.65 };

// Soldan International Studies High School on Union Boulevard (Ittner, 1909): dark red brick with cream terra
// cotta, a long front with end pavilions stepping forward, and a tower over the middle entrance with a Tudor
// arch, crenellated top and pinnacles at its corners
CIVIC.SL.soldan = CIVIC.textSign('SOLDAN\nINTERNATIONAL STUDIES HIGH SCHOOL', { bg: '#7a1f2b', fg: '#f6e7c4', size: 52 });
STL.soldan = K => {
  const { hw, hd, H } = K, brick = K.col, tc = [232, 220, 192], M = STL_MT;
  const main = K.rect(hw - 52, hd * 0.42, 0, -hd * 0.1);
  K.prism(main, 0, H, brick, FACADE.punched, K.roof);
  for (const s of [-1, 1]) { const p = K.rect(50, hd - 4, s * (hw - 50), -2); K.prism(p, 0, H + 6, brick, FACADE.punched, K.roof); K.band(p, H + 2, 4, 1.6, tc); K.band(p, 24, 2, 0.8, tc); K.band(p, 0, 5, 0.6, tc); for (let k = 0; k < 6; k++) K.box(s * (hw - 50) - 46 + k * 18.4, H + 6, hd - 7, s * (hw - 50) - 46 + k * 18.4 + 8, H + 11, hd - 3, tc); }
  K.band(main, H - 3, 3, 1.4, tc); K.band(main, 24, 2, 0.8, tc); K.band(main, 48, 2, 0.8, tc); K.band(main, 0, 5, 0.6, tc);
  // the central tower, its entrance arch, buttresses and crenellations
  const tz = hd * 0.32 - hd * 0.1, to = K.rect(34, 24, 0, tz);
  K.prism(to, 0, H + 44, brick, FACADE.plain, K.roof);
  K.band(to, H + 40, 4, 1.8, tc);
  for (let k = 0; k < 7; k++) K.box(-32 + k * 10.2, H + 44, tz + 21, -32 + k * 10.2 + 5, H + 50, tz + 25, tc);
  for (const sx of [-1, 1]) { M.pinnacle(K, sx * 34, tz + 24, H + 44, 4, 16, tc, tc); K.box(sx * 34 - 4, 0, tz + 20, sx * 34 + 4, H + 40, tz + 28, tc); }
  K.panel('front', 0, 0, 30, 30, tz + 24, tc, 0, true);
  K.panel('front', 0, 1, 24, 26, tz + 24.4, [74, 50, 36], 0, true);
  CIV.windows(K, 'front', -16, 16, 3, 52, 8, 26, tz + 24, [70, 84, 96], tc, true);
  STL_CV.clock(K, 'front', 0, H + 26, 7, tz + 24);
  CIV.monument(K, CIVIC.SL.soldan, -hw * 0.45, hd + 30, 70, 17, 3);
  CIV.flag(K, hw * 0.42, hd + 30, 62);
};

// Central Visual and Performing Arts High School on South Kingshighway (built in 1937 as Southwest High): tan
// brick Art Deco, a long front with a stepped tower of tall piers over the middle, and the auditorium behind it
CIVIC.SL.cvpa = CIVIC.textSign('CENTRAL VISUAL AND\nPERFORMING ARTS HIGH SCHOOL', { bg: '#14284b', fg: '#f2c94c', size: 48 });
STL.centralvpa = K => {
  const { hw, hd, H } = K, brick = K.col, stone = [214, 204, 180], green = [96, 140, 116];
  const main = K.rect(hw, hd * 0.36, 0, hd * 0.12);
  K.prism(main, 0, H, brick, FACADE.ribbon, K.roof);
  K.band(main, H - 4, 4, 1, stone); K.band(main, 0, 4, 0.6, stone);
  K.ribs(main, 4, H - 4, 30, 3, 1.4, K.shade(brick, 0.88), true);
  // the auditorium block behind the middle, its back end rounded
  const au = [[-hw * 0.3, hd * 0.0], [hw * 0.3, hd * 0.0]];
  for (let k = 0; k <= 10; k++) { const a = Math.PI * k / 10; au.push([Math.cos(a) * hw * 0.3, -hd * 0.45 - Math.sin(a) * hd * 0.5 + hd * 0.05]); }
  K.prism(au, 0, H + 16, brick, FACADE.plain, K.roof);
  // the stepped tower: three setbacks, piers up the front, a green copper cap
  const tz = hd * 0.48;
  [[34, 0, H + 40], [26, H + 40, H + 62], [18, H + 62, H + 80]].forEach(([w, y0, y1], i) => {
    const o = K.rect(w, 20 - i * 3, 0, tz - 2);
    K.prism(o, y0, y1, i ? stone : brick, FACADE.plain, stone);
    K.ribs(o, y0, y1 - 2, 10, 2.2, 1.6, stone, true);
  });
  K.pyramid(K.rect(12, 10, 0, tz - 2), H + 80, 14, green);
  K.panel('front', 0, 0, 22, 24, tz + 18, [60, 52, 44], 0);
  K.box(-18, 24, tz + 17, 18, 34, tz + 19.5, stone);
  CIV.windows(K, 'front', -12, 12, 3, 40, 5, 34, tz + 18, [70, 84, 96], null);
  CIV.monument(K, CIVIC.SL.cvpa, hw * 0.45, hd + 28, 70, 17, 3, null, [20, 40, 75]);
  CIV.flag(K, -hw * 0.3, hd + 26, 58);
};

// Roosevelt High School by Tower Grove Park (Ittner, 1925): red brick and limestone in a Tudor style, a tall
// central tower with octagonal turrets at its corners, and end pavilions with curved Flemish gables
CIVIC.SL.roosevelt = CIVIC.textSign('ROOSEVELT HIGH SCHOOL', { bg: '#7a1f2b', fg: '#ffffff', size: 60 });
STL.roosevelt = K => {
  const { hw, hd, H } = K, brick = K.col, lime = [224, 214, 192];
  const main = K.rect(hw - 40, hd * 0.4, 0, -hd * 0.05);
  K.prism(main, 0, H, brick, FACADE.punched, K.roof);
  K.band(main, 0, 6, 0.8, lime); K.band(main, H - 4, 4, 1.4, lime); K.band(main, 26, 2, 0.6, lime);
  for (const s of [-1, 1]) {
    const cx = s * (hw - 42), p = K.rect(40, hd - 6, cx, -4);
    K.prism(p, 0, H, brick, FACADE.punched, K.roof);
    K.band(p, 0, 6, 0.8, lime); K.band(p, H - 4, 4, 1.4, lime); K.band(p, 26, 2, 0.6, lime);
    // the shaped gable on the front of each end pavilion: steps and a curve up to a point
    const zf = hd - 10 + 0.3, steps = [[-40, H], [-40, H + 8], [-30, H + 12], [-24, H + 24], [-10, H + 32], [0, H + 36]];
    for (let k = 0; k + 1 < steps.length; k++) { const [a, ya] = steps[k], [b, yb] = steps[k + 1]; CIV.quad(K, [cx + a, H, zf], [cx + b, H, zf], [cx + b, yb, zf], [cx + a, ya, zf], brick, [0, 0, 1]); CIV.quad(K, [cx - a, H, zf], [cx - b, H, zf], [cx - b, yb, zf], [cx - a, ya, zf], brick, [0, 0, 1]); }
    K.box(cx - 4, H + 34, zf - 4, cx + 4, H + 40, zf, lime);
    STL_CV.gable(K, cx - 40, cx + 40, -hd + 2, zf, H, 30, K.roof, 'z');
  }
  // the tower and its turrets
  const tz = hd * 0.3, to = K.rect(28, 22, 0, tz);
  K.prism(to, 0, H + 66, brick, FACADE.plain, K.roof);
  K.band(to, H + 62, 4, 1.6, lime);
  for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    K.cyl(i * 28, 0, tz + j * 22, 7, H + 82, lime, 8);
    for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + 0.4; K.box(i * 28 + Math.cos(a) * 6 - 1.6, H + 82, tz + j * 22 + Math.sin(a) * 6 - 1.6, i * 28 + Math.cos(a) * 6 + 1.6, H + 87, tz + j * 22 + Math.sin(a) * 6 + 1.6, lime); }
  }
  for (let k = 0; k < 5; k++) K.box(-24 + k * 11, H + 66, tz + 19, -24 + k * 11 + 5.5, H + 72, tz + 23, lime);
  K.panel('front', 0, 0, 28, 30, tz + 22, lime, 0, true); K.panel('front', 0, 1, 22, 26, tz + 22.4, [84, 56, 40], 0, true);
  CIV.windows(K, 'front', -12, 12, 3, 46, 6, 40, tz + 22, [70, 84, 96], lime, true);
  STL_CV.clock(K, 'front', 0, H + 48, 8, tz + 22);
  CIV.monument(K, CIVIC.SL.roosevelt, -hw * 0.4, hd + 30, 64, 16, 3);
  CIV.flag(K, hw * 0.25, hd + 28, 60);
};

// Vashon High School on Cass Avenue (rebuilt 2002): modern red brick round a glass drum of an entrance, wings
// either side, and the field house with its curved roof
CIVIC.SL.vashon = CIVIC.textSign('VASHON HIGH SCHOOL', { bg: '#0f5a36', fg: '#f2c94c', size: 64 });
STL.vashon = K => {
  const { hw, hd, H } = K, brick = K.col, buff = [214, 196, 160], glass = [110, 150, 168], green = [24, 110, 70];
  for (const s of [-1, 1]) {
    const w = K.rect(hw * 0.34, hd * 0.3, s * hw * 0.48, -hd * 0.05);
    K.prism(w, 0, H, brick, FACADE.ribbon, K.roof); K.band(w, H - 6, 6, 0.8, buff); K.band(w, 0, 4, 0.5, buff);
  }
  // the field house (right rear) with a barrel roof
  const gx = hw * 0.55, gz = -hd * 0.62, gw = hw * 0.4, gd = hd * 0.35;
  K.prism(K.rect(gw, gd, gx, gz), 0, H, brick, FACADE.plain, K.roof);
  const prof = [0, 0.38, 0.7, 0.92, 1, 0.92, 0.7, 0.38, 0];
  for (let k = 0; k + 1 < prof.length; k++) { const z0 = gz - gd + 2 * gd * k / (prof.length - 1), z1 = gz - gd + 2 * gd * (k + 1) / (prof.length - 1); CIV.quad(K, [gx - gw, H + prof[k] * 22, z0], [gx + gw, H + prof[k] * 22, z0], [gx + gw, H + prof[k + 1] * 22, z1], [gx - gw, H + prof[k + 1] * 22, z1], [150, 156, 160], [0, 1, 0]); }
  for (const s of [-1, 1]) { const pts = prof.map((v, k) => [gx + s * gw, H + v * 22, gz - gd + 2 * gd * k / (prof.length - 1)]); for (let k = 1; k + 1 < pts.length; k++) CIV.tri(K, [gx + s * gw, H, gz], pts[k], pts[k + 1], brick, [s, 0, 0]); CIV.tri(K, [gx + s * gw, H, gz], pts[0], pts[1], brick, [s, 0, 0]); }
  // the glass drum: brick piers round it, a green band, a flat roof with a skylight
  const dz = hd * 0.35, dr = Math.min(56, hw * 0.3);
  K.prism(K.ngon(dr, 20, 0, dz), 0, H + 18, glass, FACADE.curtain, [190, 194, 196]);
  for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; K.box(Math.cos(a) * dr - 2.5, 0, dz + Math.sin(a) * dr - 2.5, Math.cos(a) * dr + 2.5, H + 18, dz + Math.sin(a) * dr + 2.5, brick); }
  K.band(K.ngon(dr, 20, 0, dz), H + 12, 6, 1.5, green);
  K.cyl(0, H + 18, dz, dr * 0.4, 8, glass, 12, 3);
  CIV.sign(K, CIVIC.SL.vashon, 'front', dz + dr + 1.6, 0, H + 15, dr * 1.1, dr * 1.1 / 4, 0.3);
  for (const s of [-1, 1]) K.panel('front', s * 7, 0, 12, 18, dz + dr - 0.6, [40, 46, 52], 3);
  CIV.flag(K, -hw * 0.5, hd + 24, 56);
  K.cyl(hw * 0.5, 0, hd + 24, 1.2, 14, [60, 62, 66], 6);
  CIV.monument(K, CIVIC.SL.vashon, hw * 0.5, hd + 24, 56, 14, 4, [150, 64, 48], green);
};

// McKinley Classical Leadership Academy on Russell Boulevard (Ittner, 1904): red brick Classical Revival, a
// stone-faced middle pavilion with four pilasters and a pediment, and a white cupola on the roof behind it
CIVIC.SL.mckinley = CIVIC.textSign('McKINLEY\nCLASSICAL LEADERSHIP ACADEMY', { bg: '#1d3c78', fg: '#ffffff', size: 48 });
STL.mckinley = K => {
  const { hw, hd, H } = K, brick = K.col, lime = [226, 218, 200], white = [240, 238, 232];
  const main = K.rect(hw, hd * 0.4, 0, -hd * 0.08);
  K.prism(main, 0, H, brick, FACADE.classic, K.roof);
  K.band(main, 0, 8, 0.8, lime); K.band(main, H - 6, 6, 2.2, lime); K.band(main, 30, 2, 0.6, lime);
  for (const s of [-1, 1]) { const w = K.rect(44, hd * 0.5, s * (hw - 44), 0); K.prism(w, 0, H, brick, FACADE.classic, K.roof); K.band(w, H - 6, 6, 2.2, lime); K.band(w, 0, 8, 0.8, lime); }
  // the middle pavilion
  const pz = hd * 0.32, pw = 52, po = K.rect(pw, 12, 0, pz);
  K.prism(po, 0, H + 6, lime, FACADE.classic, K.roof);
  for (let k = 0; k < 4; k++) { const x = -pw + 14 + k * (2 * pw - 28) / 3; K.box(x - 3.5, 8, pz + 12, x + 3.5, H - 4, pz + 15, white); K.box(x - 4.5, H - 6, pz + 12, x + 4.5, H - 2, pz + 16, white); }
  K.pediment(0, pz + 14, pw + 2, H + 6, 18, 14, white);
  K.panel('front', 0, 0, 16, 24, pz + 15, [74, 52, 36], 0, true);
  K.box(-30, 0, pz + 12, 30, 6, pz + 28, [196, 190, 178]);
  // the cupola: an octagonal drum on a square base, a little dome and a finial
  const cz = -hd * 0.1;
  K.prism(K.rect(12, 12, 0, cz), H, H + 14, white, FACADE.plain, white);
  K.prism(K.ngon(10, 8, 0, cz, Math.PI / 8), H + 14, H + 30, white, FACADE.plain, white);
  for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; K.box(Math.cos(a) * 9 - 1, H + 17, cz + Math.sin(a) * 9 - 1, Math.cos(a) * 9 + 1, H + 27, cz + Math.sin(a) * 9 + 1, [60, 70, 80]); }
  K.dome(0, H + 30, cz, 10, 9, [110, 150, 130], 12);
  K.cyl(0, H + 39, cz, 0.8, 8, [200, 180, 100], 6);
  CIV.monument(K, CIVIC.SL.mckinley, hw * 0.45, hd + 22, 66, 16, 3);
  CIV.flag(K, -hw * 0.45, hd + 22, 58);
};

// DuBourg Hall at Saint Louis University (1888): grey limestone Gothic, a central tower with a steep pyramid roof
// and pinnacles, the wings either side under steep slate roofs with dormers
CIVIC.SL.slu = CIVIC.textSign('SAINT LOUIS UNIVERSITY', { bg: '#003da5', fg: '#ffffff', size: 58, font: 'Georgia, serif', weight: 700 });
STL.dubourg = K => {
  const { hw, hd, H } = K, stone = K.col, light = K.shade(stone, 1.08), slate = K.roof, M = STL_MT;
  for (const s of [-1, 1]) {
    const x0 = s > 0 ? 24 : -hw, x1 = s > 0 ? hw : -24, w = K.rect((x1 - x0) / 2, hd * 0.42, (x0 + x1) / 2, 0);
    K.prism(w, 0, H - 22, stone, FACADE.classic, slate);
    K.band(w, 0, 6, 0.8, light); K.band(w, H - 24, 3, 1.6, light);
    STL_CV.hip(K, x0 - 2, x1 + 2, -hd * 0.42 - 2, hd * 0.42 + 2, H - 22, 34, slate);
    for (let k = 0; k < 4; k++) { const x = x0 + (x1 - x0) * (k + 0.5) / 4; STL_CV.dormer(K, x, hd * 0.42 - 8, H - 18, 12, 12, stone, slate, true); }
  }
  // the end pavilions, a little forward, gabled to the front
  for (const s of [-1, 1]) {
    const cx = s * (hw - 26), p = K.rect(26, hd * 0.48, cx, 4);
    K.prism(p, 0, H - 14, stone, FACADE.classic, slate);
    STL_CV.gable(K, cx - 28, cx + 28, -hd * 0.44, hd * 0.48 + 6, H - 14, 30, slate, 'z');
    STL_CV.tri(K, [cx - 26, H - 14, hd * 0.48 + 4.2], [cx + 26, H - 14, hd * 0.48 + 4.2], [cx, H + 14, hd * 0.48 + 4.2], [0, 0, 1], stone);
  }
  // the tower
  const tz = hd * 0.3, to = K.rect(24, 22, 0, tz - 6);
  K.prism(to, 0, H + 34, stone, FACADE.plain, slate);
  K.band(to, H + 30, 4, 1.5, light);
  K.pyramid(K.rect(22, 20, 0, tz - 6), H + 34, 52, slate);
  for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) M.pinnacle(K, i * 24, tz - 6 + j * 22, H + 34, 3.5, 18, light, light);
  K.panel('front', 0, 0, 20, 30, tz + 16, [84, 60, 44], 0, true);
  CIV.windows(K, 'front', -8, 8, 2, 46, 6, 28, tz + 16, [70, 84, 96], light, true);
  STL_CV.clock(K, 'front', 0, H + 18, 7, tz + 16);
  // a low stone wall in front with the university's name on it
  K.box(-hw * 0.5, 0, hd + 26, hw * 0.5, 8, hd + 32, light);
  CIV.monument(K, CIVIC.SL.slu, 0, hd + 29, 70, 14, 6, light, [30, 50, 120]);
};

// Brookings Hall at Washington University (1902), on the hill over Forest Park's west end: red granite
// Collegiate Gothic, a gate tower whose great Tudor arch opens right through it, octagonal turrets at the
// tower's corners and long wings under slate roofs with oriel windows
CIVIC.SL.wustl = CIVIC.textSign('WASHINGTON UNIVERSITY IN ST. LOUIS', { bg: '#a51417', fg: '#ffffff', size: 50, font: 'Georgia, serif', weight: 700 });
STL.brookings = K => {
  const { hw, hd, H } = K, granite = K.col, lime = [222, 210, 186], slate = K.roof, M = STL_MT;
  const tw = 46;
  for (const s of [-1, 1]) {
    const x0 = s > 0 ? tw : -hw + 4, x1 = s > 0 ? hw - 4 : -tw, w = K.rect((x1 - x0) / 2, hd * 0.34, (x0 + x1) / 2, 0);
    K.prism(w, 0, H - 16, granite, FACADE.classic, slate);
    K.band(w, 0, 6, 0.8, lime); K.band(w, H - 19, 3, 1.4, lime);
    STL_CV.gable(K, x0 - 2, x1 + 2, -hd * 0.34 - 3, hd * 0.34 + 3, H - 16, 30, slate, 'x');
    for (let k = 0; k < 3; k++) {
      // the oriels: bay windows standing out from the front on corbels
      const x = x0 + (x1 - x0) * (k + 0.5) / 3, zf = hd * 0.34;
      K.box(x - 9, 24, zf, x + 9, 54, zf + 6, lime);
      K.panel('front', x, 28, 14, 22, zf + 6, [64, 78, 90], 3);
      STL_CV.dormer(K, x, zf - 6, H - 12, 12, 12, granite, slate, true);
    }
    // the end turrets of each wing
    K.cyl(s * (hw - 10), 0, hd * 0.34, 9, H + 2, granite, 8);
    for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + 0.4; K.box(s * (hw - 10) + Math.cos(a) * 8 - 1.8, H + 2, hd * 0.34 + Math.sin(a) * 8 - 1.8, s * (hw - 10) + Math.cos(a) * 8 + 1.8, H + 8, hd * 0.34 + Math.sin(a) * 8 + 1.8, lime); }
  }
  // the gate tower: two piers either side of the arch, the hall over it, the passage's vaulted ceiling
  const td = hd - 4, ay = 54;
  for (const s of [-1, 1]) K.prism(K.rect(15, td, s * (tw - 15), 0), 0, ay + 4, granite, FACADE.plain, granite);
  K.prism(K.rect(tw, td, 0, 0), ay, H + 40, granite, FACADE.classic, slate);
  K.box(-tw + 30, ay - 3, -td, tw - 30, ay, td, [70, 60, 56], 0, 'tnsew');
  // (the arch's curved head, framed in stone, front and back)
  for (const f of [1, -1]) {
    const z = f * (td + 0.4), n = 8, r = tw - 30;
    for (let k = 0; k < n; k++) {
      const a0 = Math.PI * k / n, a1 = Math.PI * (k + 1) / n, p0 = [Math.cos(a0) * r, ay - 14 + Math.sin(a0) * 14], p1 = [Math.cos(a1) * r, ay - 14 + Math.sin(a1) * 14];
      CIV.quad(K, [p0[0], p0[1], z], [p1[0], p1[1], z], [p1[0] * 1.2, p1[1] + 4, z], [p0[0] * 1.2, p0[1] + 4, z], lime, [0, 0, f]);
      CIV.quad(K, [p0[0], p0[1], z], [p1[0], p1[1], z], [p1[0], ay + 0.2, z], [p0[0], ay + 0.2, z], granite, [0, 0, f]);
    }
  }
  K.band(K.rect(tw, td, 0, 0), H + 36, 4, 1.6, lime);
  for (let k = 0; k < 9; k++) for (const f of [1, -1]) K.box(-tw + 2 + k * 11, H + 40, f * td - 3, -tw + 2 + k * 11 + 5.5, H + 47, f * td + 3, lime);
  CIV.windows(K, 'front', -24, 24, 4, ay + 12, 7, 26, td, [64, 78, 90], lime, true);
  for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    K.cyl(i * tw, 0, j * td, 8, H + 56, granite, 8);
    for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + 0.4; K.box(i * tw + Math.cos(a) * 7 - 1.6, H + 56, j * td + Math.sin(a) * 7 - 1.6, i * tw + Math.cos(a) * 7 + 1.6, H + 62, j * td + Math.sin(a) * 7 + 1.6, lime); }
  }
  CIV.monument(K, CIVIC.SL.wustl, -hw * 0.55, hd + 34, 72, 14, 4, [150, 80, 66], [120, 24, 26]);
};

// ---------------------------------------------------------------- police stations ----------------------------------------------------------------
// The St. Louis Metropolitan Police Department's headquarters and patrol division stations, and the county
// police's headquarters and a precinct. Each has a car park in front (lot) with patrol cars in it, officers at
// the door and its flag; they are where you are released after an arrest, and patrol cars answering a call come
// out of the nearest one (08y_transit.js).
CIVIC.DEF.slmpdhq = { name: 'SLMPD Headquarters', at: [0.776, 0.4135], w: 330, d: 120, H: 104, lot: 100, role: 'police', wall: '#d2ccc0', roof: '#6c6c6a', reach: 1600, minFit: 0.6 };
CIVIC.DEF.slmpdnorth = { name: 'SLMPD North Patrol Division', at: [0.69, 0.356], w: 240, d: 140, H: 50, lot: 120, role: 'police', wall: '#c2a982', roof: '#5f5f5c', reach: 1200, minFit: 0.7 };
CIVIC.DEF.slmpdcentral = { name: 'SLMPD Central Patrol Division', at: [0.7925, 0.386], w: 250, d: 150, H: 58, lot: 120, role: 'police', wall: '#b9b5ac', roof: '#66665f', reach: 1200, minFit: 0.7 };
CIVIC.DEF.slmpdsouth = { name: 'SLMPD South Patrol Division', at: [0.682, 0.574], w: 220, d: 130, H: 62, lot: 120, role: 'police', wall: '#9a4c36', roof: '#4c4844', reach: 1200, minFit: 0.7 };
CIVIC.DEF.countypd = { name: 'St. Louis County Police Headquarters', at: [0.6125, 0.5115], w: 280, d: 160, H: 70, lot: 120, role: 'police', wall: '#d9d2c2', roof: '#6a6a66', reach: 1200, minFit: 0.7 };
CIVIC.DEF.ncprecinct = { name: 'County Police North County Precinct', at: [0.49, 0.203], w: 220, d: 130, H: 40, lot: 120, role: 'police', wall: '#a8644c', roof: '#4c5560', reach: 2400, minFit: 0.7 };
CIVIC.SL.slmpd = CIVIC.textSign('METROPOLITAN POLICE DEPARTMENT\nCITY OF ST. LOUIS', { bg: '#14213d', fg: '#ffffff', size: 44, stripe: '#c9a227' });
CIVIC.SL.police = CIVIC.textSign('POLICE', { bg: '#1d3c78', fg: '#ffffff', size: 84, border: '#ffffff' });
// a police star: a gold disc with a five-pointed star on it, on a face at u, y
CIV.badge = (K, face, u, y, r, p) => {
  STL_CV.disc(K, face, u, y, r, p, [196, 160, 60], 16, 0.8);
  const pts = []; for (let k = 0; k < 10; k++) { const a = Math.PI / 2 + k * Math.PI / 5, rr2 = k % 2 ? r * 0.38 : r * 0.82; pts.push([u + Math.cos(a) * rr2, y + Math.sin(a) * rr2]); }
  const z = (face === 'front' ? 1 : -1) * 1.3 + p, nrm = [0, 0, face === 'front' ? 1 : -1];
  for (let k = 0; k < 10; k++) CIV.tri(K, [u, y, z], [pts[k][0], pts[k][1], z], [pts[(k + 1) % 10][0], pts[(k + 1) % 10][1], z], [250, 236, 180], nrm, 16);
};

// Headquarters, 1915 Olive Street: a long mid-century office block of six floors in pale precast panels with
// ribbon windows, its glass lobby set back under a deep canopy, the department's name over the doors and three
// flags on the plaza in front; a walled sally port for the wagons at one end
STL.slmpdhq = K => {
  const { hw, hd, H } = K, panel = K.col, dark = [54, 64, 76];
  const body = K.rect(hw, hd * 0.6, 0, -hd * 0.3);
  K.prism(body, 28, H, panel, FACADE.ribbon, K.roof);
  K.ribs(body, 30, H - 4, 22, 2, 1.6, K.shade(panel, 1.06), true);
  K.band(body, H - 6, 6, 1.4, K.shade(panel, 1.08));
  // the ground floor is glass, set back behind square columns, under the floors above
  const gz = hd * 0.3 - 8;
  K.prism(K.rect(hw - 6, hd * 0.6 - 8, 0, -hd * 0.3 - 4), 0, 28, [86, 112, 128], FACADE.curtain, panel);
  for (let k = 0; k < 9; k++) { const x = -hw + 8 + k * (2 * hw - 16) / 8; K.box(x - 3, 0, gz + 4, x + 3, 28, gz + 10, K.shade(panel, 0.95)); }
  K.box(-hw, 26, -hd * 0.9, hw, 30, hd * 0.3 + 1, K.shade(panel, 0.9), 0, 't');
  // the entrance canopy and the name over it
  K.box(-hw * 0.35, 30, hd * 0.3, hw * 0.35, 34, hd * 0.3 + 26, [230, 230, 226]);
  K.box(-hw * 0.35 + 1, 29.6, hd * 0.3 + 1, hw * 0.35 - 1, 30, hd * 0.3 + 25, [250, 246, 230], 2);
  CIV.sign(K, CIVIC.SL.slmpd, 'front', hd * 0.3 + 26, 0, 32, hw * 0.64, 4, 0.2);
  CIV.sign(K, CIVIC.SL.slmpd, 'front', hd * 0.3, 0, 52, hw * 0.6, hw * 0.6 / 4, 0.5);
  CIV.badge(K, 'front', -hw * 0.75, 70, 14, hd * 0.3);
  // the plaza's three flags, and a low planter wall
  CIV.flag(K, -24, hd - 10, 64, [[38, 70, 160], [236, 234, 228], [178, 34, 52]]); CIV.flag(K, 0, hd - 10, 70); CIV.flag(K, 24, hd - 10, 64, [[38, 70, 160], [220, 190, 60], [38, 70, 160]]);
  K.box(-hw * 0.5, 0, hd - 2, -40, 6, hd, [180, 176, 168]); K.box(40, 0, hd - 2, hw * 0.5, 6, hd, [180, 176, 168]);
  // the sally port: a walled yard with a roll-up gate at the right end
  K.box(hw - 4, 0, -hd * 0.9, hw + 30, 30, -hd * 0.9 + 3, [150, 146, 140]);
  K.box(hw + 27, 0, -hd * 0.9, hw + 30, 30, hd * 0.3, [150, 146, 140]);
  K.box(hw + 26.6, 2, -hd * 0.4, hw + 27.2, 24, hd * 0.1, [100, 104, 110]);
  // rooftop: antennas and a mechanical penthouse
  K.prism(K.rect(hw * 0.25, hd * 0.25, hw * 0.3, -hd * 0.35), H, H + 14, [180, 180, 176], 0);
  for (const x of [-hw * 0.6, -hw * 0.5]) K.cyl(x, H, -hd * 0.4, 0.8, 40, [200, 200, 204], 6);
};

// North Patrol Division on North Union Boulevard: a two-floor station in tan brick with a glass corner tower for
// its lobby, a blue band round the top, the POLICE sign lit over the doors and a fenced yard behind
STL.slmpdnorth = K => {
  const { hw, hd, H } = K, brick = K.col, blue = [32, 62, 122], glass = [96, 130, 146];
  const b = K.rect(hw - 30, hd * 0.6, -30, -hd * 0.25);
  K.prism(b, 0, H, brick, FACADE.punched, K.roof);
  K.band(b, H - 7, 5, 1.2, blue); K.band(b, 0, 4, 0.5, [190, 180, 160]);
  // the glass corner lobby, taller than the rest, its top a blue box with the sign
  const lx = hw - 34, lz = hd * 0.2, lo = K.rect(32, 30, lx, lz);
  K.prism(lo, 0, H + 14, glass, FACADE.curtain, [180, 182, 184]);
  K.box(lx - 33, H + 6, lz - 31, lx + 33, H + 18, lz + 31, blue);
  CIV.sign(K, CIVIC.SL.police, 'front', lz + 31, lx, H + 12, 44, 10, 0.3);
  CIV.sign(K, CIVIC.SL.police, 'right', lx + 33, lz, H + 12, 44, 10, 0.3);
  for (const s of [-1, 1]) K.panel('front', lx + s * 6, 0, 11, 18, lz + 30, [40, 46, 52], 3);
  CIV.badge(K, 'front', -hw * 0.45, H * 0.6, 10, hd * 0.35);
  CIV.sign(K, CIVIC.SL.slmpd, 'front', hd * 0.35, -hw * 0.05, H * 0.62, hw * 0.55, hw * 0.55 / 4, 0.4);
  // the fenced yard behind
  for (const [ax, az, bx, bz] of [[-hw, -hd * 0.85, hw, -hd * 0.85], [-hw, -hd * 0.85, -hw, -hd], [hw, -hd * 0.85, hw, -hd]]) K.seg(ax, az, bx, bz, 0.6, 0, 18, [120, 124, 128]);
  CIV.flag(K, hw * 0.15, hd - 8, 56);
};

// Central Patrol Division on North Jefferson: a 1970s concrete station, a heavy upper floor of board-marked
// concrete with slot windows cantilevered over a dark glass ground floor, a concrete flag plinth in front
STL.slmpdcentral = K => {
  const { hw, hd, H } = K, conc = K.col, dark = [60, 66, 72];
  K.prism(K.rect(hw - 14, hd * 0.6 - 10, 0, -hd * 0.32), 0, 26, [70, 92, 104], FACADE.curtain, conc);
  const up = K.rect(hw, hd * 0.6, 0, -hd * 0.25);
  K.prism(up, 26, H, conc, FACADE.plain, K.roof);
  K.box(-hw, 25, -hd * 0.85, hw, 26, hd * 0.35, K.shade(conc, 0.8), 0, 't');
  for (let k = 0; k < 14; k++) { const x = -hw + 12 + k * (2 * hw - 24) / 13; K.panel('front', x, 32, 3.4, H - 40, hd * 0.35, dark, 3); K.panel('back', -x, 32, 3.4, H - 40, -hd * 0.85, dark, 3); }
  for (let y = 30; y < H; y += 5) K.box(-hw - 0.3, y, hd * 0.35 - 0.2, hw + 0.3, y + 0.4, hd * 0.35 + 0.3, K.shade(conc, 0.9));
  K.band(up, H - 3, 3, 1, K.shade(conc, 1.06));
  for (const s of [-1, 1]) K.box(s * (hw - 20) - 6, 0, hd * 0.35 - 12, s * (hw - 20) + 6, 26, hd * 0.35 - 2, conc);
  CIV.sign(K, CIVIC.SL.slmpd, 'front', hd * 0.35, 0, 15, hw * 0.5, hw * 0.5 / 4, 0.6);
  CIV.badge(K, 'front', hw * 0.7, 14, 9, hd * 0.35 - 8);
  K.box(-14, 0, hd - 24, 14, 8, hd - 6, conc);
  CIV.flag(K, 0, hd - 15, 60);
  CIV.monument(K, CIVIC.SL.police, -hw * 0.6, hd - 8, 34, 8, 4, conc, [30, 50, 100]);
};

// South Patrol Division: an old district station of 1910 in red brick with a stone base, a heavy cornice and an
// arched stone doorway flanked by the green globe lamps that marked St. Louis police stations
STL.slmpdsouth = K => {
  const { hw, hd, H } = K, brick = K.col, stone = [214, 204, 184];
  const b = K.rect(hw, hd * 0.62, 0, -hd * 0.3);
  K.prism(b, 0, H, brick, FACADE.classic, K.roof);
  K.band(b, 0, 10, 0.8, stone); K.band(b, H - 8, 4, 2.6, stone); K.band(b, H - 2, 2, 1, stone); K.band(b, 32, 2, 0.8, stone);
  for (const s of [-1, 1]) K.box(s * hw - 5, 0, hd * 0.32 - 5, s * hw + 5, H - 8, hd * 0.32 + 1, stone);
  // the doorway: a stone surround with an arched head, steps, the lamps and POLICE carved over it
  const zf = hd * 0.32;
  K.box(-18, 0, zf, 18, 40, zf + 3, stone);
  K.panel('front', 0, 3, 16, 22, zf + 3, [60, 44, 32], 0, true);
  for (let k = 0; k < 3; k++) K.box(-16 + k * 2, 0, zf + 3, 16 - k * 2, 3 - k, zf + 12 - k * 3, [190, 184, 172]);
  CIV.globe(K, -24, zf + 10, 26); CIV.globe(K, 24, zf + 10, 26);
  CIV.sign(K, CIVIC.SL.police, 'front', zf + 3, 0, 46, 30, 7, 0.3);
  CIV.windows(K, 'front', -hw + 24, -30, 3, 14, 10, 14, zf, [60, 74, 88], stone);
  CIV.windows(K, 'front', 30, hw - 24, 3, 14, 10, 14, zf, [60, 74, 88], stone);
  // a newer one-floor garage wing at the back, and the flag
  K.prism(K.rect(hw * 0.6, hd * 0.2, -hw * 0.3, -hd * 0.8 + 4), 0, 24, [176, 170, 160], 0);
  CIV.flag(K, hw * 0.55, hd - 10, 54);
};

// St. Louis County Police Headquarters in Clayton: limestone and glass, three floors with a curved glass front
// to the entrance hall, the county police name in steel over the doors
CIVIC.SL.countypd = CIVIC.textSign('ST. LOUIS COUNTY POLICE\nHEADQUARTERS', { bg: '#2b2f36', fg: '#ffffff', size: 46, stripe: '#2a6db0' });
STL.countypd = K => {
  const { hw, hd, H } = K, lime = K.col, glass = [96, 132, 150];
  const b = K.rect(hw, hd * 0.55, 0, -hd * 0.35);
  K.prism(b, 0, H, lime, FACADE.punched, K.roof);
  K.band(b, H - 4, 4, 1.2, K.shade(lime, 1.06)); CIV.bands(K, b, 23, 47, 24, 1.4, 0.6, K.shade(lime, 0.9));
  const fr = [];
  for (let k = 0; k <= 12; k++) { const a = Math.PI * k / 12; fr.push([-Math.cos(a) * hw * 0.42, hd * 0.2 + Math.sin(a) * hd * 0.42 - 6]); }
  K.prism(fr, 0, H + 6, glass, FACADE.curtain, [200, 202, 204]);
  K.band(fr, H + 2, 4, 2, [220, 222, 224]);
  CIV.sign(K, CIVIC.SL.countypd, 'front', hd * 0.2 - 0.2, -hw * 0.68, H * 0.55, hw * 0.5, hw * 0.5 / 4, 0.6);
  CIV.badge(K, 'front', hw * 0.7, H * 0.6, 11, hd * 0.2);
  for (const s of [-1, 1]) K.panel('front', s * 7, 0, 12, 18, hd * 0.61, [40, 46, 52], 3);
  CIV.flag(K, -18, hd - 6, 60, [[30, 60, 140], [236, 234, 228], [30, 60, 140]]); CIV.flag(K, 18, hd - 6, 64);
};

// North County Precinct: a low red-brick station with a steep metal-roofed entrance gable of glass, wide eaves
// and a tall sign pole by the drive
STL.ncprecinct = K => {
  const { hw, hd, H } = K, brick = K.col, metal = [70, 84, 100];
  const b = K.rect(hw, hd * 0.58, 0, -hd * 0.3);
  K.prism(b, 0, H, brick, FACADE.punched, K.roof);
  K.band(b, H - 4, 4, 2.4, [210, 210, 206]);
  const gz0 = hd * 0.28 - 4, gz1 = hd * 0.5;
  K.prism(K.rect(36, (gz1 - gz0) / 2, 0, (gz0 + gz1) / 2), 0, H + 6, [100, 136, 152], FACADE.curtain, metal);
  STL_CV.gable(K, -40, 40, gz0 - 20, gz1 + 6, H + 6, 28, metal, 'z');
  STL_CV.tri(K, [-36, H + 6, gz1 + 0.2], [36, H + 6, gz1 + 0.2], [0, H + 30, gz1 + 0.2], [0, 0, 1], [100, 136, 152], 3);
  CIV.sign(K, CIVIC.SL.countypd, 'front', hd * 0.28, -hw * 0.6, H * 0.55, hw * 0.55, hw * 0.55 / 4, 0.4);
  for (const s of [-1, 1]) K.panel('front', s * 7, 0, 12, 18, gz1, [40, 46, 52], 3);
  // the sign on its pole by the drive, lettered both ways
  K.cyl(hw * 0.8, 0, hd - 6, 1.6, 40, [120, 124, 130], 8);
  K.box(hw * 0.8 - 22, 40, hd - 8, hw * 0.8 + 22, 52, hd - 4, [30, 40, 60]);
  CIV.sign(K, CIVIC.SL.police, 'front', hd - 4, hw * 0.8, 46, 40, 10, 0.3); CIV.sign(K, CIVIC.SL.police, 'back', hd - 8, hw * 0.8, 46, 40, 10, 0.3);
  CIV.flag(K, -hw * 0.6, hd - 10, 52);
};
