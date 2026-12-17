// ---------- the Porsche 911 GT3 RS (992, 2022 on) ----------
// Real size: 4572 mm long, 1900 mm wide, 1322 mm high, a 2457 mm wheelbase; tyres 275/35 R20 in front and 335/30
// R21 behind (701 and 734 mm across). On the exotics' scale (EXO_SCALE); the tracks are set so the tyres sit just
// inside the arches.
// The shape: the 911 made into a racing car: the round headlamps on the front fenders, a carbon bonnet with the
// radiator's two big outlets in it, louvres over the front wheels and a blade behind each, the carbon roof, an
// intake in each rear haunch; the huge wing hung from two swan-neck posts over the tail, taller than the roof, with
// big end plates; the light strip across the tail, a black lower tail with two exhausts in the middle and a big
// diffuser. Bronze ten-spoke centre-lock wheels.
// From photos (2023 GT3 RSs, Wikimedia Commons); guessed: the overhangs, the tracks, the wing's height.
exoModel('gt3rs', {
  ax: [11.53, -11.57], wr: 3.29, wrR: 3.45, tw: 2.59, twR: 3.15, track: [8.7, 9.0], gap: 0.5, follow: true, crease: true,
  rim: { k: 0.76, col: [176, 140, 74], n: 10, thin: true, dish: 0.25, lock: [40, 40, 44], cal: [230, 200, 40] },
  bot: [[-21.49, 2.7], [-20.8, 1.8], [-19, 1.35], [-14, 1.25], [16, 1.15], [19.6, 1.2], [20.9, 1.6], [21.49, 2.4]],
  top: [[-21.49, 7.9], [-20.5, 8.7], [-18, 8.9], [-15, 8.95], [-11, 8.9], [-8, 8.55], [-4, 8.15], [0, 7.9], [5, 7.8], [8, 7.85], [11.5, 7.85], [16, 7.45], [19, 6.9], [20.8, 6.2], [21.49, 5.3]],
  plan: [[-21.49, 7.6], [-20.7, 8.4], [-17, 8.7], [-12, 8.75], [-8, 8.6], [-4, 8.2], [2, 8.1], [7, 8.25], [11.5, 8.45], [16, 8.3], [19.5, 7.6], [20.9, 6.6], [21.49, 5.7]],
  rcF: 2.4, rcR: 1.6, flare: 0.3, sill: 1.8, bulge: 0.15, under: 1.0,
  crown: [[-21, -0.3], [-18, -0.45], [-14, -0.5], [-10, -0.2], [-5, 0.2], [5, 0.1], [9, -0.3], [13, -0.6], [17, -0.8], [21, -0.5]],
  sh: [[-21, 0.8], [-12, 1.2], [0, 1.2], [12, 1.0], [21, 0.7]],
  edge: [[-21, 1.6], [-12, 2.0], [0, 1.4], [12, 1.9], [21, 1.6]],
  ym: [[-21, 5.0], [-12, 5.2], [0, 4.6], [12, 4.8], [21, 3.6]],
  cab: { ws: [6.4, -1.0], rr: [-7.8, -19.6], roof: 11.9, roofR: 11.4, arc: 0.22, tum: 1.6, cr: 0.35, wsb: 0.35, rwb: 0.75, railDrop: 0.4,
    inset: [[-19.6, 2.2], [-12, 1.5], [-8, 1.2], [0, 0.8], [6, 1.2]], roofCol: EXK.cf },
  roofTop: 12.3,
  more(K) {
    const { P, ct, base, zb, W, YB, top } = K;
    K.glass({ spans: [[0, 0]], noDlo: true, pz: 1.0, rear: false });
    // the door's window, the B pillar, and the quarter window whose back edge sweeps down with the roof
    K.win([[6.2, 7.9], [-0.6, 12.3], [-2.7, 12.3], [-2.7, 8.0]], { lift: 0.3 });
    K.win([[-3.4, 8.0], [-3.4, 12.3], [-5.4, 12.3], [-9.4, 8.6]], { lift: 0.3 });
    const rw = [[-8.2, -3.6], [-14.0, -2.8], [-14.0, 2.8], [-8.2, 3.6]];
    K.poly('top', K.grow(rw, 0.25), CK.dlo, 0, 0.05, 1, { tris: ct });
    K.poly('top', rw, CK.gls, 3, 0.1, 1, { tris: ct });
    // the headlamps, as on every 911
    const lamp = []; for (let k = 0; k < 14; k++) { const an = k / 14 * TAU; lamp.push([6.3 + Math.cos(an) * 1.0, 7.55 + Math.sin(an) * 0.95]); }
    K.lampP('front', lamp, 3, [130, 136, 146], { wrap: 0.3, tilt: 0.8, bez: 0.16 });
    K.lamps.front = [6.3, 6.45];
    K.both(sd => { for (const [dz, dy] of [[-0.45, 0.35], [0.45, 0.35], [-0.45, -0.35], [0.45, -0.35]]) K.poly('front', carRound((u, v) => [u, v], 6.3 + dz, 7.55 + dy, 0.4, 0.22, 0.1, 1), EXK.drl, 5, 0.14, sd, { wrap: 0.3, tilt: 0.8 }); });
    // the carbon bonnet with the radiator's two outlets, the louvres over the front wheels, the crest
    K.poly('top', [[20.4, -3.8], [9.4, -4.4], [8.6, -3.4], [8.6, 3.4], [9.4, 4.4], [20.4, 3.8]], EXK.cf, 0, 0.06);
    K.both(sd => {
      K.poly('top', [[15.6, sd * 0.7], [11.0, sd * 0.9], [10.6, sd * 3.6], [14.4, sd * 3.8]], CK.dlo, 0, 0.1);
      for (let k = 0; k < 4; k++) K.poly('top', [[13.6 - k * 1.0, sd * 5.6], [13.0 - k * 1.0, sd * 5.7], [13.0 - k * 1.0, sd * 7.5], [13.6 - k * 1.0, sd * 7.4]], CK.dlo, 0, 0.09);
    });
    K.poly('top', carRound((u, v) => [u, v], 19.4, 0, 0.75, 0.6, 0.2, 2), [214, 168, 60], 0, 0.12);
    // the front: the big black lower front, the plate, the splitter and the dive planes at its corners
    K.poly('front', [[-8.2, 1.4], [8.2, 1.4], [8.4, 3.7], [6.0, 4.1], [-6.0, 4.1], [-8.4, 3.7]], EXK.mesh, 0, 0.07, 1, { wrap: 0.3 });
    K.plateF(4.5, 4.3, 1.0);
    K.both(sd => K.poly('front', [[4.6, 4.6], [7.0, 4.6], [7.0, 4.85], [4.6, 4.85]], EXK.drl, 5, 0.11, sd, { wrap: 0.3 }));
    K.splitter({ x0: 17.0, w: 8.2, y: 1.0, t: 0.24, out: 0.5, col: EXK.cf });
    // the side: the blade behind each front wheel, the intake in each rear haunch, the door, the sill, the mirrors
    K.both(sd => {
      K.poly('side', [[8.2, 2.0], [7.4, 2.0], [7.4, 6.0], [8.2, 6.4]], EXK.cf, 0, 0.12, sd);
      K.poly('side', carRound((u, v) => [u, v], -6.6, 6.9, 0.9, 2.4, 0.42, 3), EXK.mesh, 0, 0.08, sd);
    });
    K.doors([6.4, -3.0], q => YB(q) + 0.5, q => top(q) - 0.2);
    K.handles([-1.8], q => top(q) - 1.2);
    K.skirt({ x0: -7.4, x1: 7.2, h: 0.8, col: EXK.cf, out: 0.14 });
    K.mirrorX({ x: 5.2, y: base(5.2) + 1.0, l: 1.5, h: 0.95, w: 1.9, zo: W(5.2) + 1.4, stalk: [4.4, base(4.4) + 0.5, zb(4.4) + 0.1] });
    // the tail: the light strip, the louvred lid, the black lower tail with the two exhausts in the middle, the
    // diffuser, and the wing hung from its swan-neck posts
    K.lampP('rear', [[-0.1, 8.0], [8.2, 7.85], [8.6, 8.25], [-0.1, 8.32]], 6, [210, 20, 30], { wrap: 0.35, bez: 0.12 });
    K.louvres(-14.4, -18.8, 0, 3.4, 8, EXK.mesh, ct);
    K.plateR(5.8, 4.3, 1.0);
    K.poly('rear', [[-8.6, 2.2], [8.6, 2.2], [8.8, 4.6], [-8.8, 4.6]], EXK.mesh, 0, 0.06, 1, { wrap: 0.15 });
    for (const z of [-1.15, 1.15]) K.tip(3.6, z, 0.72, 1.0, [160, 156, 150]);
    K.diffuser({ x0: -17.0, w: 7.0, y0: 1.0, y1: 2.8, fins: [-5.0, -3.0, 3.0, 5.0], col: EXK.cf });
    K.wing({ x: -16.6, y: 12.9, c: 4.6, span: 8.6, t: 0.45, aoa: 0.1, col: EXK.cf, mat: 0, posts: [-2.2, 2.2], postAt: 0.35, postL: 0.8, postW: 0.15, swan: true, postCol: EXK.cf, plate: [0.9, 0.45, 4.8], plateCol: EXK.cf });
  },
}, [4572, 1900]);
