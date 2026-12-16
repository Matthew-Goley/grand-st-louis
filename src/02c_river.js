// ---------- the rivers' water and beds (RIVER) ----------
// The Mississippi, the Missouri, the water past the coast and every lake and pond lie below the land, as real ones
// do: the water's surface is RIVER.WL under the ground, and under it the bed. Worked out once from the tile grid at
// the end of genWorld (RIVER.build): how far each water tile is from the shore (a distance transform), turned into a
// height by the bank's profile (RIVER.depthAt: down a bank BANKW wide to BANK, then gently deeper to BED), and
// stored at every tile corner (RIVER.hc). The ground's mesh is cut finer wherever there is water and its corners
// take those heights (buildTerrain, 08b_models.js), so the banks and the bed are real ground; bedAt gives the same
// height to the game (groundAt uses it: you, cars and the camera go down the bank into the water). The water itself
// is drawn over it at WL (drawWater, 08d_render.js), clear where it is shallow. What happens in it (wading,
// swimming, a car drowning) is RIVER.foot and RIVER.car.
const RIVER = {
  WL: -12,      // the water's surface, below the ground
  BANK: -20,    // how far down the bank goes before the bed levels off
  BANKW: 24,    // how wide the bank is, from the shore to BANK
  SLOPE: 0.32,  // how fast the bed deepens past the bank
  BED: -90,     // the deepest it gets (the channels)
  hc: null,     // height at each tile corner ((MAP + 1) squared), built by RIVER.build
  near: null,   // 1 for a tile with any corner below the ground (so bedAt skips the rest at once)
  built: false,
};
// the bed's height at distance d (units) inside the water from its shore
RIVER.depthAt = d => d <= 0 ? 0 : d < RIVER.BANKW ? RIVER.BANK * d / RIVER.BANKW : Math.max(RIVER.BED, RIVER.BANK - (d - RIVER.BANKW) * RIVER.SLOPE);
// works the beds out from the tile grid (the end of genWorld, once every lake, pond and river is in it); dry: a set
// of tile numbers that are not water but have water under them (a footbridge's path over a lake); keep: water
// tiles that stay full to the brim at the ground's level, stone basins and pools (Forest Park's Grand Basin and the
// Jewel Box's reflecting pools, FP.formal: the ground's shader draws their water, uPools); shallow: ponds and park
// lakes, no deeper than SHALLOW
RIVER.SHALLOW = -34;
RIVER.build = (tiles, dry, keep, shallow) => {
  const N = MAP, wet = new Uint8Array(N * N);
  for (let k = 0; k < N * N; k++) wet[k] = (tiles[k] === WATER && !(keep && keep.has(k))) || (dry && dry.has(k)) ? 1 : 0;
  // distance from each water tile to the nearest land tile, in tiles (a two-pass chamfer, 1 and 1.41)
  const INF = 1e4, d = new Float32Array(N * N);
  for (let k = 0; k < N * N; k++) d[k] = wet[k] ? INF : 0;
  const S2 = Math.SQRT2;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const k = y * N + x; if (!wet[k]) continue;
    let v = d[k];
    // (beyond the map's edge is the sea)
    if (x > 0) v = Math.min(v, d[k - 1] + 1); if (y > 0) v = Math.min(v, d[k - N] + 1);
    if (x > 0 && y > 0) v = Math.min(v, d[k - N - 1] + S2); if (x < N - 1 && y > 0) v = Math.min(v, d[k - N + 1] + S2);
    d[k] = v;
  }
  for (let y = N - 1; y >= 0; y--) for (let x = N - 1; x >= 0; x--) {
    const k = y * N + x; if (!wet[k]) continue;
    let v = d[k];
    if (x < N - 1) v = Math.min(v, d[k + 1] + 1); if (y < N - 1) v = Math.min(v, d[k + N] + 1);
    if (x < N - 1 && y < N - 1) v = Math.min(v, d[k + N + 1] + S2); if (x > 0 && y < N - 1) v = Math.min(v, d[k + N - 1] + S2);
    d[k] = v;
  }
  // each tile's height (from its middle's distance to the shore, half a tile less than from tile to tile), then each
  // corner's as the four tiles round it (beyond the map's edge: as the nearest tile inside)
  const ht = new Float32Array(N * N);
  for (let k = 0; k < N * N; k++) ht[k] = wet[k] ? RIVER.depthAt(Math.min(d[k], 60) * T - T / 2) : 0;
  if (shallow) for (const k of shallow) if (wet[k]) ht[k] = Math.max(ht[k], RIVER.SHALLOW);
  const M = N + 1, hc = new Float32Array(M * M), at = (x, y) => ht[clamp(y, 0, N - 1) * N + clamp(x, 0, N - 1)];
  for (let y = 0; y <= N; y++) for (let x = 0; x <= N; x++) hc[y * M + x] = (at(x - 1, y - 1) + at(x, y - 1) + at(x - 1, y) + at(x, y)) / 4;
  const near = new Uint8Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (hc[y * M + x] < -0.01 || hc[y * M + x + 1] < -0.01 || hc[(y + 1) * M + x] < -0.01 || hc[(y + 1) * M + x + 1] < -0.01) near[y * N + x] = 1;
  RIVER.hc = hc; RIVER.near = near; RIVER.wet = wet; RIVER.built = true;
};
// the ground's own height at x, y: 0 on land, down the bank and on the bed under water. Each tile is two triangles
// split from its top-left to its bottom-right corner, exactly as the ground's mesh is (buildTerrain)
function bedAt(x, y) {
  if (!RIVER.built) return 0;
  const tx = Math.floor(x / T), ty = Math.floor(y / T);
  if (tx < 0 || ty < 0 || tx >= MAP || ty >= MAP) return RIVER.BED;
  if (!RIVER.near[ty * MAP + tx]) return 0;
  const M = MAP + 1, H = RIVER.hc, u = x / T - tx, v = y / T - ty, k = ty * M + tx;
  const h00 = H[k], h10 = H[k + 1], h01 = H[k + M], h11 = H[k + M + 1];
  return u >= v ? h00 + (h10 - h00) * u + (h11 - h10) * v : h00 + (h11 - h01) * u + (h01 - h00) * v;
}
// how deep the water is at x, y for something at height z (0 when it is not in the water)
const waterDepth = (x, y, z) => { if (!RIVER.built || z >= RIVER.WL) return 0; const b = bedAt(x, y); return b < RIVER.WL - 0.2 ? RIVER.WL - Math.max(z, b) : 0; };

// ---------- in the water ----------
// On foot: the water slows you as it gets deeper (wading), and where it is deeper than SWIM you float with your
// chest at the surface and swim (RIVER.foot, called by playerGravity: player.swim; the clips swim and tread in
// 05b_anim.js). Falling in from a bridge or a plane, the water breaks the fall. A car: the water drags at it the
// deeper it gets, sprays as it ploughs through, and once it is over the roof the engine drowns: the car is a wreck,
// it sinks to the bed, and you swim out (RIVER.car, from Car.physics). A car or anything big falling in throws up a
// splash (RIVER.splash).
RIVER.SWIM = 13; // (how deep the water must be to float in, from the bed to the surface)
RIVER.splash = (x, y, k) => {
  if (!onScreen(x, y, 80)) return;
  const n = Math.round(10 + 22 * k);
  PZ = RIVER.WL + 1;
  for (let i = 0; i < n; i++) { const a = rr(0, TAU), s = rr(30, 150) * (0.5 + k); const q = addPart('smoke', x + rr(-8, 8), y + rr(-8, 8), Math.cos(a) * s, Math.sin(a) * s, rr(0.4, 0.9), rr(3, 7) * (0.6 + k), '#e6f2f6', false, 10, 2.5); if (q) q.vz = rr(40, 160) * k; }
  PZ = null;
  sfxSplash(x, y);
};
// the player on foot, this frame: gz the ground (bed) under you. Returns true when the water has taken over (you are
// swimming), so the ordinary gravity is skipped
RIVER.foot = (dt, gz) => {
  const P = player, deep = RIVER.WL - gz;
  // (only where there is a river under you: a highway's cut can be as low as the water, and is dry)
  if (!RIVER.built || deep <= 0 || bedAt(P.x, P.y) >= RIVER.WL - 0.2) { P.swim = false; P.wade = 0; return false; }
  // (breaking through the surface from a fall: a splash, and the water takes most of the speed)
  if (P.z > RIVER.WL - 1 && P.z + P.vz * dt <= RIVER.WL - 1 && P.vz < -60) { RIVER.splash(P.x, P.y, clamp(-P.vz / 400, 0.2, 1.4)); P.vz *= 0.2; if (deep > RIVER.SWIM) P.vz = Math.max(P.vz, -60); }
  P.wade = clamp((RIVER.WL - Math.max(P.z, gz)) / RIVER.SWIM, 0, 1);
  if (deep < RIVER.SWIM) { P.swim = false; return false; }
  // deep enough to float: sink to the floating height, or bob back up to it, then stay there
  const fz = RIVER.WL - RIVER.SWIM + 1 + Math.sin(game.time * 2.2) * 0.35;
  if (P.z > fz + 0.5 && P.vz <= 0 && !P.swim) { P.vz -= GRAV * 0.35 * dt; P.z += P.vz * dt; if (P.z > fz) return true; }
  if (!P.swim) { toastOnce('Swimming: W A S D to swim, Shift to swim faster. Climb out where the bank comes up', 4); }
  P.swim = true; P.vz = 0; P.z += (fz - P.z) * Math.min(1, dt * 4);
  return true;
};
// a car in the water this step (from Car.physics, on the ground: its bed): depth how far its wheels are under
RIVER.car = (c, depth, dt) => {
  const C = C3[c.type], roof = (C && C[1]) || 14, k = clamp(depth / roof, 0, 1);
  // (the drag grows fast with depth: past the wheels' hubs the water is a wall, and no car does more than a crawl)
  const drag = 1 - Math.min(0.9, dt * (0.8 + 12 * k * k + 3 * k));
  c.vx *= drag; c.vy *= drag; c.w *= 1 - Math.min(0.9, dt * 3 * k);
  const cap = 30 + 260 * (1 - k) * (1 - k), sp0 = Math.hypot(c.vx, c.vy);
  if (sp0 > cap) { const f = 1 - Math.min(1, dt * 4) * (1 - cap / sp0); c.vx *= f; c.vy *= f; }
  const sp = Math.hypot(c.vx, c.vy);
  if (sp > 40 && depth > 1 && !c.drowned && (c.sprayT = (c.sprayT || 0) - dt) <= 0 && onScreen(c.x, c.y, 60)) {
    c.sprayT = 0.06;
    PZ = RIVER.WL + 1;
    for (const sd of [-1, 1]) { const a = c.a + sd * 1.9, q = addPart('smoke', c.x + Math.cos(c.a) * c.len * 0.3, c.y + Math.sin(c.a) * c.len * 0.3, Math.cos(a) * sp * 0.4, Math.sin(a) * sp * 0.4, rr(0.3, 0.6), rr(3, 5), '#e6f2f6', false, 10, 2); if (q) q.vz = rr(30, 90); }
    PZ = null;
  }
  // the roof goes under: the engine drowns, the car is done for
  if (depth > roof - 1 && !c.drowned) {
    c.drowned = true; c.dead = true; c.health = 0; c.fire = 0; c.siren = false; c.ai = null; c.boosting = false; c.inBoost = false; c.deadAt = game.time - 40;
    if (onScreen(c.x, c.y, 60)) { PZ = RIVER.WL + 1; for (let i = 0; i < 14; i++) addPart('smoke', c.x + rr(-c.len / 3, c.len / 3), c.y + rr(-8, 8), rr(-12, 12), rr(-12, 12), rr(0.5, 1), rr(2, 4), '#cfe6ee', false, 6, 1.2); PZ = null; }
    if (c.player) {
      c.player = false; c.inThr = 0; c.inRev = 0; c.inSteer = 0; c.inBrake = 1; c.inHand = false;
      player.car = null; player.x = c.x + Math.sin(c.a) * (c.wid / 2 + 6); player.y = c.y - Math.cos(c.a) * (c.wid / 2 + 6); player.z = c.z; player.vx = player.vy = player.vz = 0; player.dir = c.a;
      bigBanner('Flooded', 'The water came over the roof and the engine drowned. Swim for the bank.', '#7fe3ff', 3);
    }
  }
};
// the water's surface under a plane (the ground for it, so it touches down on the water and crashes there): WL
// where there is water deep enough, else -Infinity
const waterTop = (x, y) => RIVER.built && bedAt(x, y) < RIVER.WL - 1 ? RIVER.WL : -Infinity;
