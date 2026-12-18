// ---------- people who notice you ----------
// Everyone in the street has a little character (pedMind): how brave they are, their temper, whether they carry
// a pistol (more likely in rough areas and at night, less downtown by day), how nosy they are. With that:
//  - Point a gun at someone (pick them with K or L): most put their hands up and freeze, some cower or beg on
//    their knees, some run off screaming, a few square up and come at you with their fists, and a rare few pull
//    a pistol and shoot first. Keep a gun on someone with their hands up for a couple of seconds, close by, and
//    they hand over their wallet (a hold-up is a crime). Lower the gun (it drops by itself 8 s after the last K,
//    L or shot) or walk away and they calm down, and they remember you for a while.
//  - Pick someone with K or L while holding only your fists and they square up, back off or run.
//  - In the street: people glance at you as you pass and step aside, dive out of the way of a fast car and
//    shake a fist after it, flee from gunfire and explosions, gather at a safe distance to watch a wreck or a
//    fire (some filming it on their phone), phone the police after a crime they saw (which pushes your wanted
//    level up a little), clap and cheer a stunt jump, stop to chat in pairs, text as they walk.
// p.rx is what someone is doing about you (or anything else out of the ordinary); while they have one their
// state is 'react' and pedReact moves them (called from Ped.update). Their animation (animChoose) follows it.

const PEDL = {
  surrender: ['Don\'t shoot!', 'Okay, okay, okay!', 'Take whatever you want!', 'I\'ve got kids! Well, a goldfish.', 'Not the face!', 'I didn\'t see anything!', 'Easy with that thing!', 'This is a new shirt!'],
  beg: ['Please! I\'ll do anything!', 'I\'m begging you!', 'I\'m too young for this!', 'My mom thinks I\'m at work!', 'I have a podcast! Ten listeners!'],
  cower: ['Nonononono!', 'Please please please!', 'Not today!', 'Somebody help!', 'Mommy!'],
  flee: ['Aaaah!', 'He\'s got a gun!', 'Run!', 'Nope! Nope! Nope!', 'Help! Police!', 'I\'m out!', 'Every man for himself!'],
  fight: ['You want some?!', 'Wrong guy, pal!', 'Square up!', 'Oh, it\'s on!', 'I took a karate class once!', 'Come on then!'],
  gun: ['Oh, you wanna play?', 'Big mistake!', 'Not in my neighborhood!', 'I\'m strapped too, buddy!', 'Two can play that game!'],
  easy: ['Easy, easy!', 'Whoa, buddy!', 'I don\'t want trouble!', 'Personal space!', 'Back off, man!'],
  calm: ['Phew.', 'What was that about?', 'Unbelievable.', 'This city, I swear.', 'Okay... bye.', 'I need a drink.'],
  paid: ['Here, take my wallet!', 'Take it! Take it!', 'It\'s all I have!', 'That was for my lunch!', 'Fine! Take the cash!'],
  again: ['You again?!', 'Oh no, not this guy.', 'Stay away from me!', 'I remember you!'],
  scare: ['Hey!', 'Whoa!', 'Watch it!', 'Yikes!', 'Aaaah!', 'Run!', 'Not again!'],
  nearmiss: ['Learn to drive!', 'Are you crazy?!', 'I\'m walking here!', 'Slow down, maniac!', 'Who gave you a license?!', 'That was close!'],
  bump: ['Excuse you!', 'Watch where you\'re going!', 'Hey, careful!', 'Rude.', 'Pardon me.'],
  hello: ['Hey.', 'Nice day.', 'Morning!', 'How\'s it going?', 'Sup.', 'Nice shirt.', 'Go Cards!'],
  watch: ['Whoa, look at that!', 'Somebody call 911!', 'Is that... my car?', 'I\'m posting this.', 'Wow.', 'Should we help?', 'That\'s gonna leave a mark.', 'Classic Tuesday.'],
  cheer: ['Woo!', 'Did you see that?!', 'Ten out of ten!', 'Do it again!', 'Sick jump!', 'Legend!', 'Somebody get that on video!'],
  call: ['Hello, police?', '911? You won\'t believe this.', 'Yeah, he\'s still here.', 'I\'d like to report a crazy person.', 'Officer, it\'s happening again.'],
  chat: ['So then I said...', 'No way!', 'Cardinals in six.', 'Toasted ravioli, obviously.', 'Did you see that guy?', 'Ha! Classic.', 'Gooey butter cake is a food group.', 'Traffic on 40 was nuts.', 'Uh huh.', 'Totally.'],
  bye: ['See ya!', 'Later!', 'Take care!', 'Catch you later!'],
  hit: ['Ow!', 'Oof!', 'Hey!', 'Cheap shot!'],
  gotyou: ['Stay down!', 'Had enough?', 'Who\'s next?', 'Yeah!'],
};
function pedSay(p, kind, dur) { const L = PEDL[kind]; if (!L) return; p.say = dur || 1.9; p.sayText = pick(L); }

// how rough each area is: the chance someone there carries a pistol (doubled late at night)
const AREA_ARMED = { northcity: 0.16, metroeast: 0.2, industrial: 0.1, southcity: 0.07, strip: 0.06, midtown: 0.06, innerring: 0.05, northcounty: 0.07, downtown: 0.04, clayton: 0.015, westcounty: 0.02, wildwood: 0.03, southcounty: 0.03, hill: 0.03 };
function pedMind(p) {
  if (p.mind) return p.mind;
  const ar = world.areaAt ? world.areaAt(p.x, p.y) : null, h = game.clock;
  let gun = ar && AREA_ARMED[ar] !== undefined ? AREA_ARMED[ar] : 0.04;
  if (h >= 22 || h < 5) gun *= 2; else if (h >= 19) gun *= 1.4; else if (ar === 'downtown' || ar === 'clayton') gun *= 0.5;
  const m = p.mind = { brave: Math.random(), temper: Math.random(), armed: Math.random() < Math.min(0.35, gun), nosy: Math.random(), texter: Math.random() < 0.1, mem: -99, chatT: -99, again: false };
  // some walk a dog, mostly in the neighbourhoods
  if (!p.cop && !m.texter && Math.random() < (DOG_AREAS[ar] !== undefined ? DOG_AREAS[ar] : ar ? 0.02 : 0.08)) {
    const ci = Math.floor(Math.random() * DOG_COLS.length), c = DOG_COLS[ci], s = rr(0.75, 1.2);
    p.dog = { x: p.x - Math.cos(p.dir) * 9, y: p.y - Math.sin(p.dir) * 9, dir: p.dir, vx: 0, vy: 0, seed: Math.random() * 9, hs: s, girth: s * rr(0.9, 1.15), ci, cols: [packCol(c[0]), packCol(c[0]), packCol(c[1]), packCol(c[1])] };
  }
  return m;
}
const DOG_AREAS = { innerring: 0.09, northcounty: 0.07, southcounty: 0.1, westcounty: 0.1, wildwood: 0.1, southcity: 0.08, hill: 0.08, midtown: 0.05, clayton: 0.04, downtown: 0.02 };
const DOG_COLS = [['#c8a26b', '#7a5a35'], ['#4a3222', '#24170f'], ['#1e1e1e', '#0c0c0c'], ['#e8e2d6', '#8a7a68'], ['#8a6a4a', '#3b2a1e'], ['#9a9a9a', '#3a3a3a'], ['#d9b48a', '#2a1c12']];
// the dog trots along at its owner's left, a little behind, and runs with them if they run
function dogFollow(p, dt) {
  const g = p.dog, f = [Math.cos(p.dir), Math.sin(p.dir)], fast = p.state === 'flee';
  const tx = p.x - f[0] * (fast ? 13 : 8) + f[1] * 6.5, ty = p.y - f[1] * (fast ? 13 : 8) - f[0] * 6.5;
  const dx = tx - g.x, dy = ty - g.y, d = Math.hypot(dx, dy);
  if (d > 160) { g.x = tx; g.y = ty; g.vx = g.vy = 0; return; }
  const sp = d < 1.5 ? 0 : Math.min(d * 4, 170), k = Math.min(1, dt * 8);
  g.vx += ((d > 0 ? dx / d * sp : 0) - g.vx) * k; g.vy += ((d > 0 ? dy / d * sp : 0) - g.vy) * k;
  g.x += g.vx * dt; g.y += g.vy * dt;
  // facing where it goes, or what its owner faces when standing; a sniff toward you when you are close
  const want = Math.hypot(g.vx, g.vy) > 6 ? Math.atan2(g.vy, g.vx) : Math.hypot(PP.x - g.x, PP.y - g.y) < 50 && !player.car ? Math.atan2(PP.y - g.y, PP.x - g.x) : p.dir;
  g.dir = turnToward(g.dir, want, dt * 6);
}
// what is going on with the player and the people, worked out each frame (updatePeople)
const PEO = { calls: 0, pointT: -99, look: 0, jump: null, jumpT: 0, scanT: 0, chatT: 0, callT: -99, caller: null, aimed: null, fists: false };
// the player holds a gun (or fists) up at a target they picked with K or L, until 8 s after the last K, L or shot
function playerPointing() {
  if (player.car || player.plane || player.down > 0 || game.fade || game.state !== 'play') return false;
  return !!(lock.t && lock.manual && game.time - PEO.pointT < 8);
}
const THREAT = { surrender: 1, beg: 1, cower: 1, easy: 1 };
function startReact(p, k, extra) {
  p.rx = Object.assign({ k, t: 0, calm: 0, held: 0, paid: false, fireT: rr(0.55, 0.95), hitT: rr(0.3, 0.6), swing: 0, swingN: 0 }, extra || {});
  p.state = 'react'; p.vx = p.vy = 0; p.cross = null;
}
// back to normal: find the pavement and walk on
function pedResume(p, line) {
  p.rx = null; p.state = 'return'; p.rt = null; p.t = 0;
  if (line) pedSay(p, line, 1.8);
}
// someone has a gun (or fists) pointed at them: pick how they take it
function pedThreat(p, fists) {
  const m = pedMind(p), r = p.rx;
  if (r && (THREAT[r.k] || r.k === 'fight' || r.k === 'gun')) { r.calm = 0; return; }
  if (p.state === 'down' || p.state === 'flee' || p.state === 'idle') return; // ('idle' people are held still, as the tests do)
  const again = game.time - m.mem < 90, x = Math.random();
  m.mem = game.time;
  let k;
  if (m.force) k = m.force; // (set by the tests, to try each reaction)
  else if (fists) k = m.temper > 0.55 ? 'fight' : x < 0.45 ? 'flee' : 'easy';
  else if (m.armed && x < 0.8) k = 'gun';
  else if (m.temper > 0.93) k = 'fight';
  else if (again && x < 0.5) k = 'flee';
  else k = m.brave < 0.12 ? 'cower' : m.brave < 0.2 ? 'beg' : m.brave > 0.82 ? 'flee' : 'surrender';
  if (k === 'flee') { p.rx = null; p.scare(PP.x, PP.y, rr(4, 6)); pedSay(p, again ? 'again' : 'flee', 1.8); return; }
  startReact(p, k);
  pedSay(p, again && k !== 'gun' ? 'again' : k, 2);
  // people standing close by take it badly too
  if (!fists && NET.on) SYNC.claimNear(p.x, p.y, 130);
  if (!fists) for (const o of game.peds) {
    if (o === p || o.cop || o.rx || o.state === 'down' || o.state === 'flee' || o.state === 'idle') continue;
    if (Math.abs(o.x - p.x) > 130 || Math.abs(o.y - p.y) > 130) continue;
    const y = Math.random();
    if (y < 0.5) { o.scare(PP.x, PP.y, rr(3, 5)); if (o.say <= 0) pedSay(o, 'flee', 1.6); }
    else if (y < 0.75) startReact(o, 'cower', { by: true });
  }
}
// the wallet: a held-up person hands over what they carry
function pedPay(p) {
  const m = pedMind(p), amt = Math.round(rr(8, 45) * (m.armed ? 0.5 : 1)) + (Math.random() < 0.08 ? 150 : 0);
  p.rx.paid = true; save.cash += amt;
  cashPops.push({ x: p.x, y: p.y, t: 1.2, amt });
  if (cashPops.length > 16) cashPops.shift();
  sfxCash();
  pedSay(p, 'paid', 2);
  crime('holdup');
}

// ---------- moving people who are reacting (from Ped.update, 120 times a second) ----------
function pedReact(p, dt) {
  const r = p.rx;
  if (p.state === 'down') { p.rx = null; return false; } // knocked out: that is the end of it
  if (p.state !== 'react') { p.rx = null; return false; } // something else took over (scared off by a crash)
  r.t += dt;
  const dx = PP.x - p.x, dy = PP.y - p.y, d = Math.hypot(dx, dy) || 1, face = Math.atan2(dy, dx);
  p.vx = p.vy = 0;
  const walkTo = (gx, gy, sp, stop) => {
    const ex = gx - p.x, ey = gy - p.y, e = Math.hypot(ex, ey);
    if (e < (stop || 4)) return true;
    p.vx = ex / e * sp; p.vy = ey / e * sp;
    moveBody(p, p.vx * dt, p.vy * dt, 5);
    p.dir = turnToward(p.dir, Math.atan2(ey, ex), dt * 8);
    return false;
  };
  switch (r.k) {
    case 'surrender': case 'beg': case 'cower':
      if (r.k !== 'cower' || r.t < 0.3) p.dir = turnToward(p.dir, face, dt * 6);
      return true;
    case 'easy': {
      // backing off slowly, facing you
      p.dir = turnToward(p.dir, face, dt * 6);
      if (d < 70 && r.t < 4) { p.vx = -dx / d * 16; p.vy = -dy / d * 16; moveBody(p, p.vx * dt, p.vy * dt, 5); }
      return true;
    }
    case 'fight': {
      if (player.car || player.plane || d > 420 || r.t > 30) { pedResume(p, 'calm'); return true; }
      p.dir = turnToward(p.dir, face, dt * 9);
      r.swing = Math.max(0, r.swing - dt);
      if (d > 13) { if (r.swing <= 0) { p.vx = dx / d * 62; p.vy = dy / d * 62; moveBody(p, p.vx * dt, p.vy * dt, 5); } }
      else {
        r.hitT -= dt;
        if (r.hitT <= 0 && player.down <= 0) {
          r.hitT = rr(0.75, 1.15); r.swing = 0.3; r.swingN++;
          sfxShot(0, p.x, p.y);
          if (d < 17 && player.z < 8) { hurtPlayer(rr(4, 7)); addShake(2); if (Math.random() < 0.12) { knockPlayer(null, 150); pedSay(p, 'gotyou', 1.5); } else if (Math.random() < 0.25) pedSay(p, 'fight', 1.4); }
        }
      }
      return true;
    }
    case 'gun': {
      // draws, then shoots at you every second or so, backing off if you come close; gives up when you are far
      if (d > 480 || r.t > 20 || player.plane) { pedResume(p, null); p.scare(PP.x, PP.y, rr(3, 5)); return true; }
      p.dir = turnToward(p.dir, face, dt * 7);
      if (d < 55) { p.vx = -dx / d * 30; p.vy = -dy / d * 30; moveBody(p, p.vx * dt, p.vy * dt, 5); }
      else if (d > 300) { p.vx = dx / d * 40; p.vy = dy / d * 40; moveBody(p, p.vx * dt, p.vy * dt, 5); }
      if (r.t > 0.6) {
        r.fireT -= dt;
        if (r.fireT <= 0) {
          r.fireT = rr(0.8, 1.4);
          if (d < 400 && lineOfSight(p.x, p.y, PP.x, PP.y, false)) {
            const inacc = 0.1 + d / 2400 + Math.hypot(PP.vx, PP.vy) / 2000, ang = Math.atan2(dy, dx) + rr(-inacc, inacc);
            const mx = p.x + Math.cos(ang) * 10, my = p.y + Math.sin(ang) * 10, z0 = bodyZ(p) + 11;
            shoot(mx, my, ang, PP.foot ? 5 : 3, 400, true, null, false, null, z0, shotAtMe(mx, my, z0));
            PZ = z0; addPart('flash', mx, my, 0, 0, 0.06, 7, '', true, 0, 0); PZ = null;
            sfxShot(0, mx, my);
            r.shots = (r.shots || 0) + 1;
          }
        }
      }
      return true;
    }
    case 'watch': {
      // walk to a safe spot round the wreck or fire, then stand and watch it
      const c = r.car;
      if (!c || !game.cars.includes(c) || !(c.fire > 0 || (c.dead && game.time - c.deadAt < 45)) || r.t > 60) { pedResume(p, null); return true; }
      if (!r.there) r.there = walkTo(r.gx, r.gy, p.spd * 1.3, 6);
      else p.dir = turnToward(p.dir, Math.atan2(c.y - p.y, c.x - p.x), dt * 4);
      if (r.there && Math.random() < dt * 0.06 && p.say <= 0) pedSay(p, 'watch', 2);
      return true;
    }
    case 'chat': {
      const o = r.who;
      if (!o || o.state !== 'react' || !o.rx || o.rx.who !== p || r.t > r.dur) { pedResume(p, Math.random() < 0.5 ? 'bye' : null); return true; }
      const ox = o.x - p.x, oy = o.y - p.y, od = Math.hypot(ox, oy);
      if (od > 15 && r.lead) walkTo(o.x, o.y, p.spd, 15);
      else p.dir = turnToward(p.dir, Math.atan2(oy, ox), dt * 5);
      r.swT = (r.swT || rr(1.5, 3.5)) - dt;
      if (r.swT <= 0) { r.swT = rr(1.5, 3.5); r.talk = !r.talk; o.rx.talk = !r.talk; if (r.talk && Math.random() < 0.35 && p.say <= 0) pedSay(p, 'chat', 1.8); }
      return true;
    }
    case 'cheer': case 'call': case 'shout':
      if (r.at) p.dir = turnToward(p.dir, Math.atan2(r.at[1] - p.y, r.at[0] - p.x), dt * 6);
      if (r.k === 'call' && r.t > 5.5) {
        // the call goes through: the police hear about you (never a whole star from one call)
        if (PEO.caller === p) PEO.caller = null;
        if (game.state === 'play' && !game.fade && Math.hypot(PP.x - p.x, PP.y - p.y) < 900) {
          addHeat(game.heat < 1 ? Math.min(0.45, 0.95 - game.heat) : 0.2 * HEAT_GAIN[heatLevel()], 0);
          toastOnce('A witness called the police', 6); PEO.calls++;
        }
        pedResume(p, null); return true;
      }
      if (r.t > (r.k === 'call' ? 6 : r.dur || 3)) pedResume(p, null);
      return true;
    case 'dive': {
      // a leap to the side, flat on the ground a moment, up again, then a few words for the driver
      if (r.t < 0.42) { p.vx = r.vx; p.vy = r.vy; moveBody(p, p.vx * dt, p.vy * dt, 5); }
      if (r.t > 2.3) { startReact(p, 'shout', { at: r.at, dur: 1.6 }); pedSay(p, 'nearmiss', 1.8); }
      return true;
    }
  }
  return false;
}
// a fast car heading right at someone: they dive out of its way (from pedDanger). Returns true if they did.
function pedDive(p, ux, uy, lat, f, sp) {
  if (p.cop || p.state === 'idle') return false;
  if (p.rx && p.rx.k === 'dive') return true;
  if (Math.abs(lat) > 15 || f > sp * 0.4) return false;
  const side = lat >= 0 ? 1 : -1;
  startReact(p, 'dive', { vx: -uy * side * 95, vy: ux * side * 95, at: [p.x - ux * 200, p.y - uy * 200] });
  p.dir = Math.atan2(ux * side, -uy * side);
  if (Math.random() < 0.6) pedSay(p, 'scare', 1);
  return true;
}
// a crime someone saw: a nearby person may phone it in (from crime())
const WITNESSED = { assault: 1, shots: 1, carjack: 1, hitrun: 1, wreck: 1, holdup: 1, copcar: 1 };
function pedWitness(key) {
  if (!WITNESSED[key] || game.state !== 'play' || game.fade || game.time - PEO.callT < 20 || game.heat >= 3) return;
  if (PEO.caller && game.peds.includes(PEO.caller) && PEO.caller.rx && PEO.caller.rx.k === 'call') return;
  let best = null, bd = 380;
  for (const p of game.peds) {
    if (p.cop || p.rx || p.state === 'down' || p.state === 'idle' || p.state === 'flee') continue;
    const d = Math.hypot(p.x - PP.x, p.y - PP.y);
    if (d > 70 && d < bd && pedMind(p).brave > 0.3) { bd = d; best = p; }
  }
  if (!best || Math.random() < 0.35) return;
  PEO.callT = game.time; PEO.caller = best;
  startReact(best, 'call', { at: [PP.x, PP.y] });
  pedSay(best, 'call', 2.2);
}

// ---------- once a frame: aiming, the crowd, applause, chats (from frameLogic) ----------
function updatePeople(dt) {
  if (player.punchT > 0) player.punchT -= dt;
  for (const p of game.peds) if (p.dog) dogFollow(p, dt);
  // K or L just pressed (the camera's turn toward the target restarts), or a shot: the gun comes up again
  if (lock.lookT > PEO.look + 0.01 || player.aimT > 0.7) PEO.pointT = game.time;
  PEO.look = lock.lookT;
  // who is being aimed at
  const pointing = playerPointing() || (player.aimT > 0 && !player.car && !player.plane);
  // (online: someone from the host's city you point at is yours from now on, so they answer you at once: 09h_sync.js)
  if (pointing && lock.t instanceof Ped && lock.t.net && Math.hypot(lock.t.x - player.x, lock.t.y - player.y) < 320) SYNC.claim(lock.t, 'aim');
  const t = pointing && lock.t instanceof Ped && !lock.t.net && !lock.t.cop && lock.t.state !== 'down' ? lock.t : null;
  const fists = !!WEAPONS[player.weapon].melee;
  PEO.aimed = t; PEO.fists = fists;
  if (t && Math.hypot(t.x - player.x, t.y - player.y) < (fists ? 140 : 320)) {
    pedThreat(t, fists);
    // a hold-up: close by, gun steady on someone with their hands up
    const r = t.rx;
    if (r && !fists && (r.k === 'surrender' || r.k === 'beg') && !r.paid) {
      if (Math.hypot(t.x - player.x, t.y - player.y) < 150) r.held += dt;
      if (r.held > 2.4) pedPay(t);
    }
  }
  // calming down once the gun is lowered or you have walked off
  for (const p of game.peds) {
    const r = p.rx;
    if (!r || !THREAT[r.k] || p === t) continue;
    const d = Math.hypot(p.x - PP.x, p.y - PP.y);
    r.calm += dt * (d > 260 ? 3 : 1);
    const need = r.k === 'cower' ? 3.5 : r.k === 'beg' ? 2.5 : r.by ? 2 : 1.8;
    if (r.calm > need) {
      if (r.k === 'cower' || (r.paid && Math.random() < 0.5)) { pedResume(p, null); p.scare(PP.x, PP.y, rr(3, 5)); }
      else if (r.paid && pedMind(p).brave > 0.5 && game.time - PEO.callT > 15) { PEO.callT = game.time; PEO.caller = p; startReact(p, 'call', { at: [PP.x, PP.y] }); pedSay(p, 'call', 2); }
      else pedResume(p, 'calm');
    }
  }
  if (game.state !== 'play') return;
  // a stunt jump landed: everyone near claps and cheers
  if (PEO.jump && !game.jump && player.car && PEO.jumpT > 0.35) {
    const c = player.car;
    for (const p of game.peds) {
      if (p.cop || p.rx || p.state === 'down' || p.state === 'flee' || p.state === 'idle' || Math.hypot(p.x - c.x, p.y - c.y) > 480 || Math.random() < 0.25) continue;
      startReact(p, 'cheer', { at: [c.x, c.y], dur: rr(2.5, 4.5), anim: pick(['clap', 'clap', 'cheer', 'wave', 'point']) });
      if (Math.random() < 0.4) pedSay(p, 'cheer', 2);
    }
  }
  PEO.jump = game.jump; PEO.jumpT = game.jump ? game.jump.t : 0;
  PEO.scanT -= dt;
  if (PEO.scanT > 0) return;
  PEO.scanT = 0.25;
  const foot = !player.car && !player.plane;
  // wrecks and fires draw a crowd
  for (const c of game.cars) {
    if (!(c.fire > 0 || (c.dead && c.deadAt && game.time - c.deadAt < 40)) || Math.hypot(c.x - PP.x, c.y - PP.y) > 1000) continue;
    let n = 0;
    for (const p of game.peds) if (p.rx && p.rx.car === c) n++;
    for (const p of game.peds) {
      if (n >= 7) break;
      if (p.cop || p.rx || (p.state !== 'walk' && p.state !== 'wait' && p.state !== 'return')) continue;
      const dx = p.x - c.x, dy = p.y - c.y, d = Math.hypot(dx, dy);
      if (d > 520 || d < 1 || pedMind(p).nosy < 0.3) continue;
      const R = rr(115, 175), a = Math.atan2(dy, dx) + rr(-0.4, 0.4);
      startReact(p, 'watch', { car: c, gx: c.x + Math.cos(a) * R, gy: c.y + Math.sin(a) * R, film: Math.random() < 0.35, pointy: Math.random() < 0.2 });
      if (Math.random() < 0.3) pedSay(p, 'watch', 2);
      n++;
    }
  }
  for (const p of game.peds) {
    if (p.cop || p.state === 'down') continue;
    const dx = p.x - PP.x, dy = p.y - PP.y, d = Math.hypot(dx, dy);
    if (d > 120) continue;
    const m = pedMind(p);
    // they remember you
    if (foot && d < 70 && !p.rx && p.state === 'walk' && game.time - m.mem < 90 && game.time - m.mem > 6 && !m.again) {
      m.again = true; pedSay(p, 'again', 1.8);
      if (Math.random() < 0.5) p.scare(PP.x, PP.y, rr(2, 3)); else startReact(p, 'easy');
      continue;
    }
    // on foot: step aside for you, a word if you walk right into them, now and then a hello
    if (foot && p.state === 'walk' && d < 26) {
      const hx = Math.cos(p.dir), hy = Math.sin(p.dir), side = (-hy * dx + hx * dy) >= 0 ? 1 : -1;
      p.off = clamp(p.off + side * 10, -13, 13);
      if (d < 11) { moveBody(p, dx / (d || 1) * 3, dy / (d || 1) * 3, 5); if (p.say <= 0 && Math.random() < 0.5) pedSay(p, 'bump', 1.6); }
      else if (p.say <= 0 && Math.random() < 0.04) pedSay(p, 'hello', 1.5);
    }
  }
  // two people stop for a chat now and then
  PEO.chatT -= 0.25;
  if (PEO.chatT <= 0) {
    PEO.chatT = rr(1, 2.5);
    const near = game.peds.filter(p => !p.cop && !p.rx && p.state === 'walk' && Math.hypot(p.x - PP.x, p.y - PP.y) < 700);
    const a = near.length ? pick(near) : null;
    if (a && game.time - pedMind(a).chatT > 60) {
      const b = near.find(o => o !== a && Math.hypot(o.x - a.x, o.y - a.y) < 50 && game.time - pedMind(o).chatT > 60);
      if (b) {
        const dur = rr(7, 18);
        pedMind(a).chatT = pedMind(b).chatT = game.time;
        startReact(a, 'chat', { who: b, dur, talk: true, lead: false }); startReact(b, 'chat', { who: a, dur: dur + 1, talk: false, lead: true });
      }
    }
  }
}

// ---------- which clip each person plays (from animate, 05b_anim.js) ----------
// sets a.want (the clip), a.wantUp (an upper-body clip over it), a.spd (how fast they move), a.look (a map
// point to look at, and how far to nod) and a.wantProp (1 a gun, 2 a phone in the hand)
function animChoose(o, a, v, dt) {
  a.wantUp = null; a.look = null; a.wantProp = 0; a.up = 0;
  if (o.animForce) { a.want = o.animForce; a.wantUp = o.animUp || null; a.spd = o.animSpd || 0; a.wantProp = o.animProp || 0; a.k = o.animK || 0; a.up = o.animUpK || 0; if (o.animLook) a.look = o.animLook; return; }
  if (o === player) return animPlayer(a, v, dt);
  const spd = Math.hypot(o.vx, o.vy), r = o.rx;
  a.spd = spd;
  if (o.state === 'down') { if (a.clip !== 'down') o.face = Math.random() < 0.3; a.want = 'down'; a.k = o.face ? 1 : 0; a.up = 0; return; } // (down for good: they never get up)
  if (o.cop) {
    const d = Math.hypot(PP.x - o.x, PP.y - o.y);
    a.want = spd > 4 ? 'move' : 'idle';
    if (o.state === 'chase') a.look = [PP.x, PP.y];
    if (o.state === 'chase' && heatLevel() >= 2 && o.los && d < 400) { a.wantUp = 'aim'; a.wantProp = 1; }
    else if (o.state === 'chase' && d < 45 && game.arrest > 0.05) a.wantUp = 'cuff';
    return;
  }
  if (r) {
    const at = [PP.x, PP.y];
    switch (r.k) {
      case 'surrender': a.want = 'handsup'; a.look = at; return;
      case 'beg': a.want = 'beg'; a.look = at; return;
      case 'cower': a.want = 'cower'; return;
      case 'easy': a.want = spd > 3 ? 'move' : 'idle'; a.wantUp = 'easy'; a.look = at; a.spd = -spd; return;
      case 'fight':
        if (r.swingN !== a.sn) { a.sn = r.swingN; a.clip = ''; a.k ^= 1; }
        a.want = r.swing > 0 ? 'punch' : spd > 3 ? 'move' : 'fight'; if (a.want === 'move') a.wantUp = 'guard'; a.look = at; return;
      case 'gun': a.want = spd > 3 ? 'move' : 'stand'; a.wantUp = r.t > 0.35 ? (pedMind(o).temper > 0.5 ? 'aim1' : 'aim') : null; a.wantProp = r.t > 0.2 ? 1 : 0; a.look = at; return;
      case 'watch':
        if (!r.there) { a.want = 'move'; return; }
        a.want = r.film ? 'film' : r.pointy && (r.t % 6) < 2 ? 'point' : 'idle'; a.wantProp = r.film ? 2 : 0; a.look = [r.car.x, r.car.y]; return;
      case 'chat': a.want = spd > 3 ? 'move' : 'talk'; a.k = r.talk ? 1 : 0; a.look = [r.who.x, r.who.y]; return;
      case 'cheer': a.want = r.anim; a.look = r.at; return;
      case 'call': a.want = 'call'; a.wantProp = 2; a.look = r.at; return;
      case 'shout': a.want = 'shakefist'; a.look = r.at; return;
      case 'dive':
        if (r.t < 0.42) { a.want = 'dive'; return; }
        a.want = 'down'; a.k = 1; a.up = clamp((r.t - 1.25) / 1.0, 0, 1); return;
    }
  }
  const m = pedMind(o);
  a.want = o.state === 'flee' ? 'flee' : spd > 3 ? 'move' : 'idle';
  if (m.texter && a.want !== 'flee') { a.wantUp = 'text'; a.wantProp = 2; }
  else if (o.dog && a.want !== 'flee') a.wantUp = 'leash';
  // a glance at you as you pass close by
  if (a.want !== 'flee' && m.nosy > 0.35 && !player.plane) {
    const d = Math.hypot(PP.x - o.x, PP.y - o.y);
    if (d < (player.car ? 140 : 80)) a.look = [PP.x, PP.y];
  }
}
function animPlayer(a, v, dt) {
  const P = player, W = WEAPONS[P.weapon], gz = INT.on ? INT.floor : groundAt(P.x, P.y, P.z + 2), spd = Math.hypot(P.vx, P.vy);
  a.spd = spd; a.wantProp = W.melee ? 0 : 1;
  if (P.down > 0) { a.want = 'down'; a.k = 0; a.up = P.down < 0.6 ? 1 - P.down / 0.6 : 0; a.air = 0; return; }
  if (P.swim) { a.want = spd > 8 ? 'swim' : 'tread'; a.air = 0; return; } // (in deep water, 02c_river.js)
  const inAir = P.z - gz > 1.2;
  if (inAir) { a.air = (a.air || 0) + dt; if (a.air > 0.08) { a.want = 'jump'; return; } }
  else if (a.air > 0.25) { a.air = 0; a.landT = 0.3; }
  else a.air = 0;
  if (a.landT > 0) { a.landT -= dt; a.want = 'land'; return; }
  if (P.punchT > 0) {
    if (P.punchT > (a.pt || 0) + 0.01) { a.k ^= 1; a.clip = ''; }
    a.pt = P.punchT; a.want = 'punch'; return;
  }
  a.pt = 0;
  a.want = spd > 4 ? 'move' : 'idle';
  const aiming = P.aimT > 0 || playerPointing();
  if (aiming && !W.melee) a.wantUp = W.len >= 13 ? 'rifle' : 'aim';
  else if (playerPointing() && W.melee) a.wantUp = 'guard';
  if (lock.t && lock.manual && !(lock.t === heli)) { const [x, y] = lockPos(lock.t); a.look = [x, y]; }
  // (Story: the crowbar in hand, and a stack of bricks carried in both hands)
  if (P.tool) a.wantProp = 1;
  if (P.carry) { a.wantUp = 'haul'; a.wantProp = 0; }
}
