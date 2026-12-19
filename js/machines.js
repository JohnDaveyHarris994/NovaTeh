/* ============================================================
   ORBITA-7 · machines.js — 5 станков линии + слоты и контролы
   Координаты слотов и якорей — МИРОВЫЕ.
   drawFace / drawOverlayFace  — локальные (внутри translate).
   drawHints / drawOverlayWorld — мировые.
   ============================================================ */
'use strict';

/* ---------------- слот (паз станка) ---------------- */
class Slot {
  constructor(o) {
    this.id = o.id;
    this.x = o.x; this.y = o.y; this.w = o.w; this.h = o.h;   // мир
    this.accepts = o.accepts || [];
    this.anchor = o.anchor;            // мир {x,y} либо fn(item)->мир
    this.label = o.label || '';
    this.machine = o.machine || null;
    this.item = null;
    this.locked = false;
    this.glow = 0;
    this.pulse = Math.random() * TAU;
    this.gel = 0;
    this.show = o.show || null;
  }
  visible() { return this.show ? this.show() : true; }
  contains(p) {
    return this.visible() &&
      p.x >= this.x && p.x <= this.x + this.w &&
      p.y >= this.y && p.y <= this.y + this.h;
  }
  canAccept(item) {
    return this.visible() && !this.item && !this.locked &&
      this.accepts.indexOf(item.type) >= 0;
  }
  center() { return { x: this.x + this.w / 2, y: this.y + this.h / 2 }; }
  posFor(item) {
    if (typeof this.anchor === 'function') return this.anchor(item);
    return { x: this.anchor.x, y: this.anchor.y };
  }
  drawHint(g, t, holding) {
    if (!this.visible()) return;
    const compatible = holding && this.canAccept(holding);
    const occupied = !!this.item;
    const { x, y, w, h } = this;

    if (compatible) {
      this.glow = Math.min(1, this.glow + .1);
      const a = .35 + Math.sin(t * 6 + this.pulse) * .2;
      g.save();
      g.strokeStyle = `rgba(120,255,170,${a + .35})`;
      g.lineWidth = 3;
      U.roundRect(g, x, y, w, h, 8); g.stroke();
      g.fillStyle = `rgba(120,255,170,${a * .2})`;
      U.roundRect(g, x, y, w, h, 8); g.fill();
      /* бегущие уголки */
      g.strokeStyle = '#c8ffe0';
      g.lineWidth = 4;
      const L = 2 * (w + h);
      const off = ((t * 90) % L);
      const corner = (px, py, dx, dy) => {
        g.beginPath();
        g.moveTo(px, py + dy * 16);
        g.lineTo(px, py);
        g.lineTo(px + dx * 16, py);
        g.stroke();
      };
      /* упрощённо: 4 мерцающих угла */
      g.globalAlpha = .6 + Math.sin(t * 8) * .4;
      corner(x, y, 1, 1); corner(x + w, y, -1, 1);
      corner(x, y + h, 1, -1); corner(x + w, y + h, -1, -1);
      g.restore();
    } else {
      this.glow = Math.max(0, this.glow - .08);
      if (!occupied) {
        g.save();
        g.strokeStyle = 'rgba(150,175,205,.4)';
        g.lineWidth = 2;
        g.setLineDash([7, 6]);
        g.lineDashOffset = -t * 14;
        U.roundRect(g, x, y, w, h, 8);
        g.stroke();
        g.restore();
      }
    }
    if (this.label && (!occupied || holding)) {
      g.save();
      g.font = 'bold 10px "Courier New"';
      g.textAlign = 'center';
      const tw = g.measureText(this.label).width + 12;
      g.fillStyle = 'rgba(8,12,18,.85)';
      U.roundRect(g, x + w / 2 - tw / 2, y - 17, tw, 14, 3);
      g.fill();
      g.fillStyle = compatible ? '#aaffcc' : 'rgba(175,198,225,.9)';
      g.fillText(this.label, x + w / 2, y - 6.5);
      g.restore();
      g.textAlign = 'left';
    }
  }
}

/* ---------------- общие элементы ---------------- */
function drawNamePlate(g, w, text, sub) {
  g.save();
  const pg = g.createLinearGradient(0, 4, 0, 26);
  pg.addColorStop(0, '#39424f');
  pg.addColorStop(1, '#222936');
  g.fillStyle = pg;
  U.roundRect(g, 8, 6, w - 16, 24, 4); g.fill();
  g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 1.5;
  U.roundRect(g, 8, 6, w - 16, 24, 4); g.stroke();
  g.fillStyle = 'rgba(255,255,255,.25)';
  g.fillRect(12, 8, w - 24, 2);
  g.fillStyle = '#d8e4f2';
  g.font = 'bold 12px "Courier New"';
  g.textAlign = 'left';
  g.fillText(text, 18, 23);
  if (sub) {
    g.fillStyle = '#8fa6c2';
    g.font = '9px "Courier New"';
    g.textAlign = 'right';
    g.fillText(sub, w - 18, 22);
  }
  g.restore();
  g.textAlign = 'left';
}

function drawLCD(g, x, y, w, h, lines, opts = {}) {
  g.save();
  g.fillStyle = '#0a0e14';
  U.roundRect(g, x, y, w, h, 4); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = 1.5;
  U.roundRect(g, x, y, w, h, 4); g.stroke();
  const col = opts.color || '#7dff9b';
  g.save();
  U.roundRect(g, x + 4, y + 4, w - 8, h - 8, 3);
  g.clip();
  g.fillStyle = opts.bg || '#06120a';
  g.fillRect(x + 4, y + 4, w - 8, h - 8);
  g.fillStyle = 'rgba(255,255,255,.03)';
  for (let sy = y + 4; sy < y + h - 4; sy += 3) g.fillRect(x + 4, sy, w - 8, 1);
  g.font = (opts.font || 'bold 11px') + ' "Courier New"';
  g.textAlign = 'left';
  const lh = opts.lh || 13;
  lines.forEach((ln, i) => {
    const flick = opts.flicker ? (Math.random() > .985 ? .4 : 1) : 1;
    g.globalAlpha = flick;
    if (typeof ln === 'string') g.fillStyle = col;
    else g.fillStyle = ln.c;
    g.fillText(typeof ln === 'string' ? ln : ln.t, x + 10, y + 18 + i * lh);
  });
  g.globalAlpha = 1;
  const gl = g.createLinearGradient(x, y, x + w, y + h);
  gl.addColorStop(0, 'rgba(255,255,255,.07)');
  gl.addColorStop(.4, 'rgba(255,255,255,0)');
  g.fillStyle = gl;
  g.fillRect(x + 4, y + 4, w - 8, h - 8);
  g.restore();
  g.restore();
}

function drawLamp(g, x, y, r, color, on, blink = false, t = 0) {
  const lit = on && (!blink || Math.sin(t * 9) > 0);
  g.save();
  g.fillStyle = '#11151d';
  g.beginPath(); g.arc(x, y, r + 2.5, 0, TAU); g.fill();
  if (lit) {
    const gl = g.createRadialGradient(x, y, 0, x, y, r * 3.2);
    gl.addColorStop(0, color);
    gl.addColorStop(.3, color + '88');
    gl.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = .8;
    g.fillStyle = gl;
    g.beginPath(); g.arc(x, y, r * 3.2, 0, TAU); g.fill();
    g.globalAlpha = 1;
  }
  g.fillStyle = lit ? color : '#242b38';
  g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  g.fillStyle = 'rgba(255,255,255,.35)';
  g.beginPath(); g.arc(x - r * .3, y - r * .3, r * .38, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 1.4;
  g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke();
  g.restore();
}

function drawButton(g, rect, label, st = {}) {
  const { enabled = true, hot = false, pressed = false, color = '#3f7d4e' } = st;
  const { x, y, w, h } = rect;
  const off = pressed ? 3 : 0;
  g.save();
  g.fillStyle = 'rgba(0,0,0,.55)';
  U.roundRect(g, x - 3, y - 3, w + 6, h + 8, 7); g.fill();
  const bodyG = g.createLinearGradient(0, y, 0, y + h);
  if (!enabled) { bodyG.addColorStop(0, '#3a4150'); bodyG.addColorStop(1, '#272d3a'); }
  else if (hot) { bodyG.addColorStop(0, '#63d17f'); bodyG.addColorStop(1, '#2f8a4a'); }
  else { bodyG.addColorStop(0, color); bodyG.addColorStop(1, '#1f4c30'); }
  g.fillStyle = bodyG;
  U.roundRect(g, x, y + off, w, h - off, 6); g.fill();
  g.strokeStyle = 'rgba(0,0,0,.7)'; g.lineWidth = 2;
  U.roundRect(g, x, y + off, w, h - off, 6); g.stroke();
  g.fillStyle = 'rgba(255,255,255,.28)';
  U.roundRect(g, x + 3, y + 3 + off, w - 6, Math.max(3, h * .28), 4); g.fill();
  if (hot && enabled) {
    g.strokeStyle = `rgba(180,255,200,${.5 + Math.sin(performance.now() / 130) * .35})`;
    g.lineWidth = 2.5;
    U.roundRect(g, x - 2, y - 2, w + 4, h + 4, 8); g.stroke();
  }
  g.fillStyle = enabled ? '#eaffef' : 'rgba(220,230,240,.45)';
  g.font = 'bold 14px "Courier New"';
  g.textAlign = 'center';
  g.fillText(label, x + w / 2, y + h / 2 + 5 + off);
  g.restore();
  g.textAlign = 'left';
}

function hazardStrip(g, x, y, w, h) {
  g.save();
  g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.fillStyle = '#14161d'; g.fillRect(x, y, w, h);
  for (let sx = x - h; sx < x + w; sx += 18) {
    g.fillStyle = '#c8a02a';
    g.beginPath();
    g.moveTo(sx, y + h); g.lineTo(sx + 9, y + h);
    g.lineTo(sx + 9 + h, y); g.lineTo(sx + h, y);
    g.closePath(); g.fill();
  }
  g.restore();
}

/* стрелка-подсказка от предмета к слоту (МИРОВЫЕ координаты) */
function drawSlotArrow(g, item, slot, t, color = '#aaffcc') {
  const c = slot.center();
  const x0 = item.x, y0 = item.y + item.h * .6;
  const x1 = c.x, y1 = c.y;
  const mx = (x0 + x1) / 2, my = Math.max(y0, y1) + 60;
  g.save();
  g.globalAlpha = .55 + Math.sin(t * 5) * .3;
  g.strokeStyle = color;
  g.lineWidth = 3;
  g.setLineDash([10, 8]);
  g.lineDashOffset = -t * 40;
  g.beginPath();
  g.moveTo(x0, y0);
  g.quadraticCurveTo(mx, my, x1, y1);
  g.stroke();
  g.setLineDash([]);
  const ang = Math.atan2(y1 - my, x1 - mx);
  g.translate(x1, y1);
  g.rotate(ang);
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(0, 0); g.lineTo(-16, -8); g.lineTo(-16, 8);
  g.closePath(); g.fill();
  g.restore();
}

/* ============================================================
   БАЗОВЫЙ КЛАСС СТАНКА
   ============================================================ */
class Machine {
  constructor(game, x, y, w, h, name, tag) {
    this.game = game;
    this.x = x; this.y = y; this.w = w; this.h = h;
    this.name = name;
    this.tag = tag;
    this.slots = [];
    this.staticCv = document.createElement('canvas');
    this.staticCv.width = w; this.staticCv.height = h;
    const g = this.staticCv.getContext('2d');
    this.drawStatic(g);
  }
  rect() { return { x: this.x, y: this.y, w: this.w, h: this.h }; }
  contains(p) { return U.pointInRect(p.x, p.y, this.rect()); }

  /* проход 1: статика + лицо (локально) + подсказки (мир) */
  drawWorld(ctx, t) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.drawImage(this.staticCv, 0, 0);
    if (this.drawFace) this.drawFace(ctx, t);
    ctx.restore();
    if (this.drawHints) this.drawHints(ctx, t);
  }
  /* проход 2: поверх предметов */
  drawWorldOverlay(ctx, t) {
    ctx.save();
    ctx.translate(this.x, this.y);
    if (this.drawOverlayFace) this.drawOverlayFace(ctx, t);
    ctx.restore();
    if (this.drawOverlayWorld) this.drawOverlayWorld(ctx, t);
  }

  update(dt) {}
  pointerDown() { return false; }
  pointerMove() { return false; }
  pointerUp() { return false; }
  pointerCancel() {}
}

/* ============================================================
   СТАНОК №1 · ПЛАВИЛЬНО-ЛИТЕЙНЫЙ ПРЕСС
   ============================================================ */
class Press extends Machine {
  constructor(game) {
    super(game, 300, 372, 640, 292, 'ПРЕСС', '№1');
    this.lever = new SpringValue(-1.35, 55, 8.5);
    this.leverTarget = -1.35;
    this.leverDrag = false;
    this.pivot = { x: 560, y: 140 };
    this.leverLen = 92;
    this.state = 'idle';
    this.ramT = 0;
    this.melt = 0;
    this.phaseT = 0;
    this.ejectT = 0;
    this.shake = 0;
    this.mold = new Slot({
      id: 'mold', machine: this,
      x: 415, y: 512, w: 210, h: 96,
      accepts: ['ore', 'polymer'],
      anchor: (it) => ({ x: 520, y: 610 - it.h / 2 }),
      label: 'ФОРМА'
    });
    this.slots = [this.mold];
  }

  drawStatic(g) {
    const W = this.w, H = this.h;
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#39414f');
    bg.addColorStop(.5, '#2b3240');
    bg.addColorStop(1, '#1d232f');
    g.fillStyle = bg;
    U.roundRect(g, 4, 34, W - 8, H - 34, 8); g.fill();
    g.strokeStyle = '#12161f'; g.lineWidth = 3;
    U.roundRect(g, 4, 34, W - 8, H - 34, 8); g.stroke();

    /* цоколь */
    const pl = g.createLinearGradient(0, H - 54, 0, H);
    pl.addColorStop(0, '#454e5d');
    pl.addColorStop(1, '#252c38');
    g.fillStyle = pl;
    U.roundRect(g, 14, H - 54, W - 28, 48, 5); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 2;
    U.roundRect(g, 14, H - 54, W - 28, 48, 5); g.stroke();
    hazardStrip(g, 18, H - 14, W - 36, 10);
    /* полка авто-выброса на цоколе (лок. y244 → мир 616) */
    g.fillStyle = '#5a6474';
    U.roundRect(g, 148, 240, 268, 10, 3); g.fill();
    g.fillStyle = 'rgba(255,255,255,.3)';
    g.fillRect(150, 241, 264, 2.5);
    g.strokeStyle = '#141923'; g.lineWidth = 1.5;
    U.roundRect(g, 148, 240, 268, 10, 3); g.stroke();

    /* станина с формой */
    const bed = g.createLinearGradient(0, 158, 0, 246);
    bed.addColorStop(0, '#525b6b');
    bed.addColorStop(.2, '#3c4452');
    bed.addColorStop(1, '#2a313d');
    g.fillStyle = bed;
    U.roundRect(g, 76, 158, 300, 88, 6); g.fill();
    g.strokeStyle = '#171c26'; g.lineWidth = 2.5;
    U.roundRect(g, 76, 158, 300, 88, 6); g.stroke();
    /* углубление формы (лок 112..340 × 170..242) */
    g.fillStyle = '#12161e';
    U.roundRect(g, 112, 170, 228, 72, 5); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 2;
    U.roundRect(g, 112, 170, 228, 72, 5); g.stroke();

    /* колонны */
    const colG = g.createLinearGradient(84, 0, 130, 0);
    colG.addColorStop(0, '#6a7484');
    colG.addColorStop(.4, '#98a2b3');
    colG.addColorStop(1, '#4d5665');
    [[84], [336]].forEach(c => {
      g.fillStyle = colG;
      g.fillRect(c[0], 52, 46, 112);
      g.fillStyle = 'rgba(0,0,0,.35)';
      g.fillRect(c[0], 52, 8, 112);
      g.strokeStyle = '#171c26'; g.lineWidth = 2;
      g.strokeRect(c[0], 52, 46, 112);
    });
    /* верхняя балка */
    const beamG = g.createLinearGradient(0, 44, 0, 118);
    beamG.addColorStop(0, '#596274');
    beamG.addColorStop(.3, '#414a5a');
    beamG.addColorStop(1, '#2c333f');
    g.fillStyle = beamG;
    U.roundRect(g, 60, 44, 360, 74, 7); g.fill();
    g.strokeStyle = '#141923'; g.lineWidth = 3;
    U.roundRect(g, 60, 44, 360, 74, 7); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.2)';
    g.fillRect(66, 48, 348, 4);
    g.fillStyle = '#20262f';
    U.roundRect(g, 206, 54, 60, 54, 5); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.1)'; g.lineWidth = 1.5;
    U.roundRect(g, 206, 54, 60, 54, 5); g.stroke();

    /* пульт */
    const panel = g.createLinearGradient(424, 0, 624, 0);
    panel.addColorStop(0, '#333b49');
    panel.addColorStop(1, '#262d3a');
    g.fillStyle = panel;
    U.roundRect(g, 424, 44, 196, 196, 7); g.fill();
    g.strokeStyle = '#141923'; g.lineWidth = 2.5;
    U.roundRect(g, 424, 44, 196, 196, 7); g.stroke();
    /* шкала плавки */
    g.fillStyle = '#10141b';
    U.roundRect(g, 438, 96, 34, 130, 4); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.15)'; g.lineWidth = 1.5;
    U.roundRect(g, 438, 96, 34, 130, 4); g.stroke();
    for (let i = 0; i <= 5; i++) {
      g.fillStyle = 'rgba(255,255,255,.3)';
      g.fillRect(440, 100 + i * 24, 8, 1.6);
    }
    g.fillStyle = '#8fa6c2';
    g.font = '8px "Courier New"';
    g.save();
    g.translate(484, 222); g.rotate(-Math.PI / 2);
    g.fillText('ШКАЛА ПЛАВКИ', 0, 0);
    g.restore();
    g.fillStyle = '#0d1118';
    U.roundRect(g, 484, 58, 96, 30, 4); g.fill();
    drawNamePlate(g, W, '№1 · ПЛАВИЛЬНО-ЛИТЕЙНЫЙ ПРЕСС', 'ФИГУ-ТЕХ');
    /* ЖКИ на цоколе справа */
    g.fillStyle = '#0d1118';
    U.roundRect(g, 430, 238, 194, 40, 4); g.fill();
    /* дымоход */
    g.fillStyle = '#1a202b';
    U.roundRect(g, 176, 26, 44, 24, 4); g.fill();
    g.fillStyle = '#0e1219';
    U.roundRect(g, 184, 14, 28, 16, 4); g.fill();
    g.fillStyle = 'rgba(255,255,255,.22)';
    for (let x = 26; x < W - 20; x += 76) { g.beginPath(); g.arc(x, 44, 3, 0, TAU); g.fill(); }
  }

  /* ---- локальное лицо ---- */
  drawFace(g, t) {
    if (this.state === 'melt') {
      const p = this.melt;
      const gl = g.createRadialGradient(220, 200, 6, 220, 200, 150);
      gl.addColorStop(0, `rgba(255,160,50,${.5 + Math.sin(t * 14) * .12})`);
      gl.addColorStop(.4, `rgba(255,90,20,${.3 * p})`);
      gl.addColorStop(1, 'rgba(255,60,0,0)');
      g.fillStyle = gl;
      g.beginPath(); g.ellipse(220, 200, 150, 66, 0, 0, TAU); g.fill();
      g.fillStyle = `rgba(255,210,110,${.7 + Math.sin(t * 20) * .3})`;
      g.fillRect(130, 236, 186, 4);
      g.fillRect(150, 172, 146, 3);
    }
    const gauge = (this.state === 'melt') ? this.melt
      : (this.state === 'done' || this.state === 'rise') ? 1 : 0;
    if (gauge > 0) {
      const gg = g.createLinearGradient(0, 226, 0, 100);
      gg.addColorStop(0, '#ffd23a');
      gg.addColorStop(.6, '#ff7a1a');
      gg.addColorStop(1, '#ff3d1a');
      g.fillStyle = gg;
      const gh = 122 * gauge;
      g.fillRect(442, 224 - gh, 26, gh);
      g.fillStyle = 'rgba(255,255,255,.5)';
      g.fillRect(442, 224 - gh, 26, 2);
      if (gauge > .85 && Math.sin(t * 12) > 0) {
        g.fillStyle = 'rgba(255,60,40,.5)';
        g.fillRect(442, 100, 26, 6);
      }
    }
    drawLamp(g, 496, 73, 7, '#ffb43a', this.state !== 'idle', false, t);
    drawLamp(g, 518, 73, 7, '#59d97a', this.state === 'done', this.state === 'done', t);
    drawLamp(g, 540, 73, 7, '#ff5a4a', this.shake > 0, true, t);
    drawLamp(g, 562, 73, 7, '#54a8ff', !!this.mold.item && this.state === 'idle', false, t);

    let lines, col = '#7dff9b';
    switch (this.state) {
      case 'idle':
        lines = this.mold.item
          ? ['ЗАГРУЗКА: ' + (this.mold.item.type === 'ore' ? 'РУДА' : 'ПОЛИМЕР'), 'ПОТЯНИТЕ РЫЧАГ ▼']
          : ['ФОРМА ПУСТА', 'ОЖИДАНИЕ СЫРЬЯ'];
        break;
      case 'press': lines = ['ГИДРАВЛИКА...', 'ПЛОТНОЕ ПРИЖАТИЕ']; col = '#ffd23a'; break;
      case 'melt': lines = ['ПЛАВКА ' + Math.round(this.melt * 100) + '%', 'T ' + (640 + this.melt * 810 | 0) + '°C']; col = '#ff9a3a'; break;
      case 'rise': lines = ['ЗАВЕРШЕНИЕ...', 'ОХЛАЖДЕНИЕ ФОРМЫ']; col = '#ffd23a'; break;
      case 'done':
        lines = this.game.upgrades.autoMelt
          ? ['ДЕТАЛЬ ГОТОВА', 'АВТО-ВЫБРОС...']
          : ['ДЕТАЛЬ ГОТОВА', 'ВЫНИМИТЕ ИЗ ФОРМЫ'];
        break;
    }
    drawLCD(g, 434, 241, 186, 34, lines, { color: col, flicker: true, font: 'bold 9px', lh: 11 });
  }

  /* ---- мировые подсказки ---- */
  drawHints(g, t) {
    const s = this.game;
    this.mold.drawHint(g, t, s.grabbed);
    if (s.grabbed && this.mold.canAccept(s.grabbed)) {
      drawSlotArrow(g, s.grabbed, this.mold, t);
    }
  }

  /* ---- локальный оверлей ---- */
  drawOverlayFace(g, t) {
    const a = this.lever.value;
    const px = this.pivot.x, py = this.pivot.y;
    const hx = px + Math.cos(a) * this.leverLen;
    const hy = py + Math.sin(a) * this.leverLen;
    g.save();
    g.fillStyle = '#171c26';
    g.beginPath(); g.arc(px, py, 17, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.15)'; g.lineWidth = 2;
    g.beginPath(); g.arc(px, py, 17, 0, TAU); g.stroke();
    const rodG = g.createLinearGradient(px, py, hx, hy);
    rodG.addColorStop(0, '#8b95a5');
    rodG.addColorStop(1, '#5b6472');
    g.strokeStyle = rodG;
    g.lineWidth = 13;
    g.lineCap = 'round';
    g.beginPath(); g.moveTo(px, py); g.lineTo(hx, hy); g.stroke();
    g.strokeStyle = 'rgba(0,0,0,.4)';
    g.lineWidth = 3;
    g.beginPath(); g.moveTo(px, py); g.lineTo(hx, hy); g.stroke();
    const hg = g.createRadialGradient(hx - 5, hy - 5, 2, hx, hy, 20);
    hg.addColorStop(0, '#e05545');
    hg.addColorStop(.5, '#b83528');
    hg.addColorStop(1, '#7c1f16');
    g.fillStyle = hg;
    g.beginPath(); g.arc(hx, hy, 17, 0, TAU); g.fill();
    g.strokeStyle = '#4a130d'; g.lineWidth = 3;
    g.beginPath(); g.arc(hx, hy, 17, 0, TAU); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.4)';
    g.beginPath(); g.arc(hx - 5, hy - 6, 5, 0, TAU); g.fill();
    if (this.state === 'idle' && this.mold.item) {
      g.strokeStyle = `rgba(255,220,120,${.5 + Math.sin(t * 5) * .35})`;
      g.lineWidth = 3;
      g.beginPath(); g.arc(hx, hy, 23, 0, TAU); g.stroke();
    }
    g.restore();

    if (this.ramT > 0.001) {
      const ry = 118 + this.ramT * 66;
      g.save();
      g.fillStyle = '#39414f';
      g.fillRect(226, 58, 20, ry - 58);
      const ramG = g.createLinearGradient(0, ry, 0, ry + 56);
      ramG.addColorStop(0, '#6d7787');
      ramG.addColorStop(.25, '#4c5565');
      ramG.addColorStop(1, '#333b49');
      g.fillStyle = ramG;
      U.roundRect(g, 158, ry, 194, 56, 5); g.fill();
      g.strokeStyle = '#141923'; g.lineWidth = 3;
      U.roundRect(g, 158, ry, 194, 56, 5); g.stroke();
      hazardStrip(g, 164, ry + 6, 182, 12);
      g.fillStyle = 'rgba(255,255,255,.22)';
      g.fillRect(162, ry + 3, 186, 4);
      if (this.state === 'melt') {
        g.fillStyle = `rgba(255,140,40,${.5 + Math.sin(t * 16) * .3})`;
        g.fillRect(160, ry + 52, 190, 5);
      }
      g.restore();
    }
  }

  leverHandle() {
    const a = this.lever.value;
    return {
      x: this.pivot.x + Math.cos(a) * this.leverLen,
      y: this.pivot.y + Math.sin(a) * this.leverLen
    };
  }

  update(dt) {
    this.shake = Math.max(0, this.shake - dt);
    /* деталь вынули вручную — возвращаемся в ожидание */
    if (this.state === 'done' && !this.mold.item) {
      this.state = 'idle';
      this.melt = 0;
    }
    this.lever.set(this.leverTarget);
    this.lever.update(dt);

    switch (this.state) {
      case 'idle':
        this.ramT += (0 - this.ramT) * Math.min(1, dt * 8);
        break;
      case 'press': {
        this.phaseT += dt;
        this.ramT = U.easeInOutCubic(U.clamp(this.phaseT / 0.7, 0, 1));
        if (this.phaseT >= 0.7) {
          this.state = 'melt'; this.phaseT = 0;
          this.game.sound.furnace(true);
        }
        break;
      }
      case 'melt': {
        this.phaseT += dt;
        const dur = this.game.upgrades.autoMelt ? 2.1 : 4.3;
        this.melt = U.clamp(this.phaseT / dur, 0, 1);
        if (Math.random() < .5) {
          this.game.particles.sparks(
            430 + Math.random() * 190, 545 + Math.random() * 26,
            1, -Math.PI / 2 + U.rnd(-.8, .8), 90);
        }
        if (this.melt >= 1) {
          this.state = 'rise'; this.phaseT = 0;
          this.game.sound.furnace(false);
          this.game.sound.hydraulic(false);
          this._transform();
        }
        break;
      }
      case 'rise': {
        this.phaseT += dt;
        this.ramT = 1 - U.easeInOutCubic(U.clamp(this.phaseT / 0.65, 0, 1));
        if (this.phaseT >= 0.65) {
          this.ramT = 0;
          this.state = 'done'; this.phaseT = 0; this.ejectT = 0;
          this.game.sound.beep(1046, .1, .18);
          this.game.sound.steam(.4, .3);
          this.game.particles.steam(520, 530, 6, 60);
        }
        break;
      }
      case 'done':
        this.ramT = Math.max(0, this.ramT - dt * 4);
        if (this.game.upgrades.autoMelt && this.mold.item) {
          this.ejectT += dt;
          if (this.ejectT > .45) this.eject();
        }
        break;
    }
  }

  _transform() {
    const it = this.mold.item;
    if (!it) return;
    it.type = it.type === 'ore' ? 'plate' : 'housing';
    const T = ITEM_TYPES[it.type];
    it.w = T.w; it.h = T.h; it.mass = T.mass; it.mat = T.mat; it.label = T.label;
    it.flash = 1;
    it.angle = 0;
    this.game.particles.sparks(520, 555, 14, -Math.PI / 2, 260);
    this.game.particles.dust(520, 600, 6);
  }

  eject() {
    const it = this.mold.item;
    if (!it) return;
    this.mold.item = null;
    it.lodged = null;
    /* на полку авто-выброса (мир 616) */
    it.x = 580; it.y = 616 - it.h / 2 - 2;
    it.vx = 40; it.vy = 30;
    it.flash = .8;
    this.state = 'idle';
    this.melt = 0;
    this.game.sound.steam(.25, .25);
    this.game.sound.thud(it.mat, .7);
    this.game.particles.steam(560, 600, 3, 30);
  }

  pointerDown(p) {
    if (this.state !== 'idle' && this.state !== 'done') return false;
    const h = this.leverHandle();
    const wp = { x: this.x + h.x, y: this.y + h.y };
    if (U.dist2(p.x, p.y, wp.x, wp.y) < 36 * 36) {
      this.leverDrag = true;
      this.game.sound.click(1.2);
      return true;
    }
    return false;
  }
  pointerMove(p) {
    if (!this.leverDrag) return false;
    const a = Math.atan2(p.y - (this.y + this.pivot.y), p.x - (this.x + this.pivot.x));
    this.leverTarget = U.clamp(a, -1.45, 1.28);
    return true;
  }
  pointerUp() {
    if (!this.leverDrag) return false;
    this.leverDrag = false;
    if (this.leverTarget > 0.5) {
      if (this.state === 'idle' && this.mold.item) {
        this.state = 'press'; this.phaseT = 0;
        this.game.sound.hydraulic(true);
        this.game.sound.click(.7);
      } else if (this.state === 'idle') {
        this.game.sound.errorBurst();
        this.shake = .5;
      }
    }
    this.leverTarget = -1.35;
    return true;
  }
  pointerCancel() { this.leverDrag = false; this.leverTarget = -1.35; }
}

/* ============================================================
   СТАНОК №2 · ГЕОМЕТРИЧЕСКИЙ ЛАЗЕРНЫЙ ОГРАНЩИК ФИГУ
   ============================================================ */
class Faceter extends Machine {
  constructor(game) {
    super(game, 960, 372, 620, 292, 'ОГРАНЩИК', '№2');
    /* контур октаэдра — МИРОВЫЕ координаты */
    this.path = [
      { x: 1195, y: 420 }, { x: 1330, y: 506 },
      { x: 1195, y: 592 }, { x: 1060, y: 506 }
    ];
    this.cut = { s: 0, stress: 0, held: false, headX: 1195, headY: 420, speed: 0, proj: null };
    this.pathLen = 0;
    this.segLen = [];
    for (let i = 0; i < 4; i++) {
      const a = this.path[i], b = this.path[(i + 1) % 4];
      const L = U.dist(a.x, a.y, b.x, b.y);
      this.segLen.push(L);
      this.pathLen += L;
    }
    this.maxSpeed = 470;
    this.clamp = new Slot({
      id: 'clamp', machine: this,
      x: 1150, y: 462, w: 90, h: 88,
      accepts: ['crystal_raw', 'crystal_cut'],
      anchor: { x: 1195, y: 506 },
      label: 'ЗАЖИМ'
    });
    this.slots = [this.clamp];
    this.doneFlash = 0;
    this.lastBad = false;
  }

  pointAt(s) {
    s = U.clamp(s, 0, this.pathLen);
    let acc = 0;
    for (let i = 0; i < 4; i++) {
      if (s <= acc + this.segLen[i]) {
        const a = this.path[i], b = this.path[(i + 1) % 4];
        const tt = (s - acc) / (this.segLen[i] || 1);
        return { x: U.lerp(a.x, b.x, tt), y: U.lerp(a.y, b.y, tt) };
      }
      acc += this.segLen[i];
    }
    return { x: this.path[0].x, y: this.path[0].y };
  }
  project(px, py) {
    let best = null, acc = 0;
    for (let i = 0; i < 4; i++) {
      const a = this.path[i], b = this.path[(i + 1) % 4];
      const pr = U.projectOnSeg(px, py, a.x, a.y, b.x, b.y);
      const u = acc + pr.t * this.segLen[i];
      if (!best || pr.d < best.d) best = { d: pr.d, u };
      acc += this.segLen[i];
    }
    return best;
  }

  drawStatic(g) {
    const W = this.w, H = this.h;
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#343d4b');
    bg.addColorStop(.5, '#28303d');
    bg.addColorStop(1, '#1c222d');
    g.fillStyle = bg;
    U.roundRect(g, 4, 34, W - 8, H - 34, 8); g.fill();
    g.strokeStyle = '#12161f'; g.lineWidth = 3;
    U.roundRect(g, 4, 34, W - 8, H - 34, 8); g.stroke();

    /* рабочее поле (лок) */
    const bed = g.createLinearGradient(0, 40, 0, 240);
    bed.addColorStop(0, '#1c2431');
    bed.addColorStop(1, '#121722');
    g.fillStyle = bed;
    U.roundRect(g, 34, 42, 400, 196, 6); g.fill();
    g.strokeStyle = '#0b0e15'; g.lineWidth = 2.5;
    U.roundRect(g, 34, 42, 400, 196, 6); g.stroke();
    g.strokeStyle = 'rgba(90,140,190,.14)';
    g.lineWidth = 1;
    for (let x = 50; x < 430; x += 24) {
      g.beginPath(); g.moveTo(x, 48); g.lineTo(x, 232); g.stroke();
    }
    for (let y = 54; y < 232; y += 24) {
      g.beginPath(); g.moveTo(40, y); g.lineTo(428, y); g.stroke();
    }
    /* портальная направляющая */
    g.fillStyle = '#3d4657';
    U.roundRect(g, 60, 44, 348, 14, 4); g.fill();
    g.fillStyle = 'rgba(255,255,255,.2)';
    g.fillRect(64, 46, 340, 3);
    g.fillStyle = '#171c26';
    for (let x = 70; x < 400; x += 46) g.fillRect(x, 44, 6, 14);
    /* губки зажима (лок: мир 1195 → 235) */
    const clampG = g.createLinearGradient(0, 0, 0, 40);
    clampG.addColorStop(0, '#727d8f');
    clampG.addColorStop(1, '#454e5e');
    g.fillStyle = clampG;
    U.roundRect(g, 212, 96, 46, 16, 3); g.fill();
    U.roundRect(g, 212, 176, 46, 16, 3); g.fill();
    g.strokeStyle = '#141923'; g.lineWidth = 2;
    U.roundRect(g, 212, 96, 46, 16, 3); g.stroke();
    U.roundRect(g, 212, 176, 46, 16, 3); g.stroke();
    /* пульт */
    g.fillStyle = '#2b3341';
    U.roundRect(g, 448, 42, 158, 196, 7); g.fill();
    g.strokeStyle = '#141923'; g.lineWidth = 2.5;
    U.roundRect(g, 448, 42, 158, 196, 7); g.stroke();
    g.fillStyle = '#10141b';
    U.roundRect(g, 460, 92, 134, 30, 4); g.fill();
    U.roundRect(g, 460, 140, 134, 30, 4); g.fill();
    U.roundRect(g, 460, 186, 134, 44, 4); g.fill();
    g.fillStyle = '#8fa6c2';
    g.font = '8px "Courier New"';
    g.fillText('ПРОГРЕСС ОГРАНКИ', 462, 88);
    g.fillText('НАПРЯЖЕНИЕ КРИСТАЛЛА', 462, 136);
    const pl = g.createLinearGradient(0, H - 44, 0, H);
    pl.addColorStop(0, '#414a59');
    pl.addColorStop(1, '#232a36');
    g.fillStyle = pl;
    U.roundRect(g, 14, H - 44, W - 28, 38, 5); g.fill();
    hazardStrip(g, 18, H - 12, W - 36, 8);
    drawNamePlate(g, W, '№2 · ГЕОМЕТРИЧЕСКИЙ ОГРАНЩИК ФИГУ', 'ЛАЗЕР КВ-7');
    g.fillStyle = 'rgba(255,255,255,.22)';
    for (let x = 26; x < W - 20; x += 72) { g.beginPath(); g.arc(x, 44, 3, 0, TAU); g.fill(); }
  }

  drawFace(g, t) {
    const it = this.clamp.item;
    if (it && it.type === 'crystal_raw') {
      const pr = g.createLinearGradient(464, 0, 590, 0);
      pr.addColorStop(0, '#37d9c0');
      pr.addColorStop(1, '#7dff9b');
      g.fillStyle = pr;
      g.fillRect(464, 96, 126 * (this.cut.s / this.pathLen), 22);
      g.fillStyle = 'rgba(255,255,255,.35)';
      g.fillRect(464, 96, 126 * (this.cut.s / this.pathLen), 3);

      const st = this.cut.stress / 100;
      const sg = g.createLinearGradient(464, 0, 590, 0);
      sg.addColorStop(0, '#59d97a');
      sg.addColorStop(.55, '#ffd23a');
      sg.addColorStop(1, '#ff4a3a');
      g.fillStyle = '#06090e';
      g.fillRect(464, 144, 126, 22);
      g.fillStyle = sg;
      g.fillRect(464, 144, 126 * Math.min(1, st), 22);
      if (st > .7 && Math.sin(t * 14) > 0) {
        g.fillStyle = 'rgba(255,80,60,.4)';
        g.fillRect(464, 144, 126, 22);
      }
      g.fillStyle = 'rgba(0,0,0,.5)';
      for (let i = 1; i < 6; i++) g.fillRect(464 + i * 21, 144, 1.5, 22);
    }

    let lines, col = '#7dff9b';
    if (!it) { lines = ['ЗАЖИМ ПУСТ', 'ВСТАВЬТЕ КВАРЦ']; }
    else if (it.type === 'crystal_cut') {
      lines = it.defect
        ? [{ t: 'БРАК: ТРЕЩИНА', c: '#ff6a4a' }, 'ВЫБРОСЬТЕ В ШЛЮЗ']
        : ['ОГРАНКА ЗАВЕРШЕНА', 'СИЯЮЩИЙ ОКТАЭДР'];
      col = it.defect ? '#ff6a4a' : '#7dff9b';
    }
    else if (this.cut.stress > 60) {
      lines = [{ t: 'ПЕРЕГРУЗКА!', c: '#ff6a4a' }, 'ВЕДИТЕ МЕДЛЕННЕЕ'];
      col = '#ff6a4a';
    }
    else if (this.cut.s > 0) {
      lines = ['РЕЗКА ' + Math.round(this.cut.s / this.pathLen * 100) + '%', 'ВЕДИТЕ ПО КОНТУРУ'];
      col = '#7de8ff';
    }
    else lines = ['ГОТОВ К РЕЗКЕ', 'ВЕДИТЕ ЛАЗЕР ПО ЛИНИИ'];
    drawLCD(g, 464, 190, 126, 36, lines, { color: col, font: 'bold 10px', lh: 13, flicker: true });
  }

  drawHints(g, t) {
    const s = this.game;
    const it = this.clamp.item;

    if (it && it.type === 'crystal_raw') {
      g.save();
      if (this.cut.s < this.pathLen - 1) {
        g.strokeStyle = 'rgba(140,190,240,.55)';
        g.lineWidth = 2;
        g.setLineDash([8, 7]);
        g.lineDashOffset = -t * 20;
        g.beginPath();
        const start = this.cut.s;
        const p0 = this.pointAt(start);
        g.moveTo(p0.x, p0.y);
        for (let i = 1; i <= 4; i++) {
          const pt = this.pointAt(start + i * (this.pathLen / 4));
          g.lineTo(pt.x, pt.y);
        }
        g.stroke();
        g.setLineDash([]);
      }
      if (this.cut.s > 2) {
        g.strokeStyle = '#8ff7ff';
        g.lineWidth = 3.5;
        g.shadowColor = '#5fe0ff';
        g.shadowBlur = 10;
        g.beginPath();
        const steps = Math.max(2, Math.ceil(this.cut.s / 8));
        const pa = this.pointAt(0);
        g.moveTo(pa.x, pa.y);
        for (let i = 1; i <= steps; i++) {
          const pt = this.pointAt(this.cut.s * i / steps);
          g.lineTo(pt.x, pt.y);
        }
        g.stroke();
        g.shadowBlur = 0;
      }
      g.strokeStyle = 'rgba(160,235,255,.30)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(this.path[0].x, this.path[0].y);
      this.path.slice(1).forEach(p => g.lineTo(p.x, p.y));
      g.closePath(); g.stroke();
      g.beginPath();
      g.moveTo(this.path[3].x, this.path[3].y);
      g.lineTo(this.path[1].x, this.path[1].y);
      g.stroke();
      g.restore();

      if (this.cut.stress > 55) {
        g.save();
        g.fillStyle = `rgba(255,60,40,${.25 + Math.sin(t * 16) * .2})`;
        U.roundRect(g, 1030, 402, 150, 17, 3); g.fill();
        g.fillStyle = '#ffd0c0';
        g.font = 'bold 11px "Courier New"';
        g.textAlign = 'center';
        g.fillText('⚠ ВЫСОКАЯ СКОРОСТЬ', 1105, 414.5);
        g.restore();
        g.textAlign = 'left';
      }
    }

    this.clamp.drawHint(g, t, s.grabbed);
    if (s.grabbed && this.clamp.canAccept(s.grabbed)) {
      drawSlotArrow(g, s.grabbed, this.clamp, t, '#9fe8ff');
    }

    if (this.doneFlash > 0) {
      g.save();
      g.globalAlpha = this.doneFlash * .5;
      g.fillStyle = this.lastBad ? '#ff5a3a' : '#9ff7ff';
      U.roundRect(g, this.x + 40, this.y + 42, 388, 194, 6); g.fill();
      g.restore();
    }
  }

  drawOverlayWorld(g, t) {
    const it = this.clamp.item;
    if (it && it.type === 'crystal_raw' && (this.cut.held || this.cut.s > 0)) {
      const hp = this.pointAt(this.cut.s);
      this.cut.headX += (hp.x - this.cut.headX) * .4;
      this.cut.headY += (hp.y - this.cut.headY) * .4;
      const hx = this.cut.headX, hy = this.cut.headY;
      /* лок. порталь → мир: y + 372 */
      const railY = this.y + 44;

      g.save();
      g.fillStyle = '#57617a';
      U.roundRect(g, hx - 17, railY - 1, 34, 18, 3); g.fill();
      g.strokeStyle = '#141923'; g.lineWidth = 2;
      U.roundRect(g, hx - 17, railY - 1, 34, 18, 3); g.stroke();
      const eg = g.createLinearGradient(0, railY + 14, 0, railY + 42);
      eg.addColorStop(0, '#8b95a8');
      eg.addColorStop(1, '#4a5364');
      g.fillStyle = eg;
      U.roundRect(g, hx - 12, railY + 14, 24, 26, 4); g.fill();
      g.strokeStyle = '#141923'; g.lineWidth = 2;
      U.roundRect(g, hx - 12, railY + 14, 24, 26, 4); g.stroke();

      if (this.cut.held) {
        const bg2 = g.createLinearGradient(0, railY + 40, 0, hy);
        bg2.addColorStop(0, 'rgba(255,90,80,.95)');
        bg2.addColorStop(.5, 'rgba(255,160,90,.85)');
        bg2.addColorStop(1, 'rgba(255,240,200,.95)');
        g.strokeStyle = bg2;
        g.lineWidth = 4;
        g.shadowColor = '#ff7a4a';
        g.shadowBlur = 14;
        g.beginPath(); g.moveTo(hx, railY + 40); g.lineTo(hx, hy); g.stroke();
        g.shadowBlur = 0;
        g.fillStyle = '#fff4d0';
        g.beginPath(); g.arc(hx, hy, 4.5, 0, TAU); g.fill();
        g.fillStyle = 'rgba(255,200,110,.4)';
        g.beginPath(); g.arc(hx, hy, 13, 0, TAU); g.fill();
        if (Math.random() < .8) this.game.particles.sparks(hx, hy, 2, null, 150);
      } else {
        g.fillStyle = 'rgba(255,120,90,.35)';
        g.beginPath(); g.arc(hx, hy, 4, 0, TAU); g.fill();
      }
      g.restore();
    }
  }

  update(dt) {
    this.doneFlash = Math.max(0, this.doneFlash - dt * 2);
    const it = this.clamp.item;
    if (this.cut.held && it && it.type === 'crystal_raw') {
      const prev = this.cut.s;
      if (this.cut.proj && this.cut.proj.d < 74 &&
          this.cut.proj.u > this.cut.s - 70 && this.cut.proj.u < this.cut.s + 190) {
        const target = Math.max(prev, this.cut.proj.u - 6);
        this.cut.s += (target - this.cut.s) * Math.min(1, dt * 18);
      }
      const speed = Math.max(0, (this.cut.s - prev) / Math.max(dt, 1e-4));
      this.cut.speed = speed;
      if (speed > this.maxSpeed) {
        this.cut.stress = Math.min(140, this.cut.stress + (speed - this.maxSpeed) * dt * .34);
      }
      this.game.sound.laser(true, U.clamp(speed / this.maxSpeed, .1, 1));
      if (this.cut.stress > 40) {
        it.angle = Math.sin(performance.now() / 1000 * 55) * .035 * (this.cut.stress / 100);
      }
      if (this.cut.s >= this.pathLen - 1) this._resolve();
    } else {
      if (this.game.sound.loops['laser']) this.game.sound.laser(false);
      this.cut.speed = 0;
      if (!this.cut.held && this.cut.stress > 0) {
        this.cut.stress = Math.max(0, this.cut.stress - dt * 6);
      }
    }
  }

  _resolve() {
    const it = this.clamp.item;
    if (!it) return;
    this.cut.held = false;
    this.game.sound.laser(false);
    const bad = this.cut.stress >= 100;
    it.type = 'crystal_cut';
    it.defect = bad;
    const T = ITEM_TYPES.crystal_cut;
    it.w = T.w; it.h = T.h; it.mass = T.mass; it.mat = T.mat; it.label = T.label;
    it.flash = 1;
    this.doneFlash = 1;
    this.lastBad = bad;
    this.cut.s = 0; this.cut.stress = 0; this.cut.proj = null;
    if (bad) {
      this.game.sound.crack();
      this.game.particles.sparks(1195, 506, 16, null, 240);
      this.game.toast('КРИСТАЛЛ ТРЕСНУЛ · БРАК', '#ff6a4a', 1195, 430);
    } else {
      this.game.sound.snap();
      this.game.sound.beep(1320, .12, .15, 'triangle');
      for (let i = 0; i < 10; i++) this.game.particles.glowMote(1195 + U.rnd(-30, 30), 506 + U.rnd(-30, 30), 185);
      this.game.toast('ОГРАНКА ИДЕАЛЬНА', '#9ff7ff', 1195, 430);
    }
  }

  pointerDown(p) {
    const it = this.clamp.item;
    if (!it || it.type !== 'crystal_raw') return false;
    if (this.cut.s >= this.pathLen - 1) return false;
    const pr = this.project(p.x, p.y);
    if (pr.d < 80 && pr.u > this.cut.s - 80 && pr.u < this.cut.s + 200) {
      this.cut.held = true;
      this.cut.proj = pr;
      this.game.sound.laserZap();
      return true;
    }
    return false;
  }
  pointerMove(p) {
    if (!this.cut.held) return false;
    this.cut.proj = this.project(p.x, p.y);
    return true;
  }
  pointerUp() {
    if (!this.cut.held) return false;
    this.cut.held = false;
    this.game.sound.laser(false);
    /* доводим рез, если пройдено ≥90% контура */
    if (this.cut.s >= this.pathLen * 0.9) this._resolve();
    return true;
  }
  pointerCancel() { this.cut.held = false; this.game.sound.laser(false); }
}

/* ============================================================
   ЗОНА №3 · МОНТАЖНЫЙ КОВРИК
   ============================================================ */
class AssemblyMat extends Machine {
  constructor(game) {
    super(game, 300, 726, 440, 320, 'КОВРИК', '№3');
    this.pouring = false;
    this.doneFlash = 0;
    const self = this;
    this.plateSlot = new Slot({
      id: 'plate', machine: this,
      x: 434, y: 822, w: 172, h: 96,
      accepts: ['plate'],
      anchor: { x: 520, y: 870 },
      label: 'ПОДЛОЖКА'
    });
    this.socket = new Slot({
      id: 'socket', machine: this,
      x: 466, y: 806, w: 108, h: 92,
      accepts: ['crystal_cut'],
      anchor: { x: 520, y: 856 },
      label: 'ПАЗ ЯДРА',
      show: () => !!self.plateSlot.item
    });
    this.slots = [this.plateSlot, this.socket];
  }

  drawStatic(g) {
    const W = this.w, H = this.h;
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#333b49');
    bg.addColorStop(1, '#1e242f');
    g.fillStyle = bg;
    U.roundRect(g, 4, 34, W - 8, H - 34, 8); g.fill();
    g.strokeStyle = '#12161f'; g.lineWidth = 3;
    U.roundRect(g, 4, 34, W - 8, H - 34, 8); g.stroke();
    const matG = g.createLinearGradient(0, 56, 0, 250);
    matG.addColorStop(0, '#2f7a4e');
    matG.addColorStop(1, '#22603d');
    g.fillStyle = matG;
    U.roundRect(g, 22, 56, 396, 194, 6); g.fill();
    g.strokeStyle = '#123c26'; g.lineWidth = 3;
    U.roundRect(g, 22, 56, 396, 194, 6); g.stroke();
    g.strokeStyle = 'rgba(180,255,210,.14)';
    g.lineWidth = 1;
    for (let x = 34; x < 412; x += 22) { g.beginPath(); g.moveTo(x, 62); g.lineTo(x, 244); g.stroke(); }
    for (let y = 66; y < 244; y += 22) { g.beginPath(); g.moveTo(28, y); g.lineTo(412, y); g.stroke(); }
    g.strokeStyle = 'rgba(200,255,220,.35)';
    g.lineWidth = 1.6;
    g.setLineDash([6, 5]);
    U.roundRect(g, 134, 96, 172, 96, 8); g.stroke();
    g.setLineDash([]);
    g.fillStyle = 'rgba(210,255,225,.5)';
    g.font = '9px "Courier New"';
    g.textAlign = 'center';
    g.fillText('ПОЗИЦИЯ А · ПЛАТА', 220, 88);
    g.textAlign = 'left';
    [[30, 64], [404, 64], [30, 242], [404, 242]].forEach(c => {
      g.fillStyle = '#1a4a30';
      g.beginPath(); g.arc(c[0], c[1], 6, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,255,255,.3)';
      g.beginPath(); g.arc(c[0] - 1.5, c[1] - 1.5, 2.4, 0, TAU); g.fill();
    });
    g.fillStyle = '#10141b';
    U.roundRect(g, 22, 258, 250, 50, 4); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = 1.5;
    U.roundRect(g, 22, 258, 250, 50, 4); g.stroke();
    g.fillStyle = '#0a0f14';
    U.roundRect(g, 286, 258, 132, 50, 4); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.14)';
    g.strokeRect(286.5, 258.5, 131, 49);
    drawNamePlate(g, W, '№3 · МОНТАЖНЫЙ КОВРИК', 'РУЧНАЯ СБОРКА');
    g.fillStyle = 'rgba(255,255,255,.22)';
    for (let x = 26; x < W - 20; x += 70) { g.beginPath(); g.arc(x, 44, 3, 0, TAU); g.fill(); }
  }

  drawFace(g, t) {
    const s = this.game;
    const plate = this.plateSlot.item;

    if (plate) {
      g.save();
      g.strokeStyle = 'rgba(140,255,190,.35)';
      g.lineWidth = 2;
      U.roundRect(g, 134, 96, 172, 96, 8); g.stroke();
      g.restore();
    }

    const gel = this.socket.gel;
    if (gel > 0) {
      const gg = g.createLinearGradient(292, 0, 408, 0);
      gg.addColorStop(0, '#1f9b52');
      gg.addColorStop(1, '#7dff9b');
      g.fillStyle = gg;
      g.fillRect(292, 266, 116 * gel, 34);
      g.fillStyle = 'rgba(255,255,255,.3)';
      g.fillRect(292, 266, 116 * gel, 4);
    }
    g.fillStyle = 'rgba(255,255,255,.5)';
    g.font = '9px "Courier New"';
    g.fillText('ЗАПРАВКА', 294, 288);

    let lines, col = '#7dff9b';
    const crys = this.socket.item;
    if (!plate && !crys && !s.grabbed) { lines = ['КОВРИК СВОБОДЕН', 'ПОЛОЖИТЕ ПЛАТУ']; }
    else if (s.grabbed && s.grabbed.type === 'ampoule') {
      lines = plate && crys ? ['НАВЕДИТЕ НА ЯДРО', 'ГЕЛЬ ЛЬЁТСЯ...'] : ['НУЖНА ПЛАТА + КРИСТАЛЛ'];
      col = '#7de8ff';
    }
    else if (plate && !crys) { lines = ['ПЛАТА УСТАНОВЛЕНА', 'ВСТАВЬТЕ КРИСТАЛЛ']; col = '#7de8ff'; }
    else if (plate && crys && gel < 1) { lines = ['КРИСТАЛЛ В ПАЗУ', 'ЗАПРАВЬТЕ ГЕЛОМ']; col = '#7de8ff'; }
    else if (gel >= 1) { lines = ['ЯДРО СОБРАНО', 'ВОЗЬМИТЕ С КОВРИКА']; }
    else lines = ['ОЖИДАНИЕ...'];
    drawLCD(g, 26, 262, 244, 42, lines, { color: col, font: 'bold 10px', lh: 13, flicker: true });

    if (this.doneFlash > 0) {
      g.save();
      g.globalAlpha = this.doneFlash * .45;
      g.fillStyle = '#9fffc4';
      U.roundRect(g, 22, 56, 396, 194, 6); g.fill();
      g.restore();
    }
  }

  drawHints(g, t) {
    const s = this.game;
    const plate = this.plateSlot.item;
    const crys = this.socket.item;

    if (plate && crys && s.grabbed && s.grabbed.type === 'ampoule' && s.grabbed.fill > 0) {
      const c = this.socket.center();
      g.save();
      const a = .4 + Math.sin(t * 6) * .25;
      g.strokeStyle = `rgba(110,255,160,${a})`;
      g.lineWidth = 3;
      g.setLineDash([9, 7]);
      g.lineDashOffset = -t * 30;
      g.beginPath(); g.arc(c.x, c.y, 64, 0, TAU); g.stroke();
      g.setLineDash([]);
      g.font = 'bold 12px "Courier New"';
      g.textAlign = 'center';
      g.fillStyle = `rgba(160,255,195,${a + .3})`;
      g.fillText('НАВЕДИТЕ АМПУЛУ', c.x, c.y - 74);
      g.restore();
      g.textAlign = 'left';
    }

    this.plateSlot.drawHint(g, t, s.grabbed);
    if (this.socket.visible()) this.socket.drawHint(g, t, s.grabbed);

    if (s.grabbed && this.plateSlot.canAccept(s.grabbed)) {
      drawSlotArrow(g, s.grabbed, this.plateSlot, t);
    } else if (s.grabbed && this.socket.canAccept(s.grabbed)) {
      drawSlotArrow(g, s.grabbed, this.socket, t, '#9fe8ff');
    }

    if (this.doneFlash > 0) {
      g.save();
      g.globalAlpha = this.doneFlash * .4;
      g.fillStyle = '#9fffc4';
      U.roundRect(g, this.x + 22, this.y + 56, 396, 194, 6); g.fill();
      g.restore();
    }
  }

  drawOverlayFace(g, t) {
    const gel = this.socket.gel;
    if (gel > 0 && gel < 1) {
      const c = { x: this.socket.center().x - this.x, y: this.socket.center().y - this.y };
      g.save();
      g.strokeStyle = 'rgba(0,0,0,.4)';
      g.lineWidth = 7;
      g.beginPath(); g.arc(c.x, c.y, 52, -Math.PI / 2, Math.PI * 1.5); g.stroke();
      g.strokeStyle = '#7dff9b';
      g.lineWidth = 5;
      g.beginPath(); g.arc(c.x, c.y, 52, -Math.PI / 2, -Math.PI / 2 + TAU * gel); g.stroke();
      g.restore();
    }
  }

  update(dt) {
    this.doneFlash = Math.max(0, this.doneFlash - dt * 2);
    const s = this.game;
    this.pouring = false;
    const amp = s.grabbed;
    if (amp && amp.type === 'ampoule' && amp.fill > 0 &&
        this.plateSlot.item && this.socket.item && this.socket.gel < 1) {
      const c = this.socket.center();
      if (U.dist(amp.x, amp.y + 20, c.x, c.y) < 115) {
        this.pouring = true;
        const remain = 1 - this.socket.gel;
        const take = Math.min(.5 * dt, amp.fill, remain);
        amp.fill = Math.max(0, amp.fill - take);
        this.socket.gel = Math.min(1, this.socket.gel + take);
        if (Math.random() < .25) s.sound.tick(true);
        /* порог ниже единицы — защита от плавающей точки */
        if (this.socket.gel >= 0.995 || (amp.fill <= 0.0001 && remain < 0.05)) this._assemble();
      }
    }
    if (this.pouring && amp) {
      const c = this.socket.center();
      s.particles.drip(amp.x + U.rnd(-4, 4), amp.y + amp.h * .4, 150);
      if (Math.random() < .5) s.particles.glowMote(c.x + U.rnd(-16, 16), c.y + U.rnd(-8, 8), 150);
    }
  }

  _assemble() {
    const s = this.game;
    const plate = this.plateSlot.item;
    if (!plate) return;
    /* ампула выработана полностью */
    if (s.grabbed && s.grabbed.type === 'ampoule') s.grabbed.fill = 0;
    this.plateSlot.item = null;
    this.socket.item = null;
    plate.dead = true;
    const core = new Item('core_raw', 520, 830);
    core.vy = -170; core.vx = 30;
    core.flash = 1;
    s.addItem(core);
    this.doneFlash = 1;
    s.sound.snap();
    s.sound.beep(880, .1, .16, 'triangle');
    s.sound.beep(1174, .14, .16, 'triangle');
    s.particles.glowMote(520, 856, 150);
    s.toast('ЯДРО СОБРАНО', '#9fffc4', 520, 800);
    this.socket.gel = 0;
  }
}

/* ============================================================
   СТАНОК №4 · РЕЗОНАНСНЫЙ КАЛИБРАТОР
   ============================================================ */
class Calibrator extends Machine {
  constructor(game) {
    super(game, 760, 726, 420, 320, 'КАЛИБРАТОР', '№4');
    this.freq = 0.42;
    this.phase = 0.1;
    this.knobDrag = null;
    this.lastKnobAngle = 0;
    this.state = 'empty';
    this.burnTimer = 0;
    this.burnFx = 0;
    this.shake = 0;
    this.lockAnim = 0;
    this.fixPressed = 0;
    /* локальные контролы */
    this.freqKnob = { x: 198, y: 272, r: 36 };
    this.phaseKnob = { x: 294, y: 272, r: 36 };
    this.fixBtn = { x: 338, y: 240, w: 64, h: 64 };
    this.coreSlot = new Slot({
      id: 'core', machine: this,
      x: 772, y: 800, w: 132, h: 106,
      accepts: ['core_raw', 'core_cal'],
      anchor: { x: 838, y: 856 },
      label: 'ПОСТАВКА ЯДРА'
    });
    this.slots = [this.coreSlot];
  }
  greenW() { return this.game.upgrades.stabilizer ? 0.19 : 0.10; }
  quality() {
    const w = this.greenW();
    const fe = U.clamp(Math.abs(this.freq - 0.5) / w, 0, 1);
    const pe = U.clamp(Math.abs(U.angDiff(0, this.phase * TAU)) / Math.PI, 0, 1);
    return U.clamp(1 - fe * 0.52 - pe * 0.5, 0, 1);
  }
  inRed() { return this.freq >= 0.86; }

  drawStatic(g) {
    const W = this.w, H = this.h;
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#333b49');
    bg.addColorStop(1, '#1d232f');
    g.fillStyle = bg;
    U.roundRect(g, 4, 34, W - 8, H - 34, 8); g.fill();
    g.strokeStyle = '#12161f'; g.lineWidth = 3;
    U.roundRect(g, 4, 34, W - 8, H - 34, 8); g.stroke();
    g.fillStyle = '#171d28';
    U.roundRect(g, 20, 60, 152, 150, 6); g.fill();
    g.strokeStyle = '#0b0e15'; g.lineWidth = 2.5;
    U.roundRect(g, 20, 60, 152, 150, 6); g.stroke();
    g.fillStyle = '#171d28';
    U.roundRect(g, 150, 40, 254, 176, 8); g.fill();
    g.strokeStyle = '#0b0e15'; g.lineWidth = 3;
    U.roundRect(g, 150, 40, 254, 176, 8); g.stroke();
    const scr = g.createRadialGradient(277, 120, 20, 277, 128, 150);
    scr.addColorStop(0, '#0c2415');
    scr.addColorStop(1, '#050d08');
    g.fillStyle = scr;
    U.roundRect(g, 160, 50, 234, 156, 12); g.fill();
    g.fillStyle = '#2b3341';
    U.roundRect(g, 150, 232, 254, 84, 7); g.fill();
    g.strokeStyle = '#141923'; g.lineWidth = 2.5;
    U.roundRect(g, 150, 232, 254, 84, 7); g.stroke();
    g.fillStyle = '#10141b';
    U.roundRect(g, 14, 218, 164, 92, 4); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 1.5;
    U.roundRect(g, 14, 218, 164, 92, 4); g.stroke();
    drawNamePlate(g, W, '№4 · РЕЗОНАНСНЫЙ КАЛИБРАТОР', 'ОСТ-1995');
    g.fillStyle = '#0d1118';
    g.beginPath(); g.arc(392, 30, 12, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,.22)';
    for (let x = 26; x < W - 60; x += 66) { g.beginPath(); g.arc(x, 44, 3, 0, TAU); g.fill(); }
  }

  drawFace(g, t) {
    const core = this.coreSlot.item;
    const sx = 160, sy = 50, sw = 234, sh = 156;
    g.save();
    U.roundRect(g, sx, sy, sw, sh, 12);
    g.clip();
    g.fillStyle = '#04120a';
    g.fillRect(sx, sy, sw, sh);
    g.strokeStyle = 'rgba(80,220,130,.16)';
    g.lineWidth = 1;
    for (let i = 1; i < 8; i++) {
      g.beginPath(); g.moveTo(sx + i * sw / 8, sy); g.lineTo(sx + i * sw / 8, sy + sh); g.stroke();
    }
    for (let i = 1; i < 6; i++) {
      g.beginPath(); g.moveTo(sx, sy + i * sh / 6); g.lineTo(sx + sw, sy + i * sh / 6); g.stroke();
    }
    g.strokeStyle = 'rgba(120,255,170,.3)';
    g.beginPath();
    g.moveTo(sx, sy + sh / 2); g.lineTo(sx + sw, sy + sh / 2);
    g.moveTo(sx + sw / 2, sy); g.lineTo(sx + sw / 2, sy + sh);
    g.stroke();

    const drawWave = (cycles, phase, color, lw, glow) => {
      g.strokeStyle = color;
      g.lineWidth = lw;
      if (glow) { g.shadowColor = color; g.shadowBlur = glow; }
      g.beginPath();
      for (let i = 0; i <= sw; i += 2) {
        const yy = sy + sh / 2 - Math.sin((i / sw) * cycles * TAU + phase) * (sh * .3);
        i === 0 ? g.moveTo(sx + i, yy) : g.lineTo(sx + i, yy);
      }
      g.stroke();
      g.shadowBlur = 0;
    };

    if (core) {
      const q = this.quality();
      drawWave(3, 0, 'rgba(90,200,120,.75)', 2, 0);
      const cycles = 2 + this.freq * 6;
      const phase = this.phase * TAU;
      const locked = this.lockAnim > 0;
      drawWave(cycles, phase, locked ? '#eafff2' : '#6dff9b', locked ? 3 : 2.4, locked ? 14 : 7);
      if (q > .62) {
        g.fillStyle = `rgba(140,255,190,${(q - .62) * .3})`;
        g.fillRect(sx, sy, sw, sh);
      }
      if (this.inRed() && core.type === 'core_raw') {
        g.fillStyle = `rgba(255,40,30,${.14 + Math.sin(t * 18) * .1})`;
        g.fillRect(sx, sy, sw, sh);
        g.fillStyle = '#ff5a4a';
        g.font = 'bold 15px "Courier New"';
        g.textAlign = 'center';
        g.fillText('РЕЗОНАНС-95', sx + sw / 2, sy + 30);
        g.textAlign = 'left';
      }
      g.fillStyle = 'rgba(0,0,0,.6)';
      g.fillRect(sx + 8, sy + sh - 20, sw - 16, 12);
      const qg = g.createLinearGradient(sx, 0, sx + sw, 0);
      qg.addColorStop(0, '#ff4a3a');
      qg.addColorStop(.55, '#ffd23a');
      qg.addColorStop(.72, '#59d97a');
      qg.addColorStop(1, '#59d97a');
      g.fillStyle = qg;
      g.globalAlpha = .5;
      g.fillRect(sx + 8, sy + sh - 20, sw - 16, 12);
      g.globalAlpha = 1;
      g.fillStyle = '#eafff2';
      g.fillRect(sx + 8 + (sw - 16) * q - 1.5, sy + sh - 24, 3, 20);
      g.fillStyle = '#9fd8b4';
      g.font = '8px "Courier New"';
      g.fillText('НАЛОЖЕНИЕ ' + Math.round(q * 100) + '%', sx + 10, sy + sh - 24);
    } else {
      g.fillStyle = 'rgba(120,220,160,.4)';
      g.font = '11px "Courier New"';
      g.textAlign = 'center';
      g.fillText('— НЕТ СИГНАЛА —', sx + sw / 2, sy + sh / 2 - 6);
      g.font = '9px "Courier New"';
      g.fillText('ВСТАВЬТЕ ЯДРО В ПОСТАВКУ', sx + sw / 2, sy + sh / 2 + 14);
      g.textAlign = 'left';
    }
    g.fillStyle = 'rgba(255,255,255,.035)';
    for (let yy = sy; yy < sy + sh; yy += 3) g.fillRect(sx, yy, sw, 1);
    const vg = g.createRadialGradient(sx + sw / 2, sy + sh / 2, sh * .3, sx + sw / 2, sy + sh / 2, sh * .8);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,.55)');
    g.fillStyle = vg;
    g.fillRect(sx, sy, sw, sh);
    g.fillStyle = 'rgba(200,255,220,.05)';
    g.beginPath();
    g.moveTo(sx + 14, sy + sh); g.lineTo(sx + 90, sy); g.lineTo(sx + 130, sy); g.lineTo(sx + 54, sy + sh);
    g.closePath(); g.fill();
    g.restore();

    drawLamp(g, 392, 30, 9, '#ff4a3a', this.inRed() && !!core, true, t);
    drawLamp(g, 364, 30, 7, '#59d97a', this.state === 'fixed', false, t);

    let lines, col = '#7dff9b';
    if (!core) { lines = ['ПОСТАВКА ПУСТА', 'ЖДУ ЯДРО']; }
    else if (core.type === 'core_cal') {
      lines = core.defect
        ? [{ t: 'ЯДРО СГОРЕЛО!', c: '#ff5a4a' }, 'БРАК · ОТПРАВЬТЕ']
        : ['КАЛИБРОВАНО ✓', 'ВЫНИМИТЕ ЯДРО'];
      col = core.defect ? '#ff5a4a' : '#7dff9b';
    }
    else if (this.inRed()) {
      lines = [{ t: '⚠ РЕЗОНАНС-95', c: '#ff5a4a' }, 'ВЫВЕДИТЕ ЧАСТОТУ!'];
      col = '#ff5a4a';
    }
    else if (this.quality() >= .62) { lines = ['СОВПАДЕНИЕ ' + Math.round(this.quality() * 100) + '%', 'НАЖМИТЕ ФИКСАЦИЮ']; }
    else { lines = ['НЕ СОВПАДЕНИЕ', 'КРУТИТЕ РУЧКИ']; col = '#ffd23a'; }
    drawLCD(g, 18, 222, 156, 84, lines, { color: col, font: 'bold 10px', lh: 15, flicker: true });
  }

  drawHints(g, t) {
    const s = this.game;
    this.coreSlot.drawHint(g, t, s.grabbed);
    if (s.grabbed && this.coreSlot.canAccept(s.grabbed)) {
      drawSlotArrow(g, s.grabbed, this.coreSlot, t);
    }
  }

  drawOverlayFace(g, t) {
    const drawKnob = (k, value, label, greenArc, redArc) => {
      g.save();
      g.strokeStyle = 'rgba(255,255,255,.22)';
      g.lineWidth = 3;
      g.beginPath(); g.arc(k.x, k.y, k.r + 9, Math.PI * .75, Math.PI * 2.25); g.stroke();
      if (greenArc) {
        const w = this.greenW();
        const a0 = Math.PI * .75 + (0.5 - w) * Math.PI * 1.5;
        const a1 = Math.PI * .75 + (0.5 + w) * Math.PI * 1.5;
        g.strokeStyle = '#3fd47a';
        g.lineWidth = 5;
        g.beginPath(); g.arc(k.x, k.y, k.r + 9, a0, a1); g.stroke();
      }
      if (redArc) {
        const a0 = Math.PI * .75 + 0.86 * Math.PI * 1.5;
        g.strokeStyle = '#ff4a3a';
        g.lineWidth = 5;
        g.beginPath(); g.arc(k.x, k.y, k.r + 9, a0, Math.PI * .75 + Math.PI * 1.5); g.stroke();
      }
      const kg = g.createRadialGradient(k.x - 10, k.y - 12, 3, k.x, k.y, k.r);
      kg.addColorStop(0, '#5b6575');
      kg.addColorStop(.6, '#3a4150');
      kg.addColorStop(1, '#232936');
      g.fillStyle = kg;
      g.beginPath(); g.arc(k.x, k.y, k.r, 0, TAU); g.fill();
      g.strokeStyle = '#141923'; g.lineWidth = 3;
      g.beginPath(); g.arc(k.x, k.y, k.r, 0, TAU); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.12)';
      g.lineWidth = 1.5;
      for (let i = 0; i < 16; i++) {
        const a = i / 16 * TAU;
        g.beginPath();
        g.moveTo(k.x + Math.cos(a) * (k.r - 6), k.y + Math.sin(a) * (k.r - 6));
        g.lineTo(k.x + Math.cos(a) * (k.r - 2), k.y + Math.sin(a) * (k.r - 2));
        g.stroke();
      }
      const ang = Math.PI * .75 + value * Math.PI * 1.5;
      g.strokeStyle = '#ffdf8a';
      g.lineWidth = 4;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(k.x + Math.cos(ang) * (k.r - 16), k.y + Math.sin(ang) * (k.r - 16));
      g.lineTo(k.x + Math.cos(ang) * (k.r - 4), k.y + Math.sin(ang) * (k.r - 4));
      g.stroke();
      g.fillStyle = 'rgba(255,255,255,.3)';
      g.beginPath(); g.arc(k.x - k.r * .3, k.y - k.r * .35, k.r * .28, 0, TAU); g.fill();
      g.fillStyle = '#9fb4cf';
      g.font = 'bold 9px "Courier New"';
      g.textAlign = 'center';
      g.fillText(label, k.x, k.y - k.r - 10);
      g.fillStyle = '#e8f2ff';
      g.font = 'bold 10px "Courier New"';
      g.fillText(value.toFixed(2), k.x, k.y + 4);
      g.restore();
      g.textAlign = 'left';
    };
    drawKnob(this.freqKnob, this.freq, 'ЧАСТОТА', true, true);
    drawKnob(this.phaseKnob, this.phase, 'ФАЗА', false, false);

    const core = this.coreSlot.item;
    const ready = core && core.type === 'core_raw' && this.quality() >= .62 && !this.inRed();
    drawButton(g, this.fixBtn, 'ФИКС.', {
      enabled: !!core && core.type === 'core_raw',
      hot: ready,
      pressed: this.fixPressed > 0
    });
    g.save();
    g.fillStyle = '#9fb4cf';
    g.font = 'bold 8px "Courier New"';
    g.textAlign = 'center';
    g.fillText('ФИКСАЦИЯ', this.fixBtn.x + this.fixBtn.w / 2, this.fixBtn.y + this.fixBtn.h + 12);
    g.restore();
    g.textAlign = 'left';

    if (this.burnFx > 0) {
      g.save();
      g.globalAlpha = Math.min(1, this.burnFx) * .5;
      g.fillStyle = '#ff3a20';
      U.roundRect(g, 20, 60, 152, 150, 6); g.fill();
      g.restore();
    }
  }

  update(dt) {
    const s = this.game;
    const core = this.coreSlot.item;
    this.fixPressed = Math.max(0, this.fixPressed - dt);
    this.lockAnim = Math.max(0, this.lockAnim - dt);
    this.burnFx = Math.max(0, this.burnFx - dt);
    this.shake = Math.max(0, this.shake - dt);

    if (!core) { this.state = 'empty'; this.burnTimer = 0; return; }
    if (core.type === 'core_cal') { this.state = 'fixed'; this.burnTimer = 0; return; }
    this.state = 'loaded';
    if (this.inRed()) {
      this.burnTimer += dt;
      if (this.burnTimer > 2.4) this._burn();
    } else this.burnTimer = 0;
  }

  _burn() {
    const s = this.game;
    const core = this.coreSlot.item;
    if (!core || core.type !== 'core_raw') return;
    core.type = 'core_cal';
    core.defect = true;
    const T = ITEM_TYPES.core_cal;
    core.w = T.w; core.h = T.h; core.mat = T.mat; core.label = T.label;
    core.flash = 1;
    this.burnTimer = 0;
    this.burnFx = 1.6;
    this.shake = .8;
    this.state = 'fixed';
    s.sound.alarm(1.1);
    s.toast('РЕЗОНАНС-95 · ЯДРО СГОРЕЛО', '#ff5a4a', 838, 780);
    for (let i = 0; i < 14; i++) s.particles.smoke(838 + U.rnd(-30, 30), 830 + U.rnd(-16, 16), 1, true);
  }

  pressFix() {
    const s = this.game;
    const core = this.coreSlot.item;
    this.fixPressed = .16;
    if (!core || core.type !== 'core_raw') { s.sound.errorBurst(); return; }
    if (this.inRed()) { this._burn(); return; }
    if (this.quality() < .62) {
      s.sound.errorBurst();
      this.shake = .4;
      s.toast('НЕ СОВПАДЕНИЕ ВОЛН', '#ffd23a', 838, 780);
      return;
    }
    core.type = 'core_cal';
    const T = ITEM_TYPES.core_cal;
    core.w = T.w; core.h = T.h; core.mat = T.mat; core.label = T.label;
    core.flash = 1;
    this.state = 'fixed';
    this.lockAnim = 1.2;
    s.sound.beep(660, .09, .18);
    s.sound.beep(880, .09, .18);
    s.sound.beep(1320, .16, .18);
    s.particles.glowMote(838, 856, 150);
    s.particles.glowMote(838, 856, 150);
    s.toast('ЯДРО КАЛИБРОВАНО', '#9fffc4', 838, 780);
  }

  pointerDown(p) {
    const lp = { x: p.x - this.x, y: p.y - this.y };
    if (U.pointInCircle(lp.x, lp.y, this.freqKnob.x, this.freqKnob.y, this.freqKnob.r + 14)) {
      this.knobDrag = 'freq';
      this.lastKnobAngle = Math.atan2(lp.y - this.freqKnob.y, lp.x - this.freqKnob.x);
      this.game.sound.click(1.4);
      return true;
    }
    if (U.pointInCircle(lp.x, lp.y, this.phaseKnob.x, this.phaseKnob.y, this.phaseKnob.r + 14)) {
      this.knobDrag = 'phase';
      this.lastKnobAngle = Math.atan2(lp.y - this.phaseKnob.y, lp.x - this.phaseKnob.x);
      this.game.sound.click(1.4);
      return true;
    }
    if (U.pointInRect(lp.x, lp.y, this.fixBtn)) {
      this.pressFix();
      return true;
    }
    return false;
  }
  pointerMove(p) {
    if (!this.knobDrag) return false;
    const k = this.knobDrag === 'freq' ? this.freqKnob : this.phaseKnob;
    const a = Math.atan2(p.y - (this.y + k.y), p.x - (this.x + k.x));
    const d = U.angDiff(this.lastKnobAngle, a);
    this.lastKnobAngle = a;
    const key = this.knobDrag;
    const before = key === 'freq' ? this.freq : this.phase;
    const v = U.clamp((key === 'freq' ? this.freq : this.phase) + d / (Math.PI * 1.6), 0, 1);
    if (key === 'freq') this.freq = v; else this.phase = v;
    const after = key === 'freq' ? this.freq : this.phase;
    if (Math.floor(before * 40) !== Math.floor(after * 40)) this.game.sound.tick(after > before);
    return true;
  }
  pointerUp() {
    if (!this.knobDrag) return false;
    this.knobDrag = null;
    return true;
  }
  pointerCancel() { this.knobDrag = null; }
}

/* ============================================================
   СТАНОК №5 · ВАКУУМНЫЙ ЗАПАЙЩИК И КЛЕЙМИТЕЛЬ
   ============================================================ */
class Sealer extends Machine {
  constructor(game) {
    super(game, 1200, 726, 380, 320, 'ЗАПАЙЩИК', '№5');
    this.state = 'idle';
    this.phaseT = 0;
    this.lidT = 0;
    this.btnPressed = 0;
    const self = this;
    this.coreSlot = new Slot({
      id: 'core', machine: this,
      x: 1262, y: 866, w: 130, h: 92,
      accepts: ['core_cal'],
      anchor: { x: 1327, y: 911 },
      label: 'ЯДРО'
    });
    this.housingSlot = new Slot({
      id: 'housing', machine: this,
      x: 1262, y: 780, w: 130, h: 84,
      accepts: ['housing'],
      anchor: (it) => ({ x: 1327, y: this.coreSlot.item ? 836 : 818 }),
      label: 'КОРПУС'
    });
    this.slots = [this.coreSlot, this.housingSlot];
    this.sealBtn = { x: 248, y: 250, w: 118, h: 56 };   // локальные
  }

  drawStatic(g) {
    const W = this.w, H = this.h;
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#333b49');
    bg.addColorStop(1, '#1d232f');
    g.fillStyle = bg;
    U.roundRect(g, 4, 34, W - 8, H - 34, 8); g.fill();
    g.strokeStyle = '#12161f'; g.lineWidth = 3;
    U.roundRect(g, 4, 34, W - 8, H - 34, 8); g.stroke();
    g.fillStyle = '#1a212c';
    U.roundRect(g, 24, 56, 214, 190, 7); g.fill();
    g.strokeStyle = '#0b0e15'; g.lineWidth = 3;
    U.roundRect(g, 24, 56, 214, 190, 7); g.stroke();
    const tray = g.createLinearGradient(0, 210, 0, 246);
    tray.addColorStop(0, '#4c5666');
    tray.addColorStop(1, '#333b49');
    g.fillStyle = tray;
    U.roundRect(g, 40, 210, 182, 34, 5); g.fill();
    g.strokeStyle = '#141923'; g.lineWidth = 2;
    U.roundRect(g, 40, 210, 182, 34, 5); g.stroke();
    g.fillStyle = '#525c6d';
    g.fillRect(30, 56, 12, 158);
    g.fillRect(220, 56, 12, 158);
    g.fillStyle = 'rgba(255,255,255,.2)';
    g.fillRect(32, 56, 3, 158);
    g.fillRect(222, 56, 3, 158);
    g.fillStyle = '#2b3341';
    U.roundRect(g, 248, 56, 118, 190, 7); g.fill();
    g.strokeStyle = '#141923'; g.lineWidth = 2.5;
    U.roundRect(g, 248, 56, 118, 190, 7); g.stroke();
    g.fillStyle = '#10141b';
    U.roundRect(g, 256, 148, 102, 90, 4); g.fill();
    g.fillStyle = '#0d1118';
    U.roundRect(g, 256, 66, 102, 34, 4); g.fill();
    /* рамка под кнопку */
    g.fillStyle = '#0d1118';
    U.roundRect(g, 244, 246, 126, 64, 6); g.fill();
    drawNamePlate(g, W, '№5 · ЗАПАЙЩИК И КЛЕЙМИТЕЛЬ', 'ВАК-77');
    g.fillStyle = '#1a202b';
    U.roundRect(g, 96, 40, 40, 20, 4); g.fill();
    g.fillStyle = 'rgba(255,255,255,.22)';
    for (let x = 26; x < W - 20; x += 64) { g.beginPath(); g.arc(x, 44, 3, 0, TAU); g.fill(); }
    const pl = g.createLinearGradient(0, H - 40, 0, H);
    pl.addColorStop(0, '#414a59');
    pl.addColorStop(1, '#232a36');
    g.fillStyle = pl;
    U.roundRect(g, 14, H - 40, W - 28, 34, 5); g.fill();
    hazardStrip(g, 18, H - 12, W - 36, 8);
  }

  drawFace(g, t) {
    const vac = this.state === 'idle' ? 0
      : (this.state === 'lid' ? this.lidT
      : (this.state === 'done' ? 1 : .95));
    g.fillStyle = '#1a3a24';
    U.roundRect(g, 262, 72, 90, 22, 3); g.fill();
    g.fillStyle = '#4dff8f';
    g.font = 'bold 9px "Courier New"';
    g.fillText('ВАКУУМ', 268, 86);
    g.fillStyle = '#4dff8f';
    g.fillRect(312, 76, 34 * vac, 14);
    if (vac > .95 && Math.sin(t * 8) > 0) {
      g.fillStyle = '#aaffc8';
      g.fillRect(312, 76, 34 * vac, 4);
    }

    let lines, col = '#7dff9b';
    const core = this.coreSlot.item, hous = this.housingSlot.item;
    switch (this.state) {
      case 'idle':
        if (!core) { lines = ['ПОЛОЖИТЕ ЯДРО', 'ЗАТЕМ КОРПУС']; }
        else if (!hous) { lines = ['ЯДРО ПРИНЯТО', 'НАКРОЙТЕ КОРПУСОМ']; col = '#7de8ff'; }
        else { lines = ['СБОРКА ПОЛНА', 'ЖМИТЕ ЗАПАЙКУ']; col = '#ffd23a'; }
        break;
      case 'lid': lines = ['ОПУСК КРЫШКИ...', 'ПЛОТНОСТЬ 99%']; col = '#ffd23a'; break;
      case 'engrave': lines = ['КЛЕЙМЕНИЕ...', 'ЛАЗЕР ФИГУ-ТЕХ']; col = '#ff9a3a'; break;
      case 'rise': lines = ['ВСТЫВКА ГОТОВА', 'ОТКРЫТИЕ...']; col = '#7de8ff'; break;
      case 'done': lines = ['МОДУЛЬ ГОТОВ', 'СНЯТЬ С ПОДДОНА']; break;
    }
    drawLCD(g, 260, 152, 98, 82, lines, { color: col, font: 'bold 10px', lh: 14, flicker: true });
  }

  drawHints(g, t) {
    const s = this.game;
    this.coreSlot.drawHint(g, t, s.grabbed);
    this.housingSlot.drawHint(g, t, s.grabbed);
    if (s.grabbed && this.coreSlot.canAccept(s.grabbed)) {
      drawSlotArrow(g, s.grabbed, this.coreSlot, t);
    } else if (s.grabbed && this.housingSlot.canAccept(s.grabbed)) {
      drawSlotArrow(g, s.grabbed, this.housingSlot, t, '#9fe8ff');
    }
  }

  drawOverlayFace(g, t) {
    /* шторка-крышка: выезжает сверху, накрывает ядро и корпус */
    const top = 40;
    const bottom = top + this.lidT * 204;
    if (this.lidT > 0.002) {
      const hgt = bottom - top;
      g.save();
      /* тело шторки с окном (evenodd) */
      g.beginPath();
      U.roundRect(g, 28, top, 206, hgt, 6);
      if (hgt > 46) {
        const wy = Math.max(top + 6, bottom - 152);
        const wh = Math.min(144, bottom - 10 - wy);
        if (wh > 8) U.roundRect(g, 54, wy, 154, wh, 5);
      }
      const lg = g.createLinearGradient(0, top, 0, bottom);
      lg.addColorStop(0, '#6d7787');
      lg.addColorStop(.35, '#4c5565');
      lg.addColorStop(1, '#333b49');
      g.fillStyle = lg;
      g.fill('evenodd');
      g.strokeStyle = '#141923'; g.lineWidth = 3;
      g.stroke();
      /* рёбра шторки */
      g.save();
      g.beginPath();
      U.roundRect(g, 28, top, 206, hgt, 6);
      g.clip();
      g.strokeStyle = 'rgba(0,0,0,.35)';
      g.lineWidth = 2;
      for (let yy = top + 8; yy < bottom; yy += 9) {
        g.beginPath(); g.moveTo(30, yy); g.lineTo(232, yy); g.stroke();
        g.strokeStyle = 'rgba(255,255,255,.10)';
        g.beginPath(); g.moveTo(30, yy + 2); g.lineTo(232, yy + 2); g.stroke();
        g.strokeStyle = 'rgba(0,0,0,.35)';
      }
      g.restore();
      /* кромка с опасной полосой */
      hazardStrip(g, 30, bottom - 12, 202, 9);
      g.fillStyle = 'rgba(255,255,255,.25)';
      g.fillRect(32, top + 2, 198, 3);
      /* направляющие заклёпки */
      g.fillStyle = 'rgba(255,255,255,.3)';
      [[36, top + 10], [226, top + 10], [36, bottom - 18], [226, bottom - 18]].forEach(p2 => {
        g.beginPath(); g.arc(p2[0], p2[1], 3, 0, TAU); g.fill();
      });
      /* свет из щели при гравировке */
      if (this.state === 'engrave') {
        g.fillStyle = `rgba(255,170,80,${.5 + Math.sin(t * 30) * .3})`;
        g.fillRect(54, bottom - 14, 154, 4);
      }
      g.restore();
    }

    /* гравировка — видна в окне шторки */
    if (this.state === 'engrave') {
      const p = U.clamp(this.phaseT / 1.1, 0, 1);
      const lx = 78 + p * 106;
      g.save();
      /* луч из верха окна к логотипу */
      const beam = g.createLinearGradient(lx, 92, lx, 140);
      beam.addColorStop(0, 'rgba(255,120,60,.9)');
      beam.addColorStop(1, 'rgba(255,240,190,.95)');
      g.strokeStyle = beam;
      g.lineWidth = 3;
      g.shadowColor = '#ff9a4a';
      g.shadowBlur = 12;
      g.beginPath(); g.moveTo(lx, 96); g.lineTo(lx, 140); g.stroke();
      g.shadowBlur = 0;
      g.font = 'bold 13px "Courier New"';
      g.textAlign = 'center';
      const txt = 'ФИГУ-ТЕХ';
      const cutW = g.measureText(txt).width;
      g.save();
      g.beginPath();
      g.rect(131 - cutW / 2, 124, cutW * p, 18);
      g.clip();
      g.fillStyle = '#ffb45a';
      g.shadowColor = '#ff7a2a';
      g.shadowBlur = 10;
      g.fillText(txt, 131, 138);
      g.restore();
      g.shadowBlur = 0;
      g.textAlign = 'left';
      if (Math.random() < .7) this.game.particles.sparks(this.x + lx, this.y + 142, 2, -Math.PI / 2, 130);
      if (Math.random() < .25) this.game.particles.smoke(this.x + lx, this.y + 130, 1, false);
      g.restore();
    }

    if (this.state === 'lid' && this.lidT > .85 && Math.random() < .4) {
      this.game.particles.steam(1327, 900, 2, 70);
    }
    if (this.state === 'rise' && Math.random() < .3) {
      this.game.particles.steam(1327, 880, 2, 60);
    }
  }

  update(dt) {
    this.btnPressed = Math.max(0, this.btnPressed - dt);
    const s = this.game;
    switch (this.state) {
      case 'idle': this.lidT += (0 - this.lidT) * Math.min(1, dt * 7); break;
      case 'lid': {
        this.phaseT += dt;
        this.lidT = U.easeInOutCubic(U.clamp(this.phaseT / .75, 0, 1));
        if (this.phaseT >= .75) {
          this.state = 'engrave'; this.phaseT = 0;
          s.sound.sealHiss();
          s.particles.steam(1327, 900, 8, 80);
          s.sound.laserZap();
        }
        break;
      }
      case 'engrave': {
        this.phaseT += dt;
        this.lidT = 1;
        if (this.phaseT >= 1.1) {
          this.state = 'rise'; this.phaseT = 0;
          s.sound.beep(1046, .1, .16);
        }
        break;
      }
      case 'rise': {
        this.phaseT += dt;
        this.lidT = 1 - U.easeInOutCubic(U.clamp(this.phaseT / .65, 0, 1));
        if (this.phaseT >= .65) {
          this.lidT = 0;
          this.state = 'done'; this.phaseT = 0;
          this._output();
        }
        break;
      }
      case 'done': break;
    }
  }

  _output() {
    const s = this.game;
    const core = this.coreSlot.item, hous = this.housingSlot.item;
    if (!core || !hous) { this.state = 'idle'; return; }
    const defect = core.defect || hous.defect;
    this.coreSlot.item = null;
    this.housingSlot.item = null;
    core.dead = true; hous.dead = true;
    const mod = new Item('module', 1327, 878);
    mod.defect = defect;
    mod.vy = -60; mod.vx = 8;
    mod.flash = 1;
    s.addItem(mod);
    this.state = 'idle';
    s.sound.steam(.4, .35);
    s.sound.beep(1174, .1, .15, 'triangle');
    s.toast(defect ? 'МОДУЛЬ С БРАКОМ' : 'МОДУЛЬ ЗАПЕЧАТАН', defect ? '#ff6a4a' : '#9fffc4', 1327, 840);
  }

  canSeal() {
    return this.state === 'idle' && this.coreSlot.item && this.housingSlot.item;
  }

  pointerDown(p) {
    const lp = { x: p.x - this.x, y: p.y - this.y };
    if (U.pointInRect(lp.x, lp.y, this.sealBtn)) {
      this.btnPressed = .15;
      const s = this.game;
      if (this.canSeal()) {
        this.state = 'lid';
        this.phaseT = 0;
        s.sound.click(.8);
        s.sound.hydraulic(true);
      } else {
        s.sound.errorBurst();
        if (this.state === 'idle') {
          if (!this.coreSlot.item) s.toast('НУЖНО ЯДРО', '#ffd23a', 1327, 770);
          else if (!this.housingSlot.item) s.toast('НУЖЕН КОРПУС', '#ffd23a', 1327, 770);
        }
      }
      return true;
    }
    return false;
  }
  pointerMove() { return false; }
  pointerUp() { return false; }
  pointerCancel() {}
}
