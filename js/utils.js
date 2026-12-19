/* ============================================================
   ORBITA-7 · utils.js — математика, easing, RNG, геометрия
   ============================================================ */
'use strict';

const TAU = Math.PI * 2;

const U = {
  clamp(v, a, b) { return v < a ? a : (v > b ? b : v); },
  lerp(a, b, t) { return a + (b - a) * t; },
  inv(a, b, v) { return b === a ? 0 : (v - a) / (b - a); },
  smoothstep(a, b, v) {
    const t = U.clamp(U.inv(a, b, v), 0, 1);
    return t * t * (3 - 2 * t);
  },
  dist(ax, ay, bx, by) { const dx = bx - ax, dy = by - ay; return Math.hypot(dx, dy); },
  dist2(ax, ay, bx, by) { const dx = bx - ax, dy = by - ay; return dx * dx + dy * dy; },
  angDiff(a, b) {
    let d = (b - a) % TAU;
    if (d > Math.PI) d -= TAU;
    if (d < -Math.PI) d += TAU;
    return d;
  },
  /* --- easing --- */
  easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); },
  easeInCubic(t) { return t * t * t; },
  easeInOutCubic(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; },
  easeOutBack(t) { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
  easeOutElastic(t) {
    if (t === 0 || t === 1) return t;
    return Math.pow(2, -10 * t) * Math.sin((t * 10 - .75) * (TAU / 3)) + 1;
  },
  /* --- spring: возвращает {v} обновлённое значение --- */
  spring(v, target, vel, stiff, damp, dt) {
    const a = (target - v) * stiff - vel * damp;
    vel += a * dt;
    v += vel * dt;
    return { v, vel };
  },
  /* --- RNG --- */
  rnd(a = 1, b) { return b === undefined ? Math.random() * a : a + Math.random() * (b - a); },
  rndInt(a, b) { return Math.floor(U.rnd(a, b + 1)); },
  pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; },
  /* детерминированный PRNG для процедурных текстур */
  mulberry(seed) {
    let s = seed >>> 0;
    return function () {
      s |= 0; s = s + 0x6D2B79F5 | 0;
      let t = Math.imul(s ^ s >>> 15, 1 | s);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  },
  /* --- цвета --- */
  rgba(r, g, b, a) { return `rgba(${r | 0},${g | 0},${b | 0},${a})`; },
  shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) + amt, g = (n >> 8 & 255) + amt, b = (n & 255) + amt;
    r = U.clamp(r, 0, 255); g = U.clamp(g, 0, 255); b = U.clamp(b, 0, 255);
    return `rgb(${r},${g},${b})`;
  },
  /* --- фигуры --- */
  roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  },
  pointInRect(px, py, r) {
    return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
  },
  pointInCircle(px, py, cx, cy, rad) {
    return U.dist2(px, py, cx, cy) <= rad * rad;
  },
  /* проекция точки на отрезок; возвращает {t, x, y, d} */
  projectOnSeg(px, py, ax, ay, bx, by) {
    const abx = bx - ax, aby = by - ay;
    const len2 = abx * abx + aby * aby || 1e-6;
    let t = ((px - ax) * abx + (py - ay) * aby) / len2;
    t = U.clamp(t, 0, 1);
    const x = ax + abx * t, y = ay + aby * t;
    return { t, x, y, d: U.dist(px, py, x, y) };
  },
  /* текст с трекингом */
  trackedText(ctx, text, x, y, spacing, align = 'left') {
    let total = 0;
    for (const ch of text) total += ctx.measureText(ch).width + spacing;
    total -= spacing;
    let cx = align === 'center' ? x - total / 2 : (align === 'right' ? x - total : x);
    const old = ctx.textAlign;
    ctx.textAlign = 'left';
    for (const ch of text) {
      ctx.fillText(ch, cx, y);
      cx += ctx.measureText(ch).width + spacing;
    }
    ctx.textAlign = old;
    return total;
  },
  /* мягкая тень-эллипс под предметом */
  shadowEllipse(ctx, x, y, rx, ry, alpha) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, Math.max(rx, 1));
    g.addColorStop(0, `rgba(0,0,0,${alpha})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / Math.max(rx, 1));
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(rx, 1), 0, TAU);
    ctx.fill();
    ctx.restore();
  }
};

/* Пружина-объект для анимаций */
class SpringValue {
  constructor(value = 0, stiff = 180, damp = 18) {
    this.value = value; this.target = value;
    this.vel = 0; this.stiff = stiff; this.damp = damp;
  }
  set(v) { this.target = v; }
  snap(v) { this.value = this.target = v; this.vel = 0; }
  update(dt) {
    dt = Math.min(dt, 0.05);
    const a = (this.target - this.value) * this.stiff - this.vel * this.damp;
    this.vel += a * dt;
    this.value += this.vel * dt;
    return this.value;
  }
}
