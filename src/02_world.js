// ---------- world: a GTA-style miniature of St. Louis, from downtown to St. Charles ----------
// The Missouri and the Mississippi split the land. St. Charles County, north and west of the Missouri,
// is built; St. Louis city and county across the river are still to come. I-70 crosses the Missouri on
// its bridge and carries on raised into St. Louis County, with ramps down at Earth City Expy, coming down
// to the ground at Lindbergh Blvd.
// Roads are a graph of curved polylines (world.nodes, world.edges), not a grid. The tile grid
// (world.tiles, 32 units a tile) is still there for surfaces, people walking, police pathfinding and
// line of sight, and is rasterized from the road and building shapes (02b_city.js).
// Coordinates: x east, y south, in units (pixels); places below are written as fractions u, v of the map.
const world = {
  tiles: new Uint8Array(MAP * MAP), flags: new Uint8Array(MAP * MAP), treeTile: new Uint8Array(MAP * MAP),
  nogo: new Uint8Array(MAP * MAP), hgt: new Uint16Array(MAP * MAP),
  nodes: [], edges: [], walls: [], decks: [], arches: [], buildings: [], trees: [], lamps: [], lots: [], parks: [], ponds: [],
  runways: [], lands: [], ramps: [], spots: [], pickupSpots: [], parkSlots: [], copSlots: [], places: {}, signs: [],
  cross: new Map(), bridges: [], spills: [],
  GC: 256, GN: 0, bGrid: [], treeCells: [], lampCells: [], tGrid: new Map(), eGrid: [], EG: 512, EGN: 0,
  CG: 128, CGN: 0, cB: [], cW: [], DG: 256, DGN: 0, dGrid: [], minimap: null, districts: [],
};
const tile = (x, y) => (x < 0 || y < 0 || x >= MAP || y >= MAP) ? WATER : world.tiles[y * MAP + x];
const tileAt = (x, y) => tile(Math.floor(x / T), Math.floor(y / T));
const darkHex = (hex, m) => '#' + hex2rgb(hex).map(v => clamp(Math.round(v * m), 0, 255).toString(16).padStart(2, '0')).join('');
const shadeHex = (hex, m) => { const c = hex2rgb(hex); return rgbStr(Math.min(255, c[0] * m), Math.min(255, c[1] * m), Math.min(255, c[2] * m)); };

// ---------- geography, written as map fractions ----------
const GEO = {
  // the map as fractions (0.5 is the middle, x east, y south). One coastline goes round everything and
  // the two rivers cut it up. Only St. Charles County (north and west of the Missouri) is built so far;
  // the land across the river is left empty for now.
  coast: [[0.06, 0.08], [0.12, 0.042], [0.25, 0.05], [0.38, 0.035], [0.5, 0.045], [0.62, 0.03], [0.75, 0.045], [0.86, 0.03], [0.945, 0.06], [0.975, 0.18],
    [0.96, 0.32], [0.975, 0.46], [0.962, 0.6], [0.975, 0.74], [0.955, 0.88], [0.925, 0.962], [0.82, 0.975], [0.7, 0.955], [0.6, 0.968], [0.5, 0.95],
    [0.4, 0.966], [0.3, 0.945], [0.2, 0.962], [0.1, 0.94], [0.05, 0.88], [0.035, 0.75], [0.05, 0.62], [0.035, 0.5], [0.045, 0.36], [0.03, 0.2]],
  // rivers: centre line and width; both run out into the water past the coast
  rivers: [
    ['Mississippi', [[0.8, -0.04], [0.815, 0.06], [0.83, 0.13], [0.85, 0.21], [0.865, 0.3], [0.868, 0.39], [0.86, 0.46], [0.862, 0.53], [0.872, 0.61],
      [0.882, 0.7], [0.876, 0.8], [0.862, 0.9], [0.855, 1.04]], 0.03],
    ['Missouri', [[-0.04, 0.45], [0.04, 0.43], [0.09, 0.41], [0.135, 0.425], [0.175, 0.395], [0.205, 0.33], [0.235, 0.27], [0.28, 0.225], [0.34, 0.2],
      [0.4, 0.185], [0.46, 0.155], [0.53, 0.125], [0.61, 0.105], [0.69, 0.11], [0.76, 0.125], [0.84, 0.14]], 0.02],
  ],
  // interstates, in the order they are stacked where they cross (a later one goes over an earlier one).
  // Each end lands on a main road, where the highway becomes a boulevard with lights.
  highways: [
    // I-70 across St. Charles and over the Missouri on its bridge, then raised on a viaduct through St. Louis
    // County (elevatedTo: it comes back down to the ground just before that point), with ramps down to Earth
    // City Expy and Lindbergh Blvd, then on the ground past Lambert Airport, through the north side of the
    // city, over the Mississippi and into Illinois
    ['I-70', [[0.052, 0.236], [0.08, 0.24], [0.11, 0.246], [0.14, 0.252], [0.17, 0.258], [0.195, 0.266], [0.215, 0.276], [0.24, 0.29], [0.27, 0.305], [0.3, 0.318], [0.33, 0.327], [0.36, 0.332], [0.39, 0.334],
      [0.43, 0.336], [0.476, 0.338], [0.52, 0.339], [0.56, 0.342], [0.6, 0.346], [0.64, 0.359], [0.67, 0.37], [0.7, 0.382], [0.72, 0.39],
      [0.756, 0.402], [0.8, 0.4], [0.835, 0.395], [0.865, 0.392], [0.89, 0.39], [0.92, 0.382], [0.95, 0.374]], { elevatedTo: [0.445, 0.3365] }],
    // the beltway: from Illinois over the Chain of Rocks, across North County, under I-70's viaduct east of Earth
    // City and down through West County to I-55, and a little past it to where Jefferson Barracks Rd begins
    ['I-270', [[0.94, 0.24], [0.91, 0.225], [0.882, 0.216], [0.85, 0.213], [0.805, 0.212], [0.76, 0.215], [0.704, 0.218], [0.65, 0.22], [0.61, 0.222],
      [0.552, 0.228], [0.47, 0.234], [0.41, 0.247], [0.388, 0.258], [0.365, 0.272], [0.35, 0.3], [0.345, 0.329], [0.345, 0.37], [0.35, 0.42], [0.358, 0.46],
      [0.37, 0.503], [0.373, 0.535], [0.38, 0.57], [0.383, 0.59], [0.395, 0.625], [0.405, 0.64], [0.425, 0.665], [0.452, 0.69], [0.5, 0.72], [0.535, 0.733],
      [0.56, 0.74], [0.6, 0.75], [0.621, 0.755], [0.65, 0.76], [0.688, 0.765], [0.715, 0.768], [0.74, 0.7695], [0.765, 0.769]]],
    // I-64 carries on from the end of MID RIVERS MALL DR on the St. Charles bank, over the Missouri and through
    // Chesterfield past Forest Park; then the downtown corridor: past Kingshighway it climbs onto the
    // double-deck (deck: eastbound on top at high, westbound below at low), swings south-east past The Hill,
    // takes in I-44 and then I-55 at their hand-built junctions (GEO.hwHand), crosses the Mississippi still
    // double-decked, and comes off the deck in Illinois. from: where the climb starts (up long: eastbound climbs
    // to high first, then westbound slides in underneath and climbs to low); to: where the two decks are side by
    // side again (down long, over the river: westbound slides out, then eastbound comes down to low); both then
    // stay at low for hold (so IL 3 passes under) and come down to the ground over fall
    ['I-64', [[0.134, 0.395], [0.141, 0.413], [0.15, 0.432], [0.163, 0.448], [0.183, 0.457], [0.205, 0.461], [0.25, 0.47], [0.31, 0.487], [0.37, 0.503], [0.435, 0.507], [0.5, 0.5], [0.55, 0.494], [0.59, 0.49], [0.635, 0.495], [0.69, 0.49],
      [0.712, 0.4835], [0.73, 0.486], [0.748, 0.4965], [0.768, 0.5105], [0.79, 0.5205], [0.815, 0.5225], [0.84, 0.5215], [0.862, 0.5205], [0.884, 0.5185], [0.906, 0.5135], [0.928, 0.508], [0.95, 0.504]],
      { deck: { from: [0.706, 0.4855], to: [0.9, 0.512], up: 1800, down: 1990, hold: 250, fall: 800, low: 40, high: 74 } }],
    // I-44 from St Albans Rd in the far west to the downtown corridor, where it ends at its junction (hand: the
    // ramps are laid by hand in GEO.hwHand, not generated)
    ['I-44', [[0.0855, 0.885], [0.16, 0.865], [0.22, 0.835], [0.28, 0.8], [0.34, 0.76], [0.4, 0.72], [0.452, 0.69], [0.5, 0.67], [0.55, 0.655], [0.61, 0.63],
      [0.67, 0.6], [0.7, 0.5984], [0.7295, 0.5958], [0.7484, 0.5892], [0.7613, 0.5748], [0.766, 0.556]], { hand: 'I-64' }],
    // I-55 from Richardson Rd in the south, over I-270, up to the downtown corridor, where it ends at its junction
    ['I-55', [[0.7, 0.925], [0.697, 0.87], [0.693, 0.81], [0.69, 0.768], [0.72, 0.73], [0.76, 0.69], [0.79, 0.6436], [0.814, 0.602], [0.8184, 0.5925], [0.8211, 0.5824], [0.822, 0.572]], { hand: 'I-64' }],
  ],
  // the plan for what each interstate is built as, along its length; genWorld builds it (the plan step in
  // 02b_city.js), so the map's Highways now and Highway plan agree. Each stretch is [from, to, type, why]: from and
  // to are fractions of the way along the highway's line above (0 its first point, 1 its last); later stretches
  // are drawn over earlier ones, so a park lid sits on top of its sunken stretch. Types (HW_TYPES in 09_hud.js):
  // ground, embankment (raised on an earth bank, PLAN_Z), elevated (a viaduct on columns), doubledeck (a viaduct
  // with one direction stacked over the other), bridge (over a river), landmark (a signature river bridge:
  // cable-stayed), sunken (in an open cut below the streets, which cross over on short bridges), tunnel (covered,
  // the ground its roof) and lid (a tunnel with a park on top). The climb into a stretch happens inside it, so a
  // cut, tunnel or lid needs about 1500 between the exits and highway junctions, which stay at street level
  // (world.planZones lists what each highway keeps clear); the stretches below are placed where they fit.
  // The interchange flyovers are added on top from what is built.
  hwPlan: {
    // I-70: suburban on the ground through St. Charles; up on a bank over the floodplain and across the Missouri;
    // the Earth City viaduct; a covered tunnel where Lambert's runway extension crosses; a trench through North
    // City, roofed with a park in its middle; then the riverfront viaduct and the cable-stayed bridge
    'I-70': [
      [0, 1, 'ground', 'the suburban freeway across St. Charles County'],
      [0.15, 0.165, 'embankment', 'the Missouri floodplain at St. Charles: up on a bank, clear of floods'],
      [0.165, 0.233, 'bridge', 'the Missouri River bridge'],
      [0.233, 0.441, 'elevated', 'the Earth City viaduct over the floodplain'],
      [0.506, 0.623, 'sunken', 'down into the cut either side of the Lambert tunnel'],
      [0.53, 0.6, 'tunnel', 'Lambert: the runway extension runs over the freeway in a covered tunnel'],
      [0.686, 0.758, 'sunken', 'North City: in a trench between two exits, the streets crossing over it'],
      [0.707, 0.737, 'lid', 'the North City lid: a park over the middle of the trench'],
      [0.82, 0.87, 'elevated', 'the riverfront viaduct past the Arch grounds, climbing to the river'],
      [0.87, 0.949, 'landmark', 'the Stan Musial cable-stayed bridge over the Mississippi (two towers)'],
      [0.949, 0.962, 'embankment', 'across the Illinois bottoms on the levee'],
    ],
    // I-270: the beltway stays plain and fast; the interesting bits are where the land asks for them
    'I-270': [
      [0, 1, 'ground', 'the beltway: a plain suburban freeway for most of its loop'],
      [0.015, 0.043, 'embankment', 'the Illinois approach over the bottoms'],
      [0.043, 0.096, 'landmark', 'the new Chain of Rocks bridge over the Mississippi (one mast down the middle)'],
      [0.096, 0.125, 'embankment', 'the Missouri-side approach'],
      [0.31, 0.42, 'sunken', 'the north county cut through the Florissant hills, the streets crossing over it'],
      [0.528, 0.554, 'embankment', 'past Creve Coeur Lake on the Missouri floodplain'],
    ],
    // I-64: Highway 40 through the west county; in a cut past Clayton with a park carried over it (west of the
    // Hanley exit: between Hanley and the double-deck there is no room to get down and back up); then the downtown
    // corridor: it swings south of downtown onto a double-deck, takes in I-44 and then I-55 at two stacked
    // interchanges, and all three cross the Mississippi together on the double-deck Poplar Street bridge
    'I-64': [
      [0, 1, 'ground', 'the Highway 40 freeway through the west county'],
      [0.004, 0.07, 'bridge', 'the Daniel Boone bridge over the Missouri'],
      [0.07, 0.12, 'embankment', 'the Chesterfield Valley levee'],
      [0.5, 0.596, 'sunken', 'past Clayton in a cut, the streets crossing over it'],
      [0.523, 0.574, 'lid', 'the Clayton lid: a park over the freeway, on the way to Forest Park'],
      [0.706, 0.882, 'doubledeck', 'the downtown double-deck past The Hill and Soulard: east on top, west below'],
      [0.77, 0.79, 'stack', 'the I-44 stack: every turn to and from I-44 on its own ramp'],
      [0.838, 0.858, 'stack', 'the I-55 stack, the last junction before the river'],
      [0.882, 0.912, 'landmark', 'the double-deck Poplar Street bridge under its steel arch: I-64, I-44 and I-55 across the Mississippi together'],
      [0.912, 0.962, 'elevated', 'down off the deck over the East St. Louis bottoms'],
    ],
    // I-44: Route 66 country out west, a levee through the Meramec floodplain, then into the old south side:
    // a trench past the Hanley exit and a tunnel under Tower Grove Park, coming up just before the I-44 stack
    'I-44': [
      [0, 1, 'ground', 'the Route 66 corridor out to Pacific'],
      [0.3, 0.45, 'embankment', 'the Meramec floodplain at Eureka and Valley Park, up on a levee'],
      [0.84, 0.955, 'sunken', 'the trench into the old south side, after the Hanley exit'],
      [0.866, 0.93, 'tunnel', 'the Tower Grove tunnel, under the park and the old streets'],
      [0.975, 1, 'stack', 'into the I-44 stack, where it joins I-64'],
    ],
    // I-55: on the ground through south county, a bank over the River Des Peres, then a viaduct through South
    // City, down to the ground before the I-55 stack, where it joins I-64's double-deck
    'I-55': [
      [0, 1, 'ground', 'the south county freeway'],
      [0.624, 0.744, 'embankment', 'the River Des Peres floodplain'],
      [0.744, 0.915, 'elevated', 'the South City viaduct, coming down before the stack'],
      [0.955, 1, 'stack', 'into the I-55 stack, where it joins I-64'],
    ],
  },
  // the downtown junctions, every ramp laid by hand (built by the hand-junction step in 02b_city.js). I-64 is a
  // double-deck here: eastbound (EB) on top at 74, westbound (WB) below at 40, both south of its middle line,
  // so every ramp joins or leaves on the south edge: eastbound's right, westbound's left. At each junction the
  // ending highway (I-44, then I-55) stops between two stacked pairs of ramps: to the west, the exit from the
  // upper deck down to it (high) over the ramp from it up onto the lower deck heading west (low); to the east,
  // the ramp from it up onto the upper deck heading east (high) over the exit from the lower deck down to it
  // (low). The only crossing: the exit from the lower deck passes over the ramp heading west while that one is
  // still on the ground, about to run under the deck. Along the corridor the ramps alternate: eastbound, exit to
  // I-44 (.735), join from I-44 (.776 to .79), exit to I-55 (.794), join from I-55 (.83 to .844); westbound the
  // mirror image. I-44 to I-55 stays in the right lane throughout, I-55 to I-44 in the left.
  hwHand: [
    // Each ramp is drawn like a road plan: straight legs between its corner points (via), led off and onto the
    // lanes along their line (k0, k1 long), every corner rounded with an arc of radius r; heights by hand (z).
    // ---- junction A: I-44, which ends heading north. Going up out of it: a1 peels off its right side about 600
    // before the end and a3 carries straight on from the end, so the two run side by side, never on top of each
    // other; coming down into it: a2 lands on its start and a4 merges onto its right side about 600 later ----
    // a4, I-64 east to I-44: off the upper deck's right side, straight on high over Grand Blvd, a right-hander,
    // then straight down onto I-44 with a3 passing under it
    { name: 'I-64 to I-44', from: { hw: 'I-64', dir: 'EB', at: [0.735, 0.4886], side: 'right' }, to: { hw: 'I-44', dir: 'out', at: [0.7622, 0.5713], side: 'right' },
      via: [[0.7618, 0.5105], [0.7618, 0.5455]], k1: 120, r: 260, z: [[0.35, 74], [0.63, 44], [0.7, 34], [0.84, 0]] },
    // a3, I-44 into I-64 west: straight on from I-44's end, west on the ground under a2 and a4 (both still high) and under
    // Grand Blvd (which rises over it), north under the upper deck, and onto westbound's left side as it climbs
    { name: 'I-44 to I-64', from: { hw: 'I-44', dir: 'in', end: true }, to: { hw: 'I-64', dir: 'WB', at: [0.725, 0.4848], side: 'left' },
      via: [[0.7682, 0.538], [0.7465, 0.5355], [0.7438, 0.511]], k0: 120, k1: 300, r: 240, z: [[0.52, 0], [0.72, 27]], join: 1000 },
    // a1, I-44 into I-64 east: off I-44's right side before its end (away from everything else), north, climbing
    // evenly, then one right-hander onto the upper deck's right side
    { name: 'I-44 to I-64', from: { hw: 'I-44', dir: 'in', at: [0.7622, 0.5713], side: 'right' }, to: { hw: 'I-64', dir: 'EB', at: [0.79, 0.5199], side: 'right' },
      via: [[0.7718, 0.5475], [0.7712, 0.53]], k0: 100, k1: 340, r: 220, z: [[0.28, 0], [0.39, 12], [0.51, 36], [0.63, 60], [0.71, 74]] },
    // a2, I-64 west to I-44: off the lower deck's left side, a left-hander held at 40 over a1's arc and a3, then
    // straight down onto I-44 beside a4
    { name: 'I-64 to I-44', from: { hw: 'I-64', dir: 'WB', at: [0.79, 0.5199], side: 'left' }, to: { hw: 'I-44', dir: 'out', start: true },
      via: [[0.7658, 0.5175], [0.7658, 0.5455]], k0: 30, k1: 120, r: 300, z: [[0.66, 40], [0.72, 38], [0.93, 0]] },
    // ---- junction B: I-55, the same pattern ----
    // b4, I-64 east to I-55: off the upper deck's right side, held high over b3's approach, a right-hander, down
    // onto I-55's right side after its start
    { name: 'I-64 to I-55', from: { hw: 'I-64', dir: 'EB', at: [0.794, 0.5219], side: 'right' }, to: { hw: 'I-55', dir: 'out', at: [0.8203, 0.5879], side: 'right' },
      via: [[0.8186, 0.5268], [0.8186, 0.5615]], k0: 1, k1: 120, r: 220, z: [[0.22, 74], [0.52, 40], [0.83, 0]] },
    // b3, I-55 into I-64 west: straight on from I-55's end, north-west on the ground under b2 and b4, then onto the lower
    // deck's left side
    { name: 'I-55 to I-64', from: { hw: 'I-55', dir: 'in', end: true }, to: { hw: 'I-64', dir: 'WB', at: [0.791, 0.5201], side: 'left' },
      via: [[0.8242, 0.548]], k0: 120, k1: 250, r: 260, z: [[0.45, 0], [0.53, 8], [0.62, 20], [0.73, 36], [0.78, 40]] },
    // b1, I-55 into I-64 east: off I-55's right side before its end, north, climbing evenly, then one right-hander
    // onto the upper deck's right side
    { name: 'I-55 to I-64', from: { hw: 'I-55', dir: 'in', at: [0.8203, 0.5879], side: 'right' }, to: { hw: 'I-64', dir: 'EB', at: [0.844, 0.5213], side: 'right' },
      via: [[0.8276, 0.5635], [0.8273, 0.54]], k0: 100, k1: 200, r: 220, z: [[0.28, 0], [0.39, 12], [0.51, 36], [0.63, 60], [0.73, 74]] },
    // b2, I-64 west to I-55: off the lower deck's left side as it comes off the river, a left-hander held at 40
    // over b3, then straight down onto I-55 beside b4
    { name: 'I-64 to I-55', from: { hw: 'I-64', dir: 'WB', at: [0.844, 0.5213], side: 'left' }, to: { hw: 'I-55', dir: 'out', start: true },
      via: [[0.8222, 0.5262], [0.8222, 0.5615]], k0: 30, k1: 120, r: 300, z: [[0.6, 40], [0.95, 0]] },
  ],
  // new alignments still to build (map only): remove lists the stretches of built lines they replace, as
  // fractions along them; lines are the new pieces, map-fraction points smoothed into curves, where a
  // [highway, fraction] point sits exactly on a built line, with stretches as in hwPlan. The downtown corridor
  // was planned here and is now built (I-64's deck option and hwHand), so there are none at the moment.
  hwRoutes: { remove: {}, lines: [] },
  // main roads (four lanes): a mile or so apart, mostly north-south and east-west, with a few diagonals
  arterials: [
    ['WENTZVILLE PKWY', [[0.052, 0.07], [0.051, 0.15], [0.052, 0.236], [0.053, 0.28], [0.056, 0.34], [0.062, 0.4]]],
    ['HWY K', [[0.085, 0.06], [0.083, 0.13], [0.082, 0.2], [0.084, 0.27], [0.088, 0.33], [0.096, 0.385]]],
    ['MID RIVERS MALL DR', [[0.128, 0.06], [0.127, 0.13], [0.126, 0.2], [0.126, 0.27], [0.128, 0.33], [0.134, 0.395]]],
    ['ZUMBEHL RD', [[0.177, 0.08], [0.176, 0.15], [0.174, 0.22], [0.172, 0.29]]],
    ['KINGSHIGHWAY', [[0.222, 0.095], [0.221, 0.15], [0.22, 0.204]]],
    ['HWY N', [[0.052, 0.105], [0.1, 0.1], [0.15, 0.098], [0.2, 0.1], [0.25, 0.105], [0.3, 0.11]]],
    ['SALT RIVER RD', [[0.051, 0.165], [0.1, 0.162], [0.15, 0.16], [0.2, 0.158], [0.25, 0.16], [0.3, 0.165]]],
    ['FIRST CAPITOL DR', [[0.126, 0.215], [0.15, 0.21], [0.175, 0.205], [0.2, 0.203], [0.23, 0.205], [0.262, 0.211]]],
    // (it ends on Hwy 94 at a fair angle: running on into Hwy 94's own end they lay on top of each other)
    ['MEXICO RD', [[0.053, 0.3], [0.09, 0.302], [0.126, 0.304], [0.16, 0.3], [0.1852, 0.302]]],
    ['HWY 94', [[0.062, 0.4], [0.096, 0.385], [0.134, 0.37], [0.158, 0.35], [0.178, 0.32], [0.19, 0.29], [0.202, 0.27], [0.215, 0.262]]],
    ['MAIN ST', [[0.215, 0.262], [0.235, 0.24], [0.255, 0.218], [0.275, 0.198], [0.3, 0.182], [0.33, 0.168]]],
    ['N THIRD ST', [[0.3, 0.182], [0.3, 0.15], [0.3, 0.11], [0.32, 0.08], [0.36, 0.068]]],
    // the far bank of the Missouri, St. Louis County: Earth City Expy runs under raised I-70, and I-70 ends on Lindbergh
    ['EARTH CITY EXPY', [[0.295, 0.27], [0.3, 0.318], [0.305, 0.37]]],
    ['LINDBERGH BLVD', [[0.386, 0.27], [0.39, 0.334], [0.394, 0.4]]],
    ['WEST ALTON RD', [[0.36, 0.068], [0.43, 0.075], [0.5, 0.07], [0.58, 0.065], [0.66, 0.07], [0.74, 0.078]]],
  ],
  // neighbourhoods: name, centre x, y, reach, style, street angle (left out: follows the nearest main road).
  // Every block between the main roads takes the style of the nearest one.
  districts: [
    ['Wentzville', 0.065, 0.2, 0.03, 'suburb'], ['O\'Fallon', 0.105, 0.13, 0.035, 'suburb'], ['Dardenne Prairie', 0.066, 0.32, 0.025, 'suburb'],
    ['St. Peters', 0.105, 0.21, 0.03, 'suburb'], ['Mid Rivers', 0.128, 0.265, 0.016, 'commercial'], ['Cottleville', 0.108, 0.29, 0.025, 'suburb'],
    ['Spencer Creek', 0.15, 0.18, 0.025, 'suburb'], ['Harvester', 0.152, 0.235, 0.02, 'suburb'], ['Woodlands', 0.15, 0.31, 0.022, 'woods'],
    ['St. Charles', 0.198, 0.18, 0.025, 'town'], ['Lindenwood', 0.2, 0.225, 0.014, 'campus', 0.0], ['Frenchtown', 0.24, 0.19, 0.016, 'town', -0.75],
    ['Main Street', 0.25, 0.225, 0.014, 'oldtown', -0.75], ['Riverside', 0.185, 0.27, 0.015, 'industrial'], ['Quail Ridge', 0.068, 0.36, 0.025, 'woods'],
    ['Busch Wildlife Area', 0.105, 0.37, 0.02, 'woods'], ['Fox Hill', 0.072, 0.09, 0.022, 'park'], ['New Town', 0.2, 0.125, 0.022, 'suburb'],
    ['Elm Point', 0.25, 0.13, 0.022, 'woods'], ['Creve Coeur Airport', 0.226, 0.372, 0.022, 'airport'], ['Portage des Sioux', 0.34, 0.12, 0.05, 'farm'], ['West Alton', 0.55, 0.09, 0.06, 'farm'],
  ],
  // landmark buildings, each with its own look (LANDMARK below): name, spot, type. Your house is added to
  // these as the first one; some are real St. Charles places, some made up
  landmarks: [
    ['Lindenwood University', 0.2, 0.225, 'univ'], ['First State Capitol', 0.27, 0.205, 'capitol'], ['Katy Trail Depot', 0.247, 0.236, 'depot'],
    ['Family Arena', 0.175, 0.31, 'arena'], ['Convention Center', 0.145, 0.27, 'convention'], ['Lewis and Clark Boathouse', 0.285, 0.19, 'boathouse'],
    ['Mother-in-Law House', 0.262, 0.214, 'restaurant'], ['Halcyon Diner', 0.17, 0.208, 'diner'], ['Gateway Burger', 0.13, 0.23, 'fastfood'],
    ['Riverbend Pizza', 0.1, 0.17, 'pizza'], ['Kestrel Coffee', 0.215, 0.185, 'cafe'], ['Prairie Pancake House', 0.085, 0.215, 'pancake'],
    ['Starlite Drive-In', 0.062, 0.33, 'drivein'], ['Fox Lanes Bowling', 0.15, 0.16, 'bowling'], ['Old Town Creamery', 0.256, 0.229, 'icecream'],
    ['Big Muddy Brewing', 0.293, 0.183, 'brewpub'], ['Fire Station No. 1', 0.1, 0.235, 'fire'], ['Dardenne Elementary', 0.07, 0.29, 'school'],
    ['St. Peter Church', 0.24, 0.175, 'church'], ['Quick Stop Gas', 0.083, 0.252, 'gas'], ['Ozark Motel', 0.178, 0.25, 'motel'],
    ['Sparkle Car Wash', 0.128, 0.18, 'carwash'], ['Cardinal Hardware', 0.176, 0.18, 'hardware'], ['Main Street Bakery', 0.278, 0.197, 'bakery'],
    ['Golden Wok', 0.055, 0.18, 'chinese'], ['Taco Trail', 0.15, 0.24, 'taco'], ['Fairway Golf Club', 0.072, 0.095, 'golf'],
    ['Bluff View Library', 0.2, 0.14, 'library'], ['Blue Heron Bait and Tackle', 0.16, 0.37, 'bait'],
    // across the river: a mansion on its own grounds facing Forest Park over Page Ave
    ['The Mansion', 0.606, 0.416, 'mansion'],
  ],
  // Creve Coeur Airport, across the river south of where I-70 comes off its bridge, on the floodplain right
  // beside the Missouri: one runway along the riverbank, a taxiway, an apron with hangars and a small
  // office, and its own road to Earth City Expy
  airport: { at: [0.222, 0.37], ang: -1.14, len: 2100, road: 'CREVE COEUR AIRPORT RD' },
  // The plan for the rest of the region, south and east of the Missouri and across the Mississippi in
  // Illinois. Nothing here is built: it is drawn on the city map only (W.plan, drawBigMap), in the same style
  // as the real roads, so the map reads as one region. It keeps the rules St. Charles was built by: each
  // interstate ends on a main road (or, as in the real network, at another interstate), main roads are about
  // a mile apart and mostly run north-south or east-west with a few diagonals, no junction has more than
  // four roads or a shallow crossing, and only the interstates cross the Mississippi. Roads that carry on
  // from a built one start where it ends (EARTH CITY EXPY becomes MISSOURI BOTTOM RD and HWY 141, LINDBERGH
  // BLVD carries on north and south, I-70 carries on east from Lindbergh).
  plan: {
    // the interstates are all built now (GEO.highways); the plan keeps only main roads, boulevards and towns
    highways: [],
    // Main roads, laid out with a grid in mind for when these areas are built: the county roads run on
    // straight north-south and east-west lines, the city's lean a little differently, a few diagonals cut
    // across on purpose (Manchester, Gravois, W Florissant) and the river roads follow the water. Every road
    // that ends on another ends exactly on its line.
    roads: [
      // North County
      ['MISSOURI BOTTOM RD', [[0.295, 0.27], [0.395, 0.222], [0.475, 0.19], [0.6, 0.155], [0.705, 0.152], [0.79, 0.175], [0.815, 0.19]]],
      ['LINDBERGH BLVD', [[0.386, 0.27], [0.395, 0.222]]],
      ['LINDBERGH BLVD', [[0.394, 0.4], [0.44, 0.53], [0.5, 0.66], [0.56, 0.79], [0.65, 0.925]]],
      // Chambers Rd stops at Lambert Airport on either side
      ['CHAMBERS RD', [[0.3873, 0.29], [0.475, 0.29]]],
      ['CHAMBERS RD', [[0.56545, 0.29], [0.832, 0.29]]],
      ['NEW HALLS FERRY RD', [[0.475, 0.19], [0.475, 0.378]]],
      ['W FLORISSANT AVE', [[0.76, 0.29], [0.6, 0.155]]],
      ['NATURAL BRIDGE RD', [[0.3927, 0.378], [0.6, 0.378], [0.7, 0.402], [0.756, 0.42], [0.8345, 0.425]]],
      // West County and the central suburbs
      ['HWY 141', [[0.305, 0.37], [0.305, 0.8624]]],
      ['PAGE AVE', [[0.305, 0.42], [0.7, 0.42]]],
      ['OLIVE BLVD', [[0.205, 0.445], [0.64, 0.445]]],
      ['CHESTERFIELD PKWY', [[0.205, 0.445], [0.205, 0.6617]]],
      ['WILD HORSE CREEK RD', [[0.07, 0.5], [0.205, 0.5]]],
      ['HWY 109', [[0.17, 0.5], [0.17, 0.935]]],
      ['ST ALBANS RD', [[0.07, 0.5], [0.07, 0.8], [0.09, 0.91]]],
      ['CLARKSON RD', [[0.255, 0.445], [0.255, 0.8826]]],
      ['FOX CREEK RD', [[0.07, 0.75], [0.305, 0.75]]],
      ['CLAYTON RD', [[0.255, 0.53], [0.7, 0.53]]],
      ['MANCHESTER RD', [[0.07, 0.69], [0.7, 0.5579]]],
      ['WARSON RD', [[0.5, 0.42], [0.5, 0.5998]]],
      ['BIG BEND BLVD', [[0.305, 0.66], [0.5, 0.66]]],
      ['BOWLES AVE', [[0.37, 0.6271], [0.37, 0.8361]]],
      ['GRAVOIS RD', [[0.17, 0.917], [0.62, 0.735], [0.72, 0.63]]],
      // the city
      ['HANLEY RD', [[0.64, 0.29], [0.64, 0.845]]],
      ['KINGSHIGHWAY', [[0.7, 0.1521], [0.7, 0.651]]],
      ['GRAND BLVD', [[0.76, 0.29], [0.75, 0.63]]],
      ['CHIPPEWA ST', [[0.64, 0.63], [0.8467, 0.63]]],
      ['BROADWAY', [[0.79, 0.175], [0.832, 0.29], [0.835, 0.45], [0.848, 0.65], [0.84, 0.74], [0.78, 0.925], [0.77, 0.945]]],
      // South County
      ['LEMAY FERRY RD', [[0.74, 0.63], [0.74, 0.925]]],
      ['REAVIS BARRACKS RD', [[0.56, 0.79], [0.8238, 0.79]]],
      ['BUTLER HILL RD', [[0.5967, 0.845], [0.806, 0.845]]],
      ['RICHARDSON RD', [[0.6, 0.925], [0.78, 0.925]]],
      // Illinois
      ['IL 3', [[0.845, 0.06], [0.86, 0.15], [0.89, 0.25], [0.9, 0.3], [0.9, 0.575], [0.912, 0.66], [0.915, 0.75], [0.905, 0.85], [0.9, 0.9]]],
      ['IL 111', [[0.94, 0.08], [0.94, 0.3]]],
      ['IL 157', [[0.95, 0.36], [0.95, 0.53]]],
      ['NAMEOKI RD', [[0.9, 0.3], [0.955, 0.3]]],
      ['COLLINSVILLE RD', [[0.9, 0.408], [0.95, 0.408]]],
      ['IL 15', [[0.9, 0.575], [0.955, 0.575]]],
    ],
    // Big roads, wider than the main roads: these two were interstates (I-170 and I-255, the south half of the
    // loop) and are boulevards for now. To make one an interstate again, move it back into highways above.
    boulevards: [
      ['INNERBELT EXPY', [[0.552, 0.1684], [0.592, 0.53]]],
      ['JEFFERSON BARRACKS RD', [[0.765, 0.769], [0.785, 0.7675], [0.82, 0.762], [0.85, 0.758], [0.9, 0.75], [0.932, 0.7], [0.932, 0.33], [0.932, 0.29], [0.936, 0.272], [0.94, 0.268]]]
    ],
    // big parks the street grid leaves room for: name, x, y, and the half widths of an oval
    parks: [['Tower Grove Park', 0.728, 0.592, 0.009, 0.0045]],
    // big places marked off in grey on the map, with no streets inside: name, [x0, y0, x1, y1], and the
    // streets that frame them (written like the hand streets below; the generator's grid ends on them)
    zones: [
      // Lambert Airport fills the land between I-270, I-70, New Halls Ferry Rd and the Innerbelt (laid out and
      // built in 08s_lambert.js). Four boxes, as I-270 and the Innerbelt run slanting along its sides: the main one,
      // two under I-270 in the north for the Boeing plant and the hangar, and one in the south-east corner by the
      // Innerbelt. Its roads: the cargo road from New
      // Halls Ferry Rd (carrying on from Chambers Rd), Lambert Airport Dr from the Innerbelt along the front of the
      // terminals, and the Boeing plant's road from the Innerbelt, each ending in a turning circle
      ['Lambert Airport', [0.4775, 0.2525, 0.5585, 0.339], [
        ['p', ['NEW HALLS FERRY RD', [0.47797, 0.28998], [0.48177, 0.29026], [0.48511, 0.29419], [0.49293, 0.29908]], 'c'],
        ['p', ['INNERBELT EXPY', [0.56712, 0.33393], [0.56114, 0.33531], [0.55382, 0.33473], [0.54744, 0.33266], [0.53241, 0.32343]], 'c'],
        ['p', [[0.53974, 0.24005], [0.55515, 0.24968], 'INNERBELT EXPY'], 'c0']]],
      ['Lambert Airport', [0.5235, 0.2375, 0.5585, 0.2525]],
      ['Lambert Airport', [0.5, 0.2425, 0.5235, 0.2525]],
      ['Lambert Airport', [0.5585, 0.315, 0.5665, 0.339]],
      // the Gateway Arch grounds: the riverfront east of Broadway, between the I-70 and I-64 bridges
      ['Gateway Arch', [0.8372, 0.4018, 0.852, 0.4415]],
      // Busch Stadium: four of the downtown grid's blocks (two by two, between the grid streets at x 0.7897 and
      // 0.8119, y 0.4272 and 0.4679, which stay), the ballpark a square at the south end and its car park the
      // rest, to the north; the stadium and the lot are built there (the stadium step in 02b_city.js)
      // (its framing streets run on the grid's own lines round all four blocks, so the blocks beside it fill in)
      ['Busch Stadium', [0.7916, 0.4476, 0.81, 0.466], [['h', 0.4272, 0.7897, 0.8119], ['h', 0.4679, 0.7897, 0.8119], ['v', 0.7897, 0.4272, 0.4679], ['v', 0.8119, 0.4272, 0.4679]]],
      ['Ballpark parking', [0.7916, 0.4291, 0.81, 0.4476]],
      // Forest Park: from Page Ave down to I-64 (stopping short of the Hanley Rd ramps, so the interchange stays
      // outside it) and from the Innerbelt across to Kingshighway; Hanley Rd and Olive Blvd run through it
      ['Forest Park', [0.5885, 0.4235, 0.6975, 0.479]],
      // The Mansion: one block of grounds just across Page Ave from the west end of Forest Park
      ['The Mansion', [0.6025, 0.4088, 0.6095, 0.4175], [['h', 0.4069, 0.6006, 0.6114], ['v', 0.6006, 0.4069, 'PAGE AVE'], ['v', 0.6114, 0.4069, 'PAGE AVE']]],
    ],
    // the street grid (W.plan.streets) is tightest at DOWNTOWN and loosens outward; a town has its own
    // smaller grid round its centre. Past SUBURBS (a share of the map) from downtown and away from every
    // town the land is country, with only a few rural roads.
    downtown: [0.835, 0.428], suburbs: 0.55,
    // the downtown street grid, loosened: inside area ([x0, y0, x1, y1] as map fractions) every generated grid
    // block laid out tighter than along (between the long streets) by across (between the cross streets) gets
    // that spacing, the south St. Louis size. build false: only shown on the map (the New grid chip) to look at;
    // built since the owner approved it
    gridFix: { area: [0.5056, 0.164, 0.845, 0.62], along: 410, across: 750, build: true },
    // towns with no grid of their own: name and reach (a share of the map). Like the outer suburbs, the
    // land round them gets no planned streets for now.
    loose: [['Wildwood', 0.1]],
    // streets laid out by hand, block by block (the generator leaves any block holding one alone):
    //   ['v', x, from, to, end]  a straight street along x, from and to a road name or a y
    //   ['h', y, from, to, end]  the same along y
    //   ['p', [points], end]     a street through the points (smoothed); a road name first or last carries it
    //                            on to that road; the same first and last point makes a loop
    // end: 'c' a cul-de-sac at the far end, 'c0' at the start, 'cc' both. `empty` spots keep a block bare.
    // `area` is the outline of the hand-made section: no block inside it gets generated streets.
    hand: {
      // West County: from St Albans Rd east to Lindbergh Blvd, between Olive Blvd and I-64 to the north and
      // I-44 and Gravois Rd to the south. Old town centres get a grid; the rest is curving residential streets
      // with cul-de-sacs. Streets keep clear of the highways and of the ramps at every interchange.
      area: [[0.07, 0.5], [0.205, 0.5], [0.205, 0.445], [0.4075, 0.445], [0.44, 0.53], [0.5, 0.66], [0.546, 0.765], [0.37, 0.836], [0.17, 0.917],
        [0.17, 0.861], [0.0855, 0.885], [0.07, 0.8]],
      streets: [
        // Wildwood, north of Manchester: two winding roads crossing, loops and cul-de-sacs, big wooded lots
        ['p', ['WILD HORSE CREEK RD', [0.12, 0.51], [0.126, 0.54], [0.118, 0.575], [0.124, 0.61], [0.119, 0.645], 'MANCHESTER RD']],
        ['p', ['ST ALBANS RD', [0.08, 0.583], [0.1, 0.577], [0.118, 0.575], [0.14, 0.58], [0.158, 0.574], 'HWY 109']],
        ['p', [[0.126, 0.54], [0.11, 0.537], [0.095, 0.53], [0.085, 0.52]], 'c'],
        ['p', [[0.1, 0.577], [0.098, 0.56], [0.09, 0.553]], 'c'],
        ['p', ['HWY 109', [0.16, 0.535], [0.145, 0.538], [0.135, 0.528]], 'c'],
        ['p', [[0.14, 0.58], [0.142, 0.6], [0.152, 0.61], [0.162, 0.6], [0.158, 0.574]]],
        ['p', [[0.124, 0.61], [0.105, 0.612], [0.09, 0.62], [0.085, 0.635]], 'c'],
        ['p', ['ST ALBANS RD', [0.08, 0.655], [0.095, 0.652], [0.105, 0.66]], 'c'],
        ['p', [[0.119, 0.645], [0.135, 0.64], [0.15, 0.645]], 'c'],
        ['p', ['HWY 109', [0.16, 0.63], [0.148, 0.625], [0.14, 0.615]], 'c'],
        // Wildwood, between Manchester and Fox Creek
        ['p', ['MANCHESTER RD', [0.1, 0.7], [0.112, 0.718], [0.13, 0.725], [0.15, 0.722], 'HWY 109']],
        ['p', [[0.13, 0.725], [0.129, 0.74], 'FOX CREEK RD']],
        ['p', ['ST ALBANS RD', [0.08, 0.72], [0.092, 0.725], [0.1, 0.735]], 'c'],
        ['p', [[0.15, 0.722], [0.152, 0.705], [0.145, 0.695]], 'c'],
        // Wildwood, south of Fox Creek: country roads
        ['p', ['ST ALBANS RD', [0.085, 0.78], [0.11, 0.79], [0.13, 0.8], [0.15, 0.795], 'HWY 109']],
        ['p', [[0.11, 0.79], [0.112, 0.81], [0.105, 0.83], [0.1, 0.845]], 'c'],
        ['p', ['FOX CREEK RD', [0.135, 0.76], [0.13, 0.8]]],
        ['p', [[0.15, 0.795], [0.148, 0.82], [0.14, 0.84]], 'c'],
        // Ellisville: houses to the north, the old town grid by Manchester Rd
        ['v', 0.1875, 'WILD HORSE CREEK RD', 'MANCHESTER RD'],
        ['h', 0.52, 'HWY 109', 'CHESTERFIELD PKWY'], ['h', 0.545, 'HWY 109', 0.1875], ['h', 0.56, 0.1875, 'CHESTERFIELD PKWY'], ['h', 0.585, 'HWY 109', 'CHESTERFIELD PKWY'],
        ['h', 0.533, 0.1875, 0.198, 'c'], ['h', 0.572, 0.178, 0.1875, 'c0'],
        ['h', 0.6, 'HWY 109', 'CHESTERFIELD PKWY'], ['h', 0.62, 'HWY 109', 'CHESTERFIELD PKWY'], ['h', 0.64, 'HWY 109', 'CHESTERFIELD PKWY'],
        ['v', 0.1785, 0.6, 'MANCHESTER RD'], ['v', 0.196, 0.6, 'MANCHESTER RD'],
        // Chesterfield: a small grid south of I-64, a through street down to Manchester, houses either side
        ['h', 0.487, 'CHESTERFIELD PKWY', 'CLARKSON RD'], ['h', 0.497, 'CHESTERFIELD PKWY', 'CLARKSON RD'], ['h', 0.507, 'CHESTERFIELD PKWY', 'CLARKSON RD'], ['h', 0.517, 'CHESTERFIELD PKWY', 'CLARKSON RD'],
        ['v', 0.23, 0.487, 'MANCHESTER RD'],
        ['p', ['CHESTERFIELD PKWY', [0.215, 0.545], [0.23, 0.55], [0.245, 0.545], 'CLARKSON RD']],
        ['p', ['CHESTERFIELD PKWY', [0.215, 0.6], [0.23, 0.595], [0.245, 0.6], 'CLARKSON RD']],
        ['h', 0.57, 0.23, 0.246, 'c'], ['h', 0.575, 0.213, 0.23, 'c0'], ['h', 0.625, 0.23, 0.247, 'c'], ['h', 0.62, 0.212, 0.23, 'c0'],
        // south of Manchester, from Hwy 109 to Clarkson
        ['p', ['MANCHESTER RD', [0.21, 0.675], [0.205, 0.7], [0.212, 0.725], 'FOX CREEK RD']],
        ['p', ['HWY 109', [0.18, 0.71], [0.195, 0.705], [0.205, 0.7]]],
        ['p', [[0.205, 0.7], [0.22, 0.698], [0.235, 0.703], [0.245, 0.7], 'CLARKSON RD']],
        ['p', [[0.195, 0.705], [0.193, 0.725], [0.185, 0.732]], 'c'],
        ['p', [[0.235, 0.703], [0.237, 0.725], [0.245, 0.73]], 'c'],
        ['p', [[0.22, 0.698], [0.222, 0.68]], 'c'],
        ['p', ['HWY 109', [0.18, 0.685], [0.19, 0.683]], 'c'],
        // Eureka: the town grid, with its main cross street running out to Hwy 109 and Clarkson
        ['h', 0.76, 0.2, 0.24], ['h', 0.77, 0.2, 0.24], ['h', 0.78, 'HWY 109', 'CLARKSON RD'], ['h', 0.79, 0.2, 0.24],
        ['v', 0.2, 'FOX CREEK RD', 0.79], ['v', 0.22, 'FOX CREEK RD', 0.79], ['v', 0.24, 'FOX CREEK RD', 0.79],
        ['p', ['HWY 109', [0.18, 0.772], [0.19, 0.773], [0.2, 0.77]]],
        ['h', 0.82, 'HWY 109', 0.19, 'c'],
        // between I-44 and Gravois
        ['p', ['HWY 109', [0.18, 0.885], [0.2, 0.88], [0.22, 0.872], [0.24, 0.86], 'CLARKSON RD']],
        ['p', [[0.2, 0.88], [0.198, 0.865]], 'c'], ['p', [[0.22, 0.872], [0.223, 0.886]], 'c'],
        ['p', ['CLARKSON RD', [0.265, 0.84], [0.28, 0.832], [0.295, 0.825], 'HWY 141']],
        ['p', [[0.28, 0.832], [0.282, 0.85]], 'c'],
        ['p', ['HWY 141', [0.315, 0.81], [0.335, 0.8], [0.355, 0.79], 'BOWLES AVE']],
        ['v', 0.335, 0.8, 'GRAVOIS RD'], ['h', 0.825, 0.335, 0.355, 'c'], ['h', 0.83, 0.315, 0.335, 'c0'],
        // Clarkson to Hwy 141: a street on x 0.28 runs through from I-64 to Fox Creek, Ballwin's grid by Manchester
        ['p', ['OLIVE BLVD', [0.28, 0.452], [0.282, 0.462]], 'c'],
        ['p', ['CLARKSON RD', [0.265, 0.505], [0.28, 0.51], [0.293, 0.515]], 'c'],
        ['v', 0.28, 0.495, 'CLAYTON RD', 'c0'], ['h', 0.52, 'CLARKSON RD', 0.27, 'c'], ['h', 0.52, 0.29, 'HWY 141', 'c0'],
        ['v', 0.28, 'CLAYTON RD', 0.59],
        ['p', ['CLARKSON RD', [0.265, 0.555], [0.28, 0.56], [0.295, 0.552], 'HWY 141']],
        ['h', 0.545, 0.28, 0.293, 'c'], ['h', 0.575, 0.266, 0.28, 'c0'], ['h', 0.575, 0.28, 0.294, 'c'],
        ['h', 0.59, 'CLARKSON RD', 'HWY 141'], ['h', 0.61, 'CLARKSON RD', 'HWY 141'], ['h', 0.63, 'CLARKSON RD', 'HWY 141'],
        ['v', 0.2675, 0.59, 'MANCHESTER RD'], ['v', 0.28, 0.59, 'MANCHESTER RD'], ['v', 0.2925, 0.59, 'MANCHESTER RD'],
        ['v', 0.28, 'MANCHESTER RD', 'FOX CREEK RD'],
        ['p', ['CLARKSON RD', [0.265, 0.69], [0.28, 0.685], [0.295, 0.69], 'HWY 141']],
        ['h', 0.668, 0.28, 0.294, 'c'], ['h', 0.67, 0.266, 0.28, 'c0'], ['h', 0.71, 0.266, 0.28, 'c0'], ['h', 0.715, 0.28, 0.295, 'c'], ['h', 0.735, 0.28, 0.293, 'c'],
        ['v', 0.27, 'FOX CREEK RD', 0.775, 'c'], ['v', 0.285, 'FOX CREEK RD', 0.772, 'c'],
        // Town and Country, between Hwy 141 and I-270 north of Clayton Rd
        ['p', ['HWY 141', [0.315, 0.465], [0.33, 0.468], [0.335, 0.458]], 'c'],
        ['p', ['OLIVE BLVD', [0.325, 0.452], [0.33, 0.468]]],
        ['p', ['HWY 141', [0.315, 0.51], [0.33, 0.515], [0.345, 0.513]], 'c'],
        ['v', 0.33, 0.515, 'CLAYTON RD'],
        // Manchester: houses north, the town grid by Manchester Rd
        ['v', 0.33, 'CLAYTON RD', 0.57], ['h', 0.55, 'HWY 141', 0.352, 'c'],
        ['h', 0.57, 'HWY 141', 0.355], ['h', 0.59, 'HWY 141', 0.355], ['h', 0.61, 'HWY 141', 0.355],
        ['v', 0.315, 0.57, 'MANCHESTER RD'], ['v', 0.325, 0.57, 'MANCHESTER RD'], ['v', 0.335, 0.57, 'MANCHESTER RD'], ['v', 0.345, 0.57, 'MANCHESTER RD'], ['v', 0.355, 0.57, 'MANCHESTER RD'],
        ['v', 0.325, 'MANCHESTER RD', 'BIG BEND BLVD'], ['v', 0.345, 'MANCHESTER RD', 'BIG BEND BLVD'],
        // Valley Park: a grid between Big Bend and I-44
        ['h', 0.68, 'HWY 141', 'BOWLES AVE'], ['h', 0.7, 'HWY 141', 'BOWLES AVE'],
        ['h', 0.72, 'HWY 141', 0.355],
        ['v', 0.315, 'BIG BEND BLVD', 0.72], ['v', 0.325, 'BIG BEND BLVD', 0.72], ['v', 0.335, 'BIG BEND BLVD', 0.72], ['v', 0.345, 'BIG BEND BLVD', 0.72], ['v', 0.355, 'BIG BEND BLVD', 0.72],
        ['h', 0.735, 'HWY 141', 0.345, 'c'], ['v', 0.325, 0.72, 0.755, 'c'],
        // between Bowles and I-270, south of Big Bend
        ['p', ['BOWLES AVE', [0.38, 0.68], [0.395, 0.677]], 'c'], ['v', 0.395, 'BIG BEND BLVD', 0.677],
        ['p', ['BOWLES AVE', [0.38, 0.705], [0.39, 0.7]], 'c'],
        // Fenton and Sunset Hills, between I-44 and Gravois: one road across, side streets off it
        ['p', ['BOWLES AVE', [0.385, 0.77], [0.41, 0.765], [0.44, 0.758], [0.47, 0.755], [0.49, 0.765], 'GRAVOIS RD']],
        ['v', 0.41, 0.73, 0.765, 'c0'], ['v', 0.41, 0.765, 'GRAVOIS RD'],
        ['v', 0.44, 0.72, 0.758, 'c0'], ['v', 0.44, 0.758, 'GRAVOIS RD'],
        ['v', 0.47, 0.725, 0.755, 'c0'], ['v', 0.47, 0.755, 'GRAVOIS RD'],
        ['h', 0.79, 0.39, 0.43, 'cc'], ['h', 0.785, 0.44, 0.46, 'c'], ['h', 0.74, 0.41, 0.43, 'c'],
        ['p', ['BOWLES AVE', [0.38, 0.81], [0.395, 0.805]], 'c'],
        // Creve Coeur and Frontenac, between I-270 and Lindbergh
        ['p', ['OLIVE BLVD', [0.385, 0.46], [0.388, 0.475], [0.395, 0.485]], 'c'],
        ['p', ['LINDBERGH BLVD', [0.405, 0.47], [0.388, 0.475]]],
        ['p', [[0.388, 0.475], [0.375, 0.478]], 'c'],
        ['h', 0.521, 0.39, 0.425, 'cc'], ['v', 0.405, 0.515, 'CLAYTON RD', 'c0'],
        // Des Peres
        ['p', ['CLAYTON RD', [0.405, 0.545], [0.41, 0.57], [0.42, 0.59], [0.425, 0.6], 'MANCHESTER RD']],
        ['p', [[0.41, 0.57], [0.4, 0.574], [0.392, 0.58]], 'c'],
        ['p', [[0.41, 0.57], [0.425, 0.565], [0.44, 0.568], 'LINDBERGH BLVD']],
        ['p', [[0.42, 0.59], [0.435, 0.592], [0.448, 0.598]], 'c'],
        ['h', 0.545, 0.405, 0.43, 'c'],
        // Kirkwood: a grid either side of Big Bend
        ['v', 0.445, 'MANCHESTER RD', 'BIG BEND BLVD'], ['v', 0.455, 'MANCHESTER RD', 'BIG BEND BLVD'], ['v', 0.465, 'MANCHESTER RD', 'BIG BEND BLVD'],
        ['h', 0.62, 0.445, 'LINDBERGH BLVD'], ['h', 0.64, 0.445, 'LINDBERGH BLVD'],
        ['v', 0.475, 0.62, 'BIG BEND BLVD'],
        ['v', 0.46, 'BIG BEND BLVD', 0.68], ['v', 0.48, 'BIG BEND BLVD', 0.69],
        ['h', 0.67, 0.46, 'LINDBERGH BLVD'], ['h', 0.68, 0.46, 'LINDBERGH BLVD'], ['h', 0.69, 0.48, 'LINDBERGH BLVD'],

        // ---- blocks elsewhere that the roads close in on every side ----
        // Hazelwood, between Missouri Bottom Rd and I-270
        ['p', ['LINDBERGH BLVD', [0.41, 0.228], [0.425, 0.225], [0.44, 0.222], [0.455, 0.215], 'NEW HALLS FERRY RD']],
        ['p', [[0.44, 0.222], [0.442, 0.231]], 'c'],
        // Earth City, between Missouri Bottom Rd, I-270 and I-70: a few business park streets
        ['v', 0.315, 'MISSOURI BOTTOM RD', 0.305, 'c'], ['v', 0.335, 'MISSOURI BOTTOM RD', 0.295, 'c'],
        ['h', 0.275, 0.315, 0.35, 'c'], ['h', 0.29, 0.315, 0.345, 'c'],
        // by the I-270 and I-70 junction, west and east of it
        ['p', ['HWY 141', [0.315, 0.39], [0.325, 0.388], [0.33, 0.38]], 'c'], ['h', 0.405, 'HWY 141', 0.328, 'c'],
        ['p', ['PAGE AVE', [0.385, 0.41], [0.383, 0.395], [0.388, 0.383]], 'c'], ['p', [[0.383, 0.395], [0.393, 0.397]], 'c'],
        // St Ann (a grid) and Overland (curving streets), between Natural Bridge Rd and Page Ave
        ['v', 0.412, 'NATURAL BRIDGE RD', 'PAGE AVE'], ['v', 0.424, 'NATURAL BRIDGE RD', 'PAGE AVE'], ['v', 0.436, 'NATURAL BRIDGE RD', 'PAGE AVE'],
        ['v', 0.448, 'NATURAL BRIDGE RD', 'PAGE AVE'], ['v', 0.46, 'NATURAL BRIDGE RD', 'PAGE AVE'], ['v', 0.472, 'NATURAL BRIDGE RD', 'PAGE AVE'], ['v', 0.484, 'NATURAL BRIDGE RD', 'PAGE AVE'],
        ['h', 0.399, 0.412, 0.484],
        ['p', [[0.484, 0.399], [0.5, 0.401], [0.52, 0.396], [0.54, 0.4], [0.56, 0.398], 'INNERBELT EXPY']],
        ['v', 0.52, 'NATURAL BRIDGE RD', 0.396], ['v', 0.54, 0.4, 'PAGE AVE'],
        ['p', [[0.5, 0.401], [0.502, 0.411]], 'c'], ['p', [[0.52, 0.396], [0.53, 0.387]], 'c'], ['p', [[0.56, 0.398], [0.558, 0.386]], 'c'], ['p', [[0.54, 0.4], [0.55, 0.409]], 'c'],
        // between Page Ave and Olive Blvd
        ['h', 0.4325, 0.372, 'LINDBERGH BLVD', 'c0'],
        ['h', 0.4325, 'WARSON RD', 'INNERBELT EXPY'], ['v', 0.52, 'PAGE AVE', 'OLIVE BLVD'], ['v', 0.545, 'PAGE AVE', 'OLIVE BLVD'],
        // Creve Coeur and Ladue, between Lindbergh and Warson Rd
        ['p', ['LINDBERGH BLVD', [0.43, 0.465], [0.45, 0.468], [0.47, 0.465], [0.485, 0.47], 'WARSON RD']],
        ['v', 0.45, 'OLIVE BLVD', 0.468], ['v', 0.45, 0.468, 0.488, 'c'], ['v', 0.47, 'OLIVE BLVD', 0.465], ['v', 0.47, 0.465, 0.49, 'c'],
        ['p', [[0.485, 0.47], [0.488, 0.485]], 'c'], ['h', 0.48, 0.45, 0.462, 'c'],
        ['h', 0.52, 0.455, 0.475, 'cc'], ['v', 0.465, 0.52, 'CLAYTON RD'],
        ['p', ['CLAYTON RD', [0.475, 0.54], [0.47, 0.56], [0.478, 0.58], 'MANCHESTER RD']],
        ['p', ['LINDBERGH BLVD', [0.46, 0.56], [0.47, 0.56]]],
        ['p', [[0.47, 0.56], [0.485, 0.558], [0.49, 0.57]], 'c'], ['p', [[0.475, 0.54], [0.488, 0.545]], 'c'], ['p', [[0.478, 0.58], [0.492, 0.585]], 'c'],
        // Sunset Hills and Crestwood, between I-270 and Reavis Barracks Rd
        ['p', ['LINDBERGH BLVD', [0.575, 0.77], [0.595, 0.772], [0.615, 0.768], 'HANLEY RD']],
        ['v', 0.595, 0.772, 'REAVIS BARRACKS RD'], ['v', 0.615, 0.768, 'REAVIS BARRACKS RD'],
        ['p', [[0.595, 0.772], [0.597, 0.762]], 'c'], ['h', 0.782, 0.595, 0.615],
        // south of Reavis Barracks: from Lindbergh to Hanley, Hanley to I-55, and Lemay Ferry to Broadway
        ['p', ['LINDBERGH BLVD', [0.58, 0.815], [0.6, 0.818], [0.615, 0.812], 'HANLEY RD']],
        ['v', 0.61, 'REAVIS BARRACKS RD', 'BUTLER HILL RD'],
        ['p', [[0.6, 0.818], [0.598, 0.832]], 'c'], ['h', 0.83, 0.61, 0.628, 'c'], ['p', [[0.58, 0.815], [0.582, 0.801]], 'c'],
        ['v', 0.66, 'REAVIS BARRACKS RD', 'BUTLER HILL RD'], ['h', 0.805, 'HANLEY RD', 0.672, 'c'], ['h', 0.825, 'HANLEY RD', 0.675, 'c'],
        ['p', ['LEMAY FERRY RD', [0.755, 0.815], [0.775, 0.818], [0.795, 0.814], 'BROADWAY']],
        ['v', 0.775, 'REAVIS BARRACKS RD', 'BUTLER HILL RD'], ['h', 0.803, 0.757, 0.795, 'cc'], ['h', 0.832, 0.755, 0.79, 'cc'],
        // Mehlville and Lemay, between I-55, Lemay Ferry Rd and Broadway
        ['v', 0.724, 0.742, 'REAVIS BARRACKS RD', 'c0'], ['h', 0.758, 0.716, 'LEMAY FERRY RD', 'c0'], ['h', 0.78, 0.71, 'LEMAY FERRY RD', 'c0'],
        ['h', 0.779, 'LEMAY FERRY RD', 'BROADWAY'], ['v', 0.77, 'JEFFERSON BARRACKS RD', 'REAVIS BARRACKS RD'], ['v', 0.8, 'JEFFERSON BARRACKS RD', 'REAVIS BARRACKS RD'],
        // Arnold, between Butler Hill Rd, I-55 and Richardson Rd
        ['v', 0.645, 'BUTLER HILL RD', 'RICHARDSON RD'],
        ['h', 0.86, 'LINDBERGH BLVD', 0.645], ['h', 0.86, 0.645, 0.675, 'c'],
        ['p', ['LINDBERGH BLVD', [0.625, 0.88], [0.645, 0.882], [0.665, 0.878], [0.678, 0.88]], 'c'],
        ['h', 0.9, 'LINDBERGH BLVD', 0.67, 'c'],
        // Spanish Lake, by the river between Broadway and I-270: a street in from Broadway
        ['p', ['BROADWAY', [0.812, 0.205], [0.825, 0.203]], 'c'],
      ],
      empty: [],
    },
    // towns and city neighbourhoods: name, x, y, and 1 for the big ones that are named even zoomed right out
    towns: [
      ['St. Louis', 0.81, 0.42, 1], ['North City', 0.73, 0.35], ['Central West End', 0.72, 0.457], ['The Hill', 0.71, 0.545], ['Tower Grove', 0.725, 0.6],
      ['Soulard', 0.815, 0.535], ['South City', 0.77, 0.665],
      ['Earth City', 0.31, 0.3], ['Hazelwood', 0.43, 0.27], ['Bridgeton', 0.425, 0.315], ['Florissant', 0.5, 0.205, 1], ['Black Jack', 0.6, 0.19],
      ['Spanish Lake', 0.745, 0.19], ['Ferguson', 0.61, 0.262], ['Berkeley', 0.5, 0.305], ['Jennings', 0.665, 0.318], ['Bellefontaine Neighbors', 0.79, 0.255],
      ['St. Ann', 0.44, 0.36], ['Overland', 0.515, 0.4], ['Maryland Heights', 0.325, 0.432], ['Creve Coeur', 0.455, 0.447], ['Olivette', 0.54, 0.447],
      ['University City', 0.65, 0.44], ['Clayton', 0.61, 0.515, 1], ['Ladue', 0.535, 0.515], ['Town and Country', 0.335, 0.515], ['Frontenac', 0.42, 0.555],
      ['Chesterfield', 0.235, 0.5, 1], ['Wildwood', 0.11, 0.57, 1], ['Ellisville', 0.195, 0.6], ['Ballwin', 0.28, 0.565], ['Manchester', 0.345, 0.62],
      ['Des Peres', 0.425, 0.61], ['Kirkwood', 0.46, 0.66, 1], ['Webster Groves', 0.57, 0.6], ['Brentwood', 0.58, 0.548], ['Maplewood', 0.66, 0.575],
      ['Shrewsbury', 0.645, 0.645], ['Valley Park', 0.37, 0.71], ['Eureka', 0.22, 0.79, 1], ['Pacific', 0.12, 0.9], ['Fenton', 0.43, 0.79],
      ['Sunset Hills', 0.5, 0.765], ['Crestwood', 0.57, 0.7], ['Affton', 0.66, 0.69], ['Mehlville', 0.72, 0.81], ['Oakville', 0.75, 0.88, 1],
      ['Arnold', 0.6, 0.905], ['Lemay', 0.79, 0.73],
      ['Alton', 0.885, 0.09, 1], ['Wood River', 0.9, 0.17], ['Granite City', 0.915, 0.32], ['East St. Louis', 0.91, 0.43, 1], ['Collinsville', 0.95, 0.345],
      ['Cahokia', 0.905, 0.62], ['Belleville', 0.945, 0.68, 1], ['Columbia', 0.9, 0.83],
    ],
  },
  // landmarks and other fixed spots
  spot: {
    plaza: [0.255, 0.222], home: [0.15, 0.18], shop: [0.112, 0.235],
    // (St. Charles's first: the first police station is where an arrest in St. Charles lets you out; across the
    // river a hospital in the Central West End and one in the county, police downtown, in Clayton and Florissant)
    hosp: [[0.2, 0.165], [0.117, 0.258], [0.715, 0.452], [0.55, 0.62]], police: [[0.235, 0.212], [0.11, 0.2], [0.08, 0.13], [0.808, 0.43], [0.61, 0.52], [0.5, 0.22]],
    courthouse: [0.258, 0.214], casino: [0.226, 0.25], mall: [0.135, 0.272], watertower: [0.16, 0.14],
  },
};
// landmark types: footprint width (along the street) and depth, wall height, set back from the street,
// sign colours (board, letters) and wall and roof colours. 08b_models.js builds each one's look.
const LANDMARK = {
  home: [0, 0, 44, 0, '#2e4a3a', '#f6f0e0', '#efe4cc', '#5b4a44'],
  univ: [420, 170, 96, 90, '#6b1f2a', '#f3e6c8', '#9c4a35', '#4a4744'],
  capitol: [240, 80, 62, 30, '#2e3b2e', '#f1e6c8', '#a65a3e', '#3f3c3a'],
  depot: [150, 70, 36, 40, '#2f4f2f', '#f4e7a8', '#e6c86a', '#46523c'],
  arena: [300, 300, 64, 120, '#14315c', '#ffffff', '#b9bcc2', '#8e98a4'],
  convention: [340, 180, 70, 110, '#0f3f5a', '#ffffff', '#9fb6c4', '#c9d0d4'],
  boathouse: [120, 80, 34, 40, '#3a2a1a', '#f6e0b0', '#9a6b42', '#5a3b2a'],
  restaurant: [110, 70, 56, 20, '#24502e', '#f6f0dc', '#b06b4c', '#4a3a34'],
  diner: [130, 56, 30, 90, '#b3121f', '#ffffff', '#d7dde2', '#a8b0b6'],
  fastfood: [110, 80, 30, 110, '#d62828', '#ffd23f', '#f2e2c4', '#c0392b'],
  pizza: [90, 70, 32, 70, '#1f6b3a', '#ffffff', '#efe2c8', '#8a2b22'],
  cafe: [70, 60, 50, 30, '#0f5c5c', '#f8f2e4', '#d9c8ad', '#3e4a4a'],
  pancake: [120, 90, 26, 90, '#1d4f9c', '#ffffff', '#e8e2d4', '#2a5fb0'],
  drivein: [300, 60, 26, 160, '#20103a', '#ffd23f', '#e8e0d0', '#6c4f9c'],
  bowling: [260, 150, 46, 120, '#3b1c6b', '#ffe066', '#c9b8e8', '#6b5a8c'],
  icecream: [60, 50, 28, 50, '#e85d9c', '#ffffff', '#fbe7f0', '#f2a6c9'],
  brewpub: [180, 100, 52, 60, '#3a2414', '#e8b84a', '#8c4130', '#3f3c3a'],
  fire: [160, 90, 50, 70, '#8a1414', '#ffffff', '#a8352b', '#3f3c3a'],
  school: [260, 140, 34, 120, '#1c3f6e', '#f2f2f2', '#b6704f', '#6d7b84'],
  church: [100, 170, 54, 60, '#3a3a3a', '#f4f0e6', '#f0ece2', '#4f5560'],
  gas: [100, 70, 30, 170, '#0b5d3b', '#ffffff', '#e6e6e0', '#0b5d3b'],
  motel: [260, 60, 52, 90, '#0f4f5f', '#ff8fb0', '#e8d8b8', '#8a5a3a'],
  carwash: [170, 60, 34, 80, '#1565c0', '#ffffff', '#e8eef4', '#4fa3e0'],
  hardware: [200, 120, 44, 130, '#b3121f', '#ffffff', '#cdb79a', '#6f7275'],
  bakery: [70, 60, 50, 20, '#e56f9b', '#fff6e8', '#c08a6a', '#5a4a44'],
  chinese: [110, 80, 34, 70, '#9e1b1b', '#ffd23f', '#c0392b', '#2e7d4f'],
  taco: [90, 70, 30, 70, '#e67e22', '#ffffff', '#f3d28a', '#c0582b'],
  golf: [200, 100, 34, 120, '#1f5c2e', '#ffffff', '#efe6d2', '#3f5a3a'],
  library: [180, 110, 54, 80, '#28324a', '#f4ecd8', '#e6e0d0', '#8e9296'],
  bait: [80, 60, 28, 40, '#14506b', '#f6e7b0', '#7a6a52', '#8a8f94'],
  hangar: [150, 120, 52, 0, '#1f3a5a', '#ffffff', '#c9d0d6', '#8e98a4'],
  fbo: [130, 70, 30, 0, '#1f3a5a', '#ffffff', '#e8e4da', '#5f6b74'],
  mansion: [200, 110, 66, 120, '#1d2a3a', '#f4ecd8', '#f2eee4', '#3d4450'],
};
// what each neighbourhood style builds. Streets are laid in lines `along` apart, crossed every `cross`;
// `cul` is the share of cross streets that stop in a cul-de-sac, `wave` how much the streets curve.
const STYLE = {
  suburb: { along: 460, cross: 1150, cul: 0.6, wave: 150, kind: 'local', build: 'house' },
  town: { along: 380, cross: 480, cul: 0, wave: 0, kind: 'local', build: 'house' },
  oldtown: { along: 300, cross: 340, cul: 0, wave: 0, kind: 'local', build: 'row' },
  campus: { loop: true, kind: 'local', build: 'mid' },
  commercial: { along: 760, cross: 900, cul: 0, wave: 0, kind: 'street', build: 'strip' },
  industrial: { along: 700, cross: 900, cul: 0.4, wave: 0, kind: 'street', build: 'ind' },
  park: { loop: true, kind: 'local', build: 'none' },
  woods: { kind: 'local', build: 'none' },
  farm: { along: 1700, cross: 3000, cul: 0, wave: 220, kind: 'rural', build: 'farm' },
  // only across the river (the city's style grid, cityStyle in 02b_city.js): downtown's towers and the mid-rise
  // ring round it and round the big towns' centres
  downtown: { build: 'tower' }, midrise: { build: 'mid' },
};
// road kinds: lanes each way (or in total when one way), lane width, sidewalk width, median, cruise speed
// The city map names only the major places (MAP_MAJOR, and the plan's towns marked 1). Set MAP_ALL_NAMES
// to true to name every neighbourhood and town again, as before.
const MAP_ALL_NAMES = false;
const MAP_MAJOR = new Set(['Wentzville', 'O\'Fallon', 'St. Peters', 'St. Charles', 'Portage des Sioux', 'West Alton']);
const RK = {
  local: { lanes: 1, laneW: 36, walk: 28, median: 0, speed: 145, oneway: false },
  rural: { lanes: 1, laneW: 38, walk: 0, median: 0, speed: 190, oneway: false },
  street: { lanes: 2, laneW: 34, walk: 32, median: 0, speed: 175, oneway: false },
  avenue: { lanes: 2, laneW: 36, walk: 32, median: 10, speed: 200, oneway: false },
  carriage: { lanes: 3, laneW: 38, walk: 0, median: 0, speed: 330, oneway: true, shoulder: 10 },
  ramp: { lanes: 1, laneW: 44, walk: 0, median: 0, speed: 215, oneway: true, shoulder: 8 },
};
const roadW = e => e.oneway ? e.lanes * e.laneW + 2 * (RK[e.kind].shoulder || 0) : 2 * e.lanes * e.laneW + e.median;
const HW_OFF = 82, HW_HALF = 160; // carriageway offset from a highway's middle, and half the corridor

// ---------- geometry ----------
function catmull(P, step, closed) {
  const out = [], n = P.length;
  const at = k => closed ? P[((k % n) + n) % n] : P[clamp(k, 0, n - 1)];
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), m = Math.max(1, Math.ceil(len / step));
    for (let k = 0; k < m; k++) {
      const t = k / m, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  if (!closed) out.push(P[n - 1].slice());
  return out;
}
function cumLen(P) { const c = [0]; for (let i = 1; i < P.length; i++) c.push(c[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return c; }
function resample(P, step) {
  const c = cumLen(P), L = c[c.length - 1], n = Math.max(1, Math.round(L / step)), out = [];
  let j = 0;
  for (let k = 0; k <= n; k++) {
    const s = L * k / n;
    while (j < P.length - 2 && c[j + 1] < s) j++;
    const t = c[j + 1] > c[j] ? (s - c[j]) / (c[j + 1] - c[j]) : 0;
    out.push([lerp(P[j][0], P[j + 1][0], t), lerp(P[j][1], P[j + 1][1], t)]);
  }
  return out;
}
// each point moved sideways by d (positive to the right of travel)
function offsetPoly(P, d) {
  const n = P.length, out = [];
  for (let i = 0; i < n; i++) {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)];
    let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
    out.push([P[i][0] - ty * d, P[i][1] + tx * d]);
  }
  return out;
}
// like offsetPoly, but with its own distance at each point (a road that widens, like a ramp's flared end)
function offsetPolyV(P, ds) {
  const n = P.length, out = [];
  for (let i = 0; i < n; i++) {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)];
    let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
    out.push([P[i][0] - ty * ds[i], P[i][1] + tx * ds[i]]);
  }
  return out;
}
function pointInPoly(x, y, P) {
  let inside = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const xi = P[i][0], yi = P[i][1], xj = P[j][0], yj = P[j][1];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
// closest point on segment a-b to p: returns [distance, t]
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  const t = l2 > 0 ? clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1) : 0;
  return [Math.hypot(px - ax - dx * t, py - ay - dy * t), t];
}
function segX(a, b, c, d) {
  const rx = b[0] - a[0], ry = b[1] - a[1], sx = d[0] - c[0], sy = d[1] - c[1], den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-9) return null;
  const qx = c[0] - a[0], qy = c[1] - a[1], t = (qx * sy - qy * sx) / den, u = (qx * ry - qy * rx) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [t, u] : null;
}
function bezier(p0, p1, p2, p3, n) {
  const out = [];
  for (let k = 0; k <= n; k++) {
    const t = k / n, u = 1 - t;
    out.push([u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]]);
  }
  return out;
}

// ---------- districts ----------
// the city's own neighbourhoods round the I-64 corridor, for the name banner only (they change no building
// styles, which come from GEO.plan.towns): [name, x, y, reach], map fractions. Nearer than its reach, a
// neighbourhood names the place before the plan's towns do, so the middle of the city never reads as the county.
const HOODS = [
  ['Downtown West', 0.8, 0.432, 0.016], ['Midtown', 0.765, 0.455, 0.018], ['Mill Creek Valley', 0.78, 0.481, 0.017],
  ['The Gate District', 0.772, 0.5, 0.014], ['Botanical Heights', 0.745, 0.515, 0.015], ['The Grove', 0.712, 0.496, 0.014],
  ['LaSalle Park', 0.822, 0.49, 0.012], ['Lafayette Square', 0.8, 0.507, 0.013], ['Compton Heights', 0.765, 0.545, 0.014],
  ['Fox Park', 0.79, 0.532, 0.011], ['Shaw', 0.74, 0.562, 0.014],
];
function districtAt(x, y) {
  if (tileAt(x, y) === WATER) { // (the river whose middle line is nearer)
    let nm = 'Mississippi', bd = 1e18;
    for (const r of world.rivers || []) for (const q of r.mid) { const d = (q[0] - x) * (q[0] - x) + (q[1] - y) * (q[1] - y); if (d < bd) { bd = d; nm = r.name; } }
    return nm + ' River';
  }
  // across the river: the plan's town or neighbourhood whose reach the point is in (world.cityNames), else
  // the county, or Illinois east of the Mississippi
  if (world.planLandAt && world.planLandAt(x, y)) {
    let best = null, bd = 1e9;
    for (const h of HOODS) { const q = Math.hypot(x / WORLD - h[1], y / WORLD - h[2]) / h[3]; if (q < 1 && q < bd) { bd = q; best = h; } }
    if (best) return best[0];
    for (const d of world.cityNames) { const q = Math.hypot(x - d.x, y - d.y) / d.r; if (q < bd) { bd = q; best = d; } }
    return best && bd < 1 ? best.name : world.illinoisAt(x, y) ? 'Illinois' : 'St. Louis County';
  }
  let best = null, bd = 1e9;
  for (const d of world.districts) { const q = Math.hypot(x - d.x, y - d.y) / d.r; if (q < bd) { bd = q; best = d; } }
  return best && bd < 2.6 ? best.name : 'St. Louis County';
}

// ---------- road graph helpers ----------
// a point on an edge at distance s from its start node a: out = [x, y, dirX, dirY, height]
function edgeSample(e, s, out) {
  const c = e.cum, P = e.pts;
  s = clamp(s, 0, e.len);
  let lo = 0, hi = c.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (c[m] <= s) lo = m; else hi = m; }
  const seg = c[hi] - c[lo], t = seg > 0 ? (s - c[lo]) / seg : 0;
  const a = P[lo], b = P[hi];
  out[0] = a[0] + (b[0] - a[0]) * t; out[1] = a[1] + (b[1] - a[1]) * t;
  const l = seg || 1; out[2] = (b[0] - a[0]) / l; out[3] = (b[1] - a[1]) / l;
  out[4] = e.z ? e.z[lo] + (e.z[hi] - e.z[lo]) * t : 0;
  return out;
}
// how far a lane's middle sits from the edge's middle line, to the right of travel
const laneOffset = (e, lane) => e.oneway ? (lane - (e.lanes - 1) / 2) * e.laneW : e.median / 2 + (lane + 0.5) * e.laneW;
// a point in a lane: fwd travels from a to b; s is measured from where the travel starts
function lanePoint(e, fwd, lane, s, out) {
  edgeSample(e, fwd ? s : e.len - s, out);
  if (!fwd) { out[2] = -out[2]; out[3] = -out[3]; }
  let o = laneOffset(e, lane);
  // (where a carriageway narrows to two lanes over a river bridge, its lanes stay where they were as its line moves in:
  // e.fl the flare left at this point, e.tpS which side is its outer one, 02b_city.js)
  if (e.tpS) o -= e.tpS * edgeFl(e, fwd ? s : e.len - s);
  out[0] += -out[3] * o; out[1] += out[2] * o;
  return out;
}
// an edge's flare (e.fl, per point) at distance s along it
function edgeFl(e, s) {
  if (!e.fl) return 0;
  const c = e.cum; let lo = 0, hi = c.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (c[m] <= s) lo = m; else hi = m; }
  const t = c[hi] > c[lo] ? clamp((s - c[lo]) / (c[hi] - c[lo]), 0, 1) : 0;
  return e.fl[lo] + (e.fl[hi] - e.fl[lo]) * t;
}
// the far node of an edge seen from node n, and whether travelling it from n is forward
const edgeFrom = (e, n) => e.a === n ? [e.b, true] : [e.a, false];
const canDrive = (e, fwd) => !e.oneway || fwd;
// traffic lights: group 0 and group 1 take turns; 0 green, 1 yellow, 2 red
function lightPhase(n) { return (game.time + world.nodes[n].off) % 16; }
function lightState(n, grp) {
  const N = world.nodes[n];
  if (!N || N.sig !== 1) return 0;
  const t = lightPhase(n);
  if (grp === 0) return t < 6.5 ? 0 : t < 8 ? 1 : 2;
  return t < 8 ? 2 : t < 14.5 ? 0 : 1;
}
const nodePos = n => [world.nodes[n].x, world.nodes[n].y];
function nearestNode(x, y, filter) {
  let best = 0, bd = 1e18;
  world.nodes.forEach((n, k) => { if (filter && !filter(n)) return; const d = (n.x - x) ** 2 + (n.y - y) ** 2; if (d < bd) { bd = d; best = k; } });
  return best;
}
// the edge nearest a point: { e, s, d, side } (s from node a; side > 0 means right of a-to-b)
function nearestEdge(x, y, maxD, filter) {
  const W = world, gx = Math.floor(x / W.EG), gy = Math.floor(y / W.EG);
  let best = null, bd = maxD || 600;
  for (let cy = gy - 1; cy <= gy + 1; cy++) for (let cx = gx - 1; cx <= gx + 1; cx++) {
    if (cx < 0 || cy < 0 || cx >= W.EGN || cy >= W.EGN) continue;
    for (const id of W.eGrid[cy * W.EGN + cx]) {
      const e = W.edges[id];
      if (filter && !filter(e)) continue;
      const P = e.pts;
      for (let i = 0; i + 1 < P.length; i++) {
        const [d, t] = segDist(x, y, P[i][0], P[i][1], P[i + 1][0], P[i + 1][1]);
        if (d < bd) {
          bd = d;
          const dx = P[i + 1][0] - P[i][0], dy = P[i + 1][1] - P[i][1];
          best = { e, s: e.cum[i] + (e.cum[i + 1] - e.cum[i]) * t, d, side: dx * (y - P[i][1]) - dy * (x - P[i][0]) };
        }
      }
    }
  }
  return best;
}
// the height of the road surface under (x, y) for something at height z: the highest raised road it is on
// and can reach (not one far above it). For each road only its nearest piece counts, so a slope is smooth
// (pieces overlap a little where they join, and the next piece must not lift a car early).
const _gaId = new Int32Array(32), _gaD = new Float32Array(32), _gaH = new Float32Array(32), _gaW = new Float32Array(32);
let _gaHole = false;
// under a highway that runs at ground level: where a sunken road passes under it, this is the tunnel's roof
// (w: how far from the highway's middle line counts; by default the tunnel proper. ROOF_W is the highway's full
// width, out to the outer edge of its lanes, where the ground must stay solid over a cutting)
const ROOF_W = HW_OFF + 3 * 38 / 2 + 10 + 8;
function underRoof(x, y, w) {
  w = w || HW_HALF - 30;
  for (const g of world.roofSegs || []) {
    if (Math.abs(g[0] - x) > 500 && Math.abs(g[2] - x) > 500) continue;
    if (segDist(x, y, g[0], g[1], g[2], g[3])[0] < w) return true;
  }
  return false;
}
// in a highway's tunnel or under its park lid (world.tunSegs): the ground over it is the roof; lid: only a lid
function hwRoofAt(x, y, lid) {
  for (const g of world.tunSegs || []) {
    if (lid && !g[4]) continue;
    if (Math.abs(g[0] - x) > 500 && Math.abs(g[2] - x) > 500) continue;
    if (segDist(x, y, g[0], g[1], g[2], g[3])[0] < HW_OFF + 3 * 38 / 2 + 10 + 12) return true;
  }
  return false;
}
// a highway on its embankment (world.embSegs): what holds it up is an earth bank
function hwBankAt(x, y) {
  for (const g of world.embSegs || []) {
    if (Math.abs(g[0] - x) > 500 && Math.abs(g[2] - x) > 500) continue;
    if (segDist(x, y, g[0], g[1], g[2], g[3])[0] < HW_OFF + 3 * 38 / 2 + 10 + 12) return true;
  }
  return false;
}
// the lowest road surface overhead for something at height z (a deck it is driving under, such as the upper
// deck of a double-deck seen from the lower one), or Infinity: the chase camera stays under it
function ceilingAt(x, y, z) {
  const W = world, gx = Math.floor(x / W.DG), gy = Math.floor(y / W.DG);
  if (gx < 0 || gy < 0 || gx >= W.DGN || gy >= W.DGN) return Infinity;
  let best = Infinity;
  for (const d of W.dGrid[gy * W.DGN + gx] || []) {
    if (d[10]) continue; // (gone in a nuke's fireball: 08zo_ruin.js)
    const [dist, t] = segDist(x, y, d[0], d[1], d[2], d[3]);
    if (dist > d[6]) continue;
    const h = d[4] + (d[5] - d[4]) * t;
    if (h > z + 14 && h < best) best = h;
  }
  return best;
}
function groundAt(x, y, z) {
  _gaHole = false;
  const W = world, gx = Math.floor(x / W.DG), gy = Math.floor(y / W.DG);
  if (gx < 0 || gy < 0 || gx >= W.DGN || gy >= W.DGN) return 0;
  // (the ground itself is at 0, except down a river's bank and on its bed (bedAt, 02c_river.js) and down in a nuke's
  // crater (ruinGround, 08zo_ruin.js))
  let g0 = bedAt(x, y); if (RUIN.n) g0 = Math.min(g0, ruinGround(x, y));
  const L = W.dGrid[gy * W.DGN + gx];
  if (!L) return z + 14 >= g0 ? Math.max(g0, roofAt(x, y, z)) : g0; // (no road surface here: the ground, or a roof)
  let n = 0;
  for (const d of L) {
    if (d[10]) continue; // (gone in a nuke's fireball)
    const [dist, t] = segDist(x, y, d[0], d[1], d[2], d[3]);
    if (dist > d[6]) continue;
    const h = d[4] + (d[5] - d[4]) * t;
    if (h < -0.5 && !d[9] && dist < d[6] - 4) _gaHole = true;
    let k = 0; while (k < n && _gaId[k] !== d[8]) k++;
    if (k === n) { if (n === 32) continue; _gaId[n] = d[8]; _gaD[n] = dist; _gaH[n] = h; _gaW[n] = d[6]; n++; }
    else if (dist < _gaD[k]) { _gaD[k] = dist; _gaH[k] = h; _gaW[k] = d[6]; }
  }
  // the ground itself counts as a surface at 0, except over the open cutting of a sunken road (a deck below 0
  // that is not under a tunnel roof: d[9] is 1 for the roofed pieces), and except for something down in the
  // tunnel under it (the ground is then its roof)
  // the highway's own lanes over a cutting are its roof, solid out to their edge
  if (_gaHole && underRoof(x, y, ROOF_W + 60)) _gaHole = false;
  let best = !_gaHole && z + 14 >= g0 ? g0 : -1e9;
  let bk = -1;
  for (let k = 0; k < n; k++) if (_gaH[k] <= z + 14 && _gaH[k] > best) { best = _gaH[k]; bk = k; }
  // where two road surfaces overlap at nearly the same height (a ramp peeling off a sloping highway), the one
  // whose middle the point is nearer is the one under it, so a car in the lanes is not lifted onto the ramp's edge
  if (bk >= 0) for (let k = 0; k < n; k++) if (k !== bk && _gaH[k] <= z + 14 && _gaH[k] > best - 6 && _gaD[k] / _gaW[k] < _gaD[bk] / _gaW[bk]) bk = k;
  if (bk >= 0) best = _gaH[bk];
  // a building's roof is a surface too (roofAt in 04_physics.js: you can land on one and walk or drive on it)
  const rf = roofAt(x, y, z); if (rf > best) best = rf;
  return best > -1e8 ? best : g0;
}
