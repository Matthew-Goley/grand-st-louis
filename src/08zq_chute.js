// ---------- the parachute ----------
// Jump out of any plane in flight (E in the air) and you fall; Space opens your parachute once you are a little
// way clear of the ground (CHUTE.min up). Under it you sink slowly (CHUTE.sink), glide forward along the way you
// face (CHUTE.glide; W speeds it up, S slows it and steepens the drop less), and A and D turn you; touching down
// under it does no harm. It closes on landing (or if you land in the water). The canopy is a ram-air "square"
// chute: a curved wing of cells in alternating colours, with its lines down to your harness, drawn over the player
// (drawChute, called with the vehicles in 08d_render.js) and opening out over half a second.
const CHUTE = { min: 60, sink: 52, glide: 105, fast: 150, slow: 60, turn: 1.25, open: 0.55 };
// true while falling free with room to open (for the hint and for Space)
function chuteCan() {
  if (player.car || player.plane || player.chute || game.fade) return false;
  const gz = groundAt(player.x, player.y, player.z + 2);
  return player.z - gz > CHUTE.min && player.vz < -20;
}
// called from playerGravity (05_actors.js) every frame on foot: opening, sinking and closing. Returns true when
// it has moved the player itself (so the usual gravity is skipped)
function chuteGravity(dt, jump) {
  const gz = groundAt(player.x, player.y, player.z + 2);
  if (!player.chute) {
    if (jump && chuteCan()) { player.chute = 1; player.chuteT = 0; player.chuteTurn = 0; sfxThud(0.5, player.x, player.y); toast('Parachute open: A and D steer, W and S speed', 3); }
    else if (chuteCan() && player.z - gz > 180) toastOnce('Space opens your parachute', 6);
    if (!player.chute) return false;
  }
  player.chuteT += dt;
  // the canopy fills: the fall is braked hard as it opens, then settles to a steady sink
  const want = -CHUTE.sink * (keys.KeyS ? 0.8 : keys.KeyW ? 1.25 : 1);
  player.vz += (want - player.vz) * Math.min(1, dt * (player.chuteT < CHUTE.open ? 5 : 2.5));
  player.z += player.vz * dt;
  if (player.z <= gz) {
    player.z = gz; player.vz = 0; player.chute = 0; player.down = 0;
    toast('Landed', 1.5); sfxThud(0.3, player.x, player.y);
  }
  return true;
}
// called from updatePlayerFoot while the chute is open: the glide and the turns (in place of walking)
function chuteMove(dt) {
  const turn = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
  player.chuteTurn += (turn - player.chuteTurn) * Math.min(1, dt * 4);
  player.dir += player.chuteTurn * CHUTE.turn * dt;
  const sp = keys.KeyW || keys.ArrowUp ? CHUTE.fast : keys.KeyS || keys.ArrowDown ? CHUTE.slow : CHUTE.glide;
  const k = Math.min(1, dt * 1.5);
  player.vx = lerp(player.vx, Math.cos(player.dir) * sp, k); player.vy = lerp(player.vy, Math.sin(player.dir) * sp, k);
  moveBody(player, player.vx * dt, player.vy * dt, 6);
}

// the canopy's model: in its own frame x forward, y up, z to the right, the harness at the origin
function buildChuteMesh() {
  const mb = new MeshB(4000), N = 14, SPAN = 74, CH = 26, Y0 = 58;
  const COLS = [[232, 92, 30], [246, 242, 232], [36, 70, 140]];
  // a point on the canopy: across u (-1 to 1), along v (0 at the trailing edge, 1 at the nose), on the top or
  // bottom skin. The wing arcs gently down at its tips and is thick at the front like a real wing
  const P = (u, v, top) => {
    const ang = u * 0.55, R = 70, x = -CH / 2 + v * CH;
    const th = (top ? 1 : -0.35) * 3.6 * Math.sin(Math.PI * Math.min(1, v * 1.15)) * (1 - 0.25 * Math.abs(u));
    const r = R + th;
    return [x, Y0 - R + r * Math.cos(ang), r * Math.sin(ang) * SPAN / (2 * R * Math.sin(0.55))];
  };
  const NV = 6;
  for (let i = 0; i < N; i++) {
    const u0 = -1 + 2 * i / N, u1 = -1 + 2 * (i + 1) / N, c = COLS[i % 3];
    for (let j = 0; j < NV; j++) {
      const v0 = j / NV, v1 = (j + 1) / NV;
      // top skin (facing up and out), bottom skin (facing down), both drawn from their outside
      mb.quad(P(u0, v0, 1), P(u0, v1, 1), P(u1, v1, 1), P(u1, v0, 1), c, 0);
      mb.quad(P(u0, v0, 0), P(u1, v0, 0), P(u1, v1, 0), P(u0, v1, 0), c.map(q => q * 0.78), 0);
    }
    // the rib between this cell and the next, and the open cell mouth at the nose (dark inside)
    const rib = [];
    for (let j = 0; j <= NV; j++) rib.push([P(u1, j / NV, 1), P(u1, j / NV, 0)]);
    for (let j = 0; j < NV; j++) { mb.quad(rib[j][0], rib[j][1], rib[j + 1][1], rib[j + 1][0], c.map(q => q * 0.7), 0); mb.quad(rib[j][0], rib[j + 1][0], rib[j + 1][1], rib[j][1], c.map(q => q * 0.7), 0); }
    mb.quad(P(u0, 1, 1), P(u1, 1, 1), P(u1, 1, 0), P(u0, 1, 0), [40, 30, 28], 0);
  }
  // the end ribs closing the wing tips
  for (const u of [-1]) for (let j = 0; j < NV; j++) { const a = P(u, j / NV, 1), b = P(u, (j + 1) / NV, 1), c2 = P(u, (j + 1) / NV, 0), d = P(u, j / NV, 0); mb.quad(a, d, c2, b, COLS[0].map(q => q * 0.7), 0); mb.quad(a, b, c2, d, COLS[0].map(q => q * 0.7), 0); }
  // the lines: from points under the canopy down to the two risers at the shoulders, as thin crossed ribbons
  const line = (A, B, w) => {
    const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], L = Math.hypot(...d) || 1;
    for (const s of [[w, 0, 0], [0, 0, w]]) {
      const a = [A[0] - s[0], A[1], A[2] - s[2]], b = [A[0] + s[0], A[1], A[2] + s[2]], c = [B[0] + s[0], B[1], B[2] + s[2]], e = [B[0] - s[0], B[1], B[2] - s[2]];
      mb.quad(a, b, c, e, [205, 205, 200], 0); mb.quad(a, e, c, b, [205, 205, 200], 0);
    }
    return L;
  };
  for (let i = 0; i <= N; i += 2) for (const v of [0.15, 0.55, 0.9]) {
    const u = -1 + 2 * i / N, q = P(u, v, 0), side = u < 0 ? -1 : 1;
    line(q, [v > 0.5 ? 1.2 : -0.8, 15, side * 3.2], 0.22);
  }
  // the risers, the harness straps down to the hips, and the toggles in the hands
  for (const sd of [-1, 1]) { line([0.2, 15, sd * 3.2], [0.2, 12.6, sd * 3.6], 0.35); mb.box(-0.6, 10.5, sd * 3.6 - 0.5, 0.8, 11.4, sd * 3.6 + 0.5, [30, 30, 32], 0); }
  return mb.upload();
}
const _chM = new Float32Array(16), _chS = new Float32Array(16), _chO = new Float32Array(16);
function drawChute(M) {
  if (!player.chute || player.car || player.plane) return;
  if (!MESH.chute) MESH.chute = buildChuteMesh();
  const u = M.u, o = clamp(player.chuteT / CHUTE.open, 0.05, 1), oe = 1 - Math.pow(1 - o, 3);
  // swinging a little under the canopy as it turns, and leaning into the turn
  const roll = -player.chuteTurn * 0.28 + Math.sin(game.time * 1.7) * 0.03, pitch = Math.sin(game.time * 1.3) * 0.03;
  M4.model(_chM, player.x, player.z, player.y, player.dir, pitch, roll);
  // opening: the wing unfurls sideways and up out of the pack on your back
  _chS.fill(0); _chS[0] = 0.4 + 0.6 * oe; _chS[5] = 0.25 + 0.75 * oe; _chS[10] = 0.1 + 0.9 * oe; _chS[15] = 1;
  M4.mul(_chO, _chM, _chS);
  gl.uniformMatrix4fv(u.uModel, false, _chO);
  const cull = gl.isEnabled(gl.CULL_FACE); gl.disable(gl.CULL_FACE);
  gl.bindVertexArray(MESH.chute.vao); gl.drawElements(gl.TRIANGLES, MESH.chute.count, gl.UNSIGNED_INT, 0);
  if (cull) gl.enable(gl.CULL_FACE);
}
