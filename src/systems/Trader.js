// Người buôn dạo: ghé thành phố 3 ngày mỗi 10 ngày (Sinh tồn: lặp lại mãi), đứng ở một khu ngẫu nhiên, đổi bất kỳ món nào lấy món khác.
// Lịch và hàng suy ra từ hạt giống của save nên tải lại không đổi được. Ý tưởng người buôn ghé thăm
// tham khảo người du mục trong A Dark Room (github.com/doublespeakgames/adarkroom).
import { rng } from '../art/PixelArt.js';
import { GS } from './GameState.js';
import { ITEMS } from '../data/items.js';
import { ZONES } from './CityMap.js';
import { CYCLE, convoyOpen, cycleOf } from './Schedule.js';

export const TRADER_ZONES = ['residential', 'police', 'park', 'market', 'hardware'];
/** Mỗi khoảng ngày trong chu kỳ có đúng một chuyến, luôn tránh ngày trạm tiếp tế mở. Chuyến cuối kịp cho đêm boss. */
export const TRADER_WINDOWS = [[2, 4], [5, 6], [8, 9]];
/** Giá trị mỗi món khi đổi. */
export const VALUE = { food: 3, water: 3, medicine: 8, bandage: 4, wood: 2, metal: 3, nails: 1, parts: 4, ammo: 0.5, shell: 1.5, fuel: 6, battery: 2, sap: 8 };
/** Người buôn ăn lời: đồ đưa vào phải đáng giá hơn đồ nhận chừng này lần, nên đổi qua đổi lại chỉ có lỗ. */
export const MARKUP = 1.25;
/** Số món nhận được mỗi lần bấm đổi (không ghi: 1). */
export const LOT = { nails: 5, ammo: 8, shell: 4 };
/** Số tối đa mang theo mỗi chuyến. */
export const STOCK = { food: 10, water: 10, medicine: 4, bandage: 6, wood: 20, metal: 15, nails: 30, parts: 10, ammo: 40, shell: 16, fuel: 4, battery: 8, sap: 10 };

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

/** Chuyến hôm nay: { zone, zoneName }, hoặc null. */
export function traderToday(day = GS.s.day) {
  const k = cycleOf(day);
  const n = traderDays(k).indexOf(day);
  if (n < 0) return null;
  const r = roll(0x1c9d + n * 7919, k);
  const zone = TRADER_ZONES[Math.floor(r() * TRADER_ZONES.length)];
  return { zone, zoneName: ZONES[zone].name.split(' — ')[0] };
}

export const lotOf = (get) => LOT[get] || 1;
/** Số món `give` phải đưa để lấy một lô `get`. */
export const priceIn = (give, get) => Math.ceil((VALUE[get] * lotOf(get) * MARKUP) / VALUE[give] - 1e-9);
/** Người buôn còn mấy món loại này trong hôm nay. */
export const traderLeft = (get) => STOCK[get] - ((GS.s.traded?.day === GS.s.day && GS.s.traded.got?.[get]) || 0);
/** Đang có bao nhiêu (balo + kho nhà): người buôn cho người chở hàng nên không phải vác theo. */
export const owned = (k, bag) => (bag.items[k] || 0) + (GS.s.inv[k] || 0);

/** Vì sao chưa đổi được: 'same' | 'out' | 'lack', hoặc null nếu đổi được. */
export function tradeBlock(give, get, bag) {
  if (give === get) return 'same';
  if (traderLeft(get) < lotOf(get)) return 'out';
  return owned(give, bag) < priceIn(give, get) ? 'lack' : null;
}

/** Trả bằng đồ trong balo trước rồi tới kho; hàng nhận được chở thẳng về kho. */
export function trade(give, get, bag) {
  if (tradeBlock(give, get, bag)) return false;
  const cost = priceIn(give, get);
  const fromBag = Math.min(bag.items[give] || 0, cost);
  if (fromBag) bag.items[give] -= fromBag;
  GS.s.inv[give] -= cost - fromBag;
  GS.add(get, lotOf(get));
  const s = GS.s;
  if (s.traded?.day !== s.day) s.traded = { day: s.day, got: {} };
  s.traded.got ??= {};
  s.traded.got[get] = (s.traded.got[get] || 0) + lotOf(get);
  return true;
}
