import { load, save } from './utils';
import { points, card } from './awards';

export type Slot = 'retro' | 'diver' | 'retroStrap' | 'diverStrap';
type Item = { id: string; name: string; need: number; colors?: [string, string] };
const STRAPS: Item[] = [
  { id: 'steel', name: 'Стальной браслет', need: 0 }, { id: 'leather', name: 'Кожаный ремень', need: 40 },
  { id: 'rubber', name: 'Чёрный каучук', need: 80 }, { id: 'gold', name: 'Золотой браслет', need: 180 },
];
export const SHOP: Record<Slot, [string, Item[]]> = {
  retro: ['Ретро: циферблат', [
    { id: 'classic', name: 'Графит', need: 0, colors: ['#101216', '#e3e7ea'] }, { id: 'night', name: 'Синяя ночь', need: 60, colors: ['#0a1c4a', '#9fc4ff'] },
    { id: 'mint', name: 'Мята', need: 120, colors: ['#0f3b33', '#a8f0d4'] }, { id: 'sunset', name: 'Закат', need: 220, colors: ['#4a1530', '#ffb37a'] }]],
  diver: ['Глубина: циферблат', [
    { id: 'classic', name: 'Синяя волна', need: 0 }, { id: 'black', name: 'Чёрный риф', need: 60, colors: ['#2a2d31', '#050506'] },
    { id: 'green', name: 'Лагуна', need: 120, colors: ['#1c6b52', '#041a14'] }, { id: 'orange', name: 'Коралл', need: 220, colors: ['#f08a2c', '#6b2306'] }]],
  retroStrap: ['Ретро: браслет', STRAPS],
  diverStrap: ['Глубина: браслет', STRAPS],
};
export let version = 0;
export function skin(slot: Slot): Item {
  const items = SHOP[slot][1], saved = load(`skin-${slot}`);
  return items.find(i => i.id === saved && i.need <= points()) ?? items[0];
}
export function initShop(root: HTMLElement, menu: HTMLElement) {
  const { modal, body } = card(root, 'Магазин часов');
  const open = document.createElement('button'); open.textContent = '🛍️ Магазин часов';
  menu.insertBefore(open, menu.querySelector('.links'));
  const draw = () => {
    body.replaceChildren(...(Object.keys(SHOP) as Slot[]).flatMap(slot => {
      const title = document.createElement('h3'); title.textContent = SHOP[slot][0];
      const row = document.createElement('div'); row.className = 'row';
      SHOP[slot][1].forEach(item => {
        const b = document.createElement('button'), locked = item.need > points();
        b.textContent = locked ? `🔒 ${item.name}` : item.name; b.disabled = locked;
        b.setAttribute('aria-pressed', String(skin(slot).id === item.id));
        b.onclick = () => { save(`skin-${slot}`, item.id); version++; draw(); };
        row.append(b);
      });
      return [title, row];
    }));
    const hint = document.createElement('p'); hint.textContent = 'Замки открываются за достижения.'; body.prepend(hint);
  };
  open.onclick = () => { draw(); modal.showModal(); };
}
