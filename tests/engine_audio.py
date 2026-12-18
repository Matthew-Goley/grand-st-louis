"""Render every engine profile (07b_engine.js) offline to tests/out/engine/<type>.wav, to listen to: a second at idle,
a full-throttle run up through the revs to the rev limiter, then off the throttle back down to idle. Prints each
one's loudness (RMS) at idle, at full throttle and on the overrun, its peak, and the old oscillator engine's for
comparison, so the profiles can be kept about as loud as each other. Fails if the worklet does not load or a profile
is silent, clips or makes NaN.

    python tests/engine_audio.py              every profile
    python tests/engine_audio.py chiron svj   only these
"""
import base64
import os
import sys

from playwright.sync_api import sync_playwright

from common import OUT, launch, goto

D = OUT + 'engine' + os.sep
os.makedirs(D, exist_ok=True)
fails = []

RENDER = """async ([types, vol]) => {
  const url = 'data:application/javascript;base64,' + btoa(__ph.ENGINE_WORKLET);
  const sr = 44100, dur = 8, out = {};
  const rms = (d, a, b) => { let s = 0; for (let i = Math.floor(a * sr); i < Math.floor(b * sr); i++) s += d[i] * d[i]; return Math.sqrt(s / Math.max(1, (b - a) * sr)); };
  const wav = d => { const n = d.length, b = new ArrayBuffer(44 + n * 2), v = new DataView(b), w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, d[i] * 1.8)) * 32767, true);
    let s = ''; const u = new Uint8Array(b); for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); };
  // (the run: 0 to 1 s idle; 1 to 5 s full throttle, the revs climbing from idle to the redline; 5 to 5.8 s on the
  // limiter; then off the throttle, the revs falling back to idle by 7.5 s)
  const r01 = t => t < 1 ? 0.14 : t < 5 ? 0.14 + 0.86 * Math.pow((t - 1) / 4, 0.8) : t < 5.8 ? 1 : Math.max(0.14, 1 - 0.86 * (t - 5.8) / 1.7);
  for (const t of types) {
    const ctx = new OfflineAudioContext(1, sr * dur, sr), P = __ph.engineProfile(t);
    await ctx.audioWorklet.addModule(url);
    const n = new AudioWorkletNode(ctx, 'gsl-engine', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [1], processorOptions: { profile: P } });
    n.connect(ctx.destination);
    const pr = n.parameters;
    for (let s = 0; s < dur; s += 0.01) {
      const r = r01(s), load = s >= 1 && s < 5.8 ? 1 : 0;
      pr.get('rpm').setValueAtTime(P.idle + (P.red - P.idle) * Math.min(1, Math.max(0, (r - 0.14) / 0.86)), s);
      pr.get('load').setValueAtTime(load, s); pr.get('gain').setValueAtTime(vol, s); pr.get('cut').setValueAtTime(s >= 5 && s < 5.8 ? 1 : 0, s);
    }
    const d = (await ctx.startRendering()).getChannelData(0);
    let peak = 0, bad = false; for (let i = 0; i < d.length; i++) { if (!Number.isFinite(d[i])) bad = true; else peak = Math.max(peak, Math.abs(d[i])); }
    out[t] = { idle: rms(d, 0.2, 1), full: rms(d, 2, 5), over: rms(d, 6, 7.4), peak, bad, wav: wav(d) };
  }
  // the old engine (three oscillators through a lowpass) at mid revs and full throttle, for comparison
  const ctx = new OfflineAudioContext(1, sr, sr), ef = ctx.createBiquadFilter(); ef.type = 'lowpass'; ef.frequency.value = 280 + 0.6 * 1600 + 1200; ef.Q.value = 3;
  const eg = ctx.createGain(); eg.gain.value = 0.05 + 0.07 + 0.6 * 0.03; ef.connect(eg); eg.connect(ctx.destination);
  const f = 30 + 0.6 * 165;
  for (const [type, g, m] of [['sawtooth', 0.5, 1], ['square', 0.32, 0.5], ['sawtooth', 0.16, 2.02]]) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f * m; const gg = ctx.createGain(); gg.gain.value = g; o.connect(gg); gg.connect(ef); o.start(); }
  out._old = { full: rms((await ctx.startRendering()).getChannelData(0), 0.2, 1) };
  return out;
}"""

with sync_playwright() as p:
    b = launch(p, ['--autoplay-policy=no-user-gesture-required'])
    page = b.new_page()
    goto(page)
    types = sys.argv[1:] or page.evaluate("() => Object.keys(__ph.ENGINE_PROFILES)")
    vol = page.evaluate("() => __ph.ENGINE_VOL")
    r = page.evaluate(RENDER, [types, vol])
    old = r.pop('_old')
    print('the old engine at full throttle: RMS %.3f' % old['full'])
    print('%-10s %7s %7s %7s %7s' % ('type', 'idle', 'full', 'overrun', 'peak'))
    for t, o in r.items():
        open(D + t + '.wav', 'wb').write(base64.b64decode(o['wav']))
        print('%-10s %7.3f %7.3f %7.3f %7.3f%s' % (t, o['idle'], o['full'], o['over'], o['peak'], '  NaN!' if o['bad'] else ''))
        if o['bad'] or o['full'] < 0.01 or o['peak'] > 0.99:
            fails.append(t)
    print('wrote', len(r), 'files to', D)
    print('FAILS:', len(fails), fails)
    b.close()
