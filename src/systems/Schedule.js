// Lịch các sự kiện của ván chơi, suy ra từ hạt giống của save nên cố định và báo trước được cho người chơi.
import { rng } from '../art/PixelArt.js';
import { GS, MAX_DAYS } from './GameState.js';
import { isEndless } from '../data/difficulty.js';

// Lịch lặp lại mỗi 10 ngày; các mức Dễ/Thường/Khó chỉ chơi hết chu kỳ đầu.
export const CYCLE = 10;
export const cycleOf = (day) => Math.floor((day - 1) / CYCLE);
const roll = (salt, k) => rng(((GS.s.seed ^ salt) + k * 7919) >>> 0);

/** Các ngày đoàn xe tiếp tế có mặt ở Đại lộ: 4 ngày mỗi chu kỳ, luôn có một chuyến trước mỗi đêm boss (5 và 10). */
function convoyDays(k) {
  const r = roll(0x51ab, k);
  const first = r() < 0.5 ? 2 : 3;
  return [first, first + 2, 7, r() < 0.5 ? 9 : 10].map((d) => d + k * CYCLE);
}
export function convoyOpen(day = GS.s.day) {
  return convoyDays(cycleOf(day)).includes(day);
}
/** Chuyến kế tiếp kể từ ngày mai, null nếu không còn. */
export function nextConvoy(day = GS.s.day) {
  const k = cycleOf(day);
  return [...convoyDays(k), ...(isEndless() ? convoyDays(k + 1) : [])].find((d) => d > day) ?? null;
}
export function convoyText() {
  if (convoyOpen()) return 'Đoàn tiếp tế: HÔM NAY ở Đại lộ!';
  const n = nextConvoy();
  return n && (isEndless() || n <= MAX_DAYS) ? `Đoàn tiếp tế: ngày ${n}` : 'Đoàn tiếp tế: không còn chuyến nào';
}

/** Thông báo lịch đoàn tiếp tế cho popup / băng rôn: { title, text, open }. */
export function convoyNotice() {
  const day = GS.s.day;
  if (convoyOpen()) return { open: true, title: 'ĐOÀN TIẾP TẾ ĐÃ TỚI!', text: 'Chỉ hôm nay, ở khu Đại lộ' };
  const n = nextConvoy();
  if (!n || (!isEndless() && n > MAX_DAYS)) return { open: false, title: 'Trạm tiếp tế đóng cửa', text: 'Không còn chuyến nào nữa' };
  return { open: false, title: 'Trạm tiếp tế chưa mở', text: n === day + 1 ? 'Đoàn xe sẽ tới NGÀY MAI' : `Đoàn xe sẽ tới vào ngày ${n}` };
}

/** Hai đêm trăng rằm mỗi chu kỳ 10 ngày, không trùng đêm boss. */
export function isFullMoon(day = GS.s.day) {
  if (GS.s.forceMoon === day) return true; // phím debug
  const k = cycleOf(day);
  const r = roll(0x9e37, k);
  const d = day - k * CYCLE;
  return d === (r() < 0.5 ? 3 : 4) || d === (r() < 0.5 ? 7 : 8);
}

// ---------- hàng tồn ở cửa hàng: mỗi ngày nhập lại một lượng có hạn ----------
export function stockLeft(shopId, g) {
  if (g.stock == null) return Infinity;
  const st = GS.s.shopSold;
  return st?.day === GS.s.day ? g.stock - (st[`${shopId}:${g.label}`] || 0) : g.stock;
}
export function takeStock(shopId, g) {
  const s = GS.s;
  if (s.shopSold?.day !== s.day) s.shopSold = { day: s.day };
  const k = `${shopId}:${g.label}`;
  s.shopSold[k] = (s.shopSold[k] || 0) + 1;
}
