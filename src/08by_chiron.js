// ---------- the Bugatti Chiron Super Sport (2021-2023) ----------
// Real size: 4794 mm long (the Chiron's 4544 and the Super Sport's longer tail), 2038 mm wide, 1212 mm high, a
// 2711 mm wheelbase; tyres 285/30 R20 in front and 355/25 R21 behind (679 and 711 mm across); tracks about 1720
// and 1660 mm. On the exotics' scale (EXO_SCALE).
// The shape: round and smooth where the Lamborghinis are cut sharp: the horseshoe grille in the middle of a high,
// rounded nose, a slim strip of four small lamps along the top of each front corner and a big black intake under
// each; the bonnet swelling over the front wheels; a domed glasshouse with a fin running down the middle of the
// roof and on over the engine; the C-line, a dark sweep from the roof behind the side window down and forward
// along the lower door, with the engine's intake inside it behind the glass; the long tail with a black band right
// across it, one thin red light along it, the plate under the badge, four exhausts in two stacks low in the corners
// and a big diffuser. Black five twin-spoke wheels.
// From photos (2021 Super Sports at Salon Prive, Wikimedia Commons); guessed: the overhangs, the fin's height.
exoModel('chiron', {
  ax: [12.99, -12.49], wr: 3.19, wrR: 3.34, tw: 2.68, twR: 3.34, track: [9.42, 9.47], gap: 0.5, follow: true,
  rim: { k: 0.76, col: [28, 28, 30], n: 5, pairs: 0.12, dish: 0.25, cal: [36, 36, 38] },
  bot: [[-22.53, 3.4], [-21.8, 2.2], [-19.5, 1.3], [-15, 1.15], [17, 1.1], [20.5, 1.3], [22, 1.8], [22.53, 2.8]],
  top: [[-22.53, 7.7], [-21.8, 8.5], [-20, 8.75], [-16, 8.8], [-12.5, 8.6], [-9, 8.2], [-5, 7.6], [0, 7.4], [5, 7.5], [9, 7.6], [13, 7.55], [17, 7.0], [20.5, 6.2], [22.0, 5.4], [22.53, 4.6]],
  plan: [[-22.53, 7.6], [-21.8, 8.7], [-19, 9.3], [-12.5, 9.4], [-8, 9.15], [-3, 8.75], [3, 8.8], [9, 9.1], [13, 9.25], [17, 9.1], [20.5, 8.4], [22, 7.3], [22.53, 6.2]],
  rcF: 2.4, rcR: 1.2, flare: 0.2, sill: 1.8, bulge: 0.15, under: 1.0,
  crown: [[-22, -0.1], [-18, -0.2], [-14, -0.2], [-9, 0.1], [5, 0.1], [9, -0.2], [13, -0.4], [18, -0.3], [22, -0.1]],
  sh: [[-22, 0.9], [-12, 1.2], [0, 1.3], [12, 1.2], [22, 0.8]],
  edge: [[-22, 1.6], [-12, 1.9], [0, 1.6], [12, 1.9], [22, 1.6]],
  ym: [[-22, 5.2], [-12, 5.0], [0, 4.4], [12, 4.8], [22, 3.6]],
  cab: { ws: [8.4, -1.0], rr: [-6.0, -18.5], roof: 11.0, roofR: 10.8, arc: 0.1, tum: 1.8, cr: 0.45, wsb: 0.35, rwb: 0.25,
    inset: [[-18, 1.6], [-8, 1.0], [0, 0.6], [8, 1.0]] },
  roofTop: 11.45,
  more(K) {
    const { P, ct, base, railAt, zb, W } = K;
    // the side glass, its back edge curving down into the C
    const dloTop = x => Math.min(railAt(x) - 0.3, base(x) + 0.3 + (x + 5.0) * 1.1);
    K.both(sd => {
      K.side(-5.3, 8.2, x => base(x) + 0.12, x => Math.max(base(x) + 0.13, dloTop(x) + 0.18), CK.dlo, 0, 0.05, sd, ct, 0.8, 2);
      K.side(-5.0, 7.9, x => base(x) + 0.3, x => Math.max(base(x) + 0.36, dloTop(x)), CK.gls, 3, 0.1, sd, ct, 0.8, 2);
    });
    K.glass({ spans: [[0, 0]], noDlo: true, rear: false, pz: 0.95 });
    // the engine's windows either side of the fin, and vents in the long tail
    K.both(sd => {
      K.poly('top', [[-6.8, sd * 0.7], [-12.4, sd * 0.8], [-12.0, sd * 3.6], [-7.2, sd * 3.8]], CK.gls, 3, 0.1, 1, { tris: ct });
      for (let k = 0; k < 4; k++) K.poly('top', [[-19.2 + k * 0.9, sd * 4.2], [-19.8 + k * 0.9, sd * 4.2], [-19.8 + k * 0.9, sd * 7.0], [-19.2 + k * 0.9, sd * 7.0]], CK.dlo, 0, 0.07);
    });
    // the fin down the middle of the roof and over the engine
    const y = x => K.yAt(x, 0);
    K.pod([-19.0, -16, -13, -10, -7, -4.5, -2, 0].map(x => [x, y(x) - 0.3, y(x) + (x < -17 ? 0.12 : 0.32), 0.32, 0.12]), 0, P, 4, 0.4, { smooth: true });
    // the horseshoe: a chrome rim, the black mesh, the red oval badge
    const shoe = [];
    for (let k = 0; k <= 10; k++) { const an = k / 10 * Math.PI; shoe.push([Math.cos(an) * 2.15, 3.55 + Math.sin(an) * 1.55]); }
    shoe.push([-2.0, 2.3], [-1.6, 1.55], [1.6, 1.55], [2.0, 2.3]);
    K.poly('front', K.grow(shoe, 0.26), CK.chr, 3, 0.06, 1, { wrap: 0 });
    K.poly('front', shoe, EXK.mesh, 0, 0.1, 1);
    K.poly('front', carRound((u, v) => [u, v], 0, 4.35, 1.1, 0.6, 0.3, 3), [200, 24, 30], 0, 0.14);
    // the big intakes under the lamps, the splitter
    K.both(sd => K.poly('front', [[2.9, 1.3], [8.3, 1.4], [8.9, 2.6], [8.3, 4.0], [3.5, 3.6]], EXK.mesh, 0, 0.07, sd, { wrap: 0.3 }));
    K.poly('front', [[-2.6, 1.15], [2.6, 1.15], [2.4, 1.45], [-2.4, 1.45]], EXK.mesh, 0, 0.07);
    K.splitter({ x0: 18.5, w: 8.8, y: 0.95, t: 0.28, out: 0.4, col: EXK.cf });
    // the headlights: a slim strip of four small lamps along the top of each front corner
    K.lampP('front', [[3.9, 5.0], [8.4, 5.45], [8.95, 5.95], [4.1, 5.6]], 5, [70, 76, 86], { wrap: 0.5, bez: 0.15 });
    K.both(sd => { for (let k = 0; k < 4; k++) { const z = 4.6 + k * 1.05, yy = 5.15 + k * 0.1; K.poly('front', carRound((u, v) => [u, v], z, yy + 0.15, 0.55, 0.38, 0.18, 2), EXK.drl, 5, 0.14, sd, { wrap: 0.5 }); } });
    // the C-line: a dark sweep from behind the side glass down and forward along the door, the engine's intake
    // inside its top, and a chrome edge inside it
    const C = [[-4.6, 9.2], [-5.6, 8.0], [-6.3, 6.4], [-6.3, 4.8], [-5.6, 3.6], [-4.0, 2.9], [-1.0, 2.6], [3.0, 2.5], [7.0, 2.55]];
    K.both(sd => {
      K.poly('side', [[-5.2, 6.6], [-6.7, 6.4], [-7.5, 7.6], [-7.2, 8.6], [-5.6, 8.5]], EXK.mesh, 0, 0.07, sd);
      K.ribbon(C, t => lerp(1.3, 0.45, t), EXK.cf, 0, 0.09, sd);
      K.ribbon(C.map(([x, yy]) => [x + 0.72, yy + 0.5]).slice(1, 8), 0.16, CK.chr, 3, 0.11, sd);
    });
    K.doors([8.6], q => K.YB(q) + 0.6, q => K.top(q) - 0.3);
    K.handles([1.4], q => K.top(q) - 1.1);
    K.skirt({ x0: -8.6, x1: 8.8, h: 0.7, col: EXK.cf, out: 0.12 });
    K.mirrorX({ x: 7.0, y: base(7.0) + 0.95, l: 1.5, h: 0.95, w: 2.0, zo: W(7.0) + 1.3, stalk: [6.4, base(6.4) + 0.25, zb(6.4) + 0.2] });
    // the tail: the black band and the red light right across it, the badge, the plate, the stacked exhausts and the
    // diffuser
    K.poly('rear', [[-8.4, 4.6], [8.4, 4.6], [8.6, 8.1], [8.0, 8.35], [-8.0, 8.35], [-8.6, 8.1]], EXK.mesh, 0, 0.06, 1, { wrap: 0.45 });
    K.poly('rear', [[-8.2, 7.35], [8.2, 7.35], [8.2, 7.62], [-8.2, 7.62]], [210, 20, 30], 6, 0.11, 1, { wrap: 0.45 });
    K.lamps.rear = [7.6, 7.5];
    K.poly('rear', carRound((u, v) => [u, v], 0, 6.8, 0.9, 0.5, 0.2, 2), CK.chr, 3, 0.12);
    K.plateR(5.6, 4.2, 0.95);
    K.poly('rear', [[-8.2, 2.6], [8.2, 2.6], [8.4, 4.6], [-8.4, 4.6]], EXK.sat, 0, 0.06, 1, { wrap: 0.45 });
    for (const z of [-6.2, 6.2]) for (const yy of [3.1, 4.25]) K.tip(yy, z, 0.6, 1.0, [60, 60, 64]);
    K.diffuser({ x0: -18.5, w: 7.6, y0: 0.95, y1: 3.0, fins: [-4.4, -1.5, 1.5, 4.4], col: EXK.cf });
  },
}, [4794, 2038]);
