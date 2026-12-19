/* ============================================================
   ORBITA-7 · main.js — запуск, масштабирование, события
   ============================================================ */
'use strict';

(function () {
  const canvas = document.getElementById('screen');
  const game = new Game(canvas);
  window.__game = game;   /* для отладки */

  function resize() {
    const vw = window.innerWidth, vh = window.innerHeight;
    const scale = Math.min(vw / 1920, vh / 1080);
    const cssW = Math.max(1, Math.round(1920 * scale));
    const cssH = Math.max(1, Math.round(1080 * scale));
    canvas.style.width = cssW + 'px';
    canvas.style.height = cssH + 'px';
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (game.dpr !== dpr || canvas.width !== Math.round(1920 * dpr)) {
      game.dpr = dpr;
      canvas.width = Math.round(1920 * dpr);
      canvas.height = Math.round(1080 * dpr);
    }
  }
  window.addEventListener('resize', resize);
  resize();

  /* ---------- координаты ---------- */
  function toLogical(e) {
    const r = canvas.getBoundingClientRect();
    const src = (e.changedTouches && e.changedTouches[0])
      || (e.touches && e.touches[0]) || e;
    const cx = src.clientX, cy = src.clientY;
    return {
      x: (cx - r.left) / r.width * 1920,
      y: (cy - r.top) / r.height * 1080
    };
  }

  /* ---------- события указателя ---------- */
  let downActive = false;
  function onDown(e) {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    downActive = true;
    game.pointerDown(toLogical(e));
  }
  function onMove(e) {
    e.preventDefault();
    game.pointerMove(toLogical(e));
  }
  function onUp(e) {
    if (!downActive) return;
    downActive = false;
    game.pointerUp(toLogical(e));
  }

  if (window.PointerEvent) {
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', () => { downActive = false; game.pointerCancel(); });
  } else {
    canvas.addEventListener('mousedown', onDown);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    canvas.addEventListener('touchstart', onDown, { passive: false });
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('touchend', onUp);
  }
  canvas.addEventListener('contextmenu', e => e.preventDefault());

  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' || e.key === 'm' || e.key === 'M') {
      game.key(e.key);
    }
  });
  window.addEventListener('blur', () => game.pointerCancel());

  /* ---------- игровой цикл ---------- */
  let last = performance.now();
  function frame(now) {
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.05) dt = 0.05;      /* защита от скачков после сворачивания */
    if (dt < 0) dt = 0;
    try {
      game.update(dt);
      game.draw();
    } catch (err) {
      console.error(err);
      /* показываем ошибку на канвасе, не роняем игру молча */
      const g = game.ctx;
      g.setTransform(game.dpr || 1, 0, 0, game.dpr || 1, 0, 0);
      g.fillStyle = 'rgba(0,0,0,.85)';
      g.fillRect(0, 1000, 1920, 80);
      g.fillStyle = '#ff6a4a';
      g.font = 'bold 16px "Courier New"';
      g.fillText('СБОЙ ЛИНИИ: ' + (err && err.message), 30, 1045);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
