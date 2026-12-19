/* ============================================================
   ORBITA-7 · conveyor.js — конвейер, сканер-приёмник, сбыт
   ============================================================ */
'use strict';

class Conveyor {
  constructor(game) {
    this.game = game;
    this.x = 1604; this.y = 66; this.w = 312; this.h = 980;
    /* геометрия (мир) */
    this.bandX1 = 1652; this.bandX2 = 1808;
    this.bandTop = 356; this.bandBot = 1010;
    this.cx = 1730;
    this.scannerY = 600;
    this.collectorY = 352;
    this.speed = 78;
    this.scroll = 0;
    this.lastPay = 0;
    this.lastPayT = 0;
    this.lastPayOk = true;
    this.flash = 0;          // вспышка сканера
    this.flashOk = true;
    this.beacon = 0;
    this.dropRect = { x: 1640, y: 358, w: 180, h: 654 };
    this.payoutDisp = 0;     // анимация цифр
  }

  beltSpeed() { return this.speed * (this.game.upgrades.conveyor ? 1.5 : 1); }

  canDrop(p) { return U.pointInRect(p.x, p.y, this.dropRect); }

  place(item) {
    item.onBelt = true;
    item.lodged = null;
    item.grabbed = false;
    item.scanned = false;
    item.scanning = false;
    item.scanT = 0;
    item.x = U.clamp(item.x, this.bandX1 + item.w / 2, this.bandX2 - item.w / 2);
    this.game.sound.thud('soft', .6);
  }

  update(dt) {
    const g = this.game;
    this.scroll = (this.scroll + this.beltSpeed() * dt) % 52;
    if (this.lastPayT > 0) this.lastPayT -= dt;
    this.flash = Math.max(0, this.flash - dt * 2.2);
    this.beacon += dt;

    for (const it of g.items) {
      if (!it.onBelt || it.grabbed || it.dead) continue;
      if (it.scanning) {
        it.scanT += dt / 0.95;
        it.y = this.scannerY;
        it.x += (this.cx - it.x) * Math.min(1, dt * 8);
        if (it.scanT >= 1) {
          it.scanning = false;
          it.scanned = true;
          this._resolve(it);
        }
        continue;
      }
      /* движение вверх */
      it.y -= this.beltSpeed() * dt;
      const wob = Math.sin(it.restT * 4 + it.seed) * 2.2;
      it.x += (this.cx + wob - it.x) * Math.min(1, dt * 6);
      it.angle = Math.sin(it.restT * 3.2 + it.seed) * 0.03;

      if (!it.scanned && it.y <= this.scannerY) {
        it.scanning = true;
        it.scanT = 0;
        it.y = this.scannerY;
        this.game.sound.beep(1560, .07, .12, 'square');
      } else if (it.y < this.collectorY) {
        /* принято в приёмник */
        it.dead = true;
        this.game.particles.dust(this.cx, this.collectorY + 26, 5);
        if (it.badScan) this.game.particles.smoke(this.cx, this.collectorY + 30, 2, true);
        this.game.sound.thud('metal', .5);
      }
    }
  }

  _resolve(item) {
    const g = this.game;
    const ok = item.type === 'module' && !item.defect;
    item.badScan = !ok;
    if (ok) {
      const pay = Math.round(40 * (g.upgrades.conveyor ? 1.25 : 1));
      g.credits += pay;
      g.stats.shipped++;
      this.lastPay = pay;
      this.lastPayOk = true;
      this.lastPayT = 3;
      this.flash = 1; this.flashOk = true;
      g.sound.cash(1);
      g.toast('+' + pay + ' КР · МОДУЛЬ ПРИНЯТ', '#7dff9b', this.cx, 540);
      g.particles.glowMote(this.cx, this.scannerY, 140);
      g.particles.glowMote(this.cx + 20, this.scannerY - 10, 140);
    } else {
      const pen = 30;
      g.credits = Math.max(0, g.credits - pen);
      g.stats.defects++;
      this.lastPay = -pen;
      this.lastPayOk = false;
      this.lastPayT = 3;
      this.flash = 1; this.flashOk = false;
      g.sound.errorBurst();
      g.sound.alarm(.6);
      g.toast('ОТКАЗ · −' + pen + ' КР', '#ff5a4a', this.cx, 540);
      g.particles.smoke(this.cx, this.scannerY, 5, true);
    }
  }

  /* ---------- отрисовка ---------- */
  drawBase(g, t) {
    const { bandX1: b1, bandX2: b2, bandTop: bt, bandBot: bb } = this;
    const bw = b2 - b1;

    /* ===== панель приёмника (CRT) ===== */
    const px = 1616, py = 66, pw = 288, ph = 184;
    const pg = g.createLinearGradient(0, py, 0, py + ph);
    pg.addColorStop(0, '#39424f');
    pg.addColorStop(1, '#222936');
    g.fillStyle = pg;
    U.roundRect(g, px, py, pw, ph, 8); g.fill();
    g.strokeStyle = '#12161f'; g.lineWidth = 3;
    U.roundRect(g, px, py, pw, ph, 8); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.2)';
    g.fillRect(px + 6, py + 4, pw - 12, 3);
    g.fillStyle = '#d8e4f2';
    g.font = 'bold 12px "Courier New"';
    g.fillText('ПРИЁМНИК · СБЫТ', px + 14, py + 24);
    g.fillStyle = '#8fa6c2';
    g.font = '9px "Courier New"';
    g.textAlign = 'right';
    g.fillText('КОНВЕЙЕР 7-Л', px + pw - 14, py + 23);
    g.textAlign = 'left';

    /* экран */
    const sx = px + 12, sy = py + 34, sw = pw - 24, sh = ph - 46;
    g.fillStyle = '#050b12';
    U.roundRect(g, sx, sy, sw, sh, 5); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.15)'; g.lineWidth = 1.5;
    U.roundRect(g, sx, sy, sw, sh, 5); g.stroke();
    g.save();
    U.roundRect(g, sx, sy, sw, sh, 5);
    g.clip();
    g.fillStyle = 'rgba(255,255,255,.03)';
    for (let yy = sy; yy < sy + sh; yy += 3) g.fillRect(sx, yy, sw, 1);

    /* кредиты */
    g.fillStyle = '#7dff9b';
    g.font = 'bold 13px "Courier New"';
    g.fillText('КРЕДИТЫ', sx + 12, sy + 22);
    g.font = 'bold 34px "Courier New"';
    const shown = Math.round(this.payoutDisp);
    g.fillStyle = this.flash > 0 && this.flashOk ? '#eafff2' : '#7dff9b';
    g.fillText(String(shown).padStart(5, '0'), sx + 12, sy + 58);
    g.font = 'bold 13px "Courier New"';
    g.fillStyle = '#59d97a';
    g.fillText('КР', sx + 168, sy + 56);

    /* последняя операция */
    if (this.lastPayT > 0) {
      const a = U.clamp(this.lastPayT, 0, 1);
      g.globalAlpha = a;
      g.fillStyle = this.lastPayOk ? '#7dff9b' : '#ff5a4a';
      g.font = 'bold 17px "Courier New"';
      g.fillText((this.lastPayOk ? '+' : '') + this.lastPay + ' КР', sx + 12, sy + 86);
      g.font = '9px "Courier New"';
      g.fillText(this.lastPayOk ? 'ПАРТИЯ ПРИНЯТА' : 'ОТКАЗ СКАНЕРА', sx + 130, sy + 85);
      g.globalAlpha = 1;
    }
    /* статистика */
    g.fillStyle = '#9fd8b4';
    g.font = 'bold 11px "Courier New"';
    g.fillText('МОДУЛЕЙ: ' + String(this.game.stats.shipped).padStart(3, '0'), sx + 12, sy + 110);
    g.fillStyle = this.game.stats.defects > 0 ? '#ff9a8a' : '#9fd8b4';
    g.fillText('БРАК: ' + String(this.game.stats.defects).padStart(3, '0'), sx + 150, sy + 110);
    /* бегущая строка-подсказка */
    const msg = this.game.upgrades.conveyor
      ? 'БОНУС СКАНЕРА +25% АКТИВЕН'
      : 'УЛУЧШИТЕ ЛИНИЮ В «СНАБЖЕНИИ ФИГУ»';
    g.fillStyle = 'rgba(140,200,160,.55)';
    g.font = '9px "Courier New"';
    g.fillText(msg, sx + 12, sy + sh - 10);
    /* блики */
    const gl = g.createLinearGradient(sx, sy, sx + sw, sy + sh);
    gl.addColorStop(0, 'rgba(255,255,255,.06)');
    gl.addColorStop(.4, 'rgba(255,255,255,0)');
    g.fillStyle = gl;
    g.fillRect(sx, sy, sw, sh);
    g.restore();

    /* ===== рама конвейера ===== */
    /* верхний коллектор-домик */
    const topG = g.createLinearGradient(0, 300, 0, 364);
    topG.addColorStop(0, '#4a5468');
    topG.addColorStop(1, '#2c3441');
    g.fillStyle = topG;
    U.roundRect(g, b1 - 34, 300, bw + 68, 64, 8); g.fill();
    g.strokeStyle = '#12161f'; g.lineWidth = 3;
    U.roundRect(g, b1 - 34, 300, bw + 68, 64, 8); g.stroke();
    /* приёмная щель */
    g.fillStyle = '#07090e';
    U.roundRect(g, b1 - 8, 336, bw + 16, 26, 4); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.15)'; g.lineWidth = 1.5;
    U.roundRect(g, b1 - 8, 336, bw + 16, 26, 4); g.stroke();
    /* бегущая надпись */
    g.fillStyle = '#7dff9b';
    g.font = 'bold 10px "Courier New"';
    g.textAlign = 'center';
    g.fillText('◀ ПРИЁМ ПАРТИИ ▶', this.cx, 322);
    g.textAlign = 'left';
    drawLamp(g, b1 - 18, 318, 6, '#59d97a', true, false, t);
    drawLamp(g, b2 + 18, 318, 6, '#ffb43a', Math.sin(t * 2) > 0, false, t);

    /* боковые стойки */
    const railG = g.createLinearGradient(b1 - 34, 0, b1 - 6, 0);
    railG.addColorStop(0, '#3d4657');
    railG.addColorStop(.5, '#596274');
    railG.addColorStop(1, '#2a313d');
    g.fillStyle = railG;
    g.fillRect(b1 - 34, 364, 26, bb - 364 + 40);
    g.fillRect(b2 + 8, 364, 26, bb - 364 + 40);
    g.strokeStyle = '#12161f'; g.lineWidth = 2.5;
    g.strokeRect(b1 - 34, 364, 26, bb - 364 + 40);
    g.strokeRect(b2 + 8, 364, 26, bb - 364 + 40);
    /* заклёпки на стойках */
    g.fillStyle = 'rgba(255,255,255,.25)';
    for (let y = 380; y < bb; y += 46) {
      g.beginPath(); g.arc(b1 - 21, y, 3, 0, TAU); g.fill();
      g.beginPath(); g.arc(b2 + 21, y, 3, 0, TAU); g.fill();
    }

    /* ===== лента ===== */
    const bandG = g.createLinearGradient(b1, 0, b2, 0);
    bandG.addColorStop(0, '#171a21');
    bandG.addColorStop(.12, '#262b34');
    bandG.addColorStop(.5, '#2e3440');
    bandG.addColorStop(.88, '#262b34');
    bandG.addColorStop(1, '#14171d');
    g.fillStyle = bandG;
    g.fillRect(b1, bt, bw, bb - bt);
    /* текстура-протекторы (движутся вверх) */
    g.save();
    g.beginPath(); g.rect(b1, bt, bw, bb - bt); g.clip();
    g.strokeStyle = 'rgba(0,0,0,.55)';
    g.lineWidth = 7;
    const step = 44;
    const off = this.scroll % step;
    for (let y = bt - step + off; y < bb + step; y += step) {
      g.beginPath(); g.moveTo(b1 + 4, y); g.lineTo(b2 - 4, y); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.06)';
      g.lineWidth = 2;
      g.beginPath(); g.moveTo(b1 + 4, y + 5); g.lineTo(b2 - 4, y + 5); g.stroke();
      g.strokeStyle = 'rgba(0,0,0,.55)';
      g.lineWidth = 7;
    }
    /* центральный шов */
    g.strokeStyle = 'rgba(0,0,0,.4)';
    g.lineWidth = 3;
    g.beginPath(); g.moveTo(this.cx, bt); g.lineTo(this.cx, bb); g.stroke();
    /* боковые цепи */
    g.fillStyle = '#0d0f14';
    g.fillRect(b1, bt, 8, bb - bt);
    g.fillRect(b2 - 8, bt, 8, bb - bt);
    g.fillStyle = 'rgba(160,175,195,.35)';
    for (let y = bt + (this.scroll % 26); y < bb; y += 26) {
      g.fillRect(b1 + 1.5, y, 5, 9);
      g.fillRect(b2 - 6.5, y, 5, 9);
    }
    g.restore();

    /* ролики */
    const roller = (cy, r) => {
      const rg = g.createLinearGradient(this.cx - r, cy - r, this.cx + r, cy + r);
      rg.addColorStop(0, '#7d8797');
      rg.addColorStop(.5, '#4d5666');
      rg.addColorStop(1, '#333b49');
      g.fillStyle = rg;
      g.beginPath(); g.arc(this.cx, cy, r, 0, TAU); g.fill();
      g.strokeStyle = '#141923'; g.lineWidth = 3;
      g.beginPath(); g.arc(this.cx, cy, r, 0, TAU); g.stroke();
      /* спицы вращаются */
      g.save();
      g.translate(this.cx, cy);
      g.rotate((this.scroll / r) % TAU);
      g.strokeStyle = 'rgba(255,255,255,.3)';
      g.lineWidth = 3;
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2;
        g.beginPath();
        g.moveTo(Math.cos(a) * 6, Math.sin(a) * 6);
        g.lineTo(Math.cos(a) * (r - 5), Math.sin(a) * (r - 5));
        g.stroke();
      }
      g.fillStyle = '#20262f';
      g.beginPath(); g.arc(0, 0, 7, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 2;
      g.beginPath(); g.arc(0, 0, 7, 0, TAU); g.stroke();
      g.restore();
    };
    roller(372, 24);
    roller(1000, 26);

    /* ===== мостик сканера ===== */
    const mY = 556;
    const bridgeG = g.createLinearGradient(0, mY, 0, mY + 92);
    bridgeG.addColorStop(0, '#525c70');
    bridgeG.addColorStop(.4, '#3a4252');
    bridgeG.addColorStop(1, '#272e3a');
    g.fillStyle = bridgeG;
    U.roundRect(g, b1 - 46, mY, bw + 92, 92, 8); g.fill();
    g.strokeStyle = '#12161f'; g.lineWidth = 3;
    U.roundRect(g, b1 - 46, mY, bw + 92, 92, 8); g.stroke();
    /* окошки сканера */
    g.fillStyle = '#07090e';
    U.roundRect(g, b1 - 34, mY + 12, 30, 66, 4); g.fill();
    U.roundRect(g, b2 + 4, mY + 12, 30, 66, 4); g.fill();
    /* прицельная маркировка */
    g.fillStyle = '#c8a02a';
    g.font = 'bold 10px "Courier New"';
    g.textAlign = 'center';
    g.fillText('СКАНЕР · КОНТРОЛЬ КАЧЕСТВА', this.cx, mY - 8);
    g.textAlign = 'left';
    hazardStrip(g, b1 - 40, mY + 80, bw + 80, 8);
    /* лампы сканера */
    drawLamp(g, b1 - 19, mY + 45, 8, '#59d97a', this.flash > 0 ? this.flashOk : Math.sin(t * 3) > .2, false, t);
    drawLamp(g, b2 + 19, mY + 45, 8, '#ff5a4a', this.flash > 0 && !this.flashOk, this.flash > 0, t);
    /* глаз сканера сверху */
    g.fillStyle = '#0d1118';
    U.roundRect(g, this.cx - 40, mY - 4, 80, 14, 4); g.fill();
    g.fillStyle = this.flash > 0 ? (this.flashOk ? '#7dff9b' : '#ff5a4a') : 'rgba(120,255,170,.5)';
    g.beginPath(); g.ellipse(this.cx, mY + 3, 26, 4, 0, 0, TAU); g.fill();

    /* ===== опоры и пол ===== */
    g.fillStyle = '#2a313d';
    g.fillRect(b1 - 30, bb + 24, 22, 1046 - (bb + 24));
    g.fillRect(b2 + 8, bb + 24, 22, 1046 - (bb + 24));
    g.strokeStyle = '#12161f'; g.lineWidth = 2;
    g.strokeRect(b1 - 30, bb + 24, 22, 1046 - (bb + 24));
    g.strokeRect(b2 + 8, bb + 24, 22, 1046 - (bb + 24));
    hazardStrip(g, b1 - 34, 1034, bw + 68, 12);
    /* плашка зоны */
    g.fillStyle = '#0d1118';
    U.roundRect(g, b1 - 40, 1052, bw + 80, 20, 4); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.15)'; g.lineWidth = 1.5;
    U.roundRect(g, b1 - 40, 1052, bw + 80, 20, 4); g.stroke();
    g.fillStyle = '#8fa6c2';
    g.font = 'bold 10px "Courier New"';
    g.textAlign = 'center';
    g.fillText('ЗОНА 3 · КОНВЕЙЕР И СБЫТ', this.cx, 1066);
    g.textAlign = 'left';
  }

  drawOverlay(g, t) {
    const b1 = this.bandX1, b2 = this.bandX2;
    /* дежурный луч сканера */
    const scanning = this.game.items.some(i => i.scanning);
    g.save();
    if (scanning) {
      const it = this.game.items.find(i => i.scanning);
      const p = U.clamp(it.scanT, 0, 1);
      const y0 = it.y + it.h / 2 + 6;
      const y1 = it.y - it.h / 2 - 6;
      const by = U.lerp(y0, y1, U.easeInOutCubic(p));
      g.strokeStyle = 'rgba(120,255,170,.95)';
      g.lineWidth = 3;
      g.shadowColor = '#59ff9a';
      g.shadowBlur = 14;
      g.beginPath(); g.moveTo(b1 + 2, by); g.lineTo(b2 - 2, by); g.stroke();
      g.shadowBlur = 0;
      /* боковые лучи */
      g.strokeStyle = 'rgba(120,255,170,.4)';
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(b1 + 2, by); g.lineTo(b1 - 30, 601);
      g.moveTo(b2 - 2, by); g.lineTo(b2 + 30, 601);
      g.stroke();
    } else {
      const pulse = .25 + Math.sin(t * 4) * .15;
      g.strokeStyle = `rgba(120,255,170,${pulse})`;
      g.lineWidth = 2;
      g.beginPath(); g.moveTo(b1 + 2, this.scannerY); g.lineTo(b2 - 2, this.scannerY); g.stroke();
    }
    g.restore();

    /* вспышка результата по ленте */
    if (this.flash > 0) {
      g.save();
      g.globalAlpha = this.flash * .3;
      g.fillStyle = this.flashOk ? '#7dff9b' : '#ff4a3a';
      g.fillRect(b1, this.scannerY - 50, b2 - b1, 100);
      g.restore();
    }

    /* подсказка: положите на ленту */
    const gr = this.game.grabbed;
    if (gr) {
      g.save();
      const a = .4 + Math.sin(t * 6) * .25;
      g.strokeStyle = `rgba(140,220,255,${a})`;
      g.lineWidth = 3;
      g.setLineDash([10, 8]);
      g.lineDashOffset = -t * 36;
      U.roundRect(g, this.dropRect.x, this.dropRect.y, this.dropRect.w, this.dropRect.h, 10);
      g.stroke();
      g.setLineDash([]);
      g.font = 'bold 11px "Courier New"';
      g.textAlign = 'center';
      g.fillStyle = `rgba(190,235,255,${a + .3})`;
      g.fillText('НА ЛЕНТУ →', this.cx, this.dropRect.y + this.dropRect.h - 14);
      g.restore();
      g.textAlign = 'left';
    }
  }
}
