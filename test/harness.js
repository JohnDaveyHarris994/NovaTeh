/* Тестовый харнесс: мокаем DOM/Canvas/Audio, прогоняем полный производственный цикл. */
'use strict';

/* ---------- мок canvas-контекста ---------- */
function makeGrad() { return { addColorStop() {} }; }
function makeCtx() {
  const store = {};
  return new Proxy(store, {
    get(t, k) {
      if (k in t) return t[k];
      if (typeof k !== 'string') return undefined;
      t[k] = function (...args) {
        switch (k) {
          case 'createLinearGradient':
          case 'createRadialGradient':
          case 'createConicGradient':
          case 'createPattern':
            return makeGrad();
          case 'measureText':
            return { width: String(args[0] == null ? '' : args[0]).length * 7 };
          case 'createImageData':
            return { data: new Uint8ClampedArray(args[0] * args[1] * 4), width: args[0], height: args[1] };
          case 'getImageData':
            return { data: new Uint8ClampedArray(args[2] * args[3] * 4) };
          case 'getContext':
            return makeCtx();
          default:
            return undefined;
        }
      };
      return t[k];
    },
    set(t, k, v) { t[k] = v; return true; }
  });
}
function makeCanvas() {
  const c = { width: 300, height: 150, style: {} };
  c.getContext = () => (c._ctx = c._ctx || makeCtx());
  return c;
}

global.window = global;
global.document = {
  createElement(tag) {
    if (tag === 'canvas') return makeCanvas();
    return { style: {}, appendChild() {}, addEventListener() {} };
  },
  getElementById() { return makeCanvas(); },
  addEventListener() {},
  body: { style: {} }
};
global.addEventListener = () => {};
global.removeEventListener = () => {};
global.innerWidth = 1920;
global.innerHeight = 1080;
global.devicePixelRatio = 1;

/* ---------- загрузка игры ---------- */
const path = require('path');
const fs = require('fs');
const root = path.join(__dirname, '..', 'js');
const order = ['utils.js', 'audio.js', 'particles.js', 'background.js', 'items.js',
  'machines.js', 'conveyor.js', 'tv.js', 'ui.js', 'game.js'];
const vm = require('vm');
const ctxSandbox = Object.create(global);
ctxSandbox.global = ctxSandbox;
ctxSandbox.window = ctxSandbox;
vm.createContext(ctxSandbox);
for (const f of order) {
  const code = fs.readFileSync(path.join(root, f), 'utf8');
  vm.runInContext(code, ctxSandbox, { filename: f });
}

vm.runInContext('this.Game = Game; this.UPGRADES = UPGRADES; this.Item = Item; this.U = U;', ctxSandbox);
const Game = ctxSandbox.Game;
const U = ctxSandbox.U;

let failures = 0;
function check(cond, msg) {
  if (cond) console.log('  ✓ ' + msg);
  else { failures++; console.log('  ✗ FAIL: ' + msg); }
}

const canvas = makeCanvas();
const game = new Game(canvas);

function step(n = 1, fn) {
  for (let i = 0; i < n; i++) {
    if (fn) fn(i);
    game.update(1 / 60);
    game.draw();
  }
}
function moveOver(frames, x0, y0, x1, y1, down = true) {
  step(frames, i => {
    const k = (i + 1) / frames;
    const x = U.lerp(x0, x1, k), y = U.lerp(y0, y1, k);
    if (down) game.pointerMove({ x, y });
  });
}
function dragTo(item, tx, ty, frames = 26) {
  game.pointerDown({ x: item.x, y: item.y });
  moveOver(frames, item.x, item.y, tx, ty);
  game.pointerUp({ x: tx, y: ty });
}
function waitRest(maxFrames = 400) {
  for (let i = 0; i < maxFrames; i++) {
    game.update(1 / 60); game.draw();
    const moving = game.items.some(it =>
      !it.lodged && !it.onBelt && !it.grabbed && (Math.abs(it.vx) > 6 || Math.abs(it.vy) > 6));
    if (!moving) return true;
  }
  return false;
}
function byType(t) { return game.items.find(it => it.type === t && !it.dead && !it.dying); }
function dispense(bunkerIdx) {
  const b = game.bunkers[bunkerIdx];
  game.pointerDown({ x: b.btn.x + b.btn.w / 2, y: b.btn.y + b.btn.h / 2 });
  game.pointerUp({ x: b.btn.x + b.btn.w / 2, y: b.btn.y + b.btn.h / 2 });
}

console.log('== ТИТУЛ И СТАРТ ==');
game.pointerDown({ x: 960, y: 540 });
check(game.state === 'play', 'старт по клику');
step(10);

console.log('== ВЫДАЧА СЫРЬЯ ==');
dispense(0);
dispense(1);
dispense(2);
dispense(3);
step(60);
check(game.items.filter(i => !i.dead).length >= 5, 'выдано 4 единицы сырья + кружка');
waitRest();
const ore = byType('ore');
check(!!ore && Math.abs(ore.y - (284 - ore.h / 2)) < 4, 'рудный слиток лежит на полке бункера: y=' + (ore && ore.y.toFixed(1)));

console.log('== ПРЕСС: руда -> плата ==');
dragTo(ore, 520, 587);
check(game.press.mold.item === ore, 'слиток в форме пресса');
/* рычаг */
{
  const a = game.press.lever.value;
  const hx = 300 + game.press.pivot.x + Math.cos(a) * game.press.leverLen;
  const hy = 372 + game.press.pivot.y + Math.sin(a) * game.press.leverLen;
  game.pointerDown({ x: hx, y: hy });
  moveOver(24, hx, hy, 900, 580);
  game.pointerUp({ x: 900, y: 580 });
}
check(game.press.state === 'press', 'пресс запущен (state=press)');
step(400);
check(game.press.state === 'done', 'плавка завершена (state=done)');
check(ore.type === 'plate', 'рудa превращена в плату');
check(Math.abs(ore.y - (612 - ore.h / 2)) < 30 || ore.lodged, 'плата на полке/в форме: y=' + ore.y.toFixed(1));

console.log('== ЛЕНТА: плата (ожидаем брак) ==');
{
  const plate = byType('plate');
  dragTo(plate, 1730, 700, 34);
}
check(game.items.some(i => i.onBelt), 'плата на конвейере');
step(160);
check(game.credits === 0 && game.stats.defects === 1, 'сканер отклонил пластину: брак=' + game.stats.defects);

console.log('== ОГРАНЩИК: кристалл -> октаэдр ==');
{
  const cry = byType('crystal_raw');
  dragTo(cry, 1195, 506);
  check(game.faceter.clamp.item === cry, 'кристалл в зажиме');
  /* трассировка контура */
  const pathPts = game.faceter.path;
  let cur = { x: pathPts[0].x, y: pathPts[0].y };
  game.pointerDown(cur);
  /* полный контур, умеренная скорость */
  const segs = [];
  for (let s = 0; s < 4; s++) {
    const a = pathPts[s], b = pathPts[(s + 1) % 4];
    const L = U.dist(a.x, a.y, b.x, b.y);
    const n = Math.ceil(L / 7);
    for (let i = 1; i <= n; i++) segs.push({ x: U.lerp(a.x, b.x, i / n), y: U.lerp(a.y, b.y, i / n) });
  }
  for (const p of segs) {
    game.pointerMove(p);
    game.update(1 / 60);
    game.draw();
  }
  /* задерживаемся в конце контура — ползунок догоняет */
  step(24);
  game.pointerUp({ x: 1195, y: 420 });
  step(10);
  check(cry.type === 'crystal_cut', 'кристалл огранён, тип=' + cry.type);
  check(!cry.defect, 'брака нет при плавной трассировке');
}

console.log('== СБОРКА: плата + кристалл + гель ==');
/* вторая плата */
dispense(0); step(50); waitRest();
{
  const ore2 = byType('ore');
  dragTo(ore2, 520, 587);
  const a = game.press.lever.value;
  const hx = 300 + game.press.pivot.x + Math.cos(a) * game.press.leverLen;
  const hy = 372 + game.press.pivot.y + Math.sin(a) * game.press.leverLen;
  game.pointerDown({ x: hx, y: hy });
  moveOver(24, hx, hy, 900, 580);
  game.pointerUp({ x: 900, y: 580 });
  step(400);
}
{
  const plate = byType('plate');
  dragTo(plate, 520, 870);
  check(game.mat.plateSlot.item === plate, 'плата на коврике');
  const cry = byType('crystal_cut');
  dragTo(cry, 520, 856);
  check(game.mat.socket.item === cry, 'кристалл в пазу');
  const amp = byType('ampoule');
  check(!!amp, 'ампула выдана');
  /* доливка геля */
  game.pointerDown({ x: amp.x, y: amp.y });
  moveOver(20, amp.x, amp.y, 520, 836);
  step(160);   /* держим ~2.6 c */
  game.pointerUp({ x: 520, y: 836 });
  step(30);
}
check(!game.mat.plateSlot.item && !game.mat.socket.item, 'плата и кристалл израсходованы');
const core = byType('core_raw');
check(!!core, 'ядро собрано');
waitRest();

console.log('== КАЛИБРАТОР ==');
dragTo(core, 838, 856);
check(game.cal.coreSlot.item === core, 'ядро в поставке калибратора');
/* крутим ручки через указатель */
{
  const kn = game.cal.freqKnob;
  const cx = game.cal.x + kn.x, cy = game.cal.y + kn.y;
  game.pointerDown({ x: cx, y: cy - 20 });
  /* поворот к центру шкалы */
  for (let i = 0; i < 40; i++) {
    const ang = -Math.PI / 2 + (i / 40) * Math.PI * 0.9;
    game.pointerMove({ x: cx + Math.cos(ang + Math.PI / 2) * 30, y: cy + Math.sin(ang + Math.PI / 2) * 30 });
    game.update(1 / 60);
  }
  game.pointerUp({ x: cx, y: cy });
}
game.cal.freq = 0.5; game.cal.phase = 0;   /* точная настройка для детерминизма */
step(4);
{
  const fb = game.cal.fixBtn;
  const fx = game.cal.x + fb.x + fb.w / 2, fy = game.cal.y + fb.y + fb.h / 2;
  game.pointerDown({ x: fx, y: fy });
  game.pointerUp({ x: fx, y: fy });
}
step(6);
check(core.type === 'core_cal' && !core.defect, 'ядро калибровано, тип=' + core.type + ' defect=' + core.defect);
/* снимаем ядро со станка на вершину (для запайщика позже) */
dragTo(core, 1000, 686);
step(60);
console.log('   [dbg3] lodged=', core.lodged && core.lodged.id, 'pos', core.x.toFixed(1), core.y.toFixed(1), 'grabbed', game.grabbed === core, 'onBelt', core.onBelt, 'dying', core.dying);
  check(core.lodged === null && Math.abs(core.y - 686) < 30, 'калиброванное ядро отложено на вершину станка');

console.log('== ПРОВЕРКА КРАСНОЙ ЗОНЫ (Резонанс-95) ==');
dispense(0); step(50); waitRest();
{
  const ore3 = byType('ore');
  dragTo(ore3, 520, 587);
  const a = game.press.lever.value;
  const hx = 300 + game.press.pivot.x + Math.cos(a) * game.press.leverLen;
  const hy = 372 + game.press.pivot.y + Math.sin(a) * game.press.leverLen;
  game.pointerDown({ x: hx, y: hy });
  moveOver(24, hx, hy, 900, 580);
  game.pointerUp({ x: 900, y: 580 });
  step(400);
  const p2 = byType('plate');
  dragTo(p2, 520, 870);
  /* второй кристалл: выдать и быстро огранить */
  dispense(1); step(50); waitRest();
  const raw2 = byType('crystal_raw');
  dragTo(raw2, 1195, 506);
  game.faceter.cut.s = game.faceter.pathLen;
  game.faceter._resolve();
  const cry2 = game.faceter.clamp.item;
  check(!!cry2 && cry2.type === 'crystal_cut', 'второй кристалл огранён');
  dragTo(cry2, 520, 856);
  dispense(3); step(50); waitRest();
  const amp2 = game.items.find(i => i.type === 'ampoule' && i.fill > 0.1 && !i.dead && !i.dying);
  check(!!amp2, 'свежая ампула выдана');
  game.pointerDown({ x: amp2.x, y: amp2.y });
  moveOver(20, amp2.x, amp2.y, 520, 836);
  step(160);
  game.pointerUp({ x: 520, y: 836 });
  step(30);
  const core2 = game.items.filter(i => i.type === 'core_raw').pop();
  dragTo(core2, 838, 856);
  /* уводим частоту в красную зону */
  game.cal.freq = 0.95;
  step(180);
  const burned = game.cal.coreSlot.item;
  check(burned && burned.type === 'core_cal' && burned.defect, 'автосгорание в красной зоне');
  /* убираем брак в шлюз */
  dragTo(burned, 142, 970);
  step(60);
  check(!game.items.some(i => i.type === 'core_cal' && i.defect && !i.dying), 'брак утилизирован');
}

console.log('== ЗАПАЙЩИК: ядро + корпус ==');
/* корпус из полимера */
dispense(2); step(50); waitRest();
{
  const pol = byType('polymer');
  dragTo(pol, 520, 587);
  const a = game.press.lever.value;
  const hx = 300 + game.press.pivot.x + Math.cos(a) * game.press.leverLen;
  const hy = 372 + game.press.pivot.y + Math.sin(a) * game.press.leverLen;
  game.pointerDown({ x: hx, y: hy });
  moveOver(24, hx, hy, 900, 580);
  game.pointerUp({ x: 900, y: 580 });
  step(400);
  const hous = byType('housing');
  check(!!hous, 'корпус изготовлен');
  dragTo(hous, 1327, 818);
  check(game.sealer.housingSlot.item === hous, 'корпус в камере');
  const coreOk = core; /* первое калиброванное ядро */
  dragTo(coreOk, 1327, 911);
  check(game.sealer.coreSlot.item === coreOk, 'ядро в камере');
  /* кнопка запайки */
  const sb = game.sealer.sealBtn;
  const sx = game.sealer.x + sb.x + sb.w / 2, sy = game.sealer.y + sb.y + sb.h / 2;
  game.pointerDown({ x: sx, y: sy });
  game.pointerUp({ x: sx, y: sy });
  check(game.sealer.state === 'lid', 'запайка запущена');
  step(220);
}
const mod = byType('module');
check(!!mod, 'готовый модуль «Френ»');
check(mod && !mod.defect, 'модуль без брака');

console.log('== СДАЧА МОДУЛЯ НА ЛЕНТУ ==');
const creditsBefore = game.credits;
dragTo(mod, 1730, 700, 34);
step(180);
check(game.credits >= creditsBefore + 40, 'начислено >=40 кр: ' + creditsBefore + ' -> ' + game.credits);
check(game.stats.shipped === 1, 'учтён один модуль, shipped=' + game.stats.shipped);

console.log('== СНАБЖЕНИЕ: покупка улучшения ==');
game.credits = 500;
step(3);
game.pointerDown({ x: 1821, y: 29 });   /* кнопка СНАБЖЕНИЕ */
game.pointerUp({ x: 1821, y: 29 });
check(game.ui.supplyOpen, 'терминал открыт');
const up0 = ctxSandbox.UPGRADES[0];
const rowY = 130 + 116 + 0 * 128 + 58;
game.pointerDown({ x: 900, y: rowY });
game.pointerUp({ x: 900, y: rowY });
check(game.upgrades.autoMelt === true, 'авто-литейщик куплен');
check(game.credits === 350, 'кредиты списаны: ' + game.credits);
game.key('Escape');
check(!game.ui.supplyOpen, 'терминал закрыт по ESC');

console.log('== СПРАВКА ==');
{
  game.pointerDown({ x: 1666, y: 29 });
  step(6);
  check(game.ui.helpOpen, 'окно справки открыто');
  game.key('Escape');
  step(3);
  check(!game.ui.helpOpen, 'справка закрыта по ESC');
}

console.log('== ТВ: ручки ==');
{
  const kn = game.tv.knobs.channel;
  const cx = game.tv.x + kn.x, cy = game.tv.y + kn.y;
  game.pointerDown({ x: cx, y: cy });
  game.pointerUp({ x: cx, y: cy });
  check(game.tv.channel === 1, 'канал переключён на 1, channel=' + game.tv.channel);
  game.pointerDown({ x: cx, y: cy });
  game.pointerUp({ x: cx, y: cy });
  check(game.tv.channel === 2, 'канал 2 (помехи)');
  game.pointerDown({ x: cx, y: cy });
  game.pointerUp({ x: cx, y: cy });
  check(game.tv.channel === 0, 'wrap к каналу 0');
}
step(200);

console.log('== ДОЛГИ ПРОГОН (стабильность) ==');
dispense(1); step(10);
let ok = true;
try { step(600); } catch (e) { ok = false; console.log(e); }
check(ok, '600 кадров без исключений');
check(game.items.length < 40, 'нет утечки предметов: ' + game.items.length);

console.log('');
if (failures) {
  console.log('ИТОГ: ' + failures + ' провалов');
  process.exit(1);
} else console.log('ИТОГ: все проверки пройдены ✓');
