// Kỷ lục chế độ Sinh tồn: số đêm đã trụ. Lưu riêng, không mất khi xóa ván.
const KEY = 'the_last_hedge_records';

export function bestNights() {
  try { return JSON.parse(localStorage.getItem(KEY))?.nights || 0; } catch { return 0; }
}
/** Ghi nhận đã qua `nights` đêm. Trả về true nếu phá kỷ lục. */
export function recordNights(nights) {
  if (nights <= bestNights()) return false;
  try { localStorage.setItem(KEY, JSON.stringify({ nights })); } catch { /* bỏ qua */ }
  return true;
}
