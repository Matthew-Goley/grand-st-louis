// ---------- the exotic cars, and what every car in the car stores costs ----------
// Eleven real exotics, sold only at the car stores (08dd_dealers.js) and never seen in traffic. Their numbers are
// the real cars' (horsepower, 0 to 60 mph, top speed, weight, which wheels drive), and their physics come from
// those numbers on the same scale as the game's own cars:
//   top speed   vmax = mph / 0.2237 (units a second), so the speedometer reads the real top speed
//   0 to 60     accel = 470 / seconds, the scale the game's own cars sit on (the Vireo GT's 118 is "4.0 s")
//   weight      mass in kg
// For now they are blocky stand-ins (buildBlockyCar below): a faceted body and glasshouse lofted from a few key
// heights, real rolling and steering wheels, lamps that light, and a wing where the real car has one. EXO[type]
// holds each one's shape; replace a type's entry with a CAR_DEF one (08b_models.js) when it is modelled properly.
//
// CAR_SHOP lists every car the stores sell: its price and the numbers the store shows. The game's own cars
// (Pip to Hauler) get prices like real cars of their kind and stats worked out from their physics; police cars,
// riot trucks, buses and the tank are never for sale.
const EXO_LIST = [
  // type, make, name, price, hp, 0-60, top mph, weight kg, drive, len, wid, grip, steer, toughness
  ['rs5', 'Audi', 'RS5', 78295, 444, 3.7, 174, 1790, 'awd', 47, 20.5, 1.1, 0.58, 125],
  ['turbos', 'Porsche', '911 Turbo S', 230400, 640, 2.6, 205, 1650, 'awd', 44, 20.5, 1.22, 0.6, 115],
  ['gt3rs', 'Porsche', '911 GT3 RS', 241300, 518, 3.0, 184, 1450, 'rwd', 44, 21, 1.3, 0.62, 105],
  ['urus', 'Lamborghini', 'Urus Performante', 260676, 657, 3.1, 190, 2150, 'awd', 49, 22, 1.12, 0.55, 160],
  ['huracan', 'Lamborghini', 'Huracán STO', 327838, 631, 3.0, 193, 1339, 'rwd', 44, 21, 1.28, 0.62, 100],
  ['mclaren', 'McLaren', '765LT', 358000, 755, 2.7, 205, 1339, 'rwd', 45, 21, 1.27, 0.61, 100],
  ['svj', 'Lamborghini', 'Aventador SVJ', 517770, 759, 2.8, 217, 1525, 'awd', 47, 22, 1.26, 0.57, 110],
  ['sf90', 'Ferrari', 'SF90 Stradale', 524815, 986, 2.5, 211, 1570, 'awd', 46, 21.5, 1.26, 0.6, 110],
  ['revuelto', 'Lamborghini', 'Revuelto', 608358, 1001, 2.5, 217, 1772, 'awd', 48, 22.5, 1.26, 0.57, 115],
  ['p918', 'Porsche', '918 Spyder', 1700000, 887, 2.5, 214, 1634, 'awd', 46, 21, 1.28, 0.6, 110],
  ['chiron', 'Bugatti', 'Chiron Super Sport', 3900000, 1578, 2.4, 273, 1995, 'awd', 47, 22, 1.25, 0.56, 135],
];
// the store's numbers for every car on sale: make, price, horsepower, 0-60 seconds, top speed mph, weight lb
const CAR_SHOP = {};
for (const [t, make, name, price, hp, t60, mph, kg, drive, len, wid, grip, steer, tough] of EXO_LIST) {
  CAR_TYPES[t] = { name, make, len, wid, mass: kg, accel: Math.round(470 / t60), vmax: Math.round(mph / 0.2237), grip, steer, hp: tough, drive, exotic: true };
  CAR_SHOP[t] = { make, price, hp, t60, mph, lb: Math.round(kg * 2.2046), exotic: true };
}
// the game's own cars: a price like a real car of its kind, and its horsepower; the rest comes from its physics
for (const [t, make, price, hp] of [['compact', 'Pip', 19500, 128], ['taxi', 'Meridian', 24000, 203], ['sedan', 'Meridian', 27500, 203], ['wagon', 'Lakeshore', 31000, 190],
  ['minivan', 'Homestead', 38000, 280], ['suv', 'Ozark', 42000, 295], ['van', 'Boxcar', 44000, 275], ['rally', 'Kestrel', 45000, 315], ['pickup', 'Prairie', 46000, 355],
  ['muscle', 'Thunderhead', 56000, 480], ['classic', 'Duchess', 58000, 290], ['sports', 'Vireo', 69000, 450], ['truck', 'Hauler', 72000, 350], ['luxury', 'Regalia', 89000, 400]]) {
  const s = CAR_TYPES[t];
  CAR_SHOP[t] = { make, price, hp, t60: Math.round(470 / s.accel * 10) / 10, mph: Math.round(s.vmax * 0.2237), lb: Math.round(s.mass * 2.2046), exotic: false };
}
// the sports cars (the Vireo GT, the Thunderhead, the Kestrel RS) and every exotic: their tyres grip half as hard
// again as the numbers above, and their exhausts backfire (carEffects, 06_systems.js)
const SPORTY = new Set(['sports', 'muscle', 'rally', ...EXO_LIST.map(e => e[0])]);
for (const t of SPORTY) CAR_TYPES[t].grip = Math.round(CAR_TYPES[t].grip * 1.5 * 1000) / 1000;
// (the store lists the everyday cars first and the exotics after, each by price)
const SHOP_ORDER = Object.keys(CAR_SHOP).sort((a, b) => (CAR_SHOP[a].exotic - CAR_SHOP[b].exotic) || (CAR_SHOP[a].price - CAR_SHOP[b].price));
const shopName = t => (CAR_TYPES[t].make && CAR_TYPES[t].make !== CAR_TYPES[t].name.split(' ')[0] ? CAR_TYPES[t].make + ' ' : '') + CAR_TYPES[t].name;

// ---- the blocky stand-ins ----
// Each shape, in the car's own units (x forward from its middle, y up from the ground, z across):
//   ax: front and rear axle; wr, tw: wheel radius and tyre width; rim: wheel colour and calliper
//   top: [x, height] keys along the top of the body from tail to nose; bot: its bottom; plan: its half width
//   cab: the glasshouse: ws [foot, top] of the windscreen, rr [top, foot] of the rear window, roof heights at
//     the front and back of the roof, its half width at the bottom (wb) and the top (wt); open: no roof (a
//     roadster with its roll hoops)
//   wing: a rear wing { x, y, w (half span), c (chord) }; lamps: head [x, y, z0, z1, h], tail [y, z0, z1, h];
//   intake: dark side intakes [x0, x1, y0, y1]; vents: louvres on the hood; cline: a contrast C on each side (the
//   Chiron's); exh: exhaust tips [y, z, r, n]; roofCol: a roof of its own colour
const EXO = {
  rs5: { ax: [14.4, -13.6], wr: 3.3, tw: 2.7, rim: { col: [58, 60, 64], cal: [200, 30, 30] },
    top: [[-23.5, 7.6], [-22.6, 9.3], [-17, 9.6], [-8, 9.4], [4, 9.0], [12, 8.4], [20, 7.3], [23.5, 5.6]], bot: [[-23.5, 2.4], [-20, 1.6], [20, 1.6], [23.5, 2.2]],
    plan: [[-23.5, 8.6], [-20, 10.0], [-8, 10.2], [8, 10.1], [19, 9.8], [23.5, 8.4]],
    cab: { ws: [4.8, -2.4], rr: [-11, -17.4], roof: 13.6, roofR: 13.2, wb: 9.0, wt: 6.6 },
    lamps: { head: [22.8, 6.4, 5.2, 8.6, 1.1], tail: [8.4, 5.0, 8.6, 1.0] }, exh: [2.6, 5.8, 0.7, 2], grille: [23.4, 2.6, 3.6, 11.0] },
  turbos: { ax: [12.4, -13.4], wr: 3.3, tw: 2.9, rim: { col: [44, 44, 48], cal: [230, 190, 40] },
    top: [[-22, 7.8], [-21, 9.2], [-14, 9.3], [-6, 8.8], [4, 8.1], [12, 7.4], [19, 6.4], [22, 4.8]], bot: [[-22, 2.6], [-19, 1.4], [19, 1.4], [22, 2.0]],
    plan: [[-22, 9.4], [-17, 10.4], [-9, 10.2], [4, 9.6], [14, 9.8], [22, 8.2]],
    cab: { ws: [4.4, -2.4], rr: [-5.6, -18.6], roof: 12.4, roofR: 12.2, wb: 8.6, wt: 6.2 },
    wing: { x: -19.4, y: 10.0, w: 8.4, c: 2.6, low: true }, lamps: { head: [19.6, 7.0, 5.6, 8.6, 1.5, true], tail: [8.6, 1.0, 9.6, 0.8] }, intake: [-13, -9, 6.0, 8.2], exh: [2.4, 3.0, 0.8, 2] },
  gt3rs: { ax: [12.4, -13.0], wr: 3.4, tw: 3.1, rim: { col: [210, 212, 216], cal: [230, 60, 40] },
    top: [[-22, 7.8], [-21, 9.2], [-14, 9.2], [-6, 8.8], [4, 8.0], [12, 7.4], [19, 6.2], [22, 4.6]], bot: [[-22, 2.6], [-19, 1.2], [19, 1.2], [22, 1.8]],
    plan: [[-22, 9.6], [-17, 10.5], [-9, 10.3], [4, 9.8], [14, 10.2], [22, 8.4]],
    cab: { ws: [4.4, -2.4], rr: [-5.6, -18.6], roof: 12.2, roofR: 12.0, wb: 8.6, wt: 6.2 },
    wing: { x: -18.6, y: 15.6, w: 9.4, c: 3.8, swan: true }, lamps: { head: [19.6, 7.0, 5.8, 8.8, 1.5, true], tail: [8.6, 1.0, 9.6, 0.8] }, vents: [9, 16], intake: [-13, -9, 6.0, 8.2], exh: [2.4, 0, 1.0, 1], stripe: 'side' },
  urus: { ax: [15.6, -14.8], wr: 4.0, tw: 3.2, rim: { col: [36, 36, 40], cal: [230, 190, 40] },
    top: [[-24.5, 9.6], [-23.6, 12.0], [-16, 12.4], [0, 12.0], [10, 11.4], [19, 10.4], [24.5, 8.0]], bot: [[-24.5, 3.6], [-21, 2.6], [21, 2.6], [24.5, 3.4]],
    plan: [[-24.5, 9.0], [-21, 10.6], [-8, 11.0], [8, 10.9], [20, 10.5], [24.5, 9.0]],
    cab: { ws: [6.6, -2.0], rr: [-12, -21.0], roof: 16.4, roofR: 15.6, wb: 9.4, wt: 7.4 },
    lamps: { head: [23.8, 8.6, 5.6, 9.2, 1.0], tail: [10.6, 4.0, 9.6, 0.9] }, intake: null, exh: [3.6, 6.4, 0.9, 2], grille: [24.4, 3.0, 3.8, 13.0], clad: true },
  huracan: { ax: [13.2, -12.8], wr: 3.3, tw: 3.0, rim: { col: [40, 40, 44], cal: [230, 190, 40] },
    top: [[-22, 7.4], [-21, 8.8], [-12, 9.0], [-4, 8.7], [5, 8.2], [12, 6.9], [19, 5.4], [22, 3.6]], bot: [[-22, 2.6], [-19, 1.2], [19, 1.2], [22, 1.6]],
    plan: [[-22, 9.0], [-18, 10.4], [-8, 10.4], [2, 9.8], [13, 10.2], [22, 8.0]],
    cab: { ws: [6.8, -1.0], rr: [-6.6, -15.4], roof: 11.4, roofR: 11.2, wb: 8.4, wt: 6.0 },
    wing: { x: -19.8, y: 11.2, w: 9.0, c: 2.8 }, lamps: { head: [20.6, 5.6, 5.0, 8.6, 0.7], tail: [7.6, 5.0, 9.0, 0.6] }, intake: [-9, -2.6, 3.4, 7.2], vents: [-14, -8], exh: [5.0, 1.6, 0.9, 2], fin: true },
  mclaren: { ax: [13.4, -13.0], wr: 3.3, tw: 3.0, rim: { col: [30, 30, 34], cal: [255, 140, 30] },
    top: [[-22.5, 7.6], [-21.5, 9.0], [-13, 9.0], [-4, 8.6], [5, 8.1], [12, 6.8], [19.5, 5.2], [22.5, 3.6]], bot: [[-22.5, 2.6], [-19, 1.2], [19, 1.2], [22.5, 1.6]],
    plan: [[-22.5, 9.0], [-18, 10.3], [-6, 10.0], [4, 9.6], [14, 10.1], [22.5, 7.8]],
    cab: { ws: [7.0, -1.2], rr: [-6.0, -16.0], roof: 11.6, roofR: 11.2, wb: 8.4, wt: 5.8 },
    wing: { x: -21.0, y: 10.0, w: 9.6, c: 2.4, low: true }, lamps: { head: [21.0, 5.4, 5.6, 8.8, 0.8], tail: [7.8, 6.0, 9.4, 0.5] }, intake: [-8, -2, 3.6, 7.6], exh: [6.2, 1.8, 1.1, 4] },
  svj: { ax: [15.0, -14.0], wr: 3.5, tw: 3.2, rim: { col: [38, 38, 42], cal: [230, 190, 40] },
    top: [[-23.5, 7.6], [-22.5, 9.2], [-14, 9.4], [-4, 8.8], [6, 8.0], [14, 6.6], [21, 4.8], [23.5, 3.4]], bot: [[-23.5, 2.6], [-20, 1.2], [20, 1.2], [23.5, 1.5]],
    plan: [[-23.5, 9.4], [-19, 11.0], [-8, 11.0], [3, 10.2], [15, 10.6], [23.5, 8.2]],
    cab: { ws: [8.4, -0.8], rr: [-7.0, -16.4], roof: 11.2, roofR: 11.0, wb: 8.8, wt: 6.0 },
    wing: { x: -20.4, y: 13.2, w: 10.2, c: 3.0 }, lamps: { head: [22.0, 5.0, 5.4, 9.0, 0.7], tail: [7.6, 4.6, 9.8, 0.5] }, intake: [-10, -3, 3.4, 8.4], vents: [-15, -8], exh: [5.6, 0, 1.2, 2], fin: true },
  sf90: { ax: [13.8, -12.8], wr: 3.3, tw: 3.0, rim: { col: [44, 44, 48], cal: [240, 200, 30] },
    top: [[-23, 7.6], [-22, 9.0], [-13, 9.0], [-4, 8.7], [5, 8.2], [13, 6.8], [20, 5.2], [23, 3.8]], bot: [[-23, 2.6], [-19.5, 1.2], [19.5, 1.2], [23, 1.6]],
    plan: [[-23, 9.2], [-18, 10.4], [-6, 10.2], [4, 9.8], [14, 10.3], [23, 8.0]],
    cab: { ws: [7.2, -1.0], rr: [-6.6, -15.6], roof: 11.6, roofR: 11.4, wb: 8.4, wt: 6.0 },
    lamps: { head: [21.4, 5.6, 5.8, 8.6, 0.7], tail: [8.0, 5.6, 8.8, 0.8] }, intake: [-8, -2.4, 3.6, 7.4], exh: [6.0, 2.6, 0.9, 2], stripe: 'roof' },
  revuelto: { ax: [15.0, -14.2], wr: 3.5, tw: 3.3, rim: { col: [34, 34, 38], cal: [240, 120, 30] },
    top: [[-24, 7.6], [-23, 9.4], [-14, 9.6], [-4, 9.0], [6, 8.2], [14, 6.6], [21, 4.8], [24, 3.3]], bot: [[-24, 2.6], [-20.5, 1.2], [20.5, 1.2], [24, 1.5]],
    plan: [[-24, 9.6], [-19, 11.2], [-8, 11.2], [3, 10.4], [15, 10.8], [24, 8.2]],
    cab: { ws: [8.6, -0.8], rr: [-7.2, -16.8], roof: 11.4, roofR: 11.2, wb: 9.0, wt: 6.2 },
    lamps: { head: [22.6, 5.0, 5.0, 9.4, 0.6, false, true], tail: [7.4, 4.4, 10.0, 0.5] }, intake: [-10, -3, 3.4, 8.4], vents: [-15, -8], exh: [7.6, 0, 1.2, 2], fin: true },
  p918: { ax: [13.8, -13.6], wr: 3.4, tw: 3.1, rim: { col: [190, 192, 196], cal: [120, 230, 190] },
    top: [[-23, 7.8], [-22, 9.2], [-14, 9.4], [-5, 8.8], [5, 8.1], [13, 6.8], [20, 5.2], [23, 3.8]], bot: [[-23, 2.6], [-19.5, 1.2], [19.5, 1.2], [23, 1.6]],
    plan: [[-23, 9.0], [-18, 10.2], [-6, 9.9], [4, 9.5], [14, 9.9], [23, 7.8]],
    cab: { ws: [6.6, 0.6], rr: [-4.0, -10.0], roof: 10.8, roofR: 10.8, wb: 8.4, wt: 6.6, open: true },
    wing: { x: -20.2, y: 9.8, w: 8.6, c: 2.2, low: true }, lamps: { head: [21.0, 5.6, 5.6, 8.4, 1.3, true], tail: [7.8, 2.0, 9.2, 0.5] }, exh: [9.8, 2.2, 0.8, 2], stripe: 'side' },
  chiron: { ax: [14.2, -13.4], wr: 3.5, tw: 3.3, rim: { col: [34, 34, 38], cal: [30, 60, 190] },
    top: [[-23.5, 8.0], [-22.5, 9.4], [-14, 9.6], [-4, 9.2], [6, 8.6], [14, 7.4], [20, 6.0], [23.5, 4.6]], bot: [[-23.5, 2.8], [-20, 1.4], [20, 1.4], [23.5, 1.8]],
    plan: [[-23.5, 9.6], [-19, 10.9], [-6, 10.8], [4, 10.3], [14, 10.6], [23.5, 8.6]],
    cab: { ws: [6.4, -1.2], rr: [-6.4, -15.4], roof: 12.2, roofR: 12.0, wb: 8.8, wt: 6.2 },
    wing: { x: -20.6, y: 10.0, w: 9.0, c: 2.4, low: true }, lamps: { head: [22.6, 6.2, 5.4, 9.2, 0.6, false, true], tail: [8.2, 1.0, 9.8, 0.5] }, exh: [3.6, 0, 1.6, 1],
    grille: [23.4, 2.6, 4.6, 6.4, true], cline: true, roofCol: 'stripe', fin: true },
};
// the colours of the cars on show and the paints you can choose in the store (the game's own PAINTS first)
const SHOP_PAINTS = ['#ff6a1f', '#1f8fff', '#e8e8e2', '#1c1d20', '#c4162a', '#2fae5f', '#ffd23f', '#8a4fff', '#9ea4aa', '#f4b6c2', '#1a3d6b', '#6fe0c8'];
const EXO_COLORS = { rs5: '#1a3d6b', turbos: '#9ea4aa', gt3rs: '#2fae5f', urus: '#ffd23f', huracan: '#ff6a1f', mclaren: '#ff6a1f', svj: '#2fae5f', sf90: '#c4162a', revuelto: '#e8e8e2', p918: '#e8e8e2', chiron: '#1a3d6b' };
for (const t of Object.keys(EXO)) TYPE_COLORS[t] = [EXO_COLORS[t]];
// (a car's heights for its marker and siren glow: belt line, roof top, clearance, wheel radius)
for (const [t, S] of Object.entries(EXO)) C3[t] = [carCurve(S.top)(0), S.cab.open ? S.cab.roof - 1 : Math.max(S.cab.roof, S.cab.roofR) + 0.4, 1.6, S.wr];
// ---- the modelled exotics ----
// Each exotic modelled properly lives in its own file (08by_<type>.js, after this one): its real size on the game's
// scale, EXO_SCALE units to a metre (length and width with the mirrors for its collisions), and its CAR_DEF entry,
// built by buildCarMesh like every other car. exoModel puts it in place of the blocky stand-in.
const EXO_SCALE = 9.4;
// real size in mm: length, width (body), height, wheelbase, front overhang; gives CAR_TYPES' len and wid
function exoModel(t, def, mm) {
  const [L, Wd] = mm, k = EXO_SCALE / 1000;
  CAR_TYPES[t].len = Math.round(L * k * 100) / 100; CAR_TYPES[t].wid = Math.round((Wd * k + 1.2) * 100) / 100;
  CAR_DEF[t] = def; delete EXO[t];
  const c = def.cab; C3[t] = [carCurve(def.top)(0), def.roofTop || Math.max(c.roof, c.roofR === undefined ? c.roof : c.roofR) + (c.cr === undefined ? 0.4 : c.cr), 1.6, def.wr];
}
// the exotics' shared parts and colours: carbon fibre, satin black, a dark grille mesh, the clear lamp glass
const EXK = { cf: [34, 35, 38], cf2: [48, 49, 53], sat: [24, 24, 27], mesh: [12, 12, 14], drl: [250, 250, 255], amber: [255, 170, 60],
  mm: v => v * EXO_SCALE / 1000 };

// (raw: hand back the mesh builder itself instead of uploading it, as buildCarMesh)
function buildBlockyCar(type, raw) {
  const s = CAR_TYPES[type], S = EXO[type], hx = s.len / 2, mb = new MeshB(2600), P = [128, 128, 128];
  const top = carCurve(S.top), bot = carCurve(S.bot), plan = carCurve(S.plan), wr = S.wr, R = wr + 0.6;
  // the bottom edge rises round each wheel in an arch a little bigger than the tyre
  const archY = x => { let y = -1e9; for (const ax of S.ax) { const d = Math.abs(x - ax); if (d <= R) y = Math.max(y, wr - 0.3 + Math.sqrt(Math.max(0, R * R - d * d))); } return y; };
  const YB = x => Math.min(Math.max(bot(x), archY(x)), top(x) - 1.6);
  // stations: the ends, round each arch, and every 2.5 units between
  const xs = [-hx, -hx + 0.8, hx - 0.8, hx];
  for (const ax of S.ax) { for (let k = 0; k <= 6; k++) xs.push(ax + R * Math.cos(k / 6 * Math.PI)); xs.push(ax + R + 0.05, ax - R - 0.05); }
  for (let x = -hx + 2; x < hx - 1.5; x += 2.5) if (!xs.some(q => Math.abs(q - x) < 0.8)) xs.push(x);
  for (const k of S.top) xs.push(k[0]);
  const X = [...new Set(xs.filter(x => x >= -hx - 1e-6 && x <= hx + 1e-6).map(x => Math.round(x * 1000) / 1000))].sort((a, b) => a - b);
  // a chamfered box ring: bottom ya to top yb, half width w at the bottom and wt at the top, chamfer c
  const ring = (x, ya, yb, w, wt, c) => [[x, ya, w - c], [x, ya + c, w], [x, yb - c, wt], [x, yb, wt - c], [x, yb, -wt + c], [x, yb - c, -wt], [x, ya + c, -w], [x, ya, -w + c]];
  const W = x => plan(x);
  const bt = [];
  const clad = S.clad ? [32, 32, 36] : null;
  carLoft(mb, X.map(x => { const yb = YB(x), yt = top(x), w = W(x); return ring(x, yb, yt, w, w - 0.6, Math.min(1.1, (yt - yb) * 0.3)); }),
    (j, i) => i === 7 ? [CK.dlo, 0, 9] : clad && (i === 0 || i === 6) ? [clad, 0, 8] : [P, 4, i], { closed: true, capA: [P, 4], capB: [P, 4], tris: bt });
  // the wheel wells: dark boxes behind the tyres, so nothing shows through the arches
  const zW = W(S.ax[0]) - S.tw / 2 - 0.25;
  for (const ax of S.ax) mb.box(ax - R + 0.3, 0.9, -(zW - S.tw / 2 - 0.1), ax + R - 0.3, archY(ax) + 0.05, zW - S.tw / 2 - 0.1, CK.dlo, 0, 'b');
  // the glasshouse: windscreen, roof and rear window as one faceted loft from the belt line up
  const C = S.cab, [w0, w1] = C.ws, [r0, r1] = C.rr, base = x => top(x) - 0.15;
  const roofY = x => lerp(C.roofR, C.roof, clamp((x - r0) / (w1 - r0), 0, 1));
  const cabSt = [[r1, 0], [r0, 1], [lerp(r0, w1, 0.5), 1], [w1, 1], [w0, 0]];
  const roofSide = C.roofCol === 'stripe' ? [[200, 200, 200], 12] : [P, 4];
  if (!C.open) {
    carLoft(mb, cabSt.map(([x, k]) => { const b = base(x), yt = k ? roofY(x) : b + 0.05, wb = C.wb * (k ? 1 : 0.92), wt = k ? C.wt : wb - 0.3; return ring(x, b, Math.max(yt, b + 0.06), wb, wt, k ? 0.6 : 0.02); }),
      (j, i) => {
        if (i === 7) return null;
        if (j === 0 || j === cabSt.length - 2) return [CK.gls, 3, 1]; // (the rear window and the windscreen)
        if (i === 1 || i === 5) return [CK.gls, 3, 2]; // (the side windows)
        return i === 3 ? [roofSide[0], roofSide[1], 3] : [P, 4, 4];
      }, { closed: true });
    // the pillars: a painted strip down each side between the side windows' front and back
    for (const sd of [-1, 1]) { const xa = lerp(r0, w1, 0.5); carBox(mb, xa - 0.5, base(xa), sd * (C.wb - 0.35) - 0.25, xa + 0.5, roofY(xa) - 0.4, sd * (C.wb - 0.35) + 0.25, 0.1, P, 4); }
  } else {
    // a roadster: the windscreen in its frame and two roll hoops behind the seats
    const b = base(w0), yt = C.roof;
    carLoft(mb, [ring(w0, b, b + 0.06, C.wb * 0.92, C.wb * 0.92 - 0.3, 0.02), ring(w1, base(w1), yt, C.wb, C.wt, 0.4)], (j, i) => i === 7 ? null : [CK.gls, 3, 1], { closed: true });
    carBox(mb, w1 - 0.6, yt - 0.6, -C.wt, w1 + 0.2, yt, C.wt, 0.15, P, 4);
    for (const sd of [-1, 1]) { carBox(mb, r0 - 1.2, base(r0), sd * 4.8 - 1.6, r0 + 0.4, base(r0) + 3.4, sd * 4.8 + 1.6, 0.6, P, 4); }
    // the seats and the dark tub inside
    mb.box(r0, base(r0) - 2.4, -C.wb + 1.2, w1 - 0.5, base(w1) - 0.05, C.wb - 1.2, CK.blk, 0, 'b');
    for (const sd of [-1, 1]) carBox(mb, r0 + 0.6, base(r0) - 2.2, sd * 3.6 - 2.2, r0 + 4.2, base(r0) + 1.8, sd * 3.6 + 2.2, 0.5, [60, 40, 34], 0);
  }
  // lamps: the headlights (lit, material 5) and tail lights (material 6, brighter when braking)
  const L = S.lamps, xF = hx, xR = -hx;
  {
    const [hxL, hy, hz0, hz1, hh, round, y] = L.head;
    for (const sd of [-1, 1]) {
      if (round) carTube(mb, [[hxL - 1.4, hy, sd * (hz0 + hz1) / 2], [hxL + 0.1, hy, sd * (hz0 + hz1) / 2]], (hz1 - hz0) / 2, [252, 246, 232], 5, 10);
      else carBox(mb, hxL - 1.6, hy - hh / 2, sd > 0 ? hz0 : -hz1, hxL + 0.25, hy + hh / 2, sd > 0 ? hz1 : -hz0, 0.15, [252, 246, 232], 5);
      // (the Revuelto's Y and the Chiron's light bars: a second strip at an angle below)
      if (y) carBox(mb, hxL - 2.2, hy - hh * 1.6, sd > 0 ? hz0 + 0.6 : -hz1 + 0.8, hxL - 0.2, hy - hh * 0.6, sd > 0 ? hz1 - 0.8 : -hz0 - 0.6, 0.12, [252, 246, 232], 5);
    }
    const [ty, tz0, tz1, th] = L.tail;
    for (const sd of [-1, 1]) carBox(mb, xR - 0.25, ty - th / 2, sd > 0 ? tz0 : -tz1, xR + 0.6, ty + th / 2, sd > 0 ? tz1 : -tz0, 0.12, [190, 20, 20], 6);
    if (tz0 < 2) carBox(mb, xR - 0.25, ty - th / 2, -tz0, xR + 0.6, ty + th / 2, tz0, 0.1, [190, 20, 20], 6); // (a light bar right across)
  }
  // the grille or the Bugatti's horseshoe, the number plates, the diffuser and the exhausts
  if (S.grille) { const [gx, gy0, gh, gw, shoe] = S.grille; carBox(mb, gx - 0.5, gy0, -gw / 2, gx + 0.2, gy0 + gh, gw / 2, 0.3, shoe ? CK.chr : CK.blk, shoe ? 3 : 0); if (shoe) carBox(mb, gx - 0.3, gy0 + 0.5, -gw / 2 + 0.6, gx + 0.25, gy0 + gh - 0.6, gw / 2 - 0.6, 0.2, CK.dlo, 0); }
  else carBox(mb, xF - 0.6, 1.6, -7.2, xF + 0.2, 3.2, 7.2, 0.3, CK.blk, 0);
  mb.box(xF - 0.2, 3.4, -2.2, xF + 0.12, 4.4, 2.2, CK.plate, 0, 'w');
  mb.box(xR - 0.12, 4.0, -2.2, xR + 0.2, 5.1, 2.2, CK.plate, 0, 'e');
  carBox(mb, xR - 0.4, 1.0, -8, xR + 3.2, 2.8, 8, 0.3, CK.blk, 0);
  for (let k = 0; k < 5; k++) mb.box(xR - 0.3, 1.2, -6 + k * 3, xR + 2.6, 2.7, -5.6 + k * 3, CK.dlo, 0);
  const pipes = []; // (each tailpipe's open end, CAR_PIPES in 08b_models.js)
  if (S.exh) { const [ey, ez, er, en] = S.exh; for (let k = 0; k < en; k++) { const z = en === 1 ? ez : (en === 4 ? [-1, -0.33, 0.33, 1][k] * ez : (k ? ez : -ez)); carTube(mb, [[xR - 0.35, ey, z], [xR + 1.8, ey, z]], er, [70, 70, 74], 0, 8); pipes.push([xR - 0.35, ey, z, er]); mb.box(xR - 0.37, ey - er * 0.6, z - er * 0.6, xR - 0.3, ey + er * 0.6, z + er * 0.6, [20, 20, 22], 0); } }
  // dark side intakes behind the doors, louvres on the hood or engine cover, a shark fin down the engine cover
  if (S.intake) { const [x0, x1, y0, y1] = S.intake; for (const sd of [-1, 1]) { const z = W((x0 + x1) / 2) + 0.05; carBox(mb, x0, y0, sd > 0 ? z - 1.2 : -z, x1, y1, sd > 0 ? z : -z + 1.2, 0.3, CK.dlo, 0); } }
  if (S.vents) { const [x0, x1] = S.vents; for (let x = x0; x < x1; x += 1.4) mb.box(x, top(x) - 0.05, -5.6, x + 0.6, top(x) + 0.25, 5.6, CK.blk, 0); }
  if (S.fin) carBox(mb, S.cab.rr[1] - 0.5, top(S.cab.rr[1]) - 0.3, -0.25, S.cab.rr[1] + 4, top(S.cab.rr[1]) + 0.9, 0.25, 0.1, P, 4);
  // the contrast curve along each side of the Chiron, in its second colour (the stripe material)
  if (S.cline) for (const sd of [-1, 1]) {
    const zc = x => sd * (W(x) + 0.08);
    for (let k = 0; k < 14; k++) {
      const a0 = k / 14 * Math.PI, a1 = (k + 1) / 14 * Math.PI, cx = -1, rx = 6.2, ry = 3.0, yc = 5.6;
      const pa = [cx + Math.sin(a0) * rx, yc + Math.cos(a0) * ry], pb = [cx + Math.sin(a1) * rx, yc + Math.cos(a1) * ry];
      carBox(mb, Math.min(pa[0], pb[0]) - 0.4, Math.min(pa[1], pb[1]) - 0.35, zc(pa[0]) - 0.3, Math.max(pa[0], pb[0]) + 0.4, Math.max(pa[1], pb[1]) + 0.35, zc(pa[0]) + 0.3, 0.1, [200, 200, 200], 12);
    }
  }
  // racing stripes in the stripe colour: along the sides, or over the roof
  if (S.stripe === 'side') for (const sd of [-1, 1]) carBox(mb, -hx + 4, 2.6, sd * (W(0) + 0.05) - 0.12, hx - 4, 3.4, sd * (W(0) + 0.05) + 0.12, 0.05, [200, 200, 200], 12);
  if (S.stripe === 'roof') carBox(mb, S.cab.rr[0], roofY(0) + 0.02, -1.4, S.cab.ws[1], roofY(0) + 0.2, 1.4, 0.05, [200, 200, 200], 12);
  // a rear wing on two struts (a swan-neck wing hangs from struts over its top)
  if (S.wing) {
    const { x, y, w, c, low, swan } = S.wing, yt = top(x);
    carBox(mb, x - c / 2, y, -w, x + c / 2, y + 0.55, w, 0.15, P, 4);
    for (const sd of [-1, 1]) { carBox(mb, x - c / 2 - 0.1, y - 1.4, sd * w - 0.15, x + c / 2 + 0.1, y + 1.0, sd * w + 0.15, 0.05, CK.blk, 0); carBox(mb, x - 0.6, swan ? yt : Math.min(yt, y) - 0.2, sd * w * 0.45 - 0.25, x + 0.6, swan ? y + 1.2 : y, sd * w * 0.45 + 0.25, 0.1, low ? P : CK.blk, low ? 4 : 0); }
  }
  // side mirrors
  for (const sd of [-1, 1]) { const x = C.ws[0] - 1.4, z = W(x) + 0.6; carBox(mb, x - 1.2, base(x) + 0.6, sd > 0 ? z - 1.6 : -z, x + 0.2, base(x) + 1.6, sd > 0 ? z : -z + 1.6, 0.3, P, 4); }
  // the wheels: front ones steer; big callipers seen through the spokes
  for (const ax of S.ax) for (const sd of [1, -1]) carWheel(mb, ax, sd * zW, wr, S.tw, sd, ax === S.ax[0], { k: 0.74, col: S.rim.col, n: 10, thin: true, cal: S.rim.cal });
  CAR_LAMP[type] = [xF - 0.3, L.head[1], (L.head[2] + L.head[3]) / 2, xR + 0.3, L.tail[0], (L.tail[1] + L.tail[2]) / 2];
  CAR_PIPES[type] = pipes.length ? pipes : [[xR - 0.35, 2.6, -5, 0.7]];
  if (raw) return mb;
  const m = mb.upload(); m.verts = mb.n;
  return m;
}
