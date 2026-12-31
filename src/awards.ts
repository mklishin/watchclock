import { load, save } from './utils';
const LIST = [
  ['start', '📷', 'Первый взгляд', 'Включить камеру'],
  ['hand', '🖐️', 'Руку вижу', 'Показать руку камере'],
  ['ask', '🗣️', 'Который час?', 'Узнать время словами'],
  ['both', '⌚', 'Коллекционер', 'Примерить обе модели'],
  ['glow', '💡', 'Ночной режим', 'Включить подсветку'],
  ['dark', '🌚', 'Хоть глаз выколи', 'Оказаться в темноте'],
  ['torch', '🔦', 'Да будет свет', 'Включить фонарик'],
  ['back', '🔁', 'Я вернулся', 'Вернуться из меню к часам'],
  ['hr', '📎', 'Рекрутер', 'Открыть резюме'],
  ['net', '🤝', 'Нетворкер', 'Перейти в LinkedIn'],
  ['420', '🍃', 'Увидел 4:20', 'Увидеть на часах 16:20'],
  ['wish', '🌠', 'Загадай желание', 'Увидеть на часах 11:11'],
  ['noon', '☀️', 'Полдень', 'Увидеть на часах 12:00'],
  ['mirror', '🪞', 'Зеркало', 'Увидеть зеркальное время, например 15:51'],
  ['early', '🐓', 'Жаворонок', 'Увидеть часы с 05:00 до 08:00'],
  ['lunch', '🍲', 'Обед по расписанию', 'Увидеть часы с 13:00 до 14:00'],
  ['friday', '🎉', 'Пятница!', 'Увидеть часы в пятницу после 18:00'],
  ['ny', '🎄', 'С Новым годом', 'Увидеть часы 1 января'],
  ['minute', '⏳', 'Не насмотреться', 'Любоваться часами целую минуту'],
  ['chat', '🦜', 'Переспросить', 'Узнать время словами 5 раз'],
  ['curious', '🔍', 'Любопытный', 'Открыть список достижений'],
  ['talker', '📻', 'Говорящие часы', 'Узнать время словами 25 раз'],
  ['days3', '📅', 'Привычка', 'Заходить 3 разных дня'],
  ['days7', '🗓️', 'Неделя вместе', 'Заходить 7 разных дней'],
  ['night', '🦉', 'Сова', 'Спросить время с 00:00 до 05:00', 'secret'],
  ['dawn', '🌅', 'Ранняя пташка', 'Увидеть на часах 04:20', 'secret'],
  ['devil', '😈', 'Ровно по расписанию', 'Увидеть на часах 13:13', 'secret'],
  ['all', '💎', 'Платина', 'Открыть все остальные достижения'],
] as const;
type Id = (typeof LIST)[number][0];
const KEY = 'awards';
const got: Record<string, number> = {};
const days: Record<string, 1> = {};
let asks = 0;
function merge(raw: string | null) {
  try {
    const v = JSON.parse(raw ?? 'null');
    if (Array.isArray(v)) v.forEach(id => { got[id] ??= Date.now(); });
    else if (v) { Object.assign(got, v.got); Object.assign(days, v.days); asks = Math.max(asks, v.asks ?? 0); }
  } catch { /* broken value */ }
}
merge(load(KEY));
merge(decodeURIComponent(document.cookie.match(/(?:^|; )awards=([^;]*)/)?.[1] ?? 'null'));
function persist() {
  const raw = JSON.stringify({ got, days, asks });
  save(KEY, raw);
  document.cookie = `${KEY}=${encodeURIComponent(raw)}; max-age=31536000; path=${location.pathname}; SameSite=Lax`;
}

let open: HTMLButtonElement, modal: HTMLDialogElement, toast: HTMLElement, timer = 0;
const has = (id: string) => id in got;

function draw() {
  const count = LIST.filter(a => has(a[0])).length;
  open.textContent = `🏆 Достижения ${count}/${LIST.length}`;
  modal.querySelector('h2')!.textContent = `🏆 ${count} из ${LIST.length}`;
  modal.querySelector('progress')!.value = count / LIST.length;
  modal.querySelector('ul')!.innerHTML = LIST.map(([id, e, n, d, secret]) => {
    const done = has(id), hidden = !done && secret;
    const when = done ? new Date(got[id]).toLocaleDateString('ru-RU') : '';
    return `<li class="${done ? '' : 'locked'}"><span>${hidden ? '❔' : e}</span><div><b>${hidden ? '???' : n}</b><small>${hidden ? 'Секретное достижение' : d}</small></div><time>${when}</time></li>`;
  }).join('');
}

const queue: (typeof LIST)[number][] = [];
function confetti() {
  for (let i = 0; i < 28; i++) {
    const bit = document.createElement('i'); bit.className = 'bit';
    bit.style.left = `${Math.random() * 100}vw`;
    bit.style.background = `hsl(${Math.random() * 360} 90% 60%)`;
    bit.style.animationDelay = `${Math.random() * 0.4}s`;
    bit.onanimationend = () => bit.remove();
    (modal.open ? modal : document.body).append(bit);
  }
}
function next() {
  const a = queue.shift();
  toast.hidden = !a; timer = 0;
  if (!a) return;
  toast.textContent = `${a[1]} Достижение: ${a[2]}`;
  confetti();
  timer = window.setTimeout(next, 2500);
}
function grant(id: Id) {
  if (has(id)) return;
  got[id] = Date.now(); persist(); draw();
  queue.push(LIST.find(x => x[0] === id)!);
  if (!timer) next();
  if (LIST.every(a => a[0] === 'all' || has(a[0]))) grant('all');
}
// every call counts the action, the award itself is given once
export function unlock(id: Id) {
  if (id === 'ask') { asks++; persist(); if (asks >= 25) grant('talker'); }
  grant(id);
}

// call once per second while the watch is on screen
let watched = 0;
export function sawTime(d: Date) {
  const h = d.getHours(), m = d.getMinutes(), hm = h * 100 + m;
  const t = String(h).padStart(2, '0') + String(m).padStart(2, '0');
  if (hm === 1620) unlock('420');
  if (hm === 420) unlock('dawn');
  if (hm === 1313) unlock('devil');
  if (hm === 1111) unlock('wish');
  if (hm === 1200) unlock('noon');
  if (t === [...t].reverse().join('')) unlock('mirror');
  if (h >= 5 && h < 8) unlock('early');
  if (h === 13) unlock('lunch');
  if (d.getDay() === 5 && h >= 18) unlock('friday');
  if (d.getMonth() === 0 && d.getDate() === 1) unlock('ny');
  if (++watched === 60) unlock('minute');
}
export function initAwards(root: HTMLElement, menu: HTMLElement) {
  open = document.createElement('button'); menu.insertBefore(open, menu.querySelector('.links'));
  modal = document.createElement('dialog'); modal.className = 'awards';
  modal.innerHTML = '<h2></h2><progress max="1"></progress><ul></ul><button>Закрыть</button>';
  toast = document.createElement('div'); toast.className = 'toast'; toast.setAttribute('role', 'status'); toast.hidden = true;
  root.append(modal, toast);
  open.onclick = () => { modal.showModal(); unlock('curious'); };
  modal.querySelector('button')!.onclick = () => modal.close();
  draw();
  days[new Date().toDateString()] = 1; persist();
  const n = Object.keys(days).length;
  if (n >= 3) grant('days3');
  if (n >= 7) grant('days7');
}
