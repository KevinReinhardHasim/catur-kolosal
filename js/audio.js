// Suara efek disintesis langsung dengan Web Audio (tanpa file audio).
(function (CK) {
  'use strict';
  let ctx = null, master = null;
  const sfx = (CK.sfx = { muted: false });

  function ac() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.6;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function noiseBuf(sec) {
    const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * sec), ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  function noise(sec, type, f0, f1, gain, q) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf(sec);
    const flt = ctx.createBiquadFilter();
    flt.type = type; flt.Q.value = q || 1;
    const t = ctx.currentTime;
    flt.frequency.setValueAtTime(f0, t);
    flt.frequency.exponentialRampToValueAtTime(f1, t + sec);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + sec);
    src.connect(flt).connect(g).connect(master);
    src.start(t);
  }

  function tone(type, f0, f1, sec, gain) {
    const o = ctx.createOscillator();
    o.type = type;
    const t = ctx.currentTime;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + sec);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + sec);
    o.connect(g).connect(master);
    o.start(t); o.stop(t + sec + 0.05);
  }

  function play(fn) { if (sfx.muted || !ac()) return; fn(); }

  sfx.unlock = () => ac();
  sfx.whoosh = () => play(() => noise(0.45, 'bandpass', 400, 2600, 0.5, 2));
  sfx.charge = () => play(() => { tone('sawtooth', 120, 900, 0.5, 0.08); noise(0.5, 'highpass', 800, 5000, 0.15); });
  sfx.shing = () => play(() => { tone('triangle', 2400, 1800, 0.6, 0.12); tone('sine', 3600, 3000, 0.4, 0.06); });
  sfx.animeHit = () => play(() => {
    tone('sine', 180, 40, 0.5, 0.9);
    noise(0.35, 'highpass', 3000, 9000, 0.35);
    tone('square', 1200, 300, 0.15, 0.06);
  });
  sfx.heavyHit = () => play(() => {
    tone('sine', 90, 28, 0.8, 1.0);
    noise(0.9, 'lowpass', 1800, 120, 0.9);
  });
  sfx.crumble = () => play(() => {
    for (let i = 0; i < 6; i++) {
      setTimeout(() => !sfx.muted && noise(0.25, 'bandpass', 900 - i * 90, 200, 0.35, 3), i * 70 + Math.random() * 40);
    }
  });
  sfx.thud = () => play(() => { tone('sine', 70, 35, 0.4, 0.7); noise(0.3, 'lowpass', 600, 100, 0.4); });
  sfx.step = () => play(() => { tone('sine', 150, 70, 0.14, 0.3); noise(0.12, 'lowpass', 900, 150, 0.25); });
  sfx.check = () => play(() => { tone('triangle', 880, 640, 0.3, 0.14); tone('sine', 1320, 1200, 0.2, 0.06); });
  sfx.notify = () => play(() => { tone('sine', 660, 660, 0.12, 0.12); setTimeout(() => !sfx.muted && tone('sine', 990, 990, 0.16, 0.1), 110); });
  sfx.gameEnd = () => play(() => { tone('sine', 220, 110, 1.4, 0.35); tone('triangle', 330, 165, 1.2, 0.12); });

  // ---------------- Musik latar generatif ----------------
  // Dengung rendah + pad akor pelan + petikan nada acak dengan gema ruang batu.
  const SCALES = {
    batu: { root: 110, steps: [0, 3, 5, 7, 10, 12, 15], pluck: 'triangle' },   // A minor pentatonik
    emas: { root: 146.83, steps: [0, 2, 4, 6, 7, 9, 11, 12], pluck: 'triangle' }, // D lydian
    kristal: { root: 164.81, steps: [0, 2, 3, 7, 8, 12, 14], pluck: 'sine' },   // E nuansa es
  };
  const music = CK.music = { playing: false };
  let mBus = null, mNodes = [], mTimer = null, nextPluck = 0, nextPad = 0;
  const hz = (root, semi) => root * Math.pow(2, semi / 12);

  function musicBus() {
    if (mBus) return mBus;
    const out = ctx.createGain(); out.gain.value = 0; out.connect(ctx.destination);
    const delay = ctx.createDelay(1.5); delay.delayTime.value = 0.48;
    const fb = ctx.createGain(); fb.gain.value = 0.38;
    const wet = ctx.createGain(); wet.gain.value = 0.5;
    delay.connect(fb).connect(delay); delay.connect(wet).connect(out);
    mBus = { out, delay };
    return mBus;
  }

  function scale() { return SCALES[CK.themeKey] || SCALES.batu; }

  function startDrone() {
    const sc = scale(), bus = musicBus();
    const flt = ctx.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = 380; flt.Q.value = 0.7;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.05;
    const lfoAmt = ctx.createGain(); lfoAmt.gain.value = 160;
    lfo.connect(lfoAmt).connect(flt.frequency);
    const g = ctx.createGain(); g.gain.value = 0.05;
    flt.connect(g).connect(bus.out);
    [[0, -6], [0, 5], [7, 0]].forEach(([semi, cents]) => {
      const o = ctx.createOscillator(); o.type = 'sawtooth';
      o.frequency.value = hz(sc.root / 2, semi); o.detune.value = cents;
      o.connect(flt); o.start(); mNodes.push(o);
    });
    lfo.start(); mNodes.push(lfo);
  }

  function pad(t) {
    const sc = scale(), bus = musicBus();
    const chord = [0, sc.steps[1] || 3, 7];
    chord.forEach(semi => {
      const o = ctx.createOscillator(); o.type = 'triangle';
      o.frequency.value = hz(sc.root, semi);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.025, t + 3); g.gain.linearRampToValueAtTime(0, t + 7.5);
      o.connect(g).connect(bus.out); g.connect(bus.delay);
      o.start(t); o.stop(t + 8);
    });
  }

  function pluck(t) {
    const sc = scale(), bus = musicBus();
    const semi = sc.steps[Math.floor(Math.random() * sc.steps.length)] + (Math.random() < 0.3 ? 12 : 0);
    const o = ctx.createOscillator(); o.type = sc.pluck;
    o.frequency.value = hz(sc.root * 2, semi);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.06, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
    o.connect(g); g.connect(bus.out); g.connect(bus.delay);
    o.start(t); o.stop(t + 1.7);
  }

  music.start = function () {
    if (music.playing || !ac()) return;
    music.playing = true;
    startDrone();
    const bus = musicBus();
    bus.out.gain.cancelScheduledValues(ctx.currentTime);
    bus.out.gain.setValueAtTime(bus.out.gain.value, ctx.currentTime);
    bus.out.gain.linearRampToValueAtTime(0.9, ctx.currentTime + 3);
    nextPluck = ctx.currentTime + 1.5; nextPad = ctx.currentTime + 0.5;
    mTimer = setInterval(() => {
      const now = ctx.currentTime;
      while (nextPluck < now + 0.5) { pluck(nextPluck); nextPluck += 1.4 + Math.random() * 2.8; }
      while (nextPad < now + 0.5) { pad(nextPad); nextPad += 8; }
    }, 250);
  };
  music.stop = function () {
    if (!music.playing) return;
    music.playing = false;
    clearInterval(mTimer);
    const bus = musicBus(), t = ctx.currentTime;
    bus.out.gain.cancelScheduledValues(t);
    bus.out.gain.setValueAtTime(bus.out.gain.value, t);
    bus.out.gain.linearRampToValueAtTime(0, t + 1.2);
    const old = mNodes; mNodes = [];
    setTimeout(() => old.forEach(n => { try { n.stop(); } catch (e) { /* abaikan */ } }), 1300);
  };
  // Ganti nada dasar saat tema berganti.
  music.retheme = function () { if (music.playing) { music.stop(); setTimeout(() => music.start(), 1350); } };
})(window.CK);
