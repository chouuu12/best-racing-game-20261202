// audio.js — every sound is synthesised with WebAudio: no audio files,
// no network. Engine hum follows speed, skids hiss, the countdown beeps
// and the finish plays a little fanfare. All of it is optional and muted
// with M; creating the context never throws on a silent machine.

export function makeSound() {
  const s = {
    ctx: null,
    engineOsc: null,
    engineOsc2: null,
    engineGain: null,
    skidGain: null,
    skidSrc: null,
    muted: false,
    started: false,
  };

  s.ensure = function ensure() {
    if (s.started) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      s.ctx = new AC();
      s.started = true;
      // Engine: a sawtooth plus a sub square, both pitched by speed.
      s.engineOsc = s.ctx.createOscillator();
      s.engineOsc.type = 'sawtooth';
      s.engineOsc.frequency.value = 55;
      s.engineOsc2 = s.ctx.createOscillator();
      s.engineOsc2.type = 'square';
      s.engineOsc2.frequency.value = 28;
      const lp = s.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 900;
      s.engineGain = s.ctx.createGain();
      s.engineGain.gain.value = 0;
      s.engineOsc.connect(lp);
      s.engineOsc2.connect(lp);
      lp.connect(s.engineGain);
      s.engineGain.connect(s.ctx.destination);
      s.engineOsc.start();
      s.engineOsc2.start();
      // Skid: looped white noise through a bandpass, gain by sliding.
      const len = s.ctx.sampleRate;
      const buf = s.ctx.createBuffer(1, len, s.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      s.skidSrc = s.ctx.createBufferSource();
      s.skidSrc.buffer = buf;
      s.skidSrc.loop = true;
      const bp = s.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1100;
      bp.Q.value = 0.8;
      s.skidGain = s.ctx.createGain();
      s.skidGain.gain.value = 0;
      s.skidSrc.connect(bp);
      bp.connect(s.skidGain);
      s.skidGain.connect(s.ctx.destination);
      s.skidSrc.start();
    } catch (err) {
      s.ctx = null;
    }
  };

  s.setEngine = function setEngine(speedRatio, drifting, racing) {
    if (!s.ctx || s.muted) return;
    const t = s.ctx.currentTime;
    const f = 52 + speedRatio * 165;
    s.engineOsc.frequency.setTargetAtTime(f, t, 0.05);
    s.engineOsc2.frequency.setTargetAtTime(f * 0.5, t, 0.05);
    s.engineGain.gain.setTargetAtTime(racing ? 0.05 + speedRatio * 0.05 : 0, t, 0.1);
    s.skidGain.gain.setTargetAtTime(drifting && racing ? 0.06 : 0, t, 0.06);
  };

  s.beep = function beep(freq, dur = 0.14, when = 0) {
    if (!s.ctx || s.muted) return;
    try {
      const t = s.ctx.currentTime + when;
      const o = s.ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = freq;
      const g = s.ctx.createGain();
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g);
      g.connect(s.ctx.destination);
      o.start(t);
      o.stop(t + dur + 0.02);
    } catch (err) { /* silent machine */ }
  };

  s.countdown = function countdown(step) {
    // step 3, 2, 1 -> low beep; 0 (GO) -> high beep.
    if (step > 0) s.beep(440, 0.14);
    else s.beep(880, 0.3);
  };

  s.fanfare = function fanfare() {
    if (!s.ctx || s.muted) return;
    [523, 659, 784, 1046].forEach((f, i) => s.beep(f, 0.22, i * 0.13));
  };

  s.toggleMute = function toggleMute() {
    s.muted = !s.muted;
    if (s.ctx && s.engineGain) s.engineGain.gain.value = 0;
    return s.muted;
  };

  return s;
}
