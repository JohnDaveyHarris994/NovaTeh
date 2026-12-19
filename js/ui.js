/* ============================================================
   ORBITA-7 · ui.js — HUD, терминал снабжения, справка, титул
   ============================================================ */
'use strict';

const UPGRADES = [
  { id: 'autoMelt',   name: 'АВТО-ЛИТЕЙЩИК',                cost: 150, icon: '⚙',
    desc: 'Плавка металла и пластика в 2 раза быстрее,\nавто-выброс готовой детали на полку' },
  { id: 'stabilizer', name: 'СТАБИЛИЗАТОР ОСЦИЛЛОГРАФА',    cost: 250, icon: '∿',
    desc: 'Расширяет безопасную зелёную зону\nрезонансного калибратора (меньше «Резонанс-95»)' },
  { id: 'conveyor',   name: 'УСКОРИТЕЛЬ КОНВЕЙЕРА',         cost: 200, icon: '▲',
    desc: 'Лента и сканер работают быстрее,\n+25% премии за каждый принятый модуль' },
  { id: 'magnet',     name: 'МАГНИТНЫЙ ЗАХВАТ КУРСОРА',     cost: 300, icon: '∩',
    desc: 'Детали мягко примагничиваются к пазам\nстанков при поднесении' },
  { id: 'antenna',    name: 'УСИЛИТЕЛЬ АНТЕННЫ ТВ',         cost: 100, icon: '⌂',
    desc: 'Новые выпуски «Горизонтальных новостей»\nи секретные радиоперехваты с Земли' }
];

class UI {
  constructor(game) {
    this.game = game;
    this.supplyOpen = false;
    this.helpOpen = false;
    this.supplyAnim = 0;
    this.helpAnim = 0;
    this.hoverBtn = null;
    this.hoverUpgrade = null;
    /* прямоугольники кнопок HUD (мир) */
    this.btnMute = { x: 1556, y: 9, w: 46, h: 40 };
    this.btnHelp = { x: 1610, y: 9, w: 112, h: 40 };
    this.btnSupply = { x: 1730, y: 9, w: 182, h: 40 };
    this.titleAlpha = 1;
    this.started = false;
  }

  /* ================= ЗАГОЛОВОЧНЫЙ ЭКРАН ================= */
  drawTitle(g, t) {
    const W = 1920, H = 1080;
    g.fillStyle = '#04060c';
    g.fillRect(0, 0, W, H);
    /* космос */
    this.game.bg.drawSpace(g);
    /* затемнение */
    const dim = g.createLinearGradient(0, 0, 0, H);
    dim.addColorStop(0, 'rgba(4,8,16,.55)');
    dim.addColorStop(.5, 'rgba(4,8,16,.78)');
    dim.addColorStop(1, 'rgba(2,4,8,.92)');
    g.fillStyle = dim;
    g.fillRect(0, 0, W, H);

    /* рамка терминала */
    g.strokeStyle = 'rgba(120,220,160,.5)';
    g.lineWidth = 2;
    U.roundRect(g, 360, 130, 1200, 820, 10);
    g.stroke();
    g.fillStyle = 'rgba(8,20,14,.72)';
    U.roundRect(g, 360, 130, 1200, 820, 10);
    g.fill();

    g.textAlign = 'center';
    /* логотип */
    g.fillStyle = '#7dff9b';
    g.font = 'bold 30px "Courier New"';
    U.trackedText(g, 'ФЕДЕРАЛЬНЫЙ ИССЛЕДОВАТЕЛЬСКИЙ ГЕОМЕТРИЧЕСКИЙ УНИВЕРСИТЕТ', 960, 200, 1.5, 'center');
    g.font = 'bold 92px "Courier New"';
    g.fillStyle = '#eaffef';
    g.shadowColor = '#3fdc7a';
    g.shadowBlur = 26;
    U.trackedText(g, 'ОРБИТА-7', 960, 330, 8, 'center');
    g.shadowBlur = 0;
    g.font = 'bold 44px "Courier New"';
    g.fillStyle = '#ffd23a';
    U.trackedText(g, 'Л И Н И Я   Ф И Г У', 960, 400, 4, 'center');

    /* лор */
    g.font = '17px "Courier New"';
    g.fillStyle = 'rgba(200,230,215,.9)';
    const lore = [
      '1995 год. Учёные ФИГУ создали бионический нейро-протез — и прославились.',
      'Но на определённых частотах резонанса прибор поражал нервную активность мозга,',
      'вызывая церебральный паралич. Скандал замяли. Технологии ушли в сервисных',
      'роботов — «Френов», а сборка нейро-модулей — на орбиту, подальше от земных проверок.',
      '',
      'Вы — оператор ручной линии станции «Орбита-7». Ваш верстак: сырьё, пять станков,',
      'конвейер сбыта и старый ЭЛТ-телевизор с новостями ФИГУ.',
      '',
      'Соблюдайте геометрию. Следите за частотой. Не дайте «Резонансу-95» унести ядро.'
    ];
    lore.forEach((ln, i) => g.fillText(ln, 960, 480 + i * 30));

    /* мигающий вход */
    const blink = .55 + Math.sin(t * 3.4) * .45;
    g.globalAlpha = blink;
    g.fillStyle = '#7dff9b';
    g.font = 'bold 26px "Courier New"';
    U.trackedText(g, '▶ НАЖМИТЕ ДЛЯ НАЧАЛА СМЕНЫ ◀', 960, 860, 3, 'center');
    g.globalAlpha = 1;

    g.font = '13px "Courier New"';
    g.fillStyle = 'rgba(150,180,165,.55)';
    g.fillText('мышь — перетаскивание · звук процедурный (Web Audio) · 1995+ · СЕКТОР 7', 960, 915);
    g.textAlign = 'left';
  }

  /* ================= HUD ================= */
  drawHUD(g, t) {
    const W = 1920;
    /* панель */
    const bar = g.createLinearGradient(0, 0, 0, 58);
    bar.addColorStop(0, '#252c39');
    bar.addColorStop(.5, '#1b212c');
    bar.addColorStop(1, '#12161f');
    g.fillStyle = bar;
    g.fillRect(0, 0, W, 58);
    g.fillStyle = 'rgba(255,255,255,.16)';
    g.fillRect(0, 0, W, 2);
    g.fillStyle = 'rgba(0,0,0,.7)';
    g.fillRect(0, 55, W, 3);

    /* логотип */
    g.save();
    /* иконка орбиты */
    g.strokeStyle = '#7dff9b';
    g.lineWidth = 2;
    g.beginPath(); g.ellipse(30, 29, 20, 9, -.5, 0, TAU); g.stroke();
    g.fillStyle = '#54a8ff';
    g.beginPath(); g.arc(30, 29, 6, 0, TAU); g.fill();
    g.fillStyle = '#ffd23a';
    g.beginPath(); g.arc(30 + 17, 29 - 8, 3, 0, TAU); g.fill();
    g.fillStyle = '#eaffef';
    g.font = 'bold 19px "Courier New"';
    g.fillText('ОРБИТА-7', 62, 26);
    g.fillStyle = '#8fa6c2';
    g.font = '10px "Courier New"';
    g.fillText('ЛИНИЯ ФИГУ · СМЕНА А', 62, 42);
    g.restore();

    /* разделитель */
    g.fillStyle = 'rgba(255,255,255,.1)';
    g.fillRect(268, 10, 1.5, 38);

    /* кредиты */
    const gr = this.game;
    g.font = 'bold 11px "Courier New"';
    g.fillStyle = '#8fa6c2';
    g.fillText('КРЕДИТЫ', 292, 22);
    g.font = 'bold 24px "Courier New"';
    g.fillStyle = '#7dff9b';
    g.shadowColor = 'rgba(125,255,155,.5)';
    g.shadowBlur = 8;
    g.fillText(Math.round(gr.creditsDisplay) + ' КР', 292, 47);
    g.shadowBlur = 0;

    g.font = 'bold 11px "Courier New"';
    g.fillStyle = '#8fa6c2';
    g.fillText('МОДУЛЕЙ СДАНО', 470, 22);
    g.font = 'bold 20px "Courier New"';
    g.fillStyle = '#cfe4ff';
    g.fillText(String(gr.stats.shipped).padStart(3, '0'), 470, 46);

    g.font = 'bold 11px "Courier New"';
    g.fillStyle = '#8fa6c2';
    g.fillText('БРАК', 610, 22);
    g.font = 'bold 20px "Courier New"';
    g.fillStyle = gr.stats.defects > 0 ? '#ff7a6a' : '#cfe4ff';
    g.fillText(String(gr.stats.defects).padStart(3, '0'), 610, 46);

    /* подсказка-статус смены */
    g.font = '11px "Courier New"';
    g.fillStyle = 'rgba(150,175,205,.75)';
    g.fillText(this._hintText(), 720, 34);

    /* кнопки */
    this._hudButton(g, this.btnMute, gr.sound.muted ? '🔇' : '🔊', this.hoverBtn === 'mute', true);
    this._hudButton(g, this.btnHelp, '? СПРАВКА', this.hoverBtn === 'help');
    this._hudButton(g, this.btnSupply, 'СНАБЖЕНИЕ ФИГУ ▸', this.hoverBtn === 'supply', false, '#3f6d4e');
    if (gr.upgradesCount > 0) {
      g.fillStyle = '#7dff9b';
      g.font = 'bold 10px "Courier New"';
      g.textAlign = 'right';
      g.fillText('АПГРЕЙДОВ: ' + gr.upgradesCount + '/5', this.btnSupply.x - 10, 34);
      g.textAlign = 'left';
    }
  }

  _hintText() {
    const gr = this.game;
    if (gr.stats.shipped + gr.stats.defects === 0) {
      if (!gr.bunkersTouched) return 'НАЧАЛО: ВОЗЬМИТЕ СЫРЬЁ С БУНКЕРОВ СЛЕВА';
      return 'ЦЕПОЧКА: СЫРЬЁ → ПРЕСС → ОГРАНЩИК → КОВРИК → КАЛИБРАТОР → ЗАПАЙЩИК → ЛЕНТА';
    }
    if (gr.credits < 100) return 'КРЕДИТОВ МАЛО · ОТПРАВЛЯЙТЕ МОДУЛИ НА ЛЕНТУ';
    return 'ФИГУ НАБЛЮДАЕТ · ГЕОМЕТРИЯ ДОЛЖНА БЫТЬ ИДЕАЛЬНОЙ';
  }

  _hudButton(g, rect, label, hot, iconOnly = false, base = '#2b3442') {
    const gr = this.game;
    const pressed = false;
    g.save();
    const bg = g.createLinearGradient(0, rect.y, 0, rect.y + rect.h);
    if (hot) { bg.addColorStop(0, '#3d4f63'); bg.addColorStop(1, '#2a3646'); }
    else { bg.addColorStop(0, base); bg.addColorStop(1, '#1d232e'); }
    g.fillStyle = bg;
    U.roundRect(g, rect.x, rect.y, rect.w, rect.h, 6); g.fill();
    g.strokeStyle = hot ? 'rgba(160,230,190,.6)' : 'rgba(0,0,0,.6)';
    g.lineWidth = 1.5;
    U.roundRect(g, rect.x, rect.y, rect.w, rect.h, 6); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.2)';
    U.roundRect(g, rect.x + 2, rect.y + 2, rect.w - 4, 8, 4); g.fill();
    g.fillStyle = hot ? '#eaffef' : '#c6d4e6';
    g.font = iconOnly ? '16px "Courier New"' : 'bold 13px "Courier New"';
    g.textAlign = 'center';
    g.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 5);
    g.restore();
    g.textAlign = 'left';
  }

  /* ================= ТЕРМИНАЛ СНАБЖЕНИЯ ================= */
  drawSupply(g, t) {
    const a = this.supplyAnim;
    g.save();
    g.globalAlpha = a;
    g.fillStyle = 'rgba(3,6,10,.78)';
    g.fillRect(0, 0, 1920, 1080);

    const px = 430, py = 130, pw = 1060, ph = 820;
    /* корпус терминала */
    const bg = g.createLinearGradient(0, py, 0, py + ph);
    bg.addColorStop(0, '#26303c');
    bg.addColorStop(1, '#161c26');
    g.fillStyle = bg;
    U.roundRect(g, px - 14, py - 14, pw + 28, ph + 28, 12); g.fill();
    g.strokeStyle = '#0a0d13'; g.lineWidth = 4;
    U.roundRect(g, px - 14, py - 14, pw + 28, ph + 28, 12); g.stroke();
    /* экран */
    g.fillStyle = '#04120a';
    U.roundRect(g, px, py, pw, ph, 8); g.fill();
    g.save();
    U.roundRect(g, px, py, pw, ph, 8);
    g.clip();
    /* сканлайны */
    g.fillStyle = 'rgba(90,255,150,.03)';
    for (let y = py; y < py + ph; y += 4) g.fillRect(px, y, pw, 2);

    /* заголовок */
    g.fillStyle = '#59ff9a';
    g.font = 'bold 22px "Courier New"';
    g.fillText('▶ СНАБЖЕНИЕ ФИГУ · ТЕРМИНАЛ 7-О', px + 30, py + 48);
    g.font = '13px "Courier New"';
    g.fillStyle = 'rgba(120,255,170,.75)';
    g.fillText('ВАШ БАЛАНС: ' + Math.round(this.game.credits) + ' КР', px + 30, py + 76);
    g.textAlign = 'right';
    g.fillText('ЗАВОДСКИЙ КАТАЛОГ 1995+', px + pw - 30, py + 76);
    g.textAlign = 'left';
    g.fillStyle = 'rgba(90,255,150,.4)';
    g.fillRect(px + 30, py + 92, pw - 60, 2);

    /* список улучшений */
    UPGRADES.forEach((up, i) => {
      const ry = py + 108 + i * 126;
      const owned = this.game.upgrades[up.id];
      const canBuy = !owned && this.game.credits >= up.cost;
      const hot = this.hoverUpgrade === i;
      /* строка */
      g.fillStyle = hot ? 'rgba(70,220,130,.12)' : 'rgba(60,200,120,.05)';
      U.roundRect(g, px + 24, ry, pw - 48, 116, 6); g.fill();
      g.strokeStyle = owned ? 'rgba(90,255,150,.6)' : hot ? 'rgba(140,255,190,.7)' : 'rgba(90,255,150,.25)';
      g.lineWidth = hot ? 2.5 : 1.5;
      U.roundRect(g, px + 24, ry, pw - 48, 116, 6); g.stroke();

      /* иконка */
      g.fillStyle = owned ? 'rgba(90,255,150,.3)' : 'rgba(90,255,150,.14)';
      U.roundRect(g, px + 42, ry + 22, 74, 74, 8); g.fill();
      g.fillStyle = '#7dff9b';
      g.font = 'bold 40px "Courier New"';
      g.textAlign = 'center';
      g.fillText(up.icon, px + 79, ry + 74);
      g.textAlign = 'left';

      /* текст */
      g.fillStyle = owned ? '#aaffc8' : '#eaffef';
      g.font = 'bold 17px "Courier New"';
      g.fillText(up.name, px + 140, ry + 34);
      g.font = '13px "Courier New"';
      g.fillStyle = 'rgba(170,235,195,.8)';
      up.desc.split('\n').forEach((ln, li) => g.fillText(ln, px + 140, ry + 58 + li * 19));

      /* кнопка */
      const bx = px + pw - 216, by = ry + 34, bw = 174, bwid = 52;
      if (owned) {
        g.fillStyle = 'rgba(90,255,150,.2)';
        U.roundRect(g, bx, by, bw, bwid, 6); g.fill();
        g.strokeStyle = 'rgba(90,255,150,.7)'; g.lineWidth = 2;
        U.roundRect(g, bx, by, bw, bwid, 6); g.stroke();
        g.fillStyle = '#7dff9b';
        g.font = 'bold 16px "Courier New"';
        g.textAlign = 'center';
        g.fillText('✓ УСТАНОВЛЕНО', bx + bw / 2, by + 33);
      } else {
        g.fillStyle = canBuy ? (hot ? '#4fe08a' : '#2f9d5f') : '#2a3d33';
        U.roundRect(g, bx, by, bw, bwid, 6); g.fill();
        g.strokeStyle = canBuy ? '#0f3d23' : '#1a2620'; g.lineWidth = 2;
        U.roundRect(g, bx, by, bw, bwid, 6); g.stroke();
        if (canBuy && hot) {
          g.strokeStyle = '#aaffc8';
          g.lineWidth = 2.5;
          U.roundRect(g, bx - 2, by - 2, bw + 4, bwid + 4, 8); g.stroke();
        }
        g.fillStyle = canBuy ? '#eaffef' : 'rgba(200,220,210,.4)';
        g.font = 'bold 17px "Courier New"';
        g.textAlign = 'center';
        g.fillText(up.cost + ' КР', bx + bw / 2, by + 33);
      }
      g.textAlign = 'left';
    });

    /* подвал */
    g.fillStyle = 'rgba(120,255,170,.6)';
    g.font = '13px "Courier New"';
    g.textAlign = 'center';
    g.fillText('Нажмите [ESC] или кнопку ниже, чтобы вернуться на линию', px + pw / 2, py + ph - 62);
    g.textAlign = 'left';

    /* кнопка закрыть */
    const cb = this._supplyCloseRect();
    const hotC = this.hoverBtn === 'supplyClose';
    g.fillStyle = hotC ? '#3d4f63' : '#2b3442';
    U.roundRect(g, cb.x, cb.y, cb.w, cb.h, 6); g.fill();
    g.strokeStyle = hotC ? 'rgba(160,230,190,.6)' : 'rgba(0,0,0,.6)';
    g.lineWidth = 1.5;
    U.roundRect(g, cb.x, cb.y, cb.w, cb.h, 6); g.stroke();
    g.fillStyle = '#eaffef';
    g.font = 'bold 14px "Courier New"';
    g.textAlign = 'center';
    g.fillText('◀ ВЕРНУТЬСЯ НА ЛИНИЮ', cb.x + cb.w / 2, cb.y + cb.h / 2 + 5);
    g.textAlign = 'left';

    g.restore();

    /* виньетка ЭЛТ */
    const v = g.createRadialGradient(960, 540, 420, 960, 540, 900);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(0,20,8,.4)');
    g.fillStyle = v;
    g.fillRect(0, 0, 1920, 1080);
    g.restore();
  }
  _supplyCloseRect() { return { x: 810, y: 866, w: 300, h: 46 }; }

  /* ================= СПРАВКА ================= */
  drawHelp(g, t) {
    g.save();
    g.globalAlpha = this.helpAnim;
    g.fillStyle = 'rgba(3,6,10,.8)';
    g.fillRect(0, 0, 1920, 1080);

    const px = 330, py = 120, pw = 1260, ph = 840;
    const bg = g.createLinearGradient(0, py, 0, py + ph);
    bg.addColorStop(0, '#232b38');
    bg.addColorStop(1, '#141a24');
    g.fillStyle = bg;
    U.roundRect(g, px, py, pw, ph, 12); g.fill();
    g.strokeStyle = '#0a0d13'; g.lineWidth = 4;
    U.roundRect(g, px, py, pw, ph, 12); g.stroke();

    g.fillStyle = '#ffd23a';
    g.font = 'bold 24px "Courier New"';
    g.fillText('ИНСТРУКЦИЯ ОПЕРАТОРА · ЛИНИЯ ФИГУ', px + 40, py + 54);
    g.fillStyle = 'rgba(255,255,255,.25)';
    g.fillRect(px + 40, py + 68, pw - 80, 2);

    /* цепочка */
    const steps = [
      ['1. СЫРЬЁ', 'Кнопки бункеров слева:', 'руда · кварц · полимер · гель'],
      ['2. ПРЕСС №1', 'Руда → плату,', 'полимер → корпус Френа'],
      ['3. ОГРАНЩИК №2', 'Ведите лазер по контуру', 'СПОКОЙНО — иначе трещина'],
      ['4. КОВРИК №3', 'Плата + кристалл +', 'заливка геля из ампулы'],
      ['5. КАЛИБРАТОР №4', 'Совместите две волны', 'и не входите в «Резонанс-95»!'],
      ['6. ЗАПАЙЩИК №5', 'Ядро + корпус =', 'готовый модуль «Френ»'],
      ['7. ЛЕНТА → СБЫТ', 'Модуль на конвейер:', 'сканер выдаёт кредиты']
    ];
    const cols = 4, cw = 274, chh = 168;
    steps.forEach((st, i) => {
      const col = i % cols, row = (i / cols) | 0;
      const x = px + 46 + col * (cw + 16);
      const y = py + 100 + row * (chh + 44);
      g.fillStyle = 'rgba(90,200,140,.08)';
      U.roundRect(g, x, y, cw, chh, 8); g.fill();
      g.strokeStyle = 'rgba(120,240,170,.45)';
      g.lineWidth = 2;
      U.roundRect(g, x, y, cw, chh, 8); g.stroke();
      g.fillStyle = '#7dff9b';
      g.font = 'bold 16px "Courier New"';
      g.fillText(st[0], x + 16, y + 32);
      g.fillStyle = '#dceaf5';
      g.font = '13px "Courier New"';
      g.fillText(st[1], x + 16, y + 66);
      g.fillText(st[2], x + 16, y + 88);
      /* стрелка */
      if (i < steps.length - 1 && col < cols - 1) {
        g.fillStyle = 'rgba(255,210,58,.8)';
        g.font = 'bold 22px "Courier New"';
        g.fillText('→', x + cw - 4, y + chh / 2 + 8);
      }
    });

    /* управление */
    const cy = py + 100 + 2 * (chh + 44) + 8;
    g.fillStyle = 'rgba(255,210,58,.12)';
    U.roundRect(g, px + 46, cy, pw - 92, 150, 8); g.fill();
    g.strokeStyle = 'rgba(255,210,58,.5)'; g.lineWidth = 2;
    U.roundRect(g, px + 46, cy, pw - 92, 150, 8); g.stroke();
    g.fillStyle = '#ffd23a';
    g.font = 'bold 15px "Courier New"';
    g.fillText('УПРАВЛЕНИЕ', px + 66, cy + 30);
    g.fillStyle = '#e8f0fa';
    g.font = '14px "Courier New"';
    const hints = [
      '• Перетаскивайте любые предметы мышью — у них вес и инерция.',
      '• Рычаг пресса — тянуть вниз. Ручки калибратора — вращать. Кнопки — нажимать.',
      '• Трещину кристалла и «Резонанс-95» выбрасывайте в шлюз-мусорку слева снизу.',
      '• Ручки ТВ крутятся кликом/перетаскиванием. Mute — в правом верхнем углу.'
    ];
    hints.forEach((h, i) => g.fillText(h, px + 66, cy + 58 + i * 24));

    /* кнопка закрыть */
    const cb = { x: px + pw / 2 - 150, y: py + ph - 64, w: 300, h: 44 };
    const hot = this.hoverBtn === 'helpClose';
    g.fillStyle = hot ? '#3d4f63' : '#2b3442';
    U.roundRect(g, cb.x, cb.y, cb.w, cb.h, 6); g.fill();
    g.strokeStyle = hot ? 'rgba(160,230,190,.6)' : 'rgba(0,0,0,.6)';
    g.lineWidth = 1.5;
    U.roundRect(g, cb.x, cb.y, cb.w, cb.h, 6); g.stroke();
    g.fillStyle = '#eaffef';
    g.font = 'bold 14px "Courier New"';
    g.textAlign = 'center';
    g.fillText('◀ ПОНЯЛ · К РАБОТЕ', cb.x + cb.w / 2, cb.y + cb.h / 2 + 5);
    g.textAlign = 'left';
    g.restore();
  }
  _helpCloseRect() { return { x: 330 + 1260 / 2 - 150, y: 120 + 840 - 64, w: 300, h: 44 }; }

  /* ================= тосты ================= */
  drawToasts(g, t) {
    for (const to of this.game.toasts) {
      const k = to.age / to.life;
      const alpha = k < .15 ? k / .15 : (k > .75 ? (1 - k) / .25 : 1);
      const rise = U.easeOutCubic(Math.min(1, to.age * 2)) * 34;
      g.save();
      g.globalAlpha = U.clamp(alpha, 0, 1);
      g.font = 'bold 17px "Courier New"';
      const tw = g.measureText(to.text).width + 26;
      g.fillStyle = 'rgba(6,10,16,.88)';
      U.roundRect(g, to.x - tw / 2, to.y - 26 - rise, tw, 30, 6); g.fill();
      g.strokeStyle = to.color;
      g.lineWidth = 2;
      U.roundRect(g, to.x - tw / 2, to.y - 26 - rise, tw, 30, 6); g.stroke();
      g.fillStyle = to.color;
      g.textAlign = 'center';
      g.fillText(to.text, to.x, to.y - 5 - rise);
      g.restore();
      g.textAlign = 'left';
    }
  }

  /* ================= общий рисунок ================= */
  draw(g, t) {
    this.drawHUD(g, t);
    if (this.supplyAnim > 0) this.drawSupply(g, t);
    if (this.helpAnim > 0) this.drawHelp(g, t);
    this.drawToasts(g, t);
  }

  update(dt) {
    const targetS = this.supplyOpen ? 1 : 0;
    const targetH = this.helpOpen ? 1 : 0;
    this.supplyAnim += (targetS - this.supplyAnim) * Math.min(1, dt * 10);
    this.helpAnim += (targetH - this.helpAnim) * Math.min(1, dt * 10);
    if (Math.abs(this.supplyAnim - targetS) < .003) this.supplyAnim = targetS;
    if (Math.abs(this.helpAnim - targetH) < .003) this.helpAnim = targetH;
  }

  /* ---------------- ввод ---------------- */
  pointerMove(p) {
    this.hoverBtn = null;
    this.hoverUpgrade = null;
    if (this.helpOpen) {
      if (U.pointInRect(p.x, p.y, this._helpCloseRect())) this.hoverBtn = 'helpClose';
      return this.helpOpen;
    }
    if (this.supplyOpen) {
      if (U.pointInRect(p.x, p.y, this._supplyCloseRect())) { this.hoverBtn = 'supplyClose'; return true; }
      UPGRADES.forEach((up, i) => {
        const ry = 130 + 108 + i * 126;
        if (p.x >= 454 && p.x <= 454 + 1060 - 48 && p.y >= ry && p.y <= ry + 112) {
          this.hoverUpgrade = i;
        }
      });
      return true;
    }
    if (U.pointInRect(p.x, p.y, this.btnMute)) this.hoverBtn = 'mute';
    else if (U.pointInRect(p.x, p.y, this.btnHelp)) this.hoverBtn = 'help';
    else if (U.pointInRect(p.x, p.y, this.btnSupply)) this.hoverBtn = 'supply';
    return !!this.hoverBtn;
  }

  pointerDown(p) {
    if (this.helpOpen) {
      if (U.pointInRect(p.x, p.y, this._helpCloseRect())) {
        this.helpOpen = false;
        this.game.sound.click();
        return true;
      }
      return true;   /* блокируем мир */
    }
    if (this.supplyOpen) {
      if (U.pointInRect(p.x, p.y, this._supplyCloseRect())) {
        this.supplyOpen = false;
        this.game.sound.click();
        return true;
      }
      UPGRADES.forEach((up, i) => {
        const ry = 130 + 108 + i * 126;
        if (p.x >= 454 && p.x <= 454 + 1060 - 48 && p.y >= ry && p.y <= ry + 112) {
          this._buy(up);
        }
      });
      return true;
    }
    if (U.pointInRect(p.x, p.y, this.btnMute)) {
      const m = this.game.sound.toggleMute();
      if (!m) this.game.sound.click();
      this.game.sound.click(1.4);
      return true;
    }
    if (U.pointInRect(p.x, p.y, this.btnHelp)) {
      this.helpOpen = true;
      this.game.sound.click();
      return true;
    }
    if (U.pointInRect(p.x, p.y, this.btnSupply)) {
      this.supplyOpen = true;
      this.game.sound.click();
      return true;
    }
    return false;
  }

  _buy(up) {
    const gr = this.game;
    if (gr.upgrades[up.id]) return;
    if (gr.credits < up.cost) {
      gr.sound.errorBurst();
      gr.toast('НЕДОСТАТОЧНО КРЕДИТОВ', '#ff6a4a', 960, 300);
      return;
    }
    gr.credits -= up.cost;
    gr.upgrades[up.id] = true;
    gr.upgradesCount++;
    gr.sound.cash(2);
    gr.sound.beep(1320, .12, .18);
    gr.toast('УСТАНОВЛЕНО: ' + up.name, '#7dff9b', 960, 300);
    if (up.id === 'antenna') {
      gr.tv.newsT = 0;
      gr.tv.speaking = 4;
      gr.toast('ТВ: ДОСТУПЕН КАНАЛ «ПЕРЕХВАТ»', '#ffd23a', 960, 340);
    }
  }

  pointerUp() { return false; }
}
