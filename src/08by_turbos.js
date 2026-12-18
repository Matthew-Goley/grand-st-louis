// ---------- the Porsche 911 Turbo S (992, 2020 on) ----------
// Real size: 4535 mm long, 1900 mm wide, 1303 mm high, a 2450 mm wheelbase; tyres 255/35 R20 in front and 315/30
// R21 behind (687 and 722 mm across). On the exotics' scale (EXO_SCALE); the tracks are set so the tyres sit just
// inside the arches.
// The shape: the 911's: the round headlamps standing up at the front of the front fenders with the bonnet lower
// between them, a high, rounded roof falling in one arc to the tail, wide rear haunches with the Turbo's tall
// intake in each ahead of the rear wheel; black intakes with upright slats in the front corners; the tail (below).
// Many-spoke centre-lock wheels.
// The tail: behind the rear window the engine lid carries a black grille whose slats run fore and aft, the third
// brake light across its back edge, and the active spoiler raised over the grille's back half, a wide body-coloured
// blade on two dark pylons; the lid ends in a body-coloured lip. Under it the light bar runs right across: a smoked
// black band with a slim red line along its top and PORSCHE in widely spaced silver letters in it, the lamps at its
// ends growing taller toward the corners and wrapping round onto the haunches; the 911 Turbo S script under it. The
// bumper below is body colour with the plate in it; under that a black valance from corner vent to corner vent holds
// two big oval tailpipes and the diffuser's fins, and each lower corner has a black vent with a red reflector strip
// along its top. The bumper's foot tucks under a little more than the old generic tail did.
// From photos (2025 Turbo S coupes at the IAA for the body; for the back: "2023 Porsche 992 Turbo S in Peridot
// Metallic, rear left", "A white 911 992 Turbo S Porsche FOS21 rear" (spoiler up), "Porsche 911 992.1 Turbo S
// (US-spec) Arctic Grey 03" (spoiler down) and "Porsche 992 Turbo in Kuala Belait, Brunei (rear)", Wikimedia
// Commons); guessed: the overhangs, the tracks, the heights of the bar, plate, valance and tips (no photo straight
// from behind), how high the spoiler stands, the letters' shapes (blocky, from strokes).
exoModel('turbos', {
  ax: [11.91, -11.11], wr: 3.23, wrR: 3.40, tw: 2.4, twR: 2.96, track: [8.6, 8.95], gap: 0.5, follow: true, crease: true,
  rim: { k: 0.76, col: [62, 64, 68], n: 10, pairs: 0.06, thin: true, dish: 0.2, lock: [40, 40, 44], cal: [60, 62, 66] },
  bot: [[-21.31, 2.3], [-21.0, 1.6], [-20.3, 1.3], [-19, 1.3], [-14, 1.35], [16, 1.3], [19.5, 1.4], [20.8, 1.8], [21.31, 2.6]],
  top: [[-21.31, 8.15], [-20.9, 8.65], [-20.2, 8.8], [-18, 8.9], [-15, 8.95], [-11, 8.9], [-8, 8.55], [-4, 8.15], [0, 7.9], [5, 7.8], [8, 7.85], [12, 7.85], [16, 7.5], [19, 7.0], [20.7, 6.4], [21.31, 5.6]],
  plan: [[-21.31, 7.6], [-20.6, 8.35], [-17, 8.65], [-12, 8.75], [-8, 8.6], [-4, 8.2], [2, 8.1], [7, 8.2], [11.9, 8.35], [16, 8.2], [19.4, 7.6], [20.8, 6.7], [21.31, 5.9]],
  rcF: 2.4, rcR: 1.6, flare: 0.25, sill: 1.8, bulge: 0.15, under: 1.0,
  crown: [[-21, -0.3], [-18, -0.45], [-14, -0.5], [-10, -0.2], [-5, 0.2], [5, 0.1], [9, -0.3], [13, -0.6], [17, -0.8], [21, -0.5]],
  sh: [[-21, 0.8], [-12, 1.2], [0, 1.2], [12, 1.0], [21, 0.7]],
  edge: [[-21, 1.6], [-12, 2.0], [0, 1.4], [12, 1.9], [21, 1.6]],
  ym: [[-21, 5.0], [-12, 5.2], [0, 4.6], [12, 4.8], [21, 3.8]],
  cab: { ws: [6.6, -0.8], rr: [-7.8, -19.6], roof: 11.95, roofR: 11.45, arc: 0.22, tum: 1.6, cr: 0.35, wsb: 0.35, rwb: 0.75, railDrop: 0.4,
    inset: [[-19.6, 2.2], [-12, 1.5], [-8, 1.2], [0, 0.8], [6, 1.2]] },
  roofTop: 12.25,
  more(K) {
    const { P, ct, base, zb, W, YB, top } = K;
    // the windows: the door's and the small quarter window, the windscreen and the rear window
    K.glass({ spans: [[0, 0]], noDlo: true, pz: 1.0, rear: false });
    // the door's window, the B pillar, and the quarter window whose back edge sweeps down with the roof
    K.win([[6.2, 7.9], [-0.6, 12.3], [-2.7, 12.3], [-2.7, 8.0]], { lift: 0.3 });
    K.win([[-3.4, 8.0], [-3.4, 12.3], [-5.4, 12.3], [-9.4, 8.6]], { lift: 0.3 });
    const rw = [[-8.2, -3.6], [-14.0, -2.8], [-14.0, 2.8], [-8.2, 3.6]];
    K.poly('top', K.grow(rw, 0.25), CK.dlo, 0, 0.05, 1, { tris: ct });
    K.poly('top', rw, CK.gls, 3, 0.1, 1, { tris: ct });
    // the round headlamps on the fronts of the front fenders, with the four points of their running lights, and the
    // bonnet's crest
    const lamp = []; for (let k = 0; k < 14; k++) { const an = k / 14 * TAU; lamp.push([6.35 + Math.cos(an) * 1.0, 7.7 + Math.sin(an) * 0.95]); }
    K.lampP('front', lamp, 3, [130, 136, 146], { wrap: 0.3, tilt: 0.8, bez: 0.16 });
    K.lamps.front = [6.35, 6.6];
    K.both(sd => { for (const [dz, dy] of [[-0.45, 0.35], [0.45, 0.35], [-0.45, -0.35], [0.45, -0.35]]) K.poly('front', carRound((u, v) => [u, v], 6.35 + dz, 7.7 + dy, 0.4, 0.22, 0.1, 1), EXK.drl, 5, 0.14, sd, { wrap: 0.3, tilt: 0.8 }); });
    K.poly('top', carRound((u, v) => [u, v], 20.0, 0, 0.75, 0.6, 0.2, 2), [214, 168, 60], 0, 0.1);
    // the front: black intakes with upright slats in the corners, the slim one in the middle, the plate, the lip
    K.both(sd => {
      K.poly('front', [[4.2, 1.7], [8.0, 1.8], [8.2, 3.9], [4.4, 4.0]], EXK.mesh, 0, 0.07, sd, { wrap: 0.3 });
      for (let k = 0; k < 5; k++) K.poly('front', [[4.7 + k * 0.7, 1.9], [5.0 + k * 0.7, 1.9], [5.0 + k * 0.7, 3.8], [4.7 + k * 0.7, 3.8]], [60, 62, 66], 0, 0.11, sd, { wrap: 0.3 });
      K.poly('front', [[4.6, 4.5], [7.0, 4.5], [7.0, 4.75], [4.6, 4.75]], EXK.drl, 5, 0.11, sd, { wrap: 0.3 });
    });
    K.poly('front', [[-3.6, 1.5], [3.6, 1.5], [3.4, 2.4], [-3.4, 2.4]], EXK.mesh, 0, 0.07);
    K.plateF(3.3, 4.3, 1.0);
    K.splitter({ x0: 18.5, w: 7.6, y: 1.2, t: 0.22, out: 0.25, col: EXK.sat });
    // the side: the Turbo's tall intake on each rear haunch, the door and its handle, the black sill, the mirrors
    K.both(sd => K.poly('side', carRound((u, v) => [u, v], -6.4, 6.6, 0.95, 2.9, 0.45, 3), EXK.mesh, 0, 0.08, sd));
    K.doors([6.6, -2.8], q => YB(q) + 0.5, q => top(q) - 0.2);
    K.handles([-1.6], q => top(q) - 1.2);
    K.sill(q => YB(q) + 0.75, -7.4, 8.0);
    K.mirrorX({ x: 5.4, y: base(5.4) + 1.0, l: 1.6, h: 1.0, w: 2.0, zo: W(5.4) + 1.5, stalk: [4.6, base(4.6) + 0.5, zb(4.6) + 0.1] });
    // ---- the tail (see the header) ----
    // the engine lid's grille behind the rear window: black, its slats running fore and aft, the third brake light
    // across its back edge
    const gr = [[-14.7, -3.3], [-18.5, -3.9], [-18.5, 3.9], [-14.7, 3.3]];
    K.poly('top', gr, EXK.mesh, 0, 0.07, 1, { tris: ct });
    for (let k = -7; k <= 7; k++) { const z = k * 0.5; K.poly('top', [[-14.85, z - 0.07], [-18.35, z * 1.17 - 0.07], [-18.35, z * 1.17 + 0.07], [-14.85, z + 0.07]], [44, 45, 49], 0, 0.1, 1, { tris: ct, step: 0.6 }); }
    K.poly('top', [[-18.1, -1.5], [-18.5, -1.5], [-18.5, 1.5], [-18.1, 1.5]], [190, 18, 26], 6, 0.12, 1, { tris: ct });
    // the active spoiler, up: a wide body-coloured blade over the grille's back half on two dark pylons
    K.wing({ x: -16.9, y: K.yAt(-18.4, 0) + 0.4, c: 3.3, span: 7.5, t: 0.34, aoa: 0.07, col: P, mat: 4, posts: [-2.2, 2.2], postAt: 0.45, postL: 1.2, postW: 0.18, postCol: EXK.sat });
    // the light bar right across under the lip: a smoked black band, the slim red line along its top, and the lamps at
    // its ends, taller toward the corners and wrapping round onto the haunches
    K.poly('rear', [[-6.0, 6.85], [6.0, 6.85], [6.0, 7.62], [-6.0, 7.62]], CK.dlo, 0, 0.08, 1, { wrap: 0.25 });
    K.poly('rear', [[-6.0, 7.4], [6.0, 7.4], [6.0, 7.52], [-6.0, 7.52]], [196, 18, 26], 6, 0.11, 1, { wrap: 0.25 });
    K.lampP('rear', [[5.6, 6.85], [7.6, 6.62], [8.5, 6.8], [8.5, 7.5], [7.6, 7.72], [5.6, 7.62]], 6, [176, 16, 24], { wrap: 0.6, bez: 0.1 });
    K.both(sd => K.poly('rear', [[6.4, 7.38], [8.2, 7.36], [8.2, 7.48], [6.4, 7.52]], [236, 30, 36], 6, 0.14, sd, { wrap: 0.6 }));
    // PORSCHE in silver letters in the band, widely spaced, and the 911 Turbo S script under it
    const glyph = {
      P: [[0, 0, 0.2, 1], [0, 0.82, 1, 1], [0, 0.42, 1, 0.6], [0.8, 0.42, 1, 1]],
      O: [[0, 0, 0.2, 1], [0.8, 0, 1, 1], [0, 0.82, 1, 1], [0, 0, 1, 0.18]],
      R: [[0, 0, 0.2, 1], [0, 0.82, 1, 1], [0, 0.42, 1, 0.6], [0.8, 0.42, 1, 1], [0.8, 0, 1, 0.45]],
      S: [[0, 0.82, 1, 1], [0, 0.42, 1, 0.6], [0, 0, 1, 0.18], [0, 0.42, 0.2, 1], [0.8, 0, 1, 0.6]],
      C: [[0, 0, 0.2, 1], [0, 0.82, 1, 1], [0, 0, 1, 0.18]],
      H: [[0, 0, 0.2, 1], [0.8, 0, 1, 1], [0, 0.42, 1, 0.6]],
      E: [[0, 0, 0.2, 1], [0, 0.82, 1, 1], [0, 0.42, 0.85, 0.6], [0, 0, 1, 0.18]],
    };
    const lw = 0.32, lh = 0.3, pitch = 0.66, ly = 7.0;
    [...'PORSCHE'].forEach((ch, i) => {
      const z0 = (i - 3) * pitch - lw / 2;
      for (const [a, b2, c, d] of glyph[ch]) K.poly('rear', [[z0 + a * lw, ly + b2 * lh], [z0 + c * lw, ly + b2 * lh], [z0 + c * lw, ly + d * lh], [z0 + a * lw, ly + d * lh]], CK.chr, 3, 0.13, 1, { step: 0.5 });
    });
    K.poly('rear', [[-1.3, 6.38], [0.4, 6.5], [0.4, 6.62], [-1.3, 6.5]], CK.chr, 3, 0.1, 1);
    // the plate in the body-coloured bumper
    K.plateR(4.35, 4.3, 1.0);
    // the black lower valance between the corners, its top edge straight across, holding the two big oval tailpipes
    // and the diffuser's fins
    K.poly('rear', [[-5.5, 1.3], [5.5, 1.3], [5.9, 1.7], [5.6, 2.95], [5.2, 3.1], [-5.2, 3.1], [-5.6, 2.95], [-5.9, 1.7]], EXK.sat, 0, 0.07, 1, { wrap: 0.15 });
    // the corner vents in the bumper, black, each with its red reflector strip along the top
    K.both(sd => {
      K.poly('rear', [[6.4, 1.75], [8.1, 1.95], [8.2, 3.05], [6.4, 3.05]], EXK.mesh, 0, 0.08, sd, { wrap: 0.35 });
      K.poly('rear', [[6.4, 3.2], [8.2, 3.2], [8.2, 3.52], [6.4, 3.52]], [168, 20, 26], 0, 0.1, sd, { wrap: 0.35 });
    });
    for (const z of [-4.25, 4.25]) K.tip(2.1, z, 0.66, 1.45, [168, 168, 174]);
    K.diffuser({ x0: -18.6, w: 5.6, y0: 1.0, y1: 2.5, out: 0.2, fins: [-2.4, -1.2, 0, 1.2, 2.4], col: EXK.sat });
    K.lamps.rear = [7.4, 7.2];
  },
}, [4535, 1900]);
