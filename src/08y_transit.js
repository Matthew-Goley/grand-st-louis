// ---------- buses and bus stops, the police stations at work, and where the civic buildings go ----------
// CIVIC.place (called from the landmarks stage of genWorld) puts every CIVIC.DEF building (08w_civic.js, 08x_gas.js)
// on a lot facing a street near where it really stands. CIVIC.placeStops lays bus stops along the main roads once
// the trees and lamps stand. At play, civicFrame (every frame, from 10_main.js) runs the buses, fills the stops
// with people waiting and works the police stations: patrol cars parked out front, officers at the door who come
// at you if you drive onto their lot while wanted, and patrol cars answering a call that drive out of the nearest
// station (stationSpawn, called by spawnPolice in 05_actors.js).

// ---------------------------------------------------------------- the buses ----------------------------------------------------------------
// Two models (never parked, never in the ordinary traffic mix): the city bus, a 35 ft low-floor transit bus, and
// the yellow school bus with its long hood. Every bus on the road wears a different livery from BUS_LIVERIES:
// the paint is the car paint (material 4) and the second colour is the stripe material (12), set per bus as
// c.stripe (drawCars in 08d_render.js uses it).
CAR_TYPES.bus = { name: 'Metro bus', len: 104, wid: 26, mass: 11000, accel: 44, vmax: 320, grip: 0.9, steer: 0.72, hp: 600, drive: 'rwd' };
CAR_TYPES.schoolbus = { name: 'School bus', len: 100, wid: 25, mass: 10000, accel: 42, vmax: 300, grip: 0.88, steer: 0.72, hp: 520, drive: 'rwd' };
const BUS_LIVERIES = [
  { name: 'Gateway Transit', paint: '#f2f2ee', stripe: '#1f4fa8' },
  { name: 'MetroBus classic', paint: '#1d4f91', stripe: '#e8e6e0' },
  { name: 'Lambert Airport Express', paint: '#3a3f47', stripe: '#f2b417' },
  { name: 'Grace Baptist Church', paint: '#f4f1e8', stripe: '#7a1f2b' },
  { name: 'Toasted ravioli ad wrap', paint: '#e2572b', stripe: '#ffd23f' },
  { name: 'Zoo ad wrap', paint: '#2f8f4e', stripe: '#f7e25c' },
  { name: 'Hockey night ad wrap', paint: '#0d3f8c', stripe: '#f1be48' },
  { name: 'Heritage livery', paint: '#e0c060', stripe: '#5a3a1a' },
  { name: 'County Express', paint: '#7a7f86', stripe: '#1aa1d6' },
  { name: 'Party bus', paint: '#1c1d20', stripe: '#ff4fa3' },
  { name: 'School bus', paint: '#f2b407', stripe: '#141414', type: 'schoolbus' },
  { name: 'Campus Loop', paint: '#5b2c83', stripe: '#f2f2ee' },
];
// the city bus, laid out like the cars (CAR_DEF, buildCarMesh): a long straight body to the window line, the
// glasshouse over it with a big upright windscreen and a flat back, twin rear wheels
CAR_DEF.bus = {
  ax: [33.5, -24.5], wr: 4.6, tw: 3.0, rim: { k: 0.62, col: [186, 190, 196], style: 'steel' }, dual: true,
  bot: [[-52, 6.0], [-48.5, 3.4], [48.5, 3.4], [52, 5.4]],
  top: [[-52, 13.6], [0, 13.6], [46.5, 13.6], [49.5, 11.4], [52, 9.6]],
  plan: [[-52, 12.5], [52, 12.5]],
  rcF: 2.0, rcR: 1.6, crown: 0.3, sh: 0.7, bulge: 0.05, sill: 3.4, crease: true, gap: 0.7,
  cab: { ws: [51.8, 50.6], rr: [-51.0, -51.8], roof: 30.4, roofR: 30.4, arc: 0, tum: 0.25, inset: -0.9, cr: 0.6, end: 'cap', capY: 30.0, rwY: 18.5, wsb: 0.1, rwb: 0, roofCol: [236, 236, 232] },
  roofTop: 34,
  more(K) {
    const { mb, xF, xR } = K;
    // the side windows (with the front door's glass on the kerb side and the back door further down it)
    K.glass({ spans: [[47.2, 38.6], [37.4, 27.4], [26.2, 16.2], [15.0, 4.0], [2.8, -8.2], [-9.4, -20.4], [-21.6, -32.6], [-33.8, -44.6]], pw: 1.0, cw: 1.0, lift: 0.2, drop: 0.5 });
    for (const [x0, x1] of [[48.4, 40.2], [8.6, 0.8]]) {
      K.side(x1, x0, 3.6, q => K.base(q) - 0.1, CK.gls, 3, 0.14, 1);
      K.side((x0 + x1) / 2 - 0.08, (x0 + x1) / 2 + 0.08, 3.6, q => K.base(q) + 14, [40, 40, 44], 0, 0.18, 1);
    }
    // the livery: a band of the stripe colour low down the sides and a swoosh rising toward the back
    K.both(sd => {
      K.side(-50.5, 50.5, 5.0, 7.6, K.P, 12, 0.08, sd);
      K.sided([[-50, 8.4], [-14, 8.4], [10, 12.2], [-50, 13.0]], K.P, 12, 0.09, sd);
      K.sided([[18, 9.0], [40, 9.0], [44, 10.2], [24, 10.2]], K.P, 12, 0.09, sd);
    });
    // front: bumper, low headlamps, the destination sign over the windscreen and a bike rack
    carBox(mb, xF - 1.0, 3.0, -12.4, xF + 1.4, 6.6, 12.4, 0.5, CK.blk, 0);
    K.lamp('front', [[8.4, 7.2], [11.4, 7.2], [11.4, 9.0], [8.4, 9.0]], 5, null, 0.3);
    K.front(K.rr(0, 28.4, 9.4, 1.3, 0.2), [255, 176, 40], 16, 0.2, 0, 1);
    K.front(K.rr(0, 28.4, 10.0, 1.7, 0.3), CK.dlo, 0, 0.12, 0, 1);
    for (const z of [-7, 7]) carTube(mb, [[xF + 0.8, 5.5, z], [xF + 4.6, 6.2, z], [xF + 4.6, 10.4, z]], 0.4, [70, 72, 76], 0, 6);
    carTube(mb, [[xF + 4.6, 10.4, -8], [xF + 4.6, 10.4, 8]], 0.4, [70, 72, 76], 0, 6);
    // back: the engine grille, tall tail lamps, the bumper
    K.rear(K.rr(0, 10.2, 8.6, 3.4, 0.4), CK.blk2, 0, 0.1, 0, 1);
    for (let y = 7.6; y < 13; y += 1.2) K.rear(K.rr(0, y, 8.0, 0.2, 0.05), [90, 92, 96], 0, 0.14, 0, 1);
    K.lamp('rear', [[9.6, 6.4], [11.2, 6.4], [11.2, 12.4], [9.6, 12.4]], 6, null, 0.3);
    carBox(mb, xR - 1.2, 3.2, -12.4, xR + 1.0, 6.0, 12.4, 0.5, CK.blk, 0);
    // mirrors on long arms, an air conditioning pod on the roof
    K.both(sd => carTube(mb, [[47.6, 24, sd * 12.4], [50.4, 25, sd * 15.4], [51.2, 22, sd * 16.4]], 0.35, CK.blk, 0, 6));
    for (const sd of [-1, 1]) carBox(mb, 50.2, 16.6, sd > 0 ? 15.6 : -17.6, 52.0, 22.4, sd > 0 ? 17.6 : -15.6, 0.4, CK.blk, 0);
    carBox(mb, -38, 30.4, -9.6, -12, 33.6, 9.6, 1.2, [214, 216, 218], 0);
    K.lamps.rear = [10.4, 9.4];
  },
};
// the school bus: a conventional, its engine under a hood in front of the windscreen, the body square behind, the
// rub rails along its sides in black, a stop arm and red flashers
CAR_DEF.schoolbus = {
  ax: [32.0, -22.0], wr: 4.4, tw: 2.8, rim: { k: 0.6, col: [40, 40, 44], style: 'steel' }, dual: true,
  bot: [[-50, 6.4], [-47, 4.4], [44, 4.2], [50, 5.4]],
  top: [[-50, 15.4], [30.5, 15.4], [33.0, 14.6], [36.0, 13.8], [47.5, 13.0], [50, 11.0]],
  plan: [[-50, 12.4], [31, 12.4], [34.5, 9.6], [50, 8.8]],
  rcF: 2.6, rcR: 1.0, crown: 0.4, sh: 0.7, bulge: 0.05, sill: 4.2, crease: true, gap: 0.7,
  cab: { ws: [32.8, 31.0], rr: [-49.2, -50.0], roof: 31.0, roofR: 31.0, arc: 0.02, tum: 0.4, inset: -0.9, cr: 1.0, end: 'cap', capY: 30.6, rwY: 18.6, wsb: 0.1, rwb: 0 },
  roofTop: 32,
  more(K) {
    const { mb, xF, xR } = K;
    const sp = []; for (let x = 26; x > -44; x -= 8.2) sp.push([x, x - 6.6]);
    K.glass({ spans: sp, pw: 1.0, cw: 1.0, lift: 0.3, drop: 0.6 });
    K.side(31.0, 26.6, 4.6, q => K.base(q) - 0.1, CK.gls, 3, 0.14, 1);
    // the black rub rails and the stripe of the livery's second colour over the windows
    K.both(sd => { for (const y of [6.4, 10.2, 13.8]) K.side(-49.6, 30.6, y, y + 0.8, K.P, 12, 0.07, sd); K.side(-49.6, 30.6, q => K.base(q) - 1.6, q => K.base(q) - 0.9, K.P, 12, 0.07, sd); });
    // the hood's grille and lamps, the bumper
    K.front(K.rr(0, 9.6, 6.0, 2.6, 0.4), CK.blk, 0, 0.1, 0, 1);
    for (let y = 7.6; y < 11.8; y += 0.9) K.front(K.rr(0, y, 5.4, 0.16, 0.05), CK.chr, 3, 0.14, 0, 1);
    K.lamp('front', [[6.8, 9.0], [8.4, 9.0], [8.4, 10.6], [6.8, 10.6]], 5, null, 0.3);
    carBox(mb, xF - 1.0, 3.6, -10.6, xF + 1.6, 6.4, 10.6, 0.4, CK.blk, 0);
    // the red flashers and amber ones high on the front and back of the body, the stop arm on the left
    for (const sd of [-1, 1]) {
      carBox(mb, 31.2, 27.0, sd * 9 - 1.3, 32.6, 29.4, sd * 9 + 1.3, 0.3, CK2.red, 6);
      carBox(mb, 31.2, 27.0, sd * 5.6 - 1.2, 32.6, 29.4, sd * 5.6 + 1.2, 0.3, CK.amb, 6);
      carBox(mb, xR - 1.2, 27.0, sd * 9 - 1.3, xR + 0.2, 29.4, sd * 9 + 1.3, 0.3, CK2.red, 6);
    }
    const az = -12.6; carBox(mb, 24.0, 15.6, az - 0.6, 28.6, 20.2, az - 0.2, 0.3, CK2.red, 0);
    K.rear(K.rr(0, 21.6, 6.8, 1.6, 0.3), CK.dlo, 0, 0.1, 0, 1);
    K.lamp('rear', [[9.0, 7.0], [10.6, 7.0], [10.6, 9.6], [9.0, 9.6]], 6, null, 0.3);
    carBox(mb, xR - 1.4, 3.8, -12.4, xR + 0.8, 6.4, 12.4, 0.4, CK.blk, 0);
    K.both(sd => carTube(mb, [[30.4, 22, sd * 12.4], [33.6, 23, sd * 15.0], [34.4, 18, sd * 15.6]], 0.3, CK.blk, 0, 6));
    for (const sd of [-1, 1]) carBox(mb, 33.6, 13.4, sd > 0 ? 14.8 : -16.6, 35.0, 18.6, sd > 0 ? 16.6 : -14.8, 0.4, CK.blk, 0);
    K.lamps.rear = [9.8, 8.3];
  },
};
for (const t of ['bus', 'schoolbus']) { const D = CAR_DEF[t], c = D.cab; C3[t] = [carCurve(D.top)(0), D.roofTop || c.roof + (c.cr === undefined ? 0.4 : c.cr), 1.6, D.wr]; }

// A bus's driver keeps to the main roads, in the kerb lane, and stops at each stop on its way: it pulls up beside
// the shelter, opens up for a few seconds while the people waiting get on and someone gets off, and pulls away.
// (Its route through each junction is chosen as the traffic's is, TrafficAI.plan, but with a strong liking for
// the main roads; a school bus never stops.)
class BusAI extends TrafficAI {
  // (TrafficAI's constructor already plans the first stretch, calling plan and so noteStops, before this one's own
  // lines run: the list of stops is made on first use)
  constructor(car, e, fwd, lane, s) { super(car, e, fwd, lane, s); this.dwell = 0; this.cruise *= 0.88; this.noteStops(e, fwd, s); }
  noteStops(e, fwd, s0) {
    if (!this.stops) this.stops = [];
    if (this.car.type === 'schoolbus') return;
    for (const st of CIVIC.stopsOn(e.id)) if (st.fwd === fwd && st.s > s0 + 40 && !this.stops.includes(st)) this.stops.push(st);
    this.stops.sort((a, b) => (a.e === b.e ? a.s - b.s : 0));
  }
  plan() {
    const W = world, e = this.e, fwd = this.fwd, endN = fwd ? e.b : e.a, N = W.nodes[endN];
    // (the kerb lane, where the stops are)
    if (!e.oneway && e.kind === 'avenue') this.lane = e.lanes - 1;
    const sp = e.speed * this.cruise, sEnd = Math.max(this.s + 1, e.len - N.r);
    for (let s = this.s + 44; s < sEnd - 12; s += 44) {
      lanePoint(e, fwd, this.lane, s, _lp); lanePoint(e, fwd, this.lane, Math.min(sEnd, s + 60), _lq);
      const turn = Math.abs(angNorm(Math.atan2(_lq[3], _lq[2]) - Math.atan2(_lp[3], _lp[2])));
      this.q.push({ x: _lp[0], y: _lp[1], k: 0, v: turn > 0.02 ? Math.min(sp, Math.sqrt(230 * 60 / turn)) : sp });
    }
    lanePoint(e, fwd, this.lane, sEnd, _lp);
    const p0x = _lp[0], p0y = _lp[1], t0x = _lp[2], t0y = _lp[3];
    const opts = [];
    N.ends.forEach((id, k) => {
      const e2 = W.edges[id];
      if (id === e.id || !canDrive(e2, e2.a === endN) || e2.kind === 'carriage' || e2.kind === 'ramp') return;
      const u = N.dir[k], turn = angNorm(Math.atan2(u[1], u[0]) - Math.atan2(t0y, t0x));
      // (main roads it carries straight on along; turning onto one now and then; side streets only if nothing else)
      const w = e2.kind === 'avenue' ? (Math.abs(turn) < 0.5 ? 6 : 1.2) : 0.02;
      opts.push({ e2, f2: e2.a === endN, turn, w });
    });
    let o;
    if (!opts.length) o = { e2: e, f2: !fwd, turn: Math.PI, w: 1 };
    else { let sum = 0; for (const q of opts) sum += q.w; let r = Math.random() * sum; o = opts[opts.length - 1]; for (const q of opts) { r -= q.w; if (r <= 0) { o = q; break; } } }
    const e2 = o.e2, f2 = o.f2, turn = o.turn, lane2 = e2.oneway ? clamp(this.lane, 0, e2.lanes - 1) : e2.lanes - 1;
    const k0 = N.ends.indexOf(e.id), major = N.minor && (e.kind === 'street' || e.kind === 'avenue');
    this.q.push({ x: p0x, y: p0y, k: 1, node: endN, grp: N.grp[k0] || 0, sig: major ? 0 : N.sig, v: sp });
    if (e2 === e) {
      // a dead end: round in a wide turn and back the way it came
      const rx = -t0y, ry = t0x, cx = N.x - t0x * 8, cy = N.y - t0y * 8, R = 60;
      for (const [a, f] of [[0.9, 0.55], [0.35, 0.95], [0, 1], [-0.35, 0.95], [-0.9, 0.55]]) this.q.push({ x: cx + rx * R * a + t0x * R * f, y: cy + ry * R * a + t0y * R * f, k: 2, v: 36, turn: Math.PI });
      const s2 = Math.min(60, e.len * 0.4);
      lanePoint(e, !fwd, e.lanes - 1, s2, _lp);
      this.q.push({ x: _lp[0], y: _lp[1], k: 2, v: 50, turn: Math.PI });
      this.e = e; this.fwd = !fwd; this.lane = e.lanes - 1; this.s = s2; this.noteStops(e, !fwd, s2);
      return;
    }
    lanePoint(e2, f2, lane2, Math.min(N.r, e2.len * 0.5), _lp);
    const p2x = _lp[0], p2y = _lp[1], t2x = _lp[2], t2y = _lp[3];
    let p1x = (p0x + p2x) / 2, p1y = (p0y + p2y) / 2;
    const den = t0x * t2y - t0y * t2x;
    if (Math.abs(den) > 0.15) { const qx = p2x - p0x, qy = p2y - p0y, tt = (qx * t2y - qy * t2x) / den; if (tt > 0 && tt < 400) { p1x = p0x + t0x * tt; p1y = p0y + t0y * tt; } }
    else if (Math.abs(turn) > 2) { p1x = p0x + t0x * 70; p1y = p0y + t0y * 70; }
    const at = Math.abs(turn), vj = at < 0.3 ? sp : Math.max(34, Math.min(sp, 50 + 80 * (1 - at / Math.PI)));
    for (const t of [0.35, 0.7, 1]) { const u = 1 - t; this.q.push({ x: u * u * p0x + 2 * u * t * p1x + t * t * p2x, y: u * u * p0y + 2 * u * t * p1y + t * t * p2y, k: 2, v: vj, turn }); }
    this.e = e2; this.fwd = f2; this.lane = lane2; this.s = Math.min(N.r, e2.len * 0.5);
    this.noteStops(e2, f2, this.s);
  }
  update(dt) {
    const c = this.car;
    // stops already passed are dropped (the bus may have been pushed past one)
    const ca = Math.cos(c.a), sa = Math.sin(c.a);
    while (this.stops.length) { const st = this.stops[0], ahead = (st.bx - c.x) * ca + (st.by - c.y) * sa, d = Math.hypot(st.bx - c.x, st.by - c.y); if (ahead < -24 || d > 3000) this.stops.shift(); else break; }
    if (this.dwell > 0) {
      // standing at the stop, doors open, while people get on and off
      this.dwell -= dt; c.inThr = 0; c.inRev = 0; c.inBrake = 1; c.inSteer = 0; c.doors = true;
      if (this.dwell <= 0) { this.stops.shift(); c.doors = false; this.served = (this.served || 0) + 1; CIVIC.served++; }
      return;
    }
    super.update(dt);
    const st = this.stops[0];
    if (!st || c.dead || this.crashT > 0) return;
    const dx = st.bx - c.x, dy = st.by - c.y, ahead = dx * ca + dy * sa;
    if (ahead > 260 || Math.abs(-dx * sa + dy * ca) > 60) return;
    // brake to stop with the front door at the shelter
    const vS = Math.sqrt(2 * 110 * Math.max(0, ahead - 4));
    if (c.u > vS + 3) { c.inThr = 0; c.inBrake = clamp((c.u - vS) / 50, 0.2, 1); }
    else if (ahead < 70) c.inThr = Math.min(c.inThr, 0.25);
    if (ahead < 12 && c.speed < 14) { this.dwell = rr(4.5, 7); c.doors = true; CIVIC.board(c, st); }
  }
}

// ---------------------------------------------------------------- placing the civic buildings ----------------------------------------------------------------
// Each building goes on a lot of its own facing a street near where it really stands (the main road for the
// hospitals and gas stations, a corner lot near a big junction for a gas station), trying the spots nearest
// first and, if none is free, smaller footprints down to its minFit. Its lot (a drive, a lawn, a car park or a
// forecourt) is in front of it toward the street. H holds genWorld's own helpers (canPlace, addB, placeAt, claim,
// obbFill, mark, tiles) and the hospital and police lists it adds the real ones to.
CIVIC.served = 0;
CIVIC.place = (W, H) => {
  W.gasStations = []; W.stations = []; W.civicB = [];
  const t = [0, 0, 0, 0, 0];
  for (const e of W.edges) if (!e._bb) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of e.pts) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); } e._bb = [x0, y0, x1, y1]; }
  for (const [type, D] of Object.entries(CIVIC.DEF)) {
    const X = D.at[0] * WORLD, Y = D.at[1] * WORLD, reach = D.reach || 900, gas = D.role === 'gas';
    const cands = [];
    for (const e of W.edges) {
      if (e.kind === 'carriage' || e.kind === 'ramp' || e.z || !e.walk) continue;
      const bb = e._bb; if (X < bb[0] - reach || X > bb[2] + reach || Y < bb[1] - reach || Y > bb[3] + reach) continue;
      const na = W.nodes[e.a], nb = W.nodes[e.b], m0 = na.r + 24 + D.w / 2, m1 = e.len - nb.r - 24 - D.w / 2;
      for (let s = m0; s <= m1; s += 30) {
        edgeSample(e, s, t);
        const d = Math.hypot(t[0] - X, t[1] - Y);
        if (d > reach) continue;
        let cost = d + (D.main && e.kind !== 'avenue' ? 700 : 0) + (e.kind === 'local' ? 300 : 0);
        // (a gas station wants the corner by a junction with lights)
        if (gas) { const da = na.sig === 1 ? s - m0 : 1e4, db = nb.sig === 1 ? m1 - s : 1e4; cost += Math.min(da, db, 900) * 0.8; }
        for (const side of [1, -1]) cands.push([cost, e, s, side]);
      }
    }
    cands.sort((p, q) => p[0] - q[0]);
    let done = null, tries = 0;
    const fits = []; for (let f = 1; f >= (D.minFit || 0.6) - 1e-6; f -= 0.1) fits.push(f);
    outer: for (const fit of fits) for (const [, e, s, side] of cands) {
      if (++tries > 9000) break outer;
      const bw = (D.store || D.w) * fit, bd = D.d * fit, lot = D.lot * (gas ? 1 : fit), w = D.w * (gas ? 1 : fit);
      const Q = H.placeAt(e, s, side, w, bd + lot, 6, 'lm');
      if (!H.canPlace(Q, 4)) continue;
      done = { Q, fit, bw, bd, lot, w }; break outer;
    }
    if (!done) { console.warn('civic building not placed:', D.name); continue; }
    const { Q, fit, bw, bd, lot, w } = done, fx = Q.fx, fy = Q.fy, F = Math.sign(fx * -Q.sa + fy * Q.ca) || 1;
    // (the model's +x runs F * (ca, sa) on the map, its +z toward the street)
    const toMap = (lx, lz, o) => [o[0] + F * Q.ca * lx + fx * lz, o[1] + F * Q.sa * lx + fy * lz];
    const sx = (D.sx || 0), sc = toMap(sx, -lot / 2, [Q.x, Q.y]);
    const b = H.addB({ x: sc[0], y: sc[1], hw: bw / 2, hd: bd / 2, a: Q.a, ca: Q.ca, sa: Q.sa, kind: 'lm' },
      { lm: type, name: D.name, H: D.H, wall: D.wall, roof: D.roof, front: [fx, fy], fit: Math.round(fit * 100) / 100, civic: D.role || 'civic', noFlood: gas, gas: gas ? D : null });
    b.lotD = lot; H.claim(Q); W.civicB.push(b);
    // the lot in front, paved for a car park or a forecourt, and where its front door is
    const lc = toMap(0, bd / 2, [Q.x, Q.y]), lotR = { x: lc[0], y: lc[1], hw: w / 2, hd: lot / 2, a: Q.a, type: gas ? 'fore' : D.role === 'school' ? 'yard' : 'park' };
    W.lots.push(lotR);
    if (lotR.type !== 'yard') H.obbFill(lotR.x, lotR.y, lotR.hw, lotR.hd, lotR.a, k => { if (H.tiles[k] === GRASS) H.tiles[k] = PAVE; });
    const front = toMap(0, bd / 2, [sc[0], sc[1]]);
    b.door = [front[0] + fx * 34, front[1] + fy * 34];
    if (!gas) H.mark(b, D.name);
    const heading = Math.atan2(-fy, -fx);
    if (D.role === 'hospital') H.hosp.push(b);
    if (D.role === 'police') {
      H.pol.push(b);
      // the car park: a row of bays nose-in to the building, the path to the door left clear in the middle
      const st = { b, name: D.name, lot: lotR, slots: [], door: b.door.slice(), exit: null, cops: [], alarm: 0, x: lc[0], y: lc[1] };
      for (let x = -w / 2 + 30; x <= w / 2 - 30; x += 40) {
        if (Math.abs(x) < 34) continue;
        const p = toMap(x, bd / 2 + 30, [Q.x, Q.y]), sl = { x: p[0], y: p[1], a: heading, type: 'police', station: st };
        st.slots.push(sl); W.copSlots.push(sl);
      }
      const ex = toMap(0, bd / 2 + lot - 40, [Q.x, Q.y]); st.exit = { x: ex[0], y: ex[1], a: Math.atan2(fy, fx) };
      W.stations.push(st);
      W.spills.push({ x: lc[0], y: lc[1], r: Math.min(220, w * 0.6), c: [0.95, 0.97, 1.0], a: 0.7 });
    }
    if (gas) {
      const g = D, st = { x: lc[0], y: lc[1], b, name: D.name };
      W.gasStations.push(st);
      // (store frame: the islands are across from the lot's middle, which is -sx from the store's)
      const zc = bd / 2 + (g.cz || 0), post = (lx, lz, hgt, r) => { const p = toMap(lx, lz, sc); W.walls.push([p[0], p[1], p[0] + 0.01, p[1], 0, hgt, r, 'post']); };
      if (!g.noPosts) {
        if (g.cornerPosts) for (const i of [-1, 1]) for (const j of [-1, 1]) post(-sx + i * (g.cw / 2 - 4), zc + j * (g.cd / 2 - 4), g.ch + 8, 2.5);
        else for (const x of g.islands) post(-sx + x, zc + (g.postZ || 0), g.ch, 4);
        if (g.diesel) for (const x of g.diesel.lanes) post(-sx + x, zc + 20, g.diesel.ch, 4.5);
      }
      // the islands' kerbs are solid too, low (a car stops against them; a person steps over)
      for (const x of g.islands) { const a = toMap(-sx + x, zc - 30, sc), c = toMap(-sx + x, zc + 30, sc); W.walls.push([a[0], a[1], c[0], c[1], 0, 2, 5, 'post']); }
      // cars filling up beside the pumps, nose toward the store; trucks at the diesel lanes
      for (const x of g.islands) for (const s of [-1, 1]) { const p = toMap(-sx + x + s * 26, zc, sc); W.parkSlots.push({ x: p[0], y: p[1], a: heading }); }
      if (g.diesel) for (const x of g.diesel.lanes.slice(0, 2)) { const p = toMap(-sx + x + 30, zc + 20, sc); W.parkSlots.push({ x: p[0], y: p[1], a: heading, type: 'truck' }); }
      // the canopy's light on the forecourt at night (or the porch light of a station with none)
      const cc = toMap(-sx + (g.ccx || 0), zc, sc);
      W.spills.push({ x: cc[0], y: cc[1], r: g.cw ? Math.max(g.cw, g.cd) * 0.62 : 110, c: [1.0, 1.0, 0.96], a: g.cw ? 0.9 : 0.6 });
      if (g.diesel) { const dc = toMap(-sx + g.diesel.x, zc + 20, sc); W.spills.push({ x: dc[0], y: dc[1], r: g.diesel.cw * 0.62, c: [1.0, 1.0, 0.96], a: 0.9 }); }
      W.spills.push({ x: front[0] + fx * 30, y: front[1] + fy * 30, r: Math.max(80, bw * 0.5), c: [1.0, 0.95, 0.85], a: 0.6 });
    }
  }
};

// ---------------------------------------------------------------- bus stops ----------------------------------------------------------------
// Along every main road on the ground with a sidewalk, about every 1500 units each way, on the kerb side: a
// shelter (glass with a lit advert, or the older steel one with a curved roof) or just a bench under the stop's
// sign. A stop is left out where a tree, a lamp or a building is in the way.
CIVIC.stops = []; CIVIC.byEdge = new Map();
CIVIC.stopsOn = id => CIVIC.byEdge.get(id) || [];
CIVIC.SL.bus = CIVIC.textSign('METRO  BUS STOP', { bg: '#ffffff', fg: '#1f4fa8', size: 60, stripe: '#c8102e' });
CIVIC.SL.ads = [
  CIVIC.textSign('MEET ME IN\nST. LOUIS', { bg: '#1d3c78', fg: '#ffffff', size: 56 }),
  CIVIC.textSign('GOOEY BUTTER CAKE\nBAKED FRESH DAILY', { bg: '#f6e7c4', fg: '#7a3b12', size: 48 }),
  CIVIC.textSign('TOASTED RAVIOLI\nTHE TASTE OF THE HILL', { bg: '#b8241c', fg: '#ffffff', size: 46 }),
  CIVIC.textSign('THE ZOO IS FREE\nFOREST PARK', { bg: '#2f8f4e', fg: '#f7e25c', size: 52 }),
  CIVIC.textSign('RIDE THE METRO\nBUS  ·  RAIL', { bg: '#1f4fa8', fg: '#ffffff', size: 52 }),
  CIVIC.textSign('PROVEL PIZZA\nCUT IN SQUARES', { bg: '#141414', fg: '#ffd23f', size: 50 }),
];
CIVIC.placeStops = W => {
  const t = [0, 0, 0, 0, 0], STEP = 1500;
  CIVIC.stops = []; CIVIC.byEdge = new Map();
  const near = (L, x, y, r) => L.some(o => Math.abs(o.x - x) < r && Math.abs(o.y - y) < r && Math.hypot(o.x - x, o.y - y) < r);
  // (a quick grid of the trees and lamps, and the buildings' boxes, to check a shelter's spot against)
  const G = new Map(), gk = (x, y) => Math.floor(x / 200) * 100000 + Math.floor(y / 200);
  for (const o of W.trees.concat(W.lamps)) { const k = gk(o.x, o.y); if (!G.has(k)) G.set(k, []); G.get(k).push(o); }
  const busy = (x, y) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const L = G.get(gk(x + i * 200, y + j * 200)); if (L && near(L, x, y, 26)) return true; } return false; };
  for (const e of W.edges) {
    if (e.kind !== 'avenue' || e.z || !e.walk || e.oneway) continue;
    const na = W.nodes[e.a], nb = W.nodes[e.b], ra = na.r + 160, rb = nb.r + 160;
    if (e.len < ra + rb + 120) continue;
    for (const fwd of [true, false]) {
      // (each direction's stops are staggered from the other's, a little past the middle of the stretch between them)
      const s0 = ra + (hash2(e.id * 1.3, fwd ? 1 : 2) * 0.6 + (fwd ? 0.1 : 0.45)) * Math.min(STEP, e.len - ra - rb);
      for (let s = s0; s < e.len - rb; s += STEP) {
        let ok = null;
        for (const ds of [0, 50, -50, 100, -100]) {
          const ss = s + ds; if (ss < ra || ss > e.len - rb) continue;
          lanePoint(e, fwd, e.lanes - 1, ss, t);
          if (Math.abs(t[4]) > 0.5) continue;
          const tx = t[2], ty = t[3], rx = -ty, ry = tx;
          edgeSample(e, fwd ? ss : e.len - ss, t);
          const off = e.w / 2 + 24, x = t[0] + rx * off, y = t[1] + ry * off;
          if (tileAt(x, y) !== WALK || busy(x, y) || W.styleAt(x, y) === 'farm' || W.styleAt(x, y) === 'woods') continue;
          ok = { ss, x, y, tx, ty, rx, ry, cx: t[0], cy: t[1] }; break;
        }
        if (!ok) continue;
        const { ss, x, y, tx, ty, rx, ry, cx, cy } = ok, id = CIVIC.stops.length, h = hash2(x * 0.01, y * 0.01);
        lanePoint(e, fwd, e.lanes - 1, ss, t);
        // (bx, by: where the bus stops, its middle a little short of the shelter so its front door is at it)
        const st = { id, e: e.id, fwd, s: ss, x, y, a: Math.atan2(ty, tx), tx, ty, rx, ry, lx: t[0], ly: t[1], bx: t[0] - tx * 34, by: t[1] - ty * 34, v: h < 0.5 ? 0 : h < 0.82 ? 1 : 2, ad: Math.floor(h * 97) % CIVIC.SL.ads.length, want: 1 + Math.floor(hash2(id, 7) * 3) };
        CIVIC.stops.push(st);
        if (!CIVIC.byEdge.has(e.id)) CIVIC.byEdge.set(e.id, []);
        CIVIC.byEdge.get(e.id).push(st);
      }
    }
  }
  for (const L of CIVIC.byEdge.values()) L.sort((a, b) => a.s - b.s);
  W.busStops = CIVIC.stops;
};
// The stops drawn into the city's chunks (called from buildCity). Built in the stop's own frame: x along the
// road (with traffic), z from the shelter out toward the kerb, then turned and moved into place.
function civicCity(mbs, cid, top) {
  const L = new MeshB(512), glass = [150, 178, 190], steel = [64, 70, 78], bench = [120, 84, 56];
  const sgn = (slot, cx, cy, cz, w, h, nz) => { if (!slot) return; const [u0, u1, v0, v1] = slotUV(slot); const q = nz > 0 ? [[cx - w / 2, cy - h / 2, cz], [cx + w / 2, cy - h / 2, cz], [cx + w / 2, cy + h / 2, cz], [cx - w / 2, cy + h / 2, cz]] : [[cx + w / 2, cy - h / 2, cz], [cx - w / 2, cy - h / 2, cz], [cx - w / 2, cy + h / 2, cz], [cx + w / 2, cy + h / 2, cz]]; L.quad(q[0], q[1], q[2], q[3], [255, 255, 255], 15, null, [u0, v1, u1, v1, u1, v0, u0, v0]); };
  const sgnX = (slot, cx, cy, cz, w, h, nx) => { if (!slot) return; const [u0, u1, v0, v1] = slotUV(slot); const q = nx > 0 ? [[cx, cy - h / 2, cz + w / 2], [cx, cy - h / 2, cz - w / 2], [cx, cy + h / 2, cz - w / 2], [cx, cy + h / 2, cz + w / 2]] : [[cx, cy - h / 2, cz - w / 2], [cx, cy - h / 2, cz + w / 2], [cx, cy + h / 2, cz + w / 2], [cx, cy + h / 2, cz - w / 2]]; L.quad(q[0], q[1], q[2], q[3], [255, 255, 255], 15, null, [u0, v1, u1, v1, u1, v0, u0, v0]); };
  for (const st of CIVIC.stops) {
    // the sign pole at the stop's front end, by the kerb: the METRO board both ways
    L.cyl(22, 0, 12, 0.7, 31, 'y', 6, [150, 154, 160], 0, true);
    L.box(21.4, 26.5, 4.5, 22.6, 31, 19.5, [250, 250, 250]);
    sgnX(CIVIC.SL.bus, 22.7, 28.75, 12, 14, 3.6, 1); sgnX(CIVIC.SL.bus, 21.3, 28.75, 12, 14, 3.6, -1);
    if (st.v === 0) {
      // the glass shelter: a steel frame, glass back and ends, a flat roof, the bench and a lit advert at one end
      for (const [x, z] of [[-16, -7], [16, -7], [-16, 6], [16, 6]]) L.box(x - 0.6, 0, z - 0.6, x + 0.6, 26, z + 0.6, steel);
      L.box(-17, 26, -8, 17, 27.6, 8, steel);
      L.box(-16, 3, -7.2, 16, 24, -6.8, glass, 3);
      L.box(-16.2, 3, -7, -15.8, 24, 2, glass, 3);
      L.box(-15, 15, -7.8, 15, 23, -7.4, [40, 44, 48]);
      sgn(CIVIC.SL.ads[st.ad], 0, 19, -7.3, 28, 7, 1); sgn(CIVIC.SL.ads[st.ad], 0, 19, -7.9, 28, 7, -1);
      L.box(-12, 5.5, -6.6, 10, 6.6, -2.6, bench); for (const x of [-10, 8]) L.box(x - 0.5, 0, -5.5, x + 0.5, 5.5, -3.5, steel);
    } else if (st.v === 1) {
      // the older shelter: dark steel posts, a curved roof, perforated back panel, a bench
      for (const x of [-15, 15]) { L.box(x - 0.7, 0, -6.6, x + 0.7, 24, -5.4, steel); L.box(x - 0.7, 20, -6, x + 0.7, 22, 5, steel); }
      const prof = [[-6.6, 24], [-3, 26.2], [1, 26.8], [5, 25.6], [7, 23.6]];
      for (let k = 0; k + 1 < prof.length; k++) { const [z0, y0] = prof[k], [z1, y1] = prof[k + 1]; quadFacing(L, [-16, y0, z0], [16, y0, z0], [16, y1, z1], [-16, y1, z1], [0, 1, 0], [86, 120, 98], 0); quadFacing(L, [-16, y0 - 0.4, z0], [16, y0 - 0.4, z0], [16, y1 - 0.4, z1], [-16, y1 - 0.4, z1], [0, -1, 0], [70, 96, 80], 0); }
      L.box(-15, 4, -6.4, 15, 20, -5.8, [96, 110, 104]);
      L.box(-13, 5.5, -5.6, 13, 6.6, -2, bench); for (const x of [-11, 11]) L.box(x - 0.5, 0, -5, x + 0.5, 5.5, -3, steel);
      L.box(-3, 23.4, -2, 3, 24, 2, [255, 236, 200], 2);
    } else {
      // just a bench, with an advert on its back
      L.box(-11, 5, -4, 11, 6.2, 0, [96, 100, 106]); L.box(-11, 6.2, -4.4, 11, 13, -3.6, [96, 100, 106]);
      for (const x of [-9, 9]) L.box(x - 0.6, 0, -3.5, x + 0.6, 5, -0.5, steel);
      sgn(CIVIC.SL.ads[st.ad], 0, 9.6, -3.5, 20, 5, 1); sgn(CIVIC.SL.ads[st.ad], 0, 9.6, -4.5, 20, 5, -1);
    }
    // (into the chunk at the stop: local x along traffic, local z toward the kerb, which is -right)
    const k = cid(st.x, st.y);
    appendX(mbs[k], L, st.x, st.y, Math.atan2(-st.ty, -st.tx));
    top[k] = Math.max(top[k], 40);
  }
}
// a bus at a stop: the people waiting walk to its door and get on, and someone or two get off
CIVIC.board = (c, st) => {
  const ca = Math.cos(c.a), sa = Math.sin(c.a), dx = c.x + ca * c.len * 0.36 + st.rx * (c.wid / 2 + 6), dy = c.y + sa * c.len * 0.36 + st.ry * (c.wid / 2 + 6);
  for (const p of game.peds) if (p.stop === st && p.state === 'busstop') { p.state = 'board'; p.bus = c; p.door = [dx, dy]; }
  const n = Math.random() < 0.6 ? 1 + (Math.random() < 0.35 ? 1 : 0) : 0;
  for (let k = 0; k < n && livingPeds() < game.pedTarget + 8; k++) {
    const p = new Ped(clamp(Math.floor(st.x / T), 0, MAP - 1), clamp(Math.floor(st.y / T), 0, MAP - 1));
    p.x = dx + st.rx * 4 - ca * k * 8; p.y = dy + st.ry * 4 - sa * k * 8; p.state = 'alight'; p.t = 1.2; p.dir = Math.atan2(st.ry, st.rx);
    game.peds.push(p); CIVIC.alighted++;
  }
};
CIVIC.alighted = 0; CIVIC.boarded = 0;

// ---------------------------------------------------------------- the police stations at work ----------------------------------------------------------------
// The officers posted at a station's door stand there until you are wanted and close by (or drive onto their lot
// while wanted), then come at you like any officer on foot.
class StationCop extends CopPed {
  constructor(x, y, st, face) { super(x, y, null); this.post = true; this.station = st; this.face = face; this.state = 'idle'; this.dir = face; this.spd = rr(70, 86); }
  update(dt) {
    if (this.post) {
      const st = this.station, d = Math.hypot(PP.x - this.x, PP.y - this.y);
      if (heatLevel() >= 1 && game.state === 'play' && (this._sees || d < 90 || st.alarm > game.time) && this.state !== 'down') {
        this.post = false; this.say = 1.4; this.sayText = pick(['Hey! Stop!', 'Police! Freeze!', 'Right there!']);
      } else if (this.state !== 'down') {
        if (this.say > 0) this.say -= dt;
        this.vx = this.vy = 0; this.dir = turnToward(this.dir, this.face, dt * 3); this.state = 'idle';
        return;
      }
    }
    super.update(dt);
  }
}
const inLot = (L, x, y, pad) => { const ca = Math.cos(L.a), sa = Math.sin(L.a), dx = x - L.x, dy = y - L.y; return Math.abs(dx * ca + dy * sa) < L.hw + pad && Math.abs(-dx * sa + dy * ca) < L.hd + pad; };
// a patrol car answering a call: out of the nearest station if one is within reach, often one of the cars parked
// in its lot, driving out of its gate; null when there is none (spawnPolice then finds a junction out of sight)
function stationSpawn(type) {
  const L = world.stations;
  if (!L || !L.length || game.state !== 'play') return null;
  let st = null, bd = 2800;
  const tg = polTarget(); // (near where the police are making for)
  for (const s of L) { const d = Math.hypot(s.x - tg.x, s.y - tg.y); if (d < bd) { bd = d; st = s; } }
  if (!st || Math.random() > 0.8) return null;
  // (one of its own cars, if one is parked there and nobody has touched it)
  if (type === 'police') for (const c of game.cars) if (c.parked && c.type === 'police' && c.slot && c.slot.station === st && !c.touched && !c.dead && !c.player) {
    c.parked = false; c.sleep = false; c.slot.used = false; c.slot = null; c.ai = new PoliceAI(c); c.fromStation = st.name; CIVIC.sorties++;
    return c;
  }
  const E = st.exit;
  if (game.cars.some(c => Math.abs(c.x - E.x) < 60 && Math.abs(c.y - E.y) < 60)) return null;
  const c = new Car(type || 'police', E.x, E.y, E.a);
  c.ai = new PoliceAI(c); c.vx = Math.cos(E.a) * 60; c.vy = Math.sin(E.a) * 60; c.fromStation = st.name; CIVIC.sorties++;
  game.cars.push(c);
  return c;
}
CIVIC.sorties = 0;

// ---------------------------------------------------------------- every frame ----------------------------------------------------------------
const CIVT = { bus: 0, stop: 0, st: 0, used: new Set() };
function civicFrame(dt) {
  if (!world.stations) return;
  // people getting off a bus step away from it, then walk off along the sidewalk; people getting on walk to its door
  for (let k = game.peds.length - 1; k >= 0; k--) {
    const p = game.peds[k];
    if (p.state === 'alight') { p.t -= dt; p.vx = Math.cos(p.dir) * 24; p.vy = Math.sin(p.dir) * 24; p.x += p.vx * dt; p.y += p.vy * dt; p.anim += dt * 7; if (p.t <= 0) { p.state = 'return'; p.rt = null; } }
    else if (p.state === 'board') {
      const c = p.bus, dx = p.door[0] - p.x, dy = p.door[1] - p.y, d = Math.hypot(dx, dy);
      if (!c || c.dead || !c.doors || !game.cars.includes(c)) { p.state = 'return'; p.rt = null; p.stop = null; continue; }
      if (d < 6) { game.peds.splice(k, 1); CIVIC.boarded++; continue; }
      p.vx = dx / d * 34; p.vy = dy / d * 34; p.x += p.vx * dt; p.y += p.vy * dt; p.anim += dt * 9; p.dir = Math.atan2(dy, dx);
    }
  }
  // (online, the city's buses, people at the stops and station officers are the host's: it puts them round every player)
  if (NET.on && !NET.host) return;
  CIVT.bus -= dt; CIVT.stop -= dt; CIVT.st -= dt;
  const doBus = CIVT.bus <= 0 && CIVIC.stops.length, doStop = CIVT.stop <= 0, doSt = CIVT.st <= 0 && game.state !== 'title';
  if (doBus) CIVT.bus = 1;
  if (doStop) CIVT.stop = 0.7;
  if (doSt) CIVT.st = 0.5;
  if (doBus || doStop || doSt) for (const F of NET.on ? SYNC.foci() : [null]) { const run = () => civicSpawn(doBus, doStop, doSt, F); if (F) SYNC.withFocus(F, run); else run(); }
}
// round one player (F, or you offline): the buses, the people waiting at the stops, the police stations
function civicSpawn(doBus, doStop, doSt, F) {
  const fx = game.fx, fy = game.fy, other = !!(F && F.rp);
  // the buses: a few round you, each in a livery no other bus on the road is wearing
  if (doBus) {
    const all = carsAll().filter(c => c.bus && !c.dead), want = 4;
    const buses = NET.on ? all.filter(c => Math.abs(c.x - fx) < viewR() + 700 && Math.abs(c.y - fy) < viewR() + 700) : all;
    CIVT.used = new Set(all.map(c => c.livery));
    if (buses.length < want) {
      const R = viewR(), dMin = Math.max(650, R * 0.5), dMax = R + 700;
      // (it starts on a main road in the ring round you, out of sight, like the traffic: spawnTraffic)
      const W = world;
      for (let tries = 0; tries < 24; tries++) {
        const a = rr(0, TAU), r = rr(dMin, dMax), gx = Math.floor((fx + Math.cos(a) * r) / W.EG), gy = Math.floor((fy + Math.sin(a) * r) / W.EG);
        if (gx < 0 || gy < 0 || gx >= W.EGN || gy >= W.EGN) continue;
        const L = W.eGrid[gy * W.EGN + gx].filter(id => { const e = W.edges[id]; return e.kind === 'avenue' && !e.z && !e.oneway; });
        if (!L.length) continue;
        const e = W.edges[pick(L)], fwd = Math.random() < 0.5, s0 = W.nodes[fwd ? e.a : e.b].r + 60, s1 = e.len - W.nodes[fwd ? e.b : e.a].r - 80;
        if (s1 < s0) continue;
        const s = rr(s0, s1);
        lanePoint(e, fwd, e.lanes - 1, s, _lp);
        const dd = Math.hypot(_lp[0] - fx, _lp[1] - fy);
        if (dd < dMin || dd > dMax || onScreen(_lp[0], _lp[1], 120) || Math.abs(_lp[4]) > 0.5 || ruinDead(_lp[0], _lp[1])) continue;
        if (game.cars.some(o => Math.abs(o.x - _lp[0]) < 110 && Math.abs(o.y - _lp[1]) < 110)) continue;
        const free = BUS_LIVERIES.map((L, i) => i).filter(i => !CIVT.used.has(i) && (BUS_LIVERIES[i].type !== 'schoolbus' || Math.random() < 0.4));
        if (!free.length) break;
        const li = free[Math.floor(Math.random() * free.length)], Lv = BUS_LIVERIES[li];
        const c = new Car(Lv.type || 'bus', _lp[0], _lp[1], Math.atan2(_lp[3], _lp[2]), Lv.paint);
        c.stripe = Lv.stripe; c.livery = li; c.bus = true;
        c.ai = new BusAI(c, e, fwd, e.lanes - 1, s);
        const sp = e.speed * 0.6; c.vx = _lp[2] * sp; c.vy = _lp[3] * sp;
        game.cars.push(c); CIVT.used.add(li);
        break;
      }
    }
  }
  // people waiting at the stops near you (put there while nobody is looking)
  if (doStop) {
    const R = pedR() + 200, waiting = new Map();
    for (const p of game.peds) if (p.stop && p.state === 'busstop') waiting.set(p.stop, (waiting.get(p.stop) || 0) + 1);
    let made = 0;
    for (const st of CIVIC.stops) {
      if (made >= 3) break;
      if (Math.abs(st.x - fx) > R || Math.abs(st.y - fy) > R || (waiting.get(st) || 0) >= st.want || livingPeds() >= game.pedTarget + 10 || ruinDead(st.x, st.y)) continue;
      if (game.state === 'play' && onScreen(st.x, st.y, 40) && st.seen) continue;
      st.seen = true;
      const n = waiting.get(st) || 0, p = new Ped(clamp(Math.floor(st.x / T), 0, MAP - 1), clamp(Math.floor(st.y / T), 0, MAP - 1));
      const u = (n - 1) * 9 + rr(-2, 2);
      p.x = st.x + st.tx * u + st.rx * -rr(2, 8); p.y = st.y + st.ty * u + st.ry * -rr(2, 8);
      p.state = 'busstop'; p.stop = st; p.dir = Math.atan2(-st.ry, -st.rx) + rr(-0.5, 0.5);
      game.peds.push(p); made++;
    }
  }
  // the police stations near you: officers at the door, and the alarm if you come onto the lot while wanted (the
  // patrol cars parked there are filled in by manageWorld from world.copSlots, and the next car sent after you is
  // one of them, stationSpawn)
  if (doSt) {
    const heat = other ? F.rp.stars || 0 : game.heat;
    for (const st of world.stations) {
      const d = Math.hypot(st.x - PP.x, st.y - PP.y);
      if (d > viewR() + 600 || ruinDead(st.x, st.y)) continue; // (nobody posted at a station a nuke has wrecked)
      st.cops = st.cops.filter(p => game.peds.includes(p) && p.state !== 'down'); // (one knocked out is replaced)
      if (st.cops.length < 2 && (d > 600 || !onScreen(st.door[0], st.door[1], 30)) && heat < 1) {
        const b = st.b, fx2 = -b.sa * Math.sign(b.front[0] * -b.sa + b.front[1] * b.ca), fy2 = b.ca * Math.sign(b.front[0] * -b.sa + b.front[1] * b.ca), side = st.cops.length ? -1 : 1;
        const p = new StationCop(st.door[0] + b.ca * side * 22 - fx2 * 6, st.door[1] + b.sa * side * 22 - fy2 * 6, st, Math.atan2(fy2, fx2));
        st.cops.push(p); game.peds.push(p);
      }
      // its patrol cars in their bays (out of sight, so none appears in front of you)
      for (const sl of st.slots) if (!sl.used && !onScreen(sl.x, sl.y, 40) && !game.cars.some(o => Math.abs(o.x - sl.x) < 36 && Math.abs(o.y - sl.y) < 36)) { const c = addParked('police', sl); c.slot = sl; sl.used = true; }
      if (!other && game.heat >= 1 && (inLot(st.lot, PP.x, PP.y, 16) || d < 200)) {
        if (st.alarm < game.time) toastOnce('You drove onto a police station lot while wanted!', 6);
        st.alarm = game.time + 8;
      }
    }
  }
}
