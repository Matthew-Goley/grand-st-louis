// ---------- gas stations: every one its own design ----------
// Fourteen stations round the region on main roads near big junctions, each with its own canopy, pumps, store
// and signs. The brands are made up (the game is a parody, so no real company's name, logo or colours): QuikTrek
// is the St. Louis staple (two of its stores, an old one and a new one, each built differently), then Phillip's
// 67 on old Route 66, Sunburst, Mobius, Gas & Go in north city, the Big River truck stop off I-70, Hoelscher's
// two-pump service station out in Wildwood, Mound City Oil's Art Deco station, Gateway Fuel by the riverfront,
// Ringo Mart in Illinois, GreenLeaf and Delta in St. Charles and the farmers' co-op on a county road.
//
// Each one is a CIVIC.DEF entry with role 'gas' (placed by CIVIC.place, 08y_transit.js): its lot is w wide and
// its store d deep at the back, sx across from the lot's middle; the forecourt in front of the store is lot deep.
// The canopy (if it has one) is cw by cd, its middle cz in front of the store's front and its underside ch up;
// islands lists where each pump island runs (across, from the lot's middle). The model is drawn round the store
// (its footprint is the building's), the canopy reaching out in front of it over the forecourt. Scale here is the
// cars' (about 2.8 units to a foot), since cars drive under the canopies: a canopy clears 46, a pump is 18 tall.
// Each station's canopy posts are solid and cars come and park at its pumps (CIVIC.place), and the canopy's lights
// throw a pool of white light on the forecourt at night (world.spills).
const GAS = {
  // the station's layout in its model's own frame (x across, z toward the street, the store's middle at 0)
  at(K) {
    const G = K.b.gas || CIVIC.DEF[K.b.lm], x0 = -(G.sx || 0), zf = K.hd;
    return { G, x0, lx: x0, cx: x0 + (G.ccx || 0), zf, zl: zf + (G.lot || 0), cz: zf + (G.cz || 0), cw: G.cw || 0, cd: G.cd || 0, ch: G.ch || 46, isl: (G.islands || []).map(x => x0 + x) };
  },
  // a pump island: a raised kerb with rounded ends, n dispensers on it, yellow bollards at both ends
  island(K, x, z0, z1, pc, n, o) {
    o = o || {};
    K.box(x - 5, 0, z0, x + 5, 1.6, z1, [196, 192, 184]);
    for (const z of [z0, z1]) K.cyl(x, 0, z, 5, 1.6, [196, 192, 184], 8);
    for (const z of [z0 - 3, z1 + 3]) { K.cyl(x, 0, z, 1.4, 11, o.bollard || [236, 196, 30], 8); }
    const m = n || 2;
    for (let k = 0; k < m; k++) {
      const z = z0 + (z1 - z0) * (k + 0.5) / m, h = o.h || 18;
      if (o.old) {
        // a vintage pump: a round-shouldered cabinet with a lit globe on top
        K.box(x - 3, 1.6, z - 3, x + 3, h - 2, z + 3, pc);
        K.box(x - 2.4, h - 9, z - 3.2, x + 2.4, h - 4, z + 3.2, [236, 232, 216]);
        K.L.ball(...K.P(x, h + 1.5, z), 2.8, 2.8, 2.8, o.globe || [250, 250, 240], 16); CIV.up(K, h + 4);
        K.cyl(x + 3.2, 6, z, 0.5, 6, [30, 30, 30], 6);
      } else {
        K.box(x - 3.6, 1.6, z - 2.6, x + 3.6, h, z + 2.6, pc);
        K.box(x - 3.8, h - 4, z - 2.8, x + 3.8, h, z + 2.8, o.top || shadeRGB(pc, 0.7));
        for (const s of [-1, 1]) { K.box(x + s * 3.62 - 0.1, 9, z - 1.6, x + s * 3.62 + 0.1, 13, z + 1.6, [30, 34, 40]); K.box(x + s * 3.68 - 0.06, 10, z - 1.1, x + s * 3.68 + 0.06, 12.2, z + 1.1, [140, 220, 160], 16); }
        for (const s of [-1, 1]) K.box(x + s * 3.8 - 0.3, 3, z + 1.2, x + s * 3.8 + 0.3, 8, z + 2, [24, 24, 26]);
      }
    }
  },
  // a flat canopy: its roof, a deep fascia round the edge in the brand's colours (a band of the second colour
  // along it), and rows of lights in its underside that glow at night
  canopy(K, cx, cz, w, d, y, th, fascia, band, under) {
    const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
    K.box(x0, y, z0, x1, y + th, z1, fascia);
    if (band) for (const [a, b] of [[0.3, 0.6]]) K.band(K.rect(w / 2, d / 2, cx, cz), y + th * a, th * (b - a), 0.4, band);
    K.box(x0 + 1, y - 0.3, z0 + 1, x1 - 1, y, z1 - 1, under || [232, 232, 228]);
    for (let x = x0 + 18; x < x1 - 10; x += 34) for (let z = z0 + 16; z < z1 - 8; z += 30) K.box(x - 5, y - 0.6, z - 3, x + 5, y - 0.3, z + 3, [255, 252, 240], 2);
  },
  // a round or square column from the ground up to y
  column(K, x, z, y, r, c, square) { if (square) K.box(x - r, 0, z - r, x + r, y, z + r, c); else K.cyl(x, 0, z, r, y, c, 12); },
  // a tall sign by the road: one or two legs, the brand's board (both faces) and the price board under it
  pylon(K, x, z, h, w, brand, price, legC, boxC, twin) {
    const bh = w / 4, ph = w / 4;
    if (twin) for (const s of [-1, 1]) K.box(x + s * w * 0.32 - 1.6, 0, z - 1.6, x + s * w * 0.32 + 1.6, h - bh - ph, z + 1.6, legC);
    else K.cyl(x, 0, z, 2.4, h - bh - ph, legC, 10);
    K.box(x - w / 2 - 1.5, h - bh - ph - 1, z - 2.2, x + w / 2 + 1.5, h + 1.5, z + 2.2, boxC || [40, 40, 44]);
    CIV.sign(K, brand, 'front', z + 2.2, x, h - bh / 2, w, bh, 0.2); CIV.sign(K, brand, 'back', z - 2.2, x, h - bh / 2, w, bh, 0.2);
    CIV.sign(K, price, 'front', z + 2.2, x, h - bh - ph / 2, w, ph, 0.2); CIV.sign(K, price, 'back', z - 2.2, x, h - bh - ph / 2, w, ph, 0.2);
  },
  // a fuel tank lying on its side along x, from x0 to x1, its middle at height y, z (eight-sided, capped)
  tankX(K, x0, x1, y, z, r, c) {
    const P = k => [Math.cos(k / 8 * TAU) * r, Math.sin(k / 8 * TAU) * r];
    for (let k = 0; k < 8; k++) { const a = P(k), b = P(k + 1), m = P(k + 0.5); CIV.quad(K, [x0, y + a[1], z + a[0]], [x1, y + a[1], z + a[0]], [x1, y + b[1], z + b[0]], [x0, y + b[1], z + b[0]], c, [0, m[1], m[0]]); }
    for (const [x, f] of [[x0, -1], [x1, 1]]) for (let k = 0; k < 8; k++) { const a = P(k), b = P(k + 1); CIV.tri(K, [x, y, z], [x, y + a[1], z + a[0]], [x, y + b[1], z + b[0]], c, [f, 0, 0]); }
  },
  // the posts that hold a canopy up: one on each island, in the canopy's middle line
  posts(K, g, r, c, square) { for (const x of g.isl) GAS.column(K, x, g.cz, g.ch, r, c, square); },
  // the extras round a forecourt: an air and water post, a propane cage, an ice chest by the door
  air(K, x, z) { K.box(x - 2, 0, z - 2, x + 2, 14, z + 2, [200, 40, 40]); K.box(x - 2.4, 10, z - 2.4, x + 2.4, 14, z + 2.4, [240, 240, 236]); },
  propane(K, x, z) { K.box(x - 9, 0, z - 4, x + 9, 16, z + 4, [214, 216, 220]); for (let k = 0; k < 3; k++) K.cyl(x - 6 + k * 6, 0, z, 2.4, 10, [238, 238, 234], 8); K.box(x - 9, 16, z - 4, x + 9, 17, z + 4, [30, 90, 170]); },
  ice(K, x, z, zf) { K.box(x - 9, 0, zf, x + 9, 14, zf + 7, [236, 240, 244]); K.box(x - 8, 10, zf + 7, x + 8, 13, zf + 7.3, [40, 110, 200]); },
  // the store's shopfront: glass across most of a face, a door in it
  front(K, x0, x1, y0, y1, zf, frame) {
    K.panel('front', (x0 + x1) / 2, y0, x1 - x0, y1 - y0, zf, frame || [60, 64, 70], 0);
    for (let x = x0 + 2; x < x1 - 2; x += 16) K.panel('front', Math.min(x + 7, x1 - 9), y0 + 1, Math.min(14, x1 - x - 4), y1 - y0 - 2, zf + 0.3, [96, 124, 140], 3);
    K.panel('front', (x0 + x1) / 2, y0, 12, 20, zf + 0.6, [40, 46, 52], 3);
  },
};

// ---- the brands' signs and the price boards ----
// a price board: three grades, red digits on black, each station's prices a little different
GAS.prices = (a, b, c, d, o) => CIVIC.sign((g, x, y, W, H) => {
  o = o || {};
  g.fillStyle = o.bg || '#111214'; g.fillRect(x, y, W, H);
  g.strokeStyle = o.rim || '#e9e9e2'; g.lineWidth = 4; g.strokeRect(x + 4, y + 4, W - 8, H - 8);
  const rows = o.rows || [['REGULAR', a], ['PLUS', b], ['DIESEL', c]], rh = (H - 16) / rows.length;
  rows.forEach(([name, v], k) => {
    const yy = y + 8 + rh * (k + 0.5);
    g.fillStyle = o.label || '#f0f0e8'; g.font = '800 ' + Math.round(rh * 0.5) + 'px Overpass, system-ui, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText(name, x + 18, yy);
    g.fillStyle = o.led || '#ff3b2f'; g.font = '700 ' + Math.round(rh * 0.82) + 'px "Courier New", monospace'; g.textAlign = 'right';
    g.fillText(v.toFixed(2), x + W - 44, yy + 2);
    g.font = '700 ' + Math.round(rh * 0.42) + 'px "Courier New", monospace'; g.fillText('9', x + W - 22, yy - rh * 0.16);
  });
  if (d) { g.fillStyle = '#f2c94c'; g.font = '800 15px Overpass, system-ui, sans-serif'; g.textAlign = 'left'; g.fillText(d, x + 18, y + H - 12); }
});
// each brand's own board: its name in its own lettering, on its colours, with a mark drawn beside it
GAS.brand = (paint) => CIVIC.sign((g, x, y, W, H) => paint(g, x, y, W, H));
const GAS_SL = {
  quiktrek: GAS.brand((g, x, y, W, H) => {
    g.fillStyle = '#ffffff'; g.fillRect(x, y, W, H);
    g.fillStyle = '#d0102a'; g.fillRect(x, y, W, 14); g.fillRect(x, y + H - 14, W, 14);
    g.fillStyle = '#d0102a'; g.beginPath(); g.arc(x + 70, y + H / 2, 44, 0, TAU); g.fill();
    g.fillStyle = '#ffffff'; g.font = 'italic 900 44px Overpass, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('QK', x + 70, y + H / 2 + 2);
    g.fillStyle = '#d0102a'; g.font = 'italic 900 70px Overpass, system-ui, sans-serif'; g.fillText('QuikTrek', x + 300, y + H / 2 + 4);
  }),
  phillips: GAS.brand((g, x, y, W, H) => {
    g.fillStyle = '#141414'; g.fillRect(x, y, W, H);
    // the hexagon badge, orange with a black rim
    g.fillStyle = '#f07a12'; g.beginPath(); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + Math.PI / 6; g.lineTo(x + 70 + Math.cos(a) * 52, y + H / 2 + Math.sin(a) * 52); } g.closePath(); g.fill();
    g.fillStyle = '#141414'; g.font = '900 44px Overpass, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('67', x + 70, y + H / 2 + 3);
    g.fillStyle = '#f07a12'; g.font = '900 58px Georgia, serif'; g.fillText("PHILLIP'S 67", x + 310, y + H / 2 + 4);
  }),
  sunburst: GAS.brand((g, x, y, W, H) => {
    g.fillStyle = '#d42a1e'; g.fillRect(x, y, W, H);
    g.save(); g.translate(x + 66, y + H / 2); g.fillStyle = '#ffd21f';
    for (let k = 0; k < 12; k++) { g.rotate(TAU / 12); g.beginPath(); g.moveTo(0, -18); g.lineTo(8, -54); g.lineTo(-8, -54); g.closePath(); g.fill(); }
    g.beginPath(); g.arc(0, 0, 26, 0, TAU); g.fill(); g.restore();
    g.fillStyle = '#ffd21f'; g.font = '900 72px Overpass, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SUNBURST', x + 310, y + H / 2 + 4);
  }),
  mobius: GAS.brand((g, x, y, W, H) => {
    g.fillStyle = '#ffffff'; g.fillRect(x, y, W, H);
    g.strokeStyle = '#1a4fa0'; g.lineWidth = 14; g.beginPath(); g.ellipse(x + 50, y + H / 2, 30, 22, 0.5, 0, TAU); g.stroke();
    g.strokeStyle = '#e0242a'; g.beginPath(); g.ellipse(x + 92, y + H / 2, 30, 22, -0.5, 0, TAU); g.stroke();
    g.fillStyle = '#1a4fa0'; g.font = '800 76px Overpass, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('mobius', x + 320, y + H / 2 + 2);
  }),
  gasngo: GAS.brand((g, x, y, W, H) => {
    g.fillStyle = '#e8e0c8'; g.fillRect(x, y, W, H);
    g.fillStyle = '#b02020'; g.font = '900 64px Overpass, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('GAS & GO', x + W / 2, y + 50);
    g.fillStyle = '#1d3c78'; g.font = '800 26px Overpass, system-ui, sans-serif'; g.fillText('FOOD MART  LOTTO  ATM  CHECKS CASHED', x + W / 2, y + 100);
    // (years of weather: faded patches and a missing corner)
    g.fillStyle = 'rgba(120,110,90,0.35)'; g.fillRect(x + 360, y + 10, 120, 60); g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(x + 40, y + 70, 160, 20);
    g.fillStyle = '#2a2a2a'; g.beginPath(); g.moveTo(x + W, y); g.lineTo(x + W - 46, y); g.lineTo(x + W, y + 40); g.fill();
  }),
  bigriver: GAS.brand((g, x, y, W, H) => {
    g.fillStyle = '#0d3b66'; g.fillRect(x, y, W, H);
    g.fillStyle = '#5fa8d3'; g.beginPath(); g.moveTo(x, y + H * 0.72); for (let k = 0; k <= 16; k++) g.lineTo(x + k * W / 16, y + H * 0.72 + Math.sin(k * 0.9) * 8); g.lineTo(x + W, y + H); g.lineTo(x, y + H); g.fill();
    g.fillStyle = '#ffffff'; g.font = '900 60px Overpass, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('BIG RIVER', x + W / 2, y + 42);
    g.font = '800 26px Overpass, system-ui, sans-serif'; g.fillText('TRAVEL PLAZA  DIESEL  24 HRS', x + W / 2, y + 86);
  }),
  hoelscher: GAS.brand((g, x, y, W, H) => {
    g.fillStyle = '#f2ead2'; g.fillRect(x, y, W, H);
    g.strokeStyle = '#2f5d3a'; g.lineWidth = 8; g.strokeRect(x + 8, y + 8, W - 16, H - 16);
    g.fillStyle = '#2f5d3a'; g.font = '700 58px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText("HOELSCHER'S", x + W / 2, y + 50);
    g.font = '700 26px Georgia, serif'; g.fillText('SERVICE  ·  EST. 1938', x + W / 2, y + 96);
  }),
  moundcity: GAS.brand((g, x, y, W, H) => {
    g.fillStyle = '#f4efe2'; g.fillRect(x, y, W, H);
    for (let k = 0; k < 3; k++) { g.fillStyle = '#1f6b4a'; g.fillRect(x, y + 18 + k * 12, 90 - k * 18, 6); g.fillRect(x + W - 90 + k * 18, y + 18 + k * 12, 90 - k * 18, 6); }
    g.fillStyle = '#1f6b4a'; g.font = 'italic 900 62px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Mound City', x + W / 2, y + 54);
    g.fillStyle = '#c0392b'; g.font = '800 28px Overpass, system-ui, sans-serif'; g.fillText('O I L   C O .', x + W / 2, y + 100);
  }),
  gateway: GAS.brand((g, x, y, W, H) => {
    g.fillStyle = '#2c3138'; g.fillRect(x, y, W, H);
    g.strokeStyle = '#d8dde2'; g.lineWidth = 9; g.beginPath(); for (let k = 0; k <= 30; k++) { const t = k / 30 * 2 - 1; g.lineTo(x + 70 + t * 46, y + H - 18 - (1 - (Math.cosh(t * 1.6) - 1) / (Math.cosh(1.6) - 1)) * 86); } g.stroke();
    g.fillStyle = '#ffffff'; g.font = '800 64px Overpass, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('GATEWAY', x + 320, y + 48);
    g.fillStyle = '#9fb7c9'; g.font = '700 30px Overpass, system-ui, sans-serif'; g.fillText('F U E L', x + 320, y + 96);
  }),
  ringo: GAS.brand((g, x, y, W, H) => {
    g.fillStyle = '#e8601c'; g.fillRect(x, y, W, H);
    g.strokeStyle = '#ffffff'; g.lineWidth = 16; g.beginPath(); g.arc(x + 70, y + H / 2, 38, 0, TAU); g.stroke();
    g.fillStyle = '#c21b1b'; g.beginPath(); g.arc(x + 70, y + H / 2, 22, 0, TAU); g.fill();
    g.fillStyle = '#ffffff'; g.font = '900 60px Overpass, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('RINGO MART', x + 320, y + H / 2 + 4, 350);
  }),
  greenleaf: GAS.brand((g, x, y, W, H) => {
    g.fillStyle = '#ffffff'; g.fillRect(x, y, W, H);
    g.save(); g.translate(x + 66, y + H / 2);
    for (let k = 0; k < 5; k++) { g.rotate(TAU / 5); g.fillStyle = k % 2 ? '#2e9e44' : '#8cc63f'; g.beginPath(); g.ellipse(0, -26, 14, 26, 0, 0, TAU); g.fill(); }
    g.fillStyle = '#f6d32d'; g.beginPath(); g.arc(0, 0, 13, 0, TAU); g.fill(); g.restore();
    g.fillStyle = '#1e7a34'; g.font = '800 70px Overpass, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('GreenLeaf', x + 316, y + H / 2 + 3);
  }),
  delta: GAS.brand((g, x, y, W, H) => {
    g.fillStyle = '#ffffff'; g.fillRect(x, y, W, H);
    g.fillStyle = '#1b4aa8'; g.beginPath(); g.moveTo(x + 70, y + 10); g.lineTo(x + 122, y + H / 2); g.lineTo(x + 70, y + H - 10); g.lineTo(x + 18, y + H / 2); g.fill();
    g.fillStyle = '#e23a2e'; g.beginPath(); g.moveTo(x + 70, y + 34); g.lineTo(x + 98, y + H / 2); g.lineTo(x + 70, y + H - 34); g.lineTo(x + 42, y + H / 2); g.fill();
    g.fillStyle = '#1b4aa8'; g.font = '900 84px Overpass, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('DELTA', x + 320, y + H / 2 + 4);
  }),
  coop: GAS.brand((g, x, y, W, H) => {
    g.fillStyle = '#7a2a1a'; g.fillRect(x, y, W, H);
    g.fillStyle = '#f2e6c8'; g.font = '800 50px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('PRAIRIE CO-OP', x + W / 2, y + 46);
    g.font = '700 24px Overpass, system-ui, sans-serif'; g.fillText('FARM FUEL  ·  FEED  ·  SEED', x + W / 2, y + 94);
  }),
  // the truck stop's diesel lanes, and the old station's service bays
  diesel: CIVIC.textSign('DIESEL  ·  TRUCKS', { bg: '#0d3b66', fg: '#ffffff', size: 60 }),
  service: CIVIC.textSign('TIRES · BRAKES · TUNE-UPS', { bg: '#141414', fg: '#f07a12', size: 46 }),
  carwash: CIVIC.textSign('SPARKLE TOUCHLESS WASH', { bg: '#1e7a34', fg: '#ffffff', size: 44 }),
  coffee: CIVIC.textSign('COFFEE · KITCHEN · MORE', { bg: '#d0102a', fg: '#ffffff', size: 44 }),
};

// ---------------------------------------------------------------- the stations ----------------------------------------------------------------
// (at: map fractions; w, d, lot: the lot's width, the store's depth and the forecourt's depth; store: its width;
// sx: its offset from the lot's middle; H: its height; then the canopy and islands; slots: price boards)
const GAS_DEF = {
  gas_qt_new: { name: 'QuikTrek', at: [0.405, 0.607], w: 340, d: 100, store: 180, sx: 40, H: 54, lot: 160, cz: 72, cw: 300, cd: 100, ch: 48, islands: [-105, -35, 35, 105], reach: 2400 },
  gas_qt_old: { name: 'QuikTrek', at: [0.64, 0.291], reach: 2400, w: 320, d: 90, store: 150, sx: -60, H: 44, lot: 150, cz: 68, cw: 260, cd: 92, ch: 46, islands: [-90, 0, 90] },
  gas_phillips: { name: "Phillip's 67", at: [0.752, 0.631], w: 300, d: 80, store: 190, sx: 40, H: 40, lot: 150, cz: 70, cw: 0, cd: 80, ch: 50, islands: [-60, 50] },
  gas_sunburst: { name: 'Sunburst', at: [0.503, 0.532], w: 340, d: 100, store: 160, sx: 70, H: 48, lot: 210, cz: 110, cw: 300, cd: 104, ch: 46, islands: [-100, 0, 100] },
  gas_mobius: { name: 'Mobius', at: [0.503, 0.447], w: 330, d: 100, store: 170, sx: -60, H: 48, lot: 210, cz: 110, cw: 280, cd: 100, ch: 46, islands: [-90, 0, 90] },
  gas_gasngo: { name: 'Gas & Go', at: [0.70, 0.398], w: 260, d: 80, store: 120, sx: 60, H: 38, lot: 140, cz: 64, cw: 180, cd: 80, ch: 44, islands: [-50, 40] },
  gas_bigriver: { name: 'Big River Travel Plaza', at: [0.466, 0.352], w: 560, d: 140, store: 260, sx: 120, H: 58, lot: 330, cz: 150, ccx: -120, cw: 260, cd: 120, ch: 48, islands: [-200, -120, -40], diesel: { x: 160, cw: 200, cd: 200, ch: 64, lanes: [100, 160, 220] }, reach: 1800 },
  gas_hoelscher: { name: "Hoelscher's Service", at: [0.17, 0.642], w: 200, d: 90, store: 120, sx: -20, H: 36, lot: 130, cz: 70, cw: 0, cd: 0, ch: 30, islands: [10], noPosts: true, reach: 1800 },
  gas_moundcity: { name: 'Mound City Oil', at: [0.846, 0.628], w: 250, d: 90, store: 150, sx: -40, H: 40, lot: 170, cz: 84, cw: 0, cd: 0, ch: 44, islands: [-40, 50], postZ: 34 },
  gas_gateway: { name: 'Gateway Fuel', at: [0.837, 0.372], w: 320, d: 90, store: 150, sx: 70, H: 44, lot: 150, cz: 70, cw: 290, cd: 96, ch: 48, islands: [-100, 0, 100], reach: 1400 },
  gas_ringo: { name: 'Ringo Mart', at: [0.95, 0.41], w: 330, d: 100, store: 170, sx: -60, H: 46, lot: 210, cz: 108, cw: 280, cd: 100, ch: 46, islands: [-90, 0, 90], reach: 1500 },
  gas_greenleaf: { name: 'GreenLeaf', at: [0.13, 0.302], w: 400, d: 100, store: 150, sx: -110, H: 46, lot: 210, cz: 110, cw: 240, cd: 100, ch: 46, islands: [-80, 0, 80], wash: true, reach: 1500 },
  gas_delta: { name: 'Delta', at: [0.175, 0.212], w: 290, d: 90, store: 140, sx: 60, H: 42, lot: 190, cz: 100, cw: 240, cd: 90, ch: 46, islands: [-70, 40], reach: 1500 },
  gas_coop: { name: 'Prairie Co-op', at: [0.09, 0.106], w: 260, d: 100, store: 130, sx: 50, H: 40, lot: 170, cz: 86, cw: 120, cd: 70, ch: 44, islands: [-60], cornerPosts: true, reach: 2500 },
};
for (const [k, D] of Object.entries(GAS_DEF)) CIVIC.DEF[k] = Object.assign({ role: 'gas', wall: '#d8d4cc', roof: '#6a6a66', minFit: 1, main: true, reach: 1600 }, D);
GAS.SL = {
  qt1: GAS.prices(2.79, 3.09, 3.39), qt2: GAS.prices(2.81, 3.11, 3.41), ph: GAS.prices(2.89, 3.19, 3.59, null, { led: '#ffb020' }),
  sun: GAS.prices(2.95, 3.25, 3.55), mob: GAS.prices(2.99, 3.29, 3.59, null, { led: '#4fd06a' }), gng: GAS.prices(2.69, 2.99, 3.49, 'CASH PRICE'),
  br: GAS.prices(2.85, 3.15, 3.29, 'TRUCKERS WELCOME'), hoe: GAS.prices(2.98, 3.29, 0, null, { rows: [['REGULAR', 2.98], ['ETHANOL FREE', 3.29], ['KEROSENE', 4.15]] }),
  mc: GAS.prices(2.87, 3.17, 3.47, null, { led: '#4fd06a' }), gw: GAS.prices(2.93, 3.23, 3.53), ring: GAS.prices(2.72, 3.02, 3.32),
  gl: GAS.prices(2.84, 3.14, 3.44, null, { led: '#4fd06a' }), del: GAS.prices(2.82, 3.12, 3.42), coop: GAS.prices(2.77, 3.39, 3.19, null, { rows: [['GAS', 2.77], ['FARM DIESEL', 3.19], ['ON-ROAD DSL', 3.39]] }),
};

// QuikTrek's newest store at Lindbergh and Manchester: the big glass-fronted store with a red band round the top
// and red and white striped corners, a curved steel awning over the doors, a white canopy with a red band over
// four islands of pumps, and the tall sign with its prices
STL.gas_qt_new = K => {
  const g = GAS.at(K), { hw, hd, H } = K, red = [208, 16, 42], white = [244, 244, 240], grey = [120, 124, 128];
  const s = K.rect(hw, hd);
  K.prism(s, 0, H, white, FACADE.plain, [150, 150, 150]);
  K.box(-hw - 0.5, H - 12, -hd - 0.5, hw + 0.5, H, hd + 0.5, red);
  for (const x of [-hw, hw]) for (let k = 0; k < 4; k++) K.box(x - 3, 6 + k * 10, hd - 4, x + 3, 11 + k * 10, hd + 0.6, red);
  GAS.front(K, -hw + 12, hw - 12, 0, H - 16, hd, [70, 72, 78]);
  const prof = [0, 0.5, 0.85, 1];
  for (let k = 0; k + 1 < prof.length; k++) CIV.quad(K, [-hw * 0.5, H - 16 + prof[k] * 4, hd + k * 7], [hw * 0.5, H - 16 + prof[k] * 4, hd + k * 7], [hw * 0.5, H - 16 + prof[k + 1] * 4, hd + (k + 1) * 7], [-hw * 0.5, H - 16 + prof[k + 1] * 4, hd + (k + 1) * 7], [200, 204, 210], [0, 1, 0]);
  CIV.sign(K, GAS_SL.quiktrek, 'front', hd, 0, H - 6, 80, 10, 0.8);
  GAS.ice(K, -hw + 22, 0, hd); GAS.propane(K, hw - 20, hd + 8);
  GAS.canopy(K, g.cx, g.cz, g.cw, g.cd, g.ch, 12, white, red);
  GAS.posts(K, g, 3, [230, 230, 228]);
  for (const x of g.isl) GAS.island(K, x, g.cz - 34, g.cz + 34, [236, 236, 232], 2, { top: red });
  CIV.sign(K, GAS_SL.quiktrek, 'front', g.cz + g.cd / 2, g.cx, g.ch + 6, 72, 9, 0.5);
  CIV.sign(K, GAS_SL.quiktrek, 'back', g.cz - g.cd / 2, g.cx, g.ch + 6, 72, 9, 0.5);
  GAS.pylon(K, g.cx + g.cw / 2 + 4, g.zl - 14, 110, 70, GAS_SL.quiktrek, GAS.SL.qt1, grey, red, true);
  GAS.air(K, g.cx - g.cw / 2 + 4, hd + 16);
};

// The old QuikTrek in north county: a smaller brick store of the 1980s, red-brown brick with a red band and a
// shingled mansard roof over its front, a plain flat canopy with a thin red stripe, three islands
STL.gas_qt_old = K => {
  const g = GAS.at(K), { hw, hd, H } = K, brick = [150, 76, 58], red = [208, 16, 42], white = [240, 240, 236];
  K.prism(K.rect(hw, hd), 0, H, brick, FACADE.plain, [110, 110, 108]);
  K.loft(K.rect(hw + 6, hd + 6), H - 12, K.rect(hw - 2, hd - 2), H + 4, [84, 60, 52]);
  K.cap(K.rect(hw - 2, hd - 2), H + 4, [110, 110, 108]);
  K.box(-hw - 6.5, H - 15, -hd - 6.5, hw + 6.5, H - 12, hd + 6.5, red);
  GAS.front(K, -hw + 10, hw * 0.3, 0, H - 18, hd, [50, 50, 54]);
  for (let k = 0; k < 3; k++) K.panel('front', hw * 0.45 + k * 14, 14, 10, 12, hd, [70, 84, 96], 3);
  CIV.sign(K, GAS_SL.quiktrek, 'front', hd + 6.5, 0, H - 5, 70, 8.6, 0.6);
  GAS.ice(K, hw - 18, 0, hd);
  GAS.canopy(K, g.cx, g.cz, g.cw, g.cd, g.ch, 9, white, red);
  GAS.posts(K, g, 3.4, [220, 220, 216], true);
  for (const x of g.isl) GAS.island(K, x, g.cz - 30, g.cz + 30, [220, 222, 224], 2, { top: [60, 60, 64] });
  GAS.pylon(K, g.cx - g.cw / 2 - 10, g.zl - 14, 80, 56, GAS_SL.quiktrek, GAS.SL.qt2, [150, 150, 150], [40, 40, 44]);
};

// Phillip's 67 on Chippewa, the old Route 66: a 1960s station with a white enamel office and two service bays,
// and over its islands the famous swept-up "batwing" canopy, a V of a roof rising from a single row of posts,
// orange underneath and black on top; the hexagon sign on a tall pole
STL.gas_phillips = K => {
  const g = GAS.at(K), { hw, hd, H } = K, white = [244, 242, 236], orange = [240, 122, 18], black = [24, 24, 26];
  // the office (left, glass) and the two bays (right, roll-up doors)
  const ox = -hw * 0.5;
  K.prism(K.rect(hw * 0.5, hd, ox, 0), 0, H, white, FACADE.plain, [150, 150, 148]);
  GAS.front(K, ox - hw * 0.45, ox + hw * 0.45, 0, H - 10, hd, [50, 50, 54]);
  K.prism(K.rect(hw * 0.5, hd, hw * 0.5, 0), 0, H + 4, white, FACADE.plain, [150, 150, 148]);
  for (const k of [0, 1]) { const x = hw * 0.25 + k * hw * 0.5; K.panel('front', x, 0, hw * 0.4, H - 10, hd, [210, 214, 218], 0); for (let y = 3; y < H - 10; y += 3) K.box(x - hw * 0.2, y, hd + 0.6, x + hw * 0.2, y + 0.4, hd + 0.9, [170, 174, 180]); }
  K.box(-hw - 1, H - 7, -hd - 1, hw + 1, H + 4.5, hd + 1, orange);
  CIV.sign(K, GAS_SL.service, 'front', hd + 1, hw * 0.5, H - 1.5, hw * 0.8, 9, 0.4);
  // the batwing canopy over each island: a V rising from a central post, its wings swept up
  for (const x of g.isl) {
    const z0 = g.cz - g.cd / 2, z1 = g.cz + g.cd / 2, yb = g.ch - 6, w = 46;
    K.box(x - 2, 0, g.cz - 2, x + 2, yb, g.cz + 2, [230, 230, 226]);
    for (const s of [-1, 1]) {
      CIV.quad(K, [x, yb, z0], [x, yb, z1], [x + s * w, yb + 18, z1], [x + s * w, yb + 18, z0], orange, [0, -1, 0]);
      CIV.quad(K, [x, yb + 2.5, z0], [x, yb + 2.5, z1], [x + s * w, yb + 20.5, z1], [x + s * w, yb + 20.5, z0], black, [0, 1, 0]);
      CIV.quad(K, [x + s * w, yb + 18, z0], [x + s * w, yb + 18, z1], [x + s * w, yb + 20.5, z1], [x + s * w, yb + 20.5, z0], white, [s, 0, 0]);
      for (const z of [z0, z1]) CIV.tri(K, [x, yb, z], [x + s * w, yb + 18, z], [x + s * w, yb + 20.5, z], orange, [0, 0, z > g.cz ? 1 : -1]);
      K.box(x + s * w * 0.5 - 4, yb + 8.4, g.cz - 3, x + s * w * 0.5 + 4, yb + 8.9, g.cz + 3, [255, 246, 220], 2);
    }
    GAS.island(K, x, g.cz - 26, g.cz + 26, [236, 232, 220], 2, { top: orange });
  }
  // the sign on its pole: the prices, the name board and the orange hexagon on top, all lit
  const px = g.cx + 130, pz = g.zl - 14;
  K.cyl(px, 0, pz, 2.2, 70, [210, 210, 206], 10);
  K.box(px - 22, 70, pz - 1.8, px + 22, 108, pz + 1.8, black);
  CIV.sign(K, GAS.SL.ph, 'front', pz + 1.8, px, 80, 40, 10, 0.2); CIV.sign(K, GAS.SL.ph, 'back', pz - 1.8, px, 80, 40, 10, 0.2);
  CIV.sign(K, GAS_SL.phillips, 'front', pz + 1.8, px, 98, 42, 10.5, 0.2); CIV.sign(K, GAS_SL.phillips, 'back', pz - 1.8, px, 98, 42, 10.5, 0.2);
  for (const f of [1, -1]) for (const [r, c, o] of [[19, black, 1.8], [16, orange, 2.3]]) for (let k = 0; k < 6; k++) {
    const a0 = k / 6 * TAU + Math.PI / 6, a1 = (k + 1) / 6 * TAU + Math.PI / 6, z = pz + f * o;
    CIV.tri(K, [px, 128, z], [px + Math.cos(a0) * r, 128 + Math.sin(a0) * r, z], [px + Math.cos(a1) * r, 128 + Math.sin(a1) * r, z], c, [0, 0, f], c === orange ? 16 : 0);
  }
};

// Sunburst at Clayton and Warson: a modern stone-and-glass store with a deep red parapet, a red canopy with a
// yellow band, and the sunburst on a stone monument sign
STL.gas_sunburst = K => {
  const g = GAS.at(K), { hw, hd, H } = K, stone = [190, 176, 150], red = [212, 42, 30], yel = [255, 210, 31];
  K.prism(K.rect(hw, hd), 0, H, stone, FACADE.plain, [120, 118, 112]);
  K.box(-hw - 1, H - 10, -hd - 1, hw + 1, H + 2, hd + 1, red);
  K.box(-hw - 1.2, H - 13, hd - 1, hw + 1.2, H - 10, hd + 1.4, yel);
  GAS.front(K, -hw + 14, hw - 14, 0, H - 16, hd);
  for (const s of [-1, 1]) K.box(s * hw - 6, 0, hd - 2, s * hw + 6, H - 10, hd + 3, K.shade(stone, 0.85));
  CIV.sign(K, GAS_SL.sunburst, 'front', hd + 1, 0, H - 4, 50, 11, 0.4);
  GAS.canopy(K, g.cx, g.cz, g.cw, g.cd, g.ch, 11, red, yel, [236, 234, 226]);
  GAS.posts(K, g, 3.2, [140, 128, 110], true);
  for (const x of g.isl) GAS.island(K, x, g.cz - 32, g.cz + 32, [232, 230, 224], 2, { top: red });
  // the monument sign: a stone plinth with the brand and the prices
  const mx = g.cx - g.cw / 2 + 20, mz = g.zl - 16;
  K.box(mx - 30, 0, mz - 4, mx + 30, 52, mz + 4, stone);
  CIV.sign(K, GAS_SL.sunburst, 'front', mz + 4, mx, 42, 52, 13, 0.3); CIV.sign(K, GAS_SL.sunburst, 'back', mz - 4, mx, 42, 52, 13, 0.3);
  CIV.sign(K, GAS.SL.sun, 'front', mz + 4, mx, 22, 52, 13, 0.3); CIV.sign(K, GAS.SL.sun, 'back', mz - 4, mx, 22, 52, 13, 0.3);
  GAS.air(K, g.cx + g.cw / 2 - 8, hd + 14);
};

// Mobius at Olive and Warson: a store with a rounded glass corner and a blue band, and a canopy whose ends are
// rounded drums (the brand's look); the loop sign on a pole
STL.gas_mobius = K => {
  const g = GAS.at(K), { hw, hd, H } = K, white = [242, 242, 240], blue = [26, 79, 160], red = [224, 36, 42];
  const plan = [[-hw, -hd], [hw, -hd]];
  for (let k = 0; k <= 6; k++) { const a = k / 6 * Math.PI / 2; plan.push([hw - 30 + Math.cos(a) * 30, hd - 30 + Math.sin(a) * 30]); }
  plan.push([-hw, hd]);
  K.prism(plan, 0, H, white, FACADE.plain, [150, 150, 150]);
  K.band(plan, H - 10, 8, 0.6, blue);
  GAS.front(K, -hw + 10, hw - 34, 0, H - 14, hd, [60, 64, 70]);
  CIV.sign(K, GAS_SL.mobius, 'front', hd + 0.6, -hw * 0.2, H - 6, 50, 8, 0.4);
  const x0 = g.cx - g.cw / 2, x1 = g.cx + g.cw / 2, r = g.cd / 2;
  K.box(x0 + r * 0.4, g.ch, g.cz - r, x1 - r * 0.4, g.ch + 12, g.cz + r, white);
  K.band(K.rect(g.cw / 2 - r * 0.4, r, g.cx, g.cz), g.ch + 3, 5, 0.4, blue);
  for (const x of [x0 + r * 0.4, x1 - r * 0.4]) { K.cyl(x, g.ch, g.cz, r, 12, white, 20); K.band(K.ngon(r, 20, x, g.cz), g.ch + 3, 5, 0.4, blue); }
  K.box(x0 + 4, g.ch - 0.3, g.cz - r + 2, x1 - 4, g.ch, g.cz + r - 2, [236, 236, 232]);
  for (let x = x0 + 22; x < x1 - 14; x += 34) for (let z = g.cz - r + 18; z < g.cz + r - 8; z += 30) K.box(x - 5, g.ch - 0.6, z - 3, x + 5, g.ch - 0.3, z + 3, [255, 252, 240], 2);
  GAS.posts(K, g, 3, [200, 204, 210]);
  for (const x of g.isl) GAS.island(K, x, g.cz - 30, g.cz + 30, [232, 232, 236], 2, { top: blue });
  GAS.pylon(K, x1 + 14, g.zl - 14, 90, 58, GAS_SL.mobius, GAS.SL.mob, [200, 204, 210], blue);
};

// Gas & Go at Natural Bridge and Kingshighway in north city: an independent station gone to seed, a low cinder-
// block store with bars over its windows, a plywood panel where a window was and a bulletproof cashier's box, a
// rusty canopy with panels missing over two islands, a chain-link fence along the side and its faded sign
STL.gas_gasngo = K => {
  const g = GAS.at(K), { hw, hd, H } = K, block = [196, 186, 164], rust = [140, 92, 60], dirty = [208, 200, 182];
  K.prism(K.rect(hw, hd), 0, H, block, FACADE.plain, [100, 98, 94]);
  for (let y = 4; y < H; y += 4) K.box(-hw - 0.2, y, hd - 0.2, hw + 0.2, y + 0.3, hd + 0.3, K.shade(block, 0.92));
  K.box(-hw - 0.6, H - 8, -hd - 0.6, hw + 0.6, H, hd + 0.6, [176, 40, 40]);
  K.panel('front', -hw * 0.45, 10, hw * 0.6, 18, hd, [60, 74, 84], 3);
  for (let k = 0; k < 9; k++) K.box(-hw * 0.75 + k * hw * 0.075, 9, hd + 0.8, -hw * 0.75 + k * hw * 0.075 + 0.8, 29, hd + 1.6, [40, 40, 42]);
  K.panel('front', hw * 0.45, 8, hw * 0.4, 20, hd, [150, 122, 84], 0);
  K.panel('front', 0, 0, 12, 22, hd, [70, 70, 72], 0);
  CIV.sign(K, GAS_SL.gasngo, 'front', hd + 0.6, 0, H - 4, 48, 8, 0.4);
  // the rusty canopy: some of its fascia panels gone, a single row of tired lights
  const x0 = g.cx - g.cw / 2, x1 = g.cx + g.cw / 2, z0 = g.cz - g.cd / 2, z1 = g.cz + g.cd / 2;
  K.box(x0, g.ch + 2, z0, x1, g.ch + 4, z1, rust);
  for (let k = 0; k < 9; k++) { if (k === 3 || k === 6) continue; const a = x0 + k * g.cw / 9; K.box(a, g.ch - 4, z1 - 1, a + g.cw / 9 - 0.5, g.ch + 6, z1, k % 2 ? dirty : [226, 214, 190]); K.box(a, g.ch - 4, z0, a + g.cw / 9 - 0.5, g.ch + 6, z0 + 1, dirty); }
  K.box(x0 + 30, g.ch + 1.4, g.cz - 3, x1 - 30, g.ch + 2, g.cz + 3, [240, 220, 170], 2);
  GAS.posts(K, g, 2.4, rust, true);
  for (const x of g.isl) GAS.island(K, x, g.cz - 24, g.cz + 24, [200, 196, 188], 2, { top: [90, 90, 94], bollard: [190, 160, 60] });
  // the fence along the side, the pole sign with its prices
  const fx = hw + 20;
  for (let z = -hd; z < g.cz + 40; z += 24) K.seg(fx, z, fx, z + 24, 0.4, 0, 22, [150, 154, 158]);
  for (let z = -hd; z <= g.cz + 40; z += 24) K.cyl(fx, 0, z, 0.8, 24, [140, 144, 148], 6);
  GAS.pylon(K, x0 - 20, g.zl - 14, 64, 52, GAS_SL.gasngo, GAS.SL.gng, [120, 110, 100], [60, 56, 50]);
  GAS.air(K, x1 - 10, hd + 12);
};

// Big River Travel Plaza, the truck stop off I-70: a long store with a restaurant end, a car canopy on one side
// and the tall diesel canopy on the other with room for a rig under it, the high sign seen from the interstate,
// and trucks parked round the back
STL.gas_bigriver = K => {
  const g = GAS.at(K), { hw, hd, H } = K, blue = [13, 59, 102], sky = [95, 168, 211], wall = [212, 204, 186];
  K.prism(K.rect(hw, hd), 0, H, wall, FACADE.plain, [130, 130, 128]);
  K.box(-hw - 1, H - 12, -hd - 1, hw + 1, H + 4, hd + 1, blue);
  K.box(-hw - 1.2, H - 15, hd - 1, hw + 1.2, H - 12, hd + 1.4, sky);
  GAS.front(K, -hw + 16, -hw * 0.1, 0, H - 18, hd);
  GAS.front(K, hw * 0.1, hw - 16, 0, H - 18, hd, [70, 50, 40]);
  // the restaurant's gable over its door, and the signs
  STL_CV.gable(K, hw * 0.25, hw * 0.75, hd - 10, hd + 14, H + 4, 16, blue, 'z');
  CIV.sign(K, GAS_SL.bigriver, 'front', hd + 1, -hw * 0.5, H - 5, 60, 15, 0.4);
  CIV.sign(K, GAS_SL.coffee, 'front', hd + 1, hw * 0.5, H - 5, 50, 12, 0.4);
  GAS.canopy(K, g.cx, g.cz, g.cw, g.cd, g.ch, 11, [244, 244, 240], blue);
  GAS.posts(K, g, 3, [230, 230, 228]);
  for (const x of g.isl) GAS.island(K, x, g.cz - 30, g.cz + 30, [236, 236, 232], 2, { top: blue });
  // the diesel canopy, taller and deeper, its lanes long enough for a rig
  const D = g.G.diesel, dx = g.lx + D.x;
  GAS.canopy(K, dx, g.cz + 20, D.cw, D.cd, D.ch, 12, [244, 244, 240], sky);
  for (const l of D.lanes) { GAS.column(K, g.lx + l, g.cz + 20, D.ch, 3.6, [230, 230, 228]); GAS.island(K, g.lx + l, g.cz - 40, g.cz + 80, [236, 236, 232], 3, { top: [40, 40, 44], h: 20 }); }
  CIV.sign(K, GAS_SL.diesel, 'front', g.cz + 20 + D.cd / 2, dx, D.ch + 6, 60, 9, 0.4);
  // the high sign by the interstate
  const px = g.cx - g.cw / 2 - 30, pz = g.zl - 16;
  for (const s of [-1, 1]) K.box(px + s * 12 - 3, 0, pz - 3, px + s * 12 + 3, 160, pz + 3, [180, 184, 188]);
  K.box(px - 42, 160, pz - 3, px + 42, 205, pz + 3, blue);
  CIV.sign(K, GAS_SL.bigriver, 'front', pz + 3, px, 192, 80, 20, 0.2); CIV.sign(K, GAS_SL.bigriver, 'back', pz - 3, px, 192, 80, 20, 0.2);
  CIV.sign(K, GAS.SL.br, 'front', pz + 3, px, 170, 60, 15, 0.2); CIV.sign(K, GAS.SL.br, 'back', pz - 3, px, 170, 60, 15, 0.2);
};

// Hoelscher's Service on the county road in Wildwood: a 1930s cottage station, white clapboard with green trim and
// a steep gabled roof that runs out over its one island as a little porch on two posts; two old round-shouldered
// pumps with lit globes, a single service bay, tyres stacked by the door and a swinging sign on a post
STL.gas_hoelscher = K => {
  const g = GAS.at(K), { hw, hd, H } = K, white = [242, 238, 226], green = [47, 93, 58], roofC = [110, 54, 40];
  K.prism(K.rect(hw * 0.6, hd, -hw * 0.4, 0), 0, H, white, FACADE.house, [150, 150, 146]);
  for (let y = 3; y < H; y += 3) K.box(-hw - 0.2, y, hd - 0.2, hw * 0.2, y + 0.4, hd + 0.3, K.shade(white, 0.93));
  STL_CV.gable(K, -hw - 3, hw * 0.2 + 3, -hd - 3, hd + 3, H, 26, roofC, 'x');
  // the porch: the roof carried forward over the island on two posts
  const px = -hw * 0.4, pz0 = hd, pz1 = g.cz + 22;
  STL_CV.gable(K, px - 34, px + 34, pz0, pz1, H, 22, roofC, 'z');
  STL_CV.tri(K, [px - 34, H, pz1], [px + 34, H, pz1], [px, H + 22, pz1], [0, 0, 1], white);
  for (const s of [-1, 1]) K.box(px + s * 30 - 2, 0, pz1 - 4, px + s * 30 + 2, H, pz1, green);
  K.box(px - 34, H - 3, pz0, px + 34, H, pz1, green);
  K.box(px - 8, H - 3.6, g.cz - 3, px + 8, H - 3, g.cz + 3, [255, 240, 200], 2);
  K.panel('front', -hw * 0.6, 6, 18, 16, hd, [70, 84, 96], 3); K.panel('front', -hw * 0.2, 0, 10, 22, hd, green, 0);
  // the service bay: a brick block on the right with a wooden door
  K.prism(K.rect(hw * 0.4, hd, hw * 0.6, 0), 0, H - 4, [150, 80, 60], FACADE.plain, [90, 86, 82]);
  K.panel('front', hw * 0.6, 0, hw * 0.55, H - 10, hd, [120, 90, 60], 0);
  CIV.sign(K, GAS_SL.hoelscher, 'front', hd, hw * 0.6, H - 4, hw * 0.7, hw * 0.7 / 4, 0.6);
  for (const x of g.isl) GAS.island(K, x, g.cz - 14, g.cz + 14, [200, 40, 30], 2, { old: true, globe: [255, 250, 230], bollard: [240, 240, 236] });
  for (let k = 0; k < 4; k++) K.cyl(hw * 0.2 + 8, k * 3.4, hd + 8, 5, 3.2, [30, 30, 32], 10);
  // the swinging sign on its post by the road
  const sx = g.cx + 70, sz = g.zl - 12;
  K.box(sx - 1.5, 0, sz - 1.5, sx + 1.5, 52, sz + 1.5, [70, 60, 50]); K.box(sx - 1.5, 50, sz - 1.5, sx + 30, 52, sz + 1.5, [70, 60, 50]);
  K.box(sx + 3, 30, sz - 0.8, sx + 29, 46, sz + 0.8, [242, 234, 210]);
  CIV.sign(K, GAS_SL.hoelscher, 'front', sz + 0.8, sx + 16, 41, 24, 6, 0.2); CIV.sign(K, GAS_SL.hoelscher, 'back', sz - 0.8, sx + 16, 41, 24, 6, 0.2);
  CIV.sign(K, GAS.SL.hoe, 'front', sz + 0.8, sx + 16, 34, 24, 6, 0.2); CIV.sign(K, GAS.SL.hoe, 'back', sz - 0.8, sx + 16, 34, 24, 6, 0.2);
};

// Mound City Oil on South Broadway: a 1930s Streamline station kept as it was, white enamel with a rounded office
// end wrapped in green speed stripes, a flat roof cantilevered out over two islands, and a fin of a tower carrying
// the name up the front
STL.gas_moundcity = K => {
  const g = GAS.at(K), { hw, hd, H } = K, white = [246, 242, 230], green = [31, 107, 74], red = [192, 57, 43];
  const plan = [[hw, -hd], [hw, hd], [-hw + hd, hd]];
  for (let k = 1; k < 8; k++) { const a = Math.PI / 2 + k / 8 * Math.PI; plan.push([-hw + hd + Math.cos(a) * hd, Math.sin(a) * hd]); }
  plan.push([-hw + hd, -hd]);
  K.prism(plan, 0, H, white, FACADE.plain, [170, 170, 166]);
  for (let k = 0; k < 3; k++) K.band(plan, H - 14 + k * 4, 1.6, 0.3, green);
  K.band(plan, 0, 4, 0.4, green);
  GAS.front(K, -hw + hd, -hw * 0.1, 0, H - 18, hd);
  for (let k = 0; k < 2; k++) { const x = hw * 0.2 + k * hw * 0.44; K.panel('front', x, 0, hw * 0.36, H - 12, hd, [222, 226, 230], 0); for (let y = 4; y < H - 12; y += 7) K.box(x - hw * 0.15, y, hd + 0.6, x + hw * 0.15, y + 2.2, hd + 0.9, [70, 84, 96], 3); }
  // the cantilevered roof over the islands, its edge rounded at the corners, with lights in its soffit
  const ro = K.chamfer(g.cw ? g.cw / 2 : 110, 60, 20, g.cx, g.cz - 10);
  K.prism(ro, g.ch, g.ch + 8, white, FACADE.plain, [170, 170, 166]);
  K.band(ro, g.ch + 2, 2, 0.3, green);
  for (const x of g.isl) K.box(x - 5, g.ch - 0.6, g.cz - 30, x + 5, g.ch, g.cz + 20, [255, 246, 220], 2);
  K.box(g.cx - 2, 0, g.cz - 72, g.cx + 2, g.ch, g.cz - 68, white);
  for (const x of g.isl) { GAS.island(K, x, g.cz - 22, g.cz + 22, [214, 220, 214], 2, { top: green }); K.cyl(x, 0, g.cz + 34, 2.5, g.ch, white, 10); }
  // the tower fin
  const fx = -hw + hd;
  K.box(fx - 4, 0, hd - 10, fx + 4, H + 46, hd + 6, white);
  for (let k = 0; k < 3; k++) K.box(fx - 4.3, H + 10 + k * 10, hd - 10.3, fx + 4.3, H + 14 + k * 10, hd + 6.3, green);
  CIV.sign(K, GAS_SL.moundcity, 'right', fx + 4, hd - 2, H + 26, 16, 4, 0.3); CIV.sign(K, GAS_SL.moundcity, 'left', fx - 4, hd - 2, H + 26, 16, 4, 0.3);
  CIV.sign(K, GAS_SL.moundcity, 'front', hd, hw * 0.4, H - 6, hw * 0.9, 9, 0.6);
  // the price board on a short post by the road
  const px = g.cx + 80, pz = g.zl - 12;
  K.box(px - 1.4, 0, pz - 1.4, px + 1.4, 26, pz + 1.4, green);
  K.box(px - 22, 26, pz - 1.6, px + 22, 40, pz + 1.6, [30, 30, 32]);
  CIV.sign(K, GAS.SL.mc, 'front', pz + 1.6, px, 33, 42, 12, 0.2); CIV.sign(K, GAS.SL.mc, 'back', pz - 1.6, px, 33, 42, 12, 0.2);
  for (const x of [g.cx - 40, g.cx + 40]) K.L.ball(...K.P(x, g.ch + 14, g.zl - 30), 3, 3, 3, red, 16);
};

// Gateway Fuel by the north riverfront: brushed steel everywhere, the canopy's front fascia a shallow arch, the
// store's front a sweep of glass between steel fins, the arch on its sign
STL.gas_gateway = K => {
  const g = GAS.at(K), { hw, hd, H } = K, steel = [196, 202, 208], dark = [44, 49, 56];
  K.prism(K.rect(hw, hd), 0, H, dark, FACADE.plain, [120, 124, 128]);
  K.box(-hw - 0.6, H - 6, -hd - 0.6, hw + 0.6, H, hd + 0.6, steel);
  GAS.front(K, -hw + 8, hw - 8, 0, H - 8, hd, [150, 156, 162]);
  for (let k = 0; k < 8; k++) { const x = -hw + 8 + k * (2 * hw - 16) / 7; K.box(x - 1, 0, hd, x + 1, H - 6, hd + 8, steel); }
  CIV.sign(K, GAS_SL.gateway, 'front', hd + 0.6, 0, H - 3, 40, 5.6, 0.2);
  // the canopy, with its front edge bowed up into an arch (a catenary, like the Arch's)
  const x0 = g.cx - g.cw / 2, x1 = g.cx + g.cw / 2, z0 = g.cz - g.cd / 2, z1 = g.cz + g.cd / 2, n = 16;
  K.box(x0, g.ch, z0, x1, g.ch + 6, z1, steel);
  K.box(x0 + 1, g.ch - 0.3, z0 + 1, x1 - 1, g.ch, z1 - 1, [230, 232, 236]);
  for (let x = x0 + 18; x < x1 - 10; x += 34) for (let z = z0 + 16; z < z1 - 8; z += 30) K.box(x - 5, g.ch - 0.6, z - 3, x + 5, g.ch - 0.3, z + 3, [255, 252, 240], 2);
  const ar = t => g.ch + 6 + 22 * (1 - (Math.cosh(t * 1.6) - 1) / (Math.cosh(1.6) - 1));
  for (let k = 0; k < n; k++) {
    const t0 = -1 + 2 * k / n, t1 = -1 + 2 * (k + 1) / n, xa = g.cx + t0 * g.cw / 2, xb = g.cx + t1 * g.cw / 2;
    for (const z of [z1, z0]) CIV.quad(K, [xa, g.ch, z], [xb, g.ch, z], [xb, ar(t1), z], [xa, ar(t0), z], steel, [0, 0, z === z1 ? 1 : -1]);
    CIV.quad(K, [xa, ar(t0), z0], [xb, ar(t1), z0], [xb, ar(t1), z1], [xa, ar(t0), z1], [176, 182, 188], [0, 1, 0]);
  }
  CIV.sign(K, GAS_SL.gateway, 'front', z1, g.cx, g.ch + 12, 60, 8.5, 0.3);
  GAS.posts(K, g, 3, steel);
  for (const x of g.isl) GAS.island(K, x, g.cz - 30, g.cz + 30, [220, 224, 228], 2, { top: dark });
  GAS.pylon(K, x1 + 16, g.zl - 14, 96, 60, GAS_SL.gateway, GAS.SL.gw, steel, dark);
};

// Ringo Mart in the Metro East: a big orange store with the white ring on its front, an orange canopy, an ice
// house and propane by the door
STL.gas_ringo = K => {
  const g = GAS.at(K), { hw, hd, H } = K, orange = [232, 96, 28], white = [244, 244, 240], red = [194, 27, 27];
  K.prism(K.rect(hw, hd), 0, H, white, FACADE.plain, [150, 150, 150]);
  K.box(-hw - 0.8, H - 16, -hd - 0.8, hw + 0.8, H, hd + 0.8, orange);
  GAS.front(K, -hw + 12, hw - 12, 0, H - 20, hd);
  STL_CV.disc(K, 'front', -hw + 30, H - 8, 9, hd + 0.8, white, 16, 0.4); STL_CV.disc(K, 'front', -hw + 30, H - 8, 5, hd + 0.8, red, 16, 0.8);
  CIV.sign(K, GAS_SL.ringo, 'front', hd + 0.8, 8, H - 8, 60, 13, 0.4);
  GAS.ice(K, hw - 18, 0, hd); GAS.propane(K, -hw + 16, hd + 10);
  GAS.canopy(K, g.cx, g.cz, g.cw, g.cd, g.ch, 12, orange, white);
  GAS.posts(K, g, 3.4, white, true);
  for (const x of g.isl) GAS.island(K, x, g.cz - 30, g.cz + 30, [236, 236, 232], 2, { top: orange });
  CIV.sign(K, GAS_SL.ringo, 'front', g.cz + g.cd / 2, g.cx, g.ch + 6, 60, 9, 0.4);
  GAS.pylon(K, g.cx - g.cw / 2 - 16, g.zl - 14, 84, 56, GAS_SL.ringo, GAS.SL.ring, [210, 210, 206], orange);
};

// GreenLeaf on Mid Rivers Mall Drive: a store with a green standing-seam roof sloping up to the front, a canopy
// whose fascia leans out like a visor in two greens, and a touchless car wash in a long glass tunnel beside it
STL.gas_greenleaf = K => {
  const g = GAS.at(K), { hw, hd, H } = K, green = [30, 122, 52], lime = [140, 198, 63], white = [242, 244, 240];
  K.prism(K.rect(hw, hd), 0, H - 10, white, FACADE.plain, [150, 150, 150]);
  CIV.quad(K, [-hw - 4, H - 10, -hd - 4], [hw + 4, H - 10, -hd - 4], [hw + 4, H + 4, hd + 12], [-hw - 4, H + 4, hd + 12], green, [0, 1, 0.3]);
  for (const s of [-1, 1]) CIV.tri(K, [s * hw, H - 10, -hd], [s * hw, H - 10, hd], [s * hw, H + 3, hd], white, [s, 0, 0]);
  CIV.quad(K, [-hw, H - 10, hd], [hw, H - 10, hd], [hw, H + 3, hd], [-hw, H + 3, hd], [96, 124, 140], [0, 0, 1], 3);
  GAS.front(K, -hw + 10, hw - 10, 0, H - 14, hd);
  CIV.sign(K, GAS_SL.greenleaf, 'front', hd + 0.5, 0, H - 4, 44, 9, 0.6);
  // the canopy with its leaning visor fascia
  const x0 = g.cx - g.cw / 2, x1 = g.cx + g.cw / 2, z0 = g.cz - g.cd / 2, z1 = g.cz + g.cd / 2;
  K.box(x0, g.ch, z0, x1, g.ch + 6, z1, white);
  K.box(x0 + 1, g.ch - 0.3, z0 + 1, x1 - 1, g.ch, z1 - 1, [234, 236, 232]);
  for (let x = x0 + 18; x < x1 - 10; x += 34) for (let z = z0 + 16; z < z1 - 8; z += 30) K.box(x - 5, g.ch - 0.6, z - 3, x + 5, g.ch - 0.3, z + 3, [255, 252, 240], 2);
  for (const [za, zb, f] of [[z1, z1 + 8, 1], [z0, z0 - 8, -1]]) { CIV.quad(K, [x0, g.ch - 2, za], [x1, g.ch - 2, za], [x1, g.ch + 12, zb], [x0, g.ch + 12, zb], green, [0, 0.3, f]); CIV.quad(K, [x0, g.ch + 6, za + f * 3.5], [x1, g.ch + 6, za + f * 3.5], [x1, g.ch + 9, za + f * 5.5], [x0, g.ch + 9, za + f * 5.5], lime, [0, 0.3, f]); }
  CIV.sign(K, GAS_SL.greenleaf, 'front', z1 + 5, g.cx, g.ch + 3, 50, 7, 0.6);
  GAS.posts(K, g, 3, [220, 224, 220]);
  for (const x of g.isl) GAS.island(K, x, g.cz - 30, g.cz + 30, [234, 238, 232], 2, { top: green });
  // the car wash tunnel to the right of the store, its doors at the ends
  const wx0 = hw + 30, wx1 = hw + 150;
  K.prism(K.rect((wx1 - wx0) / 2, 30, (wx0 + wx1) / 2, -hd + 40), 0, 40, [120, 170, 190], FACADE.curtain, green);
  K.box(wx0 - 2, 40, -hd + 8, wx1 + 2, 46, -hd + 72, green);
  CIV.sign(K, GAS_SL.carwash, 'front', -hd + 72, (wx0 + wx1) / 2, 43, 60, 6, 0.3);
  GAS.pylon(K, x0 - 18, g.zl - 14, 86, 56, GAS_SL.greenleaf, GAS.SL.gl, [210, 214, 210], green);
};

// Delta at First Capitol and Zumbehl in St. Charles: a small brick store with a blue awning, a flat canopy with a
// blue, white and red striped fascia, and the diamond sign standing on its point
STL.gas_delta = K => {
  const g = GAS.at(K), { hw, hd, H } = K, brick = [166, 96, 70], blue = [27, 74, 168], red = [226, 58, 46], white = [244, 244, 240];
  K.prism(K.rect(hw, hd), 0, H, brick, FACADE.plain, [120, 118, 114]);
  K.band(K.rect(hw, hd), H - 4, 4, 1, [200, 196, 188]);
  GAS.front(K, -hw + 10, hw - 10, 0, H - 18, hd);
  for (let k = 0; k < 8; k++) { const x0 = -hw + 6 + k * (2 * hw - 12) / 8, x1 = x0 + (2 * hw - 12) / 8; CIV.quad(K, [x0, H - 14, hd], [x1, H - 14, hd], [x1, H - 22, hd + 12], [x0, H - 22, hd + 12], k % 2 ? blue : white, [0, 1, 1]); }
  CIV.sign(K, GAS_SL.delta, 'front', hd, 0, H - 7, 40, 7, 0.6);
  const x0 = g.cx - g.cw / 2, x1 = g.cx + g.cw / 2, z0 = g.cz - g.cd / 2, z1 = g.cz + g.cd / 2;
  K.box(x0, g.ch, z0, x1, g.ch + 12, z1, white);
  for (const [y0, c] of [[g.ch + 1, red], [g.ch + 4.5, white], [g.ch + 8, blue]]) K.band(K.rect(g.cw / 2, g.cd / 2, g.cx, g.cz), y0, 3.2, 0.4, c);
  K.box(x0 + 1, g.ch - 0.3, z0 + 1, x1 - 1, g.ch, z1 - 1, [232, 232, 228]);
  for (let x = x0 + 18; x < x1 - 10; x += 34) for (let z = z0 + 16; z < z1 - 8; z += 30) K.box(x - 5, g.ch - 0.6, z - 3, x + 5, g.ch - 0.3, z + 3, [255, 252, 240], 2);
  GAS.posts(K, g, 2.8, [230, 230, 228]);
  for (const x of g.isl) GAS.island(K, x, g.cz - 28, g.cz + 28, [232, 232, 236], 2, { top: blue });
  // the diamond sign: a square turned on its corner on a pole, the prices on a box under it
  const px = x1 + 20, pz = g.zl - 14;
  K.cyl(px, 0, pz, 2, 64, [200, 204, 210], 10);
  K.box(px - 24, 52, pz - 1.6, px + 24, 64, pz + 1.6, [30, 30, 34]);
  CIV.sign(K, GAS.SL.del, 'front', pz + 1.6, px, 58, 46, 11.5, 0.2); CIV.sign(K, GAS.SL.del, 'back', pz - 1.6, px, 58, 46, 11.5, 0.2);
  const dc = [px, 86], dr = 20;
  for (const f of [1, -1]) {
    const z = pz + f * 1.2;
    CIV.quad(K, [dc[0], dc[1] - dr, z], [dc[0] + dr, dc[1], z], [dc[0], dc[1] + dr, z], [dc[0] - dr, dc[1], z], blue, [0, 0, f], 16);
    CIV.quad(K, [dc[0], dc[1] - dr * 0.5, z + f * 0.3], [dc[0] + dr * 0.5, dc[1], z + f * 0.3], [dc[0], dc[1] + dr * 0.5, z + f * 0.3], [dc[0] - dr * 0.5, dc[1], z + f * 0.3], red, [0, 0, f], 16);
  }
  CIV.sign(K, GAS_SL.delta, 'front', pz + 1.6, px, 112, 40, 10, 0.2); CIV.sign(K, GAS_SL.delta, 'back', pz - 1.6, px, 112, 40, 10, 0.2);
  K.box(px - 21, 106, pz - 1.4, px + 21, 118, pz + 1.4, white);
};

// Prairie Co-op out on Highway N: the farmers' fuel stop, a steel feed-store shed with a pitched corrugated roof,
// a lean-to canopy over a single island, two big fuel tanks up on legs behind it and the co-op's sign on a frame
STL.gas_coop = K => {
  const g = GAS.at(K), { hw, hd, H } = K, steel = [176, 180, 176], red = [122, 42, 26], white = [240, 236, 224];
  K.prism(K.rect(hw, hd), 0, H, steel, FACADE.ind, [150, 150, 146]);
  STL_CV.gable(K, -hw - 4, hw + 4, -hd - 4, hd + 4, H, 18, red, 'x');
  for (let x = -hw; x <= hw; x += 6) K.box(x - 0.3, 0, hd - 0.2, x + 0.3, H, hd + 0.4, K.shade(steel, 0.9));
  K.panel('front', -hw * 0.4, 0, hw * 0.6, H - 8, hd, [140, 120, 96], 0);
  K.panel('front', hw * 0.4, 0, 12, 22, hd, [90, 90, 92], 0);
  K.panel('front', hw * 0.65, 10, 14, 10, hd, [70, 84, 96], 3);
  // the lean-to canopy: a sloping roof on four posts
  const x0 = g.cx - g.cw / 2, x1 = g.cx + g.cw / 2, z0 = g.cz - g.cd / 2, z1 = g.cz + g.cd / 2;
  CIV.quad(K, [x0, g.ch + 8, z0], [x1, g.ch + 8, z0], [x1, g.ch, z1], [x0, g.ch, z1], red, [0, 1, 0]);
  CIV.quad(K, [x0, g.ch + 7.5, z0], [x1, g.ch + 7.5, z0], [x1, g.ch - 0.5, z1], [x0, g.ch - 0.5, z1], [210, 206, 196], [0, -1, 0]);
  for (const x of [x0 + 4, x1 - 4]) for (const z of [z0 + 4, z1 - 4]) K.box(x - 1.6, 0, z - 1.6, x + 1.6, z < g.cz ? g.ch + 7.5 : g.ch, z + 1.6, [120, 124, 128]);
  K.box(g.cx - 6, g.ch + 2.6, g.cz - 3, g.cx + 6, g.ch + 3.4, g.cz + 3, [255, 240, 200], 2);
  for (const x of g.isl) GAS.island(K, x, g.cz - 22, g.cz + 22, [200, 200, 196], 2, { top: red, bollard: [230, 230, 226] });
  // the two tanks on their legs, behind the store's side
  for (const k of [0, 1]) {
    const tz = -hd + 20 + k * 34, tx = hw + 40;
    for (const s of [-1, 1]) for (const t of [-1, 1]) K.box(tx + s * 30 - 1, 0, tz + t * 10 - 1, tx + s * 30 + 1, 18, tz + t * 10 + 1, [90, 92, 94]);
    GAS.tankX(K, tx - 40, tx + 40, 30, tz, 13, white);
  }
  // the sign on its frame
  const px = g.cx + g.cw / 2 + 40, pz = g.zl - 14;
  for (const s of [-1, 1]) K.box(px + s * 24 - 1.5, 0, pz - 1.5, px + s * 24 + 1.5, 58, pz + 1.5, [110, 100, 90]);
  K.box(px - 26, 38, pz - 1.4, px + 26, 58, pz + 1.4, [60, 40, 30]);
  CIV.sign(K, GAS_SL.coop, 'front', pz + 1.4, px, 52, 48, 12, 0.2); CIV.sign(K, GAS_SL.coop, 'back', pz - 1.4, px, 52, 48, 12, 0.2);
  CIV.sign(K, GAS.SL.coop, 'front', pz + 1.4, px, 30, 40, 10, 0.2); CIV.sign(K, GAS.SL.coop, 'back', pz - 1.4, px, 30, 40, 10, 0.2);
  K.box(px - 21, 24.5, pz - 1.4, px + 21, 35.5, pz + 1.4, [20, 20, 22]);
};
