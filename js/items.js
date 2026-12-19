/* ============================================================
   ORBITA-7 · items.js — Item: сырьё, детали, физика, отрисовка
   ============================================================ */
'use strict';

const ITEM_TYPES = {
  ore:         { w: 66,  h: 46,  mass: 1.7, mat: 'metal',   label: 'РУДНЫЙ СЛИТОК' },
  crystal_raw: { w: 54,  h: 68,  mass: .8,  mat: 'crystal', label: 'СЫРОЙ КВАРЦ' },
  polymer:     { w: 74,  h: 50,  mass: 1.0, mat: 'plastic', label: 'ПОЛИМЕР · БРИКЕТ' },
  ampoule:     { w: 30,  h: 78,  mass: .5,  mat: 'glass',   label: 'АМПУЛА · НЕЙРО-ГЕЛЬ' },
  plate:       { w: 114, h: 74,  mass: 1.1, mat: 'metal',   label: 'МЕТАЛЛИЧЕСКАЯ ПЛАТА' },
  housing:     { w: 100, h: 74,  mass: 1.2, mat: 'plastic', label: 'КОРПУС «ФРЕНА»' },
  crystal_cut: { w: 76,  h: 76,  mass: .7,  mat: 'crystal', label: 'НЕЙРО-КРИСТАЛЛ' },
  core_raw:    { w: 114, h: 78,  mass: 1.4, mat: 'metal',   label: 'ЯДРО · НЕКАЛИБРОВАННОЕ' },
  core_cal:    { w: 114, h: 80,  mass: 1.4, mat: 'metal',   label: 'ЯДРО · КАЛИБРОВАННОЕ' },
  module:      { w: 126, h: 90,  mass: 1.7, mat: 'plastic', label: 'НЕЙРО-МОДУЛЬ «ФРЕН»' },
  mug:         { w: 50,  h: 52,  mass: .7,  mat: 'glass',   label: 'КРУЖКА' }
};

class Item {
  constructor(type, x, y) {
    const t = ITEM_TYPES[type];
    if (!t) throw new Error('unknown item type ' + type);
    this.type = type;
    this.w = t.w; this.h = t.h;
    this.mass = t.mass;
    this.mat = t.mat;
    this.label = t.label;

    this.x = x; this.y = y;
    this.vx = 0; this.vy = 0;
    this.angle = 0; this.angVel = 0;
    this.z = 0;                    // высота подъёма над столом (0..1)
    this.grabbed = false;
    this.lodged = null;            // слот, в котором сидит
    this.onBelt = false;
    this.dead = false;
    this.dying = 0;                // анимация утилизации

    this.defect = false;
    this.fill = type === 'ampoule' ? 1 : 0;   // уровень геля
    this.seed = Math.random() * 1000;
    this.restT = 0;                // время покоя (для покачивания)
    this.landCooldown = 0;
    this.flash = 0;                // вспышка при взаимодействии
    this.hoverHint = 0;
    this.wasMoving = false;
  }

  get rect() { return { x: this.x - this.w / 2, y: this.y - this.h / 2, w: this.w, h: this.h }; }

  speed() { return Math.hypot(this.vx, this.vy); }

  /* визуальное обновление (покачивание, вспышки) */
  update(dt) {
    this.restT += dt;
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 3);
    if (this.landCooldown > 0) this.landCooldown -= dt;
    if (this.dying > 0) this.dying += dt;
    /* угол: тянем к цели */
    let target = 0;
    if (this.grabbed) target = U.clamp(this.vx * 0.0007, -0.38, 0.38);
    else if (!this.onBelt && Math.abs(this.vy) > 40) target = U.clamp(this.vx * 0.0004, -0.2, 0.2);
    else if (this.onBelt) target = Math.sin(this.restT * 3 + this.seed) * 0.045;
    else target = Math.sin(this.restT * 1.4 + this.seed) * 0.014;  // едва заметное покачивание
    this.angle += (target - this.angle) * Math.min(1, dt * 9);
  }

  /* физика падения/инерции. world: {gravity, ledges, onLand(item, surface, impact)} */
  step(dt, world) {
    if (this.lodged || this.onBelt || this.grabbed || this.dying > 0) return;

    const prevBottom = this.y + this.h / 2;
    this.vy += world.gravity * dt;
    this.vx *= Math.pow(0.985, dt * 60);
    const nx = this.x + this.vx * dt;
    const ny = this.y + this.vy * dt;
    const newBottom = ny + this.h / 2;

    if (this.vy > 0) {
      let best = null;
      for (const s of world.ledges) {
        if (nx + this.w * .32 < s.x1 || nx - this.w * .32 > s.x2) continue;
        const crossed = prevBottom <= s.y + 2 && newBottom >= s.y;
        /* «схватить за кромку»: отпустили чуть ниже полки — не проваливаемся */
        const rest = s.y - this.h / 2;
        const nearLip = ny >= rest - 10 && ny <= rest + 60 && (ny - this.h / 2) < s.y;
        if ((crossed || nearLip) && (!best || s.y < best.y)) best = s;
      }
      if (best) {
        const impact = this.vy;
        this.y = best.y - this.h / 2;
        this.vx *= .7;
        if (impact > 140) {
          this.vy = -impact * 0.24;
          if (this.landCooldown <= 0) {
            this.landCooldown = .12;
            world.onLand(this, best, impact);
          }
        } else {
          this.vy = 0;
          /* остаточное скольжение */
          this.vx *= Math.pow(0.02, dt);
          if (Math.abs(this.vx) < 4) this.vx = 0;
          if (impact > 55 && this.landCooldown <= 0) {
            this.landCooldown = .15;
            world.onLand(this, best, impact);
          }
        }
        return;
      }
    }
    this.x = nx; this.y = ny;
    /* границы экрана */
    const hw = this.w / 2;
    if (this.x < hw + 4) { this.x = hw + 4; this.vx = Math.abs(this.vx) * .4; }
    if (this.x > world.W - hw - 4) { this.x = world.W - hw - 4; this.vx = -Math.abs(this.vx) * .4; }
    if (this.y > world.H + 120) { this.y = world.H + 60; this.vy = 0; this.vx = 0; }
  }

  /* ---------- отрисовка ---------- */
  draw(ctx) {
    const g = ctx;
    g.save();
    g.translate(this.x, this.y);

    /* тень при подъёме */
    const lift = this.z;
    if (lift > 0.01 || !this.lodged) {
      const shA = .30 + lift * .25;
      const shY = this.h * .52 + 12 + lift * 16;
      const shR = this.w * (.52 + lift * .3);
      U.shadowEllipse(g, 4 + lift * 6, shY, shR, shR * .34, shA);
    }

    g.rotate(this.angle);
    const s = 1 + this.z * 0.05;
    if (s !== 1) g.scale(s, s);
    if (this.dying > 0) g.globalAlpha = Math.max(0, 1 - this.dying * 1.6);

    switch (this.type) {
      case 'ore':         this._ore(g); break;
      case 'crystal_raw': this._crystalRaw(g); break;
      case 'polymer':     this._polymer(g); break;
      case 'ampoule':     this._ampoule(g); break;
      case 'plate':       this._plate(g); break;
      case 'housing':     this._housing(g); break;
      case 'crystal_cut': this._crystalCut(g); break;
      case 'core_raw':    this._core(g, false); break;
      case 'core_cal':    this._core(g, true); break;
      case 'module':      this._module(g); break;
      case 'mug':         this._mug(g); break;
    }

    /* вспышка при взятии */
    if (this.flash > 0) {
      g.globalAlpha = this.flash * .5;
      g.fillStyle = '#eaf6ff';
      U.roundRect(g, -this.w / 2 - 3, -this.h / 2 - 3, this.w + 6, this.h + 6, 8);
      g.fill();
    }
    g.restore();
    g.globalAlpha = 1;
  }

  /* ==== ЧЕРТЕЖИ ====_ */
  _ore(g) {
    const R = U.mulberry(this.seed | 0);
    const w = this.w, h = this.h;
    const pts = [];
    const n = 9;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const rr = 1 + (R() - .5) * .38;
      pts.push([Math.cos(a) * w * .5 * rr, Math.sin(a) * h * .5 * rr * .95]);
    }
    const gr = g.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
    gr.addColorStop(0, '#8d97a6');
    gr.addColorStop(.4, '#5f6875');
    gr.addColorStop(.7, '#79828f');
    gr.addColorStop(1, '#49515c');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i <= n; i++) {
      const p = pts[i % n], q = pts[(i + 1) % n];
      g.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
    }
    g.closePath(); g.fill();
    g.strokeStyle = '#333a44'; g.lineWidth = 2; g.stroke();
    /* фаски */
    g.fillStyle = 'rgba(255,255,255,.16)';
    g.beginPath();
    g.moveTo(-w * .3, -h * .3); g.lineTo(w * .1, -h * .4); g.lineTo(-w * .05, -h * .05);
    g.closePath(); g.fill();
    g.fillStyle = 'rgba(0,0,0,.28)';
    g.beginPath();
    g.moveTo(w * .12, h * .1); g.lineTo(w * .4, h * .22); g.lineTo(w * .05, h * .4);
    g.closePath(); g.fill();
    /* ржавые пятна */
    g.fillStyle = 'rgba(140,86,44,.4)';
    g.beginPath(); g.ellipse(w * .18, -h * .12, 7, 4, .4, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(-w * .2, h * .16, 5, 3, -.3, 0, TAU); g.fill();
    /* блик */
    g.strokeStyle = 'rgba(255,255,255,.35)';
    g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(-w * .3, -h * .28); g.lineTo(-w * .05, -h * .36); g.stroke();
  }

  _crystalRaw(g) {
    const w = this.w, h = this.h;
    /* тусклый сырой камень */
    const gr = g.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
    gr.addColorStop(0, 'rgba(178,204,214,.92)');
    gr.addColorStop(.5, 'rgba(126,158,172,.92)');
    gr.addColorStop(1, 'rgba(92,122,138,.92)');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(0, -h * .5);
    g.lineTo(w * .34, -h * .16);
    g.lineTo(w * .44, h * .3);
    g.lineTo(w * .1, h * .5);
    g.lineTo(-w * .4, h * .36);
    g.lineTo(-w * .46, -h * .1);
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(52,74,86,.9)'; g.lineWidth = 2; g.stroke();
    /* мутные вкрапления */
    g.fillStyle = 'rgba(240,248,250,.35)';
    g.beginPath(); g.ellipse(-w * .1, -h * .1, w * .18, h * .14, .4, 0, TAU); g.fill();
    g.fillStyle = 'rgba(60,90,104,.4)';
    g.beginPath(); g.ellipse(w * .14, h * .16, w * .16, h * .12, -.5, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(230,245,250,.4)';
    g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(-w * .2, -h * .34); g.lineTo(-w * .06, h * .1); g.stroke();
    g.beginPath(); g.moveTo(w * .08, -h * .3); g.lineTo(w * .2, h * .06); g.stroke();
  }

  _polymer(g) {
    const w = this.w, h = this.h;
    const gr = g.createLinearGradient(0, -h / 2, 0, h / 2);
    gr.addColorStop(0, '#8c7a5c');
    gr.addColorStop(1, '#65573f');
    g.fillStyle = gr;
    U.roundRect(g, -w / 2, -h / 2, w, h, 7);
    g.fill();
    g.strokeStyle = '#4b4030'; g.lineWidth = 2; g.stroke();
    /* гранулы */
    const R = U.mulberry(this.seed | 0);
    g.save();
    U.roundRect(g, -w / 2 + 4, -h / 2 + 4, w - 8, h - 8, 5);
    g.clip();
    for (let i = 0; i < 40; i++) {
      const x = -w / 2 + 6 + R() * (w - 12);
      const y = -h / 2 + 6 + R() * (h - 12);
      g.fillStyle = R() > .5 ? 'rgba(196,178,140,.55)' : 'rgba(70,60,44,.5)';
      g.beginPath(); g.arc(x, y, 3.2, 0, TAU); g.fill();
    }
    g.restore();
    /* стяжные ленты */
    g.fillStyle = '#3b3f46';
    g.fillRect(-w * .22, -h / 2, 9, h);
    g.fillRect(w * .14, -h / 2, 9, h);
    g.fillStyle = 'rgba(255,255,255,.2)';
    g.fillRect(-w * .22, -h / 2, 3, h);
    /* наклейка */
    g.fillStyle = '#d8d2c2';
    g.fillRect(-w * .44, -h * .2, w * .3, h * .34);
    g.fillStyle = '#3a3a3a';
    g.font = 'bold 8px "Courier New"';
    g.fillText('ПЛ-77', -w * .42, h * .02);
  }

  _ampoule(g) {
    const w = this.w, h = this.h;
    const top = -h / 2, bot = h / 2;
    /* корпус */
    g.fillStyle = 'rgba(214,232,238,.30)';
    U.roundRect(g, -w / 2, top + 8, w, h - 8, w * .38);
    g.fill();
    /* гель */
    const lvl = this.fill;
    if (lvl > 0.02) {
      const innerTop = top + 12, innerBot = bot - 5;
      const fillH = (innerBot - innerTop) * lvl;
      const fy = innerBot - fillH;
      const gg = g.createLinearGradient(0, fy, 0, innerBot);
      gg.addColorStop(0, '#7dff9b');
      gg.addColorStop(.3, '#2ee06a');
      gg.addColorStop(1, '#0f9b46');
      g.fillStyle = gg;
      g.beginPath();
      const r = w * .32;
      g.moveTo(-w / 2 + 3, innerBot - r);
      g.arcTo(-w / 2 + 3, innerBot, -w / 2 + 3 + r, innerBot, r);
      g.lineTo(w / 2 - 3 - r, innerBot);
      g.arcTo(w / 2 - 3, innerBot, w / 2 - 3, innerBot - r, r);
      g.lineTo(w / 2 - 3, fy + 3);
      g.quadraticCurveTo(0, fy - 3, -w / 2 + 3, fy + 3);
      g.closePath(); g.fill();
      /* пузырьки */
      g.fillStyle = 'rgba(220,255,230,.75)';
      const t = performance.now() / 1000;
      for (let i = 0; i < 3; i++) {
        const ph = (t * .5 + i * .37 + this.seed) % 1;
        const bx = Math.sin(this.seed + i * 2.1 + t) * (w * .18);
        const by = innerBot - ph * fillH * .9;
        if (by > fy + 4) {
          g.globalAlpha = .8 * (1 - ph);
          g.beginPath(); g.arc(bx, by, 1.6 + i * .5, 0, TAU); g.fill();
          g.globalAlpha = 1;
        }
      }
      /* блик геля */
      g.fillStyle = 'rgba(255,255,255,.35)';
      g.fillRect(-w * .2, fy + 4, 3, Math.max(2, fillH - 8));
    }
    /* стекло поверх */
    g.strokeStyle = 'rgba(235,248,252,.75)';
    g.lineWidth = 1.6;
    U.roundRect(g, -w / 2, top + 8, w, h - 8, w * .38);
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,.4)';
    g.fillRect(-w * .3, top + 16, 3, h - 34);
    /* металлическая пробка */
    const capG = g.createLinearGradient(-w / 2, 0, w / 2, 0);
    capG.addColorStop(0, '#9aa4b2');
    capG.addColorStop(.4, '#d6dde6');
    capG.addColorStop(1, '#757f8d');
    g.fillStyle = capG;
    U.roundRect(g, -w * .4, top, w * .8, 14, 3);
    g.fill();
    g.fillStyle = 'rgba(0,0,0,.3)';
    g.fillRect(-w * .4, top + 9, w * .8, 2);
    /* метка */
    g.fillStyle = 'rgba(230,255,235,.8)';
    g.font = '7px "Courier New"';
    g.textAlign = 'center';
    g.fillText('НГ-95', 0, bot - 9);
    g.textAlign = 'left';
    if (this.defect) { /* не бывает */ }
  }

  _plate(g) {
    const w = this.w, h = this.h;
    const gr = g.createLinearGradient(0, -h / 2, 0, h / 2);
    gr.addColorStop(0, '#2b8a4e');
    gr.addColorStop(1, '#1a5f38');
    g.fillStyle = gr;
    U.roundRect(g, -w / 2, -h / 2, w, h, 5);
    g.fill();
    g.strokeStyle = '#0f3d23'; g.lineWidth = 2; g.stroke();
    /* золотые контакты справа */
    g.fillStyle = '#d8b346';
    for (let i = 0; i < 6; i++) {
      g.fillRect(w / 2 - 13, -h / 2 + 7 + i * (h - 14) / 6, 11, (h - 14) / 6 - 3);
    }
    /* трассы */
    g.strokeStyle = 'rgba(190,235,200,.75)';
    g.lineWidth = 1.4;
    const R = U.mulberry(this.seed | 0);
    for (let i = 0; i < 7; i++) {
      let x = -w / 2 + 8, y = -h / 2 + 8 + R() * (h - 16);
      g.beginPath(); g.moveTo(x, y);
      for (let s = 0; s < 4; s++) {
        if (R() > .5) x += 12 + R() * 22; else y += (R() > .5 ? 1 : -1) * (8 + R() * 14);
        g.lineTo(x, y);
      }
      g.stroke();
    }
    /* чипы */
    const chip = (cx, cy, cw, ch, pins) => {
      g.fillStyle = '#14161a';
      U.roundRect(g, cx - cw / 2, cy - ch / 2, cw, ch, 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,.14)';
      g.fillRect(cx - cw / 2 + 2, cy - ch / 2 + 2, cw - 4, 2);
      g.fillStyle = '#c9cdd4';
      for (let i = 0; i < pins; i++) {
        g.fillRect(cx - cw / 2 - 3, cy - ch / 2 + 3 + i * (ch - 6) / Math.max(1, pins - 1), 3, 2);
        g.fillRect(cx + cw / 2, cy - ch / 2 + 3 + i * (ch - 6) / Math.max(1, pins - 1), 3, 2);
      }
    };
    chip(-w * .18, -h * .1, 26, 20, 4);
    chip(w * .12, h * .16, 20, 14, 3);
    /* конденсаторы */
    g.fillStyle = '#b7bdc6';
    g.beginPath(); g.arc(-w * .3, h * .24, 5, 0, TAU); g.fill();
    g.fillStyle = '#7fd0ff';
    g.beginPath(); g.arc(w * .3, -h * .24, 5, 0, TAU); g.fill();
    /* паз под кристалл */
    g.strokeStyle = 'rgba(0,0,0,.55)';
    g.lineWidth = 2;
    g.beginPath(); g.arc(0, -2, 17, 0, TAU); g.stroke();
    g.fillStyle = 'rgba(0,0,0,.3)';
    g.beginPath(); g.arc(0, -2, 15, 0, TAU); g.fill();
    /* шелкография */
    g.fillStyle = 'rgba(235,255,240,.85)';
    g.font = 'bold 8px "Courier New"';
    g.fillText('ФИГУ · НК-1', -w / 2 + 8, h / 2 - 8);
    g.font = '6px "Courier New"';
    g.fillText('©1995', w / 2 - 44, -h / 2 + 12);
    /* отверстия */
    g.fillStyle = '#0c2f1c';
    [[-w / 2 + 8, -h / 2 + 8], [-w / 2 + 8, h / 2 - 8]].forEach(p => {
      g.beginPath(); g.arc(p[0], p[1], 3.4, 0, TAU); g.fill();
    });
  }

  _housing(g) {
    const w = this.w, h = this.h;
    const gr = g.createLinearGradient(0, -h / 2, 0, h / 2);
    gr.addColorStop(0, '#9aa1ab');
    gr.addColorStop(.45, '#7d848f');
    gr.addColorStop(1, '#5f6672');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(-w * .46, -h * .44);
    g.lineTo(w * .46, -h * .44);
    g.quadraticCurveTo(w * .5, -h * .3, w * .5, -h * .1);
    g.lineTo(w * .48, h * .42);
    g.quadraticCurveTo(0, h * .54, -w * .48, h * .42);
    g.lineTo(-w * .5, -h * .1);
    g.quadraticCurveTo(-w * .5, -h * .3, -w * .46, -h * .44);
    g.closePath(); g.fill();
    g.strokeStyle = '#464c57'; g.lineWidth = 2; g.stroke();
    /* визор */
    g.fillStyle = '#171c26';
    U.roundRect(g, -w * .3, -h * .26, w * .6, h * .17, 5); g.fill();
    const vg = g.createLinearGradient(-w * .3, 0, w * .3, 0);
    vg.addColorStop(0, 'rgba(90,220,255,.35)');
    vg.addColorStop(.5, 'rgba(30,80,120,.15)');
    vg.addColorStop(1, 'rgba(90,220,255,.28)');
    g.fillStyle = vg;
    U.roundRect(g, -w * .3, -h * .26, w * .6, h * .17, 5); g.fill();
    /* вентиляция */
    g.strokeStyle = 'rgba(0,0,0,.45)';
    g.lineWidth = 2.4;
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.moveTo(-w * .26, h * .06 + i * 7);
      g.lineTo(w * .1, h * .06 + i * 7);
      g.stroke();
    }
    /* клеймо */
    g.fillStyle = 'rgba(30,34,42,.8)';
    g.font = 'bold 9px "Courier New"';
    g.fillText('ФИГУ-ТЕХ', w * .12, h * .34);
    /* заклёпки */
    g.fillStyle = 'rgba(255,255,255,.4)';
    [[-w * .4, -h * .36], [w * .4, -h * .36], [-w * .42, h * .36], [w * .42, h * .36]].forEach(p => {
      g.beginPath(); g.arc(p[0], p[1], 2.4, 0, TAU); g.fill();
    });
    /* блик сверху */
    g.fillStyle = 'rgba(255,255,255,.25)';
    g.fillRect(-w * .4, -h * .44, w * .8, 3);
    if (this.defect) {
      g.strokeStyle = 'rgba(40,20,10,.8)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(-w * .2, -h * .4); g.lineTo(-w * .06, -h * .1);
      g.lineTo(-w * .18, h * .16); g.lineTo(-w * .04, h * .44);
      g.stroke();
    }
  }

  _crystalCut(g) {
    const w = this.w, h = this.h;
    const t = performance.now() / 1000;
    const pulse = .5 + Math.sin(t * 2.4 + this.seed) * .5;
    const bad = this.defect;

    /* ореол */
    if (!bad) {
      const gl = g.createRadialGradient(0, 0, 4, 0, 0, w * .75);
      gl.addColorStop(0, `rgba(120,240,255,${.35 + pulse * .2})`);
      gl.addColorStop(1, 'rgba(120,240,255,0)');
      g.fillStyle = gl;
      g.beginPath(); g.arc(0, 0, w * .75, 0, TAU); g.fill();
    }

    const topY = -h * .5, botY = h * .5, midY = 0, rx = w * .5;
    /* верхний конус */
    let gr = g.createLinearGradient(0, topY, 0, midY);
    if (bad) { gr.addColorStop(0, '#7a4638'); gr.addColorStop(1, '#4e2c24'); }
    else { gr.addColorStop(0, '#d9fbff'); gr.addColorStop(.5, '#6fe4f5'); gr.addColorStop(1, '#2fa8c9'); }
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(0, topY); g.lineTo(rx, midY); g.lineTo(0, midY); g.closePath(); g.fill();
    gr = g.createLinearGradient(0, topY, 0, midY);
    if (bad) { gr.addColorStop(0, '#5f382e'); gr.addColorStop(1, '#3c221c'); }
    else { gr.addColorStop(0, '#a8ecf7'); gr.addColorStop(1, '#1f86a8'); }
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(0, topY); g.lineTo(-rx, midY); g.lineTo(0, midY); g.closePath(); g.fill();
    /* нижний конус */
    gr = g.createLinearGradient(0, midY, 0, botY);
    if (bad) { gr.addColorStop(0, '#4e2c24'); gr.addColorStop(1, '#7a4638'); }
    else { gr.addColorStop(0, '#2fa8c9'); gr.addColorStop(1, '#bdf4ff'); }
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(0, botY); g.lineTo(rx, midY); g.lineTo(0, midY); g.closePath(); g.fill();
    gr = g.createLinearGradient(0, midY, 0, botY);
    if (bad) { gr.addColorStop(0, '#3c221c'); gr.addColorStop(1, '#63392e'); }
    else { gr.addColorStop(0, '#1f86a8'); gr.addColorStop(1, '#8fe8f8'); }
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(0, botY); g.lineTo(-rx, midY); g.lineTo(0, midY); g.closePath(); g.fill();

    /* рёбра */
    g.strokeStyle = bad ? 'rgba(255,160,120,.75)' : 'rgba(240,255,255,.95)';
    g.lineWidth = 1.8;
    g.beginPath();
    g.moveTo(0, topY); g.lineTo(rx, midY); g.lineTo(0, botY); g.lineTo(-rx, midY); g.closePath();
    g.moveTo(-rx, midY); g.lineTo(rx, midY);
    g.stroke();

    /* внутренний блик */
    if (!bad) {
      g.fillStyle = `rgba(255,255,255,${.5 + pulse * .4})`;
      g.beginPath();
      g.moveTo(-w * .07, -h * .3);
      g.lineTo(w * .1, -h * .1);
      g.lineTo(-w * .02, h * .12);
      g.closePath(); g.fill();
    } else {
      /* трещины брака */
      g.strokeStyle = 'rgba(255,90,60,.9)';
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(-w * .2, -h * .34); g.lineTo(-w * .04, -h * .1);
      g.lineTo(-w * .22, h * .06); g.lineTo(-w * .06, h * .3);
      g.moveTo(w * .16, -h * .26); g.lineTo(w * .04, h * .02);
      g.lineTo(w * .2, h * .24);
      g.stroke();
      g.fillStyle = 'rgba(255,120,70,.25)';
      g.beginPath(); g.arc(0, 0, w * .4, 0, TAU); g.fill();
    }
  }

  _core(g, calibrated) {
    const w = this.w, h = this.h;
    const t = performance.now() / 1000;
    const bad = this.defect;

    /* плата-основа */
    const pg = g.createLinearGradient(0, -h * .3, 0, h * .4);
    pg.addColorStop(0, bad ? '#3d4a3a' : '#2b8a4e');
    pg.addColorStop(1, bad ? '#242e22' : '#1a5f38');
    g.fillStyle = pg;
    U.roundRect(g, -w / 2, -h * .3, w, h * .66, 5);
    g.fill();
    g.strokeStyle = bad ? '#1a211a' : '#0f3d23';
    g.lineWidth = 2; g.stroke();

    /* кристалл в пазу */
    const cs = .62;
    g.save();
    g.scale(cs, cs);
    const cy = -h * .3 / cs + 2;
    const glow = calibrated && !bad ? .55 + Math.sin(t * 3.2) * .3 : .3;
    if (!bad) {
      const gl = g.createRadialGradient(0, cy, 2, 0, cy, 74);
      gl.addColorStop(0, calibrated ? `rgba(140,255,190,${glow})` : `rgba(120,240,255,${glow})`);
      gl.addColorStop(1, 'rgba(120,240,255,0)');
      g.fillStyle = gl;
      g.beginPath(); g.arc(0, cy, 74, 0, TAU); g.fill();
    }
    const drawOcta = (colA, colB, edge) => {
      const R0 = 34;
      let gr2 = g.createLinearGradient(0, cy - R0, 0, cy);
      gr2.addColorStop(0, colA); gr2.addColorStop(1, colB);
      g.fillStyle = gr2;
      g.beginPath(); g.moveTo(0, cy - R0); g.lineTo(R0 * .8, cy); g.lineTo(0, cy); g.closePath(); g.fill();
      g.fillStyle = colB;
      g.beginPath(); g.moveTo(0, cy - R0); g.lineTo(-R0 * .8, cy); g.lineTo(0, cy); g.closePath(); g.fill();
      gr2 = g.createLinearGradient(0, cy, 0, cy + R0 * .8);
      gr2.addColorStop(0, colB); gr2.addColorStop(1, colA);
      g.fillStyle = gr2;
      g.beginPath(); g.moveTo(0, cy + R0 * .8); g.lineTo(R0 * .8, cy); g.lineTo(0, cy); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(0, cy + R0 * .8); g.lineTo(-R0 * .8, cy); g.lineTo(0, cy); g.closePath(); g.fill();
      g.strokeStyle = edge; g.lineWidth = 2;
      g.beginPath();
      g.moveTo(0, cy - R0); g.lineTo(R0 * .8, cy); g.lineTo(0, cy + R0 * .8); g.lineTo(-R0 * .8, cy); g.closePath();
      g.moveTo(-R0 * .8, cy); g.lineTo(R0 * .8, cy);
      g.stroke();
    };
    if (bad) drawOcta('#6b3a2c', '#3a201a', 'rgba(255,140,90,.7)');
    else if (calibrated) drawOcta('#e6fff2', '#37d98a', 'rgba(240,255,248,.95)');
    else drawOcta('#d9fbff', '#2fa8c9', 'rgba(240,255,255,.9)');
    g.restore();

    /* гелевый контур вокруг паза */
    if (!bad) {
      g.strokeStyle = calibrated ? 'rgba(90,255,160,.85)' : 'rgba(70,230,130,.7)';
      g.lineWidth = 3;
      g.beginPath(); g.arc(0, -2, w * .16, 0, TAU); g.stroke();
    }
    /* калибровочное кольцо */
    if (calibrated && !bad) {
      g.strokeStyle = `rgba(120,255,180,${.4 + Math.sin(t * 4) * .3})`;
      g.lineWidth = 1.6;
      g.beginPath(); g.ellipse(0, 0, w * .4, h * .3, 0, 0, TAU); g.stroke();
      g.fillStyle = 'rgba(220,255,235,.9)';
      g.font = 'bold 8px "Courier New"';
      g.textAlign = 'center';
      g.fillText('КАЛИБР. ОК', 0, h * .3);
      g.textAlign = 'left';
    }
    /* брак — гарь */
    if (bad) {
      g.fillStyle = 'rgba(15,10,8,.75)';
      U.roundRect(g, -w / 2 + 3, -h * .3 + 3, w - 6, h * .66 - 6, 4);
      g.fill();
      g.strokeStyle = 'rgba(255,90,40,.55)';
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(-w * .3, -h * .2); g.lineTo(-w * .1, 0); g.lineTo(-w * .26, h * .24);
      g.stroke();
      g.fillStyle = 'rgba(255,120,60,.8)';
      g.font = 'bold 9px "Courier New"';
      g.textAlign = 'center';
      brikLabel(g, 'СГОРЕЛО', 0, h * .31);
      g.textAlign = 'left';
    }
    /* контакты */
    g.fillStyle = '#d8b346';
    for (let i = 0; i < 5; i++) g.fillRect(-w / 2 + 8 + i * 9, h * .3 - 4, 6, 7);
  }

  _module(g) {
    const w = this.w, h = this.h;
    const t = performance.now() / 1000;
    const bad = this.defect;

    /* корпус */
    const gr = g.createLinearGradient(0, -h / 2, 0, h / 2);
    gr.addColorStop(0, '#aeb5bf');
    gr.addColorStop(.4, '#8b929d');
    gr.addColorStop(1, '#666d79');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(-w * .46, -h * .40);
    g.lineTo(w * .46, -h * .40);
    g.quadraticCurveTo(w * .5, -h * .26, w * .5, -h * .06);
    g.lineTo(w * .48, h * .40);
    g.quadraticCurveTo(0, h * .52, -w * .48, h * .40);
    g.lineTo(-w * .5, -h * .06);
    g.quadraticCurveTo(-w * .5, -h * .26, -w * .46, -h * .40);
    g.closePath(); g.fill();
    g.strokeStyle = '#464c57'; g.lineWidth = 2.2; g.stroke();

    /* окно с ядром */
    g.fillStyle = '#10151d';
    U.roundRect(g, -w * .27, -h * .3, w * .54, h * .3, 6); g.fill();
    const coreGlow = bad ? .35 : .55 + Math.sin(t * 3.4) * .3;
    const cgg = g.createRadialGradient(0, -h * .16, 2, 0, -h * .16, w * .3);
    cgg.addColorStop(0, bad ? `rgba(255,110,60,${coreGlow})` : `rgba(110,255,175,${coreGlow})`);
    cgg.addColorStop(1, 'rgba(110,255,175,0)');
    g.fillStyle = cgg;
    U.roundRect(g, -w * .27, -h * .3, w * .54, h * .3, 6); g.fill();
    /* мини-октаэдр в окне */
    g.save();
    g.translate(0, -h * .16); g.scale(.4, .4);
    g.fillStyle = bad ? '#7a4638' : '#7dffbe';
    g.beginPath();
    g.moveTo(0, -34); g.lineTo(28, 0); g.lineTo(0, 34); g.lineTo(-28, 0); g.closePath();
    g.fill();
    g.strokeStyle = bad ? '#ffb090' : '#eafff4';
    g.lineWidth = 3; g.stroke();
    g.restore();
    /* стекло окна */
    g.fillStyle = 'rgba(200,235,255,.16)';
    U.roundRect(g, -w * .27, -h * .3, w * .54, h * .3, 6); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.35)';
    g.lineWidth = 1.4;
    U.roundRect(g, -w * .27, -h * .3, w * .54, h * .3, 6); g.stroke();

    /* клеймо ФИГУ-ТЕХ (выжжено) */
    g.fillStyle = 'rgba(40,42,50,.9)';
    g.font = 'bold 11px "Courier New"';
    g.fillText('ФИГУ-ТЕХ', -w * .3, h * .24);
    g.font = '7px "Courier New"';
    g.fillText('МОДУЛЬ ФРЕН-7 · 1995+', -w * .3, h * .36);

    /* вентиляция сбоку */
    g.strokeStyle = 'rgba(0,0,0,.4)';
    g.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.moveTo(w * .3, -h * .26 + i * 7);
      g.lineTo(w * .44, -h * .26 + i * 7);
      g.stroke();
    }
    /* антенна */
    g.strokeStyle = '#cfd6e0'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(w * .3, -h * .4); g.lineTo(w * .38, -h * .56); g.stroke();
    g.fillStyle = '#cfd6e0';
    g.beginPath(); g.arc(w * .38, -h * .57, 3, 0, TAU); g.fill();

    /* индикатор */
    const blink = Math.sin(t * 5 + this.seed) > 0;
    g.fillStyle = bad ? (blink ? '#ff4530' : '#5a1510') : (blink ? '#4dff8f' : '#12552c');
    g.beginPath(); g.arc(-w * .36, h * .1, 5, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 1.5;
    g.beginPath(); g.arc(-w * .36, h * .1, 5, 0, TAU); g.stroke();

    /* брак: трещина корпуса */
    if (bad) {
      g.strokeStyle = 'rgba(30,16,10,.9)';
      g.lineWidth = 2.4;
      g.beginPath();
      g.moveTo(-w * .1, -h * .4);
      g.lineTo(-w * .02, -h * .14);
      g.lineTo(-w * .14, h * .1);
      g.lineTo(-w * .04, h * .44);
      g.stroke();
      g.fillStyle = 'rgba(255,100,50,.14)';
      U.roundRect(g, -w / 2, -h / 2, w, h, 8); g.fill();
    }
    /* блик */
    g.fillStyle = 'rgba(255,255,255,.3)';
    g.fillRect(-w * .4, -h * .4, w * .8, 3);
  }

  _mug(g) {
    const w = this.w, h = this.h;
    /* ручка */
    g.strokeStyle = '#b9b0a2';
    g.lineWidth = 7;
    g.beginPath(); g.arc(w * .3, 0, h * .2, -1.1, 1.1); g.stroke();
    g.strokeStyle = '#8d857a';
    g.lineWidth = 2;
    g.beginPath(); g.arc(w * .3, 0, h * .2, -1.1, 1.1); g.stroke();
    /* корпус */
    const gr = g.createLinearGradient(-w / 2, 0, w / 2, 0);
    gr.addColorStop(0, '#8f8779');
    gr.addColorStop(.3, '#ddd6c8');
    gr.addColorStop(.7, '#c4bcae');
    gr.addColorStop(1, '#87806f');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(-w * .42, -h * .42);
    g.lineTo(w * .42, -h * .42);
    g.lineTo(w * .36, h * .44);
    g.quadraticCurveTo(0, h * .54, -w * .36, h * .44);
    g.closePath(); g.fill();
    g.strokeStyle = '#6f695d'; g.lineWidth = 1.6; g.stroke();
    /* кофе */
    g.fillStyle = '#3b2415';
    g.beginPath(); g.ellipse(0, -h * .4, w * .4, h * .08, 0, 0, TAU); g.fill();
    g.strokeStyle = '#e8e2d5'; g.lineWidth = 3;
    g.beginPath(); g.ellipse(0, -h * .42, w * .42, h * .09, 0, 0, TAU); g.stroke();
    /* полоска */
    g.fillStyle = '#a33c2e';
    g.fillRect(-w * .4, h * .02, w * .78, 8);
    g.fillStyle = 'rgba(255,255,255,.85)';
    g.font = 'bold 7px "Courier New"';
    g.fillText('ОРБИТА-7', -w * .34, h * .3);
    /* пар */
    const t = performance.now() / 1000;
    g.strokeStyle = 'rgba(255,255,255,.3)';
    g.lineWidth = 1.6;
    for (let i = 0; i < 2; i++) {
      const ph = (t * .4 + i * .5) % 1;
      g.globalAlpha = (1 - ph) * .5;
      g.beginPath();
      const sx = -w * .1 + i * w * .22;
      g.moveTo(sx, -h * .5 - ph * 8);
      g.quadraticCurveTo(sx + 5, -h * .5 - 8 - ph * 10, sx - 3, -h * .5 - 16 - ph * 12);
      g.stroke();
    }
    g.globalAlpha = 1;
  }
}

function brikLabel(g, text, x, y) {
  g.fillText(text, x, y);
}
