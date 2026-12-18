// ---------- the Lamborghini Urus Performante (2022-2024) ----------
// Real size: 5137 mm long, 2018 mm wide, 1618 mm high, a 3003 mm wheelbase; tyres 285/35 R23 in front and 325/30
// R23 behind (784 and 779 mm across); tracks about 1695 and 1690 mm. On the exotics' scale (EXO_SCALE).
// The shape: a big coupe-roofed SUV: a long, high bonnet (carbon on this one) with a vent each side, slim slanted
// headlights with a Y running light, a huge black intake across the front with body-colour blades low in its
// corners, black arch trims and sills; four doors under a window line that rises to a pointed rear quarter window,
// a black roof sloping down to the tail (below). Black 23 inch Y-spoke wheels.
// The tail: a carbon roof spoiler off the end of the roof, its trailing edge lifted clear of the glass, with end
// plates; the rear window sloping down into the tailgate's ducktail lip; under the lip a smoked band right across
// with LAMBORGHINI spelt out on it and at each end the lamp, a slim red bar running out to an arrowhead at the
// corner with the Y's tail dropping from it; the tall, flat tailgate with its lower corners cut off and the plate low
// on it; a body-colour shelf across under it; black below: a slatted grille under the shelf's middle, a long red
// reflector low in each corner (round onto the side), a slanted black vent behind each rear wheel; two round tips
// side by side low in each corner, and between them the diffuser with strakes and a grey skid plate.
// From photos (2023 Performantes in London and Germany, Wikimedia Commons; for the tail: "Lamborghini Urus
// Performante (2024) (53802034113)" straight from behind, "(2023) (52965234404)" and "2023 Lamborghini Urus
// Performante" from the rear quarter, "(2023) (53487889214)" from the side for the spoiler and lip); guessed: the
// overhangs, how far the spoiler stands off the glass (the model's roof slopes from further forward than the real
// one, so the spoiler sits a little ahead of where it really is), the tips' depth, the lettering's size.
exoModel('urus', {
  ax: [14.27, -13.96], wr: 3.68, wrR: 3.66, tw: 2.68, twR: 3.06, track: [9.31, 9.47], gap: 0.55, follow: true, crease: true,
  rim: { k: 0.75, col: [34, 35, 38], n: 5, pairs: 0.14, thin: true, dish: 0.3, cal: [222, 180, 40] },
  bot: [[-24.14, 4.6], [-24.0, 3.3], [-23.5, 2.6], [-21.5, 2.4], [-18, 2.2], [18, 2.2], [21.5, 2.35], [23.6, 2.8], [24.14, 3.5]],
  top: [[-24.14, 10.9], [-23.95, 11.25], [-23.2, 11.1], [-22.2, 10.12], [-21.2, 10.15], [-20, 10.1], [-16, 9.95], [-12, 9.7], [-6, 9.4], [0, 9.2], [6, 9.35], [10, 9.6], [14.3, 9.55], [17, 9.4], [21, 9.0], [23.4, 8.4], [24.14, 7.6]],
  plan: [[-24.14, 8.2], [-23.4, 8.95], [-20, 9.3], [-14, 9.4], [-8, 9.2], [0, 9.15], [8, 9.2], [14.3, 9.3], [19, 9.1], [22.2, 8.4], [23.6, 7.4], [24.14, 6.4]],
  rcF: 1.2, rcR: 1.0, flare: 0.2, sill: 2.6, bulge: 0.12, under: 1.0,
  crown: [[-24, 0.2], [-20, 0.3], [-10, 0.3], [8, 0.2], [14, 0.1], [20, 0.15], [24, 0.1]],
  sh: [[-24, 0.9], [-12, 1.2], [0, 1.3], [12, 1.2], [24, 0.8]],
  edge: [[-24, 1.2], [-12, 1.4], [0, 1.3], [12, 1.4], [24, 1.2]],
  ym: [[-24, 6.4], [-12, 6.2], [0, 5.6], [12, 6.0], [24, 5.0]],
  cab: { ws: [10.4, 1.4], rr: [-9.0, -22.2], roof: 14.85, roofR: 14.3, arc: 0.3, tum: 2.2, railDrop: 0.45, cr: 0.35, wsb: 0.35, rwb: 1.5,
    inset: [[-21, 1.0], [-8, 0.7], [4, 0.6], [10, 0.8]], roofCol: EXK.cf },
  roofTop: 15.2,
  more(K) {
    const { P, ct, base, zb, W, YB, top } = K;
    // the windows: front and rear doors and the pointed quarter window, on a black surround; the windscreen and the
    // sloping rear window
    K.glass({ spans: [[0, 0]], noDlo: true, pz: 1.0, cz: 1.0 });
    // the front and rear doors' windows and the quarter window, with the B and C pillars between them
    // (the pillars gloss black under the black roof: one black band right along the glasshouse, the glass on it)
    K.win([[10.4, 8.9], [1.2, 15.0], [-11.0, 15.0], [-15.6, 9.6], [-15.0, 9.0]], { lift: 0.2, gap: 0.02, col: [16, 16, 18], frame: 0, off: 0.07 });
    K.win([[10.0, 9.0], [1.4, 15.0], [0.1, 15.0], [0.1, 9.0]], { lift: 0.35, frame: 0.1 });
    K.win([[-0.7, 9.0], [-0.7, 15.0], [-8.4, 15.0], [-8.4, 9.0]], { lift: 0.35, frame: 0.1 });
    K.win([[-9.1, 9.1], [-9.1, 15.0], [-10.4, 15.0], [-14.6, 9.7]], { lift: 0.35, frame: 0.1 });
    // the carbon bonnet with a vent each side
    K.poly('top', [[21.8, -4.4], [12.4, -5.4], [11.0, -4.2], [11.0, 4.2], [12.4, 5.4], [21.8, 4.4]], EXK.cf, 0, 0.06);
    K.both(sd => K.poly('top', [[16.4, sd * 5.6], [12.8, sd * 6.6], [12.6, sd * 7.1], [16.4, sd * 6.2]], CK.dlo, 0, 0.09));
    K.poly('top', carRound((u, v) => [u, v], 22.6, 0, 0.8, 0.9, 0.3, 2), [210, 180, 70], 0, 0.1);
    // the headlights, slim and slanted, each with its Y running light
    K.lampP('front', [[4.6, 6.95], [8.2, 6.8], [8.7, 7.2], [8.0, 7.65], [4.8, 7.5]], 5, null, { wrap: 0.45, bez: 0.2 });
    K.both(sd => K.poly('front', [[5.4, 7.15], [7.8, 7.05], [7.8, 7.2], [5.4, 7.3]], EXK.drl, 5, 0.13, sd, { wrap: 0.45 }));
    // the big black intake across the front with its slats, body-colour blades low in the corners, the splitter
    K.poly('front', [[-9.0, 2.8], [-8.4, 2.0], [8.4, 2.0], [9.0, 2.8], [8.8, 5.9], [7.4, 6.4], [3.4, 5.9], [-3.4, 5.9], [-7.4, 6.4], [-8.8, 5.9]], EXK.mesh, 0, 0.07, 1, { wrap: 0.3 });
    for (const y of [3.6, 4.5, 5.35]) K.poly('front', [[-5.8, y], [5.8, y], [5.8, y + 0.22], [-5.8, y + 0.22]], [44, 45, 48], 0, 0.1);
    K.both(sd => K.poly('front', [[5.8, 2.3], [9.0, 2.6], [9.0, 3.6], [6.2, 3.0]], P, 4, 0.11, sd, { wrap: 0.35 }));
    K.plateF(4.0, 4.4, 1.0);
    K.splitter({ x0: 20.0, w: 8.2, y: 1.6, t: 0.3, out: 0.4, col: EXK.cf });
    // the side: black arch trims, sills, the doors and their handles, the mirrors
    for (const ax of K.D.ax) { const R = K.RA(ax); K.both(sd => K.side(ax - R - 1.0, ax + R + 1.0, q => YB(q) - 0.05, q => YB(q) + 0.95, EXK.sat, 0, 0.12, sd, null, 0.4, 2)); }
    K.sill(q => YB(q) + 1.5, -9.8, 10.2);
    K.doors([10.0, 0.4, -8.9], q => YB(q) + 1.1, q => top(q) - 0.1);
    K.handles([5.2, -4.0], q => top(q) - 1.0);
    K.mirrorX({ x: 8.8, y: base(8.8) + 0.9, l: 1.6, h: 1.25, w: 2.2, zo: W(8.8) + 1.6, stalk: [8.4, base(8.4) + 0.4, zb(8.4) + 0.1] });
    // ---- the tail (see the header) ----
    // the roof spoiler: a carbon blade off the end of the roof, its trailing edge lifted clear of the glass, with an
    // end plate down each side
    const ys = K.yAt(-14.0, 0);
    K.pod([[-16.9, ys + 0.14, ys + 0.44, 6.0, 5.8], [-15.6, ys + 0.06, ys + 0.38, 6.2, 6.0], [-14.0, ys - 0.06, ys + 0.18, 6.2, 6.0]], 0, EXK.cf, 0, 0.3);
    K.both(sd => K.pod([[-16.9, ys - 0.5, ys + 0.44, 0.1], [-15.4, ys - 0.3, ys + 0.38, 0.1], [-14.2, ys - 0.12, ys + 0.2, 0.1]], sd * 6.08, EXK.cf, 0, 0.3));
    // the third brake light, a red line across the top of the rear window under the spoiler
    K.poly('rear', [[-2.4, ys - 0.62], [2.4, ys - 0.62], [2.4, ys - 0.48], [-2.4, ys - 0.48]], [200, 20, 24], 6, 0.14, 1, { tris: ct });
    // the tailgate's ducktail lip, standing out over the lamps
    K.pod([[-24.42, 10.9, 11.12, 7.3, 7.1], [-23.7, 10.9, 11.28, 8.1, 7.9]], 0, P, 4, 0.4);
    // under the lip a smoked band right across, LAMBORGHINI spelt out on it, and at each end the lamp: a slim red bar
    // running out to an arrowhead at the corner, with the Y's tail dropping from it
    K.poly('rear', [[-8.7, 9.95], [8.7, 9.95], [8.7, 10.86], [-8.7, 10.86]], CK.dlo, 0, 0.08, 1, { wrap: 0.35 });
    for (let k = 0; k < 11; k++) { const z = -3.25 + k * 0.65; K.poly('rear', [[z - 0.2, 10.34], [z + 0.2, 10.34], [z + 0.2, 10.5], [z - 0.2, 10.5]], [62, 62, 66], 0, 0.11); }
    K.lampP('rear', [[6.6, 10.1], [7.9, 10.05], [8.7, 10.4], [8.5, 10.76], [6.6, 10.72]], 6, [196, 20, 24], { wrap: 0.35, bez: 0.1 });
    K.both(sd => {
      K.poly('rear', [[6.8, 10.3], [7.95, 10.27], [8.2, 10.4], [8.0, 10.52], [6.8, 10.52]], [70, 8, 10], 0, 0.13, sd, { wrap: 0.35 });
      K.poly('rear', [[4.5, 10.36], [6.6, 10.36], [6.6, 10.5], [4.5, 10.5]], [196, 20, 24], 6, 0.11, sd, { wrap: 0.35 });
      K.poly('rear', [[7.35, 10.08], [7.9, 10.05], [8.15, 9.45], [7.75, 9.42]], [196, 20, 24], 6, 0.11, sd, { wrap: 0.35 });
    });
    K.lamps.rear = [7.6, 10.4];
    // the tailgate's shut lines (its lower corners cut off) and the plate low on it
    const sl = (pts, sd) => K.poly('rear', pts, CK.dlo, 0, 0.08, sd);
    K.both(sd => { sl([[6.42, 7.35], [6.52, 7.35], [6.52, 9.9], [6.42, 9.9]], sd); sl([[5.62, 6.6], [6.52, 7.35], [6.42, 7.4], [5.6, 6.7]], sd); });
    sl([[-5.62, 6.6], [5.62, 6.6], [5.6, 6.7], [-5.6, 6.7]], 1);
    K.plateR(7.75, 4.4, 1.0);
    // the bumper: a body-colour shelf across under the tailgate, black below it, a slatted grille under the shelf's
    // middle, a long red reflector low in each corner
    K.pod([[-24.4, 5.95, 6.38, 7.7], [-23.75, 5.95, 6.45, 8.3]], 0, P, 4, 0.4);
    K.poly('rear', [[-8.5, 2.4], [8.5, 2.4], [8.75, 5.95], [-8.75, 5.95]], EXK.sat, 0, 0.06, 1, { wrap: 0.3 });
    K.both(sd => K.poly('side', [[-18.7, 2.3], [-24.0, 2.5], [-24.0, 5.95], [-21.2, 5.95], [-19.4, 5.2], [-18.7, 4.0]], EXK.sat, 0, 0.07, sd));
    K.poly('rear', [[-5.4, 4.85], [5.4, 4.85], [5.6, 5.75], [-5.6, 5.75]], EXK.mesh, 0, 0.09);
    for (let k = 0; k < 19; k++) { const z = -4.95 + k * 0.55; K.poly('rear', [[z - 0.07, 4.9], [z + 0.07, 4.9], [z + 0.07, 5.7], [z - 0.07, 5.7]], [6, 6, 7], 0, 0.11); }
    K.both(sd => {
      K.poly('rear', [[5.9, 4.5], [8.6, 4.5], [8.6, 4.76], [5.9, 4.76]], [150, 16, 20], 0, 0.1, sd, { wrap: 0.3 });
      K.poly('side', [[-22.4, 4.5], [-23.95, 4.5], [-23.95, 4.76], [-22.4, 4.76]], [150, 16, 20], 0, 0.1, sd);
    });
    // the vent at each rear corner, a slanted black slot just behind the wheel arch
    K.both(sd => K.poly('side', [[-19.0, 8.7], [-19.55, 8.7], [-20.7, 6.1], [-20.15, 6.1]], CK.dlo, 0, 0.09, sd));
    // the exhausts: a black housing low in each corner with two round tips side by side; between them the diffuser,
    // its strakes, and a silver skid plate across its middle
    const ez = 6.5;
    K.both(sd => K.pod([[-24.08, 2.25, 3.65, 1.4], [-22.0, 2.25, 3.65, 1.4]], sd * ez, EXK.sat, 0, 0.4));
    for (const z of [-7.05, -5.95, 5.95, 7.05]) K.tip(2.95, z, 0.5, 1.0, null, 0.06);
    K.diffuser({ x0: -21.6, w: 5.0, y0: 1.65, y1: 2.6, fins: [-4.4, -3.3, 3.3, 4.4], col: EXK.cf });
    K.pod([[-24.22, 1.72, 2.3, 2.5], [-23.0, 1.72, 2.36, 2.6]], 0, [112, 114, 118], 0, 0.3);
  },
}, [5137, 2018]);
