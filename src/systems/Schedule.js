// Lịch các sự kiện của ván chơi, suy ra từ hạt giống của save nên cố định và báo trước được cho người chơi.
import { rng } from '../art/PixelArt.js';
import { GS, MAX_DAYS } from './GameState.js';

/** Các ngày đoàn xe tiếp tế có mặt ở Đại lộ: 4 ngày mỗi ván, luôn có một chuyến trước mỗi đêm boss (5 và 10). */
export function convoyDays(seed = GS.s.seed) {
  const r = rng((seed ^ 0x51ab) >>> 0);
  const first = r() < 0.5 ? 2 : 3;
  return [first, first + 2, 7, r() < 0.5 ? 9 : 10];
}
export function convoyOpen(day = GS.s.day) {
  return convoyDays().includes(day);
}
/** Chuyến kế tiếp kể từ ngày mai, null nếu không còn. */
export function nextConvoy(day = GS.s.day) {
  return convoyDays().find((d) => d > day) ?? null;
}
export function convoyText() {
  if (convoyOpen()) return 'Đoàn tiếp tế: HÔM NAY ở Đại lộ!';
  const n = nextConvoy();
  return n && n <= MAX_DAYS ? `Đoàn tiếp tế: ngày ${n}` : 'Đoàn tiếp tế: không còn chuyến nào';
}

/** Thông báo lịch đoàn tiếp tế cho popup / băng rôn: { title, text, open }. */
export function convoyNotice() {
  const day = GS.s.day;
  if (convoyOpen()) return { open: true, title: 'ĐOÀN TIẾP TẾ ĐÃ TỚI!', text: 'Chỉ hôm nay, ở khu Đại lộ' };
  const n = nextConvoy();
  if (!n || n > MAX_DAYS) return { open: false, title: 'Trạm tiếp tế đóng cửa', text: 'Không còn chuyến nào nữa' };
  return { open: false, title: 'Trạm tiếp tế chưa mở', text: n === day + 1 ? 'Đoàn xe sẽ tới NGÀY MAI' : `Đoàn xe sẽ tới vào ngày ${n}` };
}

/** Hai đêm trăng rằm mỗi ván, không trùng đêm boss. */
export function isFullMoon(day = GS.s.day) {
  if (GS.s.forceMoon === day) return true; // phím debug
  const r = rng((GS.s.seed ^ 0x9e37) >>> 0);
  return day === (r() < 0.5 ? 3 : 4) || day === (r() < 0.5 ? 7 : 8);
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
