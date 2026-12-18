// ---------- the Bugatti Chiron Super Sport (2021-2023) ----------
// Real size: 4794 mm long (the Chiron's 4544 and the Super Sport's longer tail), 2038 mm wide, 1212 mm high, a
// 2711 mm wheelbase; tyres 285/30 R20 in front and 355/25 R21 behind (679 and 711 mm across); tracks about 1720
// and 1660 mm. On the exotics' scale (EXO_SCALE).
// The shape: round and smooth where the Lamborghinis are cut sharp: the horseshoe grille in the middle of a high,
// rounded nose, a slim strip of four small lamps along the top of each front corner and a big black intake under
// each; the bonnet swelling over the front wheels; a domed glasshouse with a fin running down the middle of the
// roof and on over the engine; the C-line, a dark sweep from the roof behind the side window down and forward
// along the lower door, with the engine's intake inside it behind the glass; the long tail (below). Black five
// twin-spoke wheels.
// The tail (the Super Sport's longtail): the deck runs on flat to a sharp trailing lip (the active wing lies flush in
// it, its outline a shut line across the deck) and the whole back is set in under it, leaning forward as it goes
// down; seen from above the tail is a wide U. Under the lip it is gloss black: the slim light bar right across it, its
// ends wider and wrapping round onto the haunches, the silver EB badge over it in the middle, black mesh below with
// the plate in it, a carbon bar under that, black low along the sides from the rear wheels; the four tailpipes in
// two stacks of two in dark housings filling the lower corners (the Chiron's single block in the middle moved out
// to make room), and between them a big carbon diffuser whose roof ramps up toward the back, with strakes.
// From photos (2021 Super Sports at Salon Prive; the Chiron at IAA 2017 straight from behind and the Profilee from
// the rear quarter, for the undercut and the light bar's ends; Wikimedia Commons); guessed: the overhangs, the fin's
// height, how far the tail leans in under the lip.
exoModel('chiron', {
  ax: [12.99, -12.49], wr: 3.19, wrR: 3.34, tw: 2.68, twR: 3.34, track: [9.42, 9.47], gap: 0.5, follow: true,
  rim: { k: 0.76, col: [28, 28, 30], n: 5, pairs: 0.12, dish: 0.25, cal: [36, 36, 38] },
  bot: [[-22.53, 8.1], [-22.25, 7.55], [-21.55, 5.1], [-20.8, 3.1], [-20.2, 2.0], [-19.5, 1.3], [-15, 1.15], [17, 1.1], [20.5, 1.3], [22, 1.8], [22.53, 2.8]],
  top: [[-22.53, 8.55], [-21.8, 8.75], [-20, 8.85], [-16, 8.8], [-12.5, 8.6], [-9, 8.2], [-5, 7.6], [0, 7.4], [5, 7.5], [9, 7.6], [13, 7.55], [17, 7.0], [20.5, 6.2], [22.0, 5.4], [22.53, 4.6]],
  plan: [[-22.53, 8.6], [-21, 9.1], [-19, 9.3], [-12.5, 9.4], [-8, 9.15], [-3, 8.75], [3, 8.8], [9, 9.1], [13, 9.25], [17, 9.1], [20.5, 8.4], [22, 7.3], [22.53, 6.2]],
  rcF: 2.4, rcR: 2.6, flare: 0.2, sill: 1.8, bulge: 0.15, under: 1.0,
  crown: [[-22, -0.1], [-18, -0.2], [-14, -0.2], [-9, 0.1], [5, 0.1], [9, -0.2], [13, -0.4], [18, -0.3], [22, -0.1]],
  sh: [[-22, 0.9], [-12, 1.2], [0, 1.3], [12, 1.2], [22, 0.8]],
  edge: [[-22, 1.6], [-12, 1.9], [0, 1.6], [12, 1.9], [22, 1.6]],
  ym: [[-22, 5.2], [-12, 5.0], [0, 4.4], [12, 4.8], [22, 3.6]],
  cab: { ws: [9.6, 2.6], rr: [-6.2, -19.0], roof: 11.05, roofR: 10.85, arc: 0.12, tum: 1.5, cr: 0.32, wsb: 0.3, rwb: 0.25, railDrop: 0.35,
    inset: [[-18, 1.4], [-8, 0.8], [0, 0.45], [8, 0.8]] },
  roofTop: 11.39,
  more(K) {
    const { P, ct, base, railAt, zb, W } = K;
    // the side glass: its front edge the A pillar behind the windscreen, its back the pillar or point it ends in
    K.win([[9.0, 7.4], [2.6, 11.4], [-3.2, 11.4], [-3.9, 9.4], [-3.6, 7.6]]);
    K.glass({ spans: [[0, 0]], noDlo: true, rear: false, pz: 0.95 });
    // the engine's windows either side of the fin
    K.both(sd => K.poly('top', [[-6.8, sd * 0.7], [-12.4, sd * 0.8], [-12.0, sd * 3.6], [-7.2, sd * 3.8]], CK.gls, 3, 0.1, 1, { tris: ct }));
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
    const C = [[-4.0, 10.4], [-4.9, 9.2], [-5.6, 8.0], [-6.3, 6.4], [-6.3, 4.8], [-5.6, 3.6], [-4.0, 2.9], [-1.0, 2.6], [3.0, 2.5], [7.0, 2.55]];
    K.both(sd => {
      K.poly('side', [[-5.2, 6.6], [-6.7, 6.4], [-7.5, 7.6], [-7.2, 8.6], [-5.6, 8.5]], EXK.mesh, 0, 0.07, sd);
      K.ribbon(C, t => lerp(1.3, 0.45, t), EXK.cf, 0, 0.09, sd);
      K.ribbon(C.map(([x, yy]) => [x + 0.72, yy + 0.5]).slice(1, 8), 0.16, CK.chr, 3, 0.11, sd);
    });
    K.doors([8.6], q => K.YB(q) + 0.6, q => K.top(q) - 0.3);
    K.handles([1.4], q => K.top(q) - 1.1);
    K.skirt({ x0: -8.6, x1: 8.8, h: 0.7, col: EXK.cf, out: 0.12 });
    K.mirrorX({ x: 7.0, y: base(7.0) + 0.95, l: 1.5, h: 0.95, w: 2.0, zo: W(7.0) + 1.3, stalk: [6.4, base(6.4) + 0.25, zb(6.4) + 0.2] });
    // ---- the tail (see the header) ----
    // the flush wing's outline on the deck: a shut line across its leading edge, bowed back at the middle, and down
    // each side to the lip
    const sl = pts => K.poly('top', pts, CK.dlo, 0, 0.06, 1, { step: 0.25 });
    sl([[-19.55, -7.4], [-19.85, 0], [-19.55, 7.4], [-19.45, 7.4], [-19.75, 0], [-19.45, -7.4]]);
    K.both(sd => sl([[-22.35, sd * 7.15], [-19.5, sd * 7.35], [-19.5, sd * 7.45], [-22.35, sd * 7.25]]));
    // under the lip, gloss black from corner to corner, the haunches' paint showing round its upper corners
    K.poly('rear', [[-7.3, 2.85], [7.3, 2.85], [8.1, 3.7], [8.2, 6.0], [7.5, 7.25], [6.1, 7.85], [-6.1, 7.85], [-7.5, 7.25], [-8.2, 6.0], [-8.1, 3.7]], EXK.sat, 0, 0.06, 1, { wrap: 0.35 });
    // (and black low along each side from the rear wheel back to the corner)
    K.both(sd => K.poly('side', [[-16.5, 1.25], [-19.6, 1.55], [-19.95, 1.9], [-19.95, 3.1], [-17.2, 2.55]], EXK.sat, 0, 0.07, sd));
    // the light bar: a slim smoked band right across, the red line in it, and wider ends wrapping round the corners
    K.poly('rear', [[-7.6, 6.42], [7.6, 6.42], [7.6, 6.86], [-7.6, 6.86]], CK.dlo, 0, 0.08, 1, { wrap: 0.35 });
    K.poly('rear', [[-6.6, 6.56], [6.6, 6.56], [6.6, 6.72], [-6.6, 6.72]], [200, 20, 28], 6, 0.11, 1, { wrap: 0.35 });
    K.lampP('rear', [[4.9, 6.5], [8.3, 6.34], [8.85, 6.62], [8.4, 6.98], [4.9, 6.78]], 6, [214, 22, 30], { wrap: 0.75, bez: 0.12 });
    // the silver EB badge on the black between the lip and the light, a thin split between the E and the B
    K.poly('rear', carRound((u, v) => [u, v], 0, 7.25, 1.0, 0.46, 0.2, 3), CK.chr, 3, 0.12);
    K.poly('rear', [[-0.03, 7.06], [0.03, 7.06], [0.03, 7.44], [-0.03, 7.44]], EXK.sat, 0, 0.14);
    // black mesh below, slats across it, and the plate in the middle on a dark recess
    K.poly('rear', [[-6.9, 3.35], [6.9, 3.35], [7.45, 3.9], [7.45, 5.85], [7.0, 6.2], [-7.0, 6.2], [-7.45, 5.85], [-7.45, 3.9]], EXK.mesh, 0, 0.09, 1, { wrap: 0.35 });
    for (let k = 0; k < 6; k++) { const yy = 3.65 + k * 0.42; K.poly('rear', [[-7.1, yy], [7.1, yy], [7.1, yy + 0.07], [-7.1, yy + 0.07]], [8, 8, 9], 0, 0.1, 1, { wrap: 0.35 }); }
    K.poly('rear', carRound((u, v) => [u, v], 0, 4.75, 4.9, 1.45, 0.25, 2), EXK.sat, 0, 0.11);
    K.plateR(4.75, 4.2, 0.95);
    // the carbon bar across under the mesh, turning up at its ends
    K.poly('rear', [[-5.6, 2.9], [5.6, 2.9], [6.1, 3.05], [6.4, 3.4], [6.1, 3.32], [5.6, 3.22], [-5.6, 3.22], [-6.1, 3.32], [-6.4, 3.4], [-6.1, 3.05]], EXK.cf2, 0, 0.12, 1, { wrap: 0.2 });
    // the tailpipes: two stacks of two, each in a dark housing that fills the lower corner (narrower at the back, as
    // the tail rounds in), their mouths just behind it
    const ez = 6.55;
    K.both(sd => K.pod([[-22.42, 1.15, 3.9, 0.82], [-21.5, 1.15, 4.4, 1.5], [-19.9, 1.15, 4.4, 1.5]], sd * ez, EXK.sat, 0, 0.5));
    for (const z of [-ez, ez]) for (const yy of [1.95, 3.1]) K.tip(yy, z, 0.58, 1.0, [52, 52, 56], 0.18);
    // the diffuser between them: a carbon floor out to the lip, its roof ramping up toward the back, and strakes
    // standing between the two
    K.pod([[-22.5, 0.95, 1.2, 5.5], [-17.5, 0.95, 1.2, 5.5]], 0, EXK.cf, 0, 0.2);
    K.pod([[-22.5, 2.62, 2.9, 5.5], [-20.6, 1.85, 2.1, 5.5], [-18.2, 1.22, 1.45, 5.5]], 0, EXK.cf, 0, 0.2);
    for (const z of [-4.2, -2.1, 0, 2.1, 4.2]) K.pod([[-22.55, 1.18, 2.66, 0.06], [-20.6, 1.18, 1.9, 0.06], [-18.6, 1.18, 1.3, 0.06]], z, EXK.cf, 0, 0.3);
    K.lamps.rear = [7.2, 6.64];
  },
}, [4794, 2038]);
