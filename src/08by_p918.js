// ---------- the Porsche 918 Spyder (2013-2015) ----------
// Real size: 4643 mm long, 1940 mm wide, 1167 mm high, a 2730 mm wheelbase; tyres 265/35 R20 in front and 325/30
// R21 behind (694 and 728 mm across); tracks about 1664 and 1612 mm. On the exotics' scale (EXO_SCALE).
// The shape: a low, rounded open two-seater, here with its black roof panels on: big rounded headlights in the
// corners of the nose with their four running lights, big black intakes in the lower corners and one in the
// middle; behind the seats two humps over the roll bars running back to the tail. Many-spoke centre-lock wheels.
// The tail: the deck runs back to a crisp edge over a near-upright, body-coloured tail. Just inboard of each hump
// at the front of the deck stands a top pipe, the exhausts coming up through the deck: a short chrome pipe leaning
// back, dark inside, in a silver housing (the boost flames leave from inside them but stream straight back along
// the deck, as every car's do). The wing, raised: a slim carbon blade nearly the tail's full width on two big
// carbon pylons that flare out as they rise, the dark recess it folds into along the deck's edge under it. Slim
// red lamps in the upper corners right under the edge, wrapping a little onto the sides, a dark blade across each;
// under each a big black outlet with a mesh filling the lower corner and running round onto the side; PORSCHE in
// spaced letters across the middle with the 918 Spyder script under it, the plate low in the middle; a black
// valance across the bottom with the slim reversing light, black low along the sides behind the wheels, and a
// carbon diffuser whose roof ramps up toward the back, low strakes in the middle and a tall fin at each end.
// From photos (a 2015 918 in the Philippines for the car; for the tail: 2015_Porsche_918_Spyder_Rear_Quarter_LC24,
// 2015_Porsche_918_Spyder_in_Mexico_Blue_HCC_25_rear, 2015_Porsche_918_Spyder,_rear_left,_06-08-2024 and, straight
// from behind, Porsche_918_Spyder_(2015)_(53627342815); Wikimedia Commons); guessed: the overhangs, the humps'
// size, the top pipes' lean and height, the wing's height when raised, the outlets' depth (drawn flat), the
// diffuser's strakes.
exoModel('p918', {
  ax: [12.04, -13.61], wr: 3.26, wrR: 3.42, tw: 2.49, twR: 3.06, track: [9.07, 9.11], gap: 0.5, follow: true, crease: true,
  rim: { k: 0.78, col: [64, 66, 70], n: 10, pairs: 0.05, thin: true, dish: 0.25, lock: [210, 175, 60], cal: [230, 200, 40] },
  bot: [[-21.82, 2.6], [-21.4, 2.1], [-20.4, 1.55], [-19.5, 1.35], [-16, 1.2], [17, 1.1], [19.8, 1.3], [21.2, 1.8], [21.82, 2.6]],
  top: [[-21.82, 8.4], [-21.4, 8.75], [-20, 8.85], [-16, 8.8], [-12, 8.6], [-8, 8.2], [-4, 7.7], [0, 7.4], [4, 7.35], [8, 7.4], [12.0, 7.15], [16, 6.5], [19.5, 5.6], [21.2, 4.7], [21.82, 3.9]],
  plan: [[-21.82, 7.6], [-21.0, 8.6], [-18, 9.0], [-13.6, 9.0], [-8, 8.7], [-3, 8.45], [3, 8.5], [8, 8.75], [12.0, 8.9], [16, 8.7], [19.5, 8.0], [21.2, 7.0], [21.82, 5.8]],
  rcF: 2.2, rcR: 1.1, flare: 0.2, sill: 1.6, bulge: 0.15, under: 1.0,
  crown: [[-21, -0.1], [-17, -0.2], [-12, -0.1], [-6, 0.2], [6, 0.1], [10, -0.25], [15, -0.35], [21, -0.15]],
  sh: [[-21, 0.7], [-10, 1.0], [0, 1.2], [10, 1.0], [21, 0.6]],
  edge: [[-21, 1.5], [-12, 1.9], [0, 1.5], [12, 1.8], [21, 1.5]],
  ym: [[-21, 5.0], [-12, 4.8], [0, 4.2], [12, 4.4], [21, 3.2]],
  scoop: [[-4.6, 0], [-5.8, 0.6], [-8.4, 0.8], [-9.6, 0]],
  cab: { ws: [8.8, 1.8], rr: [-6.6, -9.6], roof: 10.55, roofR: 10.4, arc: 0.1, tum: 1.4, cr: 0.3, wsb: 0.3, rwb: 0.1, railDrop: 0.35,
    inset: [[-9, 1.2], [-4, 0.7], [0, 0.5], [7, 0.8]], roofCol: EXK.cf },
  roofTop: 10.97,
  more(K) {
    const { P, ct, base, railAt, zb, W } = K;
    // the side glass, ending in a point at the back
    K.win([[8.4, 7.2], [1.8, 11.0], [-4.0, 11.0], [-5.6, 8.6], [-4.8, 7.6]]);
    K.glass({ spans: [[0, 0]], noDlo: true, rear: false, pz: 0.95 });
    // behind the seats: the two humps over the roll bars, running back to the tail
    const y = (x, z) => K.yAt(x, z);
    K.both(sd => {
      const z = sd * 3.4;
      // (their tops carry the roof's line back to the tail)
      const b = x => K.ytop(x, z) - 0.3;
      K.pod([[-19.2, b(-19.2), 9.05, 1.2, 0.9], [-15, b(-15), 9.6, 1.45, 1.1], [-10.5, b(-10.5), 10.0, 1.5, 1.15], [-8.0, b(-8.0), 10.25, 1.45, 1.1], [-6.4, b(-6.4), 10.35, 1.3, 0.95], [-5.6, b(-5.6), 10.1, 1.0, 0.7]], z, P, 4, 0.5, { smooth: true });
    });
    K.louvres(-13.4, -17.6, 0, 1.6, 5, EXK.mesh);
    // the nose: the big rounded headlights with their four running lights, the black intakes, the splitter, the crest
    K.lampP('front', [[5.0, 5.3], [7.0, 4.9], [8.5, 5.5], [8.6, 6.5], [7.0, 6.9], [5.3, 6.3]], 3, [120, 128, 140], { wrap: 0.35, tilt: 0.7, bez: 0.2 });
    K.lamps.front = [6.9, 4.9];
    K.both(sd => { for (const [z, yy] of [[6.2, 5.5], [7.4, 5.5], [6.2, 6.25], [7.4, 6.25]]) K.poly('front', carRound((u, v) => [u, v], z, yy, 0.42, 0.42, 0.2, 2), EXK.drl, 5, 0.14, sd, { wrap: 0.35, tilt: 0.7 }); });
    K.both(sd => K.poly('front', [[3.0, 1.35], [8.0, 1.5], [8.5, 2.8], [7.5, 3.4], [3.2, 2.9]], EXK.mesh, 0, 0.07, sd, { wrap: 0.3 }));
    K.poly('front', [[-2.6, 1.3], [2.6, 1.3], [2.4, 2.6], [-2.4, 2.6]], EXK.mesh, 0, 0.07);
    K.splitter({ x0: 17.5, w: 8.2, y: 1.0, t: 0.26, out: 0.4, col: EXK.cf });
    K.poly('top', carRound((u, v) => [u, v], 20.3, 0, 0.8, 0.7, 0.25, 2), [214, 168, 60], 0, 0.1);
    // the side: the scoop behind the door, the door, the sill, the mirrors
    K.both(sd => K.poly('side', [[-4.8, 5.0], [-8.8, 4.6], [-9.4, 6.8], [-5.4, 7.2]], EXK.mesh, 0, 0.07, sd));
    K.doors([7.6, -4.6], q => K.YB(q) + 0.6, q => K.top(q) - 0.3);
    K.skirt({ x0: -9.4, x1: 8.2, h: 0.7, col: EXK.cf, out: 0.12 });
    K.mirrorX({ x: 6.4, y: base(6.4) + 0.95, l: 1.4, h: 0.9, w: 1.8, zo: W(6.4) + 1.2, stalk: [5.8, base(5.8) + 0.25, zb(5.8) + 0.2] });
    // ---- the tail (see the header) ----
    // the top pipes: each a short chrome pipe standing up out of the deck just inboard of its hump, leaning back,
    // its mouth dark inside, in a silver housing that runs back from it along the deck
    const PX = -11.3, PZ = 1.55, PR = 0.58;
    K.both(sd => {
      const z = sd * PZ, d = y(PX, z), ux = -0.5, uy = 0.87;
      K.poly('top', carRound((u, v) => [u, v], PX - 0.75, z, 2.7, 1.5, 0.6, 3), [150, 152, 158], 3, 0.07);
      const M = [PX + ux * 0.35, d + 0.42, z], B = [M[0] - ux * 1.4, M[1] - uy * 1.4, z];
      carTube(K.mb, [B, M], PR, [196, 198, 204], 3, 14);
      carTube(K.mb, [B, [M[0] + ux * 0.02, M[1] + uy * 0.02, z]], PR * 0.78, [10, 10, 12], 0, 14);
      // (the boost flame's pipe: a thin tip hidden down inside the chrome one, so the flame leaves from the top
      // pipe, though it streams straight back along the deck rather than up)
      K.tip(M[1] - 0.85, z, 0.12, 1, [10, 10, 12], M[0] - K.xR + 0.3);
    });
    // the wing: a slim carbon blade nearly the tail's full width, raised on two big carbon pylons that flare out as
    // they rise; under it the dark recess it folds down into, along the deck's trailing edge
    K.both(sd => K.poly('top', [[-20.15, sd * 0.0], [-20.25, sd * 7.3], [-21.35, sd * 7.0], [-21.35, sd * 0.0]], EXK.sat, 0, 0.06, 1));
    K.wing({ x: -18.35, y: 10.15, c: 2.9, span: 8.5, t: 0.28, aoa: 0.14, col: EXK.cf, mat: 0 });
    K.both(sd => {
      const z = sd * 4.1, wy = x => 10.15 + (-18.35 - x) * Math.tan(0.14);
      K.pod([[-21.0, y(-21.0, z) - 0.3, wy(-21.0), 0.18, 0.4], [-20.3, y(-20.3, z) - 0.3, wy(-20.3) + 0.05, 0.26, 0.6], [-19.1, y(-19.1, z) - 0.3, wy(-19.1) + 0.05, 0.26, 0.6], [-18.6, y(-18.6, z) - 0.3, wy(-18.6), 0.14, 0.4]], z, EXK.cf, 0, 0.4);
    });
    // the tail lamps: slim red lamps in the upper corners right under the deck's edge, wrapping a little round onto
    // the sides, each with a dark blade across its middle (the 3D slat the real lamp has), and the red inside it
    K.lampP('rear', [[4.2, 6.6], [7.6, 6.8], [8.55, 7.15], [8.55, 7.9], [7.8, 8.05], [4.4, 7.75]], 6, [196, 18, 26], { wrap: 0.35, bez: 0.16 });
    K.both(sd => {
      K.poly('rear', [[4.7, 7.12], [8.1, 7.28], [8.1, 7.46], [4.7, 7.3]], [40, 12, 14], 0, 0.14, sd, { wrap: 0.35 });
          });
    K.lamps.rear = [6.6, 7.3];
    // the big black outlets under the lamps, filling the lower corners and running round onto the sides, a mesh in
    // each (on the tail and, round the corner, on the side, where the tail turns too tightly for one decal)
    K.both(sd => {
      K.poly('rear', [[5.6, 4.6], [6.2, 4.15], [8.6, 4.0], [8.7, 5.95], [6.0, 5.95], [5.6, 5.4]], EXK.mesh, 0, 0.08, sd, { wrap: 0.3 });
      K.poly('side', [[-21.9, 4.0], [-20.6, 4.05], [-19.7, 4.5], [-19.5, 5.3], [-19.9, 5.95], [-21.9, 5.95]], EXK.mesh, 0, 0.08, sd);
      for (const yy of [4.55, 5.05, 5.5]) K.poly('rear', [[6.0, yy], [8.6, yy], [8.6, yy + 0.07], [6.0, yy + 0.07]], [36, 36, 40], 0, 0.11, sd, { wrap: 0.3 });
    });
    // the PORSCHE letters spaced out across the middle between the lamps, and the 918 Spyder script under them
    for (let k = 0; k < 7; k++) { const z = -2.7 + k * 0.9; K.poly('rear', [[z - 0.27, 6.18], [z + 0.27, 6.18], [z + 0.27, 6.5], [z - 0.27, 6.5]], CK.chr, 3, 0.12, 1); }
    K.poly('rear', [[-1.3, 5.55], [1.5, 5.62], [1.5, 5.82], [-1.3, 5.76]], [170, 196, 70], 0, 0.12, 1);
    // the plate in the middle, low on the body-coloured tail
    K.plateR(4.3, 4.4, 0.95);
    // below the paint: a black valance right across with the slim reversing light in its middle
    K.poly('rear', [[-7.6, 2.55], [7.6, 2.55], [8.0, 3.0], [7.8, 3.45], [-7.8, 3.45], [-8.0, 3.0]], EXK.sat, 0, 0.08, 1, { wrap: 0.25 });
    K.poly('rear', [[-1.6, 3.05], [1.6, 3.05], [1.6, 3.22], [-1.6, 3.22]], CK.rev, 3, 0.12, 1);
    // (and black low along each side from the rear wheel back to the corner)
    K.both(sd => K.poly('side', [[-17.4, 1.3], [-21.6, 1.75], [-21.9, 2.2], [-21.9, 3.3], [-19.0, 2.4]], EXK.sat, 0, 0.07, sd));
    // the diffuser: a carbon floor out past the tail, its roof ramping up toward the back, low strakes in the middle
    // and a tall fin at each end
    K.pod([[-22.2, 0.95, 1.2, 6.6], [-17.6, 0.95, 1.2, 6.6]], 0, EXK.cf, 0, 0.2);
    K.pod([[-22.2, 2.45, 2.75, 6.6], [-20.4, 1.75, 2.0, 6.6], [-18.2, 1.22, 1.45, 6.6]], 0, EXK.cf, 0, 0.2);
    for (const z of [-3.6, -1.8, 1.8, 3.6]) K.pod([[-22.25, 1.18, 2.48, 0.06], [-20.4, 1.18, 1.8, 0.06], [-18.4, 1.18, 1.3, 0.06]], z, EXK.cf, 0, 0.3);
    for (const z of [-6.3, 6.3]) K.pod([[-22.3, 0.95, 2.75, 0.1], [-20.4, 0.95, 2.0, 0.1], [-18.4, 0.95, 1.4, 0.1]], z, EXK.cf, 0, 0.3);
  },
}, [4643, 1940]);
