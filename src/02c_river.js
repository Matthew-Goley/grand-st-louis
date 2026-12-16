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
// of tile numbers that are not water but have water under them (a footbridge's path over a lake)
RIVER.build = (tiles, dry) => {
  const N = MAP, wet = new Uint8Array(N * N);
  for (let k = 0; k < N * N; k++) wet[k] = tiles[k] === WATER || (dry && dry.has(k)) ? 1 : 0;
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
