// ---------- drawing the AC-130J: the aircraft, its bombs on the wing racks, its shells, missiles and bombs in flight ----------
// The models come from 08ta_ac130.js (buildGunshipMesh, buildGunshipStores). If one fails to build, plain stand-ins
// are drawn instead so the game still works.
function gsMeshes() {
  const make = (name, fn, fallback) => {
    try { if (typeof fn === 'function') return fn(); } catch (e) { console.warn('Gunship model ' + name + ' failed: ' + e); }
    return fallback();
  };
  MESH.gunship = make('aircraft', typeof buildGunshipMesh === 'function' ? () => buildGunshipMesh(true) : null, () => gsStandIn(true));
  MESH.gunshipUp = make('aircraft, wheels up', typeof buildGunshipMesh === 'function' ? () => buildGunshipMesh(false) : null, () => gsStandIn(false));
  MESH.gstore = make('stores', typeof buildGunshipStores === 'function' ? buildGunshipStores : null, gsStandInStores);
}
// the stand-in: a grey C-130 in boxes, high wing, four engines with propellers that turn (part kind 4 about each hub)
function gsStandIn(gear) {
  const mb = new MeshB(3000), G = [93, 97, 102], D = [40, 42, 46], WIN = [30, 36, 44];
  mb.box(-110, 14, -20, 110, 52, 20, G, 4);                                     // the fuselage
  mb.hull([[110, 14, -20], [110, 52, -20], [110, 52, 20], [110, 14, 20]], [[128, 22, -9], [128, 42, -9], [128, 42, 9], [128, 22, 9]], [G, G, G, G, G], [4, 4, 4, 4, 4]);
  mb.box(104, 40, -14, 120, 48, 14, WIN, 3);                                    // the flight deck windows
  mb.hull([[-110, 30, -20], [-110, 52, -20], [-110, 52, 20], [-110, 30, 20]], [[-130, 46, -6], [-130, 54, -6], [-130, 54, 6], [-130, 46, 6]], [G, G, G, G, G], [4, 4, 4, 4, 4]);
  mb.box(10, 54, -169, 40, 58, 169, G, 4);                                      // the wing
  mb.box(-130, 52, -2.5, -100, 100, 2.5, G, 4);                                 // the fin
  mb.box(-132, 52, -60, -112, 55, 60, G, 4);                                    // the tailplane
  for (const [x, y, z] of gsProps()) {
    mb.box(x - 40, y - 8, z - 7, x - 2, y + 6, z + 7, G, 4);                    // the nacelle
    mb.cyl(x, y, z, 3.5, 6, 'x', 8, D, 0, true, 4, [x, y, z]);                  // the spinner, turning (kind 4)
    for (let k = 0; k < 6; k++) {
      // a blade: a thin flat strip out from the hub, both faces, turning with the spinner
      const an = k / 6 * TAU, cy = Math.cos(an), sz = Math.sin(an), w = 2.2, A = [x, y, z, 0];
      const p0 = [x + 2, y - sz * w, z + cy * w], p1 = [x + 2, y + sz * w, z - cy * w], p2 = [x + 2, y + cy * 22 + sz * w, z + sz * 22 - cy * w], p3 = [x + 2, y + cy * 22 - sz * w, z + sz * 22 + cy * w];
      mb.quad(p0, p3, p2, p1, D, 0, A, null, 4); mb.quad(p0, p1, p2, p3, D, 0, A, null, 4);
    }
  }
  mb.box(-40, 10, -26, 20, 26, -20, G, 4); mb.box(-40, 10, 20, 20, 26, 26, G, 4); // the gear sponsons
  for (const [g, m] of [['gun', [52, 30, -40]], ['how', [-40, 26, -40]]]) { const q = gsGunB(g) || m; mb.cyl(q[0], q[1], q[2] + 10, g === 'gun' ? 1.6 : 2.6, 12, 'z', 8, D, 0); }
  if (gear) { for (const z of [-1, 1]) for (const x of [-20, 0]) mb.cyl(x, 6, z * 23 - 3, 6, 6, 'z', 10, D, 0, true); mb.cyl(96, 5, -2, 4.5, 4, 'z', 8, D, 0, true); }
  return mb.upload();
}
function gsStandInStores() {
  const one = (len, r, y, col) => { const mb = new MeshB(200); mb.box(-len / 2, y - r, -r, len / 2, y + r, r, col, 0); mb.box(len / 2, y - r * 0.6, -r * 0.6, len / 2 + r * 2, y + r * 0.6, r * 0.6, col, 0); return mb.upload(); };
  return { sdb: one(15, 1.1, -1.2, [96, 104, 80]), griffin: one(9, 0.6, 0, [215, 215, 210]), shell: one(4, 0.6, 0, [150, 140, 90]) };
}
const _gsMB = new Float32Array(16), _gsMT = new Float32Array(16), _gsMS = new Float32Array(16);
function gsPaint(u, p) {
  const A = typeof STL_AC130 !== 'undefined' ? STL_AC130 : null;
  // (Gunship Gray is a flat paint: the shine taken off, as the tank's)
  if (u.uMatte) gl.uniform1f(u.uMatte, 0.75);
  if (A && A.paint) { gl.uniform3fv(u.uPaint, A.paint); gl.uniform3f(u.uStripe, 0.2, 0.21, 0.22); return; }
  if (p._col !== p.color) { p._col = p.color; p._rgb = colOf(p.color); }
  gl.uniform3fv(u.uPaint, p._rgb); gl.uniform3f(u.uStripe, 0.2, 0.21, 0.22);
}
function drawGunships(M) {
  const u = M.u, E = cam3.eye, far = cam3.fogE + 500, own = gsGunner();
  for (const p of game.planes || []) {
    if (p.type !== 'gunship') continue;
    const dx = p.x - E[0], dz = p.y - E[2];
    if (dx * dx + dz * dz > far * far) continue;
    if (own && p === player.plane) continue; // (from the sensor its own airframe is never in the picture)
    M4.model(_gsMB, p.x, p.z, p.y, p.a, p.pitch, p.roll);
    gl.uniformMatrix4fv(u.uModel, false, _gsMB); gsPaint(u, p);
    gl.uniform1f(u.uWreck, p.dead ? 1 : 0); gl.uniform1f(u.uRotor, p.dead ? 0.3 : p.prop);
    gl.uniform1f(u.uDmg, !p.dead && p.hp < p.T.hp * 0.6 ? (0.6 - p.hp / p.T.hp) * 0.7 : 0);
    if (u.uHeat && GS.irOn) gl.uniform1f(u.uHeat, p.dead ? 0.3 : 0.55 + 0.35 * p.spool);
    const mesh = p.gear > 0.5 ? MESH.gunship : MESH.gunshipUp;
    gl.bindVertexArray(mesh.vao); gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_INT, 0);
    gl.uniform1f(u.uDmg, 0); gl.uniform1f(u.uRotor, 0);
    if (u.uHeat) gl.uniform1f(u.uHeat, 0);
    if (p.dead) continue;
    // the GBU-39s still on the wing racks (the Griffins are inside their tubes)
    for (const s of p.st || []) {
      if (s.n <= 0 || s.type !== 'sdb' || !MESH.gstore.sdb) continue;
      M4.mul(_gsMT, _gsMB, fjTranslate(_gsMS, s.x, s.y, s.z));
      gl.uniformMatrix4fv(u.uModel, false, _gsMT); gl.bindVertexArray(MESH.gstore.sdb.vao); gl.drawElements(gl.TRIANGLES, MESH.gstore.sdb.count, gl.UNSIGNED_INT, 0);
    }
    // the guns' muzzle flash, lighting the side of the airframe for a moment
    if (p.firing > 0.02) for (const k of ['gun', 'how']) { const q = fjPoint(p, gsGunB(k), [0, 0, 0]); if (k === 'how' && p.firing < 0.08) continue; R3.sd.add(0, q[0], q[2], q[1], 0, 0, 0, 0, k === 'how' ? 26 : 12, k === 'how' ? 26 : 12, 1, 0.75, 0.4, p.firing * 6, UV.flare); }
  }
  gl.uniform1f(u.uWreck, 0);
  if (u.uMatte) gl.uniform1f(u.uMatte, 0);
  // weapons in flight, each pointed the way it is going
  const draw = (o, m, glow) => {
    const sp = Math.hypot(o.vx, o.vy, o.vz) || 1, ddx = o.x - E[0], ddz = o.y - E[2];
    if (ddx * ddx + ddz * ddz > far * far) return;
    if (m) { M4.model(_gsMT, o.x, o.z, o.y, Math.atan2(o.vy, o.vx), Math.asin(clamp(o.vz / sp, -1, 1)), 0); gl.uniformMatrix4fv(u.uModel, false, _gsMT); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0); }
    if (glow) R3.sd.add(0, o.x - o.vx / sp * 6, o.z - o.vz / sp * 6, o.y - o.vy / sp * 6, 0, 0, 0, 0, glow, glow, 1, 0.78, 0.45, 1, UV.flare);
  };
  // (the 105's shell: a hot glowing dot falling, big enough to follow through the sensor)
  for (const r of GS.shots) if (r.W.k === 'how') draw(r, MESH.gstore.shell, own ? 10 : 6);
  for (const m of GS.msl) draw(m, MESH.gstore.griffin, m.t > 0.35 ? 10 : 0);
  for (const b of GS.bombs) draw(b, MESH.gstore.sdb, 0);
}
