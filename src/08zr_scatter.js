// ---------- filling the open grass: woods, groves, brush, rocks ----------
// After everything else is placed (genWorld's tree stage calls fillGrass), the land still holds big flat lawns
// nobody would leave like that: leftovers between roads and ramps, the corners of big junctions, odd blocks with no
// houses. This pass finds them and fills them in, the way the land really looks:
//  - it measures, for every grass tile, how far it is to the nearest thing that is not open grass (a road, a
//    building, water, a tree's crown, a wall): its clearance, in tiles (openness, a two-pass distance transform);
//  - big open land (clearance SC.wood or more) becomes woods: oaks and pines with their crowns overlapping, as in
//    St. Charles's woods, thinned to loose groves in the city, where a solid wood would look wrong, and with an
//    open edge back from the roads;
//  - what is left that is still fairly open (SC.brush or more) gets brush: bushes in clumps, rocks, small trees;
//  - it measures again and goes round once more on what is still open, so very few big empty lawns are left.
// It leaves alone: the marked-off zones (Lambert, Busch Stadium, the Arch grounds, Forest Park), the hand-made
// downtown parks (FILL.areaAt), land under a raised road, the Creve Coeur airfield, and the spots jobs, crates and
// stunt jumps use. Its random numbers are its own, so nothing else on the map moves.
// Bushes and rocks go in world.scatter ({ x, y, k: 'bush' | 'rock', s, a, c }) and are drawn as props (no
// collisions: they are small and stand well back from the roads); trees join world.trees like any other.
const _scT = [0, 0, 0, 0, 0];
const SC = { wood: 5, grove: 3.5, brush: 2, edge: 2.2, passes: 3 };
function scatterRand(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// the clearance of every tile: 0 where it is not open grass, else the distance in tiles to the nearest that is not
function openness(W, tiles, keep) {
  const N = MAP, D = new Float32Array(N * N), BIG = 1e6;
  for (let k = 0; k < N * N; k++) D[k] = (tiles[k] === GRASS || tiles[k] === PARK) && keep[k] ? BIG : 0;
  // the crowns of the trees already there count as taken
  for (const t of W.trees) {
    const r = Math.max(0.6, (t.r || 12) * 0.85 / T), tx = Math.floor(t.x / T), ty = Math.floor(t.y / T), n = Math.ceil(r);
    for (let dy = -n; dy <= n; dy++) for (let dx = -n; dx <= n; dx++) if (dx * dx + dy * dy <= r * r) { const x = tx + dx, y = ty + dy; if (x >= 0 && y >= 0 && x < N && y < N) D[y * N + x] = 0; }
  }
  for (const s of W.scatter || []) { const x = Math.floor(s.x / T), y = Math.floor(s.y / T); if (x >= 0 && y >= 0 && x < N && y < N) D[y * N + x] = 0; }
  // a chamfer distance: forward then backward over the grid (1 across, 1.41 diagonally)
  const Q = 1.4142;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const k = y * N + x; if (!D[k]) continue;
    let v = D[k];
    if (x > 0) v = Math.min(v, D[k - 1] + 1);
    if (y > 0) { v = Math.min(v, D[k - N] + 1); if (x > 0) v = Math.min(v, D[k - N - 1] + Q); if (x < N - 1) v = Math.min(v, D[k - N + 1] + Q); }
    D[k] = x === 0 || y === 0 || x === N - 1 || y === N - 1 ? Math.min(v, 1) : v;
  }
  for (let y = N - 1; y >= 0; y--) for (let x = N - 1; x >= 0; x--) {
    const k = y * N + x; if (!D[k]) continue;
    let v = D[k];
    if (x < N - 1) v = Math.min(v, D[k + 1] + 1);
    if (y < N - 1) { v = Math.min(v, D[k + N] + 1); if (x < N - 1) v = Math.min(v, D[k + N + 1] + Q); if (x > 0) v = Math.min(v, D[k + N - 1] + Q); }
    D[k] = v;
  }
  return D;
}
// how much big open lawn is left: tiles with clearance of at least c (a lawn more than about 2c tiles across)
function openStats(D, c) { let n = 0; for (let k = 0; k < D.length; k++) if (D[k] >= c) n++; return n; }
// the pass itself; ctx carries genWorld's own tests (underDeck, airClear)
function fillGrass(W, tiles, ctx) {
  const R = scatterRand(SEED * 7 + 1234), Rr = (a, b) => a + R() * (b - a), N = MAP;
  W.scatter = W.scatter || [];
  // the tiles this pass may use at all
  const keep = new Uint8Array(N * N).fill(1);
  const zones = (W.plan && W.plan.zones) || [];
  for (const Z of zones) for (let y = Math.max(0, Math.floor(Z.y0 / T)); y <= Math.min(N - 1, Math.floor(Z.y1 / T)); y++) for (let x = Math.max(0, Math.floor(Z.x0 / T)); x <= Math.min(N - 1, Math.floor(Z.x1 / T)); x++) keep[y * N + x] = 0;
  // the spots the game's activities use: jobs, crates, stunt jumps and their run-ups, the places
  const spots = [...(W.spots || []), ...(W.pickupSpots || [])].map(p => [p.x === undefined ? p[0] : p.x, p.y === undefined ? p[1] : p.y, 70]);
  for (const r of W.ramps || []) spots.push([r.x, r.y, 420]);
  for (const k of ['hospitals', 'polices']) for (const p of (W.places && W.places[k]) || []) spots.push([p.x, p.y, 90]);
  for (const [sx, sy, sr] of spots) { const n = Math.ceil(sr / T), tx = Math.floor(sx / T), ty = Math.floor(sy / T); for (let dy = -n; dy <= n; dy++) for (let dx = -n; dx <= n; dx++) { const x = tx + dx, y = ty + dy; if (x >= 0 && y >= 0 && x < N && y < N) keep[y * N + x] = 0; } }
  // low: only brush and rocks go there (they may stand under an airfield's climb-out, where no tree may)
  const ok = (x, y, r, low) => {
    const k = Math.floor(y / T) * N + Math.floor(x / T);
    if (!keep[k]) return false;
    if (typeof FILL !== 'undefined' && FILL.areaAt && FILL.areaAt(x, y)) return false;
    if (ctx.underDeck(x, y, r) || (!low && ctx.airClear(x, y))) return false;
    return true;
  };
  const addTree = tr => {
    W.trees.push(tr);
    const key = Math.floor(tr.y / T) * N + Math.floor(tr.x / T);
    let a = W.tGrid.get(key); if (!a) { a = []; W.tGrid.set(key, a); } a.push(tr);
  };
  const LEAF = [[118, 170, 88], [96, 150, 74], [134, 160, 82], [88, 128, 70], [146, 172, 96], [120, 140, 70]];
  const stats = { before: 0, after: 0, trees: 0, bushes: 0, rocks: 0, small: 0 };
  let D = openness(W, tiles, keep);
  stats.before = openStats(D, SC.wood);
  // first, the belts of trees along the highways and their ramps that St. Louis's interstates run between: two or
  // three staggered rows back from the shoulder on the grass, oaks and pines with bushes under them
  stats.belt = 0;
  for (const e of W.edges) {
    if (e.kind !== 'carriage' && e.kind !== 'ramp') continue;
    for (let s = 0; s < e.len; s += 38) {
      edgeSample(e, s, _scT);
      if (Math.abs(_scT[4]) > 3) continue; // (not beside a raised or sunken stretch)
      for (const sd of [1, -1]) for (let row = 0; row < 3; row++) {
        if (R() < 0.3) continue;
        const o = e.w / 2 + 62 + row * 42 + Rr(-10, 10), x = _scT[0] - _scT[3] * o * sd + Rr(-12, 12), y = _scT[1] + _scT[2] * o * sd + Rr(-12, 12);
        const tk = Math.floor(y / T) * N + Math.floor(x / T);
        if (tk < 0 || tk >= N * N || D[tk] < 1.6 || !ok(x, y, 30)) continue;
        const pine = R() < 0.3, r = pine ? Rr(15, 21) : Rr(18, 28);
        if (D[tk] < r / T + 0.4) continue;
        addTree(pine ? { x, y, r, h: Rr(90, 130), v: 7, kind: 'pine', tr: 6 } : { x, y, r, h: r * Rr(2.1, 2.5), v: R() < 0.25 ? 4 + Math.floor(R() * 3) : Math.floor(R() * 4), kind: 'oak', tr: 9 });
        D[tk] = 0; stats.belt++;
        if (R() < 0.3) { W.scatter.push({ x: x + Rr(-20, 20), y: y + Rr(-20, 20), k: 'bush', s: Rr(0.7, 1.2), a: R() * TAU, c: LEAF[Math.floor(R() * LEAF.length)] }); stats.bushes++; }
      }
    }
  }
  D = openness(W, tiles, keep);
  W.openBefore = { wood: openStats(D, SC.wood), grove: openStats(D, SC.grove), brush: openStats(D, SC.brush + 1) };
  for (let pass = 0; pass < SC.passes; pass++) {
    // visit the tiles in a jittered grid; what each gets depends on how open it is and what the land around is
    const step = pass === 0 ? 1 : 2;
    for (let ty = 2; ty < N - 2; ty += step) for (let tx = 2; tx < N - 2; tx += step) {
      const k = ty * N + tx, c = D[k];
      if (c < SC.brush) continue;
      const x = (tx + R()) * T, y = (ty + R()) * T;
      const st = W.styleAt(x, y) || (W.blockStyleAt && W.blockStyleAt(x, y)) || '';
      const city = st === 'downtown' || st === 'midrise' || st === 'oldtown' || st === 'commercial' || st === 'industrial';
      if (c >= SC.wood) {
        // deep in a big open piece: woods (St. Charles's density), or a loose grove in the city
        const want = city ? 0.085 : 0.33;
        if (R() > want) continue;
        const r0 = Rr(1, 1.4) * T;
        if (!ok(x, y, r0)) {
          // (under an airfield's climb-out: meadow brush and rocks instead of a wood)
          if (ok(x, y, 12, true) && R() < 0.45) { W.scatter.push(R() < 0.8 ? { x, y, k: 'bush', s: Rr(0.6, 1.1), a: R() * TAU, c: LEAF[Math.floor(R() * LEAF.length)] } : { x, y, k: 'rock', s: Rr(0.6, 1.4), a: R() * TAU, c: null }); stats.bushes++; }
          continue;
        }
        const pine = R() < (city ? 0.12 : 0.3), r = pine ? Rr(16, 24) : Rr(22, 36);
        if (c - r / T < SC.edge) continue; // (its crown stays back from the edge of the open piece)
        addTree({ x, y, r, h: pine ? Rr(95, 140) : r * Rr(2.1, 2.6), v: pine ? 7 : R() < 0.25 ? 4 + Math.floor(R() * 3) : Math.floor(R() * 4), kind: pine ? 'pine' : 'oak', tr: pine ? 6 : 9 });
        stats.trees++;
        // the floor of a wood: a bush or two at the foot
        if (R() < 0.35) { const a = R() * TAU, d = Rr(r * 0.6, r * 1.1), bx = x + Math.cos(a) * d, by = y + Math.sin(a) * d; if (ok(bx, by, 10)) { W.scatter.push({ x: bx, y: by, k: 'bush', s: Rr(0.7, 1.3), a: R() * TAU, c: LEAF[Math.floor(R() * LEAF.length)] }); stats.bushes++; } }
      } else if (c >= SC.grove) {
        // a middling piece: a few shade trees with brush round them
        if (R() > (city ? 0.12 : 0.3)) continue;
        if (!ok(x, y, 30)) continue;
        const big = R() < 0.55, pine = big && R() < 0.25, r = big ? (pine ? Rr(15, 21) : Rr(20, 30)) : Rr(10, 15);
        if (c - r / T < 1.2) continue;
        if (big) addTree(pine ? { x, y, r, h: Rr(90, 130), v: 7, kind: 'pine', tr: 6 } : { x, y, r, h: r * Rr(2.1, 2.5), v: Math.floor(R() * 4), kind: 'oak', tr: 9 });
        else addTree({ x, y, r, v: Math.floor(R() * 4), h: Rr(26, 36) });
        stats[big ? 'trees' : 'small']++;
        for (let j = Math.floor(Rr(1, 4)); j > 0; j--) { const a = R() * TAU, d = Rr(r, r + 30), bx = x + Math.cos(a) * d, by = y + Math.sin(a) * d; if (ok(bx, by, 10) && D[Math.floor(by / T) * N + Math.floor(bx / T)] >= SC.brush) { W.scatter.push({ x: bx, y: by, k: 'bush', s: Rr(0.6, 1.2), a: R() * TAU, c: LEAF[Math.floor(R() * LEAF.length)] }); stats.bushes++; } }
      } else {
        // a smaller open piece, as by a junction: brush, a few rocks, a small tree now and then
        const p = R();
        if (p > 0.22) continue;
        const lowOnly = !ok(x, y, 12);
        if (lowOnly && !ok(x, y, 12, true)) continue;
        if (lowOnly && p >= 0.12) continue; // (no small tree where only brush may go)
        if (p < 0.09) {
          // a clump of bushes
          for (let j = Math.floor(Rr(2, 5)); j > 0; j--) { const bx = x + Rr(-16, 16), by = y + Rr(-16, 16); if (D[Math.floor(by / T) * N + Math.floor(bx / T)] >= SC.brush) { W.scatter.push({ x: bx, y: by, k: 'bush', s: Rr(0.55, 1.1), a: R() * TAU, c: LEAF[Math.floor(R() * LEAF.length)] }); stats.bushes++; } }
        } else if (p < 0.12) {
          // rocks, in twos and threes
          for (let j = Math.floor(Rr(1, 4)); j > 0; j--) { const bx = x + Rr(-10, 10), by = y + Rr(-10, 10); W.scatter.push({ x: bx, y: by, k: 'rock', s: Rr(0.5, 1.4), a: R() * TAU, c: null }); stats.rocks++; }
        } else if (c >= SC.brush + 0.5) { addTree({ x, y, r: Rr(9, 13), v: Math.floor(R() * 4), h: Rr(24, 32) }); stats.small++; }
      }
    }
    D = openness(W, tiles, keep);
  }
  stats.after = openStats(D, SC.wood);
  W.openAfter = { wood: openStats(D, SC.wood), grove: openStats(D, SC.grove), brush: openStats(D, SC.brush + 1) };
  W.scatterStats = stats;
  return stats;
}

// the models: a bush (a clump of leafy balls, tinted per bush like the trees' leaves, swaying a little) and a rock
// (a lumpy grey stone). Reference size: a bush about 22 across and 14 high, a rock about 14 across.
function buildBushMesh(inst) {
  const mb = new MeshB(300); mb.inst = inst;
  const A = [0, 0, 0.25, 0];
  mb.ball(0, 6, 0, 11, 8, 11, [190, 190, 190], 14, A, 0.3);
  for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + 0.4, r = 7 + (k % 2) * 2; mb.ball(Math.cos(a) * r, 5 + (k % 3), Math.sin(a) * r, 7 + (k % 2) * 2, 6, 7 + (k % 2) * 2, k % 2 ? [225, 225, 225] : [170, 170, 170], 14, A, 0.3); }
  mb.ball(1, 11, -1, 7, 5, 7, [255, 255, 255], 14, A, 0.25);
  return mb.upload();
}
function buildRockMesh(inst) {
  const mb = new MeshB(200); mb.inst = inst;
  mb.ball(0, 2.5, 0, 7.5, 5.5, 6, [128, 124, 116], 0, null, 0.35);
  mb.ball(4.5, 1.5, 3, 4, 3.2, 3.6, [112, 108, 100], 0, null, 0.35);
  mb.ball(-4, 1.2, -2.5, 3.2, 2.6, 3, [138, 134, 126], 0, null, 0.35);
  return mb.upload();
}
