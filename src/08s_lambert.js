// ---------- Lambert-St. Louis International Airport ----------
// Everything about the airport is in this file: where its runways, taxiways, aprons and buildings are
// (LAM.layout and LAM.place, run by genWorld), the tiles under them (LAM.tiles), how the ground under them
// is painted (LAM.paint, run by the ground baker), the lights, signs and odds and ends standing on the
// airfield (LAM.build3d, run by buildCity), how the city map draws it (LAM.map) and the models of its
// buildings (STL.lam_*, drawn with the landmark kit in 08e_stl_kit.js).
//
// The real airport has three parallel runways at a true heading of 122 degrees (they run from the north-west
// to the south-east): 12L/30R in the north, 12R/30L (the longest) in the middle and 11/29 in the south-west.
// Terminal 1 (Minoru Yamasaki's four concrete vaults, 1956) and Terminal 2 (concourse E) stand south of the
// middle runway with I-70 beyond them, and the Boeing plant (once McDonnell) is on the north side. The crosswind
// runway 6/24 is left out. Everything is laid out in the airfield's own frame: a along the runways (toward the
// east-south-east) and n square to them (toward the north-north-east), both in map units, from the point O.
// The layout keeps the real order and headings but is squeezed to fit between New Halls Ferry Rd, the
// Innerbelt, I-270 and I-70 (the GEO.plan.zones named 'Lambert Airport').
const LAM = {
  TH: 32 * Math.PI / 180,       // the runways' heading on the map: 32 degrees clockwise from east (122 true)
  O: [19155, 10508],            // the middle of runway 12R/30L, in map units
  TW: 80,                       // taxiway width
  // runways: the end names (west end first), where along a they run, their n and width
  RUNWAYS: [
    { ends: ['12L', '30R'], a0: -1450, a1: 1300, n: 560, w: 170 },
    { ends: ['12R', '30L'], a0: -1650, a1: 1650, n: 0, w: 200 },
    { ends: ['11', '29'], a0: -850, a1: 1100, n: -1350, w: 170 },
  ],
  // taxiways as lines of [a, n] points: the long ones beside the runways first, then the links between
  TAXI: [
    [[-1620, -270], [2260, -270]],   // A: along the south side of 12R/30L, past the terminals
    [[-1620, 280], [1650, 280]],     // B: between the two northern runways
    [[-850, -1100], [1100, -1100]],  // Q: along the north side of 11/29
    [[-1180, 840], [1300, 840]],     // N: north of 12L/30R, to the Boeing ramp and the hangar
    [[-1450, 280], [-1450, 560]], [[-400, 280], [-400, 560]], [[700, 280], [700, 560]], [[1300, 280], [1300, 560]],
    [[-1620, -270], [-1620, 280]], [[-900, -270], [-900, 280]], [[0, -270], [0, 280]], [[900, -270], [900, 280]], [[1650, -270], [1650, 280]],
    [[-1000, 560], [-1000, 840]], [[0, 560], [0, 840]], [[1000, 560], [1000, 840]], [[1300, 560], [1300, 840]],
    [[-850, -1100], [-850, -1350]], [[150, -1100], [150, -1350]], [[1100, -1100], [1100, -1350]],
    [[-420, -270], [-420, -1100]],
    // two fast exits off 12R/30L, angled so a landing plane can leave the runway at speed
    [[150, -30], [580, -270]], [[-150, -30], [-580, -270]],
  ],
  // the aprons (paved areas where planes park), as outlines of [a, n]
  APRONS: [
    [[30, -310], [2270, -310], [2270, -720], [1150, -720], [1150, -1060], [30, -1060]],  // the terminals
    [[-1560, -310], [-460, -310], [-460, -630], [-1370, -630]],                           // the cargo ramp
    [[-750, 880], [950, 880], [950, 1150], [-750, 1150]],                                 // the Boeing flight ramp
    [[-1180, 880], [-790, 880], [-790, 925], [-1180, 925]],                               // in front of the maintenance hangar
  ],
  // car parks on the ground: [a0, n0, a1, n1], their bays in rows along a
  LOTS: [[150, 1560, 500, 1760], [-1240, -820, -890, -920], [-800, -820, -520, -920]],
  // where the eight airliners stand: concourse C has three gates on each side, concourse E one on each side
  // ([a, n, which way the nose points as an angle on the map]); the gates are named for the map and the apron
  GATES: [],
};
LAM.C = Math.cos(LAM.TH); LAM.S = Math.sin(LAM.TH);
// from the airfield's frame to the map, and back
LAM.W = (a, n) => [LAM.O[0] + a * LAM.C + n * LAM.S, LAM.O[1] + a * LAM.S - n * LAM.C];
LAM.L = (x, y) => { const dx = x - LAM.O[0], dy = y - LAM.O[1]; return [dx * LAM.C + dy * LAM.S, dx * LAM.S - dy * LAM.C]; };
// the map angle of a heading along +a (0), along -a, toward +n (north-north-east) or -n
LAM.ANG = { pa: LAM.TH, ma: LAM.TH + Math.PI, pn: LAM.TH - Math.PI / 2, mn: LAM.TH + Math.PI / 2 };
{
  // concourse C: gates at a 290, 620 and 950, three on its north side (noses pointing south at it) and three on
  // its south side; concourse E: one gate either side of the pier, noses pointing along a at it
  const G = LAM.GATES;
  [290, 620, 950].forEach((a, i) => { G.push({ a, n: -490, ang: LAM.ANG.mn, name: 'C' + (2 * i + 1) }); G.push({ a, n: -874, ang: LAM.ANG.pn, name: 'C' + (2 * i + 2) }); });
  G.push({ a: 1690, n: -490, ang: LAM.ANG.pa, name: 'E1' }, { a: 2060, n: -490, ang: LAM.ANG.ma, name: 'E2' });
}
// the buildings: model type, middle [a, n], half sizes along a (hw) and along n (hd), roof height, colours,
// a name for the map. Each one's front (its local +z) faces -n, toward the landside and I-70 for the terminals
LAM.BLD = [
  { t: 'lam_t1', a: 1435, n: -808, hw: 280, hd: 92, H: 44, wall: '#c9c4b8', roof: '#78867a', name: 'Terminal 1' },
  { t: 'lam_concC', a: 915, n: -682, hw: 845, hd: 32, H: 36, wall: '#d6d8d6', roof: '#9a9e9f', name: 'Concourse C', low: [235, 805] },
  { t: 'lam_t2', a: 1875, n: -795, hw: 95, hd: 55, H: 30, wall: '#dfe2e2', roof: '#b9bec0', name: 'Terminal 2' },
  { t: 'lam_concE', a: 1875, n: -560, hw: 25, hd: 180, H: 34, wall: '#dfe2e2', roof: '#a4a9ab', name: 'Concourse E' },
  { t: 'lam_garage', a: 1430, n: -1075, hw: 215, hd: 65, H: 62, wall: '#bdb8ad', roof: '#8d8a84', name: 'Terminal 1 garage', minor: true },
  { t: 'lam_tower', a: -230, n: -760, hw: 42, hd: 42, H: 22, wall: '#c8c3b8', roof: '#6c7074', name: 'Control tower' },
  { t: 'lam_cargo', a: -1065, n: -725, hw: 185, hd: 75, H: 40, wall: '#e4e4e0', roof: '#a7aaa8', name: 'FedEx', liv: ['#4d148c', '#ff6600'] },
  { t: 'lam_cargo', a: -660, n: -725, hw: 160, hd: 75, H: 38, wall: '#d9d2c4', roof: '#a19d95', name: 'UPS', liv: ['#5a3a22', '#ffb500'] },
  { t: 'lam_hangar', a: -1010, n: 1010, hw: 150, hd: 90, H: 46, wall: '#c9ccc9', roof: '#8e9396', name: 'Maintenance hangar', minor: true },
  { t: 'lam_mcd', a: -650, n: 1280, hw: 75, hd: 90, H: 30, wall: '#8c5d45', roof: '#6d7276', name: 'McDonnell hangars', minor: true },
  { t: 'lam_mcd', a: -470, n: 1280, hw: 75, hd: 90, H: 30, wall: '#8c5d45', roof: '#6d7276' },
  { t: 'lam_boeing', a: -30, n: 1350, hw: 350, hd: 150, H: 78, wall: '#d4d7d8', roof: '#9fa5a8', name: 'Boeing final assembly' },
  { t: 'lam_boeing2', a: 580, n: 1325, hw: 165, hd: 125, H: 56, wall: '#c5c0b4', roof: '#8f9396' },
  { t: 'lam_boeingoff', a: -100, n: 1640, hw: 200, hd: 55, H: 62, wall: '#d0d3d4', roof: '#8a8f92', name: 'Boeing St. Louis', minor: true },
];

// ---- the plan: zones, roads in and out, and what is paved ----
// genWorld calls this where the airport is laid out; the zone's own roads come from GEO.plan.zones
LAM.layout = W => {
  W.airfield = { gates: LAM.GATES };
  // the box round everything, for quick tests
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  const grow = (a, n) => { const [x, y] = LAM.W(a, n); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
  for (const r of LAM.RUNWAYS) for (const a of [r.a0, r.a1]) for (const s of [-1, 1]) grow(a, r.n + s * r.w / 2);
  for (const t of LAM.TAXI) for (const [a, n] of t) grow(a, n);
  for (const p of LAM.APRONS) for (const [a, n] of p) grow(a, n);
  for (const b of LAM.BLD) for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) grow(b.a + i * b.hw, b.n + j * b.hd);
  W.airfield.box = [x0 - 200, y0 - 200, x1 + 200, y1 + 200];
};
// is the point (in the airfield's frame) on a runway, a taxiway or an apron?
LAM.inPoly = (P, a, n) => { let inside = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ai, ni] = P[i], [aj, nj] = P[j]; if ((ni > n) !== (nj > n) && a < (aj - ai) * (n - ni) / (nj - ni) + ai) inside = !inside; } return inside; };
LAM.paved = (a, n) => {
  for (const r of LAM.RUNWAYS) if (a > r.a0 - 4 && a < r.a1 + 4 && Math.abs(n - r.n) < r.w / 2 + 12) return true;
  for (const t of LAM.TAXI) for (let i = 0; i + 1 < t.length; i++) if (segDist(a, n, t[i][0], t[i][1], t[i + 1][0], t[i + 1][1])[0] < LAM.TW / 2 + 4) return true;
  for (const p of LAM.APRONS) if (LAM.inPoly(p, a, n)) return true;
  for (const [a0, n0, a1, n1] of LAM.LOTS) if (a > Math.min(a0, a1) && a < Math.max(a0, a1) && n > Math.min(n0, n1) && n < Math.max(n0, n1)) return true;
  return false;
};
// is this spot on the airfield, where no tree may grow? Anywhere in the airport's zones except beside its own
// roads (the street trees along them stay)
LAM.noTree = (W, x, y) => {
  if (!(W.plan.zones || []).some(z => z.name === 'Lambert Airport' && x > z.x0 && x < z.x1 && y > z.y0 && y < z.y1)) return false;
  if (!LAM._roads) { LAM._roads = []; for (const e of W.edges) if (e.kind === 'local' && e.pts.some(p => (W.plan.zones || []).some(z => z.name === 'Lambert Airport' && p[0] > z.x0 && p[0] < z.x1 && p[1] > z.y0 && p[1] < z.y1))) for (let i = 0; i + 1 < e.pts.length; i++) LAM._roads.push([e.pts[i], e.pts[i + 1]]); }
  return !LAM._roads.some(([a, b]) => segDist(x, y, a[0], a[1], b[0], b[1])[0] < 110);
};
// every grass tile under the airfield's paving becomes paving (planes roll fast only on paving)
LAM.tiles = (tiles, W) => {
  const [x0, y0, x1, y1] = W.airfield.box;
  for (let ty = Math.max(0, Math.floor(y0 / T)); ty <= Math.min(MAP - 1, Math.floor(y1 / T)); ty++) for (let tx = Math.max(0, Math.floor(x0 / T)); tx <= Math.min(MAP - 1, Math.floor(x1 / T)); tx++) {
    const k = ty * MAP + tx; if (tiles[k] !== GRASS && tiles[k] !== PARK) continue;
    const [a, n] = LAM.L((tx + 0.5) * T, (ty + 0.5) * T);
    if (LAM.paved(a, n)) tiles[k] = PAVE;
  }
};
// genWorld calls this with the other landmarks: the buildings, the airliners at their gates, the parked cars,
// the fighter's spot on the Boeing ramp and the apron floodlights' light on the ground
LAM.place = (W, B) => {
  const ca = LAM.C, sa = LAM.S;
  for (const d of LAM.BLD) {
    const [x, y] = LAM.W(d.a, d.n);
    const b = { x, y, w: d.hw * 2, d: d.hd * 2, hw: d.hw, hd: d.hd, a: LAM.TH, ca, sa, H: d.H, ridge: 0, kind: 'lm', lm: d.t, front: [-sa, ca], name: d.name, wall: d.wall, roof: d.roof, wallRGB: hex2rgb(d.wall), roofRGB: hex2rgb(d.roof), seed: 0.37, det: [], liv: d.liv, low: d.low, lam: d };
    // (the jet bridges: for each gate next to this building, its rotunda and the plane's door, in the building's
    // own frame: x along a, z toward -n)
    b.gates = [];
    for (const g of LAM.GATES) {
      const lx = g.a - d.a, lz = -(g.n - d.n);
      if (Math.abs(lx) > d.hw + 200 || Math.abs(lz) > d.hd + 200) continue;
      if (d.t === 'lam_concC' && Math.abs(lx) < d.hw) b.gates.push({ x: lx, z: lz, side: lz < 0 ? -1 : 1 });
      if (d.t === 'lam_concE' && Math.abs(lz) < d.hd) b.gates.push({ x: lx, z: lz, side: lx < 0 ? -1 : 1 });
    }
    B.push(b);
  }
  // the airliners, nosed in at the gates; each is a plane you can board and fly (world.places.jets, spawnPlanes)
  W.places.jets = LAM.GATES.map(g => { const [x, y] = LAM.W(g.a, g.n); return { x, y, a: g.ang }; });
  // a fighter's parking spot on the Boeing flight ramp, in front of the final assembly building and facing taxiway
  // N, with room all round for a 150 long, 105 wide aircraft
  { const [x, y] = LAM.W(150, 1010); W.places.fighter = { x, y, a: LAM.ANG.mn }; }
  // the AC-130J gunship's: at the west end of the north runway, 12L, lined up to take off along it (06e_gunship.js)
  { const r = LAM.RUNWAYS[0], [x, y] = LAM.W(r.a0 + 230, r.n); W.places.gunship = { x, y, a: LAM.ANG.pa }; }
  // parked cars in the surface car parks, in rows facing their aisles
  for (const [a0, n0, a1, n1] of LAM.LOTS) {
    const A0 = Math.min(a0, a1), A1 = Math.max(a0, a1), N0 = Math.min(n0, n1), N1 = Math.max(n0, n1);
    for (let n = N0 + 16; n < N1 - 10; n += 46) for (let a = A0 + 14; a < A1 - 10; a += 24) if ((a * 7 + n * 3) % 5 < 3) { const [x, y] = LAM.W(a, n); W.parkSlots.push({ x, y, a: n % 92 < 46 ? LAM.ANG.pn : LAM.ANG.mn }); }
  }
  // the apron's floodlights throw light on the ground round the gates at night
  for (const m of LAM.masts()) { const [x, y] = LAM.W(m[0], m[1]); W.spills.push({ x, y, r: 190, c: [1.0, 0.9, 0.72], a: 0.5 }); }
};
// where the apron floodlight masts stand: between the gates, near the concourse, clear of the wingtips
LAM.masts = () => {
  const out = [];
  for (const a of [125, 455, 785, 1110]) for (const n of [-560, -800]) out.push([a, n]);
  out.push([1600, -400], [2180, -380], [-1000, -480], [-600, -480], [-200, 1000], [500, 1000]);
  return out;
};

// ---- the ground: runways, taxiways, aprons and their markings, painted into the ground texture ----
LAM.pat = null;
LAM.patterns = () => {
  // (concrete slabs: a light grey with faint joints between the slabs and a little speckle)
  const slab = (base, joint, s) => makePattern(s, (g, z) => { g.fillStyle = base; g.fillRect(0, 0, z, z); speckle(g, z, z * 3, ['rgba(255,255,255,0.08)', 'rgba(0,0,0,0.07)'], 1.2); g.fillStyle = joint; g.fillRect(0, 0, z, 0.8); g.fillRect(0, 0, 0.8, z); });
  LAM.pat = { run: slab('#a5a39c', 'rgba(40,38,34,0.16)', 32), taxi: slab('#b1afa7', 'rgba(40,38,34,0.13)', 32), apron: slab('#bab7ae', 'rgba(40,38,34,0.12)', 24) };
};
LAM.paint = ctx => {
  const Wd = world;
  if (!Wd.airfield) return;
  const [bx0, by0, bx1, by1] = Wd.airfield.box;
  if (!rectVis(bx0, by0, bx1 - bx0, by1 - by0)) return;
  if (!LAM.pat) LAM.patterns();
  const TW = LAM.TW, YEL = '#e9b934', WHT = 'rgba(246,246,240,0.95)';
  ctx.save(); ctx.translate(LAM.O[0], LAM.O[1]); ctx.rotate(LAM.TH);
  // (from here on, a point [a, n] of the airfield is drawn at (a, -n))
  const path = P => { ctx.beginPath(); P.forEach(([a, n], i) => (i ? ctx.lineTo(a, -n) : ctx.moveTo(a, -n))); };
  // the aprons, and the grass edge round them a little worn
  ctx.fillStyle = LAM.pat.apron;
  for (const P of LAM.APRONS) { path(P); ctx.closePath(); ctx.fill(); }
  // the taxiways, with widened corners (fillets) where a link meets a runway or another taxiway
  ctx.strokeStyle = ctx.fillStyle = LAM.pat.taxi; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const t of LAM.TAXI) { ctx.lineWidth = TW; path(t); ctx.stroke(); }
  for (const f of LAM.fillets()) { path(f); ctx.closePath(); ctx.fill(); }
  // the runways: dark asphalt shoulders, the concrete, rubber left by landing wheels, and the markings
  for (const r of LAM.RUNWAYS) {
    const L = r.a1 - r.a0, h = r.w / 2;
    ctx.fillStyle = '#5b5d5f'; ctx.fillRect(r.a0 - 4, -r.n - h - 12, L + 8, r.w + 24);
    ctx.fillStyle = LAM.pat.run; ctx.fillRect(r.a0, -r.n - h, L, r.w);
    // (rubber: dark streaks down the middle where the wheels touch down, heaviest just past each end's aiming point)
    let sd = 7;
    const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (const [end, dir] of [[r.a0, 1], [r.a1, -1]]) for (let k = 0; k < 26; k++) {
      const p = end + dir * (200 + rnd() * 520), len = 60 + rnd() * 220, q = (rnd() - 0.5) * r.w * 0.36, wd = 3 + rnd() * 9;
      ctx.fillStyle = 'rgba(30,30,32,' + (0.1 + rnd() * 0.18).toFixed(2) + ')'; ctx.fillRect(dir > 0 ? p : p - len, -r.n + q - wd / 2, len, wd);
    }
    ctx.fillStyle = WHT;
    // side stripes along both edges
    ctx.fillRect(r.a0, -r.n - h + 4, L, 3); ctx.fillRect(r.a0, -r.n + h - 7, L, 3);
    // the centre line: long dashes between the two ends' numbers
    for (let p = r.a0 + 240; p < r.a1 - 250; p += 64) ctx.fillRect(p, -r.n - 1.5, 38, 3);
    for (const [end, dir, name] of [[r.a0, 1, r.ends[0]], [r.a1, -1, r.ends[1]]]) {
      const at = d => end + dir * d, bar = (d, len, q, wd) => ctx.fillRect(dir > 0 ? at(d) : at(d) - len, -r.n + q - wd / 2, len, wd);
      // the threshold: a row of long white bars across the end, a gap down the middle
      for (let q = 14; q < h - 10; q += 13) { bar(8, 62, q, 7); bar(8, 62, -q, 7); }
      // the touchdown zone: bars in threes, twos and ones, and the two big aiming point blocks
      for (const [d, nb] of [[160, 3], [460, 2], [610, 2], [760, 1], [910, 1]]) for (let k = 0; k < nb; k++) { const q = r.w * 0.14 + k * 9; bar(d, 34, q, 5); bar(d, 34, -q, 5); }
      bar(300, 56, r.w * 0.22, 14); bar(300, 56, -r.w * 0.22, 14);
      // the runway's name, read by a pilot landing over this end: the letter nearer the threshold, the number
      // beyond it, stretched along the runway as the real ones are
      const num = name.replace(/[LRC]$/, ''), let_ = name.slice(num.length);
      const word = (txt, d) => { ctx.save(); ctx.translate(at(d), -r.n); ctx.rotate(dir > 0 ? Math.PI / 2 : -Math.PI / 2); ctx.scale(1, 1.9); ctx.font = '700 40px Arial, Helvetica, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, 0, 0); ctx.restore(); };
      if (let_) { word(let_, 108); word(num, 196); } else word(num, 130);
      // the aiming point and touchdown bars are white too; at the very end a row of yellow chevrons on the blast pad
    }
  }
  // taxiway centre lines in yellow, carried on to the runway's centre line where a taxiway meets it
  ctx.strokeStyle = YEL; ctx.lineWidth = 3; ctx.lineCap = 'butt';
  for (const t of LAM.TAXI) { path(t); ctx.stroke(); }
  // hold-short lines across each taxiway before it enters a runway: two solid lines on the taxiway's side and
  // two dashed on the runway's
  ctx.fillStyle = YEL;
  for (const [pa, pn, da, dn] of LAM.holds()) {
    ctx.save(); ctx.translate(pa, -pn); ctx.rotate(Math.atan2(-dn, da));
    // (along +x is toward the runway)
    for (const off of [-9, -3]) ctx.fillRect(off, -TW / 2 + 2, 2.4, TW - 4);
    for (const off of [3, 9]) for (let q = -TW / 2 + 2; q < TW / 2 - 4; q += 10) ctx.fillRect(off, q, 2.4, 6);
    ctx.restore();
  }
  // the gates: a yellow lead-in line from the taxiway to where the nose stops, a stop bar, a red box round the
  // parked plane's room, the service road along the concourse and the stand's name on the concrete
  for (const g of LAM.GATES) {
    const da = Math.cos(g.ang - LAM.TH), dn = -Math.sin(g.ang - LAM.TH); // (the way the nose points, in a and n)
    const na = g.a + da * 140, nn = g.n + dn * 140;                       // (the nose)
    ctx.strokeStyle = YEL; ctx.lineWidth = 3;
    ctx.beginPath();
    if (g.name[0] === 'C') { const tn = g.n > -682 ? -270 : -1100; ctx.moveTo(g.a, -tn); ctx.lineTo(na, -nn); }
    else if (g.name === 'E1') { ctx.moveTo(1500, 270); ctx.quadraticCurveTo(1500, -g.n, 1600, -g.n); ctx.lineTo(na, -nn); }
    else { ctx.moveTo(2235, 270); ctx.quadraticCurveTo(2235, -g.n, 2140, -g.n); ctx.lineTo(na, -nn); }
    ctx.stroke();
    ctx.save(); ctx.translate(na, -nn); ctx.rotate(Math.atan2(-dn, da));
    ctx.fillStyle = YEL; ctx.fillRect(-1.5, -16, 3, 32); ctx.fillRect(-26, -1.5, 26, 3);
    ctx.strokeStyle = 'rgba(200,40,40,0.5)'; ctx.lineWidth = 1.6; ctx.strokeRect(-300, -150, 316, 300);
    ctx.fillStyle = 'rgba(250,250,245,0.9)'; ctx.font = '700 22px Arial, Helvetica, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.save(); ctx.translate(-48, 0); ctx.rotate(Math.PI / 2); ctx.fillText(g.name, 0, 0); ctx.restore();
    ctx.restore();
  }
  ctx.fillStyle = WHT;
  for (const n of [-650 + 8, -650 + 24, -714 - 8, -714 - 24]) for (let a = 80; a < 1150; a += 26) ctx.fillRect(a, -n - 1, 14, 2);
  // the paved forecourt in front of the terminals, from their walls to the road's sidewalk
  ctx.fillStyle = PAT.walk; ctx.fillRect(1150, 855, 575, 60); ctx.fillRect(1775, 845, 210, 70);
  // the car parks: asphalt with white bays
  for (const [a0, n0, a1, n1] of LAM.LOTS) {
    const A0 = Math.min(a0, a1), A1 = Math.max(a0, a1), N0 = Math.min(n0, n1), N1 = Math.max(n0, n1);
    ctx.fillStyle = PAT.asphalt; ctx.fillRect(A0, -N1, A1 - A0, N1 - N0);
    ctx.fillStyle = 'rgba(240,240,232,0.75)';
    for (let n = N0 + 16; n < N1 - 10; n += 46) { for (let a = A0 + 2; a < A1 - 8; a += 24) ctx.fillRect(a, -n - 13, 1.6, 26); }
  }
  ctx.restore();
};
// the widened corners where a link taxiway meets a runway or another taxiway: [a, n] outlines
LAM.fillets = () => {
  if (LAM._fil) return LAM._fil;
  const out = [], TW = LAM.TW, F = 46;
  // how wide is what the point (a, n) sits on (half width), other than the taxiway t itself
  const onWhat = (a, n, t) => {
    for (const r of LAM.RUNWAYS) if (a > r.a0 - 2 && a < r.a1 + 2 && Math.abs(n - r.n) < 2) return r.w / 2;
    for (const u of LAM.TAXI) if (u !== t) for (let i = 0; i + 1 < u.length; i++) if (segDist(a, n, u[i][0], u[i][1], u[i + 1][0], u[i + 1][1])[0] < 2) return TW / 2;
    return 0;
  };
  for (const t of LAM.TAXI) {
    if (t.length !== 2) continue;
    for (const [e, o] of [[t[0], t[1]], [t[1], t[0]]]) {
      const hm = onWhat(e[0], e[1], t); if (!hm) continue;
      let da = o[0] - e[0], dn = o[1] - e[1]; const l = Math.hypot(da, dn); da /= l; dn /= l;
      const pa = -dn, pn = da, b0 = hm - 2, b1 = hm + F * 1.4;
      out.push([[e[0] + da * b0 + pa * (TW / 2 + F), e[1] + dn * b0 + pn * (TW / 2 + F)], [e[0] + da * b1 + pa * TW / 2, e[1] + dn * b1 + pn * TW / 2],
        [e[0] + da * b1 - pa * TW / 2, e[1] + dn * b1 - pn * TW / 2], [e[0] + da * b0 - pa * (TW / 2 + F), e[1] + dn * b0 - pn * (TW / 2 + F)]]);
    }
  }
  return (LAM._fil = out);
};
// where a taxiway reaches a runway: the hold-short line's middle and the way toward the runway ([a, n, da, dn])
LAM.holds = () => {
  if (LAM._hold) return LAM._hold;
  const out = [];
  for (const t of LAM.TAXI) {
    if (t.length !== 2) continue;
    const [p, q] = t, l = Math.hypot(q[0] - p[0], q[1] - p[1]), da = (q[0] - p[0]) / l, dn = (q[1] - p[1]) / l;
    if (Math.abs(dn) < 0.9) continue; // (the fast exits only lead off a runway)
    for (const r of LAM.RUNWAYS) {
      if (p[0] < r.a0 || p[0] > r.a1) continue;
      const lo = Math.min(p[1], q[1]), hi = Math.max(p[1], q[1]), d = r.w / 2 + 48;
      for (const s of [-1, 1]) { const hn = r.n + s * d; if (hn > lo + 1 && hn < hi - 1 && (lo < r.n - 1 || s > 0) && (hi > r.n + 1 || s < 0)) out.push([p[0], hn, 0, -s]); }
    }
  }
  return (LAM._hold = out);
};

// ---- the city map: the airfield drawn as it is ----
// P turns a map point into the screen; s is screen pixels per map unit
LAM.map = (ctx, P, s) => {
  if (!world.airfield) return;
  const Q = (a, n) => { const [x, y] = LAM.W(a, n); return P(x, y); };
  const poly = (pts, fill) => { ctx.beginPath(); pts.forEach(([a, n], i) => { const [x, y] = Q(a, n); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); };
  const rect = (a0, n0, a1, n1, fill) => poly([[a0, n0], [a1, n0], [a1, n1], [a0, n1]], fill);
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const p of LAM.APRONS) poly(p, '#9aa0a5');
  for (const [a0, n0, a1, n1] of LAM.LOTS) rect(a0, n0, a1, n1, '#6d737a');
  ctx.strokeStyle = '#a9afb4'; ctx.lineWidth = Math.max(1.2, LAM.TW * s);
  for (const t of LAM.TAXI) { ctx.beginPath(); t.forEach(([a, n], i) => { const [x, y] = Q(a, n); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); ctx.stroke(); }
  for (const f of LAM.fillets()) poly(f, '#a9afb4');
  for (const r of LAM.RUNWAYS) {
    rect(r.a0, r.n - r.w / 2, r.a1, r.n + r.w / 2, '#555b62');
    if (s > 0.05) {
      // the centre line, the threshold bars and the names at each end
      ctx.strokeStyle = 'rgba(245,245,240,0.9)'; ctx.lineWidth = Math.max(1, 3 * s); ctx.setLineDash([38 * s, 26 * s]);
      ctx.beginPath(); let [x, y] = Q(r.a0 + 240, r.n); ctx.moveTo(x, y); [x, y] = Q(r.a1 - 240, r.n); ctx.lineTo(x, y); ctx.stroke(); ctx.setLineDash([]);
      for (const [end, dir] of [[r.a0, 1], [r.a1, -1]]) for (let q = 14; q < r.w / 2 - 10; q += 13) for (const sg of [-1, 1]) { ctx.lineWidth = Math.max(0.8, 7 * s); ctx.beginPath(); [x, y] = Q(end + dir * 8, r.n + sg * q); ctx.moveTo(x, y); [x, y] = Q(end + dir * 70, r.n + sg * q); ctx.lineTo(x, y); ctx.stroke(); }
    }
    if (s > 0.08) {
      ctx.font = hudFont(800, clamp(70 * s, 9, 15)); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const [end, dir, name] of [[r.a0, 1, r.ends[0]], [r.a1, -1, r.ends[1]]]) { const [x, y] = Q(end - dir * 70, r.n); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(6,20,26,0.85)'; ctx.strokeText(name, x, y); ctx.fillStyle = '#f6f6f0'; ctx.fillText(name, x, y); }
    }
  }
  // the buildings, in the map's building colour
  for (const b of LAM.BLD) { rect(b.a - b.hw, b.n - b.hd, b.a + b.hw, b.n + b.hd, '#2c3038'); ctx.strokeStyle = 'rgba(200,206,212,0.35)'; ctx.lineWidth = 1; ctx.stroke(); }
  // names: the airport's own name zoomed out, its buildings' names zoomed in
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(6,20,26,0.85)';
  if (s < 0.09) {
    const [x, y] = Q(0, 280), fs = clamp(s * 260, 9, 15);
    ctx.font = hudFont(800, fs); ctx.fillStyle = '#e8ecf0';
    const words = s < 0.05 ? ['Lambert', 'Airport'] : ['Lambert Airport'];
    words.forEach((w, i) => { const ty = y + (i - (words.length - 1) / 2) * fs * 1.1; ctx.strokeText(w, x, ty); ctx.fillText(w, x, ty); });
  } else {
    // (the big ones first; each name only where it overlaps no name already drawn, the lesser ones only close in)
    ctx.font = hudFont(700, clamp(s * 90, 9, 13)); ctx.fillStyle = '#ffe9c4';
    const taken = [];
    for (const b of LAM.BLD) if (b.name && (!b.minor || s > 0.2)) {
      const [x, y] = Q(b.a, b.n), w = ctx.measureText(b.name).width + 6, h = 14;
      const spot = [[x, y], [x, y + h], [x, y - h]].find(([px, py]) => taken.every(r => px - w / 2 > r[2] || px + w / 2 < r[0] || py - h / 2 > r[3] || py + h / 2 < r[1]));
      if (!spot) continue;
      taken.push([spot[0] - w / 2, spot[1] - h / 2, spot[0] + w / 2, spot[1] + h / 2]);
      ctx.strokeText(b.name, spot[0], spot[1]); ctx.fillText(b.name, spot[0], spot[1]);
    }
  }
  ctx.restore();
};

// ---- things standing on the airfield: lights, signs, windsocks, apron floodlights, ground vehicles ----
// buildCity calls this; mbs are the city's chunk meshes, cid the chunk at a map point, top each chunk's height
LAM.build3d = (mbs, cid, top) => {
  const Wd = world;
  if (!Wd.airfield) return;
  const at = (a, n) => { const [x, y] = LAM.W(a, n), k = cid(x, y); top[k] = Math.max(top[k], 90); return [mbs[k], x, y]; };
  const box = (a, n, sa, sn, y0, y1, c, mat) => { const [mb, x, y] = at(a, n), sm = SCR.mb || (SCR.mb = new MeshB(256)); sm.box(-sa, y0, -sn, sa, y1, sn, c, mat || 0); appendX(mb, sm, x, y, LAM.TH); };
  // (several boxes in one piece, turned with the airfield: parts are [x0, y0, z0, x1, y1, z1, colour, mat] in a
  // frame of its own (x along a, z toward -n), the piece then turned by ang more)
  const piece = (a, n, ang, parts) => { const [mb, x, y] = at(a, n), sm = SCR.mb || (SCR.mb = new MeshB(256)); for (const p of parts) sm.box(p[0], p[1], p[2], p[3], p[4], p[5], p[6], p[7] || 0); appendX(mb, sm, x, y, LAM.TH + (ang || 0)); };
  // is this spot on open ground of the airport (for the approach lights, which stop short of roads and houses)?
  const zones = (Wd.plan && Wd.plan.zones || []).filter(z => z.name === 'Lambert Airport');
  const open = (a, n) => { const [x, y] = LAM.W(a, n), t = tileAt(x, y); return (t === GRASS || t === PAVE || t === PARK) && zones.some(z => x > z.x0 && x < z.x1 && y > z.y0 && y < z.y1); };
  const EDGE = [255, 236, 196], GRN = [80, 255, 130], RED = [255, 60, 50], BLUE = [70, 120, 255], POST = [210, 200, 90];
  for (const r of LAM.RUNWAYS) {
    const h = r.w / 2;
    // edge lights every 60 down both sides, the last 600 of each end amber looking down the runway
    for (let a = r.a0; a <= r.a1 + 1; a += 60) for (const s of [-1, 1]) box(a, r.n + s * (h + 4), 1.6, 1.6, 0, 3.2, EDGE, 16);
    // the ends: a row of green lights across each threshold, red beyond them
    for (const [end, dir] of [[r.a0, 1], [r.a1, -1]]) {
      for (let q = -h; q <= h + 1; q += 14) { box(end - dir * 3, r.n + q, 1.6, 1.6, 0, 2.6, GRN, 16); box(end + dir * 2, r.n + q, 1.4, 1.4, 0, 2.4, RED, 16); }
      // PAPI: four light boxes left of the runway beside the aiming point, two showing white and two red
      for (let k = 0; k < 4; k++) box(end + dir * 300, r.n + dir * (h + 22 + k * 12), 4, 3, 0, 4.5, k < 2 ? [255, 250, 240] : RED, 16);
      // the approach lights: a line of light bars on posts running out from the end, a crossbar 300 out and red
      // side rows near the threshold; they stop short of anything that is not the airport's open ground
      for (let d = 30; d <= 450; d += 30) {
        const a = end - dir * d; if (!open(a, r.n)) break;
        const hgt = 2 + d * 0.012;
        piece(a, r.n, 0, [[-0.6, 0, -0.6, 0.6, hgt, 0.6, POST], [-0.6, hgt - 0.6, -15, 0.6, hgt, 15, [90, 92, 96]], [-0.9, hgt, -14, 0.9, hgt + 1.6, 14, EDGE, 16]]);
        if (d === 300) piece(a, r.n, 0, [[-0.6, hgt - 0.6, -51, 0.6, hgt, -19, [90, 92, 96]], [-0.6, hgt - 0.6, 19, 0.6, hgt, 51, [90, 92, 96]], [-0.9, hgt, -50, 0.9, hgt + 1.6, -20, EDGE, 16], [-0.9, hgt, 20, 0.9, hgt + 1.6, 50, EDGE, 16]]);
        if (d <= 150) for (const s of [-1, 1]) piece(a, r.n, 0, [[-1.2, 0, s * 22 - 6, 1.2, 2.2, s * 22 + 6, RED, 16]]);
      }
      // a windsock beside each end of the middle runway
    }
  }
  // blue lights along both edges of every taxiway, left out where it runs on a runway or an apron
  const onRun = (a, n) => LAM.RUNWAYS.some(r => a > r.a0 - 10 && a < r.a1 + 10 && Math.abs(n - r.n) < r.w / 2 + 30);
  const onApron = (a, n) => LAM.APRONS.some(P => LAM.inPoly(P, a, n));
  for (const t of LAM.TAXI) for (let i = 0; i + 1 < t.length; i++) {
    const [a0, n0] = t[i], [a1, n1] = t[i + 1], l = Math.hypot(a1 - a0, n1 - n0), pa = -(n1 - n0) / l, pn = (a1 - a0) / l;
    for (let s = 30; s < l - 20; s += 60) for (const sd of [-1, 1]) {
      const a = a0 + (a1 - a0) * s / l + pa * sd * (LAM.TW / 2 + 3), n = n0 + (n1 - n0) * s / l + pn * sd * (LAM.TW / 2 + 3);
      if (onRun(a, n) || onApron(a, n) || LAM.paved(a + pa * sd * 8, n + pn * sd * 8)) continue;
      box(a, n, 1.4, 1.4, 0, 2.8, BLUE, 16);
    }
  }
  // signs at each hold-short line: a red sign with the runway's name (white panel) on the left, a yellow and
  // black location sign beside it
  for (const [ha, hn, , dn] of LAM.holds()) {
    const a = ha - LAM.TW / 2 - 30, n = hn - dn * 4;
    piece(a, n, 0, [[-8, 0, -0.8, -6, 4, 0.8, [90, 90, 90]], [6, 0, -0.8, 8, 4, 0.8, [90, 90, 90]], [-11, 4, -1.5, 11, 13, 1.5, [196, 34, 36], 16], [-7, 6.5, -1.7, 7, 10.5, 1.7, [244, 244, 240], 16],
      [12, 4, -1.5, 24, 13, 1.5, [24, 24, 26]], [14, 6, -1.7, 22, 11, 1.7, [240, 200, 40], 16]]);
  }
  // two windsocks: orange and white sleeves on poles near the ends of the middle runway
  for (const [a, n] of [[-1450, -170], [1450, 170]]) {
    const [mb, x, y] = at(a, n), ang = 0.9, dx = Math.cos(ang), dz = Math.sin(ang);
    mb.cyl(x, 0, y, 1.4, 52, 'y', 6, [210, 210, 210], 0, true);
    for (let k = 0; k < 5; k++) { const rr = 5.5 - k * 0.8; segBox(mb, x + dx * k * 10, y + dz * k * 10, x + dx * (k + 1) * 10, y + dz * (k + 1) * 10, rr, 48 - rr - k * 1.4, 48 + rr - k * 1.4, k % 2 ? [245, 245, 240] : [240, 110, 30]); }
  }
  // the apron's floodlight masts: a tall pole with a bank of lamps on top
  for (const [a, n] of LAM.masts()) piece(a, n, 0, [[-1.6, 0, -1.6, 1.6, 82, 1.6, [150, 154, 158]], [-6, 80, -3, 6, 86, 3, [70, 72, 76]], [-5.5, 79, -2.5, 5.5, 80, 2.5, [255, 236, 190], 2]]);
  // on the cargo ramp: rows of cargo containers on their dollies behind each building, and tugs
  for (const [a0, a1] of [[-1220, -900], [-790, -530]]) for (let a = a0; a < a1; a += 17) for (const [n, k] of [[-596, 0], [-570, 1]]) if (Math.abs(a * 13 + k * 7) % 9 > 1) piece(a, n, 0, [[-7, 0, -8, 7, 2.5, 8, [70, 70, 72]], [-6.5, 2.5, -7.5, 6.5, 13, 7.5, k ? [196, 198, 200] : [168, 172, 176]], [-6.5, 2.5, 7.5, 6.5, 11, 7.8, [120, 124, 128]]]);
  for (const [a, n] of [[-1180, -540], [-820, -545], [-560, -535]]) piece(a, n, 0.3, [[-6, 0, -4, 6, 5, 4, [236, 236, 232]], [-6, 5, -4, -1, 9, 4, [40, 44, 50]]]);
  // ground vehicles beside each parked airliner: a tug and a train of baggage carts, a belt loader at the hold,
  // and at some gates a fuel truck
  LAM.GATES.forEach((g, i) => {
    const da = Math.cos(g.ang - LAM.TH), dn = -Math.sin(g.ang - LAM.TH), ra = dn, rn = -da; // (nose, and the plane's right)
    const P = (f, r) => [g.a + da * f + ra * r, g.n + dn * f + rn * r], rot = -Math.atan2(dn, da);
    // (on its right, by the forward hold just behind the nose: the jet bridge is on its left)
    const [ta, tn] = P(40, 44);
    piece(ta, tn, rot, [[-6, 0, -4, 6, 5, 4, [236, 236, 232]], [-6, 5, -4, -1, 9, 4, [40, 44, 50]]]);
    for (let k = 1; k <= 3; k++) { const [ca, cn] = P(40 - k * 15, 44); piece(ca, cn, rot, [[-5.5, 1, -4, 5.5, 2, 4, [70, 70, 72]], [-5, 2, -3.6, 5, 8, 3.6, [64, 96, 150]]]); }
    const [ba, bn] = P(62, 26);
    piece(ba, bn, rot - 0.5, [[-14, 0, -3, 14, 4, 3, [232, 200, 40]], [-14, 4, -1.6, 10, 5, 1.6, [40, 40, 40]]]);
    if (i % 3 === 0) { const [fa, fn] = P(-60, 90); piece(fa, fn, rot, [[-16, 0, -5, 16, 12, 5, [238, 238, 236]], [12, 0, -5, 20, 10, 5, [200, 40, 40]]]); }
  });
};

// ---- the buildings ----
// A face from 3 or 4 points with a normal at each corner (smooth shading), wound so its front is the side the
// normals point to. Points are in the building's frame, like the kit's.
LAM.face = (K, P, N, c, mat) => {
  const L = K.L, F = K.F, col = K.c(c), k0 = L.n, Q = P.map(p => K.P(p[0], p[1], p[2]));
  for (let i = 0; i < P.length; i++) L.v(Q[i][0], Q[i][1], Q[i][2], F * N[i][0], N[i][1], F * N[i][2], col, mat || 0);
  // (the face's own normal from its diagonals, against the average of the normals given)
  const d1 = [Q[2][0] - Q[0][0], Q[2][1] - Q[0][1], Q[2][2] - Q[0][2]], e = Q[P.length - 1], d2 = [e[0] - Q[1][0], e[1] - Q[1][1], e[2] - Q[1][2]];
  const gn = [d1[1] * d2[2] - d1[2] * d2[1], d1[2] * d2[0] - d1[0] * d2[2], d1[0] * d2[1] - d1[1] * d2[0]];
  let an = [0, 0, 0]; for (const n of N) { an[0] += F * n[0]; an[1] += n[1]; an[2] += F * n[2]; }
  const fwd = gn[0] * an[0] + gn[1] * an[1] + gn[2] * an[2] >= 0;
  const tri = (a, b, c2) => (fwd ? L.i3(k0 + a, k0 + b, k0 + c2) : L.i3(k0 + a, k0 + c2, k0 + b));
  tri(0, 1, 2); if (P.length > 3) tri(0, 2, 3);
  for (const p of P) if (p[1] > K.top) K.top = p[1];
};
// a curved roof over a rectangle: its profile across x (from x0 to x1) rises rise above y0 as a parabola,
// running along z from z0 to z1; ends closed with walls of colour endC (null leaves them open)
// (alongX: the profile runs across z instead and the roof runs along x)
LAM.barrel = (K, x0, x1, z0, z1, y0, rise, c, endC, nseg, alongX) => {
  const n = nseg || 12, cx = (x0 + x1) / 2, hw = (x1 - x0) / 2, y = x => y0 + rise * (1 - ((x - cx) / hw) ** 2), nr = x => { const g = -2 * rise * (x - cx) / (hw * hw), l = Math.hypot(g, 1); return alongX ? [0, 1 / l, -g / l] : [-g / l, 1 / l, 0]; };
  const M = (u, yy, w) => (alongX ? [w, yy, u] : [u, yy, w]), E = s => (alongX ? [s, 0, 0] : [0, 0, s]);
  for (let i = 0; i < n; i++) {
    const xa = x0 + (x1 - x0) * i / n, xb = x0 + (x1 - x0) * (i + 1) / n;
    LAM.face(K, [M(xa, y(xa), z1), M(xb, y(xb), z1), M(xb, y(xb), z0), M(xa, y(xa), z0)], [nr(xa), nr(xb), nr(xb), nr(xa)], c);
    if (endC) for (const [z, s] of [[z1, 1], [z0, -1]]) LAM.face(K, [M(xa, y0, z), M(xb, y0, z), M(xb, y(xb), z), M(xa, y(xa), z)], [E(s), E(s), E(s), E(s)], endC);
  }
};
// a jet bridge from a gate's wall out to a parked airliner's front door: the fixed walkway from the wall, the
// rotunda on its column, the telescoping tunnel on its wheeled leg, and the cab that meets the door
// (wx, wz the point on the wall, rx, rz the rotunda, dx, dz the door)
LAM.bridge = (K, wx, wz, rx, rz, dx, dz) => {
  const WH = [226, 228, 228], GR = [150, 154, 158], DK = [70, 74, 80], y0 = 22, y1 = 35;
  K.seg(wx, wz, rx, rz, 5.5, y0, y1, WH);
  K.seg(wx, wz, rx, rz, 5.7, y0 + 6, y0 + 9, [96, 112, 126]);
  K.cyl(rx, 0, rz, 2.6, y0, GR, 8); K.cyl(rx, y0 - 2, rz, 9, y1 - y0 + 4, WH, 12);
  const l = Math.hypot(dx - rx, dz - rz), ux = (dx - rx) / l, uz = (dz - rz) / l;
  const ex = dx - ux * 6, ez = dz - uz * 6;
  // (two telescoping sections, the outer one a little bigger)
  K.seg(rx + ux * 8, rz + uz * 8, rx + ux * l * 0.55, rz + uz * l * 0.55, 5.2, y0, y1 - 0.6, WH);
  K.seg(rx + ux * l * 0.5, rz + uz * l * 0.5, ex, ez, 5.8, y0 - 0.4, y1, [214, 216, 218]);
  K.seg(rx + ux * 8, rz + uz * 8, ex, ez, 6, y0 + 6, y0 + 9, [96, 112, 126]);
  // the cab, a little wider, with its canopy against the door
  K.seg(ex, ez, dx - ux * 1.5, dz - uz * 1.5, 8, y0 - 1, y1 + 1, [200, 202, 206]);
  K.seg(dx - ux * 2, dz - uz * 2, dx - ux * 0.5, dz - uz * 0.5, 6.5, y0, y1 - 1, DK);
  // the drive leg and its wheels, under the outer section
  const lx = rx + ux * l * 0.72, lz = rz + uz * l * 0.72, px = -uz * 4, pz = ux * 4;
  for (const s of [-1, 1]) K.seg(lx + px * s, lz + pz * s, lx + px * s * 1.1, lz + pz * s * 1.1, 0.9, 3, y0, GR);
  K.seg(lx - px * 1.6, lz - pz * 1.6, lx + px * 1.6, lz + pz * 1.6, 2.2, 0, 4, DK);
};
// a parked car on a deck: a body and a darker glasshouse, along x or z
LAM.car = (K, x, y, z, alongZ, c) => {
  const a = alongZ ? 4.5 : 10, b = alongZ ? 10 : 4.5, a2 = alongZ ? 4 : 5.5, b2 = alongZ ? 5.5 : 4;
  K.box(x - a, y, z - b, x + a, y + 4.5, z + b, c); K.box(x - a2, y + 4.5, z - b2, x + a2, y + 7.5, z + b2, shadeRGB(stlC(c), 0.45));
};
LAM.CARC = ['#c8ccd0', '#2c2f35', '#8d1f22', '#f0f0ec', '#3d5f8a', '#7a7f84', '#1d3c2f', '#b9a58a', '#5a5e63', '#d9dadb'];

// Terminal 1: Minoru Yamasaki's main terminal of 1956, four shallow vaults of thin concrete in a row, each two
// barrel vaults crossing (a groin vault) so every side is a great arch, the arches filled with glass walls, the
// roofs (clad in copper, weathered dark green-grey) meeting the ground only at their corners, and thin glass
// skylights dividing each vault from the next. A low airside block joins it to the concourse behind, and a
// canopy on slender columns shelters the kerb in front.
STL.lam_t1 = K => {
  const hw = K.hw, hd = K.hd, nV = 4, gap = 8, s = (2 * hw - gap * (nV - 1)) / (2 * nV), Hc = K.H, sh = 3.2, N = 16, inset = 6;
  const f = t => Math.max(0, Hc * (1 - (t / s) ** 2)), df = t => -2 * Hc * t / (s * s);
  const CU = K.roof, SOF = [222, 218, 206], GL = [54, 66, 78], MUL = [150, 156, 160], CON = K.col;
  const xs = k => -hw + s + k * (2 * s + gap);
  // the low airside block behind (toward the concourse), two storeys with a band of windows
  K.prism(K.rect(hw - 6, (hd - s) / 2 - 1, 0, -(hd + s) / 2 + 1), 0, 21, CON, FACADE.ribbon, K.shade(CON, 0.8));
  for (let k = 0; k < nV; k++) {
    const cx = xs(k);
    // the shell: four triangular pieces of barrel between the crossing groins, each curved one way only
    for (const [ax, sg] of [['x', 1], ['x', -1], ['z', 1], ['z', -1]]) {
      const pt = (t, dep, y) => (ax === 'x' ? [cx + t, y, sg * dep] : [cx + sg * dep, y, t]);
      const nr = t => { const g = df(t), l = Math.hypot(g, 1); return ax === 'x' ? [-g / l, 1 / l, 0] : [0, 1 / l, -g / l]; };
      for (let i = 0; i < N; i++) {
        const t0 = -s + 2 * s * i / N, t1 = -s + 2 * s * (i + 1) / N;
        LAM.face(K, [pt(t0, Math.abs(t0), f(t0)), pt(t1, Math.abs(t1), f(t1)), pt(t1, s, f(t1)), pt(t0, s, f(t0))], [nr(t0), nr(t1), nr(t1), nr(t0)], CU);
      }
    }
    // each outside arch: the shell's thin edge, its pale underside, then the glass wall set back under it with
    // its mullions, and doors at the foot of the front ones
    const edges = [[0, 1], [0, -1]];
    if (k === 0) edges.push([-1, 0]);
    if (k === nV - 1) edges.push([1, 0]);
    for (const [ox, oz] of edges) {
      // (a point along the edge at t, set in by d from the outside)
      const E = (t, d, y) => (oz ? [cx + t, y, oz * (s - d)] : [cx + ox * (s - d), y, t]);
      const out = [ox, 0, oz];
      for (let i = 0; i < N; i++) {
        const t0 = -s + 2 * s * i / N, t1 = -s + 2 * s * (i + 1) / N, f0 = f(t0), f1 = f(t1), g0 = Math.max(0, f0 - sh), g1 = Math.max(0, f1 - sh);
        LAM.face(K, [E(t0, 0, f0), E(t1, 0, f1), E(t1, 0, g1), E(t0, 0, g0)], [out, out, out, out], K.shade(CU, 0.9));
        LAM.face(K, [E(t0, 0, g0), E(t1, 0, g1), E(t1, inset, g1), E(t0, inset, g0)], [[0, -1, 0], [0, -1, 0], [0, -1, 0], [0, -1, 0]], SOF);
        LAM.face(K, [E(t0, inset, 0), E(t1, inset, 0), E(t1, inset, g1), E(t0, inset, g0)], [out, out, out, out], GL, 3);
      }
      for (let t = -s + 10; t < s - 6; t += 10.5) { const g = f(t) - sh; if (g < 2) continue; const p = E(t, inset - 0.6, 0); K.box(p[0] - 0.5, 0, p[2] - 0.5, p[0] + 0.5, g, p[2] + 0.5, MUL); }
      // (a transom across the glass, and a sill)
      for (const ty of [12.5]) { const half = s * Math.sqrt(Math.max(0, 1 - (ty + sh) / Hc)); const a = E(-half, inset - 0.7, ty), b = E(half, inset - 0.7, ty); K.box(Math.min(a[0], b[0]) - 0.5, ty, Math.min(a[2], b[2]) - 0.5, Math.max(a[0], b[0]) + 0.5, ty + 1, Math.max(a[2], b[2]) + 0.5, MUL); }
      if (oz > 0) { // the doors: a glass vestibule at the foot of each front arch
        K.box(cx - 22, 0, s - inset, cx + 22, 11, s + 3, [70, 80, 90], 3);
        K.box(cx - 23, 11, s - inset, cx + 23, 12.5, s + 4, [196, 198, 198]);
      }
    }
    // the corners: a low concrete footing where the arches come down (one between two vaults takes both feet)
    for (const fx of k ? [cx + s + (k < nV - 1 ? gap / 2 : 0)] : [cx - s, cx + s + gap / 2]) for (const j of [-1, 1]) K.box(fx - 6.5, 0, j * s - 6, fx + 6.5, 3, j * s + 6, [176, 172, 162]);
    // the skylight between this vault and the next: a thin strip of glass following the arch, narrowing toward
    // the ground, with copper on either side of it
    if (k < nV - 1) {
      const xa = cx + s, xb = xa + gap;
      for (let i = 0; i < N; i++) {
        const t0 = -s + 2 * s * i / N, t1 = -s + 2 * s * (i + 1) / N, f0 = f(t0) + 0.3, f1 = f(t1) + 0.3;
        const w0 = gap * (0.5 - 0.35 * Math.abs(t0) / s), w1 = gap * (0.5 - 0.35 * Math.abs(t1) / s), m = (xa + xb) / 2;
        const nz0 = -df(t0), nz1 = -df(t1), n0 = [0, 1, nz0 / Hc * 0.5], n1 = [0, 1, nz1 / Hc * 0.5];
        LAM.face(K, [[m - w0, f0, t0], [m + w0, f0, t0], [m + w1, f1, t1], [m - w1, f1, t1]], [n0, n0, n1, n1], [168, 200, 214], 3);
        LAM.face(K, [[xa, f0 - 0.2, t0], [m - w0, f0 - 0.1, t0], [m - w1, f1 - 0.1, t1], [xa, f1 - 0.2, t1]], [n0, n0, n1, n1], CU);
        LAM.face(K, [[m + w0, f0 - 0.1, t0], [xb, f0 - 0.2, t0], [xb, f1 - 0.2, t1], [m + w1, f1 - 0.1, t1]], [n0, n0, n1, n1], CU);
      }
      // (the little gap left under the skylight where two arches' feet stand apart, glazed)
      for (const oz of [1, -1]) { const g = f(s - inset); LAM.face(K, [[xa, 0, oz * (s - inset)], [xb, 0, oz * (s - inset)], [xb, g, oz * (s - inset)], [xa, g, oz * (s - inset)]], [[0, 0, oz], [0, 0, oz], [0, 0, oz], [0, 0, oz]], GL, 3); }
    }
  }
  // a light glass canopy over each front door, reaching out over the kerbside walk on two slender posts
  for (let k = 0; k < nV; k++) {
    const cx = xs(k);
    K.box(cx - 30, 12.5, s + 3, cx + 30, 13.3, hd + 4, [150, 176, 190], 3);
    K.box(cx - 30.5, 12.2, hd + 3.4, cx + 30.5, 14, hd + 4.6, [204, 206, 206]);
    for (const sx of [-1, 1]) K.box(cx + sx * 30 - 0.6, 12.2, s + 3, cx + sx * 30 + 0.6, 14, hd + 3.4, [204, 206, 206]);
    for (const sx of [-1, 1]) K.cyl(cx + sx * 26, 0, hd + 1, 0.9, 12.5, [180, 182, 184], 8);
  }
};

// the concourses' long buildings: a service level below, a level of gate lounges with long windows above (the
// jet bridges leave from it), a parapet, plant on the roof, and a glass bay at each gate
LAM.concourse = (K, outline, H, gateBays) => {
  const W0 = K.col, BASE = [158, 162, 164];
  K.ring(outline, 0, 18, BASE, FACADE.ind);
  K.ring(outline, 18, H - 4, W0, FACADE.ribbon);
  K.ring(outline, H - 4, H, K.shade(W0, 0.94), FACADE.plain);
  K.cap(outline, H, K.roof);
  K.band(outline, 18, 1.6, 1.2, [120, 124, 128]);
  for (const g of gateBays) K.box(g[0], 19, g[1], g[2], H - 5, g[3], [64, 84, 102], 3);
};
// concourse C: one long building along the apron with three gates on each side, lower where it runs along the
// back of Terminal 1 so the vaults show over it
STL.lam_concC = K => {
  const hw = K.hw, hd = K.hd, H = K.H, low = K.b.low || [hw, hw], bays = [];
  for (const g of K.b.gates) { const wz = g.side * hd; bays.push([g.x - 40, wz, g.x + 40, wz + g.side * 4]); }
  LAM.concourse(K, K.rect((low[0] + hw) / 2, hd, (low[0] - hw) / 2, 0), H, bays.filter(b => b[0] < low[0]));
  // (the stretch behind the terminal: one storey of windows over the service level)
  K.ring(K.rect((low[1] - low[0]) / 2, hd, (low[0] + low[1]) / 2, 0), 0, 18, [158, 162, 164], FACADE.ind);
  K.ring(K.rect((low[1] - low[0]) / 2, hd, (low[0] + low[1]) / 2, 0), 18, 26, K.col, FACADE.ribbon);
  K.cap(K.rect((low[1] - low[0]) / 2, hd, (low[0] + low[1]) / 2, 0), 26, K.roof);
  K.prism(K.rect((hw - low[1]) / 2, hd, (hw + low[1]) / 2, 0), 0, 30, K.col, FACADE.ribbon, K.roof);
  // plant on the roof: boxes of air handlers and a row of vents
  for (let x = -hw + 60; x < low[0] - 40; x += 150) { K.box(x - 16, H, -10, x + 16, H + 7, 10, [170, 172, 170]); K.box(x + 30, H, -4, x + 38, H + 4, 4, [140, 142, 140]); }
  // the jet bridges: from the gate lounge out to each plane's front door (on its left, just behind the nose)
  for (const g of K.b.gates) {
    // (the jet's middle is at g.z, its nose toward the wall; its front door is 100 ahead of its middle, on its
    // left, which on this side of the building is toward -x times the side)
    const s = g.side, wz = s * hd;
    LAM.bridge(K, g.x - s * 64, wz, g.x - s * 64, wz + s * 24, g.x - s * 18, g.z - s * 100);
  }
};
// Terminal 2 (1998): a long low hall of white panels and glass under a gently curved roof that oversails the
// front, with a glass entrance hall in its middle
STL.lam_t2 = K => {
  const hw = K.hw, hd = K.hd, H = K.H, WH = K.col, GLS = [70, 96, 118];
  K.prism(K.rect(hw, hd), 0, H - 8, WH, FACADE.ribbon, K.roof);
  K.box(-hw * 0.4, 0, hd - 2, hw * 0.4, H - 9, hd + 4, GLS, 3);
  for (let x = -hw * 0.4 + 10; x < hw * 0.4 - 4; x += 12) K.box(x - 0.5, 0, hd + 4, x + 0.5, H - 9, hd + 4.8, [200, 204, 206]);
  // the roof: a shallow vault along x, reaching out over the front walk
  LAM.barrel(K, -hd - 4, hd + 18, -hw - 6, hw + 6, H - 8, 10, K.roof, WH, 10, true);
  K.box(-hw - 6, H - 9.5, hd, hw + 6, H - 8, hd + 18, [200, 204, 206]);
  for (let x = -hw + 10; x < hw; x += 40) K.cyl(x, 0, hd + 14, 1.2, H - 9.5, [190, 192, 194], 8);
};
// concourse E: a long pier reaching out from Terminal 2 with a round end, one gate either side
STL.lam_concE = K => {
  const hw = K.hw, hd = K.hd, H = K.H;
  const pts = [[-hw, hd], [hw, hd]];
  for (let k = 0; k <= 10; k++) { const a = k / 10 * Math.PI; pts.push([Math.cos(a) * hw, -hd + hw - Math.sin(a) * hw]); }
  const bays = K.b.gates.map(g => (g.side < 0 ? [-hw - 4, g.z - 40, -hw, g.z + 40] : [hw, g.z - 40, hw + 4, g.z + 40]));
  LAM.concourse(K, pts.reverse(), H, bays);
  K.box(-12, H, -20, 12, H + 6, 20, [170, 172, 170]);
  for (const g of K.b.gates) {
    // (a plane nosed in from the west has its front door on its north side, -z; one from the east on its south)
    const s = g.side, wx = s * hw;
    LAM.bridge(K, wx, g.z + s * 62, wx + s * 24, g.z + s * 62, g.x - s * 100, g.z + s * 18);
  }
};
// the Terminal 1 parking garage: five decks of concrete, the openings dark between the spandrel walls, stair
// towers of glass at the corners and cars on the open roof
STL.lam_garage = K => {
  const hw = K.hw, hd = K.hd, H = K.H, lev = 5, fh = H / lev, CON = K.col, DK = [44, 46, 50];
  K.box(-hw + 3, 0, -hd + 3, hw - 3, H - 1, hd - 3, DK);
  for (let i = 1; i <= lev; i++) {
    const y = i * fh;
    K.band(K.rect(hw - 1, hd - 1), y - 1.8, 1.8, 0.6, K.shade(CON, 0.9));
    K.ring(K.rect(hw, hd), y, y + 4.4, CON, FACADE.plain);
  }
  K.ring(K.rect(hw, hd), 0, 2, K.shade(CON, 0.8), FACADE.plain);
  for (let x = -hw + 2; x <= hw - 2; x += 36) for (const z of [-hd, hd]) K.box(x - 1.6, 0, z - 1.4, x + 1.6, H, z + 1.4, K.shade(CON, 0.96));
  for (let z = -hd + 36; z < hd - 20; z += 36) for (const x of [-hw, hw]) K.box(x - 1.4, 0, z - 1.6, x + 1.4, H, z + 1.6, K.shade(CON, 0.96));
  K.cap(K.rect(hw - 1, hd - 1), H, [128, 128, 126]);
  // the roof deck: white bay lines and parked cars, light poles
  let sd = 3; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (const zr of [-hd + 22, -hd * 0.25, hd * 0.25, hd - 22]) for (let x = -hw + 14; x < hw - 14; x += 12) {
    K.box(x - 0.6, H, zr - 10, x + 0.6, H + 0.3, zr + 10, [226, 226, 220]);
    if (rnd() < 0.62) LAM.car(K, x + 6, H, zr, true, LAM.CARC[Math.floor(rnd() * LAM.CARC.length)]);
  }
  for (let x = -hw + 40; x < hw - 20; x += 90) { K.cyl(x, H, 0, 0.9, 26, [120, 124, 128], 6); K.box(x - 4, H + 26, -1.5, x + 4, H + 28, 1.5, [255, 236, 190], 2); }
  // stair and lift towers of glass at the front corners, and a sign band
  for (const sx of [-1, 1]) { K.box(sx * (hw - 10) - 10, 0, hd - 20, sx * (hw - 10) + 10, H + 12, hd, [80, 100, 116], 3); K.box(sx * (hw - 10) - 11, H + 12, hd - 21, sx * (hw - 10) + 11, H + 14, hd + 1, [150, 152, 150]); }
  K.box(-60, H - 12, hd + 0.5, 60, H - 3, hd + 2, [32, 70, 140], 16);
};
// the control tower: a tall tapering concrete shaft on a low base building, flaring out to the cab, whose glass
// walls lean outward, a gallery round its foot and a mast of aerials on the roof
STL.lam_tower = K => {
  const hw = K.hw, CON = [200, 196, 188], DKC = [96, 100, 104];
  K.prism(K.rect(hw, hw * 0.8), 0, 22, K.col, FACADE.ribbon, K.shade(K.col, 0.8));
  const oct = (r, rot) => K.ngon(r, 8, 0, 0, Math.PI / 8 + (rot || 0));
  K.loft(oct(14), 22, oct(11.5), 186, CON);
  K.loft(oct(11.5), 186, oct(23), 200, CON);
  K.loft(oct(23), 200, oct(23), 206, K.shade(CON, 0.9)); K.cap(oct(23), 206, [150, 154, 158]);
  K.band(oct(23), 205, 2, 4, [150, 154, 158]);
  K.loft(oct(21), 206, oct(26.5), 226, [58, 78, 94], 3);
  for (const p of oct(21)) { const q = [p[0] * 26.5 / 21, p[1] * 26.5 / 21]; K.strut([p[0], 206, p[1]], [q[0], 226, q[1]], 0.6, [60, 62, 66]); }
  K.loft(oct(27.5), 226, oct(27.5), 231, DKC, 0, [80, 84, 88]); K.cap(oct(27.5), 226, DKC, false);
  K.cyl(0, 231, 0, 7, 5, [180, 182, 184], 10);
  K.cyl(0, 236, 0, 1, 30, [210, 210, 214], 6);
  K.box(-7, 248, -0.5, 7, 249, 0.5, [210, 210, 214]);
  K.box(-1.2, 266, -1.2, 1.2, 268.5, 1.2, [255, 40, 40], 16);
};
// a cargo building: a long warehouse with truck docks on the land side, wide doors onto the ramp behind, and
// a band of its company's colours round the top
STL.lam_cargo = K => {
  const hw = K.hw, hd = K.hd, H = K.H, liv = (K.b.liv || ['#555555', '#999999']).map(hex2rgb);
  K.prism(K.rect(hw, hd), 0, H, K.col, FACADE.ind, K.roof);
  K.band(K.rect(hw, hd), H - 10, 7, 0.8, liv[0]);
  K.band(K.rect(hw, hd), H - 13, 2, 0.8, liv[1]);
  // the truck docks: dark doors with a row of trailers backed up to some of them
  K.panels('front', -hw + 40, hw * 0.4, 12, 0, 12, 14, hd, [60, 62, 66]);
  for (let k = 0; k < 12; k += 2) { const x = -hw + 40 + (hw * 0.4 + hw - 40) * k / 11; K.box(x - 5.5, 0, hd + 2, x + 5.5, 15, hd + 54, k % 4 ? [228, 228, 224] : liv[0]); K.box(x - 5, 0, hd + 56, x + 5, 12, hd + 70, [70, 72, 76]); }
  // the office at one end: two storeys of glass
  K.box(hw * 0.55, 0, hd - 2, hw - 6, 26, hd + 3, [62, 82, 98], 3);
  // the ramp side: tall doors
  K.panels('back', -hw + 50, hw - 50, 6, 0, 46, 26, -hd, [96, 102, 108]);
  for (let k = 0; k < 6; k++) { const x = -hw + 50 + (2 * hw - 100) * k / 5; K.box(x - 26, 26, -hd - 3, x + 26, 29, -hd, K.shade(K.col, 0.8)); }
  for (let x = -hw + 50; x < hw - 30; x += 70) K.box(x - 12, H, -16, x + 12, H + 5, 16, [170, 172, 170]);
};
// a big maintenance hangar: a wide door the length of its front under a deep header, a gently arched roof, and
// lower workshops along both sides
STL.lam_hangar = K => {
  const hw = K.hw, hd = K.hd, H = K.H, side = 26;
  K.prism(K.rect(hw - side, hd), 0, H, K.col, FACADE.ind);
  LAM.barrel(K, -hw + side, hw - side, -hd, hd, H, 16, K.roof, K.col, 14);
  for (const sx of [-1, 1]) K.prism(K.rect(side / 2, hd - 4, sx * (hw - side / 2)), 0, 24, K.shade(K.col, 0.95), FACADE.ribbon, K.shade(K.roof, 0.9));
  // the door: tall leaves of corrugated metal, two of them slid open on the dark inside
  const dw = hw - side - 6, dh = H - 12, n = 8;
  for (let k = 0; k < n; k++) { const x0 = -dw + 2 * dw * k / n, x1 = x0 + 2 * dw / n - 1; K.box(x0, 0, hd, x1, dh, hd + (k % 2 ? 1.6 : 2.6), k === 3 || k === 4 ? [36, 38, 42] : [176, 182, 184]); }
  K.box(-dw - 2, dh, hd, dw + 2, H - 1, hd + 3.5, K.shade(K.col, 0.86));
};
// one of the old McDonnell hangars on the north side: brick walls, a round arched roof and a steel and glass door
// under rows of small windows
STL.lam_mcd = K => {
  const hw = K.hw, hd = K.hd, H = K.H;
  K.prism(K.rect(hw, hd), 0, H, K.col, FACADE.punched);
  LAM.barrel(K, -hw - 2, hw + 2, -hd - 2, hd + 2, H, hw * 0.42, K.roof, [172, 174, 168], 14);
  // (a band of windows across the arched end over the door)
  for (let x = -hw * 0.6; x <= hw * 0.6 + 1; x += 10) { const top = H + hw * 0.42 * (1 - (x / (hw + 2)) ** 2) - 6; K.box(x - 3.5, H + 2, hd + 2, x + 3.5, Math.max(H + 4, Math.min(top, H + 14)), hd + 2.6, [62, 80, 92], 3); }
  K.box(-hw * 0.82, 0, hd, hw * 0.82, H * 0.82, hd + 2, [104, 120, 116]);
  for (let x = -hw * 0.82 + 8; x < hw * 0.82 - 4; x += 12) for (let y = H * 0.52; y < H * 0.78; y += 7) K.box(x - 4.5, y, hd + 2, x + 4.5, y + 5, hd + 2.6, [62, 80, 92], 3);
  K.box(-hw * 0.86, H * 0.82, hd, hw * 0.86, H * 0.86, hd + 3, K.shade(K.col, 0.8));
};
// the Boeing final assembly building, where F/A-18s and F-15s are built: a huge light grey shed with three
// great doors onto the flight ramp, a blue band over them, rows of skylights on the roof and an office wing
STL.lam_boeing = K => {
  const hw = K.hw, hd = K.hd, H = K.H, BL = [24, 70, 160], wing = hw * 0.26, mx = hw - wing;
  K.prism(K.rect((hw + mx) / 2, hd, (mx - hw) / 2), 0, H, K.col, FACADE.ind, K.roof);
  K.prism(K.rect(wing / 2, hd - 10, hw - wing / 2), 0, H * 0.55, K.shade(K.col, 1.02), FACADE.ribbon, K.shade(K.roof, 0.95));
  const bayW = (hw + mx) / 3 - 14;
  for (let k = 0; k < 3; k++) {
    const cx = -hw + (hw + mx) * (k + 0.5) / 3, dh = H * 0.72;
    for (let j = 0; j < 6; j++) { const x0 = cx - bayW / 2 + bayW * j / 6, x1 = x0 + bayW / 6 - 0.8; K.box(x0, 0, hd, x1, dh, hd + (j % 2 ? 1.6 : 2.6), k === 1 && (j === 2 || j === 3) ? [34, 36, 40] : [188, 194, 198]); }
    K.box(cx - bayW / 2 - 3, dh, hd, cx + bayW / 2 + 3, dh + 3, hd + 4, [150, 156, 160]);
  }
  K.box(-hw, H - 12, hd, mx, H - 5, hd + 1.2, BL);
  for (let z = -hd + 30; z < hd - 20; z += 46) K.box(-hw + 30, H, z - 6, mx - 30, H + 7, z + 6, [150, 170, 184], 3);
  for (let x = -hw + 60; x < mx - 40; x += 120) K.box(x - 14, H, hd - 30, x + 14, H + 9, hd - 14, [176, 178, 176]);
};
// an older Boeing (McDonnell) works building: brick-coloured walls under a sawtooth roof whose glass faces north
STL.lam_boeing2 = K => {
  const hw = K.hw, hd = K.hd, H = K.H, n = 7, step = 2 * hd / n;
  K.prism(K.rect(hw, hd), 0, H, K.col, FACADE.ind, K.roof);
  for (let k = 0; k < n; k++) {
    const z0 = -hd + k * step, z1 = z0 + step - 2, r = 12;
    // (each tooth: a sloping roof rising toward the north, and a glass wall facing north)
    LAM.face(K, [[-hw + 4, H, z1], [hw - 4, H, z1], [hw - 4, H + r, z0], [-hw + 4, H + r, z0]], [[0, 1, 0.6], [0, 1, 0.6], [0, 1, 0.6], [0, 1, 0.6]], K.roof);
    LAM.face(K, [[hw - 4, H, z0], [-hw + 4, H, z0], [-hw + 4, H + r, z0], [hw - 4, H + r, z0]], [[0, 0, -1], [0, 0, -1], [0, 0, -1], [0, 0, -1]], [72, 94, 110], 3);
    for (const sx of [-1, 1]) LAM.face(K, [[sx * (hw - 4), H, z0], [sx * (hw - 4), H, z1], [sx * (hw - 4), H + r, z0]], [[sx, 0, 0], [sx, 0, 0], [sx, 0, 0]], K.col);
  }
  K.box(-hw * 0.7, 0, hd, -hw * 0.2, H * 0.7, hd + 2, [176, 182, 186]);
};
// Boeing St. Louis's offices: a long block of four storeys with bands of windows, a glass lobby and a blue sign
STL.lam_boeingoff = K => {
  const hw = K.hw, hd = K.hd, H = K.H;
  K.prism(K.rect(hw, hd), 0, H, K.col, FACADE.ribbon, K.roof);
  K.band(K.rect(hw, hd), H - 3, 3, 1, K.shade(K.col, 0.85));
  K.box(-40, 0, hd, 40, 18, hd + 6, [62, 84, 104], 3);
  K.box(-46, 18, hd, 46, 20, hd + 12, [200, 204, 206]);
  K.box(hw - 120, H - 16, -hd - 1.6, hw - 20, H - 6, -hd, [24, 70, 160], 16);
  K.box(hw - 120, H - 16, hd, hw - 20, H - 6, hd + 1.6, [24, 70, 160], 16);
  for (let x = -hw + 40; x < hw - 30; x += 80) K.box(x - 12, H, -10, x + 12, H + 6, 10, [170, 172, 170]);
};
