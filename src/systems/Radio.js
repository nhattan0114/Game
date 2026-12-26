// Radio: chỗ tiêu vàng dùng được mỗi ngày (trạm tiếp tế chỉ mở 4 ngày mỗi ván).
import { diff } from '../data/difficulty.js';
import { GS } from './GameState.js';
import { stockLeft, takeStock } from './Schedule.js';

export const GUARD_MAX = 2;
export const WALL_MAX = 3;
const WALL_PRICE = [120, 220, 350];
const REPAIR = 25; // % độ bền nhà mỗi lần gọi thợ
/** Giá tăng 15% mỗi ngày, vì vàng kiếm được mỗi đêm cũng tăng dần. Sau ngày 10 (Sinh tồn) số quái tăng chậm nên giá chỉ thêm 3%. */
const byDay = (base) => Math.round((base * diff().price * (1 + 0.15 * (Math.min(GS.s.day, 10) - 1) + 0.03 * Math.max(0, GS.s.day - 10))) / 5) * 5;

/** Sinh tồn: từ ngày này mỗi ngày chỉ còn một chuyến thả dù, phải chọn một loại; muốn đủ đồ thì phải ra phố. */
export const LEAN_DAY = 15;
export const leanDrops = () => !!diff().endless && GS.s.day >= LEAN_DAY;
const dropUsed = () => ['food', 'build', 'med'].some((id) => stockLeft('radio', { label: id, stock: 1 }) <= 0);

export const guardsTonight = () => (GS.s.guards?.day === GS.s.day ? GS.s.guards.n : 0);
/** Phần sát thương mà rào ở các lỗ thủ và nhà còn phải chịu sau khi gia cố tường. */
export const wallMul = () => 1 - 0.15 * (GS.s.house.wall || 0);

const drop = (id, name, icon, base, give, desc) => ({
  id, name, icon, price: () => byDay(base),
  give,
  full() { return leanDrops() ? dropUsed() : stockLeft('radio', stockKey(this)) <= 0; },
  get desc() { return `${desc}  ·  ${soldOut(this) ? 'mai gọi lại được' : GS.s.phase === 'dusk' ? 'rơi ngay trước nhà' : 'rơi ở Phố nhà mình, ra nhặt'}`; },
  // buổi sáng: thùng rơi ngoài phố, phải ra nhặt; chạng vạng: rơi trước nhà, vào kho ngay
  buy: () => {
    if (GS.s.phase === 'dusk') Object.entries(give).forEach(([k, n]) => GS.add(k, n));
    else {
      GS.s.drops = GS.s.drops || {};
      for (const [k, n] of Object.entries(give)) GS.s.drops[k] = (GS.s.drops[k] || 0) + n;
    }
  },
  stock: 1, done: 'Hôm nay đã thả',
});

export const RADIO = [
  drop('food', 'Thả dù lương thực', 'i_food', 35, { food: 4, water: 3 }, '4 đồ hộp, 3 nước'),
  drop('build', 'Thả dù vật liệu', 'i_wood', 40, { wood: 4, metal: 3 }, '4 gỗ, 3 sắt vụn'),
  drop('med', 'Thả dù y tế', 'i_medicine', 40, { medicine: 2 }, '2 thuốc'),
  {
    id: 'guard', name: 'Thuê lính gác đêm nay', icon: 'soldier_0',
    get desc() { return `Đứng trước nhà bắn quái tới sáng (${guardsTonight()}/${GUARD_MAX} người)`; },
    price: () => byDay(55), done: 'Đã đủ người',
    full: () => guardsTonight() >= GUARD_MAX,
    buy: () => { GS.s.guards = { day: GS.s.day, n: guardsTonight() + 1 }; },
  },
  {
    id: 'repair', name: 'Gọi thợ sửa nhà', icon: 'i_nails',
    get desc() { return `Độ bền nhà +${REPAIR}% (đang ${Math.ceil(GS.s.house.integrity)}%)`; },
    price: () => byDay(30), done: 'Nhà còn nguyên',
    full: () => GS.s.house.integrity >= 100,
    buy: () => { GS.s.house.integrity = Math.min(100, GS.s.house.integrity + REPAIR); },
  },
  {
    id: 'wall', name: 'Gia cố tường nhà', icon: 'i_metal',
    get desc() { const l = GS.s.house.wall || 0; return `Cấp ${l}/${WALL_MAX}, vĩnh viễn. Quái đánh 100 vào cửa: mất ${100 - 15 * l}${l < WALL_MAX ? ` → còn mất ${85 - 15 * l}` : ''}`; },
    price: () => Math.round((WALL_PRICE[GS.s.house.wall || 0] ?? 0) * diff().price / 5) * 5, done: 'Đã tối đa',
    full: () => (GS.s.house.wall || 0) >= WALL_MAX,
    buy: () => { GS.s.house.wall = (GS.s.house.wall || 0) + 1; },
  },
];

const stockKey = (g) => ({ label: g.id, stock: g.stock });
export const soldOut = (g) => (g.full ? g.full() : stockLeft('radio', stockKey(g)) <= 0);

export function radioBuy(g) {
  const s = GS.s;
  const price = g.price();
  if (soldOut(g) || s.gold < price) return false;
  s.gold -= price;
  g.buy();
  if (g.stock) takeStock('radio', stockKey(g));
  GS.save();
  return true;
}
