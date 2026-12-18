// ---------- particles, skid marks and car effects ----------
const parts = [];
// Particles move on the map like everything else, plus a height z for the 3D view: smoke and fire rise,
// sparks and debris fly up and fall back. PZ, when set, is the height new particles start at.
let PZ = null;
// PZF, when set, is the floor new particles land on (indoors, high up in the apartment tower), else the ground
let PZF = null;
const PART_Z = { smoke: 5, fire: 9, flash: 11, spark: 8, debris: 7, ring: 1 };
function addPart(type, x, y, vx, vy, life, size, c, add, grow, drag) {
  if (parts.length >= 900) return null;
  const vz = type === 'smoke' ? rr(10, 22) : type === 'fire' ? rr(18, 40) : type === 'spark' ? rr(30, 120) : type === 'debris' ? rr(70, 190) : 0;
  const p = { type, x, y, z: PZ !== null ? PZ : PART_Z[type] || 2, floor: PZF !== null ? PZF : 0.6, vz, vx, vy, life, max: life, size, c, add: !!add, grow: grow || 0, drag: drag === undefined ? 2 : drag, rot: rr(0, TAU), vr: 0 };
  parts.push(p);
  return p;
}
function updateParts(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    p.life -= dt;
    if (p.life <= 0) { parts[i] = parts[parts.length - 1]; parts.pop(); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    const k = Math.max(0, 1 - p.drag * dt); p.vx *= k; p.vy *= k;
    p.size = Math.max(0.5, p.size + p.grow * dt); p.rot += p.vr * dt;
    p.z += p.vz * dt;
    if (p.type === 'spark' || p.type === 'debris') { p.vz -= 420 * dt; if (p.z < p.floor) { p.z = p.floor; p.vz = -p.vz * 0.35; } }
    else p.vz *= Math.max(0, 1 - dt * 0.8);
  }
}
const SKID_MAX = 2400, skid = new Float32Array(SKID_MAX * 5);
let skidN = 0, skidHead = 0;
function addSkid(x0, y0, x1, y1, a) {
  const k = skidHead * 5;
  skid[k] = x0; skid[k + 1] = y0; skid[k + 2] = x1; skid[k + 3] = y1; skid[k + 4] = a;
  skidHead = (skidHead + 1) % SKID_MAX;
  if (skidN < SKID_MAX) skidN++;
}
function carEffects(c, dt) {
  const vis = onScreen(c.x, c.y, 80), ca = Math.cos(c.a), sa = Math.sin(c.a);
  if (c.spec.tracked) tankEffects(c, dt, vis); // (the tank's dust and exhaust, 06b_combat.js)
  if (c.slip > 0.28 && c.z <= 0 && c.speed > 40 && vis) {
    const bx = c.x - ca * c.len * 0.32, by = c.y - sa * c.len * 0.32, ox = -sa * c.wid * 0.36, oy = ca * c.wid * 0.36;
    const r = [bx + ox, by + oy, bx - ox, by - oy];
    if (c.rear) { addSkid(c.rear[0], c.rear[1], r[0], r[1], c.slip); addSkid(c.rear[2], c.rear[3], r[2], r[3], c.slip); }
    c.rear = r;
    if (c.slip > 0.45 && Math.random() < c.slip * dt * 28) { const s = Math.random() < 0.5 ? 0 : 2; addPart('smoke', r[s], r[s + 1], rr(-15, 15) + c.vx * 0.1, rr(-15, 15) + c.vy * 0.1, rr(0.6, 1.1), rr(4, 7), '#e8e6e0', false, 20, 1.6); }
  } else c.rear = null;
  if (vis && c.z <= 0 && c.speed > 110 && SURF[tileAt(c.x, c.y)].loose && Math.random() < dt * 16) addPart('smoke', c.x - ca * c.len * 0.5, c.y - sa * c.len * 0.5, rr(-20, 20), rr(-20, 20), rr(0.5, 0.9), rr(5, 8), '#cdb98a', false, 18, 1.6);
  if (vis && !c.dead && c.health < c.maxHp * 0.4) {
    c.smokeT -= dt;
    if (c.smokeT <= 0) {
      const bad = c.health < c.maxHp * 0.15;
      c.smokeT = bad ? 0.05 : 0.13;
      addPart('smoke', c.x + ca * c.len * 0.32, c.y + sa * c.len * 0.32, rr(-10, 10) + c.vx * 0.25, rr(-10, 10) + c.vy * 0.25, rr(0.8, 1.4), rr(4, 6), bad ? '#2a2827' : '#9b9893', false, 16, 1.2);
    }
  }
  // a burning car, and a wreck after it blows: flames and thick smoke (fxBurn), the wreck's dying down over 25 s
  const burnK = c.drowned ? 0 : c.fire > 0 && !c.dead ? 0.8 : c.dead && c.deadAt ? 1.3 * (1 - (game.time - c.deadAt) / 25) : 0; // (a car drowned in a river does not burn)
  if (burnK > 0.05 && vis) { c.burnT = (c.burnT || 0) - dt; if (c.burnT <= 0) { c.burnT = 0.09; fxBurn(c.x, c.y, c.z, burnK); } }
  if (c.fire > 0 && !c.dead) {
    if (!c.net) c.fire -= dt; // (a mirror burns as long as its owner says, 09h_sync.js)
    if (vis && Math.random() < dt * 34) addPart('fire', c.x + ca * c.len * 0.3 + rr(-6, 6), c.y + sa * c.len * 0.3 + rr(-6, 6), rr(-20, 20), rr(-20, 20), rr(0.3, 0.6), rr(5, 9), pick(['#ffd27a', '#ff9a3c', '#ff5a1f']), true, -6, 2);
    if (c.fire <= 0 && !c.net) explode(c);
  }
  // the boost flame is drawn out of the tailpipes themselves (carPlumes, 08d_render.js); yours lights the road behind
  if (c.boosting && vis && c === player.car && FX_LIGHTS.length < 5) {
    const fl = 0.85 + Math.sin(game.time * 43) * 0.1;
    FX_LIGHTS.push({ x: c.x - ca * (c.len * 0.5 + 14), y: c.z + 8, z: c.y - sa * (c.len * 0.5 + 14), r: 110, c: [1.6 * fl, 0.75 * fl, 0.25 * fl], t: 0, life: 0.012, steady: true });
  }
  carBackfire(c, dt, vis, ca, sa);
  if (!c.ai && !c.player && c.z <= 0 && !c.net) {
    // (not while it is still sinking in a river)
    if (c.speed < 3 && Math.abs(c.w) < 0.05 && Math.abs(c.vz) < 1) { c.idle += dt; if (c.idle > 1.5) { c.sleep = true; c.vx = c.vy = c.w = 0; } }
    else c.idle = 0;
  }
}
// backfires, for the sports cars and the exotics (SPORTY, 08bx_exotics.js): lifting right off the throttle at speed,
// or letting go of the boost, sets off a crackle of two to five pops; coasting fast off the throttle, the odd one now
// and then. Each pop is a short burst of flame out of every tailpipe (c.bfT how long it has left, c.bfK how big;
// drawn by carPlumes, 08d_render.js), a crack and a flash of light on the road behind.
function carBackfire(c, dt, vis, ca, sa) {
  if (c.bfT > 0) c.bfT -= dt;
  if (!SPORTY.has(c.type) || c.dead || c.net || c.health <= 0) { c.bfN = 0; return; }
  const thr = c.inThr || 0, prev = c._bfThr === undefined ? thr : c._bfThr, wasBoost = !!c._bfBoost, sp = c.speed;
  c._bfThr = thr; c._bfBoost = c.boosting;
  if (sp > 160 && ((prev > 0.6 && thr < 0.15) || (wasBoost && !c.boosting))) { c.bfN = Math.max(c.bfN || 0, ri(2, 5)); c.bfNext = rr(0.02, 0.09); }
  else if (thr < 0.1 && sp > 260 && !c.bfN && Math.random() < dt * 0.45) { c.bfN = 1; c.bfNext = 0; }
  if (!(c.bfN > 0) || (c.bfNext -= dt) > 0) return;
  c.bfN--; c.bfNext = rr(0.07, 0.2); c.bfT = 0.09; c.bfK = rr(0.55, 1);
  if (!vis) return;
  sfxBackfire(c.bfK, c.x, c.y);
  if (FX_LIGHTS.length < 6) FX_LIGHTS.push({ x: c.x - ca * (c.len * 0.5 + 8), y: c.z + 6, z: c.y - sa * (c.len * 0.5 + 8), r: 95, c: [2.2 * c.bfK, 1.0 * c.bfK, 0.3 * c.bfK], t: 0, life: 0.08 });
}
function explode(c) {
  if (c.dead) return;
  // (online: another player's car blows up on their own game; a car of the host's city is taken over first, 09h_sync.js)
  if (c.net && !SYNC.claim(c, 'hit')) return;
  const crewed = !!c.ai; // someone was driving it (parked and empty cars have no driver)
  c.dead = true; c.fire = 0; c.health = 0; c.siren = false; c.ai = null;
  c.inThr = 0; c.inRev = 0; c.inBrake = 1; c.boosting = false; c.inBoost = false;
  c.vz = 140; c.z += 0.1; c.sleep = false; c.deadAt = game.time;
  const size = c.spec.mass > 3000 ? 1.8 : 1.3;
  explodeArea(c.x, c.y, c.z, size, c);
  SYNC.emit('bo', 0, Math.round(c.x), Math.round(c.y), Math.round(c.z), size); // (the others see it and feel it too)
  if (player.car === c) knockOut({ x: c.x, y: c.y, z: c.z || 0, size });
  // a wrecked patrol car makes the next ones wait a little before they come
  if (c.cop && c !== player.car) game.disp.backupT = Math.max(game.disp.backupT, heatLevel() <= 2 ? 10 : 4);
  if (c !== player.car && game.time - c.playerHitT < 8) {
    crime(c.cop ? 'copwreck' : 'wreck');
    if (crewed) bounty(c.x, c.y);
  }
}

// what a car blowing up does round it (and, online, what another player's car blowing up does to what is ours, from
// its event 'bo'): the fireball, smoke, debris, flash and shake (06c_fx.js; a car goes up big, GTA style), a scorch mark,
// nearby cars damaged and shoved, people knocked over or sent running, and you knocked over if you are on foot close by
function explodeArea(x, y, z, size, c) {
  fxBoom(x, y, z + 6, size);
  sfxExplosion(x, y);
  game.decals.push({ x, y, r: rr(28, 38) });
  if (game.decals.length > 30) game.decals.shift();
  // (only what is at about its height: a car blowing up on a deck leaves the street under it alone)
  for (const o of game.cars) {
    if (o === c || Math.abs(o.z - z) > 45) continue;
    const dx = o.x - x, dy = o.y - y, d = Math.hypot(dx, dy);
    if (d > 130 || d < 1) continue;
    const f = 1 - d / 130;
    o.sleep = false; o.damage(f * 75); o.vx += dx / d * f * 200; o.vy += dy / d * f * 200; o.w += rr(-2.5, 2.5) * f;
  }
  for (const p of game.peds) { const d = Math.hypot(p.x - x, p.y - y); if (d < 70 && Math.abs(bodyZ(p) - z) < 45) p.knock(null, 200); else if (d < 260) p.scare(x, y, rr(2.5, 4)); }
  if (!player.car && !player.plane && Math.abs(bodyZ(player) - z) < 40 && Math.hypot(player.x - x, player.y - y) < 80) knockPlayer(c, 200);
}

// ---------- heat and police ----------
function heatLevel() { return Math.min(5, Math.floor(game.heat)); }
function heatGrace() { return 4.5 + 1.5 * heatLevel(); }
function addHeat(n, min) {
  if (game.state === 'title' || game.fade) return;
  const before = heatLevel();
  let h = game.heat + n;
  // three stars and up: the next star waits until enough police units have come for you at this one
  if (before >= 3 && before < 5 && game.disp.sent < WAVES_TO_CLIMB[before]) h = Math.min(h, before + 0.95);
  game.heat = clamp(Math.max(h, min || 0), 0, 5.99);
  const after = heatLevel();
  if (after > before) {
    game.lastSeen = game.time; game.starPop = 1;
    if (before === 0) { sfxWhoop(); toastOnce('You are wanted. Break line of sight to lose the police', 6); }
    if (after >= 3 && before < 3) toastOnce('Three stars: the police will open fire', 15);
  }
}
function updateHeat(dt) {
  if (game.seen) game.lastSeen = game.time;
  // while the first units are still on their way, nobody has lost you yet
  // nobody has lost you while the police are still on their way: before the first car arrives, while a
  // dispatch is failing to find a road, and for a few seconds after each new unit sets off towards you
  if (game.heat >= 1 && ((game.disp.chasing === 0 && game.disp.eta !== -1) || game.disp.freshT > 0)) game.lastSeen = game.time;
  game.seenNow = game.seen; game.seen = false;
  const before = heatLevel();
  if (game.heat >= 1) { if (game.time - game.lastSeen > heatGrace()) game.heat = Math.max(0, game.heat - dt * (0.18 + 0.02 * heatLevel())); }
  else game.heat = Math.max(0, game.heat - dt * 0.12);
  if (before >= 1 && heatLevel() === 0) { game.heat = 0; bigBanner('Lost them', 'The police gave up the chase.', '#7fe3ff', 2.4); sfxJob(); }
}
function playerCrash(o, imp, atFault) {
  if (!atFault) return;
  if (o.cop && !o.dead) {
    if (imp > 50 && game.time - o.copHitT > 2) {
      o.copHitT = game.time;
      crime('rampolice');
      if (!(o.ai instanceof PoliceAI) && o.ai) o.ai = new PoliceAI(o);
    }
  } else if (o.ai && imp > 150) crime('reckless');
}
// Police response. The first patrol car takes a while to get there (unless one is already close by and
// sees you). After that, backup is sent faster the more units are already on you, and the cap on units grows
// with every star: one or two cars at one star, a swarm at five. Wrecking a patrol car holds backup up a bit.
const DISPATCH = { first: [0, 18, 13, 10, 7, 5], every: [0, 26, 15, 9, 5.5, 3.6], cap: [0, 2, 4, 8, 13, 18], foot: [0, 1, 2, 3, 3, 4] };
function managePolice(dt) {
  if (STORY.holdPolice) return; // (Story: Chief Pruett chases you alone, 09f_mission1.js)
  const lvl = heatLevel(), D = game.disp;
  if (D.lvl !== lvl) { D.lvl = lvl; D.sent = 0; }
  if (lvl >= 1) for (const c of game.cars) {
    if (!c.cop || !(c.ai instanceof TrafficAI) || c.dead) continue;
    if (Math.abs(c.x - PP.x) < 480 && Math.abs(c.y - PP.y) < 480 && lineOfSight(c.x, c.y, PP.x, PP.y, false)) c.ai = new PoliceAI(c);
  }
  let chasing = 0;
  for (const c of game.cars) if (c.ai instanceof PoliceAI && !c.ai.leave && !c.ai.block && !c.dead) chasing++;
  D.chasing = chasing;
  D.backupT -= dt; D.freshT -= dt;
  if (lvl === 0) { D.eta = -1; D.nextT = 0; D.heliT = -1; return; }
  if (chasing === 0) {
    if (D.eta < 0) D.eta = DISPATCH.first[lvl] * rr(0.85, 1.15);
    D.eta -= dt;
    if (D.eta <= 0 && D.backupT <= 0 && spawnPolice(lvl >= 5 && Math.random() < 0.35 ? 'riot' : 'police')) { D.eta = 0; D.freshT = 9; D.nextT = DISPATCH.every[lvl] / (1 + 0.45 * chasing); D.sent++; }
  } else {
    D.eta = 0;
    D.nextT -= dt;
    if (D.nextT <= 0 && chasing < DISPATCH.cap[lvl] && D.backupT <= 0) {
      if (spawnPolice(lvl >= 5 && Math.random() < 0.35 ? 'riot' : 'police')) D.freshT = 6, D.nextT = DISPATCH.every[lvl] / (1 + 0.45 * chasing), D.sent++;
      else D.nextT = 1;
    }
  }
  // officers get out once a car has caught up with you standing or stopped, and walk in at low stars.
  // At one to three stars the cars pull up close instead of ramming you, so their officers get out sooner.
  const gentle = lvl <= 3, slow = !player.plane && (!player.car || player.car.speed < (gentle ? 70 : 40));
  for (const c of game.cars) {
    if (!(c.ai instanceof PoliceAI) || c.dead || c.ai.leave || c.ai.block || c.ai.dropped || c.type === 'riot') continue;
    if (slow && c.speed < (gentle ? 60 : 45) && Math.hypot(c.x - PP.x, c.y - PP.y) < (gentle ? 220 : 300)) {
      c.ai.dropped = true; c.ai.wait = true;
      const ca = Math.cos(c.a), sa = Math.sin(c.a);
      for (const s of [-1, 1]) { const x = c.x - sa * s * (c.wid / 2 + 10), y = c.y + ca * s * (c.wid / 2 + 10); if (!circleVsTiles(x, y, 6, true, _o)) spawnFootCop(x, y, c); }
    }
  }
  D.footT -= dt;
  // officers on foot only walk in once the police have actually responded (the first car's delay has run out)
  if (!player.car && !player.plane && D.footT <= 0 && (chasing > 0 || D.eta <= 0)) {
    D.footT = 7;
    if (footCops().filter(p => p.state !== 'down').length < DISPATCH.foot[lvl]) {
      for (let k = 0; k < 20; k++) {
        const a = rr(0, TAU), r = rr(380, 620), tx = Math.floor((PP.x + Math.cos(a) * r) / T), ty = Math.floor((PP.y + Math.sin(a) * r) / T);
        if (tile(tx, ty) !== WALK) continue;
        const x = (tx + 0.5) * T, y = (ty + 0.5) * T;
        if (onScreen(x, y, 30) && r < 520) continue;
        spawnFootCop(x, y, null); break;
      }
    }
  }
  game.roadT -= dt;
  if (lvl >= 3 && game.roadT <= 0) game.roadT = spawnRoadblock() ? [0, 0, 0, 13, 10, 7][lvl] : 1.5;
}
function updateArrest(dt) {
  // at one to three stars an officer who reaches your stopped car pulls you out of it, and then cuffs you
  const D = game.disp, c0 = player.car;
  if (c0 && game.heat >= 1 && heatLevel() <= 3 && !game.fade && c0.speed < 30) {
    const reach = c0.wid / 2 + 26;
    const at = game.peds.some(p => p.cop && p.state === 'chase' && Math.hypot(p.x - c0.x, p.y - c0.y) < reach + c0.len * 0.3);
    D.pullT = at ? D.pullT + dt : Math.max(0, D.pullT - dt);
    if (D.pullT > 1.2) { D.pullT = 0; exitCar(); if (!player.car) { toast('Out of the car!', 2); game.arrest = 0.25; } }
  } else D.pullT = 0;
  // the police can only cuff you on foot: in a car you are safe from arrest (they shoot instead)
  if (game.heat < 1 || game.fade || player.car || player.plane || player.z > 10) { game.arrest = Math.max(0, game.arrest - dt); return; }
  let near = false;
  for (const c of game.cars) {
    if (!(c.ai instanceof PoliceAI) || c.dead || c.ai.leave) continue;
    if (Math.hypot(c.x - PP.x, c.y - PP.y) < 56) { near = true; break; }
  }
  if (!near) for (const p of game.peds) if (p.cop && p.state === 'chase' && Math.hypot(p.x - PP.x, p.y - PP.y) < 40) { near = true; break; }
  if (near) { game.arrest += dt / 1.5; if (game.arrest >= 1) { game.arrest = 0; doArrest(); } }
  else game.arrest = Math.max(0, game.arrest - dt * 0.35);
}

// ---------- spawning around the camera focus ----------
function spawnPed(fx, fy, anywhere) {
  for (let k = 0; k < 25; k++) {
    const a = rr(0, TAU), R = pedR(), r = anywhere ? rr(60, 1250) : rr(Math.max(450, R * 0.6), R + 320);
    const tx = Math.floor((fx + Math.cos(a) * r) / T), ty = Math.floor((fy + Math.sin(a) * r) / T);
    if (tile(tx, ty) !== WALK || ruinDead((tx + 0.5) * T, (ty + 0.5) * T)) continue; // (nobody walks in a nuke's dead zone)
    if (!anywhere && onScreen((tx + 0.5) * T, (ty + 0.5) * T, 40)) continue;
    game.peds.push(new Ped(tx, ty));
    return true;
  }
  return false;
}
// Online (09h_sync.js) the host spawns round every player, not only round itself: each player in turn is the focus,
// and "out of sight" means nobody's camera sees it (SEE); what goes away must be far from everyone and seen by nobody.
// Everyone else spawns nothing of the city (it comes from the host) and only clears away what is their own.
// people knocked out lie where they fell for good (Ped.update's 'down'); the crowd round you is counted without them,
// and at most BODIES_MAX are kept put away while nobody is near (game.bodies), the oldest going first past that
const BODIES_MAX = 400;
const livingPeds = () => { let n = 0; for (const p of game.peds) if (p.state !== 'down') n++; return n; };
function manageWorld(dt) {
  game.mgrT -= dt;
  if (game.mgrT > 0) return;
  game.mgrT = 0.25;
  const net = NET.on, spawner = !net || NET.host;
  const fx = game.fx, fy = game.fy;
  // how far the nearest player is, and whether anyone can see a point (offline: you)
  const far = net ? SYNC.nearD : (x, y) => Math.hypot(x - fx, y - fy), seen = net ? SYNC.seenAny : onScreen;
  for (let k = game.cars.length - 1; k >= 0; k--) {
    const c = game.cars[k];
    if (c.player || c.story) continue; // (Story's truck and cars: it keeps and clears them, 09f_mission1.js)
    // a wreck that has burned out for a minute is towed away, so pile-ups clear
    if (c.dead && game.time - (c.deadAt || game.time) > 60) {
      if (onScreen(c.x, c.y, 60)) for (let n = 0; n < 8; n++) addPart('smoke', c.x + rr(-14, 14), c.y + rr(-10, 10), rr(-30, 30), rr(-30, 30), rr(0.6, 1.1), rr(6, 10), '#cfc6b4', false, 14, 1.6);
      game.cars.splice(k, 1); continue;
    }
    // traffic does not drive on into a nuke's dead zone (08zo_ruin.js): out of sight it is gone, in sight it stops
    // where it is and is left there, like a parked car
    if (c.ai instanceof TrafficAI && !c.dead && ruinDead(c.x, c.y, true)) {
      if (!seen(c.x, c.y, 60)) { game.cars.splice(k, 1); continue; }
      c.ai = null; c.parked = true; c.slot = null; c.inThr = 0; c.inBrake = 1;
    }
    // a traffic car stuck for half a minute (a jam, a wall) goes once nobody is looking
    if (c.ai instanceof TrafficAI && c.speed < 6) { c.stuckT = (c.stuckT || 0) + 0.25; if (c.stuckT > 30 && !seen(c.x, c.y, 100)) { game.cars.splice(k, 1); continue; } } else c.stuckT = 0;
    if (c.parked) {
      if (!c.touched && c.health >= c.maxHp && far(c.x, c.y) > viewR() + 500 && !seen(c.x, c.y, 100) && c !== game.startCar && c.garage === undefined) { if (c.slot) c.slot.used = false; game.cars.splice(k, 1); }
      continue;
    }
    const d = far(c.x, c.y), off = !seen(c.x, c.y, 140);
    if ((d > viewR() + 700 && off) || (off && d > 700 && (c.dead || (c.ai && (c.ai.lost || c.ai.leave))))) {
      if (game.attract && game.attract.car === c) game.attract.car = null;
      game.cars.splice(k, 1);
    }
  }
  for (let k = game.peds.length - 1; k >= 0; k--) {
    const p = game.peds[k];
    if ((far(p.x, p.y) > pedR() + 650 || p.state === 'lost') && !seen(p.x, p.y, 60)) {
      // (someone knocked out is put away, not forgotten: laid back down where they fell when someone comes near)
      if (p.state === 'down') { game.bodies.push(p); if (game.bodies.length > BODIES_MAX) game.bodies.shift(); }
      game.peds.splice(k, 1); continue;
    }
    if (p.state === 'down') continue; // (and they stay put even in a nuke's dead zone)
    // nobody stays in a nuke's dead zone (08zo_ruin.js): out of sight they are gone, in sight they run from it
    if (!(p instanceof CopPed) && ruinDead(p.x, p.y, true)) {
      if (!seen(p.x, p.y, 60)) { game.peds.splice(k, 1); continue; }
      if (p.state === 'walk' || p.state === 'idle' || p.state === 'busstop') { const S = RUIN.sites.reduce((a, b) => Math.hypot(b.x - p.x, b.y - p.y) < Math.hypot(a.x - p.x, a.y - p.y) ? b : a); p.scare(S.x, S.y, rr(8, 12)); }
    }
  }
  for (let k = game.bodies.length - 1; k >= 0; k--) { const b = game.bodies[k]; if (far(b.x, b.y) < pedR() + 500) { game.bodies.splice(k, 1); game.peds.push(b); } }
  if (spawner) for (const F of net ? SYNC.foci() : [null]) {
    const spawn = () => {
      const fx = game.fx, fy = game.fy;
      // parked cars in driveways and car parks near the player, out of sight
      let parked = 0;
      if (net) parked = SYNC.countNear(fx, fy, viewR() + 500, game.cars.filter(c => c.parked), SYNC.carArr.filter(c => c.parked));
      else for (const c of game.cars) if (c.parked) parked++;
      for (let n = 0; n < 6 && parked < 46; n++) {
        const slots = Math.random() < 0.15 ? world.copSlots : world.parkSlots, sl = slots[Math.floor(Math.random() * slots.length)];
        if (!sl || sl.used || ruinDead(sl.x, sl.y)) continue;
        const d = Math.hypot(sl.x - fx, sl.y - fy);
        if (d > viewR() + 300 || d < 520 || onScreen(sl.x, sl.y, 60)) continue;
        if (game.cars.some(o => Math.abs(o.x - sl.x) < 40 && Math.abs(o.y - sl.y) < 40) || (net && SYNC.carArr.some(o => Math.abs(o.x - sl.x) < 40 && Math.abs(o.y - sl.y) < 40))) continue;
        const c = addParked(slots === world.copSlots ? 'police' : sl.type || pick(PARKED_MIX), sl); // (a slot may ask for its own type: a truck at a truck stop's diesel lane)
        c.slot = sl; sl.used = true; parked++;
      }
      let traffic = 0;
      if (net) traffic = SYNC.countNear(fx, fy, viewR() + 700, game.cars.filter(c => c.ai instanceof TrafficAI), SYNC.carArr.filter(c => c.net.f & CF.tr));
      else for (const c of game.cars) if (c.ai instanceof TrafficAI) traffic++;
      for (let n = 0; n < 2 && traffic < game.trafficTarget; n++) if (spawnTraffic(fx, fy)) traffic++;
      const peds = net ? SYNC.countNear(fx, fy, pedR() + 650, game.peds.filter(p => p.state !== 'down'), SYNC.pedArr.filter(p => p.state !== 'down')) : livingPeds();
      for (let n = 0, m = peds; n < 3 && m < game.pedTarget; n++) if (spawnPed(fx, fy, false)) m++;
    };
    if (F) SYNC.withFocus(F, spawn); else spawn();
  }
}

// ---------- jobs ----------
const JOBS = {
  courier: { col: '#ffd23f', name: 'Courier run', letter: 'C' },
  fragile: { col: '#7fe3ff', name: 'Fragile cargo', letter: 'F' },
  race: { col: '#ff8a3d', name: 'Street race', letter: 'R' },
  getaway: { col: '#ff6b81', name: 'Getaway', letter: 'G' },
};
function spotNear(x, y, minD, maxD) {
  const S = world.spots;
  for (let k = 0; k < 90; k++) { const s = S[Math.floor(Math.random() * S.length)], d = Math.hypot(s[0] - x, s[1] - y); if (d >= minD && d <= maxD) return s; }
  return S[Math.floor(Math.random() * S.length)];
}
function refillMarkers() {
  if (game.mode === 'story') { game.markers.length = 0; return; } // (Story has no jobs: its missions are its work)
  for (const type of Object.keys(JOBS)) {
    if (game.markers.some(m => m.type === type) || (game.job && game.job.type === type)) continue;
    let s = null;
    for (let k = 0; k < 40; k++) { s = spotNear(PP.x, PP.y, 450, 2400); if (game.markers.every(m => Math.hypot(m.x - s[0], m.y - s[1]) > 650)) break; }
    game.markers.push({ type, x: s[0], y: s[1] });
  }
}
// a street race: seven checkpoints at junctions, found by wandering the road graph away from the start
function raceRoute(x, y) {
  const W = world, ok = e => e.kind !== 'carriage' && e.kind !== 'ramp';
  let n = nearestNode(x, y, N => N.ends.some(id => ok(W.edges[id]))), prev = -1;
  const cps = [];
  for (let guard = 0; cps.length < 7 && guard < 400; guard++) {
    const N = W.nodes[n], opts = N.ends.filter(id => id !== prev && ok(W.edges[id]));
    const id = opts.length ? pick(opts) : prev;
    if (id < 0) break;
    const e = W.edges[id];
    prev = id; n = e.a === n ? e.b : e.a;
    const p = nodePos(n), last = cps[cps.length - 1];
    if ((!last || Math.hypot(p[0] - last[0], p[1] - last[1]) > 360) && Math.hypot(p[0] - x, p[1] - y) > 200) cps.push(p);
  }
  return cps;
}
function checkMarkers() {
  if (game.job || game.fade) return;
  for (const m of game.markers) {
    if (Math.hypot(m.x - PP.x, m.y - PP.y) > 48) continue;
    if (!player.car) { toastOnce('Jobs need a vehicle', 4); return; }
    if (player.car.speed > 280) return;
    if (heatLevel() >= 1) { toastOnce('Lose the police before taking a job', 4); return; }
    startJob(m);
    return;
  }
}
function startJob(m) {
  game.markers.splice(game.markers.indexOf(m), 1);
  const J = { type: m.type, stage: 0 }, info = JOBS[m.type];
  if (m.type === 'courier' || m.type === 'fragile') {
    const s = spotNear(PP.x, PP.y, 1500, 3400), man = Math.abs(s[0] - PP.x) + Math.abs(s[1] - PP.y);
    J.tx = s[0]; J.ty = s[1]; J.time = man / 245 + 14; J.cargo = 100;
    J.reward = Math.round((m.type === 'fragile' ? 380 : 240) + man * (m.type === 'fragile' ? 0.15 : 0.11));
    J.text = m.type === 'fragile' ? 'Deliver the glassware. Every crash costs you.' : 'Deliver the package before the clock runs out.';
  } else if (m.type === 'race') {
    J.cps = raceRoute(PP.x, PP.y); J.cp = 0; J.tx = J.cps[0][0]; J.ty = J.cps[0][1];
    let len = Math.hypot(J.tx - PP.x, J.ty - PP.y);
    for (let k = 1; k < J.cps.length; k++) len += Math.hypot(J.cps[k][0] - J.cps[k - 1][0], J.cps[k][1] - J.cps[k - 1][1]);
    J.time = 9 + len / 270; J.reward = Math.round(500 + len * 0.12); J.start = game.time;
    J.text = 'Hit all ' + J.cps.length + ' checkpoints before time runs out.';
  } else {
    const s = spotNear(PP.x, PP.y, 800, 1700);
    J.tx = s[0]; J.ty = s[1]; J.wait = 0; J.reward = 1500;
    J.text = 'Pick up the crew at the marker.';
  }
  game.job = J;
  bigBanner(info.name, J.text, info.col, 3.4);
  sfxJob();
}
function completeJob(pay) {
  pay = Math.max(50, Math.round(pay));
  save.cash += pay; save.jobs++; persist();
  bigBanner('Job complete', money(pay) + ' earned', '#8be28f', 3);
  sfxCash();
  game.job = null;
}
function failJob(reason) {
  if (!game.job) return;
  game.job = null;
  bigBanner('Job failed', reason, '#ff7b6b', 2.6);
  sfxFail();
}
function updateJob(dt) {
  const J = game.job;
  if (!J || game.fade) return;
  if (J.time !== undefined) { J.time -= dt; if (J.time <= 0) { failJob('Out of time'); return; } }
  const c = player.car, d = Math.hypot(J.tx - PP.x, J.ty - PP.y);
  if (J.type === 'courier' || J.type === 'fragile') {
    if (J.cargo <= 0) { failJob('The cargo is ruined'); return; }
    if (d < 52 && c && c.speed < 230) completeJob(J.type === 'fragile' ? J.reward * J.cargo / 100 + J.time * 6 : J.reward + J.time * 8);
  } else if (J.type === 'race') {
    if (d < 76 && c) {
      J.cp++;
      if (J.cp >= J.cps.length) completeJob(J.reward + J.time * 14);
      else { J.tx = J.cps[J.cp][0]; J.ty = J.cps[J.cp][1]; sfxCheck(); }
    }
  } else if (J.stage === 0) {
    if (d < 54 && c && c.speed < 45) {
      J.wait += dt;
      if (J.wait > 2.4) {
        J.stage = 1; crime('getaway');
        const s = spotNear(PP.x, PP.y, 2000, 3800);
        J.tx = s[0]; J.ty = s[1]; J.text = 'Lose the police, then reach the hideout.';
        bigBanner('Crew aboard', J.text, '#ff6b81', 2.8);
      }
    } else J.wait = Math.max(0, J.wait - dt);
  } else if (d < 54 && c) {
    if (heatLevel() >= 1) toastOnce('Lose the police first', 3);
    else completeJob(J.reward);
  }
}

// ---------- stunt jumps ----------
function checkRamps(c) {
  if (c.z > 0 || c.dead) return;
  for (const r of world.ramps) {
    const dx = c.x - r.x, dy = c.y - r.y;
    if (dx * dx + dy * dy > 3600) continue;
    const ca = Math.cos(r.a), sa = Math.sin(r.a), lx = dx * ca + dy * sa, ly = -dx * sa + dy * ca;
    if (Math.abs(lx) > 32 || Math.abs(ly) > 25) continue;
    const fwd = c.vx * ca + c.vy * sa;
    if (lx > 6 && fwd > 160) {
      c.vz = fwd * 0.6 + (c.boosting ? 50 : 0); c.z = 0.5; c.w *= 0.3;
      if (c.player) game.jump = { t: 0, x: c.x, y: c.y, id: r.id };
      sfxWhoosh();
    }
  }
}
function onLand(c, imp) {
  // (into a river: no thud and no stunt jump; the water broke the fall, RIVER.splash, 02c_river.js)
  if (c.z < RIVER.WL - 1 && bedAt(c.x, c.y) < RIVER.WL - 0.2) { game.jump = null; return; } // (landed in a river)
  if (imp > 380) c.damage((imp - 380) * 0.07);
  if (onScreen(c.x, c.y, 60)) {
    for (let k = 0; k < 8; k++) addPart('smoke', c.x + rr(-14, 14), c.y + rr(-10, 10), rr(-40, 40), rr(-40, 40), rr(0.5, 0.9), rr(5, 9), '#cfc6b4', false, 14, 1.6);
    sfxThud(clamp(imp / 500, 0.3, 1), c.x, c.y);
  }
  if (c.player) addShake(clamp(imp / 60, 3, 10));
  if (c.player && game.jump) {
    const J = game.jump; game.jump = null;
    const dist = Math.hypot(c.x - J.x, c.y - J.y);
    if (J.t > 0.35) {
      const first = !save.jumps.includes(J.id);
      let pay = Math.round(J.t * 140 + dist * 0.18);
      if (first) { pay += 250; save.jumps.push(J.id); }
      save.cash += pay; persist();
      bigBanner(first ? 'Stunt jump found' : 'Stunt jump', J.t.toFixed(1) + ' s in the air, ' + Math.round(dist / 10) + ' m. Plus ' + money(pay), '#7fe3ff', 2.8);
      sfxCash();
    }
  }
}
// ---------- shop zone ----------
function checkShop() {
  const sp = world.places.shop, d = Math.hypot(PP.x - sp.x, PP.y - sp.y);
  if (d > sp.r + 46) { game.shopArmed = true; return; }
  if (!game.shopArmed || d > sp.r || game.fade) return;
  if (!player.car) { toastOnce('Drive in to use the tune shop', 4); return; }
  if (heatLevel() >= 1) { toastOnce('The shop is closed while the police are on you', 4); return; }
  if (player.car.speed > 170 || player.car.dead) return;
  game.shopArmed = false;
  openShop();
}

// ---------- messages ----------
const toasts = [];
let banner = null;
const toastSeen = new Map();
function toast(text, dur) { toasts.push({ text, t: dur || 2.8, dur: dur || 2.8 }); if (toasts.length > 3) toasts.shift(); }
function toastOnce(text, cd) { const last = toastSeen.get(text); if (last === undefined || game.time - last > (cd || 4)) { toastSeen.set(text, game.time); toast(text); } }
function bigBanner(title, sub, col, dur) { banner = { title, sub, col, t: dur || 3, dur: dur || 3 }; }
function updateMessages(dt) {
  // name the district when the player crosses into a new one
  const D = game.district;
  D.chk -= dt;
  if (D.chk <= 0 && game.state === 'play' && !game.fade) {
    D.chk = 0.5;
    const n = districtAt(PP.x, PP.y);
    if (n !== D.name) { D.name = n; D.t = D.max = 3.2; }
  }
  if (D.t > 0) D.t -= dt;
  for (let k = toasts.length - 1; k >= 0; k--) { toasts[k].t -= dt; if (toasts[k].t <= 0) toasts.splice(k, 1); }
  if (banner) { banner.t -= dt; if (banner.t <= 0) banner = null; }
  if (game.crime) { game.crime.t -= dt; if (game.crime.t <= 0) game.crime = null; }
  if (game.starPop > 0) game.starPop = Math.max(0, game.starPop - dt * 2.5);
}

// ---------- sky ----------
const SKY = [
  [0, 0.7, 10, 16, 38, 0, 255, 255, 255],
  [4.8, 0.7, 10, 16, 38, 0, 255, 255, 255],
  [6.0, 0.36, 70, 40, 80, 0.26, 255, 190, 170],
  [7.2, 0, 70, 40, 80, 0.12, 255, 228, 200],
  [8.5, 0, 0, 0, 0, 0, 255, 255, 255],
  [16.4, 0, 0, 0, 0, 0, 255, 255, 255],
  [17.9, 0.03, 80, 40, 60, 0.34, 255, 196, 140],
  [19.2, 0.42, 60, 30, 80, 0.3, 230, 150, 170],
  [20.3, 0.68, 14, 18, 44, 0, 255, 255, 255],
  [24, 0.7, 10, 16, 38, 0, 255, 255, 255],
];
function computeSky(h) {
  let k = 0;
  while (k < SKY.length - 2 && SKY[k + 1][0] <= h) k++;
  const A = SKY[k], B = SKY[k + 1], t = clamp((h - A[0]) / (B[0] - A[0]), 0, 1), L = i => lerp(A[i], B[i], t);
  const dark = L(1), ar = L(2) | 0, ag = L(3) | 0, ab = L(4) | 0, ta = L(5);
  let shadowA = 0, sv = [0.3, 0.3];
  if (h > 5.6 && h < 19.6) {
    const p = clamp((h - 6) / 13, 0, 1), th = Math.PI + p * Math.PI, e = Math.sin(p * Math.PI), len = 0.32 + 1.15 * (1 - e);
    sv = [Math.cos(th) * len, Math.sin(th) * len];
    shadowA = 0.24 * clamp(1 - dark / 0.45, 0, 1);
  }
  return {
    dark, ambRGB: [ar, ag, ab], amb: 'rgba(' + ar + ',' + ag + ',' + ab + ',' + dark.toFixed(3) + ')',
    tint: rgbStr(255 - (255 - L(6)) * ta, 255 - (255 - L(7)) * ta, 255 - (255 - L(8)) * ta), tintA: ta, shadowA, sv,
    tintRGB: [255 - (255 - L(6)) * ta, 255 - (255 - L(7)) * ta, 255 - (255 - L(8)) * ta],
  };
}

// ---------- arrests, knockouts and fades ----------
// a fade to black and back, doing mid() while the screen is black. With wasted set (knocked out, arrested), it is
// first WASTED_T seconds of the "wasted" moment: time slows to WASTED_SLOW, the picture drains to black and white
// and the title comes up in big red letters (drawFade in 09_hud.js); then the fade goes on as usual.
// The moment is timed in real seconds (f.we, added up from each frame's own length by wastedTick in runFrame), as
// the game's clock is running slow.
const WASTED_T = 2, WASTED_SLOW = 0.3;
// (quick: how many times faster than usual it runs, for a short one like an elevator ride)
function startFade(title, sub, mid, wasted, quick) { game.fade = { t: 0, title, sub, mid, done: false, w: wasted ? WASTED_T : 0, we: 0, q: quick || 1 }; }
function wastedTick(raw) { const f = game.fade; if (f && f.w > 0) f.we += Math.min(Math.max(raw, 0), 0.1); }
// how far through the wasted moment we are, 0 to 1, or -1 when there is none
function wastedK() { const f = game.fade; return f && f.w > 0 ? clamp(f.we / f.w, 0, 1) : -1; }
function updateFade(dt) {
  const f = game.fade;
  if (!f) return;
  if (f.w > 0) { if (f.we < f.w) return; f.w = 0; }
  f.t += dt * (f.q || 1);
  if (!f.done && f.t >= 0.6) { f.done = true; f.mid(); }
  if (f.t > 2.8) game.fade = null;
}
function clearPolice() {
  game.heat = 0; game.arrest = 0; heli.on = false;
  Object.assign(game.disp, { eta: -1, nextT: 0, backupT: 0, heliT: -1, chasing: 0, freshT: 0, sent: 0, lvl: 0, pullT: 0 });
  for (let k = game.cars.length - 1; k >= 0; k--) { const c = game.cars[k]; if (c.ai instanceof PoliceAI && !c.player) game.cars.splice(k, 1); }
  for (let k = game.peds.length - 1; k >= 0; k--) if (game.peds[k].cop && game.peds[k].state !== 'down') game.peds.splice(k, 1); // (officers knocked out stay where they lie)
}
// (a hospital or station a nuke has wrecked is passed over: ruinDead, 08zo_ruin.js)
const nearestPlace = list => { let best = list[0], bd = 1e18; for (const p of list) { const d = Math.hypot(p.x - PP.x, p.y - PP.y) + (ruinDead(p.x, p.y) ? 1e9 : 0); if (d < bd) { bd = d; best = p; } } return best; };
function respawnAt(p) {
  INT.leave(); // (out of the apartment or its lobby, if you were in them)
  if (player.car) { player.car.player = false; player.car.inThr = 0; player.car.inBrake = 1; player.car = null; }
  if (player.plane) { player.plane.pilot = false; player.plane = null; }
  player.x = p.x; player.y = p.y; player.vx = player.vy = 0; player.z = 0; player.vz = 0; player.down = 0; player.chute = 0; player.climb = null; player.swim = false; player.wade = 0; game.jump = null; player.hp = 100; player.hurtT = 0;
  updatePP();
  cam.x = p.x; cam.y = p.y;
  persist();
}
function doArrest() {
  if (game.fade) return;
  if (STORY.onArrest()) return; // (in a Story mission: 09e_story.js)
  failJob('Arrested');
  const fine = Math.min(1000, Math.round(save.cash * 0.1));
  const at = nearestPlace(world.places.polices || [world.places.police]);
  startFade('Arrested', 'Fined ' + money(fine) + '. Released at the station.', () => { save.cash = Math.max(0, save.cash - fine); clearPolice(); respawnAt(at); }, true);
}
// crash: where the vehicle you were in blew up or crashed ({ x, y, z, size }), so the wasted moment's camera pulls
// back to show it (crashCam in 10_main.js)
function knockOut(crash) {
  if (game.fade) return;
  if (STORY.onKnockOut(crash)) return; // (in a Story mission: back to its last checkpoint)
  failJob('You were knocked out');
  const fee = Math.min(800, Math.round(save.cash * 0.08));
  const at = nearestPlace(world.places.hospitals || [world.places.hospital]);
  startFade('Knocked out', 'Hospital bill ' + money(fee) + '.', () => { save.cash = Math.max(0, save.cash - fee); clearPolice(); respawnAt(at); }, true);
  if (crash && game.fade) game.fade.crash = crash;
}
// back home to your apartment at no cost (for when you are stuck, or just want to go home): up in your living room,
// your car in its bay beside the building
function goHome() {
  if (game.fade) return;
  if (game.mode === 'story') { STORY.goHome(); return; } // (Renny's place on the north side)
  failJob('You went home');
  // (if a nuke has brought your tower down, home is your house in St. Charles)
  if (RUIN.wrecked(APT.b, APT.AF + 40)) { startFade('Home', 'Your apartment tower is gone. Back at your house in St. Charles.', () => { clearPolice(); respawnAt(world.places.houseSpawn); }); return; }
  startFade('Home', 'Back at your apartment at Ballpark Village.', () => {
    clearPolice(); respawnAt(world.places.spawn);
    const s = world.places.startCar, c = game.startCar;
    if (!c || c.dead || !game.cars.includes(c) || Math.hypot(c.x - s.x, c.y - s.y) > 60) parkHomeCar();
    INT.enter('apt', INT.ROOMS.apt.start, true);
  });
}
