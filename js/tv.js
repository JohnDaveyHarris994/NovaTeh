/* ============================================================
   ORBITA-7 · tv.js — NewsTV: ЭЛТ с «Горизонтальными новостями»
   ============================================================ */
'use strict';

const NEWS_MAIN = [
  {
    head: 'ФИГУ ЗАПУСТИЛА НОВУЮ ЛИНИЮ «ФРЕН-7»',
    body: 'Орбитальный комплекс Орбита-7 принял очередную партию сервисных роботов. Руководство подчёркивает: геометрия нейро-модулей идеальна, как и задумано в 1995 году.'
  },
  {
    head: 'ГОРИЗОНТ: ТРИУМФ ЧИСТОЙ ГЕОМЕТРИИ',
    body: 'Коллектив ФИГУ отмечен ведомственной премией. Октакедры, октаэдры и сферы — вот формула успеха новой эпохи сервисной робототехники.'
  },
  {
    head: 'СБОРКА ПЕРЕНЕСЕНА НА ОРБИТУ',
    body: 'Земные проверки замедляли прогресс. Теперь нейро-модули собираются в невесомости, под бдительным оком операторов ручной линии.'
  },
  {
    head: 'ПОТРЕБИТЕЛИ ОЦЕНИЛИ «ФРЕНОВ»',
    body: 'Домашние роботы серии «Френ» получили высшие оценки. Единственное замечание: иногда издают звук, похожий на гудение трансформатора.'
  },
  {
    head: 'НАГРАЖДЕНИЕ ЛУЧШИХ ОПЕРАТОРОВ',
    body: 'Лучшие операторы месяца получат дополнительный бонус и право на дополнительный отдых. Напоминаем: брак на линии недопустим.'
  },
  {
    head: 'ЗЕМЛЯ И ОРБИТА: ЕДИНЫЙ КОНТУР',
    body: 'Планета видна из широкого бронестекла станции. Ночные огни городов пульсируют — за каждым огоньком живёт потенциальный клиент ФИГУ.'
  },
  {
    head: '1995: ИНЦИДЕНТ ЗАКРЫТ',
    body: 'Комиссия ФИГУ подвела итоги испытаний бионического прототипа. Материалы дела признаны устаревшими. Подробности — по запросу.',
    hint: true
  },
  {
    head: 'СЕРВИСНЫЕ РОБОТЫ: РЕКОРД СМЕНЫ',
    body: 'Смена на Орбите-7 закрыта с рекордным показателем. Операторам вменяется сохранять темп и не отвлекаться на помехи на мониторах.'
  }
];

const NEWS_ANTENNA = [
  {
    head: 'ПЕРЕХВАТ 144.6 МГЦ · РАСШИФРОВКА',
    body: '«...резонанс на определённых частотах не контролируется... испытуемые потеряли моторику... церебральный паралич в 40% случаев...» — фрагмент протокола 1995 года.'
  },
  {
    head: 'ПЕРЕХВАТ 144.6 МГЦ · СВЯЗЬ ЗЕМЛЯ-ОРБИТА',
    body: '«...передача сборки на станцию — единственный способ уйти от земных экспертиз. ФИГУ знает, что ищут. Продолжайте...» — источник не установлен.'
  },
  {
    head: 'ШИФРОВАННАЯ СВОДКА · ЧАСТОТА 7.3',
    body: '«...партия "Френ-7" содержит резонансный контур... активация при контакте с...» — пакет повреждён, декодирование продолжается.'
  },
  {
    head: 'ПЕРЕХВАТ 144.6 МГЦ · ОБРАЩЕНИЕ',
    body: '«Мери Зовский не существует. Диктор — корпоративный генератор. Смотрите на руки, не на экран. Считайте кристаллы...» — сигнал потерян.'
  }
];

class NewsTV {
  constructor(game) {
    this.game = game;
    this.x = 904; this.y = 64; this.w = 396; this.h = 272;
    this.sw = { x: 16, y: 14, w: 268, h: 232 };    // экран (локально)
    this.knobs = {
      volume: { x: 336, y: 66, r: 25, value: 2 },
      channel: { x: 336, y: 152, r: 25, value: 0 }
    };
    this.drag = null;
    this.dragAcc = 0;
    this.newsIdx = 0;
    this.newsT = 0;
    this.speaking = 0;
    this.blipT = 0;
    this.sway = 0;
    this.swayVel = 0;
    this.noiseT = 0;
    this.noiseFrame = 0;
    this.noiseFrames = [];
    this.tickerX = 0;
    this.hoverKnob = null;
    this._buildNoise();
    this.staticLevel = 0;
  }

  _buildNoise() {
    for (let f = 0; f < 4; f++) {
      const c = document.createElement('canvas');
      c.width = 134; c.height = 116;
      const g = c.getContext('2d');
      const img = g.createImageData(134, 116);
      for (let i = 0; i < img.data.length; i += 4) {
        const v = Math.random() * 255 | 0;
        const w = Math.random() > .93 ? 255 : v;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = w;
        img.data[i + 3] = 255;
      }
      g.putImageData(img, 0, 0);
      /* горизонтальные сноски помех */
      for (let s = 0; s < 5; s++) {
        g.fillStyle = `rgba(255,255,255,${Math.random() * .5})`;
        g.fillRect(0, Math.random() * 116, 134, 1 + Math.random() * 3);
      }
      this.noiseFrames.push(c);
    }
  }

  get volume() { return this.knobs.volume.value; }
  get channel() { return this.knobs.channel.value; }
  newsList() {
    if (this.channel === 2) return NEWS_ANTENNA;
    return NEWS_MAIN.slice();
  }
  currentNews() {
    const l = this.newsList();
    return l[this.newsIdx % l.length];
  }

  update(dt) {
    /* переключение выпусков */
    this.newsT += dt;
    if (this.newsT > 15) {
      this.newsT = 0;
      this.newsIdx++;
      this.speaking = 6.5;
      this.tickerX = this.sw.w + 20;
      this.game.sound.click(1.7);
    }
    if (this.speaking > 0) {
      this.speaking -= dt;
      this.blipT -= dt;
      if (this.blipT <= 0 && this.volume > 0 && this.channel !== 1) {
        this.blipT = .13 + Math.random() * .1;
        this.game.sound.tvBlip();
      }
    }
    /* шум */
    this.noiseT += dt;
    if (this.noiseT > .09) {
      this.noiseT = 0;
      this.noiseFrame = (this.noiseFrame + 1) % this.noiseFrames.length;
    }
    /* бегущая строка */
    const speed = this.channel === 1 ? 0 : 46;
    this.tickerX -= speed * dt;
    const text = this.channel === 1 ? '' : this.currentNews().body;
    const tw = this._tickerWidth(text);
    if (this.tickerX < -tw - 40) this.tickerX = this.sw.w + 20;

    /* покачивание телевизора */
    this.swayVel += (-this.sway * 6 - this.swayVel * 2.2) * dt;
    this.sway += this.swayVel * dt;

    /* статика-звук */
    const wantStatic = this.volume > 0;
    const lvl = wantStatic ? (this.channel === 1 ? 1 : .35) * (this.volume / 3) : 0;
    this.staticLevel += (lvl - this.staticLevel) * Math.min(1, dt * 6);
    this.game.sound.tvStatic(this.staticLevel > .02, this.staticLevel);
  }

  _tickerWidth(text) {
    return text.length * 6.4;
  }

  _wrap(g, text, maxW) {
    const words = text.split(' ');
    const lines = [];
    let cur = '';
    for (const w of words) {
      const t = cur ? cur + ' ' + w : w;
      if (g.measureText(t).width > maxW && cur) {
        lines.push(cur);
        cur = w;
      } else cur = t;
    }
    if (cur) lines.push(cur);
    return lines;
  }

  /* ---------------- отрисовка ---------------- */
  draw(g, t) {
    g.save();
    /* подвес с качанием */
    const px = this.x + this.w / 2, py = this.y - 6;
    g.translate(px, py);
    g.rotate(this.sway * .05);
    g.translate(-px, -py);

    /* кронштейны к трубе */
    g.fillStyle = '#1a202b';
    g.fillRect(this.x + 70, this.y - 8, 16, 18);
    g.fillRect(this.x + this.w - 86, this.y - 8, 16, 18);
    g.strokeStyle = 'rgba(255,255,255,.15)';
    g.lineWidth = 2;
    g.strokeRect(this.x + 70.5, this.y - 7.5, 15, 17);
    g.strokeRect(this.x + this.w - 85.5, this.y - 7.5, 15, 17);

    /* корпус */
    const bodyG = g.createLinearGradient(0, this.y, 0, this.y + this.h);
    bodyG.addColorStop(0, '#b8ad94');
    bodyG.addColorStop(.35, '#9e937b');
    bodyG.addColorStop(1, '#6e6656');
    g.fillStyle = bodyG;
    U.roundRect(g, this.x, this.y, this.w, this.h, 14); g.fill();
    g.strokeStyle = '#3f3a30'; g.lineWidth = 3;
    U.roundRect(g, this.x, this.y, this.w, this.h, 14); g.stroke();
    /* потёртости */
    g.fillStyle = 'rgba(255,255,255,.2)';
    U.roundRect(g, this.x + 6, this.y + 5, this.w - 12, 5, 3); g.fill();
    g.fillStyle = 'rgba(0,0,0,.25)';
    U.roundRect(g, this.x + 8, this.y + this.h - 10, this.w - 16, 6, 3); g.fill();
    /* вентиляция сверху */
    g.fillStyle = 'rgba(0,0,0,.3)';
    for (let i = 0; i < 8; i++) g.fillRect(this.x + 60 + i * 30, this.y + 4, 16, 3);

    /* ===== экран ===== */
    const s = this.sw;
    const sx = this.x + s.x, sy = this.y + s.y;
    /* рамка экрана */
    g.fillStyle = '#171512';
    U.roundRect(g, sx - 6, sy - 6, s.w + 12, s.h + 12, 12); g.fill();
    g.save();
    U.roundRect(g, sx, sy, s.w, s.h, 9);
    g.clip();
    this._drawContent(g, t, sx, sy, s);
    /* сканлайны */
    g.fillStyle = 'rgba(0,0,0,.30)';
    for (let yy = 0; yy < s.h; yy += 3) g.fillRect(sx, sy + yy, s.w, 1.4);
    /* бегущая полоса перезапуска */
    const rollY = ((t * 26) % (s.h + 60)) - 30;
    const roll = g.createLinearGradient(0, sy + rollY - 22, 0, sy + rollY + 22);
    roll.addColorStop(0, 'rgba(255,255,255,0)');
    roll.addColorStop(.5, 'rgba(255,255,255,.06)');
    roll.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = roll;
    g.fillRect(sx, sy + rollY - 22, s.w, 44);
    /* виньетка и блик стекла */
    const vg = g.createRadialGradient(sx + s.w / 2, sy + s.h / 2, s.h * .3, sx + s.w / 2, sy + s.h / 2, s.h * .85);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,.55)');
    g.fillStyle = vg;
    g.fillRect(sx, sy, s.w, s.h);
    g.fillStyle = 'rgba(220,240,255,.07)';
    g.beginPath();
    g.moveTo(sx + 12, sy + s.h); g.lineTo(sx + 96, sy); g.lineTo(sx + 150, sy); g.lineTo(sx + 66, sy + s.h);
    g.closePath(); g.fill();
    g.restore();

    /* ===== ручки ===== */
    this._drawKnob(g, this.knobs.volume, 'ГРОМКОСТЬ', t);
    this._drawKnob(g, this.knobs.channel, 'КАНАЛ', t);
    /* динамик */
    g.fillStyle = '#26221c';
    U.roundRect(g, this.x + 300, this.y + 196, 84, 62, 6); g.fill();
    g.fillStyle = 'rgba(0,0,0,.5)';
    for (let yy = 0; yy < 5; yy++) {
      for (let xx = 0; xx < 7; xx++) {
        g.beginPath(); g.arc(this.x + 308 + xx * 11, this.y + 204 + yy * 11, 3, 0, TAU); g.fill();
      }
    }
    /* шильдик */
    g.fillStyle = 'rgba(40,36,30,.85)';
    U.roundRect(g, this.x + 16, this.y + this.h - 24, 130, 16, 3); g.fill();
    g.fillStyle = '#d8cdb4';
    g.font = 'bold 9px "Courier New"';
    g.fillText('ГОРИЗОНТ · 1993', this.x + 24, this.y + this.h - 13);

    g.restore();

    /* подсказка при наведении на ручку */
    if (this.hoverKnob) {
      const k = this.knobs[this.hoverKnob];
      const label = this.hoverKnob === 'volume'
        ? 'ГРОМКОСТЬ ' + k.value + '/3'
        : 'КАНАЛ ' + (k.value + 1);
      g.save();
      g.font = 'bold 11px "Courier New"';
      const tw = g.measureText(label).width + 14;
      g.fillStyle = 'rgba(8,12,18,.9)';
      U.roundRect(g, this.x + k.x - tw / 2, this.y + k.y + k.r + 8, tw, 17, 4);
      g.fill();
      g.fillStyle = '#ffe9b0';
      g.textAlign = 'center';
      g.fillText(label, this.x + k.x, this.y + k.y + k.r + 20);
      g.restore();
      g.textAlign = 'left';
    }
  }

  _drawKnob(g, k, label, t) {
    const cx = this.x + k.x, cy = this.y + k.y;
    const isHot = this.hoverKnob === (k === this.knobs.volume ? 'volume' : 'channel');
    g.save();
    /* градуировка */
    g.strokeStyle = 'rgba(30,26,22,.8)';
    g.lineWidth = 3;
    for (let i = 0; i <= 3; i++) {
      const a = Math.PI * .75 + (i / 3) * Math.PI * 1.5;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * (k.r + 5), cy + Math.sin(a) * (k.r + 5));
      g.lineTo(cx + Math.cos(a) * (k.r + 11), cy + Math.sin(a) * (k.r + 11));
      g.stroke();
    }
    /* тело */
    const kg = g.createRadialGradient(cx - 7, cy - 9, 3, cx, cy, k.r);
    kg.addColorStop(0, '#57503f');
    kg.addColorStop(.6, '#3a352b');
    kg.addColorStop(1, '#22201a');
    g.fillStyle = kg;
    g.beginPath(); g.arc(cx, cy, k.r, 0, TAU); g.fill();
    g.strokeStyle = isHot ? '#ffe9a0' : '#17150f';
    g.lineWidth = isHot ? 3 : 2.5;
    g.beginPath(); g.arc(cx, cy, k.r, 0, TAU); g.stroke();
    /* рифление */
    g.strokeStyle = 'rgba(255,255,255,.13)';
    g.lineWidth = 1.5;
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * TAU;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * (k.r - 5), cy + Math.sin(a) * (k.r - 5));
      g.lineTo(cx + Math.cos(a) * (k.r - 2), cy + Math.sin(a) * (k.r - 2));
      g.stroke();
    }
    /* указатель по значению */
    const ang = Math.PI * .75 + (k.value / 3) * Math.PI * 1.5;
    g.strokeStyle = '#ffd970';
    g.lineWidth = 4;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(cx + Math.cos(ang) * (k.r - 15), cy + Math.sin(ang) * (k.r - 15));
    g.lineTo(cx + Math.cos(ang) * (k.r - 4), cy + Math.sin(ang) * (k.r - 4));
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,.25)';
    g.beginPath(); g.arc(cx - 7, cy - 8, 5, 0, TAU); g.fill();
    /* подпись */
    g.fillStyle = '#3f3a30';
    g.font = 'bold 8px "Courier New"';
    g.textAlign = 'center';
    g.fillText(label, cx, cy + k.r + 14);
    g.restore();
    g.textAlign = 'left';
  }

  _drawContent(g, t, sx, sy, s) {
    const ch = this.channel + 1;
    const antCh = ch === 3;
    const ant = antCh && this.game.upgrades.antenna;
    if (antCh && !ant) {
      /* канал 3 без усилителя — слабый сигнал */
      g.imageSmoothingEnabled = false;
      g.drawImage(this.noiseFrames[this.noiseFrame], sx, sy, s.w, s.h);
      g.imageSmoothingEnabled = true;
      g.fillStyle = 'rgba(0,0,0,.7)';
      g.fillRect(sx + 24, sy + s.h / 2 - 30, s.w - 48, 60);
      g.strokeStyle = 'rgba(255,255,255,.35)';
      g.lineWidth = 1.5;
      g.strokeRect(sx + 24.5, sy + s.h / 2 - 29.5, s.w - 49, 59);
      g.fillStyle = '#e8e8e8';
      g.font = 'bold 13px "Courier New"';
      g.textAlign = 'center';
      g.fillText('СЛАБЫЙ СИГНАЛ', sx + s.w / 2, sy + s.h / 2 - 6);
      g.font = '8px "Courier New"';
      g.fillStyle = '#9aa4b2';
      g.fillText('НУЖЕН УСИЛИТЕЛЬ АНТЕННЫ · 100 КР', sx + s.w / 2, sy + s.h / 2 + 14);
      g.textAlign = 'left';
      return;
    }
    if (ch === 1 || ant) {
      /* --- фон студии / терминала --- */
      if (!ant) {
        const bg = g.createLinearGradient(0, sy, 0, sy + s.h);
        bg.addColorStop(0, '#1c2f6b');
        bg.addColorStop(.55, '#2b3f86');
        bg.addColorStop(1, '#141f4a');
        g.fillStyle = bg;
        g.fillRect(sx, sy, s.w, s.h);
        /* декорация студии */
        g.fillStyle = 'rgba(255,255,255,.06)';
        g.fillRect(sx, sy + 96, s.w, 3);
        g.fillStyle = 'rgba(120,170,255,.14)';
        g.beginPath();
        g.arc(sx + 40, sy + 74, 46, 0, TAU);
        g.fill();
        g.strokeStyle = 'rgba(160,210,255,.3)';
        g.lineWidth = 2;
        g.beginPath(); g.arc(sx + 40, sy + 74, 30, 0, TAU); g.stroke();
        /* логотип */
        g.fillStyle = 'rgba(230,240,255,.85)';
        g.font = 'bold 11px "Courier New"';
        g.fillText('ГОРИЗОНТ', sx + s.w - 84, sy + 16);
        g.font = '7px "Courier New"';
        g.fillStyle = 'rgba(200,220,255,.6)';
        g.fillText('НОВОСТИ ФИГУ', sx + s.w - 84, sy + 26);
        this._drawMary(g, t, sx + s.w / 2 - 10, sy + 118);
      } else {
        /* зелёный терминал перехвата */
        const bg = g.createLinearGradient(0, sy, 0, sy + s.h);
        bg.addColorStop(0, '#03120a');
        bg.addColorStop(1, '#010804');
        g.fillStyle = bg;
        g.fillRect(sx, sy, s.w, s.h);
        g.fillStyle = 'rgba(80,255,140,.05)';
        for (let yy = 0; yy < s.h; yy += 16) g.fillRect(sx, sy + yy, s.w, 8);
        g.fillStyle = '#59ff9a';
        g.font = 'bold 9px "Courier New"';
        g.fillText('>> ПЕРЕХВАТ 144.6 МГЦ', sx + 8, sy + 14);
        g.fillStyle = 'rgba(120,255,170,.75)';
        g.font = '8px "Courier New"';
        const n = this.currentNews();
        const lines = this._wrap(g, n.body, s.w - 18);
        lines.slice(0, 8).forEach((ln, i) => {
          const flick = Math.random() > .97 ? .3 : 1;
          g.globalAlpha = flick;
          g.fillText(ln, sx + 8, sy + 32 + i * 11);
        });
        g.globalAlpha = 1;
        /* курсор */
        if (Math.sin(t * 6) > 0) {
          g.fillStyle = '#59ff9a';
          g.fillRect(sx + 8, sy + 32 + Math.min(7, lines.length - 1) * 11 + 2, 7, 9);
        }
      }

      /* --- заголовок --- */
      {
        const n = this.currentNews();
        const headY = ant ? sy + s.h - 58 : sy + 6;
        g.fillStyle = 'rgba(6,8,16,.82)';
        g.fillRect(sx, headY, s.w, 34);
        g.fillStyle = ant ? '#7dff9b' : '#ffd23a';
        g.font = 'bold 11px "Courier New"';
        const lines = this._wrap(g, n.head, s.w - 16);
        lines.slice(0, 2).forEach((ln, i) => {
          g.fillText(ln, sx + 8, headY + 14 + i * 13);
        });
      }

      /* --- бегущая строка --- */
      g.fillStyle = 'rgba(4,6,12,.9)';
      g.fillRect(sx, sy + s.h - 24, s.w, 24);
      g.fillStyle = '#ffdf8a';
      g.fillRect(sx, sy + s.h - 25, s.w, 1.5);
      g.save();
      g.beginPath(); g.rect(sx, sy + s.h - 24, s.w, 24); g.clip();
      const n = this.currentNews();
      const tick = n.body + '   ◆   ';
      g.font = 'bold 10px "Courier New"';
      g.fillStyle = '#e8eefc';
      g.fillText(tick, sx + this.tickerX, sy + s.h - 8);
      const tw2 = this._tickerWidth(tick);
      g.fillText(tick, sx + this.tickerX + tw2 + 40, sy + s.h - 8);
      g.restore();
    } else {
      /* --- канал 2: помехи --- */
      g.imageSmoothingEnabled = false;
      g.drawImage(this.noiseFrames[this.noiseFrame], sx, sy, s.w, s.h);
      g.imageSmoothingEnabled = true;
      g.fillStyle = 'rgba(0,0,0,.65)';
      g.fillRect(sx + 30, sy + s.h / 2 - 26, s.w - 60, 52);
      g.strokeStyle = 'rgba(255,255,255,.35)';
      g.lineWidth = 1.5;
      g.strokeRect(sx + 30.5, sy + s.h / 2 - 25.5, s.w - 61, 51);
      g.fillStyle = '#e8e8e8';
      g.font = 'bold 13px "Courier New"';
      g.textAlign = 'center';
      g.fillText('НЕТ СИГНАЛА', sx + s.w / 2, sy + s.h / 2 - 4);
      g.font = '8px "Courier New"';
      g.fillStyle = '#9aa4b2';
      g.fillText('ПОМЕХИ · КАНАЛ 2', sx + s.w / 2, sy + s.h / 2 + 14);
      g.textAlign = 'left';
    }
  }

  /* схематичный портрет диктора */
  _drawMary(g, t, cx, cy) {
    const speaking = this.speaking > 0 && this.volume > 0;
    const bob = Math.sin(t * 2.1) * 1.6;
    g.save();
    g.translate(cx, cy + bob);

    /* плечи — пиджак */
    const jacket = g.createLinearGradient(0, 30, 0, 92);
    jacket.addColorStop(0, '#2e3550');
    jacket.addColorStop(1, '#1c2138');
    g.fillStyle = jacket;
    g.beginPath();
    g.moveTo(-66, 92);
    g.quadraticCurveTo(-58, 40, -26, 32);
    g.lineTo(26, 32);
    g.quadraticCurveTo(58, 40, 66, 92);
    g.closePath(); g.fill();
    /* воротник-блузка */
    g.fillStyle = '#e6e2d8';
    g.beginPath();
    g.moveTo(-14, 34); g.lineTo(0, 56); g.lineTo(14, 34);
    g.lineTo(8, 30); g.lineTo(-8, 30);
    g.closePath(); g.fill();
    /* бант */
    g.fillStyle = '#a33c4e';
    g.beginPath();
    g.moveTo(0, 48); g.lineTo(-9, 42); g.lineTo(-9, 54);
    g.closePath(); g.fill();
    g.beginPath();
    g.moveTo(0, 48); g.lineTo(9, 42); g.lineTo(9, 54);
    g.closePath(); g.fill();
    g.fillStyle = '#c9556a';
    g.beginPath(); g.arc(0, 48, 3.4, 0, TAU); g.fill();

    /* шея */
    g.fillStyle = '#d9a877';
    g.fillRect(-9, 14, 18, 20);

    /* голова */
    const skin = g.createLinearGradient(-22, -34, 22, 20);
    skin.addColorStop(0, '#f0c99c');
    skin.addColorStop(1, '#d9a877');
    g.fillStyle = skin;
    g.beginPath();
    g.ellipse(0, -8, 23, 29, 0, 0, TAU);
    g.fill();

    /* причёска — каре */
    const hair = g.createLinearGradient(0, -44, 0, 30);
    hair.addColorStop(0, '#4a3020');
    hair.addColorStop(1, '#2e1c12');
    g.fillStyle = hair;
    g.beginPath();
    g.ellipse(0, -16, 27, 26, 0, Math.PI * .96, Math.PI * 2.06);
    g.lineTo(27, 26);
    g.quadraticCurveTo(30, 34, 24, 36);
    g.lineTo(19, 20);
    g.quadraticCurveTo(23, 4, 20, -6);
    g.lineTo(-20, -6);
    g.quadraticCurveTo(-23, 4, -19, 20);
    g.lineTo(-24, 36);
    g.quadraticCurveTo(-30, 34, -27, 26);
    g.lineTo(-27, -16);
    g.closePath(); g.fill();
    /* чёлка */
    g.fillStyle = '#3a2417';
    g.beginPath();
    g.moveTo(-24, -22);
    g.quadraticCurveTo(-6, -44, 22, -26);
    g.quadraticCurveTo(8, -34, -8, -30);
    g.quadraticCurveTo(-18, -28, -24, -22);
    g.closePath(); g.fill();

    /* глаза (мигание) */
    const blinkPh = (t * .7 + this.newsIdx * .37) % 1;
    const blink = blinkPh > .96 ? .12 : 1;
    g.fillStyle = '#f6f2ea';
    [-9, 9].forEach(ex => {
      g.save();
      g.translate(ex, -8);
      g.scale(1, blink);
      g.beginPath(); g.ellipse(0, 0, 5.4, 3.6, 0, 0, TAU); g.fill();
      g.fillStyle = '#3c5a78';
      g.beginPath(); g.arc(0.6, 0, 2.4, 0, TAU); g.fill();
      g.fillStyle = '#14181f';
      g.beginPath(); g.arc(0.8, 0, 1.3, 0, TAU); g.fill();
      g.fillStyle = '#fff';
      g.beginPath(); g.arc(-0.6, -1, 0.9, 0, TAU); g.fill();
      g.restore();
      g.fillStyle = '#f6f2ea';
    });
    /* брови */
    g.strokeStyle = '#3a2417';
    g.lineWidth = 1.8;
    g.beginPath();
    g.moveTo(-15, -15); g.quadraticCurveTo(-9, -18, -4, -15);
    g.moveTo(15, -15); g.quadraticCurveTo(9, -18, 4, -15);
    g.stroke();
    /* нос */
    g.strokeStyle = 'rgba(120,70,40,.55)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(1, -6); g.quadraticCurveTo(3, 1, 0, 4);
    g.stroke();
    /* рот — анимация речи */
    const openAmt = speaking ? (.4 + Math.abs(Math.sin(t * 11)) * .6) * .9 : .18;
    g.fillStyle = '#8e3546';
    g.beginPath();
    g.ellipse(0, 12, 7, 2.6 + openAmt * 5, 0, 0, TAU);
    g.fill();
    if (openAmt > .4) {
      g.fillStyle = '#5e1f2c';
      g.beginPath();
      g.ellipse(0, 13.5, 5, 2 + openAmt * 3, 0, 0, TAU);
      g.fill();
      g.fillStyle = '#f2eae0';
      g.fillRect(-4.6, 10.2, 9.2, 2);
    }
    /* серёжка */
    g.fillStyle = '#ffd970';
    g.beginPath(); g.arc(-24, 6, 2.4, 0, TAU); g.fill();
    /* подбородок-тень */
    g.strokeStyle = 'rgba(120,70,40,.3)';
    g.lineWidth = 1.2;
    g.beginPath(); g.arc(0, 8, 15, .5, 2.64); g.stroke();

    g.restore();
  }

  /* ---------------- ввод ---------------- */
  pointerDown(p) {
    for (const key of ['volume', 'channel']) {
      const k = this.knobs[key];
      const cx = this.x + k.x, cy = this.y + k.y;
      if (U.pointInCircle(p.x, p.y, cx, cy, k.r + 12)) {
        this.drag = key;
        this.dragAcc = 0;
        this.dragStartY = p.y;
        this.dragMoved = 0;
        return true;
      }
    }
    return false;
  }
  pointerMove(p) {
    this.hoverKnob = null;
    for (const key of ['volume', 'channel']) {
      const k = this.knobs[key];
      const cx = this.x + k.x, cy = this.y + k.y;
      if (U.pointInCircle(p.x, p.y, cx, cy, k.r + 14)) this.hoverKnob = key;
    }
    if (!this.drag) return false;
    const k = this.knobs[this.drag];
    this.dragMoved = Math.max(this.dragMoved, Math.abs(p.y - this.dragStartY));
    if (this.dragMoved > 30) {
      const dir = p.y - this.dragStartY > 0 ? -1 : 1;
      this._turn(this.drag, dir);
      this.dragStartY = p.y;
    }
    return true;
  }
  pointerUp() {
    if (!this.drag) return false;
    if (this.dragMoved < 12) this._turn(this.drag, 1);
    this.drag = null;
    return true;
  }
  pointerCancel() { this.drag = null; }

  _turn(key, dir) {
    const k = this.knobs[key];
    if (key === 'channel') {
      k.value = (k.value + dir + 3) % 3;   // wrap: 0..2
      this.newsT = 0;
      this.speaking = 5;
      this.tickerX = this.sw.w + 20;
      this.game.sound.click(1.2);
      if (k.value === 2 && !this.game.upgrades.antenna) {
        this.game.toast('НУЖЕН УСИЛИТЕЛЬ АНТЕННЫ · 100 КР', '#ffd23a', this.x + this.w / 2, this.y + this.h + 26);
      }
    } else {
      k.value = U.clamp(k.value + dir, 0, 3);
      this.game.sound.click(1.5);
      if (k.value === 0) this.game.sound.tvStatic(false, 0);
    }
    this.swayVel += dir * .4;
  }
}
