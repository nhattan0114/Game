// Thời gian chờ giữa hai lần bạn hồi máu / sửa chữa, để không thể đứng yên chịu đòn rồi bấm hồi máu liên tục.
// Chỉ áp dụng cho nhân vật chính. Giữ ngoài màn chơi để sang khu khác ở thành phố không bị xóa.
import { Sfx } from './Sfx.js';
import { floatText } from '../ui/Panel.js';

/** Mili giây, như nhau ở mọi mức độ. Mỗi hành động có đồng hồ riêng. */
export const COOLDOWN = { bandage: 3000, medicine: 6000, repair: 3000 };

const left = { bandage: 0, medicine: 0, repair: 0 };

export const cdLeft = (k) => left[k];
export const cdSec = (k) => Math.ceil(left[k] / 1000);
export function startCd(k, ms) { left[k] = ms; }
export function resetCd() { for (const k of Object.keys(left)) left[k] = 0; }
export function tickCd(delta) {
  for (const k of Object.keys(left)) left[k] = Math.max(0, left[k] - delta);
}
/** Đang chờ thì báo còn mấy giây (giữ phím thì im lặng) và trả về true. */
export function onCd(k, scene, p, ev) {
  if (left[k] <= 0) return false;
  if (!ev?.repeat) {
    Sfx.deny();
    floatText(scene, p.x, p.y - 12, `Chờ ${cdSec(k)}s`, '#94b0c2');
  }
  return true;
}
