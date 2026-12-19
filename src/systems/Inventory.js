// Balo mang theo khi ra thành phố (có giới hạn trọng lượng).
import { ITEMS } from '../data/items.js';
import { GS } from './GameState.js';

export class Bag {
  constructor(cap) {
    this.cap = cap;
    this.items = {};
  }
  weight() {
    return Object.entries(this.items).reduce((s, [k, q]) => s + ITEMS[k].w * q, 0);
  }
  /** Thêm tối đa có thể. Trả về số lượng đã thêm. */
  addMax(item, qty) {
    const w = ITEMS[item].w;
    const free = this.cap - this.weight();
    const n = Math.min(qty, Math.floor((free + 1e-6) / w));
    if (n > 0) this.items[item] = (this.items[item] || 0) + n;
    return n;
  }
  /** Mất một phần đồ (khi về trễ). */
  loseFraction(f) {
    const lost = {};
    for (const k of Object.keys(this.items)) {
      const n = Math.floor(this.items[k] * f + Math.random() * 0.99);
      if (n > 0) {
        this.items[k] -= n;
        lost[k] = n;
      }
    }
    return lost;
  }
  unloadToHome() {
    for (const [k, q] of Object.entries(this.items)) GS.add(k, q);
    const moved = { ...this.items };
    this.items = {};
    return moved;
  }
}

/** Lấy 1 món dùng ngay: ưu tiên kho nhà (mang theo người) rồi tới balo. */
export function takeItem(scene, key, n = 1) {
  const inv = GS.s.inv;
  let need = n;
  const fromInv = Math.min(inv[key] || 0, need);
  inv[key] -= fromInv;
  need -= fromInv;
  if (need > 0 && scene.bag && (scene.bag.items[key] || 0) > 0) {
    const fromBag = Math.min(scene.bag.items[key], need);
    scene.bag.items[key] -= fromBag;
    need -= fromBag;
  }
  return n - need;
}

export function countItem(scene, key) {
  return (GS.s.inv[key] || 0) + (scene.bag?.items[key] || 0);
}
