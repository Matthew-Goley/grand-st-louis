// ---------- procedural audio ----------
const audio = { ctx: null, ready: false, gear: 1, shift: 0, hornWas: false };
function initAudio() {
  if (audio.ctx) { if (audio.ctx.state === 'suspended') audio.ctx.resume().catch(() => {}); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  let ac;
  try { ac = new AC(); } catch (e) { return; }
  audio.ctx = ac;
  const master = ac.createGain(); master.gain.value = save.sound ? 0.75 * SETTINGS.vol / 100 : 0;
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5;
  master.connect(comp); comp.connect(ac.destination); audio.master = master;
  const nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), nd = nb.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  audio.noise = nb;
  // engine: three detuned oscillators through a lowpass
  const ef = ac.createBiquadFilter(); ef.type = 'lowpass'; ef.frequency.value = 600; ef.Q.value = 3;
  const eg = ac.createGain(); eg.gain.value = 0; ef.connect(eg); eg.connect(master);
  const mk = (type, gain) => { const o = ac.createOscillator(); o.type = type; o.frequency.value = 40; const g = ac.createGain(); g.gain.value = gain; o.connect(g); g.connect(ef); o.start(); return o; };
  audio.e1 = mk('sawtooth', 0.5); audio.e2 = mk('square', 0.32); audio.e3 = mk('sawtooth', 0.16); audio.eF = ef; audio.eG = eg;
  // (that is only the fallback: the real engine sound is the worklet in 07b_engine.js, once it has loaded)
  engineStart(ac, master);
  // tyre squeal
  const sq = ac.createBufferSource(); sq.buffer = nb; sq.loop = true;
  const sf = ac.createBiquadFilter(); sf.type = 'bandpass'; sf.frequency.value = 1700; sf.Q.value = 2.2;
  const sg = ac.createGain(); sg.gain.value = 0; sq.connect(sf); sf.connect(sg); sg.connect(master); sq.start(); audio.sqG = sg;
  // siren with a wailing LFO
  const so = ac.createOscillator(); so.type = 'sawtooth'; so.frequency.value = 860;
  const sl = ac.createOscillator(); sl.frequency.value = 0.4; const sd = ac.createGain(); sd.gain.value = 320; sl.connect(sd); sd.connect(so.frequency);
  const sfl = ac.createBiquadFilter(); sfl.type = 'lowpass'; sfl.frequency.value = 2200;
  const sgn = ac.createGain(); sgn.gain.value = 0; so.connect(sfl); sfl.connect(sgn); sgn.connect(master); so.start(); sl.start();
  audio.sirG = sgn; audio.sirL = sl; audio.sirD = sd;
  // helicopter rotor chop
  const hn = ac.createBufferSource(); hn.buffer = nb; hn.loop = true;
  const hf = ac.createBiquadFilter(); hf.type = 'lowpass'; hf.frequency.value = 380;
  const hm = ac.createGain(); hm.gain.value = 0.5;
  const hl = ac.createOscillator(); hl.type = 'square'; hl.frequency.value = 13; const hlg = ac.createGain(); hlg.gain.value = 0.5; hl.connect(hlg); hlg.connect(hm.gain);
  const hg = ac.createGain(); hg.gain.value = 0; hn.connect(hf); hf.connect(hm); hm.connect(hg); hg.connect(master); hn.start(); hl.start(); audio.heliG = hg;
  // player horn
  const hornG = ac.createGain(); hornG.gain.value = 0;
  const hornF = ac.createBiquadFilter(); hornF.type = 'lowpass'; hornF.frequency.value = 1800; hornF.connect(hornG); hornG.connect(master);
  for (const f of [392, 494]) { const o = ac.createOscillator(); o.type = 'square'; o.frequency.value = f; o.connect(hornF); o.start(); }
  audio.hornG = hornG;
  // radio bus with an echo
  const rg = ac.createGain(); rg.gain.value = 0; rg.connect(master); audio.radioG = rg;
  const dl = ac.createDelay(1); dl.delayTime.value = 0.32; const fb = ac.createGain(); fb.gain.value = 0.3;
  dl.connect(fb); fb.connect(dl); const dw = ac.createGain(); dw.gain.value = 0.35; dl.connect(dw); dw.connect(rg); audio.delay = dl;
  audio.ready = true;
}
function vol3d(x, y) { if (x === undefined) return 1; return clamp(1 - Math.hypot(x - cam.x, y - cam.y) / 1100, 0, 1); }
function noiseBurst(t, dur, f0, f1, vol, type, dest) {
  if (!(vol > 0.0005)) return;
  const ac = audio.ctx, s = ac.createBufferSource(); s.buffer = audio.noise;
  const f = ac.createBiquadFilter(); f.type = type || 'lowpass';
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
  const g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
  s.connect(f); f.connect(g); g.connect(dest || audio.master);
  s.start(t, Math.random()); s.stop(t + dur + 0.05);
}
function tone(t, f0, f1, dur, vol, type, dest) {
  if (!(vol > 0.0005)) return;
  const ac = audio.ctx, o = ac.createOscillator(); o.type = type || 'sine';
  o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  const g = ac.createGain(); g.gain.setValueAtTime(0.0005, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
  o.connect(g); g.connect(dest || audio.master); o.start(t); o.stop(t + dur + 0.05);
}
let lastCrash = 0;
function sfxCrash(k, x, y) {
  if (!audio.ready) return;
  const v = vol3d(x, y) * k, t = audio.ctx.currentTime;
  if (v < 0.02 || t - lastCrash < 0.06) return;
  lastCrash = t;
  noiseBurst(t, 0.2 + k * 0.25, 900 + k * 2600, 200, 0.5 * v); tone(t, 110, 40, 0.18, 0.5 * v);
}
function sfxThud(k, x, y) { if (!audio.ready) return; const v = vol3d(x, y) * k, t = audio.ctx.currentTime; tone(t, 140, 50, 0.12, 0.35 * v); noiseBurst(t, 0.08, 600, 200, 0.15 * v); }
function sfxExplosion(x, y) { if (!audio.ready) return; const v = vol3d(x, y), t = audio.ctx.currentTime; noiseBurst(t, 1.5, 1800, 90, 0.9 * v); tone(t, 70, 28, 0.9, 0.8 * v); }
// an exhaust backfire: a sharp crack with a low thump under it, k how big the pop (0 to 1)
function sfxBackfire(k, x, y) { if (!audio.ready) return; const v = vol3d(x, y) * k, t = audio.ctx.currentTime; if (v < 0.01) return; noiseBurst(t, 0.06, 3200, 700, 0.32 * v, 'bandpass'); tone(t, 95, 42, 0.09, 0.4 * v); }
function sfxDoor() { if (!audio.ready) return; const t = audio.ctx.currentTime; noiseBurst(t, 0.05, 2500, 800, 0.12, 'bandpass'); tone(t + 0.03, 180, 120, 0.06, 0.1, 'square'); }
function sfxHorn(x, y) {
  if (!audio.ready) return;
  const v = vol3d(x, y) * 0.1, t = audio.ctx.currentTime;
  if (v < 0.005) return;
  for (const f of [410, 520]) {
    const o = audio.ctx.createOscillator(), g = audio.ctx.createGain(); o.type = 'square'; o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.01); g.gain.setValueAtTime(v, t + 0.34); g.gain.linearRampToValueAtTime(0, t + 0.4);
    o.connect(g); g.connect(audio.master); o.start(t); o.stop(t + 0.45);
  }
}
function sfxWhoop() {
  if (!audio.ready) return;
  const ac = audio.ctx, t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
  o.type = 'square'; o.frequency.setValueAtTime(500, t); o.frequency.linearRampToValueAtTime(1300, t + 0.3); o.frequency.linearRampToValueAtTime(520, t + 0.6);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.07, t + 0.02); g.gain.setValueAtTime(0.07, t + 0.5); g.gain.linearRampToValueAtTime(0, t + 0.62);
  o.connect(g); g.connect(audio.master); o.start(t); o.stop(t + 0.65);
}
function sfxWhoosh() { if (audio.ready) noiseBurst(audio.ctx.currentTime, 0.5, 400, 2800, 0.14, 'bandpass'); }
function sfxSplash(x, y) { if (audio.ready) noiseBurst(audio.ctx.currentTime, 0.8, 3000, 300, 0.4 * vol3d(x, y)); }
function sfxCash() { if (!audio.ready) return; const t = audio.ctx.currentTime; [880, 1108, 1318, 1760].forEach((f, k) => tone(t + k * 0.07, f, f, 0.18, 0.12, 'triangle')); }
function sfxCheck() { if (!audio.ready) return; const t = audio.ctx.currentTime; tone(t, 1046, 1046, 0.12, 0.13, 'triangle'); tone(t + 0.08, 1568, 1568, 0.16, 0.11, 'triangle'); }
function sfxJob() { if (!audio.ready) return; const t = audio.ctx.currentTime; [523, 659, 784].forEach((f, k) => tone(t + k * 0.09, f, f, 0.22, 0.12, 'triangle')); }
function sfxFail() { if (!audio.ready) return; const t = audio.ctx.currentTime; [392, 330, 262].forEach((f, k) => tone(t + k * 0.12, f, f * 0.98, 0.25, 0.1, 'square')); }
function sfxBuy() { if (audio.ready) tone(audio.ctx.currentTime, 660, 990, 0.15, 0.12, 'triangle'); }
function sfxShot(kind, x, y) {
  if (!audio.ready) return;
  const v = vol3d(x, y), t = audio.ctx.currentTime;
  if (v < 0.02) return;
  if (kind === 2) { noiseBurst(t, 0.3, 2400, 260, 0.6 * v); tone(t, 110, 38, 0.18, 0.5 * v); }
  else if (kind === 3) { noiseBurst(t, 0.35, 2200, 140, 0.75 * v); tone(t, 95, 30, 0.25, 0.6 * v); }  // hand cannon
  else if (kind === 4) { tone(t, 1400, 260, 0.18, 0.12 * v, 'sawtooth'); noiseBurst(t, 0.15, 6000, 3000, 0.16 * v, 'highpass'); }  // zapper
  else if (kind === 5) { tone(t, 170, 60, 0.12, 0.45 * v); noiseBurst(t, 0.1, 900, 300, 0.25 * v); }  // boom tube
  else if (kind === 6) { tone(t, 300, 2400, 0.12, 0.1 * v, 'sawtooth'); noiseBurst(t + 0.02, 0.25, 5000, 600, 0.5 * v); tone(t, 80, 40, 0.3, 0.4 * v); }  // rail gun
  else if (kind === 7) { tone(t, 1800, 2600, 0.05, 0.07 * v, 'triangle'); noiseBurst(t, 0.05, 4000, 1500, 0.14 * v, 'bandpass'); }  // golden gun
  else if (kind === 8) { noiseBurst(t, 0.06, 900, 200, 0.3 * v); tone(t, 120, 60, 0.06, 0.2 * v); }  // a punch
  // the tank's 120 mm gun: a sharp crack, then a deep boom that rolls away
  else if (kind === 9) { noiseBurst(t, 0.12, 5000, 900, 0.7 * v); noiseBurst(t + 0.02, 1.1, 1400, 50, 0.95 * v); tone(t, 90, 26, 0.8, 0.85 * v); tone(t + 0.05, 55, 22, 1.2, 0.5 * v); }
  else if (kind === 1) { noiseBurst(t, 0.07, 3400, 800, 0.28 * v, 'bandpass'); tone(t, 170, 80, 0.05, 0.16 * v); }
  else if (kind === 10) { noiseBurst(t, 0.18, 1400, 500, 0.12 * v, 'bandpass'); tone(t + 0.02, 2200, 2200, 0.04, 0.05 * v, 'square'); } // C4: a whoosh as it is thrown and the detonator's chirp
  else { noiseBurst(t, 0.13, 3000, 450, 0.4 * v); tone(t, 190, 60, 0.08, 0.3 * v); }
}
function sfxPing(x, y) { if (!audio.ready) return; const v = vol3d(x, y); if (v > 0.02) tone(audio.ctx.currentTime, rr(1500, 2300), 900, 0.09, 0.07 * v, 'triangle'); }
function sfxPickup() { if (!audio.ready) return; const t = audio.ctx.currentTime; [660, 880, 1320].forEach((f, k) => tone(t + k * 0.06, f, f, 0.12, 0.1, 'square')); }
function sfxLock() { if (audio.ready) tone(audio.ctx.currentTime, 1500, 1900, 0.05, 0.05, 'square'); }
// the C4 detonator: two quick beeps as you press it
function sfxC4Beep() { if (!audio.ready) return; const t = audio.ctx.currentTime; tone(t, 2600, 2600, 0.05, 0.09, 'square'); tone(t + 0.09, 3200, 3200, 0.06, 0.09, 'square'); }
function sfxEmpty() { if (audio.ready) noiseBurst(audio.ctx.currentTime, 0.03, 4000, 2500, 0.07, 'highpass'); }

// ---------- radio: generated music, never the same twice ----------
const STATIONS = [
  { name: 'Radio off' },
  { name: 'Harbor 97.4', bpm: 96, root: 45, prog: [[0, 3, 7, 10], [-4, 0, 3, 7], [3, 7, 10, 14], [-2, 2, 5, 9]], scale: [0, 3, 5, 7, 10], kick: [0, 7, 10], snare: [4, 12], swing: 0.14, lead: 'triangle', pulse: false },
  { name: 'Overdrive 104', bpm: 128, root: 40, prog: [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5]], scale: [0, 3, 5, 7, 10], kick: [0, 4, 8, 12], snare: [4, 12], swing: 0, lead: 'square', pulse: true },
];
const radio = { st: 0, next: 0, step: 0, bar: 0, motif: [] };
const midiF = m => 440 * Math.pow(2, (m - 69) / 12);
function makeMotif() { const m = []; for (let k = 0; k < 16; k++) m.push(Math.random() < 0.42 ? ri(0, 7) : -1); return m; }
function radioNext() {
  initAudio();
  radio.st = (radio.st + 1) % STATIONS.length; radio.step = 0; radio.bar = 0; radio.motif = makeMotif();
  if (audio.ctx) radio.next = audio.ctx.currentTime + 0.1;
  toast(STATIONS[radio.st].name, 1.8);
}
function updateRadio(on) {
  const t = audio.ctx.currentTime, S = STATIONS[radio.st], active = on && radio.st > 0;
  audio.radioG.gain.setTargetAtTime(active ? 0.5 : 0, t, 0.15);
  if (!active) { radio.next = t + 0.05; return; }
  const spb = 60 / S.bpm / 4;
  if (radio.next < t) radio.next = t + 0.02;
  while (radio.next < t + 0.12) {
    scheduleStep(S, radio.step, radio.next + (radio.step % 2 ? S.swing * spb : 0), spb);
    radio.next += spb; radio.step++;
    if (radio.step >= 16) { radio.step = 0; radio.bar++; if (radio.bar % 8 === 0) radio.motif = makeMotif(); }
  }
}
function scheduleStep(S, s, t, spb) {
  const bus = audio.radioG, ch = S.prog[radio.bar % 4], root = S.root, ac = audio.ctx;
  if (S.kick.includes(s)) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(0.0005, t); g.gain.exponentialRampToValueAtTime(0.85, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.32);
    o.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.35);
  }
  if (S.snare.includes(s)) { noiseBurst(t, 0.16, 5000, 1500, 0.3, 'highpass', bus); tone(t, 190, 160, 0.08, 0.18, 'triangle', bus); }
  if (S.pulse ? s % 2 === 1 : s % 2 === 0) noiseBurst(t, S.pulse && s % 4 === 2 ? 0.14 : 0.035, 9000, 7000, 0.07, 'highpass', bus);
  const bassNote = S.pulse ? (s % 2 === 0 ? root + ch[0] + (s === 6 || s === 14 ? 12 : 0) : null) : (s === 0 ? root + ch[0] : s === 6 ? root + ch[0] + 12 : s === 10 ? root + ch[2] : s === 14 ? root + ch[0] : null);
  if (bassNote !== null) {
    const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(), d = spb * (S.pulse ? 1.6 : 3);
    o.type = 'sawtooth'; o.frequency.value = midiF(bassNote);
    f.type = 'lowpass'; f.Q.value = 5; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(180, t + d);
    g.gain.setValueAtTime(0.0005, t); g.gain.exponentialRampToValueAtTime(0.2, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0005, t + d);
    o.connect(f); f.connect(g); g.connect(bus); o.start(t); o.stop(t + d + 0.05);
  }
  if (s === 0) {
    const d = spb * 16 * 0.96, f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1500; f.connect(bus);
    for (const iv of ch) for (const det of [-7, 7]) {
      const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = midiF(root + 24 + iv); o.detune.value = det;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.03, t + 0.3); g.gain.setValueAtTime(0.03, t + d - 0.3); g.gain.linearRampToValueAtTime(0, t + d);
      o.connect(g); g.connect(f); o.start(t); o.stop(t + d + 0.05);
    }
  }
  const m = radio.motif[s];
  if (m >= 0 && (S.pulse || s % 2 === 0)) {
    const note = root + 24 + S.scale[m % 5] + (m >= 5 ? 12 : 0) + (S.pulse ? 12 : 0), d = spb * 1.8;
    const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
    o.type = S.lead; o.frequency.value = midiF(note); f.type = 'lowpass'; f.frequency.value = 2400;
    g.gain.setValueAtTime(0.0005, t); g.gain.exponentialRampToValueAtTime(0.06, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0005, t + d);
    o.connect(f); f.connect(g); g.connect(bus); g.connect(audio.delay); o.start(t); o.stop(t + d + 0.05);
  }
}
const GEARS = [0, 0.2, 0.36, 0.52, 0.68, 0.84, 1.06];
function updateGear() {
  const c = player.car;
  if (!c || c.dead) { audio.gear = 1; return; }
  const vmax = c.spec.vmax * (1 + 0.07 * save.eng), sp = Math.abs(c.u);
  let g = audio.gear;
  if (g < 6 && sp > GEARS[g] * vmax * 0.97) { g++; audio.shift = 0.12; }
  else if (g > 1 && sp < GEARS[g - 1] * vmax * 0.82) g--;
  audio.gear = g;
}
function updateAudio(dt) {
  updateGear();
  if (!audio.ready) return;
  const t = audio.ctx.currentTime, st = game.state;
  const playing = st === 'play' || st === 'shop' || st === 'map';
  audio.master.gain.setTargetAtTime(save.sound && st !== 'paused' ? 0.75 * SETTINGS.vol / 100 : 0, t, 0.05);
  const c = player.car;
  if (c && !c.dead && playing && !game.fade) {
    const vmax = c.spec.vmax * (1 + 0.07 * save.eng), sp = Math.abs(c.u), R = GEARS, g = audio.gear;
    const lo = g > 1 ? R[g - 1] * vmax * 0.6 : 0, hi = R[g] * vmax;
    const rpm = 0.14 + clamp((sp - lo) / (hi - lo), 0, 1) * 0.86 + c.slip * c.inThr * 0.12;
    if (audio.shift > 0) audio.shift -= dt;
    const thr = st === 'play' ? c.inThr : 0, f = 30 + rpm * 165;
    // (the engine: the worklet, given the revs, the throttle (cut for a moment at each gear change) and the volume;
    // the old oscillators only if it is not there)
    if (engineFrame(c, rpm, audio.shift > 0 ? 0.04 : thr, ENGINE_VOL * (0.8 + 0.2 * thr), t)) audio.eG.gain.setTargetAtTime(0, t, 0.04);
    else {
      audio.e1.frequency.setTargetAtTime(f, t, 0.03); audio.e2.frequency.setTargetAtTime(f * 0.5, t, 0.03); audio.e3.frequency.setTargetAtTime(f * 2.02, t, 0.03);
      audio.eF.frequency.setTargetAtTime(280 + rpm * 1600 + thr * 1200, t, 0.05);
      audio.eG.gain.setTargetAtTime((0.05 + thr * 0.07 + rpm * 0.03) * (audio.shift > 0 ? 0.45 : 1), t, 0.04);
    }
    audio.sqG.gain.setTargetAtTime(c.z <= 0 && c.speed > 50 && st === 'play' ? c.slip * 0.11 : 0, t, 0.05);
    audio.rpm = rpm;
  } else { audio.eG.gain.setTargetAtTime(0, t, 0.08); engineFrame(null, 0.14, 0, 0, t); audio.sqG.gain.setTargetAtTime(0, t, 0.05); audio.rpm = 0; }
  let nd = 1e9;
  for (const o of carsAll()) if (o.siren && !o.dead) { const d = Math.hypot(o.x - cam.x, o.y - cam.y); if (d < nd) nd = d; }
  audio.sirG.gain.setTargetAtTime(playing && nd < 1100 ? 0.075 * (1 - nd / 1100) : 0, t, 0.1);
  const lvl = heatLevel();
  const fast = lvl >= POLICE.siren.fastStars;
  audio.sirL.frequency.setTargetAtTime(fast ? POLICE.siren.fast : POLICE.siren.slow, t, 0.2); audio.sirD.gain.setTargetAtTime(fast ? 240 : 320, t, 0.2);
  let hd = 1e9; for (const h of HELIS) if (h.on) hd = Math.min(hd, Math.hypot(h.x - cam.x, h.y - cam.y));
  polMusic(dt, playing);
  audio.heliG.gain.setTargetAtTime(playing && hd < 1300 ? 0.22 * (1 - hd / 1300) : 0, t, 0.15);
  const hornOn = st === 'play' && !!c && ctl.horn;
  audio.hornG.gain.setTargetAtTime(hornOn ? 0.08 : 0, t, 0.02);
  if (hornOn && !audio.hornWas) for (const p of game.peds) if (Math.abs(p.x - c.x) < 170 && Math.abs(p.y - c.y) < 170 && Math.random() < 0.6) p.scare(c.x, c.y, rr(1, 2));
  audio.hornWas = hornOn;
  updateRadio(playing && (!!c || INT.music)); // (in the car, or the apartment's stereo)
}
