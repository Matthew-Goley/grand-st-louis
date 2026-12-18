// ---------- C4: charges you throw, that stick where they land, and go off when you press X ----------
// C4 is weapon 11 (WEAPONS[10] in 06b_combat.js, key 0, or Q). J (or the left button with mouse aiming) throws one
// charge: it arcs through the air (real 3D, falling under C4G) toward the locked target or the way you face, and
// sticks to the first thing it meets: a car (it rides along with it, at the spot it hit, C4.stick), a wall (it
// drops down the wall) or the ground, a roof or a deck. Up to C4.MAX charges wait at once, each with a red light
// blinking on its detonator. X sets every one of them off, one after another a moment apart (C4.GAP), from any
// distance; each is a big blast (fjBlast: cars, people, the helicopter and planes too). Nothing is saved: the
// charges are gone when the page reloads. Online, the blasts reach everyone (blast's own message); the charges
// themselves are only drawn on the thrower's game.
const C4 = { list: [], MAX: 10, GAP: 0.09, R: 130, DMG: 260, SPEED: 330, armed: false };
const C4G = 520; // (how fast a thrown charge falls, units a second each second)
// throwing one, from fireOnce: from your hand (or a car's window) toward the target
function c4Throw(w) {
  if (C4.list.length >= C4.MAX) { toastOnce('That is ' + C4.MAX + ' charges set. Press X to set them off', 3); return false; }
  const c = player.car, pl = player.plane;
  const ox = pl ? pl.x : c ? c.x : player.x, oy = pl ? pl.y : c ? c.y : player.y, z0 = shotZ();
  let ang = MOUSE.active() && !pl ? camYaw() : pl ? pl.a : c ? c.a : player.dir, dist = 150, tz = null;
  if (lock.t && !planeUp(lock.t) && lock.t !== heli) {
    const [tx, ty] = lockPos(lock.t);
    ang = Math.atan2(ty - oy, tx - ox); dist = Math.min(w.range, Math.hypot(tx - ox, ty - oy));
    tz = bodyZ(lock.t) + (lock.t.len ? 8 : 4); // (a car: about its middle, so it sticks to the door; a person: at their feet)
  }
  if (!c && !pl) { player.dir = ang; player.punchT = 0.22; } // (the throwing arm: the punch's swing)
  const off = pl ? 30 : c ? Math.max(c.wid * 0.62, 12) : 6, sx = ox + Math.cos(ang) * off, sy = oy + Math.sin(ang) * off;
  dist = Math.max(20, dist - off);
  if (tz === null) tz = groundAt(sx + Math.cos(ang) * dist, sy + Math.sin(ang) * dist, z0 + 4);
  // (a lob that gets there in T seconds: the time grows with the distance, so a far throw goes higher)
  const T = clamp(dist / C4.SPEED, 0.22, 0.85);
  const k = {
    x: sx, y: sy, z: z0, vx: Math.cos(ang) * dist / T + (pl ? pl.vx || 0 : c ? c.vx : 0), vy: Math.sin(ang) * dist / T + (pl ? pl.vy || 0 : c ? c.vy : 0),
    vz: (tz - z0) / T + 0.5 * C4G * T, fly: true, t: 0, a: ang + rr(-0.4, 0.4), car: null, from: c, fuse: -1, blink: rr(0, 1),
  };
  if (pl) k.vz = (pl.vz || 0) - 20; // (from a plane it just drops)
  C4.list.push(k);
  sfxShot(10, sx, sy);
  if (!C4.armed) { C4.armed = true; toastOnce('C4 set. Press X to set it off', 4); }
  return true;
}
// is this car still in the world (ours or another player's)?
const c4CarHere = c => game.cars.includes(c) || (NET.on && SYNC.cars.includes(c));
// the car a charge in flight at (x, y, z) runs into, and where on it
function c4HitCar(k, x, y, z) {
  for (const c of carsAll()) {
    if (c === k.from && k.t < 0.5) continue; // (not the car it was thrown from, as it leaves the window)
    const dx = x - c.x, dy = y - c.y;
    if (dx * dx + dy * dy > (c.len + 10) * (c.len + 10)) continue;
    const ca = Math.cos(c.a), sa = Math.sin(c.a), lx = dx * ca + dy * sa, ly = -dx * sa + dy * ca;
    const top = (C3[c.type] ? C3[c.type][1] : 14) + 1;
    if (Math.abs(lx) < c.len / 2 + 1 && Math.abs(ly) < c.wid / 2 + 1 && z > c.z - 1 && z < c.z + top) {
      // (stuck on the outside: pushed out to the nearer of the car's sides, ends or roof)
      const ex = c.len / 2 - Math.abs(lx), ey = c.wid / 2 - Math.abs(ly), ez = c.z + top - 1 - z;
      let px = lx, py = ly, pz = z - c.z, face = 0;
      if (ez < ex && ez < ey) { pz = top - 1; face = 2; }
      else if (ex < ey) { px = Math.sign(lx) * (c.len / 2); face = 0; }
      else { py = Math.sign(ly) * (c.wid / 2); face = 1; }
      return { c, lx: px, ly: py, lz: clamp(pz, 2, top - 1), face };
    }
  }
  return null;
}
// a charge's place while it rides on a car
function c4Ride(k) {
  const c = k.car, ca = Math.cos(c.a), sa = Math.sin(c.a);
  k.x = c.x + k.lx * ca - k.ly * sa; k.y = c.y + k.lx * sa + k.ly * ca; k.z = c.z + k.lz;
}
function c4Update(dt) {
  for (let i = C4.list.length - 1; i >= 0; i--) {
    const k = C4.list[i];
    k.blink += dt;
    if (k.fuse >= 0) {
      k.fuse -= dt;
      if (k.car && c4CarHere(k.car)) c4Ride(k);
      if (k.fuse < 0) { C4.list.splice(i, 1); c4Boom(k); }
      continue;
    }
    if (k.car) {
      if (c4CarHere(k.car)) { c4Ride(k); continue; }
      k.car = null; k.fly = true; k.vx = k.vy = 0; k.vz = 0; // (the car was towed or put away: the charge falls off)
    }
    if (!k.fly) continue;
    // in flight: small steps, so a fast throw cannot pass through a car's door
    const n = Math.max(1, Math.ceil(dt / (1 / 120)));
    for (let s = 0; s < n && k.fly; s++) {
      const h = dt / n;
      k.t += h; k.vz -= C4G * h;
      const nx = k.x + k.vx * h, ny = k.y + k.vy * h, nz = k.z + k.vz * h;
      const hit = c4HitCar(k, nx, ny, nz);
      if (hit) { k.fly = false; k.car = hit.c; k.lx = hit.lx; k.ly = hit.ly; k.lz = hit.lz; k.face = hit.face; c4Ride(k); sfxPing(k.x, k.y); break; }
      // (a wall or a building's side: it stops dead and slides down it)
      if (tileAt(nx, ny) === SOLID && nz < (world.hgt[Math.floor(ny / T) * MAP + Math.floor(nx / T)] || 30)) { k.vx = k.vy = 0; k.z = nz; continue; }
      const g = groundAt(nx, ny, Math.max(k.z, nz) + 4);
      if (nz <= g) { k.x = nx; k.y = ny; k.z = g + 0.2; k.fly = false; k.vx = k.vy = k.vz = 0; break; }
      k.x = nx; k.y = ny; k.z = nz;
      if (k.t > 6) { k.z = groundAt(k.x, k.y, k.z + 4) + 0.2; k.fly = false; }
    }
  }
}
// X: every charge goes off, one after another
function c4Detonate() {
  if (!C4.list.length) { toastOnce(hasGun(10) ? 'No C4 set. Throw some with the C4 first' : 'You have no C4 set', 2); return; }
  if (C4.list.some(k => k.fuse >= 0)) return; // (already going off)
  sfxC4Beep();
  C4.list.forEach((k, n) => { k.fuse = 0.18 + n * C4.GAP; });
}
function c4Boom(k) {
  if (game.time - shotCrimeT > 1.5) { shotCrimeT = game.time; crime('shots'); }
  // (a car with a charge on it blows up there and then, whatever its health: not the tank, which only takes the blast)
  if (k.car && !k.car.dead && c4CarHere(k.car) && !k.car.spec.tracked) explode(k.car);
  fjBlast(k.x, k.y, k.z, { R: C4.R, dmg: C4.DMG, size: 1.9 });
  addShake(clamp(9 - Math.hypot(k.x - PP.x, k.y - PP.y) / 120, 0, 9));
}
function c4Clear() { C4.list.length = 0; }

// ---------- the charge's model: two putty-coloured blocks in olive wrappers, taped together, a detonator on top ----------
// (in game units, about 10 to a metre, drawn a little bigger than real so it shows from the chase camera: x along it,
// y up, z across, the bottom at y = 0)
function buildC4Mesh() {
  const mb = new MeshB(1200);
  const PUT = [204, 192, 150], WRAP = [92, 98, 64], TAPE = [58, 60, 62], BOX = [30, 32, 34], RED = [200, 40, 34], BLU = [40, 80, 190], SIL = [176, 180, 184];
  // the two blocks, each in its olive wrapper with the putty showing at its ends
  for (const s of [-1, 1]) {
    const z0 = s < 0 ? -1.35 : 0.06, z1 = s < 0 ? -0.06 : 1.35;
    mb.box(-2.0, 0, z0, 2.0, 1.15, z1, [WRAP, WRAP, WRAP], 0);
    mb.box(-2.15, 0.08, z0 + 0.08, -2.0, 1.07, z1 - 0.08, PUT, 0);
    mb.box(2.0, 0.08, z0 + 0.08, 2.15, 1.07, z1 - 0.08, PUT, 0);
    // (a pale label stencilled on the top of each)
    mb.box(-1.2, 1.15, z0 + 0.25, 0.4, 1.17, z1 - 0.25, [[170, 168, 130], WRAP], 0);
  }
  // two bands of tape round both
  for (const x of [-1.45, 1.05]) mb.box(x, -0.04, -1.41, x + 0.42, 1.21, 1.41, TAPE, 0);
  // the detonator: a black box with a silver cap on top, its blasting cap pushed into the near block
  mb.box(0.55, 1.21, -0.55, 1.75, 1.75, 0.55, BOX, 0);
  mb.box(0.75, 1.75, -0.35, 1.35, 1.82, 0.35, [60, 64, 70], 0);
  mb.cyl(1.55, 1.35, -0.75, 0.12, 0.25, 'z', 6, SIL, 0, true);
  // two wires looping from the detonator down into the blocks
  mb.box(-0.35, 1.18, -0.75, 0.55, 1.3, -0.62, RED, 0); mb.box(-0.47, 0.9, -0.75, -0.35, 1.3, -0.62, RED, 0);
  mb.box(-0.35, 1.18, 0.62, 0.55, 1.3, 0.75, BLU, 0); mb.box(-0.47, 0.9, 0.62, -0.35, 1.3, 0.75, BLU, 0);
  // the receiver's little antenna, and the light's lens (its blink is a glow drawn over it)
  mb.cyl(1.55, 1.75, 0.3, 0.07, 1.6, 'y', 5, BOX, 0, true);
  mb.box(0.62, 1.5, -0.4, 0.66, 1.66, -0.2, RED, 0);
  return mb.upload();
}
const _c4M = new Float32Array(16), _c4S = new Float32Array(16), _c4O = new Float32Array(16);
// drawn with the vehicles (renderMain); each one's light blinks, faster once it is about to go off
function drawC4(M) {
  if (!C4.list.length) return;
  if (!MESH.c4) MESH.c4 = buildC4Mesh();
  const u = M.u, E = cam3.eye, far = Math.min(cam3.fogE + 200, 2600);
  gl.uniform1f(u.uWreck, 0); gl.uniform1f(u.uRotor, 0); gl.uniform1f(u.uDmg, 0);
  for (const k of C4.list) {
    const dx = k.x - E[0], dz = k.y - E[2];
    if (dx * dx + dz * dz > far * far) continue;
    // (on a car it lies flat on the roof or stands up against a side or an end; anywhere else it lies flat)
    let yaw = k.a, pitch = 0, roll = 0;
    if (k.car) {
      yaw = k.car.a + (k.face === 1 ? 0 : k.face === 0 ? Math.PI / 2 : 0);
      if (k.face === 1) roll = Math.sign(k.ly) * Math.PI / 2;
      else if (k.face === 0) roll = Math.sign(k.lx) * -Math.PI / 2;
    } else if (k.fly) { pitch = Math.sin(k.t * 9) * 1.2; roll = k.t * 7; }
    M4.model(_c4M, k.x, k.z, k.y, yaw, pitch, roll);
    _c4S.fill(0); _c4S[0] = _c4S[5] = _c4S[10] = 1.25; _c4S[15] = 1; M4.mul(_c4O, _c4M, _c4S);
    gl.uniformMatrix4fv(u.uModel, false, _c4O);
    gl.bindVertexArray(MESH.c4.vao); gl.drawElements(gl.TRIANGLES, MESH.c4.count, gl.UNSIGNED_INT, 0);
    const rate = k.fuse >= 0 ? 12 : 1.6, on = (k.blink * rate) % 1 < 0.35;
    if (on && R3.sd) {
      // (the light: near the detonator's corner, wherever the charge is turned)
      const lp = [0.64 * 1.25, 1.62 * 1.25, -0.3 * 1.25], m = _c4O;
      const wx = m[0] * lp[0] + m[4] * lp[1] + m[8] * lp[2] + m[12], wy = m[1] * lp[0] + m[5] * lp[1] + m[9] * lp[2] + m[13], wz = m[2] * lp[0] + m[6] * lp[1] + m[10] * lp[2] + m[14];
      R3.sd.add(0, wx, wy, wz, 0, 0, 0, 0, 3.2, 3.2, 1, 0.12, 0.08, 1, UV.flare);
    }
  }
}
