/* ============================================================
   ORBITA-7 · audio.js — SoundEngine (Web Audio API, процедурно)
   ============================================================ */
'use strict';

class SoundEngine {
  constructor() {
    this.ok = false;
    this.muted = false;
    this.ctx = null;
    this.master = null;
    this.noiseBuf = null;
    this.loops = {};      // id -> {src, gain, freqNode...}
    this._pending = false;
  }

  /* вызывается по жесту пользователя */
  init() {
    if (this.ok || this._pending) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this._pending = true;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.9;
      /* лёгкая компрессия, чтобы пики не резали уши */
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -18; comp.knee.value = 20;
      comp.ratio.value = 6; comp.attack.value = .004; comp.release.value = .25;
      this.master.connect(comp);
      comp.connect(this.ctx.destination);

      /* общий шумовой буфер (2 c) */
      const len = this.ctx.sampleRate * 2;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        last = (last + 0.02 * w) / 1.02;      // немного «булькучий» белый шум
        d[i] = w * 0.7 + last * 3;
      }
      this.ok = true;
      this._startAmbience();
    } catch (e) {
      this.ok = false;
    }
  }

  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }

  setMuted(m) {
    this.muted = m;
    if (this.master) {
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setTargetAtTime(m ? 0 : 0.9, t, 0.03);
    }
  }
  toggleMute() { this.setMuted(!this.muted); return this.muted; }

  /* ---------- низкоуровневые помощники ---------- */
  _osc(type, freq, dest, gain = 1) {
    const o = this.ctx.createOscillator();
    o.type = type; o.frequency.value = freq;
    const g = this.ctx.createGain(); g.gain.value = gain;
    o.connect(g); g.connect(dest || this.master);
    return { o, g };
  }
  _noise(dest, gain = 1, type = 'white') {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuf; s.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = type === 'white' ? 'bandpass' : type;
    f.frequency.value = 1200; f.Q.value = 0.8;
    const g = this.ctx.createGain(); g.gain.value = gain;
    s.connect(f); f.connect(g); g.connect(dest || this.master);
    return { s, f, g };
  }
  _env(gainNode, t0, a, peak, d, end = 0.0001) {
    const g = gainNode.gain;
    g.cancelScheduledValues(t0);
    g.setValueAtTime(0.0001, t0);
    g.linearRampToValueAtTime(peak, t0 + a);
    g.exponentialRampToValueAtTime(end, t0 + a + d);
  }

  /* ---------- одноимпульсные звуки ---------- */

  /* стук предмета о поверхность. mat: 'metal'|'plastic'|'glass'|'crystal'|'soft' */
  thud(mat = 'metal', vol = 1) {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    const conf = {
      metal:   { f: 190, d: .16, n: 2600, q: 1.4, nv: .5 },
      plastic: { f: 130, d: .12, n: 900,  q: .7, nv: .3 },
      glass:   { f: 620, d: .22, n: 5200, q: 3.0, nv: .35 },
      crystal: { f: 840, d: .3,  n: 6800, q: 4.0, nv: .3 },
      soft:    { f: 70,  d: .1,  n: 400,  q: .5, nv: .22 }
    }[mat] || {};
    /* низкий «глухой» тело удара */
    const { o, g } = this._osc('sine', conf.f || 160, this.master, 0);
    o.frequency.setValueAtTime(conf.f || 160, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(40, (conf.f || 160) * 0.45), t + (conf.d || .15));
    this._env(g, t, 0.004, 0.55 * vol, conf.d || .15);
    o.start(t); o.stop(t + (conf.d || .15) + .05);
    /* шумовой «щелчок» контакта */
    const n = this._noise(this.master, 0, 'bandpass');
    n.f.frequency.value = conf.n || 1500; n.f.Q.value = conf.q || 1;
    this._env(n.g, t, 0.002, (conf.nv || .3) * vol, (conf.d || .15) * 0.7);
    n.s.start(t); n.s.stop(t + (conf.d || .15) + .1);
    if (mat === 'metal') { /* лёгкий дребезг */
      const { o: o2, g: g2 } = this._osc('triangle', (conf.f || 190) * 2.7, this.master, 0);
      this._env(g2, t + .01, .004, .18 * vol, .22);
      o2.start(t); o2.stop(t + .3);
    }
  }

  /* щелчок тумблера / кнопки */
  click(pitch = 1) {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    const { o, g } = this._osc('square', 1400 * pitch, this.master, 0);
    this._env(g, t, .001, .16, .045);
    o.start(t); o.stop(t + .08);
    const n = this._noise(this.master, 0, 'highpass');
    n.f.frequency.value = 2500;
    this._env(n.g, t, .001, .2, .03);
    n.s.start(t); n.s.stop(t + .06);
  }

  /* тик ручки осциллографа */
  tick(hi = false) {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    const { o, g } = this._osc('square', hi ? 1750 : 1150, this.master, 0);
    this._env(g, t, .001, .07, .035);
    o.start(t); o.stop(t + .05);
  }

  /* короткий писк интерфейса */
  beep(freq = 880, dur = .09, vol = .16, type = 'square') {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    const { o, g } = this._osc(type, freq, this.master, 0);
    this._env(g, t, .004, vol, dur);
    o.start(t); o.stop(t + dur + .05);
  }

  /* вставка детали в паз — «щелчок-снап» */
  snap() {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    const { o, g } = this._osc('triangle', 520, this.master, 0);
    o.frequency.exponentialRampToValueAtTime(1500, t + .05);
    this._env(g, t, .002, .3, .09);
    o.start(t); o.stop(t + .15);
    this.click(1.6);
  }

  /* треск брака / разбитый кристалл */
  crack() {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    const n = this._noise(this.master, 0, 'highpass');
    n.f.frequency.value = 1800;
    this._env(n.g, t, .002, .55, .28);
    n.s.start(t); n.s.stop(t + .35);
    const { o, g } = this._osc('sawtooth', 300, this.master, 0);
    o.frequency.exponentialRampToValueAtTime(70, t + .25);
    this._env(g, t, .003, .3, .25);
    o.start(t); o.stop(t + .3);
  }

  /* гидравлика пресса */
  hydraulic(down = true) {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    const n = this._noise(this.master, 0, 'lowpass');
    n.f.frequency.setValueAtTime(down ? 900 : 500, t);
    n.f.frequency.exponentialRampToValueAtTime(down ? 200 : 1400, t + .5);
    this._env(n.g, t, .05, .3, .55);
    n.s.start(t); n.s.stop(t + .7);
    const { o, g } = this._osc('sawtooth', down ? 65 : 48, this.master, 0);
    o.frequency.linearRampToValueAtTime(down ? 40 : 80, t + .55);
    this._env(g, t, .06, .28, .6);
    o.start(t); o.stop(t + .75);
  }

  /* пшик пара */
  steam(dur = .5, vol = .35) {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    const n = this._noise(this.master, 0, 'bandpass');
    n.f.frequency.setValueAtTime(4800, t);
    n.f.frequency.exponentialRampToValueAtTime(1600, t + dur);
    n.f.Q.value = .6;
    this._env(n.g, t, .02, vol, dur);
    n.s.start(t); n.s.stop(t + dur + .1);
  }

  /* кассовый аппарат / пневмопочта зарплаты */
  cash(count = 1) {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    /* «шип» пневмопочты */
    const n = this._noise(this.master, 0, 'bandpass');
    n.f.frequency.setValueAtTime(2400, t);
    n.f.frequency.exponentialRampToValueAtTime(5200, t + .35);
    n.f.Q.value = 1.2;
    this._env(n.g, t, .03, .22, .4);
    n.s.start(t); n.s.stop(t + .55);
    /* монетки */
    const steps = Math.min(5, 2 + count);
    for (let i = 0; i < steps; i++) {
      const tt = t + .12 + i * .07;
      const { o, g } = this._osc('square', 1560 + (i % 2) * 420, this.master, 0);
      this._env(g, tt, .002, .1, .06);
      o.start(tt); o.stop(tt + .09);
    }
    /* финальный аккорд */
    [660, 880, 1320].forEach((f, i) => {
      const { o, g } = this._osc('triangle', f, this.master, 0);
      this._env(g, t + .5 + i * .04, .01, .12, .3);
      o.start(t + .5); o.stop(t + .95);
    });
  }

  /* красный сигнал брака */
  errorBurst() {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    for (let i = 0; i < 2; i++) {
      const { o, g } = this._osc('square', 220, this.master, 0);
      this._env(g, t + i * .17, .01, .22, .13);
      o.start(t + i * .17); o.stop(t + i * .17 + .16);
    }
    const n = this._noise(this.master, 0, 'lowpass');
    n.f.frequency.value = 700;
    this._env(n.g, t, .01, .2, .3);
    n.s.start(t); n.s.stop(t + .35);
  }

  /* тревога «Резонанс-95» */
  alarm(dur = 1.2) {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    const n = Math.floor(dur / .3);
    for (let i = 0; i < n; i++) {
      const tt = t + i * .3;
      const { o, g } = this._osc('sawtooth', i % 2 ? 740 : 520, this.master, 0);
      o.frequency.setValueAtTime(i % 2 ? 740 : 520, tt);
      this._env(g, tt, .01, .2, .24);
      o.start(tt); o.stop(tt + .27);
    }
  }

  /* писк лазера (одиночный) */
  laserZap() {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    const { o, g } = this._osc('sawtooth', 2400, this.master, 0);
    o.frequency.exponentialRampToValueAtTime(480, t + .3);
    this._env(g, t, .01, .14, .32);
    o.start(t); o.stop(t + .38);
  }

  /* ---------- зацикленные звуки ---------- */
  _loop(id, build) {
    if (!this.ok || this.loops[id]) return;
    const node = build(this.ctx);
    if (!node) return;
    node.g.gain.value = 0;
    node.s.start(0);
    this.loops[id] = node;
  }
  _loopGain(id, v, tc = .15) {
    const L = this.loops[id];
    if (L) L.g.gain.setTargetAtTime(v, this.ctx.currentTime, tc);
  }
  stopLoop(id, tc = .2) {
    const L = this.loops[id];
    if (!L) return;
    try {
      L.g.gain.setTargetAtTime(0, this.ctx.currentTime, tc);
      L.s.stop(this.ctx.currentTime + tc + .3);
    } catch (e) { /* noop */ }
    delete this.loops[id];
  }

  _startAmbience() {
    /* гул станции + гул конвейера */
    this._loop('station', (ctx) => {
      const g = ctx.createGain();
      g.connect(this.master);
      const o1 = ctx.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 41;
      const f1 = ctx.createBiquadFilter(); f1.type = 'lowpass'; f1.frequency.value = 130; f1.Q.value = 3;
      const og = ctx.createGain(); og.gain.value = .5;
      o1.connect(f1); f1.connect(og); og.connect(g);
      const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = 82.4;
      const og2 = ctx.createGain(); og2.gain.value = .12;
      o2.connect(og2); og2.connect(g);
      o1.start(0); o2.start(0);
      return { s: { start() {}, stop() { try { o1.stop(); o2.stop(); } catch (e) {} } }, g };
    });
    this._loopGain('station', .12);

    this._loop('conveyor', (ctx) => {
      const g = ctx.createGain(); g.connect(this.master);
      const n = ctx.createBufferSource(); n.buffer = this.noiseBuf; n.loop = true;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 340;
      const ng = ctx.createGain(); ng.gain.value = .5;
      n.connect(f); f.connect(ng); ng.connect(g);
      const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = 63;
      const og = ctx.createGain(); og.gain.value = .16;
      o.connect(og); og.connect(g);
      n.start(0); o.start(0);
      return { s: { start() {}, stop() { try { n.stop(); o.stop(); } catch (e) {} } }, g };
    });
    this._loopGain('conveyor', .1);
  }

  /* гул плавильни */
  furnace(on) {
    if (!this.ok) return;
    if (on) {
      this._loop('furnace', (ctx) => {
        const g = ctx.createGain(); g.connect(this.master);
        const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 55;
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260; f.Q.value = 4;
        const og = ctx.createGain(); og.gain.value = .6;
        o.connect(f); f.connect(og); og.connect(g);
        const n = ctx.createBufferSource(); n.buffer = this.noiseBuf; n.loop = true;
        const nf = ctx.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 900; nf.Q.value = .5;
        const ng = ctx.createGain(); ng.gain.value = .18;
        n.connect(nf); nf.connect(ng); ng.connect(g);
        o.start(0); n.start(0);
        return { s: { start() {}, stop() { try { o.stop(); n.stop(); } catch (e) {} } }, g };
      });
      this._loopGain('furnace', .0, .05);
      this._loopGain('furnace', .4, .3);
    } else this.stopLoop('furnace', .4);
  }

  /* жужжание лазера; pitch — 0..1 */
  laser(on, pitch = .5) {
    if (!this.ok) return;
    if (on) {
      this._loop('laser', (ctx) => {
        const g = ctx.createGain(); g.connect(this.master);
        const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 1800;
        const o2 = ctx.createOscillator(); o2.type = 'square'; o2.frequency.value = 903;
        const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = 2;
        const og = ctx.createGain(); og.gain.value = .5;
        o.connect(f); o2.connect(f); f.connect(og); og.connect(g);
        o.start(0); o2.start(0);
        return {
          s: { start() {}, stop() { try { o.stop(); o2.stop(); } catch (e) {} } },
          g, f, o, o2
        };
      });
      this._loopGain('laser', .0, .03);
      this._loopGain('laser', .16, .08);
    } else this.stopLoop('laser', .12);
    const L = this.loops['laser'];
    if (L && L.o) {
      const t = this.ctx.currentTime;
      L.o.frequency.setTargetAtTime(1200 + pitch * 1600, t, .06);
      L.o2.frequency.setTargetAtTime(700 + pitch * 700, t, .06);
      L.f.frequency.setTargetAtTime(1900 + pitch * 2200, t, .06);
    }
  }

  /* статика ТВ */
  tvStatic(on, vol = .5) {
    if (!this.ok) return;
    if (on) {
      this._loop('tvstatic', (ctx) => {
        const g = ctx.createGain(); g.connect(this.master);
        const n = ctx.createBufferSource(); n.buffer = this.noiseBuf; n.loop = true;
        n.playbackRate.value = 1.7;
        const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 1800;
        const ng = ctx.createGain(); ng.gain.value = .5;
        n.connect(f); f.connect(ng); ng.connect(g);
        n.start(0);
        return { s: { start() {}, stop() { try { n.stop(); } catch (e) {} } }, g };
      });
    }
    this._loopGain('tvstatic', on ? .05 * vol : 0, .2);
    if (!on) this.stopLoop('tvstatic', .3);
  }

  /* «бабль» диктора ТВ */
  tvBlip() {
    if (!this.ok || this.muted) return;
    const t = this.ctx.currentTime;
    const f0 = U.rnd(180, 420);
    const { o, g } = this._osc('square', f0, this.master, 0);
    o.frequency.setValueAtTime(f0, t);
    o.frequency.linearRampToValueAtTime(f0 * U.rnd(.7, 1.4), t + .07);
    this._env(g, t, .005, .045, .07);
    o.start(t); o.stop(t + .1);
  }

  /* шипение при запайке */
  sealHiss() { this.steam(.7, .4); }

  dispose() {
    Object.keys(this.loops).forEach(id => this.stopLoop(id, .05));
    if (this.ctx) { try { this.ctx.close(); } catch (e) {} }
    this.ok = false;
  }
}
