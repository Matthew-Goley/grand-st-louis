// ---------- the Lamborghini Urus Performante (2022-2024) ----------
// Real size: 5137 mm long, 2018 mm wide, 1618 mm high, a 3003 mm wheelbase; tyres 285/35 R23 in front and 325/30
// R23 behind (784 and 779 mm across); tracks about 1695 and 1690 mm. On the exotics' scale (EXO_SCALE).
// The shape: a big coupe-roofed SUV: a long, high bonnet (carbon on this one) with a vent each side, slim slanted
// headlights with a Y running light, a huge black intake across the front with body-colour blades low in its
// corners, black arch trims and sills; four doors under a window line that rises to a pointed rear quarter window,
// a black roof sloping down to a spoiler over the tail; slim lamps across the back, a black diffuser with the
// exhausts each side. Black 23 inch Y-spoke wheels.
// From photos (2023 Performantes in London and Germany, Wikimedia Commons); guessed: the overhangs.
exoModel('urus', {
  ax: [14.27, -13.96], wr: 3.68, wrR: 3.66, tw: 2.68, twR: 3.06, track: [9.31, 9.47], gap: 0.55, follow: true, crease: true,
  rim: { k: 0.75, col: [34, 35, 38], n: 5, pairs: 0.14, thin: true, dish: 0.3, cal: [222, 180, 40] },
  bot: [[-24.14, 4.4], [-23.6, 3.0], [-21.5, 2.4], [-18, 2.2], [18, 2.2], [21.5, 2.35], [23.6, 2.8], [24.14, 3.5]],
  top: [[-24.14, 8.8], [-23.6, 9.8], [-22.4, 10.2], [-20, 10.1], [-16, 9.95], [-12, 9.7], [-6, 9.4], [0, 9.2], [6, 9.35], [10, 9.6], [14.3, 9.55], [17, 9.4], [21, 9.0], [23.4, 8.4], [24.14, 7.6]],
  plan: [[-24.14, 8.2], [-23.4, 8.95], [-20, 9.3], [-14, 9.4], [-8, 9.2], [0, 9.15], [8, 9.2], [14.3, 9.3], [19, 9.1], [22.2, 8.4], [23.6, 7.4], [24.14, 6.4]],
  rcF: 1.2, rcR: 1.0, flare: 0.2, sill: 2.6, bulge: 0.12, under: 1.0,
  crown: [[-24, 0.2], [-20, 0.3], [-10, 0.3], [8, 0.2], [14, 0.1], [20, 0.15], [24, 0.1]],
  sh: [[-24, 0.9], [-12, 1.2], [0, 1.3], [12, 1.2], [24, 0.8]],
  edge: [[-24, 1.2], [-12, 1.4], [0, 1.3], [12, 1.4], [24, 1.2]],
  ym: [[-24, 6.4], [-12, 6.2], [0, 5.6], [12, 6.0], [24, 5.0]],
  cab: { ws: [10.4, 1.4], rr: [-9.0, -22.0], roof: 14.85, roofR: 14.3, arc: 0.3, tum: 2.2, railDrop: 0.45, cr: 0.35, wsb: 0.35, rwb: 1.5,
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
    // the tail: the spoiler over it, slim lamps across, the black band between, the plate, the diffuser and the
    // exhausts each side of it
    K.wing({ x: -22.0, y: K.yAt(-22.0, 0) - 0.1, c: 2.4, span: 8.0, t: 0.3, aoa: 0.18, col: P, mat: 4 });
    K.lampP('rear', [[4.4, 9.45], [8.6, 9.15], [8.9, 9.55], [4.6, 9.8]], 6, [200, 20, 24], { wrap: 0.3, bez: 0.14 });
    K.both(sd => K.poly('rear', [[6.6, 9.4], [7.2, 9.3], [8.5, 8.5], [8.0, 8.4]], [200, 20, 24], 6, 0.1, sd, { wrap: 0.3 }));
    K.poly('rear', [[-4.6, 9.4], [4.6, 9.4], [4.6, 9.8], [-4.6, 9.8]], EXK.sat, 0, 0.08);
    K.plateR(7.0, 4.4, 1.0);
    K.poly('rear', [[-8.8, 2.6], [8.8, 2.6], [9.0, 4.6], [-9.0, 4.6]], EXK.mesh, 0, 0.06, 1, { wrap: 0.1 });
    K.diffuser({ x0: -20.5, w: 7.0, y0: 1.6, y1: 3.8, fins: [-2.0, 0, 2.0], col: EXK.cf });
    for (const z of [-6.0, -4.1, 4.1, 6.0]) K.hexTip(3.4, z, 1.6, 0.85, [60, 60, 64], true);
  },
}, [5137, 2018]);
