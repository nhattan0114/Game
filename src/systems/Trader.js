// Người buôn dạo: ghé thành phố 3 ngày mỗi 10 ngày (Sinh tồn: lặp lại mãi), đứng ở một khu ngẫu nhiên, chỉ đổi đồ lấy đồ.
// Lịch và hàng suy ra từ hạt giống của save nên tải lại không đổi được. Cách khai báo "giá / phần thưởng"
// tham khảo người du mục trong A Dark Room (github.com/doublespeakgames/adarkroom).
import { rng } from '../art/PixelArt.js';
import { GS } from './GameState.js';
import { ITEMS } from '../data/items.js';
import { ZONES } from './CityMap.js';
import { CYCLE, convoyOpen, cycleOf } from './Schedule.js';

export const TRADER_ZONES = ['residential', 'police', 'park', 'market', 'hardware'];
/** Mỗi khoảng ngày trong chu kỳ có đúng một chuyến, luôn tránh ngày trạm tiếp tế mở. Chuyến cuối kịp cho đêm boss. */
export const TRADER_WINDOWS = [[2, 4], [5, 6], [8, 9]];
export const OFFER_COUNT = 3;
export const OFFERS = [
  { id: 'food_wood', cost: { food: 5 }, give: { wood: 3 } },
  { id: 'water_wood', cost: { water: 5 }, give: { wood: 3 } },
  { id: 'food_metal', cost: { food: 6 }, give: { metal: 2 } },
  { id: 'parts_metal', cost: { parts: 3 }, give: { metal: 2 } },
  { id: 'water_nails', cost: { water: 4 }, give: { nails: 4 } },
  { id: 'meal_medicine', cost: { food: 4, water: 2 }, give: { medicine: 1 } },
  { id: 'battery_fuel', cost: { battery: 4 }, give: { fuel: 1 } },
];
/** Những món người buôn có thể hỏi tới: chỉ các món này lấy từ kho nhà ra balo được. */
export const TRADE_ITEMS = [...new Set(OFFERS.flatMap((o) => Object.keys(o.cost)))];

const roll = (salt, k) => rng(((GS.s.seed ^ salt) + k * 104729) >>> 0);

/** Ba ngày người buôn ghé trong chu kỳ k (0 = ngày 1–10). */
export function traderDays(k = cycleOf(GS.s.day)) {
  const r = roll(0x6b21, k);
  return TRADER_WINDOWS.map(([a, b]) => {
    const free = [];
    for (let d = a + k * CYCLE; d <= b + k * CYCLE; d++) if (!convoyOpen(d)) free.push(d);
    return free[Math.floor(r() * free.length)];
  });
}

/** Chuyến hôm nay: { zone, zoneName, offers }, hoặc null. Luôn có ít nhất một món ra gỗ hoặc sắt. */
export function traderToday(day = GS.s.day) {
  const k = cycleOf(day);
  const n = traderDays(k).indexOf(day);
  if (n < 0) return null;
  const r = roll(0x1c9d + n * 7919, k);
  const zone = TRADER_ZONES[Math.floor(r() * TRADER_ZONES.length)];
  const left = [...OFFERS];
  const take = (ok) => {
    const list = left.filter(ok);
    const o = list[Math.floor(r() * list.length)];
    left.splice(left.indexOf(o), 1);
    return o;
  };
  const offers = [take((o) => o.give.wood || o.give.metal)];
  while (offers.length < OFFER_COUNT) offers.push(take(() => true));
  return { zone, zoneName: ZONES[zone].name.split(' — ')[0], offers };
}

export const itemsText = (o) => Object.entries(o).map(([k, n]) => `${n} ${ITEMS[k].name.toLowerCase()}`).join(' + ');

export const traded = (o) => GS.s.traded?.day === GS.s.day && GS.s.traded.ids.includes(o.id);

/** Vì sao chưa đổi được: 'done' | 'lack' | 'full', hoặc null nếu đổi được. Chỉ tính đồ trong balo. */
export function tradeBlock(o, bag) {
  if (traded(o)) return 'done';
  if (Object.entries(o.cost).some(([k, n]) => (bag.items[k] || 0) < n)) return 'lack';
  const w = (m) => Object.entries(m).reduce((s, [k, n]) => s + ITEMS[k].w * n, 0);
  return bag.weight() - w(o.cost) + w(o.give) > bag.cap + 1e-6 ? 'full' : null;
}

export function trade(o, bag) {
  if (tradeBlock(o, bag)) return false;
  for (const [k, n] of Object.entries(o.cost)) bag.items[k] -= n;
  for (const [k, n] of Object.entries(o.give)) bag.items[k] = (bag.items[k] || 0) + n;
  const s = GS.s;
  if (s.traded?.day !== s.day) s.traded = { day: s.day, ids: [] };
  s.traded.ids.push(o.id);
  return true;
}
