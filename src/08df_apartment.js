// ---------- your apartment: One Cardinal Way, Ballpark Village ----------
// The real 29-storey apartment tower beside Busch Stadium, on the corner of the ballpark's car park, facing east
// toward the Arch. You live on the 21st floor and start there: a furnished apartment with glass on three sides, so
// the windows show the real city below (the tower is drawn by its own code, OWN, with see-through glass). Its door
// takes the elevator down to the lobby, whose glass front and doors open onto the street.
// Everything in the two rooms is a thing of its own (APT.objs): it can be targeted with the red dot like a person or
// a car, a gun breaks it (it falls apart into a little heap, with sparks or splinters), and fists or E use it: the
// computer (its pages, 08dg), the TV, the lamps, the fridge, the coffee maker (a cup puts you back on your feet), the
// stereo (the car radio's stations), the bed (sleep till morning)...
// Inside, you are in interior view (INT, below): the camera close behind your shoulder, walking as usual with W A S D,
// the mouse looking round (and up and down); every gun works, but the police never hear about it.
//
// The tower's own frame (OWN): x across its front (+x to the south on the map: it faces east), y up, z toward the
// street (east). Footprint APT.W by APT.D; the lobby's floor is the ground, the apartment's floor APT.AF.
const APT = { W: 200, D: 150, AF: 404, AC: 436, LC: 40, b: null, objs: [] };

// ---- placing it: the south-east corner of the ballpark's car park (genWorld's landmarks stage) ----
APT.place = (W, H) => {
  const Z = (GEO.plan.zones.find(z => z[0] === 'Ballpark parking') || [null, null])[1];
  if (!Z) return;
  const [, , x1, y1] = Z.map(v => v * WORLD), a = -Math.PI / 2;
  const cx = x1 - 34 - APT.D / 2, cy = y1 - 36 - APT.W / 2;
  const b = H.addB({ x: cx, y: cy, hw: APT.W / 2, hd: APT.D / 2, a, ca: Math.cos(a), sa: Math.sin(a), kind: 'lm' },
    { name: 'One Cardinal Way', H: 604, wall: '#7f93a2', roof: '#4e5a66', front: [1, 0], noFlood: true, apt: true });
  APT.b = b;
  H.mark(b, 'One Cardinal Way');
  // (its lights are on: after dark they matter more, as the daylight from the windows goes)
  OWN.add(b, { shell: APT.shell, inside: APT.inside, room: [1.0, 0.95, 0.86, 0.42], roomK: () => 1 + LT.night * 1.1, lights: APT.lights(), near: 2600, extra: M => INT.draw(M) });
};
// once everything is built (just before the lookup grids): clears the car park off its ground, sets the places you
// live (the new spawn by its front door, your car's bay beside it) and its doors
APT.after = (W, tiles, obbFill) => {
  const b = APT.b; if (!b) return;
  const on = (x, y, m) => { const [lx, lz] = OWN.toLocal(b, x, y); return Math.abs(lx) < APT.W / 2 + m && Math.abs(lz) < APT.D / 2 + m; };
  for (let k = W.trees.length - 1; k >= 0; k--) { const tr = W.trees[k]; if (!on(tr.x, tr.y, 30)) continue; W.trees.splice(k, 1); const key = Math.floor(tr.y / T) * MAP + Math.floor(tr.x / T), A = W.tGrid.get(key); if (A) { A.splice(A.indexOf(tr), 1); if (!A.length) W.tGrid.delete(key); } }
  W.lamps = W.lamps.filter(l => !on(l.x, l.y, 4));
  // (the car park's bays round it, and where your own car waits: its bay on the tower's north side, facing the street)
  const bay = OWN.toMap(b, APT.W / 2 + 46, 34), bayA = OWN.heading(b, Math.PI / 2);
  W.parkSlots = W.parkSlots.filter(s => !on(s.x, s.y, 50) && Math.hypot(s.x - bay[0], s.y - bay[1]) > 60);
  W.spots = W.spots.filter(s => !on(s[0], s[1], 40)); W.pickupSpots = W.pickupSpots.filter(s => !on(s[0], s[1], 40));
  // your house in St. Charles stays yours: its driveway still takes cars into your garage
  W.places.houseCar = W.places.startCar; W.places.houseSpawn = W.places.spawn;
  W.places.startCar = { x: bay[0], y: bay[1], a: bayA };
  const door = OWN.toMap(b, 0, APT.D / 2 + 22);
  W.places.spawn = { x: door[0], y: door[1], dir: OWN.heading(b, Math.PI / 2) };
  W.places.apt = { x: b.x, y: b.y };
  W.landmarks.unshift({ x: b.x, y: b.y, name: 'Your Apartment', type: 'home', b });
  // the doors: in from the street, and inside (the apartment's front door, the elevators, the lobby's doors out)
  DOORS.list.push({ x: door[0], y: door[1], r: 34, label: 'Enter One Cardinal Way', ok: () => !INT.on && game.mode !== 'story' && !RUIN.wrecked(b, APT.AF + 40), act: () => INT.enterLobby() });
  const IN = (lx, lz, z, r, label, room, act) => { const p = OWN.toMap(b, lx, lz); DOORS.list.push({ x: p[0], y: p[1], z, r, label, ok: () => INT.on && INT.room === room, act }); };
  IN(APT.aptDoor[0], APT.aptDoor[1] + 6, APT.AF, 16, 'Take the elevator down to the lobby', 'apt', () => INT.ride('lobby'));
  for (const x of [-32, 0, 32]) IN(x, 12, 0, 14, 'Elevator up to your apartment', 'lobby', () => INT.ride('apt'));
  IN(0, 64, 0, 22, 'Go out to the street', 'lobby', () => INT.exitToStreet());
  W.spills.push({ x: door[0], y: door[1], r: 110, c: [1.0, 0.92, 0.78], a: 0.4 });
};
APT.aptDoor = [-24, 4];

// ---- colours ----
const AC = {
  wood: [168, 128, 88], walnut: [104, 74, 52], oak: [186, 150, 108], wall: [234, 228, 216], ceil: [242, 240, 236], trimW: [246, 244, 238],
  cab: [46, 52, 60], quartz: [232, 230, 224], steel: [190, 194, 198], dark: [24, 24, 28], black: [14, 14, 16], glass: [150, 190, 210],
  fabric: [86, 98, 120], cushion: [204, 172, 122], linen: [236, 236, 232], duvet: [60, 90, 130], leaf: [58, 118, 62], leaf2: [84, 146, 70], pot: [206, 196, 184],
  stone: [214, 210, 202], stoneD: [168, 162, 152], brass: [196, 160, 80], leather: [120, 72, 46], rugA: [128, 64, 52], rugB: [64, 76, 96], frame: [40, 42, 46],
};

// ---- the tower, outside ----
APT.shell = K => {
  const w = APT.W / 2, d = APT.D / 2, AF = APT.AF, AC2 = APT.AC, glassT = [126, 158, 178], fin = [232, 234, 236], stone = [196, 192, 184];
  // the base: the lobby's glass front, stone round the sides and back
  K.wall([w, d], [w, -d], 0, 48, stone, FACADE.plain); K.wall([w, -d], [-w, -d], 0, 48, stone, FACADE.plain); K.wall([-w, -d], [-w, d], 0, 48, stone, FACADE.plain);
  K.wall([-w, d], [w, d], 40, 48, [62, 66, 72]);
  for (const sd of [-1, 1]) { K.box(sd * w - 3, 0, d - 3, sd * w + 3, 48, d + 2, stone); } // (the stone piers at its front corners)
  // the lobby's glass, in tall panes between dark steel mullions, the doors in the middle
  K.box(-w + 3, 0.4, d - 0.6, -14, 40, d + 0.2, glassT, 20); K.box(14, 0.4, d - 0.6, w - 3, 40, d + 0.2, glassT, 20);
  for (let x = -w + 3; x <= w - 3; x += 16.4) if (Math.abs(x) > 16) K.box(x - 0.7, 0, d - 0.9, x + 0.7, 40, d + 0.9, [44, 48, 54]);
  K.box(-w + 3, 26.5, d - 0.9, w - 3, 27.5, d + 0.9, [44, 48, 54]);
  // (the sliding doors, open a hand's width, and their frame)
  for (const sd of [-1, 1]) { K.box(sd * 15, 0, d - 1, sd * 16.4, 30, d + 1, [44, 48, 54]); K.box(sd * 13.6, 0.4, d - 0.3, sd * 2, 29, d + 0.3, glassT, 20); K.box(sd * 2, 0.4, d - 0.4, sd * 2.6, 29, d + 0.4, [44, 48, 54]); }
  K.box(-16.4, 29, d - 1, 16.4, 31, d + 1, [44, 48, 54]);
  // the entrance canopy: a thin white slab out over the drop-off, lit underneath, the tower's name lettered on its edge
  K.box(-46, 44, d, 46, 47, d + 34, [238, 238, 236]); K.box(-46, 43.4, d + 2, 46, 44, d + 32, [255, 248, 230], 16);
  NEON3.text(K, 'ONE CARDINAL WAY', { x: 0, y: 44.6, z: d + 34.4, h: 2.2, col: [250, 250, 255], r: 0.16 });
  // the tower: blue-grey glass, a white fin up every bay, slab edges every floor; two stretches, below and above your floor
  const tower = (y0, y1) => {
    K.wall([-w, d], [w, d], y0, y1, glassT, FACADE.curtain); K.wall([w, d], [w, -d], y0, y1, glassT, FACADE.curtain);
    K.wall([w, -d], [-w, -d], y0, y1, [176, 178, 176], FACADE.grid); K.wall([-w, -d], [-w, d], y0, y1, glassT, FACADE.curtain);
    K.ribs(K.rect(w, d), y0, y1, 25, 1.6, 2.4, fin, true);
    for (let y = y0 + 20; y < y1 - 2; y += 40) K.band(K.rect(w, d), y - 0.6, 1.2, 0.8, fin);
    // (the corner balconies: a slab and a glass rail on every other floor at the front corners)
    for (let y = y0 + 20; y < y1 - 10; y += 40) for (const sd of [-1, 1]) { K.box(sd * (w - 30), y - 1, d, sd * w, y, d + 10, [222, 224, 226]); K.box(sd * (w - 30), y, d + 9.4, sd * w, y + 6, d + 10, [160, 200, 220], 20); }
  };
  tower(48, AF - 8); tower(AC2 + 8, 560);
  // your floor: white spandrels above and below, glass all along the front and down both sides as far as the apartment goes
  for (const [y0, y1] of [[AF - 8, AF], [AC2, AC2 + 8]]) K.ring(K.rect(w + 0.4, d + 0.4), y0, y1, fin);
  K.wall([w, -d], [-w, -d], AF, AC2, [176, 178, 176], FACADE.plain);
  for (const sd of [-1, 1]) K.wall(sd > 0 ? [w, 2] : [-w, -d], sd > 0 ? [w, -d] : [-w, 2], AF, AC2, glassT, FACADE.curtain);
  K.box(-w + 0.6, AF, d - 0.6, w - 0.6, AC2, d + 0.2, glassT, 20);
  for (const sd of [-1, 1]) K.box(sd * w - 0.2, AF, 2, sd * w + 0.6 * sd, AC2, d - 0.6, glassT, 20);
  for (let x = -w; x <= w; x += 24) K.box(x - 0.8, AF, d - 1, x + 0.8, AC2, d + 1, [40, 44, 50]);
  for (const sd of [-1, 1]) for (let z = 2; z <= d; z += 23.5) K.box(sd * w - 1, AF, z - 0.8, sd * w + 1, AC2, z + 0.8, [40, 44, 50]);
  // the crown: a setback penthouse and the mechanical screen with a lit band round it
  K.prism(K.rect(w, d), 560, 566, fin, 0, [92, 98, 104]);
  K.wall([-w + 10, d - 10], [w - 10, d - 10], 566, 590, glassT, FACADE.curtain); K.wall([w - 10, d - 10], [w - 10, -d + 10], 566, 590, glassT, FACADE.curtain);
  K.wall([w - 10, -d + 10], [-w + 10, -d + 10], 566, 590, glassT, FACADE.curtain); K.wall([-w + 10, -d + 10], [-w + 10, d - 10], 566, 590, glassT, FACADE.curtain);
  K.cap(K.rect(w - 10, d - 10), 590, [96, 100, 104]);
  K.ribs(K.rect(w - 30, d - 30), 590, 604, 4, 1, 1.4, [200, 204, 206]);
  K.cap(K.rect(w - 30, d - 30), 603.5, [110, 114, 118]);
  K.box(-w + 10, 586, d - 10.6, w - 10, 588, d - 9.4, [255, 240, 210], 2);
};

// ---- the two rooms, the shell of them: floors, walls, ceilings and the fixed fittings ----
APT.inside = K => {
  const w = 97, AF = APT.AF, AC2 = APT.AC, LC = APT.LC;
  // a wall seen from inside: from a to b with the room on its left as seen from above (+z toward you)
  const iw = (a, b, y0, y1, c) => K.wall(a, b, y0, y1, c);
  // ===== the apartment =====
  K.box(-w - 2, AF - 2, 2, w + 2, AF + 0.2, 74, AC.wood); // (the oak floor)
  for (let x = -w; x < w; x += 7.4) K.box(x, AF + 0.2, 4, x + 0.12, AF + 0.24, 72, [150, 112, 76]); // (its boards)
  K.cap([[-w - 1, 74], [w + 1, 74], [w + 1, 2], [-w - 1, 2]], AC2, AC.ceil, false);
  iw([-w, 4], [w, 4], AF, AC2, AC.wall); // (the back wall: the hall is behind it)
  K.box(-w, AF, 4, w, AF + 1.6, 4.6, AC.trimW); // (the skirting)
  // the partition between the living room and the bedroom, with its doorway
  K.box(29.5, AF, 4, 32.5, AC2, 9, AC.wall); K.box(29.5, AF, 27, 32.5, AC2, 72, AC.wall); K.box(29.5, AF + 23, 9, 32.5, AC2, 27, AC.wall);
  K.box(29.2, AF, 8.6, 32.8, AF + 23.4, 9.4, AC.trimW); K.box(29.2, AF, 26.6, 32.8, AF + 23.4, 27.4, AC.trimW); K.box(29.2, AF + 22.6, 8.6, 32.8, AF + 23.4, 27.4, AC.trimW);
  // the front door to the hall and the bathroom door (shut)
  const door = (x0, x1, col) => { K.box(x0 - 1, AF, 4, x1 + 1, AF + 23.6, 5, AC.trimW); K.box(x0, AF, 4.4, x1, AF + 22.6, 5.4, col); K.box(x1 - 2.2, AF + 10, 5.4, x1 - 0.8, AF + 10.6, 6.4, AC.brass); };
  door(APT.aptDoor[0] - 6, APT.aptDoor[0] + 6, [70, 58, 48]); door(35, 43, [236, 234, 228]);
  K.box(APT.aptDoor[0] - 2, AF + 19.6, 5.4, APT.aptDoor[0] + 2, AF + 20.8, 5.8, AC.brass); // (the apartment number plate)
  // ceiling lights: recessed panels, and a pendant over the island and the dining table
  for (const [x, z] of [[-70, 22], [-30, 22], [-30, 56], [0, 44], [-70, 56], [62, 20], [62, 52], [14, 20]]) K.box(x - 4, AC2 - 0.6, z - 4, x + 4, AC2 - 0.1, z + 4, [255, 248, 230], 16);
  for (const [x, z] of [[-78, 24.5], [-66, 24.5], [-31, 41]]) { K.box(x - 0.15, AC2 - 8, z - 0.15, x + 0.15, AC2, z + 0.15, AC.dark); K.cone(x, AC2 - 11, z, 2.6, 3.2, AC.dark, 12); K.box(x - 1, AC2 - 11.6, z - 1, x + 1, AC2 - 10.8, z + 1, [255, 236, 190], 16); }
  // the kitchen: base cabinets and the quartz counter along the back wall, upper cabinets, the cooker hood, a tiled
  // splashback
  K.box(-85.5, AF, 4.6, -45, AF + 8.6, 10.5, AC.cab); K.box(-86, AF + 8.6, 4.6, -44.6, AF + 9.4, 11, AC.quartz);
  K.box(-85.5, AF + 9.4, 4.4, -45, AF + 15, 4.8, [208, 214, 218]);
  for (let x = -85; x < -45; x += 1.6) K.box(x, AF + 9.4, 4.8, x + 0.08, AF + 15, 4.9, [188, 194, 198]);
  for (let x = -85; x < -45.5; x += 8) { K.box(x + 0.4, AF + 1, 10.5, x + 7.6, AF + 8, 10.7, [52, 58, 66]); K.box(x + 3.4, AF + 6.4, 10.7, x + 4.6, AF + 6.8, 11.2, AC.steel); }
  K.box(-85.5, AF + 15, 4.6, -45, AF + 23, 8.4, AC.cab);
  for (let x = -85; x < -45.5; x += 8) K.box(x + 0.4, AF + 15.4, 8.4, x + 7.6, AF + 22.6, 8.6, [52, 58, 66]);
  K.box(-73, AF + 18, 4.6, -63, AF + 23, 10, AC.steel); K.box(-71.5, AF + 15.6, 5, -64.5, AF + 18, 9.6, AC.steel);
  // the island's cabinets are part of the island (an object); the room's rugs
  K.box(-8, AF + 0.24, 30, 22, AF + 0.5, 57, AC.rugA); K.box(-6, AF + 0.5, 32, 20, AF + 0.56, 55, [158, 92, 74]);
  K.box(46, AF + 0.24, 22, 76, AF + 0.5, 40, AC.rugB);
  // the window sills and a radiator shelf along the glass, and the blinds rolled up at the head of each pane
  K.box(-w, AF, 70.5, w, AF + 1.4, 72, [60, 64, 70]);
  K.box(-w, AC2 - 3.4, 70.2, w, AC2 - 1, 72, [228, 226, 220]);
  // ===== the lobby =====
  K.box(-w - 2, -1, 2, w + 2, 0.15, 74, [218, 214, 206]); // (stone tiles)
  for (let x = -w; x < w; x += 12) K.box(x, 0.15, 2, x + 0.15, 0.2, 72, [190, 186, 178]);
  for (let z = 4; z < 72; z += 12) K.box(-w, 0.15, z, w, 0.2, z + 0.15, [190, 186, 178]);
  K.cap([[-w - 1, 74], [w + 1, 74], [w + 1, 2], [-w - 1, 2]], LC, [236, 232, 224], false);
  // the side walls (inside faces), in warm wood panels, the elevator wall in stone
  iw([-w, 72], [-w, 4], 0, LC, [150, 112, 76]); iw([w, 4], [w, 72], 0, LC, [150, 112, 76]);
  for (const sd of [-1, 1]) for (let z = 8; z < 72; z += 8) K.box(sd * (w - 0.5), 0, z, sd * w, LC, z + 0.3, [120, 88, 60]);
  iw([-w, 4], [w, 4], 0, LC, AC.stone);
  // the three elevators: brushed steel doors in a dark stone surround, the call buttons, the floor numbers over them
  for (const x of [-32, 0, 32]) {
    K.box(x - 9.5, 0, 4, x + 9.5, 27, 5.2, [60, 58, 56]);
    K.box(x - 7, 0, 5.2, x - 0.15, 24, 5.6, [176, 180, 184]); K.box(x + 0.15, 0, 5.2, x + 7, 24, 5.6, [176, 180, 184]);
    K.box(x - 0.15, 0, 5.4, x + 0.15, 24, 5.7, [40, 40, 44]);
    K.box(x + 10.5, 11, 4, x + 12.5, 15, 5, [70, 70, 74]); K.box(x + 11, 11.8, 5, x + 12, 12.6, 5.3, [255, 220, 140], 16); K.box(x + 11, 13.4, 5, x + 12, 14.2, 5.3, [255, 220, 140], 16);
    K.box(x - 4, 28.5, 4, x + 4, 31, 5, AC.black); K.box(x - 3, 29, 5, x + 3, 30.5, 5.3, [255, 150, 60], 16);
  }
  // the coffered ceiling's light troughs and a row of pendants down the middle
  for (let x = -80; x <= 80; x += 32) K.box(x - 10, LC - 0.6, 14, x + 10, LC - 0.1, 62, [255, 246, 226], 16);
  for (const z of [24, 46]) { K.box(-0.2, LC - 10, z - 0.2, 0.2, LC, z + 0.2, AC.brass); K.dome(0, LC - 13, z, 4, 3, AC.brass, 14); K.box(-1.6, LC - 13.4, z - 1.6, 1.6, LC - 12.9, z + 1.6, [255, 230, 180], 16); }
  // the entrance mat and the big rug in the sitting area
  K.box(-14, 0.2, 60, 14, 0.5, 71, [50, 50, 54]); K.box(42, 0.2, 22, 86, 0.45, 62, [110, 70, 50]); K.box(44, 0.45, 24, 84, 0.5, 60, [150, 104, 70]);
  // the doors out: their inside frame
  for (const sd of [-1, 1]) K.box(sd * 15, 0, 71, sd * 16.4, 30, 73, [44, 48, 54]);
};
// the rooms' lights, for graphics cards: the ceiling's and the lamps' (those switched by a lamp's state)
APT.lights = () => [
  [-60, APT.AC - 3, 30, 110, [1.0, 0.92, 0.78]], [0, APT.AC - 3, 44, 110, [1.0, 0.92, 0.78]], [62, APT.AC - 3, 36, 100, [1.0, 0.9, 0.74]],
  [-48, APT.LC - 4, 36, 140, [1.0, 0.94, 0.82]], [48, APT.LC - 4, 36, 140, [1.0, 0.94, 0.82]],
];

// ---- the things in the rooms ----
// Each: id, name, room ('apt' or 'lobby'), at [x, z] in the tower's frame, y (the red dot's height above the floor),
// r (its size, for aiming and shooting), box [x0, z0, x1, z1] (what you bump into; null for small things), top (its
// height, for the camera), hp (how much shooting it takes), kind (how it breaks: wood, soft, metal, electric, glass,
// plant, stone), col (the colour of its pieces), states (2 if it switches: on and off, open and shut), lamp (a light
// it gives when on: [y, reach, colour]), verb(o) (what E or a punch does to it, shown over it), use(o), and model(K,
// s, B): its geometry in state s, B a box measured up from its room's floor.
const APT_TV = ['Channel 5: the Cardinals lead in the seventh', 'Weather: clear over the river tonight', 'A cooking show. Toasted ravioli, again', 'Highway cams: I-64 is moving',
  'An old movie about a man and his car', 'Local news: the Arch draws record crowds', 'A nature show about the Mississippi'];
const APT_BOOKS = ['"The River Road", a thriller', '"Gateway: A History of the Arch"', '"Car Maintenance for Beginners"', '"Toasted Ravioli and Other Wonders"', '"Highways of Missouri, 1956"', '"How to Win at Cards"'];
const APT_ART = ['A print of the Eads Bridge at dusk', 'A painting of the riverfront in summer', 'An abstract in red and blue', 'A photograph of Forest Park in the snow'];
APT.things = () => {
  const L = [], F = APT.AF;
  const add = o => L.push(Object.assign({ room: 'apt', hp: 40, kind: 'wood', r: 5, y: 5, states: 1, state: 0, top: 10, col: AC.walnut, box: null }, o));
  const say = (t, d) => () => { toast(typeof t === 'function' ? t() : t, d || 3); sfxClick(); };
  const heal = n => { player.hp = Math.min(100, player.hp + n); };
  // ---- the living room ----
  add({ id: 'tv', name: 'TV', key: true, at: [28, 43], y: 12, r: 7.5, kind: 'electric', col: AC.dark, hp: 30, states: 2, top: 17,
    verb: o => o.state ? 'Turn off the TV' : 'Turn on the TV', use: o => { o.state ^= 1; toast(o.state ? pick(APT_TV) : 'TV off', 3); sfxClick(); },
    model: (K, s, B) => {
      B(27.4, 8, 35.4, 28.6, 16.6, 50.6, AC.black); B(27.2, 8.3, 35.8, 27.4, 16.3, 50.2, s ? [20, 40, 70] : [12, 14, 18], s ? 16 : 3);
      if (s) { B(27.1, 8.5, 36, 27.2, 12, 50, [40, 140, 60], 16); B(27.1, 12, 36, 27.2, 16.1, 50, [70, 130, 210], 16); B(27.0, 14.6, 37, 27.1, 15.6, 43, [250, 250, 250], 16); B(27.0, 14.6, 43, 27.1, 15.6, 45, [210, 40, 40], 16); B(27.0, 9.2, 40, 27.1, 10.6, 41, [250, 250, 250], 16); }
      B(28.4, 11, 41.5, 29.4, 13, 44.5, [60, 60, 64]);
    } });
  add({ id: 'console', name: 'media console', at: [27, 43], y: 2.5, r: 6, box: [24.4, 33, 29.4, 53], top: 5, kind: 'wood', hp: 60,
    verb: () => 'Open the drawers', use: say('Cables, remotes and a takeout menu from The Hill'),
    model: (K, s, B) => { B(24.6, 0.6, 33, 29.4, 5, 53, AC.walnut); B(24.4, 0, 33.4, 29.2, 0.6, 52.6, AC.dark); for (const z of [34, 39.5, 45, 50.5]) B(24.3, 1.2, z - 0.2, 24.6, 4.4, z + 4.4, [120, 88, 62]); } });
  add({ id: 'stereo', name: 'stereo', at: [26.8, 43], y: 6, r: 3, kind: 'electric', col: AC.dark, hp: 20,
    verb: () => INT.music ? 'Change the station' : 'Turn on the music', use: () => INT.stereo(),
    model: (K, s, B) => { B(25, 5, 40.5, 28.6, 7.2, 45.5, [30, 30, 34]); B(24.9, 5.6, 41.4, 25, 6.6, 44.6, [80, 180, 255], 16); B(24.9, 5.4, 41.4, 25, 5.6, 42, [200, 200, 200]); } });
  for (const [id, z] of [['speakerL', 30], ['speakerR', 56]]) add({ id, name: 'speaker', at: [27, z], y: 6, r: 2.6, box: [25, z - 2, 29, z + 2], top: 11.5, kind: 'electric', col: AC.dark, hp: 25,
    verb: () => 'Knock on the speaker', use: say('Thump. Good bass'),
    model: (K, s, B) => { B(25, 0, z - 2, 29, 11.5, z + 2, [26, 26, 30]); for (const y of [3, 7.4]) { B(24.9, y - 1.3, z - 1.3, 25, y + 1.3, z + 1.3, [50, 50, 56]); B(24.8, y - 0.5, z - 0.5, 24.9, y + 0.5, z + 0.5, [12, 12, 14]); } B(24.9, 9.8, z - 0.6, 25, 10.8, z + 0.6, [60, 60, 66]); } });
  add({ id: 'sofa', name: 'sofa', at: [0.5, 43], y: 5, r: 11, box: [-4, 32, 5, 54], top: 9, kind: 'soft', col: AC.fabric, hp: 90,
    verb: () => 'Sit on the sofa', use: () => { heal(5); toast('You sink into the sofa for a minute. Comfy', 3); sfxClick(); },
    model: (K, s, B) => {
      B(-4, 1, 32, 5, 4, 54, AC.fabric); B(-4, 4, 32, -1.4, 9, 54, AC.fabric); B(-4, 1, 32, 5, 6.6, 34.4, AC.fabric); B(-4, 1, 51.6, 5, 6.6, 54, AC.fabric);
      for (const z of [34.6, 43.2]) B(-1.2, 4, z, 4.8, 5.4, z + 8.2, [104, 116, 138]);
      for (const z of [34.8, 43.4]) B(-1.4, 5.2, z, -0.4, 8.6, z + 7.8, [104, 116, 138]);
      B(-0.6, 5.2, 35.5, 0.8, 8, 39, AC.cushion); B(-0.6, 5.2, 48, 0.8, 8, 51.4, [180, 90, 70]);
      for (const [x, z] of [[-3.4, 32.6], [4.4, 32.6], [-3.4, 53.4], [4.4, 53.4]]) B(x - 0.4, 0, z - 0.4, x + 0.4, 1, z + 0.4, AC.black);
    } });
  add({ id: 'ctable', name: 'coffee table', at: [11, 43], y: 4, r: 5, box: [8, 37, 14, 49], top: 4.4, kind: 'wood', hp: 45,
    verb: () => 'Leaf through a magazine', use: say('"St. Louis Magazine": the best toasted ravioli in town, ranked'),
    model: (K, s, B) => { B(8, 3.6, 37, 14, 4.2, 49, AC.walnut); for (const [x, z] of [[8.6, 37.6], [13.4, 37.6], [8.6, 48.4], [13.4, 48.4]]) B(x - 0.4, 0, z - 0.4, x + 0.4, 3.6, z + 0.4, AC.black); B(9, 4.2, 39, 12, 4.6, 43, [200, 60, 60]); B(10, 4.2, 45, 12.6, 5.4, 47.6, [230, 230, 224]); } });
  add({ id: 'armchair', name: 'armchair', at: [12, 64], y: 4, r: 5, box: [8, 60, 16, 68], top: 8.5, kind: 'soft', col: AC.leather, hp: 60,
    verb: () => 'Sit in the armchair', use: say('A good chair for watching the Arch light up'),
    model: (K, s, B) => { B(8, 1, 60, 16, 4.2, 68, AC.leather); B(8, 4.2, 60, 10, 8.6, 68, AC.leather); B(8, 1, 60, 16, 6, 61.6, AC.leather); B(8, 1, 66.4, 16, 6, 68, AC.leather); B(10, 4.2, 61.6, 15.8, 5, 66.4, [140, 88, 58]); for (const [x, z] of [[8.6, 60.6], [15.4, 60.6], [8.6, 67.4], [15.4, 67.4]]) B(x - 0.4, 0, z - 0.4, x + 0.4, 1, z + 0.4, AC.walnut); } });
  add({ id: 'floorlamp', name: 'floor lamp', at: [-7, 60], y: 15, r: 2.6, kind: 'glass', col: [230, 220, 200], hp: 12, states: 2, state: 1, lamp: [16, 70, [1.0, 0.82, 0.56]], top: 18,
    verb: o => o.state ? 'Switch off the lamp' : 'Switch on the lamp', use: o => { o.state ^= 1; sfxClick(); },
    model: (K, s, B) => { K.cyl(-7, F, 60, 1.8, 0.5, AC.black, 12); K.cyl(-7, F + 0.5, 60, 0.25, 14, AC.brass, 6); K.cyl(-7, F + 13.4, 60, 2.4, 4, s ? [200, 160, 110] : [226, 214, 196], 14, s ? 16 : 0); } });
  add({ id: 'books', name: 'bookshelf', at: [-7, 6.4], y: 10, r: 6, box: [-14, 4.4, 0, 8.4], top: 20, kind: 'wood', hp: 70,
    verb: () => 'Take down a book', use: say(() => 'You leaf through ' + pick(APT_BOOKS)),
    model: (K, s, B) => {
      B(-14, 0, 4.6, 0, 20, 5, AC.walnut); B(-14, 0, 4.6, -13.4, 20, 8.4, AC.walnut); B(-0.6, 0, 4.6, 0, 20, 8.4, AC.walnut);
      for (const y of [0, 4.8, 9.6, 14.4, 19.4]) B(-14, y, 4.6, 0, y + 0.6, 8.4, AC.walnut);
      for (let sh = 0; sh < 4; sh++) { let x = -13.2; while (x < -1.2) { const h = hash2(x * 3.1, sh), bw = 0.6 + h * 0.7, bh = 2.6 + hash2(sh, x) * 1.4; if (x + bw > -0.8) break; B(x, sh * 4.8 + 0.6, 5.2, x + bw, sh * 4.8 + 0.6 + bh, 7.8, [[150, 40, 40], [40, 70, 130], [60, 110, 70], [200, 170, 90], [60, 60, 64], [230, 226, 214]][Math.floor(hash2(sh * 7, x * 13) * 6)]); x += bw + 0.08; } }
    } });
  add({ id: 'desk', name: 'desk', at: [14, 7.8], y: 6, r: 6, box: [6, 4.6, 22, 11], top: 7.6, kind: 'wood', hp: 60,
    verb: () => 'Tidy the desk', use: say('You stack the bills. Most of them are parking tickets'),
    model: (K, s, B) => { B(6, 7, 4.6, 22, 7.6, 11, AC.walnut); B(6, 0, 4.8, 6.8, 7, 10.8, AC.walnut); B(21.2, 0, 4.8, 22, 7, 10.8, AC.walnut); B(6.8, 5.4, 4.8, 21.2, 7, 5.4, AC.walnut); B(16, 7.6, 7.8, 19, 7.8, 10, [240, 240, 236]); } });
  add({ id: 'computer', name: 'computer', key: true, at: [14, 6.6], y: 11, r: 4.5, kind: 'electric', col: AC.dark, hp: 25, top: 14,
    verb: () => 'Use the computer', use: () => INT.openPC(),
    model: (K, s, B) => {
      B(13.4, 7.6, 5.4, 14.6, 9.2, 6.6, [50, 50, 54]); B(9.6, 9, 5.6, 18.4, 14.2, 6.4, AC.black); B(9.9, 9.3, 6.4, 18.1, 13.9, 6.5, [40, 90, 170], 16); B(10.6, 12.4, 6.45, 13.6, 13.4, 6.55, [230, 236, 244], 16);
      B(10, 7.6, 8, 17, 7.9, 9.8, [36, 36, 40]); B(18, 7.6, 8.6, 19, 8, 9.8, [36, 36, 40]);
      B(19.2, 0.2, 5.2, 21.2, 5.2, 10.2, [22, 22, 26]); B(19.1, 0.6, 9.8, 19.2, 4.8, 10.1, [80, 200, 255], 16);
    } });
  // (the desk chair, pulled out to one side)
  add({ id: 'dchair', name: 'desk chair', at: [24.5, 16], y: 4, r: 3.2, box: [22, 13.4, 27, 18.6], top: 10, kind: 'soft', col: AC.dark, hp: 30,
    verb: () => 'Spin the chair', use: say('Wheee'),
    model: (K, s, B) => { const x = 24.5; K.cyl(x, F + 0.3, 16, 0.4, 4, AC.steel, 6); for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; B(x + Math.cos(a) * 2.4 - 0.3, 0, 16 + Math.sin(a) * 2.4 - 0.3, x + Math.cos(a) * 2.4 + 0.3, 0.6, 16 + Math.sin(a) * 2.4 + 0.3, AC.black); } B(x - 2.4, 4.2, 13.6, x + 2.4, 5.2, 18.4, [36, 36, 40]); B(x + 2, 5.2, 13.8, x + 2.8, 10, 18.2, [36, 36, 40]); } });
  // ---- the kitchen ----
  add({ id: 'fridge', name: 'fridge', key: true, at: [-91, 8], y: 10, r: 5, box: [-95.6, 4.6, -86.4, 11.6], top: 19.4, kind: 'metal', col: AC.steel, hp: 80, states: 2,
    verb: o => o.state ? 'Close the fridge' : 'Open the fridge', use: o => { o.state ^= 1; if (o.state) { heal(8); toast(pick(['Leftover toasted ravioli. Of course', 'Gooey butter cake. Half of one', 'Ted Drewes frozen custard, somehow', 'Provel cheese and not much else']), 3); } sfxClick(); },
    model: (K, s, B) => {
      B(-95.6, 0, 4.6, -86.4, 19.4, 11, AC.steel); B(-95.4, 0.2, 11, -86.6, 1.2, 11.4, AC.dark);
      if (!s) { B(-95.5, 7.4, 11, -86.5, 19.2, 11.6, [200, 204, 208]); B(-95.5, 1.2, 11, -86.5, 7.2, 11.6, [200, 204, 208]); B(-87.8, 9, 11.6, -87.2, 17, 12.2, AC.dark); B(-87.8, 3, 11.6, -87.2, 6.4, 12.2, AC.dark); }
      else {
        B(-95.2, 1.2, 10.9, -86.8, 19, 11, [236, 240, 242]); B(-95.2, 1.2, 5, -86.8, 19, 5.2, [236, 240, 242], 16);
        for (const y of [5, 9.5, 14]) B(-95.2, y, 5.2, -86.8, y + 0.3, 10.8, [210, 230, 240]);
        B(-94, 9.8, 6, -92.4, 12.8, 7.6, [240, 200, 60]); B(-91.8, 9.8, 6, -88.6, 11.6, 9, [220, 120, 80]); B(-94.4, 14.3, 6.4, -92.8, 17, 8, [80, 160, 80]); B(-90.4, 5.3, 6, -88, 8, 9.4, [230, 230, 226]);
        B(-95.6, 1.2, 11, -94.8, 19.2, 20.6, [200, 204, 208]); B(-95.8, 2, 13, -94.8, 17, 19.6, [236, 240, 242]);
      }
    } });
  add({ id: 'stove', name: 'stove', at: [-70, 7.6], y: 9.6, r: 4.4, kind: 'metal', col: AC.dark, hp: 50, states: 2,
    verb: o => o.state ? 'Turn off the stove' : 'Turn on the stove', use: o => { o.state ^= 1; toast(o.state ? 'The burners glow. Nothing in the pan' : 'Stove off', 2.5); sfxClick(); },
    model: (K, s, B) => {
      B(-74, 9.4, 5, -66, 9.7, 10.4, [18, 18, 20]);
      for (const [x, z] of [[-72, 6.8], [-68, 6.8], [-72, 9], [-68, 9]]) B(x - 1, 9.7, z - 0.7, x + 1, 9.75, z + 0.7, s ? [255, 80, 30] : [60, 60, 62], s ? 16 : 0);
      B(-74, 1, 10.5, -66, 8.4, 10.8, AC.steel); B(-73, 3, 10.8, -67, 6.6, 10.9, [24, 24, 28], 3); B(-73, 7.4, 10.8, -67, 7.8, 11.4, AC.steel);
    } });
  add({ id: 'microwave', name: 'microwave', at: [-80.5, 7.2], y: 11.4, r: 3.4, kind: 'electric', col: AC.dark, hp: 20,
    verb: () => 'Run the microwave', use: () => { toast('Beep beep beep. Popcorn', 2.5); sfxBeep(); },
    model: (K, s, B) => { B(-84, 9.4, 5, -77, 13.6, 9.6, [36, 36, 40]); B(-83.4, 10, 9.6, -79.4, 13, 9.7, [14, 14, 16], 3); B(-78.6, 11.6, 9.6, -77.6, 12.4, 9.7, [120, 255, 160], 16); } });
  add({ id: 'sink', name: 'sink', at: [-56, 7.6], y: 9.8, r: 4, kind: 'metal', col: AC.steel, hp: 60, states: 2,
    verb: o => o.state ? 'Turn off the tap' : 'Turn on the tap', use: o => { o.state ^= 1; sfxClick(); },
    model: (K, s, B) => {
      B(-60, 9.2, 5.6, -52, 9.45, 10, [150, 154, 158]); B(-59.4, 8.6, 6.2, -52.6, 9.3, 9.4, [70, 72, 76]);
      K.cyl(-56, F + 9.4, 5.4, 0.35, 5, AC.steel, 8); B(-56.3, 14.2, 5.4, -55.7, 14.7, 7.8, AC.steel);
      if (s) B(-56.2, 9.3, 7.3, -55.8, 14.2, 7.7, [170, 210, 255], 16);
    } });
  add({ id: 'coffee', name: 'coffee maker', key: true, at: [-48.6, 7], y: 12, r: 2.6, kind: 'electric', col: AC.dark, hp: 15,
    verb: () => 'Make a coffee', use: () => { heal(25); toast('A fresh cup of coffee. Plus 25 health', 3); sfxBeep(); },
    model: (K, s, B) => { B(-50.6, 9.4, 5, -46.6, 15.6, 9, [22, 22, 26]); B(-50.4, 9.4, 7.6, -46.8, 10, 9.4, [60, 60, 64]); B(-49.6, 10, 7.8, -47.6, 12, 9, [240, 240, 236]); B(-47.6, 14.4, 9, -47, 15, 9.1, [255, 60, 40], 16); B(-50.4, 13, 9, -46.8, 15.4, 9.05, AC.steel); } });
  add({ id: 'island', name: 'kitchen island', at: [-72, 24.5], y: 6, r: 9, box: [-84, 20, -60, 29], top: 9.6, kind: 'stone', col: AC.quartz, hp: 120,
    verb: () => 'Wipe the counter', use: say('Spotless. For now'),
    model: (K, s, B) => { B(-83.6, 0, 20, -60.4, 8.6, 27, AC.cab); B(-84, 8.6, 19.6, -60, 9.4, 30, AC.quartz); B(-80, 9.4, 22, -76, 11, 26, [200, 150, 60]); for (const [x, z] of [[-79, 23.4], [-77, 24.6], [-78.2, 22.6]]) K.cyl(x, F + 10.6, z, 0.9, 0.9, [220, 120, 40], 8); B(-68, 9.4, 21.6, -64, 9.9, 25.2, [120, 84, 56]); } });
  for (const [k, x] of [[1, -79], [2, -72], [3, -65]]) add({ id: 'stool' + k, name: 'stool', at: [x, 32.6], y: 6, r: 2.2, box: [x - 1.8, 30.8, x + 1.8, 34.4], top: 10, kind: 'wood', col: AC.oak, hp: 18,
    verb: () => 'Spin the stool', use: say('It creaks'),
    model: (K, s, B) => { K.cyl(x, F + 7, 32.6, 1.9, 0.8, AC.oak, 12); for (const [dx, dz] of [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]]) B(x + dx - 0.2, 0, 32.6 + dz - 0.2, x + dx + 0.2, 7, 32.6 + dz + 0.2, AC.black); B(x - 1.4, 2.4, 31.2, x + 1.4, 2.7, 34, AC.black); } });
  // ---- dining ----
  add({ id: 'dtable', name: 'dining table', at: [-31, 41], y: 6, r: 8, box: [-40, 36, -22, 46], top: 7.6, kind: 'wood', col: AC.oak, hp: 70,
    verb: () => 'Straighten the place mats', use: say('Set for two. You live alone'),
    model: (K, s, B) => { B(-40, 7, 36, -22, 7.6, 46, AC.oak); for (const [x, z] of [[-39, 37], [-23, 37], [-39, 45], [-23, 45]]) B(x - 0.5, 0, z - 0.5, x + 0.5, 7, z + 0.5, AC.oak); B(-33, 7.6, 39.5, -29, 9.8, 42.5, [240, 240, 236]); for (const [x, z] of [[-35, 38], [-27, 44]]) B(x - 1.8, 7.6, z - 1.2, x + 1.8, 7.7, z + 1.2, [180, 60, 50]); } });
  for (const [k, x, z, f] of [[1, -35, 33.2, 1], [2, -27, 33.2, 1], [3, -35, 48.8, -1], [4, -27, 48.8, -1]]) add({ id: 'chair' + k, name: 'chair', at: [x, z], y: 5, r: 2.4, box: [x - 2.2, z - 2.2, x + 2.2, z + 2.2], top: 9.4, kind: 'wood', col: AC.oak, hp: 18,
    verb: () => 'Pull out the chair', use: say('You push it back in'),
    model: (K, s, B) => { B(x - 2.2, 4.4, z - 2.2, x + 2.2, 5, z + 2.2, AC.oak); for (const [dx, dz] of [[-1.8, -1.8], [1.8, -1.8], [-1.8, 1.8], [1.8, 1.8]]) B(x + dx - 0.25, 0, z + dz - 0.25, x + dx + 0.25, 4.4, z + dz + 0.25, AC.oak); const bz = z - f * 2.2; B(x - 2.2, 5, bz - 0.3, x + 2.2, 9.4, bz + 0.3, AC.oak); } });
  add({ id: 'clock', name: 'clock', at: [-40, 4.8], y: 20, r: 2.6, kind: 'glass', col: [240, 240, 236], hp: 8,
    verb: () => 'Check the time', use: () => { const h = ((game.clock % 24) + 24) % 24, hh = Math.floor(h), mm = Math.floor((h - hh) * 60); toast('It is ' + String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0'), 2.5); sfxClick(); },
    model: (K, s, B) => { B(-42.6, 17.4, 4.6, -37.4, 22.6, 5.4, AC.dark); B(-42.2, 17.8, 5.4, -37.8, 22.2, 5.6, [244, 242, 236]); B(-40.15, 20, 5.6, -39.85, 22, 5.8, AC.black); B(-40, 19.85, 5.6, -38.6, 20.15, 5.8, AC.black); } });
  add({ id: 'guitar', name: 'guitar', at: [-40, 64], y: 6, r: 2.4, kind: 'wood', col: [200, 130, 60], hp: 15,
    verb: () => 'Strum the guitar', use: () => { sfxStrum(); toast('A G chord. The neighbours love it', 2.5); },
    model: (K, s, B) => { B(-41, 0, 63.6, -39, 1, 64.4, AC.black); B(-41.6, 1, 63.4, -38.4, 6.4, 64.6, [196, 124, 56]); B(-41, 6.4, 63.5, -39, 8.6, 64.5, [196, 124, 56]); B(-40.3, 8.6, 63.8, -39.7, 15, 64.2, [60, 36, 24]); B(-40.5, 15, 63.6, -39.5, 16.6, 64.4, [40, 26, 18]); B(-40.6, 3.6, 64.6, -39.4, 4.6, 64.7, AC.black); } });
  // ---- plants and pictures ----
  const plant = (id, x, z, room, big) => add({ id, name: 'plant', room, at: [x, z], y: 7, r: 3.4, box: [x - 2.6, z - 2.6, x + 2.6, z + 2.6], top: big ? 16 : 12, kind: 'plant', col: AC.leaf, hp: 15,
    verb: () => 'Water the plant', use: say('You water the plant. It looks pleased'),
    model: (K, s, B) => { const fl = room === 'lobby' ? 0 : F, k = big ? 1.4 : 1; K.cyl(x, fl, z, 2.4 * k, 4 * k, AC.pot, 12); K.L.ball(...K.P(x, fl + 8 * k, z), 4 * k, 4.6 * k, 4 * k, AC.leaf, 0); K.L.ball(...K.P(x + 1.6, fl + 10.6 * k, z - 1), 2.6 * k, 3.4 * k, 2.6 * k, AC.leaf2, 0); K.L.ball(...K.P(x - 1.6, fl + 10 * k, z + 1.2), 2.4 * k, 3 * k, 2.4 * k, AC.leaf2, 0); } });
  plant('plant1', -92, 67, 'apt', true); plant('plant2', -60, 67, 'apt'); plant('plant3', 24, 67, 'apt'); plant('plant4', 92, 67, 'apt', true);
  const art = (id, room, a, b, y0, y1, onWall, cols) => add({ id, name: 'picture', room, at: onWall === 'back' ? [(a + b) / 2, 5.2] : [onWall === 'left' ? -96.4 : 96.4, (a + b) / 2], y: (y0 + y1) / 2, r: Math.abs(b - a) / 2, kind: 'glass', col: cols[0], hp: 10, top: y1,
    verb: () => 'Look at the picture', use: say(() => pick(APT_ART)),
    model: (K, s, B) => {
      const fl = room === 'lobby' ? 0 : F, bx = (x0, y_0, x1, y_1, c, d0, d1) => onWall === 'back' ? K.box(x0, fl + y_0, 4.4 + d0, x1, fl + y_1, 4.4 + d1, c) : onWall === 'left' ? K.box(-96.6 + d0, fl + y_0, x0, -96.6 + d1, fl + y_1, x1, c) : K.box(96.6 - d1, fl + y_0, x0, 96.6 - d0, fl + y_1, x1, c);
      bx(a, y0, b, y1, AC.frame, 0, 0.8); const n = cols.length;
      for (let k = 0; k < n; k++) bx(a + 0.8 + (b - a - 1.6) * k / n, y0 + 0.8, a + 0.8 + (b - a - 1.6) * (k + 1) / n, y1 - 0.8, cols[k], 0.8, 0.95);
      bx(a + 1.6, y0 + 1.6 + (y1 - y0) * 0.35, b - 1.6, y0 + 1.6 + (y1 - y0) * 0.42, [240, 240, 236], 0.95, 1.05);
    } });
  art('art1', 'apt', 44, 58, 12, 22, 'left', [[40, 70, 120], [70, 110, 160], [230, 140, 80]]);
  art('art2', 'apt', 8, 20, 15.6, 23, 'back', [[200, 60, 60], [240, 200, 120]]);
  art('art3', 'apt', 54, 68, 15, 23, 'back', [[60, 100, 80], [120, 160, 120], [220, 220, 200], [80, 120, 170]]);
  // ---- the bedroom ----
  add({ id: 'bed', name: 'bed', key: true, at: [61, 15.3], y: 5, r: 9.5, box: [52, 4.6, 70, 26], top: 12, kind: 'soft', col: AC.duvet, hp: 120,
    verb: () => 'Sleep until morning', use: () => INT.sleep(),
    model: (K, s, B) => {
      B(52, 0.6, 5.8, 70, 3, 26, AC.walnut); B(52.4, 3, 6, 69.6, 6, 25.6, AC.linen); B(52.2, 5.8, 12, 69.8, 6.8, 25.8, AC.duvet); B(52.2, 6.2, 12, 69.8, 7, 14, [230, 232, 236]);
      B(51.4, 0, 4.6, 70.6, 13, 5.8, [92, 104, 122]); for (const x of [53, 61.4]) B(x, 6, 6.4, x + 7.6, 8.4, 10.6, [246, 246, 244]);
      for (const [x, z] of [[52.4, 25.6], [69.6, 25.6]]) B(x - 0.4, 0, z - 0.4, x + 0.4, 0.6, z + 0.4, AC.walnut);
    } });
  for (const [k, x] of [[1, 48.2], [2, 73.8]]) {
    add({ id: 'stand' + k, name: 'nightstand', at: [x, 7.3], y: 3, r: 3, box: [x - 2.8, 4.6, x + 2.8, 10], top: 5.6, kind: 'wood', hp: 25,
      verb: () => 'Open the drawer', use: say('Earplugs and a phone charger'),
      model: (K, s, B) => { B(x - 2.8, 0, 4.6, x + 2.8, 5.6, 10, AC.walnut); B(x - 2.4, 3, 10, x + 2.4, 5, 10.2, [120, 88, 62]); B(x - 0.5, 3.8, 10.2, x + 0.5, 4.2, 10.5, AC.brass); } });
    add({ id: 'bedlamp' + k, name: 'bedside lamp', at: [x, 7.3], y: 8, r: 1.8, kind: 'glass', col: [240, 230, 210], hp: 6, states: 2, state: 1, lamp: [8.6, 45, [1.0, 0.8, 0.55]],
      verb: o => o.state ? 'Switch off the lamp' : 'Switch on the lamp', use: o => { o.state ^= 1; sfxClick(); },
      model: (K, s, B) => { K.cyl(x, F + 5.6, 7.3, 0.8, 0.4, AC.brass, 10); K.cyl(x, F + 6, 7.3, 0.18, 2, AC.brass, 6); K.cyl(x, F + 7.6, 7.3, 1.6, 2.2, s ? [200, 164, 116] : [236, 228, 214], 12, s ? 16 : 0); } });
  }
  add({ id: 'wardrobe', name: 'wardrobe', at: [93, 16], y: 11, r: 7, box: [89.4, 8, 96.6, 24], top: 22, kind: 'wood', col: AC.oak, hp: 90, states: 2,
    verb: o => o.state ? 'Close the wardrobe' : 'Open the wardrobe', use: o => { o.state ^= 1; sfxClick(); },
    model: (K, s, B) => {
      B(89.6, 0, 8, 96.6, 22, 24, AC.oak); B(89.4, 21.4, 7.8, 96.6, 22.4, 24.2, [160, 126, 88]);
      if (!s) { B(89.2, 0.6, 8.4, 89.6, 21.2, 15.9, [196, 160, 118]); B(89.2, 0.6, 16.1, 89.6, 21.2, 23.6, [196, 160, 118]); B(88.8, 9, 15, 89.2, 13, 15.6, AC.brass); B(88.8, 9, 16.4, 89.2, 13, 17, AC.brass); }
      else {
        B(89.4, 0.6, 8.4, 89.6, 21.2, 23.6, [60, 46, 34]); B(90, 18, 8.6, 96, 18.4, 23.4, AC.steel);
        for (let z = 9.4, k = 0; z < 22.6; z += 1.8, k++) B(91, 8 + (k % 3), z, 95, 18, z + 1.2, [[40, 60, 110], [200, 200, 196], [150, 40, 50], [70, 70, 74], [210, 190, 150]][k % 5]);
        for (const [z0, z1] of [[8.4, 15.9], [16.1, 23.6]]) { const zh = z0 < 16 ? z0 : z1; B(81.6, 0.6, zh - 0.2, 89.4, 21.2, zh + 0.2, [196, 160, 118]); }
      }
    } });
  add({ id: 'dresser', name: 'dresser', at: [35.4, 45], y: 4, r: 6, box: [32.6, 38, 38.4, 52], top: 8.4, kind: 'wood', col: AC.walnut, hp: 60,
    verb: () => 'Check the mirror', use: say('Looking good'),
    model: (K, s, B) => { B(32.6, 0.4, 38, 38.2, 8, 52, AC.walnut); for (const y of [1.2, 4.4]) for (const [z0, z1] of [[38.6, 44.8], [45.2, 51.4]]) { B(38.2, y, z0, 38.4, y + 2.8, z1, [120, 88, 62]); B(38.4, y + 1.2, (z0 + z1) / 2 - 0.6, 38.7, y + 1.6, (z0 + z1) / 2 + 0.6, AC.brass); } B(32.6, 10, 39, 33.2, 21, 51, [170, 190, 200], 3); B(32.6, 9.6, 38.6, 33, 21.4, 51.4, AC.walnut); B(34, 8, 48, 36, 9.6, 50, [230, 200, 220]); } });
  add({ id: 'chairB', name: 'armchair', at: [84, 62], y: 4, r: 5, box: [80, 58, 88, 66], top: 8.5, kind: 'soft', col: [150, 70, 70], hp: 60,
    verb: () => 'Sit and look out', use: say('The city hums along below'),
    model: (K, s, B) => { B(80, 1, 58, 88, 4.2, 66, [150, 70, 70]); B(86, 4.2, 58, 88, 8.6, 66, [150, 70, 70]); B(80, 1, 58, 88, 6, 59.6, [150, 70, 70]); B(80, 1, 64.4, 88, 6, 66, [150, 70, 70]); for (const [x, z] of [[80.6, 58.6], [87.4, 58.6], [80.6, 65.4], [87.4, 65.4]]) B(x - 0.4, 0, z - 0.4, x + 0.4, 1, z + 0.4, AC.walnut); } });
  // ---- the lobby ----
  const LB = o => add(Object.assign({ room: 'lobby' }, o));
  LB({ id: 'rdesk', name: 'front desk', at: [-59, 34], y: 6, r: 12, box: [-74, 30, -44, 38], top: 11.6, kind: 'stone', col: [150, 112, 76], hp: 160,
    verb: () => 'Ring for the concierge', use: say('Nobody comes. The concierge is out getting toasted ravioli'),
    model: (K, s, B) => { B(-74, 0, 30, -44, 10.6, 38, [150, 112, 76]); for (let x = -73; x < -45; x += 4) B(x, 1, 37.9, x + 3.4, 10, 38.2, [128, 94, 64]); B(-74.6, 10.6, 29.4, -43.4, 11.6, 38.6, AC.stone); B(-73, 0, 30, -45, 7.4, 31, [90, 70, 50]); } });
  LB({ id: 'rpc', name: 'desk computer', at: [-62, 32.6], y: 14, r: 3.4, kind: 'electric', col: AC.dark, hp: 20,
    verb: () => 'Use the desk computer', use: say('Locked. A sticky note says "do not touch"'),
    model: (K, s, B) => { B(-62.6, 11.6, 31.8, -61.4, 13, 33, [50, 50, 54]); B(-65.4, 12.8, 32.2, -58.6, 17.2, 32.8, AC.black); B(-65.2, 13, 32.8, -58.8, 17, 32.9, [40, 90, 170], 16); } });
  LB({ id: 'bell', name: 'service bell', at: [-50, 36.6], y: 12, r: 1.4, kind: 'metal', col: AC.brass, hp: 8,
    verb: () => 'Ring the bell', use: () => { sfxDing(); toast('Ding!', 1.5); },
    model: (K, s, B) => { K.cyl(-50, 11.6, 36.6, 1.2, 0.3, AC.black, 10); K.dome(-50, 11.9, 36.6, 1, 1, AC.brass, 10); } });
  LB({ id: 'dlamp', name: 'desk lamp', at: [-70, 33], y: 14, r: 1.8, kind: 'glass', col: [60, 120, 80], hp: 6, states: 2, state: 1, lamp: [15, 40, [1.0, 0.86, 0.6]],
    verb: o => o.state ? 'Switch off the lamp' : 'Switch on the lamp', use: o => { o.state ^= 1; sfxClick(); },
    model: (K, s, B) => { K.cyl(-70, 11.6, 33, 1, 0.4, AC.brass, 10); K.cyl(-70, 12, 33, 0.18, 2.8, AC.brass, 6); B(-72, 14.4, 32, -68, 15.8, 34, s ? [120, 220, 150] : [40, 100, 60], s ? 16 : 0); } });
  for (const [k, z, f] of [[1, 28, 1], [2, 56, -1]]) LB({ id: 'lsofa' + k, name: 'sofa', at: [58, z], y: 5, r: 11, box: [46, z - 4, 70, z + 4], top: 9, kind: 'soft', col: [110, 60, 50], hp: 90,
    verb: () => 'Sit down', use: say('Very nice leather. The building is fancy'),
    model: (K, s, B) => { const bz = z - f * 3; B(46, 1, z - 4, 70, 4.2, z + 4, [110, 60, 50]); B(46, 4.2, bz - 1, 70, 9, bz + 1, [110, 60, 50]); B(46, 1, z - 4, 48, 6.4, z + 4, [110, 60, 50]); B(68, 1, z - 4, 70, 6.4, z + 4, [110, 60, 50]); for (const x of [47, 69]) for (const dz of [-3.4, 3.4]) B(x - 0.4, 0, z + dz - 0.4, x + 0.4, 1, z + dz + 0.4, AC.brass); } });
  LB({ id: 'ltable', name: 'coffee table', at: [58, 42], y: 3, r: 7, box: [50, 38, 66, 46], top: 4, kind: 'stone', col: AC.stone, hp: 100,
    verb: () => 'Flip through the brochures', use: say('"Living at Ballpark Village": a pool on the roof, apparently'),
    model: (K, s, B) => { B(50, 3, 38, 66, 4, 46, [222, 218, 210]); B(52, 0, 40, 64, 3, 44, [60, 58, 56]); B(55, 4, 40, 59, 4.6, 43, [200, 40, 40]); } });
  for (const [k, z] of [[1, 34], [2, 50]]) LB({ id: 'lchair' + k, name: 'armchair', at: [82, z], y: 4, r: 4.6, box: [78, z - 4, 86, z + 4], top: 8.4, kind: 'soft', col: [200, 180, 150], hp: 60,
    verb: () => 'Sit down', use: say('You watch people come and go'),
    model: (K, s, B) => { B(78, 1, z - 4, 86, 4.2, z + 4, [200, 180, 150]); B(84, 4.2, z - 4, 86, 8.6, z + 4, [200, 180, 150]); B(78, 1, z - 4, 86, 6, z - 2.6, [200, 180, 150]); B(78, 1, z + 2.6, 86, 6, z + 4, [200, 180, 150]); } });
  LB({ id: 'mail', name: 'mailboxes', at: [-95.4, 23], y: 15, r: 10, box: [-97, 12, -93.6, 34], top: 25, kind: 'metal', col: AC.brass, hp: 120,
    verb: () => 'Check your mail', use: () => INT.mail(),
    model: (K, s, B) => { B(-97, 6, 12, -94, 24.4, 34, [80, 62, 44]); for (let y = 7; y < 23.6; y += 3.2) for (let z = 13; z < 33; z += 3.9) { B(-94, y, z, -93.7, y + 2.8, z + 3.5, AC.brass); B(-93.7, y + 1.6, z + 2.6, -93.5, y + 2.1, z + 3.1, AC.dark); } } });
  LB({ id: 'cooler', name: 'water cooler', at: [-91, 46], y: 8, r: 2.4, box: [-93.2, 43.8, -88.8, 48.2], top: 15, kind: 'glass', col: [150, 200, 240], hp: 15,
    verb: () => 'Have a drink of water', use: () => { player.hp = Math.min(100, player.hp + 5); toast('Cold water. Plus 5 health', 2.5); sfxClick(); },
    model: (K, s, B) => { B(-93, 0, 44, -89, 10, 48, [236, 236, 232]); K.cyl(-91, 10, 46, 1.9, 4.6, [150, 200, 240], 12, 3); B(-89.2, 6, 45, -88.8, 7, 47, [60, 120, 220]); } });
  LB({ id: 'bench', name: 'bench', at: [-50, 66.4], y: 3.4, r: 12, box: [-62, 64.4, -38, 68.4], top: 4.6, kind: 'wood', col: [150, 112, 76], hp: 70,
    verb: () => 'Sit on the bench', use: say('Through the glass, Busch Stadium glows'),
    model: (K, s, B) => { B(-62, 3.6, 64.4, -38, 4.6, 68.4, [150, 112, 76]); for (const x of [-60, -40]) B(x - 1, 0, 64.8, x + 1, 3.6, 68, AC.dark); } });
  LB({ id: 'sculpture', name: 'sculpture', at: [24, 46], y: 12, r: 4, box: [20.5, 42.5, 27.5, 49.5], top: 18, kind: 'metal', col: [200, 40, 40], hp: 80,
    verb: () => 'Admire the sculpture', use: say('"Cardinal in Flight", bronze, painted red'),
    model: (K, s, B) => { B(20.5, 0, 42.5, 27.5, 8, 49.5, [60, 58, 56]); K.L.ball(...K.P(24, 12, 46), 2.4, 2, 2, [200, 30, 30], 0); K.L.ball(...K.P(25.8, 13.4, 46), 1.2, 1.1, 1.1, [200, 30, 30], 0); B(25.6, 13.6, 45.6, 27.4, 14.2, 46.4, [240, 160, 40]); B(21, 12.4, 43, 25, 12.9, 49, [180, 24, 24]); B(20.2, 11, 45.4, 22, 11.6, 46.6, [150, 20, 20]); B(25.2, 14.4, 45.9, 26, 15.6, 46.1, [140, 20, 20]); } });
  plant('lplant1', -90, 66, 'lobby', true); plant('lplant2', 90, 66, 'lobby', true); plant('lplant3', -48, 10, 'lobby', true); plant('lplant4', 48, 10, 'lobby', true);
  art('lart1', 'lobby', -84, -56, 10, 30, 'back', [[30, 50, 90], [200, 160, 80], [120, 40, 50]]);
  art('lart2', 'lobby', 56, 84, 10, 30, 'back', [[220, 210, 190], [40, 80, 70], [200, 90, 50]]);
  LB({ id: 'trash', name: 'trash can', at: [-22, 66], y: 3, r: 2, box: [-24, 64, -20, 68], top: 6, kind: 'metal', col: AC.steel, hp: 25,
    verb: () => 'Look in the trash', use: say('Someone threw away a perfectly good pretzel'),
    model: (K, s, B) => { K.cyl(-22, 0, 66, 1.9, 6, AC.steel, 12); K.cyl(-22, 6, 66, 2, 0.4, AC.dark, 12); } });
  LB({ id: 'cart', name: 'luggage cart', at: [74, 13], y: 6, r: 5, box: [69, 9, 79, 17], top: 16, kind: 'metal', col: AC.brass, hp: 60,
    verb: () => 'Push the luggage cart', use: say('It rolls a little and stops. Its wheels squeak'),
    model: (K, s, B) => { B(69, 1, 9, 79, 1.8, 17, [150, 30, 40]); for (const x of [69.4, 78.6]) { B(x - 0.3, 1.8, 12.7, x + 0.3, 16, 13.3, AC.brass); } B(69, 15.6, 12.6, 79, 16.2, 13.4, AC.brass); for (const [x, z] of [[70, 10], [78, 10], [70, 16], [78, 16]]) B(x - 0.6, 0, z - 0.6, x + 0.6, 1, z + 0.6, AC.black); B(71, 1.8, 10, 76, 7, 15, [60, 70, 90]); B(72, 7, 11, 76, 10, 14, [180, 140, 80]); } });
  return L;
};
// the fixed things you bump into in each room (besides the walls and the things above), [x0, z0, x1, z1]
APT.solid = { apt: [[29.5, 4, 32.5, 9], [29.5, 27, 32.5, 72], [-86, 4, -44.6, 11]], lobby: [[-97, 4, -60, 6], [60, 4, 97, 6]] };

// ---- sounds of the rooms ----
function sfxClick() { if (audio.ready) { const t = audio.ctx.currentTime; tone(t, 1800, 1200, 0.03, 0.06, 'square'); } }
function sfxBeep() { if (audio.ready) { const t = audio.ctx.currentTime; for (let k = 0; k < 3; k++) tone(t + k * 0.16, 1400, 1400, 0.09, 0.07, 'sine'); } }
function sfxDing() { if (audio.ready) { const t = audio.ctx.currentTime; tone(t, 2093, 2093, 1.1, 0.12, 'sine'); tone(t, 4186, 4186, 0.6, 0.04, 'sine'); } }
function sfxStrum() { if (audio.ready) { const t = audio.ctx.currentTime; [196, 247, 294, 392, 494, 784].forEach((f, k) => tone(t + k * 0.025, f, f * 0.998, 1.4, 0.05, 'triangle')); } }
function sfxSmash(kind) {
  if (!audio.ready) return;
  const t = audio.ctx.currentTime;
  if (kind === 'glass' || kind === 'electric') { noiseBurst(t, 0.35, 9000, 3000, 0.22, 'highpass'); for (let k = 0; k < 5; k++) tone(t + k * 0.03 + Math.random() * 0.05, 3000 + Math.random() * 2500, 2400, 0.12, 0.04, 'sine'); }
  else if (kind === 'soft' || kind === 'plant') { noiseBurst(t, 0.25, 1200, 300, 0.2, 'lowpass'); }
  else { noiseBurst(t, 0.3, 2500, 500, 0.24, 'bandpass'); tone(t, 120, 50, 0.2, 0.2); }
}

// ---------------------------------------------------------------- interior view ----------------------------------------------------------------
// While you are in the apartment or the lobby (INT.on), you walk on its floor (INT.floor) inside its walls instead
// of the street's, the camera sits close behind your right shoulder (INT.camera, from updateCam3) and the mouse looks
// round and up and down (INT.pitch), and the red dot, guns and fists work on the rooms' things (INT.lockCandidates,
// INT.fire, INT.punch). Anything that moves you elsewhere (a teleport, being knocked out, going home) ends it
// (INT.leave; INT.update also ends it when you are no longer in the room).
const INT = { on: false, room: '', floor: 0, pitch: 0, music: false, built: false, mailDay: -1 };
// the rooms in the tower's frame: floor and ceiling, the walls you walk inside ([x0, z0, x1, z1] lines), where you
// arrive, and the haze (high up you can see a long way)
INT.ROOMS = {
  apt: { floor: APT.AF, ceil: APT.AC, walls: [[-97, 4, 97, 4], [-97, 72, 97, 72], [-97, 4, -97, 72], [97, 4, 97, 72]], start: [-24, 60, Math.PI / 2], door: [APT.aptDoor[0], 13, Math.PI / 2], bed: [62, 31, Math.PI / 2], fog: [1100, 3600] },
  lobby: { floor: 0, ceil: APT.LC, walls: [[-97, 4, 97, 4], [-97, 72, -15, 72], [15, 72, 97, 72], [-97, 4, -97, 72], [97, 4, 97, 72]], start: [0, 60, -Math.PI / 2], door: [0, 16, Math.PI / 2], fog: [520, 2000] },
};
INT.objs = () => APT.objs;
// the things, built the first time they are drawn: one mesh per state, and the heap each leaves when shot to pieces
INT.build = () => {
  if (INT.built || !APT.b) return;
  INT.built = true;
  const b = APT.b, L = new MeshB(1024);
  APT.objs = APT.things();
  for (const o of APT.objs) {
    const fl = o.room === 'lobby' ? 0 : APT.AF, B = (x0, y0, z0, x1, y1, z1, c, m) => K.box(x0, fl + y0, z0, x1, fl + y1, z1, c, m);
    const p = OWN.toMap(b, o.at[0], o.at[1]);
    // (o.y is first its red dot's height above the floor; from here on o.x, o.y are where it stands on the map and
    // o.z that height)
    o.iobj = true; o.z = fl + o.y; o.x = p[0]; o.y = p[1]; o.fl = fl; o.hp0 = o.hp; o.s0 = o.state;
    var K;
    o.mesh = [];
    for (let s = 0; s < o.states; s++) {
      K = stlKit(L, b);
      try { o.model(K, s, B); } catch (err) { console.error('apartment thing failed:', o.id, err); L.n = 0; L.ni = 0; }
      const M = new MeshB(Math.max(64, L.n + 8)); appendX(M, L, b.x, b.y, b.a); o.mesh.push(M.ni ? M.upload() : null);
    }
    // the heap of pieces: little blocks of its colours on the floor where it stood
    K = stlKit(L, b);
    const [cx, cz] = o.at, rr2 = Math.min(o.r, 9), c0 = o.col, c1 = shadeRGB(o.col, 0.7);
    for (let k = 0; k < 9; k++) { const a = hash2(k, cx) * TAU, d = Math.sqrt(hash2(cz, k)) * rr2, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, s = 0.5 + hash2(k * 3, cz) * 1.3; K.box(x - s, fl, z - s * 0.7, x + s, fl + s * 0.8, z + s * 0.7, k % 2 ? c0 : c1); }
    const M = new MeshB(256); appendX(M, L, b.x, b.y, b.a); o.heap = M.upload();
    // (a lamp's light, on while it is)
    if (o.lamp) { const e = OWN.list.find(q => q.b === b); if (e && e.lights3) e.lights3.push({ x: o.x, y: fl + o.lamp[0], z: o.y, r: o.lamp[1], c: o.lamp[2], on: () => o.state === 1 && !o.broken }); }
  }
};
// draws the things (from the tower's OWN entry, in the room's light)
INT.draw = M => {
  if (!APT.b) return;
  if (!INT.built) INT.build();
  gl.uniformMatrix4fv(M.u.uModel, false, IDENT);
  const E = cam3.eye;
  for (const o of APT.objs) {
    if (Math.abs(o.x - E[0]) > 1400 || Math.abs(o.y - E[2]) > 1400) continue;
    const m = o.broken ? o.heap : o.mesh[o.state];
    if (m) { gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0); }
  }
};
// everything back as it was (each time you come home)
INT.resetObjs = room => { for (const o of APT.objs) if (!room || o.room === room) { o.broken = false; o.hp = o.hp0; o.state = o.s0; } };

// ---- going in and out ----
INT.enter = (room, spot, reset) => {
  const b = APT.b, R = INT.ROOMS[room]; if (!b || !R) return;
  if (!INT.built && gl) INT.build();
  if (player.car) { player.car.player = false; player.car.inThr = 0; player.car.inBrake = 1; player.car = null; }
  if (player.plane) { player.plane.pilot = false; player.plane = null; }
  const [lx, lz, la] = spot || R.start, p = OWN.toMap(b, lx, lz);
  INT.on = true; INT.room = room; INT.floor = R.floor;
  // (no overhead view indoors: from it, the camera goes to chase until you are back outside, then overhead again)
  if (cam3.mode === 'top') { cam3.mode = 'chase'; INT.wasTop = true; }
  player.x = p[0]; player.y = p[1]; player.z = R.floor; player.vx = player.vy = player.vz = 0; player.down = 0; player.chute = 0;
  player.dir = OWN.heading(b, la); player.hp = Math.max(player.hp, 1);
  cam3.yaw = player.dir; cam3.orbit = 0; cam3.trans = 0; INT.pitch = room === 'apt' ? -0.06 : -0.02;
  lock.t = null; lock.manual = false; game.jump = null;
  if (reset) INT.resetObjs(room);
  updatePP(); cam.x = player.x; cam.y = player.y; game.fx = player.x; game.fy = player.y;
};
INT.leave = () => {
  if (!INT.on) return;
  INT.on = false; INT.room = ''; cam3.trans = 0.4;
  if (INT.wasTop) { INT.wasTop = false; if (cam3.mode === 'chase') cam3.mode = 'top'; }
  if (INT.music) { INT.music = false; }
  lock.t = null; lock.manual = false;
  if (game.state === 'pc') INT.closePC();
};
// in from the street through the lobby's doors (not while the police are after you)
INT.enterLobby = () => {
  if (heatLevel() >= 1) { toastOnce('The doorman will not let you in with the police on your tail', 4); return; }
  sfxDoor(); INT.enter('lobby', INT.ROOMS.lobby.start);
};
INT.exitToStreet = () => {
  const s = world.places.spawn;
  INT.leave(); sfxDoor();
  player.x = s.x; player.y = s.y; player.z = 0; player.vx = player.vy = 0; player.dir = s.dir || 0;
  cam3.yaw = player.dir; cam3.orbit = 0; updatePP(); cam.x = player.x; cam.y = player.y;
  toastOnce('Your car waits in its bay beside the building', 6);
};
// the elevator: down to the lobby or up to the 21st floor, a quick fade between
INT.ride = to => {
  if (game.fade) return;
  sfxDing();
  startFade(to === 'apt' ? 'Floor 21' : 'Lobby', to === 'apt' ? 'Your apartment' : 'One Cardinal Way', () => INT.enter(to, INT.ROOMS[to].door, to === 'apt'), false, 2.2);
};
INT.sleep = () => {
  if (game.fade) return;
  startFade('Good night', 'You sleep until seven and wake up rested.', () => { game.clock = 7; player.hp = 100; INT.resetObjs('apt'); INT.enter('apt', INT.ROOMS.apt.bed); persist(); BADGES.award('sleep'); });
};
// the mailboxes: something new once a day (a check now and then)
INT.mail = () => {
  const day = Math.floor((game.time + game.clock * 150) / 3600);
  if (INT.mailDay === day) { toast('Nothing new since you last looked', 2.5); sfxClick(); return; }
  INT.mailDay = day;
  const r = Math.random();
  if (r < 0.35) { save.cash += 50; persist(); sfxCash(); toast('A refund check for $50 from the city. Nice', 3.5); }
  else toast(pick(['A postcard from Branson', 'A flyer for a car wash on Manchester Rd', 'Coupons for frozen custard', 'A parking ticket. You throw it away']), 3);
};
INT.stereo = () => {
  initAudio();
  if (!INT.music) { INT.music = true; if (radio.st === 0) radioNext(); else toast(STATIONS[radio.st].name, 1.8); }
  else { radioNext(); if (radio.st === 0) INT.music = false; }
  sfxClick();
};

// ---- walking (instead of updatePlayerFoot) ----
// the room's walls and the things standing in it push you back out
INT.collide = (x, z, r) => {
  const R = INT.ROOMS[INT.room];
  for (let it = 0; it < 3; it++) {
    for (const [x0, z0, x1, z1] of R.walls) {
      const ex = x1 - x0, ez = z1 - z0, l2 = ex * ex + ez * ez, t = l2 > 0 ? clamp(((x - x0) * ex + (z - z0) * ez) / l2, 0, 1) : 0, qx = x0 + ex * t, qz = z0 + ez * t, dx = x - qx, dz = z - qz, d = Math.hypot(dx, dz);
      if (d < r && d > 1e-6) { x = qx + dx / d * r; z = qz + dz / d * r; }
    }
    const boxes = APT.solid[INT.room].concat(APT.objs.filter(o => o.room === INT.room && o.box && !o.broken).map(o => o.box));
    for (const [x0, z0, x1, z1] of boxes) {
      const qx = clamp(x, x0, x1), qz = clamp(z, z0, z1), dx = x - qx, dz = z - qz, d = Math.hypot(dx, dz);
      if (d >= r) continue;
      if (d > 1e-6) { x = qx + dx / d * r; z = qz + dz / d * r; }
      else { const m = [x - x0, x1 - x, z - z0, z1 - z], k = m.indexOf(Math.min(...m)); if (k === 0) x = x0 - r; else if (k === 1) x = x1 + r; else if (k === 2) z = z0 - r; else z = z1 + r; }
    }
  }
  return [x, z];
};
// moved out of the room by something else (a teleport, the tests): out of interior view and down to the street
// (called every step indoors, and before anything that acts on where you are: getting in a car, shooting, the tank)
INT.check = () => {
  if (!INT.on) return;
  const b = APT.b, R = INT.ROOMS[INT.room];
  if (!b || !R) { INT.leave(); return; }
  const [lx, lz] = OWN.toLocal(b, player.x, player.y);
  if (Math.abs(player.z - R.floor) > 20 || lx < -130 || lx > 130 || lz < -20 || lz > 110) {
    const atFloor = Math.abs(player.z - R.floor) < 1;
    INT.leave();
    if (atFloor) { player.z = Math.max(0, groundAt(player.x, player.y, 30)); player.vz = 0; }
  }
};
INT.update = dt => {
  INT.check(); if (!INT.on) return;
  const b = APT.b, R = INT.ROOMS[INT.room];
  player.z = R.floor; player.vz = 0; player.jumpHeld = ctl.hand;
  if (player.down > 0) { player.down -= dt; player.vx *= 0.8; player.vy *= 0.8; return; }
  let mx = game.fade ? 0 : ctl.mx, my = game.fade ? 0 : ctl.my;
  const yaw = camYaw(), fx = Math.cos(yaw), fy = Math.sin(yaw), ux = -my * fx + mx * -fy, uy = -my * fy + mx * fx;
  mx = ux; my = uy;
  const m = Math.hypot(mx, my);
  if (m > 1) { mx /= m; my /= m; }
  const spd = ctl.boost ? 96 : 56, k = Math.min(1, dt * 12);
  player.vx = lerp(player.vx, mx * spd, k); player.vy = lerp(player.vy, my * spd, k);
  if (m > 0.1) player.anim += dt * Math.hypot(player.vx, player.vy) * 0.25;
  if ((player.aimT > 0 || playerPointing()) && lock.t && !game.fade) { const [tx, ty] = lockPos(lock.t); player.dir = turnToward(player.dir, Math.atan2(ty - player.y, tx - player.x), dt * 18); }
  else if (m > 0.1) player.dir = turnToward(player.dir, Math.atan2(my, mx), dt * 14);
  const [qx0, qz0] = OWN.toLocal(b, player.x + player.vx * dt, player.y + player.vy * dt);
  const [qx, qz] = INT.collide(qx0, qz0, 5.5);
  // walking out through the lobby's open doors takes you onto the street
  if (INT.room === 'lobby' && qz > 73.5 && Math.abs(qx) < 14) { INT.exitToStreet(); return; }
  const p = OWN.toMap(b, qx, qz); player.x = p[0]; player.y = p[1];
};

// ---- the camera: close behind your right shoulder ----
// how far a line from (x0, z0) to (x1, z1) in the tower's frame gets before a wall or something taller than y
INT.rayRoom = (x0, z0, x1, z1, y) => {
  const R = INT.ROOMS[INT.room]; let best = 1;
  const seg = (a, b2, c, d) => { const rx = x1 - x0, rz = z1 - z0, sx = c - a, sz = d - b2, den = rx * sz - rz * sx; if (Math.abs(den) < 1e-9) return; const t = ((a - x0) * sz - (b2 - z0) * sx) / den, u = ((a - x0) * rz - (b2 - z0) * rx) / den; if (t >= 0 && t <= 1 && u >= 0 && u <= 1 && t < best) best = t; };
  for (const [a, b2, c, d] of R.walls) seg(a, b2, c, d);
  const boxes = APT.solid[INT.room].map(q => q.concat([99])).concat(APT.objs.filter(o => o.room === INT.room && o.box && !o.broken).map(o => o.box.concat([o.top])));
  for (const [a, b2, c, d, top] of boxes) if (top >= y - 7) { seg(a, b2, c, b2); seg(c, b2, c, d); seg(c, d, a, d); seg(a, d, a, b2); }
  return best;
};
INT.camera = (C, dt) => {
  const b = APT.b, R = INT.ROOMS[INT.room];
  // (when you walk, the view turns gently the way you are walking, as outside; aiming, it turns with you)
  const live = game.state === 'play' && !C.drag, mv = Math.hypot(player.vx, player.vy);
  if (live) {
    if (lock.lookT > 0 && lock.t) { lock.lookT -= dt; const [tx, ty] = lockPos(lock.t); C.yaw += angNorm(Math.atan2(ty - player.y, tx - player.x) - C.yaw) * (1 - Math.exp(-dt * 5)); }
    else if (player.aimT > 0 && lock.t) C.yaw += angNorm(player.dir - C.yaw) * (1 - Math.exp(-dt * 2.2));
    else if (mv > 20 && !MOUSE.active()) { const off = angNorm(Math.atan2(player.vy, player.vx) - C.yaw); if (Math.cos(off) > -0.3) C.yaw += off * (1 - Math.exp(-dt * 0.9 * mv / 100)); }
  }
  C.yaw = angNorm(C.yaw); C.orbit = 0;
  const yaw = C.yaw, fx = Math.cos(yaw), fy = Math.sin(yaw), cp = Math.cos(INT.pitch), sp = Math.sin(INT.pitch);
  const head = INT.floor + 15.2, side = 7.2, back = 21;
  // the pivot over your right shoulder, and the camera back from it, pulled in where a wall is closer
  const px = player.x - fy * side, py = player.y + fx * side;
  let ex = px - fx * cp * back, ey = head + 1.5 - sp * back, ez = py - fy * cp * back;
  const [ax, az] = OWN.toLocal(b, player.x, player.y), [bx2, bz] = OWN.toLocal(b, ex, ez), t = INT.rayRoom(ax, az, bx2, bz, ey - INT.floor);
  if (t < 1) { const k = Math.max(0.12, t - 0.08); ex = player.x + (ex - player.x) * k; ez = player.y + (ez - player.y) * k; }
  // (and never out through a doorway: inside the room's walls)
  { const [cx, cz] = OWN.toLocal(b, ex, ez), q = OWN.toMap(b, clamp(cx, -95.5, 95.5), clamp(cz, 5.5, 70.5)); ex = q[0]; ez = q[1]; }
  ey = clamp(ey, INT.floor + 4, R.ceil - 2.5);
  C.eye[0] = ex; C.eye[1] = ey; C.eye[2] = ez;
  C.tgt[0] = px + fx * cp * 40; C.tgt[1] = head + sp * 40; C.tgt[2] = py + fy * cp * 40;
  C.fov = 64 * Math.PI / 180; C.near = 1.2; C.speedFx = 0;
  C.fogS = R.fog[0]; C.fogE = GQ.soft ? Math.min(R.fog[1], 2400) : R.fog[1];
  C.ph = player.z + 12; C.dist = 74;
};

// ---- the red dot on the rooms' things ----
const _intSeen = (o, ox, oy) => { const b = APT.b, [ax, az] = OWN.toLocal(b, ox, oy), [bx2, bz] = o.at; return INT.rayRoomWalls(ax, az, bx2, bz) >= 0.98; };
// (the walls only, for sight: furniture does not hide a thing standing behind it)
INT.rayRoomWalls = (x0, z0, x1, z1) => {
  const R = INT.ROOMS[INT.room]; let best = 1;
  const seg = (a, b2, c, d) => { const rx = x1 - x0, rz = z1 - z0, sx = c - a, sz = d - b2, den = rx * sz - rz * sx; if (Math.abs(den) < 1e-9) return; const t = ((a - x0) * sz - (b2 - z0) * sx) / den, u = ((a - x0) * rz - (b2 - z0) * rx) / den; if (t >= 0 && t <= 1 && u >= 0 && u <= 1 && t < best) best = t; };
  for (const [a, b2, c, d] of R.walls) seg(a, b2, c, d);
  for (const [a, b2, c, d] of APT.solid[INT.room]) { seg(a, b2, c, b2); seg(c, b2, c, d); seg(c, d, a, d); seg(a, d, a, b2); }
  return best;
};
INT.reach = (o, ox, oy, range) => INT.on && o.room === INT.room && !o.broken && Math.hypot(o.x - ox, o.y - oy) <= range && _intSeen(o, ox, oy);
// nearer things first, and those in front of the camera before those behind
INT.score = (o, ox, oy) => { const d = Math.hypot(o.x - ox, o.y - oy), f = cam3.fwd, fl = Math.hypot(f[0], f[2]) || 1, dx = o.x - cam3.eye[0], dz = o.y - cam3.eye[2], dl = Math.hypot(dx, dz) || 1; return d + 90 * (1 - (dx * f[0] + dz * f[2]) / (dl * fl)); };
INT.lockCandidates = (ox, oy, range) => {
  const out = APT.objs.filter(o => INT.reach(o, ox, oy, Math.max(range, 60)));
  const sc = new Map(out.map(o => [o, INT.score(o, ox, oy)]));
  return out.sort((a, b) => sc.get(a) - sc.get(b));
};

// ---- shooting and breaking ----
// one pull of the trigger indoors: at the thing with the red dot, else straight ahead; a grenade bursts where it
// lands and breaks everything round it; a rail gun's beam goes through everything in a line; the Zapper's bolt jumps
// on to the things nearest
INT.fire = w => {
  const ox = player.x, oy = player.y, hz = INT.floor + 12.5;
  let ang = player.dir;
  if (lock.t && lock.t.iobj) { ang = Math.atan2(lock.t.y - oy, lock.t.x - ox); player.dir = ang; }
  const dx = Math.cos(ang), dy = Math.sin(ang), mx = ox + dx * 9, my = oy + dy * 9;
  // what the shot meets: things along the line (by their size), and the room's walls
  const b = APT.b, [ax, az] = OWN.toLocal(b, mx, my), far = OWN.toLocal(b, mx + dx * 400, my + dy * 400), wallT = INT.rayRoomWalls(ax, az, far[0], far[1]) * 400;
  const hits = [];
  for (const o of APT.objs) { if (o.room !== INT.room || o.broken) continue; const t = rayCircle(mx, my, dx, dy, o.x, o.y, o.r); if (t >= 0 && t < wallT) hits.push([t, o]); }
  hits.sort((p, q) => p[0] - q[0]);
  if (lock.t && lock.t.iobj && !lock.t.broken && !hits.some(h => h[1] === lock.t)) hits.unshift([Math.hypot(lock.t.x - mx, lock.t.y - my), lock.t]);
  const struck = w.blast ? hits.slice(0, 1) : w.pierce ? hits : hits.slice(0, 1);
  const endT = struck.length ? (w.pierce ? wallT : struck[0][0]) : wallT, ex = mx + dx * endT, ey = my + dy * endT, ez = struck.length && !w.pierce ? struck[0][1].z : hz - 1;
  const tr = addTracer(mx, my, ex, ey, false, w, !!w.chain); if (tr) { tr.z0 = hz; tr.z1 = ez; }
  PZ = hz; PZF = INT.floor + 0.6; addPart('flash', mx + dx * 4, my + dy * 4, 0, 0, 0.06, w.flash || 9, '', true, 0, 0); PZ = null; PZF = null;
  if (game.time - lastShotSnd > 0.035) { lastShotSnd = game.time; sfxShot(w.snd, mx, my); }
  if (w.shake) addShake(w.shake);
  if (w.blast) { INT.blast(ex, ey, ez, w.blast * 0.5); return; }
  for (const [, o] of struck) INT.hit(o, w.dmg * (w.pellets || 1), dx, dy);
  if (!struck.length) INT.chips(ex, ey, hz - 1, '#d8d0c4');
  if (w.chain && struck.length) {
    let from = struck[0][1]; const done = new Set([from]);
    for (let k = 0; k < w.chain; k++) {
      let best = null, bd = 70;
      for (const o of APT.objs) { if (o.room !== INT.room || o.broken || done.has(o)) continue; const d = Math.hypot(o.x - from.x, o.y - from.y); if (d < bd) { bd = d; best = o; } }
      if (!best) break;
      const t2 = addTracer(from.x, from.y, best.x, best.y, false, w, true); if (t2) { t2.z0 = from.z; t2.z1 = best.z; }
      done.add(best); INT.hit(best, w.dmg, best.x - from.x, best.y - from.y); from = best;
    }
  }
};
INT.chips = (x, y, z, col) => { PZ = z; PZF = INT.floor + 0.6; for (let k = 0; k < 3; k++) addPart('debris', x, y, rr(-60, 60), rr(-60, 60), rr(0.3, 0.6), rr(0.8, 1.4), col, false, 0, 3); addPart('spark', x, y, rr(-50, 50), rr(-50, 50), 0.12, 1, '#fff2c8', true); PZ = null; PZF = null; };
INT.hit = (o, dmg, dx, dy) => {
  if (o.broken) return;
  o.hp -= dmg;
  const col = '#' + o.col.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
  if (o.hp > 0) { INT.chips(o.x - dx * 0.2, o.y - dy * 0.2, o.z, col); if (o.kind === 'metal' || o.kind === 'electric') { fxImpact(o.x, o.y, o.z, 'metal'); sfxPing(o.x, o.y); } return; }
  INT.smash(o, col);
};
// it falls apart: its pieces fly and settle in a heap, sparks from anything electric, a puff of stuffing or soil,
// and its light goes out
INT.smash = (o, col) => {
  o.broken = true; BADGES.count('smashed');
  if (o.id === 'stereo' && INT.music) { INT.music = false; }
  PZ = o.z; PZF = o.fl + 0.6;
  const n = o.kind === 'soft' ? 4 : 10;
  for (let k = 0; k < n; k++) { const a = rr(0, TAU), s = rr(40, 140), p = addPart('debris', o.x, o.y, Math.cos(a) * s, Math.sin(a) * s, rr(0.6, 1.1), rr(0.8, 2.2), col, false, 0, 2.5); if (p) p.vr = rr(-15, 15); }
  if (o.kind === 'electric' || o.kind === 'metal') { for (let k = 0; k < 8; k++) addPart('spark', o.x, o.y, rr(-160, 160), rr(-160, 160), rr(0.15, 0.4), 1, '#ffe7a8', true); addPart('flash', o.x, o.y, 0, 0, 0.08, 16, '', true, 0, 0); }
  if (o.kind === 'glass') for (let k = 0; k < 8; k++) addPart('spark', o.x, o.y, rr(-120, 120), rr(-120, 120), rr(0.2, 0.5), 1, '#dff4ff', true);
  PZ = null; PZF = null;
  if (o.kind === 'soft') for (let k = 0; k < 4; k++) fxAdd(1, o.x + rr(-5, 5), o.y + rr(-5, 5), o.z, rr(-20, 20), rr(-20, 20), rr(10, 25), 5, 12, rr(0.7, 1.2), 0, 0, 2.5, 8);
  else fxImpact(o.x, o.y, o.z, o.kind === 'metal' || o.kind === 'electric' ? 'metal' : 'stone');
  sfxSmash(o.kind);
};
INT.blast = (x, y, z, R) => {
  fxBoom(x, y, z, 0.5);
  sfxExplosion(x, y);
  for (const o of APT.objs) if (o.room === INT.room && !o.broken && Math.hypot(o.x - x, o.y - y) < R + o.r) INT.smash(o, '#' + o.col.map(v => Math.round(v).toString(16).padStart(2, '0')).join(''));
  const d = Math.hypot(player.x - x, player.y - y);
  if (d < R) { hurtPlayer(30 * (1 - d / R)); player.down = 0.8; }
};

// ---- using things: with E or a punch ----
// the thing in front of you within reach (for a punch, the one you picked with K or L, if it is that close)
INT.inFront = aimed => {
  if (!INT.on) return null;
  const ox = player.x, oy = player.y, dx = Math.cos(player.dir), dy = Math.sin(player.dir);
  if (aimed && lock.manual && lock.t && lock.t.iobj && !lock.t.broken && Math.hypot(lock.t.x - ox, lock.t.y - oy) < 20 + lock.t.r) return lock.t;
  let best = null, bs = 1e9;
  for (const o of APT.objs) {
    if (o.room !== INT.room || o.broken || !o.use) continue;
    const ex = o.x - ox, ey = o.y - oy, d = Math.hypot(ex, ey), reach = 15 + Math.min(o.r, 8);
    if (d > reach) continue;
    const c = (ex * dx + ey * dy) / (d || 1); if (c < 0.35 && d > o.r) continue;
    const s = d - c * 8 - (o.key ? 7 : 0); if (s < bs) { bs = s; best = o; } // (the main things win over what stands beside them)
  }
  return best;
};
INT.use = () => { const o = INT.inFront(); if (o) { player.dir = Math.atan2(o.y - player.y, o.x - player.x); o.use(o); } else toastOnce('Nothing to use here', 2); };
INT.punch = () => { const o = INT.inFront(true); if (!o) { sfxShot(8, player.x, player.y); return; } player.dir = Math.atan2(o.y - player.y, o.x - player.x); o.use(o); };
// the words over the thing you would use
INT.hint = () => { const o = INT.inFront(); return o ? { o, label: o.verb ? o.verb(o) : 'Use the ' + o.name } : null; };

// ---------------------------------------------------------------- the computer ----------------------------------------------------------------
// The desk computer's pages: the news, your bank, where to buy a car (with a route there), and your garage
INT.page = 'news';
INT.openPC = () => {
  if (game.state !== 'play' || game.fade) return;
  game.state = 'pc'; INT.page = 'news'; INT.renderPC(); $('pc').classList.add('on'); sfxBeep();
};
INT.closePC = () => { $('pc').classList.remove('on'); if (game.state === 'pc') { game.state = 'play'; lastT = 0; } try { canvas.focus({ preventScroll: true }); } catch (e) { /* optional */ } };
INT.renderPC = () => {
  for (const b of document.querySelectorAll('#pc .dt')) b.classList.toggle('on', b.dataset.pg === INT.page);
  const P = $('pcpage'); P.textContent = '';
  const h = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
  const clock = () => { const t = ((game.clock % 24) + 24) % 24, hh = Math.floor(t), mm = Math.floor((t - hh) * 60); return String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0'); };
  if (INT.page === 'news') {
    P.append(h('h3', null, 'The Gateway Gazette'), h('div', 'pcsub', 'St. Louis, ' + clock() + '. ' + (game.clock > 6 && game.clock < 19 ? 'Sunny, light wind off the river.' : 'Clear and mild tonight.')));
    const ul = h('ul', 'pclist');
    for (const t of ['Cardinals win in extra innings at Busch Stadium', 'Three car stores report record sales of exotics', 'I-64 double-deck reopens after weekend work', 'Toasted ravioli festival on The Hill this Saturday', 'Police warn of reckless driving downtown', 'Forest Park joggers spot a rare owl near the Grand Basin']) ul.append(h('li', null, t));
    P.append(ul);
  } else if (INT.page === 'bank') {
    P.append(h('h3', null, 'River City Bank'), h('div', 'pcsub', 'Checking account'));
    const g = h('div', 'dspec');
    for (const [k, v] of [['Balance', money(save.cash)], ['Jobs done', String(save.jobs)], ['Stunt jumps', String(save.jumps.length)], ['Cars owned', String(save.garage.length)], ['Engine', 'Level ' + save.eng], ['Armour', 'Level ' + save.armor]]) { const d = h('div'); d.append(h('span', null, k), h('b', null, v)); g.append(d); }
    P.append(g);
  } else if (INT.page === 'cars') {
    P.append(h('h3', null, 'Car finder'), h('div', 'pcsub', 'Every store sells every car, from a Pip to a Chiron. Pick one for a route.'));
    const list = h('div', 'items');
    for (const st of DEALER.stores) {
      const row = h('div', 'item'), left = h('div'), d = Math.hypot(st.x - player.x, st.y - player.y);
      left.append(h('b', null, st.name), h('span', null, (DEALER.AREA[st.id] || districtAt(st.x, st.y)) + ', ' + (d / 10 / 1609 < 0.1 ? 'close by' : (d / 10 / 1609).toFixed(1) + ' miles')));
      const btn = h('button', 'btn buy', 'Set route'); btn.type = 'button';
      btn.addEventListener('click', () => { NAV.set(st.door ? st.door.x : st.x, st.door ? st.door.y : st.y); INT.closePC(); toast('Route set to ' + st.name, 3); });
      row.append(left, btn); list.append(row);
    }
    P.append(list);
  } else if (INT.page === 'badges') {
    P.append(h('h3', null, 'Badges'), h('div', 'pcsub', save.badges.length + ' of ' + BADGES.LIST.length + ' earned. Each pays once.'));
    const g = h('div', 'bgrid pcbadges'); renderBadges(g); P.append(g);
  } else {
    P.append(h('h3', null, 'Your garage'), h('div', 'pcsub', save.garage.length + ' of ' + GARAGE_MAX + ' spaces. Press I in the street to take one out.'));
    const ul = h('ul', 'pclist');
    for (const r of save.garage) ul.append(h('li', null, shopName(CAR_TYPES[r.t] ? r.t : 'sedan') + ', condition ' + Math.round(r.h * 100) + '%'));
    P.append(ul);
  }
};
