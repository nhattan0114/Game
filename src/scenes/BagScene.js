// Bảng balo (phím X ở thành phố): xem đồ đang mang và bỏ bớt để lấy món cần hơn. Thành phố tạm dừng.
// Ngày có người buôn dạo, mở ở cổng nhà thì lấy được đồ trong kho ra balo để mang đi đổi (pack).
import Phaser from 'phaser';
import { ITEMS } from '../data/items.js';
import { GS } from '../systems/GameState.js';
import { TRADE_ITEMS } from '../systems/Trader.js';
import { household } from '../systems/Condition.js';
import { txt, button, panel } from '../ui/Panel.js';
import { Sfx } from '../systems/Sfx.js';

export class BagScene extends Phaser.Scene {
  constructor() { super('Bag'); }

  init(data) { this.bag = data.bag; this.pack = !!data.pack; }

  create() {
    this.add.rectangle(0, 0, 960, 540, 0x000000, 0.6).setOrigin(0).setInteractive();
    this.root = this.add.container(0, 0);
    this.refresh();
    for (const k of ['ESC', 'X']) this.input.keyboard.on(`keydown-${k}`, () => this.close());
  }

  close() {
    this.scene.stop();
    this.scene.resume('City');
  }

  drop(k, n) {
    this.bag.items[k] = Math.max(0, this.bag.items[k] - n);
    Sfx.click();
    this.refresh();
  }

  /** Chuyển n món giữa kho nhà và balo: dương là lấy ra balo, âm là cất về kho. */
  move(k, n) {
    const { inv } = GS.s;
    if (n > 0) inv[k] -= this.bag.addMax(k, Math.min(n, inv[k] || 0));
    else {
      const back = Math.min(-n, this.bag.items[k] || 0);
      this.bag.items[k] -= back;
      GS.add(k, back);
    }
    Sfx.click();
    this.refresh();
  }

  refresh() {
    this.root.removeAll(true);
    const add = (o) => { this.root.add(o); return o; };
    const list = this.pack
      ? Object.keys(ITEMS).filter((k) => this.bag.items[k] > 0 || (TRADE_ITEMS.includes(k) && GS.s.inv[k] > 0)).map((k) => [k, this.bag.items[k] || 0])
      : Object.entries(this.bag.items).filter(([, q]) => q > 0);
    add(panel(this, 270, 50, 420, 440));
    add(txt(this, 290, 64, 'BALO', 20, '#ffcd75'));
    add(txt(this, 670, 68, `${this.bag.weight().toFixed(1)}/${this.bag.cap}`, 16, '#ffcd75').setOrigin(1, 0));
    const eat = household();
    const need = { food: eat.length, water: eat.filter((h) => h.drinks).length };
    add(txt(this, 290, 92, `${this.pack ? 'Lấy đồ trong kho mang đi đổi.' : 'Đồ bỏ ra sẽ mất luôn.'} Mỗi sáng cả nhà cần ${need.food} đồ hộp, ${need.water} nước.`, 11, '#94b0c2'));
    if (!list.length) add(txt(this, 480, 240, 'Balo đang trống', 15, '#94b0c2').setOrigin(0.5));
    list.forEach(([k, q], i) => {
      const y = 116 + i * 25;
      add(this.add.image(302, y + 10, `i_${k}`).setScale(1.5));
      add(txt(this, 318, y + 1, `${ITEMS[k].name} ×${q}`, 13));
      add(txt(this, 520, y - 2, `ở nhà: ${GS.s.inv[k] || 0}`, 10, GS.s.inv[k] ? '#ffcd75' : '#ef7d57').setOrigin(1, 0));
      add(txt(this, 520, y + 9, `nặng ${(ITEMS[k].w * q).toFixed(1)}`, 10, '#94b0c2').setOrigin(1, 0));
      if (this.pack) {
        add(button(this, 530, y, 62, 21, 'Cất 1', () => this.move(k, -1), { size: 11, enabled: q > 0 }));
        const room = this.bag.cap - this.bag.weight() >= ITEMS[k].w - 1e-6;
        add(button(this, 598, y, 72, 21, 'Lấy 1', () => this.move(k, 1), { size: 11, enabled: TRADE_ITEMS.includes(k) && GS.s.inv[k] > 0 && room, color: 0x2d6a3a, hover: 0x3d8a4a }));
        return;
      }
      add(button(this, 530, y, 62, 21, 'Bỏ 1', () => this.drop(k, 1), { size: 11 }));
      add(button(this, 598, y, 72, 21, 'Bỏ hết', () => this.drop(k, q), { size: 11, color: 0x5a2a3a, hover: 0x7a3a4a }));
    });
    add(button(this, 400, 448, 160, 32, 'Xong (X)', () => this.close(), { size: 14, color: 0x2d6a3a, hover: 0x3d8a4a }));
  }
}
