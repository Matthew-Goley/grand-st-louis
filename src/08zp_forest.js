// ---------- Forest Park ----------
// The city's great park (its GEO.plan.zones box, from Page Ave south to I-64 and from the Innerbelt east to
// Kingshighway), laid out by hand roughly where things really are in the real park, which is about 2.9 miles
// across and 1.2 deep (here 4019 by 2046 units, so the grounds are squeezed about ten times; the buildings are
// at about the houses' scale, 2.2 units to a real foot, so they stand big in it, as they do in the real one):
//
//  - the north-west: the Muny (the outdoor theatre) and Post-Dispatch Lake with its boathouse and paddle boats;
//  - the south-west: the Grand Basin with its fountains at the foot of Art Hill, the Saint Louis Art Museum on
//    the hill with the Apotheosis of St. Louis in front, the World's Fair Pavilion on Government Hill, the
//    Saint Louis Zoo south of Government Drive (its entrance, the 1904 Flight Cage, the bear pits, flamingos,
//    giraffes and an elephant), the Highlands golf course and the woods of Kennedy Forest in the west;
//  - the north-east: the Missouri History Museum facing Lindell (Page Ave here), the visitor centre and the
//    Steinberg skating rink, the lagoons running east from Post-Dispatch Lake under Hanley Rd to Round Lake;
//  - the south-east: the Forest Park golf course, the Jewel Box with its reflecting pools, the McDonnell
//    Planetarium (the Science Center's) and a picnic grove between them.
//
// Roads: Hanley Rd and Olive Blvd keep running through, but as two-lane park roads (one lane each way, no
// sidewalk: the park's paths are the sidewalk); Government Dr, Fine Arts Dr and Wells Dr are the park's own
// drives, joined to them and to Kingshighway (FP.layout, FP.roads). Paths wind everywhere (the dual path round
// the whole park, round the lakes and the basin, through the woods, along the lagoons), as walkable tiles, so
// people walk and jog on them; footbridges carry them over the water. Benches line them (world.benches), with
// park lamps that light the paths at night; the museums are floodlit, the Jewel Box glows and the fountains
// are lit. The city map draws the park itself (FP.mapUnder, FP.map) instead of the grey box of a zone.
//
// genWorld calls FP.layout (the drives, before the road graph), FP.roads (narrows the roads through it, once
// the graph's edges exist), FP.tiles (water, paths and plazas), FP.place (the buildings, with the landmarks),
// FP.openAt (keeps the scattered trees off lawns, water, greens and plazas) and FP.after (groves, benches,
// lamps, walls, parking); the ground baker calls FP.paint and FP.waterMask, buildCity FP.build3d, the main loop
// FP.update (joggers), the city map FP.mapUnder and FP.map.
const FP = {
  // the park's drives: [name, points]; each end reaches just past the road it joins, so the junction is found
  DRIVES: [
    ['GOVERNMENT DR', [[22300, 17197], [22560, 17226], [22800, 17232], [23100, 17222], [23593, 17200], [23900, 17192], [24300, 17182], [24700, 17168], [25000, 17152], [25350, 17176], [25808, 17250]]],
    ['FINE ARTS DR', [[22300, 16401], [22290, 16600], [22300, 16800], [22292, 17000], [22300, 17200]]],
    ['WELLS DR', [[23590, 16000], [23900, 16004], [24300, 16020], [24700, 16052], [25000, 16080], [25400, 16060], [25808, 16000]]],
  ],
  // the buildings: STL type, middle, width (across its front), depth, height, which way its front faces
  // (n, s, e, w), colours, name, whether it gets a star on the map
  BLD: [
    { t: 'artmuseum', x: 22800, y: 17000, w: 700, d: 290, H: 140, f: 'n', wall: '#d8d0bc', roof: '#8a8c88', name: 'Saint Louis Art Museum', star: 1 },
    { t: 'fp_muny', x: 22200, y: 15990, w: 520, d: 420, H: 64, f: 's', wall: '#e6e0d2', roof: '#5f6f5a', name: 'The Muny', star: 1 },
    { t: 'fp_boathouse', x: 23020, y: 15762, w: 220, d: 92, H: 46, f: 's', wall: '#a8563e', roof: '#5a4a42', name: 'The Boathouse' },
    { t: 'fp_pavilion', x: 23330, y: 16890, w: 232, d: 168, H: 52, f: 'n', wall: '#e4d8c0', roof: '#a8563e', name: "World's Fair Pavilion", star: 1 },
    { t: 'historymuseum', x: 24150, y: 15790, w: 660, d: 220, H: 100, f: 'n', wall: '#dcd4c0', roof: '#8c8e8a', name: 'Missouri History Museum', star: 1 },
    { t: 'fp_visitor', x: 24790, y: 15790, w: 240, d: 150, H: 44, f: 'n', wall: '#c9b48e', roof: '#59606a', name: 'Visitor Center' },
    { t: 'fp_steinberg', x: 25300, y: 15815, w: 500, d: 290, H: 40, f: 'n', wall: '#d8d4cc', roof: '#6c7a86', name: 'Steinberg Skating Rink', star: 1 },
    { t: 'fp_jewelbox', x: 24150, y: 17420, w: 330, d: 125, H: 110, f: 'n', wall: '#cfd8dc', roof: '#9fb6bc', name: 'Jewel Box', star: 1 },
    { t: 'planetarium', x: 25150, y: 17405, w: 370, d: 370, H: 190, f: 'n', wall: '#eeece6', roof: '#e0ded8', name: 'McDonnell Planetarium', star: 1 },
    { t: 'fp_flightcage', x: 23220, y: 17470, w: 440, d: 160, H: 110, f: 'n', wall: '#2e3a34', roof: '#2e3a34', name: '1904 Flight Cage' },
    { t: 'fp_bears', x: 22580, y: 17470, w: 300, d: 190, H: 40, f: 'n', wall: '#b6a58a', roof: '#8a7a62', name: 'Bear Bluffs' },
    { t: 'fp_golfclub', x: 23792, y: 16660, w: 160, d: 110, H: 40, f: 'w', wall: '#efe9dc', roof: '#3f5a46', name: 'Golf Clubhouse' },
  ],
  // water: Post-Dispatch Lake (with an island), Round Lake, the lagoon between them (a middle line and its half
  // width), the Grand Basin, the Jewel Box's reflecting pools, the zoo's flamingo pond
  LAKE: [[22560, 15960], [22660, 15862], [22850, 15836], [23060, 15872], [23250, 15900], [23382, 15998], [23392, 16138], [23250, 16212], [23000, 16190], [22800, 16222], [22620, 16150]],
  ISLAND: [22960, 16030, 56],
  ROUND: [25380, 16330, 168],
  LAGOON: { pts: [[23340, 16110], [23520, 16160], [23700, 16182], [24000, 16240], [24500, 16330], [24950, 16292], [25230, 16318]], w: 34 },
  BASIN: [22540, 16530, 23060, 16710],
  POOLS: [[24020, 17268, 24120, 17302], [24180, 17268, 24280, 17302]],
  FLAMINGO: [22900, 17478, 58, 40],
  // the golf courses: their outline, and each hole's tee and green
  GOLF: [
    { name: 'Forest Park Golf Course', poly: [[23720, 16560], [25630, 16560], [25630, 17110], [23720, 17110]],
      holes: [[[23900, 16610], [24280, 16640]], [[24360, 16700], [24700, 16620]], [[24780, 16640], [25180, 16610]], [[25260, 16650], [25560, 16760]], [[25520, 16860], [25150, 17040]],
        [[25060, 17060], [24700, 16930]], [[24600, 17040], [24240, 17050]], [[24160, 16980], [23960, 16820]], [[24050, 16760], [24500, 16820]]] },
    { name: 'Highlands Golf', poly: [[21790, 16920], [22250, 16920], [22250, 17580], [21790, 17580]],
      holes: [[[21850, 16980], [22180, 17060]], [[22190, 17160], [21880, 17240]], [[21860, 17340], [22180, 17420]], [[22200, 17520], [21880, 17540]]] },
  ],
  // the woods of Kennedy Forest, and the groves: [x, y, radius, how many trees, share of pines]
  WOODS: [[21780, 16450, 22250, 16880]],
  GROVES: [[24600, 16150, 110, 9, 0.1], [25600, 16150, 120, 10, 0.3], [24660, 17480, 150, 12, 0.1], [23400, 16300, 90, 6, 0], [21850, 15720, 110, 9, 0.3], [25620, 17100, 120, 8, 0.2],
    [23700, 15700, 90, 6, 0.4], [25650, 15700, 70, 5, 0.3], [21800, 17620, 60, 4, 0], [22520, 15720, 80, 6, 0.3]],
  // statues: [x, y, which way it faces, kind]
  STATUES: [[23720, 16080, Math.PI / 2, 'standing'], [25600, 15720, Math.PI, 'equestrian'], [22380, 16492, Math.PI, 'standing'], [24150, 15955, 0, 'column'], [22800, 16770, Math.PI, 'urn'], [25080, 16990, 0, 'standing']],
  // picnic tables [x, y, turn], and the picnic shelter
  PICNIC: [[24560, 17420, 0.2], [24620, 17540, -0.3], [24760, 17400, 0.5], [24820, 17560, 0.1], [21880, 16520, 0.4], [21960, 16620, -0.2], [25560, 16500, 0.3]],
  SHELTER: [24680, 17470, 0.0],
  // car parks [x0, y0, x1, y1] beside the drives
  LOTS: [[21790, 16030, 21930, 16360], [25470, 17290, 25640, 17560], [23700, 15950, 23800, 16000]],
};

// ----- small geometry helpers (the only other top-level names this file adds start with fp) -----
const fpRect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const fpCircle = (x, y, r, n) => Array.from({ length: n || 32 }, (_, k) => [x + Math.cos(k / (n || 32) * TAU) * r, y + Math.sin(k / (n || 32) * TAU) * r]);
function fpInside(P, x, y) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
function fpBox(P) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const q of P) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); } return [x0, y0, x1, y1]; }
// every tile whose middle is inside a polygon, or within half of a line
function fpRaster(P, fn) { const [x0, y0, x1, y1] = fpBox(P); for (let ty = Math.max(0, Math.floor(y0 / T)); ty <= Math.min(MAP - 1, Math.floor(y1 / T)); ty++) for (let tx = Math.max(0, Math.floor(x0 / T)); tx <= Math.min(MAP - 1, Math.floor(x1 / T)); tx++) if (fpInside(P, (tx + 0.5) * T, (ty + 0.5) * T)) fn(ty * MAP + tx); }
function fpThick(pts, half, fn) {
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1];
    for (let ty = Math.floor((Math.min(a[1], b[1]) - half) / T); ty <= Math.floor((Math.max(a[1], b[1]) + half) / T); ty++) for (let tx = Math.floor((Math.min(a[0], b[0]) - half) / T); tx <= Math.floor((Math.max(a[0], b[0]) + half) / T); tx++)
      if (tx >= 0 && ty >= 0 && tx < MAP && ty < MAP && segDist((tx + 0.5) * T, (ty + 0.5) * T, a[0], a[1], b[0], b[1])[0] <= half) fn(ty * MAP + tx);
  }
}
// a polyline's points smoothed and spaced every `step`
const fpSmooth = (pts, closed, step) => resample(catmull(pts, 20, closed), step || 16);
// a closed outline grown outward by d (whichever way round it runs)
function fpGrow(P, d) { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return offsetPoly(P.concat([P[0]]), a > 0 ? -d : d).slice(0, P.length); }

// ---------------------------------------------------------------- laying it out ----------------------------------------------------------------
// the zone's box, the water as outlines, the paths as smoothed lines with widths, the open lawns
FP.build = function () {
  const Z = (GEO.plan.zones.find(z => z[0] === 'Forest Park') || [null, null])[1];
  if (!Z) return false;
  FP.Z = Z.map(v => v * WORLD);
  const [X0, Y0, X1, Y1] = FP.Z;
  // the water
  FP.lake = fpSmooth(FP.LAKE, true, 20);
  FP.round = fpCircle(FP.ROUND[0], FP.ROUND[1], FP.ROUND[2], 40);
  const LG = fpSmooth(FP.LAGOON.pts, false, 16);
  FP.lagoonLine = LG;
  FP.lagoon = offsetPoly(LG, -FP.LAGOON.w).concat(offsetPoly(LG, FP.LAGOON.w).reverse());
  FP.basin = fpRect(...FP.BASIN);
  FP.pools = FP.POOLS.map(r => fpRect(...r));
  FP.flamingo = Array.from({ length: 28 }, (_, k) => [FP.FLAMINGO[0] + Math.cos(k / 28 * TAU) * FP.FLAMINGO[2], FP.FLAMINGO[1] + Math.sin(k / 28 * TAU) * FP.FLAMINGO[3]]);
  FP.island = fpCircle(FP.ISLAND[0], FP.ISLAND[1], FP.ISLAND[2], 20);
  FP.water = [FP.lake, FP.round, FP.lagoon, FP.basin, FP.flamingo, ...FP.pools];
  // the paths: [points, width, kind] (paved, the dual path, a woodland trail, a golf cart path, the zoo's)
  const P = FP.paths = [];
  const add = (pts, w, kind, closed) => P.push({ pts: fpSmooth(pts, closed, 14), w, kind: kind || 'paved', closed: !!closed });
  const m = 40;
  // the dual path all round the park, just inside its edge
  add([[X0 + m + 60, Y0 + m], [X1 - m - 60, Y0 + m], [X1 - m, Y0 + m + 60], [X1 - m, Y1 - m - 60], [X1 - m - 60, Y1 - m], [X0 + m + 60, Y1 - m], [X0 + m, Y1 - m - 60], [X0 + m, Y0 + m + 60]], 26, 'dual', true);
  // round Post-Dispatch Lake, round the Grand Basin, round Round Lake
  P.push({ pts: fpGrow(FP.lake, 52).concat([fpGrow(FP.lake, 52)[0]]), w: 20, kind: 'paved', closed: true });
  add([[22500, 16480], [23100, 16480], [23100, 16760], [22500, 16760]], 22, 'paved', true);
  P.push({ pts: fpCircle(FP.ROUND[0], FP.ROUND[1], FP.ROUND[2] + 48, 40).concat([[FP.ROUND[0] + FP.ROUND[2] + 48, FP.ROUND[1]]]), w: 18, kind: 'paved', closed: true });
  // from Olive down to the basin; up Art Hill from the basin's corners to the museum's terrace
  add([[22800, 16440], [22800, 16480]], 22);
  add([[22520, 16760], [22500, 16820], [22470, 16855]], 18); add([[23080, 16760], [23100, 16820], [23130, 16855]], 18);
  // the Muny: its front walk to Olive, and over to the lake
  add([[22200, 16365], [22200, 16260], [22200, 16206]], 24); add([[22462, 16060], [22520, 16030], [22560, 16010]], 18);
  add([[22000, 16206], [21960, 16280], [21900, 16380]], 14);
  // Kennedy Forest's trail: a loop through the woods, joined to Fine Arts Dr and the dual path
  add([[21800, 16500], [21900, 16590], [22060, 16540], [22190, 16690], [22080, 16820], [21880, 16780], [21790, 16660]], 12, 'trail', true);
  add([[22190, 16690], [22266, 16700]], 12, 'trail'); add([[21800, 16500], [21740, 16470]], 12, 'trail');
  // the lagoon's north bank from Hanley to Round Lake, and the walks down from the museum, visitor centre and rink
  add([[23640, 16112], [23800, 16124], [24000, 16178], [24500, 16264], [24950, 16226], [25190, 16236]], 18);
  add([[24150, 15905], [24150, 16000], [24140, 16120], [24120, 16240], [24120, 16380], [24130, 16540]], 18);
  add([[24790, 15868], [24790, 16000], [24780, 16120], [24770, 16226]], 16);
  add([[25300, 15964], [25300, 16010]], 18); add([[25560, 16000], [25600, 16120], [25560, 16250]], 14);
  // the golf course's north edge path, between the lagoon and the fairways
  add([[23650, 16530], [24130, 16540], [24800, 16520], [25200, 16530], [25660, 16510]], 16);
  // the World's Fair Pavilion: up from the basin, and across to Hanley
  add([[23100, 16620], [23220, 16700], [23300, 16800]], 16); add([[23446, 16890], [23520, 16890]], 16);
  // along Government Dr's south side past the Jewel Box, the picnic grove and on to the planetarium
  add([[23680, 17290], [23900, 17280], [24150, 17240], [24400, 17270], [24700, 17330], [24960, 17370]], 18);
  add([[24150, 17236], [24150, 17356]], 20); add([[24150, 17484], [24300, 17560], [24600, 17600], [24950, 17560], [25000, 17520]], 16);
  // the zoo's paths, inside its fence, from the gate round the exhibits
  add([[22900, 17348], [22900, 17400], [22780, 17460], [22760, 17550], [22900, 17565], [23060, 17550], [23000, 17420], [22900, 17400]], 16, 'zoo');
  add([[22760, 17470], [22700, 17380], [22460, 17360], [22400, 17470], [22460, 17575], [22740, 17560]], 14, 'zoo');
  // Highlands golf: a walk round its edge
  add([[22270, 16910], [22270, 17590]], 14, 'cart');
  // golf cart paths along the holes
  for (const G of FP.GOLF) for (const [a, b] of G.holes) add([[a[0], a[1] + 22], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 26], [b[0], b[1] + 22]], 8, 'cart');
  // where a path crosses water: a footbridge (its span, along the path)
  FP.bridges = [];
  for (const p of P) {
    let run = null;
    for (let i = 0; i < p.pts.length; i++) {
      const [x, y] = p.pts[i], wet = FP.water.some(W => fpInside(W, x, y)) && !fpInside(FP.island, x, y);
      if (wet && !run) run = [Math.max(0, i - 2), i];
      if (wet && run) run[1] = i;
      if (!wet && run) { FP.bridges.push({ pts: p.pts.slice(run[0], Math.min(p.pts.length, run[1] + 3)), w: p.w + 8 }); run = null; }
    }
  }
  // the open ground: no scattered trees here (lawns, plazas, the water, golf fairways and greens)
  FP.open = [FP.lake, FP.round, FP.lagoon, FP.basin, ...FP.pools, fpRect(22480, 16440, 23120, 16870), fpRect(21930, 16190, 22470, 16370),
    fpRect(23180, 16780, 23470, 17000), fpRect(23780, 15600, 24520, 15960), fpRect(24620, 15700, 24960, 15880), fpRect(25020, 15640, 25580, 15990), fpRect(23900, 17230, 24400, 17520),
    fpRect(24930, 17190, 25460, 17620), ...FP.LOTS.map(r => fpRect(...r)), fpRect(22380, 17300, 23450, 17580)];
  // where the lagoon passes under Hanley Rd (a culvert: stone balustrades along both its kerbs), and the park's
  // name signs at its corners and where Hanley comes in from Page Ave
  FP.culverts = [{ x: 23593, y: 16168, y0: 16112, y1: 16224, off: 40 }];
  FP.SIGNS = [[21800, 15700, Math.PI], [25610, 15700, Math.PI], [25640, 17560, -Math.PI / 2], [23680, 15700, Math.PI], [21780, 17560, Math.PI / 2]];
  FP.ready = true;
  return true;
};
// the drives, added before the road graph is built (they join Hanley, Olive and Kingshighway like any street)
FP.layout = function (W, polys) {
  if (!FP.build()) return;
  for (const [name, pts] of FP.DRIVES) polys.push({ pts: resample(catmull(pts, 20, false), 40), z: null, kind: 'local', name, cuts: [], fp: true });
};
// every road through the park (most of its length inside the box) becomes a two-lane park road: one lane each
// way, no median, no sidewalk, slower
FP.inPark = (x, y, m) => FP.Z && x > FP.Z[0] - (m || 0) && x < FP.Z[2] + (m || 0) && y > FP.Z[1] - (m || 0) && y < FP.Z[3] + (m || 0);
FP.roads = function (W) {
  if (!FP.ready) return;
  FP.parkEdges = [];
  for (const e of W.edges) {
    if (e.kind === 'carriage' || e.kind === 'ramp' || e.z) continue;
    let n = 0; for (const p of e.pts) if (FP.inPark(p[0], p[1])) n++;
    if (n < e.pts.length * 0.6) continue;
    e.lanes = 1; e.laneW = 34; e.median = 0; e.walk = 0; e.speed = Math.min(e.speed, 150); e.w = roadW(e); e.park = true;
    if (e.kind === 'avenue') e.parkAve = true; // (still a main road for the traffic and the map, just narrow here)
    FP.parkEdges.push(e.id);
  }
};
// the tiles: water, the paths walkable (so people walk on them), plazas and car parks paved
FP.tiles = function (tiles) {
  if (!FP.ready) return;
  for (const Wt of FP.water) fpRaster(Wt, k => { tiles[k] = WATER; });
  fpRaster(FP.island, k => { tiles[k] = GRASS; });
  for (const r of FP.LOTS) fpRaster(fpRect(...r), k => { if (tiles[k] === GRASS) tiles[k] = PAVE; });
  for (const p of FP.paths) fpThick(p.pts, Math.max(18, p.w / 2 + 4), k => { if (tiles[k] === GRASS || tiles[k] === PARK || tiles[k] === PAVE) tiles[k] = WALK; });
  // (a footbridge's path is dry ground, but the water still runs under it: FP.overWater, for RIVER.build)
  FP.overWater = new Set();
  for (const b of FP.bridges) fpThick(b.pts, 18, k => { if (tiles[k] === WATER) { tiles[k] = WALK; FP.overWater.add(k); } });
  // (the Grand Basin and the reflecting pools are stone basins full to the brim; the lakes and ponds have banks and
  // go down under the ground like the rivers, but not as deep: 02c_river.js)
  FP.formal = new Set(); FP.shallow = new Set();
  for (const Wt of [FP.basin, ...FP.pools]) fpRaster(Wt, k => FP.formal.add(k));
  for (const Wt of [FP.lake, FP.round, FP.lagoon, FP.flamingo]) fpRaster(Wt, k => FP.shallow.add(k));
  FP.overWater.forEach(k => FP.shallow.add(k));
};
// whether a point is open ground (lawn, water, plaza, fairway): the scattered park trees keep off it
FP.openAt = function (x, y) {
  if (!FP.ready || !FP.inPark(x, y, 40)) return false;
  for (const P of FP.open) if (fpInside(P, x, y)) return true;
  for (const G of FP.GOLF) if (fpInside(G.poly, x, y)) {
    // (on a golf course only between the holes: the fairways and greens stay clear)
    for (const [a, b] of G.holes) if (segDist(x, y, a[0], a[1], b[0], b[1])[0] < 70) return true;
    return hash2(x * 0.01, y * 0.01) > 0.35;
  }
  return false;
};
// the buildings, placed with the city's landmarks (each in its exact spot, square to the park's lines)
FP.place = function (W, H) {
  if (!FP.ready) return;
  const A = { n: Math.PI, s: 0, e: -Math.PI / 2, w: Math.PI / 2 };
  FP.B = [];
  for (const D of FP.BLD) {
    const a = A[D.f], ca = Math.cos(a), sa = Math.sin(a);
    const b = H.addB({ x: D.x, y: D.y, hw: D.w / 2, hd: D.d / 2, a, ca, sa, kind: 'lm' }, { lm: D.t, name: D.name, H: D.H, wall: D.wall, roof: D.roof, front: [-sa, ca], fp: true, fit: 1 });
    FP.B.push(b);
    if (D.star) H.mark(b, D.name);
  }
};
// after the trees and lamps: the groves and woods, benches, the zoo's fence and the basin's rim as walls, the
// car parks' bays, the lamps' and fountains' light at night
FP.after = function (W, tiles) {
  if (!FP.ready) return;
  const addTree = (x, y, pine, r0) => {
    const k = Math.floor(y / T) * MAP + Math.floor(x / T), t0 = tiles[k];
    if (t0 !== GRASS && t0 !== PARK) return;
    for (const P of FP.water) if (fpInside(P, x, y)) return;
    const r = r0 || (pine ? 17 + hash2(x, y) * 6 : 22 + hash2(y, x) * 12);
    const t = pine ? { x, y, r, h: 95 + hash2(x, y * 2) * 50, v: 7, kind: 'pine', tr: 6 } : { x, y, r, h: r * (2.1 + hash2(x * 2, y) * 0.5), v: hash2(x, y) < 0.3 ? 4 + Math.floor(hash2(y, x) * 3) : Math.floor(hash2(y * 3, x) * 4), kind: 'oak', tr: 9 };
    W.trees.push(t);
    let a = W.tGrid.get(k); if (!a) W.tGrid.set(k, a = []); a.push(t);
  };
  // Kennedy Forest: close woods of oaks and pines either side of its trail
  for (const [x0, y0, x1, y1] of FP.WOODS) for (let y = y0 + 20; y < y1; y += 46) for (let x = x0 + 20; x < x1; x += 46) addTree(x + (hash2(x, y) - 0.5) * 30, y + (hash2(y, x) - 0.5) * 30, hash2(x * 3, y) < 0.3);
  for (const [cx, cy, r, n, pine] of FP.GROVES) for (let k = 0; k < n; k++) { const an = hash2(cx + k, cy) * TAU, d = Math.sqrt(hash2(cy, cx + k * 7)) * r; addTree(cx + Math.cos(an) * d, cy + Math.sin(an) * d, hash2(k, cx) < pine); }
  // willows (small round oaks) along the lagoon and round the lakes, a tree every so often on the bank
  // more trees over the open parkland (the real park is half wooded), kept off the lawns, paths, water and
  // buildings and a little apart from each other
  {
    const [X0, Y0, X1, Y1] = FP.Z, near = (x, y, r) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const L = W.tGrid.get((Math.floor(y / T) + dy) * MAP + Math.floor(x / T) + dx); if (L && L.some(t => Math.hypot(t.x - x, t.y - y) < r)) return true; } return false; };
    for (let y = Y0 + 30; y < Y1 - 30; y += 52) for (let x = X0 + 30; x < X1 - 30; x += 52) {
      const tx = x + (hash2(x, y) - 0.5) * 36, ty = y + (hash2(y, x) - 0.5) * 36;
      if (hash2(tx * 0.3, ty * 0.7) < 0.42 || FP.openAt(tx, ty) || near(tx, ty, 40)) continue;
      let clear = true; for (let dy = -1; dy <= 1 && clear; dy++) for (let dx = -1; dx <= 1; dx++) { const q = tiles[(Math.floor(ty / T) + dy) * MAP + Math.floor(tx / T) + dx]; if (q !== GRASS && q !== PARK) { clear = false; break; } }
      if (clear) addTree(tx, ty, hash2(tx, ty * 3) < 0.15);
    }
    // the park's drives lined with trees either side, as the real ones are
    for (const e of W.edges) if (e.park) for (const sd of [-1, 1]) { const Q = offsetPoly(e.pts, sd * (e.w / 2 + 34)); for (let i = 0; i < Q.length; i += 2) { const [x, y] = Q[i]; if (FP.inPark(x, y) && !FP.openAt(x, y) && !near(x, y, 38)) addTree(x, y, false, 20 + hash2(x, y) * 6); } }
  }
  for (const p of [fpGrow(FP.lake, 80), fpCircle(FP.ROUND[0], FP.ROUND[1], FP.ROUND[2] + 85, 20), offsetPoly(FP.lagoonLine, -88), offsetPoly(FP.lagoonLine, 90)]) for (let i = 0; i < p.length; i += 7) if (hash2(p[i][0], p[i][1]) < 0.7) addTree(p[i][0], p[i][1], false, 18 + hash2(i, p[i][0]) * 6);
  // the benches: along the paths (every so far, either side in turn, facing the path), and round the water
  // facing it; every one in world.benches for people to sit on
  W.benches = W.benches || [];
  FP.benches = [];
  const bench = (x, y, face) => {
    const k = Math.floor(y / T) * MAP + Math.floor(x / T);
    if (FP.water.some(P => fpInside(P, x, y)) || FP.benches.some(b => Math.abs(b.x - x) < 40 && Math.abs(b.y - y) < 40)) return;
    for (const b of FP.B) { const dx = x - b.x, dy = y - b.y; if (Math.abs(dx * b.ca + dy * b.sa) < b.hw + 12 && Math.abs(-dx * b.sa + dy * b.ca) < b.hd + 12) return; }
    void k;
    // (a: its turn as built, its back to the side it does not face; face: the way a person sitting on it looks)
    const b = { x, y, a: face - Math.PI / 2, face }; FP.benches.push(b); W.benches.push(b);
  };
  for (const p of FP.paths) {
    if (p.kind === 'cart' || p.kind === 'trail') continue;
    const every = p.kind === 'dual' ? 230 : 160;
    let s = 60, side = 1;
    for (let i = 1; i < p.pts.length; i++) {
      const a = p.pts[i - 1], q = p.pts[i], l = Math.hypot(q[0] - a[0], q[1] - a[1]);
      s += l;
      if (s < every) continue;
      s = 0; side = -side;
      const tx = (q[0] - a[0]) / (l || 1), ty = (q[1] - a[1]) / (l || 1), nx = -ty * side, ny = tx * side, o = p.w / 2 + 12;
      bench(q[0] + nx * o, q[1] + ny * o, Math.atan2(-ny, -nx));
    }
  }
  for (const [x0, y0, x1, y1] of [FP.BASIN]) for (let x = x0 + 60; x < x1 - 40; x += 120) { bench(x, y0 - 36, Math.PI / 2); bench(x, y1 + 36, -Math.PI / 2); }
  // the picnic tables (benches both sides: people sit there too)
  for (const [x, y, a] of FP.PICNIC) for (const sd of [-1, 1]) { const b = { x: x - Math.sin(a) * sd * 10, y: y + Math.cos(a) * sd * 10, a: a + (sd > 0 ? Math.PI : 0), face: a + (sd > 0 ? -Math.PI / 2 : Math.PI / 2) }; W.benches.push(b); }
  // the lamps along the main paths: [x, y] (drawn by FP.build3d; their light on the ground at night)
  FP.lamps = [];
  for (const p of FP.paths) {
    if (p.kind === 'cart' || p.kind === 'trail' || p.kind === 'zoo') continue;
    let s = 0, side = 1;
    for (let i = 1; i < p.pts.length; i++) {
      const a = p.pts[i - 1], q = p.pts[i], l = Math.hypot(q[0] - a[0], q[1] - a[1]);
      s += l; if (s < 190) continue; s = 0; side = -side;
      const tx = (q[0] - a[0]) / (l || 1), ty = (q[1] - a[1]) / (l || 1), x = q[0] - ty * side * (p.w / 2 + 6), y = q[1] + tx * side * (p.w / 2 + 6);
      if (FP.water.some(P => fpInside(P, x, y)) || FP.lamps.some(m => Math.abs(m[0] - x) < 70 && Math.abs(m[1] - y) < 70)) continue;
      FP.lamps.push([x, y]); W.spills.push({ x, y, r: 64, c: [1.0, 0.84, 0.6], a: 0.5 });
    }
  }
  // the fountains and the basin, lit at night; the boathouse's dock and the rink
  W.spills.push({ x: 22800, y: 16620, r: 260, c: [0.75, 0.88, 1.0], a: 0.6 }, { x: 25300, y: 15830, r: 220, c: [0.9, 0.95, 1.0], a: 0.7 }, { x: 22200, y: 15990, r: 240, c: [1.0, 0.85, 0.6], a: 0.5 });
  // the zoo's fence (iron, with the gate in the gate building), the basin's rim and the reflecting pools' edges:
  // solid, low; the statues' pedestals and the bridges' parapets
  const wall = (pts, h, r, kind) => { for (let i = 0; i + 1 < pts.length; i++) W.walls.push([pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 0, h, r, kind || 'fence']); };
  FP.zooFence = [[22760, 17290], [22330, 17290], [22330, 17595], [23470, 17595], [23470, 17290], [23040, 17290]];
  wall(FP.zooFence, 22, 2);
  const [bx0, by0, bx1, by1] = FP.BASIN; wall([[bx0, by0], [bx1, by0], [bx1, by1], [bx0, by1], [bx0, by0]], 5, 4, 'pier');
  for (const [x0, y0, x1, y1] of FP.POOLS) wall([[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]], 4, 3, 'pier');
  for (const [x, y] of FP.STATUES) W.walls.push([x, y, x + 0.01, y, 0, 40, 9, 'pier']);
  for (const c of FP.culverts) for (const sd of [-1, 1]) W.walls.push([c.x + sd * c.off, c.y0, c.x + sd * c.off, c.y1, 0, 9, 2.5, 'pier']);
  for (const b of FP.bridges) { const L = offsetPoly(b.pts, -b.w / 2), R2 = offsetPoly(b.pts, b.w / 2); wall(L, 8, 1.5, 'pier'); wall(R2, 8, 1.5, 'pier'); }
  // the car parks' bays
  for (const [x0, y0, x1, y1] of FP.LOTS) {
    W.lots.push({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, hw: (x1 - x0) / 2, hd: (y1 - y0) / 2, a: x1 - x0 > y1 - y0 ? 0 : Math.PI / 2, type: 'park' });
    if (x1 - x0 < y1 - y0) for (let y = y0 + 20; y < y1 - 10; y += 32) for (const x of [x0 + 24, x1 - 24]) if (hash2(x, y) < 0.55) W.parkSlots.push({ x, y, a: x < (x0 + x1) / 2 ? 0 : Math.PI });
  }
  // (the drives' and park roads' junctions keep their lights; no bus stops: the roads here have no sidewalk)
};

// ---------------------------------------------------------------- the buildings ----------------------------------------------------------------
// Each is drawn round its footprint with the landmarks' kit (08e_stl_kit.js), front (+z) toward the way it faces.
// Scale about 2.2 units to a real foot: a door 18 tall, a floor 26.
CIVIC.SL.muny = CIVIC.textSign('THE MUNY', { bg: '#a3192e', fg: '#ffffff', size: 76, font: 'Georgia, serif', weight: 700 });
CIVIC.SL.boathouse = CIVIC.textSign('THE BOATHOUSE', { bg: '#2f4f3a', fg: '#f2e6c8', size: 62, font: 'Georgia, serif', weight: 700 });
CIVIC.SL.zoo = CIVIC.textSign('SAINT LOUIS ZOO', { bg: '#1e5a32', fg: '#f6e7a8', size: 62, font: 'Georgia, serif', weight: 700 });
CIVIC.SL.steinberg = CIVIC.textSign('STEINBERG SKATING RINK', { bg: '#1d3c78', fg: '#ffffff', size: 54 });
CIVIC.SL.visitor = CIVIC.textSign('FOREST PARK\nVISITOR CENTER', { bg: '#3b5a2c', fg: '#f6efd8', size: 50 });
CIVIC.SL.jewel = CIVIC.textSign('THE JEWEL BOX', { bg: '#20352c', fg: '#e8f0e0', size: 64, font: 'Georgia, serif', weight: 700 });
CIVIC.SL.golf = CIVIC.textSign('FOREST PARK GOLF', { bg: '#20462c', fg: '#ffffff', size: 58 });
CIVIC.SL.mohist = CIVIC.textSign('MISSOURI HISTORY MUSEUM', { bg: '#2a2a2c', fg: '#f2ead8', size: 54, font: 'Georgia, serif', weight: 700 });
CIVIC.SL.fpark = CIVIC.textSign('FOREST PARK', { bg: '#5a3e2a', fg: '#f6efd8', size: 70, font: 'Georgia, serif', weight: 700 });

// The Muny: the country's biggest outdoor theatre (11,000 seats). Its seats fall away in a fan of green rows from
// the entrance colonnade at the front down to the stage at the back, the great proscenium and the stage house
// behind it, the two old oaks that grow either side of the stage, and the light towers over the seats
STL.fp_muny = K => {
  const { hw, hd } = K, stone = K.col, green = [52, 104, 70], dark = [70, 74, 78], red = [163, 25, 46];
  const zs = -hd * 0.32, zf = hd - 44, rows = 16;
  // the stage: its deck, the orchestra pit, the proscenium frame and the stage house behind
  K.box(-hw * 0.46, 0, -hd + 10, hw * 0.46, 10, zs, [120, 96, 70]);
  K.box(-hw * 0.3, 0, zs, hw * 0.3, 3, zs + 18, [40, 40, 44]);
  K.prism(K.rect(hw * 0.5, hd * 0.16, 0, -hd + hd * 0.16 + 4), 0, 132, [196, 190, 176], FACADE.plain, [120, 120, 116]);
  for (const s of [-1, 1]) K.box(s * hw * 0.38 - 12, 0, zs - 8, s * hw * 0.38 + 12, 104, zs + 2, stone);
  K.box(-hw * 0.38 - 12, 92, zs - 8, hw * 0.38 + 12, 110, zs + 2, stone);
  K.box(-hw * 0.36, 10, zs - 6, hw * 0.36, 92, zs - 5, [150, 40, 50]);
  // the two oaks either side of the stage
  for (const s of [-1, 1]) { K.cyl(s * hw * 0.52, 0, zs - 10, 5, 70, [96, 76, 56], 8); for (const [dx, dy, dz, r] of [[0, 96, 0, 34], [16, 84, 10, 26], [-14, 82, -8, 24], [6, 110, -4, 22]]) K.L.ball(...K.P(s * hw * 0.52 + dx, dy, zs - 10 + dz), r, r * 0.8, r, [66, 112, 58], 0); }
  // the seats: rows in a widening fan, rising toward the front, aisles cut through them
  for (let k = 0; k < rows; k++) {
    const t0 = k / rows, t1 = (k + 1) / rows, z0 = zs + 26 + (zf - zs - 26) * t0, z1 = zs + 26 + (zf - zs - 26) * t1, y = 2 + 36 * t1, w = hw * (0.5 + 0.44 * t1);
    K.box(-w, 0, z0, w, y, z1, [150, 146, 138], 0, 'b');
    for (const [x0, x1] of [[-w + 4, -w * 0.36], [-w * 0.3, w * 0.3], [w * 0.36, w - 4]]) K.box(x0, y, z0 + 2, x1, y + 3, z1 - 1, green);
  }
  // the light towers either side, lit
  for (const s of [-1, 1]) { const x = s * hw * 0.9, z = zs + (zf - zs) * 0.55; for (const [i, j] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) K.box(x + i - 0.8, 0, z + j - 0.8, x + i + 0.8, 120, z + j + 0.8, dark); for (let y = 20; y < 120; y += 20) K.box(x - 3.5, y, z - 3.5, x + 3.5, y + 1, z + 3.5, dark); K.glow(x - 6, 120, z - 6, x + 6, 128, z + 6, [255, 244, 210], true); }
  // the entrance colonnade along the front: arches under a tiled roof, the name over the middle
  const cz0 = zf, cz1 = hd;
  K.prism(K.rect(hw, (cz1 - cz0) / 2, 0, (cz0 + cz1) / 2), 0, 34, stone, FACADE.plain, stone);
  K.pyramid(K.rect(hw + 3, (cz1 - cz0) / 2 + 3, 0, (cz0 + cz1) / 2), 34, 10, [168, 76, 58]);
  for (let k = 0; k < 13; k++) { const x = -hw + 20 + k * (2 * hw - 40) / 12; K.panel('front', x, 0, 18, 22, cz1, [60, 50, 42], 0, true); }
  K.box(-60, 30, cz1 - 2, 60, 58, cz1 + 2, stone);
  CIV.sign(K, CIVIC.SL.muny, 'front', cz1 + 2, 0, 44, 100, 25, 0.2);
  for (const s of [-1, 1]) CIV.flag(K, s * 80, cz1 + 14, 70);
};

// The Boathouse on Post-Dispatch Lake: a long red-brick house under a deep hipped roof, its lake side opening onto
// a wide deck over the water where the paddle boats tie up
STL.fp_boathouse = K => {
  const { hw, hd, H } = K, brick = K.col, trim = [232, 224, 204], roofC = K.roof, wood = [140, 104, 72];
  const b = K.rect(hw, hd * 0.8, 0, -hd * 0.2);
  K.prism(b, 0, H - 8, brick, FACADE.plain, roofC);
  K.band(b, 0, 4, 0.6, [170, 160, 140]); K.band(b, H - 12, 4, 1.2, trim);
  STL_CV.hip(K, -hw - 10, hw + 10, -hd - 6, hd * 0.6 + 14, H - 8, 30, roofC);
  for (let k = 0; k < 7; k++) { const x = -hw + 22 + k * (2 * hw - 44) / 6; K.panel('front', x, 0, 20, 26, hd * 0.6, [70, 84, 96], 3, true); K.panel('back', -x, 6, 14, 16, -hd, [70, 84, 96], 3); }
  // the deck over the lake, on posts, with a rail
  K.box(-hw * 0.9, 3, hd * 0.6, hw * 0.9, 5, hd + 40, wood);
  for (let k = 0; k <= 10; k++) { const x = -hw * 0.9 + k * hw * 0.18; K.box(x - 1, -4, hd + 38, x + 1, 13, hd + 40, wood); }
  K.box(-hw * 0.9, 12, hd + 39, hw * 0.9, 13.5, hd + 40.5, trim);
  for (const s of [-1, 1]) K.box(s * hw * 0.9 - 1, 5, hd * 0.6, s * hw * 0.9 + 1, 13.5, hd + 40, trim);
  // dormers and the name board under the eaves
  for (const x of [-hw * 0.5, hw * 0.5]) STL_CV.dormer(K, x, hd * 0.6 + 4, H + 2, 16, 12, brick, roofC, true);
  CIV.sign(K, CIVIC.SL.boathouse, 'front', hd * 0.6 + 0.5, 0, H - 4, 80, 20, 0.6);
  K.cyl(hw * 0.75, H + 10, -hd * 0.2, 4, 16, [150, 70, 54], 8);
};

// The World's Fair Pavilion on Government Hill (1909, paid for by the 1904 World's Fair's profits): an open hall
// of arches round a big red-tiled hip roof, a lower arcade round it, two little towers either side of the front
// and a terrace with steps
STL.fp_pavilion = K => {
  const { hw, hd, H } = K, stucco = K.col, tile = K.roof, stone = [196, 186, 166];
  K.prism(K.rect(hw, hd), 0, 6, stone, 0, [214, 206, 190]);
  for (let k = 0; k < 4; k++) K.box(-hw * 0.3 + k * 4, 0, hd, hw * 0.3 - k * 4, 6 - k * 1.5, hd + 6 + k * 4, stone);
  // the outer arcade: piers all round carrying a band, under a lean-to roof
  const ox = hw - 6, oz = hd - 6;
  for (let x = -ox; x <= ox + 0.1; x += ox / 6) for (const z of [-oz, oz]) K.box(x - 3, 6, z - 3, x + 3, 30, z + 3, stucco);
  for (let z = -oz; z <= oz + 0.1; z += oz / 4) for (const x of [-ox, ox]) K.box(x - 3, 6, z - 3, x + 3, 30, z + 3, stucco);
  K.band(K.rect(ox, oz), 30, 6, 2, stucco);
  K.loft(K.rect(ox + 5, oz + 5), 36, K.rect(ox * 0.72, oz * 0.6), 44, tile);
  // the hall in the middle, higher, open arches all round, its big hip roof
  const ix = ox * 0.72, iz = oz * 0.6;
  for (let x = -ix; x <= ix + 0.1; x += ix / 3) for (const z of [-iz, iz]) K.box(x - 3.5, 6, z - 3.5, x + 3.5, H, z + 3.5, stucco);
  for (const x of [-ix, ix]) for (const z of [-iz / 3, iz / 3]) K.box(x - 3.5, 6, z - 3.5, x + 3.5, H, z + 3.5, stucco);
  K.band(K.rect(ix, iz), H - 6, 6, 2, stucco);
  K.box(-ix + 2, H - 7, -iz + 2, ix - 2, H - 6.5, iz - 2, [120, 92, 70], 0, 'tnsew');
  STL_CV.hip(K, -ix - 6, ix + 6, -iz - 6, iz + 6, H, 34, tile);
  // the two towers at the front corners of the hall, each with a little pyramid roof
  for (const s of [-1, 1]) { const x = s * (ix + 4), z = iz + 4; K.prism(K.rect(10, 10, x, z), 6, H + 24, stucco, FACADE.plain, stucco); K.pyramid(K.rect(12, 12, x, z), H + 24, 16, tile); K.panel('front', x, H + 6, 6, 12, z + 10, [60, 50, 42], 0, true); }
  // a lamp in each arch, lit at night
  for (let x = -ix + ix / 3; x < ix; x += ix * 2 / 3) K.glow(x - 1.5, H - 14, -1.5, x + 1.5, H - 10, 1.5, [255, 230, 180]);
};

// The Dennis and Judith Jones Visitor and Education Center: the 1892 streetcar pavilion, buff stone with wide
// eaves on brackets, a clock in its front gable, glass doors and a café terrace
STL.fp_visitor = K => {
  const { hw, hd, H } = K, stone = K.col, roofC = K.roof, glass = [96, 124, 140];
  const b = K.rect(hw * 0.92, hd * 0.8);
  K.prism(b, 0, H - 6, stone, FACADE.plain, roofC);
  K.band(b, 0, 5, 0.8, K.shade(stone, 0.85)); K.band(b, H - 10, 4, 1, K.shade(stone, 1.08));
  for (let k = 0; k < 6; k++) { const x = -hw * 0.8 + k * hw * 0.32; K.panel('front', x, 4, 18, 22, hd * 0.8, glass, 3, true); K.panel('back', -x, 4, 18, 22, -hd * 0.8, glass, 3, true); }
  STL_CV.hip(K, -hw - 4, hw + 4, -hd - 4, hd + 4, H - 6, 26, roofC);
  STL_CV.gable(K, -32, 32, hd * 0.3, hd + 8, H - 6, 30, roofC, 'z');
  STL_CV.tri(K, [-30, H - 6, hd + 6], [30, H - 6, hd + 6], [0, H + 22, hd + 6], [0, 0, 1], stone);
  STL_CV.clock(K, 'front', 0, H + 4, 7, hd + 6);
  for (let k = 0; k < 9; k++) { const x = -hw + 10 + k * (2 * hw - 20) / 8; K.box(x - 1.5, H - 12, hd * 0.8, x + 1.5, H - 6, hd + 4, [110, 90, 70]); }
  CIV.sign(K, CIVIC.SL.visitor, 'front', hd * 0.8 + 0.4, hw * 0.55, H - 16, 52, 13, 0.3);
  // the café terrace under umbrellas at one end
  for (let k = 0; k < 3; k++) { const x = -hw * 0.6 + k * 30, z = hd + 22; K.cyl(x, 0, z, 0.8, 16, [80, 80, 80], 6); K.cone(x, 16, z, 13, 5, k % 2 ? [200, 60, 50] : [236, 230, 210], 8); K.cyl(x, 0, z, 6, 6, [90, 90, 92], 8); }
};

// Steinberg Skating Rink: an open-air rink (the ice, its boards, the floodlights at its corners) with the low
// warming house along its back under a shallow curved roof
STL.fp_steinberg = K => {
  const { hw, hd, H } = K, ice = [222, 236, 246], boards = [240, 240, 236], blue = [29, 60, 120];
  const rx = hw * 0.8, rz0 = -hd * 0.25, rz1 = hd - 20;
  K.box(-hw, 0, -hd, hw, 1, hd, [190, 188, 182]);
  K.box(-rx, 1, rz0, rx, 2.5, rz1, ice);
  K.box(-rx * 0.995, 2.5, (rz0 + rz1) / 2 - 1, rx * 0.995, 2.7, (rz0 + rz1) / 2 + 1, [200, 40, 50]);
  for (const [a, b2, c, d] of [[-rx - 2, rz0 - 2, rx + 2, rz0], [-rx - 2, rz1, rx + 2, rz1 + 2], [-rx - 2, rz0, -rx, rz1], [rx, rz0, rx + 2, rz1]]) { K.box(a, 1, b2, c, 9, d, boards); K.box(a, 9, b2, c, 10, d, blue); }
  // the warming house: a long low hall, glass along its front, a curved roof
  const hz0 = -hd + 4, hz1 = rz0 - 14;
  K.prism(K.rect(hw * 0.9, (hz1 - hz0) / 2, 0, (hz0 + hz1) / 2), 0, H - 10, [214, 208, 196], FACADE.plain, [120, 120, 116]);
  for (let k = 0; k < 10; k++) K.panel('front', -hw * 0.8 + k * hw * 0.178, 3, 26, 20, hz1, [96, 130, 150], 3);
  const prof = [0, 0.55, 0.88, 1, 0.88, 0.55, 0];
  for (let k = 0; k + 1 < prof.length; k++) { const z0 = hz0 - 4 + (hz1 - hz0 + 8) * k / (prof.length - 1), z1 = hz0 - 4 + (hz1 - hz0 + 8) * (k + 1) / (prof.length - 1); CIV.quad(K, [-hw * 0.92, H - 10 + prof[k] * 14, z0], [hw * 0.92, H - 10 + prof[k] * 14, z0], [hw * 0.92, H - 10 + prof[k + 1] * 14, z1], [-hw * 0.92, H - 10 + prof[k + 1] * 14, z1], K.roof, [0, 1, 0]); }
  CIV.sign(K, CIVIC.SL.steinberg, 'front', hz1, 0, H - 4, 120, 30, 0.8);
  // the floodlight poles at the rink's corners, and strings of lights over the ice
  for (const [i, j] of [[-1, rz0], [1, rz0], [-1, rz1], [1, rz1]]) { K.cyl(i * (rx + 8), 0, j, 1.4, 70, [80, 84, 90], 8); K.glow(i * (rx + 8) - 5, 70, j - 3, i * (rx + 8) + 5, 76, j + 3, [255, 250, 236], true); }
  for (let k = 0; k <= 8; k++) { const x = -rx + k * rx / 4; K.seg(x, rz0, x, rz1, 0.3, 39.5, 40, [255, 236, 170]); for (let z = rz0 + 10; z < rz1; z += 24) K.glow(x - 0.8, 38.5, z - 0.8, x + 0.8, 40, z + 0.8, [255, 236, 170], true); }
  // a few skaters out on the ice (still figures, in winter coats)
  for (let k = 0; k < 9; k++) { const x = -rx * 0.8 + hash2(k, 3) * rx * 1.6, z = rz0 + 12 + hash2(3, k) * (rz1 - rz0 - 24), c = [[200, 60, 60], [60, 90, 170], [230, 200, 60], [60, 140, 90]][k % 4]; K.cyl(x, 2.5, z, 2.6, 11, c, 6); K.L.ball(...K.P(x, 16, z), 2.4, 2.6, 2.4, [214, 170, 140], 0); }
};

// The Jewel Box (1936): William C.E. Becker's Art Deco glass house, five flat-roofed tiers of glass stepping up to
// the middle, slim green steel frames, a stone base; its glass glows at night with the lights inside
STL.fp_jewelbox = K => {
  const { hw, hd, H } = K, frame = [58, 84, 70], stone = [150, 142, 128], glass = [132, 168, 150];
  K.prism(K.rect(hw, hd), 0, 6, stone, 0, K.shade(stone, 0.9));
  K.band(K.rect(hw, hd), 5, 1.2, 0.8, K.shade(stone, 1.1));
  const tiers = [[1.0, 0.36, 1.0], [0.82, 0.52, 0.92], [0.64, 0.68, 0.84], [0.46, 0.84, 0.76], [0.28, 1.0, 0.68]];
  for (const [fx, fy, fz] of tiers) {
    const x = hw * fx - 4, z = hd * fz - 4, y = H * fy;
    // (the glass, mat 2: lit from inside at night, a pale green by day)
    for (const [face, p, len] of [['front', z, x], ['back', -z, x], ['right', x, z], ['left', -x, z]]) {
      const n = Math.max(2, Math.round(len * 2 / 10));
      K.panel(face, 0, 6, len * 2, y - 6, p, glass, 2);
      for (let k = 0; k <= n; k++) { const u = -len + 2 * len * k / n, q = face === 'front' || face === 'back' ? [face === 'back' ? -u : u, p] : [p, face === 'right' ? -u : u]; K.box(q[0] - 0.8, 6, q[1] - 0.8, q[0] + 0.8, y, q[1] + 0.8, frame); }
    }
    K.box(-x - 1.5, y, -z - 1.5, x + 1.5, y + 3, z + 1.5, frame);
    for (let yy = 6 + (y - 6) / 3; yy < y - 2; yy += (y - 6) / 3) K.band(K.rect(x, z), yy, 0.8, 0.5, frame);
  }
  // the entrance porch in stone, with the name over it
  K.prism(K.rect(26, 10, 0, hd + 6), 0, 34, stone, FACADE.plain, K.shade(stone, 0.9));
  K.panel('front', 0, 0, 16, 24, hd + 16, [60, 70, 66], 3);
  CIV.sign(K, CIVIC.SL.jewel, 'front', hd + 16, 0, 29, 46, 11, 0.2);
};

// The 1904 Flight Cage, built for the World's Fair: a long walk-through aviary, its steel hoops carrying the mesh
// in a great half-round vault, trees and a pond inside
STL.fp_flightcage = K => {
  const { hw, hd, H } = K, steel = [50, 62, 56], mesh = [86, 100, 94];
  K.box(-hw, 0, -hd, hw, 4, hd, [150, 140, 120]);
  const n = 12, prof = k => [Math.cos(Math.PI * k / n) * hd, 4 + Math.sin(Math.PI * k / n) * (H - 4)];
  // the hoops every so far along it, and the wires between them
  for (let x = -hw + 4; x <= hw - 3; x += 22) for (let k = 0; k < n; k++) { const [z0, y0] = prof(k), [z1, y1] = prof(k + 1); K.strut([x, y0, z0], [x, y1, z1], 0.9, steel); }
  for (let k = 0; k <= n; k++) { const [z, y] = prof(k); K.seg(-hw + 4, z, hw - 3, z, 0.4, y - 0.4, y + 0.4, mesh); }
  // the ends: a ring of the same hoop with a door
  for (const x of [-hw + 4, hw - 3]) for (let z = -hd + 10; z < hd; z += 14) { const y = 4 + Math.sqrt(Math.max(0, 1 - (z / hd) * (z / hd))) * (H - 4); K.box(x - 0.4, 4, z - 0.4, x + 0.4, y, z + 0.4, mesh); }
  // inside: trees and a pond
  for (let k = 0; k < 6; k++) { const x = -hw * 0.8 + k * hw * 0.32, z = (hash2(k, 9) - 0.5) * hd * 0.8; K.cyl(x, 4, z, 2.5, 30, [96, 76, 56], 6); K.L.ball(...K.P(x, 50 + hash2(9, k) * 20, z), 24, 20, 24, [70, 118, 60], 0); }
  K.box(-hw * 0.3, 4, -hd * 0.3, hw * 0.3, 4.6, hd * 0.2, [70, 130, 150]);
};

// Bear Bluffs (the 1920s bear pits): cliffs of cast rock, ledges and dens behind a moat, and the bears
STL.fp_bears = K => {
  const { hw, hd, H } = K, rock = K.col, dark = K.shade(rock, 0.75);
  K.box(-hw, 0, hd - 30, hw, 1, hd - 10, [80, 120, 130]);
  for (let k = 0; k < 22; k++) {
    const x = -hw + 10 + hash2(k, 1) * (2 * hw - 20), z = -hd + 6 + hash2(1, k) * (hd * 1.3), w = 14 + hash2(k, 2) * 24, d = 12 + hash2(2, k) * 20, h = 8 + hash2(k, 5) * (H - 8) * (1 - (z + hd) / (2.4 * hd));
    K.box(x - w, 0, z - d, x + w, h, z + d, k % 3 ? rock : dark);
  }
  K.box(-hw, 0, -hd, hw, H, -hd + 10, dark);
  for (let k = 0; k < 4; k++) K.panel('front', -hw * 0.7 + k * hw * 0.46, 0, 16, 14, -hd + 10, [30, 26, 22], 0, true);
  // two bears and a cub
  for (const [x, z, s] of [[-hw * 0.3, hd * 0.3, 1], [hw * 0.25, hd * 0.1, 1], [hw * 0.35, hd * 0.25, 0.6]]) { K.L.ball(...K.P(x, 8 * s, z), 12 * s, 7 * s, 7 * s, [86, 58, 38], 0); K.L.ball(...K.P(x + 12 * s, 11 * s, z), 4.5 * s, 4.5 * s, 4.5 * s, [86, 58, 38], 0); for (const [i, j] of [[-6, -4], [6, -4], [-6, 4], [6, 4]]) K.cyl(x + i * s, 0, z + j * s, 2 * s, 5 * s, [70, 46, 30], 6); CIV.up(K, 16); }
};

// the golf course's clubhouse: white siding, a green hip roof, a porch on posts, the course's sign
STL.fp_golfclub = K => {
  const { hw, hd, H } = K, white = K.col, green = K.roof;
  K.prism(K.rect(hw * 0.9, hd * 0.75, 0, -hd * 0.2), 0, H - 10, white, FACADE.house, green);
  for (let y = 3; y < H - 10; y += 3) K.box(-hw * 0.9 - 0.2, y, hd * 0.55 - 0.2, hw * 0.9 + 0.2, y + 0.4, hd * 0.55 + 0.3, K.shade(white, 0.93));
  STL_CV.hip(K, -hw - 2, hw + 2, -hd - 2, hd + 2, H - 10, 20, green);
  for (let k = 0; k < 6; k++) K.box(-hw * 0.85 + k * hw * 0.34 - 1.2, 0, hd - 2, -hw * 0.85 + k * hw * 0.34 + 1.2, H - 10, hd, white);
  K.panel('front', 0, 0, 12, 20, hd * 0.55, [60, 70, 66], 3);
  CIV.sign(K, CIVIC.SL.golf, 'front', hd * 0.55, -hw * 0.45, H - 16, 44, 11, 0.3);
};

// ---------------------------------------------------------------- the ground (baked into the ground texture) ----------------------------------------------------------------
const FPC = { lawn: '#5f9e4c', hill: '#6aa955', rough: '#5a9648', fair: '#79b85e', green: '#8fd06a', tee: '#82c262', sand: '#e2d3a2', woods: '#4c7d3e', shore: '#b9ad8c',
  water: '#3f8aa0', coping: '#d8d0bc', plaza: '#d3cbb8', paved: '#cfc8b6', dual: '#97958d', trail: '#a08868', cart: '#c4ba9c', zoo: '#d8cdb5', zooGround: '#a7a072' };
FP.paint = function (g) {
  if (!FP.ready) return;
  const [X0, Y0, X1, Y1] = FP.Z;
  if (!rectVis(X0, Y0, X1 - X0, Y1 - Y0)) return;
  const poly = (P, col) => { g.fillStyle = col; g.beginPath(); P.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.closePath(); g.fill(); };
  const line = (P, w, col, closed) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); P.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); if (closed) g.closePath(); g.stroke(); };
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  // the lawns, mown in wide stripes; Art Hill a brighter green
  g.fillStyle = FPC.lawn; g.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
  if (!BK.coarse) { g.fillStyle = 'rgba(255,255,230,0.05)'; for (let x = X0; x < X1; x += 90) g.fillRect(x, Y0, 45, Y1 - Y0); }
  poly(fpRect(22480, 16440, 23120, 16870), FPC.hill);
  if (!BK.coarse) { g.fillStyle = 'rgba(255,255,230,0.08)'; for (let y = 16760; y < 16860; y += 24) g.fillRect(22480, y, 640, 12); }
  for (const [x0, y0, x1, y1] of FP.WOODS) { poly(fpRect(x0, y0, x1, y1), FPC.woods); if (!BK.coarse) for (let k = 0; k < 300; k++) { g.fillStyle = k % 2 ? 'rgba(90,70,40,0.25)' : 'rgba(30,60,25,0.3)'; g.fillRect(x0 + hash2(k, 1) * (x1 - x0), y0 + hash2(1, k) * (y1 - y0), 6, 6); } }
  // the golf courses: rough, then the fairways, tees, greens and bunkers of each hole
  for (const G of FP.GOLF) {
    poly(G.poly, FPC.rough);
    for (const [a, b] of G.holes) {
      line([a, b], 66, FPC.fair);
      if (!BK.coarse) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); g.save(); g.translate(a[0], a[1]); g.rotate(Math.atan2(b[1] - a[1], b[0] - a[0])); g.fillStyle = 'rgba(255,255,230,0.08)'; for (let x = 0; x < l; x += 30) g.fillRect(x, -30, 15, 60); g.restore(); }
      g.fillStyle = FPC.tee; g.fillRect(a[0] - 14, a[1] - 10, 28, 20);
      g.fillStyle = FPC.green; g.beginPath(); g.ellipse(b[0], b[1], 34, 28, 0, 0, TAU); g.fill();
      const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
      g.fillStyle = FPC.sand; g.beginPath(); g.ellipse(b[0] - dy / l * 40, b[1] + dx / l * 40, 18, 11, Math.atan2(dy, dx), 0, TAU); g.fill();
      g.beginPath(); g.ellipse(a[0] + dx * 0.55 + dy / l * 36, a[1] + dy * 0.55 - dx / l * 36, 22, 12, Math.atan2(dy, dx), 0, TAU); g.fill();
    }
  }
  // the zoo's ground: sandy yards, the paths drawn below
  poly(fpRect(22340, 17300, 23460, 17585), FPC.zooGround);
  // the water's edges (a stone or gravel shore), the basin's wide stone coping, then the water itself
  for (const P of [FP.lake, FP.round, FP.lagoon, FP.flamingo]) line(P, 16, FPC.shore, true);
  poly(fpRect(FP.BASIN[0] - 14, FP.BASIN[1] - 14, FP.BASIN[2] + 14, FP.BASIN[3] + 14), FPC.coping);
  for (const r of FP.POOLS) poly(fpRect(r[0] - 6, r[1] - 6, r[2] + 6, r[3] + 6), FPC.coping);
  for (const P of FP.water) poly(P, FPC.water);
  poly(FP.island, FPC.lawn);
  // plazas: the Muny's forecourt, the basin's promenade, the Jewel Box's and the History Museum's fronts, the rink's apron
  for (const r of [[21930, 16206, 22470, 16365], [23900, 17236, 24400, 17356], [23810, 15606, 24490, 15680], [23940, 17246, 24360, 17320]]) poly(fpRect(...r), FPC.plaza);
  // the car parks: asphalt with white bays
  for (const [x0, y0, x1, y1] of FP.LOTS) { poly(fpRect(x0, y0, x1, y1), '#55585c'); if (!BK.coarse) { g.strokeStyle = 'rgba(240,240,232,0.75)'; g.lineWidth = 2; g.beginPath(); for (let y = y0 + 4; y < y1; y += 32) for (const x of [x0, x1 - 46]) { g.moveTo(x + 2, y); g.lineTo(x + 46, y); } g.stroke(); } }
  // the paths: a darker edge, then the surface; the dual path with its centre line
  const col = { paved: FPC.paved, dual: FPC.dual, trail: FPC.trail, cart: FPC.cart, zoo: FPC.zoo };
  for (const p of FP.paths) line(p.pts, p.w + 4, 'rgba(60,58,48,0.3)', p.closed);
  for (const p of FP.paths) line(p.pts, p.w, col[p.kind] || FPC.paved, p.closed);
  if (!BK.coarse) { g.setLineDash([10, 12]); for (const p of FP.paths) if (p.kind === 'dual') line(p.pts, 1.4, 'rgba(250,250,240,0.8)', p.closed); g.setLineDash([]); }
  // flower beds round the Jewel Box and the visitor centre
  if (!BK.coarse) for (const [cx, cy, rx, ry] of [[23980, 17330, 60, 14], [24320, 17330, 60, 14], [24790, 15880, 70, 10], [22800, 16465, 40, 10]]) { g.fillStyle = '#5b4632'; g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, TAU); g.fill(); for (let k = 0; k < 60; k++) { g.fillStyle = ['#e0405a', '#f2c230', '#f07a28', '#c060c0', '#ffffff'][k % 5]; g.fillRect(cx + (hash2(k, cx) - 0.5) * rx * 1.7, cy + (hash2(cy, k) - 0.5) * ry * 1.6, 3, 3); } }
  g.restore();
};
// the water, in the ground's water mask (so the ground shader moves its surface)
FP.waterMask = function (m) {
  if (!FP.ready || !rectVis(FP.Z[0], FP.Z[1], FP.Z[2] - FP.Z[0], FP.Z[3] - FP.Z[1])) return;
  for (const P of FP.water) { m.beginPath(); P.forEach((q, i) => (i ? m.lineTo(q[0], q[1]) : m.moveTo(q[0], q[1]))); m.closePath(); m.fill(); }
  m.globalCompositeOperation = 'destination-out'; m.beginPath(); FP.island.forEach((q, i) => (i ? m.lineTo(q[0], q[1]) : m.moveTo(q[0], q[1]))); m.closePath(); m.fill(); m.globalCompositeOperation = 'source-over';
};

// ---------------------------------------------------------------- the 3D: everything that is not a building ----------------------------------------------------------------
// Each piece is built in its own frame (x across, y up, z forward) in a scratch mesh, then turned and moved into
// the city chunk it stands in (appendX). Kit pieces (the zoo gate) use the landmarks' kit on a stand-in building.
const FPM = { stone: [206, 198, 180], gran: [150, 146, 138], bronze: [72, 84, 70], iron: [36, 40, 38], wood: [126, 92, 62], lampGlow: [255, 222, 160] };
FP.build3d = function (mbs, cid, top) {
  if (!FP.ready) return;
  const L = new MeshB(1024);
  const put = (x, y, a, h) => { const k = cid(x, y); appendX(mbs[k], L, x, y, a); top[k] = Math.max(top[k], h || 40); };
  const kit = (x, y, a, hw, hd, H, wall, roof) => { const ca = Math.cos(a), sa = Math.sin(a); return stlKit(L, { x, y, a, ca, sa, hw, hd, H, front: [-sa, ca], wallRGB: hex2rgb(wall), roofRGB: hex2rgb(roof), seed: 0.4 }); };
  // ----- lamps: a black post with an acorn globe, lit at night -----
  for (const [x, y] of FP.lamps) { L.cyl(0, 0, 0, 1.1, 22, 'y', 8, FPM.iron, 0, true); L.cyl(0, 0, 0, 2, 2, 'y', 8, FPM.iron, 0, true); L.ball(0, 25.5, 0, 2.6, 3.4, 2.6, FPM.lampGlow, 16); L.cyl(0, 28.6, 0, 1.6, 1.2, 'y', 8, FPM.iron, 0, true); put(x, y, 0, 32); }
  // ----- benches: wooden slats on cast-iron ends, the back away from the way it faces -----
  for (const b of FP.benches) {
    for (const x of [-9, 9]) { L.box(x - 0.6, 0, -2.5, x + 0.6, 5, 2.5, FPM.iron); L.box(x - 0.6, 5, -3.2, x + 0.6, 10, -2.4, FPM.iron); }
    for (let k = 0; k < 3; k++) L.box(-11, 4.6, -2.2 + k * 1.6, 11, 5.4, -1.2 + k * 1.6, FPM.wood);
    for (let k = 0; k < 2; k++) L.box(-11, 6.5 + k * 2, -3.3, 11, 7.8 + k * 2, -2.6, FPM.wood);
    // (built facing +z; turned so it looks the way b.face says: +z goes to (-sin a, cos a))
    put(b.x, b.y, b.a, 14);
  }
  // ----- footbridges: an arched deck along the path, stone parapets either side -----
  for (const br of FP.bridges) {
    const P = br.pts, n = P.length, h = i => 2.5 + 7 * Math.sin(Math.PI * i / (n - 1)), Lp = offsetPoly(P, -br.w / 2), Rp = offsetPoly(P, br.w / 2), mb = mbs[cid(P[n >> 1][0], P[n >> 1][1])];
    for (let i = 0; i + 1 < n; i++) {
      quadFacing(mb, [Lp[i][0], h(i), Lp[i][1]], [Rp[i][0], h(i), Rp[i][1]], [Rp[i + 1][0], h(i + 1), Rp[i + 1][1]], [Lp[i + 1][0], h(i + 1), Lp[i + 1][1]], [0, 1, 0], [196, 186, 166], 0);
      quadFacing(mb, [Lp[i][0], h(i) - 3, Lp[i][1]], [Rp[i][0], h(i) - 3, Rp[i][1]], [Rp[i + 1][0], h(i + 1) - 3, Rp[i + 1][1]], [Lp[i + 1][0], h(i + 1) - 3, Lp[i + 1][1]], [0, -1, 0], [150, 142, 126], 0);
      for (const S of [Lp, Rp]) { segBox(mb, S[i][0], S[i][1], S[i + 1][0], S[i + 1][1], 1.6, h(i) - 3, h(i) + 7, FPM.stone); }
    }
    for (const i of [0, n - 1]) for (const S of [Lp, Rp]) mb.box(S[i][0] - 2.6, 0, S[i][1] - 2.6, S[i][0] + 2.6, h(i) + 10, S[i][1] + 2.6, FPM.stone);
  }
  // ----- the Grand Basin: its stone rim, the grand stair up Art Hill, the fountains -----
  {
    const [x0, y0, x1, y1] = FP.BASIN, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, mb = mbs[cid(cx, cy)];
    for (const [a, b, c, d] of [[x0 - 8, y0 - 8, x1 + 8, y0], [x0 - 8, y1, x1 + 8, y1 + 8], [x0 - 8, y0, x0, y1], [x1, y0, x1 + 8, y1]]) mb.box(a, 0, b, c, 3.2, d, FPM.stone);
    // the stair: wide steps rising south from the basin's far side toward the museum, balustrades either side
    for (let k = 0; k < 8; k++) mb.box(cx - 150 + k * 4, 0, y1 + 14 + k * 10, cx + 150 - k * 4, 1.2 + k * 1.2, y1 + 24 + k * 10, [214, 208, 192]);
    for (const s of [-1, 1]) for (let k = 0; k < 8; k++) mb.box(cx + s * (150 - k * 4) - 2, 0, y1 + 14 + k * 10, cx + s * (150 - k * 4) + 2, 6 + k * 1.2, y1 + 24 + k * 10, FPM.stone);
    // the fountains: a line of jets down the middle and a big one in the centre, white water lit from below at night
    const jet = (x, y, h, r) => { mb.cyl(x, 0, y, r, h, 'y', 8, [228, 240, 250], 16, true); mb.ball(x, h, y, r * 2.4, r * 1.6, r * 2.4, [236, 246, 252], 16); mb.cyl(x, 0, y, r * 3, 1.2, 'y', 10, [210, 232, 244], 16, true); };
    for (let k = 0; k < 13; k++) { const x = x0 + 40 + k * (x1 - x0 - 80) / 12; if (k === 6) continue; jet(x, cy, 22 + (k % 2) * 10, 1.2); }
    jet(cx, cy, 64, 2.4); for (const s of [-1, 1]) { jet(cx + s * 24, cy, 34, 1.4); jet(cx, cy + s * 24, 34, 1.4); }
    for (const [ex, ey] of [[x0 + 20, y0 + 20], [x1 - 20, y0 + 20], [x0 + 20, y1 - 20], [x1 - 20, y1 - 20]]) jet(ex, ey, 18, 1);
    top[cid(cx, cy)] = Math.max(top[cid(cx, cy)], 80);
  }
  // ----- the reflecting pools' rims and their little jets in front of the Jewel Box -----
  for (const [x0, y0, x1, y1] of FP.POOLS) { const mb = mbs[cid(x0, y0)]; for (const [a, b, c, d] of [[x0 - 5, y0 - 5, x1 + 5, y0], [x0 - 5, y1, x1 + 5, y1 + 5], [x0 - 5, y0, x0, y1], [x1, y0, x1 + 5, y1]]) mb.box(a, 0, b, c, 2.4, d, FPM.stone); mb.cyl((x0 + x1) / 2, 0, (y0 + y1) / 2, 0.8, 12, 'y', 6, [228, 240, 250], 16, true); }
  // ----- the statues: a bronze figure on a granite pedestal, a horseman, a memorial column, an urn -----
  for (const [x, y, a, kind] of FP.STATUES) {
    L.box(-9, 0, -9, 9, 3, 9, FPM.gran); L.box(-6.5, 3, -6.5, 6.5, 22, 6.5, [176, 170, 158]); L.box(-7.5, 20, -7.5, 7.5, 23, 7.5, FPM.gran);
    if (kind === 'standing') { L.cyl(0, 23, 0, 2.6, 10, 'y', 8, FPM.bronze, 0, true); L.box(-2.6, 33, -1.6, 2.6, 41, 1.6, FPM.bronze); L.ball(0, 43.5, 0, 1.8, 2.2, 1.8, FPM.bronze, 0); L.box(2.4, 36, -0.6, 4, 41, 0.6, FPM.bronze); }
    else if (kind === 'equestrian') { L.box(-3, 31, -8, 3, 38, 7, FPM.bronze); for (const [i, j] of [[-2, -6], [2, -6], [-2, 5], [2, 5]]) L.box(i - 0.8, 23, j - 0.8, i + 0.8, 31, j + 0.8, FPM.bronze); L.box(-1.3, 36, 7, 1.3, 46, 10, FPM.bronze); L.box(-1.6, 38, 9, 1.6, 41, 14, FPM.bronze); L.box(-2.2, 38, -2, 2.2, 48, 2, FPM.bronze); L.ball(0, 50, 0, 1.6, 2, 1.6, FPM.bronze, 0); }
    else if (kind === 'column') { L.cyl(0, 23, 0, 3.6, 46, 'y', 12, [222, 216, 202], 0, true); L.box(-5, 69, -5, 5, 72, 5, FPM.gran); L.ball(0, 75, 0, 3, 3, 3, FPM.bronze, 0); }
    else { L.cyl(0, 23, 0, 4.5, 3, 'y', 12, FPM.stone, 0, true); L.ball(0, 30, 0, 6.5, 6, 6.5, FPM.stone, 0); L.cyl(0, 33, 0, 4, 3, 'y', 12, FPM.stone, 0, true); }
    put(x, y, a, 80);
  }
  // ----- the golf courses: a flag on every green, tee markers, a little bridge of the cart path -----
  for (const G of FP.GOLF) for (const [a, b] of G.holes) { const mb = mbs[cid(b[0], b[1])]; mb.cyl(b[0], 0, b[1], 0.5, 26, 'y', 6, [236, 236, 230], 0, true); mb.box(b[0] + 0.5, 19, b[1] - 0.3, b[0] + 9, 25, b[1] + 0.3, [214, 40, 40]); for (const s of [-1, 1]) mbs[cid(a[0], a[1])].ball(a[0] + s * 8, 1.5, a[1], 1.8, 1.8, 1.8, s > 0 ? [240, 240, 236] : [40, 90, 200], 0); }
  // ----- paddle boats on Post-Dispatch Lake, a dock off the boathouse -----
  for (let k = 0; k < 9; k++) {
    const x = 22700 + hash2(k, 4) * 560, y = 15930 + hash2(4, k) * 200, a = hash2(k, 8) * TAU, c = [[230, 80, 60], [60, 140, 200], [240, 200, 60], [240, 240, 236]][k % 4];
    if (!fpInside(FP.lake, x, y) || fpInside(FP.island, x, y)) continue;
    const w = RIVER.WL; // (afloat on the lake, which lies below the ground, 02c_river.js)
    L.box(-9, w - 1, -6, 9, w + 3, 6, c); L.box(-9, w + 3, -6, -7, w + 4, 6, [250, 250, 250]); L.box(-2, w + 3, -4, 4, w + 8, 4, [250, 250, 250]); L.box(-6, w + 3, -5, -1, w + 7, 5, [40, 40, 44]);
    L.ball(-3, w + 12, -2, 1.6, 2, 1.6, [214, 170, 140], 0); L.ball(-3, w + 12, 2, 1.6, 2, 1.6, [120, 84, 60], 0);
    put(x, y, a, 20);
  }
  // ----- the picnic tables and the shelter -----
  for (const [x, y, a] of FP.PICNIC) { L.box(-14, 8, -4.5, 14, 9.2, 4.5, FPM.wood); for (const s of [-1, 1]) { L.box(-14, 4.6, s * 10 - 2.4, 14, 5.6, s * 10 + 2.4, FPM.wood); L.box(-11, 0, s * 4 - 0.8, -9, 9, s * 4 + 0.8, FPM.wood); L.box(9, 0, s * 4 - 0.8, 11, 9, s * 4 + 0.8, FPM.wood); } put(x, y, a, 12); }
  { const [x, y, a] = FP.SHELTER; for (const [i, j] of [[-40, -24], [40, -24], [-40, 24], [40, 24]]) L.box(i - 2, 0, j - 2, i + 2, 26, j + 2, FPM.wood); L.box(-46, 26, -30, 46, 28, 30, [110, 80, 56]); quadFacing(L, [-48, 28, -32], [48, 28, -32], [48, 40, 0], [-48, 40, 0], [0, 1, -1], [140, 60, 46], 0); quadFacing(L, [48, 28, 32], [-48, 28, 32], [-48, 40, 0], [48, 40, 0], [0, 1, 1], [126, 54, 42], 0); for (const s of [-1, 1]) L.tri([s * 48, 28, -32], [s * 48, 28, 32], [s * 48, 40, 0], [140, 60, 46], 0); put(x, y, a, 44); }
  // ----- the zoo: its gate, the iron fence round it, and some of its animals -----
  {
    const K = kit(22900, 17312, Math.PI, 140, 35, 58, '#b9a27a', '#3d6b47');
    // two stone pylons with green roofs, the arch between them carrying the name, iron gates standing open
    for (const s of [-1, 1]) { K.prism(K.rect(30, 26, s * 100, 0), 0, 46, K.col, FACADE.plain, K.roof); K.pyramid(K.rect(33, 29, s * 100, 0), 46, 18, K.roof); K.panel('front', s * 100, 0, 14, 22, 26, [60, 52, 42], 0, true); }
    for (const s of [-1, 1]) K.box(s * 70 - 4, 0, -6, s * 70 + 4, 44, 6, K.col);
    K.box(-74, 44, -7, 74, 58, 7, K.col); K.box(-76, 58, -8, 76, 61, 8, K.roof);
    CIV.sign(K, CIVIC.SL.zoo, 'front', 7, 0, 51, 120, 12, 0.2); CIV.sign(K, CIVIC.SL.zoo, 'back', -7, 0, 51, 120, 12, 0.2);
    for (const s of [-1, 1]) for (let k = 0; k < 7; k++) K.box(s * (66 - k * 4) - 0.4, 0, s * 20 - 0.4 + (k * 2) * s, s * (66 - k * 4) + 0.4, 30, s * 20 + 0.4 + k * 2 * s, FPM.iron);
    // the animals on the gate's tops: a bronze lion each side
    for (const s of [-1, 1]) { K.box(s * 100 - 8, 64, -4, s * 100 + 8, 72, 4, FPM.bronze); K.box(s * 100 + 6, 66, -3, s * 100 + 12, 76, 3, FPM.bronze); }
    put(22900, 17312, Math.PI, 90);
    const F = FP.zooFence;
    for (let i = 0; i + 1 < F.length; i++) { const a = F[i], b = F[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), mb = mbs[cid((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)]; segBox(mb, a[0], a[1], b[0], b[1], 0.5, 18, 19.5, FPM.iron); segBox(mb, a[0], a[1], b[0], b[1], 0.5, 3, 4.5, FPM.iron); for (let t = 0; t <= l; t += 6) { const x = lerp(a[0], b[0], t / l), y = lerp(a[1], b[1], t / l); mb.box(x - 0.4, 0, y - 0.4, x + 0.4, 21, y + 0.4, FPM.iron); } }
    // giraffes by the fence, an elephant, flamingos at their pond
    const giraffe = (x, y, a) => { const C = [212, 160, 80], D = [130, 84, 40]; for (const [i, j] of [[-6, -3], [6, -3], [-6, 3], [6, 3]]) L.box(i - 1, 0, j - 1, i + 1, 22, j + 1, C); L.ball(0, 26, 0, 9, 5, 5, C, 0); for (let k = 0; k < 6; k++) L.box(6 + k * 1.2 - 1.3, 28 + k * 4, -1.3, 6 + k * 1.2 + 1.3, 32 + k * 4, 1.3, C); L.box(12, 52, -1.6, 19, 55, 1.6, C); for (let k = 0; k < 10; k++) L.box(-7 + hash2(k, x) * 14, 24 + hash2(x, k) * 5, 4.6, -5.6 + hash2(k, x) * 14, 26 + hash2(x, k) * 5, 5.2, D); put(x, y, a, 60); };
    giraffe(23100, 17360, 0.3); giraffe(23160, 17375, 2.6);
    { const C = [128, 124, 122]; for (const [i, j] of [[-9, -6], [9, -6], [-9, 6], [9, 6]]) L.cyl(i, 0, j, 3.2, 14, 'y', 8, C, 0, true); L.ball(0, 22, 0, 16, 11, 10, C, 0); L.ball(16, 26, 0, 7, 7, 7, C, 0); for (const s of [-1, 1]) L.box(14, 20, Math.min(s * 7, s * 13), 18, 32, Math.max(s * 7, s * 13), C); L.cyl(22, 8, 0, 1.6, 18, 'y', 6, C, 0, true); put(22700, 17520, 2.2, 40); }
    for (let k = 0; k < 8; k++) { const x = FP.FLAMINGO[0] + (hash2(k, 2) - 0.5) * 80, y = FP.FLAMINGO[1] + (hash2(2, k) - 0.5) * 50; L.cyl(0, 0, 0, 0.3, 9, 'y', 4, [230, 120, 140], 0, true); L.ball(0, 11, 0, 3, 2, 1.6, [244, 140, 160], 0); L.cyl(2, 11, 0, 0.4, 5, 'y', 4, [244, 140, 160], 0, true); L.ball(2.4, 16.5, 0, 0.9, 0.9, 0.9, [244, 140, 160], 0); put(x, y, hash2(k, 5) * TAU, 20); }
  }
  // ----- where the lagoon passes under Hanley Rd: stone balustrades along both kerbs -----
  for (const c of FP.culverts || []) { const mb = mbs[cid(c.x, c.y)]; for (const s of [-1, 1]) { mb.box(c.x + s * c.off - 2.5, 0, c.y0, c.x + s * c.off + 2.5, 9, c.y1, FPM.stone); for (const y of [c.y0, c.y1]) mb.box(c.x + s * c.off - 4, 0, y - 4, c.x + s * c.off + 4, 13, y + 4, FPM.stone); } }
  // ----- the park's name at its corners: a stone sign on a low wall -----
  // the History Museum's name on a stone sign by its front
  { const K = kit(24560, 15702, Math.PI, 40, 6, 20, '#cfc7b4', '#6a6a66'); K.box(-38, 0, -4, 38, 26, 4, K.col); CIV.sign(K, CIVIC.SL.mohist, 'front', 4, 0, 14, 70, 17.5, 0.2); CIV.sign(K, CIVIC.SL.mohist, 'back', -4, 0, 14, 70, 17.5, 0.2); put(24560, 15702, Math.PI, 30); }
  for (const [x, y, a] of FP.SIGNS || []) { const K = kit(x, y, a, 40, 6, 20, '#bcb2a0', '#6a6a66'); K.box(-44, 0, -4, 44, 10, 4, K.col); K.box(-30, 10, -3, 30, 26, 3, K.col); CIV.sign(K, CIVIC.SL.fpark, 'front', 3, 0, 18, 54, 13.5, 0.2); CIV.sign(K, CIVIC.SL.fpark, 'back', -3, 0, 18, 54, 13.5, 0.2); for (const s of [-1, 1]) L.ball(s * 44, 12, 0, 3, 3, 3, FPM.stone, 0); put(x, y, a, 30); }
};

// ---------------------------------------------------------------- the city map ----------------------------------------------------------------
// under the roads: the park's lawns, woods, golf courses, water and paths; over them: its buildings and names
FP.mapUnder = function (g, P, s) {
  if (!FP.ready) return;
  const poly = (Q, col) => { g.fillStyle = col; g.beginPath(); Q.forEach((q, i) => { const [x, y] = P(q[0], q[1]); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.closePath(); g.fill(); };
  const line = (Q, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); Q.forEach((q, i) => { const [x, y] = P(q[0], q[1]); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke(); };
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  poly(fpRect(...FP.Z), '#4f8f4c');
  for (const [x0, y0, x1, y1] of FP.WOODS) poly(fpRect(x0, y0, x1, y1), '#3c7240');
  for (const G of FP.GROVES) { const [x, y] = P(G[0], G[1]); g.fillStyle = '#437a44'; g.beginPath(); g.arc(x, y, G[2] * s, 0, TAU); g.fill(); }
  for (const G of FP.GOLF) { poly(G.poly, '#62a252'); for (const [a, b] of G.holes) { line([a, b], Math.max(1.5, 60 * s), '#7cbd62'); const [x, y] = P(b[0], b[1]); g.fillStyle = '#9ad874'; g.beginPath(); g.arc(x, y, Math.max(1.5, 30 * s), 0, TAU); g.fill(); } }
  poly(fpRect(22340, 17300, 23460, 17585), '#8f8c62');
  for (const W of FP.water) poly(W, '#5fa8c8');
  poly(FP.island, '#4f8f4c');
  if (s > 0.04) for (const p of FP.paths) line(p.pts, Math.max(0.8, p.w * s), p.kind === 'cart' ? 'rgba(220,212,180,0.6)' : p.kind === 'trail' ? '#b89a72' : '#e2dbc6');
  g.restore();
};
FP.map = function (g, P, s) {
  if (!FP.ready) return;
  g.save();
  // the buildings, in the map's building colour
  for (const b of FP.B || []) {
    g.fillStyle = '#2c3038'; g.beginPath();
    if (b.lm === 'planetarium') { const [x, y] = P(b.x, b.y); g.arc(x, y, b.hw * s, 0, TAU); } // (round)
    else [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => P(b.x + b.ca * i * b.hw - b.sa * j * b.hd, b.y + b.sa * i * b.hw + b.ca * j * b.hd)).forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath(); g.fill(); g.strokeStyle = 'rgba(200,206,212,0.35)'; g.lineWidth = 1; g.stroke();
  }
  // the names: the park's own zoomed out, its places zoomed in, each only where it overlaps no name already drawn
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 3; g.strokeStyle = 'rgba(6,20,26,0.85)';
  const [X0, Y0, X1, Y1] = FP.Z;
  if (s < 0.08) {
    const [x, y] = P((X0 + X1) / 2, (Y0 + Y1) / 2), fs = clamp(s * 300, 9, 15), words = s < 0.045 ? ['Forest', 'Park'] : ['Forest Park'];
    g.font = hudFont(800, fs); g.fillStyle = '#e8f4e0';
    words.forEach((w, i) => { const ty = y + (i - (words.length - 1) / 2) * fs * 1.1; g.strokeText(w, x, ty); g.fillText(w, x, ty); });
  } else {
    const taken = [], lab = (x0, y0, txt, col, fs) => {
      const [x, y] = P(x0, y0); g.font = hudFont(700, fs); const w = g.measureText(txt).width + 6, h = fs + 2;
      if (!taken.every(r => x - w / 2 > r[2] || x + w / 2 < r[0] || y - h / 2 > r[3] || y + h / 2 < r[1])) return;
      taken.push([x - w / 2, y - h / 2, x + w / 2, y + h / 2]); g.fillStyle = col; g.strokeText(txt, x, y); g.fillText(txt, x, y);
    };
    const fs = clamp(s * 90, 9, 13);
    lab((X0 + X1) / 2, Y0 + 300, 'Forest Park', '#e8f4e0', fs + 2);
    for (const [x, y, t] of [[22960, 16020, 'Post-Dispatch Lake'], [22800, 16620, 'Grand Basin'], [22800, 16810, 'Art Hill'], [FP.ROUND[0], FP.ROUND[1], 'Round Lake'], [24300, 16270, 'the Lagoon'], [22015, 16660, 'Kennedy Forest'],
      [24600, 16860, 'Forest Park Golf Course'], [22020, 17250, 'Highlands Golf'], [22900, 17450, 'Saint Louis Zoo'], [24690, 17470, 'Picnic Grove']]) lab(x, y, t, '#cfeefc', fs);
    for (const D of FP.BLD) if (!D.star) lab(D.x, D.y, D.name, '#ffe9c4', fs);
  }
  g.restore();
};

// ---------------------------------------------------------------- people in the park ----------------------------------------------------------------
// The paths are walkable tiles, so the city's people already walk them; near the park a few more come out (out of
// sight), and about a third of the people on its paths are out jogging (a jogger's quicker pace runs the
// animation's run blend). FP.joggers counts them, for the tests.
FP.t = 0; FP.joggers = 0;
FP.update = function (dt) {
  if (!FP.ready || game.state === 'title') return;
  if (NET.on && !NET.host) return; // (online, the park's people are the host's, put round every player: 09h_sync.js)
  FP.t -= dt; if (FP.t > 0) return; FP.t = 0.6;
  if (NET.on) { for (const F of SYNC.foci()) SYNC.withFocus(F, FP.near); return; }
  FP.near();
};
// round you (or, online, round each player in turn)
FP.near = function () {
  if (!FP.inPark(PP.x, PP.y, 900)) return;
  let n = 0, jog = 0;
  for (const p of game.peds) {
    if (p.cop || p.state === 'down' || !FP.inPark(p.x, p.y)) continue;
    n++;
    if (!p.fpSeen) { p.fpSeen = true; if (Math.random() < 0.34 && p.state === 'walk') { p.spd = rr(64, 82); p.jogger = true; } }
    if (p.jogger) jog++;
  }
  FP.joggers = jog;
  // (more people on the paths near you, put where nobody is looking)
  for (let k = 0; k < 3 && n < 26 && livingPeds() < game.pedTarget + 20; k++) {
    const path = FP.paths[Math.floor(Math.random() * FP.paths.length)], q = path.pts[Math.floor(Math.random() * path.pts.length)];
    if (path.kind === 'cart' || Math.hypot(q[0] - PP.x, q[1] - PP.y) > pedR() + 300 || onScreen(q[0], q[1], 40) || ruinDead(q[0], q[1])) continue;
    const tx = Math.floor(q[0] / T), ty = Math.floor(q[1] / T);
    if (tile(tx, ty) !== WALK) continue;
    game.peds.push(new Ped(tx, ty)); n++;
  }
};
