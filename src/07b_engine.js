// ---------- the engines' sound ----------
// An engine is heard mostly through its exhaust: every time a cylinder fires, its exhaust valve opens and a puff of
// hot gas leaves down the pipe. So the sound is made the way the engine makes it (after Baldan, Lachambre, Delle
// Monache and Boussard, "Physically informed car engine sound synthesis", 2015, and the pulse-train and resonator
// model of Doerfler and Wyse, 2026), in an AudioWorklet (ENGINE_WORKLET, run on the audio thread) instead of fixed
// oscillators:
//   - the crank turns at the engine's rpm, and as it passes each cylinder's firing angle (in the 720 degrees of a
//     four-stroke cycle) that cylinder sends a pulse (a smooth bump as long as its exhaust valve is open, with the
//     rasp of the burning gas in it) down its own bank's exhaust pipe. The firing order and the banks are what make
//     an engine's character: a cross-plane V8 sends each bank its pulses at uneven gaps (the burble), a flat-plane V8
//     or a flat six alternates banks evenly (the rasp), a V12 fires so often it becomes a scream, a four is buzzy;
//   - each pipe is a delay line with feedback and a lowpass in its loop (a waveguide, like Karplus-Strong), which
//     rings at the pipe's own pitch; the two banks' pipes are a little different lengths;
//   - the muffler is a lowpass that opens up under load (the valves in a sports exhaust);
//   - intake roar (filtered noise breathing with the firing), turbochargers (a whine climbing with their spool,
//     which lags the throttle, and the hiss of the air), a diesel's knock, and each cylinder a little different
//     from the others, and every cycle a little different from the last (the lope of a big cam at idle);
//   - at the redline the rev limiter cuts the ignition in short bursts;
//   - the tank is a gas turbine instead: a whine from its spinning compressor and the roar of its exhaust.
// Each type of car has a profile (ENGINE_PROFILES: its layout, redline, pipes, muffler and extras, from the real
// car's engine where there is one). updateAudio (07_audio.js) hands the worklet the rpm, the load (throttle), the
// volume and the limiter each frame. Without AudioWorklet the old three-oscillator engine plays instead.
// python tests/engine_audio.py writes a rev sweep of every profile to tests/out/engine/<type>.wav to listen to.

// the firing angles: n cylinders evenly through 720 degrees, banks alternating (or all in one bank)
const fireEven = (n, banks) => Array.from({ length: n }, (_, i) => [i * 720 / n, banks > 1 ? i % banks : 0]);
// a cross-plane V8 (firing order 1-8-4-3-6-5-7-2, cylinders 1, 3, 5, 7 on the left): evenly spaced overall, but each
// bank's pipe gets its four pulses at uneven gaps, which is the burble
const FIRE_XPLANE = [[0, 0], [90, 1], [180, 1], [270, 0], [360, 1], [450, 0], [540, 0], [630, 1]];
// A profile: cyl the firing angles and banks; idle and red its rpm; pipe the two pipes' lengths in metres (the
// longer, the lower they ring), fb how long they ring, damp how dull; muff the muffler's cutoff (Hz) and open how far
// it opens under full load; rasp the burning gas's noise in each pulse; body how strong the pulses are; intake its
// roar; turbo how loud its turbos are and whine their pitch at full spool (Hz); diesel its knock; lope how much each
// cycle varies (a big cam's idle); vary how different the cylinders are; vol loudness; turbine for the tank.
const ENGINE_PROFILES = {
  // the everyday cars
  compact: { cyl: fireEven(4, 1), idle: 850, red: 6500, pipe: [1.3, 1.3], fb: 0.42, damp: 0.5, muff: 700, open: 600, rasp: 0.25, body: 1, intake: 0.35, vary: 0.08, lope: 0.03, vol: 0.52 },
  sedan: { cyl: fireEven(6, 2), idle: 700, red: 6200, pipe: [1.6, 1.68], fb: 0.45, damp: 0.42, muff: 520, open: 650, rasp: 0.15, body: 1, intake: 0.25, vary: 0.05, lope: 0.02, vol: 1.17 },
  taxi: { cyl: fireEven(6, 2), idle: 700, red: 6000, pipe: [1.6, 1.68], fb: 0.42, damp: 0.42, muff: 480, open: 550, rasp: 0.15, body: 1, intake: 0.25, vary: 0.07, lope: 0.03, vol: 1.29 },
  wagon: { cyl: fireEven(4, 1), idle: 750, red: 6200, pipe: [1.5, 1.5], fb: 0.42, damp: 0.45, muff: 560, open: 550, rasp: 0.18, body: 1, intake: 0.3, vary: 0.06, lope: 0.02, vol: 0.5 },
  minivan: { cyl: fireEven(6, 2), idle: 650, red: 6000, pipe: [1.7, 1.75], fb: 0.4, damp: 0.4, muff: 450, open: 500, rasp: 0.12, body: 1, intake: 0.22, vary: 0.05, lope: 0.02, vol: 1.29 },
  suv: { cyl: FIRE_XPLANE, idle: 650, red: 5800, pipe: [1.9, 2.0], fb: 0.5, damp: 0.38, muff: 480, open: 700, rasp: 0.2, body: 1.1, intake: 0.3, vary: 0.08, lope: 0.05, vol: 1.13 },
  pickup: { cyl: FIRE_XPLANE, idle: 600, red: 5600, pipe: [2.0, 2.1], fb: 0.52, damp: 0.36, muff: 460, open: 800, rasp: 0.22, body: 1.15, intake: 0.32, vary: 0.1, lope: 0.07, vol: 1.12 },
  van: { cyl: fireEven(6, 1), idle: 700, red: 4600, pipe: [2.2, 2.2], fb: 0.45, damp: 0.4, muff: 420, open: 450, rasp: 0.3, body: 1, intake: 0.28, turbo: 0.25, whine: 2600, diesel: 0.45, vary: 0.08, lope: 0.03, vol: 1.23 },
  truck: { cyl: fireEven(6, 1), idle: 600, red: 3200, pipe: [2.8, 2.8], fb: 0.5, damp: 0.36, muff: 380, open: 420, rasp: 0.32, body: 1.15, intake: 0.3, turbo: 0.35, whine: 2200, diesel: 0.6, vary: 0.1, lope: 0.03, vol: 1.25 },
  police: { cyl: FIRE_XPLANE, idle: 700, red: 6200, pipe: [1.8, 1.88], fb: 0.55, damp: 0.33, muff: 560, open: 1100, rasp: 0.28, body: 1.15, intake: 0.4, vary: 0.08, lope: 0.05, vol: 1.16 },
  riot: { cyl: FIRE_XPLANE, idle: 600, red: 4400, pipe: [2.4, 2.5], fb: 0.5, damp: 0.38, muff: 420, open: 600, rasp: 0.3, body: 1.15, intake: 0.3, turbo: 0.3, whine: 2400, diesel: 0.5, vary: 0.1, lope: 0.04, vol: 1.15 },
  luxury: { cyl: fireEven(12, 2), idle: 650, red: 6800, pipe: [1.8, 1.86], fb: 0.45, damp: 0.38, muff: 560, open: 900, rasp: 0.12, body: 0.9, intake: 0.3, turbo: 0.15, whine: 4200, vary: 0.03, lope: 0.01, vol: 1.8 },
  classic: { cyl: FIRE_XPLANE, idle: 550, red: 5000, pipe: [2.2, 2.3], fb: 0.58, damp: 0.32, muff: 420, open: 650, rasp: 0.25, body: 1.2, intake: 0.35, vary: 0.14, lope: 0.1, vol: 0.92 },
  // the game's own sports cars: a flat six, a big cammed V8, a turbo four with anti-lag
  sports: { cyl: fireEven(6, 2), idle: 900, red: 8200, pipe: [1.4, 1.44], fb: 0.5, damp: 0.28, muff: 900, open: 2200, rasp: 0.4, body: 1.05, intake: 0.5, vary: 0.05, lope: 0.03, vol: 1.31 },
  muscle: { cyl: FIRE_XPLANE, idle: 750, red: 6500, pipe: [1.8, 1.95], fb: 0.62, damp: 0.3, muff: 600, open: 1500, rasp: 0.35, body: 1.3, intake: 0.5, vary: 0.12, lope: 0.14, vol: 0.84 },
  rally: { cyl: fireEven(4, 1), idle: 950, red: 7500, pipe: [1.3, 1.3], fb: 0.5, damp: 0.3, muff: 900, open: 2000, rasp: 0.5, body: 1, intake: 0.55, turbo: 0.6, whine: 5200, vary: 0.07, lope: 0.04, vol: 0.73 },
  // the exotics, from their real engines
  rs5: { cyl: fireEven(6, 2), idle: 750, red: 6700, pipe: [1.6, 1.64], fb: 0.52, damp: 0.32, muff: 700, open: 1600, rasp: 0.3, body: 1.05, intake: 0.45, turbo: 0.45, whine: 4600, vary: 0.05, lope: 0.02, vol: 1.49 },
  turbos: { cyl: fireEven(6, 2), idle: 800, red: 7200, pipe: [1.4, 1.45], fb: 0.48, damp: 0.32, muff: 800, open: 1700, rasp: 0.32, body: 1, intake: 0.5, turbo: 0.55, whine: 5000, vary: 0.04, lope: 0.02, vol: 1.53 },
  gt3rs: { cyl: fireEven(6, 2), idle: 950, red: 9000, pipe: [1.25, 1.28], fb: 0.55, damp: 0.24, muff: 1100, open: 2800, rasp: 0.5, body: 1.05, intake: 0.65, vary: 0.04, lope: 0.03, vol: 1.16 },
  urus: { cyl: FIRE_XPLANE, idle: 700, red: 6800, pipe: [1.8, 1.86], fb: 0.58, damp: 0.3, muff: 650, open: 1700, rasp: 0.32, body: 1.2, intake: 0.45, turbo: 0.45, whine: 4400, vary: 0.08, lope: 0.05, vol: 1.14 },
  huracan: { cyl: fireEven(10, 2), idle: 900, red: 8500, pipe: [1.35, 1.4], fb: 0.56, damp: 0.25, muff: 1000, open: 2800, rasp: 0.48, body: 1.05, intake: 0.65, vary: 0.05, lope: 0.03, vol: 1.13 },
  mclaren: { cyl: fireEven(8, 2), idle: 850, red: 8500, pipe: [1.3, 1.34], fb: 0.54, damp: 0.26, muff: 950, open: 2500, rasp: 0.45, body: 1.05, intake: 0.55, turbo: 0.55, whine: 5600, vary: 0.05, lope: 0.03, vol: 1.21 },
  svj: { cyl: fireEven(12, 2), idle: 950, red: 8700, pipe: [1.4, 1.44], fb: 0.55, damp: 0.24, muff: 1100, open: 3000, rasp: 0.42, body: 1, intake: 0.7, vary: 0.04, lope: 0.02, vol: 1.15 },
  sf90: { cyl: fireEven(8, 2), idle: 850, red: 8000, pipe: [1.3, 1.34], fb: 0.52, damp: 0.27, muff: 900, open: 2300, rasp: 0.42, body: 1, intake: 0.55, turbo: 0.5, whine: 5400, vary: 0.05, lope: 0.02, vol: 1.35 },
  revuelto: { cyl: fireEven(12, 2), idle: 950, red: 9500, pipe: [1.35, 1.38], fb: 0.56, damp: 0.22, muff: 1200, open: 3200, rasp: 0.45, body: 1, intake: 0.75, vary: 0.04, lope: 0.02, vol: 1.05 },
  p918: { cyl: fireEven(8, 2), idle: 950, red: 9150, pipe: [1.2, 1.23], fb: 0.56, damp: 0.22, muff: 1200, open: 3200, rasp: 0.52, body: 1.05, intake: 0.7, vary: 0.04, lope: 0.03, vol: 1.07 },
  // the Chiron's W16 (four banks of four into two pipes) with four turbos: a deep, even roar and a rush of air
  chiron: { cyl: fireEven(16, 2), idle: 700, red: 6900, pipe: [1.9, 1.95], fb: 0.5, damp: 0.3, muff: 650, open: 1600, rasp: 0.25, body: 1.1, intake: 0.5, turbo: 0.65, whine: 3800, vary: 0.03, lope: 0.01, vol: 1.61 },
  // the buses: big diesel sixes
  bus: { cyl: fireEven(6, 1), idle: 600, red: 2600, pipe: [3.0, 3.0], fb: 0.5, damp: 0.38, muff: 360, open: 380, rasp: 0.3, body: 1.1, intake: 0.25, turbo: 0.3, whine: 2000, diesel: 0.6, vary: 0.1, lope: 0.03, vol: 1.23 },
  schoolbus: { cyl: fireEven(6, 1), idle: 600, red: 2800, pipe: [2.8, 2.8], fb: 0.5, damp: 0.38, muff: 360, open: 380, rasp: 0.32, body: 1.1, intake: 0.25, turbo: 0.3, whine: 2100, diesel: 0.65, vary: 0.1, lope: 0.03, vol: 1.19 },
  // the M1A2's gas turbine
  tank: { turbine: true, idle: 3000, red: 9000, vol: 0.78 },
};
const ENGINE_DEFAULT = 'sedan', ENGINE_VOL = 0.22; // (the profile for a type with none of its own; the volume)
const engineProfile = t => ENGINE_PROFILES[t] || ENGINE_PROFILES[ENGINE_DEFAULT];

// The worklet itself (an AudioWorkletProcessor, run on the audio thread, loaded from this text as a module).
const ENGINE_WORKLET = `
class GslEngine extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [{ name: 'rpm', defaultValue: 800, minValue: 0, maxValue: 20000, automationRate: 'k-rate' },
      { name: 'load', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
      { name: 'gain', defaultValue: 0, minValue: 0, maxValue: 4, automationRate: 'k-rate' },
      { name: 'cut', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' }];
  }
  constructor(o) {
    super();
    this.sr = sampleRate; this.P = null; this.seed = 22695477;
    this.rpm = 800; this.load = 0; this.gain = 0; this.ph = 0; this.cyc = 0;
    this.spool = 0; this.wph = 0; this.cutT = 0; this.cutOn = false;
    this.m1 = 0; this.m2 = 0; this.dx = 0; this.dy = 0; this.lp = [0, 0];
    this.iL = 0; this.iB = 0; this.hp = 0; this.nPrev = 0; this.knock = 0; this.tr = [0, 0, 0];
    this.port.onmessage = e => this.setProfile(e.data);
    // (a profile may also come with the node, so it sounds from its very first sample: the tests' offline renders)
    if (o && o.processorOptions && o.processorOptions.profile) this.setProfile(o.processorOptions.profile);
  }
  rnd() { this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0; return this.seed / 4294967296; }
  setProfile(p) {
    this.P = p;
    if (p.turbine) return;
    const sr = this.sr, n = p.cyl.length;
    // (each pipe: a delay of the time sound takes there and back in hot gas, about 500 metres a second)
    this.D = p.pipe.map(L => Math.max(8, Math.round(sr * 2 * L / 500)));
    this.buf = this.D.map(d => new Float32Array(d + 2)); this.w = [0, 0]; this.lp = [0, 0];
    this.ang = p.cyl.map(c => c[0]); this.bank = p.cyl.map(c => c[1]);
    // (each cylinder a little different, for good: one breathes better, one a little leaner)
    this.cv = p.cyl.map(() => 1 + (this.rnd() * 2 - 1) * (p.vary || 0));
    // (the pulses still going in each bank's pipe: their start, length and strength)
    this.pu = [[], []];
    this.cycAmp = 1;
  }
  process(inputs, outputs, params) {
    const out = outputs[0][0], P = this.P;
    if (!out) return true;
    if (!P) { out.fill(0); return true; }
    const N = out.length, sr = this.sr;
    const r0 = this.rpm, r1 = params.rpm[0], l0 = this.load, l1 = params.load[0], g0 = this.gain, g1 = params.gain[0], cut = params.cut[0] > 0.5;
    this.rpm = r1; this.load = l1; this.gain = g1;
    // (silent, and staying silent: no car being driven; nothing to work out)
    if (g0 < 1e-4 && g1 < 1e-4) { out.fill(0); return true; }
    if (P.turbine) { this.turbine(out, N, r0, r1, l0, l1, g0, g1); return true; }
    const TAU = Math.PI * 2, nc = this.ang.length, vol = P.vol || 1, red = P.red;
    for (let i = 0; i < N; i++) {
      const f = i / N, rpm = r0 + (r1 - r0) * f, load = l0 + (l1 - l0) * f, gain = g0 + (g1 - g0) * f;
      const dps = rpm * 6 / sr; // (degrees of crank a sample)
      // the rev limiter: at the redline it cuts the ignition in bursts (40 ms off, 60 ms on)
      if (cut) { this.cutT += 1 / sr; if (this.cutT > (this.cutOn ? 0.04 : 0.06)) { this.cutT = 0; this.cutOn = !this.cutOn; } } else this.cutOn = false;
      const p0 = this.ph; let p1 = p0 + dps, wrap = false;
      if (p1 >= 720) { p1 -= 720; wrap = true; this.cyc++; this.cycAmp = 1 + (this.rnd() * 2 - 1) * (P.lope || 0) * (1.5 - Math.min(1, rpm / (red * 0.5))); }
      this.ph = p1;
      // a cylinder fires as the crank passes its angle: a pulse down its bank's pipe, as long as its exhaust valve
      // is open (about 200 degrees), stronger with more throttle; off the throttle (the overrun) only a little
      const strength = (0.4 + 0.6 * load) * this.cycAmp;
      for (let c = 0; c < nc; c++) {
        const a = this.ang[c];
        if (wrap ? (a >= p0 || a < p1) : (a >= p0 && a < p1)) {
          if (this.cutOn) continue;
          const q = this.pu[this.bank[c]];
          if (q.length < 8) q.push({ t: 0, d: Math.max(6, 200 / dps), a: strength * this.cv[c] * (1 + (this.rnd() * 2 - 1) * 0.06) });
          if (P.diesel) this.knock = Math.max(this.knock, P.diesel * (0.5 + 0.5 * load));
        }
      }
      // the pulses, each a smooth bump with the burning gas's rasp in it, into each bank's pipe
      let env = 0;
      for (let b = 0; b < 2; b++) {
        const q = this.pu[b]; let s = 0;
        for (let k = q.length - 1; k >= 0; k--) {
          const u = q[k], x = u.t / u.d;
          if (x >= 1) { q.splice(k, 1); continue; }
          const e = Math.sin(Math.PI * x) * (1 - 0.6 * x);
          s += u.a * e * (P.body || 1) * (1 + (this.rnd() * 2 - 1) * (P.rasp || 0));
          u.t++;
        }
        env += s;
        // the pipe: a delay with feedback through a lowpass, ringing at its own pitch
        const B = this.buf[b], D = this.D[b], w = this.w[b], rd = (w + 1) % (D + 1);
        this.lp[b] += (B[rd] - this.lp[b]) * (1 - (P.damp || 0.35));
        const y = s + (P.fb || 0.5) * this.lp[b];
        B[w] = y; this.w[b] = rd;
        this.tr[b] = y;
      }
      let sig = this.tr[0] + this.tr[1];
      // the muffler: a lowpass that opens under load
      const fc = Math.min(sr * 0.45, (P.muff || 600) + (P.open || 800) * (0.12 + 0.88 * load) + rpm * 0.08), a = 1 - Math.exp(-TAU * fc / sr);
      this.m1 += (sig - this.m1) * a; this.m2 += (this.m1 - this.m2) * a; sig = this.m2;
      // the intake: noise breathing with the firing, through a band that climbs with the revs
      const n = this.rnd() * 2 - 1, fi = Math.min(0.9, 2 * Math.sin(Math.PI * Math.min(sr * 0.2, 250 + rpm * 0.18) / sr));
      this.iL += fi * this.iB; this.iB += fi * (n - this.iL - 0.7 * this.iB);
      sig += this.iB * (P.intake || 0) * (0.15 + 0.85 * load) * (0.3 + Math.min(1.5, Math.abs(env))) * 0.35;
      // turbochargers: the spool follows throttle and revs, slowly up and quicker down; a whine with it and a hiss
      if (P.turbo) {
        const want = load * Math.min(1, rpm / (red * 0.55));
        this.spool += (want - this.spool) * (want > this.spool ? 1.4 : 3.5) / sr;
        this.wph += TAU * (300 + (P.whine || 4000) * this.spool) / sr; if (this.wph > TAU) this.wph -= TAU;
        this.hp = 0.92 * (this.hp + n - this.nPrev); this.nPrev = n;
        sig += (Math.sin(this.wph) * 0.05 + this.hp * 0.04) * P.turbo * this.spool * this.spool;
      }
      // a diesel's knock: a sharp click as each cylinder fires
      if (this.knock > 0.001) { sig += (this.rnd() * 2 - 1) * this.knock * 0.35; this.knock *= Math.exp(-1 / (0.003 * sr)); }
      // (no slow drift off zero, and a soft limit so a loud engine saturates instead of clipping)
      const dc = sig - this.dx + 0.995 * this.dy; this.dx = sig; this.dy = dc;
      out[i] = Math.tanh(dc * 1.6 * vol) * gain;
    }
    return true;
  }
  // the gas turbine: its compressor's whine, sweeping with the revs, and the roar of its exhaust
  turbine(out, N, r0, r1, l0, l1, g0, g1) {
    const sr = this.sr, TAU = Math.PI * 2, P = this.P;
    for (let i = 0; i < N; i++) {
      const f = i / N, rpm = r0 + (r1 - r0) * f, load = l0 + (l1 - l0) * f, gain = g0 + (g1 - g0) * f;
      this.wph += TAU * (600 + rpm * 0.42) / sr; if (this.wph > TAU) this.wph -= TAU;
      this.cyc += TAU * (1800 + rpm * 0.9) / sr; if (this.cyc > TAU) this.cyc -= TAU;
      const n = this.rnd() * 2 - 1;
      this.m1 += (n - this.m1) * (0.04 + 0.08 * load); this.m2 += (this.m1 - this.m2) * 0.15;
      const s = Math.sin(this.wph) * 0.12 + Math.sin(this.cyc) * 0.05 + this.m2 * (1.2 + 2.2 * load);
      out[i] = Math.tanh(s * (P.vol || 1)) * gain;
    }
  }
}
registerProcessor('gsl-engine', GslEngine);
`;

// Starts the worklet (from initAudio, 07_audio.js): its node goes into the master bus; until it is ready (or if the
// browser has no AudioWorklet) the old engine plays.
function engineStart(ac, dest) {
  if (!ac.audioWorklet || typeof AudioWorkletNode === 'undefined') return;
  // (a data: address, not a blob: one: a page opened from a file has no origin of its own, and a worklet loaded
  // from a blob: made there counts as another site's and is refused)
  const url = 'data:application/javascript;base64,' + btoa(ENGINE_WORKLET);
  ac.audioWorklet.addModule(url).then(() => {
    const node = new AudioWorkletNode(ac, 'gsl-engine', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [1] });
    node.connect(dest);
    audio.eng = node; audio.engType = null;
    audio.eG.gain.value = 0; // (the old engine goes quiet for good)
  }).catch(e => console.warn('engine sound: no AudioWorklet, the simple engine plays', e));
}
// each frame, for the car you drive (from updateAudio): its profile when it changes, then the rpm (from rpm01, 0.14
// at idle to 1 at the redline), the throttle, the volume and the rev limiter
function engineFrame(c, rpm01, load, vol, t) {
  const N = audio.eng;
  if (!N) return false;
  const type = c ? c.type : audio.engType, P = engineProfile(type);
  if (c && type !== audio.engType) { audio.engType = type; N.port.postMessage(P); }
  const rpm = P.idle + (P.red - P.idle) * clamp((rpm01 - 0.14) / 0.86, 0, 1);
  const p = N.parameters;
  p.get('rpm').setTargetAtTime(rpm, t, 0.02);
  p.get('load').setTargetAtTime(load, t, 0.03);
  p.get('gain').setTargetAtTime(vol, t, 0.04);
  p.get('cut').setValueAtTime(rpm01 > 0.985 && load > 0.5 ? 1 : 0, t);
  return true;
}
