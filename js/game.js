/* ============================================================
   ORBITA-7 · game.js — Game: мир, зоны, ввод, цикл
   ============================================================ */
'use strict';

class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.W = 1920; this.H = 1080;
    this.state = 'title';        // title | play
    this.t = 0;

    this.sound = new SoundEngine();
    this.particles = new ParticleSystem(750);
    this.bg = new Background(this.W, this.H);

    this.credits = 0;
    this.creditsDisplay = 0;
    this.stats = { shipped: 0, defects: 0 };
    this.upgrades = { autoMelt: false, stabilizer: false, conveyor: false, magnet: false, antenna: false };
    this.upgradesCount = 0;
    this.bunkersTouched = false;

    this.items = [];
    this.grabbed = null;
    this.grabOff = { x: 0, y: 0 };
    this.control = null;         // активный контрол (станок / ТВ)
    this.mouse = { x: 960, y: 540 };
    this.cursor = 'default';
    this.toasts = [];

    /* ---- станки ---- */
    this.press = new Press(this);
    this.faceter = new Faceter(this);
    this.mat = new AssemblyMat(this);
    this.cal = new Calibrator(this);
    this.sealer = new Sealer(this);
    this.machines = [this.press, this.faceter, this.mat, this.cal, this.sealer];

    this.conveyor = new Conveyor(this);
    this.tv = new NewsTV(this);
    this.ui = new UI(this);

    /* ---- зона 1: бункеры ---- */
    this.bunkers = [
      { type: 'ore',         name: 'РУДНЫЙ СЛИТОК',      sub: 'МЕТАЛЛ · М-01',  y: 100, btn: null },
      { type: 'crystal_raw', name: 'СЫРОЙ КВАРЦ',        sub: 'КРИСТАЛЛ · К-04', y: 300, btn: null },
      { type: 'polymer',     name: 'ПОЛИМЕРНЫЕ ГРАНУЛЫ', sub: 'ПЛАСТИК · П-12',  y: 500, btn: null },
      { type: 'ampoule',     name: 'НЕЙРО-ГЕЛЬ · АМПУЛА', sub: 'ТЕХ. 1995 · НГ-95', y: 700, btn: null }
    ];
    this.bunkers.forEach(b => {
      b.rect = { x: 8, y: b.y, w: 268, h: 190 };
      b.btn = { x: 192, y: b.y + 128, w: 80, h: 44 };
      b.shelfY = b.y + 190 - 6;
      b.pressed = 0;
      b.cool = 0;
    });
    this.trash = { x: 8, y: 902, w: 268, h: 144 };

    /* ---- опоры (полки) для падения предметов ---- */
    this.ledges = [
      { x1: 6, x2: 1914, y: 1046, name: 'floor' },
      /* полки бункеров */
      ...this.bunkers.map(b => ({ x1: 24, x2: 260, y: b.shelfY, name: 'shelf' })),
      /* вершины станков */
      { x1: 300, x2: 940, y: 372, name: 'm1top' },
      { x1: 960, x2: 1580, y: 372, name: 'm2top' },
      { x1: 300, x2: 740, y: 726, name: 'm3top' },
      { x1: 760, x2: 1180, y: 726, name: 'm4top' },
      { x1: 1200, x2: 1580, y: 726, name: 'm5top' },
      /* полка авто-выброса пресса */
      { x1: 448, x2: 716, y: 612, name: 'presstray' },
      /* поддон запайщика */
      { x1: 1240, x2: 1422, y: 936, name: 'sealtray' },
      /* монтажный коврик (низ) */
      { x1: 324, x2: 716, y: 976, name: 'matbottom' }
    ];
    this.world = {
      gravity: 2500,
      ledges: this.ledges,
      W: this.W, H: this.H,
      onLand: (item, surf, impact) => this._onLand(item, surf, impact)
    };

    /* кружка-маскот на вершине огранщика */
    const mug = new Item('mug', 1520, 372 - 26);
    this.items.push(mug);

    /* первый запуск — показать справку один раз? показываем подсказку на HUD */
  }

  /* ==================== служебное ==================== */
  addItem(item) { this.items.push(item); return item; }

  toast(text, color, x, y) {
    this.toasts.push({ text, color, x, y, age: 0, life: 2.6 });
    if (this.toasts.length > 6) this.toasts.shift();
  }

  _onLand(item, surf, impact) {
    this.sound.thud(item.mat, U.clamp(impact / 850, .18, 1));
    if (impact > 300) this.particles.dust(item.x, item.y + item.h / 2, 4);
  }

  start() {
    if (this.state === 'play') return;
    this.state = 'play';
    this.sound.init();
    this.sound.resume();
    this.sound.click(1.1);
    this.toast('СМЕНА НАЧАТА · ДОБРО ПОЖАЛОВАТЬ НА ОРБИТУ-7', '#7dff9b', 960, 300);
    this.bunkersTouched = false;
  }

  /* ==================== ввод ==================== */
  pointerDown(p) {
    this.mouse = p;
    if (this.state === 'title') { this.start(); return; }
    this.sound.resume();

    /* оверлеи UI */
    if (this.ui.pointerDown(p)) return;
    if (this.ui.supplyOpen || this.ui.helpOpen) return;

    /* ТВ */
    if (this.tv.pointerDown(p)) { this.control = this.tv; return; }

    /* бункеры */
    for (const b of this.bunkers) {
      if (U.pointInRect(p.x, p.y, b.btn)) {
        if (b.cool <= 0) this._dispense(b);
        return;
      }
    }

    /* станки (сверху вниз по z-порядку неважно — rects не пересекаются) */
    for (const m of this.machines) {
      if (m.contains(p) && m.pointerDown(p)) { this.control = m; return; }
    }

    /* предметы — верхний в списке */
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      if (it.dead) continue;
      if (Math.abs(p.x - it.x) <= it.w / 2 + 6 && Math.abs(p.y - it.y) <= it.h / 2 + 6) {
        this._grab(it, p);
        return;
      }
    }
  }

  _grab(item, p) {
    /* вынимаем из слота */
    if (item.lodged) {
      const s = item.lodged;
      if (s.locked) { this.sound.errorBurst(); return; }
      s.item = null;
      item.lodged = null;
      if (s.id === 'clamp') { this.faceter.cut.held = false; this.sound.laser(false); }
    }
    if (item.onBelt) item.onBelt = false;
    this.grabbed = item;
    item.grabbed = true;
    item.flash = Math.max(item.flash, .6);
    this.grabOff.x = item.x - p.x;
    this.grabOff.y = item.y - p.y;
    this.sound.click(1.05);
  }

  pointerMove(p) {
    const prev = this.mouse;
    this.mouse = p;
    if (this.state !== 'play') return;

    if (this.control) {
      this.control.pointerMove(p);
      this._updateCursor(p);
      return;
    }
    if (this.ui.supplyOpen || this.ui.helpOpen) {
      this.ui.pointerMove(p);
      this._updateCursor(p);
      return;
    }
    this.ui.pointerMove(p);
    this.tv.pointerMove(p);
    /* если контрол захватил указатель */
    if (this.tv.drag) { this.control = this.tv; return; }
    for (const m of this.machines) {
      if (m.knobDrag || m.leverDrag || (m.cut && m.cut.held)) { this.control = m; return; }
    }
    this._updateCursor(p);
  }

  pointerUp(p) {
    this.mouse = p;
    if (this.state !== 'play') return;
    if (this.control) {
      this.control.pointerUp(p);
      this.control = null;
      return;
    }
    if (this.ui.supplyOpen || this.ui.helpOpen) { this.ui.pointerUp(p); return; }
    if (this.grabbed) this._drop(p);
  }

  pointerCancel() {
    if (this.control) { this.control.pointerCancel(); this.control = null; }
    if (this.grabbed) { this._drop(this.mouse); }
  }

  key(k) {
    if (k === 'Escape') {
      if (this.ui.helpOpen) { this.ui.helpOpen = false; this.sound.click(); }
      else if (this.ui.supplyOpen) { this.ui.supplyOpen = false; this.sound.click(); }
    }
    if (k === 'm' || k === 'M' || k === 'ь' || k === 'Ь') this.sound.toggleMute();
  }

  _drop(p) {
    const item = this.grabbed;
    this.grabbed = null;
    item.grabbed = false;
    item.z = 0;

    /* 1) шлюз-мусор */
    if (U.pointInRect(p.x, p.y, this.trash)) {
      this._dispose(item);
      return;
    }
    /* 2) слоты станков */
    for (const m of this.machines) {
      for (const s of m.slots) {
        if (s.contains(p) && s.canAccept(item)) { this._insert(s, item); return; }
      }
    }
    /* 2b) магнит */
    if (this.upgrades.magnet) {
      let best = null, bd = 150;
      for (const m of this.machines) {
        for (const s of m.slots) {
          if (!s.canAccept(item)) continue;
          const c = s.center();
          const d = U.dist(item.x, item.y, c.x, c.y);
          if (d < bd) { bd = d; best = s; }
        }
      }
      if (best) { this._insert(best, item); return; }
    }
    /* 3) конвейер */
    if (this.conveyor.canDrop(p)) {
      this.conveyor.place(item);
      return;
    }
    /* 4) свободное падение */

  }

  _insert(slot, item) {
    slot.item = item;
    item.lodged = slot;
    const pos = slot.posFor(item);
    item.x = pos.x; item.y = pos.y;
    item.vx = item.vy = 0;
    item.flash = 1;
    item.angle = 0;
    this.sound.snap();
    this.particles.dust(pos.x, pos.y + item.h / 2, 3);
  }

  _dispose(item) {
    item.lodged = null;
    item.onBelt = false;
    item.dead = false;
    item.dying = 0.01;
    item.vx = (this.trash.x + this.trash.w / 2 - item.x) * 4;
    item.vy = 160;
    this.sound.thud(item.mat, .8);
    if (item.defect) this.sound.beep(220, .18, .12, 'sawtooth');
    this.particles.dust(item.x, this.trash.y + 20, 6);
    this.toast('УТИЛИЗАЦИЯ · ШЛЮЗ 7-О', '#8fa6c2', 142, 880);
  }

  _dispense(b) {
    b.cool = .45;
    b.pressed = 1;
    this.bunkersTouched = true;
    const it = new Item(b.type, 142, b.shelfY - 96);
    it.vy = 40;
    this.addItem(it);
    this.sound.steam(.3, .3);
    this.sound.click(.8);
    this.particles.steam(142, b.shelfY - 60, 3, 26);
  }

  _updateCursor(p) {
    let cur = 'default';
    if (this.grabbed) cur = 'grabbing';
    else if (this.ui.hoverBtn || this.tv.hoverKnob) cur = 'pointer';
    else {
      for (let i = this.items.length - 1; i >= 0; i--) {
        const it = this.items[i];
        if (it.dead) continue;
        if (Math.abs(p.x - it.x) <= it.w / 2 + 4 && Math.abs(p.y - it.y) <= it.h / 2 + 4) {
          cur = 'grab'; break;
        }
      }
      if (cur === 'default') {
        for (const b of this.bunkers) if (U.pointInRect(p.x, p.y, b.btn)) cur = 'pointer';
      }
      if (cur === 'default' && (this.ui.supplyOpen || this.ui.helpOpen)) cur = 'default';
    }
    if (cur !== this.cursor) {
      this.cursor = cur;
      this.canvas.style.cursor = cur;
    }
  }

  /* ==================== update ==================== */
  update(dt) {
    this.t += dt;
    this.bg.update(dt);

    /* тосты */
    for (let i = this.toasts.length - 1; i >= 0; i--) {
      this.toasts[i].age += dt;
      if (this.toasts[i].age >= this.toasts[i].life) this.toasts.splice(i, 1);
    }
    this.creditsDisplay += (this.credits - this.creditsDisplay) * Math.min(1, dt * 5);

    if (this.state !== 'play') return;

    for (const b of this.bunkers) {
      if (b.cool > 0) b.cool -= dt;
      if (b.pressed > 0) b.pressed = Math.max(0, b.pressed - dt * 4);
    }

    for (const m of this.machines) m.update(dt);
    this.conveyor.update(dt);
    this.tv.update(dt);
    this.ui.update(dt);

    /* блокировка слотов во время циклов */
    this.press.mold.locked = (this.press.state === 'press' || this.press.state === 'melt' || this.press.state === 'rise');
    const sealBusy = this.sealer.state !== 'idle';
    this.sealer.coreSlot.locked = sealBusy;
    this.sealer.housingSlot.locked = sealBusy;

    /* предметы */
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      if (it.dead) { this.items.splice(i, 1); continue; }
      if (it.dying > 0) {
        it.dying += dt;
        it.x += (this.trash.x + this.trash.w / 2 - it.x) * dt * 3;
        it.y += 260 * dt;
        it.update(dt);
        if (it.dying > .7) this.items.splice(i, 1);
        continue;
      }
      it.update(dt);

      if (this.grabbed === it) {
        /* пружина к курсору — инерция и вес */
        const tx = this.mouse.x + this.grabOff.x;
        const ty = this.mouse.y + this.grabOff.y;
        const k = 210 / (0.6 + it.mass);
        const damp = 15;
        it.vx += ((tx - it.x) * k - it.vx * damp) * dt;
        it.vy += ((ty - it.y) * k - it.vy * damp) * dt;
        const sp = Math.hypot(it.vx, it.vy);
        const maxSp = 5200;
        if (sp > maxSp) { it.vx *= maxSp / sp; it.vy *= maxSp / sp; }
        it.x += it.vx * dt;
        it.y += it.vy * dt;
        it.z += (1 - it.z) * Math.min(1, dt * 12);
        /* границы */
        it.x = U.clamp(it.x, it.w / 2, this.W - it.w / 2);
        it.y = U.clamp(it.y, it.h / 2, this.H - 20);
      } else if (it.lodged) {
        const pos = it.lodged.posFor(it);
        it.x += (pos.x - it.x) * Math.min(1, dt * 14);
        it.y += (pos.y - it.y) * Math.min(1, dt * 14);
        it.vx = it.vy = 0;
        it.z += (0 - it.z) * Math.min(1, dt * 10);
        it.angle *= Math.pow(.001, dt);
      } else if (it.onBelt) {
        it.z += (0 - it.z) * Math.min(1, dt * 10);
      } else {
        it.z += (0 - it.z) * Math.min(1, dt * 8);
        it.step(dt, this.world);
      }
    }

    this.particles.update(dt);

    /* курсор */
    if (!this.control) this._updateCursor(this.mouse);
  }

  /* ==================== draw ==================== */
  draw() {
    const g = this.ctx;
    g.setTransform(this.dpr || 1, 0, 0, this.dpr || 1, 0, 0);
    g.clearRect(0, 0, this.W, this.H);

    if (this.state === 'title') {
      this.ui.drawTitle(g, this.t);
      this.bg.drawFilm(g);
      return;
    }

    const t = this.t;
    this.bg.drawSpace(g);
    this.bg.drawInterior(g);

    this._drawZoneLabels(g, t);
    this._drawBunkers(g, t);

    for (const m of this.machines) m.drawWorld(g, t);
    this.conveyor.drawBase(g, t);

    /* предметы */
    for (const it of this.items) it.draw(g);

    for (const m of this.machines) m.drawWorldOverlay(g, t);
    this.conveyor.drawOverlay(g, t);

    this.particles.draw(g);
    this.tv.draw(g, t);

    this.ui.draw(g, t);
    this.bg.drawGlass(g);
    this.bg.drawFilm(g);
  }

  _drawZoneLabels(g, t) {
    /* левая зона */
    g.save();
    g.fillStyle = '#0d1118';
    U.roundRect(g, 8, 64, 268, 26, 5); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.15)'; g.lineWidth = 1.5;
    U.roundRect(g, 8, 64, 268, 26, 5); g.stroke();
    g.fillStyle = '#ffd23a';
    g.font = 'bold 12px "Courier New"';
    g.textAlign = 'center';
    g.fillText('ЗОНА 1 · ПНЕВМО-БУНКЕРЫ', 142, 82);
    g.textAlign = 'left';
    g.restore();
  }

  _drawBunkers(g, t) {
    /* ===== бункеры ===== */
    for (const b of this.bunkers) {
      const r = b.rect;
      g.save();
      /* корпус */
      const bg = g.createLinearGradient(r.x, 0, r.x + r.w, 0);
      bg.addColorStop(0, '#2c3442');
      bg.addColorStop(.5, '#39424f');
      bg.addColorStop(1, '#252c38');
      g.fillStyle = bg;
      U.roundRect(g, r.x, r.y, r.w, r.h, 8); g.fill();
      g.strokeStyle = '#12161f'; g.lineWidth = 3;
      U.roundRect(g, r.x, r.y, r.w, r.h, 8); g.stroke();
      /* верхняя шапка */
      g.fillStyle = 'rgba(255,255,255,.14)';
      U.roundRect(g, r.x + 4, r.y + 4, r.w - 8, 8, 4); g.fill();
      /* шильдик */
      g.fillStyle = '#0d1118';
      U.roundRect(g, r.x + 12, r.y + 16, r.w - 24, 40, 4); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 1.5;
      U.roundRect(g, r.x + 12, r.y + 16, r.w - 24, 40, 4); g.stroke();
      g.fillStyle = '#e8f0fa';
      g.font = 'bold 13px "Courier New"';
      g.fillText(b.name, r.x + 22, r.y + 34);
      g.fillStyle = '#8fa6c2';
      g.font = '10px "Courier New"';
      g.fillText(b.sub, r.x + 22, r.y + 50);

      /* иконка сырья */
      const ix = r.x + 44, iy = r.y + 106;
      g.save();
      g.translate(ix, iy);
      g.scale(.62, .62);
      const iconItem = this._iconCache && this._iconCache[b.type];
      /* простая отрисовка через временный Item */
      if (!this._icons) {
        this._icons = {};
        for (const key of Object.keys(ITEM_TYPES)) {
          const tmp = new Item(key, 0, 0);
          this._icons[key] = tmp;
        }
      }
      const tmp = this._icons[b.type];
      tmp.x = 0; tmp.y = 0; tmp.angle = 0; tmp.z = 0;
      tmp.draw(g);
      g.restore();

      /* окно-желоб */
      g.fillStyle = '#0a0e14';
      U.roundRect(g, r.x + 84, r.y + 76, 92, 64, 5); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.1)'; g.lineWidth = 1.5;
      U.roundRect(g, r.x + 84, r.y + 76, 92, 64, 5); g.stroke();
      /* закруглённая полка-лоток */
      g.fillStyle = '#4a5468';
      U.roundRect(g, r.x + 16, b.shelfY - 8, r.w - 32, 10, 3); g.fill();
      g.fillStyle = 'rgba(255,255,255,.3)';
      g.fillRect(r.x + 18, b.shelfY - 7, r.w - 36, 2.5);
      g.strokeStyle = '#141923'; g.lineWidth = 1.5;
      U.roundRect(g, r.x + 16, b.shelfY - 8, r.w - 32, 10, 3); g.stroke();

      /* кнопка выдачи */
      const btn = b.btn;
      const hot = !this.ui.supplyOpen && !this.ui.helpOpen &&
        U.pointInRect(this.mouse.x, this.mouse.y, btn) && this.state === 'play';
      const press = b.pressed;
      const off = press * 4;
      g.fillStyle = 'rgba(0,0,0,.6)';
      U.roundRect(g, btn.x - 3, btn.y - 3, btn.w + 6, btn.h + 8, 7); g.fill();
      const bgr = g.createLinearGradient(0, btn.y, 0, btn.y + btn.h);
      bgr.addColorStop(0, hot ? '#63d17f' : '#4a8f5e');
      bgr.addColorStop(1, hot ? '#2f8a4a' : '#27603a');
      g.fillStyle = bgr;
      U.roundRect(g, btn.x, btn.y + off, btn.w, btn.h - off, 6); g.fill();
      g.strokeStyle = 'rgba(0,0,0,.7)'; g.lineWidth = 2;
      U.roundRect(g, btn.x, btn.y + off, btn.w, btn.h - off, 6); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.3)';
      U.roundRect(g, btn.x + 3, btn.y + 3 + off, btn.w - 6, 10, 4); g.fill();
      g.fillStyle = '#eaffef';
      g.font = 'bold 12px "Courier New"';
      g.textAlign = 'center';
      g.fillText('ВЫДАЧА ▼', btn.x + btn.w / 2, btn.y + btn.h / 2 + 5 + off);
      g.textAlign = 'left';

      /* индикатор готовности */
      const ready = b.cool <= 0;
      drawLamp(g, r.x + r.w - 26, r.y + 26, 6, ready ? '#59d97a' : '#ffb43a', true, !ready, t);

      /* мигающая подсказка новичку */
      if (!this.bunkersTouched && b.type === 'ore') {
        g.globalAlpha = .5 + Math.sin(t * 5) * .4;
        g.strokeStyle = '#ffd23a';
        g.lineWidth = 3;
        U.roundRect(g, btn.x - 6, btn.y - 6, btn.w + 12, btn.h + 12, 9);
        g.stroke();
        g.globalAlpha = 1;
        g.fillStyle = '#ffd23a';
        g.font = 'bold 12px "Courier New"';
        g.textAlign = 'center';
        g.fillText('◀ НАЖМИТЕ', btn.x - 84, btn.y + 28);
        g.textAlign = 'left';
      }
      g.restore();
    }

    /* ===== шлюз-мусорка ===== */
    const tr = this.trash;
    g.save();
    const tg = g.createLinearGradient(0, tr.y, 0, tr.y + tr.h);
    tg.addColorStop(0, '#333b49');
    tg.addColorStop(1, '#1d2430');
    g.fillStyle = tg;
    U.roundRect(g, tr.x, tr.y, tr.w, tr.h, 8); g.fill();
    g.strokeStyle = '#12161f'; g.lineWidth = 3;
    U.roundRect(g, tr.x, tr.y, tr.w, tr.h, 8); g.stroke();
    hazardStrip(g, tr.x + 8, tr.y + 8, tr.w - 16, 14);
    /* тёмная пасть */
    const hole = g.createRadialGradient(tr.x + tr.w / 2, tr.y + 86, 10, tr.x + tr.w / 2, tr.y + 86, 110);
    hole.addColorStop(0, '#000');
    hole.addColorStop(1, '#0a0d13');
    g.fillStyle = hole;
    g.beginPath();
    g.ellipse(tr.x + tr.w / 2, tr.y + 86, tr.w * .42, 44, 0, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(255,120,80,.4)';
    g.lineWidth = 3;
    g.stroke();
    /* подсветка при перетаскивании */
    if (this.grabbed) {
      g.strokeStyle = `rgba(255,140,90,${.5 + Math.sin(t * 6) * .35})`;
      g.lineWidth = 3;
      g.setLineDash([9, 7]);
      g.lineDashOffset = -t * 30;
      g.beginPath();
      g.ellipse(tr.x + tr.w / 2, tr.y + 86, tr.w * .42, 44, 0, 0, TAU);
      g.stroke();
      g.setLineDash([]);
    }
    g.fillStyle = '#ffb08a';
    g.font = 'bold 13px "Courier New"';
    g.textAlign = 'center';
    g.fillText('ШЛЮЗ-МУСОР', tr.x + tr.w / 2, tr.y + 40);
    g.font = '9px "Courier New"';
    g.fillStyle = 'rgba(255,180,150,.7)';
    g.fillText('БРАК И ОСТАТКИ · 7-О', tr.x + tr.w / 2, tr.y + 54);
    g.textAlign = 'left';
    g.restore();
  }
}
