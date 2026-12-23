// The sound of the pond, made on the spot instead of downloaded: water, now and then a drop, and rain when it rains.
export function pond() {
  const c = new AudioContext(), out = c.createGain(); out.gain.value = 0; out.connect(c.destination);
  const n = c.sampleRate * 4, buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const bed = (type, f, q, g) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), v = c.createGain(); s.buffer = buf; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; v.gain.value = g; s.connect(b).connect(v).connect(out); s.start(0, Math.random() * 3); return { b, v }; };
  const low = bed('lowpass', 240, 0.4, 0.16), mid = bed('bandpass', 620, 1.2, 0.05), wet = bed('highpass', 1700, 0.3, 0);
  const sway = (p, rate, by) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = rate; g.gain.value = by; o.connect(g).connect(p); o.start(); }; sway(mid.b.frequency, 0.17, 220); sway(mid.v.gain, 0.11, 0.025); sway(low.v.gain, 0.07, 0.04);
  let on = false, timer = 0;
  const drop = () => { if (!on) return; const t = c.currentTime, o = c.createOscillator(), g = c.createGain(), f = 520 + Math.random() * 620; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.9, t + 0.07); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.035, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16); o.connect(g).connect(out); o.start(t); o.stop(t + 0.2); timer = setTimeout(drop, 900 + Math.random() * 3800); };
  const play = (v) => { clearTimeout(timer); if (v) { c.resume(); drop(); } out.gain.setTargetAtTime(v ? 0.8 : 0, c.currentTime, 0.4); if (!v) timer = setTimeout(() => c.suspend(), 1600); };
  document.addEventListener('visibilitychange', () => { if (on) play(!document.hidden); });
  return { on(v) { on = v; play(v); }, rain(v) { wet.v.gain.setTargetAtTime(v ? 0.07 : 0, c.currentTime, 0.8); } };
}
