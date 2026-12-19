/* ============================================================
   ORBITA-7 · particles.js — ParticleSystem (искры, пар, дым, пыль)
   ============================================================ */
'use strict';

class ParticleSystem {
  constructor(max = 700) {
    this.list = [];
    this.max = max;
  }

  spawn(p) {
    if (this.list.length >= this.max) this.list.shift();
    p.age = 0;
    p.life = p.life ?? 1;
    p.x = p.x ?? 0; p.y = p.y ?? 0;
    p.vx = p.vx ?? 0; p.vy = p.vy ?? 0;
    p.g = p.g ?? 0;
    p.drag = p.drag ?? 1;
    p.size = p.size ?? 3;
    p.size1 = p.size1 ?? p.size;
    p.hue = p.hue ?? 45;
    p.sat = p.sat ?? 90;
    p.light = p.light ?? 60;
    p.a = p.a ?? 1;
    p.a1 = p.a1 ?? 0;
    p.kind = p.kind || 'spark';
    p.rot = p.rot ?? U.rnd(TAU);
    p.vr = p.vr ?? U.rnd(-3, 3);
    p.seed = Math.random() * 1000;
    this.list.push(p);
    return p;
  }

  /* ---- эмиттеры ---- */
  sparks(x, y, n = 8, dir = null, speed = 220) {
    for (let i = 0; i < n; i++) {
      const a = dir === null ? U.rnd(TAU) : dir + U.rnd(-.7, .7);
      const s = U.rnd(speed * .3, speed);
      this.spawn({
        kind: 'spark', x, y,
        vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        g: 420, drag: .985,
        size: U.rnd(1.5, 3.4), size1: .4,
        life: U.rnd(.25, .6),
        hue: U.rnd(38, 55), sat: 100, light: 65,
        a: 1, a1: 0
      });
    }
  }

  steam(x, y, n = 3, spread = 14) {
    for (let i = 0; i < n; i++) {
      this.spawn({
        kind: 'smoke', x: x + U.rnd(-spread, spread), y: y + U.rnd(-4, 4),
        vx: U.rnd(-16, 16), vy: U.rnd(-70, -32),
        g: -14, drag: .985,
        size: U.rnd(7, 15), size1: U.rnd(26, 46),
        life: U.rnd(.7, 1.5),
        hue: 210, sat: 8, light: 88,
        a: .5, a1: 0
      });
    }
  }

  smoke(x, y, n = 2, dark = false) {
    for (let i = 0; i < n; i++) {
      this.spawn({
        kind: 'smoke', x: x + U.rnd(-8, 8), y,
        vx: U.rnd(-12, 12), vy: U.rnd(-58, -26),
        g: -8, drag: .99,
        size: U.rnd(6, 13), size1: U.rnd(22, 44),
        life: U.rnd(1, 2.2),
        hue: dark ? 30 : 220, sat: dark ? 30 : 10, light: dark ? 18 : 62,
        a: dark ? .55 : .4, a1: 0
      });
    }
  }

  glowMote(x, y, hue = 185) {
    this.spawn({
      kind: 'mote', x, y,
      vx: U.rnd(-14, 14), vy: U.rnd(-26, -6),
      g: -6, drag: .99,
      size: U.rnd(1.5, 3.5), size1: .5,
      life: U.rnd(.6, 1.6),
      hue, sat: 90, light: 75,
      a: .9, a1: 0
    });
  }

  drip(x, y, hue = 150) {
    this.spawn({
      kind: 'drip', x, y,
      vx: U.rnd(-14, 14), vy: U.rnd(10, 50),
      g: 480, drag: .999,
      size: U.rnd(2.5, 4.5), size1: 2,
      life: U.rnd(.4, .8),
      hue, sat: 95, light: 60,
      a: .95, a1: .3
    });
  }

  dust(x, y, n = 4) {
    for (let i = 0; i < n; i++) {
      this.spawn({
        kind: 'mote', x: x + U.rnd(-10, 10), y: y + U.rnd(-6, 6),
        vx: U.rnd(-30, 30), vy: U.rnd(-40, 10),
        g: 60, drag: .96,
        size: U.rnd(1, 2.6), size1: .4,
        life: U.rnd(.3, .8),
        hue: 40, sat: 30, light: 70,
        a: .7, a1: 0
      });
    }
  }

  update(dt) {
    const L = this.list;
    for (let i = L.length - 1; i >= 0; i--) {
      const p = L[i];
      p.age += dt;
      if (p.age >= p.life) { L.splice(i, 1); continue; }
      p.vy += p.g * dt;
      p.vx *= Math.pow(p.drag, dt * 60);
      p.vy *= Math.pow(p.drag, dt * 60);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      if (p.kind === 'smoke') p.x += Math.sin(p.age * 3 + p.seed) * 9 * dt;
    }
  }

  draw(ctx) {
    const L = this.list;
    ctx.save();
    for (let i = 0; i < L.length; i++) {
      const p = L[i];
      const t = p.age / p.life;
      const a = U.lerp(p.a, p.a1 ?? 0, t);
      const s = U.lerp(p.size, p.size1, t);
      if (a <= .01 || s <= .05) continue;
      if (p.kind === 'spark') {
        ctx.globalAlpha = a;
        ctx.strokeStyle = `hsl(${p.hue},${p.sat}%,${p.light}%)`;
        ctx.lineWidth = s;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * .016, p.y - p.vy * .016);
        ctx.stroke();
        ctx.globalAlpha = a * .5;
        ctx.fillStyle = '#fff8d8';
        ctx.beginPath(); ctx.arc(p.x, p.y, s * .6, 0, TAU); ctx.fill();
      } else if (p.kind === 'smoke') {
        ctx.globalAlpha = a;
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, Math.max(s, 1));
        g.addColorStop(0, `hsla(${p.hue},${p.sat}%,${p.light}%,.85)`);
        g.addColorStop(1, `hsla(${p.hue},${p.sat}%,${p.light}%,0)`);
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(s, 1), 0, TAU); ctx.fill();
      } else if (p.kind === 'mote') {
        ctx.globalAlpha = a;
        ctx.fillStyle = `hsl(${p.hue},${p.sat}%,${p.light}%)`;
        ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(s, .5), 0, TAU); ctx.fill();
        ctx.globalAlpha = a * .35;
        ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(s * 2.4, 1), 0, TAU); ctx.fill();
      } else { /* drip */
        ctx.globalAlpha = a;
        ctx.fillStyle = `hsl(${p.hue},${p.sat}%,${p.light}%)`;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, s * .8, s * 1.4, 0, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  clear() { this.list.length = 0; }
}
