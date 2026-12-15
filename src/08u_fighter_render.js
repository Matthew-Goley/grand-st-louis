// ---------- drawing the F/A-18: the jet, what hangs under it, the afterburner, its weapons in flight, the cockpit ----------
// The models come from 08t_fighter.js (buildFighterMesh, buildFighterFlame, buildFighterStores, buildCockpitMesh).
// Until they exist, or if one fails to build, plain stand-ins are drawn instead so the game still works.
function fjMeshes() {
  const make = (name, fn, fallback) => {
    try { if (typeof fn === 'function') return fn(); } catch (e) { console.warn('Fighter model ' + name + ' failed: ' + e); }
    return fallback();
  };
  MESH.fighter = make('jet', typeof buildFighterMesh === 'function' ? () => buildFighterMesh(true) : null, () => fjStandIn(true));
  MESH.fighterUp = make('jet, wheels up', typeof buildFighterMesh === 'function' ? () => buildFighterMesh(false) : null, () => fjStandIn(false));
  MESH.fflame = make('flame', typeof buildFighterFlame === 'function' ? buildFighterFlame : null, () => null);
  MESH.fstore = make('stores', typeof buildFighterStores === 'function' ? buildFighterStores : null, fjStandInStores);
  MESH.cockpit = make('cockpit', typeof buildCockpitMesh === 'function' ? buildCockpitMesh : null, fjStandInCockpit);
}
// the stand-ins: a grey dart with two fins, simple stores, a dark panel and a canopy frame
function fjStandIn(gear) {
  const mb = new MeshB(900), G = [140, 150, 160], D = [40, 44, 50], WIN = [50, 70, 90];
  mb.box(-86, 8, -8, 60, 22, 8, G, 4);
  mb.hull([[60, 10, -6], [60, 20, -6], [60, 20, 6], [60, 10, 6]], [[88, 14, -1], [88, 16, -1], [88, 16, 1], [88, 14, 1]], [G, G, G, G, G], [4, 4, 4, 4, 4]);
  mb.box(20, 22, -4, 50, 27, 4, WIN, 3);
  mb.hull([[10, 13, -8], [-40, 13, -8], [-40, 15, -8], [10, 15, -8]], [[-20, 13, -62], [-38, 13, -62], [-38, 15, -62], [-20, 15, -62]], [G, G, G, G, G], [4, 4, 4, 4, 4]);
  mb.hull([[10, 13, 8], [-40, 13, 8], [-40, 15, 8], [10, 15, 8]], [[-20, 13, 62], [-38, 13, 62], [-38, 15, 62], [-20, 15, 62]], [G, G, G, G, G], [4, 4, 4, 4, 4]);
  for (const z of [-1, 1]) { mb.box(-80, 20, z * 7 - 1, -60, 44, z * 7 + 1, G, 4); mb.box(-86, 12, z > 0 ? 6 : -26, -66, 14, z > 0 ? 26 : -6, G, 4); }
  if (gear) { for (const z of [-1, 1]) mb.cyl(-14, 4, z * 14 - 2, 4, 4, 'z', 8, D, 0, true); mb.cyl(56, 4, -1.5, 3.5, 3, 'z', 8, D, 0, true); mb.box(55, 4, -0.5, 57, 10, 0.5, D, 0); }
  return mb.upload();
}
function fjStandInStores() {
  const one = (len, r, y, col) => { const mb = new MeshB(200); mb.box(-len / 2, y - r, -r, len / 2, y + r, r, col, 0); mb.box(len / 2, y - r * 0.6, -r * 0.6, len / 2 + r * 2, y + r * 0.6, r * 0.6, col, 0); return mb.upload(); };
  return { bomb: one(34, 3.4, -5, [80, 90, 60]), pod: one(30, 4, -5, [200, 205, 210]), rocket: one(14, 1, 0, [220, 220, 215]), aim9: one(30, 1.3, -2, [235, 235, 230]), nuke: one(40, 3.2, -5, [178, 182, 184]) };
}
function fjStandInCockpit() {
  const mb = new MeshB(400), P = [34, 36, 40], F = [70, 74, 80], e = fjEyeB();
  const x = e[0] + 13, y = e[1];
  mb.box(x, y - 14, -13, x + 4, y - 4, 13, P, 0);          // the instrument panel
  mb.box(x - 2, y - 4, -14, x + 10, y - 2.5, 14, P, 0);     // the glare shield over it
  for (const z of [-1, 1]) mb.box(x + 6, y - 3, z * 6 - 0.4, x + 7, y + 6, z * 6 + 0.4, F, 0); // the HUD's frame
  for (const z of [-1, 1]) mb.box(x - 26, y - 9, z * 14 - 1, x + 2, y - 7, z * 14 + 1, F, 0); // the cockpit's sills
  mb.box(x - 4, y + 10, -13, x - 2, y + 12, 13, F, 0);      // the canopy bow
  return mb.upload();
}
// where the afterburner nozzles are on the model (x is how far back the flame starts)
const fjNozzles = () => (typeof FIGHTER_NOZZLES !== 'undefined' && FIGHTER_NOZZLES) || [[-86, 13, -6], [-86, 13, 6]];
const _fjMB = new Float32Array(16), _fjMT = new Float32Array(16), _fjMS = new Float32Array(16);
function fjTranslate(m, x, y, z, sx, sy, sz) { m.fill(0); m[0] = sx || 1; m[5] = sy || 1; m[10] = sz || 1; m[12] = x; m[13] = y; m[14] = z; m[15] = 1; return m; }
const _fjN = [0, 0, 0];
// the model's own numbers (08t_fighter.js): the Navy greys, and where the afterburner plume starts
const fjF18 = () => (typeof STL_F18 !== 'undefined' ? STL_F18 : null);
function fjPaint(u, p) {
  const F = fjF18();
  if (F && F.paint) { gl.uniform3fv(u.uPaint, F.paint); if (F.stripe) gl.uniform3fv(u.uStripe, F.stripe); else gl.uniform3f(u.uStripe, 0.66, 0.69, 0.72); return; }
  if (p._col !== p.color) { p._col = p.color; p._rgb = colOf(p.color); }
  gl.uniform3fv(u.uPaint, p._rgb); gl.uniform3f(u.uStripe, 0.62, 0.66, 0.7);
}
function drawFighters(M) {
  const u = M.u, E = cam3.eye, far = cam3.fogE + 400, ck = fjCockpit();
  for (const p of game.planes || []) {
    if (p.type !== 'fighter') continue;
    const dx = p.x - E[0], dz = p.y - E[2];
    if (dx * dx + dz * dz > far * far) continue;
    if (ck && p === player.plane) continue; // (from the cockpit only the cockpit is drawn, last, by drawCockpit)
    M4.model(_fjMB, p.x, p.z, p.y, p.a, p.pitch, p.roll);
    gl.uniformMatrix4fv(u.uModel, false, _fjMB); fjPaint(u, p);
    gl.uniform1f(u.uWreck, p.dead ? 1 : 0); gl.uniform1f(u.uRotor, 0);
    gl.uniform1f(u.uDmg, !p.dead && p.hp < p.T.hp * 0.6 ? (0.6 - p.hp / p.T.hp) * 0.7 : 0);
    const mesh = p.gear > 0.5 ? MESH.fighter : MESH.fighterUp;
    gl.bindVertexArray(mesh.vao); gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_INT, 0);
    gl.uniform1f(u.uDmg, 0);
    if (p.dead) continue;
    // what hangs under it: only the stores still loaded (the rocket pods stay on, empty or not)
    for (const s of p.st || []) {
      if (s.n <= 0 && s.type !== 'pod') continue;
      const m = MESH.fstore[s.type];
      if (!m) continue;
      M4.mul(_fjMT, _fjMB, fjTranslate(_fjMS, s.x, s.y, s.z));
      gl.uniformMatrix4fv(u.uModel, false, _fjMT); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0);
    }
    // the engines' glow, and in afterburner the flame, stretched longer the harder it burns
    const A = fjAxes(p), hot = p.spool * 0.35 + p.ab;
    for (const nz of fjNozzles()) {
      fjPoint(p, nz, _fjN, A);
      // (the nozzle's hot glow; in afterburner the plume shader draws the flame and its core, so this stays small)
      if (hot > 0.05) R3.sd.add(0, _fjN[0] - A.F[0] * 2, _fjN[2] - A.F[2] * 2, _fjN[1] - A.F[1] * 2, 0, 0, 0, 0, 6 + p.ab * 2, 6 + p.ab * 2, 1, 0.55 + 0.25 * p.ab, 0.3 + 0.3 * p.ab, Math.min(1, hot) * (1 - p.ab * 0.5), UV.flare);
    }
    if (p.ab > 0.02) {
      // the afterburner plumes (FS_AB in 08_gl.js), queued here and drawn after everything solid by drawAfterburners:
      // each leaves its nozzle backward along the jet, longer the harder it burns, with a little flutter
      const L = (62 + 48 * p.ab) * (1 + Math.sin(game.time * 31 + p.x) * 0.03), R = 3.1 * (0.85 + 0.15 * p.ab);
      for (const nz of fjNozzles()) {
        fjPoint(p, nz, _fjN, A);
        const ex = E[0] - _fjN[0], ey = E[1] - _fjN[2], ez = E[2] - _fjN[1], el = Math.hypot(ex, ey, ez) || 1;
        // looking straight up the tailpipe the strip is edge on: a bright disc of the burner's heart stands in
        const al = Math.abs(-A.F[0] * ex / el - A.F[2] * ey / el - A.F[1] * ez / el), endOn = clamp((al - 0.8) / 0.18, 0, 1);
        R3.sab.add(0, _fjN[0], _fjN[2], _fjN[1], -A.F[0] * L, -A.F[2] * L, -A.F[1] * L, 0, R, p.ab, 0, 0, 0, 0, UV.flare);
        const S = R3.sab.d, o = (R3.sab.n - 1) * 20; S[o + 10] = nz[2] > 0 ? 0.37 : 0.71; S[o + 11] = endOn * 0.85;
        if (endOn > 0) R3.sd.add(0, _fjN[0] - A.F[0] * 3, _fjN[2] - A.F[2] * 3, _fjN[1] - A.F[1] * 3, 0, 0, 0, 0, R * (3 + endOn * 2), R * (3 + endOn * 2), 1, 0.7, 0.35, endOn * p.ab, UV.flare);
      }
    }
  }
  gl.uniform1f(u.uWreck, 0);
  // weapons in flight, each pointed the way it is going; rockets and missiles trail a bright motor
  const draw = (o, m, glow) => {
    const sp = Math.hypot(o.vx, o.vy, o.vz) || 1, ddx = o.x - E[0], ddz = o.y - E[2];
    if (ddx * ddx + ddz * ddz > far * far || !m) return;
    M4.model(_fjMT, o.x, o.z, o.y, Math.atan2(o.vy, o.vx), Math.asin(clamp(o.vz / sp, -1, 1)), 0);
    gl.uniformMatrix4fv(u.uModel, false, _fjMT); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0);
    if (glow) R3.sd.add(0, o.x - o.vx / sp * 9, o.z - o.vz / sp * 9, o.y - o.vy / sp * 9, 0, 0, 0, 0, glow, glow, 1, 0.78, 0.45, 1, UV.flare);
  };
  // (the B61 falls with the bombs, FJ_W's secret fifth weapon: drawn with its own model)
  for (const b of FJ.bombs) draw(b, b.W && b.W.k === 'nuke' ? MESH.fstore.nuke || MESH.fstore.bomb : MESH.fstore.bomb, 0);
  for (const r of FJ.rockets) draw(r, MESH.fstore.rocket, r.t < r.W.burn ? 9 : 0);
  for (const m of FJ.msl) draw(m, MESH.fstore.aim9, m.t < m.W.burn ? 12 : 0);
}
// the afterburner plumes queued by drawFighters, drawn adding light over the finished scene (before the sprites)
function drawAfterburners() {
  const S = R3.sab;
  if (!S || !S.n) return;
  const P = R3.prog.ab, u = P.u, C = cam3;
  gl.useProgram(P.p);
  gl.uniformMatrix4fv(u.uVP, false, C.vp); gl.uniform3f(u.uEye, C.eye[0], C.eye[1], C.eye[2]);
  gl.uniform1f(u.uTime, game.time); gl.uniform2f(u.uFog, C.fogS, C.fogE);
  gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
  S.draw();
  gl.depthMask(true); gl.disable(gl.BLEND);
}
// the cockpit, from the pilot's seat: the world is finished, so the depth is cleared and the cockpit drawn over it
// with a camera whose near limit is tiny (nothing outside can poke through the canopy frame or the panel)
const _fjCP = new Float32Array(16), _fjCVP = new Float32Array(16);
function drawCockpit() {
  if (!fjCockpit() || !MESH.cockpit) return;
  const p = player.plane, C = cam3, M = R3.prog.mesh;
  gl.clear(gl.DEPTH_BUFFER_BIT);
  M4.persp(_fjCP, C.fov, Math.max(1, view.w) / Math.max(1, view.h), 0.25, 400); M4.mul(_fjCVP, _fjCP, C.view);
  gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
  setCommon(M, _fjCVP);
  gl.bindTexture(gl.TEXTURE_2D, R3.signs);
  M4.model(_fjMB, p.x, p.z, p.y, p.a, p.pitch, p.roll);
  gl.uniformMatrix4fv(M.u.uModel, false, _fjMB); fjPaint(M.u, p);
  gl.bindVertexArray(MESH.cockpit.vao); gl.drawElements(gl.TRIANGLES, MESH.cockpit.count, gl.UNSIGNED_INT, 0);
  gl.enable(gl.CULL_FACE);
}
