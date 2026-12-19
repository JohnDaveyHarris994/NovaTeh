/* ============================================================
   ORBITA-7 · background.js — космос, Земля, интерьер станции
   ============================================================ */
'use strict';

const WINDOW_RECT = { x: 286, y: 64, w: 1074, h: 280 };   // бронестекло (внешний)
const GLASS_RECT  = { x: 302, y: 78, w: 1042, h: 252 };   // стекло
const EARTH = { cx: 806, cy: 204, r: 122 };

class Background {
  constructor(W, H) {
    this.W = W; this.H = H;
    this.t = 0;
    this.earthScroll = 0;
    this.vhsY = -10;
    this.vhsTimer = 2.5;

    this.stars = this._mk(W, H);
    this._buildStars();

    this.earthTex = this._mk(1024, 512);
    this.cloudTex = this._mk(1024, 512);
    this.lightsTex = this._mk(1024, 512);
    this._buildEarth();

    this.interior = this._mk(W, H);
    this._buildInterior();

    this.grain = this._mk(140, 140);
    this._buildGrain();

    this.sats = [
      { x: 420, y: 130, vx: 9.5, size: 9, blink: 0, kind: 0 },
      { x: 1100, y: 270, vx: -6.5, size: 7, blink: 1.4, kind: 1 },
      { x: 700, y: 100, vx: 4.2, size: 12, blink: .7, kind: 0 }
    ];
  }

  _mk(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  /* ---------------- звёзды ---------------- */
  _buildStars() {
    const ctx = this.stars.getContext('2d');
    const R = U.mulberry(1995);
    ctx.clearRect(0, 0, this.W, this.H);
    for (let i = 0; i < 460; i++) {
      const x = R() * this.W, y = R() * this.H;
      const r = R() * 1.3 + .3;
      const a = R() * .7 + .25;
      const warm = R();
      ctx.fillStyle = warm > .8 ? `rgba(255,230,200,${a})`
                   : warm < .15 ? `rgba(190,215,255,${a})`
                   : `rgba(255,255,255,${a})`;
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    }
    /* яркие звёзды с крестом */
    this.brightStars = [];
    for (let i = 0; i < 16; i++) {
      const x = R() * this.W, y = R() * (this.H * .75);
      const s = R() * 3 + 3;
      this.brightStars.push({ x, y, s, ph: R() * TAU });
      const g = ctx.createRadialGradient(x, y, 0, x, y, s * 3);
      g.addColorStop(0, 'rgba(255,255,255,.9)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, s * 3, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.75)';
      ctx.lineWidth = .8;
      ctx.beginPath();
      ctx.moveTo(x - s * 2.4, y); ctx.lineTo(x + s * 2.4, y);
      ctx.moveTo(x, y - s * 2.4); ctx.lineTo(x, y + s * 2.4);
      ctx.stroke();
    }
    /* далёкая туманность */
    const ng = ctx.createRadialGradient(1500, 820, 40, 1500, 820, 620);
    ng.addColorStop(0, 'rgba(80,50,140,.14)');
    ng.addColorStop(1, 'rgba(80,50,140,0)');
    ctx.fillStyle = ng;
    ctx.fillRect(800, 200, 1400, 900);
    const ng2 = ctx.createRadialGradient(240, 900, 30, 240, 900, 500);
    ng2.addColorStop(0, 'rgba(30,90,120,.12)');
    ng2.addColorStop(1, 'rgba(30,90,120,0)');
    ctx.fillStyle = ng2;
    ctx.fillRect(0, 400, 800, 680);
  }

  /* ---------------- Земля ---------------- */
  _buildEarth() {
    const R = U.mulberry(777);
    const c = this.earthTex, ctx = c.getContext('2d');
    const W = c.width, H = c.height;

    /* океан */
    const og = ctx.createLinearGradient(0, 0, 0, H);
    og.addColorStop(0, '#0a3a6e');
    og.addColorStop(.35, '#0d4d8f');
    og.addColorStop(.6, '#0b4480');
    og.addColorStop(1, '#072f5e');
    ctx.fillStyle = og;
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 900; i++) {
      const x = R() * W, y = R() * H;
      ctx.fillStyle = `rgba(255,255,255,${R() * .05})`;
      ctx.fillRect(x, y, R() * 3 + 1, 1);
    }

    /* континенты — детерминированные блобы */
    const landSpots = [];
    const blobs = 13;
    for (let b = 0; b < blobs; b++) {
      const cx = R() * W, cy = 60 + R() * (H - 120);
      const rad = 40 + R() * 105;
      const verts = 12 + (R() * 6 | 0);
      const pts = [];
      for (let i = 0; i < verts; i++) {
        const a = (i / verts) * TAU;
        const rr = rad * (.55 + R() * .75);
        pts.push([cx + Math.cos(a) * rr * 1.5, cy + Math.sin(a) * rr * .8]);
      }
      const lg = ctx.createLinearGradient(cx - rad, cy - rad, cx + rad, cy + rad);
      const dry = R();
      lg.addColorStop(0, dry > .6 ? '#7d8a52' : '#3f6b3a');
      lg.addColorStop(.5, dry > .6 ? '#94884e' : '#4b7a41');
      lg.addColorStop(1, dry > .6 ? '#6e7445' : '#365c33');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i <= pts.length; i++) {
        const p = pts[i % pts.length], q = pts[(i + 1) % pts.length];
        ctx.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(16,40,30,.55)';
      ctx.lineWidth = 2;
      ctx.stroke();
      landSpots.push({ cx, cy, rad });
      /* внутренние детали */
      for (let d = 0; d < 5; d++) {
        ctx.fillStyle = `rgba(${20 + R() * 30 | 0},${40 + R() * 30 | 0},${20 + R() * 20 | 0},.35)`;
        ctx.beginPath();
        ctx.ellipse(cx + (R() - .5) * rad * 1.6, cy + (R() - .5) * rad,
          R() * rad * .4 + 5, R() * rad * .25 + 3, R() * TAU, 0, TAU);
        ctx.fill();
      }
    }

    /* полярные шапки */
    const ig = ctx.createLinearGradient(0, 0, 0, 70);
    ig.addColorStop(0, 'rgba(235,245,255,.95)');
    ig.addColorStop(1, 'rgba(235,245,255,0)');
    ctx.fillStyle = ig; ctx.fillRect(0, 0, W, 70);
    const ig2 = ctx.createLinearGradient(0, H, 0, H - 70);
    ig2.addColorStop(0, 'rgba(235,245,255,.95)');
    ig2.addColorStop(1, 'rgba(235,245,255,0)');
    ctx.fillStyle = ig2; ctx.fillRect(0, H - 70, W, 70);

    /* ---- огни городов (маска суши) ---- */
    const lc = this.lightsTex, lx = lc.getContext('2d');
    const mask = ctx.getImageData(0, 0, W, H).data;
    const isLand = (x, y) => {
      x = ((x % W) + W) % W; y = U.clamp(y | 0, 0, H - 1);
      const i = (y * W + x) * 4;
      const r = mask[i], g = mask[i + 1], b = mask[i + 2];
      return g > r + 8 && g > b + 8;   // зеленоватая суша
    };
    let placed = 0, guard = 0;
    while (placed < 44 && guard++ < 4000) {
      const sp = landSpots[(R() * landSpots.length) | 0];
      if (!sp) break;
      const x = sp.cx + (R() - .5) * sp.rad * 2.4;
      const y = sp.cy + (R() - .5) * sp.rad * 1.4;
      if (!isLand(x, y)) continue;
      placed++;
      /* город-кластер */
      const n = 6 + (R() * 22 | 0);
      for (let i = 0; i < n; i++) {
        const a = R() * TAU, d = Math.pow(R(), .6) * (8 + R() * 14);
        const px = x + Math.cos(a) * d * 1.6, py = y + Math.sin(a) * d * .8;
        if (!isLand(px, py)) continue;
        const warm = R();
        lx.fillStyle = warm > .3
          ? `rgba(255,${200 + R() * 40 | 0},${120 + R() * 80 | 0},${.35 + R() * .6})`
          : `rgba(200,225,255,${.3 + R() * .5})`;
        lx.fillRect(px, py, R() > .7 ? 2 : 1, 1);
      }
    }

    /* ---- облака ---- */
    const cc = this.cloudTex, cx2 = cc.getContext('2d');
    for (let i = 0; i < 70; i++) {
      const x = R() * W, y = 30 + R() * (H - 60);
      const w = 30 + R() * 120, h = 10 + R() * 26;
      const a = .06 + R() * .16;
      const g = cx2.createRadialGradient(x, y, 0, x, y, w);
      g.addColorStop(0, `rgba(255,255,255,${a})`);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      cx2.fillStyle = g;
      cx2.save();
      cx2.translate(x, y); cx2.scale(1, h / w);
      cx2.beginPath(); cx2.arc(0, 0, w, 0, TAU); cx2.fill();
      cx2.restore();
    }
    /* витки ветров */
    for (let i = 0; i < 26; i++) {
      const x = R() * W, y = 40 + R() * (H - 80);
      cx2.strokeStyle = `rgba(255,255,255,${.05 + R() * .09})`;
      cx2.lineWidth = 4 + R() * 9;
      cx2.lineCap = 'round';
      cx2.beginPath();
      cx2.moveTo(x, y);
      cx2.bezierCurveTo(x + 40, y - 12, x + 90, y + 12, x + 150 + R() * 80, y - 4);
      cx2.stroke();
    }
  }

  /* ---------------- интерьер станции ---------------- */
  _buildInterior() {
    const ctx = this.interior.getContext('2d');
    const W = this.W, H = this.H;
    const R = U.mulberry(72);
    ctx.clearRect(0, 0, W, H);

    const panel = (x, y, w, h, base, seam = 'rgba(0,0,0,.5)') => {
      ctx.fillStyle = base;
      ctx.fillRect(x, y, w, h);
      /* лёгкая грязь */
      for (let i = 0; i < (w * h) / 5200; i++) {
        ctx.fillStyle = `rgba(0,0,0,${R() * .08})`;
        ctx.fillRect(x + R() * w, y + R() * h, R() * 26 + 4, R() * 5 + 1);
      }
      ctx.strokeStyle = seam;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
      /* заклёпки */
      ctx.fillStyle = 'rgba(255,255,255,.10)';
      ctx.fillRect(x + 6, y + 6, 3, 3);
      ctx.fillRect(x + w - 9, y + 6, 3, 3);
      ctx.fillRect(x + 6, y + h - 9, 3, 3);
      ctx.fillRect(x + w - 9, y + h - 9, 3, 3);
      ctx.fillStyle = 'rgba(0,0,0,.4)';
      ctx.fillRect(x + 7, y + 8, 3, 2);
      ctx.fillRect(x + w - 8, y + 8, 3, 2);
    };

    /* ===== задняя старть (центр) ===== */
    ctx.fillStyle = '#141922';
    ctx.fillRect(0, 0, W, H);

    /* центральная стена за станками (y 344..664) */
    for (let px = 286; px < 1596; px += 108) {
      panel(px, 344, 106, 320, '#1a2130');
    }
    /* предупредительная полоса под окном */
    ctx.save();
    ctx.beginPath(); ctx.rect(286, 346, 1310, 18); ctx.clip();
    for (let x = 280; x < 1600; x += 26) {
      ctx.fillStyle = '#c8a02a';
      ctx.beginPath();
      ctx.moveTo(x, 346); ctx.lineTo(x + 13, 346);
      ctx.lineTo(x + 13 - 18, 364); ctx.lineTo(x - 18, 364);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#141922';
      ctx.beginPath();
      ctx.moveTo(x + 13, 346); ctx.lineTo(x + 26, 346);
      ctx.lineTo(x + 26 - 18, 364); ctx.lineTo(x + 13 - 18, 364);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.fillRect(286, 364, 1310, 4);

    /* ===== левая колонна ===== */
    for (let py = 0; py < 700; py += 116) {
      panel(0, py, 286, 114, '#171d29');
    }
    /* труба-кабель-канал */
    ctx.fillStyle = '#0e121b';
    ctx.fillRect(236, 0, 22, 700);
    ctx.fillStyle = 'rgba(255,255,255,.06)';
    ctx.fillRect(239, 0, 4, 700);
    for (let y = 30; y < 700; y += 84) {
      ctx.fillStyle = '#232b3a';
      ctx.fillRect(231, y, 32, 12);
      ctx.fillStyle = 'rgba(0,0,0,.5)';
      ctx.fillRect(231, y + 10, 32, 3);
    }
    /* вентиляционная решётка */
    ctx.fillStyle = '#0d1119';
    ctx.fillRect(24, 24, 92, 60);
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = 'rgba(255,255,255,.07)';
      ctx.fillRect(28, 30 + i * 8, 84, 4);
      ctx.fillStyle = 'rgba(0,0,0,.5)';
      ctx.fillRect(28, 34 + i * 8, 84, 2);
    }
    /* пятна */
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = `rgba(0,0,0,${.05 + R() * .1})`;
      ctx.beginPath();
      ctx.ellipse(R() * 280, R() * 690, R() * 30 + 6, R() * 14 + 3, R() * TAU, 0, TAU);
      ctx.fill();
    }

    /* ===== правая колонна ===== */
    for (let py = 0; py < 700; py += 116) {
      panel(1600, py, 320, 114, '#171d29');
    }
    /* висящие кабели */
    ctx.strokeStyle = '#0b0e15';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(1640, 0); ctx.bezierCurveTo(1650, 140, 1620, 260, 1646, 420);
    ctx.stroke();
    ctx.strokeStyle = '#131926';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(1660, 0); ctx.bezierCurveTo(1676, 160, 1636, 300, 1664, 460);
    ctx.stroke();
    /* щиток */
    ctx.fillStyle = '#0e131d';
    ctx.fillRect(1826, 60, 74, 96);
    ctx.strokeStyle = 'rgba(255,255,255,.1)';
    ctx.strokeRect(1826.5, 60.5, 73, 95);
    ctx.fillStyle = '#c8a02a';
    ctx.fillRect(1836, 74, 54, 8);
    ctx.fillStyle = 'rgba(255,255,255,.14)';
    ctx.font = '9px "Courier New"';
    ctx.fillText('ЩИТ 7-Б', 1838, 100);
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i === 1 ? '#59d97a' : '#2a3446';
      ctx.beginPath(); ctx.arc(1840 + i * 12, 126, 4, 0, TAU); ctx.fill();
    }

    /* ===== пол ===== */
    const floorG = ctx.createLinearGradient(0, 700, 0, H);
    floorG.addColorStop(0, '#12161f');
    floorG.addColorStop(.3, '#171c27');
    floorG.addColorStop(1, '#0e1119');
    ctx.fillStyle = floorG;
    ctx.fillRect(0, 700, W, H - 700);
    /* перспективные швы */
    ctx.strokeStyle = 'rgba(0,0,0,.55)';
    ctx.lineWidth = 2;
    [742, 792, 852, 926, 1014].forEach(y => {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.04)';
      ctx.beginPath(); ctx.moveTo(0, y + 2); ctx.lineTo(W, y + 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,.55)';
    });
    const cxF = W / 2;
    for (let i = -9; i <= 9; i++) {
      const xb = cxF + i * 118;
      const xt = cxF + i * 100;
      ctx.beginPath(); ctx.moveTo(xb, H); ctx.lineTo(xt, 700); ctx.stroke();
    }
    /* потёртости */
    for (let i = 0; i < 40; i++) {
      ctx.strokeStyle = `rgba(255,255,255,${R() * .04})`;
      ctx.lineWidth = R() * 2 + .5;
      ctx.beginPath();
      const x = R() * W, y = 720 + R() * 340;
      ctx.moveTo(x, y); ctx.lineTo(x + R() * 90 - 45, y + R() * 8 - 4);
      ctx.stroke();
    }
    /* нарисованные на полу стрелки потока */
    const flowArrow = (x, y, w, label) => {
      ctx.save();
      ctx.globalAlpha = .3;
      ctx.fillStyle = '#3d6ea8';
      ctx.beginPath();
      ctx.moveTo(x, y - 14);
      ctx.lineTo(x + w - 34, y - 14);
      ctx.lineTo(x + w - 34, y - 30);
      ctx.lineTo(x + w, y);
      ctx.lineTo(x + w - 34, y + 30);
      ctx.lineTo(x + w - 34, y + 14);
      ctx.lineTo(x, y + 14);
      ctx.closePath(); ctx.fill();
      ctx.globalAlpha = .55;
      ctx.fillStyle = '#cfe4ff';
      ctx.font = 'bold 15px "Courier New"';
      ctx.textAlign = 'center';
      ctx.fillText(label, x + w / 2 - 8, y + 6);
      ctx.restore();
      ctx.textAlign = 'left';
    };
    flowArrow(60, 1000, 150, 'СЫРЬЁ');
    flowArrow(790, 1064, 170, 'СТАНКИ');
    flowArrow(1440, 1000, 130, 'СБЫТ');

    /* ===== верстак (стол) ===== */
    const benchTop = 664, benchFace = 700;
    /* торцевая доска */
    const bgd = ctx.createLinearGradient(0, benchTop, 0, benchFace);
    bgd.addColorStop(0, '#39424f');
    bgd.addColorStop(.14, '#2c3441');
    bgd.addColorStop(1, '#1b212c');
    ctx.fillStyle = bgd;
    ctx.fillRect(286, benchTop, 1310, benchFace - benchTop);
    ctx.fillStyle = 'rgba(255,255,255,.28)';
    ctx.fillRect(286, benchTop, 1310, 3);
    ctx.fillStyle = 'rgba(0,0,0,.6)';
    ctx.fillRect(286, benchFace - 4, 1310, 4);
    /* полоса опасности на кромке */
    ctx.save();
    ctx.beginPath(); ctx.rect(286, benchFace - 16, 1310, 12); ctx.clip();
    for (let x = 280; x < 1600; x += 22) {
      ctx.fillStyle = '#b8912a';
      ctx.beginPath();
      ctx.moveTo(x, benchFace - 16); ctx.lineTo(x + 11, benchFace - 16);
      ctx.lineTo(x + 11 - 14, benchFace - 4); ctx.lineTo(x - 14, benchFace - 4);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#12151d';
      ctx.beginPath();
      ctx.moveTo(x + 11, benchFace - 16); ctx.lineTo(x + 22, benchFace - 16);
      ctx.lineTo(x + 22 - 14, benchFace - 4); ctx.lineTo(x + 11 - 14, benchFace - 4);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    /* следы от инструмента */
    for (let i = 0; i < 24; i++) {
      ctx.strokeStyle = `rgba(0,0,0,${.1 + R() * .2})`;
      ctx.lineWidth = R() * 2 + .5;
      ctx.beginPath();
      const x = 300 + R() * 1270, y = benchTop + 6 + R() * 30;
      ctx.moveTo(x, y); ctx.lineTo(x + R() * 60 - 30, y + R() * 6 - 3);
      ctx.stroke();
    }

    /* ===== окно: рама ===== */
    const wr = WINDOW_RECT;
    /* тень за рамой */
    ctx.fillStyle = 'rgba(0,0,0,.5)';
    ctx.fillRect(wr.x - 6, wr.y - 6, wr.w + 12, wr.h + 12);
    const frameG = ctx.createLinearGradient(0, wr.y, 0, wr.y + wr.h);
    frameG.addColorStop(0, '#4a5462');
    frameG.addColorStop(.1, '#333c4a');
    frameG.addColorStop(.5, '#262e3b');
    frameG.addColorStop(.9, '#333c4a');
    frameG.addColorStop(1, '#49525f');
    /* внешняя рама (с дырой под стекло) */
    ctx.fillStyle = frameG;
    ctx.beginPath();
    ctx.rect(wr.x, wr.y, wr.w, wr.h);
    ctx.rect(GLASS_RECT.x, GLASS_RECT.y, GLASS_RECT.w, GLASS_RECT.h);
    ctx.fill('evenodd');
    /* внутренняя фаска */
    ctx.strokeStyle = 'rgba(255,255,255,.22)';
    ctx.lineWidth = 2;
    ctx.strokeRect(GLASS_RECT.x - 3.5, GLASS_RECT.y - 3.5, GLASS_RECT.w + 7, GLASS_RECT.h + 7);
    ctx.strokeStyle = 'rgba(0,0,0,.7)';
    ctx.strokeRect(GLASS_RECT.x - 1.5, GLASS_RECT.y - 1.5, GLASS_RECT.w + 3, GLASS_RECT.h + 3);
    /* болты по периметру */
    const bolt = (x, y) => {
      const g = ctx.createRadialGradient(x - 2, y - 2, 1, x, y, 6);
      g.addColorStop(0, '#9aa6b6');
      g.addColorStop(1, '#2a3140');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, 5.5, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.65)';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(x - 3, y); ctx.lineTo(x + 3, y); ctx.stroke();
    };
    for (let x = wr.x + 18; x < wr.x + wr.w - 8; x += 96) { bolt(x, wr.y + 15); bolt(x, wr.y + wr.h - 15); }
    for (let y = wr.y + 34; y < wr.y + wr.h - 20; y += 64) { bolt(wr.x + 15, y); bolt(wr.x + wr.w - 15, y); }
    /* табличка на раме */
    ctx.fillStyle = '#0d1119';
    ctx.fillRect(wr.x + 24, wr.y + wr.h - 34, 240, 22);
    ctx.strokeStyle = 'rgba(255,255,255,.2)';
    ctx.strokeRect(wr.x + 24.5, wr.y + wr.h - 33.5, 239, 21);
    ctx.fillStyle = '#8fa4bf';
    ctx.font = '11px "Courier New"';
    ctx.fillText('БРОНЕСТЕКЛО · СЕКТОР 7-О · ГОСТ 1991', wr.x + 33, wr.y + wr.h - 19);

    /* ===== постер-схема справа от окна ===== */
    ctx.save();
    ctx.translate(1476, 204);
    ctx.rotate(-.012);
    ctx.fillStyle = '#0a1a33';
    ctx.fillRect(-96, -122, 192, 244);
    ctx.strokeStyle = 'rgba(140,190,255,.5)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-96, -122, 192, 244);
    /* загнутые углы */
    ctx.fillStyle = 'rgba(200,210,225,.55)';
    ctx.beginPath(); ctx.moveTo(-96, -122); ctx.lineTo(-70, -122); ctx.lineTo(-96, -98); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(96, 122); ctx.lineTo(70, 122); ctx.lineTo(96, 98); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(160,210,255,.85)';
    ctx.fillStyle = 'rgba(160,210,255,.85)';
    ctx.font = 'bold 13px "Courier New"';
    ctx.textAlign = 'center';
    ctx.fillText('ФИГУ-ТЕХ', 0, -100);
    ctx.font = '9px "Courier New"';
    ctx.fillText('СХЕМА ИЗДЕЛИЯ «ФРЕН-7»', 0, -86);
    /* чертёж модуля */
    ctx.lineWidth = 1.2;
    ctx.strokeRect(-44, -64, 88, 66);
    ctx.beginPath(); ctx.arc(0, -30, 22, 0, TAU); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-14, -40); ctx.lineTo(0, -56); ctx.lineTo(14, -40); ctx.lineTo(0, -24); ctx.closePath();
    ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-14, -40); ctx.lineTo(14, -40); ctx.moveTo(0, -56); ctx.lineTo(0, -24); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-44, 12); ctx.lineTo(44, 12); ctx.stroke();
    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(-64, -64); ctx.lineTo(-64, 40); ctx.moveTo(64, -64); ctx.lineTo(64, 40); ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = '8px "Courier New"';
    ctx.textAlign = 'left';
    ctx.fillText('Ø 44 ММ', 48, -60);
    ctx.fillText('ЯДРО НК-95', 48, -6);
    ctx.fillText('ГЕЛЬ .98', -92, 56);
    ctx.textAlign = 'center';
    ctx.fillText('ЛАБ. 12 · НЕ ВЫНОСИТЬ', 0, 108);
    ctx.restore();
    ctx.textAlign = 'left';

    /* ===== трубы под потолком ===== */
    ctx.fillStyle = '#1d2431';
    ctx.fillRect(0, 40, W, 18);
    ctx.fillStyle = 'rgba(255,255,255,.08)';
    ctx.fillRect(0, 42, W, 4);
    ctx.fillStyle = 'rgba(0,0,0,.5)';
    ctx.fillRect(0, 55, W, 4);
    for (let x = 30; x < W; x += 210) {
      ctx.fillStyle = '#141a25';
      ctx.fillRect(x, 36, 26, 26);
      ctx.strokeStyle = 'rgba(255,255,255,.1)';
      ctx.strokeRect(x + .5, 36.5, 25, 25);
    }
  }

  _buildGrain() {
    const ctx = this.grain.getContext('2d');
    const img = ctx.createImageData(140, 140);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.random() * 255;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 22;
    }
    ctx.putImageData(img, 0, 0);
  }

  /* ---------------- update ---------------- */
  update(dt) {
    this.t += dt;
    this.earthScroll = (this.earthScroll + dt * 6.5) % 1024;
    for (const s of this.sats) {
      s.x += s.vx * dt;
      if (s.vx > 0 && s.x > 1480) { s.x = -70; s.y = U.rnd(95, 320); }
      if (s.vx < 0 && s.x < 240) { s.x = 1460; s.y = U.rnd(95, 320); }
    }
    /* редкая VHS-помеха */
    this.vhsTimer -= dt;
    if (this.vhsTimer <= 0) { this.vhsTimer = U.rnd(4, 9); this.vhsY = -30; }
    if (this.vhsY > 0) this.vhsY += dt * 900;
  }

  /* ---------------- отрисовка ---------------- */
  drawSpace(ctx) {
    ctx.fillStyle = '#04060c';
    ctx.fillRect(0, 0, this.W, this.H);
    ctx.drawImage(this.stars, 0, 0);
    /* мерцание ярких звёзд */
    ctx.save();
    for (const s of this.brightStars) {
      const a = .55 + Math.sin(this.t * 1.7 + s.ph) * .4;
      ctx.globalAlpha = a;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(s.x, s.y, s.s * .5, 0, TAU); ctx.fill();
    }
    ctx.restore();
    this._drawEarth(ctx);
    this._drawSats(ctx);
  }

  _drawEarth(ctx) {
    const { cx, cy, r } = EARTH;
    /* внешнее свечение атмосферы */
    const glow = ctx.createRadialGradient(cx, cy, r * .9, cx, cy, r * 1.5);
    glow.addColorStop(0, 'rgba(80,150,255,.34)');
    glow.addColorStop(.4, 'rgba(60,120,230,.13)');
    glow.addColorStop(1, 'rgba(40,90,200,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(cx, cy, r * 1.5, 0, TAU); ctx.fill();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.clip();

    /* поверхность (скролл текстуры) */
    const scale = (r * 2) / 512;
    const tw = 1024 * scale;
    const off = (this.earthScroll * scale) % tw;
    for (let x = -off - tw; x < r + tw; x += tw) {
      ctx.drawImage(this.earthTex, x, -r, tw, r * 2);
    }
    /* облака */
    const coff = (this.earthScroll * 1.32 * scale) % tw;
    ctx.globalAlpha = .85;
    for (let x = -coff - tw; x < r + tw; x += tw) {
      ctx.drawImage(this.cloudTex, x, -r, tw, r * 2);
    }
    ctx.globalAlpha = 1;

    /* терминатор — ночная сторона справа */
    const tx = r * .06;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(tx, -r);
    ctx.bezierCurveTo(tx + r * .34, -r * .5, tx + r * .34, r * .5, tx, r);
    ctx.lineTo(r, r); ctx.lineTo(r, -r);
    ctx.closePath();
    ctx.clip();
    const ng = ctx.createLinearGradient(tx, 0, r * 1.05, 0);
    ng.addColorStop(0, 'rgba(2,5,16,0)');
    ng.addColorStop(.35, 'rgba(2,5,16,.72)');
    ng.addColorStop(1, 'rgba(1,3,11,.96)');
    ctx.fillStyle = ng;
    ctx.fillRect(tx - 4, -r, r * 2, r * 2);
    /* огни городов — только в ночи */
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = .95;
    for (let x = -off - tw; x < r + tw; x += tw) {
      ctx.drawImage(this.lightsTex, x, -r, tw, r * 2);
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.restore();

    /* затемнение лимба + блик */
    const limb = ctx.createRadialGradient(-r * .3, -r * .3, r * .2, 0, 0, r);
    limb.addColorStop(0, 'rgba(255,255,255,.10)');
    limb.addColorStop(.55, 'rgba(0,0,0,0)');
    limb.addColorStop(.88, 'rgba(0,4,14,.42)');
    limb.addColorStop(1, 'rgba(0,3,12,.85)');
    ctx.fillStyle = limb;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    /* дневной лимб */
    ctx.strokeStyle = 'rgba(160,215,255,.5)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, r - 1, Math.PI * .6, Math.PI * 1.45); ctx.stroke();
    ctx.restore();

    /* лёгкое атмосферное кольцо поверх */
    ctx.strokeStyle = 'rgba(120,190,255,.30)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, r + 1.5, 0, TAU); ctx.stroke();
  }

  _drawSats(ctx) {
    for (const s of this.sats) {
      const k = s.size / 9;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(Math.sin(this.t * .3 + s.x) * .08);
      /* панели */
      ctx.fillStyle = '#17243f';
      ctx.strokeStyle = '#3b5f96';
      ctx.lineWidth = 1;
      ctx.fillRect(-26 * k, -5 * k, 17 * k, 10 * k);
      ctx.strokeRect(-26 * k, -5 * k, 17 * k, 10 * k);
      ctx.fillRect(9 * k, -5 * k, 17 * k, 10 * k);
      ctx.strokeRect(9 * k, -5 * k, 17 * k, 10 * k);
      ctx.strokeStyle = 'rgba(140,190,255,.4)';
      for (let i = 1; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo((-26 + i * 5.6) * k, -5 * k); ctx.lineTo((-26 + i * 5.6) * k, 5 * k);
        ctx.moveTo((9 + i * 5.6) * k, -5 * k); ctx.lineTo((9 + i * 5.6) * k, 5 * k);
        ctx.stroke();
      }
      /* корпус */
      ctx.fillStyle = '#b9c2cf';
      ctx.fillRect(-8 * k, -7 * k, 16 * k, 14 * k);
      ctx.fillStyle = '#7d8794';
      ctx.fillRect(-8 * k, 1 * k, 16 * k, 6 * k);
      /* антенна */
      ctx.strokeStyle = '#cfd6e0';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(0, -7 * k); ctx.lineTo(4 * k, -16 * k); ctx.stroke();
      ctx.beginPath(); ctx.arc(4 * k, -17 * k, 2.5 * k, 0, TAU); ctx.stroke();
      /* проблесковый огонь */
      const bl = (Math.sin(this.t * 3.4 + s.blink) > .55);
      if (bl) {
        ctx.fillStyle = '#ff5a4a';
        ctx.beginPath(); ctx.arc(-2 * k, -9 * k, 2.4 * k, 0, TAU); ctx.fill();
        ctx.globalAlpha = .3;
        ctx.beginPath(); ctx.arc(-2 * k, -9 * k, 6 * k, 0, TAU); ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    }
  }

  drawInterior(ctx) { ctx.drawImage(this.interior, 0, 0); }

  /* блики на стекле — поверх всего контента, до HUD */
  drawGlass(ctx) {
    const g = GLASS_RECT;
    ctx.save();
    ctx.beginPath();
    U.roundRect(ctx, g.x, g.y, g.w, g.h, 4);
    ctx.clip();
    /* диагональные блики */
    ctx.globalAlpha = .06;
    ctx.fillStyle = '#cfe6ff';
    ctx.beginPath();
    ctx.moveTo(g.x + 60, g.y + g.h);
    ctx.lineTo(g.x + 320, g.y);
    ctx.lineTo(g.x + 430, g.y);
    ctx.lineTo(g.x + 170, g.y + g.h);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(g.x + 520, g.y + g.h);
    ctx.lineTo(g.x + 700, g.y);
    ctx.lineTo(g.x + 760, g.y);
    ctx.lineTo(g.x + 580, g.y + g.h);
    ctx.closePath(); ctx.fill();
    /* паутина / царапина */
    ctx.globalAlpha = .10;
    ctx.strokeStyle = '#dff1ff';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(g.x + 880, g.y + 20);
    ctx.lineTo(g.x + 905, g.y + 74);
    ctx.lineTo(g.x + 872, g.y + 130);
    ctx.stroke();
    /* виньетка стекла */
    ctx.globalAlpha = 1;
    const v = ctx.createRadialGradient(g.x + g.w / 2, g.y + g.h / 2, g.h * .3, g.x + g.w / 2, g.y + g.h / 2, g.h);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(0,10,25,.4)');
    ctx.fillStyle = v;
    ctx.fillRect(g.x, g.y, g.w, g.h);
    ctx.restore();
  }

  /* зерно + VHS-полоса — самый верхний слой */
  drawFilm(ctx) {
    ctx.save();
    ctx.globalAlpha = .5;
    const ox = (Math.random() * 140) | 0, oy = (Math.random() * 140) | 0;
    ctx.translate(-ox, -oy);
    ctx.fillStyle = ctx.createPattern(this.grain, 'repeat');
    ctx.fillRect(0, 0, this.W + 140, this.H + 140);
    ctx.restore();

    if (this.vhsY > 0 && this.vhsY < this.H + 40) {
      const y = this.vhsY;
      const g = ctx.createLinearGradient(0, y - 24, 0, y + 24);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(.5, 'rgba(210,235,255,.055)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, y - 24, this.W, 48);
      ctx.fillStyle = 'rgba(255,255,255,.05)';
      ctx.fillRect(0, y - 1, this.W, 2);
    }

    /* общая виньетка */
    const v = ctx.createRadialGradient(this.W / 2, this.H / 2, this.H * .42, this.W / 2, this.H / 2, this.H * 1.05);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(0,0,0,.5)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, this.W, this.H);
  }
}
