// ---------- the police: what you hear and see of them ----------
// The radio's chatter (polRadio, drawn by drawPoliceRadio bottom left over the minimap), the wanted music
// (polMusic, from updateAudio), sounds (a star going up, the sniper's beep, the escape sting), the search circle,
// the cones and the rest on the radar (polRadar) and the city map (polMap), and the debug overlay (F8,
// drawPoliceDebug). The logic is in 06p_police.js, the numbers in POLICE (04p_police_cfg.js).

// ---- describing a car: its paint's nearest plain name and the model ----
const POL_COLOR_NAMES = [['white', 236, 236, 232], ['black', 28, 29, 32], ['silver', 160, 165, 170], ['grey', 92, 99, 107], ['red', 196, 30, 40], ['maroon', 107, 30, 36],
  ['orange', 255, 106, 31], ['yellow', 242, 194, 48], ['green', 47, 140, 80], ['blue', 36, 70, 140], ['light blue', 127, 166, 201], ['purple', 138, 79, 255], ['tan', 201, 185, 154], ['brown', 90, 60, 40]];
function polColorName(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return 'dark';
  const v = parseInt(m[1], 16), r = v >> 16, g = (v >> 8) & 255, b = v & 255;
  let best = 'dark', bd = 1e9;
  for (const [n, R, G, B] of POL_COLOR_NAMES) { const d = (r - R) ** 2 * 0.3 + (g - G) ** 2 * 0.59 + (b - B) ** 2 * 0.11; if (d < bd) { bd = d; best = n; } }
  return best;
}
const polCarName = c => c ? polColorName(c.color) + ' ' + ((CAR_TYPES[c.type] && CAR_TYPES[c.type].name) || 'car') : null;
// the way you are heading, from your speed (none when you are standing still)
function polHeading() {
  const v = Math.hypot(PP.vx, PP.vy);
  if (v < 25) return null;
  const a = Math.atan2(PP.vy, PP.vx), k = ((Math.round(a / (Math.PI / 2)) % 4) + 4) % 4;
  return ['east', 'south', 'west', 'north'][k];
}

// ---- the radio ----
const POL_RADIO_LINES = {
  dispatch: ['Dispatch: caller reports a crime near {place}. Units respond.', 'All units, witness on the line, incident near {place}.', 'Dispatch to all units: reported crime in {place}.'],
  enroute: ['Unit en route to {place}.', 'Copy that, rolling to {place}.', 'Responding, ETA shortly.'],
  spotted: ['Eyes on the suspect in {place}!', 'Visual on the suspect, {place}.', 'I see them! {place}, {move}.'],
  heading: ['Suspect heading {dir} near {place}.', 'Suspect in a {car}, heading {dir} through {place}.', 'Still on them, {dir} through {place}.'],
  foot: ['Suspect on foot near {place}.', 'They are on foot, {place}.', 'Foot pursuit in {place}.'],
  lost: ['Lost visual near {place}. Setting up a search.', 'We lost them in {place}. Search the area.', 'No eyes on the suspect. Last seen {place}.'],
  witness: ['Witness reports the suspect near {place}.', 'Caller says the suspect is in {place}.', 'New sighting from a witness: {place}.'],
  shots: ['Shots fired! Shots fired in {place}!', 'Suspect is shooting, {place}!', 'Shots fired, suspect is armed!'],
  officerdown: ['Officer down! Officer down in {place}!', 'We have an officer down!', 'Officer down, need backup in {place}!'],
  upgrade: ['Suspect is dangerous. All units, use caution.', 'This is escalating. Send everything we have.', 'Requesting more units in {place}.'],
  pit: ['Attempting PIT.', 'Lining up a PIT, hold on.', 'Going for the PIT.'],
  boxed: ['Suspect boxed in!', 'We have them boxed in!', 'Box them in, box them in!'],
  spikes: ['Deploying spikes ahead.', 'Spike strip down on {place}.', 'Spikes are out.'],
  roadblock: ['Roadblock set up in {place}.', 'Road is blocked ahead.', 'Units in position, roadblock up.'],
  air: ['Air unit on scene over {place}.', 'Air one overhead.', 'Chopper is up, over {place}.'],
  sniper: ['Air unit, marksman engaging.', 'Sniper has a line on the suspect.', 'Taking the shot from the air.'],
  switched: ['Suspect switched vehicles, now in a {car}.', 'They swapped cars! Now a {car}.', 'Suspect changed vehicles: {car}.'],
  respray: ['Suspect pulled into a body shop. Respray suspected.', 'They are at the body shop, move in!', 'Watch the paint shops, they tried a respray.'],
  surrender: ['Suspect is giving up. Approach and cuff.', 'Hands are up. Move in.', 'Suspect surrendering, go easy.'],
  standdown: ['All units stand down. Suspect lost.', 'Calling it off. All units, resume patrol.', 'We lost them. Stand down.'],
  closed: ['Dispatch: closing the call in {place}.', 'Nothing found, clearing the call.', 'All clear in {place}, call closed.'],
};
// important lines go out at once; the rest wait their turn
const POL_RADIO_NOW = { dispatch: 1, standdown: 1, pit: 1, sniper: 1, switched: 1, surrender: 1, officerdown: 1, boxed: 1, closed: 1, air: 1 };
const RADIO = { lines: [], lastT: -99, headT: 0, log: [] };
function polRadio(ev, at) {
  const L = POL_RADIO_LINES[ev];
  if (!L || game.state === 'title') return;
  const R = POLICE.radio;
  if (!POL_RADIO_NOW[ev] && game.time - RADIO.lastT < R.gap) return;
  const S = POL, p = at || (S.state === 'reported' && S.report ? S.report : S.stars ? S.lkp : PP);
  const dir = polHeading(), car = polCarName(player.car) || 'car';
  let txt = pick(L).replace('{place}', districtAt(p.x, p.y)).replace('{dir}', dir || 'nowhere fast').replace('{car}', car)
    .replace('{move}', player.car ? (dir ? 'heading ' + dir : 'in a ' + car) : 'on foot');
  txt = txt.charAt(0).toUpperCase() + txt.slice(1);
  RADIO.lastT = game.time;
  RADIO.lines.push({ txt, t: R.life });
  RADIO.log.push(ev); if (RADIO.log.length > 60) RADIO.log.shift();
  while (RADIO.lines.length > R.lines) RADIO.lines.shift();
  if (audio.ready) { const t = audio.ctx.currentTime; noiseBurst(t, 0.12, 3000, 1500, 0.04, 'bandpass'); }
}
// every frame: lines fade; in a chase, now and then where you are heading
function polRadioFrame(dt) {
  for (let k = RADIO.lines.length - 1; k >= 0; k--) { RADIO.lines[k].t -= dt; if (RADIO.lines[k].t <= 0) RADIO.lines.splice(k, 1); }
  const S = POL;
  if (S.stars >= 1 && S.state === 'pursuit' && S.seenNow) {
    RADIO.headT -= dt;
    if (RADIO.headT <= 0) { RADIO.headT = rr(10, 15); polRadio(player.car ? 'heading' : 'foot'); }
  } else RADIO.headT = Math.max(RADIO.headT, 4);
}
function drawPoliceRadio(L) {
  if (!RADIO.lines.length) return;
  const x = 16, y0 = L.radar.y - L.radar.r - 40;
  ctx.font = hudFont(700, 12.5); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
  RADIO.lines.forEach((l, k) => {
    const a = clamp(l.t / 0.8, 0, 1) * clamp((POLICE.radio.life - l.t) / 0.25, 0, 1), y = y0 - (RADIO.lines.length - 1 - k) * 19;
    ctx.globalAlpha = a;
    ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(10,6,20,0.7)';
    const t = 'RADIO  ' + l.txt;
    ctx.strokeText(t, x, y); ctx.fillStyle = '#9fd4ff'; ctx.fillText('RADIO', x, y);
    ctx.fillStyle = '#ffffff'; ctx.fillText(l.txt, x + ctx.measureText('RADIO  ').width, y);
  });
  ctx.globalAlpha = 1;
}

// ---- sounds ----
function sfxStarUp() { if (!audio.ready) return; const t = audio.ctx.currentTime; tone(t, 520, 780, 0.16, 0.08, 'square'); tone(t + 0.1, 780, 1040, 0.18, 0.07, 'square'); }
function sfxSnipeBeep(f) { if (!audio.ready) return; const fr = 900 + 1500 * f; tone(audio.ctx.currentTime, fr, fr, 0.06, 0.06 + 0.05 * f, 'square'); }
// the escape: a rising chord that resolves
function polSting() {
  if (!audio.ready) return;
  const t = audio.ctx.currentTime;
  [[392, 0], [494, 0.12], [587, 0.24], [784, 0.42]].forEach(([f, d]) => tone(t + d, f, f, 0.9 - d, 0.07, 'triangle'));
  tone(t + 0.42, 196, 196, 1.1, 0.06, 'sine');
}

// ---- the wanted music: a drone from one star, drums from three, a high tense line at five; muffled while they
// search, just the drone when a call is reported. Quieter than the siren, through the master volume.
const PMUS = { built: false, beat: 0, next: 0 };
function polMusic(dt, playing) {
  if (!audio.ready) return;
  const ac = audio.ctx, M = POLICE.music, t = ac.currentTime;
  if (!PMUS.built) {
    PMUS.built = true;
    const g = ac.createGain(); g.gain.value = 0;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = M.open; lp.connect(g); g.connect(audio.master);
    const drone = ac.createGain(); drone.gain.value = 0; drone.connect(lp);
    const df = ac.createBiquadFilter(); df.type = 'lowpass'; df.frequency.value = 420; df.connect(drone);
    for (const [f, ty] of [[55, 'sawtooth'], [55.4, 'sawtooth'], [82.4, 'triangle']]) { const o = ac.createOscillator(); o.type = ty; o.frequency.value = f; o.connect(df); o.start(); }
    const perc = ac.createGain(); perc.gain.value = 0; perc.connect(lp);
    const high = ac.createGain(); high.gain.value = 0; high.connect(lp);
    const ho = ac.createOscillator(); ho.type = 'triangle'; ho.frequency.value = 880;
    const trem = ac.createOscillator(); trem.frequency.value = 7; const tg = ac.createGain(); tg.gain.value = 0.5; trem.connect(tg);
    const hv = ac.createGain(); hv.gain.value = 0.5; tg.connect(hv.gain); ho.connect(hv); hv.connect(high); ho.start(); trem.start();
    const slide = ac.createOscillator(); slide.frequency.value = 0.25; const sg = ac.createGain(); sg.gain.value = 40; slide.connect(sg); sg.connect(ho.frequency); slide.start();
    Object.assign(PMUS, { g, lp, drone, perc, high });
  }
  const S = POL, on = playing && S.stars >= 1, search = S.state === 'search', rep = S.state === 'reported';
  PMUS.g.gain.setTargetAtTime(on ? M.vol : 0, t, 0.6);
  PMUS.lp.frequency.setTargetAtTime(search ? M.search : M.open, t, 0.5);
  PMUS.drone.gain.setTargetAtTime(on ? 1 : 0, t, 0.5);
  const drums = on && !search && !rep && S.stars >= 3, hi = on && !search && !rep && S.stars >= 5;
  PMUS.perc.gain.setTargetAtTime(drums ? 1 : 0, t, 0.3);
  PMUS.high.gain.setTargetAtTime(hi ? 0.25 : 0, t, 0.6);
  // the drums are played a beat ahead
  if (drums) {
    const spb = 60 / (S.stars >= 5 ? 132 : 116);
    if (PMUS.next < t) PMUS.next = t + 0.05;
    while (PMUS.next < t + 0.2) {
      const b = PMUS.beat++ % 8, at = PMUS.next;
      if (b % 4 === 0 || b === 6) tone(at, 120, 42, 0.2, 0.9, 'sine', PMUS.perc);
      if (b % 4 === 2) noiseBurst(at, 0.12, 2600, 900, 0.4, 'bandpass', PMUS.perc);
      noiseBurst(at + spb / 2, 0.03, 9000, 6000, 0.12, 'highpass', PMUS.perc);
      PMUS.next += spb;
    }
  }
}

// ---- the radar: the search circle, the units' cones, officers on foot, roadblocks and spikes, the helicopters'
// spotlights, the crime's place while it is reported. In the radar's turned frame, k units a map unit.
function polRadar(blip, k, R) {
  const S = POL, t = game.time, fl = Math.floor(t * 6) % 2;
  const X = wx => (wx - PP.x) * k, Y = wy => (wy - PP.y) * k;
  if (S.stars >= 1 && S.state === 'search') {
    const pulse = 0.5 + 0.5 * Math.sin(t * 5);
    ctx.fillStyle = fl ? 'rgba(255,60,50,' + (0.14 + 0.08 * pulse) + ')' : 'rgba(60,110,255,' + (0.14 + 0.08 * pulse) + ')';
    ctx.beginPath(); ctx.arc(X(S.searchC.x), Y(S.searchC.y), S.searchR * k, 0, TAU); ctx.fill();
    ctx.strokeStyle = fl ? 'rgba(255,90,80,0.8)' : 'rgba(90,140,255,0.8)'; ctx.lineWidth = 1.5; ctx.stroke();
  }
  if (S.stars >= 1 && S.state === 'reported' && S.report && Math.floor(t * 3) % 2) blip(S.report.x, S.report.y, '#ff4a3d', 5, true);
  // faint cones for the units in range
  const C = POLICE.see;
  const cone = (x, y, a, cfg) => {
    if (Math.abs(x - PP.x) > 1400 || Math.abs(y - PP.y) > 1400) return;
    const h = cfg.cone * Math.PI / 360, r = cfg.range * k;
    ctx.beginPath(); ctx.moveTo(X(x), Y(y)); ctx.arc(X(x), Y(y), r, a - h, a + h); ctx.closePath(); ctx.fill();
  };
  ctx.fillStyle = 'rgba(255,255,255,0.09)';
  for (const c of game.cars) if (c.ai instanceof PoliceAI && !c.dead && !c.ai.leave) cone(c.x, c.y, c.a, C.car);
  for (const p of game.peds) if (p.cop && p.state !== 'down' && !p.leaving) cone(p.x, p.y, p.dir, p.station ? C.station : C.foot);
  for (const p of game.peds) if (p.cop && p.state !== 'down' && !p.leaving && !p.post) blip(p.x, p.y, fl ? '#ff7a6d' : '#7aa4ff', 2.4, false);
  for (const s of S.spikes) {
    ctx.save(); ctx.translate(X(s.x), Y(s.y)); ctx.rotate(s.a);
    ctx.fillStyle = '#ffd23f'; ctx.fillRect(-Math.max(3, s.hl * k), -1.5, Math.max(6, 2 * s.hl * k), 3); ctx.restore();
  }
  for (const c of game.cars) if (c.ai instanceof PoliceAI && c.ai.block && !c.dead) blip(c.x, c.y, '#ffd23f', 3.2, false);
  for (const h of HELIS) if (h.on) {
    ctx.fillStyle = 'rgba(255,255,220,0.22)'; ctx.beginPath(); ctx.arc(X(h.sx), Y(h.sy), POLICE.see.heli.spot * k, 0, TAU); ctx.fill();
    blip(h.x, h.y, '#ffffff', 4, false);
  }
}
// the city map: the search circle and the crime's place (P turns a map point into the map's screen, s its scale)
function polMap(P, s) {
  const S = POL;
  if (S.stars < 1) return;
  if (S.state === 'search') {
    const [x, y] = P(S.searchC.x, S.searchC.y), fl = Math.floor(game.time * 6) % 2;
    ctx.fillStyle = fl ? 'rgba(255,60,50,0.18)' : 'rgba(60,110,255,0.18)';
    ctx.beginPath(); ctx.arc(x, y, Math.max(6, S.searchR * s), 0, TAU); ctx.fill();
    ctx.strokeStyle = fl ? 'rgba(255,90,80,0.9)' : 'rgba(90,140,255,0.9)'; ctx.lineWidth = 2; ctx.stroke();
  }
  if (S.state === 'reported' && S.report) {
    const [x, y] = P(S.report.x, S.report.y);
    ctx.fillStyle = Math.floor(game.time * 3) % 2 ? '#ff4a3d' : '#ffffff'; ctx.beginPath(); ctx.arc(x, y, 7, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#0a0f0c'; ctx.lineWidth = 1.5; ctx.stroke();
  }
}

// ---- the debug overlay (F8): a top-down view round you with every unit's cone, the last known place, the search
// circle, and the state's numbers
function drawPoliceDebug(L) {
  if (!POL.debug) return;
  const S = POL, C = POLICE.see, W = 280, H = 280, x0 = L.W - W - 14, y0 = 120, k = W / 2400, cx = x0 + W / 2, cy = y0 + H / 2;
  ctx.save();
  ctx.fillStyle = 'rgba(8,10,18,0.82)'; ctx.fillRect(x0, y0, W, H + 108);
  ctx.beginPath(); ctx.rect(x0, y0, W, H); ctx.clip();
  const X = wx => cx + (wx - PP.x) * k, Y = wy => cy + (wy - PP.y) * k;
  const cone = (u, cfg, col) => {
    const h = (cfg.cone || 360) * Math.PI / 360, a = u instanceof Car ? u.a : u.dir;
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(X(u.x), Y(u.y)); ctx.arc(X(u.x), Y(u.y), (cfg.range || cfg.near) * k, a - h, a + h); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(X(u.x), Y(u.y), cfg.near * k, 0, TAU); ctx.stroke();
  };
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1;
  polUnits(u => {
    if (isHeli(u)) { ctx.fillStyle = u._sees ? 'rgba(255,80,60,0.4)' : 'rgba(255,255,200,0.25)'; ctx.beginPath(); ctx.arc(X(u.sx), Y(u.sy), C.heli.spot * k, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(X(u.x) - 3, Y(u.y) - 3, 6, 6); return; }
    const cfg = u instanceof Car ? (u.parked || !u.ai ? C.parked : C.car) : u.station ? C.station : C.foot;
    cone(u, cfg, u._sees ? 'rgba(255,70,60,0.32)' : 'rgba(120,170,255,0.16)');
    ctx.fillStyle = u instanceof Car ? '#7aa4ff' : '#ffd23f'; ctx.fillRect(X(u.x) - 2, Y(u.y) - 2, 4, 4);
  });
  if (S.state === 'search') { ctx.strokeStyle = '#ff5a4e'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X(S.searchC.x), Y(S.searchC.y), S.searchR * k, 0, TAU); ctx.stroke(); }
  if (S.stars >= 1) { ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2; const lx = X(S.lkp.x), ly = Y(S.lkp.y); ctx.beginPath(); ctx.moveTo(lx - 6, ly - 6); ctx.lineTo(lx + 6, ly + 6); ctx.moveTo(lx + 6, ly - 6); ctx.lineTo(lx - 6, ly + 6); ctx.stroke(); }
  if (S.report) { ctx.fillStyle = '#ff4a3d'; ctx.beginPath(); ctx.arc(X(S.report.x), Y(S.report.y), 5, 0, TAU); ctx.fill(); }
  for (const s of S.spikes) { ctx.save(); ctx.translate(X(s.x), Y(s.y)); ctx.rotate(s.a); ctx.fillStyle = '#ffd23f'; ctx.fillRect(-s.hl * k, -2, 2 * s.hl * k, 4); ctx.restore(); }
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(cx, cy, 4, 0, TAU); ctx.fill();
  ctx.restore();
  ctx.font = hudFont(700, 12); ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillStyle = '#ffffff';
  const rows = [
    'POLICE  ' + S.state + '   stars ' + S.stars + '   meter ' + S.meter.toFixed(2),
    'seen ' + (S.seenNow ? 'yes' : 'no') + '   scent ' + Math.min(POLICE.scent, S.lostT).toFixed(1) + ' / ' + POLICE.scent,
    'escape ' + S.escapeT.toFixed(1) + ' / ' + (POLICE.escapeTime[S.stars] || 0) + '   radius ' + Math.round(S.searchR),
    'cover ' + (S.cover || '-') + '   hidden ' + (S.hidden ? 'yes' : 'no') + '   disguised ' + (S.disguised ? 'yes' : 'no'),
    'armed ' + (polArmed() ? 'yes' : 'no') + '   boxed ' + (S.boxed ? 'yes' : 'no') + '   spikes ' + S.spikes.length,
    'units ' + game.disp.chasing + '   eta ' + (game.disp.eta > 0 ? game.disp.eta.toFixed(1) : '-'),
  ];
  rows.forEach((r, i) => ctx.fillText(r, x0 + 8, y0 + H + 6 + i * 17));
}
