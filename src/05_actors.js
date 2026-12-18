// ---------- pedestrians ----------
const SKIN = ['#f1d0b5', '#e0ac85', '#c68b62', '#a0694a', '#7a4b32', '#5a3826'];
const SHIRT = ['#e04e3c', '#2f6fb3', '#f2c230', '#3c9a5f', '#f2f2ee', '#262a33', '#9b59b6', '#e67e22', '#1abc9c', '#c0392b', '#7f8c8d', '#ff8fb1', '#4a6fa5'];
const PANTS = ['#2a3142', '#3b3b3b', '#5a4a3a', '#2b4a6b', '#6b6b6b', '#1d1d1d', '#8a7a5a'];
const HAIR = ['#1c1410', '#3b2516', '#6b4423', '#c8a26b', '#8a8a8a', '#a33b20', '#2a2a2a'];
class Ped {
  constructor(tx, ty) {
    this.tx = tx; this.ty = ty; this.x = (tx + 0.5) * T; this.y = (ty + 0.5) * T;
    this.hd = ri(0, 3); this.dir = DIR_A[this.hd]; this.vx = 0; this.vy = 0; this.fvx = 0; this.fvy = 0;
    this.state = 'walk'; this.spd = rr(22, 34); this.anim = rr(0, 10); this.off = rr(-8, 8);
    this.skin = pick(SKIN); this.shirt = pick(SHIRT); this.pants = pick(PANTS); this.hair = pick(HAIR);
    this.t = 0; this.cross = null; this.rt = null; this.say = 0; this.sayText = ''; this.spin = 0;
  }
  scare(fx, fy, dur) {
    if (this.state === 'down' || (this.rx && (this.rx.k === 'fight' || this.rx.k === 'gun'))) return; // (05c_people.js: squared-up people stand their ground)
    const a = Math.atan2(this.y - fy, this.x - fx) + rr(-0.6, 0.6), sp = rr(82, 102);
    this.fvx = Math.cos(a) * sp; this.fvy = Math.sin(a) * sp;
    this.state = 'flee'; this.t = dur;
    if (this.say <= 0 && Math.random() < 0.5) { this.say = 1.3; this.sayText = pick(PEDL.scare); }
  }
  knock(c, imp) {
    if (this.state === 'down') return;
    this.state = 'down'; this.t = 2.6; this.spin = rr(-7, 7);
    sfxThud(clamp(imp / 300, 0.2, 1), this.x, this.y);
    if (c && c.player) { crime('hitrun'); bounty(this.x, this.y); }
    for (const p of game.peds) if (p !== this && Math.abs(p.x - this.x) < 170 && Math.abs(p.y - this.y) < 170) p.scare(this.x, this.y, rr(2, 3.5));
  }
  shot(dx, dy, byPlayer) {
    if (this.state === 'down') return;
    this.knock(null, 160);
    this.t = 4; this.vx = dx * 70; this.vy = dy * 70;
    this.say = 1.4; this.sayText = pick(['Ow!', 'Ouch!', 'Hey!']);
    if (byPlayer) { crime('assault'); bounty(this.x, this.y); }
  }
  update(dt) {
    if (this.say > 0) this.say -= dt;
    // reacting to you (hands up, fighting, watching a wreck, chatting...): 05c_people.js moves them
    if (this.rx && pedReact(this, dt)) return;
    this.t -= dt;
    switch (this.state) {
      case 'walk': {
        const gx = (this.tx + 0.5) * T - DY[this.hd] * this.off, gy = (this.ty + 0.5) * T + DX[this.hd] * this.off;
        const dx = gx - this.x, dy = gy - this.y, d = Math.hypot(dx, dy);
        if (d < 3) { this.nextTile(); break; }
        this.vx = dx / d * this.spd; this.vy = dy / d * this.spd;
        this.x += this.vx * dt; this.y += this.vy * dt;
        this.anim += dt * this.spd * 0.28; this.dir = turnToward(this.dir, Math.atan2(dy, dx), dt * 8);
        break;
      }
      case 'wait': {
        this.vx = this.vy = 0;
        if (this.t <= 0) { this.t = 0.3; if (this.canCross()) this.state = 'cross'; }
        break;
      }
      case 'cross': {
        const c = this.cross, gx = (c.tx + 0.5) * T, gy = (c.ty + 0.5) * T, dx = gx - this.x, dy = gy - this.y, d = Math.hypot(dx, dy);
        if (d < 4) { this.tx = c.tx; this.ty = c.ty; this.hd = c.d; this.cross = null; this.state = 'walk'; this.nextTile(); break; }
        const sp = this.spd * 1.6;
        this.vx = dx / d * sp; this.vy = dy / d * sp; this.x += this.vx * dt; this.y += this.vy * dt;
        this.anim += dt * sp * 0.28; this.dir = turnToward(this.dir, Math.atan2(dy, dx), dt * 8);
        break;
      }
      case 'flee': {
        this.vx = this.fvx; this.vy = this.fvy;
        const ox = this.x, oy = this.y;
        moveBody(this, this.vx * dt, this.vy * dt, 5);
        if (Math.abs(this.x - ox - this.vx * dt) + Math.abs(this.y - oy - this.vy * dt) > 0.8) { const a = Math.atan2(this.fvy, this.fvx) + rr(1.2, 2.6) * (Math.random() < 0.5 ? 1 : -1), sp = Math.hypot(this.fvx, this.fvy); this.fvx = Math.cos(a) * sp; this.fvy = Math.sin(a) * sp; }
        this.anim += dt * 26; this.dir = turnToward(this.dir, Math.atan2(this.vy, this.vx), dt * 10);
        if (this.t <= 0) { this.state = 'return'; this.rt = null; }
        break;
      }
      case 'return': {
        if (!this.rt) { this.rt = this.findWalk(); if (!this.rt) { this.state = 'lost'; break; } }
        const gx = (this.rt[0] + 0.5) * T, gy = (this.rt[1] + 0.5) * T, dx = gx - this.x, dy = gy - this.y, d = Math.hypot(dx, dy);
        if (d < 5) { this.tx = this.rt[0]; this.ty = this.rt[1]; this.rt = null; this.state = 'walk'; this.nextTile(); break; }
        this.vx = dx / d * this.spd * 1.4; this.vy = dy / d * this.spd * 1.4;
        const ox = this.x, oy = this.y;
        moveBody(this, this.vx * dt, this.vy * dt, 5);
        if (Math.hypot(this.x - ox, this.y - oy) < 0.05 && this.t < -4) this.state = 'lost';
        this.anim += dt * 12; this.dir = turnToward(this.dir, Math.atan2(dy, dx), dt * 8);
        break;
      }
      case 'down': {
        // knocked out for good: they slide to a stop where they fell and stay there (the owner's choice; manageWorld
        // puts them away while nobody is near and lays them back down when someone comes again)
        const k = Math.max(0, 1 - 3.5 * dt);
        this.vx *= k; this.vy *= k; this.dir += this.spin * dt; this.spin *= k;
        if (this.vx * this.vx + this.vy * this.vy > 0.01) moveBody(this, this.vx * dt, this.vy * dt, 5);
        break;
      }
      default: this.vx = this.vy = 0;
    }
  }
  nextTile() {
    const tx = this.tx, ty = this.ty, cr = world.cross.get(ty * MAP + tx);
    // at a crosswalk, sometimes wait for the light and cross the road
    if (cr && Math.random() < 0.45) {
      const c = pick(cr);
      this.cross = { tx: c.tx, ty: c.ty, node: c.node, grp: c.grp, d: this.hd };
      this.state = 'wait'; this.t = 0; this.dir = Math.atan2(c.ty - ty, c.tx - tx);
      return;
    }
    const opts = [];
    for (let d = 0; d < 4; d++) if (d !== (this.hd + 2) % 4 && tile(tx + DX[d], ty + DY[d]) === WALK) opts.push(d);
    let d;
    if (!opts.length) d = (this.hd + 2) % 4;
    else if (opts.includes(this.hd) && Math.random() < 0.75) d = this.hd;
    else d = pick(opts);
    if (tile(tx + DX[d], ty + DY[d]) !== WALK) { this.state = 'return'; this.rt = null; return; }
    this.hd = d; this.tx += DX[d]; this.ty += DY[d];
  }
  // cross when the road being crossed has a red light; at stop signs, when it looks clear
  canCross() {
    const c = this.cross, N = world.nodes[c.node];
    if (!N || N.sig !== 1) return Math.random() < 0.35;
    return lightState(c.node, c.grp) === 2 && lightPhase(c.node) % 8 < 6.5;
  }
  findWalk() {
    const cx = Math.floor(this.x / T), cy = Math.floor(this.y / T);
    for (let r = 0; r <= 7; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      if (tile(cx + dx, cy + dy) === WALK) return [cx + dx, cy + dy];
    }
    return null;
  }
}
// ---------- police on foot ----------
// Officers get out of a patrol car that has caught up with you (when you are on foot or stopped), or walk
// in on foot at low stars. They run at you along the police route, try to arrest you up close, and from
// two stars they shoot. Like everyone else they fall over when hit and get back up.
const COP_SHIRT = '#1d2a50', COP_PANTS = '#151b2c', COP_CAP = '#0f1424';
class CopPed extends Ped {
  constructor(x, y, car) {
    super(clamp(Math.floor(x / T), 0, MAP - 1), clamp(Math.floor(y / T), 0, MAP - 1));
    this.x = x; this.y = y; this.cop = true; this.car = car || null;
    this.shirt = COP_SHIRT; this.pants = COP_PANTS; this.hair = COP_CAP;
    this.state = 'chase'; this.spd = rr(78, 96); this.fireT = rr(0.9, 1.8); this.tgt = null; this.tgtT = 0;
  }
  scare() { /* police do not run away */ }
  knock(c, imp) {
    if (this.state === 'down') return;
    this.state = 'down'; this.t = 3.5; this.spin = rr(-7, 7);
    sfxThud(clamp(imp / 300, 0.2, 1), this.x, this.y);
    if (c && c.player) { crime('rampolice'); bounty(this.x, this.y); }
  }
  shot(dx, dy, byPlayer) {
    if (this.state === 'down') return;
    this.knock(null, 160);
    this.t = 6; this.vx = dx * 70; this.vy = dy * 70;
    this.say = 1.4; this.sayText = pick(['Officer down!', 'Oof!', 'Backup!']);
    if (byPlayer) { crime('shootcop'); bounty(this.x, this.y); }
  }
  update(dt) {
    if (this.say > 0) this.say -= dt;
    this.t -= dt;
    if (this.state === 'down') {
      // (an officer knocked out stays down for good too)
      const k = Math.max(0, 1 - 3.5 * dt);
      this.vx *= k; this.vy *= k; this.dir += this.spin * dt; this.spin *= k;
      if (this.vx * this.vx + this.vy * this.vy > 0.01) moveBody(this, this.vx * dt, this.vy * dt, 5);
      return;
    }
    if (game.heat < 1 || game.fade || game.state !== 'play') { this.vx = this.vy = 0; this.state = 'idle'; return; }
    this.state = 'chase';
    const dx = PP.x - this.x, dy = PP.y - this.y, d = Math.hypot(dx, dy);
    this.tgtT -= dt;
    if (this.tgtT <= 0) {
      this.tgtT = 0.3;
      this.los = d < 420 && lineOfSight(this.x, this.y, PP.x, PP.y, false);
      this.tgt = this.los ? null : flowTarget(this.x, this.y);
      if (this.los) game.seen = true;
    }
    let tx = PP.x, ty = PP.y;
    if (this.tgt) { tx = this.tgt[0]; ty = this.tgt[1]; }
    // at one to three stars, officers walk right up to a stopped car to pull you out of it (updateArrest)
    const pullOut = !PP.foot && player.car && player.car.speed < 30 && heatLevel() <= 3;
    const hd = Math.hypot(tx - this.x, ty - this.y) || 1, stopAt = PP.foot || pullOut ? 22 : 60;
    const sp = d > stopAt ? this.spd : 0;
    this.vx = (tx - this.x) / hd * sp; this.vy = (ty - this.y) / hd * sp;
    moveBody(this, this.vx * dt, this.vy * dt, 5);
    if (sp > 0) this.anim += dt * sp * 0.28;
    this.dir = turnToward(this.dir, Math.atan2(dy, dx), dt * 9);
    // shoot at two stars and up, from a little way off
    const lvl = heatLevel();
    if (lvl >= 2 && this.los && d < 380 && d > 34 && !(pullOut && d < 220)) {
      this.fireT -= dt;
      if (this.fireT <= 0) {
        this.fireT = rr(0.7, 1.4) / (1 + 0.15 * (lvl - 2));
        const inacc = 0.08 + d / 2600 + Math.hypot(PP.vx, PP.vy) / 2400, ang = Math.atan2(dy, dx) + rr(-inacc, inacc);
        const mx = this.x + Math.cos(ang) * 10, my = this.y + Math.sin(ang) * 10, z0 = bodyZ(this) + 11; // (from their own height, at yours: 06b_combat.js)
        shoot(mx, my, ang, PP.foot ? 6 : 3.5, 400, true, null, false, null, z0, shotAtMe(mx, my, z0));
        PZ = z0; addPart('flash', mx, my, 0, 0, 0.06, 7, '', true, 0, 0); PZ = null;
        sfxShot(0, mx, my);
      }
    } else this.fireT = Math.max(this.fireT, 0.5);
  }
}
const footCops = () => game.peds.filter(p => p.cop);
function spawnFootCop(x, y, car) { const p = new CopPed(x, y, car); p.say = 1.2; p.sayText = pick(['Police! Hands up!', 'Freeze!', 'Stop right there!']); game.peds.push(p); return p; }
function moveBody(o, dx, dy, r) {
  const ox = o.x, oy = o.y;
  // walls, barriers, parapets, columns and buildings stop you at the height you are at (up on a deck its
  // parapets, down in a cut its walls); up on a deck nothing else matters: walk along it, off an open edge you fall
  o.x += dx; o.y += dy;
  for (let it = 0; it < 2; it++) if (circleVsTiles(o.x, o.y, r, true, _o, o.z || 0)) { o.x += _o.nx * _o.pen; o.y += _o.ny * _o.pen; }
  if (o.z > 6) return;
  // the sloping ends of raised roads. The player can walk up one along the road, a little higher each step,
  // but not climb onto it from the side where it is already well above their feet: there they slide along it.
  // People in the street keep off the slopes altogether (they are not lifted onto decks).
  const z0 = o.z || 0, blocked = o === player ? (x, y) => groundAt(x, y, z0 + 20) - z0 > 5 : (x, y) => onBank(x, y) && !onBank(ox, oy);
  if (blocked(o.x, o.y)) {
    if (!blocked(ox + dx, oy)) { o.x = ox + dx; o.y = oy; }
    else if (!blocked(ox, oy + dy)) { o.x = ox; o.y = oy + dy; }
    else { o.x = ox; o.y = oy; }
  }
}
const onBank = (x, y) => { const tx = Math.floor(x / T), ty = Math.floor(y / T); return tx >= 0 && ty >= 0 && tx < MAP && ty < MAP && world.bank && world.bank[ty * MAP + tx] === 1; };
// how fast people run out of the way of a fast car (sideways from its path; it was 130, a little quick)
const PED_CAR_FLEE = 100;
function pedDanger() {
  for (const c of carsAll()) {
    if (c.dead || c.z > 20 || !(c.player || c.siren || (c.net && (c.net.f & CF.drv)))) continue; // (online: other players' cars too)
    const sp = c.speed;
    if (sp < 140) continue;
    const ux = c.vx / sp, uy = c.vy / sp;
    for (const p of game.peds) {
      if (p.state === 'down' || p.state === 'flee') continue;
      const dx = p.x - c.x, dy = p.y - c.y, f = dx * ux + dy * uy;
      if (f < 0 || f > sp * 0.55) continue;
      const lat = -dx * uy + dy * ux;
      if (Math.abs(lat) < 30) {
        if (pedDive(p, ux, uy, lat, f, sp)) continue; // right in its path: a dive out of the way (05c_people.js)
        const side = lat >= 0 ? 1 : -1;
        p.state = 'flee'; p.t = rr(1.2, 2); p.fvx = -uy * side * PED_CAR_FLEE + ux * 15; p.fvy = ux * side * PED_CAR_FLEE + uy * 15;
        if (p.say <= 0) { p.say = 1.4; p.sayText = pick(PEDL.nearmiss); }
      }
    }
  }
}

// ---------- player ----------
const player = { x: 0, y: 0, z: 0, vz: 0, dir: 0, vx: 0, vy: 0, car: null, plane: null, down: 0, anim: 0, shirt: '#ff6a1f', skin: '#c68b62', pants: '#22262e', hair: '#1c1410', state: 'walk', weapon: 0, fireT: 0, hp: 100, hurtT: 0, lastHit: -99, aimT: 0 };
const PP = { x: 0, y: 0, vx: 0, vy: 0, foot: true };
function updatePP() {
  const c = player.car;
  const pl = player.plane;
  if (pl) { PP.x = pl.x; PP.y = pl.y; PP.vx = Math.cos(pl.a) * pl.v; PP.vy = Math.sin(pl.a) * pl.v; PP.foot = false; }
  else if (c) { PP.x = c.x; PP.y = c.y; PP.vx = c.vx; PP.vy = c.vy; PP.foot = false; }
  else { PP.x = player.x; PP.y = player.y; PP.vx = player.vx; PP.vy = player.vy; PP.foot = true; }
}
function updatePlayerFoot(dt) {
  if (player.climb) { updateClimb(dt); return; } // (climbing over a fence or up onto a roof)
  playerGravity(dt);
  if (player.chute) { chuteMove(dt); return; } // (gliding under the parachute)
  if (player.down > 0) {
    player.down -= dt;
    if (player.fling) {
      // thrown out of a car: sliding and rolling along the road, losing speed slowly; the tumble lasts while you are fast
      const v = Math.hypot(player.vx, player.vy), k = Math.exp(-dt * (player.z > groundAt(player.x, player.y, player.z + 2) + 1 ? 0.3 : 1.7));
      player.vx *= k; player.vy *= k;
      if (v > 60) player.down = Math.max(player.down, 0.35); else player.fling = false;
      const ex = player.x + player.vx * dt, ey = player.y + player.vy * dt;
      moveBody(player, player.vx * dt, player.vy * dt, 6);
      // (pushed back by a wall, a building, a lamp post: the speed that went into it is lost, and hurts)
      const bx = player.x - ex, by = player.y - ey, bl = Math.hypot(bx, by);
      if (bl > 0.05) {
        const nx = bx / bl, ny = by / bl, vin = -(player.vx * nx + player.vy * ny);
        if (vin > 0) { player.vx = (player.vx + nx * vin) * 0.6; player.vy = (player.vy + ny * vin) * 0.6; flingHit(vin); }
      }
      return;
    }
    const k = Math.max(0, 1 - 4 * dt); player.vx *= k; player.vy *= k;
    moveBody(player, player.vx * dt, player.vy * dt, 6);
    return;
  }
  player.fling = false;
  let mx = game.fade ? 0 : ctl.mx, my = game.fade ? 0 : ctl.my;
  // the controls are relative to the camera: up walks the way the camera looks, sideways walks across it
  const yaw = camYaw(), fx = Math.cos(yaw), fy = Math.sin(yaw), ux = -my * fx + mx * -fy, uy = -my * fy + mx * fx;
  mx = ux; my = uy;
  const m = Math.hypot(mx, my);
  if (m > 1) { mx /= m; my /= m; }
  // (swimming is slow, and wading slows you the deeper the water: 02c_river.js)
  const spd = player.swim ? (ctl.boost ? 52 : 32) : (ctl.boost && !player.load ? 132 : 76) * (1 - 0.6 * (player.wade || 0)) * (player.load ? 0.72 : 1); // (player.load: carrying bricks, Story)
  const k = Math.min(1, dt * (player.swim ? 4 : 12));
  player.vx = lerp(player.vx, mx * spd, k); player.vy = lerp(player.vy, my * spd, k);
  if (m > 0.1) player.anim += dt * Math.hypot(player.vx, player.vy) * 0.25;
  if ((player.aimT > 0 || playerPointing()) && lock.t && !game.fade) { const [tx, ty] = lockPos(lock.t); player.dir = turnToward(player.dir, Math.atan2(ty - player.y, tx - player.x), dt * 18); }
  // (mouse aiming: while you aim or shoot you face where the crosshair is, walking sideways if need be)
  else if (MOUSE.active() && (MOUSE.aim || ctl.fire || player.aimT > 0)) player.dir = turnToward(player.dir, camYaw(), dt * 18);
  else if (m > 0.1) player.dir = turnToward(player.dir, Math.atan2(my, mx), dt * 14);
  moveBody(player, player.vx * dt, player.vy * dt, 6);
}
// gravity on foot. Space is a small hop; anything bigger is a fall, from a bridge or out of a
// plane: land hard enough and you are hurt, harder still and you are knocked out (and wake in hospital).
// The ground is the road deck under you if you are up on one, so you can land on a bridge and walk along it.
const GRAV = 600;
function playerGravity(dt) {
  const gz = groundAt(player.x, player.y, player.z + 2);
  if (RIVER.foot(dt, gz)) return; // (in water deep enough to swim in: 02c_river.js)
  const jump = ctl.hand && !player.jumpHeld;
  player.jumpHeld = ctl.hand;
  if (jump && tryClimb()) return; // (Space at a fence, a wall or a roof's edge in front of you climbs it)
  if (chuteGravity(dt, jump)) return; // (the parachute: opening it, and sinking under it, 08zq_chute.js)
  // (a running jump goes higher)
  if (jump && player.z <= gz + 0.5 && player.down <= 0 && !game.fade) { player.vz = ctl.boost && Math.hypot(player.vx, player.vy) > 90 ? 180 : 150; player.jumpT = game.time; sfxThud(0.15, player.x, player.y); }
  player.vz -= GRAV * dt; player.z += player.vz * dt;
  if (player.z <= gz) {
    const imp = -player.vz;
    player.z = gz; player.vz = 0;
    if (imp > 330) { addShake(14); toast('You hit the ground hard', 3); knockOut(); }
    // (landing running, you roll out of a drop that would otherwise hurt)
    else if (imp > 230 && Math.hypot(player.vx, player.vy) > 90) { addShake(4); sfxThud(0.4, player.x, player.y); }
    else if (imp > 230) { hurtPlayer((imp - 230) * 0.4); player.down = 0.9; addShake(8); }
  }
}
// ---------- climbing ----------
// Jump at a fence or a wall and press Space again while you are up against it and you climb over it to the far side;
// at the edge of something wide (a building's roof, a thick wall) you pull yourself up onto it. From the ground you
// climb straight up to CLIMB.ground; with a jump, up to CLIMB.reach above your feet.
const CLIMB = { reach: 36, ground: 24 };
// what stands in your way right in front of you at your height: { top, thin, th (half its thickness), nx, ny (the way
// out of it toward you), d (how far its face is) }, the tallest such thing, or null
function climbProbe() {
  const W = world, z = player.z, ca = Math.cos(player.dir), sa = Math.sin(player.dir), px = player.x + ca * 9, py = player.y + sa * 9;
  let best = null;
  const take = o => { if (!best || o.top > best.top) best = o; };
  const CG = W.CG, n = W.CGN;
  for (let gy = Math.floor((py - 30) / CG); gy <= Math.floor((py + 30) / CG); gy++) for (let gx = Math.floor((px - 30) / CG); gx <= Math.floor((px + 30) / CG); gx++) {
    if (gx < 0 || gy < 0 || gx >= n || gy >= n) continue;
    const k = gy * n + gx;
    for (const i of W.cW[k] || []) {
      const w = W.walls[i];
      // (not a cut's or a tunnel's walls, nor a pier or a column: their tops are the undersides of roads)
      if (z + 4 < w[4] - 6 || z > w[4] + w[5] || w[7] === 'trench' || w[7] === 'pier' || w[7] === 'leg') continue;
      const ax = w[0], ay = w[1], ex = w[2] - ax, ey = w[3] - ay, l2 = ex * ex + ey * ey, t = l2 > 0 ? clamp(((px - ax) * ex + (py - ay) * ey) / l2, 0, 1) : 0;
      const qx = ax + ex * t, qy = ay + ey * t, dp = Math.hypot(px - qx, py - qy) - w[6];
      if (dp > 6) continue;
      const vx = player.x - qx, vy = player.y - qy, vl = Math.hypot(vx, vy) || 1;
      take({ top: w[4] + w[5], thin: w[6] < 9, th: w[6], nx: vx / vl, ny: vy / vl, d: Math.max(0, vl - w[6]) });
    }
    for (const i of W.cB[k] || []) {
      const b = W.buildings[i];
      if (!(b.roofZ < 1e8) || z >= b.roofZ - 3) continue;
      const dx = px - b.x, dy = py - b.y, lx = dx * b.ca + dy * b.sa, ly = -dx * b.sa + dy * b.ca;
      if (Math.abs(lx) > b.hw + 3 || Math.abs(ly) > b.hd + 3) continue;
      // (its nearest face to you, and the way out of it)
      const ux = (player.x - b.x) * b.ca + (player.y - b.y) * b.sa, uy = -(player.x - b.x) * b.sa + (player.y - b.y) * b.ca;
      const [nlx, nly, dd] = Math.abs(ux) - b.hw > Math.abs(uy) - b.hd ? [Math.sign(ux) || 1, 0, Math.abs(ux) - b.hw] : [0, Math.sign(uy) || 1, Math.abs(uy) - b.hd];
      take({ top: b.roofZ, thin: false, th: 0, nx: nlx * b.ca - nly * b.sa, ny: nlx * b.sa + nly * b.ca, d: Math.max(0, dd) });
    }
  }
  return best;
}
function tryClimb() {
  if (player.down > 0 || player.climb || game.fade || player.chute || player.car || player.plane || INT.on) return false;
  // (a second press soon after a jump counts as in the air even if you have just come down: jump, jump again)
  const gz = groundAt(player.x, player.y, player.z + 2), air = player.z > gz + 1 || game.time - (player.jumpT || -9) < 0.7, o = climbProbe();
  if (!o) return false;
  const rise = o.top - player.z;
  if (rise <= 0 || rise > CLIMB.reach || (!air && rise > CLIMB.ground)) return false;
  // where you end up: over a thin wall, clear of its far side; onto a wide top, a step in from its edge
  const ix = -o.nx, iy = -o.ny, go = o.d + (o.thin ? 2 * o.th + 13 : 12);
  player.climb = { t: 0, T: (o.thin ? 0.5 : 0.55) + rise / 140, x0: player.x, y0: player.y, z0: player.z, x1: player.x + ix * go, y1: player.y + iy * go, top: o.top, thin: o.thin };
  player.dir = Math.atan2(iy, ix); player.vx = player.vy = 0; player.vz = 0;
  sfxThud(0.3, player.x, player.y);
  if (typeof BADGES !== 'undefined') BADGES.count('climbs');
  return true;
}
function updateClimb(dt) {
  const C = player.climb; C.t += dt;
  const k = clamp(C.t / C.T, 0, 1), sm = t => t * t * (3 - 2 * t), up = sm(clamp(k / 0.6, 0, 1)), across = sm(clamp((k - 0.3) / 0.7, 0, 1));
  // (up first, hands on the top, then over it or onto it)
  player.z = lerp(C.z0, C.top + (C.thin ? 4 : 1.5), up);
  player.x = lerp(C.x0, C.x1, across); player.y = lerp(C.y0, C.y1, across);
  player.anim += dt * 6;
  if (k >= 1) { player.climb = null; player.vz = C.thin ? 30 : 0; if (!C.thin) player.z = Math.max(player.z, groundAt(player.x, player.y, player.z + 2)); }
}
function knockPlayer(c, imp) {
  if (player.down > 0) return;
  player.down = 1.3; sfxThud(0.8, player.x, player.y); addShake(6);
}
function nearestEnterable() {
  let best = null, bd = 34;
  for (const c of carsAll()) {
    if (c.dead || Math.abs(c.z - player.z) > 14 || c.speed > 120) continue; // (at your height: up on a deck too)
    if (c.net && !SYNC.canClaim(c, 'enter')) continue; // (online: not one another player is driving, nor their own)
    const ca = Math.cos(c.a), sa = Math.sin(c.a), dx = player.x - c.x, dy = player.y - c.y;
    if (Math.abs(dx) > 80 || Math.abs(dy) > 80) continue;
    const lx = dx * ca + dy * sa, ly = -dx * sa + dy * ca;
    const d = Math.hypot(Math.max(0, Math.abs(lx) - c.len / 2), Math.max(0, Math.abs(ly) - c.wid / 2));
    if (d < bd) { bd = d; best = c; }
  }
  return best;
}
function enterCar(c) {
  if (c.net && !SYNC.claim(c, 'enter')) return; // (online: a car from the host's city becomes yours to drive, 09h_sync.js)
  INT.leave(); // (never indoors at the wheel)
  if (c.ai) {
    const ped = new Ped(clamp(Math.floor(c.x / T), 0, MAP - 1), clamp(Math.floor(c.y / T), 0, MAP - 1));
    const ca = Math.cos(c.a), sa = Math.sin(c.a);
    ped.x = c.x + sa * (c.wid / 2 + 9); ped.y = c.y - ca * (c.wid / 2 + 9);
    if (circleVsTiles(ped.x, ped.y, 5, true, _o, c.z)) { ped.x = c.x - sa * (c.wid / 2 + 9); ped.y = c.y + ca * (c.wid / 2 + 9); }
    ped.scare(player.x, player.y, 3); ped.say = 2; ped.sayText = pick(['Hey! My car!', 'Not cool!', 'Come back!']);
    game.peds.push(ped);
    c.ai = null;
    crime(c.cop ? 'copcar' : 'carjack');
  } else if (c.cop) crime('copcar');
  c.player = true; c.parked = false; c.touched = true; c.sleep = false; c.idle = 0; c.siren = false;
  c.inBrake = 0; c.inHand = false; c.inThr = 0; c.inRev = 0; c.inSteer = 0;
  player.car = c; player.down = 0;
  sfxDoor();
}
// getting out. At any speed: above BAIL_SPEED you bail out, thrown out of the door along the way the car is going, and
// tumble along the road until the speed is spent (bailOut); the car rolls on without you
const BAIL_SPEED = 70;
function exitCar() {
  const c = player.car;
  if (!c) return;
  const fast = c.speed > BAIL_SPEED;
  const ca = Math.cos(c.a), sa = Math.sin(c.a);
  const cand = [[sa, -ca, c.wid / 2 + 9], [-sa, ca, c.wid / 2 + 9], [ca, sa, c.len / 2 + 9], [-ca, -sa, c.len / 2 + 9]];
  for (const [ux, uy, d] of cand) {
    const x = c.x + ux * d, y = c.y + uy * d;
    if (circleVsTiles(x, y, 6, true, _o, c.z)) continue; // (at the car's height: up on a deck, its parapets)
    player.x = x; player.y = y; player.vx = player.vy = 0; player.dir = c.a; player.z = c.z; player.vz = 0;
    c.player = false; c.inThr = 0; c.inRev = 0; c.inSteer = 0; c.inBoost = false; c.boosting = false; c.inBrake = fast ? 0 : 1; c.inHand = false;
    player.car = null;
    sfxDoor();
    if (fast) bailOut(c, ux, uy);
    return;
  }
  toastOnce('No room to get out here', 2);
}
// bailing out at speed: you keep most of the car's speed, pushed a little out of the door's side, with a small hop off
// the seat, and tumble (the knocked-down pose) until it is spent. The faster, the longer the tumble. While thrown
// (player.fling) you slide along the road losing speed slowly; anything solid you hit stops you, and hurts in
// proportion to how fast you hit it (flingHit). Your own car cannot run you over for the first moment.
function bailOut(c, ux, uy) {
  const sp = c.speed;
  player.vx = c.vx * 0.82 + ux * 45; player.vy = c.vy * 0.82 + uy * 45; player.vz = 40 + Math.min(70, sp * 0.08);
  player.down = clamp(0.5 + sp / 420, 0.8, 2.6); player.fling = true; player.bailCar = c; player.bailT = game.time;
  addShake(Math.min(10, sp / 60)); sfxThud(Math.min(1, 0.3 + sp / 900), player.x, player.y);
}
function flingHit(v) {
  if (v < 110) return;
  hurtPlayer((v - 110) * 0.25); addShake(Math.min(12, v / 50)); sfxThud(Math.min(1, v / 500), player.x, player.y);
}
function toggleVehicle() {
  INT.check();
  if (player.plane) { exitPlane(); return; }
  if (player.car) { exitCar(); return; }
  if (player.down > 0 || player.z > groundAt(player.x, player.y, player.z + 2) + 4) return;
  const c = nearestEnterable(), p = nearestPlane();
  if (p && (!c || Math.hypot(p.x - player.x, p.y - player.y) < Math.hypot(c.x - player.x, c.y - player.y))) { enterPlane(p); return; }
  if (c) enterCar(c);
}
// ---------- the Cessna 172s at Creve Coeur Airport ----------
// A simple, forgiving flight model. Throttle (W and S) sets the engine; on the
// ground A and D steer the nose wheel and past rotation speed the up arrow (or pulling down on the stick)
// lifts the nose and it flies. In the air A and D bank, and the bank turns the plane; let go and the wings
// level. Too slow and the wings stop lifting: the nose drops and it sinks. Land gently, wings level and nose
// not down, or it crashes. E on the ground gets you out; E in the air jumps out, and gravity does the rest.
// Each type flies the same way with its own numbers (PLT): the Cessna is light and forgiving; the airliners
// at Lambert are heavy, need a long run to lift off and turn wide, and take 160 damage. reach is how near you
// must stand to board, side how far out of the door you step, cam the chase camera's distance, height and look
// ahead, shadow the size of its shadow on the ground.
const PLT = {
  cessna: { name: 'Cessna 172', thrust: 85, drag: 0.19, climbCost: 180, stall: 150, rotate: 175, hp: 70, reach: 70, side: 34, cam: [175, 40, 90], shadow: 70 },
  jet: { name: 'Airliner', thrust: 190, drag: 0.2, climbCost: 260, stall: 380, rotate: 420, hp: 160, reach: 175, side: 70, cam: [430, 92, 210], shadow: 250 },
};
const PL = PLT.cessna; // (the Cessna's numbers, which the tests read)
class Plane {
  constructor(s, color, type) {
    this.home = s; this.color = color; this.id = ++carSerial; this.type = type || 'cessna'; this.T = PLT[this.type];
    this.reset();
  }
  reset() {
    const s = this.home;
    Object.assign(this, { x: s.x, y: s.y, z: 0, a: s.a, pitch: 0, roll: 0, v: 0, vz: 0, thr: 0, prop: 0, air: false, dead: false, deadT: 0, pilot: false, hp: this.T.hp, gear: 1 });
    if (this.type === 'fighter') fjReset(this); // (the fighter's own flight state and weapons, 06d_fighter.js)
    if (this.type === 'gunship') gsReset(this); // (the gunship's, 06e_gunship.js)
  }
}
function spawnPlanes() {
  game.planes = (world.places.planes || []).map((s, i) => new Plane(s, ['#c4162a', '#1f8fff', '#2fae5f'][i % 3]));
  // the airliners at Lambert's gates, each in its own airline's colour (deep blue, red, teal, orange, navy, green)
  for (const [i, s] of (world.places.jets || []).entries()) game.planes.push(new Plane(s, ['#1d3f8f', '#b3202c', '#0f7d83', '#e0661c', '#22305c', '#2f7d3a', '#7a2a6a', '#c79a1e'][i % 8], 'jet'));
  fjSpawn(); // the F/A-18 at Lambert
  gsSpawn(); // the AC-130J on Lambert's north runway
}
function nearestPlane() {
  let best = null, bd = 1e9;
  for (const p of game.planes || []) { if (p.dead || Math.abs(p.v) > 30 || p.air || SYNC.planeBusy(p)) continue; const d = Math.hypot(player.x - p.x, player.y - p.y); if (d < p.T.reach && d < bd) { bd = d; best = p; } }
  return best;
}
function enterPlane(p) {
  INT.leave();
  if (NET.on) SYNC.claimPlane(p); // (online: yours to fly, and everyone sees it move)
  player.plane = p; p.pilot = true; player.vx = player.vy = 0; player.aimT = 0;
  sfxDoor();
  if (p.type === 'fighter') { toastOnce('W and S throttle, Shift afterburner, A and D roll, the arrows pitch. Space guns, J fires, Q weapons, V cockpit', 7); return; }
  if (p.type === 'gunship') { GS.view = 'pilot'; toastOnce('M and a click on the map: fly there and circle it. V the sensor, the mouse aims, click fires, Q weapons, O autopilot', 8); return; }
  toastOnce('W and S throttle, A and D steer and bank, the arrow keys climb and dive, E gets out', 6);
}
function exitPlane() {
  const p = player.plane;
  if (!p) return;
  if (!p.air && Math.abs(p.v) < 50) {
    const sx = -Math.sin(p.a), sy = Math.cos(p.a);
    player.x = p.x + sx * p.T.side; player.y = p.y + sy * p.T.side; player.z = p.z; player.vz = 0; p.thr = 0; p.v = 0;
  } else {
    // out of the door in flight: you keep some of the plane's speed and fall
    player.x = p.x; player.y = p.y; player.z = p.z - 6; player.vz = p.vz * 0.5;
    player.vx = Math.cos(p.a) * p.v * 0.35; player.vy = Math.sin(p.a) * p.v * 0.35;
    p.thr *= 0.5;
    toast('You jumped out!', 2.5);
  }
  player.dir = p.a; player.plane = null; p.pilot = false;
  sfxDoor();
}
// water: it came down in a river (no fire); soft: gently enough that you climb out and swim instead of being knocked out
function crashPlane(p, water, soft) {
  if (p.dead) return;
  p.dead = true; p.deadT = 0; p.v = 0; p.vz = 0; p.thr = 0; p.z = Math.max(groundAt(p.x, p.y, p.z + 5), waterTop(p.x, p.y) - 4); // (a wreck in the river sits low in the water)
  addShake(16); sfxThud(1, p.x, p.y);
  if (!water) fxBoom(p.x, p.y, p.z, p.type === 'jet' || p.type === 'gunship' ? 2.6 : p.type === 'cessna' ? 1.3 : 1.8); // (06c_fx.js)
  if (water) RIVER.splash(p.x, p.y, p.type === 'jet' ? 1.8 : 1.2);
  if (player.plane === p && water && soft) {
    // (a gentle ditching: out of the door and into the water, 02c_river.js)
    player.plane = null; p.pilot = false;
    player.x = p.x + Math.sin(p.a) * 30; player.y = p.y - Math.cos(p.a) * 30; player.z = RIVER.WL - 4; player.vx = player.vy = player.vz = 0; player.dir = p.a;
    bigBanner('Ditched', 'The plane is gone, but you got out. Swim for the bank.', '#7fe3ff', 3);
    return;
  }
  if (player.plane === p) {
    player.plane = null; p.pilot = false;
    player.x = p.x; player.y = p.y; player.z = p.z; player.vz = 0;
    toast(water ? 'You ditched in the river' : 'You crashed the plane', 3);
    knockOut({ x: p.x, y: p.y, z: p.z, size: p.type === 'jet' ? 2.6 : p.type === 'cessna' ? 1.3 : 1.8 });
  }
}
function updatePlane(p, dt) {
  if (p.type === 'fighter') { fjUpdate(p, dt); return; } // (the fighter flies with its own model, 06d_fighter.js)
  if (p.type === 'gunship') { gsUpdate(p, dt); return; } // (and the gunship with its own, 06e_gunship.js)
  if (p.dead) {
    // the wreck is cleared away after a while, and a fresh plane waits on the apron again
    p.deadT += dt;
    if (p.deadT > 30 && Math.hypot(p.home.x - PP.x, p.home.y - PP.y) > 1500) { p.reset(); if (p.own) { p.own = false; SYNC.emit('ph', 0, game.planes.indexOf(p)); } }
    return;
  }
  const flying = player.plane === p;
  let thrIn = 0, pitchIn = 0, rollIn = 0;
  if (flying && !game.fade) {
    thrIn = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0);
    pitchIn = (keys.ArrowUp ? 1 : 0) - (keys.ArrowDown ? 1 : 0);
    rollIn = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    pitchIn = clamp(pitchIn, -1, 1); rollIn = clamp(rollIn, -1, 1);
  }
  if (flying) p.thr = clamp(p.thr + clamp(thrIn, -1, 1) * dt * 0.7, 0, 1);
  else if (p.air) p.thr = Math.max(0, p.thr - dt * 0.15);
  else p.thr = 0;
  p.prop += dt * (6 + p.thr * 45);
  const gz = Math.max(groundAt(p.x, p.y, p.z + 5), waterTop(p.x, p.y)), onGround = p.z <= gz + 0.5 && p.vz <= 0.5; // (on the water: its surface, 02c_river.js)
  const rough = onGround && tileAt(p.x, p.y) !== PAVE && tileAt(p.x, p.y) !== ROAD;
  const brake = onGround && flying && thrIn < 0 && p.thr === 0;
  const Q = p.T, acc = p.thr * Q.thrust - Q.drag * p.v - Q.climbCost * Math.sin(p.pitch) - (onGround ? (brake ? 140 : 10) + (rough ? 45 : 0) : 0);
  // held still on the brake, S pushes it back slowly (out of a gate); let go and it stops
  if (brake && p.v <= 2) p.v = Math.max(-22, p.v - 30 * dt);
  else if (p.v < 0) p.v = Math.min(0, p.v + 40 * dt);
  else p.v = Math.max(0, p.v + acc * dt);
  if (onGround) {
    p.roll += -p.roll * Math.min(1, dt * 6);
    p.a += rollIn * dt * 0.9 * Math.min(1, p.v / 40);
    if (pitchIn > 0.2 && p.v > Q.rotate) p.pitch = Math.min(0.22, p.pitch + dt * 0.5);
    else p.pitch += -p.pitch * Math.min(1, dt * 4);
    p.vz = p.v * Math.sin(Math.max(0, p.pitch));
    p.air = p.vz > 1 && p.v > Q.rotate;
  } else {
    p.air = true;
    p.roll += (rollIn * 0.8 - p.roll) * Math.min(1, dt * 2.2);
    p.a += Math.tan(p.roll) * 200 / Math.max(120, p.v) * dt;
    p.pitch = clamp(p.pitch + pitchIn * dt * 0.8, -0.55, 0.45);
    const lift = clamp((p.v - (Q.stall - 40)) / 40, 0, 1);
    if (lift < 1) p.pitch = Math.max(-0.55, p.pitch - (1 - lift) * dt * 0.6);
    p.vz = p.v * Math.sin(p.pitch) * lift - (1 - lift) * 160;
  }
  const hv = p.v * Math.cos(p.pitch);
  p.x += Math.cos(p.a) * hv * dt; p.y += Math.sin(p.a) * hv * dt; p.z += p.vz * dt;
  // the edge of the map turns you back
  const m = 300;
  if (p.x < m || p.y < m || p.x > WORLD - m || p.y > WORLD - m) { p.x = clamp(p.x, m, WORLD - m); p.y = clamp(p.y, m, WORLD - m); p.a += Math.PI * dt; if (flying) toastOnce('That is the edge of the map', 3); }
  const g2 = Math.max(groundAt(p.x, p.y, p.z + 5), waterTop(p.x, p.y));
  if (p.z <= g2 || (p.z <= g2 + 0.5 && p.vz <= 0.5)) {
    const wet = g2 === RIVER.WL && waterTop(p.x, p.y) > groundAt(p.x, p.y, p.z + 5);
    if (p.air && (p.vz < -170 || Math.abs(p.roll) > 0.45 || p.pitch < -0.22)) { crashPlane(p, wet); return; }
    if (wet) { crashPlane(p, true, true); return; }
    if (p.air && flying) toastOnce('Touchdown', 2);
    p.z = g2; if (p.vz < 0) p.vz = 0; if (p.pitch < 0) p.pitch = 0; p.air = false;
  }
  // buildings and big trees in the way
  const tx = Math.floor(p.x / T), ty = Math.floor(p.y / T);
  if (tx >= 0 && ty >= 0 && tx < MAP && ty < MAP) {
    const hg = world.hgt[ty * MAP + tx];
    if (hg > 0 && p.z < hg - 2) { crashPlane(p); return; }
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const L = world.tGrid.get((ty + dy) * MAP + tx + dx);
      if (L) for (const t of L) if (t.kind && !t.gone && p.z < t.h * 0.85 && Math.hypot(t.x - p.x, t.y - p.y) < t.r * 0.7 + 10) { crashPlane(p); return; }
    }
  }
  // the airliner's wheels fold away once it is well clear of the ground, and come down again low
  if (p.type === 'jet') { const hgt = p.z - groundAt(p.x, p.y, p.z + 5); p.gear = clamp(p.gear + (p.air && hgt > 60 ? -dt : hgt < 45 ? dt : 0) * 0.6, 0, 1); }
  if (flying) { player.x = p.x; player.y = p.y; player.z = p.z; player.dir = p.a; }
}
function updatePlanes(dt) { for (const p of game.planes || []) if (!p.net) updatePlane(p, dt); updateRings(); } // (p.net: another player is flying it)

// ---------- rings in the sky ----------
// RING_N rings hang in a loop over St. Charles, the river and the airport, at different heights, each
// facing along the loop. Fly the Cessna through one (either way) for RING_PAY; all of them pays RING_ALL
// more. save.rings has one bit per ring collected.
const RING_N = 20, RING_R = 82, RING_PAY = 150, RING_ALL = 3000;
function initRings() {
  const cx = 0.226 * WORLD, cy = 0.275 * WORLD, rx = 0.085 * WORLD, ry = 0.105 * WORLD;
  world.rings = [];
  for (let k = 0; k < RING_N; k++) {
    const th = k / RING_N * TAU + 0.4, x = cx + Math.cos(th) * rx, y = cy + Math.sin(th) * ry;
    const tx = clamp(Math.floor(x / T), 0, MAP - 1), ty = clamp(Math.floor(y / T), 0, MAP - 1);
    const z = Math.max(240 + 130 * Math.sin(th * 3) + 60 * Math.cos(th * 5), world.hgt[ty * MAP + tx] + 140);
    // facing along the loop: the tangent of the ellipse at this point
    world.rings.push({ id: k, x, y, z, a: Math.atan2(Math.cos(th) * ry, -Math.sin(th) * rx), dn: null });
  }
}
function updateRings() {
  const p = player.plane;
  if (!p || !world.rings) return;
  for (const r of world.rings) {
    if (save.rings & (1 << r.id)) continue;
    const dx = p.x - r.x, dy = p.y - r.y;
    if (Math.abs(dx) > 400 || Math.abs(dy) > 400) { r.dn = null; continue; }
    const ca = Math.cos(r.a), sa = Math.sin(r.a), dn = dx * ca + dy * sa, side = -dx * sa + dy * ca, up = p.z - r.z;
    // passed through: crossed the ring's face this frame, inside its circle
    if (r.dn !== null && Math.sign(dn) !== Math.sign(r.dn) && Math.hypot(side, up) < RING_R) {
      save.rings |= 1 << r.id; save.cash += RING_PAY;
      let n = 0; for (let k = 0; k < RING_N; k++) if (save.rings & (1 << k)) n++;
      if (n >= RING_N) { save.cash += RING_ALL; bigBanner('Every ring!', 'All ' + RING_N + ' sky rings flown. ' + money(RING_ALL) + ' bonus.', '#ffb347', 4); }
      else toast('Ring ' + n + ' of ' + RING_N + '  +' + money(RING_PAY), 2.2);
      sfxPickup(); persist();
    }
    r.dn = dn;
  }
}


// ---------- traffic ----------
let scanWho = null;
function scanAhead(c, inTurn) {
  const ca = Math.cos(c.a), sa = Math.sin(c.a);
  const L = (inTurn ? 16 : 28) + Math.max(0, c.u) * 0.75 + c.len * 0.5, half = c.wid * 0.5 + (inTurn ? 2 : 5);
  let best = 1e9; scanWho = null;
  const reach = L + 40;
  const test = (ox, oy, orad, w) => {
    const dx = ox - c.x, dy = oy - c.y;
    if (dx > reach || dx < -reach || dy > reach || dy < -reach) return;
    const df = dx * ca + dy * sa;
    if (df <= 0 || df > L + orad) return;
    const dl = -dx * sa + dy * ca;
    if (Math.abs(dl) > half + orad) return;
    const gap = df - c.len * 0.5 - orad;
    if (gap < best) { best = gap; scanWho = w; }
  };
  for (const o of game.cars) if (o !== c && o.z < 20) test(o.x, o.y, o.wid * 0.5 + 4, o.player ? 'player' : 'car');
  for (const p of game.peds) if (p.state !== 'flee' && p.state !== 'down') test(p.x, p.y, 6, 'ped'); // (not someone lying in the road: they are driven over)
  if (!player.car && !player.plane && game.state !== 'title') test(player.x, player.y, 6, 'player');
  if (NET.on) SYNC.scan(test); // (online: other players, their cars, and the host's city's copies, 09h_sync.js)
  return best;
}
// Traffic drives along the road graph: down its lane of the current edge, through the junction on a smooth
// curve, then along the next edge it picked. The queue q holds the points ahead: k 0 a lane point, k 1 the
// stop line at the end of an edge (with that junction's light or stop sign), k 2 a point of the junction curve.
// Each point carries v, the speed for it (slower on bends and through turns).
const _lp = [0, 0, 0, 0, 0], _lq = [0, 0, 0, 0, 0];
class TrafficAI {
  constructor(car, e, fwd, lane, s) {
    this.car = car; this.e = e; this.fwd = fwd; this.lane = lane; this.s = s;
    this.q = []; this.cruise = rr(0.86, 1.1); this.scanN = 0; this.gap = 1e9; this.who = null; this.blockT = 0; this.ignoreT = 0; this.crashT = 0; this.lostT = 0; this.prevD = 1e9; this.honkT = 0; this.lost = false; this.stopT = 0;
    this.plan();
  }
  crash(imp) { this.crashT = Math.min(2.6, 0.5 + imp / 220); }
  plan() {
    const W = world, e = this.e, fwd = this.fwd, endN = fwd ? e.b : e.a, N = W.nodes[endN];
    const dead = N.ends.length === 1 && !e.oneway;
    const sp = e.speed * this.cruise, sEnd = Math.max(this.s + 1, e.len - (dead ? Math.min(46, e.len * 0.4) : N.r));
    for (let s = this.s + 44; s < sEnd - 12; s += 44) {
      lanePoint(e, fwd, this.lane, s, _lp); lanePoint(e, fwd, this.lane, Math.min(sEnd, s + 60), _lq);
      // slow down for bends: the sharper the turn over the next stretch, the lower the speed
      const turn = Math.abs(angNorm(Math.atan2(_lq[3], _lq[2]) - Math.atan2(_lp[3], _lp[2])));
      this.q.push({ x: _lp[0], y: _lp[1], k: 0, v: turn > 0.02 ? Math.min(sp, Math.sqrt(230 * 60 / turn)) : sp });
    }
    lanePoint(e, fwd, this.lane, sEnd, _lp);
    const p0x = _lp[0], p0y = _lp[1], t0x = _lp[2], t0y = _lp[3];
    // the ways on from this junction, straight on preferred; highways mostly carry on
    const opts = [];
    N.ends.forEach((id, k) => {
      const e2 = W.edges[id];
      if (id === e.id) return;
      const f2 = e2.a === endN;
      if (!canDrive(e2, f2)) return;
      const u = N.dir[k], turn = angNorm(Math.atan2(u[1], u[0]) - Math.atan2(t0y, t0x));
      let w = Math.abs(turn) < 0.5 ? 3 : 1;
      if (e.kind === 'carriage') w = e2.kind === 'carriage' ? 8 : 1;
      if (e2.kind === 'local' && e.kind !== 'local') w *= 0.6;
      opts.push({ e2, f2, turn, w });
    });
    let o;
    if (!opts.length) {
      if (e.oneway) { this.lost = true; return; }
      o = { e2: e, f2: !fwd, turn: Math.PI, w: 1 }; // a dead end: turn round
    } else {
      let sum = 0; for (const q of opts) sum += q.w;
      let r = Math.random() * sum; o = opts[opts.length - 1];
      for (const q of opts) { r -= q.w; if (r <= 0) { o = q; break; } }
    }
    const e2 = o.e2, f2 = o.f2, turn = o.turn;
    let lane2;
    if (e2.oneway) lane2 = e.kind === 'ramp' && e2.kind === 'carriage' ? e2.lanes - 1 : e2.kind === 'ramp' ? 0 : clamp(this.lane, 0, e2.lanes - 1);
    // (onto or off a river bridge's two lanes where the lane that ends is the left one, the double-deck's lower deck:
    // the lanes that carry on are one along, 02b_city.js)
    if (e2.oneway && e.kind === 'carriage' && e2.kind === 'carriage') {
      if (e2.tpS === -1 && e2.lanes < e.lanes) lane2 = clamp(this.lane - 1, 0, e2.lanes - 1);
      else if (e.tpS === -1 && e.lanes < e2.lanes) lane2 = clamp(this.lane + 1, 0, e2.lanes - 1);
    }
    else lane2 = turn > 0.5 ? e2.lanes - 1 : turn < -0.5 ? 0 : Math.min(this.lane, e2.lanes - 1);
    const k0 = N.ends.indexOf(e.id);
    const major = N.minor && (e.kind === 'street' || e.kind === 'avenue');
    this.q.push({ x: p0x, y: p0y, k: 1, node: endN, grp: N.grp[k0] || 0, sig: major ? 0 : N.sig, v: sp });
    if (e2 === e) {
      // round the turning circle at the end of a cul-de-sac and come back up the other side
      const rx = -t0y, ry = t0x, cx = N.x - t0x * 8, cy = N.y - t0y * 8, R = 36;
      for (const [a, f] of [[0.9, 0.55], [0.35, 0.95], [0, 1], [-0.35, 0.95], [-0.9, 0.55]]) this.q.push({ x: cx + rx * R * a + t0x * R * f, y: cy + ry * R * a + t0y * R * f, k: 2, v: 42, turn: Math.PI });
      const s2 = Math.min(46, e.len * 0.4);
      lanePoint(e, !fwd, 0, s2, _lp);
      this.q.push({ x: _lp[0], y: _lp[1], k: 2, v: 60, turn: Math.PI });
      this.e = e; this.fwd = !fwd; this.lane = 0; this.s = s2;
      return;
    }
    const r2 = e2 === e ? 0 : N.r;
    lanePoint(e2, f2, lane2, Math.min(r2, e2.len * 0.5), _lp);
    const p2x = _lp[0], p2y = _lp[1], t2x = _lp[2], t2y = _lp[3];
    // the bend through the junction: a curve whose middle sits where the two lanes' lines meet
    let p1x = (p0x + p2x) / 2, p1y = (p0y + p2y) / 2;
    const den = t0x * t2y - t0y * t2x;
    if (Math.abs(den) > 0.15) {
      const qx = p2x - p0x, qy = p2y - p0y, tt = (qx * t2y - qy * t2x) / den;
      if (tt > 0 && tt < 400) { p1x = p0x + t0x * tt; p1y = p0y + t0y * tt; }
    } else if (Math.abs(turn) > 2) { p1x = p0x + t0x * 70; p1y = p0y + t0y * 70; }
    const at = Math.abs(turn), vj = at < 0.3 ? sp : Math.max(38, Math.min(sp, 60 + 95 * (1 - at / Math.PI)));
    for (const t of [0.35, 0.7, 1]) {
      const u = 1 - t;
      this.q.push({ x: u * u * p0x + 2 * u * t * p1x + t * t * p2x, y: u * u * p0y + 2 * u * t * p1y + t * t * p2y, k: 2, v: vj, turn });
    }
    this.e = e2; this.fwd = f2; this.lane = lane2; this.s = Math.min(r2, e2.len * 0.5);
  }
  stopWp() {
    for (const w of this.q) { if (w.k === 2) return null; if (w.k === 1) return w; }
    return null;
  }
  update(dt) {
    const c = this.car;
    if (c.dead || c.health <= 0 || this.lost) { c.inThr = 0; c.inBrake = 1; c.inSteer = 0; return; }
    if (this.crashT > 0) { this.crashT -= dt; c.inThr = 0; c.inBrake = 0.7; c.inSteer = 0; return; }
    // wedged against a wall or a building: back out a little, steering the other way, then try again
    if (this.revT > 0) { this.revT -= dt; c.inThr = 0; c.inBrake = 0; c.inRev = 1; c.inSteer = -this.revSteer; if (this.revT <= 0) c.inRev = 0; return; }
    if (c.inThr > 0.5 && c.speed < 8) { this.stuckT += dt; if (this.stuckT > 1.5) { this.stuckT = 0; this.revT = 1; this.revSteer = c.inSteer || 1; } } else this.stuckT = Math.max(0, this.stuckT - dt);
    if (this.q.length < 6) this.plan();
    let wp = this.q[0];
    if (!wp) { c.inThr = 0; c.inBrake = 1; return; }
    let dx = wp.x - c.x, dy = wp.y - c.y, d = Math.hypot(dx, dy);
    const ca = Math.cos(c.a), sa = Math.sin(c.a);
    const passed = d < 20 || (wp.k !== 2 && d < 90 && dx * ca + dy * sa < 0) || (wp.k === 2 && d < 60 && d > this.prevD + 0.25);
    if (passed) {
      this.q.shift(); this.prevD = 1e9; wp = this.q[0];
      if (!wp) return;
      dx = wp.x - c.x; dy = wp.y - c.y; d = Math.hypot(dx, dy);
    } else this.prevD = d;
    if (d > 220) { this.lostT += dt; if (this.lostT > 4) this.lost = true; } else this.lostT = 0;
    let tx = wp.x, ty = wp.y;
    if (d < 50 && this.q[1]) { const t = (1 - d / 50) * 0.6; tx = lerp(tx, this.q[1].x, t); ty = lerp(ty, this.q[1].y, t); }
    // gentler steering at highway speed, so cars do not weave into the barriers
    c.inSteer = clamp(angNorm(Math.atan2(ty - c.y, tx - c.x) - c.a) * 2.4 * clamp(170 / Math.max(170, c.speed), 0.45, 1), -1, 1);
    // the speed to aim for: this point's, or less if a slower point ahead needs braking for
    let vT = wp.v, run = d;
    for (let k = 1; k < Math.min(this.q.length, 6); k++) {
      const a = this.q[k - 1], b = this.q[k]; run += Math.hypot(b.x - a.x, b.y - a.y);
      vT = Math.min(vT, Math.sqrt(b.v * b.v + 2 * 190 * run));
    }
    const st = this.stopWp();
    if (st) {
      const ds = Math.hypot(st.x - c.x, st.y - c.y);
      if (st.sig === 1) {
        const ls = lightState(st.node, st.grp);
        if (ls === 2 || (ls === 1 && ds > 30)) vT = Math.min(vT, Math.sqrt(2 * 170 * Math.max(0, ds - 4)));
      } else if (st.sig === 2 && !st.done) {
        vT = Math.min(vT, Math.sqrt(2 * 170 * Math.max(0, ds - 5)));
        if (ds < 24 && c.speed < 10) { this.stopT += dt; if (this.stopT > 0.6) { st.done = true; this.stopT = 0; } }
      }
    }
    // a level crossing ahead with its gates down (08z_fill.js): stop short of it
    { const g = fillRailGap(c); if (g < 1e8) vT = Math.min(vT, Math.sqrt(2 * 170 * Math.max(0, g - 4))); }
    if (this.ignoreT > 0) this.ignoreT -= dt;
    else {
      // looking ahead for cars and people is the costliest part, so it is done every third step
      if (--this.scanN <= 0) { this.scanN = 3; this.gap = scanAhead(c, wp.k === 2 && Math.abs(wp.turn || 0) > 0.3); this.who = scanWho; }
      const gap = this.gap, who = this.who;
      if (gap < 1e8) vT = Math.min(vT, Math.sqrt(2 * 230 * Math.max(0, gap - 10)));
      if (gap < 34 && c.speed < 15) {
        this.blockT += dt;
        if (who === 'player' && this.blockT > 1.2 && this.honkT <= 0) { sfxHorn(c.x, c.y); this.honkT = 3.5; }
        if (this.blockT > 4.5 && who !== 'player') { this.ignoreT = 1.3; this.blockT = 0; }
      } else this.blockT = Math.max(0, this.blockT - dt);
    }
    this.honkT -= dt;
    const u = c.u;
    if (vT < 4 && u < 20) { c.inThr = 0; c.inBrake = 1; }
    else if (vT > u + 4) { c.inThr = clamp((vT - u) / 45, 0.12, 1); c.inBrake = 0; }
    else if (vT < u - 4) { c.inThr = 0; c.inBrake = clamp((u - vT) / 70, 0.08, 1); }
    else { c.inThr = 0.2; c.inBrake = 0; }
  }
}
// a new traffic car on a random road in a ring around (fx, fy), out of sight unless anywhere is set
function spawnTraffic(fx, fy, anywhere) {
  const W = world, R = viewR(), dMin = anywhere ? 0 : Math.max(650, R * 0.5), dMax = anywhere ? 1500 : R + 600;
  for (let tries = 0; tries < (anywhere ? 40 : 18); tries++) {
    const a = rr(0, TAU), r = rr(dMin, dMax), px = fx + Math.cos(a) * r, py = fy + Math.sin(a) * r;
    const gx = Math.floor(px / W.EG), gy = Math.floor(py / W.EG);
    if (gx < 0 || gy < 0 || gx >= W.EGN || gy >= W.EGN) continue;
    const L = W.eGrid[gy * W.EGN + gx];
    if (!L.length) continue;
    const e = W.edges[pick(L)];
    // a third of the traffic is on highways and ramps: let local streets be passed over more often
    if (e.kind === 'local' && Math.random() < 0.35) continue;
    const ra = W.nodes[e.a].r + 20, rb = W.nodes[e.b].r + 30;
    if (e.len < ra + rb + 20) continue;
    const fwd = e.oneway ? true : Math.random() < 0.5, lane = ri(0, e.lanes - 1), s = rr(ra, e.len - rb);
    lanePoint(e, fwd, lane, s, _lp);
    if (_lp[4] > 1) continue;
    const x = _lp[0], y = _lp[1], dd = Math.hypot(x - fx, y - fy);
    if (dd < dMin || dd > dMax || (!anywhere && onScreen(x, y, 80)) || ruinDead(x, y)) continue; // (nothing drives in a nuke's dead zone)
    if (game.cars.some(c => Math.abs(c.x - x) < 70 && Math.abs(c.y - y) < 70)) continue;
    const c = new Car(pick(TRAFFIC_MIX), x, y, Math.atan2(_lp[3], _lp[2]));
    c.ai = new TrafficAI(c, e, fwd, lane, s);
    const sp = e.speed * c.ai.cruise * 0.8; c.vx = _lp[2] * sp; c.vy = _lp[3] * sp;
    game.cars.push(c);
    return c;
  }
  return null;
}

// ---------- line of sight and the police flow field ----------
function lineOfSight(x0, y0, x1, y1, water) {
  let tx = Math.floor(x0 / T), ty = Math.floor(y0 / T);
  const ex = Math.floor(x1 / T), ey = Math.floor(y1 / T), dx = x1 - x0, dy = y1 - y0;
  const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1;
  const tdx = dx !== 0 ? Math.abs(T / dx) : 1e9, tdy = dy !== 0 ? Math.abs(T / dy) : 1e9;
  let tmx = dx !== 0 ? (sx > 0 ? (tx + 1) * T - x0 : x0 - tx * T) / Math.abs(dx) : 1e9;
  let tmy = dy !== 0 ? (sy > 0 ? (ty + 1) * T - y0 : y0 - ty * T) / Math.abs(dy) : 1e9;
  let steps = Math.abs(ex - tx) + Math.abs(ey - ty);
  const blocked = () => { const t = tile(tx, ty); return t === SOLID || (water && (tx < 0 || ty < 0 || tx >= MAP || ty >= MAP || world.nogo[ty * MAP + tx] === 1)); };
  if (blocked()) return false;
  while (steps-- > 0) {
    if (tmx < tmy) { tmx += tdx; tx += sx; } else { tmy += tdy; ty += sy; }
    if (blocked()) return false;
  }
  return true;
}
function clearLine(x0, y0, x1, y1) {
  if (!lineOfSight(x0, y0, x1, y1, true)) return false;
  const dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy) || 1, ox = -dy / d * 10, oy = dx / d * 10;
  return lineOfSight(x0 + ox, y0 + oy, x1 + ox, y1 + oy, true) && lineOfSight(x0 - ox, y0 - oy, x1 - ox, y1 - oy, true);
}
const flow = { dist: new Int32Array(MAP * MAP), queue: new Int32Array(MAP * MAP), src: -1 };
function updateFlow(px, py) {
  const tx = clamp(Math.floor(px / T), 0, MAP - 1), ty = clamp(Math.floor(py / T), 0, MAP - 1), src = ty * MAP + tx;
  const D = flow.dist, Q = flow.queue, ng = world.nogo;
  flow.src = src; D.fill(-1);
  let h = 0, n = 0;
  D[src] = 0; Q[n++] = src;
  while (h < n) {
    const cur = Q[h++], cd = D[cur];
    if (cd > 160) continue;
    const cx = cur % MAP;
    if (cx > 0) { const k = cur - 1; if (D[k] < 0 && !ng[k]) { D[k] = cd + 1; Q[n++] = k; } }
    if (cx < MAP - 1) { const k = cur + 1; if (D[k] < 0 && !ng[k]) { D[k] = cd + 1; Q[n++] = k; } }
    if (cur >= MAP) { const k = cur - MAP; if (D[k] < 0 && !ng[k]) { D[k] = cd + 1; Q[n++] = k; } }
    if (cur < MAP * (MAP - 1)) { const k = cur + MAP; if (D[k] < 0 && !ng[k]) { D[k] = cd + 1; Q[n++] = k; } }
  }
}
function flowTarget(x, y) {
  const D = flow.dist, tx = Math.floor(x / T), ty = Math.floor(y / T);
  if (tx < 0 || ty < 0 || tx >= MAP || ty >= MAP) return null;
  let cur = ty * MAP + tx;
  if (D[cur] < 0) {
    let found = -1;
    for (let d = 0; d < 4; d++) { const nx = tx + DX[d], ny = ty + DY[d]; if (nx >= 0 && ny >= 0 && nx < MAP && ny < MAP && D[ny * MAP + nx] >= 0) { found = ny * MAP + nx; break; } }
    if (found < 0) return null;
    cur = found;
  }
  const path = [];
  let prev = -1;
  for (let k = 0; k < 9; k++) {
    const cd = D[cur];
    if (cd <= 0) break;
    const cx = cur % MAP, cy = (cur - cx) / MAP;
    let nxt = -1;
    for (let o = 0; o < 4; o++) {
      const d = prev >= 0 ? (prev + [0, 1, 3, 2][o]) % 4 : o;
      const nx = cx + DX[d], ny = cy + DY[d];
      if (nx < 0 || ny < 0 || nx >= MAP || ny >= MAP) continue;
      if (D[ny * MAP + nx] === cd - 1) { nxt = ny * MAP + nx; prev = d; break; }
    }
    if (nxt < 0) break;
    cur = nxt; path.push(cur);
  }
  for (let k = path.length - 1; k >= 0; k--) {
    const px = (path[k] % MAP + 0.5) * T, py = (Math.floor(path[k] / MAP) + 0.5) * T;
    if (k === 0 || clearLine(x, y, px, py)) return [px, py];
  }
  return null;
}

// ---------- police ----------
class PoliceAI {
  constructor(car) { this.car = car; this.revT = 0; this.stuckT = 0; this.tgt = null; this.tgtT = 0; this.leave = false; this.fireT = rr(0.6, 1.6); this.block = false; this.blockUntil = 0; car.siren = true; car.cop = true; }
  tryShoot(dt, d) {
    const lvl = heatLevel();
    if (game.fade) return;
    if (lvl < 3 || d > 430) { this.fireT = Math.max(this.fireT, 0.4); return; }
    this.fireT -= dt;
    if (this.fireT > 0) return;
    const c = this.car;
    this.fireT = rr(0.55, 1.05) / (1 + 0.2 * (lvl - 3));
    const lead = d / 1500, inacc = 0.05 + d / 3200 + Math.hypot(PP.vx, PP.vy) / 2600;
    const ang = Math.atan2(PP.y + PP.vy * lead - c.y, PP.x + PP.vx * lead - c.x) + rr(-inacc, inacc);
    const mx = c.x + Math.cos(ang) * 14, my = c.y + Math.sin(ang) * 14, z0 = c.z + 12;
    shoot(mx, my, ang, PP.foot ? 7 : 4.5, 430, true, c, false, null, z0, shotAtMe(mx, my, z0));
    PZ = z0; addPart('flash', mx, my, 0, 0, 0.06, 8, '', true, 0, 0); PZ = null;
    sfxShot(0, mx, my);
  }
  avoid(c) {
    const ca = Math.cos(c.a), sa = Math.sin(c.a), L = 40 + Math.max(0, c.u) * 0.35;
    let best = 1e9, side = 0;
    for (const o of carsAll()) {
      if (o === c || o.player || o.z > 20) continue;
      const dx = o.x - c.x, dy = o.y - c.y;
      if (Math.abs(dx) > 180 || Math.abs(dy) > 180) continue;
      const df = dx * ca + dy * sa;
      if (df <= 0 || df > L + o.len / 2) continue;
      const dl = -dx * sa + dy * ca;
      if (Math.abs(dl) > c.wid / 2 + o.wid / 2 + 6) continue;
      if (df < best) { best = df; side = dl > 0 ? -1 : 1; }
    }
    return best < 1e9 ? side * clamp(1 - best / (L + 30), 0.3, 1) : 0;
  }
  update(dt) {
    const c = this.car;
    if (c.dead || c.health <= 0) { c.siren = false; c.inThr = 0; c.inBrake = 1; c.inRev = 0; return; }
    if (game.heat < 1) this.leave = true;
    if (this.leave) { c.siren = false; c.inThr = 0; c.inRev = 0; c.inBrake = 1; c.inSteer = 0; c.inHand = false; return; }
    if (this.wait) {
      // parked while its officers are out on foot; drives on if you get away from them
      c.siren = true; c.inThr = 0; c.inRev = 0; c.inBrake = 1; c.inSteer = 0; c.inHand = false;
      if (Math.hypot(PP.x - c.x, PP.y - c.y) > 520) {
        // you got away: officers near the car get back in and it drives on after you
        this.wait = false;
        for (let k = game.peds.length - 1; k >= 0; k--) { const p = game.peds[k]; if (p.cop && p.car === c && p.state !== 'down' && Math.hypot(p.x - c.x, p.y - c.y) < 160) { game.peds.splice(k, 1); this.dropped = false; } }
      }
      return;
    }
    if (this.block) {
      c.siren = true; c.inThr = 0; c.inRev = 0; c.inBrake = 1; c.inSteer = 0; c.inHand = false;
      const d0 = Math.hypot(PP.x - c.x, PP.y - c.y);
      if (d0 < 520 && lineOfSight(c.x, c.y, PP.x, PP.y, false)) { game.seen = true; this.tryShoot(dt, d0); }
      if (d0 < 140 || game.time > this.blockUntil) this.block = false;
      return;
    }
    const dx = PP.x - c.x, dy = PP.y - c.y, d = Math.hypot(dx, dy);
    const los = d < 520 && lineOfSight(c.x, c.y, PP.x, PP.y, false);
    if (los) { game.seen = true; this.tryShoot(dt, d); }
    let tx = PP.x, ty = PP.y;
    if (los && d < 320 && clearLine(c.x, c.y, PP.x, PP.y)) { const lead = PP.foot ? 0 : Math.min(0.75, d / 420); tx = PP.x + PP.vx * lead; ty = PP.y + PP.vy * lead; }
    else {
      this.tgtT -= dt;
      if (this.tgtT <= 0 || !this.tgt) { this.tgt = flowTarget(c.x, c.y); this.tgtT = 0.18; }
      if (this.tgt) { tx = this.tgt[0]; ty = this.tgt[1]; }
    }
    const da = angNorm(Math.atan2(ty - c.y, tx - c.x) - c.a);
    if (this.revT > 0) { this.revT -= dt; c.inThr = 0; c.inBrake = 0; c.inRev = 1; c.inSteer = da > 0 ? -1 : 1; c.inHand = false; return; }
    c.inRev = 0;
    c.inSteer = clamp(da * 2.5 + this.avoid(c) * 0.9, -1, 1);
    let vT = c.spec.vmax * (0.7 + 0.06 * heatLevel()) * clamp(1 - Math.abs(da) / 1.5, 0.28, 1);
    const pv = Math.hypot(PP.vx, PP.vy);
    if (heatLevel() <= 3) {
      // one to three stars: pull up a short way off and let the officers get out, rather than ram you
      if (PP.foot && d < 220) vT = Math.min(vT, Math.max(0, (d - 70) * 1.4));
      else if (d < 200) vT = Math.min(vT, Math.max(0, pv * 0.95 + (d - 110) * 1.6));
    }
    else if (PP.foot && d < 190) vT = Math.min(vT, Math.max(0, d * 1.2 - 45));
    else if (d < 130 && pv < 70) vT = Math.min(vT, Math.max(0, (d - 52) * 2.2));
    else if (los && d < 150) vT = Math.max(vT, pv + 90);
    const u = c.u;
    if (vT < 10) { c.inThr = 0; c.inBrake = 1; }
    else if (vT > u + 3) { c.inThr = clamp((vT - u) / 40, 0.25, 1); c.inBrake = 0; } else { c.inThr = 0; c.inBrake = clamp((u - vT) / 60, 0, 1); }
    c.inHand = Math.abs(da) > 1.1 && u > 170;
    if (c.inThr > 0.5 && Math.abs(u) < 22) { this.stuckT += dt; if (this.stuckT > 1) { this.revT = 0.85; this.stuckT = 0; } }
    else this.stuckT = Math.max(0, this.stuckT - dt * 0.5);
  }
}
function spawnPolice(type) {
  // most often the car comes out of the nearest police station, if one is near enough (08y_transit.js)
  const st = stationSpawn(type);
  if (st) return st;
  const cands = [], R = viewR();
  for (const n of world.nodes) { const d = Math.hypot(n.x - PP.x, n.y - PP.y); if (d > Math.max(600, R * 0.75) && d < R + 750 && !onScreen(n.x, n.y, 60)) cands.push({ n, d }); }
  // out in the country there may be no junction in that ring: look further out instead
  if (!cands.length) for (const n of world.nodes) { const d = Math.hypot(n.x - PP.x, n.y - PP.y); if (d > 450 && d < R * 2.5 + 2500 && !onScreen(n.x, n.y, 60)) cands.push({ n, d }); }
  cands.sort((a, b) => a.d - b.d);
  const near = cands.slice(0, 5).map(o => o.n);
  for (let k = 0; k < 6 && near.length; k++) {
    const n = pick(near);
    if (game.cars.some(c => Math.abs(c.x - n.x) < 60 && Math.abs(c.y - n.y) < 60)) continue;
    const a = Math.atan2(PP.y - n.y, PP.x - n.x), c = new Car(type || 'police', n.x, n.y, a);
    c.ai = new PoliceAI(c); c.vx = Math.cos(a) * 180; c.vy = Math.sin(a) * 180;
    game.cars.push(c);
    return c;
  }
  return null;
}
const heli = { on: false, leave: false, x: 0, y: 0, vx: 0, vy: 0, a: 0, rot: 0, sx: 0, sy: 0, hp: 300, cool: 0, alt: 230 };
function updateHeli(dt) {
  const lvl = heatLevel();
  if (heli.cool > 0) heli.cool -= dt;
  // the helicopter takes a little while to get airborne once you reach four stars
  if (lvl >= 4 && !heli.on) { if (game.disp.heliT < 0) game.disp.heliT = rr(10, 16); game.disp.heliT -= dt; }
  if (!heli.on && lvl >= 4 && heli.cool <= 0 && game.disp.heliT <= 0) {
    const ang = rr(0, TAU);
    Object.assign(heli, { on: true, leave: false, hp: 300, x: PP.x + Math.cos(ang) * 1100, y: PP.y + Math.sin(ang) * 1100, vx: 0, vy: 0, sx: PP.x + Math.cos(ang) * 300, sy: PP.y + Math.sin(ang) * 300 });
    toastOnce('Helicopter overhead', 6);
  }
  if (!heli.on) return;
  if (lvl < 3) heli.leave = true;
  let tx = PP.x, ty = PP.y;
  if (heli.leave) { tx = heli.x + (heli.x - PP.x) * 4; ty = heli.y + (heli.y - PP.y) * 4; }
  const dx = tx - heli.x, dy = ty - heli.y, d = Math.hypot(dx, dy) || 1, want = heli.leave ? 330 : Math.min(330, d * 1.3);
  const k = Math.min(1, dt * 1.3);
  heli.vx = lerp(heli.vx, dx / d * want, k); heli.vy = lerp(heli.vy, dy / d * want, k);
  heli.x += heli.vx * dt; heli.y += heli.vy * dt;
  if (Math.hypot(heli.vx, heli.vy) > 30) heli.a = turnToward(heli.a, Math.atan2(heli.vy, heli.vx), dt * 1.6);
  heli.rot += dt * 32;
  // height in the 3D view: cruise at 230, climbing over the tall towers downtown
  let top = 0;
  const htx = Math.floor((heli.x + heli.vx * 0.8) / T), hty = Math.floor((heli.y + heli.vy * 0.8) / T);
  for (let ty = hty - 4; ty <= hty + 4; ty += 2) for (let tx = htx - 4; tx <= htx + 4; tx += 2) if (tx >= 0 && ty >= 0 && tx < MAP && ty < MAP) top = Math.max(top, world.hgt[ty * MAP + tx]);
  heli.alt += (Math.max(230, top + 90) - heli.alt) * Math.min(1, dt * 1.2);
  const ks = Math.min(1, dt * 1.7);
  heli.sx = lerp(heli.sx, PP.x, ks); heli.sy = lerp(heli.sy, PP.y, ks);
  if (!heli.leave && Math.hypot(heli.sx - PP.x, heli.sy - PP.y) < 125 && Math.hypot(heli.x - PP.x, heli.y - PP.y) < 700) game.seen = true;
  if (heli.leave && Math.hypot(heli.x - PP.x, heli.y - PP.y) > 1700) heli.on = false;
}
