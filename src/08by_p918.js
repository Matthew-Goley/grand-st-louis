// ---------- the Porsche 918 Spyder (2013-2015) ----------
// Real size: 4643 mm long, 1940 mm wide, 1167 mm high, a 2730 mm wheelbase; tyres 265/35 R20 in front and 325/30
// R21 behind (694 and 728 mm across); tracks about 1664 and 1612 mm. On the exotics' scale (EXO_SCALE).
// The shape: a low, rounded open two-seater, here with its black roof panels on: big rounded headlights in the
// corners of the nose with their four running lights, big black intakes in the lower corners and one in the
// middle; behind the seats two humps over the roll bars and between them the top pipes, the exhausts coming out
// up through the deck; the rear wing on two posts; wide red lamps in the upper corners of the tail, a black mesh
// below them and the plate in the middle. Many-spoke centre-lock wheels.
// From photos (a 2015 918 in the Philippines, Wikimedia Commons); guessed: the overhangs, the humps' size.
exoModel('p918', {
  ax: [12.04, -13.61], wr: 3.26, wrR: 3.42, tw: 2.49, twR: 3.06, track: [9.07, 9.11], gap: 0.5, follow: true, crease: true,
  rim: { k: 0.78, col: [64, 66, 70], n: 10, pairs: 0.05, thin: true, dish: 0.25, lock: [210, 175, 60], cal: [230, 200, 40] },
  bot: [[-21.82, 3.2], [-21.2, 2.2], [-19.5, 1.35], [-16, 1.2], [17, 1.1], [19.8, 1.3], [21.2, 1.8], [21.82, 2.6]],
  top: [[-21.82, 8.0], [-21.3, 8.6], [-20, 8.8], [-16, 8.8], [-12, 8.6], [-8, 8.2], [-4, 7.7], [0, 7.4], [4, 7.35], [8, 7.4], [12.0, 7.15], [16, 6.5], [19.5, 5.6], [21.2, 4.7], [21.82, 3.9]],
  plan: [[-21.82, 7.6], [-21.0, 8.6], [-18, 9.0], [-13.6, 9.0], [-8, 8.7], [-3, 8.45], [3, 8.5], [8, 8.75], [12.0, 8.9], [16, 8.7], [19.5, 8.0], [21.2, 7.0], [21.82, 5.8]],
  rcF: 2.2, rcR: 1.1, flare: 0.2, sill: 1.6, bulge: 0.15, under: 1.0,
  crown: [[-21, -0.1], [-17, -0.2], [-12, -0.1], [-6, 0.2], [6, 0.1], [10, -0.25], [15, -0.35], [21, -0.15]],
  sh: [[-21, 0.7], [-10, 1.0], [0, 1.2], [10, 1.0], [21, 0.6]],
  edge: [[-21, 1.5], [-12, 1.9], [0, 1.5], [12, 1.8], [21, 1.5]],
  ym: [[-21, 5.0], [-12, 4.8], [0, 4.2], [12, 4.4], [21, 3.2]],
  scoop: [[-4.6, 0], [-5.8, 0.6], [-8.4, 0.8], [-9.6, 0]],
  cab: { ws: [7.8, -1.0], rr: [-5.4, -9.0], roof: 10.6, roofR: 10.45, arc: 0.06, tum: 1.8, cr: 0.35, wsb: 0.35, rwb: 0.1,
    inset: [[-9, 1.6], [-4, 1.0], [0, 0.7], [7, 1.0]], roofCol: EXK.cf },
  roofTop: 10.97,
  more(K) {
    const { P, ct, base, railAt, zb, W } = K;
    // the side glass
    const dloTop = x => Math.min(railAt(x) - 0.28, base(x) + 0.3 + (x + 4.8) * 1.0);
    K.both(sd => {
      K.side(-5.1, 7.6, x => base(x) + 0.12, x => Math.max(base(x) + 0.13, dloTop(x) + 0.18), CK.dlo, 0, 0.05, sd, ct, 0.8, 2);
      K.side(-4.8, 7.3, x => base(x) + 0.3, x => Math.max(base(x) + 0.36, dloTop(x)), CK.gls, 3, 0.1, sd, ct, 0.8, 2);
    });
    K.glass({ spans: [[0, 0]], noDlo: true, rear: false, pz: 0.95 });
    // behind the seats: the two humps over the roll bars, running back to the tail, and the top pipes between them
    const y = (x, z) => K.yAt(x, z);
    K.both(sd => {
      const z = sd * 3.4;
      K.pod([[-18.8, y(-18.8, z) - 0.3, y(-18.8, z) + 0.05, 1.2, 0.9], [-15, y(-15, z) - 0.3, y(-15, z) + 0.55, 1.45, 1.1], [-10.5, y(-10.5, z) - 0.3, y(-10.5, z) + 1.15, 1.5, 1.15], [-8.6, y(-8.6, z) - 0.3, y(-8.6, z) + 1.4, 1.4, 1.05], [-7.6, y(-7.6, z) - 0.3, y(-7.6, z) + 1.05, 1.2, 0.8]], z, P, 4, 0.5, { smooth: true });
      K.poly('top', carRound((u, v) => [u, v], -11.6, sd * 1.35, 1.6, 1.6, 0.8, 3), [150, 150, 156], 3, 0.08);
      K.poly('top', carRound((u, v) => [u, v], -11.6, sd * 1.35, 1.1, 1.1, 0.55, 3), CK.dlo, 0, 0.12);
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
    // the tail: the wide lamps, the black mesh below, the plate, the diffuser and the wing on its two posts
    K.lampP('rear', [[4.6, 7.0], [8.5, 6.75], [8.9, 7.6], [4.8, 7.75]], 6, [200, 20, 24], { wrap: 0.3, bez: 0.18 });
    K.poly('rear', [[-9.0, 2.6], [9.0, 2.6], [9.2, 5.6], [7.6, 6.2], [-7.6, 6.2], [-9.2, 5.6]], EXK.mesh, 0, 0.06, 1, { wrap: 0.1 });
    K.plateR(4.6, 4.0, 0.9);
    K.diffuser({ x0: -18.0, w: 7.0, y0: 1.0, y1: 3.0, fins: [-3.6, -1.2, 1.2, 3.6], col: EXK.cf });
    K.wing({ x: -19.2, y: 10.1, c: 2.5, span: 7.4, t: 0.3, aoa: 0.12, col: P, mat: 4, posts: [-3.2, 3.2], postAt: 0.45, postL: 1.2, postW: 0.22, postCol: EXK.sat });
  },
}, [4643, 1940]);
